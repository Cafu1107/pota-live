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

export type Remote<T> = { state: 'loading'; data?: T } | { state: 'ready'; data: T } | { state: 'error'; data?: T };

const cache = new Map<string, { data: unknown; at: number }>();

/**
 * Loads `key` once, keeps it in memory across routes, and refreshes it every
 * `pollMs` while the screen is mounted and visible (0 = no polling).
 */
function useRemote<T>(key: string, load: () => Promise<T>, pollMs: (data: T | undefined) => number): Remote<T> {
  const hit = cache.get(key)?.data as T | undefined;
  const [remote, setRemote] = useState<Remote<T>>(hit ? { state: 'ready', data: hit } : { state: 'loading' });

  useEffect(() => {
    let cancelled = false;
    let timer: number | undefined;
    const run = async () => {
      if (document.hidden) return;
      try {
        const data = await load();
        if (cancelled) return;
        cache.set(key, { data, at: Date.now() });
        setRemote({ state: 'ready', data });
        const every = pollMs(data);
        if (every > 0) timer = window.setTimeout(run, every);
      } catch {
        if (cancelled) return;
        setRemote((r) => ({ state: r.data ? 'ready' : 'error', data: r.data }) as Remote<T>);
        timer = window.setTimeout(run, 30_000);
      }
    };
    const onVisibility = () => {
      window.clearTimeout(timer);
      if (!document.hidden) void run();
    };
    void run();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
    // load/pollMs are stable per key
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return remote;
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
