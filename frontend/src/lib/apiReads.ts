import type { UseQueryOptions } from '@tanstack/react-query';

/** One cache entry per read of the Go API. */
export const API_KEYS = {
  ciActions: ['api', 'ci-actions'],
  contributions: ['api', 'contributions'],
} as const;

/**
 * A browser-side read of the Go API as a query. `load` is a fetch function from `lib/` that
 * parses at its boundary and answers `null` on any failure, so a query that completes holds
 * either typed data or the fact that the API had nothing.
 *
 * Render's free API sleeps and takes tens of seconds to wake, so every default that would
 * ask more often is off on purpose:
 * - `retry: false`. A failed read already waited out its own timeout, and a retry would
 *   make the visitor wait that long again.
 * - `refetchOnWindowFocus` and `refetchOnReconnect` are off. The page shows static content
 *   that these answers only refine, so a tab switch is no reason to wake a sleeping API.
 * - `networkMode: 'always'`. The default pauses a query while the browser reports offline,
 *   which would leave the graph on "Loading" forever. A plain fetch fails and the page moves
 *   on to its failed state, and so does this.
 * - `staleTime` is forever for an answer, so mounting the page again asks nothing. It is zero
 *   for `null`, so the next mount asks once more, when the API may have woken.
 * - `gcTime` is forever too. The default drops an unused answer after five minutes, so a
 *   visitor who read a write-up for longer would ask again on the way back.
 *
 * Nothing here runs on the server. A server render never starts a query, which keeps the
 * first byte of every page off the cold-start wait.
 */
export function apiRead<T>(
  key: readonly unknown[],
  load: () => Promise<T | null>,
): UseQueryOptions<T | null> {
  return {
    queryKey: key,
    queryFn: load,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    networkMode: 'always',
    staleTime: (query) => (query.state.data == null ? 0 : Infinity),
    gcTime: Infinity,
  };
}
