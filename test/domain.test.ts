import { describe, expect, it } from 'vitest';
import {
  clutchNote,
  countryName,
  freshestGame,
  isClutch,
  matchup,
  milestone,
  periodTag,
  periodWords,
  sidesOf,
  spokenClutch,
  spokenUpdate,
  type GameDetail,
} from '../src/domain';
import { game } from './game';

describe('isClutch', () => {
  it('is the last two minutes of the fourth within five points', () => {
    expect(isClutch(game({ hs: 101, as: 99 }))).toBe(true);
    expect(isClutch(game({ hs: 101, as: 96 }))).toBe(true);
    expect(isClutch(game({ hs: 101, as: 95 }))).toBe(false);
    expect(isClutch(game({ hs: 101, as: 99, clock: '2:01' }))).toBe(false);
    expect(isClutch(game({ hs: 101, as: 99, clock: '2:00' }))).toBe(true);
  });
  it('counts overtime and the second half of a college game', () => {
    expect(isClutch(game({ hs: 110, as: 110, period: 5, clock: '0:30' }))).toBe(true);
    expect(isClutch(game({ leagueId: 'ncaam', period: 2, clock: '1:00', hs: 60, as: 58 }))).toBe(true);
    expect(isClutch(game({ leagueId: 'ncaam', period: 1, clock: '1:00', hs: 30, as: 28 }))).toBe(false);
  });
  it('is never true earlier, on a break, at 0:00 or when not live', () => {
    expect(isClutch(game({ period: 3, hs: 80, as: 80 }))).toBe(false);
    expect(isClutch(game({ isBreak: true, hs: 80, as: 80 }))).toBe(false);
    expect(isClutch(game({ clock: '0:00', hs: 80, as: 80 }))).toBe(false);
    expect(isClutch(game({ clock: '', hs: 80, as: 80 }))).toBe(false);
    expect(isClutch(game({ status: 'final', hs: 80, as: 80 }))).toBe(false);
  });
});

describe('sides and words', () => {
  it('puts the visitors first in US leagues and the hosts first in Europe', () => {
    expect(sidesOf({ leagueId: 'nba' })).toEqual(['away', 'home']);
    expect(sidesOf({ leagueId: 'euroleague' })).toEqual(['home', 'away']);
    expect(matchup(game({ status: 'scheduled' }))).toBe('DEN @ LAL');
    expect(matchup(game({ hs: 101, as: 99 }))).toBe('DEN 99–101 LAL');
    expect(matchup(game({ leagueId: 'euroleague', status: 'scheduled' }))).toBe('LAL – DEN');
  });
  it('names periods by league', () => {
    expect([1, 4, 5, 6].map((p) => periodTag('nba', p))).toEqual(['Q1', 'Q4', 'OT', 'OT2']);
    expect([1, 2, 3].map((p) => periodTag('ncaam', p))).toEqual(['H1', 'H2', 'OT']);
    expect(periodWords('nba', 3)).toBe('third quarter');
    expect(periodWords('ncaam', 2)).toBe('second half');
    expect(periodWords('euroleague', 5)).toBe('overtime');
  });
  it('shortens long country names', () => {
    expect(countryName('United States of America')).toBe('USA');
    expect(countryName('Bosnia and Herzegovina')).toBe('Bosnia');
    expect(countryName(undefined)).toBeUndefined();
    expect(countryName('Atlantis')).toBe('Atlantis');
  });
});

describe('spoken updates', () => {
  it('reads breaks, halftime and the final', () => {
    expect(spokenUpdate(game({ isBreak: true, period: 3, hs: 80, as: 77 }))).toBe('End of third quarter. Nuggets 77, Lakers 80.');
    expect(spokenUpdate(game({ isHalftime: true, isBreak: true, period: 2, hs: 50, as: 52 }))).toBe('Halftime. Nuggets 52, Lakers 50.');
    expect(spokenUpdate(game({ status: 'final', hs: 110, as: 104 }))).toBe('Final. Nuggets 104, Lakers 110.');
  });
  it('reads a close finish', () => {
    const g = game({ hs: 101, as: 99 });
    expect(spokenClutch(g)).toBe('Close game. Nuggets 99, Lakers 101, 1:45 left in the fourth quarter.');
    expect(spokenClutch({ ...g, period: 5 })).toBe('Close game. Nuggets 99, Lakers 101, 1:45 left in overtime.');
    expect(clutchNote(g)).toBe('Close game · DEN 99–101 LAL · 1:45');
  });
  it('marks every break and the final once', () => {
    expect(milestone(game({ isBreak: true, period: 1 }))).toBe('break-1');
    expect(milestone(game({ status: 'final' }))).toBe('final');
    expect(milestone(game())).toBeNull();
  });
});

describe('freshestGame', () => {
  const detail = (plays: GameDetail['plays'], over = {}) => ({ game: game({ hs: 90, as: 88, ...over }), plays }) as GameDetail;
  it('takes the newer score from the play-by-play while live', () => {
    const g = freshestGame(detail([{ homeScore: 92, awayScore: 88 } as never]));
    expect([g.home.score, g.away.score]).toEqual([92, 88]);
  });
  it('keeps the header when it is ahead, or once the game is over', () => {
    expect(freshestGame(detail([{ homeScore: 88, awayScore: 88 } as never])).home.score).toBe(90);
    expect(freshestGame(detail([{ homeScore: 99, awayScore: 99 } as never], { status: 'final' })).home.score).toBe(90);
  });
});
