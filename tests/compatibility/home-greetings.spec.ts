import { expect, test } from '@playwright/test';

test('Russian greeting loads the dedicated italic face without the full Cyrillic download', async ({ page }) => {
  await page.goto('/');
  const result = await page.locator('.greeting-measure-word[lang="ru"]').evaluate(async (word) => {
    const styles = getComputedStyle(word);
    const family = styles.fontFamily.split(',')[0];
    const [face] = await document.fonts.load(
      `${styles.fontStyle} ${styles.fontWeight} ${styles.fontSize} ${family}`,
      word.textContent ?? '',
    );
    await document.fonts.ready;
    const otherCyrillic = [...document.fonts].filter(candidate =>
      candidate !== face && candidate.status === 'loaded' &&
      candidate.family.startsWith('Playfair Display') && /U\+0?400-/i.test(candidate.unicodeRange),
    );
    return { name: face?.family, style: face?.style, weight: face?.weight, extra: otherCyrillic.length };
  });
  expect(result.name).toMatch(/^Playfair Display-/);
  expect(result.style).toBe('italic');
  expect(result.weight).toBe('400 900');
  expect(result.extra).toBe(0);
});
