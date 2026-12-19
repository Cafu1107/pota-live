import { SubNavigationPager, VerticalList, ListItem } from '@wearables-ui-toolkit/mrbd';
import calendarFilled from '@wearables-ui-toolkit/icons/svg/calendar__filled.svg';
import circleCheckFilled from '@wearables-ui-toolkit/icons/svg/circlecheck__filled.svg';
import trophyFilled from '@wearables-ui-toolkit/icons/svg/trophy__filled.svg';
import { useNavigate } from 'react-router-dom';
import { GameRow } from './components/GameRow';
import { StateView } from './components/StateView';
import { gameKey, leagueDefs } from './domain';
import { useDomain } from './DomainContext';
import { todayKey } from './pota/lib/time';

export function HomePager() {
  const { pageIndex, setPageIndex } = useDomain();
  return (
    <SubNavigationPager
      items={[
        { label: 'Today', icon: calendarFilled },
        { label: 'Results', icon: circleCheckFilled },
        { label: 'Tables', icon: trophyFilled },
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
      {games.map((g) => (
        <GameRow key={gameKey(g)} game={g} />
      ))}
    </VerticalList>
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
      {results.map((g) => (
        <GameRow key={gameKey(g)} game={g} results />
      ))}
    </VerticalList>
  );
}

const REGION: Record<string, string> = { eu: 'Europe', tr: 'Turkey' };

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
