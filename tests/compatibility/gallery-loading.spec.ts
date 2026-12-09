import { expect, test } from '@playwright/test';

test('Crete gallery loads nearby thumbnails and requests more on scroll', async ({ page }) => {
  const requestedImages = new Set<string>();
  page.on('request', (request) => {
    if (request.resourceType() === 'image') requestedImages.add(new URL(request.url()).pathname);
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/photography/crete');

  const waitForVisiblePhotos = async () => {
    await expect.poll(() => page.locator('.gallery-photo-image').evaluateAll((images) => {
      const frame = document.querySelector('.photo-masonry-frame');
      if (!frame) return 0;
      const { top: frameTop, bottom: frameBottom } = frame.getBoundingClientRect();
      const visible = (images as HTMLImageElement[]).filter((image) => {
        const { top, bottom } = image.getBoundingClientRect();
        return bottom > Math.max(0, frameTop) && top < Math.min(window.innerHeight, frameBottom);
      });
      return visible.every((image) => image.naturalWidth > 0) ? visible.length : 0;
    })).toBeGreaterThan(0);
  };

  await waitForVisiblePhotos();
  const startupThumbnails = [...requestedImages].filter((path) => path.startsWith('/crete/thumbs/'));
  const tileImages = page.locator('.gallery-photo-image');
  const [mounted, assigned] = await Promise.all([tileImages.count(), tileImages.and(page.locator('[src]')).count()]);
  expect(assigned).toBeLessThan(mounted);

  await page.evaluate(() => window.scrollTo({ behavior: 'instant', top: 4000 }));
  await waitForVisiblePhotos();
  expect([...requestedImages].filter((path) => path.startsWith('/crete/thumbs/')).length).toBeGreaterThan(startupThumbnails.length);
  expect([...requestedImages].filter((path) => /^\/crete\/[^/]+\.(?:jpe?g|png)$/i.test(path))).toEqual([]);
});
