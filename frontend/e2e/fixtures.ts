import { test as base, expect, type Page } from '@playwright/test';
import { CHECK_ROWS } from '../src/content/checks';

/**
 * Nothing in this suite may reach a real API. Any request to the Go API or
 * another origin is answered here, so a running local backend cannot make a
 * test pass that would fail in CI.
 */
// The real API sends 53 weeks. The graph shows the last 26, and a short list would stretch it.
export const CONTRIBUTIONS = {
  weeks: Array.from({ length: 53 }, (_, i) => ({
    start: new Date(Date.UTC(2025, 10, 23) + i * 7 * 86_400_000).toISOString().slice(0, 10),
    days: [0, 1, 3, 6, 12, 30, 2].map((n) => (n * (i % 4)) % 40),
  })),
  stale: false,
};

async function stubNetwork(page: Page, requests: string[]) {
  await page.route(
    (url) => url.hostname !== '127.0.0.1',
    (route) => {
      requests.push(route.request().url());
      return route.fulfill({ status: 503, body: 'blocked by test' });
    },
  );
  // An API call with no stub of its own is a stray too. Answering it with an empty 200
  // would let a page pass on a body the real API never sends.
  await page.route('**/api/**', (route) => {
    requests.push(route.request().url());
    return route.fulfill({ status: 503, body: 'no stub for this API call' });
  });
  // Registered after the catch-all, so each wins for its path. A spec that needs another
  // answer registers its own route, which wins over these.
  await page.route('**/api/v1/contributions', (route) =>
    route.fulfill({ status: 200, json: CONTRIBUTIONS }),
  );
  // The repo's actions as the figure already lists them, so a spec that is not about the
  // figure sees the same rows whether the answer lands or not.
  await page.route('**/api/v1/ci-actions', (route) =>
    route.fulfill({
      status: 200,
      json: {
        actions: CHECK_ROWS.map((row) => ({ name: row.name, description: '' })),
        treeSha: 'fixture',
        stale: false,
      },
    }),
  );
}

export const test = base.extend<{ strayRequests: string[] }>({
  strayRequests: [
    async ({ page }, use) => {
      const requests: string[] = [];
      await stubNetwork(page, requests);
      await use(requests);
      expect(requests, 'requests that left the app').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

/**
 * Resolves after the page has drawn two more frames. Effects, observer callbacks and focus
 * moves queued by the last action have run by then, so a check for something that must not
 * happen is not just early.
 */
export async function nextFrames(page: Page): Promise<void> {
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
}

/**
 * How many px the page scrolls sideways. Measured against the body, not
 * `documentElement.clientWidth`: with `scrollbar-gutter: stable` that width includes the
 * reserved gutter, so it hides an overflow of up to 15px.
 */
export async function sidewaysOverflow(page: Page): Promise<number> {
  return page.evaluate(
    () => document.documentElement.scrollWidth - document.body.getBoundingClientRect().width,
  );
}

/** Resolves once the page's scroll position has held still for ten frames in a row. */
export async function scrollSettled(page: Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        let last = window.scrollY;
        let still = 0;
        const tick = () => {
          still = window.scrollY === last ? still + 1 : 0;
          last = window.scrollY;
          if (still >= 10) resolve();
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }),
  );
}

export const VIEWPORTS = {
  phone: { width: 390, height: 844 },
  desktop: { width: 1366, height: 800 },
} as const;
