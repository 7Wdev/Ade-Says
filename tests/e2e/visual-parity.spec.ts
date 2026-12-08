import { expect, test } from '@playwright/test';
import { mockThirdParties } from '../helpers/browser-fixtures';

test.beforeEach(async ({ page }) => {
  await mockThirdParties(page);
});

for (const viewport of [
  { height: 900, label: 'desktop', width: 1440 },
  { height: 844, label: 'mobile', width: 390 },
] as const) {
  test(`home photography sign keeps its legacy composition on ${viewport.label}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');

    const sign = page.locator('.photography-sign');
    await sign.scrollIntoViewIfNeeded();
    await expect(sign).toBeVisible();

    const appearance = await sign.evaluate((element) => {
      const styles = getComputedStyle(element);
      const beforeStyles = getComputedStyle(element, '::before');
      const greenDecoration = element.querySelector<HTMLElement>('.deco-green');
      const socialContainer = element.parentElement;

      return {
        backgroundColor: styles.backgroundColor,
        beforeContent: beforeStyles.content,
        borderRadius: styles.borderRadius,
        decorationPosition: greenDecoration
          ? getComputedStyle(greenDecoration).position
          : null,
        display: styles.display,
        gridTemplateAreas: styles.gridTemplateAreas,
        justifyContent: socialContainer
          ? getComputedStyle(socialContainer).justifyContent
          : null,
        minHeight: styles.minHeight,
        position: styles.position,
        textDecorationLine: styles.textDecorationLine,
      };
    });

    expect(appearance).toMatchObject({
      backgroundColor: 'rgb(255, 234, 243)',
      borderRadius: '8px',
      decorationPosition: 'absolute',
      display: 'grid',
      gridTemplateAreas: '"kicker arrow" "title arrow" "copy arrow"',
      minHeight: '150px',
      position: 'relative',
      textDecorationLine: 'none',
    });
    expect(appearance.beforeContent).not.toBe('none');

    if (viewport.width <= 620) {
      expect(appearance.justifyContent).toBe('center');
    }
  });
}

for (const route of [
  { marginBottom: '0px', path: '/blog' },
  { marginBottom: '32px', path: '/photography' },
] as const) {
  test(`back button keeps its shared blue treatment on ${route.path}`, async ({ page }) => {
    await page.goto(route.path);
    await page.evaluate(() => customElements.whenDefined('m3e-button'));

    const backLink = page.locator('.back-link').first();
    await expect(backLink).toBeVisible();

    const appearance = await backLink.evaluate((element) => {
      const probe = document.createElement('span');
      probe.style.backgroundColor = 'var(--md-sys-color-secondary-container)';
      probe.style.color = 'var(--md-sys-color-on-secondary-container)';
      element.append(probe);

      const probeStyles = getComputedStyle(probe);
      const result = {
        containerColor: probeStyles.backgroundColor,
        contentColor: probeStyles.color,
        marginBottom: getComputedStyle(element).marginBottom,
      };

      probe.remove();
      return result;
    });

    expect(appearance).toEqual({
      containerColor: 'rgb(66, 133, 244)',
      contentColor: 'rgb(0, 0, 0)',
      marginBottom: route.marginBottom,
    });
  });
}
