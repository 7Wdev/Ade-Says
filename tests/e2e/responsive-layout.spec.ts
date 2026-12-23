import { expect, test, type Page } from '@playwright/test';

import { mockThirdParties } from '../helpers/browser-fixtures';

const ROUTES = ['/', '/blog', '/post/02-steganography', '/photography', '/photography/barcelona', '/portfolio'];
const SCREENS = [
  { name: 'small phone', width: 320, height: 568 },
  { name: 'folded phone', width: 344, height: 882 },
  { name: 'unfolded phone', width: 673, height: 841 },
  { name: 'small tablet', width: 744, height: 1133 },
  { name: 'phone on its side', width: 932, height: 430 },
  { name: 'large screen', width: 2560, height: 1440 },
];

test.beforeEach(async ({ page }) => {
  await mockThirdParties(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

const box = async (page: Page, selector: string) => {
  const bounds = await page.locator(selector).first().boundingBox();
  if (!bounds) throw new Error(`Expected ${selector} to be visible.`);
  return bounds;
};

for (const { name, width, height } of SCREENS) {
  test(`every page fits a ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    for (const route of ROUTES) {
      await page.goto(route);
      await page.evaluate(() => document.fonts.ready);
      expect(await page.evaluate(() => (
        document.documentElement.scrollWidth - document.documentElement.clientWidth
      )), `${route} scrolls sideways`).toBeLessThanOrEqual(0);

      // The brand and the controls share one row of the navbar at every width.
      const navbar = await box(page, '.navbar');
      const controls = await box(page, width < 660 ? '.navbar-toggle' : '.navbar-links');
      const brand = await box(page, '.navbar-brand');
      expect(navbar.height, `${route} navbar`).toBeLessThan(100);
      expect(Math.abs(brand.y + brand.height / 2 - controls.y - controls.height / 2)).toBeLessThan(3);
      expect(brand.x + brand.width).toBeLessThan(controls.x);
    }
  });
}

test('the menu button gives way to the links at 660 pixels', async ({ page }) => {
  await page.setViewportSize({ width: 659, height: 800 });
  await page.goto('/');
  const opener = page.locator('[data-mobile-menu-open]');
  await opener.click();
  await expect(page.locator('#mobile-navigation')).toBeVisible();
  // Unfolding the phone closes the menu, because its button is gone.
  await page.setViewportSize({ width: 660, height: 800 });
  await expect(page.locator('#mobile-navigation')).toBeHidden();
  await expect(opener).toBeHidden();
  await expect(page.locator('.navbar-links')).toBeVisible();
  await expect(page.locator('.app-container')).not.toHaveAttribute('inert');
});

test('catalog titles stay inside their cards and break between places', async ({ page }) => {
  for (const width of [320, 344, 600, 673, 820, 1024, 1180, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/photography');
    await page.evaluate(() => document.fonts.ready);
    const problems = await page.locator('.photo-catalog-card').evaluateAll((cards) => cards.flatMap((card) => {
      const frame = card.getBoundingClientRect();
      const kicker = card.querySelector('.photo-catalog-kicker')!.getBoundingClientRect();
      const title = card.querySelector('.photo-catalog-title')!;
      const words = [...title.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE && node.textContent!.trim());
      const broken = words.filter((word) => {
        const range = document.createRange();
        range.selectNodeContents(word);
        return new Set([...range.getClientRects()].filter(({ width }) => width > 1).map(({ top }) => Math.round(top))).size > 1;
      });
      return [
        ...(kicker.top < frame.top + 8 ? ['a label leaves its card'] : []),
        ...broken.map((word) => `${word.textContent} is broken`),
      ];
    }));
    expect(problems, `at ${width} pixels`).toEqual([]);
  }
});

test('every gallery column shows photos with reduced motion', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/photography/barcelona');
  const columns = page.locator('.gallery-column');
  await expect(columns).toHaveCount(4);
  await expect.poll(() => columns.evaluateAll((elements) => elements.map((column) => (
    [...column.querySelectorAll('.gallery-photo-motion.is-loaded')].some((tile) => {
      const { top, bottom } = tile.getBoundingClientRect();
      return top < innerHeight && bottom > column.getBoundingClientRect().top;
    })
  )))).toEqual([true, true, true, true]);
});

test('article tools share one row and the bookmark hint stays compact', async ({ page }) => {
  for (const width of [390, 673, 820, 1024]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/post/02-steganography');
    await expect(page.locator('.article-toc-rail')).toHaveClass(/\bis-ready\b/);
    const back = await box(page, '.post-back-link');
    const languages = await box(page, '.lang-switcher');
    expect(Math.abs(back.y + back.height / 2 - languages.y - languages.height / 2), `at ${width} pixels`).toBeLessThan(2);
    // The entrance scales the hint, so compare its layout width.
    const hint = page.locator('.article-bookmark-toast');
    await expect(hint).toBeAttached();
    expect(await hint.evaluate((element: HTMLElement) => element.offsetWidth)).toBeLessThanOrEqual(544);
  }
});
