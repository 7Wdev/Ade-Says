import { expect, test } from '@playwright/test';
import { mockThirdParties } from '../helpers/browser-fixtures';

test('archive geometry stays stable while Material components download', async ({ browser, baseURL, page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await mockThirdParties(page);

  const initialContext = await browser.newContext({
    baseURL,
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
    colorScheme: 'dark',
  });

  const selectors = ['.blog-top-bar', '.page-heading', '.blog-search-bar', '.blog-results-count', '.blog-results-grid'];
  const layout = (target: typeof page) => target.evaluate((targets) => targets.map((selector) => {
    const { top, height } = document.querySelector(selector)!.getBoundingClientRect();
    return { top, height };
  }), selectors);

  try {
    const initialPage = await initialContext.newPage();
    await initialPage.goto('/blog');
    await expect(initialPage.locator('.blog-search-bar:not(:defined)')).toBeVisible();
    await expect(initialPage.locator('.blog-top-bar .back-link')).toBeVisible();
    await expect(initialPage.locator('.blog-result-card').first()).toBeVisible();
    await expect.poll(() => initialPage.evaluate(() => document.fonts.status)).toBe('loaded');
    const firstPaint = await layout(initialPage);

    await page.goto('/blog');
    await expect(page.locator('.blog-search-bar:defined')).toBeVisible();
    await expect(page.locator('.blog-top-bar:defined')).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.fonts.status)).toBe('loaded');
    const finished = await layout(page);

    for (const [index, box] of firstPaint.entries()) {
      expect(Math.abs(box.top - finished[index]!.top), selectors[index]).toBeLessThanOrEqual(1);
      // Offscreen cards acquire their intrinsic height as they enter the rendering range.
      if (selectors[index] !== '.blog-results-grid') {
        expect(Math.abs(box.height - finished[index]!.height), selectors[index]).toBeLessThanOrEqual(1);
      }
    }
  } finally {
    await initialContext.close();
  }
});
