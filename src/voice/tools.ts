/**
 * Meta AI voice tools (WebMCP). The wearer says "Hey Meta, what's the Lakers
 * score?" and Meta AI calls one of these. Every tool goes through the same
 * state and routes the D-pad uses, so the screen always agrees with the reply.
 *
 * Loaded only when the glasses expose document.modelContext, so the first
 * load of everyone else stays as small as it was.
 */
import { chosenLeagues, setLeague } from '../leagueChoice';
import {
  clubName,
  gameKey,
  formatPointInTime,
  freshestGame,
  LEAGUE_IDS,
  leagueName,
  loadGameDetail,
  loadStandings,
  ordinal,
  sidesOf,
  teamCode,
  type Game,
  type StandingGroup,
  type TeamRef,
  periodsOf,
  periodWords,
} from '../domain';
import { todayKey } from '../pota/lib/time';
import { isFavoriteTeam, readFavorites, toggleFavoriteTeam } from '../favorites';
import { gameStory } from './story';
import type { ModelContext, ModelContextTool } from './webmcp';

/** What the tools need from the running app, read fresh on every call. */
export interface VoiceApp {
  games: Game[];
  results: Game[] | null;
  day: string | null;
  path: string;
  pageIndex: number;
  isFollowed: (g: Game) => boolean;
  toggleFollow: (g: Game) => boolean;
  navigate: (to: string) => void;
  setPageIndex: (i: number) => void;
}

type Getter = () => VoiceApp;

// ---------- matching what the wearer said ----------

const norm = (s: string) =>
  s
    .toLocaleLowerCase('tr')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** Nicknames people say aloud that no feed spells out. */
const ALIASES: Record<string, string> = {
  sixers: '76ers', cavs: 'cavaliers', mavs: 'mavericks', wolves: 'timberwolves', blazers: 'trail blazers',
  knicks: 'knicks', dubs: 'warriors', fener: 'fenerbahce', efes: 'anadolu efes', barca: 'barcelona',
  real: 'real madrid', olympiakos: 'olympiacos', pana: 'panathinaikos', partizan: 'partizan', zalgiris: 'zalgiris',
  bjk: 'besiktas', gs: 'galatasaray', cimbom: 'galatasaray',
};

const LEAGUE_WORDS: Array<[RegExp, string]> = [
  [/\bwnba\b/, 'wnba'],
  [/\bg ?league\b|development/, 'gleague'],
  [/\bncaaw\b|(ncaa|college).*wom[ae]n|wom[ae]n.*(ncaa|college)/, 'ncaaw'],
  [/\bncaa\b|ncaam|college/, 'ncaam'],
  [/\bnbl\b|australia/, 'nbl'],
  [/\bnba\b/, 'nba'],
  [/euro ?league|\bel\b/, 'euroleague'],
  [/euro ?cup|\bec\b/, 'eurocup'],
];

/** "NBA", "Euro League", "WNBA" → league id, or null when not given; undefined when unknown. */
function leagueOf(input: unknown): string | null | undefined {
  if (typeof input !== 'string' || !input.trim()) return null;
  const q = norm(input);
  return LEAGUE_WORDS.find(([re]) => re.test(q))?.[1];
}

function teamWords(t: TeamRef): string[] {
  return [t.name, t.short, t.abbr, clubName(t), teamCode({ team: t, score: null, periods: [] })]
    .filter((x): x is string => !!x)
    .map(norm);
}

/** 3 exact, 2 every spoken word starts a word of the name, 1 substring, 0 no match. */
function teamScore(t: TeamRef, query: string): number {
  const q = ALIASES[query] ?? query;
  const names = teamWords(t);
  if (names.includes(q)) return 3;
  const qw = q.split(' ');
  if (names.some((n) => qw.every((w) => n.split(' ').some((nw) => nw.startsWith(w))))) return 2;
  if (q.length >= 4 && names.some((n) => n.includes(q))) return 1;
  return 0;
}

interface TeamHit {
  leagueId: string;
  team: TeamRef;
}

/** The clubs that best match the spoken name, one entry per club. */
function matchTeams(candidates: TeamHit[], spoken: string): TeamHit[] {
  const q = norm(spoken).replace(/^the /, '');
  if (!q) return [];
  let best = 0;
  const hits = new Map<string, TeamHit>();
  for (const c of candidates) {
    const s = teamScore(c.team, q);
    if (s === 0 || s < best) continue;
    if (s > best) {
      best = s;
      hits.clear();
    }
    hits.set(`${c.leagueId}:${c.team.id || clubName(c.team)}`, c);
  }
  return [...hits.values()];
}

