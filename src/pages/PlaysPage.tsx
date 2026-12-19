import { Page, Panel, ScrollView, TextColor, TextStyle, TextView } from '@wearables-ui-toolkit/mrbd';
import { useParams } from 'react-router-dom';
import { StateView } from '../components/StateView';
import { describePlay, recentPlays, teamCode } from '../domain';
import { useGameDetail } from '../useRemote';

export function PlaysPage() {
  const { leagueId = '', id = '' } = useParams();
  const remote = useGameDetail(leagueId, id);
  const plays = recentPlays(remote.data?.plays, 30);

  if (!remote.data || plays.length === 0) {
    return (
      <Page headerText="Plays" enableSystemBarInset={false}>
        <StateView kind={remote.state === 'loading' ? 'loading' : 'empty'} title={remote.state === 'loading' ? 'Loading plays' : 'No plays yet'} />
      </Page>
    );
  }

  const g = remote.data.game;
  return (
    <Page headerText="Plays" headerMetadata={g.status === 'live' ? 'Live' : undefined} enableSystemBarInset={false}>
      <ScrollView insetForHeader tabIndex={0} ariaLabel="Latest plays, newest first">
        <Panel width="100%">
          <div className="content-inset">
            {plays.map((p) => (
              <div key={p.id} className="fact">
                <TextView as="p" textStyle={TextStyle.BODY2}>
                  {describePlay(p)}
                </TextView>
                <TextView as="p" textStyle={TextStyle.META2} textColor={TextColor.SECONDARY}>
                  {[
                    `${p.period > 4 ? 'OT' : `Q${p.period}`} ${p.clock}`,
                    p.side ? teamCode(g[p.side]) : '',
                    p.homeScore !== undefined && p.awayScore !== undefined ? `${p.homeScore}–${p.awayScore}` : '',
                  ]
                    .filter(Boolean)
                    .join('  ·  ')}
                </TextView>
              </div>
            ))}
          </div>
        </Panel>
      </ScrollView>
    </Page>
  );
}
