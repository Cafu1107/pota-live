import { useEffect, useState } from 'react';
import {
  loadGameDetail,
  loadPlayer,
  loadStandings,
  loadTeam,
  loadTeams,
  type GameDetail,
  type PlayerDetail,
  type StandingGroup,
  type TeamDetail,
  type TeamRef,
} from './domain';
import { offline, retryDelay } from './retry';

export type Remote<T> = { state: 'loading'; data?: T } | { state: 'ready'; data: T } | { state: 'error'; data?: T };

/** Screens kept in memory across routes; the oldest drop out first. */
export const CACHE_LIMIT = 40;
const cache = new Map<string, { data: unknown; at: number }>();

function remember(key: string, data: unknown) {
  cache.delete(key);
  cache.set(key, { data, at: Date.now() });
  while (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value as string);
}

function fromCache<T>(key: string): Remote<T> {
  const hit = cache.get(key);
  if (!hit) return { state: 'loading' };
  remember(key, hit.data);
  return { state: 'ready', data: hit.data as T };
}

/**
 * Loads `key` once, keeps it in memory across routes, and refreshes it every
 * `pollMs` while the screen is mounted and visible (0 = no polling).
 */
function useRemote<T>(key: string, load: () => Promise<T>, pollMs: (data: T | undefined) => number): Remote<T> {
  // The state remembers which key it belongs to: when the route moves to another
  // game or player, the previous one's data must not show while the next loads.
  const [slot, setSlot] = useState(() => ({ key, remote: fromCache<T>(key) }));
  let current = slot;
  if (slot.key !== key) {
    current = { key, remote: fromCache<T>(key) };
    setSlot(current);
  }

  useEffect(() => {
    let cancelled = false;
    let timer: number | undefined;
    let failures = 0;
    const set = (next: (r: Remote<T>) => Remote<T>) =>
      setSlot((s) => (s.key === key ? { key, remote: next(s.remote) } : s));
    const run = async () => {
      window.clearTimeout(timer);
      if (document.hidden || offline()) return;
      try {
        const data = await load();
        if (cancelled) return;
        failures = 0;
        remember(key, data);
        set(() => ({ state: 'ready', data }));
        const every = pollMs(data);
        if (every > 0) timer = window.setTimeout(run, every);
      } catch {
        if (cancelled) return;
        set((r) => ({ state: r.data !== undefined ? 'ready' : 'error', data: r.data }) as Remote<T>);
        timer = window.setTimeout(run, retryDelay(++failures));
      }
    };
    const onVisibility = () => {
      window.clearTimeout(timer);
      if (!document.hidden) void run();
    };
    void run();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('online', run);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('online', run);
    };
    // load/pollMs are stable per key
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return current.remote;
}

/** Box score, plays and leaders; refreshed every 10 s while the game is live. */
export function useGameDetail(leagueId: string, id: string): Remote<GameDetail> {
  return useRemote(
    `game:${leagueId}:${id}`,
    () => loadGameDetail(leagueId, id),
    (d) => (d?.game.status === 'live' ? 10_000 : 0),
  );
}

export function useStandings(leagueId: string): Remote<StandingGroup[]> {
  return useRemote(`table:${leagueId}`, () => loadStandings(leagueId), () => 0);
}

/** Club page: roster, season games and averages. */
export function useTeam(leagueId: string, teamId: string): Remote<TeamDetail> {
  return useRemote(`team:${leagueId}:${teamId}`, () => loadTeam(leagueId, teamId), () => 0);
}

/**
 * A player's season (bio, averages). Without a source id (some TBF box
 * scores) there is nothing to ask for and it resolves to null.
 */
export function usePlayer(leagueId: string, playerId: string | undefined): Remote<PlayerDetail | null> {
  return useRemote(
    `player:${leagueId}:${playerId ?? ''}`,
    () => (playerId ? loadPlayer(leagueId, playerId) : Promise.resolve(null)),
    () => 0,
  );
}

/** League clubs, used for their identity colors. */
export function useTeams(leagueId: string): Remote<TeamRef[]> {
  return useRemote(`teams:${leagueId}`, () => loadTeams(leagueId), () => 0);
}
