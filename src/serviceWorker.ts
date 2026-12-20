/**
 * Registers the service worker that keeps the app's own files on the device
 * (production builds only). It never blocks startup: caching helps the next
 * launch, not this one. `?swreset` wipes the worker and its caches, the only
 * way to clear them on glasses, which have no DevTools.
 */
export function installServiceWorker() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const base = import.meta.env.BASE_URL;
  const params = new URLSearchParams(location.search);
  if (params.has('swreset')) {
    void (async () => {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.filter((r) => r.scope.endsWith(base)).map((r) => r.unregister()));
      const names = await caches.keys();
      await Promise.all(names.filter((n) => n.startsWith('pota-live-')).map((n) => caches.delete(n)));
      params.delete('swreset');
      const query = params.toString();
      location.replace(location.pathname + (query ? `?${query}` : '') + location.hash);
    })();
    return;
  }
  const register = () => {
    navigator.serviceWorker
      .register(`${base}sw.js`, { scope: base, updateViaCache: 'none' })
      .then((reg) => {
        // Glasses resume apps rather than reload them: look for a new build then too.
        document.addEventListener('visibilitychange', () => {
          if (!document.hidden) void reg.update().catch(() => {});
        });
      })
      .catch(() => {
        /* the app works the same without it */
      });
  };
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
}
