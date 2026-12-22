import { ListItem, SubNavigationPager, TextColor, TextStyle, TextView, VerticalList } from '@wearables-ui-toolkit/mrbd';
import calendarFilled from '@wearables-ui-toolkit/icons/svg/calendar__filled.svg';
import circleCheckFilled from '@wearables-ui-toolkit/icons/svg/circlecheck__filled.svg';
import standingsFilled from '@wearables-ui-toolkit/icons/svg/standings__filled.svg';
import listFilled from '@wearables-ui-toolkit/icons/svg/sliders2horizontal__filled.svg';
import starFilled from '@wearables-ui-toolkit/icons/svg/star__filled.svg';
import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { GameCard } from './components/GameCard';
import { HeadshotContent } from './components/Headshot';
import { StateView } from './components/StateView';
import { clubName, gameKey, LEAGUE_IDS, leagueDefs, leagueList, leagueName, leagueShort, type Game } from './domain';
import { NO_TABLE, OFFERED, useChosenLeagues } from './leagueChoice';
import { hasFavoriteTeam, playsIn, useFavorites, type FavoritePlayer } from './favorites';
import { useDomain } from './DomainContext';
import { savedLabel } from './savedSlate';
import { useLaunchStage, useProgressiveCount } from './useProgressive';
import { voiceAvailable } from './VoiceTools';
import { localDayOf, todayKey, weekdayName } from './pota/lib/time';

export function HomePager() {
  const { pageIndex, setPageIndex } = useDomain();
  const mounted = useLaunchStage(1);
  // Tabs render the first time they are opened, then stay: the launch draws one
  // list and fetches one set of crests instead of four.
  const [opened, setOpened] = useState(() => new Set([pageIndex]));
  if (!opened.has(pageIndex)) setOpened(new Set(opened).add(pageIndex));
  const tab = (i: number, page: ReactNode) => (opened.has(i) ? page : <div aria-hidden />);
  // The boot screen's own markup (styled in index.html) until the pager's turn.
  if (!mounted) return <BootNote />;
  return (
    <SubNavigationPager
      items={[
        { label: 'Today', icon: calendarFilled },
        { label: 'Results', icon: circleCheckFilled },
        { label: 'Tables', icon: standingsFilled },
        { label: 'Favorites', icon: starFilled },
      ]}
      currentPageIndex={pageIndex}
      onPageChange={(i) => setPageIndex(i)}
      homeIndex={0}
      ariaLabel="Pota Live"
    >
      {tab(0, <TodayPage />)}
      {tab(1, <ResultsPage />)}
      {tab(2, <TablesPage />)}
      {tab(3, <FavoritesPage />)}
    </SubNavigationPager>
  );
}

function TodayPage() {
  const { games, day, state, refresh, missing, saved, updatedAt } = useDomain();
  const favorites = useFavorites();
  // Favorite clubs' games lead the list; they are not repeated under their league.
  const mine = games.filter((g) => hasFavoriteTeam(favorites, g));
  const rest = games.filter((g) => !mine.includes(g));
  const rows: ReactNode[] = [
    // Shown from the device at launch: say how old it is until the fresh list lands.
    saved && updatedAt !== null && <ListHeading key="h-saved" text={`${savedLabel(updatedAt)} · UPDATING`} />,
    mine.length > 0 && <ListHeading key="h-mine" text="YOUR TEAMS" live={mine.filter((g) => g.status === 'live').length} />,
    ...mine.map((g) => <GameCard key={gameKey(g)} game={g} />),
    ...byLeague(rest).flatMap(([leagueId, list]) => [
      <LeagueHeading key={`h-${leagueId}`} leagueId={leagueId} games={list} />,
      ...list.map((g) => <GameCard key={gameKey(g)} game={g} />),
    ]),
    // A league that did not answer says so at the end instead of looking like a quiet day.
    missing.length > 0 && <ListHeading key="h-missing" text={`${missing.map(leagueShort).join(', ')} DID NOT ANSWER · RETRYING`} />,
  ].filter(Boolean);
  const shown = useProgressiveCount(rows.length);
  const ready = useLaunchStage(2);
  if (!ready) return <BootNote />;
  if (games.length === 0) {
    if (state === 'loading') return <StateView kind="loading" title="Loading scores" body={`${leagueList()}.`} />;
    if (state === 'error')
      return <StateView kind="error" title="Scores unavailable" body="The score service did not answer." onRetry={refresh} />;
    return <StateView kind="empty" title="No games" body={`Nothing today or tomorrow in ${leagueList().replace(/ and /, ' or ')}.`} />;
  }
  const label = day && day !== todayKey() ? "Tomorrow's games" : "Today's games";
  return (
    <VerticalList insetForHeader ariaLabel={label}>
      {rows.slice(0, shown)}
    </VerticalList>
  );
}

