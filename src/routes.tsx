// Detail screens load on demand. The launch carries only the home pager, so the
// glasses' 500 Kbps link spends its first seconds on the scores the wearer
// opened the app for; the other screens follow in idle time.
import { lazy, Suspense, useEffect, type ComponentType, type ReactNode } from 'react';
import { StateView } from './components/StateView';
import { useDomain } from './DomainContext';

function page<K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) {
  let pending: Promise<{ default: ComponentType }> | undefined;
  const preload = () =>
    (pending ??= load()
      .then((m) => ({ default: m[name] }))
      .catch((err) => {
        pending = undefined; // let the next attempt fetch again
        throw err;
      }));
  const Component = lazy(preload);
  return { Component, preload };
}

export const pages = {
  game: page(() => import('./pages/GamePage'), 'GamePage'),
  box: page(() => import('./pages/BoxScorePage'), 'BoxScorePage'),
  player: page(() => import('./pages/PlayerPage'), 'PlayerPage'),
  profile: page(() => import('./pages/ProfilePage'), 'ProfilePage'),
  table: page(() => import('./pages/TablePage'), 'TablePage'),
  team: page(() => import('./pages/TeamPage'), 'TeamPage'),
  leagues: page(() => import('./pages/LeaguesPage'), 'LeaguesPage'),
};

/** A detail screen, with a loading state for the moment its code is still on the way. */
export function Screen({ of }: { of: keyof typeof pages }): ReactNode {
  const { Component } = pages[of];
  return (
    <Suspense fallback={<StateView kind="loading" title="Loading" />}>
      <Component />
    </Suspense>
  );
}

let prefetched = false;

/**
 * Fetches every detail screen once the scores are on screen and the page is
 * idle, game first since that is where a wearer goes next.
 */
export function prefetchScreens() {
  if (prefetched) return;
  prefetched = true;
  const idle = (fn: () => void) => {
    if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(fn, { timeout: 4000 });
    else setTimeout(fn, 1500);
  };
  idle(() => {
    void pages.game
      .preload()
      .then(() => Promise.all([pages.player.preload(), pages.table.preload(), pages.team.preload()]))
      .then(() => Promise.all([pages.box.preload(), pages.profile.preload()]))
      .catch(() => {
        // Offline or a stale deploy: each screen retries when it is opened.
        prefetched = false;
      });
  });
}

/** Starts the prefetch once the first scores have settled. */
export function PrefetchScreens() {
  const { state } = useDomain();
  useEffect(() => {
    if (state !== 'loading') prefetchScreens();
  }, [state]);
  return null;
}
