import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import type { Page, Request, Route } from '@playwright/test';
import { fillForm, ok, send, stubContact } from '../contactStub';
import { expect, test } from '../fixtures';
import { IDLE_TIMEOUT_PAST_MS, SDK_MARKER, watchForSdk } from '../watchForSdk';

/** The properties these specs read. The SDK sends more, and each is checked by value. */
interface CapturedProperties {
  $set?: object;
  $current_url?: unknown;
  token?: unknown;
  distinct_id?: unknown;
  project?: unknown;
  location?: unknown;
  traffic_type?: unknown;
}

interface CapturedEvent {
  event: string;
  properties: CapturedProperties;
}

/** The SDK posts JSON, gzipped or form-encoded depending on version and path. */
function decode(request: Request): CapturedEvent[] {
  const raw = request.postDataBuffer();
  if (!raw) return [];
  let text = (raw.at(0) === 0x1f && raw.at(1) === 0x8b ? gunzipSync(raw) : raw).toString('utf8');
  if (text.startsWith('data=')) {
    text = Buffer.from(decodeURIComponent(text.slice(5)), 'base64').toString('utf8');
  }
  const parsed: unknown = JSON.parse(text);
  const list: unknown[] = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object' && 'batch' in parsed && Array.isArray(parsed.batch)
      ? parsed.batch
      : [parsed];
  return list.filter(
    (item): item is CapturedEvent =>
      typeof item === 'object' && item !== null && 'event' in item && 'properties' in item,
  );
}

/**
 * The project settings the ingest host would answer with. It asks for more than the site
 * wants, request bodies and headers, so a test shows the site's own refusal holds.
 */
const REMOTE_CONFIG = {
  sessionRecording: {
    endpoint: '/s/',
    consoleLogRecordingEnabled: true,
    networkPayloadCapture: { recordBody: true, recordHeaders: true, capturePerformance: true },
  },
  heatmaps: true,
  captureDeadClicks: true,
  autocaptureExceptions: true,
  capturePerformance: { web_vitals: true, network_timing: true },
  hasFeatureFlags: false,
};

/** Answers every PostHog host, records what the page sends, and sends nothing onward. */
async function interceptPostHog(page: Page, { automated = false } = {}) {
  // Playwright drives the browser, so it reports navigator.webdriver and a HeadlessChrome
  // brand. The site labels that `ai`. Tests that are not about the label present as an
  // ordinary visitor, so they check what a real person's visit sends.
  if (!automated) {
    await page.addInitScript(() => {
      Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false });
      Object.defineProperty(Navigator.prototype, 'userAgentData', { get: () => undefined });
    });
  }
  const events: CapturedEvent[] = [];
  const hosts: string[] = [];
  await page.route('**/*.posthog.com/**', async (route) => {
    const request = route.request();
    const { host, pathname } = new URL(request.url());
    hosts.push(host);
    if (request.method() === 'POST') events.push(...decode(request));
    if (pathname === '/array/phc_testtoken/config') {
      // The SDK reads this one across origins, so the browser wants the CORS header.
      await route.fulfill({
        status: 200,
        headers: { 'access-control-allow-origin': '*' },
        json: REMOTE_CONFIG,
      });
    } else if (pathname.startsWith('/static/')) {
      // The recorder and the other extensions, served from the installed package.
      const name = pathname.split('/').pop() ?? '';
      let body = await readFile(`node_modules/posthog-js/dist/${name}`, 'utf8');
      if (name === 'lazy-recorder.js') {
        // The recorder never captures requests on localhost. Lift that, so the tests see
        // what the live site would send. An SDK upgrade that moves the check fails here.
        const localhostCheck = '||this._forceAllowLocalhostNetworkCapture)';
        expect(body).toContain(localhostCheck);
        body = body.replace(localhostCheck, '||!0)');
      }
      await route.fulfill({ status: 200, contentType: 'text/javascript', body });
    } else if (pathname.endsWith('.js')) {
      // No script version of the config, so the SDK falls back to the JSON one.
      await route.fulfill({ status: 200, contentType: 'text/javascript', body: '' });
    } else {
      await route.fulfill({ status: 200, json: { status: 1 } });
    }
  });
  return { events, hosts };
}

const named = (events: CapturedEvent[], name: string) => events.filter((e) => e.event === name);
/**
 * The SDK marks a localhost visitor as an internal user with a bare $set event.
 * It only happens on localhost, and it carries no page data. Everything else is ours.
 */
const ours = (events: CapturedEvent[]) =>
  events.filter(
    (e) =>
      !(
        e.event === '$set' &&
        Object.keys(e.properties.$set ?? {}).join() === '$internal_or_test_user'
      ),
  );
