import { expect, test } from '@playwright/test';

test('archive notifications reflect subscription changes and recover after a dismissed prompt', async ({ page }) => {
  await page.addInitScript(() => {
    let permission: NotificationPermission = 'default';
    let attempts = 0;
    Object.defineProperty(window, 'Notification', {
      configurable: true,
      value: { get permission() { return permission; } },
    });

    const subscription = {
      optedIn: false,
      addEventListener: () => {},
      optIn: async () => {
        attempts += 1;
        if (attempts === 1) return;
        permission = 'granted';
        subscription.optedIn = true;
      },
      optOut: async () => { subscription.optedIn = false; },
    };
    window.OneSignal = { init: async () => {}, User: { PushSubscription: subscription } };
  });
  await page.route('https://cdn.onesignal.com/**', (route) => (
    route.fulfill({ body: '', contentType: 'application/javascript' })
  ));

  await page.goto('/blog');
  const button = page.locator('[data-archive-notifications]');
  await expect(button).toHaveAccessibleName('Subscribe');
  await button.click();
  await expect(button).toHaveAccessibleName('Subscribe');
  await expect(button).toBeEnabled();

  await button.click();
  await expect(button).toHaveAccessibleName('Subscribed');
  await expect(button).toHaveClass(/\bis-subscribed\b/);
  await button.click();
  await expect(button).toHaveAccessibleName('Subscribe');
});
