import { ListItem, SubNavigationPager, TextColor, TextStyle, TextView, VerticalList } from '@wearables-ui-toolkit/mrbd';
import calendarFilled from '@wearables-ui-toolkit/icons/svg/calendar__filled.svg';
import circleCheckFilled from '@wearables-ui-toolkit/icons/svg/circlecheck__filled.svg';
import standingsFilled from '@wearables-ui-toolkit/icons/svg/standings__filled.svg';
import { useNavigate } from 'react-router-dom';
import { GameCard } from './components/GameCard';
import { StateView } from './components/StateView';
import { gameKey, LEAGUE_IDS, leagueDefs, leagueName, type Game } from './domain';
import { useDomain } from './DomainContext';
import { localDayOf, todayKey } from './pota/lib/time';

export function HomePager() {
  const { pageIndex, setPageIndex } = useDomain();
  return (
    <SubNavigationPager
      items={[
        { label: 'Today', icon: calendarFilled },
        { label: 'Results', icon: circleCheckFilled },
        { label: 'Tables', icon: standingsFilled },
      ]}
      currentPageIndex={pageIndex}
      onPageChange={(i) => setPageIndex(i)}
      homeIndex={0}
      ariaLabel="Pota Live"
    >
      <TodayPage />
      <ResultsPage />
      <TablesPage />
    </SubNavigationPager>
  );
}

function TodayPage() {
  const { games, day, state, refresh } = useDomain();
  if (games.length === 0) {
    if (state === 'loading') return <StateView kind="loading" title="Loading scores" body="EuroLeague, EuroCup and Turkish Super League." />;
    if (state === 'error')
      return <StateView kind="error" title="Scores unavailable" body="The score service did not answer." onRetry={refresh} />;
    return <StateView kind="empty" title="No games" body="Nothing today or tomorrow in EuroLeague, EuroCup or the Turkish Super League." />;
  }
  const label = day && day !== todayKey() ? "Tomorrow's games" : "Today's games";
  return (
    <VerticalList insetForHeader ariaLabel={label}>
      {byLeague(games).map(([leagueId, list]) => [
        <LeagueHeading key={`h-${leagueId}`} leagueId={leagueId} games={list} />,
        ...list.map((g) => <GameCard key={gameKey(g)} game={g} />),
      ])}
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
    ? new Date(games[0].start).toLocaleDateString('en-GB', { weekday: 'long' })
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
      {byLeague(results, true).map(([groupKey, list]) => [
        <LeagueHeading key={`h-${groupKey}`} leagueId={list[0].leagueId} games={list} day />,
        ...list.map((g) => <GameCard key={gameKey(g)} game={g} />),
      ])}
    </VerticalList>
  );
}

const REGION: Record<string, string> = { us: 'United States', eu: 'Europe', tr: 'Turkey' };

function TablesPage() {
  const navigate = useNavigate();
  return (
    <VerticalList insetForHeader ariaLabel="League tables">
      {leagueDefs().map((l) => (
        <ListItem
          key={l.id}
          title={l.name.en}
          subtitle={REGION[l.region] ?? ''}
          avatarSrc={l.logo}
          avatarAlt=""
          onClick={() => navigate(`/table/${l.id}`)}
        />
      ))}
    </VerticalList>
  );
}
