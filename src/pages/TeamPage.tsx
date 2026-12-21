import {
  Avatar,
  AvatarSize,
  Button,
  ButtonRail,
  Container,
  Page,
  Panel,
  ScrollView,
  SubNavigationPager,
  TextColor,
  TextStyle,
  TextView,
  Toast,
  VerticalList,
} from '@wearables-ui-toolkit/mrbd';
import calendarFilled from '@wearables-ui-toolkit/icons/svg/calendar__filled.svg';
import shieldStarFilled from '@wearables-ui-toolkit/icons/svg/shieldstar__filled.svg';
import tshirtFilled from '@wearables-ui-toolkit/icons/svg/tshirt__filled.svg';
import { useMemo, useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { FormDots } from '../components/FormDots';
import { GameCard } from '../components/GameCard';
import { Headshot } from '../components/Headshot';
import { StateView } from '../components/StateView';
import { clubCode, clubName, formatPointInTime, gameKey, leagueName, ordinal, type Game, type TeamDetail, type TeamRef } from '../domain';
import { isFavoriteTeam, toggleFavoriteTeam, useFavorites } from '../favorites';
import { wash } from '../pota/lib/color';
import type { RosterPlayer, StandingRow } from '../pota/data/types';
import { useTeamColor } from '../teamColor';
import { useStandings, useTeam, useTeams } from '../useRemote';

const lastTab = new Map<string, number>();

export function TeamPage() {
  const { leagueId = '', teamId = '' } = useParams();
  const standings = useStandings(leagueId);
  const remote = useTeam(leagueId, teamId);
  const clubs = useTeams(leagueId);
  const groups = standings.data ?? [];
  const group = groups.find((g) => g.rows.some((r) => r.team.id === teamId));
  const row = group?.rows.find((r) => r.team.id === teamId);
  // "2nd in EuroLeague", or "1st in East" where the league splits into conferences.
  const rankScope = groups.length > 1 && group?.name ? group.name.split(/\s+/)[0].replace(/ern$/i, '') : undefined;
  const team: TeamRef | undefined = remote.data?.team ?? row?.team;
  const listed = clubs.data?.find((t) => t.id === teamId || (team && t.name === team.name));
  const color = useTeamColor(team, listed);
  const key = `${leagueId}:${teamId}`;
  const [tab, setTab] = useState(() => lastTab.get(key) ?? 0);

  if (!team) {
    const loading = remote.state === 'loading' || standings.state === 'loading';
    return (
      <Page headerText="Team" enableSystemBarInset={false}>
        {!loading && remote.state === 'error' ? (
          <StateView kind="error" title="Team unavailable" body="The club feed did not answer. Trying again in 30 seconds." />
        ) : (
          <StateView kind={loading ? 'loading' : 'empty'} title={loading ? 'Loading team' : 'Team not found'} />
        )}
      </Page>
    );
  }

  return (
    <SubNavigationPager
      items={[
        { label: 'Team', icon: shieldStarFilled },
        { label: 'Games', icon: calendarFilled },
        { label: 'Roster', icon: tshirtFilled },
      ]}
      currentPageIndex={tab}
      onPageChange={(i) => {
        lastTab.set(key, i);
        setTab(i);
      }}
      homeIndex={0}
      ariaLabel={clubName(team)}
    >
      <OverviewTab leagueId={leagueId} teamId={teamId} team={team} detail={remote.data} row={row} rankScope={rankScope} color={color} />
      <GamesTab team={team} detail={remote.data} loading={remote.state === 'loading'} />
      <RosterTab leagueId={leagueId} team={team} detail={remote.data} color={color} loading={remote.state === 'loading'} />
    </SubNavigationPager>
  );
}

function TabPanel({ label, children }: { label: string; children: ReactNode }) {
  return (
    <ScrollView insetForHeader tabIndex={0} ariaLabel={label}>
      <Panel width="100%">
        <div className="content-inset">{children}</div>
      </Panel>
    </ScrollView>
  );
}

function SectionLabel({ children }: { children: string }) {
  return (
    <TextView as="h2" textStyle={TextStyle.META2_EMPHASIZED} textColor={TextColor.SECONDARY}>
      {children}
    </TextView>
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

const isMine = (team: TeamRef, g: Game) => g.home.team.id === team.id || g.away.team.id === team.id;
const sideOf = (team: TeamRef, g: Game) => (g.home.team.id === team.id ? 'home' : 'away');

// ---------- Team ----------

function OverviewTab({
  leagueId,
  teamId,
  team,
  detail,
  row,
  rankScope,
  color,
}: {
  leagueId: string;
  teamId: string;
  team: TeamRef;
  detail?: TeamDetail;
  row?: StandingRow;
  rankScope?: string;
  color: string;
}) {
  const w = row?.w ?? detail?.record?.w;
  const l = row?.l ?? detail?.record?.l;
  const rank = row?.rank ?? detail?.standing?.rank;
  const diff = row?.diff ?? (row?.pf !== undefined && row?.pa !== undefined ? row.pf - row.pa : undefined);
  const games = (detail?.games ?? []).filter((g) => isMine(team, g));
  const finals = games.filter((g) => g.status === 'final');
  const next = games.find((g) => g.status === 'scheduled' || g.status === 'live');
  const lastFive = finals.slice(-5);
  const form =
    row?.form ??
    lastFive.map(
      (g) => !!g[sideOf(team, g)].winner || (g[sideOf(team, g)].score ?? 0) > (g[sideOf(team, g) === 'home' ? 'away' : 'home'].score ?? 0),
    );
  const stat = (k: string) => detail?.stats?.find((s) => s.key === k)?.value;
  const fixed = (v: number | undefined, pct = false) => (v === undefined ? '–' : pct ? `${Math.round(v)}%` : v.toFixed(1));
  const pctWin = w !== undefined && l !== undefined && w + l > 0 ? Math.round((w / (w + l)) * 100) : undefined;
  const favorites = useFavorites();
  const starred = isFavoriteTeam(favorites, leagueId, teamId);
  const handleFavorite = () => {
    const now = toggleFavoriteTeam({ leagueId, id: teamId, name: clubName(team), logo: team.logo });
    Toast.show(now ? 'Added to favorites' : 'Removed from favorites');
  };

  return (
    <div className="action-page-shell">
      <TabPanel label={`${clubName(team)} overview`}>
        <div className="team-hero">
          <Avatar
            size={AvatarSize.XLARGE}
            alt={team.name}
            primaryContent={
              <span className="crest-wash" style={{ background: wash(color, 0.3) }}>
                {team.logo && <img src={team.logo} alt="" draggable={false} />}
              </span>
            }
          />
          <div className="fact">
            <TextView as="h1" textStyle={TextStyle.BODY1_EMPHASIZED}>
              {clubName(team)}
            </TextView>
            <TextView as="p" textStyle={TextStyle.META1} textColor={TextColor.SECONDARY}>
              {rank ? `${ordinal(rank)} in ${rankScope ?? leagueName(leagueId)}` : leagueName(leagueId)}
            </TextView>
          </div>
        </div>

        {w !== undefined && l !== undefined && (
          <div className="record-block">
            <div className="record-line">
              <TextView as="span" textStyle={TextStyle.NUMERAL2}>
                {`${w}–${l}`}
              </TextView>
              <div className="fact">
                <TextView as="span" textStyle={TextStyle.BODY2_EMPHASIZED}>
                  {pctWin === undefined ? '' : `${pctWin}% wins`}
                </TextView>
                <TextView as="span" textStyle={TextStyle.META2} textColor={TextColor.SECONDARY}>
                  {row?.streak ? `Streak ${row.streak}` : 'Season record'}
                </TextView>
              </div>
            </div>
            <div className="meter" aria-hidden="true">
              <span style={{ inlineSize: `${pctWin ?? 0}%`, background: color }} />
            </div>
          </div>
        )}

        {form.length > 0 && (
          <div className="fact">
            <SectionLabel>LAST FIVE</SectionLabel>
            <div className="form-row">
              <FormDots form={form} />
              {lastFive.length > 0 && (
                <TextView as="span" textStyle={TextStyle.META2} textColor={TextColor.SECONDARY}>
                  {lastFive.map((g) => clubCode(g[sideOf(team, g) === 'home' ? 'away' : 'home'].team)).join(' · ')}
                </TextView>
              )}
            </div>
          </div>
        )}

        {next && (
          <div className="fact">
            <SectionLabel>NEXT GAME</SectionLabel>
            <TextView as="p" textStyle={TextStyle.BODY2_EMPHASIZED}>
              {`${sideOf(team, next) === 'home' ? 'vs' : 'at'} ${clubName(next[sideOf(team, next) === 'home' ? 'away' : 'home'].team)}`}
            </TextView>
            <TextView as="p" textStyle={TextStyle.META1} textColor={TextColor.SECONDARY}>
              {[next.timeTbd ? 'Time TBD' : formatPointInTime(next.start), next.round].filter(Boolean).join(' · ')}
            </TextView>
          </div>
        )}

        {detail?.stats && detail.stats.length > 0 && (
          <div className="fact">
            <SectionLabel>SEASON AVERAGES</SectionLabel>
            <div className="stat-grid stat-grid-3">
              <Stat value={fixed(stat('pts'))} word="PTS" />
              <Stat value={fixed(stat('reb'))} word="REB" />
              <Stat value={fixed(stat('ast'))} word="AST" />
              <Stat value={fixed(stat('fgPct'), true)} word="FG%" />
              <Stat value={fixed(stat('tpPct'), true)} word="3P%" />
              <Stat value={fixed(stat('ftPct'), true)} word="FT%" />
            </div>
          </div>
        )}

        {(row?.home || row?.away || diff !== undefined) && (
          <div className="stat-grid stat-grid-3">
            <Stat value={row?.home ?? '–'} word="HOME" />
            <Stat value={row?.away ?? '–'} word="AWAY" />
            <Stat value={diff === undefined ? '–' : diff > 0 ? `+${diff}` : String(diff)} word="POINT DIFF" />
          </div>
        )}

        {(detail?.coach || detail?.venue) && (
          <div className="stat-grid stat-grid-2 club-facts">
            {detail?.coach && (
              <div className="fact">
                <SectionLabel>HEAD COACH</SectionLabel>
                <TextView as="p" textStyle={TextStyle.BODY2}>
                  {detail.coach}
                </TextView>
              </div>
            )}
            {detail?.venue && (
              <div className="fact">
                <SectionLabel>HOME COURT</SectionLabel>
                <TextView as="p" textStyle={TextStyle.BODY2}>
                  {[detail.venue, detail.city].filter(Boolean).join(', ')}
                </TextView>
              </div>
            )}
          </div>
        )}
      </TabPanel>
      <div className="action-dock">
        <ButtonRail>
          <Button title={starred ? 'Unfavorite' : 'Favorite'} onClick={handleFavorite} />
        </ButtonRail>
      </div>
    </div>
  );
}

// ---------- Games ----------

function GamesTab({ team, detail, loading }: { team: TeamRef; detail?: TeamDetail; loading: boolean }) {
  const games = (detail?.games ?? []).filter((g) => isMine(team, g));
  const upcoming = games.filter((g) => g.status === 'scheduled' || g.status === 'live').slice(0, 3);
  const results = games
    .filter((g) => g.status === 'final')
    .slice(-10)
    .reverse();
  if (!games.length) {
    return loading ? (
      <StateView kind="loading" title="Loading games" />
    ) : (
      <StateView kind="empty" title="No games" body="The source has no schedule for this club." />
    );
  }
  return (
    <VerticalList insetForHeader ariaLabel={`${clubName(team)} games`}>
      {upcoming.length > 0 && <ListHeading text="UPCOMING" />}
      {upcoming.map((g) => (
        <GameCard key={gameKey(g)} game={g} />
      ))}
      {results.length > 0 && <ListHeading text="RESULTS" />}
      {results.map((g) => (
        <GameCard key={gameKey(g)} game={g} />
      ))}
    </VerticalList>
  );
}

function ListHeading({ text }: { text: string }) {
  return (
    <div className="league-heading">
      <TextView as="h2" textStyle={TextStyle.META2_EMPHASIZED} textColor={TextColor.SECONDARY}>
        {text}
      </TextView>
    </div>
  );
}

// ---------- Roster ----------

function RosterTab({
  leagueId,
  team,
  detail,
  color,
  loading,
}: {
  leagueId: string;
  team: TeamRef;
  detail?: TeamDetail;
  color: string;
  loading: boolean;
}) {
  const roster = useMemo(() => {
    const list = [...(detail?.roster ?? [])];
    const hasPpg = list.some((p) => p.ppg !== undefined);
    return hasPpg
      ? list.filter((p) => (p.gp ?? 0) > 0).sort((a, b) => (b.ppg ?? 0) - (a.ppg ?? 0))
      : list.sort((a, b) => Number(a.number ?? 99) - Number(b.number ?? 99));
  }, [detail]);

  if (!roster.length) {
    return loading ? (
      <StateView kind="loading" title="Loading roster" />
    ) : (
      <StateView kind="empty" title="No roster" body="The source has no players for this club." />
    );
  }
  return (
    <TabPanel label={`${clubName(team)} roster`}>
      <SectionLabel>{roster.some((p) => p.ppg !== undefined) ? 'ROSTER · POINTS PER GAME' : 'ROSTER'}</SectionLabel>
      <div className="roster">
        {roster.map((p) => (
          <RosterRow key={p.id || p.name} leagueId={leagueId} player={p} color={color} crest={team.logo} />
        ))}
      </div>
    </TabPanel>
  );
}

function RosterRow({ leagueId, player: p, color, crest }: { leagueId: string; player: RosterPlayer; color: string; crest?: string }) {
  const navigate = useNavigate();
  const meta = [p.number ? `#${p.number}` : '', p.position, p.height ? `${p.height} cm` : '', p.age ? `${p.age} yrs` : '']
    .filter(Boolean)
    .slice(0, 3)
    .join(' · ');
  const body = (
    <>
      <Headshot photo={p.photo} name={p.name} color={color} crest={crest} size={AvatarSize.SMALL} />
      <div className="roster-text">
        <TextView as="span" textStyle={TextStyle.BODY2_EMPHASIZED} className="table-name">
          {p.name}
        </TextView>
        <TextView as="span" textStyle={TextStyle.META2} textColor={TextColor.SECONDARY}>
          {meta}
        </TextView>
      </div>
      {p.ppg !== undefined && (
        <div className="roster-value">
          <TextView as="span" textStyle={TextStyle.BODY1_EMPHASIZED}>
            {p.ppg.toFixed(1)}
          </TextView>
          <TextView as="span" textStyle={TextStyle.META3} textColor={TextColor.SECONDARY}>
            {`${p.rpg?.toFixed(1) ?? '–'} REB · ${p.apg?.toFixed(1) ?? '–'} AST`}
          </TextView>
        </div>
      )}
    </>
  );
  if (!p.id) return <div className="roster-row">{body}</div>;
  return (
    <Container
      className="roster-link"
      contentClassName="roster-row"
      aria-label={`${p.name}${meta ? `, ${meta}` : ''}. Open player`}
      onClick={() => navigate(`/player/${leagueId}/${encodeURIComponent(p.id)}`)}
    >
      {body}
    </Container>
  );
}
