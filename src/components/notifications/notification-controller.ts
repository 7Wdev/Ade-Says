import { onPageActivated } from '@/lib/client/page-activation';
import { whenIdle } from '@/lib/client/when-idle';
import type { ArticleLang } from '@/types/content';
import type { OneSignalSdk } from '@/types/onesignal';
import { NOTIFICATION_MESSAGES, type NotificationStatus } from './notification-texts';
import { loadOneSignal, OneSignalUnavailableError } from './onesignal-loader';
import {
  getPermission,
  getRememberedStatus,
  isSubscribed,
  needsHomeScreen,
  subscribe,
  TOKEN_TIMEOUT_MS,
  unsubscribe,
  withTimeout,
} from './push-subscription';
import { NOTIFICATION_STATUS_KEY, readSubscriptionHint, writeSubscriptionHint } from './subscription-cache';

type Message = keyof typeof NOTIFICATION_MESSAGES;

async function showMessage(message: Message, lang: ArticleLang) {
  const { M3eSnackbar } = await import('@m3e/web/snackbar');
  const text = NOTIFICATION_MESSAGES[message][lang];
  if (message === 'subscribed' || message === 'unsubscribed') M3eSnackbar.open(text, { duration: 2600 });
  else M3eSnackbar.open(text, true, { duration: 4200 });
}

/** Keeps a notification button in sync with the browser, OneSignal and other tabs. */
export function connectNotifications(onStatus: (status: NotificationStatus) => void) {
  const lifetime = new AbortController();
  const { signal } = lifetime;
  let sdk: OneSignalSdk | undefined;
  let isRequesting = false;
  let hasNewsFromOtherTab = false;
  let isTokenLate = false;
  let tokenTimer = 0;
  let cancelWarmup: (() => void) | undefined;

  const synchronize = () => {
    if (signal.aborted || isRequesting) return;
    const subscription = sdk?.User.PushSubscription;
    if (hasNewsFromOtherTab || !subscription || getPermission() !== 'granted') {
      onStatus(getRememberedStatus());
      return;
    }

    const isActive = isSubscribed(subscription);
    const wasSubscribed = readSubscriptionHint() === 'subscribed';
    if (!isActive && subscription.optedIn && !isTokenLate && wasSubscribed) {
      // The SDK is still restoring the token.
      tokenTimer ||= window.setTimeout(() => {
        isTokenLate = true;
        synchronize();
      }, TOKEN_TIMEOUT_MS);
      onStatus('granted');
      return;
    }

    if (isActive) writeSubscriptionHint('subscribed');
    else if (wasSubscribed) writeSubscriptionHint(null);
    onStatus(isActive ? 'granted' : 'idle');
  };

  const onSubscriptionChange = () => {
    hasNewsFromOtherTab = false;
    synchronize();
  };

  const prepare = async () => {
    if (signal.aborted || !window.Notification || getPermission() === 'denied') return;
    const loadedSdk = await loadOneSignal();
    if (!loadedSdk.Notifications.isPushSupported() || signal.aborted || sdk) return;

    sdk = loadedSdk;
    sdk.User.PushSubscription.addEventListener('change', onSubscriptionChange);
    sdk.Notifications.addEventListener('permissionChange', synchronize);
    synchronize();
  };

  const warm = () => {
    prepare().catch(() => undefined);
  };

  const onReturn = () => {
    if (document.hidden) return;
    synchronize();
    if (getPermission() === 'granted') warm();
  };

  /** Returns the message to show, if any. */
  const changeSubscription = async (): Promise<Message | undefined> => {
    const wasSubscribed = sdk && !hasNewsFromOtherTab
      ? isSubscribed(sdk.User.PushSubscription)
      : getRememberedStatus() === 'granted';

    const canAsk = 'PushManager' in window && navigator.serviceWorker && getPermission() === 'default';
    // Ask within the click, before its activation expires.
    if (!sdk && canAsk && await Notification.requestPermission() !== 'granted') return;
    if (!sdk) await withTimeout(prepare());
    if (signal.aborted) return;
    if (!sdk) return 'unsupported';

    if (wasSubscribed) {
      await unsubscribe(sdk);
      return 'unsubscribed';
    }
    return await subscribe(sdk) ? 'subscribed' : undefined;
  };

  synchronize();
  window.addEventListener('storage', ({ key }) => {
    if (key !== NOTIFICATION_STATUS_KEY && key !== null) return;
    // This tab's SDK may lag behind.
    hasNewsFromOtherTab = true;
    synchronize();
  }, { signal });
  window.addEventListener('pageshow', onReturn, { signal });
  window.addEventListener('focus', onReturn, { signal });
  document.addEventListener('visibilitychange', onReturn, { signal });

  onPageActivated(() => {
    if (signal.aborted || !window.Notification) return;
    // Only returning subscribers need the SDK right away.
    if (getPermission() === 'granted') warm();
    else if (getPermission() === 'default') cancelWarmup = whenIdle(warm, { fallbackDelay: 1500, timeout: 2500 });
  });

  return {
    warm,
    dispose() {
      lifetime.abort();
      cancelWarmup?.();
      window.clearTimeout(tokenTimer);
      sdk?.User.PushSubscription.removeEventListener('change', onSubscriptionChange);
      sdk?.Notifications.removeEventListener('permissionChange', synchronize);
    },
    async toggle(lang: ArticleLang) {
      if (isRequesting || signal.aborted) return;
      if (!window.Notification) {
        await showMessage(needsHomeScreen() ? 'homeScreen' : 'unsupported', lang);
        return;
      }
      if (getPermission() === 'denied') {
        onStatus('denied');
        await showMessage('blocked', lang);
        return;
      }

      isRequesting = true;
      onStatus('requesting');
      let message: Message | undefined;
      try {
        message = await changeSubscription();
      } catch (error) {
        message = error instanceof OneSignalUnavailableError ? 'unavailable' : 'failed';
      }
      isRequesting = false;
      hasNewsFromOtherTab = false;
      synchronize();
      if (message && !signal.aborted) void showMessage(message, lang);
    },
  };
}
