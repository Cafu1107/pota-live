// Team identity colors when the feed has none (EuroLeague sends no colors):
// read them from the club crest. The crest is drawn small onto a canvas, its
// opaque, saturated pixels are binned by hue, and the two strongest distinct
// hues become color and color2. analysis.gameColors / teamColors then checks
// them against the dark surface and the opponent, as for feed colors.
//
// This needs a crest host that allows CORS (the EuroLeague CDN does). Where it
// doesn't (TBF), it is not tried and the caller keeps
// the feed colors or the fallback palette.
import { useEffect, useMemo, useState } from 'react';
import { gameColors, type Side } from './analysis';
import type { Game, TeamRef } from './domain';
import { contrast, oklab, SURFACE, teamColor } from './pota/lib/color';

type Pair = { color: string; color2?: string } | null;

const STORAGE_KEY = 'pota-live:crest-colors:v3';
const cache = new Map<string, Pair>(loadStored());
const pending = new Map<string, Promise<Pair>>();

function loadStored(): Array<[string, Pair]> {
  try {
    return Object.entries(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')) as Array<[string, Pair]>;
  } catch {
    return [];
  }
}

function store() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(cache)));
  } catch {
    // Storage full or blocked: colors are recomputed next time.
  }
}

const hex = (r: number, g: number, b: number) =>
  `#${[r, g, b].map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')}`;

// OKLab -> sRGB, for lifting crest colors that are too dark to read on the
// glasses (navy, bottle green) while keeping their hue.
function fromOklab(L: number, a: number, b: number): [number, number, number] {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const rgb = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  return rgb.map((c) => {
    const v = c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
    return v * 255;
  }) as [number, number, number];
}

const inGamut = (rgb: number[]) => rgb.every((v) => v >= -0.5 && v <= 255.5);

/** Raise OKLab lightness until the color reads on the dark surface. */
export function liftForDark(color: string): string {
  if (contrast(color, SURFACE.dark) >= 3.2) return color;
  const lab = oklab(color);
  if (!lab) return color;
  const [L0, a0, b0] = lab;
  for (let L = L0 + 0.02; L <= 0.9; L += 0.02) {
    // Shrink chroma only as far as needed to stay inside sRGB.
    let k = 1;
    let rgb = fromOklab(L, a0 * k, b0 * k);
    while (!inGamut(rgb) && k > 0.3) {
      k -= 0.05;
      rgb = fromOklab(L, a0 * k, b0 * k);
    }
    const out = hex(...rgb);
    if (contrast(out, SURFACE.dark) >= 3.2) return out;
  }
  return color;
}

function analyse(img: HTMLImageElement): Pair {
  const N = 48;
  const canvas = document.createElement('canvas');
  canvas.width = N;
  canvas.height = N;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0, N, N);
  const px = ctx.getImageData(0, 0, N, N).data; // throws on a tainted canvas
  const BINS = 24;
  // area: how much of the crest the hue covers (ranks the hues);
  // w/r/g/b: saturation-weighted mean, so the vivid pixels set the shade
  // instead of anti-aliased edges and metallic gradients.
  const bins = Array.from({ length: BINS }, () => ({ area: 0, w: 0, r: 0, g: 0, b: 0 }));
  let opaque = 0;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 200) continue;
    opaque++;
    const r = px[i] / 255;
    const g = px[i + 1] / 255;
    const b = px[i + 2] / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const l = (max + min) / 2;
    const d = max - min;
    const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
    if (s < 0.35 || l < 0.08 || l > 0.92) continue; // white, black, grey
    let h = 0;
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    const bin = bins[Math.floor((((h * 60 + 360) % 360) / 360) * BINS) % BINS];
    const w = s ** 3;
    bin.area += s;
    bin.w += w;
    bin.r += px[i] * w;
    bin.g += px[i + 1] * w;
    bin.b += px[i + 2] * w;
  }
  if (!opaque) return null;
  // Merge each bin with its neighbours so a hue split across a bin edge
  // (common for reds and greens) is not undercounted.
  const scored = bins.map((bin, i) => {
    const prev = bins[(i + BINS - 1) % BINS];
    const next = bins[(i + 1) % BINS];
    return { ...bin, i, score: bin.area + 0.5 * (prev.area + next.area) };
  });
  const total = bins.reduce((sum, bin) => sum + bin.area, 0);
  if (total / opaque < 0.04) return null; // essentially monochrome crest
  const ranked = scored.filter((bin) => bin.w > 0 && bin.area / total >= 0.06).sort((a, b) => b.score - a.score);
  if (!ranked.length) return null;
  const toHex = (bin: (typeof ranked)[number]) => liftForDark(hex(bin.r / bin.w, bin.g / bin.w, bin.b / bin.w));
  const first = ranked[0];
  const second = ranked.find((bin) => {
    const gap = Math.abs(bin.i - first.i);
    return Math.min(gap, BINS - gap) >= 3; // at least 45° of hue apart
  });
  return { color: toHex(first), color2: second ? toHex(second) : undefined };
}

