import { expect, test, type Request } from '@playwright/test';
import { mockThirdParties } from '../helpers/browser-fixtures';

const palettes = [
  { slug: '01-my-first-post', primary: '#58d4f7', secondary: '#344a52' },
  { slug: '02-steganography', primary: '#e9be43', secondary: '#51462a' },
];

test('published articles preserve the original palette before and after hydration', async ({ baseURL, browser, page }) => {
  await mockThirdParties(page);
  const staticContext = await browser.newContext({ baseURL, javaScriptEnabled: false });
  try {
    const staticPage = await staticContext.newPage();
    for (const { slug, primary, secondary } of palettes) {
      const path = `/post/${slug}`;
      for (const target of [staticPage, page]) {
        const coverRequests: string[] = [];
        const trackCover = (request: Request) => {
          const url = new URL(request.url());
          if (/\/banner\.[\w-]+\.webp$/.test(url.pathname)) coverRequests.push(url.href);
        };
        target.on('request', trackCover);
        try {
          await target.goto(path);
          const cover = target.locator('.post-banner');
          await expect(cover).toHaveCount(1);
          await expect(cover).toHaveCSS('background-image', /url\(.*banner/);
          await expect(cover).toHaveCSS('background-size', /^cover(?:, cover)?$/);
          await expect(cover).toHaveCSS('mask-image', /linear-gradient/);
          const coverUrl = await cover.evaluate((element) => {
            const value = getComputedStyle(element).backgroundImage;
            // The picture comes first and covers its small preview.
            return new URL(/^url\(["']?([^"')]+)/.exec(value)![1]!, document.baseURI).href;
          });
          const hint = target.locator('head link[rel="preload"][as="image"]');
          await expect(hint).toHaveAttribute('href', new URL(coverUrl).pathname);
          await expect(hint).toHaveAttribute('fetchpriority', 'low');
          const theme = target.locator('.article-dynamic-theme');
          if (target === page) await expect(target.locator('.article-content .article-word').first()).toHaveAttribute('data-article-word-index', '0');
          await expect(theme).toHaveCSS('--md-sys-color-primary-container', primary);
          await expect(theme).toHaveCSS('--md-sys-color-secondary-container', secondary);
          await expect(target.locator('.navbar-toggle')).toHaveCSS('--md-sys-color-secondary-container', primary);
          expect(coverRequests).toEqual([coverUrl]);
        } finally {
          target.off('request', trackCover);
        }
      }
    }
    await expect(page.locator('.article-toc-theme-portal m3e-theme')).toHaveCSS('--md-sys-color-secondary-container', '#51462a');
  } finally {
    await staticContext.close();
  }
});
