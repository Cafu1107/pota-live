import { ListItem, Page, VerticalList } from '@wearables-ui-toolkit/mrbd';
import { useNavigate, useParams } from 'react-router-dom';
import { StateView } from '../components/StateView';
import { leagueShort } from '../domain';
import { useStandings } from '../useRemote';

export function TablePage() {
  const { leagueId = '' } = useParams();
  const navigate = useNavigate();
  const remote = useStandings(leagueId);
  const group = remote.data?.[0];
  const header = leagueShort(leagueId);

  if (!group || group.rows.length === 0) {
    return (
      <Page headerText={header} enableSystemBarInset={false}>
        <StateView kind={remote.state === 'loading' ? 'loading' : 'empty'} title={remote.state === 'loading' ? 'Loading table' : 'No table'} />
      </Page>
    );
  }

  return (
    <Page headerText={header} headerMetadata={group.season} enableSystemBarInset={false}>
      <VerticalList insetForHeader ariaLabel={`${header} standings`}>
        {group.rows.map((r) => (
          <ListItem
            key={r.team.id}
            title={`${r.rank}. ${r.team.short || r.team.name}`}
            subtitle={`${r.w}–${r.l}`}
            subtitleContentDescription={`${r.w} wins, ${r.l} losses`}
            avatarSrc={r.team.logo}
            avatarAlt=""
            onClick={() => navigate(`/table/${leagueId}/${encodeURIComponent(r.team.id)}`)}
          />
        ))}
      </VerticalList>
    </Page>
  );
}
