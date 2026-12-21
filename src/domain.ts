// Pota Live domain: which leagues we follow, how games are loaded, and how
// they are described in the few words a glasses display can hold.
import { chosenLeagues, OFFERED } from './leagueChoice';
import { getLeague } from './pota/data/leagues';
import { espnProvider } from './pota/data/providers/espn';
import { euroleagueProvider } from './pota/data/providers/euroleague';
import { tbfProvider } from './pota/data/providers/tbf';
import type {
  Game,
  GameDetail,
  LeagueDef,
  Play,
  PlayerDetail,
  PlayerLine,
  Provider,
  Side,
  StandingGroup,
  TeamDetail,
  TeamRef,
} from './pota/data/types';
import { addDays, clockTime, clockToSeconds, dayMonth, todayKey, weekdayName } from './pota/lib/time';

export type { Game, GameDetail, Play, PlayerDetail, PlayerLine, StandingGroup, TeamDetail, TeamRef };

/**
 * Every league on offer, in reading order. The glasses sell worldwide, so the
 * league most wearers know comes first: NBA, then Europe's top two
 * competitions, then the Turkish Super League (BSL), then the optional ones.
 * Which of them load is the wearer's choice (leagueChoice.ts).
 */
export const LEAGUE_IDS = OFFERED;

const PROVIDERS: Record<string, Provider> = { espn: espnProvider, euroleague: euroleagueProvider, tbf: tbfProvider };

const isUS = (leagueId: string) => getLeague(leagueId)?.region === 'us';

/**
 * The two sides in display order. American broadcasts list the visitors
 * first ("BOS @ LAL"); European ones lead with the hosts ("FEN – RMB").
 */
export function sidesOf(g: Pick<Game, 'leagueId'>): [Side, Side] {
  return isUS(g.leagueId) ? ['away', 'home'] : ['home', 'away'];
}

/** The word between the two teams when read aloud. */
export function versusWord(g: Pick<Game, 'leagueId'>): string {
  return isUS(g.leagueId) ? 'at' : 'against';
}

/** Court markings of a league: 'nba' or 'fiba'. */
export function courtKind(leagueId: string): string {
  return getLeague(leagueId)?.court ?? 'fiba';
}

export function leagueDefs(): LeagueDef[] {
  return chosenLeagues()
    .map((id) => getLeague(id))
    .filter((l): l is LeagueDef => !!l);
}

/** The chosen leagues as a sentence: "NBA, EuroLeague and the Turkish Super League". */
export function leagueList(): string {
  const names = leagueDefs().map((l) => (/^(Turkish|NBA G)/.test(l.name.en) ? `the ${l.name.en}` : l.name.en));
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : (names[0] ?? '');
}

export function leagueShort(leagueId: string): string {
  return getLeague(leagueId)?.short ?? leagueId;
}

export function leagueName(leagueId: string): string {
  return getLeague(leagueId)?.name.en ?? leagueId;
}

/** A stable key for a game across leagues. */
export const gameKey = (g: Pick<Game, 'leagueId' | 'id'>) => `${g.leagueId}:${g.id}`;

async function gamesOn(day: string): Promise<{ games: Game[]; failed: number; missing: string[] }> {
  const leagues = leagueDefs();
  const results = await Promise.allSettled(leagues.map((l) => PROVIDERS[l.source].gamesByDate(l, day)));
  const games: Game[] = [];
  const missing: string[] = [];
  results.forEach((r, i) => {
    if (r.status === 'fulfilled') games.push(...r.value);
    else missing.push(leagues[i].id);
  });
  return { games, failed: missing.length, missing };
}

export interface Slate {
  games: Game[];
  /** Day key the slate shows: today, or tomorrow when today has no games. */
  day: string;
  /** Leagues whose request failed. */
  failed: number;
  /** Their ids, in reading order. */
  missing: string[];
}

const ORDER: Record<Game['status'], number> = { live: 0, scheduled: 1, final: 2, postponed: 3, cancelled: 4 };

function sortSlate(games: Game[]): Game[] {
  return [...games].sort(
    (a, b) => ORDER[a.status] - ORDER[b.status] || new Date(a.start).getTime() - new Date(b.start).getTime(),
  );
}

/** Finals from the two previous days, newest first. */
export async function loadResults(): Promise<Game[]> {
  const today = todayKey();
  const days = await Promise.all([gamesOn(addDays(today, -1)), gamesOn(addDays(today, -2))]);
  return days
    .flatMap((d) => d.games)
    .filter((g) => g.status === 'final')
    .sort((a, b) => new Date(b.start).getTime() - new Date(a.start).getTime());
}

