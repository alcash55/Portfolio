import { expect, test } from './fixtures';
import { IDLE_TIMEOUT_PAST_MS, watchForSdk } from './watchForSdk';

// The default build has no PostHog token. The fixtures already fail any request that
// leaves 127.0.0.1, so these assert the finer points of the disabled path.
test.describe('analytics without a token', () => {
  test('opens no connection to an ingest host and loads no SDK', async ({ page }) => {
    const sdkScripts = watchForSdk(page);
    const urls: string[] = [];
    page.on('request', (request) => urls.push(request.url()));

    await page.clock.install();
    await page.goto('/');
    // Past the 4 second idle timeout in src/lib/analytics.ts, so the SDK would have loaded.
    await page.clock.runFor(IDLE_TIMEOUT_PAST_MS);
    // A script the idle callback asked for would be in flight now. Wait for it to land.
    await page.waitForLoadState('networkidle');

    expect(urls.filter((url) => /posthog/i.test(url))).toEqual([]);
    expect(sdkScripts).toEqual([]);
    await expect(page.locator('head link[rel="preconnect"]')).toHaveCount(0);
  });
});
