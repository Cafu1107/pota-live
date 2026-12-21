/**
 * Which leagues the wearer follows, kept on the device. The first four are on
 * by default; the rest can be switched on from Tables → Choose leagues.
 */
import { useSyncExternalStore } from 'react';

/** Every league on offer, in reading order. */
export const OFFERED = ['nba', 'euroleague', 'eurocup', 'bsl', 'gleague', 'ncaam', 'ncaaw', 'wnba', 'nbl'] as const;
export const DEFAULT_LEAGUES: readonly string[] = ['nba', 'euroleague', 'eurocup', 'bsl'];
/** College standings come as some thirty conferences, too many for a pager: scores only. */
export const NO_TABLE: readonly string[] = ['ncaam', 'ncaaw'];

const KEY = 'pota-live:leagues:v1';

function read(): readonly string[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT_LEAGUES;
    const saved = new Set(JSON.parse(raw) as string[]);
    const chosen = OFFERED.filter((id) => saved.has(id));
    return chosen.length > 0 ? chosen : DEFAULT_LEAGUES;
  } catch {
    return DEFAULT_LEAGUES;
  }
}

let current = read();
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The chosen league ids, in reading order. */
export const chosenLeagues = () => current;

export function useChosenLeagues(): readonly string[] {
  return useSyncExternalStore(subscribe, chosenLeagues);
}

/** Switches a league on or off. The last league stays on: an empty app shows nothing. */
export function setLeague(id: string, on: boolean): boolean {
  if (!(OFFERED as readonly string[]).includes(id)) return false;
  if (!on && current.length === 1 && current[0] === id) return false;
  const next = OFFERED.filter((x) => (x === id ? on : current.includes(x)));
  current = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* private mode: the choice lasts for this visit */
  }
  listeners.forEach((l) => l());
  return true;
}

/** Runs the callback whenever the choice changes; returns the unsubscribe. */
export const onLeaguesChange = (fn: () => void) => subscribe(fn);
