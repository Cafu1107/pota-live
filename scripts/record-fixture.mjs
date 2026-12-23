// Records real provider answers for test/providers.test.ts, cut down to the fields the providers read.
//   node scripts/record-fixture.mjs el E2026 188 el-live-q2     EuroLeague (E…) or EuroCup (U…) game
//   node scripts/record-fixture.mjs espn nba 401910145 nba-overtime
// Record a live game while it is being played; the moment cannot be asked for later.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const HOSTS = { el: 'https://api-live.euroleague.net', 'el-live': 'https://live.euroleague.net', espn: 'https://site.api.espn.com' };

/** Keeps the listed keys. `a.b` goes into objects, and lists are handled item by item. */
function pick(value, keys) {
  if (Array.isArray(value)) return value.map((v) => pick(v, keys));
  if (!value || typeof value !== 'object') return value;
  const groups = new Map();
  for (const k of keys) {
    const [head, ...rest] = k.split('.');
    groups.set(head, [...(groups.get(head) ?? []), ...(rest.length ? [rest.join('.')] : [])]);
  }
  const out = {};
  for (const [head, rest] of groups) if (head in value) out[head] = rest.length ? pick(value[head], rest) : value[head];
  return out;
}

const PLAY = ['NUMBEROFPLAY', 'PLAYTYPE', 'CODETEAM', 'POINTS_A', 'POINTS_B', 'MARKERTIME', 'PLAYER_ID', 'PLAYER', 'PLAYINFO'];
const under = (key, list) => list.map((x) => `${key}.${x}`);
const TEAM = ['id', 'displayName', 'name', 'shortDisplayName', 'abbreviation', 'color', 'alternateColor'];
const COMPETITION = ['date', 'timeValid', ...under('status', ['period', 'displayClock', 'type.name', 'type.state']), ...under('competitors', ['homeAway', 'score', 'winner', 'linescores.value', 'linescores.displayValue', ...under('team', TEAM)])];

const FIELDS = {
  game: ['gameCode', 'utcDate', 'date', 'confirmedHour', 'played', 'gameStatus', 'round', 'roundName', 'season.code', 'phaseType.code', 'venue.name', ...['local', 'road'].flatMap((s) => under(s, ['score', 'partials', 'club.code', 'club.name', 'club.abbreviatedName', 'club.tvCode']))],
  PlaybyPlay: ['FirstQuarter', 'SecondQuarter', 'ThirdQuarter', 'ForthQuarter', 'ExtraTime'].flatMap((q) => under(q, PLAY)),
  Points: under('Rows', ['ID_ACTION', 'COORD_X', 'COORD_Y', 'TEAM', 'MINUTE', 'ID_PLAYER', 'PLAYER']),
  summary: [
    ...under('header.competitions', COMPETITION),
    ...under('boxscore.players', ['team.id', ...under('statistics', ['keys', 'totals', ...under('athletes', ['didNotPlay', 'starter', 'active', 'stats', 'athlete.id', 'athlete.displayName', 'athlete.jersey', 'athlete.position.abbreviation'])])]),
    ...under('boxscore.teams', ['team.id', 'statistics.name', 'statistics.displayValue']),
    ...under('plays', ['id', 'type.text', 'text', 'period.number', 'clock.displayValue', 'team.id', 'participants.athlete.id', 'shootingPlay', 'scoringPlay', 'scoreValue', 'pointsAttempted', 'homeScore', 'awayScore', 'coordinate']),
  ],
};

const [kind, group, code, name] = process.argv.slice(2);
if (!name || !['el', 'espn'].includes(kind)) {
  console.error('usage: record-fixture.mjs el <season> <game> <name> | espn <league> <event> <name>');
  process.exit(1);
}
const live = (p) => ['el-live', `/api/${p}?gamecode=${code}&seasoncode=${group}`, FIELDS[p]];
const requests =
  kind === 'el'
    ? [['el', `/v2/competitions/${group[0]}/seasons/${group}/games/${code}`, FIELDS.game], ...['Header', 'Boxscore', 'PlaybyPlay', 'Points', 'Comparison'].map(live)]
    : [['espn', `/apis/site/v2/sports/basketball/${group}/summary?event=${code}`, FIELDS.summary]];

const recordedAt = new Date().toISOString();
const responses = Object.fromEntries(
  await Promise.all(
    requests.map(async ([host, path, keys]) => {
      // Same as src/pota/data/http.ts: without these the EuroLeague API may answer in XML.
      const fresh = host === 'el' ? `?_=${Date.now()}` : '';
      const res = await fetch(HOSTS[host] + path + fresh, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(15_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${path}`);
      const body = await res.json();
      return [`/${host}${path}`, keys ? pick(body, keys) : body];
    }),
  ),
);
const file = fileURLToPath(new URL(`../test/fixtures/${name}.json`, import.meta.url));
// One response per line keeps the files small and still readable in a diff.
const lines = Object.entries(responses).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`);
writeFileSync(file, `{"recordedAt":"${recordedAt}","responses":{\n${lines.join(',\n')}\n}}\n`);
console.log(`${name}.json written`);
