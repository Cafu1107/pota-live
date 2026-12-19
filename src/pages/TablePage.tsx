import { Avatar, AvatarSize, Container, Page, TextColor, TextStyle, TextView, VerticalList } from '@wearables-ui-toolkit/mrbd';
import { useNavigate, useParams } from 'react-router-dom';
import { FormDots } from '../components/FormDots';
import { StateView } from '../components/StateView';
import { clubName, leagueShort, ordinal } from '../domain';
import type { StandingRow } from '../pota/data/types';
import { useStandings } from '../useRemote';

const ZONE_WORD: Record<NonNullable<StandingRow['zone']>, string> = {
  top: 'Top seed',
  playoff: 'Playoffs',
  playin: 'Play-in',
  down: 'Relegation',
};

const signed = (n: number | undefined) => (n === undefined ? '–' : n > 0 ? `+${n}` : String(n));

export function TablePage() {
  const { leagueId = '' } = useParams();
  const navigate = useNavigate();
  const remote = useStandings(leagueId);
  const group = remote.data?.[0];
  const header = leagueShort(leagueId);

  if (!group || group.rows.length === 0) {
    return (
      <Page headerText={header} enableSystemBarInset={false}>
        <StateView
          kind={remote.state === 'loading' ? 'loading' : 'empty'}
          title={remote.state === 'loading' ? 'Loading table' : 'No table'}
        />
      </Page>
    );
  }

  const hasForm = group.rows.some((r) => (r.form?.length ?? 0) > 0);
  const cols = hasForm ? ['#', 'TEAM', 'W–L', 'DIFF', 'LAST 5'] : ['#', 'TEAM', 'W–L', 'DIFF'];
  const grid = hasForm ? ' table-form' : '';
  const zones = [...new Set(group.rows.map((r) => r.zone).filter(Boolean))] as Array<NonNullable<StandingRow['zone']>>;

  return (
    <Page headerText={header} headerMetadata={group.season} enableSystemBarInset={false}>
      <VerticalList insetForHeader ariaLabel={`${header} standings`}>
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
                  {signed(diff)}
                </TextView>
                {hasForm && <FormDots form={r.form} />}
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
    </Page>
  );
}
