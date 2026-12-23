import { expect, test, type Page } from '@playwright/test';
import { mockThirdParties } from '../helpers/browser-fixtures';

test.beforeEach(async ({ page }) => {
  await mockThirdParties(page);
});

async function setConnection(page: Page, connection: { downlink?: number; effectiveType?: string; saveData?: boolean }) {
  await page.addInitScript((value) => {
    Object.defineProperty(navigator, 'connection', { value: { downlink: 10, effectiveType: '4g', saveData: false, ...value } });
  }, connection);
}

/** Paths that the page currently asks the browser to build in the background. */
function readPrerenders(page: Page) {
  return page.evaluate(() => Array.from(document.querySelectorAll('script[type="speculationrules"]'), (script) => (
    (JSON.parse(script.textContent!).prerender as Array<{ urls: string[] }>)
      .flatMap(({ urls }) => urls.map((url) => new URL(url).pathname))
  )));
}

test('a page opened from the site starts with its whole first screen', async ({ browserName, page }) => {
  test.skip(browserName !== 'chromium', 'Only Chromium lets a page wait for an element before its first frame.');
  await page.addInitScript(() => {
    addEventListener('pagereveal', () => {
      const topics = document.getElementById('home-topics');
      const complete = topics && (topics.nextElementSibling || document.readyState !== 'loading');
      document.documentElement.dataset.firstFrame = complete ? 'complete' : 'partial';
    });
  });
  await page.goto('/portfolio');
  await page.evaluate(() => { location.href = '/'; });
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('html')).toHaveAttribute('data-first-frame', 'complete');
  // Nothing may keep holding the page after the limit.
  await expect(page.locator('link[rel="expect"]')).toHaveCount(0);

  const fonts = (await page.locator('script[data-fonts]').getAttribute('data-fonts'))!.split(' ');
  const preloads = await page.locator('head link[rel="preload"][as="font"]').evaluateAll((links) => (
    links.map((link) => link.getAttribute('href'))
  ));
  expect(preloads).toEqual(expect.arrayContaining(fonts));
});

test('an idle page fetches the fonts that only other pages draw', async ({ page }) => {
  const fonts = new Set<string>();
  page.on('request', (request) => {
    if (request.url().endsWith('.woff2')) fonts.add(new URL(request.url()).pathname);
  });
  await page.goto('/portfolio');
  const siteFonts = (await page.locator('script[data-site-fonts]').getAttribute('data-site-fonts'))!.split(' ');
  expect(siteFonts.length).toBeGreaterThan(3);
  await expect.poll(() => siteFonts.filter((font) => !fonts.has(font))).toEqual([]);
});

test('Data Saver keeps an idle page from fetching fonts for other pages', async ({ page }) => {
  await setConnection(page, { saveData: true });
  const fonts = new Set<string>();
  page.on('request', (request) => {
    if (request.url().endsWith('.woff2')) fonts.add(new URL(request.url()).pathname);
  });
  await page.goto('/portfolio');
  await page.evaluate(() => new Promise((resolve) => { setTimeout(resolve, 2500); }));
  const siteFonts = (await page.locator('script[data-site-fonts]').getAttribute('data-site-fonts'))!.split(' ');
  expect(siteFonts.some((font) => !fonts.has(font))).toBe(true);
});

test.describe('background pages', () => {
  test.beforeEach(({ browserName }) => {
    test.skip(browserName !== 'chromium', 'Only Chromium builds pages in the background.');
  });

  test('pointing at a link prepares that page alone', async ({ page }, testInfo) => {
    test.skip(Boolean(testInfo.project.use.isMobile), 'A touch screen has no pointer to rest on a link.');
    await setConnection(page, {});
    await page.goto('/portfolio');
    const navbar = page.locator('.navbar-links');
    await expect(navbar.locator('.nav-button:defined')).toHaveCount(4);
    expect(await readPrerenders(page)).toEqual([]);

    await navbar.locator('.nav-button[href="/blog"]').hover();
    await expect.poll(() => readPrerenders(page)).toEqual([['/blog']]);
    await navbar.locator('.nav-button[href="/photography"]').hover();
    await expect.poll(() => readPrerenders(page)).toEqual([['/photography']]);
    // The current page needs no preparation, and moving over it keeps the last destination.
    await navbar.locator('.nav-button[href="/portfolio"]').hover();
    await page.evaluate(() => new Promise((resolve) => { setTimeout(resolve, 200); }));
    expect(await readPrerenders(page)).toEqual([['/photography']]);

    await navbar.locator('.nav-button[href="/photography"]').click();
    await expect(page).toHaveURL(/\/photography$/);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  for (const [name, connection] of [
    ['Data Saver', { saveData: true }],
    ['a slow connection', { effectiveType: '3g' }],
  ] as const) {
    test(`${name} prevents guesses about the next page`, async ({ page }, testInfo) => {
      test.skip(Boolean(testInfo.project.use.isMobile), 'A touch screen has no pointer to rest on a link.');
      await setConnection(page, connection);
      await page.goto('/portfolio');
      const blog = page.locator('.navbar-links .nav-button[href="/blog"]:defined');
      await blog.hover();
      await page.evaluate(() => new Promise((resolve) => { setTimeout(resolve, 300); }));
      expect(await readPrerenders(page)).toEqual([]);
    });
  }

  test('the mobile menu prepares every destination only on a fast connection', async ({ browser, baseURL }) => {
    for (const [downlink, expected] of [[10, [['/', '/blog', '/photography']]], [1.5, []]] as const) {
      const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 } });
      try {
        const page = await context.newPage();
        await mockThirdParties(page);
        await setConnection(page, { downlink });
        await page.goto('/portfolio');
        const opener = page.locator('[data-mobile-menu-open]');
        await expect(opener.and(page.locator(':defined'))).toBeAttached();
        await opener.click();
        await expect(page.locator('[data-mobile-menu-close]')).toBeFocused();
        await expect.poll(() => readPrerenders(page)).toEqual(expected);
      } finally {
        await context.close();
      }
    }
  });

  test('a touch screen prepares the card that the visitor stops at', async ({ page }, testInfo) => {
    test.skip(!testInfo.project.use.isMobile, 'This covers screens without a pointer.');
    await setConnection(page, {});
    await page.goto('/');
    await page.evaluate(() => new Promise((resolve) => { setTimeout(resolve, 900); }));
    // No card is on the first screen.
    expect(await readPrerenders(page)).toEqual([]);

    const card = page.locator('.editorial-card').first();
    await card.evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await expect.poll(() => readPrerenders(page)).toEqual([[await card.getAttribute('href')]]);
  });

  test('a page built in the background waits for its visitor before contacting OneSignal', async ({ page }) => {
    await page.addInitScript(() => {
      let prerendering = true;
      Object.defineProperty(Document.prototype, 'prerendering', { configurable: true, get: () => prerendering });
      addEventListener('test:activate', () => {
        prerendering = false;
        document.dispatchEvent(new Event('prerenderingchange'));
      });
    });
    const external: string[] = [];
    page.on('request', (request) => {
      if (new URL(request.url()).hostname === 'cdn.onesignal.com') external.push(request.url());
    });
    await page.goto('/blog');
    await expect(page.locator('m3e-search-bar:defined')).toBeAttached();
    await page.evaluate(() => new Promise((resolve) => { setTimeout(resolve, 2500); }));
    expect(external).toEqual([]);
    await page.evaluate(() => dispatchEvent(new Event('test:activate')));
    await expect.poll(() => external.length).toBeGreaterThan(0);
  });
});
