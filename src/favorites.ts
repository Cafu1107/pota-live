/**
 * Favorite teams and players, kept on the device. A small external store
 * read with useSyncExternalStore, so every screen that shows a star stays in
 * step without threading state through the domain context.
 */
import { useSyncExternalStore } from 'react';
import { clubName, type Game } from './domain';
import { OFFERED } from './leagueChoice';

export interface FavoriteTeam {
  leagueId: string;
  id: string;
  name: string;
  logo?: string;
}

export interface FavoritePlayer {
  leagueId: string;
  id: string;
  name: string;
  photo?: string;
  teamName?: string;
  teamLogo?: string;
}

export interface Favorites {
  teams: FavoriteTeam[];
  players: FavoritePlayer[];
}

const KEY = 'pota-live:favorites:v1';
/** Favorites from a league the app no longer offers (the Turkish league) are dropped. */
const offered = (id: unknown) => (OFFERED as readonly unknown[]).includes(id);
const EMPTY: Favorites = { teams: [], players: [] };

function read(): Favorites {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return EMPTY;
    const v = JSON.parse(raw) as Partial<Favorites>;
    return {
      teams: Array.isArray(v.teams) ? v.teams.filter((t) => t && offered(t.leagueId) && t.id) : [],
      players: Array.isArray(v.players) ? v.players.filter((p) => p && offered(p.leagueId) && p.id) : [],
    };
  } catch {
    return EMPTY;
  }
}

let current = read();
const listeners = new Set<() => void>();

function commit(next: Favorites) {
  current = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* private mode: favorites last for this visit */
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    current = read();
    listener();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

/** The current favorites, for code outside React rendering. */
export function readFavorites(): Favorites {
  return current;
}

export function useFavorites(): Favorites {
  return useSyncExternalStore(subscribe, () => current);
}

const same = (a: { leagueId: string; id: string }, leagueId: string, id: string) => a.leagueId === leagueId && a.id === id;

export function isFavoriteTeam(f: Favorites, leagueId: string, id: string) {
  return f.teams.some((t) => same(t, leagueId, id));
}

export function isFavoritePlayer(f: Favorites, leagueId: string, id: string) {
  return f.players.some((p) => same(p, leagueId, id));
}

/** Adds or removes the team; returns true when it is now a favorite. */
export function toggleFavoriteTeam(team: FavoriteTeam): boolean {
  const on = isFavoriteTeam(current, team.leagueId, team.id);
  commit({
    ...current,
    teams: on ? current.teams.filter((t) => !same(t, team.leagueId, team.id)) : [...current.teams, team],
  });
  return !on;
}

/** Adds or removes the player; returns true when it is now a favorite. */
export function toggleFavoritePlayer(player: FavoritePlayer): boolean {
  const on = isFavoritePlayer(current, player.leagueId, player.id);
  commit({
    ...current,
    players: on ? current.players.filter((p) => !same(p, player.leagueId, player.id)) : [...current.players, player],
  });
  return !on;
}

/** The game is played by a favorite club: by feed id, or by name where feeds disagree on ids. */
export function playsIn(t: FavoriteTeam, g: Game): boolean {
  return (
    g.leagueId === t.leagueId &&
    [g.home.team, g.away.team].some((x) => x.id === t.id || clubName(x).toLowerCase() === t.name.toLowerCase())
  );
}

export function hasFavoriteTeam(f: Favorites, g: Game): boolean {
  return f.teams.some((t) => playsIn(t, g));
}
