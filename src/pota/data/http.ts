// All upstream calls go through the same-origin proxy (server/proxy.mjs).
const PROXY_BASE = (import.meta.env.VITE_PROXY_BASE as string | undefined) ?? '/proxy';
// Comments API: next to the proxy ("/api" locally, the Worker's /api on GitHub Pages).
export const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined) ?? PROXY_BASE.replace(/\/proxy\/?$/, '/api');

export type Upstream = 'espn' | 'espn-web' | 'el' | 'el-live' | 'tbf' | 'fls' | 'fls-lite' | 'ntvspor' | 'trtspor' | 'fotomac' | 'eurohoops' | 'yt';

export class HttpError extends Error {
  constructor(
    public status: number,
    public url: string,
  ) {
    super(status === 0 ? `No answer in ${TIMEOUT_MS / 1000} s for ${url}` : `HTTP ${status} for ${url}`);
    this.name = 'HttpError';
  }
}

// Pota Live change: a request that never gets an answer (a half-open link on the
// glasses) would leave the poll loop waiting forever and the live score frozen
// without an error. Every request now gives up after TIMEOUT_MS; a timeout is an
// HttpError with status 0, so callers retry it like any other failure.
export const TIMEOUT_MS = 12_000;

async function timed<T>(url: string, init: RequestInit, read: (res: Response) => Promise<T>): Promise<T> {
  const limit = AbortSignal.timeout(TIMEOUT_MS);
  const signal = init.signal && 'any' in AbortSignal ? AbortSignal.any([init.signal, limit]) : (init.signal ?? limit);
  try {
    const res = await fetch(url, { ...init, signal });
    if (!res.ok) throw new HttpError(res.status, url);
    return await read(res);
  } catch (err) {
    if (limit.aborted && !init.signal?.aborted) throw new HttpError(0, url);
    throw err;
  }
}

// Pota Live change: hosts that refuse the proxy but allow browsers. ESPN's
// athlete API (site.web.api.espn.com) answers the Cloudflare Worker with 403
// and sends Access-Control-Allow-Origin: * to browsers, so it is called directly.
const DIRECT: Partial<Record<Upstream, string>> = { 'espn-web': 'https://site.web.api.espn.com' };

// Pota Live change: tbf.org.tr sends Cross-Origin-Resource-Policy: same-origin, so
// browsers refuse its crests and player photos on any other site. The Worker's
// /img/tbf/ route passes those images through with a cross-origin policy.
const IMG_BASE = (import.meta.env.VITE_IMG_BASE as string | undefined) ?? PROXY_BASE.replace(/\/proxy\/?$/, '/img');
const TBF_IMAGE = /^(?:https?:\/\/(?:www\.)?tbf\.org\.tr)?\/?((?:res|assets\/images\/sites-logo)\/[^?#]+)$/i;

/** A TBF image URL rewritten to the Worker's image route; any other URL unchanged. */
export function tbfImage(url: string | null | undefined): string | undefined {
  if (!url) return undefined;
  const m = TBF_IMAGE.exec(url.trim());
  return m ? `${IMG_BASE}/tbf/${m[1]}` : url;
}

export function proxyUrl(upstream: Upstream, path: string, params?: Record<string, string | number | undefined | null>) {
  const qs = new URLSearchParams();
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
    }
  }
  const q = qs.toString();
  const base = DIRECT[upstream] ?? `${PROXY_BASE}/${upstream}`;
  return `${base}${path.startsWith('/') ? path : '/' + path}${q ? (path.includes('?') ? '&' : '?') + q : ''}`;
}

// Pota Live change: one launch asks for the same URL several times (an ESPN
// local day spans two US dates, so today and the two result days overlap; every
// EuroLeague day reads the round list). Requests made within a few seconds of
// each other share one response; polls, 15 s or more apart, still go out fresh.
const SHARE_MS = 5_000;
const recent = new Map<string, { until: number; body: Promise<unknown> }>();

