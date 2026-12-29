import { expect, test } from '@playwright/test';

test('home artwork and below-the-fold modules warm without a scroll', async ({ page }) => {
  const paths = new Set<string>();
  const imageRequests: string[] = [];
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    paths.add(path);
    if (request.resourceType() === 'image') imageRequests.push(path);
  });
  await page.goto('/');
  const portrait = await page.locator('.developer-bio-photo image').first().getAttribute('href');
  expect(imageRequests.filter(path => path === portrait)).toHaveLength(1);
  // The portrait is far below the opening screen, so the fonts and modules of that screen go first.
  await expect(page.locator('head link[rel="preload"][as="image"]')).toHaveCount(0);
  await expect.poll(() => [...paths].filter((path) => /^\/uq\/[a-g]\.webp$/.test(path))).toHaveLength(7);
  const cardImages = await page.locator('.editorial-card .card-thumbnail').evaluateAll((images) => (
    images.map((image) => new URL((image as HTMLImageElement).src).pathname)
  ));
  expect(cardImages.length).toBeGreaterThan(0);
  await expect.poll(() => cardImages.every((path) => paths.has(path))).toBe(true);
  await expect.poll(() => [...paths].some((path) => /\/analogue-clock\.[^.]+\.js$/.test(path))).toBe(true);
  await expect.poll(() => [...paths].some((path) => /\/silk-background\.[^.]+\.js$/.test(path))).toBe(true);
  await expect(page.locator('.clock-accessible-time')).toHaveText('Loading your local time');
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});