const sidesOfGames = (games: Game[]): TeamHit[] =>
  games.flatMap((g) => [g.home.team, g.away.team].map((team) => ({ leagueId: g.leagueId, team })));

/** Every hit is the same club, as when it plays in two competitions under its own feed in each. */
const oneClub = (hits: TeamHit[]) => new Set(hits.map((h) => norm(clubName(h.team)))).size === 1;

const inGame = (g: Game, hit: TeamHit) =>
  g.leagueId === hit.leagueId &&
  [g.home.team, g.away.team].some((t) => (hit.team.id ? t.id === hit.team.id : clubName(t) === clubName(hit.team)));

// ---------- words for the reply ----------

function spokenClock(g: Game): string {
  if (g.isHalftime) return 'at halftime';
  const words = periodWords(g.leagueId, g.period ?? 0);
  const period = words === 'overtime' ? words : `the ${words}`;
  if (g.isBreak) return `after ${period}`;
  return g.clock?.trim() ? `${g.clock.trim()} left in ${period}` : `in ${period}`;
}

/** One sentence about a game, in the order its league reads it. */
export function spokenGame(g: Game): string {
  const [x, y] = sidesOf(g);
  const a = clubName(g[x].team);
  const b = clubName(g[y].team);
  const sa = g[x].score ?? 0;
  const sb = g[y].score ?? 0;
  const league = leagueName(g.leagueId);
  switch (g.status) {
    case 'live':
      return `${a} ${sa}, ${b} ${sb}, ${spokenClock(g)} (${league}).`;
    case 'final':
      return `Final: ${a} ${sa}, ${b} ${sb}${(g.period ?? 0) > periodsOf(g.leagueId) ? ' after overtime' : ''} (${league}).`;
    case 'scheduled':
      return `${a} ${x === 'away' ? 'at' : 'against'} ${b} tips off ${g.timeTbd ? 'at a time to be confirmed' : formatPointInTime(g.start)} (${league}).`;
    default:
      return `${a} against ${b} is ${g.status} (${league}).`;
  }
}

/** The compact facts Meta AI gets for each game; ids let a follow-up say "that one". */
function gameFacts(g: Game) {
  const [x, y] = sidesOf(g);
  return {
    id: gameKey(g),
    league: leagueName(g.leagueId),
    status: g.status,
    teams: [clubName(g[x].team), clubName(g[y].team)],
    score: g.status === 'live' || g.status === 'final' ? [g[x].score ?? 0, g[y].score ?? 0] : undefined,
    said: spokenGame(g),
  };
}

const problem = (message: string, suggestion: string) => ({ error: true, message, suggestion });

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

const LEAGUE_HINT = 'NBA, EuroLeague, EuroCup, G League, NCAA Men, NCAA Women, WNBA or NBL';

/** A league the wearer switched off has no games loaded; say so instead of "no games". */
function switchedOff(league: string | null) {
  if (!league || chosenLeagues().includes(league)) return null;
  return problem(`The ${leagueName(league)} is switched off in Pota Live.`, `Offer to switch it on with leagues_set.`);
}

function badLeague(input: unknown) {
  return problem(`${String(input)} is not a league Pota Live covers.`, `Offer the ${LEAGUE_HINT}.`);
}

const RELEVANCE: Record<Game['status'], number> = { live: 0, scheduled: 1, final: 2, postponed: 3, cancelled: 4 };

/**
 * The club's games, the one a wearer most likely means first: live, then the
 * next tip-off, then the latest result.
 */
function gamesFor(app: VoiceApp, hits: TeamHit[]): Game[] {
  const seen = new Set<string>();
  return [...app.games, ...(app.results ?? [])]
    .filter((g) => hits.some((h) => inGame(g, h)) && !seen.has(gameKey(g)) && !!seen.add(gameKey(g)))
    .sort((a, b) => {
      const r = RELEVANCE[a.status] - RELEVANCE[b.status];
      if (r) return r;
      const t = new Date(a.start).getTime() - new Date(b.start).getTime();
      return a.status === 'scheduled' ? t : -t;
    });
}

function findTeam(app: VoiceApp, spoken: string): TeamHit[] {
  return matchTeams(sidesOfGames([...app.games, ...(app.results ?? [])]), spoken);
}

