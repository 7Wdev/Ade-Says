import { expect, test } from '@playwright/test';
import { mockThirdParties } from '../helpers/browser-fixtures';

test('delayed article photos keep the same framed dimensions through decoding', async ({ page }) => {
  await mockThirdParties(page);
  const { promise, resolve } = Promise.withResolvers<void>();
  await page.route(/\/_astro\/(pixels|rgb-phone-subpixels|hidden-source|cover|carrier-lsb)\./, async route => {
    await promise;
    await route.continue();
  });
  const images = page.locator('.virtual-article img');
  const dimensions = () => images.evaluateAll(nodes => nodes.map(node => {
    const { width, height } = node.getBoundingClientRect();
    return [width, height];
  }));
  try {
    await page.goto('/post/02-steganography', { waitUntil: 'domcontentloaded' });
    await expect(images).toHaveCount(5);
    await images.evaluateAll(nodes => nodes.forEach(node => { (node as HTMLImageElement).loading = 'eager'; }));
    await page.evaluate(() => document.fonts.ready);
    expect(await images.evaluateAll(nodes => nodes.every(node => !(node as HTMLImageElement).naturalWidth))).toBe(true);
    const before = await dimensions();
    resolve();
    await images.evaluateAll(nodes => Promise.all(nodes.map(node => (node as HTMLImageElement).decode())));
    const after = await dimensions();
    before.forEach(([width, height], index) => {
      expect(Math.abs(width - after[index][0])).toBeLessThan(1);
      expect(Math.abs(height - after[index][1])).toBeLessThan(1);
    });
  } finally {
    resolve();
  }
});

test('the mobile article header reserves its space before M3E upgrades', async ({ browser, page, baseURL }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await mockThirdParties(page);

  const readLayout = (target: typeof page) => target.locator('.post-view').evaluate((article) => {
    const selectors = ['.article-toolbar', '.article-title', '.article-tags', '.article-header-divider', '.article-reading-layout'];
    return selectors.map((selector) => {
      const { top, height } = article.querySelector(selector)!.getBoundingClientRect();
      return { height, top };
    });
  });

  const staticContext = await browser.newContext({
    baseURL,
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
    colorScheme: 'dark',
  });
  try {
    const staticPage = await staticContext.newPage();
    await staticPage.goto('/post/02-steganography');
    await expect(staticPage.locator('m3e-chip:not(:defined)')).toHaveCount(4);
    await expect.poll(() => staticPage.evaluate(() => document.fonts.status)).toBe('loaded');
    const initialLayout = await readLayout(staticPage);

    await page.goto('/post/02-steganography');
    await expect(page.locator('.article-toc-rail')).toHaveClass(/\bis-ready\b/);
    await expect(page.locator('.article-header-divider:defined')).toBeAttached();
    await page.evaluate(async () => { await document.fonts.ready; });
    const upgradedLayout = await readLayout(page);

    // The progressive reader intentionally adjusts the heights of off-screen chunks.
    const contentIndex = initialLayout.length - 1;
    for (const [index, initial] of initialLayout.entries()) {
      const upgraded = upgradedLayout[index]!;
      expect(Math.abs(upgraded.top - initial.top), `element ${index} top`).toBeLessThanOrEqual(1);
      if (index !== contentIndex) {
        expect(Math.abs(upgraded.height - initial.height), `element ${index} height`).toBeLessThanOrEqual(1);
      }
    }
  } finally {
    await staticContext.close();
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
      label: fontStyles.find(({ ranges }) => ranges === 'U+20,U+631,U+639')?.url,
      latin: fontStyles.find(({ ranges }) => ranges.startsWith('U+0000-00FF'))?.url,
      text: fontStyles.find(({ ranges }) => ranges.includes('U+0600-06FF'))?.url,
    };
  });
  expect(fonts.label).toBeTruthy();
  expect(fonts.latin).toBeTruthy();
  expect(fonts.text).toBeTruthy();
  await expect.poll(() => fetchedFonts.has(fonts.label!)).toBe(true);
  expect(fetchedFonts.has(fonts.text!)).toBe(false);
  // The label has its own space, so English pages need neither face of the full family.
  expect(fetchedFonts.has(fonts.latin!)).toBe(false);

  await page.locator('m3e-button-segment[value="ar"]').click();
  await expect(page.locator('.article-content')).toHaveAttribute('dir', 'rtl');
  await expect.poll(() => fetchedFonts.has(fonts.text!)).toBe(true);
});
