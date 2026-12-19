import {
  Button,
  ButtonRail,
  Page,
  Panel,
  ScrollView,
  TextColor,
  TextStyle,
  TextView,
  Toast,
} from '@wearables-ui-toolkit/mrbd';
import { useParams } from 'react-router-dom';
import { formatPointInTime, leagueName, periodLine, scoreLine, statusText, teamLabel } from '../domain';
import { useDomain } from '../DomainContext';

export function DetailPage() {
  const { leagueId, id } = useParams();
  const { games, state, isFollowed, toggleFollow } = useDomain();
  const game = games.find((g) => g.leagueId === leagueId && g.id === id);

  if (!game) {
    return <NotFoundPage loading={state === 'loading'} />;
  }

  const live = game.status === 'live';
  const scheduled = game.status === 'scheduled';
  const canFollow = live || scheduled;
  const following = isFollowed(game);
  const periods = periodLine(game);

  const handleFollow = () => {
    const now = toggleFollow(game);
    Toast.show(now ? 'Following: scores read aloud at each break' : 'Stopped following');
  };

  return (
    <Page headerText={live ? 'Live game' : 'Game'} enableSystemBarInset={false}>
      <div className="action-page-shell">
        <ScrollView insetForHeader tabIndex={0} ariaLabel={`${teamLabel(game.home)} against ${teamLabel(game.away)}`}>
          <Panel width="100%">
            <div className="content-inset">
              <TextView as="p" textStyle={TextStyle.LABEL} textColor={TextColor.SECONDARY}>
                {leagueName(game.leagueId).toUpperCase()}
              </TextView>
              <TextView as="p" textStyle={TextStyle.BODY2_EMPHASIZED}>
                {teamLabel(game.home)} vs {teamLabel(game.away)}
              </TextView>
              {scheduled ? (
                <TextView as="p" textStyle={TextStyle.BODY2}>
                  {game.timeTbd ? 'Tip-off time to be confirmed' : `Tip-off ${formatPointInTime(game.start)}`}
                </TextView>
              ) : (
                <TextView as="p" textStyle={TextStyle.NUMERAL2}>
                  {scoreLine(game)}
                </TextView>
              )}
              {!scheduled && (
                <TextView as="p" textStyle={TextStyle.META1}>
                  {periods ? `${statusText(game)}   ·   ${periods}` : statusText(game)}
                </TextView>
              )}
              {scheduled && game.venue && (
                <TextView as="p" textStyle={TextStyle.META1} textColor={TextColor.SECONDARY}>
                  {game.venue}
                </TextView>
              )}
            </div>
          </Panel>
        </ScrollView>
        {canFollow && (
          <div className="action-dock">
            <ButtonRail>
              <Button title={following ? 'Unfollow' : 'Follow'} onClick={handleFollow} />
            </ButtonRail>
          </div>
        )}
      </div>
    </Page>
  );
}

function NotFoundPage({ loading }: { loading: boolean }) {
  return (
    <Page headerText="Game" enableSystemBarInset={false}>
      <ScrollView insetForHeader tabIndex={0} ariaLabel={loading ? 'Loading game' : 'Game not found'}>
        <div className="content-inset">
          <TextView as="p" textStyle={TextStyle.BODY2}>
            {loading ? 'Loading the game.' : 'This game is no longer on today’s list.'}
          </TextView>
        </div>
      </ScrollView>
    </Page>
  );
}
