import { useCallback } from 'react';

/** Mount-time focus. Stable identity, so a re-render never pulls focus back. */
export function useFocusOnMount(): (el: HTMLElement | null) => void {
  return useCallback((el: HTMLElement | null) => {
    el?.focus();
  }, []);
}
