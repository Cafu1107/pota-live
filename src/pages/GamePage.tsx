import {
  Avatar,
  AvatarSize,
  Button,
  ButtonRail,
  Page,
  Panel,
  ScrollView,
  SubNavigationPager,
  TextColor,
  TextStyle,
  TextView,
  Toast,
} from '@wearables-ui-toolkit/mrbd';
import chartBarFilled from '@wearables-ui-toolkit/icons/svg/chartbar__filled.svg';
import dartsFilled from '@wearables-ui-toolkit/icons/svg/darts__filled.svg';
import lineChartFilled from '@wearables-ui-toolkit/icons/svg/linechart__filled.svg';
import stadiumFilled from '@wearables-ui-toolkit/icons/svg/buildingstadium__filled.svg';
import { useMemo, useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { buildFlow, compareBars, currentRun, gameColors, pct, zoneStats, type Flow, type Side } from '../analysis';
import { CompareRow, FlowAxis, FlowChart, ShotCourt } from '../components/game/Charts';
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
  teamName,
  type Game,
  type GameDetail,
  type Play,
  type PlayerLine,
} from '../domain';
import { Headshot } from '../components/Headshot';
import { useDomain } from '../DomainContext';
import { useGameDetail } from '../useRemote';

const SIDES: Side[] = ['home', 'away'];

/** Last tab per game, so returning from the box score keeps the place. */
const lastTab = new Map<string, number>();

export function GamePage() {
  const { leagueId = '', id = '' } = useParams();
  const { findGame } = useDomain();
  const remote = useGameDetail(leagueId, id);
  const detail = remote.data;
  const listed = findGame(leagueId, id);
  const fresh = detail ? freshestGame(detail) : undefined;
  // The detail feed can lack the round the schedule had.
  const game: Game | undefined = fresh ? { ...fresh, round: fresh.round ?? listed?.round } : listed;
  const key = `${leagueId}:${id}`;
  const [tab, setTab] = useState(() => lastTab.get(key) ?? 0);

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

  if (game.status !== 'live' && game.status !== 'final') return <PreviewPage game={game} />;

  return (
    <SubNavigationPager
      items={[
        { label: 'Game', icon: stadiumFilled },
        { label: 'Stats', icon: chartBarFilled },
        { label: 'Shots', icon: dartsFilled },
        { label: 'Flow', icon: lineChartFilled },
      ]}
      currentPageIndex={tab}
      onPageChange={(i) => {
        lastTab.set(key, i);
        setTab(i);
      }}
      homeIndex={0}
      ariaLabel={`${teamLabel(game.home)} against ${teamLabel(game.away)}`}
    >
      <OverviewTab game={game} detail={detail} />
      <StatsTab game={game} detail={detail} />
      <ShotsTab game={game} detail={detail} />
      <FlowTab game={game} detail={detail} />
    </SubNavigationPager>
  );
}

// ---------- shared pieces ----------

function Eyebrow({ game }: { game: Game }) {
  return (
    <TextView as="p" textStyle={TextStyle.META2_EMPHASIZED} textColor={TextColor.SECONDARY}>
      {[leagueName(game.leagueId), game.round].filter(Boolean).join(' · ').toUpperCase()}
    </TextView>
  );
}

function LiveStatus({ text }: { text: string }) {
  return (
    <span className="live-status">
      <span className="live-dot" aria-hidden="true" />
      <span className="uit-text-meta1-emphasized live-text">{text}</span>
    </span>
  );
}

function TeamHead({ game, side, colors }: { game: Game; side: Side; colors: Record<Side, string> }) {
  return (
    <div className="team-head">
      <Avatar src={game[side].team.logo} alt={teamLabel(game[side])} size={AvatarSize.LARGE} />
      <TextView as="p" textStyle={TextStyle.LABEL_EMPHASIZED}>
        {teamCode(game[side])}
      </TextView>
      <span className="team-bar" style={{ background: colors[side] }} aria-hidden="true" />
    </div>
  );
}

