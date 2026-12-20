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
    super(`HTTP ${status} for ${url}`);
    this.name = 'HttpError';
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
const recent = new Map<string, { at: number; body: Promise<unknown> }>();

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
  if (hit && now - hit.at < SHARE_MS) return hit.body as Promise<T>;
  const body = fetchJson<T>(url);
  recent.set(url, { at: now, body });
  body.catch(() => recent.delete(url));
  for (const [k, v] of recent) if (now - v.at >= SHARE_MS) recent.delete(k);
  return body;
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { headers: { accept: 'application/json' }, ...init });
  if (!res.ok) throw new HttpError(res.status, url);
  const text = await res.text();
  if (!text) return null as T;
  return JSON.parse(text) as T;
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
  const res = await fetch(url, { headers: { accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml, */*' } });
  if (!res.ok) throw new HttpError(res.status, url);
  return res.text();
}
