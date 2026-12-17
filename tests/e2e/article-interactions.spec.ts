import { expect, test } from '@playwright/test';
import { mockThirdParties } from '../helpers/browser-fixtures';

test.beforeEach(async ({ page }) => {
  await mockThirdParties(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

test('article actions copy the current URL', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (text: string) => {
          document.documentElement.dataset.copiedArticleUrl = text;
        },
      },
    });
  });

  await page.goto('/post/01-my-first-post');
  await page.getByRole('button', { name: 'Article actions' }).click();
  await page.locator('.article-share-menu-item.is-copy-link').click();
  await expect(page.locator('html')).toHaveAttribute('data-copied-article-url', page.url());
});

for (const slug of ['01-my-first-post', '02-steganography']) {
  test(slug + ' loads no audio until requested in either language', async ({ page }) => {
    const audioRequests: string[] = [];
    page.on('request', request => {
      if (request.url().includes('.mp3')) audioRequests.push(request.url());
    });
    await page.goto('/post/' + slug);
    const playback = page.locator('audio');
    const action = page.locator('.article-share-menu-item.is-narration');
    await expect(page.locator('.article-word').first()).toBeVisible();
    await expect(playback).toHaveCount(0);
    await expect(action).toHaveCount(1);
    await page.locator('m3e-button-segment[value="ar"]').click();
    await expect(page.locator('.article-content')).toHaveAttribute('dir', 'rtl');
    await expect(playback).toHaveCount(0);
    expect(audioRequests).toEqual([]);
    if (slug !== '02-steganography') return;

    const rgb = page.locator('.virtual-article bdi[dir="ltr"]').filter({ hasText: /^RGB$/ });
    await rgb.scrollIntoViewIfNeeded();
    const letters = await rgb.locator('.article-word').evaluateAll((nodes) =>
      nodes.map((node) => ({ text: node.textContent, x: node.getBoundingClientRect().left })));
    expect(letters.map(({ text }) => text)).toEqual(['R', 'G', 'B']);
    expect(letters[0].x).toBeLessThan(letters[1].x);
    expect(letters[1].x).toBeLessThan(letters[2].x);
  });
}

test('first post tracks cover the last and first words after a language switch', async ({ page }) => {
  await page.goto('/post/01-my-first-post');
  await page.getByRole('button', { name: 'Article actions' }).click();
  await page.locator('.is-narration').click();
  const audio = page.locator('audio');
  for (const ar of [false, true]) {
    if (ar) await page.locator('m3e-button-segment[value="ar"]').click();
    await expect.poll(() => audio.evaluate((a: HTMLAudioElement) => Math.floor(a.duration))).toBe(ar ? 46 : 45);
    const seek = (time: number) => audio.evaluate((a: HTMLAudioElement, t) => { a.currentTime = t; }, time);
    const active = page.locator('.virtual-article .narration-word-active');
    await seek(ar ? 46.5 : 45.25);
    await expect(active).toHaveText(ar ? 'متنوعة' : 'you');
    await seek(ar ? 2.14 : 2.4);
    await expect(active).toHaveText(ar ? 'يا' : 'Welcome');
    await seek(0.5);
    await expect(active).toHaveCount(0);
  }
});

test('Steganography narration follows forward and backward seeks in both languages', async ({ page }) => {
  await page.goto('/post/02-steganography');
  await page.getByRole('button', { name: 'Article actions' }).click();
  await page.locator('.article-share-menu-item.is-narration').click();
  const audio = page.locator('audio');
  const active = page.locator('.virtual-article .narration-word-active');
  for (const ar of [false, true]) {
    if (ar) await page.locator('m3e-button-segment[value="ar"]').click();
    await expect.poll(() => audio.evaluate((a: HTMLAudioElement) => Math.floor(a.duration))).toEqual(ar ? 685 : 660);
    await expect(page.locator('.audio-copy strong')).toHaveText(ar ? 'العربية' : 'English');
    await expect(page.locator('.audio-kicker')).toHaveText(ar ? 'استمع وتابع القراءة' : 'Listen along');
    await expect(page.locator('.audio-play-button')).toHaveAccessibleName(ar ? 'تشغيل القراءة الصوتية' : 'Play narration');
    await expect(page.locator('.audio-progress-row')).toHaveCSS('direction', 'ltr');
    await page.locator('.audio-play-button').click();
    await expect.poll(() => audio.evaluate((a: HTMLAudioElement) => a.currentTime)).toBeGreaterThan(0);
    await page.locator('.audio-play-button').click();
    const seek = (seconds: number) => audio.evaluate((a: HTMLAudioElement, s) => { a.currentTime = s; }, seconds);
    await seek(ar ? 671 : 649);
    await expect(active).toHaveText('pixel.r & 1');
    await expect(active).toHaveCSS('color', 'rgb(16, 15, 19)');
    await seek(ar ? 400 : 390);
    await expect(active.locator('.katex-html .mord').first()).toHaveCSS('color', 'rgb(16, 15, 19)');
    await seek(ar ? 386 : 373);
    await expect(active.locator('annotation')).toHaveText('2^1 = 2');
    await expect(active.locator('.katex-html .mord').first()).toHaveCSS('color', 'rgb(16, 15, 19)');
    await seek(ar ? 284 : 275);
    await expect(active).toHaveText('#FFC359');
    await expect(active.locator('.article-hex-chip-code')).toHaveCSS('color', 'rgb(16, 15, 19)');
  }
});

