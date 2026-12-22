import { useEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import { useHydrated } from '~/components/shell/useHydrated';

/** The strip settles after a swipe. The count updates once the scroll stops. */
const SETTLE_MS = 60;

interface PhotoCarousel {
  trackRef: RefObject<HTMLDivElement | null>;
  current: number;
  interactive: boolean;
  goTo: (target: number) => void;
  onScroll: () => void;
  onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
}

/** The slide a key moves to, or null for a key the carousel ignores. */
function keyTarget(key: string, at: { current: number; last: number }): number | null {
  switch (key) {
    case 'ArrowRight':
      return at.current + 1;
    case 'ArrowLeft':
      return at.current - 1;
    case 'Home':
      return 0;
    case 'End':
      return at.last;
    default:
      return null;
  }
}

/**
 * The carousel's behavior: which slide is current, how buttons and keys move
 * the strip, and how a swipe updates the count. The component draws the result.
 */
export function usePhotoCarousel(count: number): PhotoCarousel {
  const trackRef = useRef<HTMLDivElement>(null);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [current, setCurrent] = useState(0);
  // Buttons need script to work, so the server HTML and the first client render
  // leave them out and hydration adds them.
  const interactive = useHydrated();
  const last = count - 1;

  useEffect(() => () => clearTimeout(settleTimer.current), []);

  function syncFromScroll() {
    const track = trackRef.current;
    if (!track || track.clientWidth === 0) return;
    const index = Math.round(track.scrollLeft / track.clientWidth);
    setCurrent(Math.max(0, Math.min(last, index)));
  }

  function onScroll() {
    clearTimeout(settleTimer.current);
    settleTimer.current = setTimeout(syncFromScroll, SETTLE_MS);
  }

  function goTo(target: number) {
    const track = trackRef.current;
    // Past either end wraps to the other, so Next on the last photo returns to the first.
    const index = ((target % count) + count) % count;
    if (!track) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // A jump of more than one photo snaps. Smooth scrolling across several
    // slides would flash each of them past. That includes the wrap from last to first.
    const behavior = reduced || Math.abs(index - current) > 1 ? 'auto' : 'smooth';
    track.scrollTo({ left: index * track.clientWidth, behavior });
    setCurrent(index);
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const target = keyTarget(event.key, { current, last });
    if (target === null) return;
    goTo(target);
    event.preventDefault();
  }

  return { trackRef, current, interactive, goTo, onScroll, onKeyDown };
}
