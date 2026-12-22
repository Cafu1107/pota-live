/**
 * Wait before the next try after `failures` failed polls in a row:
 * 5 s, 10 s, 20 s, 40 s, then 60 s. A short outage is bridged quickly, a
 * long one (the proxy is down) doesn't make every open screen hammer it.
 */
export function retryDelay(failures: number): number {
  return Math.min(60_000, 5_000 * 2 ** Math.max(0, failures - 1));
}

/** True when the browser knows it has no network at all. */
export function offline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}
