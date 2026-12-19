import { ListItem, SubtitleTextColor } from '@wearables-ui-toolkit/mrbd';
import bellFilled from '@wearables-ui-toolkit/icons/svg/bell__filled.svg';
import { useNavigate } from 'react-router-dom';
import { formatPointInTime, leagueShort, matchup, statusText, teamLabel, type Game } from '../domain';
import { useDomain } from '../DomainContext';

function dayLabel(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', { weekday: 'short' });
}

/**
 * One game: both crests, "FEN 78–74 RMB", where the game stands, and its
 * tip-off time (or the day, for results). Followed games carry a bell.
 */
export function GameRow({ game, results = false }: { game: Game; results?: boolean }) {
  const navigate = useNavigate();
  const { isFollowed } = useDomain();
  const followed = isFollowed(game);
  const live = game.status === 'live';
  const scheduled = game.status === 'scheduled';

  const subtitle = results ? leagueShort(game.leagueId) : statusText(game);
  const time = results ? dayLabel(game.start) : scheduled && !game.timeTbd ? formatPointInTime(game.start) : undefined;

  return (
    <ListItem
      title={matchup(game)}
      titleContentDescription={`${teamLabel(game.home)} ${game.home.score ?? ''} ${teamLabel(game.away)} ${game.away.score ?? ''}`}
      subtitle={subtitle}
      subtitleTextColor={live ? SubtitleTextColor.POSITIVE : undefined}
      avatarSrc={game.home.team.logo}
      avatarSecondarySrc={game.away.team.logo}
      avatarAlt={`${teamLabel(game.home)} and ${teamLabel(game.away)}`}
      {...(followed && !time
        ? { statusIndicatorIcons: [{ icon: bellFilled, accessibilityContentDescription: 'Following' }] }
        : { timestamp: time })}
      onClick={() => navigate(`/game/${game.leagueId}/${encodeURIComponent(game.id)}`)}
    />
  );
}
