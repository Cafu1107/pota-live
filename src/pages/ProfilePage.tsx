import { AvatarSize, Button, ButtonRail, Page, Panel, ScrollView, TextColor, TextStyle, TextView, Toast } from '@wearables-ui-toolkit/mrbd';
import { useNavigate, useParams } from 'react-router-dom';
import { Headshot } from '../components/Headshot';
import { StateView } from '../components/StateView';
import { clubName, type PlayerDetail } from '../domain';
import { isFavoritePlayer, toggleFavoritePlayer, useFavorites } from '../favorites';
import type { GameLogRow } from '../pota/data/types';
import { useTeamColor } from '../teamColor';
import { usePlayer } from '../useRemote';
import { SeasonSection } from './PlayerPage';

/**
 * A player outside any game: opened from favorites and team rosters. Shows
 * the season, the latest games and the club, from the player feed alone.
 */
export function ProfilePage() {
  const { leagueId = '', playerId = '' } = useParams();
  const remote = usePlayer(leagueId, playerId || undefined);
  const favorites = useFavorites();
  const saved = favorites.players.find((p) => p.leagueId === leagueId && p.id === playerId);

  if (!remote.data) {
    const loading = remote.state === 'loading';
    return (
      <Page headerText={saved?.teamName ?? 'Player'} enableSystemBarInset={false}>
        <StateView
          kind={loading ? 'loading' : 'error'}
          title={loading ? 'Loading player' : 'Player unavailable'}
          body={loading ? saved?.name : 'The player feed did not answer.'}
        />
      </Page>
    );
  }
  return <Profile leagueId={leagueId} detail={remote.data} />;
}

function Profile({ leagueId, detail }: { leagueId: string; detail: PlayerDetail }) {
  const navigate = useNavigate();
  const favorites = useFavorites();
  const bio = detail.bio;
  const team = bio.team;
  const color = useTeamColor(team);
  const starred = isFavoritePlayer(favorites, leagueId, bio.id);
  const meta = [bio.number ? `#${bio.number}` : '', bio.position, team ? clubName(team) : ''].filter(Boolean).join(' · ');
  const recent = [...(detail.gameLog ?? [])].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 5);

  const handleFavorite = () => {
    const now = toggleFavoritePlayer({
      leagueId,
      id: bio.id,
      name: bio.name,
      photo: bio.photo,
      teamName: team ? clubName(team) : undefined,
      teamLogo: team?.logo,
    });
    Toast.show(now ? 'Added to favorites' : 'Removed from favorites');
  };

  return (
    <Page headerText={team ? clubName(team) : 'Player'} enableSystemBarInset={false}>
      <div className="action-page-shell">
        <ScrollView insetForHeader tabIndex={0} ariaLabel={`${bio.name} profile`}>
          <Panel width="100%">
            <div className="content-inset">
              <div className="player-hero">
                <Headshot photo={bio.photo} name={bio.name} color={color} crest={team?.logo} size={AvatarSize.XLARGE} />
                <div className="fact">
                  <TextView as="h1" textStyle={TextStyle.BODY1_EMPHASIZED}>
                    {bio.name}
                  </TextView>
                  <TextView as="p" textStyle={TextStyle.META1} textColor={TextColor.SECONDARY}>
                    {meta}
                  </TextView>
                </div>
              </div>
              <SeasonSection season={detail} />
              {recent.length > 0 && <RecentGames rows={recent} />}
            </div>
          </Panel>
        </ScrollView>
        <div className="action-dock">
          <ButtonRail>
            <Button title={starred ? 'Unfavorite' : 'Favorite'} onClick={handleFavorite} />
            {team?.id && <Button title="Team" onClick={() => navigate(`/table/${leagueId}/${encodeURIComponent(team.id)}`)} />}
          </ButtonRail>
        </div>
      </div>
    </Page>
  );
}

function RecentGames({ rows }: { rows: GameLogRow[] }) {
  return (
    <section className="recent-games" aria-label="Latest games">
      <TextView as="h2" textStyle={TextStyle.META2_EMPHASIZED} textColor={TextColor.SECONDARY}>
        LATEST GAMES
      </TextView>
      <div className="log-table" role="table" aria-label="Latest games">
        <div className="log-row log-head" role="row">
          {['GAME', 'PTS', 'REB', 'AST'].map((h) => (
            <TextView key={h} as="span" role="columnheader" textStyle={TextStyle.META3} textColor={TextColor.SECONDARY}>
              {h}
            </TextView>
          ))}
        </div>
        {rows.map((r, i) => {
          const day = new Date(r.date);
          const when = Number.isNaN(day.getTime()) ? '' : day.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
          const result = [r.result, r.score?.replace(/\s*-\s*/, '–')].filter(Boolean).join(' ');
          return (
            <div key={r.gameId ?? `${r.date}-${i}`} className="log-row" role="row">
              <div className="log-game" role="rowheader">
                <TextView as="span" textStyle={TextStyle.META1_EMPHASIZED} className="table-name">
                  {`${r.home === false ? '@' : 'vs'} ${r.opponent}`}
                </TextView>
                <TextView as="span" textStyle={TextStyle.META3} textColor={TextColor.SECONDARY}>
                  {[when, result].filter(Boolean).join(' · ')}
                </TextView>
              </div>
              <TextView as="span" role="cell" textStyle={TextStyle.META1_EMPHASIZED} className="table-num">
                {String(r.line.pts)}
              </TextView>
              <TextView as="span" role="cell" textStyle={TextStyle.META1} className="table-num">
                {String(r.line.reb)}
              </TextView>
              <TextView as="span" role="cell" textStyle={TextStyle.META1} className="table-num">
                {String(r.line.ast)}
              </TextView>
            </div>
          );
        })}
      </div>
    </section>
  );
}
