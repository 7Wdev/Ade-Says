import { expect, test } from '@playwright/test';
import { mockThirdParties } from '../helpers/browser-fixtures';

test.beforeEach(async ({ page }) => {
  await mockThirdParties(page);
});

test('static routes expose server-rendered landmarks and canonical metadata', async ({ page }) => {
  const routes: Array<
    | { canonical: string; heading: string; path: string }
    | { canonical: string; headingSelector: string; path: string }
  > = [
    { canonical: '/', headingSelector: '.greeting-title', path: '/' },
    { canonical: '/blog', heading: 'All Articles', path: '/blog' },
    {
      canonical: '/photography',
      heading: 'Light, Places, People, Small Moments',
      path: '/photography',
    },
    { canonical: '/portfolio', heading: 'Portfolio', path: '/portfolio' },
  ];

  for (const route of routes) {
    const response = await page.goto(route.path);
    expect(response?.ok()).toBe(true);
    await expect(page.getByRole('main')).toBeVisible();
    const heading = 'headingSelector' in route
      ? page.locator(route.headingSelector)
      : page.getByRole('heading', { level: 1, name: route.heading });
    await expect(heading).toBeVisible();
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      `https://ade-says.vercel.app${route.canonical}`,
    );
  }

  await page.goto('/portfolio');
  await expect(page.locator('astro-island')).toHaveCount(0);

  await page.goto('/blog');
  await page.evaluate(() => document.fonts.load(
    '400 24px "Material Symbols Rounded"',
    'arrow_back',
  ));
  await expect.poll(() => page.evaluate(() => Array.from(document.fonts).some((font) => (
    font.family.replaceAll('"', '') === 'Material Symbols Rounded'
      && font.status === 'loaded'
  )))).toBe(true);
});