const pageviewUrls = (events: CapturedEvent[]) =>
  named(events, '$pageview').map((e) => e.properties.$current_url);

/** Everything the page sent, with the recorder's gzipped fields opened back into text. */
function readable<T>(value: T): string {
  if (typeof value === 'string') {
    if (!value.startsWith('\x1f\x8b')) return value;
    return readable(JSON.parse(gunzipSync(Buffer.from(value, 'latin1')).toString('utf8')));
  }
  if (typeof value !== 'object' || value === null) return String(value);
  return Object.values(value).map(readable).join('\n');
}

/** The recorder holds its first chunk until something happens on the page, so scroll. */
async function recordingStarts(page: Page, events: CapturedEvent[]) {
  await expect
    .poll(
      async () => {
        await page.mouse.wheel(0, 100);
        return named(events, '$snapshot').length;
      },
      { timeout: 20_000 },
    )
    .toBeGreaterThan(0);
}

/** The automatic events the site asks for. Anything else is a setting that slipped on. */
const AUTOMATIC = [
  '$pageview',
  '$pageleave',
  '$snapshot',
  '$web_vitals',
  '$$heatmap',
  '$dead_click',
  '$rageclick',
  '$exception',
];

test.describe('analytics with a token', () => {
  test('records a pageview for the first load', async ({ page, baseURL }) => {
    const { events } = await interceptPostHog(page);
    const sdkScripts = watchForSdk(page);

    await page.goto('/');

    await expect.poll(() => pageviewUrls(events), { timeout: 15_000 }).toEqual([`${baseURL}/`]);
    const [pageview] = named(events, '$pageview');
    expect(pageview?.properties.token).toBe('phc_testtoken');
    // The SDK arrived as its own script after the page, not inside the main bundle.
    // Its extensions come from the PostHog host afterwards.
    expect(sdkScripts.filter((url) => url.startsWith(`${baseURL}/`))).toHaveLength(1);
  });

  test('stores nothing on the visitor device', async ({ page, context }) => {
    const { events } = await interceptPostHog(page);

    await page.goto('/');
    // Wait for the recorder too: it is the part most likely to write to storage.
    await recordingStarts(page, events);

    expect(await context.cookies()).toEqual([]);
    const stored = await page.evaluate(() => ({
      local: Object.keys(localStorage).filter((key) => key.startsWith('ph_')),
      session: Object.keys(sessionStorage).filter((key) => key.startsWith('ph_')),
    }));
    expect(stored).toEqual({ local: [], session: [] });
  });

  test('sends only the named events and pageviews', async ({ page }) => {
    const { events } = await interceptPostHog(page);
    await page.goto('/');
    await page
      .getByRole('link', { name: /^Read the write-up/ })
      .first()
      .click();
    await expect.poll(() => named(events, '$pageview').length, { timeout: 15_000 }).toBe(2);

    const sent = ours(events).map((e) => e.event);
    expect(sent.filter((name) => !name.startsWith('$'))).toEqual(['project_opened']);
    expect(sent.filter((name) => name.startsWith('$') && !AUTOMATIC.includes(name))).toEqual([]);
  });

  test('records the session without anything typed into the contact form', async ({ page }) => {
    const { events } = await interceptPostHog(page);
    await stubContact(page, ok);
    await page.goto('/contact');
    await recordingStarts(page, events);

    await fillForm(page);
    await send(page).click();
    const thanks = page.getByText(/^Thanks for writing/);
    await expect(thanks).toContainText('ada@example.com');
    // A click that does nothing reports the element it landed on, text included.
    await thanks.click({ position: { x: 5, y: 5 } });
    await thanks.getByText('ada@example.com').click();

    // The confirmation reaching the recording shows it covers the moment after sending.
    const recording = () => readable(named(events, '$snapshot').map((e) => e.properties));
    await expect.poll(recording, { timeout: 15_000 }).toContain('Thanks for writing');
    await expect
      .poll(() => named(events, '$dead_click').length, { timeout: 15_000 })
      .toBeGreaterThan(0);
    // Leaving flushes whatever is still buffered.
    await page.goto('about:blank');

    const everything = readable(events);
    for (const typed of ['Ada Lovelace', 'ada@example.com', 'Hello there.']) {
      expect(everything, `"${typed}" must stay in the browser`).not.toContain(typed);
    }
  });

  test('records a pageview and a project open for a client-side navigation', async ({
    page,
    baseURL,
  }) => {
    const { events } = await interceptPostHog(page);
    await page.goto('/');
    await expect.poll(() => pageviewUrls(events), { timeout: 15_000 }).toEqual([`${baseURL}/`]);

    const link = page.getByRole('link', { name: /^Read the write-up/ }).first();
    const href = await link.getAttribute('href');
    expect(href).toMatch(/^\/projects\//);
    await link.click();
    await page.waitForURL(`**${href}`);

    await expect
      .poll(() => pageviewUrls(events), { timeout: 15_000 })
      .toEqual([`${baseURL}/`, `${baseURL}${href}`]);
    const slug = (href ?? '').split('/').pop();
    await expect
      .poll(() => named(events, 'project_opened').map((e) => e.properties.project))
      .toEqual([slug]);
    // One load: the navigation stayed inside the app, so the SDK kept its identity.
    const ids = new Set(events.map((e) => e.properties.distinct_id));
    expect(ids.size).toBe(1);
  });

  test('records the experience page when its write-up link is clicked', async ({
    page,
    baseURL,
  }) => {
    const { events } = await interceptPostHog(page);
    await page.goto('/');
    await expect.poll(() => pageviewUrls(events), { timeout: 15_000 }).toEqual([`${baseURL}/`]);

    await page.locator('a[href="/experience/ncr-voyix-docs"]').first().click();
    await page.waitForURL('**/experience/ncr-voyix-docs');

    await expect
      .poll(() => pageviewUrls(events), { timeout: 15_000 })
      .toEqual([`${baseURL}/`, `${baseURL}/experience/ncr-voyix-docs`]);
    await expect
      .poll(() => named(events, 'project_opened').map((e) => e.properties.project))
      .toEqual(['ncr-voyix-docs']);
  });

  test('counts an old /projects link to an experience page once, at the page it lands on', async ({
    page,
    baseURL,
  }) => {
    const { events } = await interceptPostHog(page);

    await page.goto('/projects/ncr-voyix-docs');

    await expect
      .poll(() => pageviewUrls(events), { timeout: 15_000 })
      .toEqual([`${baseURL}/experience/ncr-voyix-docs`]);
  });

  test('records which resume link was clicked', async ({ page }) => {
    const { events } = await interceptPostHog(page);
    await page.goto('/');
    const link = page.getByRole('link', { name: /^View resume/ }).first();
    // The link leaves the page for the PDF or the explanation page. Stay put.
    await link.evaluate((el) => el.addEventListener('click', (e) => e.preventDefault()));

    await link.click();

    await expect
      .poll(() => named(events, 'resume_clicked').map((e) => e.properties.location), {
        timeout: 15_000,
      })
      .toEqual(['about']);
  });

  // The opt-out tests below run the clock forward and find no SDK. This shows the same
  // steps do load it when nothing opts out, so an empty list there means something.
  test('loads the SDK once a faked clock passes the idle timeout', async ({ page, baseURL }) => {
    await interceptPostHog(page);
    const sdkScripts = watchForSdk(page);

    await page.clock.install();
    await page.goto('/');
    await page.clock.runFor(IDLE_TIMEOUT_PAST_MS);
    await page.waitForLoadState('networkidle');

    // Once loaded, the SDK pulls its own extensions from PostHog. Count the site's bundle.
    expect(sdkScripts.filter((url) => url.startsWith(`${baseURL}/`))).toHaveLength(1);
  });

  test('sends nothing when Do Not Track is on', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'doNotTrack', { value: '1' });
    });
    const { events, hosts } = await interceptPostHog(page);
    const sdkScripts = watchForSdk(page);

    await page.clock.install();
    await page.goto('/');
    // Past the 4 second idle timeout in src/lib/analytics.ts, so the SDK would have loaded.
    await page.clock.runFor(IDLE_TIMEOUT_PAST_MS);
    // A script the idle callback asked for would be in flight now. Wait for it to land.
    await page.waitForLoadState('networkidle');

    expect(events).toEqual([]);
    expect(hosts).toEqual([]);
    expect(sdkScripts).toEqual([]);
    await expect(page.locator('head link[rel="preconnect"]')).toHaveCount(0);
  });

  test('sends nothing when Global Privacy Control is on', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'globalPrivacyControl', { value: true });
    });
    const { events, hosts } = await interceptPostHog(page);
    const sdkScripts = watchForSdk(page);

    await page.clock.install();
    await page.goto('/');
    // Past the 4 second idle timeout in src/lib/analytics.ts, so the SDK would have loaded.
    await page.clock.runFor(IDLE_TIMEOUT_PAST_MS);
    // A script the idle callback asked for would be in flight now. Wait for it to land.
    await page.waitForLoadState('networkidle');

    expect(events).toEqual([]);
    expect(hosts).toEqual([]);
    expect(sdkScripts).toEqual([]);
    await expect(page.locator('head link[rel="preconnect"]')).toHaveCount(0);
  });

  test('hints the ingest connection from script, never in the server HTML', async ({
    page,
    request,
  }) => {
    const html = await (await request.get('/')).text();
    expect(html).not.toMatch(/rel="preconnect"/i);

    await interceptPostHog(page);
    await page.goto('/');
    await expect(
      page.locator('head link[rel="preconnect"][href="https://us.i.posthog.com"]'),
    ).toHaveCount(1);
  });

  test('server HTML carries no PostHog script', async ({ request }) => {
    const html = await (await request.get('/')).text();
    expect(html).not.toMatch(/<script[^>]+posthog/i);
  });
});