function providerOf(leagueId: string): { league: LeagueDef; provider: Provider } {
  const league = getLeague(leagueId);
  if (!league || !PROVIDERS[league.source]) throw new Error(`Unknown league ${leagueId}`);
  return { league, provider: PROVIDERS[league.source] };
}

export function loadGameDetail(leagueId: string, id: string): Promise<GameDetail> {
  const { league, provider } = providerOf(leagueId);
  return provider.game(league, id);
}

export function loadTeam(leagueId: string, teamId: string): Promise<TeamDetail> {
  const { league, provider } = providerOf(leagueId);
  return provider.team(league, teamId);
}

/** A player's bio and season averages. */
export function loadPlayer(leagueId: string, playerId: string): Promise<PlayerDetail> {
  const { league, provider } = providerOf(leagueId);
  return provider.player(league, playerId);
}

/** Every club of a league with whatever identity colors the source has. */
export function loadTeams(leagueId: string): Promise<TeamRef[]> {
  const { league, provider } = providerOf(leagueId);
  return provider.teams(league);
}

export function loadStandings(leagueId: string): Promise<StandingGroup[]> {
  const { league, provider } = providerOf(leagueId);
  return provider.standings(league);
}

/** Today's games; if there are none, tomorrow's. */
export async function loadSlate(): Promise<Slate> {
  const today = todayKey();
  const first = await gamesOn(today);
  if (first.games.length > 0 || first.failed === leagueDefs().length) {
    return { games: sortSlate(first.games), day: today, failed: first.failed, missing: first.missing };
  }
  const tomorrow = addDays(today, 1);
  const next = await gamesOn(tomorrow);
  return { games: sortSlate(next.games), day: tomorrow, failed: next.failed, missing: next.missing };
}

// ---------- words for a 600×600 display ----------

// Turkish club names lead with the sponsor ("Yukatel Denizli Basket"), and TBF
// sends no team code, so the code comes from the word that names the club.
const TR_TEAMS: Array<[RegExp, string, string]> = [
  [/FENERBAH/, 'FEN', 'Fenerbahçe'], [/EFES/, 'EFS', 'Anadolu Efes'], [/GALATASARAY/, 'GS', 'Galatasaray'],
  [/BEŞİKTAŞ|BESIKTAS/, 'BJK', 'Beşiktaş'], [/TÜRK TELEKOM|TURK TELEKOM/, 'TTB', 'Türk Telekom'],
  [/BAHÇEŞEHİR|BAHCESEHIR/, 'BAH', 'Bahçeşehir'], [/TOFAŞ|TOFAS/, 'TOF', 'Tofaş'], [/KARŞIYAKA|KARSIYAKA/, 'KSK', 'Karşıyaka'],
  [/PETKİM|PETKIM|ALİAĞA/, 'PET', 'Aliağa Petkim'], [/BANDIRMA/, 'BAN', 'Bandırma'], [/DENİZLİ|DENIZLI/, 'DEN', 'Denizli'],
  [/KÖRFEZ|KORFEZ/, 'KÖR', 'Körfez'], [/BURSASPOR/, 'BUR', 'Bursaspor'], [/MANİSA|MANISA/, 'MAN', 'Manisa'],
  [/MERKEZEFENDİ|MERKEZEFENDI/, 'MRK', 'Merkezefendi'], [/TRABZON/, 'TRA', 'Trabzonspor'], [/MERSİN|MERSIN/, 'MER', 'Mersin'],
  [/ESENLER/, 'ESE', 'Esenler'], [/BÜYÜKÇEKMECE|BUYUKCEKMECE/, 'BÜY', 'Büyükçekmece'], [/GAZİANTEP|GAZIANTEP/, 'GAZ', 'Gaziantep'],
  [/SAMSUN/, 'SAM', 'Samsunspor'], [/UŞAK|USAK/, 'UŞA', 'Uşak'], [/KONYA/, 'KON', 'Konya'], [/ANKARA/, 'ANK', 'Ankara'],
  [/İZMİR|IZMIR/, 'İZM', 'İzmir'], [/ÇAYIROVA|CAYIROVA/, 'ÇAY', 'Çayırova'],
];

const trTeamOf = (team: TeamRef) => {
  const upper = team.name.toLocaleUpperCase('tr');
  return TR_TEAMS.find(([re]) => re.test(upper));
};
const trTeam = (side: Game['home']) => trTeamOf(side.team);

