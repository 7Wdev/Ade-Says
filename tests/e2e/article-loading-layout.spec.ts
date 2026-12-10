import { expect, test } from '@playwright/test';
import { mockThirdParties } from '../helpers/browser-fixtures';

test('the mobile article header reserves its space before M3E upgrades', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await mockThirdParties(page);

  let resumeModules!: () => void;
  const moduleGate = new Promise<void>((resolve) => { resumeModules = resolve; });
  await page.route('**/_astro/*.js', async (route) => {
    await moduleGate;
    await route.continue();
  });

  const readLayout = () => page.locator('.post-view').evaluate((article) => {
    const selectors = ['.article-toolbar', '.article-title', '.article-tags', '.article-header-divider', '.article-content'];
    return selectors.map((selector) => {
      const { top, height } = article.querySelector(selector)!.getBoundingClientRect();
      return { height, top };
    });
  });

  try {
    await page.goto('/post/02-steganography', { waitUntil: 'commit' });
    await expect(page.locator('m3e-chip:not(:defined)')).toHaveCount(4);
    await page.evaluate(async () => { await document.fonts.ready; });
    const initialLayout = await readLayout();

    resumeModules();
    await expect(page.locator('.article-toc-rail')).toHaveClass(/\bis-ready\b/);
    await expect(page.locator('.article-header-divider:defined')).toBeAttached();
    await page.evaluate(async () => { await document.fonts.ready; });
    const upgradedLayout = await readLayout();

    // The progressive reader intentionally adjusts the heights of off-screen chunks.
    const contentIndex = initialLayout.length - 1;
    for (const [index, initial] of initialLayout.entries()) {
      const upgraded = upgradedLayout[index]!;
      expect(Math.abs(upgraded.top - initial.top)).toBeLessThanOrEqual(1);
      if (index !== contentIndex) {
        expect(Math.abs(upgraded.height - initial.height)).toBeLessThanOrEqual(1);
      }
    }
  } finally {
    resumeModules();
  }
});

test('the full Arabic font only downloads when needed for article text', async ({ page }) => {
  await mockThirdParties(page);
  const fetchedFonts = new Set<string>();
  page.on('request', (request) => {
    if (request.resourceType() === 'font') fetchedFonts.add(new URL(request.url()).pathname);
  });
  await page.goto('/post/01-my-first-post');
  const fonts = await page.evaluate(() => {
    const fontStyles = [...document.querySelectorAll('head style')].flatMap((style) => (
      [...style.textContent.matchAll(/@font-face\{font-family:"Noto Sans Arabic[^"]*";src:url\("([^"]+)"\)[^}]*unicode-range:([^;]+)/g)]
        .map(([, url, ranges]) => ({ url: new URL(url!, document.baseURI).pathname, ranges }))
    ));
    return {
      label: fontStyles.find(({ ranges }) => ranges === 'U+631,U+639')?.url,
      text: fontStyles.find(({ ranges }) => ranges.includes('U+0600-06FF'))?.url,
    };
  });
  expect(fonts.label).toBeTruthy();
  expect(fonts.text).toBeTruthy();
  await expect.poll(() => fetchedFonts.has(fonts.label!)).toBe(true);
  expect(fetchedFonts.has(fonts.text!)).toBe(false);

  await page.locator('m3e-button-segment[value="ar"]').click();
  await expect(page.locator('.article-content')).toHaveAttribute('dir', 'rtl');
  await expect.poll(() => fetchedFonts.has(fonts.text!)).toBe(true);
});
