import { onPageActivated } from '../../lib/client/page-activation';
import type { OneSignalSdk } from '../../types/onesignal';
import { loadOneSignal, OneSignalUnavailableError } from './onesignal-loader';
import {
  NOTIFICATION_STATUS_KEY,
  readSubscriptionHint,
  writeSubscriptionHint,
} from './subscription-cache';

const REQUEST_TIMEOUT_MS = 15_000;
/** How long a subscription may take to receive its push token before it counts as missing. */
const TOKEN_TIMEOUT_MS = 10_000;

export type NotificationStatus = 'denied' | 'granted' | 'idle' | 'requesting';
type Language = 'ar' | 'en';
type Subscription = OneSignalSdk['User']['PushSubscription'];

const MESSAGES = {
  unsupported: { ar: '\u0627\u0644\u0625\u0634\u0639\u0627\u0631\u0627\u062a \u063a\u064a\u0631 \u0645\u062f\u0639\u0648\u0645\u0629 \u0641\u064a \u0647\u0630\u0627 \u0627\u0644\u0645\u062a\u0635\u0641\u062d', en: 'Notifications are not supported in this browser' },
  blocked: { ar: '\u0627\u0644\u0625\u0634\u0639\u0627\u0631\u0627\u062a \u0645\u062d\u0638\u0648\u0631\u0629 \u0641\u064a \u0625\u0639\u062f\u0627\u062f\u0627\u062a \u0627\u0644\u0645\u062a\u0635\u0641\u062d', en: 'Notifications are blocked in your browser settings' },
  unsubscribed: { ar: '\u062a\u0645 \u0625\u064a\u0642\u0627\u0641 \u0625\u0634\u0639\u0627\u0631\u0627\u062a \u0627\u0644\u0645\u062f\u0648\u0646\u0629', en: 'Blog notifications turned off' },
  subscribed: { ar: '\u062a\u0645 \u062a\u0641\u0639\u064a\u0644 \u0625\u0634\u0639\u0627\u0631\u0627\u062a \u0627\u0644\u0645\u062f\u0648\u0646\u0629', en: 'Blog notifications turned on' },
  // iOS offers web notifications only to sites on the Home Screen.
  homeScreen: { ar: 'أضف الموقع إلى الشاشة الرئيسية، ثم اشترك من هناك', en: 'Tap Share, choose Add to Home Screen, then subscribe from there' },
  unavailable: { ar: 'تعذّر تحميل خدمة الإشعارات. قد يكون مانع الإعلانات هو السبب', en: 'The notification service could not load. An ad blocker may be stopping it' },
  failed: { ar: '\u062a\u0639\u0630\u0651\u0631 \u062a\u062d\u062f\u064a\u062b \u0625\u0639\u062f\u0627\u062f\u0627\u062a \u0627\u0644\u0625\u0634\u0639\u0627\u0631\u0627\u062a', en: 'Could not update notification settings' },
} as const;

export function getNotificationLabels(lang: Language) {
  const isArabic = lang === 'ar';
  return {
    blocked: isArabic ? '\u0645\u062d\u0638\u0648\u0631' : 'Blocked',
    requesting: isArabic ? '\u062c\u0627\u0631\u064a \u0627\u0644\u0637\u0644\u0628\u2026' : 'Requesting\u2026',
    subscribe: isArabic ? '\u0627\u0634\u062a\u0631\u0643' : 'Subscribe',
    subscribed: isArabic ? '\u0645\u0634\u062a\u0631\u0643' : 'Subscribed',
    unsubscribe: isArabic ? '\u0625\u0644\u063a\u0627\u0621 \u0627\u0644\u0627\u0634\u062a\u0631\u0627\u0643' : 'Unsubscribe',
  };
}

export function getNotificationIcon(status: NotificationStatus) {
  if (status === 'granted') return 'notifications_active';
  return status === 'denied' ? 'notifications_off' : 'notifications';
}

function getPermission() {
  return window.Notification?.permission ?? 'default';
}

function isSubscribed(subscription: Subscription) {
  return getPermission() === 'granted' && subscription.optedIn && Boolean(subscription.token);
}

function needsHomeScreen() {
  const isAppleTouch = /iP(hone|ad|od)/.test(navigator.userAgent)
    || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  return isAppleTouch && !window.matchMedia('(display-mode: standalone)').matches;
}

/** Opting in can finish before the push service has answered with a token. */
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
    const check = () => { if (isSubscribed(subscription)) finish(); };
    const timeout = window.setTimeout(finish, TOKEN_TIMEOUT_MS);
    const poll = window.setInterval(check, 500);
    subscription.addEventListener('change', check);
  });
}

export function getInitialNotificationStatus(): NotificationStatus {
  const permission = getPermission();
  if (permission === 'denied') return 'denied';
  return permission === 'granted' && readSubscriptionHint() === 'subscribed' ? 'granted' : 'idle';
}

async function withTimeout<T>(promise: Promise<T>): Promise<T> {
  let timeout = 0;
  const deadline = new Promise<never>((_, reject) => {
    timeout = window.setTimeout(() => reject(new Error('Notification request timed out')), REQUEST_TIMEOUT_MS);
  });
  try {
    return await Promise.race([promise, deadline]);
  } finally {
    window.clearTimeout(timeout);
  }
}

async function showMessage(message: string, failed = false) {
  const { M3eSnackbar } = await import('@m3e/web/snackbar');
  if (failed) M3eSnackbar.open(message, true, { duration: 4200 });
  else M3eSnackbar.open(message, { duration: 2600 });
}

