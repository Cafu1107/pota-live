// Runs and comebacks, read from nothing but the scores of successive polls.
// The score list has no play-by-play, so this only claims what the scores prove:
// when both teams scored between two polls, their order is unknown and a run starts over.
import { matchup, sidesOf, teamCode, teamLabel, type Game } from './domain';

type Side = 'home' | 'away';

/** Unanswered points worth a heads-up. */
export const RUN_POINTS = 10;
/** A deficit worth a heads-up once it is gone. */
export const COMEBACK_POINTS = 15;
/** More than this between two polls is a feed hiccup or a long pause: start over. */
const JUMP = 12;
/** A correction ("that was a two") takes back at most this much. */
const CORRECTION = 3;

export type Swing = { kind: 'run' | 'comeback'; side: Side; points: number };

interface Track {
  home: number;
  away: number;
  run: { side: Side; points: number; told: boolean } | null;
  /** The biggest deficit each side has faced since its last comeback. */
  down: Record<Side, number>;
}

const other = (s: Side): Side => (s === 'home' ? 'away' : 'home');

/** Follows games from poll to poll; returns a swing once, on the poll that completes it. */
export function swingWatcher(): (g: Game) => Swing | null {
  const tracks = new Map<string, Track>();

  return (g) => {
    const key = `${g.leagueId}:${g.id}`;
    if (g.status !== 'live') {
      tracks.delete(key);
      return null;
    }
    const now = { home: g.home.score ?? 0, away: g.away.score ?? 0 };
    const deficit = (s: Side) => Math.max(0, now[other(s)] - now[s]);
    const t = tracks.get(key);
    const gain = { home: now.home - (t?.home ?? 0), away: now.away - (t?.away ?? 0) };
    const steady = (s: Side) => gain[s] >= -CORRECTION && gain[s] <= JUMP;
    if (!t || !steady('home') || !steady('away')) {
      tracks.set(key, { ...now, run: null, down: { home: deficit('home'), away: deficit('away') } });
      return null;
    }
    t.home = now.home;
    t.away = now.away;

    const scorer: Side | null = gain.home > 0 && gain.away === 0 ? 'home' : gain.away > 0 && gain.home === 0 ? 'away' : null;
    if (scorer) {
      if (t.run?.side === scorer) t.run.points += gain[scorer];
      else t.run = { side: scorer, points: gain[scorer], told: false };
    } else if (gain.home !== 0 || gain.away !== 0) {
      t.run = null;
    }

    let swing: Swing | null = null;
    if (t.run && !t.run.told && t.run.points >= RUN_POINTS) {
      t.run.told = true;
      swing = { kind: 'run', side: t.run.side, points: t.run.points };
    }
    for (const s of ['home', 'away'] as const) {
      t.down[s] = Math.max(t.down[s], deficit(s));
      if (deficit(s) === 0 && now[s] > 0) {
        // The bigger story when both happen at once.
        if (t.down[s] >= COMEBACK_POINTS) swing = { kind: 'comeback', side: s, points: t.down[s] };
        if (now[s] > now[other(s)] || swing?.side === s) t.down[s] = 0;
      }
    }
    return swing;
  };
}

/** "Lakers have scored the last 10 points. Nuggets 80, Lakers 92." */
export function spokenSwing(g: Game, w: Swing): string {
  const team = teamLabel(g[w.side]);
  const score = sidesOf(g)
    .map((s) => `${teamLabel(g[s])} ${g[s].score ?? 0}`)
    .join(', ');
  if (w.kind === 'run') return `${team} have scored the last ${w.points} points. ${score}.`;
  const tied = g.home.score === g.away.score;
  return `Comeback. ${team} were ${w.points} down and ${tied ? 'have tied it' : 'now lead'}. ${score}.`;
}

/** "LAL on a 10–0 run · DEN 80–92 LAL", for the on-screen toast. */
export function swingNote(g: Game, w: Swing): string {
  const team = teamCode(g[w.side]);
  return `${w.kind === 'run' ? `${team} on a ${w.points}–0 run` : `${team} back from ${w.points} down`} · ${matchup(g)}`;
}
