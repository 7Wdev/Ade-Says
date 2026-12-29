import { expect, test } from '@playwright/test';
import { mockThirdParties } from '../helpers/browser-fixtures';

test('the greeting rotates before external modules arrive and pauses offscreen', async ({ page }) => {
  const { promise, resolve } = Promise.withResolvers<void>();
  await page.route('**/_astro/*.js', async (route) => {
    await promise;
    await route.continue();
  });
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/', { waitUntil: 'commit' });
    const word = page.locator('.greeting-word');
    await expect(word).toHaveAttribute('lang', 'ar', { timeout: 8000 });
    await page.locator('.home-footer').scrollIntoViewIfNeeded();
    await expect(word).toHaveCSS('animation-play-state', 'paused');
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await expect(word).toHaveCSS('animation-play-state', /^running/);
  } finally {
    resolve();
  }
});

test('the homepage serves the symbols it uses in a smaller font', async ({ page, request }) => {
  const readSymbolFont = () => page.evaluate(() => {
    const source = Array.from(document.head.querySelectorAll('style'))
      .find((style) => style.textContent?.includes('font-family: "Material Symbols Rounded"'));
    const url = /url\("([^"]+)"\)/.exec(source?.textContent ?? '')?.[1];
    return url ? new URL(url, location.href).href : undefined;
  });

  await page.goto('/');
  const homeFont = await readSymbolFont();
  expect(homeFont).toBeTruthy();
  const glyphs = await page.evaluate(async () => {
    const names = new Set(['menu', 'close', 'arrow_forward', 'description', 'layers']);
    const context = document.createElement('canvas').getContext('2d')!;
    const font = '400 24px "Material Symbols Rounded"';
    await document.fonts.load(font);
    context.font = font;
    return [...names].map((name) => context.measureText(name).width);
  });
  for (const width of glyphs) expect(width).toBeCloseTo(24, 0);

  await page.goto('/blog');
  const archiveFont = await readSymbolFont();
  expect(archiveFont).toBeTruthy();
  expect(archiveFont).not.toBe(homeFont);
  const [homeResponse, archiveResponse] = await Promise.all([request.get(homeFont!), request.get(archiveFont!)]);
  expect(homeResponse.ok()).toBe(true);
  expect(archiveResponse.ok()).toBe(true);
  expect((await homeResponse.body()).byteLength).toBeLessThan((await archiveResponse.body()).byteLength / 2);
});

test('the greeting names one font for each of its other scripts', async ({ page }) => {
  await page.goto('/');
  const letters = await page.locator('main link[rel="preload"][as="font"]').evaluateAll((links) => {
    const greeting = document.querySelector('.greeting-measurer')!.textContent;
    const faces = Array.from(document.styleSheets)
      .flatMap((sheet) => Array.from(sheet.cssRules))
      .filter((rule): rule is CSSFontFaceRule => rule instanceof CSSFontFaceRule);
    return links.map((link) => {
      const href = link.getAttribute('href')!;
      const range = faces.find((rule) => rule.cssText.includes(href))!.style.getPropertyValue('unicode-range');
      const intervals = range.toUpperCase().replaceAll('U+', '').split(',').map((part) => (
        part.trim().split('-').map((code) => parseInt(code, 16))
      ));
      return [...new Set(greeting)].filter((letter) => /[^ -~]/.test(letter) && intervals.some(([first, last = first]) => (
        letter.codePointAt(0)! >= first! && letter.codePointAt(0)! <= last!
      ))).join('');
    });
  });
  expect(letters).toHaveLength(4);
  for (const covered of letters) expect(covered).not.toBe('');
});

test('Russian greeting resolves to the self-hosted italic Playfair face', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');

  const russianGreeting = page
    .locator('.greeting-measure-word')
    .filter({ hasText: 'Привет' });
  await expect(russianGreeting).toHaveCount(1);

  const fontSelection = await russianGreeting.evaluate(async (element) => {
    const styles = getComputedStyle(element);
    const primaryFamily = styles.fontFamily.split(',')[0]?.trim().replace(/^['"]|['"]$/g, '');
    if (!primaryFamily) throw new Error('The Russian greeting has no resolved font family.');

    const fontQuery = `${styles.fontStyle} ${styles.fontWeight} ${styles.fontSize} "${primaryFamily}"`;
    const matchingFaces = await document.fonts.load(fontQuery, element.textContent ?? '');

    return {
      family: primaryFamily,
      loadedFaces: matchingFaces.map((face) => ({
        family: face.family.replace(/^['"]|['"]$/g, ''),
        status: face.status,
        style: face.style,
        weight: face.weight,
      })),
      style: styles.fontStyle,
      weight: styles.fontWeight,
    };
  });

  expect(fontSelection.family).toContain('Playfair Display');
  expect(fontSelection.style).toBe('italic');
  expect(fontSelection.weight).toBe('900');
  expect(fontSelection.loadedFaces).toEqual(expect.arrayContaining([
    expect.objectContaining({
      family: fontSelection.family,
      status: 'loaded',
      style: 'italic',
      weight: '400 900',
    }),
  ]));
});

test('slowly arriving fonts do not pull in the full families', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Other engines choose the faces of a stack differently.');
  const requestedFonts = async (route: string, slow: boolean) => {
    const context = await browser.newContext({ viewport: { width: 412, height: 839 } });
    const page = await context.newPage();
    await mockThirdParties(page);
    const fonts = new Set<string>();
    page.on('request', (request) => {
      if (request.resourceType() === 'font') fonts.add(request.url());
    });
    if (slow) {
      const session = await context.newCDPSession(page);
      await session.send('Network.enable');
      await session.send('Network.emulateNetworkConditions', {
        offline: false, latency: 150, downloadThroughput: 200_000, uploadThroughput: 100_000,
      });
    }
    // The idle warm-up starts after the load event and fetches other faces on purpose.
    await page.addInitScript(() => { window.requestIdleCallback = () => 0; });
    await page.goto(route);
    await context.close();
    return [...fonts].sort();
  };
  for (const route of ['/blog', '/photography', '/post/01-my-first-post', '/portfolio']) {
    expect(await requestedFonts(route, true), route).toEqual(await requestedFonts(route, false));
  }
});
