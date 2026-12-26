import type { ReactElement } from 'react';
import { useHydrated } from '~/components/shell/useHydrated';
import { FOCUS_RING } from './figureStyles';
import { PlaybackIcon } from './PlaybackIcon';
import { useClip } from './useClip';

// The window frame around a clip rounds and clips the corners, so the box needs no radius.
const BOX = 'relative grid aspect-2/1 place-items-center overflow-clip bg-wash';
const VIDEO = 'h-full w-full object-cover';
const BUTTON = [
  'absolute right-[12px] bottom-[12px] z-6 grid size-[44px] place-items-center',
  'cursor-pointer rounded-[50%] border-[1.5px] border-line-strong bg-surface text-ink',
  FOCUS_RING,
].join(' ');

export interface ClipProps {
  src: string;
  poster: string;
  /** A sharper poster to swap in once it has loaded. */
  posterSwap?: string;
  /** What the recording shows, for people who cannot see it. */
  label: string;
  loop?: boolean;
  onEnded?: () => void;
  /** Raise this number to start the clip from the top, after loading a new `src` if it changed. */
  playRequest?: number;
}

/**
 * A silent clip with a play and pause button. `useClip` decides when it plays.
 * A clip that fails to load keeps its poster and drops the button.
 */
export function Clip({
  src,
  poster,
  posterSwap,
  label,
  loop = false,
  onEnded,
  playRequest = 0,
}: ClipProps): ReactElement {
  const hydrated = useHydrated();
  const { videoRef, playing, failed, shownPoster, toggle } = useClip({
    src,
    poster,
    posterSwap,
    onEnded,
    playRequest,
  });

  return (
    <div className={BOX}>
      <video
        ref={videoRef}
        className={VIDEO}
        muted
        playsInline
        loop={loop}
        preload="metadata"
        poster={shownPoster}
        aria-label={label}
      >
        <source src={src} type="video/mp4" />
      </video>
      {hydrated && !failed ? (
        <button
          type="button"
          className={BUTTON}
          aria-label={playing ? 'Pause video' : 'Play video'}
          onClick={toggle}
        >
          <PlaybackIcon playing={playing} />
        </button>
      ) : null}
    </div>
  );
}
