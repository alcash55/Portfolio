import { useEffect } from 'react';
import { afterScrollEnds } from '~/lib/afterScroll';

const NO_PREFERENCE = '(prefers-reduced-motion: no-preference)';
const NAME_FIELD = 'form[aria-label="Message Alex"] input[name="name"]';

// Set when a Message Alex click will navigate to another page, and read once the
// new page has rendered. Module state is safe here: only click handlers write it,
// and those never run during server rendering.
let focusFormOnArrival = false;

/** The page's own form section: the home and detail pages both use #contact. */
function formSection(): HTMLElement | null {
  return document.getElementById('contact');
}

function isPlainLeftClick(event: MouseEvent): boolean {
  return event.button === 0 && !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey);
}

/**
 * Every link marked `data-msg` takes the visitor to the form and puts focus in
 * Name. On a page that has the form, the link scrolls to it. Elsewhere the link
 * navigates, and the shell calls `focusNameOnArrival` once the new page is up.
 */
export function useMessageLinks(): void {
  useEffect(() => {
    let cancelFocus = () => {};

    const onClick = (event: MouseEvent) => {
      // Any click that is not a Message Alex navigation drops a stale intent.
      focusFormOnArrival = false;
      if (event.defaultPrevented || !isPlainLeftClick(event)) return;
      if (!(event.target instanceof Element)) return;
      if (!event.target.closest('a[data-msg]')) return;

      const section = formSection();
      if (!section) {
        focusFormOnArrival = true;
        return;
      }
      event.preventDefault();
      const reduce = !window.matchMedia(NO_PREFERENCE).matches;
      const focusName = () =>
        document.querySelector<HTMLElement>(NAME_FIELD)?.focus({ preventScroll: true });
      cancelFocus();
      section.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
      // An instant jump is done when scrollIntoView returns. A smooth one is done at scrollend,
      // and focusing before then would stop it short.
      if (reduce) focusName();
      else cancelFocus = afterScrollEnds(focusName);
    };

    // Capture, so this runs before the router's own link handler.
    document.addEventListener('click', onClick, true);
    return () => {
      document.removeEventListener('click', onClick, true);
      cancelFocus();
    };
  }, []);
}

/**
 * Called after a route change. Returns true when a Message Alex link caused it
 * and the Name field now has focus, so the shell leaves the heading alone.
 */
export function focusNameOnArrival(): boolean {
  if (!focusFormOnArrival) return false;
  focusFormOnArrival = false;
  const name = document.querySelector<HTMLElement>(NAME_FIELD);
  name?.focus({ preventScroll: true });
  return name !== null;
}