export function teamCode(side: Game['home']): string {
  const t = side.team;
  if (t.abbr) return t.abbr.toLocaleUpperCase('tr');
  const hit = trTeam(side);
  if (hit) return hit[1];
  const raw = t.short || t.name;
  return raw.length <= 4 ? raw.toLocaleUpperCase('tr') : raw.slice(0, 3).toLocaleUpperCase('tr');
}

/** The club's own name without the sponsor: "Denizli", "Fenerbahçe Beko". */
export function teamName(side: Game['home']): string {
  return clubName(side.team);
}

export function clubName(team: TeamRef): string {
  return trTeamOf(team)?.[2] ?? team.short ?? team.name;
}

/** Three-letter code for a club outside a game context. */
export function clubCode(team: TeamRef): string {
  return teamCode({ team, score: null, periods: [] });
}

// TBF writes nationalities in Turkish and EuroLeague spells some out in full;
// the display wants one short English name.
const COUNTRIES: Record<string, string> = {
  ABD: 'USA', 'AMERİKA BİRLEŞİK DEVLETLERİ': 'USA', 'UNITED STATES OF AMERICA': 'USA', 'UNITED STATES': 'USA',
  TÜRKİYE: 'Türkiye', TURKEY: 'Türkiye', SIRBİSTAN: 'Serbia', HIRVATİSTAN: 'Croatia', YUNANİSTAN: 'Greece',
  İSPANYA: 'Spain', FRANSA: 'France', ALMANYA: 'Germany', İTALYA: 'Italy', LİTVANYA: 'Lithuania',
  SLOVENYA: 'Slovenia', KARADAĞ: 'Montenegro', 'BOSNA HERSEK': 'Bosnia', 'BOSNIA AND HERZEGOVINA': 'Bosnia',
  KANADA: 'Canada', NİJERYA: 'Nigeria', GÜRCİSTAN: 'Georgia', LETONYA: 'Latvia', AVUSTRALYA: 'Australia',
  UKRAYNA: 'Ukraine', RUSYA: 'Russia', KAMERUN: 'Cameroon', 'DOMİNİK CUMHURİYETİ': 'Dominican Rep.',
  'DOMINICAN REPUBLIC': 'Dominican Rep.', 'KUZEY MAKEDONYA': 'North Macedonia', MAKEDONYA: 'North Macedonia',
  İSRAİL: 'Israel', FİNLANDİYA: 'Finland', POLONYA: 'Poland', ÇEKYA: 'Czechia', 'ÇEK CUMHURİYETİ': 'Czechia',
  BELÇİKA: 'Belgium', HOLLANDA: 'Netherlands', İSVEÇ: 'Sweden', BREZİLYA: 'Brazil', ARJANTİN: 'Argentina',
  'PORTO RİKO': 'Puerto Rico', JAMAİKA: 'Jamaica', BAHAMALAR: 'Bahamas', GİNE: 'Guinea', KONGO: 'Congo',
  'BÜYÜK BRİTANYA': 'Great Britain', İNGİLTERE: 'England', MACARİSTAN: 'Hungary', ROMANYA: 'Romania',
  BULGARİSTAN: 'Bulgaria', AVUSTURYA: 'Austria', İSVİÇRE: 'Switzerland', DANİMARKA: 'Denmark', NORVEÇ: 'Norway',
  ESTONYA: 'Estonia', BEYAZRUSYA: 'Belarus', ARNAVUTLUK: 'Albania', KOSOVA: 'Kosovo', 'YENİ ZELANDA': 'New Zealand',
  MISIR: 'Egypt', TUNUS: 'Tunisia', FAS: 'Morocco', 'FİLDİŞİ SAHİLİ': 'Ivory Coast', 'GÜNEY SUDAN': 'South Sudan',
};

/** A nationality as a short English name: "ABD" -> "USA". */
export function countryName(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const t = raw.trim();
  // Turkish names need Turkish casing (i -> İ); English ones must not get it.
  return COUNTRIES[t.toLocaleUpperCase('tr')] ?? COUNTRIES[t.toUpperCase()] ?? t;
}

/** "1st", "2nd", "23rd". */
export function ordinal(n: number): string {
  const s = n % 100 >= 11 && n % 100 <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
  return `${n}${s}`;
}

export function teamLabel(side: Game['home']): string {
  return side.team.short || side.team.name;
}

const hasScore = (g: Game) => g.status === 'live' || g.status === 'final';

