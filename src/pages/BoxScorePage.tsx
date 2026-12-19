import { ListItem, Page, StatusIndicatorType, SubNavigationPager, VerticalList } from '@wearables-ui-toolkit/mrbd';
import shieldUserFilled from '@wearables-ui-toolkit/icons/svg/shielduser__filled.svg';
import { useState } from 'react';
import { useGameColors } from '../teamColor';
import { HeadshotContent } from '../components/Headshot';
import { useNavigate, useParams } from 'react-router-dom';
import { StateView } from '../components/StateView';
import { playedSorted, playerKey, shortName, statSummary, teamCode, type Game, type GameDetail } from '../domain';
import { useGameDetail } from '../useRemote';

/** Remembers the team tab across the player route, so Back returns to it. */
let lastTab: { key: string; index: number } | null = null;

export function BoxScorePage() {
  const { leagueId = '', id = '' } = useParams();
  const navigate = useNavigate();
  const remote = useGameDetail(leagueId, id);
  const key = `${leagueId}:${id}`;
  const [tab, setTab] = useState(lastTab?.key === key ? lastTab.index : 0);
  const detail = remote.data;

  if (!detail?.box) {
    return (
      <Page headerText="Box score" enableSystemBarInset={false}>
        {remote.state === 'loading' ? (
          <StateView kind="loading" title="Loading box score" />
        ) : (
          <StateView kind="empty" title="No box score" body="The source has no player stats for this game yet." />
        )}
      </Page>
    );
  }

  return <BoxScore detail={detail} leagueId={leagueId} id={id} tab={tab} setTab={setTab} />;
}

function BoxScore({
  detail,
  leagueId,
  id,
  tab,
  setTab,
}: {
  detail: GameDetail;
  leagueId: string;
  id: string;
  tab: number;
  setTab: (i: number) => void;
}) {
  const navigate = useNavigate();
  const key = `${leagueId}:${id}`;
  const game = detail.game;
  const colors = useGameColors(game);
  const live = game.status === 'live';
  const icon = (s: Game['home']) => (s.team.logo ? { uri: s.team.logo, tinted: false } : shieldUserFilled);
  const base = `/game/${leagueId}/${encodeURIComponent(id)}`;

  return (
    <SubNavigationPager
      items={(['home', 'away'] as const).map((s) => ({ label: teamCode(game[s]), icon: icon(game[s]) }))}
      currentPageIndex={tab}
      onPageChange={(i) => {
        setTab(i);
        lastTab = { key, index: i };
      }}
      ariaLabel="Box score"
    >
      {(['home', 'away'] as const).map((s) => (
        <VerticalList key={s} insetForHeader ariaLabel={`${teamCode(game[s])} players`}>
          {playedSorted(detail.box?.[s].players ?? []).map((p) => (
            <ListItem
              key={playerKey(p)}
              title={shortName(p.name)}
              subtitle={statSummary(p)}
              avatarPrimaryContent={<HeadshotContent photo={p.photo} name={p.name} color={colors[s]} />}
              avatarAlt={p.name}
              avatarStatusIndicator={live && p.onCourt ? StatusIndicatorType.ACTIVE : undefined}
              onClick={() => {
                lastTab = { key, index: s === 'home' ? 0 : 1 };
                navigate(`${base}/player/${s}/${encodeURIComponent(playerKey(p))}`);
              }}
            />
          ))}
        </VerticalList>
      ))}
    </SubNavigationPager>
  );
}
