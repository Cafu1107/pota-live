import type { Game } from '../src/domain';

/** A game with sensible defaults; override what the test is about. */
export function game(over: Partial<Game> & { hs?: number; as?: number } = {}): Game {
  const { hs = 0, as = 0, ...rest } = over;
  return {
    id: 'g1',
    leagueId: 'nba',
    start: '2026-12-22T01:00:00Z',
    status: 'live',
    period: 4,
    clock: '1:45',
    home: { team: { id: 'lal', name: 'Los Angeles Lakers', short: 'Lakers', abbr: 'LAL' }, score: hs, periods: [] },
    away: { team: { id: 'den', name: 'Denver Nuggets', short: 'Nuggets', abbr: 'DEN' }, score: as, periods: [] },
    ...rest,
  };
}
