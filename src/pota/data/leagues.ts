import type { LeagueDef, Region } from './types';

const ESPN_LEAGUE_LOGO = 'https://a.espncdn.com/i/teamlogos/leagues/500/';
// Pota Live change: EuroLeague badges bundled in public/leagues (the official
// API has none; source: TheSportsDB league badges, resized).
const LOCAL_LOGO = `${import.meta.env.BASE_URL}leagues/`;

// Every league with a free data source (verified 2026-10-02). Order is the
// default reading order on the scores page: Europe, USA, world.
export const LEAGUES: LeagueDef[] = [
  {
    id: 'euroleague', source: 'euroleague', elCode: 'E', short: 'EuroLeague', region: 'eu', flag: 'EU', gender: 'm',
    name: { tr: 'EuroLeague', en: 'EuroLeague' },
    periodMinutes: 10, periods: 4, court: 'fiba', order: 10, logo: LOCAL_LOGO + 'euroleague.png',
  },
  {
    id: 'eurocup', source: 'euroleague', elCode: 'U', short: 'EuroCup', region: 'eu', flag: 'EU', gender: 'm',
    name: { tr: 'EuroCup', en: 'EuroCup' },
    periodMinutes: 10, periods: 4, court: 'fiba', order: 11, logo: LOCAL_LOGO + 'eurocup.png',
  },
  {
    id: 'nba', source: 'espn', espnSlug: 'nba', short: 'NBA', region: 'us', flag: 'US', gender: 'm',
    name: { tr: 'NBA', en: 'NBA' },
    periodMinutes: 12, periods: 4, court: 'nba', order: 12, logo: ESPN_LEAGUE_LOGO + 'nba.png',
  },
  {
    id: 'wnba', source: 'espn', espnSlug: 'wnba', short: 'WNBA', region: 'us', flag: 'US', gender: 'w',
    name: { tr: 'WNBA', en: 'WNBA' },
    periodMinutes: 10, periods: 4, court: 'fiba', order: 13, logo: ESPN_LEAGUE_LOGO + 'wnba.png',
  },
  {
    id: 'gleague', source: 'espn', espnSlug: 'nba-development', short: 'G League', region: 'us', flag: 'US', gender: 'm',
    name: { tr: 'NBA G League', en: 'NBA G League' },
    periodMinutes: 12, periods: 4, court: 'nba', order: 14, logo: ESPN_LEAGUE_LOGO + 'nba_gleague.png',
  },
  {
    id: 'ncaam', source: 'espn', espnSlug: 'mens-college-basketball', short: 'NCAA', region: 'us', flag: 'US', gender: 'm',
    name: { tr: 'NCAA Erkekler', en: 'NCAA Men' },
    periodMinutes: 20, periods: 2, court: 'ncaa', order: 15, logo: 'https://a.espncdn.com/i/espn/misc_logos/500/ncaa.png',
  },
  {
    id: 'ncaaw', source: 'espn', espnSlug: 'womens-college-basketball', short: 'NCAAW', region: 'us', flag: 'US', gender: 'w',
    name: { tr: 'NCAA Kadınlar', en: 'NCAA Women' },
    periodMinutes: 10, periods: 4, court: 'ncaa', order: 16, logo: 'https://a.espncdn.com/i/espn/misc_logos/500/ncaa.png',
  },
  {
    id: 'nbl', source: 'espn', espnSlug: 'nbl', short: 'NBL', region: 'world', flag: 'AU', gender: 'm',
    name: { tr: 'NBL (Avustralya)', en: 'NBL (Australia)' },
    periodMinutes: 10, periods: 4, court: 'fiba', order: 17, logo: ESPN_LEAGUE_LOGO + 'nbl.png',
  },
  {
    id: 'fiba', source: 'espn', espnSlug: 'fiba', short: 'FIBA', region: 'world', flag: 'WORLD', gender: 'm',
    name: { tr: 'FIBA Milli Takımlar', en: 'FIBA National Teams' },
    periodMinutes: 10, periods: 4, court: 'fiba', order: 18, logo: ESPN_LEAGUE_LOGO + 'fiba.png',
  },
];

const byId = new Map(LEAGUES.map((l) => [l.id, l]));

export function getLeague(id: string | undefined): LeagueDef | undefined {
  return id ? byId.get(id) : undefined;
}

export const REGIONS: Region[] = ['tr', 'eu', 'us', 'world'];

export function leaguesByRegion(region: Region): LeagueDef[] {
  return LEAGUES.filter((l) => l.region === region);
}
