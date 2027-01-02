import type { Page } from '@playwright/test';

/** A string only the PostHog SDK holds. The SDK is a hashed chunk with no recognizable name. */
export const SDK_MARKER = '__PosthogExtensions__';

/** Lists the scripts the page downloads that contain the PostHog SDK. */
export function watchForSdk(page: Page): string[] {
  const hits: string[] = [];
  page.on('response', async (response) => {
    if (response.request().resourceType() !== 'script') return;
    try {
      if ((await response.text()).includes(SDK_MARKER)) hits.push(response.url());
    } catch {
      // A script that was canceled mid-flight has no body to read.
      return;
    }
  });
  return hits;
}

/** Past the 4 second requestIdleCallback timeout that src/lib/analytics.ts loads the SDK behind. */
export const IDLE_TIMEOUT_PAST_MS = 6_000;
