// Numbers behind the game screens: team colors, the score-margin timeline,
// team comparison rows and shot zones. Pure functions, no React.
import { getLeague } from './pota/data/leagues';
import type { Game, GameDetail, Play, Shot, Side, TeamCompareRow } from './pota/data/types';
import { teamColors } from './pota/lib/color';
import { clockToSeconds } from './pota/lib/time';

export type { Shot, Side };

/** Identity colors for both teams, checked against the dark glasses surface. */
export function gameColors(g: Game): Record<Side, string> {
  return teamColors(g.home.team, g.away.team, 'dark');
}

// ---------- score margin over game time ----------

export interface FlowPoint {
  /** Seconds since tip-off. */
  t: number;
  /** Home minus away. */
  m: number;
}

export interface Flow {
  points: FlowPoint[];
  /** Seconds the chart spans (whole game when final, played time when live). */
  total: number;
  /** Start second of each period, regulation then overtime. */
  periodStarts: number[];
  biggest: Record<Side, number>;
  leadChanges: number;
  ties: number;
}

const OT_SECONDS = 5 * 60;

export function buildFlow(detail: GameDetail): Flow | null {
  const game = detail.game;
  const plays = detail.plays ?? [];
  const league = getLeague(game.leagueId);
  const regLen = (league?.periodMinutes ?? 10) * 60;
  const regs = league?.periods ?? 4;
  const start = (p: number) => (p <= regs ? (p - 1) * regLen : regs * regLen + (p - regs - 1) * OT_SECONDS);
  const len = (p: number) => (p <= regs ? regLen : OT_SECONDS);

  const points: FlowPoint[] = [{ t: 0, m: 0 }];
  let h = 0;
  let a = 0;
  let maxPeriod = 1;
  for (const p of plays) {
    if (p.homeScore === undefined || p.awayScore === undefined) continue;
    const period = Math.max(1, p.period || 1);
    maxPeriod = Math.max(maxPeriod, period);
    if (p.homeScore === h && p.awayScore === a) continue;
    const t = start(period) + Math.max(0, Math.min(len(period), len(period) - clockToSeconds(p.clock)));
    if (t < points[points.length - 1].t) continue;
    h = p.homeScore;
    a = p.awayScore;
    points.push({ t, m: h - a });
  }
  if (points.length < 3) return null;

  if (game.status === 'final') maxPeriod = Math.max(maxPeriod, game.period ?? regs, regs);
  const lastT = points[points.length - 1].t;
  const total = game.status === 'final' ? start(maxPeriod) + len(maxPeriod) : Math.max(lastT, 1);

  let leadChanges = 0;
  let ties = 0;
  let leader = 0;
  const biggest: Record<Side, number> = { home: 0, away: 0 };
  for (const pt of points.slice(1)) {
    const sign = Math.sign(pt.m);
    if (sign === 0) ties++;
    else {
      if (leader !== 0 && sign !== leader) leadChanges++;
      leader = sign;
    }
    if (pt.m > biggest.home) biggest.home = pt.m;
    if (-pt.m > biggest.away) biggest.away = -pt.m;
  }

  const periodStarts = Array.from({ length: maxPeriod }, (_, i) => start(i + 1)).filter((s) => s < total);
  return { points, total, periodStarts, biggest, leadChanges, ties };
}

/** The current scoring run, e.g. 8–0 for the home side; null below 6 points. */
export function currentRun(plays: Play[] | undefined): { side: Side; for: number; against: number } | null {
  if (!plays?.length) return null;
  const scored = plays.filter((p) => p.made && (p.points ?? 0) > 0 && p.side);
  if (!scored.length) return null;
  const side = scored[scored.length - 1].side!;
  let pts = 0;
  for (let i = scored.length - 1; i >= 0 && scored[i].side === side; i--) pts += scored[i].points ?? 0;
  return pts >= 6 ? { side, for: pts, against: 0 } : null;
}

// ---------- team comparison ----------

