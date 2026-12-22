import type { ProjectSlug } from './pages';

/** One row of the chapters index. `id` is the in-page anchor the row links to. */
export interface IndexItem {
  readonly n: number;
  readonly id: string;
  readonly title: string;
}

export interface IndexGroup {
  readonly label: string;
  readonly items: readonly IndexItem[];
}

export type Paragraph =
  | { readonly kind: 'body'; readonly text: string }
  | { readonly kind: 'proof'; readonly text: string };

export type ChapterLinkSpec =
  | { readonly kind: 'write-up'; readonly slug: ProjectSlug; readonly label: string }
  | {
      readonly kind: 'external';
      readonly label: string;
      readonly href: string;
      /** Hidden below 1024px, for a link that needs a keyboard and mouse. */
      readonly desktopOnly?: boolean;
    };

export interface FigSpec {
  /** Figure number shown in the frame header, "Fig 3". */
  readonly n: number;
  readonly label: string;
  readonly caption: string;
  readonly meta?: string;
}

export interface ProjectChapterSpec {
  readonly n: number;
  readonly id: ProjectSlug;
  /** The section's id when it is not the slug. */
  readonly anchor?: string;
  readonly overline: string;
  readonly heading: string;
  readonly paragraphs: readonly Paragraph[];
  readonly links: readonly ChapterLinkSpec[];
  readonly note?: string;
  /** A short line under the links, used for the Golem Miners play note. It hides with a desktop-only link. */
  readonly afterLinks?: string;
  readonly fig: FigSpec;
  /** True when the figure sits on the left. */
  readonly reverse: boolean;
  /** Tall chapters get extra room so the figure can stay in view. */
  readonly big: boolean;
}
