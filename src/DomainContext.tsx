import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Toast } from '@wearables-ui-toolkit/mrbd';
import { useChosenLeagues } from './leagueChoice';
import { clutchNote, gameKey, isClutch, loadResults, loadSlate, milestone, spokenClutch, spokenUpdate, type Game } from './domain';
import { hasFavoriteTeam, readFavorites } from './favorites';
import { offline, retryDelay } from './retry';
import { readSavedSlate, saveSlate } from './savedSlate';
import { chosenLeagues } from './leagueChoice';
import { todayKey } from './pota/lib/time';
import { spokenSwing, swingNote, swingWatcher } from './swings';

type LoadState = 'loading' | 'ready' | 'error';

interface DomainValue {
  games: Game[];
  day: string | null;
  state: LoadState;
  /** Some leagues failed while others loaded. */
  partial: boolean;
  /** Leagues that did not answer on the last load. */
  missing: string[];
  updatedAt: number | null;
  /** The games on screen came from the device at launch and are not refreshed yet. */
  saved: boolean;
  followed: ReadonlySet<string>;
  isFollowed: (g: Game) => boolean;
  toggleFollow: (g: Game) => boolean;
  refresh: () => void;
  /** Finals from the two previous days; null until loaded. */
  results: Game[] | null;
  resultsFailed: boolean;
  /** Selected tab of the home pager; survives detail routes. */
  pageIndex: number;
  setPageIndex: (i: number) => void;
  findGame: (leagueId: string, id: string) => Game | undefined;
}

const DomainContext = createContext<DomainValue | null>(null);

const FOLLOW_KEY = 'pota-live:followed';
const LIVE_POLL_MS = 15_000;
const IDLE_POLL_MS = 120_000;

