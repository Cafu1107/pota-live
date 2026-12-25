import { AvatarSize, Button, ButtonRail, Page, Panel, ScrollView, TextColor, TextStyle, TextView, Toast } from '@wearables-ui-toolkit/mrbd';
import { isFavoritePlayer, toggleFavoritePlayer, useFavorites } from '../favorites';
import { useNavigate, useParams } from 'react-router-dom';
import { useGameColors } from '../teamColor';
import { Headshot } from '../components/Headshot';
import { StateView } from '../components/StateView';
import { countryName, playerKey, teamName, type GameDetail, type PlayerDetail, type PlayerLine } from '../domain';
import { useGameDetail, usePlayer } from '../useRemote';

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
        {remote.state === 'error' ? (
          <StateView kind="error" title="Player unavailable" body="The score feed did not answer. Trying again in 30 seconds." />
        ) : (
          <StateView kind={remote.state === 'loading' ? 'loading' : 'empty'} title={remote.state === 'loading' ? 'Loading player' : 'Player not found'} />
        )}
      </Page>
    );
  }

  return <PlayerCard detail={detail} player={player} side={s} />;
}

function PlayerCard({ detail, player, side: s }: { detail: GameDetail; player: PlayerLine; side: 'home' | 'away' }) {
  const game = detail.game;
  const color = useGameColors(game)[s];
  const season = usePlayer(game.leagueId, player.id || undefined).data;
  const navigate = useNavigate();
  const favorites = useFavorites();
  const starred = !!player.id && isFavoritePlayer(favorites, game.leagueId, player.id);
  const handleFavorite = () => {
    const now = toggleFavoritePlayer({
      leagueId: game.leagueId,
      id: player.id,
      name: player.name,
      photo: player.photo ?? season?.bio.photo,
      teamName: teamName(game[s]),
      teamLogo: game[s].team.logo,
    });
    Toast.show(now ? 'Added to favorites' : 'Removed from favorites');
  };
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
    // NBA feeds have no efficiency rating; defensive rebounds fill the slot.
    player.eff === undefined ? ['DREB', String(player.dreb)] : ['EFF', String(player.eff)],
  ];
  const meta = [player.number ? `#${player.number}` : '', player.position, player.starter ? 'Starter' : 'Bench']
    .filter(Boolean)
    .join(' · ');

  return (
    <Page headerText={teamName(game[s])} enableSystemBarInset={false}>
      <div className="action-page-shell">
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

              <div className="stat-grid stat-grid-3 player-big" role="list" aria-label="Main statistics">
                {big.map(([label, value]) => (
                  <div key={label} className="stat" role="listitem">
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

              <SectionTitle>THIS GAME</SectionTitle>
              <div className="stat-grid" role="list" aria-label="Other statistics">
                {other.map(([label, value]) => (
                  <div key={label} className="stat" role="listitem">
                    <TextView as="span" textStyle={TextStyle.BODY1_EMPHASIZED}>
                      {value}
                    </TextView>
                    <TextView as="span" textStyle={TextStyle.META3} textColor={TextColor.SECONDARY}>
                      {label}
                    </TextView>
                  </div>
                ))}
              </div>

              {season && <SeasonSection season={season} />}
            </div>
          </Panel>
        </ScrollView>
        {/* Players without a feed id have no profile to come back to. */}
        {player.id && (
          <div className="action-dock">
            <ButtonRail>
              <Button title={starred ? 'Unfavorite' : 'Favorite'} onClick={handleFavorite} />
            <Button title="Profile" onClick={() => navigate(`/player/${game.leagueId}/${encodeURIComponent(player.id)}`)} />
            </ButtonRail>
          </div>
        )}
      </div>
    </Page>
  );
}

function SectionTitle({ children }: { children: string }) {
  return (
    <TextView as="h2" textStyle={TextStyle.META2_EMPHASIZED} textColor={TextColor.SECONDARY}>
      {children}
    </TextView>
  );
}

const one = (v: number | undefined) => (v === undefined ? '–' : v.toFixed(1));
const percent = (v: number | undefined) => (v === undefined ? '–' : `${(v <= 1 ? v * 100 : v).toFixed(1)}%`);

/** Season averages and the bio facts a broadcaster would put on screen. */
export function SeasonSection({ season }: { season: PlayerDetail }) {
  const a = season.averages;
  const bio = season.bio;
  const facts = [
    bio.height ? `${Math.round(bio.height)} cm` : '',
    bio.age ? `${bio.age} yrs` : '',
    countryName(bio.nationality) ?? '',
    bio.college ?? '',
    bio.experience ?? '',
  ].filter(Boolean);
  if (!a?.gp && facts.length === 0) return null;
  const cells: Array<[string, string]> = a?.gp
    ? [
        ['PPG', one(a.pts)],
        ['RPG', one(a.reb)],
        ['APG', one(a.ast)],
        ['FG%', percent(a.fgPct)],
        ['3P%', percent(a.tpPct)],
        ['FT%', percent(a.ftPct)],
      ]
    : [];
  return (
    <section className="season" aria-label="Season">
      <div className="season-head">
        <SectionTitle>{(season.season ? `${season.season} SEASON` : 'THIS SEASON').toUpperCase()}</SectionTitle>
        {a?.gp ? (
          <TextView as="span" textStyle={TextStyle.META2} textColor={TextColor.SECONDARY}>
            {[`${a.gp} GP`, a.min !== undefined ? `${one(a.min)} MIN` : ''].filter(Boolean).join(' · ')}
          </TextView>
        ) : null}
      </div>
      {cells.length > 0 && (
        <div className="stat-grid stat-grid-3" role="list" aria-label="Season averages">
          {cells.map(([label, value]) => (
            <div key={label} className="stat" role="listitem">
              <TextView as="span" textStyle={TextStyle.BODY1_EMPHASIZED}>
                {value}
              </TextView>
              <TextView as="span" textStyle={TextStyle.META3} textColor={TextColor.SECONDARY}>
                {label}
              </TextView>
            </div>
          ))}
        </div>
      )}
      {facts.length > 0 && (
        <TextView as="p" textStyle={TextStyle.META1} textColor={TextColor.SECONDARY}>
          {facts.join(' · ')}
        </TextView>
      )}
    </section>
  );
}
