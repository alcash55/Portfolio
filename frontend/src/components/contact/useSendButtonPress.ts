import { useRef } from 'react';

interface SendButtonPress {
  readonly isPressing: () => boolean;
  readonly handlers: {
    readonly onPointerDown: () => void;
    readonly onPointerUp: () => void;
    readonly onPointerLeave: () => void;
  };
}

/** Tracks whether the pointer is down on Send, so blur validation can wait for the release. */
export function useSendButtonPress(): SendButtonPress {
  const pressing = useRef(false);
  return {
    isPressing: () => pressing.current,
    handlers: {
      onPointerDown: () => {
        pressing.current = true;
      },
      onPointerUp: () => {
        pressing.current = false;
      },
      onPointerLeave: () => {
        pressing.current = false;
      },
    },
  };
}