/**
 * Games grouped by league, leagues in LEAGUE_IDS order (NBA first). With
 * perDay, one group per league and day, newest day first.
 */
function byLeague(games: Game[], perDay = false): Array<[string, Game[]]> {
  const groups = new Map<string, Game[]>();
  for (const g of games) {
    const k = perDay ? `${g.leagueId}|${localDayOf(g.start)}` : g.leagueId;
    groups.set(k, [...(groups.get(k) ?? []), g]);
  }
  const rank = (leagueId: string) => (LEAGUE_IDS as readonly string[]).indexOf(leagueId);
  return [...groups.entries()].sort(([ka, a], [kb, b]) => {
    if (perDay) {
      const day = localDayOf(b[0].start).localeCompare(localDayOf(a[0].start));
      if (day) return day;
    }
    return rank(a[0].leagueId) - rank(b[0].leagueId) || ka.localeCompare(kb);
  });
}

function LeagueHeading({ leagueId, games, day = false }: { leagueId: string; games: Game[]; day?: boolean }) {
  const round = day
    ? weekdayName(new Date(games[0].start))
    : games.find((g) => g.round)?.round;
  const live = games.filter((g) => g.status === 'live').length;
  return (
    <div className="league-heading">
      <TextView as="h2" textStyle={TextStyle.META2_EMPHASIZED} textColor={TextColor.SECONDARY}>
        {[leagueName(leagueId), round].filter(Boolean).join(' · ').toUpperCase()}
      </TextView>
      {live > 0 && <span className="uit-text-meta2-emphasized live-text">{`${live} LIVE`}</span>}
    </div>
  );
}

function ResultsPage() {
  const { results, resultsFailed } = useDomain();
  const rows = byLeague(results ?? [], true).flatMap(([groupKey, list]) => [
    <LeagueHeading key={`h-${groupKey}`} leagueId={list[0].leagueId} games={list} day />,
    ...list.map((g) => <GameCard key={gameKey(g)} game={g} />),
  ]);
  const shown = useProgressiveCount(rows.length);
  if (!results) {
    return resultsFailed ? (
      <StateView kind="empty" title="Results unavailable" body="Recent finals could not be loaded." />
    ) : (
      <StateView kind="loading" title="Loading results" />
    );
  }
  if (results.length === 0) return <StateView kind="empty" title="No recent finals" body="No games in the last two days." />;
  return (
    <VerticalList insetForHeader ariaLabel="Recent results">
      {rows.slice(0, shown)}
    </VerticalList>
  );
}

const REGION: Record<string, string> = { us: 'United States', eu: 'Europe', tr: 'Turkey' };

function TablesPage() {
  const navigate = useNavigate();
  const chosen = useChosenLeagues();
  return (
    <VerticalList insetForHeader ariaLabel="League tables">
      {leagueDefs()
        .filter((l) => !NO_TABLE.includes(l.id))
        .map((l) => (
        <ListItem
          key={l.id}
          title={l.name.en}
          subtitle={REGION[l.region] ?? ''}
          avatarSrc={l.logo}
          avatarAlt=""
          onClick={() => navigate(`/table/${l.id}`)}
        />
      ))}
      <ListHeading text="YOUR LEAGUES" />
      <ListItem
        title="Choose leagues"
        subtitle={`${chosen.length} of ${OFFERED.length} on · G League, NCAA, WNBA, NBL`}
        icon={listFilled}
        onClick={() => navigate('/leagues')}
      />
    </VerticalList>
  );
}

