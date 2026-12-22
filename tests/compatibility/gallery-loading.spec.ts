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

test('moving gallery recovers missed observer and image events and stops shimmering', async ({ page }) => {
  await page.addInitScript(() => {
    window.IntersectionObserver = class extends IntersectionObserver {
      override observe(target: Element) {
        if (!target.matches('.gallery-photo-image')) super.observe(target);
      }
    };
    document.addEventListener('load', (event) => {
      if (event.target instanceof HTMLImageElement && event.target.matches('.gallery-photo-image')) {
        event.stopImmediatePropagation();
      }
    }, true);
  });
  await page.goto('/photography/crete');
  for (const top of [500, 4400, 500]) {
    await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), top);
    await expect.poll(() => page.locator('.gallery-photo-motion').evaluateAll((tiles) => {
      const visible = tiles.filter((tile) => {
        const bounds = tile.getBoundingClientRect();
        return bounds.top < innerHeight && bounds.bottom > 0;
      });
      return visible.length > 0 && visible.every((tile) => {
        const skeleton = tile.querySelector('.gallery-photo-skeleton')!;
        const photo = tile.querySelector('img')!;
        return photo.naturalWidth > 0 && getComputedStyle(photo).opacity === '1'
          && getComputedStyle(skeleton).visibility === 'hidden' && !skeleton.getAnimations().length;
      });
    })).toBe(true);
  }
});

test('lightbox reveals a loaded original even if decode never settles', async ({ page }) => {
  await page.addInitScript(() => {
    const decode = HTMLImageElement.prototype.decode;
    HTMLImageElement.prototype.decode = function () {
      return this.matches('.photo-lightbox-image') ? new Promise<void>(() => {}) : decode.call(this);
    };
  });
  await page.goto('/photography/crete');
  const tile = page.locator('.gallery-photo-motion.is-loaded').first();
  for (let i = 0; i < 2; i++) {
    await tile.evaluate((node) => node.parentElement!.click());
    await expect(page.locator('.photo-lightbox-image')).toHaveCSS('opacity', '1');
    await expect(page.locator('.photo-lightbox-loader')).toBeHidden();
    await expect(page.locator('.photo-lightbox-loader m3e-loading-indicator')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(page.locator('.photo-lightbox')).toHaveCount(0);
  }
});

test('a transient thumbnail failure retries the same WebP once', async ({ page }) => {
  let interrupted = '';
  let attempts = 0;
  await page.route('**/crete/thumbs/*.webp', (route) => {
    interrupted ||= route.request().url();
    if (route.request().url() === interrupted && ++attempts === 1) return route.abort();
    return route.continue();
  });
  await page.goto('/photography/crete');
  await expect.poll(() => attempts).toBe(2);
  const path = new URL(interrupted).pathname;
  await expect(page.locator(`.gallery-photo-image[src="${path}"]`).first()).toHaveCSS('opacity', '1');
  expect(attempts).toBe(2);
});

test('failed original keeps the preview and can recover on reopen', async ({ page }) => {
  await page.route('**/barcelona/*.jpg', (route) => route.abort(), { times: 1 });
  await page.goto('/photography/barcelona');
  const tile = page.locator('.gallery-photo-motion.is-loaded').first();
  await tile.evaluate((node) => node.parentElement!.click());
  await expect(page.locator('.photo-lightbox-preview')).toHaveCSS('opacity', '1');
  await expect(page.locator('.photo-lightbox-loader')).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(page.locator('.photo-lightbox')).toHaveCount(0);
  await tile.evaluate((node) => node.parentElement!.click());
  await expect(page.locator('.photo-lightbox-image')).toHaveCSS('opacity', '1');
});
