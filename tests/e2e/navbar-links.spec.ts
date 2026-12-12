import { expect, test } from '@playwright/test';
import { mockThirdParties } from '../helpers/browser-fixtures';

test.beforeEach(async ({ page }) => {
  await mockThirdParties(page);
});

test('navigation controls have their finished geometry before component registration', async ({ browser, baseURL, page }) => {
  const staticContext = await browser.newContext({ baseURL, javaScriptEnabled: false, colorScheme: 'dark' });
  try {
    const staticPage = await staticContext.newPage();
    for (const width of [1440, 390]) {
      for (const target of [staticPage, page]) {
        await target.setViewportSize({ width, height: 844 });
        await target.goto('/post/01-my-first-post');
        await expect.poll(() => target.evaluate(() => document.fonts.status)).toBe('loaded');
      }

      const selector = width > 768 ? '.navbar-links .nav-button' : '.navbar-toggle';
      await expect(page.locator(selector).first().and(page.locator(':defined'))).toBeAttached();
      const readGeometry = (target: typeof page) => target.locator(selector).evaluateAll((controls) => (
        controls.map((control) => {
          const { width, height } = control.getBoundingClientRect();
          return [Math.round(width), Math.round(height)];
        })
      ));
      expect(await readGeometry(staticPage)).toEqual(await readGeometry(page));
    }
  } finally {
    await staticContext.close();
  }
});

