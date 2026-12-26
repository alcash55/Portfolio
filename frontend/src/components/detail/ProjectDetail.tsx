import type { ReactElement, ReactNode } from 'react';
import { Diagram, RunFigure } from '../figures';
import { DETAILS, nextAfter, type DetailSlug } from '~/content/projects';
import { homeAnchor } from '~/lib/homeAnchor';
import { Breadcrumb } from './Breadcrumb';
import { BuiltSection } from './BuiltSection';
import { DetailTop } from './DetailTop';
import { PAGE, PANEL, SECTION } from './detailStyles';
import { MediaSection } from './MediaSection';
import { MessageBand } from './MessageBand';
import { NextSection } from './NextSection';
import { StatsSection } from './StatsSection';
import { useFocusOnNavigation } from './useFocusOnNavigation';

interface ProjectDetailProps {
  slug: DetailSlug;
  /** The contact form for the closing band. B2's form goes here. */
  form?: ReactNode;
}

/** A project or experience page, from the breadcrumb to the closing band. */
export function ProjectDetail({ slug, form }: ProjectDetailProps): ReactElement {
  const detail = DETAILS[slug];
  const section = detail.kind === 'project' ? 'projects' : 'experience';
  const heading = useFocusOnNavigation(slug);

  return (
    <>
      {/* The chapter this write-up opens from, so Back lands where the visitor left. */}
      <Breadcrumb hash={homeAnchor(slug)} backLabel={`All ${section}`} current={detail.name} />
      <div className={PAGE}>
        <DetailTop detail={detail} heading={heading} />

        <section className={SECTION} aria-labelledby="h-ad">
          <div className={PANEL}>
            {detail.run ? (
              <RunFigure run={detail.run} title="Architecture" titleId="h-ad" />
            ) : (
              <Diagram
                name={detail.name}
                diagram={detail.diagram}
                title="Architecture"
                titleId="h-ad"
              />
            )}
          </div>
        </section>

        <MediaSection name={detail.name} media={detail.media} />
        <BuiltSection paragraphs={detail.built} />
        {detail.stats?.length ? <StatsSection stats={detail.stats} /> : null}
        <NextSection kind={detail.kind} next={nextAfter(slug)} />
      </div>
      <MessageBand form={form} />
    </>
  );
}