function ambiguous(hits: TeamHit[]) {
  const names = hits.slice(0, 4).map((h) => `${clubName(h.team)} (${leagueName(h.leagueId)})`);
  return problem(`More than one team matches: ${names.join(', ')}.`, 'Ask the wearer which one they mean.');
}

/** A game by its id from an earlier reply, or by a team the wearer named. */
function pickGame(app: VoiceApp, input: Record<string, unknown>): Game | ReturnType<typeof problem> {
  const id = str(input.game_id);
  if (id) {
    const g = [...app.games, ...(app.results ?? [])].find((x) => gameKey(x) === id);
    if (g) return g;
  }
  const team = str(input.team);
  if (!team) return problem('No team or game was given.', 'Ask the wearer which team’s game they mean.');
  const hits = findTeam(app, team);
  if (hits.length === 0)
    return problem(`${team} has no game today or in the last two days.`, 'Offer to read today’s games instead.');
  if (!oneClub(hits)) return ambiguous(hits);
  return gamesFor(app, hits)[0];
}

const isProblem = (v: unknown): v is ReturnType<typeof problem> => !!v && typeof v === 'object' && 'error' in v;

// ---------- the tools ----------

function scoresTool(get: Getter): ModelContextTool {
  return {
    name: 'scores_get',
    description:
      'Basketball scores: live games, today’s upcoming games and the last two days’ results. Use for "what’s the Lakers score", "who’s playing tonight", "how did Fenerbahçe do". Optionally filter by a team or a league.',
    annotations: { readOnlyHint: true },
    inputSchema: {
      type: 'object',
      properties: {
        team: { type: 'string', description: 'A team the wearer named, e.g. "Lakers", "Real Madrid", "Efes".' },
        league: { type: 'string', description: `One of: ${LEAGUE_HINT}.` },
      },
    },
    execute: async (input) => {
      const app = get();
      const league = leagueOf(input.league);
      if (league === undefined) return badLeague(input.league);
      const off = switchedOff(league);
      if (off) return off;
      const team = str(input.team);
      if (team) {
        const hits = findTeam(app, team).filter((h) => !league || h.leagueId === league);
        if (hits.length === 0)
          return problem(`${team} has no game today or in the last two days.`, 'Offer to read today’s games instead.');
        if (!oneClub(hits)) return ambiguous(hits);
        const games = gamesFor(app, hits).slice(0, 3);
        return { summary: spokenGame(games[0]), games: games.map(gameFacts) };
      }
      const pool = app.games.filter((g) => !league || g.leagueId === league);
      if (pool.length === 0) {
        const where = league ? ` in the ${leagueName(league)}` : '';
        return { summary: `No games today or tomorrow${where}.`, games: [] };
      }
      const live = pool.filter((g) => g.status === 'live');
      const when = app.day && app.day !== todayKey() ? 'tomorrow' : 'today';
      const summary = live.length
        ? `${live.length} live ${live.length === 1 ? 'game' : 'games'}. ${live.slice(0, 3).map(spokenGame).join(' ')}`
        : `${pool.length} ${pool.length === 1 ? 'game' : 'games'} ${when}. ${pool.slice(0, 3).map(spokenGame).join(' ')}`;
      // Long slates are summed up; the screen holds the full list.
      return { summary, games: pool.slice(0, 8).map(gameFacts), more: Math.max(0, pool.length - 8) };
    },
  };
}

function summaryTool(get: Getter): ModelContextTool {
  return {
    name: 'game_summary',
    description:
      'How a live or finished game is going beyond the score: the current run, comebacks and top scorers. Use for "how is the Lakers game going", "what happened in the Efes game", "who is playing well".',
    annotations: { readOnlyHint: true },
    inputSchema: {
      type: 'object',
      properties: {
        team: { type: 'string', description: 'A team playing in the game.' },
        game_id: { type: 'string', description: 'A game id from an earlier result.' },
      },
    },
    execute: async (input, client) => {
      const g = pickGame(get(), input);
      if (isProblem(g)) return g;
      if (g.status !== 'live' && g.status !== 'final') return { summary: spokenGame(g), game: gameFacts(g) };
      try {
        const detail = await withTimeout(loadGameDetail(g.leagueId, g.id), 6000);
        client?.signal?.throwIfAborted();
        const now = freshestGame(detail);
        return { summary: [spokenGame(now), ...gameStory(now, detail)].join(' '), game: gameFacts(now) };
      } catch (err) {
        if (client?.signal?.aborted) throw err;
        // The score from the list is still a useful answer.
        return { summary: `${spokenGame(g)} The details did not load.`, game: gameFacts(g) };
      }
    },
  };
}

