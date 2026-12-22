import { useEffect, useRef, useState, type RefObject } from 'react';
import { usePlayback } from './usePlayback';
import { start } from './videoPlayback';

export interface UseClipOptions {
  src: string;
  poster: string;
  /** A sharper poster to swap in once it has loaded. */
  posterSwap?: string;
  onEnded?: () => void;
  /** Raise this number to start the clip from the top, after loading a new `src` if it changed. */
  playRequest: number;
}

export interface Clip {
  videoRef: RefObject<HTMLVideoElement | null>;
  playing: boolean;
  failed: boolean;
  shownPoster: string;
  toggle: () => void;
}

/** The sharper poster, once it has loaded, else the first one. */
function useShownPoster(poster: string, posterSwap: string | undefined): string {
  const [swapped, setSwapped] = useState<string | null>(null);
  useEffect(() => {
    if (!posterSwap) return;
    const image = new Image();
    image.onload = () => setSwapped(posterSwap);
    image.src = posterSwap;
    return () => {
      image.onload = null;
    };
  }, [posterSwap]);
  return posterSwap && swapped === posterSwap ? posterSwap : poster;
}

/**
 * Playback rules for a silent clip. It plays while at least 40% of it is in view,
 * unless the reader asked to pause it, and under reduced motion it waits for them
 * to press play. A clip that fails to load keeps its poster and reports `failed`.
 */
export function useClip({ src, poster, posterSwap, onEnded, playRequest }: UseClipOptions): Clip {
  const videoRef = useRef<HTMLVideoElement>(null);
  const { playing, failed, toggle } = usePlayback({ videoRef, src, onEnded });
  const shownPoster = useShownPoster(poster, posterSwap);

  useEffect(() => {
    const video = videoRef.current;
    if (video && playRequest > 0) start(video);
  }, [playRequest]);

  return { videoRef, playing, failed, shownPoster, toggle };
}