function FavoritesPage() {
  const navigate = useNavigate();
  const { teams, players } = useFavorites();
  const { games, results } = useDomain();
  if (teams.length === 0 && players.length === 0) {
    return (
      <StateView
        kind="empty"
        title="No favorites yet"
        body={
          voiceAvailable()
            ? 'Open a team or a player and choose Favorite, or say “Hey Meta, add the Lakers to my favorites.”'
            : 'Open a team or a player and choose Favorite. Their games and stats collect here.'
        }
      />
    );
  }
  const now = games.filter((g) => teams.some((t) => playsIn(t, g)));
  // Finals from the last two days fill in when a favorite has no game today.
  const recent = (results ?? [])
    .filter((g) => teams.some((t) => playsIn(t, g) && !now.some((n) => playsIn(t, n))))
    .sort((a, b) => new Date(b.start).getTime() - new Date(a.start).getTime())
    .slice(0, 3);
  const live = now.filter((g) => g.status === 'live').length;
  return (
    <VerticalList insetForHeader ariaLabel="Favorites">
      {now.length > 0 && <ListHeading text="FAVORITES PLAYING" live={live} />}
      {now.map((g) => (
        <GameCard key={gameKey(g)} game={g} />
      ))}
      {recent.length > 0 && <ListHeading text="RECENT RESULTS" />}
      {recent.map((g) => (
        <GameCard key={gameKey(g)} game={g} />
      ))}
      {teams.length > 0 && <ListHeading text="TEAMS" />}
      {teams.map((t) => {
        const next = now.find((g) => playsIn(t, g));
        return (
          <ListItem
            key={`t-${t.leagueId}-${t.id}`}
            title={t.name}
            subtitle={[leagueName(t.leagueId), dayNote(next)].filter(Boolean).join(' · ')}
            avatarSrc={t.logo}
            avatarAlt=""
            onClick={() => navigate(`/table/${t.leagueId}/${encodeURIComponent(t.id)}`)}
          />
        );
      })}
      {players.length > 0 && <ListHeading text="PLAYERS" />}
      {players.map((p) => (
        <ListItem
          key={`p-${p.leagueId}-${p.id}`}
          title={p.name}
          subtitle={[p.teamName, dayNote(games.find((g) => playsFor(p, g))) || leagueName(p.leagueId)].filter(Boolean).join(' · ')}
          avatarPrimaryContent={<HeadshotContent photo={p.photo} name={p.name} />}
          avatarBadgeSrc={p.teamLogo}
          avatarAlt={p.name}
          onClick={() => navigate(`/player/${p.leagueId}/${encodeURIComponent(p.id)}`)}
        />
      ))}
    </VerticalList>
  );
}

/** The game is played by the favorite player's club, matched by name. */
const playsFor = (p: FavoritePlayer, g: Game) =>
  g.leagueId === p.leagueId && !!p.teamName && [g.home, g.away].some((x) => clubName(x.team) === p.teamName);

/** Where a favorite's game on the slate stands, in two words. */
function dayNote(g: Game | undefined): string {
  if (!g) return '';
  if (g.status === 'live') return 'Live now';
  if (g.status === 'final') return 'Played today';
  return g.start && localDayOf(g.start) !== todayKey() ? 'Plays tomorrow' : 'Plays today';
}

function ListHeading({ text, live = 0 }: { text: string; live?: number }) {
  return (
    <div className="league-heading">
      <TextView as="h2" textStyle={TextStyle.META2_EMPHASIZED} textColor={TextColor.SECONDARY}>
        {text}
      </TextView>
      {live > 0 && <span className="uit-text-meta2-emphasized live-text">{`${live} LIVE`}</span>}
    </div>
  );
}

function BootNote() {
  return (
    <div className="boot" role="status">
      <div className="boot-spinner" />
      <p className="boot-title">Loading scores</p>
      <p className="boot-body">{`${leagueList()}.`}</p>
    </div>
  );
}
