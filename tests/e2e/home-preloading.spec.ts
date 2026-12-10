import { expect, test } from '@playwright/test';

test('home artwork and below-the-fold modules warm without a scroll', async ({ page }) => {
  const paths = new Set<string>();
  page.on('request', (request) => paths.add(new URL(request.url()).pathname));
  await page.goto('/');
  await expect.poll(() => [...paths].filter((path) => /^\/uq\/[a-g]\.webp$/.test(path))).toHaveLength(7);
  await expect.poll(() => [...paths].some((path) => /\/analogue-clock\.[^.]+\.js$/.test(path))).toBe(true);
  await expect.poll(() => [...paths].some((path) => /\/silk-background\.[^.]+\.js$/.test(path))).toBe(true);
  await expect(page.locator('.clock-accessible-time')).toHaveText('Loading your local time');
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});