function readFollowed(): Set<string> {
  try {
    const raw = localStorage.getItem(FOLLOW_KEY);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

function speak(text: string) {
  if (!('speechSynthesis' in window)) return;
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    window.speechSynthesis.speak(u);
  } catch {
    /* speech is a bonus; the score is on screen */
  }
}

export function DomainProvider({ children }: { children: ReactNode }) {
  const [launch] = useState(() => readSavedSlate(chosenLeagues(), todayKey()));
  const [games, setGames] = useState<Game[]>(launch?.games ?? []);
  const [day, setDay] = useState<string | null>(launch?.day ?? null);
  const [state, setState] = useState<LoadState>(launch ? 'ready' : 'loading');
  const [saved, setSaved] = useState(launch !== null);
  const [partial, setPartial] = useState(false);
  const [missing, setMissing] = useState<string[]>([]);
  const [updatedAt, setUpdatedAt] = useState<number | null>(launch?.at ?? null);
  const [followed, setFollowed] = useState<Set<string>>(readFollowed);
  const [tick, setTick] = useState(0);
  const [results, setResults] = useState<Game[] | null>(null);
  const [resultsFailed, setResultsFailed] = useState(false);
  const [pageIndex, setPageIndex] = useState(0);

  // Results wait for today's slate: on the glasses' slow link the scores on
  // screen come first, the last two days after.
  // A league switched on or off: drop what is on screen and load the new set.
  const chosen = useChosenLeagues();
  const firstChoice = useRef(chosen);
  useEffect(() => {
    if (firstChoice.current === chosen) return;
    firstChoice.current = chosen;
    setGames([]);
    setSaved(false);
    setResults(null);
    setResultsFailed(false);
    setState('loading');
    setTick((t) => t + 1);
  }, [chosen]);

  // A list shown from the device does not count: the fresh one still comes first.
  const slateSettled = state !== 'loading' && !saved;
  useEffect(() => {
    if (!slateSettled) return;
    let cancelled = false;
    loadResults()
      .then((r) => !cancelled && setResults(r))
      .catch(() => !cancelled && setResultsFailed(true));
    return () => {
      cancelled = true;
    };
  }, [slateSettled]);

  const followedRef = useRef(followed);
  followedRef.current = followed;
  /** Last announced milestone per followed game, so each one is spoken once. */
  const announced = useRef(new Map<string, string | null>());
  /** "gameKey:period" pairs whose close finish was already announced. */
  const clutched = useRef(new Set<string>());
  const [swingOf] = useState(swingWatcher);

  const announce = useCallback((next: Game[]) => {
    for (const g of next) {
      const key = gameKey(g);
      const m = milestone(g);
      const seen = announced.current.has(key);
      const prev = announced.current.get(key);
      announced.current.set(key, m);
      if (seen && m && m !== prev && followedRef.current.has(key)) speak(spokenUpdate(g));
      // A close finish is worth a heads-up for followed games and favorite clubs alike,
      // once per period (overtime gets its own). Not on first sight: the user is looking.
      const close = `${key}:${g.period ?? 0}`;
      const swing = swingOf(g);
      if (isClutch(g) && !clutched.current.has(close)) {
        clutched.current.add(close);
        if (seen && (followedRef.current.has(key) || hasFavoriteTeam(readFavorites(), g))) {
          speak(spokenClutch(g));
          Toast.show(clutchNote(g));
        }
      } else if (swing && !m && followedRef.current.has(key)) {
        // A big run or comeback, for followed games only; the break and the close finish come first.
        speak(spokenSwing(g, swing));
        Toast.show(swingNote(g, swing));
      }
    }
  }, [swingOf]);

  useEffect(() => {
    let cancelled = false;
    let timer: number | undefined;
    let failures = 0;

    const run = async () => {
      window.clearTimeout(timer);
      if (document.hidden || offline()) return;
      try {
        const slate = await loadSlate();
        if (cancelled) return;
        const down = slate.failed > 0 && slate.games.length === 0;
        failures = down ? failures + 1 : 0;
        setPartial(slate.failed > 0);
        setMissing((m) => (m.join() === slate.missing.join() ? m : slate.missing));
        if (down) {
          // Nothing answered: keep what is on screen (saved or older) and say so.
          setState((s) => (s === 'ready' ? s : 'error'));
        } else {
          announce(slate.games);
          setGames(slate.games);
          setDay(slate.day);
          setSaved(false);
          setUpdatedAt(Date.now());
          setState('ready');
          if (slate.failed === 0) saveSlate(chosenLeagues(), slate.day, slate.games);
        }
        const anyLive = slate.games.some((g) => g.status === 'live');
        timer = window.setTimeout(run, failures ? retryDelay(failures) : anyLive ? LIVE_POLL_MS : IDLE_POLL_MS);
      } catch {
        if (cancelled) return;
        setState((s) => (s === 'ready' ? s : 'error'));
        timer = window.setTimeout(run, retryDelay(++failures));
      }
    };

    // Poll only while the app is on screen; resume with a fresh load.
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
  }, [announce, tick]);

  const toggleFollow = useCallback((g: Game) => {
    const key = gameKey(g);
    const next = new Set(followedRef.current);
    const nowFollowing = !next.has(key);
    if (nowFollowing) next.add(key);
    else next.delete(key);
    followedRef.current = next;
    setFollowed(next);
    try {
      localStorage.setItem(FOLLOW_KEY, JSON.stringify([...next]));
    } catch {
      /* private mode: following still works for this session */
    }
    return nowFollowing;
  }, []);

  const refresh = useCallback(() => {
    setState((s) => (s === 'error' ? 'loading' : s));
    setTick((t) => t + 1);
  }, []);

  const value = useMemo<DomainValue>(
    () => ({
      games,
      day,
      state,
      partial,
      missing,
      updatedAt,
      saved,
      followed,
      isFollowed: (g) => followed.has(gameKey(g)),
      toggleFollow,
      refresh,
      results,
      resultsFailed,
      pageIndex,
      setPageIndex,
      findGame: (leagueId, id) =>
        games.find((g) => g.leagueId === leagueId && g.id === id) ??
        results?.find((g) => g.leagueId === leagueId && g.id === id),
    }),
    [games, day, state, partial, missing, updatedAt, saved, followed, toggleFollow, refresh, results, resultsFailed, pageIndex],
  );

  return <DomainContext.Provider value={value}>{children}</DomainContext.Provider>;
}

export function useDomain(): DomainValue {
  const v = useContext(DomainContext);
  if (!v) throw new Error('useDomain needs DomainProvider');
  return v;
}
