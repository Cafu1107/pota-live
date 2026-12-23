// "How is the Lakers game going?": a finished or running game in a few
// sentences, short enough to be read aloud.
import { buildFlow, currentRun, type Side } from '../analysis';
import { clubName, playedSorted, sidesOf, type Game, type GameDetail } from '../domain';

/** A lead worth mentioning, in points. */
const BIG_LEAD = 10;
const MANY_LEAD_CHANGES = 10;

const other = (s: Side): Side => (s === 'home' ? 'away' : 'home');

/** "LeBron James has 28 for the Lakers": the best scorer of a side, if the feed has a box score. */
function topScorer(detail: GameDetail, side: Side) {
  const best = detail.box && playedSorted(detail.box[side].players)[0];
  if (best && best.pts > 0) return { name: best.name, pts: best.pts };
  const leader = detail.leaders?.find((l) => l.key === 'pts' && l.side === side);
  return leader && leader.value > 0 ? { name: leader.name, pts: leader.value } : undefined;
}

/** What happened besides the score: the run, the swing and the top scorers. */
export function gameStory(game: Game, detail: GameDetail): string[] {
  if (game.status !== 'live' && game.status !== 'final') return [];
  const live = game.status === 'live';
  const name = (s: Side) => clubName(game[s].team);
  const out: string[] = [];

  const run = live ? currentRun(detail.plays) : null;
  if (run) out.push(`${name(run.side)} have scored the last ${run.for} points.`);

  const flow = buildFlow({ ...detail, game });
  const margin = (game.home.score ?? 0) - (game.away.score ?? 0);
  if (flow) {
    const ahead: Side = margin >= 0 ? 'home' : 'away';
    const behind = other(ahead);
    if (margin !== 0 && flow.biggest[behind] >= BIG_LEAD) {
      // The side that is ahead now was far behind: the story of the game.
      out.push(`${name(ahead)} ${live ? 'have come' : 'came'} back from ${flow.biggest[behind]} down.`);
    } else if (margin === 0 && Math.max(flow.biggest.home, flow.biggest.away) >= BIG_LEAD) {
      const led: Side = flow.biggest.home >= flow.biggest.away ? 'home' : 'away';
      out.push(`${name(led)} led by as many as ${flow.biggest[led]}.`);
    } else if (flow.biggest[ahead] >= BIG_LEAD && flow.biggest[ahead] >= Math.abs(margin) + 5) {
      out.push(`${name(ahead)} led by as many as ${flow.biggest[ahead]}.`);
    }
    if (flow.leadChanges >= MANY_LEAD_CHANGES) out.push(`The lead ${live ? 'has changed' : 'changed'} ${flow.leadChanges} times.`);
  }

  const scorers = sidesOf(game).flatMap((s) => {
    const top = topScorer(detail, s);
    return top ? [`${top.name} ${live ? 'has' : 'had'} ${top.pts} for ${name(s)}`] : [];
  });
  if (scorers.length) out.push(`${scorers.join(', ')}.`);
  return out;
}
