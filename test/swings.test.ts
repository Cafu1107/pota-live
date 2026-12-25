import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { currentRun } from '../src/analysis';
import type { Game, GameDetail } from '../src/domain';
import { spokenSwing, swingNote, swingWatcher, type Swing } from '../src/swings';
import { game } from './game';
import { loadGame } from './replay';

/** Feeds "home-away" scores as successive polls and returns what was reported at each. */
function watch(...scores: string[]): (Swing | null)[] {
  const w = swingWatcher();
  return scores.map((s) => {
    const [hs, as] = s.split('-').map(Number);
    return w(game({ hs, as, period: 3, clock: '5:00' }));
  });
}
const told = (list: (Swing | null)[]) => list.filter(Boolean);

describe('runs', () => {
  it('reports ten unanswered points once', () => {
    expect(watch('60-60', '63-60', '66-60', '68-60', '70-60', '73-60', '75-60')).toEqual([
      null, null, null, null, { kind: 'run', side: 'home', points: 10 }, null, null,
    ]);
  });
  it('starts over when the other side scores, also within the same poll', () => {
    expect(told(watch('60-60', '66-60', '68-62', '74-62', '74-64', '80-64'))).toEqual([]);
  });
  it('reports the next run of the same team', () => {
    expect(told(watch('0-0', '6-0', '10-0', '10-2', '16-2', '20-2'))).toHaveLength(2);
  });
  it('does not count points scored before the app was looking', () => {
    expect(told(watch('10-0', '12-0', '14-0'))).toEqual([]);
  });
});

describe('comebacks', () => {
  it('reports a tie or a lead after a deficit of fifteen', () => {
    expect(watch('40-58', '48-60', '55-61', '62-61').at(-1)).toEqual({ kind: 'comeback', side: 'home', points: 18 });
    expect(watch('58-43', '58-49', '60-55', '60-60').at(-1)).toEqual({ kind: 'comeback', side: 'away', points: 15 });
  });
  it('reports it once, and leaves out smaller deficits', () => {
    expect(told(watch('40-58', '48-60', '55-61', '61-61', '61-63', '63-63', '66-63'))).toHaveLength(1);
    expect(told(watch('46-60', '54-61', '61-62', '64-64'))).toEqual([]);
  });
});

describe('unsteady feeds', () => {
  it('makes nothing of a score that drops to zero and returns', () => {
    expect(told(watch('70-72', '0-72', '71-72', '71-74'))).toEqual([]);
    expect(told(watch('70-72', '0-0', '70-72'))).toEqual([]);
  });
  it('survives a small correction without inventing a run', () => {
    expect(told(watch('50-50', '56-50', '55-50', '59-50'))).toEqual([]);
  });
  it('forgets a game that is not live', () => {
    const w = swingWatcher();
    w(game({ hs: 40, as: 60 }));
    expect(w(game({ hs: 62, as: 60, status: 'final' }))).toBeNull();
    expect(w(game({ hs: 62, as: 60 }))).toBeNull();
  });
});

describe('words', () => {
  const g = game({ hs: 92, as: 80 });
  it('says and shows a run and a comeback, visitors first in the NBA', () => {
    const run: Swing = { kind: 'run', side: 'home', points: 10 };
    expect(spokenSwing(g, run)).toBe('Lakers have scored the last 10 points. Nuggets 80, Lakers 92.');
    expect(swingNote(g, run)).toBe('LAL on a 10–0 run · DEN 80–92 LAL');
    const back: Swing = { kind: 'comeback', side: 'home', points: 17 };
    expect(spokenSwing(g, back)).toBe('Comeback. Lakers were 17 down and now lead. Nuggets 80, Lakers 92.');
    expect(spokenSwing(game({ hs: 80, as: 80 }), back)).toContain('were 17 down and have tied it.');
    expect(swingNote(g, back)).toBe('LAL back from 17 down · DEN 80–92 LAL');
  });
});

// Real games polled every few plays: whatever is reported has to agree with the play-by-play.
describe('on recorded games', () => {
  beforeEach(() => void vi.useFakeTimers({ toFake: ['Date'] }));
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  function poll(d: GameDetail, every: number) {
    const w = swingWatcher();
    const plays = d.plays!.filter((p) => p.homeScore !== undefined && p.awayScore !== undefined);
    const out: { swing: Swing; seen: typeof plays }[] = [];
    for (let n = every; n <= plays.length; n += every) {
      const seen = plays.slice(0, n);
      const last = seen.at(-1)!;
      const g: Game = { ...d.game, status: 'live', home: { ...d.game.home, score: last.homeScore! }, away: { ...d.game.away, score: last.awayScore! } };
      const swing = w(g);
      if (swing) out.push({ swing, seen });
    }
    return out;
  }

  it.each(['el-final', 'ec-ended-still-live', 'ec-three-overtimes', 'nba-overtime', 'nbl-overtime'])('%s', async (file) => {
    const d = await loadGame(file);
    const margins = (list: { homeScore?: number; awayScore?: number }[], side: string) => list.map((p) => (side === 'home' ? 1 : -1) * (p.homeScore! - p.awayScore!));
    for (const every of [1, 2, 3, 5]) {
      const reported = poll(d, every);
      expect(reported.length).toBeLessThanOrEqual(10);
      for (const { swing, seen } of reported) {
        if (swing.kind === 'run') {
          expect(currentRun(seen)).toMatchObject({ side: swing.side });
          expect(currentRun(seen)!.for).toBeGreaterThanOrEqual(swing.points);
        } else {
          const m = margins(seen, swing.side);
          expect(m.at(-1)).toBeGreaterThanOrEqual(0);
          expect(Math.min(...m)).toBeLessThanOrEqual(-swing.points);
        }
      }
    }
    // Polled after every play nothing is hidden, so every real 10–0 run is found.
    const scored = d.plays!.filter((p) => p.made && (p.points ?? 0) > 0);
    let runs = 0;
    for (let i = 0, pts = 0; i < scored.length; i++) {
      pts = i > 0 && scored[i - 1].side === scored[i].side ? pts + scored[i].points! : scored[i].points!;
      if (pts >= 10 && pts - scored[i].points! < 10) runs++;
    }
    const all = poll(d, 1);
    expect(all.filter((x) => x.swing.kind === 'run').length).toBeGreaterThanOrEqual(runs - all.filter((x) => x.swing.kind === 'comeback').length);
  });
});
