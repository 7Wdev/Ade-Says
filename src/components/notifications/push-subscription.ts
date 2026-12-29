import type { OneSignalSdk } from '@/types/onesignal';
import type { NotificationStatus } from './notification-texts';
import { readSubscriptionHint, writeSubscriptionHint } from './subscription-cache';

const REQUEST_TIMEOUT_MS = 15_000;
/** Time for a new subscription to receive its push token. */
export const TOKEN_TIMEOUT_MS = 10_000;
const TOKEN_CHECK_MS = 500;

type Subscription = OneSignalSdk['User']['PushSubscription'];

export const getPermission = () => window.Notification?.permission ?? 'default';

export function isSubscribed({ optedIn, token }: Subscription) {
  return getPermission() === 'granted' && optedIn && Boolean(token);
}

/** The best guess before OneSignal has loaded. */
export function getRememberedStatus(): NotificationStatus {
  const permission = getPermission();
  if (permission === 'denied') return 'denied';
  return permission === 'granted' && readSubscriptionHint() === 'subscribed' ? 'granted' : 'idle';
}

/** True on an iPhone or iPad in the browser, where a site cannot send notifications. */
export function needsHomeScreen() {
  const isAppleTouch = /iP(hone|ad|od)/.test(navigator.userAgent)
    || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  return isAppleTouch && !window.matchMedia('(display-mode: standalone)').matches;
}

export async function withTimeout<T>(promise: Promise<T>): Promise<T> {
  let timer = 0;
  const deadline = new Promise<never>((_resolve, reject) => {
    timer = window.setTimeout(() => reject(new Error('Notification request timed out')), REQUEST_TIMEOUT_MS);
  });
  try {
    return await Promise.race([promise, deadline]);
  } finally {
    window.clearTimeout(timer);
  }
}

/** Opting in can finish before the push token arrives. */
function waitForToken(subscription: Subscription) {
  return new Promise<void>((resolve) => {
    if (isSubscribed(subscription)) {
      resolve();
      return;
    }

    const finish = () => {
      window.clearTimeout(timeout);
      window.clearInterval(poll);
      subscription.removeEventListener('change', check);
      resolve();
    };
    const check = () => {
      if (isSubscribed(subscription)) finish();
    };
    const timeout = window.setTimeout(finish, TOKEN_TIMEOUT_MS);
    const poll = window.setInterval(check, TOKEN_CHECK_MS);
    subscription.addEventListener('change', check);
  });
}

/** Returns false when the visitor closed the browser's question. */
export async function subscribe({ Notifications, User }: OneSignalSdk) {
  const subscription = User.PushSubscription;
  await withTimeout(subscription.optIn());
  if (getPermission() !== 'granted') return false;

  if (!subscription.token) await withTimeout(Notifications.requestPermission());
  await waitForToken(subscription);
  if (!isSubscribed(subscription)) throw new Error('OneSignal did not confirm the subscription');
  writeSubscriptionHint('subscribed');
  return true;
}

export async function unsubscribe({ User }: OneSignalSdk) {
  await withTimeout(User.PushSubscription.optOut());
  writeSubscriptionHint('unsubscribed');
}
