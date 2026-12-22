import type { IndexGroup } from './homeTypes';
import { PROJECTS_ANCHOR } from './projectChapters';

export type {
  ChapterLinkSpec,
  FigSpec,
  IndexGroup,
  IndexItem,
  Paragraph,
  ProjectChapterSpec,
} from './homeTypes';

/**
 * The whole page, in reading order. Experience, Education and Contact are
 * built elsewhere; their rows live here so the numbering stays in one place.
 */

export const CHAPTER_GROUPS: readonly IndexGroup[] = [
  { label: 'About', items: [{ n: 1, id: 'about', title: 'About me' }] },
  {
    label: 'Projects',
    items: [
      { n: 2, id: PROJECTS_ANCHOR, title: 'Portfolio Website' },
      { n: 3, id: 'game-competition-website', title: 'Game Competition' },
      { n: 4, id: 'ac-composite-actions', title: 'AC Composite Actions' },
      { n: 5, id: 'clipper', title: 'Clipper' },
      { n: 6, id: 'golem-miners', title: 'Golem Miners' },
      { n: 7, id: 'vscode-royalty-theme', title: 'Royalty Theme' },
    ],
  },
  {
    label: 'Experience',
    items: [
      { n: 8, id: 'experience', title: 'Solea Energy' },
      { n: 9, id: 'ncr-voyix', title: 'NCR Voyix' },
      { n: 10, id: 'ncr-store-health', title: 'NCR' },
      { n: 11, id: 'education', title: 'Education' },
    ],
  },
  { label: 'Certificates', items: [{ n: 12, id: 'certificates', title: 'Certificates' }] },
  { label: 'Contact', items: [{ n: 13, id: 'contact', title: 'Say hi' }] },
];

export const CHAPTER_COUNT = CHAPTER_GROUPS.reduce((sum, g) => sum + g.items.length, 0);

export const CHAPTER_INDEX_TITLE = 'Chapters';

/** The short name of chapter `n`, as the index and the header counter show it. */
export function chapterTitle(n: number): string {
  for (const group of CHAPTER_GROUPS) {
    const item = group.items.find((i) => i.n === n);
    if (item) return item.title;
  }
  throw new Error(`No chapter ${n} in the index`);
}

/** Two-digit chapter number for the header counter, for example "06". */
export function chapterNumber(n: number): string {
  return String(n).padStart(2, '0');
}

export const ABOUT = {
  id: 'about',
  overline: 'About me',
  heading: 'Alex Cash builds the Go API and the page that reads it.',
  paragraph:
    "I'm a software engineer in Memphis, TN. I work the whole stack in Go, TypeScript and React. That means Go or Node.js services, React micro-frontends and everything in between. Outside work I walk two dogs, Koda and Troy. I'm a former Division I lacrosse player, and I coached the sport for three years.",
  availability: "Let's work together.",
  message: { label: 'Message Alex', ariaLabel: 'Message Alex (goes to the contact form)' },
  social: [
    { label: 'LinkedIn', href: 'https://www.linkedin.com/in/alexander-cash/' },
    { label: 'GitHub', href: 'https://github.com/alcash55' },
  ],
  // One carousel in Fig 0. Both photos are 4:3, so the frame shows each whole.
  fig: { n: 0, label: 'Photos' },
  carouselLabel: 'About me photos',
  photos: [
    {
      src: '/images/joshua_tree.webp',
      width: 565,
      height: 424,
      alt: 'Alex at Joshua Tree.',
      caption: 'Joshua Tree',
    },
    {
      src: '/media/koda_and_troy.webp',
      width: 800,
      height: 600,
      alt: 'Koda, a black and white doodle, and Troy, a red-brown doodle, sit side by side on the grass looking up with their tongues out.',
      caption: 'Koda (left) and Troy (right).',
    },
  ],
} as const;

export { PROJECT_CHAPTERS, PROJECTS_ANCHOR } from './projectChapters';
