import { Avatar, AvatarSize, Page, Panel, ScrollView, TextColor, TextStyle, TextView } from '@wearables-ui-toolkit/mrbd';
import { useParams } from 'react-router-dom';
import { StateView } from '../components/StateView';
import { leagueName } from '../domain';
import { useStandings } from '../useRemote';

export function TeamPage() {
  const { leagueId = '', teamId = '' } = useParams();
  const remote = useStandings(leagueId);
  const row = remote.data?.flatMap((g) => g.rows).find((r) => r.team.id === teamId);

  if (!row) {
    return (
      <Page headerText="Team" enableSystemBarInset={false}>
        <StateView kind={remote.state === 'loading' ? 'loading' : 'empty'} title={remote.state === 'loading' ? 'Loading team' : 'Team not found'} />
      </Page>
    );
  }

  const diff = row.diff ?? (row.pf !== undefined && row.pa !== undefined ? row.pf - row.pa : undefined);
  const stats: Array<[string, string]> = [
    ['RANK', String(row.rank)],
    ['RECORD', `${row.w}–${row.l}`],
    ['DIFF', diff === undefined ? '–' : diff > 0 ? `+${diff}` : String(diff)],
    ['HOME', row.home ?? '–'],
    ['AWAY', row.away ?? '–'],
    ['STREAK', row.streak ?? '–'],
  ];
  const form = row.form?.slice(-5).map((w) => (w ? 'W' : 'L')).join(' ');

  return (
    <Page headerText="Team" enableSystemBarInset={false}>
      <ScrollView insetForHeader tabIndex={0} ariaLabel={`${row.team.name} season`}>
        <Panel width="100%">
          <div className="content-inset">
            <div className="identity">
              <Avatar src={row.team.logo} alt={row.team.name} size={AvatarSize.XLARGE} />
              <div className="fact">
                <TextView as="p" textStyle={TextStyle.BODY2_EMPHASIZED}>
                  {row.team.name}
                </TextView>
                <TextView as="p" textStyle={TextStyle.META1} textColor={TextColor.SECONDARY}>
                  {leagueName(leagueId)}
                </TextView>
              </div>
            </div>
            <div className="stat-grid stat-grid-3" role="table" aria-label="Season statistics">
              {stats.map(([label, value]) => (
                <div key={label} className="stat" role="cell">
                  <TextView as="span" textStyle={TextStyle.HEADING2}>
                    {value}
                  </TextView>
                  <TextView as="span" textStyle={TextStyle.META2} textColor={TextColor.SECONDARY}>
                    {label}
                  </TextView>
                </div>
              ))}
            </div>
            {form && (
              <div className="fact">
                <TextView as="p" textStyle={TextStyle.LABEL} textColor={TextColor.SECONDARY}>
                  LAST FIVE
                </TextView>
                <TextView as="p" textStyle={TextStyle.BODY2_EMPHASIZED}>
                  {form}
                </TextView>
              </div>
            )}
          </div>
        </Panel>
      </ScrollView>
    </Page>
  );
}
