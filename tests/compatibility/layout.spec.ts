import { expect, test, type Locator } from '@playwright/test';
import { mockThirdParties } from '../helpers/browser-fixtures';

async function horizontalBounds(locator: Locator) {
  return locator.evaluate((element) => {
    const bounds = element.getBoundingClientRect();
    return { left: bounds.left, right: bounds.right };
  });
}

test.beforeEach(async ({ page }) => {
  await mockThirdParties(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

test('home keeps the hero and photography sign inside the viewport', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  const windowWidth = await page.evaluate(() => document.documentElement.clientWidth);
  const subtitle = page.locator('.hero-subtitle');
  const sign = page.getByRole('link', { name: /I like photography/i });
  await expect(subtitle).toBeVisible();
  await expect(sign).toHaveCSS('display', 'grid');

  for (const element of [subtitle, sign]) {
    const { left, right } = await horizontalBounds(element);
    expect(left).toBeGreaterThanOrEqual(-1);
    expect(right).toBeLessThanOrEqual(windowWidth + 1);
  }
});

test('archive actions align with the edges of the search bar', async ({ page }) => {
  await page.goto('/blog');
  const back = page.getByRole('link', { name: 'Back Home' });
  const subscribe = page.locator('.subscribe-btn');
  const search = page.locator('.blog-search-bar');
  await expect(back).toBeVisible();
  await expect(subscribe).toBeVisible();

  await expect.poll(async () => {
    const [backBounds, subscribeBounds, searchBounds] = await Promise.all([
      horizontalBounds(back), horizontalBounds(subscribe), horizontalBounds(search),
    ]);
    return Math.max(
      Math.abs(backBounds.left - searchBounds.left),
      Math.abs(subscribeBounds.right - searchBounds.right),
    );
  }).toBeLessThanOrEqual(1);
});

test('nothing on Home changes its height while the page is scrolled for the first time', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  const heights = await page.evaluate(async () => {
    const seen = new Set<number>();
    for (let top = 0; top < document.documentElement.scrollHeight; top += innerHeight / 2) {
      scrollTo({ top, behavior: 'instant' });
      await new Promise((resolve) => setTimeout(resolve, 100));
      seen.add(document.documentElement.scrollHeight);
    }
    return [...seen];
  });
  expect(heights).toHaveLength(1);
});
