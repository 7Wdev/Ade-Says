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

test('compact table of contents opens and navigates in both reading directions', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/post/02-steganography');

  const handle = page.locator('.article-toc-toggle');
  const toc = page.locator('#article-toc-navigation');
  const rail = page.locator('.article-toc-rail');
  await expect(rail).toHaveClass(/\bis-ready\b/);

  for (const [lang, direction, label] of [
    ['en', 'ltr', 'Same Instinct, New Shapes'],
    ['ar', 'rtl', 'نفس الغريزة، أشكال جديدة'],
  ]) {
    if (lang === 'ar') await page.locator('m3e-button-segment[value="ar"]').click();
    await expect(rail).toHaveAttribute('dir', direction);
    await expect(rail).toHaveClass(/\bis-ready\b/);
    await expect(toc).toHaveAttribute('inert');

    if (testInfo.project.use.hasTouch) {
      await handle.tap();
      await expect(handle).toHaveAccessibleName('Open table of contents');
      await handle.tap();
    } else {
      await handle.focus();
      await handle.press('Enter');
    }
    await expect(handle).toHaveAttribute('aria-expanded', 'true');
    await expect(toc).not.toHaveAttribute('inert');
    const item = toc.locator('m3e-toc-item').filter({ hasText: label });
    if (testInfo.project.use.hasTouch) await item.tap();
    else {
      await item.focus();
      await item.press('Escape');
      await expect(handle).toBeFocused();
      await expect(handle).toHaveAttribute('aria-expanded', 'false');
      await handle.press('Enter');
      await item.press('Enter');
    }
    await expect(handle).toHaveAttribute('aria-expanded', 'false');

    const heading = page.locator('.article-content').getByRole('heading', { name: label, exact: true });
    await expect(heading).toBeInViewport();
    if (!testInfo.project.use.hasTouch) await expect(heading).toBeFocused();
  }
});

test('the TOC changes selection as the reader scrolls across sections', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/post/02-steganography');

  const rail = page.locator('.article-toc-rail');
  const toc = page.locator('#article-toc-navigation');
  const selected = toc.locator('m3e-toc-item[selected]');
  await expect(rail).toHaveClass(/\bis-ready\b/);
  await expect(page.locator('.article-block-skeleton')).toHaveCount(0);

  for (const label of ['A Short History of Hiding in Plain Sight', 'Same Instinct, New Shapes']) {
    const heading = page.locator('.article-content').getByRole('heading', { name: label, exact: true });
    await heading.evaluate((element) => element.scrollIntoView({ behavior: 'instant', block: 'start' }));
    await expect(selected).toHaveText(label);
  }
});
