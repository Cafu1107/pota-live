import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useDomain } from './DomainContext';
import type { VoiceApp } from './voice/tools';

/** Meta AI can drive the app on this device (WebMCP is on). */
export const voiceAvailable = () => typeof document.modelContext?.registerTool === 'function';

/**
 * Registers the Meta AI voice tools for as long as the app runs. The tools
 * read the app through a ref, so a call always sees what the screen shows,
 * never the state from when it was registered.
 */
export function VoiceTools() {
  const domain = useDomain();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const app = useRef<VoiceApp | null>(null);
  app.current = {
    games: domain.games,
    results: domain.results,
    day: domain.day,
    path: pathname,
    pageIndex: domain.pageIndex,
    isFollowed: domain.isFollowed,
    toggleFollow: domain.toggleFollow,
    setPageIndex: domain.setPageIndex,
    navigate: (to) => {
      if (to !== app.current?.path) navigate(to);
    },
  };

  useEffect(() => {
    const ctx = document.modelContext;
    if (!ctx || !voiceAvailable()) return; // no WebMCP: the D-pad does everything
    const ac = new AbortController();
    // Kept out of the first load: only glasses with WebMCP fetch the tools.
    void import('./voice/tools')
      .then(({ registerVoiceTools }) => {
        if (!ac.signal.aborted) return registerVoiceTools(ctx, () => app.current!, ac.signal);
      })
      .catch((err) => console.error('Voice tools failed to load', err));
    return () => ac.abort();
  }, []);

  return null;
}
