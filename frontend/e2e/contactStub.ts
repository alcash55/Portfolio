import { expect, type Locator, type Page, type Route } from '@playwright/test';

const CONTACT_URL = '**/api/v1/contact';
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'content-type',
  'access-control-allow-methods': 'POST, OPTIONS',
};

export type Posted = { name: string; email: string; message: string; website: string };

function isPosted<T>(value: T): value is T & Posted {
  return (
    typeof value === 'object' &&
    value !== null &&
    'name' in value &&
    typeof value.name === 'string' &&
    'email' in value &&
    typeof value.email === 'string' &&
    'message' in value &&
    typeof value.message === 'string' &&
    'website' in value &&
    typeof value.website === 'string'
  );
}

/**
 * Answers the contact POST here, so no test reaches the real API. The fixture
 * already fails the test if any request leaves the app for another origin.
 */
export async function stubContact(
  page: Page,
  respond: (route: Route, body: Posted) => Promise<void>,
): Promise<Posted[]> {
  const posted: Posted[] = [];
  await page.route(CONTACT_URL, async (route) => {
    const request = route.request();
    if (request.method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: CORS });
      return;
    }
    const body: unknown = request.postDataJSON();
    if (!isPosted(body)) throw new Error('The contact POST body is not a message');
    posted.push(body);
    await respond(route, body);
  });
  return posted;
}

export function ok(route: Route): Promise<void> {
  return route.fulfill({ status: 200, headers: CORS, json: { status: 'ok' } });
}
export function fail(status: number): (route: Route) => Promise<void> {
  return (route) => route.fulfill({ status, headers: CORS, json: { error: 'x' } });
}

export function send(page: Page): Locator {
  return page.getByRole('button', { name: /^(Send message|Try again)$/ });
}

/**
 * A reply that waits until the test releases it. With `page.clock` installed, the test
 * moves the page's clock past the slow hint instead of sleeping through it.
 */
export function heldReply(): { respond: (route: Route) => Promise<void>; release: () => void } {
  let release = () => {};
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  const respond = async (route: Route) => {
    await released;
    await ok(route);
  };
  return { respond, release: () => release() };
}

/** Past the form's 4 second slow hint, which src/components/contact/useContactForm.ts sets. */
export const PAST_SLOW_HINT_MS = 4_100;

/**
 * The server HTML ships Send disabled and the fields read-only. Send turns on once
 * React owns the form, so waiting for it is the observable hydration signal.
 */
export async function formReady(page: Page): Promise<void> {
  await expect(send(page)).toBeEnabled();
}

export async function fillForm(page: Page): Promise<void> {
  await formReady(page);
  await page.getByRole('textbox', { name: /^Name/ }).fill('Ada Lovelace');
  await page.getByRole('textbox', { name: /^Email/ }).fill('ada@example.com');
  await page.getByRole('textbox', { name: /^Message/ }).fill('Hello there.');
}
