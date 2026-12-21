import { ListItem, Page, Toast, VerticalList } from '@wearables-ui-toolkit/mrbd';
import { getLeague } from '../pota/data/leagues';
import { NO_TABLE, OFFERED, setLeague, useChosenLeagues } from '../leagueChoice';

const REGION: Record<string, string> = { us: 'United States', eu: 'Europe', tr: 'Turkey', world: 'Australia' };

/** Every league on offer with a switch; the scores tabs follow the choice at once. */
export function LeaguesPage() {
  const chosen = useChosenLeagues();
  return (
    <Page headerText="Leagues" headerMetadata={`${chosen.length} of ${OFFERED.length} on`} enableSystemBarInset={false}>
      <VerticalList ariaLabel="Leagues to follow">
        {OFFERED.map((id) => {
          const l = getLeague(id);
          if (!l) return null;
          const on = chosen.includes(id);
          return (
            <ListItem
              key={id}
              title={l.name.en}
              subtitle={[REGION[l.region], NO_TABLE.includes(id) && 'Scores only'].filter(Boolean).join(' · ')}
              avatarSrc={l.logo}
              avatarAlt=""
              showSwitch
              checked={on}
              onCheckedChange={(next) => {
                if (!setLeague(id, next)) Toast.show('Keep at least one league');
              }}
            />
          );
        })}
      </VerticalList>
    </Page>
  );
}
