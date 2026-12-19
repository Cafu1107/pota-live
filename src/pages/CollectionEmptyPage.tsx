import { Button, ButtonRail, Page, ScrollView, TextStyle, TextView } from '@wearables-ui-toolkit/mrbd';
import { useDomain } from '../DomainContext';

const COPY = {
  loading: { title: 'Loading scores', body: 'Checking EuroLeague, EuroCup and the Turkish Super League.' },
  ready: { title: 'No games', body: 'No EuroLeague, EuroCup or Turkish Super League games today or tomorrow.' },
  error: { title: 'Scores unavailable', body: 'The score service did not answer. Check the connection and try again.' },
} as const;

export function CollectionEmptyPage({ state }: { state: 'loading' | 'ready' | 'error' }) {
  const { refresh } = useDomain();
  const copy = COPY[state];

  return (
    <Page headerText="Pota Live" enableSystemBarInset={false}>
      <div className="action-page-shell">
        <ScrollView insetForHeader tabIndex={0} ariaLabel={copy.title}>
          <div className="content-inset">
            <TextView as="p" textStyle={TextStyle.BODY2_EMPHASIZED}>
              {copy.title}
            </TextView>
            <TextView as="p" textStyle={TextStyle.BODY2}>
              {copy.body}
            </TextView>
          </div>
        </ScrollView>
        {state === 'error' && (
          <div className="action-dock">
            <ButtonRail>
              <Button title="Try again" onClick={refresh} />
            </ButtonRail>
          </div>
        )}
      </div>
    </Page>
  );
}
