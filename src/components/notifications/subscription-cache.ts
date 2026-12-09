export const NOTIFICATION_STATUS_KEY = 'ade-says:push-subscription:v1';

type SubscriptionHint = 'subscribed' | 'unsubscribed';

/** Stores only a display hint. OneSignal owns the subscription and its credentials. */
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
    // The live subscription still works when browser storage is unavailable.
  }
}
