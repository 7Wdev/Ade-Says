import { expect, type Page } from '@playwright/test';

const FIXED_TIMESTAMP = Date.UTC(2026, 3, 28, 12, 0, 0);

/** Prevents external integrations from introducing nondeterminism or network traffic. */
export async function mockThirdParties(page: Page): Promise<void> {
  await page.addInitScript(() => {
    class MockNotification {
      static permission: NotificationPermission = 'default';
    }

    Object.defineProperty(window, 'Notification', {
      configurable: true,
      value: MockNotification,
    });
  });

  await page.route('https://cdn.onesignal.com/**', async (route) => {
    await route.fulfill({ body: '', contentType: 'application/javascript', status: 200 });
  });
  await page.route('https://giscus.app/**', async (route) => {
    await route.fulfill({ body: '<!doctype html><title>Mock discussion</title>', status: 200 });
  });
}

/** Freezes time without replacing timers, animation frames, or browser scheduling. */
export async function freezeBrowserClock(page: Page): Promise<void> {
  await page.addInitScript((fixedTimestamp) => {
    const NativeDate = Date;
    class FixedDate extends NativeDate {
      constructor(value?: string | number | Date) {
        super(value instanceof NativeDate ? value.getTime() : value ?? fixedTimestamp);
      }

      static now(): number {
        return fixedTimestamp;
      }
    }

    Object.defineProperty(window, 'Date', { configurable: true, value: FixedDate });
  }, FIXED_TIMESTAMP);
}

/** Waits for the gallery's clipped, in-view tiles to finish decoding. */
async function stabilizeGalleryPhotos(gallery: ReturnType<Page['locator']>) {
  await expect(gallery.locator('.photo-masonry-canvas')).toBeAttached();
  await expect.poll(() => gallery.evaluate(async (element) => {
    const top = element.querySelector('.photo-masonry-frame')?.getBoundingClientRect().top ?? 0;
    const tiles = Array.from(element.querySelectorAll('.gallery-photo-shell'));
    const visibleImages = tiles.flatMap((tile) => {
      const bounds = tile.getBoundingClientRect();
      const image = tile.querySelector('img');
      return image && bounds.bottom > Math.max(top, 0) && bounds.top < innerHeight ? [image] : [];
    });
    if (!visibleImages.length || visibleImages.some((image) => !image.parentElement?.classList.contains('is-loaded'))) {
      return false;
    }
    await Promise.all(visibleImages.map((image) => image.decode().catch(() => undefined)));
    return visibleImages.every((image) => image.naturalWidth > 0);
  })).toBe(true);
}

/** Waits for self-hosted fonts and disables decorative motion before screenshots. */
export async function stabilizeVisualPage(page: Page): Promise<void> {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(async () => {
    await customElements.whenDefined('m3e-icon');
    await document.fonts.load('400 24px "Material Symbols Rounded"', 'arrow_back');
    await document.fonts.ready;
  });
  await page.addStyleTag({
    content: `
      *, *::before, *::after {
        animation: none !important;
        caret-color: transparent !important;
        scroll-behavior: auto !important;
        transition: none !important;
      }

      canvas,
      .giscus,
      .article-bookmark-toast {
        visibility: hidden !important;
      }
    `,
  });
  await expect(page.locator('main')).toBeVisible();

  const cover = page.locator('.post-banner');
  if (await cover.count()) {
    await cover.evaluate(async (element) => {
      const background = getComputedStyle(element).backgroundImage;
      const src = background.match(/^url\("([^"]*)"\)/)?.[1];
      if (!src) throw new Error('Article cover is missing its background image');
      const image = new Image();
      image.src = src;
      await image.decode();
    });
  }

  const gallery = page.locator('.gallery-page');
  if (await gallery.count()) await stabilizeGalleryPhotos(gallery);
}