function showGameTool(get: Getter): ModelContextTool {
  return {
    name: 'game_show',
    description: 'Open a game on screen with its score, quarters and leaders. Use for "show me the Lakers game", "open that one".',
    inputSchema: {
      type: 'object',
      properties: {
        team: { type: 'string', description: 'A team playing in the game.' },
        game_id: { type: 'string', description: 'A game id from an earlier scores_get result.' },
      },
    },
    execute: async (input) => {
      const app = get();
      const g = pickGame(app, input);
      if (isProblem(g)) return g;
      app.navigate(`/game/${g.leagueId}/${encodeURIComponent(g.id)}`);
      return { summary: `Showing ${spokenGame(g)}`, game: gameFacts(g) };
    },
  };
}

function followTool(get: Getter): ModelContextTool {
  return {
    name: 'game_follow',
    description:
      'Follow or stop following a game. A followed game is read aloud at every break, at the final buzzer and in a close finish. Use for "follow the Celtics game", "stop following it".',
    inputSchema: {
      type: 'object',
      properties: {
        team: { type: 'string', description: 'A team playing in the game.' },
        game_id: { type: 'string', description: 'A game id from an earlier result.' },
        follow: { type: 'boolean', description: 'false to stop following. Defaults to true.' },
      },
    },
    execute: async (input) => {
      const app = get();
      const g = pickGame(app, input);
      if (isProblem(g)) return g;
      const want = input.follow !== false;
      if (want && (g.status === 'final' || g.status === 'cancelled' || g.status === 'postponed'))
        return problem(`That game is ${g.status}; there is nothing left to follow.`, 'Read the result instead.');
      if (app.isFollowed(g) !== want) app.toggleFollow(g);
      app.navigate(`/game/${g.leagueId}/${encodeURIComponent(g.id)}`);
      const [x, y] = sidesOf(g);
      const name = `${clubName(g[x].team)} and ${clubName(g[y].team)}`;
      return {
        summary: want
          ? `Following ${name}. You'll hear the score at every break.`
          : `Stopped following ${name}.`,
        game: gameFacts(g),
        following: want,
      };
    },
  };
}

/** "the Eastern Conference", "Group D of the EuroCup" (groups named by letter), or the league. */
function groupLabel(name: string | undefined, leagueId: string): string {
  if (!name) return `the ${leagueName(leagueId)}`;
  return name.length <= 2 ? `Group ${name} of the ${leagueName(leagueId)}` : `the ${name}`;
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([p, new Promise<T>((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))]);
}

async function standingsOf(leagueId: string, signal?: AbortSignal): Promise<StandingGroup[]> {
  const groups = await loadStandings(leagueId);
  signal?.throwIfAborted();
  return groups;
}

