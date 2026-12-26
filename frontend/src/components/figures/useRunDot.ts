import { useLayoutEffect, useRef, type RefObject } from 'react';
import { prefersReducedMotion } from './hooks';
import { runPath, toKeyframes, translate } from './runPath';

const ROW_MS = 700;
const TURN_MS = 1300;

interface Station {
  readonly x: number;
  readonly y: number;
  /** The bottom of the station's row, where the line turns back. */
  readonly turnY: number;
}

function find(track: HTMLElement, id: string): Station | null {
  const el = track.querySelector(`[data-station="${id}"]`);
  const row = el?.closest('section');
  if (!el || !row) return null;
  const origin = track.getBoundingClientRect();
  const box = el.getBoundingClientRect();
  return {
    x: box.left + box.width / 2 - origin.left,
    y: box.top + box.height / 2 - origin.top,
    turnY: row.getBoundingClientRect().bottom - origin.top + 1,
  };
}

interface Travel {
  readonly track: HTMLElement;
  readonly dot: HTMLElement;
  readonly from: Station | null;
  readonly to: Station | null;
}

function travel({ track, dot, from, to }: Travel): void {
  // jsdom has no Web Animations.
  if (!from || !to || prefersReducedMotion() || typeof dot.animate !== 'function') return;
  const path = runPath({ from, to, width: track.clientWidth, turnY: from.turnY });
  dot.animate(toKeyframes(path), {
    duration: path.length > 2 ? TURN_MS : ROW_MS,
    easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
  });
}

/**
 * Keeps the dot on the current station. It travels along the line to a later step and jumps back
 * to the first one. The seat is measured, since an open step or a new width moves every station.
 */
export function useRunDot(
  stepId: string | undefined,
  position: number,
): { track: RefObject<HTMLDivElement | null>; dot: RefObject<HTMLSpanElement | null> } {
  const track = useRef<HTMLDivElement | null>(null);
  const dot = useRef<HTMLSpanElement | null>(null);
  const last = useRef<{ id: string; position: number } | null>(null);

  useLayoutEffect(() => {
    const line = track.current;
    const mark = dot.current;
    if (!line || !mark || stepId === undefined) return;
    const seat = () => {
      const station = find(line, stepId);
      if (station) mark.style.transform = translate(station);
    };
    seat();
    const before = last.current;
    last.current = { id: stepId, position };
    if (before && position > before.position) {
      travel({ track: line, dot: mark, from: find(line, before.id), to: find(line, stepId) });
    }
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(seat);
    observer.observe(line);
    return () => observer.disconnect();
  }, [stepId, position]);

  return { track, dot };
}
