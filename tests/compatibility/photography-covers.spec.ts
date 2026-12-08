import { expect, test, type Locator } from '@playwright/test';
import sharp from 'sharp';

async function expectClippedCover(card: Locator) {
  const { data, info } = await sharp(await card.screenshot({ scale: 'css' }))
    .removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const brightnessAt = (x: number, y: number) => {
    const offset = (y * info.width + x) * info.channels;
    return Math.max(...data.subarray(offset, offset + 3));
  };

  for (const x of [3, info.width - 4]) {
    for (const y of [3, info.height - 4]) {
      expect(brightnessAt(x, y), 'outside the rounded corner').toBeLessThan(20);
    }
  }
  for (const x of [8, info.width - 9]) {
    const offset = (Math.floor(info.height * 0.18) * info.width + x) * info.channels;
    expect(data[offset + 1], 'the wide photo is cropped to its white center').toBeGreaterThan(120);
  }
}

test('photography covers preserve their center crop and rounded corners at rest and when focused', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (!url.pathname.endsWith('.webp') || !/(?:barcelona|freiburg)/i.test(url.pathname)) {
      return route.fallback();
    }

    // The side strips should disappear when a wide cover fills a square.
    return route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="300"><path fill="#f8f8f8" d="M0 0h600v300H0z"/><path fill="#f00" d="M0 0h130v300H0zM470 0h130v300H470z"/></svg>',
    });
  });
  await page.goto('/photography');
  const cards = page.locator('.photo-catalog-card');
  await expect(cards).toHaveCount(2);

  for (const card of await cards.all()) {
    await card.scrollIntoViewIfNeeded();
    const image = card.locator('.photo-catalog-cover');
    await image.evaluate((element: HTMLImageElement) => element.decode());
    const cardBox = await card.boundingBox();
    const imageBox = await image.boundingBox();
    if (!cardBox || !imageBox) throw new Error('Expected the cover and its card to be visible.');
    expect(Math.abs(cardBox.width - cardBox.height)).toBeLessThan(1);
    expect(Math.abs(imageBox.width - imageBox.height)).toBeLessThan(1);
    await expect(image).toHaveCSS('object-fit', 'cover');
    await expect(image).toHaveCSS('object-position', '50% 50%');
    await expectClippedCover(card);

    await card.focus();
    await expect(image).toHaveCSS('transform', /matrix\(1\.05/);
    await expectClippedCover(card);
    await card.blur();
  }
});
