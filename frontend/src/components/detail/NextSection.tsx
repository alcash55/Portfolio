import type { ReactElement } from 'react';
import { Link } from '@tanstack/react-router';
import type { Detail } from '~/content/projects';
import { NEXT_LABEL, NEXT_LINK, SECTION } from './detailStyles';
import { ForwardIcon } from './icons';

interface NextSectionProps {
  readonly kind: Detail['kind'];
  readonly next: Pick<Detail, 'kind' | 'slug' | 'name'> | null;
}

export function NextSection({ kind, next }: NextSectionProps): ReactElement {
  const section = kind === 'project' ? 'projects' : 'experience';
  return (
    <section className={SECTION} aria-label={`Next ${kind}`}>
      {next ? (
        <Link
          className={NEXT_LINK}
          to={next.kind === 'project' ? '/projects/$slug' : '/experience/$slug'}
          params={{ slug: next.slug }}
        >
          <span className={NEXT_LABEL}>Next: {next.name}</span>
          <ForwardIcon />
        </Link>
      ) : (
        <Link className={NEXT_LINK} to="/" hash={section}>
          <span className={NEXT_LABEL}>All {section}</span>
          <ForwardIcon />
        </Link>
      )}
    </section>
  );
}
