// A scroll that has nowhere to go fires no scrollend, and Safari before 26 never fires
// it. The fallback covers both, and is longer than any smooth scroll the page makes.
export const SCROLL_END_FALLBACK_MS = 1_000;

/**
 * Runs `fn` once the page's current scroll ends, or after the fallback, whichever comes
 * first. Returns a cancel function.
 */
export function afterScrollEnds(
  fn: () => void,
  fallbackMs: number = SCROLL_END_FALLBACK_MS,
): () => void {
  let done = false;
  const finish = () => {
    if (done) return;
    cancel();
    fn();
  };
  const timer = window.setTimeout(finish, fallbackMs);
  window.addEventListener('scrollend', finish, { once: true });
  function cancel() {
    done = true;
    window.clearTimeout(timer);
    window.removeEventListener('scrollend', finish);
  }
  return cancel;
}
