import { expect, test } from '@playwright/test';
import sharp from 'sharp';

test('portrait clips the animated silk to its silhouette and keeps the photo visible', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    const originalDraw = WebGLRenderingContext.prototype.drawArrays;
    WebGLRenderingContext.prototype.drawArrays = function (...args) {
      originalDraw.apply(this, args);
      const canvas = this.canvas;
      if (canvas instanceof HTMLCanvasElement && canvas.hasAttribute('data-portrait-silk')) {
        canvas.dataset.webglFrame = 'drawn';
      }
    };
  });
  await page.goto('/');
  const portrait = page.getByRole('img', { name: 'Ade Issawe portrait' });
  await portrait.scrollIntoViewIfNeeded();
  await expect(portrait).toBeVisible();
  await expect(portrait.locator('svg image')).toHaveCount(2);
  await expect(portrait.locator('svg image').first()).toHaveAttribute('href', /dev.*\.webp/);
  await expect(portrait.locator('foreignObject')).toHaveCount(0);
  const supportsWebGL = await page.evaluate(() => Boolean(
    document.createElement('canvas').getContext('webgl'),
  ));
  if (supportsWebGL) {
    const canvas = portrait.locator('[data-portrait-silk]');
    await expect(canvas).toHaveAttribute('data-webgl-frame', 'drawn');
    const size = await canvas.evaluate((element: HTMLCanvasElement) => ({
      width: element.width,
      height: element.height,
      deviceScale: Math.min(window.devicePixelRatio, 1.35),
      maskWidth: element.parentElement?.clientWidth ?? 0,
      maskHeight: element.parentElement?.clientHeight ?? 0,
    }));
    expect(size.width).toBeCloseTo(Math.round(size.maskWidth * size.deviceScale), 0);
    expect(size.height).toBeCloseTo(Math.round(size.maskHeight * size.deviceScale), 0);
    const unchanged = await canvas.evaluate((element: HTMLCanvasElement) => {
      element.dataset.webglFrame = 'idle';
      for (let i = 0; i < 10; i++) window.dispatchEvent(new Event('resize'));
      return element.dataset.webglFrame;
    });
    expect(unchanged).toBe('idle');
  }

  const { data, info } = await sharp(await portrait.screenshot()).removeAlpha().raw().toBuffer({
    resolveWithObject: true,
  });
  const greenAt = (x: number, y: number) => {
    const offset = (Math.floor(y * info.height) * info.width + Math.floor(x * info.width)) * info.channels;
    return data[offset + 1] - Math.max(data[offset], data[offset + 2]);
  };

  // The top corners should reveal the charcoal card while the silk is visible beside the head.
  expect(greenAt(0.04, 0.04)).toBeLessThan(10);
  expect(greenAt(0.96, 0.04)).toBeLessThan(10);
  const silkSamples = [0.18, 0.24, 0.76, 0.82].flatMap((x) => (
    [0.20, 0.27, 0.34].map((y) => greenAt(x, y))
  ));
  expect(Math.max(...silkSamples)).toBeGreaterThan(15);
});
