import { expect, test } from '@playwright/test';

import { mockThirdParties } from '../helpers/browser-fixtures';

const MODULES = /\/_astro\/.*\.js$/;

test.beforeEach(async ({ page }) => {
  await mockThirdParties(page);
  await page.setViewportSize({ width: 390, height: 844 });
});

test('article controls are drawn at their final place before any module runs', async ({ context, page }) => {
  const measure = (target: typeof page) => target.evaluate(() => (
    ['.article-share-fab', '.article-toc-toggle', '.navbar-toggle', '.post-back-link', '.lang-switcher'].map((selector) => {
      const box = document.querySelector(selector)!.getBoundingClientRect();
      return [selector, ...[box.x, box.y, box.width, box.height].map(Math.round)];
    })
  ));
  // Positions are compared at rest, without the entrance.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const rail = page.locator('.article-toc-rail');
  await page.goto('/post/02-steganography');
  await expect(rail).toHaveClass(/\bis-ready\b/);
  await page.evaluate(() => document.fonts.ready);
  const finished = await measure(page);

  const plain = await context.newPage();
  await mockThirdParties(plain);
  await plain.setViewportSize({ width: 390, height: 844 });
  await plain.emulateMedia({ reducedMotion: 'reduce' });
  await plain.route(MODULES, (route) => route.abort());
  await plain.goto('/post/02-steganography');
  await plain.evaluate(() => document.fonts.ready);
  for (const selector of ['.article-share-fab', '.article-toc-toggle']) await expect(plain.locator(selector)).toBeVisible();
  expect(await measure(plain)).toEqual(finished);
});

test('a tap that arrives before the article works is repeated once it does', async ({ page }) => {
  const { promise: held, resolve: release } = Promise.withResolvers<void>();
  await page.route(MODULES, async (route) => {
    await held;
    await route.continue();
  });
  await page.goto('/post/02-steganography', { waitUntil: 'commit' });
  const actions = page.locator('.article-share-fab');
  await actions.click();
  release();
  await expect(page.locator('.article-share-menu')).toHaveClass(/\bis-open\b/);
  await expect(actions).toHaveAttribute('aria-expanded', 'true');
  await actions.click();
  await expect(actions).toHaveAttribute('aria-expanded', 'false');
});

test('the plastic film is requested with the page and warmed by the pages before it', async ({ page }) => {
  const film = '/plastic-wrap-light.jpg';
  const requests: string[] = [];
  page.on('request', (request) => requests.push(new URL(request.url()).pathname));
  await page.goto('/blog');
  await expect.poll(() => requests).toContain(film);
  await page.goto('/photography');
  await expect(page.locator(`head link[rel="preload"][as="image"][href="${film}"]`)).toHaveAttribute('fetchpriority', 'high');
  await expect(page.locator('.photo-catalog-cover').first()).toHaveAttribute('loading', 'eager');
});

test('decorative drawing rests while the mobile menu covers the home page', async ({ page }) => {
  await page.goto('/');
  const greeting = page.locator('[data-greeting-rotator]');
  const menu = page.locator('#mobile-navigation');
  await expect(greeting).not.toHaveAttribute('data-paused');
  await page.locator('[data-mobile-menu-open]').click();
  await expect(greeting).toHaveAttribute('data-paused');
  await expect(page.locator('.app-container')).toHaveAttribute('inert');
  // The surface has to reach the opposite corner of the screen.
  await expect.poll(() => menu.evaluate((element) => {
    const { width } = getComputedStyle(element, '::before');
    const scale = new DOMMatrix(getComputedStyle(element, '::before').transform).a;
    return parseFloat(width) / 2 * scale >= Math.hypot(innerWidth, innerHeight);
  })).toBe(true);
  await page.locator('[data-mobile-menu-close]').click();
  await expect(menu).toBeHidden();
  await expect(greeting).not.toHaveAttribute('data-paused');
  await expect(page.locator('.app-container')).not.toHaveAttribute('inert');
});
