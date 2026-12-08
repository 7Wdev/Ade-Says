import { expect, test } from '@playwright/test';
import { mockThirdParties } from '../helpers/browser-fixtures';

test.beforeEach(async ({ page }) => {
  await mockThirdParties(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

test('article actions copy the current URL and open the keyboard-seekable narration player', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (text: string) => {
          document.documentElement.dataset.copiedArticleUrl = text;
        },
      },
    });
  });

  await page.goto('/post/01-my-first-post');
  await page.getByRole('button', { name: 'Article actions' }).click();
  await page.locator('.article-share-menu-item.is-copy-link').click();
  await expect(page.locator('html')).toHaveAttribute('data-copied-article-url', page.url());

  await page.getByRole('button', { name: 'Copied' }).click();
  await page.locator('.article-share-menu-item.is-narration').click();
  const position = page.getByRole('slider', { name: 'Narration position' });
  await expect(position).toBeVisible();
  await expect.poll(() => position.evaluate((input: HTMLInputElement) => Number(input.max))).toBeGreaterThan(0);
  await position.press('End');
  await expect.poll(() => position.evaluate((input: HTMLInputElement) => input.valueAsNumber)).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Collapse narration player' }).click();
  await expect(position).toBeHidden();
});

test('steganography renders math and resizes a responsive sandbox', async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 900 });
  await page.goto('/post/02-steganography');
  const section = page.getByRole('heading', { name: 'How To Hide A Pixel Inside A Pixel!' });
  await section.scrollIntoViewIfNeeded();
  await expect(page.locator('.article-content .katex').first()).toBeVisible();

  const sandbox = page.getByLabel('Interactive code sandbox').first();
  await sandbox.scrollIntoViewIfNeeded();
  await expect(sandbox).toHaveClass(/sandbox-ready/);
  const wideWidth = (await sandbox.boundingBox())?.width ?? 0;
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(async () => (await sandbox.boundingBox())?.width ?? 0).toBeLessThan(wideWidth);
  await expect.poll(async () => (await sandbox.boundingBox())?.height ?? 0).toBeGreaterThan(150);
});