test('mobile navigation traps focus, closes with Escape, and restores focus', async ({ page }) => {
  await page.setViewportSize({ height: 844, width: 390 });
  await page.goto('/');

  const openButton = page.locator('[data-mobile-menu-open]');
  const overlay = page.locator('#mobile-navigation');
  await openButton.click();

  await expect(overlay).toHaveClass(/is-open/);
  await expect(overlay).toHaveAttribute('aria-hidden', 'false');
  await expect(page.locator('body')).toHaveClass(/mobile-menu-open/);
  await expect.poll(() => page.evaluate(() => (
    document.querySelector('#mobile-navigation')?.contains(document.activeElement) ?? false
  ))).toBe(true);
  await page.keyboard.press('Shift+Tab');
  await expect(overlay.getByRole('link', { name: 'Portfolio' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(overlay.getByRole('button', { name: 'Close navigation menu' })).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(overlay).not.toHaveClass(/is-open/);
  await expect(page.locator('body')).not.toHaveClass(/mobile-menu-open/);
  await expect(openButton).toBeFocused();
});

test('blog search fetches lazily and preserves pending, hit, and empty states', async ({ page }) => {
  let searchIndexRequests = 0;
  await page.route('**/search-index.json', async (route) => {
    searchIndexRequests += 1;
    await new Promise((resolve) => setTimeout(resolve, 150));
    await route.continue();
  });
  await page.goto('/blog');

  const searchInput = page.getByLabel('Search the archive');
  await expect(searchInput).toBeVisible();
  expect(searchIndexRequests).toBe(0);

  await searchInput.focus();
  await expect(page.getByText('Searching articles')).toBeVisible();
  await expect.poll(() => searchIndexRequests).toBe(1);
  await searchInput.fill('steganograpy');
  await expect(page.locator('[data-post-id="02-steganography"]')).toBeVisible();
  await expect(page.locator('[data-post-id="01-my-first-post"]')).toBeHidden();

  await searchInput.clear();
  await expect(page.locator('[data-post-id="01-my-first-post"]')).toBeVisible();
  await searchInput.fill('yellow delivery truck');
  await expect(page.locator('[data-post-id="02-steganography"]')).toBeVisible();
  await expect(page.locator('[data-post-id="01-my-first-post"]')).toBeHidden();

  await searchInput.fill('zzqxjvplmokn');
  await expect(page.getByRole('heading', { name: 'No matches yet' })).toBeVisible();
});

for (const catalog of ['barcelona', 'freiburg-strassburg-colmar-munich', 'crete']) {
  test(`${catalog} lightbox locks scrolling and restores focus after Escape`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(`/photography/${catalog}`);
    await expect(page.locator('.gallery-photo-shell').first()).toBeVisible();
    const canonical = page.locator('link[rel="canonical"]');
    await expect(canonical).toHaveCount(1);
    await expect(canonical).toHaveAttribute('href', `https://ade-says.vercel.app/photography/${catalog}`);
    await expect(page.locator('head script[type="application/ld+json"]')).toHaveCount(2);
    await page.locator('.photo-masonry-frame').evaluate((frame) => {
      const frameTop = frame.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({ behavior: 'instant', top: frameTop });
    });
    await expect.poll(() => page.locator('.gallery-photo-shell').evaluateAll((photos) => (
      photos.some((candidate) => {
        const bounds = candidate.getBoundingClientRect();
        return bounds.bottom > 0
          && bounds.right > 0
          && bounds.top < window.innerHeight
          && bounds.left < window.innerWidth;
      })
    ))).toBe(true);
    const scrollBeforeOpening = await page.evaluate(() => window.scrollY);
    const openedPhotoLabel = await page.locator('.gallery-photo-shell').evaluateAll((photos) => {
      const photo = photos.find((candidate) => {
        const bounds = candidate.getBoundingClientRect();
        return bounds.bottom > 0
          && bounds.right > 0
          && bounds.top < window.innerHeight
          && bounds.left < window.innerWidth;
      }) as HTMLButtonElement | undefined;

      if (!photo) throw new Error('No gallery photo intersects the viewport.');
      // Activate without moving focus, as Safari can do on a button click.
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      photo.click();
      return photo.getAttribute('aria-label') ?? '';
    });

    const dialog = page.locator('.photo-lightbox');
    await expect(dialog).toBeVisible();
    await expect(page.locator('body')).toHaveClass(/photo-viewer-open/);
    await expect.poll(() => page.evaluate(() => (
      document.querySelector('.photo-lightbox-panel')?.contains(document.activeElement) ?? false
    ))).toBe(true);
    const closePhoto = dialog.getByRole('button', { name: 'Close photo' });
    await page.keyboard.press('Shift+Tab');
    await expect(closePhoto).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(closePhoto).toBeFocused();

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(page.locator('body')).not.toHaveClass(/photo-viewer-open/);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(scrollBeforeOpening);
    await expect.poll(() => page.evaluate((ariaLabel) => (
      document.activeElement?.getAttribute('aria-label') === ariaLabel
    ), openedPhotoLabel)).toBe(true);
  });
}

test('article keeps language, bookmark, narration, and discussion contracts', async ({ page }) => {
  await page.goto('/post/01-my-first-post');
  await expect(page.getByRole('heading', { level: 1, name: 'My first post!' })).toBeVisible();
  await expect(page.locator('audio')).toHaveCount(0);
  await expect(page.locator('.giscus[data-post-id="01-my-first-post"]')).toBeAttached();

  const firstWord = page.locator('.narration-word').first();
  await firstWord.click({ clickCount: 3 });
  await expect(firstWord).toHaveAttribute('data-bookmark-state', /entering|active/);
  await expect.poll(() => page.evaluate(() => (
    localStorage.getItem('ade-says:article-word-bookmarks:v1')
  ))).toContain('wordIndex');

  await page.locator('.lang-switcher m3e-button-segment').filter({ hasText: 'عر' }).click();
  await expect(page.locator('.article-header')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('.article-content')).toHaveAttribute('dir', 'rtl');
  const heading = page.getByRole('heading', { level: 1 });
  await expect(heading).not.toHaveText('My first post!');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
  const socialTitle = page.locator('meta[property="og:title"]');
  await expect(socialTitle).toHaveCount(1);
  await expect(socialTitle).toHaveAttribute('content', new RegExp(await heading.innerText()));
  await expect(page.locator('head script[type="application/ld+json"]')).toHaveCount(2);

  await page.locator('.lang-switcher m3e-button-segment').filter({ hasText: 'EN' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(socialTitle).toHaveAttribute('content', /My first post!/);
});

test('invalid routes render the styled noindex document', async ({ page }) => {
  for (const path of ['/route-that-does-not-exist', '/post/unknown', '/photography/unknown']) {
    const response = await page.goto(path);
    expect(response?.status()).toBe(404);
    await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex,follow');
  }
});

test('critical routes remain usable without WebGL or observer APIs', async ({ page }) => {
  await page.addInitScript(() => {
    Reflect.deleteProperty(window, 'IntersectionObserver');
    Reflect.deleteProperty(window, 'ResizeObserver');
    const nativeGetContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function getContext(
      this: HTMLCanvasElement,
      contextId: string,
      ...args: unknown[]
    ) {
      if (contextId === 'webgl' || contextId === 'webgl2') {
        return null;
      }
      return Reflect.apply(nativeGetContext, this, [contextId, ...args]);
    } as typeof HTMLCanvasElement.prototype.getContext;
  });

  await page.goto('/');
  await expect(page.locator('.greeting-title')).toBeVisible();
  await page.goto('/photography/barcelona');
  await expect(page.locator('.gallery-photo-image').first()).toHaveAttribute('loading', 'lazy');
  await expect(page.locator('.gallery-photo-image').first()).toHaveAttribute('src', /\/thumbs\/.+\.webp$/);
  await page.goto('/post/02-steganography');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Steganography');
});
