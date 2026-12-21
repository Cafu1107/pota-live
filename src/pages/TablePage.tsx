import {
  Avatar,
  AvatarSize,
  Container,
  Page,
  SubNavigationPager,
  TextColor,
  TextStyle,
  TextView,
  VerticalList,
} from '@wearables-ui-toolkit/mrbd';
import compassFilled from '@wearables-ui-toolkit/icons/svg/compass__filled.svg';
import compassNeedleFilled from '@wearables-ui-toolkit/icons/svg/compassneedle__filled.svg';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { FormDots } from '../components/FormDots';
import { StateView } from '../components/StateView';
import { clubName, leagueShort, ordinal } from '../domain';
import type { StandingGroup, StandingRow } from '../pota/data/types';
import { useStandings } from '../useRemote';

const ZONE_WORD: Record<NonNullable<StandingRow['zone']>, string> = {
  top: 'Top seed',
  playoff: 'Playoffs',
  playin: 'Play-in',
  down: 'Relegation',
};

const signed = (n: number | undefined) => (n === undefined ? '–' : n > 0 ? `+${n}` : String(n));

/** "Eastern Conference" -> "East"; one word fits a pager tab. */
const tabWord = (name: string | undefined, i: number) =>
  (name ?? '').split(/\s+/)[0]?.replace(/ern$/i, '') || `Group ${i + 1}`;

const TAB_ICONS = [compassFilled, compassNeedleFilled];

export function TablePage() {
  const { leagueId = '' } = useParams();
  const remote = useStandings(leagueId);
  const groups = (remote.data ?? []).filter((g) => g.rows.length > 0);
  const header = leagueShort(leagueId);
  const [tab, setTab] = useState(0);

  if (groups.length === 0) {
    return (
      <Page headerText={header} enableSystemBarInset={false}>
        {remote.state === 'error' ? (
          <StateView kind="error" title="Table unavailable" body={`The ${header} feed did not answer. Trying again in 30 seconds.`} />
        ) : (
          <StateView kind={remote.state === 'loading' ? 'loading' : 'empty'} title={remote.state === 'loading' ? 'Loading table' : 'No table yet'} />
        )}
      </Page>
    );
  }

  if (groups.length === 1) {
    return (
      <Page headerText={header} headerMetadata={groups[0].season} enableSystemBarInset={false}>
        <GroupTable leagueId={leagueId} group={groups[0]} label={`${header} standings`} />
      </Page>
    );
  }

  // Conferences (NBA East / West): one tab each, each tab its own list.
  return (
    <SubNavigationPager
      items={groups.map((g, i) => ({ label: tabWord(g.name, i), icon: TAB_ICONS[i % TAB_ICONS.length] }))}
      currentPageIndex={tab}
      onPageChange={setTab}
      homeIndex={0}
      ariaLabel={`${header} standings`}
    >
      {groups.map((g, i) => (
        <GroupTable key={g.name ?? i} leagueId={leagueId} group={g} label={g.name ?? `${header} group ${i + 1}`} title={g.name} />
      ))}
    </SubNavigationPager>
  );
}

function GroupTable({
  leagueId,
  group,
  label,
  title,
}: {
  leagueId: string;
  group: StandingGroup;
  label: string;
  title?: string;
}) {
  const navigate = useNavigate();
  const hasForm = group.rows.some((r) => (r.form?.length ?? 0) > 0);
  // American tables rank by games behind and show the streak; FIBA tables
  // show the point difference and, where the feed has it, the last five.
  const american = !hasForm && group.rows.some((r) => r.gb !== undefined);
  const cols = american
    ? ['#', 'TEAM', 'W–L', 'GB', 'STRK']
    : hasForm
      ? ['#', 'TEAM', 'W–L', 'DIFF', 'LAST 5']
      : ['#', 'TEAM', 'W–L', 'DIFF'];
  const grid = american ? ' table-us' : hasForm ? ' table-form' : '';
  const zones = [...new Set(group.rows.map((r) => r.zone).filter(Boolean))] as Array<NonNullable<StandingRow['zone']>>;

  return (
    <VerticalList insetForHeader ariaLabel={label}>
      {title && (
        <div className="league-heading">
          <TextView as="h2" textStyle={TextStyle.META2_EMPHASIZED} textColor={TextColor.SECONDARY}>
            {[title, group.season].filter(Boolean).join(' · ').toUpperCase()}
          </TextView>
        </div>
      )}
      <div className={`table-head${grid}`} aria-hidden="true">
        {cols.map((h) => (
          <TextView key={h} as="span" textStyle={TextStyle.META3} textColor={TextColor.SECONDARY}>
            {h}
          </TextView>
        ))}
      </div>
      {group.rows.map((r, i) => {
        const next = group.rows[i + 1];
        const cut = !!next && next.zone !== r.zone;
        const diff = r.diff ?? (r.pf !== undefined && r.pa !== undefined ? r.pf - r.pa : undefined);
        const gb = !r.gb || r.gb === '0' ? '–' : r.gb;
        return (
          <Container
            key={r.team.id}
            className={`table-row${cut ? ' table-cut' : ''}`}
            aria-label={`${ordinal(r.rank)}, ${clubName(r.team)}, ${r.w} wins ${r.l} losses${r.zone ? `, ${ZONE_WORD[r.zone]}` : ''}`}
            onClick={() => navigate(`/table/${leagueId}/${encodeURIComponent(r.team.id)}`)}
          >
            <div className={`table-row-body${grid}`}>
              <span className={`zone-mark${r.zone ? ` zone-${r.zone}` : ''}`} aria-hidden="true" />
              <TextView as="span" textStyle={TextStyle.META1_EMPHASIZED} textColor={TextColor.SECONDARY} className="table-rank">
                {String(r.rank)}
              </TextView>
              <Avatar src={r.team.logo} alt="" size={AvatarSize.XSMALL} />
              <TextView as="span" textStyle={TextStyle.BODY2} className="table-name">
                {clubName(r.team)}
              </TextView>
              <TextView as="span" textStyle={TextStyle.META1_EMPHASIZED} className="table-num">
                {`${r.w}–${r.l}`}
              </TextView>
              <TextView as="span" textStyle={TextStyle.META1} textColor={TextColor.SECONDARY} className="table-num">
                {american ? gb : signed(diff)}
              </TextView>
              {american ? (
                // A plain span: TextView sets its color inline, over the win/loss tint.
                <span
                  className={`uit-text-meta1-emphasized table-num${r.streak?.startsWith('W') ? ' streak-win' : r.streak?.startsWith('L') ? ' streak-loss' : ''}`}
                >
                  {r.streak ?? '–'}
                </span>
              ) : (
                hasForm && <FormDots form={r.form} />
              )}
            </div>
          </Container>
        );
      })}
      {zones.length > 0 && (
        <div className="table-legend">
          {zones.map((z) => (
            <span key={z} className="legend-item">
              <span className={`zone-mark zone-${z}`} aria-hidden="true" />
              <TextView as="span" textStyle={TextStyle.META2} textColor={TextColor.SECONDARY}>
                {ZONE_WORD[z]}
              </TextView>
            </span>
          ))}
        </div>
      )}
    </VerticalList>
  );
}
