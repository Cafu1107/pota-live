import { useEffect, useState } from 'react';

// Set once a list has been drawn in full: from then on lists render whole, so a page
// that mounts again (coming back from a game) keeps its focus and scroll position.
let settled = false;

/**
 * How many rows of a long list to render: the first screenful at once, then a few
 * more in each following task. Each game card paints its own canvas background, so
 * the whole slate in one commit is one long task, most of a second on the glasses'
 * CPU, during which D-pad presses wait. Only the first list of the session is
 * staggered.
 */
export function useProgressiveCount(total: number, first = 4, step = 6): number {
  const [count, setCount] = useState(() => (settled ? Number.POSITIVE_INFINITY : first));
  useEffect(() => {
    if (total === 0) return;
    if (count >= total) {
      settled = true;
      return;
    }
    const timer = setTimeout(() => setCount((c) => c + step), 0);
    return () => clearTimeout(timer);
  }, [count, total, step]);
  return count;
}

// How far the launch has got: 0 at the first render, then one step per task.
let launchStage = 0;

/**
 * False until launch stage `n`, which comes `n` tasks after the first render; true
 * from then on, also for pages that mount later. The launch mounts the app frame, the
 * home pager and the first page in separate commits: the toolkit measures pagers and
 * scroll views and paints canvas backgrounds inside each commit, and all of it in one
 * commit is one long task (well over the 50 ms the glasses' budget allows).
 */
export function useLaunchStage(n: number): boolean {
  const [ready, setReady] = useState(launchStage >= n);
  useEffect(() => {
    if (ready) return;
    const timer = setTimeout(() => {
      launchStage = Math.max(launchStage, n);
      setReady(true);
    }, 0);
    return () => clearTimeout(timer);
  }, [ready, n]);
  return ready;
}
