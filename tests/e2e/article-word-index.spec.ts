import { expect, test } from '@playwright/test';
import { mockThirdParties } from '../helpers/browser-fixtures';

test('a saved word in the last virtual block survives a reload and an early jump', async ({ page }) => {
  await mockThirdParties(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/post/02-steganography');
  const reader = page.locator('.virtual-article');
  const ending = reader.locator('p').filter({ hasText: 'the word should come back' });
  const word = ending.locator('.article-word').last();
  await expect(word).toHaveText('back');
  await expect(reader.locator('.article-block-skeleton')).toHaveCount(0);
  await expect(reader.locator('.katex').first()).toBeVisible();
  await word.click({ clickCount: 3 });
  await expect(word).toHaveAttribute('data-bookmark-state', /entering|active/);
  const index = await word.getAttribute('data-article-word-index');
  await page.goto('/post/02-steganography', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Article actions' }).click();
  await page.locator('.article-share-menu-item.is-bookmark').click();
  await expect(word).toHaveAttribute('data-bookmark-state', 'active');
  await expect(word).toHaveAttribute('data-article-word-index', index!);
  await expect(word).toBeInViewport();
});

test('bookmark navigation reuses word positions until article content changes', async ({ page }) => {
  await mockThirdParties(page);
  await page.goto('/post/02-steganography');
  const reader = page.locator('.virtual-article');
  const words = reader.locator('.article-word');
  await expect(words.first()).toHaveAttribute('data-article-word-index', '0');

  // Count full-reader scans independently from per-block bookmark indexing.
  await reader.evaluate((element) => {
    const queryAll = element.querySelectorAll.bind(element);
    element.dataset.wordScans = '0';
    element.querySelectorAll = ((selector: string) => {
      if (selector === '.article-word') {
        element.dataset.wordScans = String(Number(element.dataset.wordScans) + 1);
      }
      return queryAll(selector);
    }) as typeof element.querySelectorAll;
  });

  await expect.poll(() => reader.locator('.article-block-skeleton').count()).toBe(0);
  await reader.focus();
  await reader.press('ArrowRight');
  await expect(words.first()).toBeFocused();
  // Keep the keys in one task so newly mounted lazy blocks cannot invalidate indexes mid-sample.
  const scans = await reader.evaluate((element) => {
    const firstScan = Number(element.dataset.wordScans);
    for (let index = 1; index <= 8; index++) {
      document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', {
        key: 'ArrowRight', bubbles: true, cancelable: true,
      }));
    }
    return Number(element.dataset.wordScans) - firstScan;
  });
  expect(scans).toBeLessThanOrEqual(1);
  await expect(words.nth(8)).toBeFocused();

  await page.locator('m3e-button-segment[value="ar"]').click();
  await expect(page.locator('.article-content')).toHaveAttribute('dir', 'rtl');
  await reader.focus();
  await reader.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await expect(words.nth(1)).toBeFocused();
  await expect(words.nth(1)).toHaveAttribute('data-article-word-index', '1');
  await page.keyboard.press('Enter');
  await expect(words.nth(1)).toHaveAttribute('data-bookmark-state', /entering|active/);
});
