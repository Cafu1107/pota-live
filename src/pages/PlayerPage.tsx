import { AvatarSize, Page, Panel, ScrollView, TextColor, TextStyle, TextView } from '@wearables-ui-toolkit/mrbd';
import { useParams } from 'react-router-dom';
import { useGameColors } from '../teamColor';
import { Headshot } from '../components/Headshot';
import { StateView } from '../components/StateView';
import { playerKey, teamName, type GameDetail, type PlayerLine } from '../domain';
import { useGameDetail } from '../useRemote';

const pctOf = (m: number, a: number) => (a > 0 ? Math.round((m / a) * 100) : null);

export function PlayerPage() {
  const { leagueId = '', id = '', side = 'home', playerId = '' } = useParams();
  const remote = useGameDetail(leagueId, id);
  const s = side === 'away' ? 'away' : 'home';
  const detail = remote.data;
  const player = detail?.box?.[s].players.find((p) => playerKey(p) === playerId);

  if (!player || !detail) {
    return (
      <Page headerText="Player" enableSystemBarInset={false}>
        <StateView
          kind={remote.state === 'loading' ? 'loading' : 'empty'}
          title={remote.state === 'loading' ? 'Loading player' : 'Player not found'}
        />
      </Page>
    );
  }

  return <PlayerCard detail={detail} player={player} side={s} />;
}

function PlayerCard({ detail, player, side: s }: { detail: GameDetail; player: PlayerLine; side: 'home' | 'away' }) {
  const game = detail.game;
  const color = useGameColors(game)[s];
  const sign = (n: number | undefined) => (n === undefined ? '–' : n > 0 ? `+${n}` : String(n));
  const big: Array<[string, string]> = [
    ['PTS', String(player.pts)],
    ['REB', String(player.reb)],
    ['AST', String(player.ast)],
  ];
  const shooting: Array<[string, number, number]> = [
    ['Field goals', player.fgm, player.fga],
    ['Three pointers', player.tpm, player.tpa],
    ['Free throws', player.ftm, player.fta],
  ];
  const other: Array<[string, string]> = [
    ['MIN', player.min ?? '–'],
    ['STL', String(player.stl)],
    ['BLK', String(player.blk)],
    ['TOV', String(player.tov)],
    ['PF', String(player.pf)],
    ['+/-', sign(player.pm)],
    ['OREB', String(player.oreb)],
    ['EFF', player.eff === undefined ? '–' : String(player.eff)],
  ];
  const meta = [player.number ? `#${player.number}` : '', player.position, player.starter ? 'Starter' : 'Bench']
    .filter(Boolean)
    .join(' · ');

  return (
    <Page headerText={teamName(game[s])} enableSystemBarInset={false}>
      <ScrollView insetForHeader tabIndex={0} ariaLabel={`${player.name} statistics`}>
        <Panel width="100%">
          <div className="content-inset">
            <div className="player-hero">
              <Headshot photo={player.photo} name={player.name} color={color} crest={game[s].team.logo} size={AvatarSize.XLARGE} />
              <div className="fact">
                <TextView as="h1" textStyle={TextStyle.BODY1_EMPHASIZED}>
                  {player.name}
                </TextView>
                <TextView as="p" textStyle={TextStyle.META1} textColor={TextColor.SECONDARY}>
                  {meta}
                </TextView>
              </div>
            </div>

            <div className="stat-grid stat-grid-3 player-big" role="table" aria-label="Main statistics">
              {big.map(([label, value]) => (
                <div key={label} className="stat" role="cell">
                  <TextView as="span" textStyle={TextStyle.NUMERAL2}>
                    {value}
                  </TextView>
                  <TextView as="span" textStyle={TextStyle.META2_EMPHASIZED} textColor={TextColor.SECONDARY}>
                    {label}
                  </TextView>
                </div>
              ))}
            </div>

            <section className="shooting" aria-label="Shooting">
              <TextView as="h2" textStyle={TextStyle.META2_EMPHASIZED} textColor={TextColor.SECONDARY}>
                SHOOTING
              </TextView>
              {shooting.map(([label, m, a]) => {
                const p = pctOf(m, a);
                return (
                  <div key={label} className="shot-row">
                    <div className="shot-row-text">
                      <TextView as="span" textStyle={TextStyle.META1}>
                        {label}
                      </TextView>
                      <TextView as="span" textStyle={TextStyle.META1_EMPHASIZED}>
                        {`${m}/${a}`}
                      </TextView>
                      <TextView as="span" textStyle={TextStyle.META1} textColor={TextColor.SECONDARY} className="shot-row-pct">
                        {p === null ? '–' : `${p}%`}
                      </TextView>
                    </div>
                    <div className="meter" aria-hidden="true">
                      <span style={{ inlineSize: `${p ?? 0}%`, background: color }} />
                    </div>
                  </div>
                );
              })}
            </section>

            <div className="stat-grid" role="table" aria-label="Other statistics">
              {other.map(([label, value]) => (
                <div key={label} className="stat" role="cell">
                  <TextView as="span" textStyle={TextStyle.BODY1_EMPHASIZED}>
                    {value}
                  </TextView>
                  <TextView as="span" textStyle={TextStyle.META3} textColor={TextColor.SECONDARY}>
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
