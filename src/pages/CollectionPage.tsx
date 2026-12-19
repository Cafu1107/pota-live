import { ListItem, Page, VerticalList } from '@wearables-ui-toolkit/mrbd';
import { useNavigate } from 'react-router-dom';
import { formatPointInTime, gameKey, matchup, statusText } from '../domain';
import { useDomain } from '../DomainContext';
import { CollectionEmptyPage } from './CollectionEmptyPage';
import { todayKey } from '../pota/lib/time';

export function CollectionPage() {
  const { games, day, state } = useDomain();
  const navigate = useNavigate();

  if (games.length === 0) {
    return <CollectionEmptyPage state={state} />;
  }

  const header = day && day !== todayKey() ? 'Tomorrow' : 'Today';

  return (
    <Page headerText={header} enableSystemBarInset={false}>
      <VerticalList insetForHeader ariaLabel={`${header}'s games`}>
        {games.map((g) => (
          <ListItem
            key={gameKey(g)}
            title={matchup(g)}
            subtitle={statusText(g)}
            timestamp={g.status === 'scheduled' && !g.timeTbd ? formatPointInTime(g.start) : undefined}
            onClick={() => navigate(`/game/${g.leagueId}/${encodeURIComponent(g.id)}`)}
          />
        ))}
      </VerticalList>
    </Page>
  );
}
