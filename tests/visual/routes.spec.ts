import { expect, test } from '@playwright/test';
import {
  freezeBrowserClock,
  mockThirdParties,
  stabilizeVisualPage,
} from '../helpers/browser-fixtures';

const HOME_VIEWPORTS = [
  { height: 900, label: '1440', width: 1440 },
  { height: 900, label: '1360', width: 1360 },
  { height: 900, label: '1180', width: 1180 },
  { height: 900, label: '1120', width: 1120 },
  { height: 900, label: '1024', width: 1024 },
  { height: 900, label: '980', width: 980 },
  { height: 900, label: '820', width: 820 },
  { height: 900, label: '768', width: 768 },
  { height: 900, label: '620', width: 620 },
  { height: 844, label: '390', width: 390 },
] as const;

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await mockThirdParties(page);
  await freezeBrowserClock(page);
});

for (const viewport of HOME_VIEWPORTS) {
  test(`home visual at ${viewport.label}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await stabilizeVisualPage(page);
    await expect(page).toHaveScreenshot(`home-${viewport.label}.png`);
  });
}

for (const viewport of [HOME_VIEWPORTS[0], HOME_VIEWPORTS.at(-1)!]) {
  test(`home photography sign visual at ${viewport.label}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await stabilizeVisualPage(page);

    const sign = page.locator('.photography-sign');
    await sign.scrollIntoViewIfNeeded();
    await expect(sign).toHaveScreenshot(`home-photography-sign-${viewport.label}.png`);
  });
}

test('Russian greeting uses the reviewed display face', async ({ page }) => {
  await page.setViewportSize(HOME_VIEWPORTS[0]);
  await page.goto('/');
  await stabilizeVisualPage(page);

  const greeting = page.locator('.greeting-word');
  await greeting.evaluate(async (element) => {
    element.setAttribute('lang', 'ru');
    element.textContent = 'Привет';
    const styles = getComputedStyle(element);
    const primaryFamily = styles.fontFamily.split(',')[0]?.trim();

    if (primaryFamily) {
      await document.fonts.load(
        `${styles.fontStyle} ${styles.fontWeight} ${styles.fontSize} ${primaryFamily}`,
        element.textContent,
      );
    }
  });

  await expect(page.locator('.greeting-stack')).toHaveScreenshot('home-greeting-russian-1440.png');
});

const ROUTE_VISUALS = [
  { label: 'blog', path: '/blog' },
  { label: 'photography-index', path: '/photography' },
  { label: 'portfolio', path: '/portfolio' },
  { label: 'article-first', path: '/post/01-my-first-post' },
  { label: 'article', path: '/post/02-steganography' },
  { label: 'gallery', path: '/photography/barcelona' },
  { label: 'gallery-europe', path: '/photography/freiburg-strassburg-colmar-munich' },
  { label: 'gallery-crete', path: '/photography/crete' },
] as const;

for (const route of ROUTE_VISUALS) {
  for (const viewport of [HOME_VIEWPORTS[0], HOME_VIEWPORTS.at(-1)!]) {
    test(`${route.label} visual at ${viewport.label}px`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto(route.path);
      await stabilizeVisualPage(page);
      await expect(page).toHaveScreenshot(`${route.label}-${viewport.label}.png`);
    });
  }
}
