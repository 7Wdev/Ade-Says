import { expect, test } from '@playwright/test';

import { mockThirdParties } from '../helpers/browser-fixtures';

test.beforeEach(async ({ page }) => {
  await mockThirdParties(page);
});

function createRequestGate() {
  let release!: () => void;
  const wait = new Promise<void>((resolve) => {
    release = resolve;
  });

  return { release, wait };
}

test('registers the M3E indicator at startup on blog and article routes', async ({ page }) => {
  for (const route of ['/blog', '/post/02-steganography']) {
    await page.goto(route);
    await expect.poll(() => page.evaluate(() => (
      Boolean(customElements.get('m3e-loading-indicator'))
    ))).toBe(true);
  }

  for (const route of ['/', '/photography', '/photography/barcelona', '/portfolio']) {
    await page.goto(route);
    expect(await page.evaluate(() => (
      Boolean(customElements.get('m3e-loading-indicator'))
    ))).toBe(false);
  }
});

test('upgrades the blog search indicator while the index is loading', async ({ page }) => {
  const searchRequestGate = createRequestGate();

  await page.route('**/search-index.json', async (route) => {
    await searchRequestGate.wait;
    await route.continue();
  });
  await page.goto('/blog');

  const indicator = page.locator('.search-loading m3e-loading-indicator');

  try {
    await page.getByLabel('Search the archive').focus();
    await expect(indicator).toBeVisible();
    await expect.poll(() => indicator.evaluate((element) => Boolean(element.shadowRoot))).toBe(true);
  } finally {
    searchRequestGate.release();
  }

  await expect(indicator).toBeHidden();
});

test('shows an upgraded indicator while a full-resolution photo loads', async ({ page }) => {
  const originalRequestGate = createRequestGate();
  const originalRequests: string[] = [];

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/barcelona/*.jpg', async (route) => {
    originalRequests.push(route.request().url());
    await originalRequestGate.wait;
    await route.continue();
  });
  await page.goto('/photography/barcelona');
  await expect(page.locator('.gallery-photo-shell').first()).toBeVisible();
  expect(originalRequests).toHaveLength(0);
  expect(await page.evaluate(() => Boolean(customElements.get('m3e-loading-indicator')))).toBe(false);

  const loader = page.locator('.photo-lightbox-loader');
  const indicator = loader.locator('m3e-loading-indicator');

  try {
    await page.locator('.photo-masonry-frame').evaluate((frame) => {
      const frameTop = frame.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({ behavior: 'instant', top: frameTop });
    });
    await expect.poll(() => page.locator('.gallery-photo-shell').evaluateAll((photos) => (
      photos.some((candidate) => {
        const bounds = candidate.getBoundingClientRect();
        return bounds.bottom > 0
          && bounds.right > 0
          && bounds.top < window.innerHeight
          && bounds.left < window.innerWidth;
      })
    ))).toBe(true);
    await page.locator('.gallery-photo-shell').evaluateAll((photos) => {
      const visiblePhoto = photos.find((candidate) => {
        const bounds = candidate.getBoundingClientRect();
        return bounds.bottom > 0
          && bounds.right > 0
          && bounds.top < window.innerHeight
          && bounds.left < window.innerWidth;
      }) as HTMLButtonElement | undefined;

      if (!visiblePhoto) throw new Error('No gallery photo intersects the viewport.');
      visiblePhoto.click();
    });

    await expect(loader).toBeVisible();
    await expect(indicator).toBeVisible();
    await expect.poll(() => indicator.evaluate((element) => Boolean(element.shadowRoot))).toBe(true);
    await expect(loader).toBeHidden();
    await expect(page.locator('.photo-lightbox-preview')).toHaveCSS('filter', 'none');
    await expect(page.locator('.photo-lightbox-preview')).toHaveCSS('opacity', '1');
  } finally {
    originalRequestGate.release();
  }

  await expect(loader).toHaveClass(/\bis-hidden\b/);
  await expect(page.locator('.photo-lightbox-image')).toHaveCSS('opacity', '1');
  expect(originalRequests).toHaveLength(1);
});
