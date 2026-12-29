import { expect, test } from '@playwright/test';
import sharp from 'sharp';

test('portrait clips the animated silk to its silhouette and keeps the photo visible', async ({ browserName, page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    const post = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (this: Worker, message: unknown, ...args: unknown[]) {
      if (message && typeof message === 'object' && 'type' in message && message.type === 'resize' && 'size' in message) {
        const root = document.documentElement;
        root.dataset.silkResizes = String(Number(root.dataset.silkResizes ?? 0) + 1);
      }
      Reflect.apply(post, this, [message, ...args]);
    } as typeof post;
  });
  await page.goto('/');
  const portrait = page.getByRole('img', { name: 'Ade Issawe portrait' });
  await portrait.scrollIntoViewIfNeeded();
  await expect(portrait).toBeVisible();
  await expect(portrait.locator('svg image')).toHaveCount(2);
  await expect(portrait.locator('img.developer-bio-shadow')).toHaveAttribute('src', /portrait-shadow.*\.webp/);
  await expect(portrait.locator('svg image').first()).toHaveAttribute('href', /dev.*\.webp/);
  await expect(portrait.locator('foreignObject')).toHaveCount(0);
  const supportsWebGL = await page.evaluate(() => Boolean(
    document.createElement('canvas').getContext('webgl'),
  ));
  if (supportsWebGL) {
    const canvas = portrait.locator('[data-portrait-silk]');
    await expect(canvas).toHaveAttribute('data-silk-renderer', browserName === 'chromium' ? 'worker' : /worker|main/);
    // A canvas drawn by a worker reports its new size with the next committed frame.
    await expect.poll(() => canvas.evaluate((element: HTMLCanvasElement) => {
      const deviceScale = Math.min(window.devicePixelRatio, 1.35);
      return Math.max(
        Math.abs(element.width - element.parentElement!.clientWidth * deviceScale),
        Math.abs(element.height - element.parentElement!.clientHeight * deviceScale),
      );
    })).toBeLessThanOrEqual(1);
    // Mobile toolbars fire resize while scrolling. An unchanged size must not redraw the silk.
    const [before, after] = await page.evaluate(() => {
      const count = () => document.documentElement.dataset.silkResizes;
      const initial = count();
      for (let i = 0; i < 10; i++) window.dispatchEvent(new Event('resize'));
      return [initial, count()];
    });
    expect(after).toBe(before);
  }

  // The worker can report readiness before the browser composites its first frame.
  let strongestSilk = 0;
  let corners: number[] = [];
  const measure = async () => {
    const { data, info } = await sharp(await portrait.screenshot()).removeAlpha().raw().toBuffer({
      resolveWithObject: true,
    });
    const greenAt = (x: number, y: number) => {
      const offset = (Math.floor(y * info.height) * info.width + Math.floor(x * info.width)) * info.channels;
      return data[offset + 1] - Math.max(data[offset], data[offset + 2]);
    };
    corners = [greenAt(0.04, 0.04), greenAt(0.96, 0.04)];
    strongestSilk = Math.max(...[0.18, 0.24, 0.76, 0.82].flatMap((x) => (
      [0.20, 0.27, 0.34].map((y) => greenAt(x, y))
    )));
    return strongestSilk;
  };

  await expect.poll(measure).toBeGreaterThan(15);
  // The top corners should reveal the charcoal card while the silk is visible beside the head.
  expect(Math.max(...corners)).toBeLessThan(10);
});

test('portrait recovers if the silk worker fails to load', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/silk-background-worker*.js', (route) => route.abort());
  await page.goto('/');
  const supportsWebGL = await page.evaluate(() => Boolean(document.createElement('canvas').getContext('webgl')));
  test.skip(!supportsWebGL, 'WebGL is unavailable in this browser environment');
  await page.getByRole('img', { name: 'Ade Issawe portrait' }).scrollIntoViewIfNeeded();
  await expect(page.locator('[data-portrait-silk]')).toHaveAttribute('data-silk-renderer', 'main');
});
