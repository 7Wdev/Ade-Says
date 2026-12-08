import { expect, test } from '@playwright/test';
import { mockThirdParties } from '../helpers/browser-fixtures';

for (const [slug, openingWord] of [
  ['01-my-first-post', 'Welcome'],
  ['02-steganography', 'I'],
] as const) {
  test(`${slug} preserves its server-rendered opening through mobile hydration`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await mockThirdParties(page);
    await page.addInitScript(() => {
      // Install before parser execution so brief removal also fails the test.
      const trackReader = new MutationObserver((records) => {
        for (const record of records) {
          for (const node of record.removedNodes) {
            if (!(node instanceof HTMLElement)) continue;
            if (node.matches('.virtual-article') || node.querySelector('.virtual-article')) {
              document.documentElement.setAttribute('data-reader-replaced', '');
            }
          }
        }
      });
      trackReader.observe(document, { childList: true, subtree: true });
    });

    const response = await page.goto(`/post/${slug}`);
    expect(await response?.text()).toContain(`<span class="narration-word">${openingWord}</span>`);
    await expect(page.locator('.article-content .narration-word').first()).toHaveAttribute('data-article-word-index', '0');
    await expect(page.locator('html')).not.toHaveAttribute('data-reader-replaced');
  });
}

test('keyboard readers can add, restore, and remove a word bookmark', async ({ page }) => {
  await mockThirdParties(page);
  await page.goto('/post/01-my-first-post');

  const reader = page.locator('.virtual-article');
  const word = reader.locator('.narration-word').first();
  await expect(word).toHaveAttribute('data-article-word-index', '0');
  await reader.focus();
  await page.keyboard.press('ArrowRight');
  await expect(word).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(word).toHaveAttribute('data-bookmark-state', /entering|active/);

  await page.reload();
  await expect(word).toHaveAttribute('data-bookmark-state', 'active');
  await reader.focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Space');
  await expect(word).not.toHaveAttribute('data-bookmark-state');
});
