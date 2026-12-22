import { useEffect, useRef, useState, type RefObject } from 'react';
import { applyRules, observeInView, toggleVideo, watchVideo, type Choice } from './videoPlayback';

interface PlaybackInput {
  readonly videoRef: RefObject<HTMLVideoElement | null>;
  readonly src: string;
  readonly onEnded?: () => void;
}

interface Playback {
  readonly playing: boolean;
  readonly failed: boolean;
  readonly toggle: () => void;
}

/** Wires one video element to the playback rules and reports its state. */
export function usePlayback({ videoRef, src, onEnded }: PlaybackInput): Playback {
  const [playing, setPlaying] = useState(false);
  // Keyed by source, so a clip that replaces a broken one starts with its button back.
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const choice = useRef<Choice>(null);
  const inView = useRef(false);
  const onEndedRef = useRef(onEnded);
  const loadedSrc = useRef(src);

  useEffect(() => {
    onEndedRef.current = onEnded;
  });

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const stopEvents = watchVideo(video, {
      sync: () => setPlaying(!video.paused),
      fail: () => setFailedSrc(loadedSrc.current),
      ended: () => onEndedRef.current?.(),
    });
    const stopObserving = observeInView(video, (visible) => {
      inView.current = visible;
      applyRules(video, { choice: choice.current, inView: visible });
    });
    return () => {
      stopObserving();
      stopEvents();
    };
  }, [videoRef]);

  useEffect(() => {
    const video = videoRef.current;
    if (video && loadedSrc.current !== src) {
      loadedSrc.current = src;
      // A pause the reader chose belongs to the old clip.
      choice.current = null;
      video.load();
    }
  }, [src, videoRef]);

  const toggle = () => {
    const video = videoRef.current;
    if (video) toggleVideo(video, choice);
  };
  return { playing, failed: failedSrc === src, toggle };
}
