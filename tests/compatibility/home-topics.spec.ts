import { expect, test } from '@playwright/test';
import sharp from 'sharp';

test('Topics keeps a dark surface inside the animated crop during a slow download', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const { promise: stalled, resolve: release } = Promise.withResolvers<void>();
  await page.route('**/uq/f.webp', async (route) => {
    await stalled;
    await route.continue();
  });
  const panel = page.locator('.gallery-panel[data-hover-shape="pixel-triangle"]');
  const image = panel.locator('img');
  try {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await panel.scrollIntoViewIfNeeded();
    await panel.locator('button').press('Enter');
    await expect(panel).toHaveCSS('flex-grow', '6');
    await expect(image).toHaveJSProperty('naturalWidth', 0);
    const capture = await panel.screenshot({ scale: 'css', animations: 'disabled' });
    const pixel = await sharp(capture).extract({ top: 158, left: 130, width: 1, height: 1 }).removeAlpha().raw().toBuffer();
    expect(Math.max(...pixel)).toBeLessThan(100);
  } finally {
    release();
  }
  await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await expect(panel.locator('.gallery-panel-mask')).toHaveAttribute('data-shape', 'pixel-triangle');
});

test('Topics preserves shape and selection for touch, mouse, and keyboard', async ({ page }, testInfo) => {
  await page.goto('/');
  const gallery = page.locator('.immersive-gallery');
  const economics = gallery.getByRole('button', { name: 'Economics', exact: true });
  const design = gallery.getByRole('button', { name: 'Art / Design', exact: true });
  const panel = gallery.locator('.gallery-panel[data-hover-shape="pixel-triangle"]');
  const shape = panel.locator('.gallery-panel-mask');
  await gallery.scrollIntoViewIfNeeded();
  await expect(economics).toHaveAttribute('aria-expanded', 'false');

  if (testInfo.project.use.hasTouch) {
    const initialHeight = await panel.evaluate((element) => element.clientHeight);
    await economics.tap();
    await expect(panel).toHaveCSS('transition-property', /flex/);
    await expect(panel.locator('.gallery-img')).toHaveCount(1);
    await expect(panel.locator('.gallery-img')).toHaveCSS('transition-property', /transform/);
    await expect(economics).toHaveAttribute('aria-expanded', 'true');
    await expect(shape).toHaveAttribute('data-shape', 'pixel-triangle');
    await expect.poll(() => panel.evaluate((element) => element.clientHeight)).toBeGreaterThan(initialHeight);
    await expect(panel).toHaveCSS('flex-grow', '6');
    await design.tap();
    await expect(design).toHaveAttribute('aria-expanded', 'true');
    await expect(economics).toHaveAttribute('aria-expanded', 'false');
    await design.tap();
    await expect(design).toHaveAttribute('aria-expanded', 'false');
  } else {
    await economics.hover();
    await expect(economics).toHaveAttribute('aria-expanded', 'true');
    await expect(shape).toHaveAttribute('data-shape', 'pixel-triangle');
    await expect(panel).toHaveCSS('transition-property', /flex/);
    const outside = await gallery.boundingBox();
    if (!outside) throw new Error('Topics gallery is missing');
    await page.mouse.move(4, outside.y + 16);
    await expect(economics).toHaveAttribute('aria-expanded', 'false');
  }

  await economics.focus();
  await economics.press('Enter');
  await expect(economics).toHaveAttribute('aria-expanded', 'true');
  await expect(shape).toHaveAttribute('data-shape', 'pixel-triangle');
  await economics.press('Escape');
  await expect(economics).toHaveAttribute('aria-expanded', 'false');
  await expect(economics).toBeFocused();
});

test('rapid changes between Topics retain the selected artwork throughout the resize', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const gallery = page.locator('.immersive-gallery');
  await gallery.scrollIntoViewIfNeeded();
  await expect(gallery.locator('.gallery-img[data-ready]')).toHaveCount(7);
  const hasTouch = await gallery.evaluate(async (element) => {
    const buttons = element.querySelectorAll('button');
    for (const index of [5, 3, 0, 5, 3]) {
      buttons[index].click();
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    }
    return matchMedia('(hover: none) and (pointer: coarse)').matches;
  });
  const design = gallery.locator('[data-hover-shape="pixel-circle"]');
  await expect(gallery.locator('[aria-expanded="true"]')).toHaveCount(1);
  await expect(design.locator('button')).toHaveAttribute('aria-expanded', 'true');
  if (hasTouch) {
    await expect(design.locator('.gallery-panel-mask')).toHaveCSS('background-color', 'rgb(16, 15, 19)');
  }
  await expect(gallery).not.toHaveAttribute('data-resizing', '');
  await expect(design.locator('.gallery-panel-mask')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(design).toHaveCSS('flex-grow', '6');
  await expect(design.locator('.gallery-panel-mask')).toHaveAttribute('data-shape', 'pixel-circle');
});

test('Topics has its final collapsed crop before JavaScript loads', async ({ browser, baseURL, page }) => {
  await page.goto('/');
  const getCrop = (target: typeof page) => target.locator('.gallery-panel-mask').first().evaluate((mask) => ({
    path: getComputedStyle(mask).clipPath,
    fit: getComputedStyle(mask.querySelector('img')!).objectFit,
  }));

  const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
  try {
    const staticPage = await context.newPage();
    await staticPage.goto('/');
    const crop = await getCrop(staticPage);
    expect(crop.path).toMatch(/^polygon\(/);
    expect(crop).toEqual(await getCrop(page));
  } finally {
    await context.close();
  }
});