export function getJson<T = any>(
  upstream: Upstream,
  path: string,
  params?: Record<string, string | number | undefined | null>,
  init?: RequestInit,
): Promise<T> {
  const url = proxyUrl(upstream, path, params);
  if (init) return fetchJson<T>(url, init);
  const now = Date.now();
  const hit = recent.get(url);
  if (hit && now < hit.until) return hit.body as Promise<T>;
  const body = fetchJson<T>(url);
  recent.set(url, { until: now + shareMs(upstream, path), body });
  body.catch(() => recent.delete(url));
  for (const [k, v] of recent) if (now >= v.until) recent.delete(k);
  return body;
}

// EuroLeague limits requests per address, and the Worker shares its addresses with other
// sites: since 2026-12-23 it can get 429 for everything. Both EuroLeague hosts allow browsers
// (Access-Control-Allow-Origin: *), so after a 429 the app asks that host directly for a while.
const OPEN_HOSTS: Record<string, string> = { el: 'https://api-live.euroleague.net', 'el-live': 'https://live.euroleague.net' };
const DIRECT_MS = 5 * 60_000;
const COOL_MS = 2 * 60_000;
const directUntil: Record<string, number> = {};
const coolUntil: Record<string, number> = {};

/** True while this upstream is asked directly; callers can then leave out optional requests. */
export const isDirect = (upstream: Upstream) => Date.now() < (directUntil[upstream] ?? 0);

async function orDirect(url: string, read: (u: string) => Promise<string>): Promise<string> {
  const [, upstream = '', rest = ''] = url.startsWith(`${PROXY_BASE}/`) ? (/^\/([^/]+)(\/.*)$/.exec(url.slice(PROXY_BASE.length)) ?? []) : [];
  const host = OPEN_HOSTS[upstream];
  if (!host || Date.now() < (coolUntil[upstream] ?? 0)) return read(url);
  let refused: unknown;
  if (!isDirect(upstream as Upstream)) {
    try {
      return await read(url);
    } catch (err) {
      if (!(err instanceof HttpError) || err.status !== 429) throw err;
      refused = err;
      directUntil[upstream] = Date.now() + DIRECT_MS;
    }
  }
  // Their CDN also stores answers to requests that came without an Origin, and those lack the
  // header browsers need. A parameter of our own keeps to copies that browsers asked for.
  try {
    return await read(`${host}${rest}${rest.includes('?') ? '&' : '?'}from=pota`);
  } catch (err) {
    // Over the limit here too (such an answer has no CORS header, so fetch throws a TypeError):
    // leave the host alone for a while.
    if (!(err instanceof TypeError) && !(err instanceof HttpError && err.status === 429)) throw err;
    directUntil[upstream] = 0;
    coolUntil[upstream] = Date.now() + COOL_MS;
    if (refused) throw refused;
    return read(url);
  }
}

/** How long identical EuroLeague requests share one answer: the round list hardly ever changes. */
function shareMs(upstream: Upstream, path: string): number {
  if (upstream === 'el' && path.endsWith('/rounds')) return 10 * 60_000;
  // Live scores come from el-live; the slower API only has to report the final result.
  if (upstream === 'el' && isDirect('el')) return 60_000;
  return SHARE_MS;
}

// EuroLeague's API answers XML to clients that do not ask for JSON, and its CDN can
// hand such a stored XML answer to us for up to 30 seconds although we do ask for
// JSON. An extra query parameter skips the stored copy.
async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const read = (u: string) => timed(u, { headers: { accept: 'application/json' }, ...init }, (res) => res.text());
  let text = await orDirect(url, read);
  if (!init && /^\s*</.test(text)) text = await orDirect(`${url}${url.includes('?') ? '&' : '?'}_=${Date.now()}`, read);
  return (text ? JSON.parse(text) : null) as T;
}

/** Like getJson but resolves to null on 404 / empty, for optional data. */
export async function getJsonOrNull<T = any>(
  upstream: Upstream,
  path: string,
  params?: Record<string, string | number | undefined | null>,
): Promise<T | null> {
  try {
    return await getJson<T>(upstream, path, params);
  } catch (err) {
    if (err instanceof HttpError && (err.status === 404 || err.status === 400 || err.status === 405)) return null;
    throw err;
  }
}

/** Raw text (RSS / Atom feeds). */
export async function getText(upstream: Upstream, path: string, params?: Record<string, string | number | undefined | null>): Promise<string> {
  const url = proxyUrl(upstream, path, params);
  return timed(url, { headers: { accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml, */*' } }, (res) => res.text());
}
