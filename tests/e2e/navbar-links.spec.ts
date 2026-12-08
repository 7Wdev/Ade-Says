import { expect, test } from '@playwright/test';
import { mockThirdParties } from '../helpers/browser-fixtures';

test.beforeEach(async ({ page }) => {
  await mockThirdParties(page);
});

test('navbar selects the destination and lets the button animate before native navigation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const navbar = page.getByRole('navigation', { name: 'Primary navigation' });
  const blog = navbar.locator('.nav-button[href="/blog"]');
  await expect(blog).toHaveRole('link');
  await expect(blog).toBeVisible();
  const feedback = await blog.evaluate(async (element) => {
    await customElements.whenDefined('m3e-button');
    await (element as HTMLElement & { updateComplete: Promise<unknown> }).updateComplete;
    (element as HTMLElement).click();
    const selected = element.hasAttribute('selected');
    const ripple = element.shadowRoot?.querySelector('m3e-ripple') as (HTMLElement & { visible?: boolean }) | null;
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    return { selected, ripple: ripple?.visible, pathname: location.pathname };
  });

  expect(feedback.selected).toBe(true);
  expect(feedback.ripple).toBe(true);
  expect(feedback.pathname).toBe('/');
  await expect(page).toHaveURL(/\/blog$/);
  await expect(blog).toHaveAttribute('aria-current', 'page');
  await page.goBack();
  const home = navbar.locator('.nav-button[href="/"]');
  await expect(home).toHaveAttribute('selected');
  await expect(blog).not.toHaveAttribute('selected');

  await home.press('Enter');
  await expect(home).toHaveAttribute('selected');
  await blog.press('Enter');
  await expect(page).toHaveURL(/\/blog$/);
});

test('mobile navigation links still follow the selected route with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.locator('[data-mobile-menu-open]').click();
  const menu = page.getByRole('dialog', { name: 'Mobile navigation' });
  await menu.getByRole('link', { name: 'Photography', exact: true }).click();
  await expect(page).toHaveURL(/\/photography$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Light, Places, People, Small Moments');
  await expect(menu).toBeHidden();
});

test('modifier-click opens a new tab without changing the current selection', async ({ browserName, context, page }, testInfo) => {
  test.skip(browserName === 'webkit' || Boolean(testInfo.project.use.isMobile), 'Desktop Chromium and Firefox support modifier-click in this browser suite.');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const navbar = page.getByRole('navigation', { name: 'Primary navigation' });
  const popup = context.waitForEvent('page');
  await navbar.locator('.nav-button[href="/blog"]').click({ modifiers: ['ControlOrMeta'] });
  const newTab = await popup;
  await expect(newTab).toHaveURL(/\/blog$/);
  await expect(navbar.locator('.nav-button[href="/"]')).toHaveAttribute('selected');
  await newTab.close();
});
