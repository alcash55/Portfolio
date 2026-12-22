import type { RefObject } from 'react';
import { prefersReducedMotion } from './hooks';

/** What the reader chose with the play and pause button, if anything. */
export type Choice = 'play' | 'pause' | null;

/** Share of the clip that has to be in view for it to play. */
const VISIBLE_SHARE = 0.4;

export function start(video: HTMLVideoElement): void {
  // play() rejects when the browser blocks it. The poster stays, which is fine.
  video.play().catch(() => {});
}

/** A press is an explicit choice, and it outranks the in-view rule until pressed again. */
export function toggleVideo(video: HTMLVideoElement, choice: RefObject<Choice>): void {
  if (!video.paused) {
    choice.current = 'pause';
    video.pause();
    return;
  }
  choice.current = 'play';
  start(video);
}

/** Plays or pauses to match the reader's choice, the in-view rule and reduced motion. */
export function applyRules(
  video: HTMLVideoElement,
  state: { choice: Choice; inView: boolean },
): void {
  if (state.choice === 'pause' || !state.inView) {
    if (!video.paused) video.pause();
    return;
  }
  if ((state.choice === 'play' || !prefersReducedMotion()) && video.paused) start(video);
}

interface VideoEvents {
  readonly sync: () => void;
  readonly fail: () => void;
  readonly ended: () => void;
}

/** Listens for the video's own events and returns the cleanup. */
export function watchVideo(video: HTMLVideoElement, on: VideoEvents): () => void {
  video.addEventListener('play', on.sync);
  video.addEventListener('pause', on.sync);
  video.addEventListener('ended', on.ended);
  // A bad <source> fires `error` on the source and it does not bubble, so listen while it passes down.
  video.addEventListener('error', on.fail, true);
  return () => {
    video.removeEventListener('play', on.sync);
    video.removeEventListener('pause', on.sync);
    video.removeEventListener('ended', on.ended);
    video.removeEventListener('error', on.fail, true);
  };
}

/** Reports whether the video is in view, and returns the cleanup. */
export function observeInView(
  video: HTMLVideoElement,
  onChange: (inView: boolean) => void,
): () => void {
  if (typeof IntersectionObserver === 'undefined') return () => {};
  const observer = new IntersectionObserver(
    (entries) => {
      const last = entries.at(-1);
      if (last) onChange(last.isIntersecting);
    },
    { threshold: VISIBLE_SHARE },
  );
  observer.observe(video);
  return () => observer.disconnect();
}