function Scoreboard({ game, colors }: { game: Game; colors: Record<Side, string> }) {
  const live = game.status === 'live';
  const h = game.home.score ?? 0;
  const a = game.away.score ?? 0;
  const ahead = (s: Side) => (s === 'home' ? h >= a : a >= h);
  const score = (s: Side) => (
    <TextView as="span" textStyle={TextStyle.NUMERAL2} textColor={ahead(s) ? TextColor.PRIMARY : TextColor.SECONDARY}>
      {String(game[s].score ?? 0)}
    </TextView>
  );
  return (
    <div className="scoreboard">
      <TeamHead game={game} side="home" colors={colors} />
      <div className="score-center">
        <div className="score-digits" aria-live={live ? 'polite' : undefined} aria-label={`${h} to ${a}`}>
          {score('home')}
          <TextView as="span" textStyle={TextStyle.HEADING2} textColor={TextColor.SECONDARY}>
            –
          </TextView>
          {score('away')}
        </div>
        {live ? (
          <LiveStatus text={statusText(game)} />
        ) : (
          <TextView as="p" textStyle={TextStyle.META1_EMPHASIZED} textColor={TextColor.SECONDARY}>
            {statusText(game)}
          </TextView>
        )}
      </div>
      <TeamHead game={game} side="away" colors={colors} />
    </div>
  );
}

function SectionLabel({ children }: { children: string }) {
  return (
    <TextView as="h2" textStyle={TextStyle.META2_EMPHASIZED} textColor={TextColor.SECONDARY}>
      {children}
    </TextView>
  );
}

function Missing({ title, body }: { title: string; body: string }) {
  return (
    <div className="fact">
      <TextView as="p" textStyle={TextStyle.BODY2_EMPHASIZED}>
        {title}
      </TextView>
      <TextView as="p" textStyle={TextStyle.META1} textColor={TextColor.SECONDARY}>
        {body}
      </TextView>
    </div>
  );
}

/** One scrollable panel: the vertical owner of a pager page. */
function TabPanel({ label, children }: { label: string; children: ReactNode }) {
  return (
    <ScrollView insetForHeader tabIndex={0} ariaLabel={label}>
      <Panel width="100%">
        <div className="content-inset">{children}</div>
      </Panel>
    </ScrollView>
  );
}

function Stat({ value, word }: { value: string; word: string }) {
  return (
    <div className="stat">
      <TextView as="span" textStyle={TextStyle.BODY1_EMPHASIZED}>
        {value}
      </TextView>
      <TextView as="span" textStyle={TextStyle.META3} textColor={TextColor.SECONDARY}>
        {word}
      </TextView>
    </div>
  );
}

// ---------- Game ----------

function OverviewTab({ game, detail }: { game: Game; detail?: GameDetail }) {
  const navigate = useNavigate();
  const { isFollowed, toggleFollow } = useDomain();
  const colors = useMemo(() => gameColors(game), [game]);
  const live = game.status === 'live';
  const following = isFollowed(game);
  const hasBox = !!detail?.box && (detail.box.home.players.length > 0 || detail.box.away.players.length > 0);
  const run = live ? currentRun(detail?.plays) : null;
  const base = `/game/${game.leagueId}/${encodeURIComponent(game.id)}`;

  const handleFollow = () => {
    const now = toggleFollow(game);
    Toast.show(now ? 'Following: score read aloud at each break' : 'Stopped following');
  };

  return (
    <div className="action-page-shell">
      <TabPanel label="Score">
        <Eyebrow game={game} />
        <Scoreboard game={game} colors={colors} />
        {run && (
          <TextView as="p" textStyle={TextStyle.META1_EMPHASIZED} className="run-line">
            {`${teamName(game[run.side])} on a ${run.for}–0 run`}
          </TextView>
        )}
        <PeriodTable game={game} />
        {detail && <LastPlay detail={detail} game={game} colors={colors} />}
      </TabPanel>
      <div className="action-dock">
        <ButtonRail>
          {live && <Button title={following ? 'Unfollow' : 'Follow'} onClick={handleFollow} />}
          <Button title="Box score" disabled={!hasBox} onClick={() => navigate(`${base}/box`)} />
        </ButtonRail>
      </div>
    </div>
  );
}

function PeriodTable({ game }: { game: Game }) {
  const labels = periodLabels(game);
  if (game.home.periods.length === 0) return null;
  const won = (s: Side, i: number) => {
    const mine = game[s].periods[i];
    const theirs = game[s === 'home' ? 'away' : 'home'].periods[i];
    return mine !== undefined && theirs !== undefined && mine > theirs;
  };
  return (
    <div
      className="period-grid"
      style={{ gridTemplateColumns: `auto repeat(${labels.length}, minmax(0, 1fr))` }}
      role="table"
      aria-label="Points by period"
    >
      <span />
      {labels.map((l) => (
        <TextView key={l} as="span" textStyle={TextStyle.META2} textColor={TextColor.SECONDARY}>
          {l}
        </TextView>
      ))}
      {SIDES.map((s) => [
        <TextView key={`${s}-c`} as="span" textStyle={TextStyle.META1_EMPHASIZED}>
          {teamCode(game[s])}
        </TextView>,
        ...labels.map((_, i) => (
          <TextView
            key={`${s}-${i}`}
            as="span"
            textStyle={won(s, i) ? TextStyle.META1_EMPHASIZED : TextStyle.META1}
            textColor={won(s, i) ? TextColor.PRIMARY : TextColor.SECONDARY}
          >
            {game[s].periods[i] === undefined ? '–' : String(game[s].periods[i])}
          </TextView>
        )),
      ])}
    </div>
  );
}

