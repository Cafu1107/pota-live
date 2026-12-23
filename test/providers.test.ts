// Runs the providers on real answers saved in test/fixtures (see scripts/record-fixture.mjs).
// Most checks compare parts of one game with each other (quarters, box score, plays, shots against
// the final score), so a renamed or moved field in a feed shows up without knowing the numbers.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getJson } from '../src/pota/data/http';
import { getLeague } from '../src/pota/data/leagues';
import { espnProvider } from '../src/pota/data/providers/espn';
import { euroleagueProvider } from '../src/pota/data/providers/euroleague';
import type { GameDetail, Side } from '../src/pota/data/types';

const SIDES: Side[] = ['home', 'away'];
const sum = (list: (number | undefined)[]) => list.reduce<number>((a, b) => a + (b ?? 0), 0);

interface Fixture {
  recordedAt: string;
  responses: Record<string, unknown>;
}
const FIXTURES = import.meta.glob<Fixture>('./fixtures/*.json', { eager: true, import: 'default' });

/** Answers fetch from one fixture; anything it does not hold is a 404. */
function replay(name: string) {
  const { recordedAt, responses } = FIXTURES[`./fixtures/${name}.json`];
  vi.setSystemTime(new Date(recordedAt));
  vi.stubGlobal('fetch', async (url: string) => {
    const body = responses[url.replace(/^.*\/proxy/, '')];
    return body === undefined ? new Response('', { status: 404 }) : new Response(JSON.stringify(body));
  });
}
const load = (name: string, league: string, id: string): Promise<GameDetail> => {
  replay(name);
  const def = getLeague(league)!;
  return (def.espnSlug ? espnProvider : euroleagueProvider).game(def, id);
};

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

const GAMES = [
  { file: 'el-final', league: 'euroleague', id: 'E2026_187', score: [73, 70], status: 'final', periods: 4 },
  { file: 'el-live-q2', league: 'euroleague', id: 'E2026_188', score: [30, 27], status: 'live', periods: 2 },
  { file: 'ec-live-q3', league: 'eurocup', id: 'U2026_172', score: [58, 72], status: 'live', periods: 3 },
  { file: 'ec-ended-still-live', league: 'eurocup', id: 'U2026_167', score: [87, 84], status: 'final', periods: 4 },
  { file: 'ec-three-overtimes', league: 'eurocup', id: 'U2026_156', score: [123, 129], status: 'final', periods: 7 },
  { file: 'nba-overtime', league: 'nba', id: '401910145', score: [108, 119], status: 'final', periods: 5 },
  { file: 'nbl-overtime', league: 'nbl', id: '401875318', score: [113, 123], status: 'final', periods: 5 },
] as const;

describe.each(GAMES)('$file', ({ file, league, id, score, status, periods }) => {
  it('has the right score, state and periods, and its parts agree', async () => {
    const d = await load(file, league, id);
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
  const { game } = await load('el-live-q2', 'euroleague', 'E2026_188');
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
