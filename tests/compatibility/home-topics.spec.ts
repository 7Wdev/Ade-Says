import { expect, test } from '@playwright/test';

test('Topics preserves shape and selection for touch, mouse, and keyboard', async ({ page }, testInfo) => {
  await page.goto('/');
  const gallery = page.locator('.immersive-gallery');
  const economics = gallery.getByRole('button', { name: 'Economics', exact: true });
  const design = gallery.getByRole('button', { name: 'Art / Design', exact: true });
  const panel = gallery.locator('.gallery-panel[data-hover-shape="pixel-triangle"]');
  const shape = panel.locator('m3e-shape');
  await gallery.scrollIntoViewIfNeeded();
  await expect(economics).toHaveAttribute('aria-expanded', 'false');

  if (testInfo.project.use.hasTouch) {
    await economics.tap();
    await expect(gallery).toHaveAttribute('data-touch');
    await expect(panel).toHaveCSS('transition-property', 'none');
    await expect(shape).toHaveCSS('--m3e-shape-transition', 'none');
    await expect(panel.locator('.gallery-img')).toHaveCSS('transition-property', 'none');
    await expect(economics).toHaveAttribute('aria-expanded', 'true');
    await expect(shape).toHaveAttribute('name', 'pixel-triangle');
    await expect(panel).toHaveCSS('flex-grow', '6');
    await design.tap();
    await expect(design).toHaveAttribute('aria-expanded', 'true');
    await expect(economics).toHaveAttribute('aria-expanded', 'false');
    await design.tap();
    await expect(design).toHaveAttribute('aria-expanded', 'false');
  } else {
    await economics.hover();
    await expect(economics).toHaveAttribute('aria-expanded', 'true');
    await expect(shape).toHaveAttribute('name', 'pixel-triangle');
    await expect(panel).toHaveCSS('transition-property', /flex/);
    const outside = await gallery.boundingBox();
    if (!outside) throw new Error('Topics gallery is missing');
    await page.mouse.move(4, outside.y + 16);
    await expect(economics).toHaveAttribute('aria-expanded', 'false');
  }

  await economics.focus();
  await economics.press('Enter');
  await expect(economics).toHaveAttribute('aria-expanded', 'true');
  await expect(shape).toHaveAttribute('name', 'pixel-triangle');
  await economics.press('Escape');
  await expect(economics).toHaveAttribute('aria-expanded', 'false');
  await expect(economics).toBeFocused();
});
