import { useEffect, useState } from 'react';

// Shown after this long without a reply, so a cold API host reads as slow, not broken.
const SLOW_HINT_MS = 4000;

/** True once a send has run longer than the slow threshold. */
export function useSlowHint(sending: boolean): boolean {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!sending) return;
    const timer = setTimeout(() => setSlow(true), SLOW_HINT_MS);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [sending]);
  return slow;
}
