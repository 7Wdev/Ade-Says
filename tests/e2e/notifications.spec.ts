import { expect, test, type Page } from '@playwright/test';
import { NOTIFICATION_STATUS_KEY } from '../../src/components/notifications/subscription-cache';

const SDK_ROUTE = 'https://cdn.onesignal.com/**';

async function mockPermission(page: Page, initial: NotificationPermission) {
  await page.addInitScript((permission) => {
    let current = (sessionStorage.getItem('test:notification-permission') as NotificationPermission | null) ?? permission;
    Object.defineProperty(window, 'Notification', {
      configurable: true,
      value: {
        get permission() { return current; },
        async requestPermission() {
          current = document.documentElement.dataset.promptResult as NotificationPermission ?? 'default';
          sessionStorage.setItem('test:notification-permission', current);
          return current;
        },
      },
    });
  }, initial);
}

const SDK_FIXTURE = `
(() => {
  const root = document.documentElement;
  const subscribedKey = 'test:onesignal-subscribed';
  const changeListeners = new Set();
  addEventListener('test:token', () => {
    delete root.dataset.tokenPending;
    for (const listener of changeListeners) listener();
  });
  const subscription = {
    get optedIn() { return localStorage.getItem(subscribedKey) === 'yes'; },
    get token() { return localStorage.getItem(subscribedKey) && !root.dataset.tokenPending ? 'mock-push-token' : null; },
    addEventListener(_type, listener) { changeListeners.add(listener); },
    removeEventListener(_type, listener) { changeListeners.delete(listener); },
    async optIn() {
      if (Notification.permission === 'default') await Notification.requestPermission();
      if (Notification.permission === 'granted') localStorage.setItem(subscribedKey, 'yes');
    },
    async optOut() { localStorage.setItem(subscribedKey, 'no'); },
  };
  const sdk = {
    async init(options) {
      root.dataset.autoResubscribe = String(options.autoResubscribe);
      if (root.dataset.sdkError) throw new Error('Mock SDK initialization failure');
    },
    Notifications: {
      isPushSupported: () => true,
      addEventListener() {},
      removeEventListener() {},
      async requestPermission() {
        await subscription.optIn();
        return Notification.permission === 'granted';
      },
    },
    User: { PushSubscription: subscription },
  };
  const queued = window.OneSignalDeferred;
  window.OneSignalDeferred = { push: (callback) => callback(sdk) };
  (async () => {
    for (const callback of queued) await callback(sdk);
  })();
})();
`;

test('subscribe handles a dismissed prompt, confirms a token and remembers explicit unsubscribe across visits', async ({ page }) => {
  await mockPermission(page, 'default');
  await page.route(SDK_ROUTE, (route) => route.fulfill({ body: SDK_FIXTURE, contentType: 'text/javascript' }));
  await page.goto('/blog');
  const button = page.locator('[data-archive-notifications]');
  await expect(button).toHaveAccessibleName('Subscribe');
  await button.click();
  await expect(button).toHaveAccessibleName('Subscribe');
  await expect(button).toBeEnabled();

  await page.locator('html').evaluate((element) => { element.dataset.promptResult = 'granted'; });
  await button.click();
  await expect(button).toHaveAccessibleName('Subscribed');
  await expect(button).toHaveClass(/\bis-subscribed\b/);
  await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), NOTIFICATION_STATUS_KEY)).toBe('subscribed');

  await button.click();
  await expect(button).toHaveAccessibleName('Subscribe');
  await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), NOTIFICATION_STATUS_KEY)).toBe('unsubscribed');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-auto-resubscribe', 'false');
  await expect(button).toHaveAccessibleName('Subscribe');
});

test('returning subscribers are green before the SDK, then reconcile a removed registration', async ({ page }) => {
  await mockPermission(page, 'granted');
  await page.addInitScript((key) => {
    if (!sessionStorage.getItem('test:visited')) {
      localStorage.setItem(key, 'subscribed');
      sessionStorage.setItem('test:visited', 'yes');
    }
  }, NOTIFICATION_STATUS_KEY);
  let releaseSdk!: () => void;
  const delayedSdk = new Promise<void>((resolve) => { releaseSdk = resolve; });
  await page.route(SDK_ROUTE, async (route) => {
    await delayedSdk;
    await route.fulfill({ body: SDK_FIXTURE, contentType: 'text/javascript' });
  });

  try {
    await page.goto('/blog', { waitUntil: 'domcontentloaded' });
    const button = page.locator('[data-archive-notifications]');
    await expect(button).toHaveAccessibleName('Subscribed');
    await expect(button).toHaveClass(/\bis-subscribed\b/);
    await expect(page.locator('html')).not.toHaveAttribute('data-auto-resubscribe');

    releaseSdk();
    await expect(page.locator('html')).toHaveAttribute('data-auto-resubscribe', 'true');
    await expect(button).toHaveAccessibleName('Subscribe');
    await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), NOTIFICATION_STATUS_KEY)).toBeNull();
  } finally {
    releaseSdk();
  }
});

