import type { Game } from './domain';

/**
 * The last score list, kept on the device so the next launch shows it at once
 * (marked as saved) while the fresh one loads. Older than six hours, for
 * another league choice or for a day that has passed, it is not shown.
 */
const KEY = 'pota-live:slate:v1';
export const SAVED_MAX_AGE_MS = 6 * 60 * 60 * 1000;

export interface SavedSlate {
  at: number;
  day: string;
  leagues: string;
  games: Game[];
}

export function readSavedSlate(leagues: readonly string[], today: string, now = Date.now()): SavedSlate | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as SavedSlate;
    if (!Array.isArray(s.games) || s.games.length === 0) return null;
    if (s.leagues !== leagues.join() || s.day < today) return null;
    if (!(now - s.at >= 0 && now - s.at < SAVED_MAX_AGE_MS)) return null;
    return s;
  } catch {
    return null;
  }
}

export function saveSlate(leagues: readonly string[], day: string, games: Game[], at = Date.now()) {
  try {
    if (games.length === 0) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, JSON.stringify({ at, day, leagues: leagues.join(), games } satisfies SavedSlate));
  } catch {
    /* full or private storage: the next launch just waits for the network */
  }
}

/** "SAVED JUST NOW", "SAVED 4 MIN AGO", "SAVED 2 H AGO". */
export function savedLabel(at: number, now = Date.now()): string {
  const min = Math.max(0, Math.round((now - at) / 60_000));
  if (min < 1) return 'SAVED JUST NOW';
  if (min < 60) return `SAVED ${min} MIN AGO`;
  return `SAVED ${Math.round(min / 60)} H AGO`;
}