// Sources name the shooting rows differently (fg / fgPct); both map to one row.
const COMPARE_ROWS: Array<{ keys: TeamCompareRow['key'][]; label: string }> = [
  { keys: ['fg', 'fgPct'], label: 'Field goals' },
  { keys: ['tp', 'tpPct'], label: 'Three pointers' },
  { keys: ['ft', 'ftPct'], label: 'Free throws' },
  { keys: ['reb'], label: 'Rebounds' },
  { keys: ['ast'], label: 'Assists' },
  { keys: ['stl'], label: 'Steals' },
  { keys: ['blk'], label: 'Blocks' },
  { keys: ['tov'], label: 'Turnovers' },
  { keys: ['paint'], label: 'Points in the paint' },
  { keys: ['fastBreak'], label: 'Fast break points' },
  { keys: ['ptsOffTov'], label: 'Points off turnovers' },
  { keys: ['secondChance'], label: 'Second chance points' },
  { keys: ['bench'], label: 'Bench points' },
];

export interface CompareBar {
  key: string;
  label: string;
  home: string;
  away: string;
  /** Home share of the bar, 0…1. */
  share: number;
  /** Which side is better on this row, if either. */
  better?: Side;
}

export function compareBars(detail: GameDetail): CompareBar[] {
  const byKey = new Map((detail.compare ?? []).map((r) => [r.key, r]));
  const out: CompareBar[] = [];
  for (const row of COMPARE_ROWS) {
    const r = row.keys.map((k) => byKey.get(k)).find(Boolean);
    if (!r) continue;
    const sum = r.home + r.away;
    if (sum <= 0) continue;
    const better = r.home === r.away ? undefined : (r.home > r.away) !== !!r.inverse ? 'home' : 'away';
    const text = (v: number, made?: string) => (r.pct ? `${Math.round(v)}%${made ? ` (${made})` : ''}` : String(v));
    out.push({
      key: row.keys[0],
      label: row.label,
      home: text(r.home, r.homeText),
      away: text(r.away, r.awayText),
      share: r.home / sum,
      better,
    });
  }
  return out;
}

// ---------- shots ----------

/** Half-court geometry in meters; the basket sits near y = 0 (the baseline). */
export interface Court {
  width: number;
  half: number;
  basketY: number;
  backboardY: number;
  rim: number;
  threeR: number;
  cornerX: number;
  keyW: number;
  keyL: number;
  ftR: number;
  raR: number;
  /** y where the corner three line meets the arc. */
  cornerMeetY: number;
}

function court(c: Omit<Court, 'cornerMeetY'>): Court {
  return { ...c, cornerMeetY: c.basketY + Math.sqrt(c.threeR ** 2 - c.cornerX ** 2) };
}

/** FIBA: 28 × 15 m, 6.75 m arc, 4.9 m key. */
export const FIBA_COURT = court({
  width: 15, half: 14, basketY: 1.575, backboardY: 1.2, rim: 0.225,
  threeR: 6.75, cornerX: 6.6, keyW: 4.9, keyL: 5.8, ftR: 1.8, raR: 1.25,
});

/** NBA: 94 × 50 ft, 23 ft 9 in arc (22 ft in the corners), 16 ft key. */
export const NBA_COURT = court({
  width: 15.24, half: 14.33, basketY: 1.6, backboardY: 1.22, rim: 0.229,
  threeR: 7.24, cornerX: 6.71, keyW: 4.88, keyL: 5.79, ftR: 1.83, raR: 1.22,
});

export function courtFor(kind: 'nba' | 'fiba' | string | undefined): Court {
  return kind === 'nba' ? NBA_COURT : FIBA_COURT;
}

export type Zone = 'paint' | 'mid' | 'three';

export function zoneOf(s: Shot, c: Court = FIBA_COURT): Zone {
  if (s.value === 3) return 'three';
  if (Math.abs(s.x) <= c.keyW / 2 && s.y <= c.keyL) return 'paint';
  return 'mid';
}

export interface MadeAtt {
  made: number;
  att: number;
}

export function zoneStats(shots: Shot[], c: Court = FIBA_COURT): Record<Zone | 'all', MadeAtt> {
  const out: Record<Zone | 'all', MadeAtt> = {
    paint: { made: 0, att: 0 },
    mid: { made: 0, att: 0 },
    three: { made: 0, att: 0 },
    all: { made: 0, att: 0 },
  };
  for (const s of shots) {
    for (const k of [zoneOf(s, c), 'all'] as const) {
      out[k].att++;
      if (s.made) out[k].made++;
    }
  }
  return out;
}

export const pct = (m: MadeAtt) => (m.att ? `${Math.round((m.made / m.att) * 100)}%` : '–');