test('steganography renders math and resizes a responsive sandbox', async ({ page }) => {
  const externalFonts: string[] = [];
  await page.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, (route) => {
    externalFonts.push(route.request().url());
    return route.abort();
  });
  await page.setViewportSize({ width: 1100, height: 900 });
  await page.goto('/post/02-steganography');
  const section = page.getByRole('heading', { name: 'How To Hide A Pixel Inside A Pixel!' });
  await section.scrollIntoViewIfNeeded();
  await expect(page.locator('.article-content .katex').first()).toBeVisible();

  const sandbox = page.getByLabel('Interactive code sandbox').first();
  await sandbox.scrollIntoViewIfNeeded();
  await expect(sandbox).toHaveClass(/sandbox-ready/);
  await expect.poll(() => sandbox.contentFrame().locator('body').evaluate(() => (
    Array.from(document.fonts).some((face) => face.family.includes('Roboto Flex') && face.status === 'loaded')
  ))).toBe(true);
  expect(externalFonts).toEqual([]);
  const wideWidth = (await sandbox.boundingBox())?.width ?? 0;
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(async () => (await sandbox.boundingBox())?.width ?? 0).toBeLessThan(wideWidth);
  await expect.poll(async () => (await sandbox.boundingBox())?.height ?? 0).toBeGreaterThan(150);
});

test('a sandbox can recover from a failed first font transfer', async ({ page }) => {
  let interrupted = false;
  await page.route('**/*.woff2', (route) => {
    if (!interrupted && route.request().resourceType() === 'fetch') {
      interrupted = true;
      return route.abort();
    }
    return route.continue();
  });
  await page.goto('/post/02-steganography');
  // Virtual blocks can mount out of order. Keep the same demo targeted through hydration.
  const frame = page.locator('iframe[srcdoc*="pixel-canvas"]');
  await frame.scrollIntoViewIfNeeded();
  await expect(frame).toHaveClass(/sandbox-ready/);
  await expect.poll(() => frame.contentFrame().locator('body').evaluate(() =>
    Array.from(document.fonts).some((face) => face.family.includes('Roboto Flex') && face.status === 'loaded'),
  )).toBe(true);
  expect(interrupted).toBe(true);
});

test('steganography photo variants retain the exact original pixels', async ({ page }) => {
  await page.goto('/post/02-steganography');
  const cover = page.getByRole('img', { name: 'The original cover street photograph before the secret image is embedded' });
  await expect(cover).toHaveAttribute('src', /\/cover\..+\.png$/);
  await expect(cover.locator('..')).toHaveJSProperty('tagName', 'FIGURE');

  const specimens = page.locator('.article-content picture img');
  await expect(specimens).toHaveCount(2);

  for (const photo of await specimens.all()) {
    await photo.scrollIntoViewIfNeeded();
    const result = await photo.evaluate(async (image: HTMLImageElement) => {
      await image.decode();
      const fallback = new Image();
      fallback.src = image.src;
      await fallback.decode();

      const canvas = document.createElement('canvas');
      canvas.width = fallback.naturalWidth;
      canvas.height = fallback.naturalHeight;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('The canvas cannot read the image pixels');
      const getPixels = (source: HTMLImageElement) => {
        context.clearRect(0, 0, canvas.width, canvas.height);
        context.drawImage(source, 0, 0);
        return context.getImageData(0, 0, canvas.width, canvas.height).data;
      };
      const originalPixels = getPixels(fallback);
      const renderedPixels = getPixels(image);
      const differences = { changedChannels: 0, maxDelta: 0, first: null as number[] | null };
      for (let index = 0; index < originalPixels.length; index++) {
        const delta = Math.abs(renderedPixels[index] - originalPixels[index]);
        if (!delta) continue;
        differences.changedChannels++;
        differences.maxDelta = Math.max(differences.maxDelta, delta);
        differences.first ??= [index, originalPixels[index], renderedPixels[index]];
      }
      return {
        currentSrc: new URL(image.currentSrc).pathname,
        fallbackSrc: new URL(image.src).pathname,
        differences,
        sameDimensions: image.naturalWidth === canvas.width && image.naturalHeight === canvas.height,
      };
    });
    expect(result.currentSrc).toMatch(/\.webp$/);
    expect(result.fallbackSrc).toMatch(/\.png$/);
    expect(result.differences, result.fallbackSrc).toEqual({ changedChannels: 0, maxDelta: 0, first: null });
    expect(result.sameDimensions).toBe(true);
  }
});
