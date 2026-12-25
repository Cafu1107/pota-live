// Runs the providers on real answers saved in test/fixtures (see scripts/record-fixture.mjs).
// Most checks compare parts of one game with each other (quarters, box score, plays, shots against
// the final score), so a renamed or moved field in a feed shows up without knowing the numbers.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getJson } from '../src/pota/data/http';
import { getLeague } from '../src/pota/data/leagues';
import type { GameDetail, Side } from '../src/pota/data/types';
import { GAMES, loadGame, replay } from './replay';

const SIDES: Side[] = ['home', 'away'];
const sum = (list: (number | undefined)[]) => list.reduce<number>((a, b) => a + (b ?? 0), 0);

beforeEach(() => void vi.useFakeTimers({ toFake: ['Date'] }));
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function expectConsistent(d: GameDetail) {
  const { game, box, plays = [], shots = [] } = d;
  expect(d.missing).toEqual([]);
  if (game.status === 'live') {
    // The feeds of a running game answer a few seconds apart, so only a basket or two may differ.
    for (const side of SIDES) {
      expect(sum(game[side].periods)).toBe(game[side].score);
      expect(sum(box![side].players.map((p) => p.pts))).toBe(box![side].totals.pts);
      expect(Math.abs(box![side].totals.pts - game[side].score!)).toBeLessThanOrEqual(4);
      expect(Math.abs(sum(plays.filter((p) => p.side === side).map((p) => p.points)) - game[side].score!)).toBeLessThanOrEqual(4);
    }
    return;
  }
  const last = plays.filter((p) => p.homeScore !== undefined).at(-1)!;
  expect([last.homeScore, last.awayScore]).toEqual([game.home.score, game.away.score]);
  for (const side of SIDES) {
    const score = game[side].score;
    expect(sum(game[side].periods), `${side} quarters`).toBe(score);
    expect(box![side].totals.pts, `${side} box total`).toBe(score);
    expect(sum(box![side].players.map((p) => p.pts)), `${side} players`).toBe(score);
    expect(sum(plays.filter((p) => p.side === side).map((p) => p.points)), `${side} plays`).toBe(score);
    const made = shots.filter((s) => s.side === side && s.made);
    expect(sum(made.map((s) => s.value)) + box![side].totals.ftm, `${side} shots`).toBe(score);
    expect(box![side].players.filter((p) => p.starter)).toHaveLength(5);
  }
}

describe.each(GAMES)('$file', ({ file, score, status, periods }) => {
  it('has the right score, state and periods, and its parts agree', async () => {
    const d = await loadGame(file);
    expect([d.game.home.score, d.game.away.score]).toEqual(score);
    expect(d.game.status).toBe(status);
    expect(d.game.period).toBe(periods);
    expect(d.game.home.periods).toHaveLength(periods);
    expectConsistent(d);
    expect(Math.max(...d.plays!.map((p) => p.period))).toBe(periods);
    expect(Math.max(...d.shots!.map((s) => s.period ?? 0))).toBe(periods);
  });
});

it('a live EuroLeague game shows its clock', async () => {
  const { game } = await loadGame('el-live-q2');
  expect(game).toMatchObject({ clock: '07:56', isBreak: false, isHalftime: false });
});

it('asks again when the EuroLeague CDN hands out a stored XML answer', async () => {
  const urls: string[] = [];
  vi.stubGlobal('fetch', async (url: string) => {
    urls.push(url);
    return new Response(urls.length === 1 ? '<GameDetailsModel><GameCode>172</GameCode></GameDetailsModel>' : '{"gameCode":172}');
  });
  expect(await getJson('el', '/v2/xml-test')).toEqual({ gameCode: 172 });
  expect(urls).toHaveLength(2);
  expect(urls[1]).toMatch(/\/v2\/xml-test\?_=\d+$/);
});

