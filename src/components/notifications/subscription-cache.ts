export const NOTIFICATION_STATUS_KEY = 'ade-says:push-subscription:v1';

type SubscriptionHint = 'subscribed' | 'unsubscribed';

/** Display hint only. OneSignal owns the real state. */
export function readSubscriptionHint(): SubscriptionHint | null {
  try {
    const value = window.localStorage.getItem(NOTIFICATION_STATUS_KEY);
    return value === 'subscribed' || value === 'unsubscribed' ? value : null;
  } catch {
    return null;
  }
}

export function writeSubscriptionHint(value: SubscriptionHint | null): void {
  try {
    if (value) window.localStorage.setItem(NOTIFICATION_STATUS_KEY, value);
    else window.localStorage.removeItem(NOTIFICATION_STATUS_KEY);
  } catch {
    // Storage can be blocked.
  }
}