/** "FEN 78–74 RMB", "BOS 110–104 LAL"; sides in the league's display order. */
export function matchup(g: Game): string {
  const [x, y] = sidesOf(g);
  const a = teamCode(g[x]);
  const b = teamCode(g[y]);
  if (hasScore(g)) return `${a} ${g[x].score ?? 0}–${g[y].score ?? 0} ${b}`;
  return isUS(g.leagueId) ? `${a} @ ${b}` : `${a} – ${b}`;
}

export function scoreLine(g: Game): string {
  const [x, y] = sidesOf(g);
  return `${g[x].score ?? 0}–${g[y].score ?? 0}`;
}

/** A play's running score in display order, or ''. */
export function playScore(g: Pick<Game, 'leagueId'>, p: Play): string {
  if (p.homeScore === undefined || p.awayScore === undefined) return '';
  return sidesOf(g)[0] === 'home' ? `${p.homeScore}–${p.awayScore}` : `${p.awayScore}–${p.homeScore}`;
}

/** Regular periods of a league: four quarters, or two halves in men's college games. */
export const periodsOf = (leagueId: string) => getLeague(leagueId)?.periods ?? 4;

/** "Q3", "H2", "OT", "OT2". */
export function periodTag(leagueId: string, p: number): string {
  const n = periodsOf(leagueId);
  if (p > n) return `OT${p - n > 1 ? p - n : ''}`;
  return n === 2 ? `H${p}` : `Q${p}`;
}

/** "third quarter", "second half", "overtime". */
export function periodWords(leagueId: string, p: number): string {
  const n = periodsOf(leagueId);
  if (p > n) return 'overtime';
  return `${['first', 'second', 'third', 'fourth'][p - 1] ?? 'first'} ${n === 2 ? 'half' : 'quarter'}`;
}

function periodName(g: Game): string {
  return periodTag(g.leagueId, g.period ?? 0);
}

/** One short fact about where the game stands. */
export function statusText(g: Game): string {
  switch (g.status) {
    case 'live':
      if (g.isHalftime) return 'Halftime';
      if (g.isBreak) return `End of ${periodName(g)}`;
      return g.clock ? `${periodName(g)} ${g.clock}` : periodName(g);
    case 'final':
      return (g.period ?? 0) > periodsOf(g.leagueId) ? 'Final OT' : 'Final';
    case 'postponed':
      return 'Postponed';
    case 'cancelled':
      return 'Cancelled';
    default:
      return leagueShort(g.leagueId);
  }
}

/** Points per period, "21–18  24–20  33–36". Empty when the source has none. */
export function periodLine(g: Game): string {
  const n = Math.min(g.home.periods.length, g.away.periods.length);
  const parts: string[] = [];
  for (let i = 0; i < n; i++) parts.push(`${g.home.periods[i]}–${g.away.periods[i]}`);
  return parts.join('   ');
}

/** Tip-off time: "20:30" today, "Sun 18:00" on another day. */
export function formatPointInTime(iso: string): string {
  const d = new Date(iso);
  const time = clockTime(d);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return time;
  // Within the coming week a weekday is enough; further out it needs a date.
  const days = (d.getTime() - now.getTime()) / 86_400_000;
  if (days > -6 && days < 6) return `${weekdayName(d, true)} ${time}`;
  return `${dayMonth(d)} ${time}`;
}

/** What the glasses speaker says when a followed game reaches a break or ends. */
export function spokenUpdate(g: Game): string {
  const score = sidesOf(g)
    .map((s) => `${teamLabel(g[s])} ${g[s].score ?? 0}`)
    .join(', ');
  if (g.status === 'final') return `Final. ${score}.`;
  if (g.isHalftime) return `Halftime. ${score}.`;
  return `End of ${periodWords(g.leagueId, g.period ?? 0)}. ${score}.`;
}

/** Clutch: the last two minutes of the last period or overtime, within five points. */
export const CLUTCH_SECONDS = 120;
export const CLUTCH_MARGIN = 5;

export function isClutch(g: Game): boolean {
  if (g.status !== 'live' || g.isBreak || g.isHalftime || (g.period ?? 0) < periodsOf(g.leagueId) || !g.clock?.trim()) return false;
  const left = clockToSeconds(g.clock);
  const margin = Math.abs((g.home.score ?? 0) - (g.away.score ?? 0));
  return left > 0 && left <= CLUTCH_SECONDS && margin <= CLUTCH_MARGIN;
}

