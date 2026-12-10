import { expect, test } from '@playwright/test';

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
