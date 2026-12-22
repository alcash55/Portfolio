import type { ReactElement } from 'react';
import { BUTTON, BUTTON_SECONDARY, CARD, HEADING } from './contactStyles';
import { LinkedInLine } from './LinkedInLine';
import { useFocusOnMount } from './useFocusOnMount';

interface MessageSentProps {
  readonly sentTo: string;
  readonly onAnother: () => void;
}

export function MessageSent({ sentTo, onAnother }: MessageSentProps): ReactElement {
  const focusOnMount = useFocusOnMount();
  return (
    <div className={`${CARD} justify-items-start`}>
      <h3 className={HEADING} tabIndex={-1} ref={focusOnMount}>
        Message sent.
      </h3>
      <p className="wrap-anywhere">
        {/* Keeps the address out of session recordings and click events. */}
        Thanks for writing. I will reply to <span className="ph-no-capture">{sentTo}</span>.
      </p>
      <button type="button" className={`${BUTTON} ${BUTTON_SECONDARY}`} onClick={onAnother}>
        Send another message
      </button>
      <LinkedInLine />
    </div>
  );
}
