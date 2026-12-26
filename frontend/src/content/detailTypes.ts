import type { ExperienceSlug, ProjectSlug } from './pages';

export type DetailSlug = ProjectSlug | ExperienceSlug;

// ---------- Diagram ----------

/** Which side of a node an edge leaves from or arrives at. */
export type Side = 'l' | 'r' | 't' | 'b';

export interface DiagramNode {
  readonly id: string;
  readonly label: string;
  /** Second line under the label. Empty when the label needs two lines itself. */
  readonly sub: string;
  /** Column, in units of the node pitch. */
  readonly col: number;
  /** Top edge in the diagram's own coordinates. */
  readonly y: number;
  /** Drawn dashed: not built yet. */
  readonly planned: boolean;
}

interface EdgeBase {
  readonly from: string;
  readonly fromSide: Side;
  /** 0 to 1 along the side. Defaults to the middle. */
  readonly fromAt?: number;
  readonly planned?: boolean;
}

export type DiagramEdge =
  | (EdgeBase & {
      readonly kind: 'link';
      readonly to: string;
      readonly toSide: Side;
      readonly toAt?: number;
      /** The flow written out. Null draws the arrow without a number or a sentence. */
      readonly text: string | null;
    })
  /** An arrow that leaves the diagram, labeled "The build". */
  | (EdgeBase & { readonly kind: 'exit'; readonly text: string });

export interface Diagram {
  readonly nodes: readonly DiagramNode[];
  readonly edges: readonly DiagramEdge[];
  /** The text version: the same nodes and flows as the drawing, in sentences. */
  readonly alt: string;
}

// ---------- Run diagram ----------

/** One step of an automated run, drawn as a station on a line. */
export interface RunStep {
  readonly id: string;
  readonly name: string;
  /** What does the work, in a few words. Always shown. */
  readonly tools: string;
  /** One sentence, shown while the dot is on this step. */
  readonly says: string;
  /** The rest of the description, shown when the step is open. */
  readonly more: string;
}

export interface RunPhase {
  readonly name: string;
  readonly steps: readonly RunStep[];
}

/** One way through the steps. */
export interface RunRoute {
  readonly id: string;
  readonly label: string;
  readonly note: string;
  /** Ids of the steps this route passes over. */
  readonly skips: readonly string[];
  /** Sentences that replace a step's own on this route, by step id. */
  readonly says: Readonly<Record<string, string>>;
}

export interface RunDiagram {
  readonly phases: readonly RunPhase[];
  /** The first route is the one shown before anyone picks. */
  readonly routes: readonly RunRoute[];
  /** The text version: every step and route, in sentences. */
  readonly alt: string;
}

// ---------- Page ----------

export interface ExternalLink {
  readonly label: string;
  readonly href: string;
  /** Hidden below 1024px, for a link that needs a keyboard and mouse. */
  readonly desktopOnly?: boolean;
}

/** One measured number. Read aloud, the figure and label make a sentence: "888 tests pass." */
export interface Stat {
  readonly figure: string;
  /** Backticks mark code. */
  readonly label: string;
}

export interface GallerySlide {
  readonly src: string;
  readonly poster: string;
  readonly caption: string;
  readonly description: string;
  readonly label: string;
}

export type Media =
  | { readonly kind: 'none' }
  | {
      readonly kind: 'reveal';
      readonly src: string;
      readonly poster: string;
      /** A lighter poster to show first, swapped for `poster` once that has loaded. */
      readonly posterSwap?: string;
      readonly label: string;
      readonly caption: string;
    }
  | { readonly kind: 'gallery'; readonly slides: readonly [GallerySlide, ...GallerySlide[]] };

interface DetailBase {
  readonly slug: DetailSlug;
  readonly kind: 'project' | 'experience';
  readonly name: string;
  readonly summary: string;
  readonly status?: { readonly role: string; readonly text: string };
  readonly stack: string;
  readonly links: readonly ExternalLink[];
  /** Shown beside the buttons when the code is not public. */
  readonly notice?: string;
  readonly playNote?: string;
  readonly media: Media;
  /** Paragraphs for "What I built". Backticks mark code. */
  readonly built: readonly string[];
  /** The numbers that no other part of the page says. A page with none leaves this out. */
  readonly stats?: readonly Stat[];
}

/** A page draws its architecture one way: a static diagram, or a run that plays. */
export type Detail = DetailBase &
  (
    | { readonly diagram: Diagram; readonly run?: undefined }
    | { readonly run: RunDiagram; readonly diagram?: undefined }
  );

/** A point in the diagram's own units. */
export interface HomePoint {
  readonly x: number;
  readonly y: number;
}

export interface HomeNode {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  /** Medium weight lines, one per drawn row. */
  readonly label: readonly string[];
  /** Regular weight lines under the label. */
  readonly sub: readonly string[];
  /** Small boxes drawn inside the node, left to right, with an arrow between. */
  readonly chips?: readonly string[];
}

export interface HomeEdge {
  /** Start, any corners, end. Every segment runs along x or y. The arrowhead sits on the last point. */
  readonly points: readonly HomePoint[];
}

export interface HomeDiagram {
  /** Names the SVG's ids, so two diagrams on one page never share one. */
  readonly key: 'solea' | 'ncr-voyix' | 'ncr-store-health';
  /** The image's accessible name. */
  readonly title: string;
  readonly nodes: readonly HomeNode[];
  readonly edges: readonly HomeEdge[];
  /** The text version, one sentence per step. Read by screen readers, not printed. */
  readonly steps: readonly string[];
}