/** "Close game. Lakers 101, Nuggets 99, 1:45 left in the fourth." */
export function spokenClutch(g: Game): string {
  const score = sidesOf(g)
    .map((s) => `${teamLabel(g[s])} ${g[s].score ?? 0}`)
    .join(', ');
  const p = g.period ?? periodsOf(g.leagueId);
  const when = p > periodsOf(g.leagueId) ? 'overtime' : `the ${periodWords(g.leagueId, p)}`;
  return `Close game. ${score}, ${g.clock?.trim()} left in ${when}.`;
}

/** "Close game · LAL 101–99 DEN · 1:45", for the on-screen toast. */
export function clutchNote(g: Game): string {
  const [x, y] = sidesOf(g);
  return `Close game · ${teamCode(g[x])} ${g[x].score ?? 0}–${g[y].score ?? 0} ${teamCode(g[y])} · ${g.clock?.trim()}`;
}

/** A moment worth announcing: every break between periods and the final buzzer. */
export function milestone(g: Game): string | null {
  if (g.status === 'final') return 'final';
  if (g.status === 'live' && g.isBreak) return `break-${g.period ?? 0}`;
  return null;
}

/** "Q1 Q2 Q3 Q4 OT" (or "H1 H2 OT") column labels for the per-period grid. */
export function periodLabels(g: Game): string[] {
  const n = Math.max(g.home.periods.length, g.away.periods.length, periodsOf(g.leagueId));
  return Array.from({ length: n }, (_, i) => periodTag(g.leagueId, i + 1));
}

/** "C. Hayes-Davis" from "Carsen Edwards Hayes-Davis" style names. */
export function shortName(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length < 2) return name;
  return `${parts[0][0]}. ${parts.slice(1).join(' ')}`;
}

export function statSummary(p: PlayerLine): string {
  return `${p.pts} PTS · ${p.reb} REB · ${p.ast} AST`;
}

/** Players who got on the floor, best scorers first. */
export function playedSorted(players: PlayerLine[]): PlayerLine[] {
  return players.filter((p) => !p.dnp && (p.sec ?? 1) > 0).sort((a, b) => b.pts - a.pts || (b.eff ?? 0) - (a.eff ?? 0));
}

const KIND_WORDS: Partial<Record<Play['kind'], string>> = {
  rebound: 'Rebound',
  assist: 'Assist',
  steal: 'Steal',
  block: 'Block',
  turnover: 'Turnover',
  foul: 'Foul',
  timeout: 'Timeout',
  sub: 'Substitution',
  jump: 'Jump ball',
};

/** English description built from the structured play, so Turkish feeds read the same. */
export function describePlay(p: Play, leagueId = ''): string {
  const who = p.player ? shortName(p.player) : '';
  const shot = (label: string) => `${label} ${p.made ? 'made' : 'missed'}${who ? ` · ${who}` : ''}`;
  switch (p.kind) {
    case 'two':
      return shot('2PT');
    case 'three':
      return shot('3PT');
    case 'ft':
      return shot('Free throw');
    case 'period':
      return `${p.detail === 'start' ? 'Start' : 'End'} of ${p.period > periodsOf(leagueId) ? 'overtime' : periodTag(leagueId, p.period)}`;
    default: {
      const word = KIND_WORDS[p.kind];
      if (word) return who ? `${word} · ${who}` : word;
      return p.text || p.rawText || '';
    }
  }
}

/** Newest plays first, without empty or substitution noise. */
export function recentPlays(plays: Play[] | undefined, limit = 25): Play[] {
  if (!plays) return [];
  return plays.filter((p) => p.kind !== 'sub' && describePlay(p)).slice(-limit).reverse();
}

/** Route key for a player: the source id, or the name when the feed has none. */
export const playerKey = (p: PlayerLine) => p.id || p.name;

/**
 * The box-score header can trail the play-by-play by a few seconds. While the
 * game is live, take the newer score from the latest scored play.
 */
export function freshestGame(detail: GameDetail): Game {
  const g = detail.game;
  if (g.status !== 'live' || !detail.plays?.length) return g;
  const last = [...detail.plays].reverse().find((p) => p.homeScore !== undefined && p.awayScore !== undefined);
  if (!last) return g;
  const h = last.homeScore!, a = last.awayScore!;
  if (h + a <= (g.home.score ?? 0) + (g.away.score ?? 0)) return g;
  return { ...g, home: { ...g.home, score: h }, away: { ...g.away, score: a } };
}
