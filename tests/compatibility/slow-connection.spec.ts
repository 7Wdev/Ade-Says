import { expect, test, type Page } from '@playwright/test';
import { mockThirdParties } from '../helpers/browser-fixtures';

type ArticleWindow = Window & { articleFrames?: number; lowestArticleOpacity?: number };

/** Holds back every matching file until the returned function is called. */
async function holdFiles(page: Page, pattern: RegExp) {
  const { promise, resolve } = Promise.withResolvers<void>();
  await page.route(pattern, async (route) => {
    await promise;
    await route.fallback();
  });
  return resolve;
}

for (const [route, pictures] of [
  ['/', '.gallery-img, .card-thumbnail'],
  ['/blog', '.card-thumbnail'],
  ['/photography', '.photo-catalog-cover'],
] as const) {
  test(`large pictures of ${route} show a preview until they arrive`, async ({ page }) => {
    await mockThirdParties(page);
    const release = await holdFiles(page, /\.(?:webp|jpe?g|png|avif)(?:\?.*)?$/);
    await page.goto(route, { waitUntil: 'domcontentloaded' });
    const backgrounds = await page.locator(pictures).evaluateAll((images) => images.map((image) => ({
      background: getComputedStyle(image).backgroundImage,
      size: getComputedStyle(image).backgroundSize,
    })));
    expect(backgrounds.length).toBeGreaterThan(0);
    for (const { background, size } of backgrounds) {
      expect(background).toMatch(/^url\("data:image\/webp;base64,/);
      // Every page carries these bytes, so they have to stay few.
      expect(background.length).toBeLessThan(700);
      expect(size).toBe('cover');
    }
    release();
  });
}

test('a Topics picture replaces its preview', async ({ page }) => {
  await mockThirdParties(page);
  await page.goto('/');
  const pictures = page.locator('.gallery-img');
  await expect(page.locator('.gallery-img[data-ready]')).toHaveCount(await pictures.count());
  for (const picture of await pictures.all()) await expect(picture).toHaveCSS('background-image', 'none');
});

test('the article stays visible when its code arrives late', async ({ page }) => {
  await mockThirdParties(page);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const release = await holdFiles(page, /\/_astro\/[^?]+\.js/);
  await page.goto('/post/02-steganography', { waitUntil: 'commit' });
  const readOpacity = () => page.evaluate(() => (
    ['.post-view', '.article-header', '.article-content']
      .map((selector) => Number(getComputedStyle(document.querySelector(selector)!).opacity))
      .reduce((lowest, opacity) => Math.min(lowest, opacity))
  ));
  await expect(page.locator('.post-discussion-shell')).toBeAttached();
  await expect.poll(readOpacity).toBe(1);
  await page.evaluate(() => {
    const elements = ['.post-view', '.article-header', '.article-content'].map((selector) => document.querySelector(selector)!);
    const state = window as ArticleWindow;
    state.lowestArticleOpacity = 1;
    // A resize observer runs after the callbacks of a frame and before its drawing, so it reads
    // exactly what the reader sees. The probe changes size in every frame to call it.
    const probe = document.body.appendChild(document.createElement('div'));
    probe.style.cssText = 'position:fixed;visibility:hidden;height:1px;width:1px';
    new ResizeObserver(() => {
      const opacity = Math.min(...elements.map((element) => Number(getComputedStyle(element).opacity)));
      state.lowestArticleOpacity = Math.min(state.lowestArticleOpacity!, opacity);
      state.articleFrames = (state.articleFrames ?? 0) + 1;
    }).observe(probe);
    const resize = () => {
      probe.style.width = probe.style.width === '1px' ? '2px' : '1px';
      requestAnimationFrame(resize);
    };
    resize();
  });
  release();
  await expect(page.locator('.article-content .article-word').first()).toHaveAttribute('data-article-word-index', '0');
  await expect.poll(() => page.evaluate(() => (window as ArticleWindow).articleFrames)).toBeGreaterThan(30);
  const lowestArticleOpacity = await page.evaluate(() => (window as ArticleWindow).lowestArticleOpacity);
  expect(lowestArticleOpacity).toBeGreaterThan(0.98);
});

test('the Home background keeps its worker when the file takes long', async ({ browserName, page }) => {
  test.skip(browserName !== 'chromium', 'The other engines may draw this background on the page itself.');
  await mockThirdParties(page);
  let held = 0;
  await page.route('**/pixel-blast-worker*.js', async (route) => {
    held += 1;
    await new Promise((resolve) => setTimeout(resolve, 5_500));
    await route.continue();
  });
  await page.goto('/');
  const canvas = page.locator('[data-home-background]');
  await expect(canvas).toHaveAttribute('data-pixel-renderer', 'worker', { timeout: 15_000 });
  expect(held).toBeGreaterThan(0);
});

test('a gallery title never asks for the whole title font', async ({ page }) => {
  await mockThirdParties(page);
  const requested = new Set<string>();
  page.on('request', (request) => requested.add(new URL(request.url()).pathname));
  // The question comes up only while the small font is on its way.
  await page.route(/\/_astro\/fonts\//, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 600));
    await route.fallback();
  });
  await page.goto('/photography/barcelona');
  await expect(page.locator('h1')).toBeVisible();
  await page.waitForTimeout(900);
  const wholeFont = await page.evaluate(() => {
    const readFamily = (value: string) => value.split(',')[0]!.replaceAll('"', '').trim();
    const family = readFamily(getComputedStyle(document.documentElement).getPropertyValue('--font-display'));
    return Array.from(document.styleSheets)
      .flatMap((sheet) => Array.from(sheet.cssRules))
      .filter((rule): rule is CSSFontFaceRule => rule instanceof CSSFontFaceRule)
      .filter((rule) => readFamily(rule.style.getPropertyValue('font-family')) === family)
      .flatMap((rule) => /url\("?([^")]+)/.exec(rule.cssText)?.[1] ?? [])
      .map((url) => new URL(url, location.href).pathname);
  });
  expect(wholeFont.length).toBeGreaterThan(0);
  expect(wholeFont.filter((path) => requested.has(path))).toEqual([]);
});
