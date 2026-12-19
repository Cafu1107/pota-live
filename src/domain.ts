// Pota Live domain: which leagues we follow, how games are loaded, and how
// they are described in the few words a glasses display can hold.
import { getLeague } from './pota/data/leagues';
import { euroleagueProvider } from './pota/data/providers/euroleague';
import { tbfProvider } from './pota/data/providers/tbf';
import type { Game, LeagueDef, Provider } from './pota/data/types';
import { addDays, todayKey } from './pota/lib/time';

export type { Game };

/** EuroLeague, EuroCup and the Turkish Super League (BSL), in reading order. */
export const LEAGUE_IDS = ['euroleague', 'eurocup', 'bsl'] as const;

const PROVIDERS: Record<string, Provider> = { euroleague: euroleagueProvider, tbf: tbfProvider };

function leagueDefs(): LeagueDef[] {
  return LEAGUE_IDS.map((id) => getLeague(id)).filter((l): l is LeagueDef => !!l);
}

export function leagueShort(leagueId: string): string {
  return getLeague(leagueId)?.short ?? leagueId;
}

export function leagueName(leagueId: string): string {
  return getLeague(leagueId)?.name.en ?? leagueId;
}

/** A stable key for a game across leagues. */
export const gameKey = (g: Pick<Game, 'leagueId' | 'id'>) => `${g.leagueId}:${g.id}`;

async function gamesOn(day: string): Promise<{ games: Game[]; failed: number }> {
  const results = await Promise.allSettled(
    leagueDefs().map((l) => PROVIDERS[l.source].gamesByDate(l, day)),
  );
  const games: Game[] = [];
  let failed = 0;
  for (const r of results) {
    if (r.status === 'fulfilled') games.push(...r.value);
    else failed++;
  }
  return { games, failed };
}

export interface Slate {
  games: Game[];
  /** Day key the slate shows: today, or tomorrow when today has no games. */
  day: string;
  /** Leagues whose request failed. */
  failed: number;
}

const ORDER: Record<Game['status'], number> = { live: 0, scheduled: 1, final: 2, postponed: 3, cancelled: 4 };

function sortSlate(games: Game[]): Game[] {
  return [...games].sort(
    (a, b) => ORDER[a.status] - ORDER[b.status] || new Date(a.start).getTime() - new Date(b.start).getTime(),
  );
}

/** Today's games; if there are none, tomorrow's. */
export async function loadSlate(): Promise<Slate> {
  const today = todayKey();
  const first = await gamesOn(today);
  if (first.games.length > 0 || first.failed === LEAGUE_IDS.length) {
    return { games: sortSlate(first.games), day: today, failed: first.failed };
  }
  const tomorrow = addDays(today, 1);
  const next = await gamesOn(tomorrow);
  return { games: sortSlate(next.games), day: tomorrow, failed: next.failed };
}

// ---------- words for a 600×600 display ----------

// Turkish club names lead with the sponsor ("Yukatel Denizli Basket"), and TBF
// sends no team code, so the code comes from the word that names the club.
const TR_CODES: Array<[RegExp, string]> = [
  [/FENERBAH/, 'FEN'], [/EFES/, 'EFS'], [/GALATASARAY/, 'GS'], [/BEŞİKTAŞ|BESIKTAS/, 'BJK'],
  [/TÜRK TELEKOM|TURK TELEKOM/, 'TTB'], [/BAHÇEŞEHİR|BAHCESEHIR/, 'BAH'], [/TOFAŞ|TOFAS/, 'TOF'],
  [/KARŞIYAKA|KARSIYAKA/, 'KSK'], [/PETKİM|PETKIM|ALİAĞA/, 'PET'], [/BANDIRMA/, 'BAN'],
  [/DENİZLİ|DENIZLI/, 'DEN'], [/KÖRFEZ|KORFEZ/, 'KÖR'], [/BURSASPOR/, 'BUR'], [/MANİSA|MANISA/, 'MAN'],
  [/MERKEZEFENDİ|MERKEZEFENDI/, 'MRK'], [/TRABZON/, 'TRA'], [/MERSİN|MERSIN/, 'MER'],
  [/ESENLER/, 'ESE'], [/BÜYÜKÇEKMECE|BUYUKCEKMECE/, 'BÜY'], [/GAZİANTEP|GAZIANTEP/, 'GAZ'],
  [/SAMSUN/, 'SAM'], [/UŞAK|USAK/, 'UŞA'], [/KONYA/, 'KON'], [/ANKARA/, 'ANK'], [/İZMİR|IZMIR/, 'İZM'],
];

export function teamCode(side: Game['home']): string {
  const t = side.team;
  if (t.abbr) return t.abbr.toLocaleUpperCase('tr');
  const upper = t.name.toLocaleUpperCase('tr');
  const hit = TR_CODES.find(([re]) => re.test(upper));
  if (hit) return hit[1];
  const raw = t.short || t.name;
  return raw.length <= 4 ? raw.toLocaleUpperCase('tr') : raw.slice(0, 3).toLocaleUpperCase('tr');
}

export function teamLabel(side: Game['home']): string {
  return side.team.short || side.team.name;
}

const hasScore = (g: Game) => g.status === 'live' || g.status === 'final';

/** "FEN 78–74 RMB" or "FEN – RMB". Home team first, as European scoreboards do. */
export function matchup(g: Game): string {
  const h = teamCode(g.home);
  const a = teamCode(g.away);
  return hasScore(g) ? `${h} ${g.home.score ?? 0}–${g.away.score ?? 0} ${a}` : `${h} – ${a}`;
}

export function scoreLine(g: Game): string {
  return `${g.home.score ?? 0} – ${g.away.score ?? 0}`;
}

function periodName(g: Game, periods = 4): string {
  const p = g.period ?? 0;
  return p > periods ? `OT${p - periods > 1 ? p - periods : ''}` : `Q${p}`;
}

/** One short fact about where the game stands. */
export function statusText(g: Game): string {
  switch (g.status) {
    case 'live':
      if (g.isHalftime) return 'Halftime';
      if (g.isBreak) return `End of ${periodName(g)}`;
      return g.clock ? `${periodName(g)} ${g.clock}` : periodName(g);
    case 'final':
      return (g.period ?? 4) > 4 ? 'Final OT' : 'Final';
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
  const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const sameDay = d.toDateString() === new Date().toDateString();
  return sameDay ? time : `${d.toLocaleDateString('en-GB', { weekday: 'short' })} ${time}`;
}

/** What the glasses speaker says when a followed game reaches a break or ends. */
export function spokenUpdate(g: Game): string {
  const score = `${teamLabel(g.home)} ${g.home.score ?? 0}, ${teamLabel(g.away)} ${g.away.score ?? 0}`;
  if (g.status === 'final') return `Final. ${score}.`;
  if (g.isHalftime) return `Halftime. ${score}.`;
  const p = g.period ?? 0;
  const label = p > 4 ? 'overtime' : ['first', 'second', 'third', 'fourth'][p - 1] + ' quarter';
  return `End of ${label}. ${score}.`;
}

/** A moment worth announcing: every break between periods and the final buzzer. */
export function milestone(g: Game): string | null {
  if (g.status === 'final') return 'final';
  if (g.status === 'live' && g.isBreak) return `break-${g.period ?? 0}`;
  return null;
}
