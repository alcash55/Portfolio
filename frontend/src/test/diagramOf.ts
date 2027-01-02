import { DETAILS, DETAIL_SLUGS, type DetailSlug, type Diagram } from '../content/projects';

/** The pages that draw a static diagram. */
export const DIAGRAM_SLUGS: readonly DetailSlug[] = DETAIL_SLUGS.filter(
  (slug) => DETAILS[slug].diagram !== undefined,
);

/** A page's static diagram. Throws for a page that draws a run instead. */
export function diagramOf(slug: DetailSlug): Diagram {
  const { diagram } = DETAILS[slug];
  if (!diagram) throw new Error(`${slug} has no static diagram`);
  return diagram;
}
