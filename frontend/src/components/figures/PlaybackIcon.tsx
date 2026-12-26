import type { ReactElement } from 'react';

/** Shows what pressing the button does: pause while playing, play while paused. */
export function PlaybackIcon({ playing }: { playing: boolean }): ReactElement {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      {playing ? (
        <>
          <rect x="4" y="3" width="3.5" height="12" rx="1" fill="currentColor" />
          <rect x="10.5" y="3" width="3.5" height="12" rx="1" fill="currentColor" />
        </>
      ) : (
        <path
          d="M5 3.2v11.6a.8.8 0 0 0 1.2.7l9-5.8a.8.8 0 0 0 0-1.4l-9-5.8A.8.8 0 0 0 5 3.2z"
          fill="currentColor"
        />
      )}
    </svg>
  );
}
