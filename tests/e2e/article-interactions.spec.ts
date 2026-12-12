import { expect, test } from '@playwright/test';
import { mockThirdParties } from '../helpers/browser-fixtures';

test.beforeEach(async ({ page }) => {
  await mockThirdParties(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

test('article actions copy the current URL and open the keyboard-seekable narration player', async ({ page }) => {
  const audioRequests: { type: string; url: string }[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url()).pathname;
    if (/\/(?:FloatingAudioPlayer\..+\.js|full\..+\.mp3)$/.test(url)) {
      audioRequests.push({ type: request.resourceType(), url });
    }
  });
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
  expect(audioRequests).toEqual([]);

  await page.getByRole('button', { name: 'Copied' }).click();
  await page.locator('.article-share-menu-item.is-narration').click();
  const audio = page.locator('audio');
  await expect(audio).toHaveAttribute('src', /full\..+\.mp3$/);
  expect(audioRequests.some(({ url }) => url.includes('FloatingAudioPlayer.'))).toBe(true);
  const position = page.getByRole('slider', { name: 'Narration position' });
  await expect(position).toBeVisible();
  await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.readyState)).toBeGreaterThanOrEqual(1);
  await expect.poll(() => position.evaluate((input: HTMLInputElement) => Number(input.max))).toBeGreaterThan(0);
  await position.press('End');
  await expect.poll(() => position.evaluate((input: HTMLInputElement) => input.valueAsNumber)).toBeGreaterThan(0);
  await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => !element.seeking && element.currentTime > 0)).toBe(true);
  const seekedTime = await audio.evaluate((element: HTMLAudioElement) => element.currentTime);
  await page.getByRole('button', { name: 'Collapse narration player' }).click();
  await expect(position).toBeHidden();
  await expect(audio).toHaveAttribute('src', /full\..+\.mp3$/);
  await page.getByRole('button', { name: /^(Copied|Article actions)$/ }).click();
  await page.locator('.article-share-menu-item.is-narration').click();
  await expect(position).toBeVisible();
  expect(await audio.evaluate((element: HTMLAudioElement) => element.currentTime)).toBeCloseTo(seekedTime);
  expect(audioRequests.some(({ type, url }) => type === 'fetch' && url.endsWith('.mp3'))).toBe(false);

  await position.press('Home');
  await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => !element.seeking && element.currentTime < 0.1)).toBe(true);
  await page.getByRole('button', { name: 'Play narration' }).click();
  await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => !element.paused && element.currentTime > 0)).toBe(true);
  await expect(page.locator('.narration-word-active')).toHaveCount(1);
  await page.getByRole('button', { name: 'Collapse narration player' }).click();
  await page.getByRole('button', { name: 'Open narration player' }).click();
  await page.getByRole('button', { name: 'Pause narration' }).click();
  await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.paused)).toBe(true);
});

test('narration loading can be collapsed before the player downloads', async ({ page }) => {
  const { promise, resolve: releaseDownload } = Promise.withResolvers<void>();
  await page.route('**/FloatingAudioPlayer.*.js', async (route) => {
    await promise;
    await route.continue();
  });

  await page.goto('/post/01-my-first-post');
  const launcher = page.locator('.article-share-menu-item.is-narration');
  const player = page.getByRole('region', { name: 'Article narration' });
  try {
    await page.getByRole('button', { name: 'Article actions' }).click();
    await launcher.click();
    await expect(player.getByRole('status')).toHaveText('Loading narration');
    await expect.poll(() => player.locator('m3e-loading-indicator').evaluate((element) => Boolean(element.shadowRoot))).toBe(true);
    await player.getByRole('button', { name: 'Collapse narration player' }).click();
    await expect(player).toBeHidden();
  } finally {
    releaseDownload();
  }

  await expect(page.locator('audio')).toBeAttached();
  await expect(page.locator('audio')).not.toHaveAttribute('src');
  await page.getByRole('button', { name: 'Article actions' }).click();
  await launcher.click();
  await expect(player.getByRole('button', { name: 'Play narration' })).toBeVisible();
  await expect(page.locator('audio')).toHaveAttribute('src', /full\..+\.mp3$/);
  const englishSrc = await page.locator('audio').evaluate((audio) => audio.getAttribute('src') ?? '');
  await page.locator('m3e-button-segment[value="ar"]').click();
  await expect(player.getByText('Arabic narration')).toBeVisible();
  await expect.poll(() => page.locator('audio').getAttribute('src')).not.toBe(englishSrc);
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
