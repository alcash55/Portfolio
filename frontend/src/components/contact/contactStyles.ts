// px stays px and rem stays rem, as the old stylesheet had them: the root font size grows above
// 1440px wide, so a rem-based Tailwind step (gap-4, p-3.5) would drift from these there.
//
// The form sits in two bands that name themselves with a class, and the in-[] variants below
// restyle it from the outside: .pp-cform on the home page, .dband under a write-up.

// In the home band (.pp-cform), where a chapter fits one screen, the form tightens: a 12px gap
// and a shorter message box.
export const CARD = [
  'grid gap-(--ct-gap) [--ct-gap:16px] min-[900px]:in-[.pp-cform]:[--ct-gap:12px]',
  'rounded-card border border-line bg-surface p-6 shadow-card',
].join(' ');

// The write-up band (.dband) form is shorter than the home chapter's: 20px of card padding on a
// phone and a fixed 24px from 768px (CARD's p-6 grows with the root size), and Name and Email on
// one row once the column can hold two fields. Only the <form> gets this. The "Message sent" card
// keeps CARD as it is.
export const FORM_IN_BAND = [
  'in-[.dband]:p-[20px] min-[768px]:in-[.dband]:p-[24px]',
  'min-[1100px]:in-[.dband]:grid-cols-2',
  // Name and Email are the only children that hold an input. Everything else spans the row.
  'min-[1100px]:in-[.dband]:[&>:not(:has(>input))]:col-span-full',
].join(' ');

export const HEADING = 'font-display text-[1.75rem] leading-[1.15]';
export const FIELD = 'grid gap-[6px]';
// In the write-up band, a field with no error keeps an empty 6px slot below it, the room an inline
// error takes, so the rows do not jump when one appears.
export const FIELD_IDLE = `${FIELD} in-[.dband]:after:content-['']`;

export const CONTROL = [
  'w-full rounded-[14px] bg-paper',
  'text-base leading-[1.4] text-ink read-only:text-ink-2',
].join(' ');
// An error never rides on color alone: a thicker border, an icon and the text. The padding
// drops 0.5px a side so the thicker border does not move the text.
export const CONTROL_OK = 'border-[1.5px] border-line-strong px-[14px] py-[12px]';
export const CONTROL_BAD = 'border-2 border-error px-[13.5px] py-[11.5px]';
// Shorter in the home band (.pp-cform) and in the write-up band (.dband), which fit less height.
export const MESSAGE_BOX = [
  'min-h-[150px] min-[900px]:in-[.pp-cform]:min-h-[104px]',
  'in-[.dband]:min-h-[112px]',
].join(' ');

export const ERROR_BOX = 'rounded-[14px] border-2 border-error px-[16px] py-[14px]';
export const SUMMARY_LINK = [
  'inline-flex min-h-11 items-center',
  'font-medium text-error underline underline-offset-[3px]',
].join(' ');
export const ERROR_LINE = 'flex items-start gap-[6px] font-medium text-error';
export const BANNER_LINE = 'flex items-start gap-[6px]';

// The base reset removes underlines, and these links sit in running text.
export const INLINE_LINK = 'text-ink underline underline-offset-[3px]';

// The alert and status regions stay in the page so screen readers hear what they receive.
// While empty they would still add a grid gap each, so they leave the layout until written to.
export const LIVE_REGION = 'empty:absolute empty:h-px empty:w-px empty:overflow-hidden';

export const BUTTON = [
  'inline-flex min-h-[48px] w-full items-center justify-center',
  'rounded-full border-[1.5px] px-[24px]',
  'text-base leading-none font-medium',
  'cursor-pointer transition-[background-color] duration-(--duration-press) ease-linear',
  // In the write-up band the text line is 1.2 tall and padding replaces the fixed height.
  'in-[.dband]:min-h-12 in-[.dband]:py-[12px] in-[.dband]:leading-[1.2]',
  'min-[768px]:in-[.dband]:py-0',
].join(' ');
export const BUTTON_PRIMARY = [
  'border-transparent bg-accent text-on-accent hover:bg-accent-hover',
  'aria-disabled:cursor-progress aria-disabled:opacity-80',
  'disabled:cursor-progress disabled:opacity-80',
].join(' ');
export const BUTTON_SECONDARY = 'w-auto border-line-strong text-ink hover:bg-fill';
