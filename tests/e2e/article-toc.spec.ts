import { expect, test } from '@playwright/test';

import { mockThirdParties } from '../helpers/browser-fixtures';

test.beforeEach(async ({ page }) => {
  await mockThirdParties(page);
});

test('article table of contents initializes before a language change', async ({ page }) => {
  await page.goto('/post/02-steganography');

  const toc = page.locator('#article-toc-navigation');
  const tocRail = page.locator('.article-toc-rail');

  await expect.poll(() => toc.evaluate((element) => (
    element.shadowRoot?.querySelectorAll('m3e-toc-item').length ?? 0
  ))).toBeGreaterThan(0);
  await expect(tocRail).toHaveClass(/\bis-ready\b/);
  await expect(toc.getByText('A Short History of Hiding in Plain Sight')).toBeAttached();

  await page.locator('.lang-switcher m3e-button-segment').filter({ hasText: 'عر' }).click();
  await expect(page.locator('.article-content')).toHaveAttribute('dir', 'rtl');
  await expect(toc.getByText('تاريخ قصير للإخفاء في وضح البصر')).toBeAttached();
  await expect(tocRail).toHaveClass(/\bis-ready\b/);
});