function standingsTool(get: Getter): ModelContextTool {
  return {
    name: 'standings_get',
    description:
      'League table, and where a team stands in it; opens the table on screen. Use for "where are the Celtics in the standings", "show the EuroLeague table".',
    inputSchema: {
      type: 'object',
      properties: {
        league: { type: 'string', description: `One of: ${LEAGUE_HINT}.` },
        team: { type: 'string', description: 'A team to find in the table.' },
      },
    },
    execute: async (input, client) => {
      const app = get();
      const league = leagueOf(input.league);
      if (league === undefined) return badLeague(input.league);
      const team = str(input.team);
      // A team alone searches every table: some clubs play two competitions.
      const leagues = league ? [league] : team ? [...chosenLeagues()] : null;
      if (!leagues) return problem('No league or team was given.', `Ask which table: ${LEAGUE_HINT}.`);

      const tables = await Promise.allSettled(leagues.map((id) => withTimeout(standingsOf(id, client?.signal), 6000)));
      const loaded = leagues
        .map((id, i) => ({ id, r: tables[i] }))
        .filter((t): t is { id: string; r: PromiseFulfilledResult<StandingGroup[]> } => t.r.status === 'fulfilled');
      if (loaded.length === 0) return problem('The standings did not load.', 'Try again in a moment.');

      if (team) {
        const candidates = loaded.flatMap(({ id, r }) =>
          r.value.flatMap((g) => g.rows.map((row) => ({ leagueId: id, team: row.team }))),
        );
        const hits = matchTeams(candidates, team);
        if (hits.length === 0) {
          const where = league ? `the ${leagueName(league)} table` : 'any table';
          return problem(`${team} is not in ${where}.`, 'Ask the wearer to name the team again.');
        }
        if (!oneClub(hits)) return ambiguous(hits);
        const places = hits.flatMap((hit) => {
          const groups = loaded.find((t) => t.id === hit.leagueId)?.r.value ?? [];
          const group = groups.find((g) => g.rows.some((row) => row.team.id === hit.team.id));
          const row = group?.rows.find((r) => r.team.id === hit.team.id);
          return group && row ? [{ leagueId: hit.leagueId, group, row }] : [];
        });
        const first = places[0];
        app.navigate(`/table/${first.leagueId}`);
        const said = places.map(({ leagueId, group, row }) => {
          return `${ordinal(row.rank)} in ${groupLabel(group.name, leagueId)} at ${row.w} and ${row.l}`;
        });
        return {
          summary: `${clubName(first.row.team)} are ${said.join(', and ')}.`,
          places: places.map(({ leagueId, group, row }) => ({
            league: leagueName(leagueId),
            group: group.name,
            rank: row.rank,
            wins: row.w,
            losses: row.l,
            streak: row.streak,
          })),
        };
      }

      const { id, r } = loaded[0];
      app.navigate(`/table/${id}`);
      const groups = r.value.map((g) => ({
        name: g.name,
        top: g.rows.slice(0, 5).map((row) => ({ rank: row.rank, team: clubName(row.team), wins: row.w, losses: row.l })),
      }));
      // One leader per conference or group; the screen carries the rest.
      const leaders = [...groups]
        .filter((g) => g.top[0])
        .sort((a, b) => (a.name ?? '').localeCompare(b.name ?? ''))
        .map((g) => `${g.top[0].team} lead ${groupLabel(g.name, id)} at ${g.top[0].wins} and ${g.top[0].losses}`);
      return {
        summary: leaders.length ? `${leaders.join('; ')}. The table is on screen.` : `The ${leagueName(id)} table is on screen.`,
        league: leagueName(id),
        groups,
      };
    },
  };
}

function favoriteTool(get: Getter): ModelContextTool {
  return {
    name: 'team_favorite',
    description:
      'Add a team to favorites, or remove it. Favorite teams lead the Today list and get close-finish alerts. Use for "add the Warriors to my favorites", "remove Efes from favorites".',
    inputSchema: {
      type: 'object',
      properties: {
        team: { type: 'string', description: 'The team the wearer named.' },
        league: { type: 'string', description: `Optional: ${LEAGUE_HINT}, when the name is ambiguous.` },
        favorite: { type: 'boolean', description: 'false to remove. Defaults to true.' },
      },
      required: ['team'],
    },
    execute: async (input, client) => {
      const app = get();
      const team = str(input.team);
      if (!team) return problem('No team was given.', 'Ask the wearer which team.');
      const league = leagueOf(input.league);
      if (league === undefined) return badLeague(input.league);
      const want = input.favorite !== false;

      // Removing works from the saved list even when the club has no game in sight.
      const saved = readFavorites().teams.filter((t) => !league || t.leagueId === league);
      const savedHits = matchTeams(
        saved.map((t) => ({ leagueId: t.leagueId, team: { id: t.id, name: t.name, logo: t.logo } })),
        team,
      );

      let hits = want ? [] : savedHits;
      if (hits.length === 0) {
        // The tables list every club, including the ones with no game in sight, and
        // show every competition a club plays in. Today's games fill in if a table is slow.
        const leagues = league ? [league] : [...chosenLeagues()];
        const tables = await Promise.allSettled(leagues.map((id) => withTimeout(standingsOf(id, client?.signal), 5000)));
        const candidates = leagues.flatMap((id, i) => {
          const r = tables[i];
          return r.status === 'fulfilled' ? r.value.flatMap((g) => g.rows.map((row) => ({ leagueId: id, team: row.team }))) : [];
        });
        const fromGames = sidesOfGames([...app.games, ...(app.results ?? [])]).filter((h) => !league || h.leagueId === league);
        hits = matchTeams([...candidates, ...fromGames], team);
      }
      if (hits.length === 0) return problem(`No team called ${team} in the ${LEAGUE_HINT}.`, 'Ask the wearer to name the team again.');
      if (!oneClub(hits)) return ambiguous(hits);

      // A club in two competitions is saved in both, so all its games count.
      const name = clubName(hits[0].team);
      const isSaved = (h: TeamHit) => isFavoriteTeam(readFavorites(), h.leagueId, h.team.id);
      const was = want ? hits.every(isSaved) : hits.some(isSaved);
      for (const { leagueId, team: ref } of hits) {
        if (isFavoriteTeam(readFavorites(), leagueId, ref.id) !== want)
          toggleFavoriteTeam({ leagueId, id: ref.id, name: clubName(ref), logo: ref.logo });
      }
      app.setPageIndex(3);
      app.navigate('/');
      return {
        summary: want
          ? was
            ? `${name} is already a favorite.`
            : `Added ${name} to favorites.`
          : was
            ? `Removed ${name} from favorites.`
            : `${name} was not a favorite.`,
        team: name,
        leagues: hits.map((h) => leagueName(h.leagueId)),
        favorites: [...new Set(readFavorites().teams.map((t) => t.name))],
      };
    },
  };
}