test('a failed SDK download can be retried and subscribed status refreshes across tabs', async ({ context, page }) => {
  await mockPermission(page, 'granted');
  let requests = 0;
  await context.route(SDK_ROUTE, (route) => {
    requests += 1;
    if (requests === 1) return route.abort();
    return route.fulfill({ body: SDK_FIXTURE, contentType: 'text/javascript' });
  });
  await page.goto('/blog');
  const button = page.locator('[data-archive-notifications]');
  await expect.poll(() => requests).toBeGreaterThan(0);
  await button.click();
  await expect(button).toHaveAccessibleName('Subscribed');

  const otherPage = await context.newPage();
  await mockPermission(otherPage, 'granted');
  await otherPage.goto('/blog');
  const otherButton = otherPage.locator('[data-archive-notifications]');
  await expect(otherButton).toHaveAccessibleName('Subscribed');
  await otherButton.click();
  await expect(otherButton).toHaveAccessibleName('Subscribe');
  await expect(button).toHaveAccessibleName('Subscribe');
});

test('a denied browser permission overrides the subscription hint', async ({ page }) => {
  await mockPermission(page, 'denied');
  await page.addInitScript((key) => localStorage.setItem(key, 'subscribed'), NOTIFICATION_STATUS_KEY);
  const downloads: string[] = [];
  await page.route(SDK_ROUTE, (route) => {
    downloads.push(route.request().url());
    return route.abort();
  });
  await page.goto('/blog');
  const button = page.locator('[data-archive-notifications]');
  await expect(button).toHaveAccessibleName('Blocked');
  await expect(button).toHaveClass(/\bis-denied\b/);
  await button.click();
  await expect(page.getByText('Notifications are blocked in your browser settings')).toBeVisible();
  expect(downloads).toEqual([]);
});

test('a returning subscriber sees the subscribed button before any module runs', async ({ page }) => {
  await mockPermission(page, 'granted');
  await page.addInitScript((key) => localStorage.setItem(key, 'subscribed'), NOTIFICATION_STATUS_KEY);
  await page.route(/\/_astro\/.*\.js$/, (route) => route.abort());
  await page.goto('/blog');
  const button = page.locator('[data-archive-notifications]');
  await expect(button).toHaveClass(/\bis-subscribed\b/);
  await expect(button).toContainText('Subscribed');
  await expect(button.locator('m3e-icon')).toHaveAttribute('name', 'notifications_active');
});

test('a push token that arrives late neither resets the button nor fails a new subscription', async ({ page }) => {
  await mockPermission(page, 'granted');
  await page.route(SDK_ROUTE, (route) => route.fulfill({ body: `document.documentElement.dataset.tokenPending = 'yes';${SDK_FIXTURE}`, contentType: 'text/javascript' }));
  await page.addInitScript((key) => {
    // The SDK remembers the subscription but is still asking the push service for its token.
    localStorage.setItem(key, 'subscribed');
    localStorage.setItem('test:onesignal-subscribed', 'yes');
  }, NOTIFICATION_STATUS_KEY);
  await page.goto('/blog');
  const button = page.locator('[data-archive-notifications]');
  await expect(page.locator('html')).toHaveAttribute('data-auto-resubscribe', 'true');
  await expect(button).toHaveAccessibleName('Subscribed');
  await page.evaluate(() => dispatchEvent(new Event('test:token')));
  await expect(button).toHaveAccessibleName('Subscribed');

  await button.click();
  await expect(button).toHaveAccessibleName('Subscribe');
  await page.locator('html').evaluate((element) => { element.dataset.tokenPending = 'yes'; });
  await button.click();
  await expect(button).toHaveAttribute('aria-busy', 'true');
  await page.evaluate(() => dispatchEvent(new Event('test:token')));
  await expect(button).toHaveAccessibleName('Subscribed');
  await expect(page.getByText('Blog notifications turned on')).toBeVisible();
});

test('a failed SDK start can be repeated without reloading the page', async ({ page }) => {
  await mockPermission(page, 'granted');
  let requests = 0;
  await page.route(SDK_ROUTE, (route) => {
    requests += 1;
    return route.fulfill({ body: `document.documentElement.dataset.sdkError = 'yes';${SDK_FIXTURE}`, contentType: 'text/javascript' });
  });
  await page.goto('/blog');
  const button = page.locator('[data-archive-notifications]');
  await expect(page.locator('html')).toHaveAttribute('data-auto-resubscribe', 'true');
  await button.click();
  await expect(page.getByText('Could not update notification settings')).toBeVisible();
  await page.locator('html').evaluate((element) => { delete element.dataset.sdkError; });
  await button.click();
  await expect(button).toHaveAccessibleName('Subscribed');
  expect(requests).toBe(1);
});

test('a blocked SDK and an iPhone outside the Home Screen explain what to do', async ({ browser, baseURL, page }) => {
  await mockPermission(page, 'granted');
  await page.route(SDK_ROUTE, (route) => route.abort());
  await page.goto('/blog');
  await page.locator('[data-archive-notifications]').click();
  await expect(page.getByText('An ad blocker may be stopping it')).toBeVisible();

  const context = await browser.newContext({ baseURL, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1' });
  try {
    const iphone = await context.newPage();
    await iphone.addInitScript(() => { Reflect.deleteProperty(window, 'Notification'); });
    await iphone.goto('/blog');
    await iphone.locator('[data-archive-notifications]').click();
    await expect(iphone.getByText('Add to Home Screen')).toBeVisible();
  } finally {
    await context.close();
  }
});