function LastPlay({ detail, game, colors }: { detail: GameDetail; game: Game; colors: Record<Side, string> }) {
  const last = recentPlays(detail.plays, 10).find((p) => p.kind !== 'period');
  if (!last) return null;
  return (
    <div className="fact">
      <SectionLabel>{game.status === 'live' ? 'LAST PLAY' : 'FINAL PLAY'}</SectionLabel>
      <PlayLine play={last} game={game} colors={colors} />
    </div>
  );
}

function PlayLine({ play, game, colors }: { play: Play; game: Game; colors: Record<Side, string> }) {
  const scoring = !!play.made && (play.points ?? 0) > 0;
  const score = play.homeScore !== undefined && play.awayScore !== undefined ? `${play.homeScore}–${play.awayScore}` : '';
  const when = `${play.period > 4 ? 'OT' : `Q${play.period}`} ${play.clock}`;
  return (
    <div className="play-line">
      <span className="play-mark" style={play.side ? { background: colors[play.side] } : undefined} aria-hidden="true" />
      <div className="fact">
        <TextView as="p" textStyle={scoring ? TextStyle.BODY2_EMPHASIZED : TextStyle.BODY2}>
          {describePlay(play)}
        </TextView>
        <TextView as="p" textStyle={TextStyle.META2} textColor={TextColor.SECONDARY}>
          {[when, play.side ? teamCode(game[play.side]) : '', score].filter(Boolean).join(' · ')}
        </TextView>
      </div>
    </div>
  );
}

// ---------- Stats ----------

function StatsTab({ game, detail }: { game: Game; detail?: GameDetail }) {
  const colors = useMemo(() => gameColors(game), [game]);
  const bars = useMemo(() => (detail ? compareBars(detail) : []), [detail]);
  return (
    <TabPanel label="Team stats">
      <MatchupHeader game={game} colors={colors} />
      {bars.length === 0 ? (
        <Missing title="No team stats yet" body="They appear once the first shots are in." />
      ) : (
        <div className="compare-list">
          {bars.map((b) => (
            <CompareRow key={b.key} bar={b} colors={colors} />
          ))}
        </div>
      )}
      {detail && <Leaders game={game} detail={detail} colors={colors} />}
    </TabPanel>
  );
}

function MatchupHeader({ game, colors }: { game: Game; colors: Record<Side, string> }) {
  const side = (s: Side) => (
    <div className={`matchup-side matchup-${s}`}>
      <Avatar src={game[s].team.logo} alt="" size={AvatarSize.XSMALL} />
      <TextView as="span" textStyle={TextStyle.LABEL_EMPHASIZED}>
        {teamCode(game[s])}
      </TextView>
      <span className="team-dot" style={{ background: colors[s] }} aria-hidden="true" />
    </div>
  );
  return (
    <div className="matchup-header">
      {side('home')}
      <TextView as="span" textStyle={TextStyle.META1_EMPHASIZED} textColor={TextColor.SECONDARY}>
        {`${game.home.score ?? 0}–${game.away.score ?? 0}`}
      </TextView>
      {side('away')}
    </div>
  );
}

const LEADER_KEYS = [
  ['pts', 'POINTS'],
  ['reb', 'REBOUNDS'],
  ['ast', 'ASSISTS'],
] as const;

type LeaderKey = (typeof LEADER_KEYS)[number][0];
type Leader = NonNullable<GameDetail['leaders']>[number];

/** The supporting numbers broadcasters put under a leader's total. */
function leaderDetail(key: LeaderKey, line: PlayerLine | undefined): string {
  if (!line) return '';
  switch (key) {
    case 'pts':
      return line.fga ? `${line.fgm}/${line.fga} FG · ${line.tpm}/${line.tpa} 3P` : '';
    case 'reb':
      return `${line.oreb} OFF · ${line.dreb} DEF`;
    case 'ast':
      return `${line.pts} PTS · ${line.tov} TOV`;
  }
}

function lineOf(detail: GameDetail, l: Leader): PlayerLine | undefined {
  const players = detail.box?.[l.side].players ?? [];
  return players.find((p) => (l.playerId && p.id === l.playerId) || p.name === l.name);
}

