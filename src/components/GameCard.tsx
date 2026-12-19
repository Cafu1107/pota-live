import { Avatar, AvatarSize, Container, IconImage, TextColor, TextStyle, TextView } from '@wearables-ui-toolkit/mrbd';
import bellFilled from '@wearables-ui-toolkit/icons/svg/bell__filled.svg';
import starFilled from '@wearables-ui-toolkit/icons/svg/star__filled.svg';
import { useNavigate } from 'react-router-dom';
import { formatPointInTime, sidesOf, statusText, teamLabel, teamName, versusWord, type Game } from '../domain';
import { useDomain } from '../DomainContext';
import { hasFavoriteTeam, useFavorites } from '../favorites';

type SideKey = 'home' | 'away';

/**
 * A broadcast-style score card: one line per team (crest, club, score), the
 * losing side dimmed, and where the game stands on the right. The whole card
 * opens the game.
 */
export function GameCard({ game }: { game: Game }) {
  const navigate = useNavigate();
  const { isFollowed } = useDomain();
  const followed = isFollowed(game);
  const starred = hasFavoriteTeam(useFavorites(), game);
  const live = game.status === 'live';
  const scheduled = game.status === 'scheduled';
  const hasScore = live || game.status === 'final';
  const h = game.home.score ?? 0;
  const a = game.away.score ?? 0;
  const dim = (s: SideKey) => game.status === 'final' && (s === 'home' ? h < a : a < h);

  const status = scheduled ? (game.timeTbd ? 'TBD' : formatPointInTime(game.start)) : statusText(game);
  const [first, second] = sidesOf(game);
  const said = (s: SideKey) => `${teamLabel(game[s])}${hasScore ? ` ${game[s].score ?? 0}` : ''}`;
  const label = `${said(first)} ${versusWord(game)} ${said(second)}, ${status}`;

  const line = (s: SideKey) => (
    <div className="game-card-team">
      <Avatar src={game[s].team.logo} alt="" size={AvatarSize.XSMALL} />
      <TextView
        as="span"
        className="game-card-name"
        textStyle={dim(s) ? TextStyle.BODY2 : TextStyle.BODY2_EMPHASIZED}
        textColor={dim(s) ? TextColor.SECONDARY : TextColor.PRIMARY}
      >
        {teamName(game[s])}
      </TextView>
      {hasScore && (
        <TextView
          as="span"
          className="game-card-score"
          textStyle={TextStyle.BODY1_EMPHASIZED}
          textColor={dim(s) ? TextColor.SECONDARY : TextColor.PRIMARY}
        >
          {String(game[s].score ?? 0)}
        </TextView>
      )}
    </div>
  );

  return (
    <Container
      className="game-card"
      aria-label={label}
      onClick={() => navigate(`/game/${game.leagueId}/${encodeURIComponent(game.id)}`)}
    >
      <div className="game-card-body">
        <div className="game-card-teams">
          {line(first)}
          {line(second)}
        </div>
        <div className="game-card-status">
          {live ? (
            <span className="live-status">
              <span className="live-dot" aria-hidden="true" />
              <span className="uit-text-meta1-emphasized live-text">{status}</span>
            </span>
          ) : (
            <TextView as="span" textStyle={TextStyle.META1_EMPHASIZED} textColor={scheduled ? TextColor.PRIMARY : TextColor.SECONDARY}>
              {status}
            </TextView>
          )}
          {(followed || starred) && (
            <span className="game-card-marks">
              {starred && (
                <span role="img" aria-label="Favorite team" className="game-card-bell">
                  <IconImage source={starFilled} />
                </span>
              )}
              {followed && (
                <span role="img" aria-label="Following" className="game-card-bell">
                  <IconImage source={bellFilled} />
                </span>
              )}
            </span>
          )}
        </div>
      </div>
    </Container>
  );
}
