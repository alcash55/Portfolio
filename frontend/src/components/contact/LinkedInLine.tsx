import type { ReactElement } from 'react';
import { LINKEDIN_URL } from '~/content/people';
import { INLINE_LINK } from './contactStyles';

/** The way in that needs no server: LinkedIn. The site shows no email address. */
export function LinkedInLine(): ReactElement {
  return (
    <p className="text-[0.9375rem] text-ink-2">
      Or message me on{' '}
      <a className={INLINE_LINK} href={LINKEDIN_URL} target="_blank" rel="noopener">
        LinkedIn<span className="sr"> (opens in a new tab)</span>
      </a>
      .
    </p>
  );
}