function Leaders({ game, detail, colors }: { game: Game; detail: GameDetail; colors: Record<Side, string> }) {
  const rows = LEADER_KEYS.map(([key, word]) => ({
    key,
    word,
    home: detail.leaders?.find((l) => l.side === 'home' && l.key === key),
    away: detail.leaders?.find((l) => l.side === 'away' && l.key === key),
  })).filter((r) => r.home && r.away);
  if (!rows.length) return null;
  return (
    <section className="leaders" aria-label="Game leaders">
      <SectionLabel>GAME LEADERS</SectionLabel>
      {rows.map((r) => {
        const h = r.home!.value;
        const a = r.away!.value;
        const ahead = (s: Side) => (s === 'home' ? h >= a : a >= h);
        const cell = (l: Leader) => (
          <LeaderCell
            leader={l}
            game={game}
            color={colors[l.side]}
            ahead={ahead(l.side)}
            detail={leaderDetail(r.key, lineOf(detail, l))}
          />
        );
        return (
          <div key={r.key} className="leader-block" role="group" aria-label={`${r.word.toLowerCase()} leaders`}>
            <div className="leader-rule" aria-hidden="true">
              <span />
              <TextView as="span" textStyle={TextStyle.META3} textColor={TextColor.SECONDARY}>
                {r.word}
              </TextView>
              <span />
            </div>
            <div className="leader-pair">
              {cell(r.home!)}
              {cell(r.away!)}
            </div>
            <div className="compare-track" aria-hidden="true">
              <span style={{ flexGrow: h, background: colors.home, opacity: ahead('home') ? 1 : 0.45 }} />
              <span style={{ flexGrow: a, background: colors.away, opacity: ahead('away') ? 1 : 0.45 }} />
            </div>
          </div>
        );
      })}
    </section>
  );
}

function LeaderCell({
  leader,
  game,
  color,
  ahead,
  detail,
}: {
  leader: Leader;
  game: Game;
  color: string;
  ahead: boolean;
  detail: string;
}) {
  const end = leader.side === 'away';
  return (
    <div className={`leader-cell${end ? ' leader-end' : ''}`}>
      <Headshot photo={leader.photo} name={leader.name} color={color} crest={game[leader.side].team.logo} size={AvatarSize.LARGE} />
      <div className="leader-text">
        <TextView as="span" textStyle={TextStyle.HEADING1} textColor={ahead ? TextColor.PRIMARY : TextColor.SECONDARY}>
          {String(leader.value)}
        </TextView>
        <TextView as="span" textStyle={TextStyle.META1_EMPHASIZED} className="leader-name">
          {shortName(leader.name)}
        </TextView>
        {detail && (
          <TextView as="span" textStyle={TextStyle.META3} textColor={TextColor.SECONDARY}>
            {detail}
          </TextView>
        )}
      </div>
    </div>
  );
}

// ---------- Shots ----------

const ZONES = [
  ['PAINT', 'paint'],
  ['MID', 'mid'],
  ['3PT', 'three'],
] as const;