test.describe('traffic type', () => {
  // Recording chunks carry no registered properties, so they hold no label.
  const trafficTypes = (events: CapturedEvent[]) => [
    ...new Set(
      ours(events)
        .filter((e) => e.event !== '$snapshot')
        .map((e) => e.properties.traffic_type),
    ),
  ];

  test('labels an ordinary visit as a visitor', async ({ page }) => {
    const { events } = await interceptPostHog(page);
    await page.goto('/');
    await expect.poll(() => pageviewUrls(events), { timeout: 15_000 }).toHaveLength(1);
    expect(trafficTypes(events)).toEqual(['visitor']);
  });

  test('labels an automated browser as ai and still sends its events', async ({ page }) => {
    const { events } = await interceptPostHog(page, { automated: true });
    await page.goto('/');
    await expect.poll(() => pageviewUrls(events), { timeout: 15_000 }).toHaveLength(1);
    expect(trafficTypes(events)).toEqual(['ai']);
  });

  test('labels the browser marked with ?owner=1 as owner, and ?owner=0 clears it', async ({
    page,
  }) => {
    const { events } = await interceptPostHog(page);
    await page.goto('/?owner=1');
    await expect.poll(() => pageviewUrls(events), { timeout: 15_000 }).toHaveLength(1);
    expect(trafficTypes(events)).toEqual(['owner']);

    // The mark outlives the URL: the next visit needs no query.
    events.length = 0;
    await page.goto('/');
    await expect.poll(() => pageviewUrls(events), { timeout: 15_000 }).toHaveLength(1);
    expect(trafficTypes(events)).toEqual(['owner']);

    events.length = 0;
    await page.goto('/?owner=0');
    await expect.poll(() => pageviewUrls(events), { timeout: 15_000 }).toHaveLength(1);
    expect(trafficTypes(events)).toEqual(['visitor']);
  });
});