const TABS = ['Today', 'Results', 'Tables', 'Favorites'];

function screenTool(get: Getter): ModelContextTool {
  return {
    name: 'screen_get',
    description:
      'What Pota Live shows right now, the wearer’s favorites and followed games. Use to understand "this game", "this team" or "what am I looking at".',
    annotations: { readOnlyHint: true },
    inputSchema: { type: 'object', properties: {} },
    execute: async () => {
      const app = get();
      const all = [...app.games, ...(app.results ?? [])];
      const game = /^\/game\/([^/]+)\/([^/]+)/.exec(app.path);
      const table = /^\/table\/([^/]+)(?:\/([^/]+))?/.exec(app.path);
      let screen: Record<string, unknown> = { screen: 'home', tab: TABS[app.pageIndex] ?? 'Today' };
      if (game) {
        const g = all.find((x) => x.leagueId === game[1] && x.id === decodeURIComponent(game[2]));
        screen = { screen: 'game', game: g ? gameFacts(g) : undefined, following: g ? app.isFollowed(g) : undefined };
      } else if (table) {
        screen = table[2]
          ? { screen: 'team', league: leagueName(table[1]), team_id: decodeURIComponent(table[2]) }
          : { screen: 'table', league: leagueName(table[1]) };
      } else if (app.path.startsWith('/player/')) {
        screen = { screen: 'player' };
      }
      return {
        ...screen,
        leagues: chosenLeagues().map(leagueName),
        followed: all.filter((g) => app.isFollowed(g)).map(gameFacts),
        favorite_teams: readFavorites().teams.map((t) => `${t.name} (${leagueName(t.leagueId)})`),
      };
    },
  };
}

function leaguesTool(get: Getter): ModelContextTool {
  return {
    name: 'leagues_set',
    description:
      'Switch a league on or off in Pota Live. Use for "show the NBL too", "add college basketball", "I don’t need the EuroCup".',
    inputSchema: {
      type: 'object',
      properties: {
        league: { type: 'string', description: `One of: ${LEAGUE_HINT}.` },
        on: { type: 'boolean', description: 'true to show the league, false to hide it. Defaults to true.' },
      },
      required: ['league'],
    },
    execute: async (input) => {
      const app = get();
      const league = leagueOf(input.league);
      if (!league) return league === null ? problem('No league was given.', `Ask which one: ${LEAGUE_HINT}.`) : badLeague(input.league);
      const on = input.on !== false;
      const was = chosenLeagues().includes(league);
      const name = leagueName(league);
      if (was === on) return { summary: `The ${name} is already ${on ? 'on' : 'off'}.`, leagues: chosenLeagues().map(leagueName) };
      if (!setLeague(league, on)) return problem(`The ${name} is the only league left on.`, 'Offer to switch another league on first.');
      app.setPageIndex(0);
      app.navigate('/');
      return {
        summary: on ? `The ${name} is on. Its games are loading.` : `The ${name} is off.`,
        leagues: chosenLeagues().map(leagueName),
      };
    },
  };
}

async function safeRegister(ctx: ModelContext, tool: ModelContextTool, signal: AbortSignal) {
  try {
    await ctx.registerTool(tool, { signal });
  } catch (err) {
    if (signal.aborted && err === signal.reason) return;
    console.error(`${tool.name} registration failed`, err);
  }
}

/** Registers every tool; aborting the signal takes them away again. */
export async function registerVoiceTools(ctx: ModelContext, get: Getter, signal: AbortSignal) {
  const tools = [scoresTool, summaryTool, showGameTool, followTool, standingsTool, favoriteTool, leaguesTool, screenTool].map((make) => make(get));
  await Promise.all(tools.map((t) => safeRegister(ctx, t, signal)));
}