function ShotsTab({ game, detail }: { game: Game; detail?: GameDetail }) {
  const colors = useMemo(() => gameColors(game), [game]);
  const shots = detail?.shots ?? [];
  return (
    <TabPanel label="Shot chart">
      {shots.length === 0 ? (
        <Missing title="No shot chart" body="The source has not sent shot locations for this game." />
      ) : (
        <>
          <div className="shot-grid">
            {SIDES.map((s) => {
              const mine = shots.filter((x) => x.side === s);
              const z = zoneStats(mine);
              return (
                <div key={s} className="shot-col">
                  <div className="shot-head">
                    <Avatar src={game[s].team.logo} alt="" size={AvatarSize.XSMALL} />
                    <TextView as="span" textStyle={TextStyle.LABEL_EMPHASIZED}>
                      {teamCode(game[s])}
                    </TextView>
                    <TextView as="span" textStyle={TextStyle.META1_EMPHASIZED} textColor={TextColor.SECONDARY}>
                      {`${z.all.made}/${z.all.att} · ${pct(z.all)}`}
                    </TextView>
                  </div>
                  <ShotCourt shots={mine} color={colors[s]} label={`${teamLabel(game[s])}: ${z.all.made} made of ${z.all.att}`} />
                  <div className="zone-grid">
                    {ZONES.map(([word, zone]) => (
                      <div key={word} className="stat">
                        <TextView as="span" textStyle={TextStyle.META1_EMPHASIZED}>
                          {pct(z[zone])}
                        </TextView>
                        <TextView as="span" textStyle={TextStyle.META3} textColor={TextColor.SECONDARY}>
                          {word}
                        </TextView>
                        <TextView as="span" textStyle={TextStyle.META3} textColor={TextColor.SECONDARY}>
                          {`${z[zone].made}/${z[zone].att}`}
                        </TextView>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
          <TextView as="p" textStyle={TextStyle.META2} textColor={TextColor.SECONDARY}>
            Dots are makes, crosses are misses.
          </TextView>
        </>
      )}
    </TabPanel>
  );
}

// ---------- Flow ----------

function FlowTab({ game, detail }: { game: Game; detail?: GameDetail }) {
  const colors = useMemo(() => gameColors(game), [game]);
  const flow = useMemo(() => (detail ? buildFlow(detail) : null), [detail]);
  const plays = recentPlays(detail?.plays, 20);
  return (
    <TabPanel label="Game flow">
      {flow ? (
        <FlowSection game={game} flow={flow} colors={colors} />
      ) : (
        <Missing title="No game flow yet" body="It builds from the play-by-play." />
      )}
      {plays.length > 0 && (
        <div className="fact plays">
          <SectionLabel>{game.status === 'live' ? 'LATEST PLAYS' : 'LAST PLAYS'}</SectionLabel>
          {plays.map((p) => (
            <PlayLine key={p.id} play={p} game={game} colors={colors} />
          ))}
        </div>
      )}
    </TabPanel>
  );
}

function FlowSection({ game, flow, colors }: { game: Game; flow: Flow; colors: Record<Side, string> }) {
  const label = `Score margin. Biggest lead ${teamCode(game.home)} ${flow.biggest.home}, ${teamCode(game.away)} ${flow.biggest.away}`;
  return (
    <>
      <div className="flow-legend">
        {SIDES.map((s) => (
          <div key={s} className="flow-legend-item">
            <span className="team-dot" style={{ background: colors[s] }} aria-hidden="true" />
            <TextView as="span" textStyle={TextStyle.META1_EMPHASIZED}>
              {teamCode(game[s])}
            </TextView>
            <TextView as="span" textStyle={TextStyle.META1} textColor={TextColor.SECONDARY}>
              {`max lead ${flow.biggest[s]}`}
            </TextView>
          </div>
        ))}
      </div>
      <div className="flow-wrap">
        <FlowChart flow={flow} colors={colors} label={label} />
        <FlowAxis flow={flow} />
      </div>
      <div className="stat-grid stat-grid-2">
        <Stat value={String(flow.leadChanges)} word="LEAD CHANGES" />
        <Stat value={String(flow.ties)} word="TIMES TIED" />
      </div>
    </>
  );
}

// ---------- before tip-off ----------

function PreviewPage({ game }: { game: Game }) {
  const { isFollowed, toggleFollow } = useDomain();
  const colors = useMemo(() => gameColors(game), [game]);
  const following = isFollowed(game);
  const scheduled = game.status === 'scheduled';
  const facts = [game.venue, game.city].filter(Boolean).join(', ');
  const records = SIDES.filter((s) => game[s].record);
  const handleFollow = () => {
    const now = toggleFollow(game);
    Toast.show(now ? 'Following: every break read aloud' : 'Stopped following');
  };
  return (
    <Page headerText={scheduled ? 'Preview' : statusText(game)} enableSystemBarInset={false}>
      <div className="action-page-shell">
        <ScrollView insetForHeader tabIndex={0} ariaLabel={`${teamLabel(game.home)} against ${teamLabel(game.away)}`}>
          <Panel width="100%">
            <div className="content-inset">
              <Eyebrow game={game} />
              <div className="scoreboard">
                <TeamHead game={game} side="home" colors={colors} />
                <div className="score-center">
                  <TextView as="p" textStyle={TextStyle.HEADING1}>
                    {game.timeTbd ? 'TBD' : formatPointInTime(game.start)}
                  </TextView>
                  <TextView as="p" textStyle={TextStyle.META1_EMPHASIZED} textColor={TextColor.SECONDARY}>
                    {scheduled ? 'TIP-OFF' : statusText(game).toUpperCase()}
                  </TextView>
                </div>
                <TeamHead game={game} side="away" colors={colors} />
              </div>
              {records.length === 2 && (
                <div className="stat-grid stat-grid-2">
                  {SIDES.map((s) => (
                    <Stat key={s} value={game[s].record!} word={`${teamCode(game[s])} RECORD`} />
                  ))}
                </div>
              )}
              {facts && (
                <div className="fact">
                  <SectionLabel>VENUE</SectionLabel>
                  <TextView as="p" textStyle={TextStyle.BODY2}>
                    {facts}
                  </TextView>
                </div>
              )}
            </div>
          </Panel>
        </ScrollView>
        {scheduled && (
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
