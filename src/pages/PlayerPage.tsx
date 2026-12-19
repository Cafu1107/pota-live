import { Avatar, AvatarSize, Page, Panel, ScrollView, TextColor, TextStyle, TextView } from '@wearables-ui-toolkit/mrbd';
import { useParams } from 'react-router-dom';
import { StateView } from '../components/StateView';
import { playerKey, teamLabel } from '../domain';
import { useGameDetail } from '../useRemote';

const pct = (m: number, a: number) => (a > 0 ? `${Math.round((m / a) * 100)}%` : '–');

export function PlayerPage() {
  const { leagueId = '', id = '', side = 'home', playerId = '' } = useParams();
  const remote = useGameDetail(leagueId, id);
  const s = side === 'away' ? 'away' : 'home';
  const player = remote.data?.box?.[s].players.find((p) => playerKey(p) === playerId);

  if (!player || !remote.data) {
    return (
      <Page headerText="Player" enableSystemBarInset={false}>
        <StateView kind={remote.state === 'loading' ? 'loading' : 'empty'} title={remote.state === 'loading' ? 'Loading player' : 'Player not found'} />
      </Page>
    );
  }

  const team = teamLabel(remote.data.game[s]);
  const stats: Array<[string, string]> = [
    ['PTS', String(player.pts)],
    ['REB', String(player.reb)],
    ['AST', String(player.ast)],
    ['MIN', player.min ?? '–'],
    ['FG', `${player.fgm}/${player.fga}`],
    ['3P', `${player.tpm}/${player.tpa}`],
    ['FT', `${player.ftm}/${player.fta}`],
    ['FG%', pct(player.fgm, player.fga)],
    ['STL', String(player.stl)],
    ['BLK', String(player.blk)],
    ['TOV', String(player.tov)],
    ['+/-', player.pm === undefined ? '–' : player.pm > 0 ? `+${player.pm}` : String(player.pm)],
  ];

  return (
    <Page headerText="Player" enableSystemBarInset={false}>
      <ScrollView insetForHeader tabIndex={0} ariaLabel={`${player.name} statistics`}>
        <Panel width="100%">
          <div className="content-inset">
            <div className="identity">
              <Avatar src={player.photo} alt={player.name} size={AvatarSize.XLARGE} />
              <div className="fact">
                <TextView as="p" textStyle={TextStyle.BODY2_EMPHASIZED}>
                  {player.number ? `#${player.number} ${player.name}` : player.name}
                </TextView>
                <TextView as="p" textStyle={TextStyle.META1} textColor={TextColor.SECONDARY}>
                  {[team, player.position, player.starter ? 'Starter' : 'Bench'].filter(Boolean).join(' · ')}
                </TextView>
              </div>
            </div>
            <div className="stat-grid" role="table" aria-label="Game statistics">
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
          </div>
        </Panel>
      </ScrollView>
    </Page>
  );
}
