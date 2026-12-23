import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GameDetail, Play } from '../src/domain';
import * as domain from '../src/domain';
import { gameStory } from '../src/voice/story';
import { registerVoiceTools, type VoiceApp } from '../src/voice/tools';
import type { ModelContextTool } from '../src/voice/webmcp';
import { game } from './game';

/** "period clock home-away" lines as scoring plays. */
const plays = (...lines: string[]): Play[] => {
  let h = 0;
  let a = 0;
  return lines.map((line, i) => {
    const [period, clock, score] = line.split(' ');
    const [homeScore, awayScore] = score.split('-').map(Number);
    const side = homeScore > h ? 'home' : 'away';
    const points = homeScore - h + awayScore - a;
    [h, a] = [homeScore, awayScore];
    return { id: String(i), period: Number(period), clock, side, kind: 'two', made: true, points, text: '', homeScore, awayScore } as Play;
  });
};
const detail = (g: GameDetail['game'], rest: Partial<GameDetail> = {}): GameDetail => ({ game: g, updatedAt: 0, ...rest }) as GameDetail;
const leaders = [
  { key: 'pts', side: 'home', name: 'LeBron James', value: 28 },
  { key: 'pts', side: 'away', name: 'Nikola Jokic', value: 31 },
] as GameDetail['leaders'];

describe('gameStory', () => {
  it('tells a live run, a comeback and the top scorers, visitors first in the NBA', () => {
    const g = game({ hs: 88, as: 82 });
    const story = gameStory(g, detail(g, { leaders, plays: plays('1 6:00 0-14', '2 6:00 80-14', '3 2:00 80-82', '4 3:00 83-82', '4 2:00 88-82') }));
    expect(story).toEqual([
      'Lakers have scored the last 8 points.',
      'Lakers have come back from 14 down.',
      'Nikola Jokic has 31 for Nuggets, LeBron James has 28 for Lakers.',
    ]);
  });

  it('uses the past tense for a finished game and leaves the run out', () => {
    const g = game({ status: 'final', hs: 90, as: 88 });
    const story = gameStory(g, detail(g, { leaders, plays: plays('1 6:00 20-2', '3 2:00 80-80', '4 1:00 90-88') }));
    expect(story).toEqual(['Lakers led by as many as 18.', 'Nikola Jokic had 31 for Nuggets, LeBron James had 28 for Lakers.']);
  });

  it('says nothing it does not know', () => {
    const g = game({ hs: 10, as: 8 });
    expect(gameStory(g, detail(g))).toEqual([]);
    expect(gameStory(game({ status: 'scheduled' }), detail(g, { leaders }))).toEqual([]);
  });
});

describe('game_summary', () => {
  afterEach(() => vi.restoreAllMocks());

  async function tool(games = [game({ hs: 101, as: 99 })]) {
    const tools: ModelContextTool[] = [];
    const app = { games, results: [], day: null, path: '/', pageIndex: 0 } as unknown as VoiceApp;
    await registerVoiceTools({ registerTool: async (t: ModelContextTool) => void tools.push(t) } as never, () => app, new AbortController().signal);
    return tools.find((t) => t.name === 'game_summary')!;
  }

  it('adds the story to the score', async () => {
    const g = game({ hs: 101, as: 99 });
    vi.spyOn(domain, 'loadGameDetail').mockResolvedValue(detail(g, { leaders }));
    const r = (await (await tool()).execute({ team: 'Lakers' }, undefined as never)) as { summary: string };
    expect(r.summary).toBe('Nuggets 99, Lakers 101, 1:45 left in the fourth quarter (NBA). Nikola Jokic has 31 for Nuggets, LeBron James has 28 for Lakers.');
  });

  it('still answers with the score when the details fail', async () => {
    vi.spyOn(domain, 'loadGameDetail').mockRejectedValue(new Error('timeout'));
    const r = (await (await tool()).execute({ team: 'Lakers' }, undefined as never)) as { summary: string };
    expect(r.summary).toMatch(/^Nuggets 99, Lakers 101.*did not load\.$/);
  });
});
