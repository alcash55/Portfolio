import { afterEach, describe, expect, it, vi } from 'vitest';
import { afterScrollEnds, SCROLL_END_FALLBACK_MS } from './afterScroll';

afterEach(() => {
  vi.useRealTimers();
});

describe('afterScrollEnds', () => {
  it('runs when the scroll ends, and only once', () => {
    vi.useFakeTimers();
    const fn = vi.fn();
    afterScrollEnds(fn);

    window.dispatchEvent(new Event('scrollend'));
    vi.advanceTimersByTime(SCROLL_END_FALLBACK_MS);

    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('runs after the fallback when no scrollend comes', () => {
    vi.useFakeTimers();
    const fn = vi.fn();
    afterScrollEnds(fn);

    vi.advanceTimersByTime(SCROLL_END_FALLBACK_MS - 1);
    expect(fn).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('never runs once cancelled', () => {
    vi.useFakeTimers();
    const fn = vi.fn();
    afterScrollEnds(fn)();

    window.dispatchEvent(new Event('scrollend'));
    vi.advanceTimersByTime(SCROLL_END_FALLBACK_MS);

    expect(fn).not.toHaveBeenCalled();
  });
});
