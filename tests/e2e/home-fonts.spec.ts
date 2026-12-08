import { expect, test } from '@playwright/test';

test('Russian greeting resolves to the self-hosted italic Playfair face', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');

  const russianGreeting = page
    .locator('.greeting-measure-word')
    .filter({ hasText: 'Привет' });
  await expect(russianGreeting).toHaveCount(1);

  const fontSelection = await russianGreeting.evaluate(async (element) => {
    const styles = getComputedStyle(element);
    const primaryFamily = styles.fontFamily.split(',')[0]?.trim().replace(/^['"]|['"]$/g, '');
    if (!primaryFamily) throw new Error('The Russian greeting has no resolved font family.');

    const fontQuery = `${styles.fontStyle} ${styles.fontWeight} ${styles.fontSize} "${primaryFamily}"`;
    const matchingFaces = await document.fonts.load(fontQuery, element.textContent ?? '');

    return {
      family: primaryFamily,
      loadedFaces: matchingFaces.map((face) => ({
        family: face.family.replace(/^['"]|['"]$/g, ''),
        status: face.status,
        style: face.style,
        weight: face.weight,
      })),
      style: styles.fontStyle,
      weight: styles.fontWeight,
    };
  });

  expect(fontSelection.family).toContain('Playfair Display');
  expect(fontSelection.style).toBe('italic');
  expect(fontSelection.weight).toBe('900');
  expect(fontSelection.loadedFaces).toEqual(expect.arrayContaining([
    expect.objectContaining({
      family: fontSelection.family,
      status: 'loaded',
      style: 'italic',
      weight: '400 900',
    }),
  ]));
});
