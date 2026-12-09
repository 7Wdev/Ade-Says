import { expect, test, type Page } from '@playwright/test';
import sharp from 'sharp';

async function openHome(page: Page) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    Math.random = () => 0.21;
  });
  await page.goto('/');
  const supportsWebGL = await page.evaluate(() => Boolean(
    document.createElement('canvas').getContext('webgl'),
  ));
  test.skip(!supportsWebGL, 'WebGL is unavailable in this browser environment');
  return page.locator('[data-home-background]');
}

async function measureColoredPixels(page: Page) {
  // Sample the area below the navigation and above the greeting, with the canvas visible.
  const width = await page.evaluate(() => window.innerWidth);
  const screenshot = await page.screenshot({
    clip: { x: Math.round(width * 0.16), y: 120, width: Math.round(width * 0.68), height: 95 },
  });
  const pixels = await sharp(screenshot).removeAlpha().raw().toBuffer();
  let litPixels = 0;
  for (let index = 0; index < pixels.length; index += 3) {
    const red = pixels[index];
    const green = pixels[index + 1];
    const blue = pixels[index + 2];
    if (Math.max(red, green, blue) - Math.min(red, green, blue) >= 35) litPixels += 1;
  }
  return litPixels / (pixels.length / 3);
}

async function expectSparsePixels(page: Page) {
  // The worker can report readiness before the browser composites its first frame.
  let coloredShare = 0;
  await expect.poll(async () => {
    coloredShare = await measureColoredPixels(page);
    return coloredShare;
  }).toBeGreaterThan(0.005);
  expect(coloredShare).toBeLessThan(0.45);
}

test('home WebGL leaves dark space between the colored pixels', async ({ browserName, page }) => {
  const canvas = await openHome(page);
  await expect(canvas).toHaveAttribute('data-pixel-renderer', browserName === 'chromium' ? 'worker' : /worker|main/);
  await expectSparsePixels(page);
});

test('home WebGL recovers if the rendering worker fails to load', async ({ page }) => {
  await page.route('**/pixel-blast-worker*.js', (route) => route.abort());
  const canvas = await openHome(page);
  await expect(canvas).toHaveAttribute('data-pixel-renderer', 'main');
  await expectSparsePixels(page);
});