/** Synchronizes the archive and article controls with the same OneSignal lifecycle. */
export function connectNotifications(onStatus: (status: NotificationStatus) => void) {
  let sdk: OneSignalSdk | undefined;
  let disposed = false;
  let requesting = false;
  let preferOtherTab = false;
  let tokenTimer = 0;
  let tokenIsLate = false;

  const synchronize = () => {
    if (disposed || requesting) return;
    const subscription = sdk?.User.PushSubscription;
    if (preferOtherTab || !subscription || getPermission() !== 'granted') {
      onStatus(getInitialNotificationStatus());
      return;
    }

    const active = isSubscribed(subscription);
    if (!active && subscription.optedIn && !tokenIsLate && readSubscriptionHint() === 'subscribed') {
      // The SDK is still restoring this device's token. Keep the button as it is until that is settled.
      tokenTimer ||= window.setTimeout(() => {
        tokenIsLate = true;
        synchronize();
      }, TOKEN_TIMEOUT_MS);
      onStatus('granted');
      return;
    }
    if (active) writeSubscriptionHint('subscribed');
    else if (readSubscriptionHint() === 'subscribed') writeSubscriptionHint(null);
    onStatus(active ? 'granted' : 'idle');
  };

  const onSubscriptionChange = () => {
    preferOtherTab = false;
    synchronize();
  };

  const onStorage = (event: StorageEvent) => {
    if (event.key === NOTIFICATION_STATUS_KEY || event.key === null) {
      // The other tab completed its action. This tab's SDK snapshot can lag behind it.
      preferOtherTab = true;
      synchronize();
    }
  };

  const prepare = async () => {
    if (disposed || !window.Notification || getPermission() === 'denied') return;
    const loadedSdk = await loadOneSignal();
    if (!loadedSdk.Notifications.isPushSupported()) return;
    if (disposed || sdk) return;

    sdk = loadedSdk;
    sdk.User.PushSubscription.addEventListener('change', onSubscriptionChange);
    sdk.Notifications.addEventListener('permissionChange', synchronize);
    synchronize();
  };

  const warm = () => { void prepare().catch(() => undefined); };
  const onVisibilityChange = () => {
    if (!document.hidden) {
      synchronize();
      if (getPermission() === 'granted') warm();
    }
  };

  synchronize();
  window.addEventListener('storage', onStorage);
  window.addEventListener('pageshow', onVisibilityChange);
  window.addEventListener('focus', onVisibilityChange);
  document.addEventListener('visibilitychange', onVisibilityChange);

  // Returning visitors can be reconciled immediately. Other visits keep the SDK off the critical path.
  let idleCallback: number | undefined;
  let timer: number | undefined;
  onPageActivated(() => {
    if (disposed) return;
    if (getPermission() === 'granted') warm();
    else if (getPermission() === 'default' && window.Notification) {
      if (typeof window.requestIdleCallback === 'function') {
        idleCallback = window.requestIdleCallback(warm, { timeout: 2500 });
      } else {
        timer = window.setTimeout(warm, 1500);
      }
    }
  });

  return {
    warm,
    dispose() {
      disposed = true;
      if (idleCallback !== undefined) window.cancelIdleCallback(idleCallback);
      window.clearTimeout(timer);
      window.clearTimeout(tokenTimer);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('pageshow', onVisibilityChange);
      window.removeEventListener('focus', onVisibilityChange);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      sdk?.User.PushSubscription.removeEventListener('change', onSubscriptionChange);
      sdk?.Notifications.removeEventListener('permissionChange', synchronize);
    },
    async toggle(lang: Language) {
      if (requesting || disposed) return;
      if (!window.Notification) {
        await showMessage(MESSAGES[needsHomeScreen() ? 'homeScreen' : 'unsupported'][lang], true);
        return;
      }
      if (getPermission() === 'denied') {
        onStatus('denied');
        await showMessage(MESSAGES.blocked[lang], true);
        return;
      }

      const wasSubscribed = sdk && !preferOtherTab
        ? isSubscribed(sdk.User.PushSubscription)
        : getInitialNotificationStatus() === 'granted';
      requesting = true;
      onStatus('requesting');
      try {
        if (!sdk && 'PushManager' in window && navigator.serviceWorker && getPermission() === 'default') {
          // Begin the native prompt within the click, before a cold SDK download can lose activation.
          if (await Notification.requestPermission() !== 'granted') return;
        }
        if (!sdk) await withTimeout(prepare());
        if (disposed) return;

        if (!sdk) {
          void showMessage(MESSAGES.unsupported[lang], true);
          return;
        }
        const subscription = sdk.User.PushSubscription;
        if (wasSubscribed) {
          await withTimeout(subscription.optOut());
          writeSubscriptionHint('unsubscribed');
        } else {
          await withTimeout(subscription.optIn());
          if (getPermission() !== 'granted') return;
          if (!subscription.token) await withTimeout(sdk.Notifications.requestPermission());
          await waitForToken(subscription);
          if (!isSubscribed(subscription)) throw new Error('OneSignal did not confirm the subscription');
          writeSubscriptionHint('subscribed');
        }
        if (!disposed) void showMessage((wasSubscribed ? MESSAGES.unsubscribed : MESSAGES.subscribed)[lang]);
      } catch (error) {
        const reason = error instanceof OneSignalUnavailableError ? 'unavailable' : 'failed';
        if (!disposed) void showMessage(MESSAGES[reason][lang], true);
      } finally {
        requesting = false;
        preferOtherTab = false;
        synchronize();
      }
    },
  };
}
