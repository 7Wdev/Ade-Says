import type { OneSignalSdk } from '../../types/onesignal';

const REQUEST_TIMEOUT_MS = 15_000;

export type NotificationStatus = 'denied' | 'granted' | 'idle' | 'requesting';
type Language = 'ar' | 'en';
type Subscription = OneSignalSdk['User']['PushSubscription'];

const MESSAGES = {
  unsupported: { ar: '\u0627\u0644\u0625\u0634\u0639\u0627\u0631\u0627\u062a \u063a\u064a\u0631 \u0645\u062f\u0639\u0648\u0645\u0629 \u0641\u064a \u0647\u0630\u0627 \u0627\u0644\u0645\u062a\u0635\u0641\u062d', en: 'Notifications are not supported in this browser' },
  blocked: { ar: '\u0627\u0644\u0625\u0634\u0639\u0627\u0631\u0627\u062a \u0645\u062d\u0638\u0648\u0631\u0629 \u0641\u064a \u0625\u0639\u062f\u0627\u062f\u0627\u062a \u0627\u0644\u0645\u062a\u0635\u0641\u062d', en: 'Notifications are blocked in your browser settings' },
  unsubscribed: { ar: '\u062a\u0645 \u0625\u064a\u0642\u0627\u0641 \u0625\u0634\u0639\u0627\u0631\u0627\u062a \u0627\u0644\u0645\u062f\u0648\u0646\u0629', en: 'Blog notifications turned off' },
  subscribed: { ar: '\u062a\u0645 \u062a\u0641\u0639\u064a\u0644 \u0625\u0634\u0639\u0627\u0631\u0627\u062a \u0627\u0644\u0645\u062f\u0648\u0646\u0629', en: 'Blog notifications turned on' },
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

function readStatus(subscription?: Subscription): NotificationStatus {
  if (!('Notification' in window)) return 'idle';
  if (Notification.permission === 'denied') return 'denied';
  return subscription?.optedIn ? 'granted' : 'idle';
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
  let sdk = window.OneSignal;
  let subscription: Subscription | undefined;
  let disposed = false;
  let requesting = false;

  const onChange = () => {
    if (!disposed && !requesting) onStatus(readStatus(subscription));
  };

  const connect = (nextSdk: OneSignalSdk) => {
    if (disposed) return;
    const nextSubscription = nextSdk.User?.PushSubscription;
    sdk = nextSdk;
    if (nextSubscription !== subscription) {
      subscription?.removeEventListener?.('change', onChange);
      subscription = nextSubscription;
      subscription?.addEventListener('change', onChange);
    }
    onChange();
  };

  if ('Notification' in window) {
    if (sdk?.User) connect(sdk);
    else window.OneSignalDeferred?.push(connect);
  }
  onChange();

  return {
    dispose() {
      disposed = true;
      subscription?.removeEventListener?.('change', onChange);
    },
    async toggle(lang: Language) {
      if (requesting || disposed) return;
      if (!('Notification' in window)) {
        await showMessage(MESSAGES.unsupported[lang], true);
        return;
      }
      if (Notification.permission === 'denied') {
        onStatus('denied');
        await showMessage(MESSAGES.blocked[lang], true);
        return;
      }

      requesting = true;
      onStatus('requesting');
      try {
        let acceptSdk = true;
        const ready = new Promise<OneSignalSdk>((resolve) => {
          if (sdk?.User) resolve(sdk);
          else window.OneSignalDeferred?.push((nextSdk) => {
            if (acceptSdk) resolve(nextSdk);
          });
        });
        const activeSdk = await withTimeout(ready).finally(() => {
          acceptSdk = false;
        });
        if (disposed) return;
        connect(activeSdk);
        const activeSubscription = activeSdk.User.PushSubscription;
        const wasSubscribed = activeSubscription.optedIn;
        await withTimeout(wasSubscribed ? activeSubscription.optOut() : activeSubscription.optIn());
        if (!disposed && (wasSubscribed || Notification.permission === 'granted')) {
          await showMessage((wasSubscribed ? MESSAGES.unsubscribed : MESSAGES.subscribed)[lang]);
        }
      } catch {
        if (!disposed) await showMessage(MESSAGES.failed[lang], true);
      } finally {
        requesting = false;
        onChange();
      }
    },
  };
}
