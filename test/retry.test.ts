import { describe, expect, it } from 'vitest';
import { retryDelay } from '../src/retry';
import { readSavedSlate, SAVED_MAX_AGE_MS, savedLabel, saveSlate } from '../src/savedSlate';
import { game } from './game';

describe('retryDelay', () => {
  it('doubles from 5 s and stops at a minute', () => {
    expect([1, 2, 3, 4, 5, 6, 20].map(retryDelay)).toEqual([5_000, 10_000, 20_000, 40_000, 60_000, 60_000, 60_000]);
  });
});

describe('saved slate', () => {
  const leagues = ['nba', 'euroleague'];
  const now = Date.parse('2026-12-22T20:00:00Z');
  it('comes back for the same leagues and day while it is fresh', () => {
    saveSlate(leagues, '2026-12-22', [game()], now);
    expect(readSavedSlate(leagues, '2026-12-22', now + 60_000)?.games).toHaveLength(1);
    expect(readSavedSlate(leagues, '2026-12-21', now)?.day).toBe('2026-12-22');
  });
  it('is dropped when old, for other leagues, for a past day or when empty', () => {
    saveSlate(leagues, '2026-12-22', [game()], now);
    expect(readSavedSlate(leagues, '2026-12-22', now + SAVED_MAX_AGE_MS)).toBeNull();
    expect(readSavedSlate(['nba'], '2026-12-22', now)).toBeNull();
    expect(readSavedSlate(leagues, '2026-12-23', now)).toBeNull();
    saveSlate(leagues, '2026-12-22', [], now);
    expect(readSavedSlate(leagues, '2026-12-22', now)).toBeNull();
  });
  it('survives broken storage', () => {
    localStorage.setItem('pota-live:slate:v1', '{oops');
    expect(readSavedSlate(leagues, '2026-12-22', now)).toBeNull();
  });
  it('says how old it is', () => {
    expect(savedLabel(now, now + 20_000)).toBe('SAVED JUST NOW');
    expect(savedLabel(now, now + 4 * 60_000)).toBe('SAVED 4 MIN AGO');
    expect(savedLabel(now, now + 130 * 60_000)).toBe('SAVED 2 H AGO');
  });
});
