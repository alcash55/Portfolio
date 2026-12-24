import type { Route } from '@playwright/test';
import { expect, test, VIEWPORTS } from './fixtures';

// A Render free-tier cold start answers 502, drops the connection, hangs, or sends a
// non-JSON error page. Whatever it does, the page keeps its fallbacks and throws nothing.
const SLOW_MS = 6_000;

const FAILURES: Record<string, (route: Route) => Promise<void>> = {
  'answers 502': (route) =>
    route.fulfill({ status: 502, contentType: 'text/plain', body: 'Bad Gateway' }),
  'is offline': (route) => route.abort('connectionrefused'),
  'sends malformed JSON': (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: '{"weeks":[' }),
  'answers too slowly': async (route) => {
    await new Promise((resolve) => setTimeout(resolve, SLOW_MS));
    // The ci-actions request is aborted by then. A late 200 with no weeks fails the graph too.
    await route.fulfill({ status: 200, json: {} }).catch(() => undefined);
  },
};

test.describe('the API is down', () => {
  test.use({ viewport: VIEWPORTS.desktop });

  for (const [name, fail] of Object.entries(FAILURES)) {
    test(`the page keeps its fallbacks when the API ${name}`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.route('**/api/v1/contributions', fail);
      await page.route('**/api/v1/ci-actions', fail);

      await page.goto('/');

      await expect(page.getByText('GitHub activity did not load.')).toBeVisible({
        timeout: 15_000,
      });
      await expect(
        page
          .locator('#ac-composite-actions')
          .getByRole('list', { name: 'The ten actions in the repo, each passing' }),
      ).toBeAttached();
      expect(errors).toEqual([]);
    });
  }
});