it('asks EuroLeague directly for a while once the proxy is refused with 429', async () => {
  vi.resetModules();
  const fresh = await import('../src/pota/data/http');
  const urls: string[] = [];
  vi.stubGlobal('fetch', async (url: string) => {
    urls.push(url);
    return url.startsWith('https://api-live.euroleague.net/') ? new Response('{"ok":1}') : new Response('', { status: 429 });
  });
  expect(await fresh.getJson('el', '/v2/a', { x: 1 })).toEqual({ ok: 1 });
  expect(await fresh.getJson('el', '/v2/b')).toEqual({ ok: 1 });
  expect(urls.map((u) => u.replace(/^.*\/proxy/, 'proxy'))).toEqual(['proxy/el/v2/a?x=1', 'https://api-live.euroleague.net/v2/a?x=1&from=pota', 'https://api-live.euroleague.net/v2/b?from=pota']);
  await expect(fresh.getJson('espn', '/x')).rejects.toMatchObject({ status: 429 });
});

it('leaves EuroLeague alone for two minutes when it is over the limit there too', async () => {
  vi.resetModules();
  const fresh = await import('../src/pota/data/http');
  vi.useFakeTimers({ toFake: ['Date'] });
  const urls: string[] = [];
  vi.stubGlobal('fetch', async (url: string) => {
    urls.push(url.includes('euroleague.net') ? 'direct' : 'proxy');
    if (url.includes('euroleague.net')) throw new TypeError('Failed to fetch');
    return new Response('', { status: 429 });
  });
  await expect(fresh.getJson('el', '/v2/a')).rejects.toMatchObject({ status: 429 });
  await expect(fresh.getJson('el', '/v2/b')).rejects.toMatchObject({ status: 429 });
  expect(urls).toEqual(['proxy', 'direct', 'proxy']);
  vi.setSystemTime(Date.now() + 121_000);
  await expect(fresh.getJson('el', '/v2/c')).rejects.toMatchObject({ status: 429 });
  expect(urls).toEqual(['proxy', 'direct', 'proxy', 'proxy', 'direct']);
  vi.useRealTimers();
});

it('asks for the round list once in ten minutes', async () => {
  vi.resetModules();
  const fresh = await import('../src/pota/data/http');
  let n = 0;
  vi.stubGlobal('fetch', async () => new Response(`{"n":${++n}}`));
  await fresh.getJson('el', '/v2/rounds');
  expect(await fresh.getJson('el', '/v2/rounds')).toEqual({ n: 1 });
});

// Feed values seen on 2026-12-23: at half-time it already said Quarter 3 with an empty third quarter.
it.each([
  { feed: 'next quarter, no points yet', quarter: '3', a: [23, 49, 49, 0], b: [25, 57, 57, 0], period: 2, halftime: true },
  { feed: 'still the quarter that ended', quarter: '2', a: [23, 49, 0, 0], b: [25, 57, 0, 0], period: 2, halftime: true },
  { feed: 'next quarter after the first', quarter: '2', a: [23, 23, 0, 0], b: [25, 25, 0, 0], period: 1, halftime: false },
  { feed: 'no quarter at all, as in Milan v Paris', quarter: '', a: [23, 47, 74, 74], b: [27, 45, 61, 61], period: 3, halftime: false },
  { feed: 'next quarter after the third', quarter: '4', a: [23, 49, 66, 66], b: [25, 57, 76, 76], period: 3, halftime: false },
])('names the period that just ended in a break ($feed)', async ({ quarter, a, b, period, halftime }) => {
  vi.resetModules(); // forget the answers shared with the case before
  const fresh = await import('../src/pota/data/providers/euroleague');
  replay('el-live-q2');
  const recorded = globalThis.fetch;
  vi.stubGlobal('fetch', async (url: string) => {
    const res = await recorded(url);
    if (!url.includes('/api/Header')) return res;
    const quarters = Object.fromEntries([1, 2, 3, 4].flatMap((n) => [[`ScoreQuarter${n}A`, a[n - 1]], [`ScoreQuarter${n}B`, b[n - 1]]]));
    return new Response(JSON.stringify({ ...(await res.json()), ...quarters, Quarter: quarter, RemainingPartialTime: '00:00', ScoreA: String(Math.max(...a)), ScoreB: String(Math.max(...b)) }));
  });
  const { game } = await fresh.euroleagueProvider.game(getLeague('euroleague')!, 'E2026_188');
  expect(game).toMatchObject({ status: 'live', period, isBreak: true, isHalftime: halftime });
  expect(game.home.periods).toHaveLength(period);
});
