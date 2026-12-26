// Page bodies for the six project pages and the two experience pages. Each string
// is a row of the copy deck. Two kinds of row are left out on purpose:
//   - Comp-only placeholders: the pending-domain note and the publish-pending marker.
//     Each has a production fallback, applied here.
//   - The test-count stat is not typed here. Its numbers come from the test
//     runners through scripts/generate-site-stats.mjs, and the stat is dropped when the
//     build could not read them.
import { acCompositeActions } from './details/ac-composite-actions';
import { clipper } from './details/clipper';
import { gameCompetitionWebsite } from './details/game-competition-website';
import { golemMiners } from './details/golem-miners';
import { ncrVoyixDocs } from './details/ncr-voyix-docs';
import { portfolioWebsite } from './details/portfolio-website';
import { starbucksStoreHealth } from './details/starbucks-store-health';
import { vscodeRoyaltyTheme } from './details/vscode-royalty-theme';
import type { Detail, DetailSlug, Diagram } from './detailTypes';
import { EXPERIENCE_SLUGS, PROJECT_SLUGS } from './pages';

export type {
  Detail,
  DetailSlug,
  Diagram,
  DiagramEdge,
  DiagramNode,
  ExternalLink,
  GallerySlide,
  HomeDiagram,
  HomeEdge,
  HomeNode,
  HomePoint,
  Media,
  RunDiagram,
  RunPhase,
  RunRoute,
  RunStep,
  Side,
  Stat,
} from './detailTypes';
export { HOME_DIAGRAMS, HOME_DIAGRAM_KEYS } from './homeDiagrams';

/** How many numbered flows a diagram has. Edges with no sentence carry no number. */
export function countFlows(diagram: Diagram): number {
  return diagram.edges.filter((edge) => edge.text !== null).length;
}

export const DETAILS: Readonly<Record<DetailSlug, Detail>> = {
  'portfolio-website': portfolioWebsite,
  'game-competition-website': gameCompetitionWebsite,
  'ac-composite-actions': acCompositeActions,
  clipper,
  'golem-miners': golemMiners,
  'vscode-royalty-theme': vscodeRoyaltyTheme,
  'ncr-voyix-docs': ncrVoyixDocs,
  'starbucks-store-health': starbucksStoreHealth,
};

/** Projects first, then experience, each in the order its list is shown. */
export const DETAIL_SLUGS: readonly DetailSlug[] = [...PROJECT_SLUGS, ...EXPERIENCE_SLUGS];

function isDetailSlug(slug: string): slug is DetailSlug {
  return DETAIL_SLUGS.some((known) => known === slug);
}

export function getDetail(slug: string): Detail | undefined {
  return isDetailSlug(slug) ? DETAILS[slug] : undefined;
}

/** The next page in the same list, or null at the end of it. */
export function nextAfter(slug: DetailSlug): Detail | null {
  const list: readonly DetailSlug[] =
    DETAILS[slug].kind === 'project' ? PROJECT_SLUGS : EXPERIENCE_SLUGS;
  const next = list[list.indexOf(slug) + 1];
  return next ? DETAILS[next] : null;
}
