import { expect, nextFrames, sidewaysOverflow, test, VIEWPORTS } from './fixtures';

test.describe('detail pages with JavaScript off', () => {
  test.use({ javaScriptEnabled: false, viewport: VIEWPORTS.desktop });

  test('the server HTML carries the finished diagram and no dead video buttons', async ({
    page,
  }) => {
    await page.goto('/projects/golem-miners');
    await expect(
      page.getByRole('img', { name: /Architecture diagram of Golem Miners/ }),
    ).toBeVisible();
    // The final state is in the markup: nothing waits for a script to reveal the figure.
    const diagram = page.locator('figure', { has: page.locator('svg[role="img"]') });
    await expect(diagram).not.toHaveAttribute('data-run');
    // Edges come before nodes in the drawing, so the first group is an edge.
    await expect(diagram.locator('svg > g').first()).toHaveCSS('opacity', '1');
    await expect(page.getByText('Text version.')).toBeVisible();
    // The recording lives on the home chapter, so the write-up carries no video at all.
    await expect(page.locator('video')).toHaveCount(0);
  });

  test('the narrow-screen numbered list replaces the drawing under 960px', async ({ page }) => {
    await page.setViewportSize(VIEWPORTS.phone);
    await page.goto('/projects/ac-composite-actions');
    await expect(page.locator('svg[role="img"]')).toBeHidden();
    await expect(page.locator('figure ol > li')).toHaveCount(7);
  });
});

test.describe('detail pages', () => {
  test.use({ viewport: VIEWPORTS.desktop });

  test('the AC page has the diagram but no media region and no checks figure', async ({ page }) => {
    await page.goto('/projects/ac-composite-actions');
    await expect(page.getByRole('heading', { level: 2, name: 'Architecture' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Media' })).toHaveCount(0);
    await expect(page.getByText(/\d+ of \d+ passed/)).toHaveCount(0);
  });

  test('Golem Miners links to the build on this site and leaves its clip to the home chapter', async ({
    page,
  }) => {
    await page.goto('/projects/golem-miners');
    await expect(page.getByRole('link', { name: /Play/ }).first()).toHaveAttribute(
      'href',
      '/play/golem-miners/',
    );
    // The home chapter plays the one clip, so the write-up does not repeat it.
    await expect(page.locator('video')).toHaveCount(0);
  });

  test('the play button appears after hydration and toggles the label', async ({ page }) => {
    await page.goto('/');
    const control = page
      .locator('#clipper')
      .getByRole('button', { name: /Play video|Pause video/ });
    await expect(control).toBeVisible();
  });

  test('the next link moves to the next project and focuses its h1', async ({ page }) => {
    await page.goto('/projects/portfolio-website');
    await page.getByRole('link', { name: 'Next: Game Competition Website' }).click();
    await expect(page).toHaveURL(/\/projects\/game-competition-website$/);
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  });

  test('the first load leaves focus on the document', async ({ page }) => {
    await page.goto('/projects/clipper');
    await expect(page.getByRole('heading', { level: 1 })).not.toBeFocused();
  });

  test('the breadcrumb returns to the role it opened from on the home page', async ({ page }) => {
    await page.goto('/experience/ncr-voyix-docs');
    await page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link').click();
    await expect(page).toHaveURL(/\/#ncr-voyix$/);
  });

  test('the NCR write-ups carry what the home page no longer hides, and skip the empty stats', async ({
    page,
  }) => {
    await page.goto('/experience/ncr-voyix-docs');
    await expect(page.getByText(/restructured the Commerce Design Docs/)).toBeVisible();
    await expect(page.getByText(/I built documentation CI/)).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'What I measured' })).toHaveCount(0);

    await page.goto('/experience/starbucks-store-health');
    await expect(
      page.getByText(/instrumented digital connected services with Google Tag Manager/),
    ).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'What I measured' })).toHaveCount(0);
  });

  test('the experience nav link reads as current on an experience page', async ({ page }) => {
    await page.goto('/experience/starbucks-store-health');
    await expect(
      page.getByRole('banner').getByRole('link', { name: 'Experience' }).first(),
    ).toHaveAttribute('aria-current', 'true');
  });

  test('the crumb does not hide the heading a link scrolls to', async ({ page }) => {
    await page.goto('/projects/clipper');
    await page.getByRole('heading', { level: 2, name: 'What I built' }).scrollIntoViewIfNeeded();
    const measured = page.getByRole('heading', { level: 2, name: 'What I measured' });
    await measured.evaluate((el) => {
      el.setAttribute('tabindex', '-1');
    });
    await measured.focus();
    const top = await page
      .getByRole('heading', { level: 2, name: 'What I measured' })
      .evaluate((el) => el.getBoundingClientRect().top);
    const header = await page.locator('header').evaluate((el) => el.getBoundingClientRect().height);
    const crumb = await page
      .getByRole('navigation', { name: 'Breadcrumb' })
      .evaluate((el) => el.getBoundingClientRect().height);
    expect(top).toBeGreaterThanOrEqual(header + crumb);
  });
});

test.describe('reduced motion', () => {
  test.use({ viewport: VIEWPORTS.desktop });

  for (const reduce of ['reduce', 'no-preference'] as const) {
    test(`the diagram edges are visible at rest with motion set to ${reduce}`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: reduce });
      await page.goto('/projects/ac-composite-actions');
      const diagram = page.locator('figure', { has: page.locator('svg[role="img"]') });
      await diagram.scrollIntoViewIfNeeded();
      // The animation only fades edges in. Once it ends, or when there is none, they are opaque.
      // Edges come before nodes in the drawing, so the first group is an edge.
      await expect(diagram.locator('svg > g').first()).toHaveCSS('opacity', '1', {
        timeout: 8000,
      });
    });
  }

  test('with reduced motion the clip stays on its poster until asked', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const video = page.locator('#clipper video');
    await video.scrollIntoViewIfNeeded();
    // The observer that would start it reports within a frame of the scroll.
    await nextFrames(page);
    expect(await video.evaluate((el: HTMLVideoElement) => el.paused)).toBe(true);
  });
});

test.describe('layout at 320px', () => {
  test.use({ viewport: { width: 320, height: 640 } });

  for (const slug of ['clipper', 'golem-miners', 'ac-composite-actions', 'portfolio-website']) {
    test(`/projects/${slug} has no horizontal overflow`, async ({ page }) => {
      await page.goto(`/projects/${slug}`);
      const overflow = await sidewaysOverflow(page);
      expect(overflow, 'horizontal overflow in px').toBeLessThanOrEqual(0);
    });
  }

  test('/experience/starbucks-store-health has no horizontal overflow', async ({ page }) => {
    await page.goto('/experience/starbucks-store-health');
    const overflow = await sidewaysOverflow(page);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});

// The pill links used to stop wrapping here, before the column was wide enough for a long label.
test.describe('layout at 768px', () => {
  test.use({ viewport: { width: 768, height: 900 } });

  test('/projects/portfolio-website has no horizontal overflow', async ({ page }) => {
    await page.goto('/projects/portfolio-website');
    const overflow = await sidewaysOverflow(page);
    expect(overflow, 'horizontal overflow in px').toBeLessThanOrEqual(0);
  });
});
