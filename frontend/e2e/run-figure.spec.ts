import AxeBuilder from '@axe-core/playwright';
import type { Locator, Page } from '@playwright/test';
import { expect, sidewaysOverflow, test, VIEWPORTS } from './fixtures';

const URL = '/projects/clipper';
const STEP_COUNT = 12;

const figure = (page: Page): Locator => page.getByRole('figure', { name: 'Architecture' });
const narration = (page: Page): Locator => page.locator('[data-narration]');

/** How far the middle of the dot is from the middle of the current station, in px. */
function dotOffset(page: Page): Promise<number> {
  return figure(page).evaluate((root) => {
    const station = root.querySelector('[aria-current="step"] [data-station]');
    const dot = root.querySelector('[data-dot]');
    if (!station || !dot) return Infinity;
    const [a, b] = [station.getBoundingClientRect(), dot.getBoundingClientRect()];
    return Math.hypot(
      a.x + a.width / 2 - b.x - b.width / 2,
      a.y + a.height / 2 - b.y - b.height / 2,
    );
  });
}

test.describe('the Clipper run without JavaScript', () => {
  test.use({ javaScriptEnabled: false, viewport: VIEWPORTS.phone });

  test('shows every step with its description, and no control that would do nothing', async ({
    page,
  }) => {
    await page.goto(URL);
    const steps = figure(page).getByRole('listitem');
    await expect(steps).toHaveCount(STEP_COUNT);
    for (const step of await steps.all()) {
      await expect(step.locator('div > p')).toHaveCount(2);
      await expect(step.locator('div > p').last()).toBeVisible();
    }
    await expect(figure(page).getByText('Text version.')).toBeVisible();
    await expect(figure(page).getByRole('button')).toHaveCount(0);
  });
});

for (const [name, viewport] of Object.entries(VIEWPORTS)) {
  test.describe(`the Clipper run, ${name}`, () => {
    test.use({ viewport });

    test('plays on screen, stops off screen, and stays paused when asked', async ({ page }) => {
      await page.goto(URL);
      await figure(page).scrollIntoViewIfNeeded();
      await expect(narration(page)).toContainText('Step 2 of 12.', { timeout: 8000 });
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await expect(figure(page)).not.toBeInViewport();
      const left = await narration(page).textContent();
      // Longer than one step, to show that nothing moves.
      await page.waitForTimeout(4000);
      await expect(narration(page)).toHaveText(left ?? '');
      await figure(page).scrollIntoViewIfNeeded();
      await expect(narration(page)).not.toHaveText(left ?? '', { timeout: 8000 });
      await page.getByRole('button', { name: 'Pause animation' }).click();
      const paused = await narration(page).textContent();
      await page.waitForTimeout(4000);
      await expect(narration(page)).toHaveText(paused ?? '');
      await expect.poll(() => dotOffset(page)).toBeLessThan(1);
    });

    test('keeps the dot on its station when a step above it opens', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(URL);
      await page.getByRole('button', { name: 'Play animation' }).click();
      await expect(narration(page)).toContainText('Step 2 of 12.', { timeout: 8000 });
      await page.getByRole('button', { name: 'Pause animation' }).click();
      await page.getByRole('button', { name: 'Start the run' }).click();
      await expect(page.getByText('Nobody has to press a button.')).toBeVisible();
      await expect.poll(() => dotOffset(page)).toBeLessThan(1);
    });

    test('has no axe violations with a route picked and steps open, in both themes', async ({
      page,
    }) => {
      for (const colorScheme of ['light', 'dark'] as const) {
        // Loaded in its theme, so axe never reads a color partway through the theme fade.
        await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
        await page.goto(URL);
        await page.getByRole('button', { name: 'My queue' }).click();
        await page.getByRole('button', { name: 'Search Twitch' }).click();
        await page.evaluate(() =>
          Promise.all(document.getAnimations().map((animation) => animation.finished)),
        );
        const { violations } = await new AxeBuilder({ page }).include('figure').analyze();
        expect(violations.map((v) => `${colorScheme} ${v.id}`)).toEqual([]);
      }
    });
  });
}

test.describe('the Clipper run at 320px', () => {
  test.use({ viewport: { width: 320, height: 640 }, reducedMotion: 'reduce' });

  test('fits the width with every step open, and every control is at least 44px tall', async ({
    page,
  }) => {
    await page.goto(URL);
    const buttons = figure(page).getByRole('button');
    await expect(buttons).toHaveCount(STEP_COUNT + 4);
    for (const button of await figure(page).locator('button[aria-expanded]').all()) {
      await button.click();
    }
    for (const button of await buttons.all()) {
      const box = await button.boundingBox();
      expect(box?.height, await button.textContent().then(String)).toBeGreaterThanOrEqual(44);
      expect(box?.width).toBeGreaterThanOrEqual(44);
    }
    expect(await sidewaysOverflow(page)).toBe(0);
  });

  test('ends the line at the last step', async ({ page }) => {
    await page.goto(URL);
    const below = await figure(page).evaluate((root) => {
      const last = root.querySelector('[data-station="save"]');
      const text = last?.closest('li')?.querySelector('p');
      if (!last || !text) return ['no last step'];
      const x = last.getBoundingClientRect().left + 11;
      const y = text.getBoundingClientRect().bottom - 2;
      return [...root.querySelectorAll('span[class*="bg-line-strong"]')]
        .map((line) => line.getBoundingClientRect())
        .filter((box) => box.left <= x && box.right >= x && box.top <= y && box.bottom >= y)
        .map((box) => `line from ${box.top} to ${box.bottom}, past ${y}`);
    });
    expect(below).toEqual([]);
  });

  test('never hides a focused step behind the bars at the top', async ({ page }) => {
    await page.goto(URL);
    const steps = figure(page).locator('button[aria-expanded]');
    await expect(steps).toHaveCount(STEP_COUNT);
    await steps.last().focus();
    for (let i = 0; i < STEP_COUNT - 1; i += 1) {
      await page.keyboard.press('Shift+Tab');
      const covered = await page.evaluate(() => {
        const el = document.activeElement;
        if (!el) return 'nothing focused';
        const box = el.getBoundingClientRect();
        const top = document.elementFromPoint(box.left + 20, box.top + 4);
        return top && el.contains(top) ? null : `${el.textContent} at ${box.top}`;
      });
      expect(covered).toBeNull();
    }
  });
});