// Crest hosts that send Access-Control-Allow-Origin. Others (tbf.org.tr) would
// only fail the CORS request and log an error, so they are not tried.
const CORS_HOSTS = /(^|\.)(cortextech\.io|incrowdsports\.com)$/;

function readable(url: string): boolean {
  try {
    return CORS_HOSTS.test(new URL(url).hostname);
  } catch {
    return false;
  }
}

export function crestColors(url: string): Promise<Pair> {
  if (!readable(url)) return Promise.resolve(null);
  if (cache.has(url)) return Promise.resolve(cache.get(url)!);
  const inflight = pending.get(url);
  if (inflight) return inflight;
  const job = new Promise<Pair>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => {
      let pair: Pair = null;
      try {
        pair = analyse(img);
      } catch {
        pair = null;
      }
      cache.set(url, pair);
      store();
      resolve(pair);
    };
    img.onerror = () => {
      cache.set(url, null);
      resolve(null);
    };
    img.src = url;
  }).finally(() => pending.delete(url));
  pending.set(url, job);
  return job;
}

// Clubs whose crest misleads the hue count: Panathinaikos draws an orange
// ball on its green field, Barcelona's shield is mostly the Catalan gold
// stripes, Maccabi's star sits on blue around a yellow core. Their kit colors
// are fixed here (still lifted for the dark surface like any crest color).
const KNOWN: Array<[RegExp, string, string]> = [
  [/PANATHINAIKOS/i, '#1f8a4c', '#ffffff'],
  [/BARCELONA/i, '#a50044', '#004d98'],
  [/MACCABI.*TEL AVIV/i, '#f6c700', '#1c3f94'],
];

function knownColors(team: TeamRef): Pair {
  const hit = KNOWN.find(([re]) => re.test(team.name));
  return hit ? { color: hit[1], color2: hit[2] } : null;
}

/** The team with colors filled in from its crest when the feed has none. */
export function useColoredTeam(team: TeamRef): TeamRef {
  const known = team.color ? null : knownColors(team);
  const needs = !team.color && !known && !!team.logo && readable(team.logo);
  const [pair, setPair] = useState<Pair>(() => (needs && cache.has(team.logo!) ? cache.get(team.logo!)! : null));
  useEffect(() => {
    if (!needs) return;
    let live = true;
    void crestColors(team.logo!).then((p) => live && setPair(p));
    return () => {
      live = false;
    };
  }, [needs, team.logo]);
  // Feed colors are lifted too: ESPN and TBF send print colors (Heat
  // #98002e, Trabzonspor #640202) that vanish on the glasses' dark display.
  const fill: Pair = known ?? (needs ? pair : team.color ? { color: team.color, color2: team.color2 } : null);
  const color = fill ? liftForDark(fill.color) : undefined;
  const color2 = fill?.color2 ? liftForDark(fill.color2) : undefined;
  return useMemo(() => (color ? { ...team, color, color2 } : team), [color, color2, team]);
}

/** Both teams' validated colors for a game, crest colors included. */
export function useGameColors(game: Game): Record<Side, string> {
  const home = useColoredTeam(game.home.team);
  const away = useColoredTeam(game.away.team);
  return useMemo(
    () => gameColors({ ...game, home: { ...game.home, team: home }, away: { ...game.away, team: away } }),
    [game, home, away],
  );
}

/** One club's validated color (team pages). */
export function useTeamColor(team: TeamRef | undefined, extra?: TeamRef): string {
  const merged = useMemo(
    () => (team ? { ...team, color: team.color ?? extra?.color, color2: team.color2 ?? extra?.color2 } : undefined),
    [team, extra],
  );
  const colored = useColoredTeam(merged ?? { id: '', name: '' });
  return teamColor(merged ? colored : undefined, 'dark');
}
