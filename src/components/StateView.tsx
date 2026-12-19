import { Button, ButtonRail, IndeterminateLoader, ScrollView, TextStyle, TextView } from '@wearables-ui-toolkit/mrbd';

interface Props {
  kind: 'loading' | 'empty' | 'error';
  title: string;
  body?: string;
  onRetry?: () => void;
}

/** One static owner for loading, empty and error states (never a fake list row). */
export function StateView({ kind, title, body, onRetry }: Props) {
  return (
    <div className="action-page-shell">
      <ScrollView insetForHeader tabIndex={0} ariaLabel={title}>
        <div className="content-inset">
          {kind === 'loading' && <IndeterminateLoader aria-label={title} />}
          <TextView as="p" textStyle={TextStyle.BODY2_EMPHASIZED}>
            {title}
          </TextView>
          {body && (
            <TextView as="p" textStyle={TextStyle.BODY2}>
              {body}
            </TextView>
          )}
        </div>
      </ScrollView>
      {kind === 'error' && onRetry && (
        <div className="action-dock">
          <ButtonRail>
            <Button title="Try again" onClick={onRetry} />
          </ButtonRail>
        </div>
      )}
    </div>
  );
}