test('desktop navigation works while JavaScript is unavailable', async ({ browser, baseURL }) => {
  const context = await browser.newContext({
    baseURL,
    javaScriptEnabled: false,
    viewport: { width: 1440, height: 900 },
  });
  try {
    const page = await context.newPage();
    await page.goto('/');
    await page.locator('.navbar-links .navigation-fallback-link[href="/blog"]').press('Enter');
    await expect(page).toHaveURL(/\/blog$/);
    await expect(page.getByRole('heading', { level: 1, name: 'All Articles' })).toBeVisible();
    await page.locator('.blog-result-card').first().click();
    await expect(page).toHaveURL(/\/post\//);
    await page.locator('.post-back-link .navigation-fallback-link').press('Enter');
    await expect(page).toHaveURL(/\/blog$/);
  } finally {
    await context.close();
  }
});

test('mobile navigation and photo back links work before modules arrive', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 650 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/_astro/*.js', (route) => route.abort());
  await page.goto('/');
  const opener = page.locator('[data-mobile-menu-open]:not(:defined)');
  await opener.press('Enter');
  const menu = page.getByRole('dialog', { name: 'Mobile navigation' });
  await expect(menu).toBeVisible();
  await expect(page.locator('html')).toHaveCSS('overflow-y', 'hidden');
  await page.keyboard.press('Escape');
  await expect(opener).toBeFocused();
  await expect(page.locator('html')).not.toHaveCSS('overflow-y', 'hidden');
  await opener.click();
  await menu.locator('a[href="/photography"]').click();
  await expect(page).toHaveURL(/\/photography$/);
  await page.locator('.photo-catalog-card').first().click();
  await page.locator('.back-link a[href="/photography"]').click();
  await page.locator('.back-link a[href="/"]').click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('.greeting-title')).toBeVisible();
});

test('navbar starts native navigation while the selected button is still animating', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const navbar = page.getByRole('navigation', { name: 'Primary navigation' });
  const blog = navbar.locator('.nav-button[href="/blog"]');
  await expect(blog).toHaveRole('link');
  await expect(blog).toBeVisible();
  const requested = page.waitForRequest((request) => request.isNavigationRequest() && new URL(request.url()).pathname === '/blog');
  const feedback = await blog.evaluate(async (element) => {
    await customElements.whenDefined('m3e-button');
    await (element as HTMLElement & { updateComplete: Promise<unknown> }).updateComplete;
    const started = Date.now();
    (element as HTMLElement).click();
    const selected = element.hasAttribute('selected');
    const ripple = element.shadowRoot?.querySelector('m3e-ripple') as (HTMLElement & { visible?: boolean }) | null;
    return { started, selected, ripple: ripple?.visible, pathname: location.pathname };
  });

  const navigation = await requested;
  expect(feedback).toMatchObject({ selected: true, ripple: true, pathname: '/' });
  // A stalled response must not delay the request until after the 450 ms ripple.
  await navigation.response();
  const requestStart = navigation.timing().startTime;
  expect(requestStart - feedback.started).toBeLessThan(350);
  await expect(page).toHaveURL(/\/blog$/);
  await expect(blog).toHaveAttribute('aria-current', 'page');
  await page.goBack();
  const home = navbar.locator('.nav-button[href="/"]');
  await expect(home).toHaveAttribute('selected');
  await expect(blog).not.toHaveAttribute('selected');

  await home.press('Enter');
  await expect(home).toHaveAttribute('selected');
  await blog.press('Enter');
  await expect(page).toHaveURL(/\/blog$/);
});

test('opening the mobile menu warms destination documents once without visiting them', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'connection', { value: { effectiveType: '4g', saveData: false } });
  });
  const destinations: string[] = [];
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (['/blog', '/photography', '/portfolio'].includes(path)) destinations.push(path);
  });
  await page.goto('/');
  const opener = page.locator('[data-mobile-menu-open]');
  await expect(opener.and(page.locator(':defined'))).toBeAttached();
  expect(destinations).toEqual([]);
  await opener.click();
  const supported = await page.evaluate(() => document.createElement('link').relList.supports('prefetch'));
  const expected = supported ? ['/blog', '/photography', '/portfolio'] : [];
  await expect.poll(() => [...destinations].sort()).toEqual(expected);
  await page.keyboard.press('Escape');
  await opener.click();
  await expect(opener).toHaveAttribute('aria-expanded', 'true');
  expect(destinations.sort()).toEqual(expected);
  await expect(page).toHaveURL('/');
});

test('Data Saver keeps the mobile menu free of speculative downloads', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'connection', { value: { effectiveType: '4g', saveData: true } });
  });
  const paths: string[] = [];
  page.on('request', (request) => paths.push(new URL(request.url()).pathname));
  await page.goto('/');
  await page.locator('[data-mobile-menu-open]').click();
  await expect(page.locator('[data-mobile-menu-close]')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-mobile-menu-open]')).toBeFocused();
  expect(paths.filter((path) => ['/blog', '/photography', '/portfolio'].includes(path))).toEqual([]);
});

test('mobile navigation links still follow the selected route with reduced motion', async ({ page }, testInfo) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const opener = page.locator('[data-mobile-menu-open]');
  if (testInfo.project.use.hasTouch) await opener.tap();
  else await opener.click();
  const menu = page.getByRole('dialog', { name: 'Mobile navigation' });
  const photography = menu.getByRole('link', { name: 'Photography', exact: true });
  if (testInfo.project.use.hasTouch) await photography.tap();
  else await photography.click();
  await expect(page).toHaveURL(/\/photography$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Light, Places, People, Small Moments');
  await expect(menu).toBeHidden();
});

test('modifier-click opens a new tab without changing the current selection', async ({ browserName, context, page }, testInfo) => {
  test.skip(browserName === 'webkit' || Boolean(testInfo.project.use.isMobile), 'Desktop Chromium and Firefox support modifier-click in this browser suite.');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const navbar = page.getByRole('navigation', { name: 'Primary navigation' });
  const popup = context.waitForEvent('page');
  await navbar.locator('.nav-button[href="/blog"]').click({ modifiers: ['ControlOrMeta'] });
  const newTab = await popup;
  await expect(newTab).toHaveURL(/\/blog$/);
  await expect(navbar.locator('.nav-button[href="/"]')).toHaveAttribute('selected');
  await newTab.close();
});

test('returning from an article restores the archive position', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 500 });
  await page.goto('/blog');
  const card = page.locator('.blog-result-card').last();
  await expect(page.locator('m3e-search-bar:defined')).toBeAttached();
  await page.evaluate(async () => { await document.fonts.ready; });
  await card.evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  await card.click();
  await expect(page).toHaveURL(/\/post\//);
  await expect(page.locator('.post-back-link:defined')).toBeVisible();
  await page.locator('.post-back-link').click();
  await expect(page).toHaveURL(/\/blog$/);
  await expect.poll(() => page.evaluate(() => {
    const scrollRoot = document.scrollingElement!;
    const maxScroll = scrollRoot.scrollHeight - scrollRoot.clientHeight;
    return Math.abs(window.scrollY - Math.min(history.state.archivePosition.scrollY, maxScroll));
  })).toBeLessThan(1);
  await page.goForward();
  await expect(page).toHaveURL(/\/post\//);
});

test('article navigation uses one entrance fade', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/blog');
  await page.locator('.blog-result-card').first().click();
  await expect(page).toHaveURL(/\/post\//);
  await expect(page.locator('html')).toHaveAttribute('data-article-entry', '');
  await expect(page.locator('.article-header')).toHaveCSS('animation-name', 'none');
  await expect(page.locator('.post-view')).toHaveCSS('animation-name', /^(?:none|article-document-enter)$/);
  await expect(page.locator('.post-back-link:defined')).toBeVisible();
  await page.locator('.post-back-link').click();
  await expect(page).toHaveURL(/\/blog$/);
  // A browser may reuse the already-painted archive from its back-forward cache.
  await expect(page.locator('.blog-page')).toBeVisible();
});
