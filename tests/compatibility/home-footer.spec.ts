import { expect, test } from '@playwright/test';

test('every footer shape is drawn from the generated sprite', async ({ page }) => {
  await page.goto('/');
  const shapes = page.locator('.home-footer .footer-shape use');
  const count = await shapes.count();
  expect(count).toBeGreaterThan(20);
  await page.locator('.home-footer').scrollIntoViewIfNeeded();
  await expect(page.locator('.home-footer .footer-shape use[href]')).toHaveCount(count);

  const missing = await shapes.evaluateAll(async (uses) => {
    const references = uses.map((use) => use.getAttribute('href')!.split('#'));
    const [url] = references[0];
    const sprite = new DOMParser().parseFromString(await (await fetch(url)).text(), 'image/svg+xml');
    return references.filter(([file, id]) => file !== url || !sprite.getElementById(id)).map(([, id]) => id);
  });
  expect(missing).toEqual([]);
});
