import type { ReactElement } from 'react';
import { failureCopy, isRetryable } from './contactCopy';
import { BANNER_LINE, ERROR_BOX, ERROR_LINE, LIVE_REGION } from './contactStyles';
import { ErrorIcon } from './ErrorIcon';
import { LinkedInLine } from './LinkedInLine';
import type { ContactFormState } from './useContactForm';

type Props = Pick<ContactFormState, 'failure' | 'slow' | 'blurNote'>;

/** The live regions: send failure, slow-server hint, and the field check read on blur. */
export function SendStatus({ failure, slow, blurNote }: Props): ReactElement {
  return (
    <>
      <div role="alert" className={LIVE_REGION}>
        {failure ? (
          <div className={`grid gap-[4px] ${ERROR_BOX}`}>
            <p className={ERROR_LINE}>
              <ErrorIcon />
              {failureCopy(failure)}
            </p>
            {isRetryable(failure) ? (
              <p className={BANNER_LINE}>Your message is still in the form.</p>
            ) : null}
            <LinkedInLine />
          </div>
        ) : null}
      </div>

      <div
        role="status"
        aria-label="Send status"
        className={`text-[0.9375rem] text-ink-2 ${LIVE_REGION}`}
      >
        {slow ? (
          <>
            <p>Waking the server. This can take up to a minute.</p>
            <LinkedInLine />
          </>
        ) : null}
      </div>

      <div role="status" aria-label="Field check" className="sr">
        {blurNote}
      </div>
    </>
  );
}
