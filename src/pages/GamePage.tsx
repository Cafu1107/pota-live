import {
  Avatar,
  AvatarSize,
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
import { useNavigate, useParams } from 'react-router-dom';
import { StateView } from '../components/StateView';
import {
  describePlay,
  formatPointInTime,
  freshestGame,
  leagueName,
  periodLabels,
  recentPlays,
  shortName,
  statusText,
  teamCode,
  teamLabel,
  type Game,
  type GameDetail,
} from '../domain';
import { useDomain } from '../DomainContext';
import { useGameDetail } from '../useRemote';

export function GamePage() {
  const { leagueId = '', id = '' } = useParams();
  const { findGame, isFollowed, toggleFollow } = useDomain();
  const navigate = useNavigate();
  const remote = useGameDetail(leagueId, id);
  const detail = remote.data;
  const game: Game | undefined = detail ? freshestGame(detail) : findGame(leagueId, id);

  if (!game) {
    return (
      <Page headerText="Game" enableSystemBarInset={false}>
        {remote.state === 'error' ? (
          <StateView kind="empty" title="Game not found" body="This game could not be loaded." />
        ) : (
          <StateView kind="loading" title="Loading game" />
        )}
      </Page>
    );
  }

  const live = game.status === 'live';
  const scheduled = game.status === 'scheduled';
  const following = isFollowed(game);
  const hasBox = !!detail?.box && (detail.box.home.players.length > 0 || detail.box.away.players.length > 0);
  const hasPlays = recentPlays(detail?.plays, 1).length > 0;
  const base = `/game/${leagueId}/${encodeURIComponent(id)}`;

  const handleFollow = () => {
    const now = toggleFollow(game);
    Toast.show(now ? 'Following: score read aloud at each break' : 'Stopped following');
  };

  return (
    <Page headerText={live ? 'Live game' : scheduled ? 'Preview' : 'Final'} enableSystemBarInset={false}>
      <div className="action-page-shell">
        <ScrollView insetForHeader tabIndex={0} ariaLabel={`${teamLabel(game.home)} against ${teamLabel(game.away)}`}>
          <Panel width="100%">
            <div className="content-inset">
              <TextView as="p" textStyle={TextStyle.LABEL} textColor={TextColor.SECONDARY}>
                {[leagueName(game.leagueId), game.round].filter(Boolean).join(' · ').toUpperCase()}
              </TextView>
              <Scoreboard game={game} />
              {!scheduled && <PeriodGrid game={game} />}
              {scheduled && <Preview game={game} />}
              {detail && <Leaders detail={detail} />}
              {detail && hasPlays && <LastPlay detail={detail} />}
            </div>
          </Panel>
        </ScrollView>
        <div className="action-dock">
          <ButtonRail>
            {!(game.status === 'final') && (
              <Button title={following ? 'Unfollow' : 'Follow'} onClick={handleFollow} />
            )}
            <Button title="Box score" disabled={!hasBox} onClick={() => navigate(`${base}/box`)} />
            <Button title="Plays" disabled={!hasPlays} onClick={() => navigate(`${base}/plays`)} />
          </ButtonRail>
        </div>
      </div>
    </Page>
  );
}

function Side({ side, align }: { side: Game['home']; align: 'start' | 'end' }) {
  return (
    <div className={`score-side score-side-${align}`}>
      <Avatar src={side.team.logo} alt={teamLabel(side)} size={AvatarSize.LARGE} />
      <TextView as="p" textStyle={TextStyle.LABEL_EMPHASIZED}>
        {teamCode(side)}
      </TextView>
    </div>
  );
}

function Scoreboard({ game }: { game: Game }) {
  const scheduled = game.status === 'scheduled';
  const live = game.status === 'live';
  return (
    <div className="scoreboard">
      <Side side={game.home} align="start" />
      <div className="score-center">
        {scheduled ? (
          <TextView as="p" textStyle={TextStyle.HEADING2}>
            {game.timeTbd ? 'TBD' : formatPointInTime(game.start)}
          </TextView>
        ) : (
          <TextView as="p" textStyle={TextStyle.NUMERAL2} aria-live={live ? 'polite' : undefined}>
            {game.home.score ?? 0}–{game.away.score ?? 0}
          </TextView>
        )}
        <TextView as="p" textStyle={TextStyle.META1_EMPHASIZED} textColor={live ? TextColor.ACCENT : TextColor.SECONDARY}>
          {scheduled ? 'Tip-off' : statusText(game)}
        </TextView>
      </div>
      <Side side={game.away} align="end" />
    </div>
  );
}

function PeriodGrid({ game }: { game: Game }) {
  const labels = periodLabels(game);
  if (game.home.periods.length === 0) return null;
  const cell = (v: number | undefined) => (v === undefined ? '–' : String(v));
  return (
    <div className="period-grid" style={{ gridTemplateColumns: `auto repeat(${labels.length}, 1fr)` }} role="table" aria-label="Points by period">
      <span role="cell" />
      {labels.map((l) => (
        <TextView key={l} as="span" textStyle={TextStyle.META2} textColor={TextColor.SECONDARY}>
          {l}
        </TextView>
      ))}
      {(['home', 'away'] as const).map((s) => (
        <PeriodRow key={s} code={teamCode(game[s])} values={labels.map((_, i) => cell(game[s].periods[i]))} />
      ))}
    </div>
  );
}

function PeriodRow({ code, values }: { code: string; values: string[] }) {
  return (
    <>
      <TextView as="span" textStyle={TextStyle.META1_EMPHASIZED}>
        {code}
      </TextView>
      {values.map((v, i) => (
        <TextView key={i} as="span" textStyle={TextStyle.META1}>
          {v}
        </TextView>
      ))}
    </>
  );
}

function Preview({ game }: { game: Game }) {
  const facts = [game.venue, game.city].filter(Boolean).join(', ');
  const records = game.home.record && game.away.record ? `${teamCode(game.home)} ${game.home.record}  ·  ${teamCode(game.away)} ${game.away.record}` : '';
  if (!facts && !records) return null;
  return (
    <div className="fact">
      {facts && (
        <TextView as="p" textStyle={TextStyle.BODY2}>
          {facts}
        </TextView>
      )}
      {records && (
        <TextView as="p" textStyle={TextStyle.META1} textColor={TextColor.SECONDARY}>
          {records}
        </TextView>
      )}
    </div>
  );
}

const LEADER_WORD = { pts: 'PTS', reb: 'REB', ast: 'AST' } as const;

function Leaders({ detail }: { detail: GameDetail }) {
  const pick = (side: 'home' | 'away', key: 'pts' | 'reb' | 'ast') =>
    detail.leaders?.find((l) => l.side === side && l.key === key);
  const rows = (['pts', 'reb', 'ast'] as const)
    .map((key) => ({ key, home: pick('home', key), away: pick('away', key) }))
    .filter((r) => r.home || r.away);
  if (rows.length === 0) return null;
  return (
    <div className="fact">
      <TextView as="p" textStyle={TextStyle.LABEL} textColor={TextColor.SECONDARY}>
        LEADERS
      </TextView>
      <div className="leader-grid">
        {rows.map((r) => (
          <LeaderRow key={r.key} word={LEADER_WORD[r.key]} home={r.home} away={r.away} />
        ))}
      </div>
    </div>
  );
}

type Leader = NonNullable<GameDetail['leaders']>[number] | undefined;

function LeaderRow({ word, home, away }: { word: string; home: Leader; away: Leader }) {
  const text = (l: Leader) => (l ? `${shortName(l.name)} ${l.value}` : '–');
  return (
    <>
      <TextView as="span" textStyle={TextStyle.META1}>
        {text(home)}
      </TextView>
      <TextView as="span" textStyle={TextStyle.META2} textColor={TextColor.SECONDARY}>
        {word}
      </TextView>
      <TextView as="span" textStyle={TextStyle.META1}>
        {text(away)}
      </TextView>
    </>
  );
}

function LastPlay({ detail }: { detail: GameDetail }) {
  const [last] = recentPlays(detail.plays, 1);
  if (!last) return null;
  const score = last.homeScore !== undefined && last.awayScore !== undefined ? `  ·  ${last.homeScore}–${last.awayScore}` : '';
  return (
    <div className="fact">
      <TextView as="p" textStyle={TextStyle.LABEL} textColor={TextColor.SECONDARY}>
        LAST PLAY
      </TextView>
      <TextView as="p" textStyle={TextStyle.BODY2}>
        {describePlay(last)}
      </TextView>
      <TextView as="p" textStyle={TextStyle.META1} textColor={TextColor.SECONDARY}>
        {`${last.period > 4 ? 'OT' : `Q${last.period}`} ${last.clock}${score}`}
      </TextView>
    </div>
  );
}
