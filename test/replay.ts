// Real answers of whole games, saved by scripts/record-fixture.mjs and played back through the providers.
import { vi } from 'vitest';
import { getLeague } from '../src/pota/data/leagues';
import { espnProvider } from '../src/pota/data/providers/espn';
import { euroleagueProvider } from '../src/pota/data/providers/euroleague';
import type { GameDetail } from '../src/pota/data/types';

interface Fixture {
  recordedAt: string;
  responses: Record<string, unknown>;
}
const FIXTURES = import.meta.glob<Fixture>('./fixtures/*.json', { eager: true, import: 'default' });

export const GAMES = [
  { file: 'el-final', league: 'euroleague', id: 'E2026_187', score: [73, 70], status: 'final', periods: 4 },
  { file: 'el-live-q2', league: 'euroleague', id: 'E2026_188', score: [30, 27], status: 'live', periods: 2 },
  { file: 'ec-live-q3', league: 'eurocup', id: 'U2026_172', score: [58, 72], status: 'live', periods: 3 },
  { file: 'ec-ended-still-live', league: 'eurocup', id: 'U2026_167', score: [87, 84], status: 'final', periods: 4 },
  { file: 'ec-three-overtimes', league: 'eurocup', id: 'U2026_156', score: [123, 129], status: 'final', periods: 7 },
  { file: 'nba-overtime', league: 'nba', id: '401910145', score: [108, 119], status: 'final', periods: 5 },
  { file: 'nbl-overtime', league: 'nbl', id: '401875318', score: [113, 123], status: 'final', periods: 5 },
] as const;

/** Answers fetch from one fixture, at the time it was recorded; anything it does not hold is a 404. */
export function replay(name: string) {
  const { recordedAt, responses } = FIXTURES[`./fixtures/${name}.json`];
  vi.setSystemTime(new Date(recordedAt));
  vi.stubGlobal('fetch', async (url: string) => {
    const body = responses[url.replace(/^.*\/proxy/, '')];
    return body === undefined ? new Response('', { status: 404 }) : new Response(JSON.stringify(body));
  });
}

export function loadGame(name: string): Promise<GameDetail> {
  const { league, id } = GAMES.find((g) => g.file === name)!;
  replay(name);
  const def = getLeague(league)!;
  return (def.espnSlug ? espnProvider : euroleagueProvider).game(def, id);
}
