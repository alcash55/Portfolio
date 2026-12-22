import { CLEAR_OF_CHROME, PAGE_FRAME } from './pageStyles';

export const PAGE = `${PAGE_FRAME} ${CLEAR_OF_CHROME}`;

export const TOP = 'pt-[32px] pb-[8px]';
export const TITLE = [
  'font-display text-page tracking-[-0.02em] [word-spacing:0.06em]',
  'text-balance wrap-anywhere',
].join(' ');
export const TOP_GRID = [
  'mt-[24px] grid gap-[24px]',
  'min-[768px]:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] min-[768px]:items-start',
  'min-[768px]:gap-[48px]',
].join(' ');
export const SUMMARY = 'max-w-[46ch] text-[1.0625rem] leading-[1.5] text-ink-2';
export const STATUS = [
  'mt-[16px] max-w-[54ch] rounded-[14px] border border-line bg-fill',
  'px-[16px] py-[12px] text-[0.9375rem]',
].join(' ');
export const STACK = 'mt-[14px] max-w-[60ch] text-[0.9375rem] text-ink-3';

// Buttons stack on a phone and sit in a row from 768px.
export const ACTIONS = [
  'flex flex-col gap-[12px]',
  'min-[768px]:flex-row min-[768px]:flex-wrap min-[768px]:items-center',
].join(' ');
export const NOTICE =
  'inline-flex min-h-11 flex-wrap items-center gap-x-[0.5em] gap-y-[0.25em] text-ink-2';
// The play note describes the browser build, which hides below 1024px with its link.
export const PLAY_NOTE = 'basis-full text-[0.9375rem] text-ink-2 max-[1023px]:hidden';
export const DESKTOP_ONLY = 'max-[1023px]:hidden';

// Every section sets its h2 from above, because the Diagram renders its own heading inside one.
export const SECTION_HEADING =
  '[&_h2]:font-display [&_h2]:text-section [&_h2]:tracking-[-0.015em] [&_h2]:[word-spacing:0.06em]';
export const SECTION = `mt-[56px] ${SECTION_HEADING}`;
export const PANEL = [
  'rounded-stage bg-wash px-[16px] py-[24px]',
  'min-[768px]:px-[32px] min-[768px]:py-[40px]',
].join(' ');

// The heading sits beside the paragraphs, or the stats, from 900px.
export const SPLIT = [
  `${SECTION} grid gap-[20px]`,
  'min-[900px]:grid-cols-[minmax(0,5fr)_minmax(0,8fr)] min-[900px]:gap-[48px]',
].join(' ');
export const PARAGRAPH = 'max-w-[62ch] text-[1.0625rem] leading-[1.6]';

// Two columns from 560px, so a figure keeps room for "7 GB to 198 MB" and the rows stay short.
export const STATS = 'grid gap-x-[32px] min-[560px]:grid-cols-2';
export const STAT = 'border-t border-line py-[20px]';
export const STAT_FIGURE = [
  'block font-display text-[2.25rem] leading-[1.05] tracking-[-0.02em]',
  '[word-spacing:0.05em] wrap-anywhere min-[768px]:text-[2.75rem]',
].join(' ');
export const STAT_LABEL = 'mt-[8px] block max-w-[36ch] text-[0.9375rem] leading-[1.5] text-ink-2';

export const NEXT_LINK = [
  'flex min-h-[80px] items-center justify-between gap-[16px]',
  'rounded-stage border border-line bg-band px-[24px] py-[20px]',
  'transition-[background-color] duration-(--duration-color) ease-(--ease-color) hover:bg-wash',
].join(' ');
export const NEXT_LABEL =
  'font-display text-next tracking-[-0.02em] [word-spacing:0.05em] wrap-anywhere';