test.describe('analytics the visitor blocks', () => {
  /** Answers every PostHog host with `handle` and lists what it answered. */
  async function blockPostHog(page: Page, handle: (route: Route) => Promise<void>) {
    const blocked: string[] = [];
    await page.route('**/*.posthog.com/**', async (route) => {
      blocked.push(route.request().url());
      await handle(route);
    });
    return blocked;
  }

  // Each returns the requests it stopped, so a test can tell a block the page survived from
  // one that never happened. None of these may reach the visitor.
  const BLOCKS = {
    'a blocker cancels every PostHog request': (page: Page) =>
      blockPostHog(page, (route) => route.abort('blockedbyclient')),
    // Scripts load without CORS, so only the fetch and XHR calls are refused here. Playwright
    // adds a matching CORS header to any answer that has none, so this names another origin.
    'PostHog answers without allowing this origin': (page: Page) =>
      blockPostHog(page, (route) =>
        route.request().resourceType() === 'script'
          ? route.fulfill({ status: 200, contentType: 'text/javascript', body: '' })
          : route.fulfill({
              status: 200,
              contentType: 'application/json',
              headers: { 'access-control-allow-origin': 'https://other.example' },
              body: '{"status":1}',
            }),
      ),
    // The SDK is served from this site, so a blocker that knows its content stops the download.
    'a blocker cancels the SDK download': async (page: Page) => {
      const blocked: string[] = [];
      await page.route('**/assets/*.js', async (route) => {
        const response = await route.fetch();
        if (!(await response.text()).includes(SDK_MARKER)) return route.fulfill({ response });
        blocked.push(route.request().url());
        return route.abort('blockedbyclient');
      });
      return blocked;
    },
  };

  for (const [name, block] of Object.entries(BLOCKS)) {
    test(`the page keeps working when ${name}`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      const blocked = await block(page);

      await page.goto('/');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      // The SDK starts and fails within this wait.
      await page.waitForTimeout(IDLE_TIMEOUT_PAST_MS);
      expect(blocked, 'requests the block stopped').not.toEqual([]);

      const link = page.getByRole('link', { name: /^Read the write-up/ }).first();
      const href = await link.getAttribute('href');
      expect(href).toMatch(/^\/./);
      await link.click();
      await expect(page).toHaveURL(href ?? '');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

      expect(errors).toEqual([]);
    });
  }
});
