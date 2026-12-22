import type { ReactElement } from 'react';
import type { Detail } from '~/content/projects';
import { ACTIONS, DESKTOP_ONLY, NOTICE, PLAY_NOTE } from './detailStyles';
import { ExternalIcon } from './icons';
import { PILL } from './pageStyles';

export function DetailActions({ detail }: { detail: Detail }): ReactElement | null {
  // Pages with nothing to show here (the two NCR write-ups) leave the column out.
  if (detail.links.length === 0 && !detail.notice && !detail.playNote) return null;
  return (
    <div className={ACTIONS}>
      {detail.links.map((link, i) => (
        <a
          key={link.href}
          className={`${i === 0 ? PILL.primary : PILL.secondary}${link.desktopOnly ? ` ${DESKTOP_ONLY}` : ''}`}
          href={link.href}
          target="_blank"
          rel="noopener"
        >
          {link.label} <span className="sr">(opens in a new tab)</span>
          <ExternalIcon />
        </a>
      ))}
      {detail.notice ? <span className={NOTICE}>{detail.notice}</span> : null}
      {detail.playNote ? <p className={PLAY_NOTE}>{detail.playNote}</p> : null}
    </div>
  );
}
