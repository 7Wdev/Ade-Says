import type { OneSignalSdk } from '../../types/onesignal';
import { readSubscriptionHint } from './subscription-cache';

const SDK_URL = 'https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js';
const SDK_OPTIONS = {
  appId: '84aecbe4-2769-4b27-a901-224056a03cb9',
  safari_web_id: 'web.onesignal.auto.00b75e31-4d41-4106-ab79-a5c68121f393',
  notifyButton: { enable: false },
};

let sdkPromise: Promise<OneSignalSdk> | undefined;

/** Usually a content blocker. */
export class OneSignalUnavailableError extends Error {}

/** One setup per page. A failed one can be retried. */
export function loadOneSignal(): Promise<OneSignalSdk> {
  sdkPromise ??= new Promise((resolve, reject) => {
    // OneSignal replaces this array and runs the callback.
    const deferred = window.OneSignalDeferred ??= [];
    const initialize = async (sdk: OneSignalSdk) => {
      try {
        await sdk.init({ ...SDK_OPTIONS, autoResubscribe: readSubscriptionHint() !== 'unsubscribed' });
      } catch (error) {
        // A late success still counts.
        if (!/already initialized/i.test(String(error))) {
          sdkPromise = undefined;
          reject(error);
          return;
        }
      }
      resolve(sdk);
    };
    deferred.push(initialize);
    if (document.querySelector('script[data-onesignal-sdk="loaded"]')) return;

    const script = document.createElement('script');
    script.dataset.onesignalSdk = 'true';
    script.src = SDK_URL;
    script.addEventListener('load', () => { script.dataset.onesignalSdk = 'loaded'; }, { once: true });
    script.addEventListener('error', () => {
      const index = deferred.indexOf(initialize);
      if (index !== -1) deferred.splice(index, 1);
      script.remove();
      sdkPromise = undefined;
      reject(new OneSignalUnavailableError('Could not load OneSignal'));
    }, { once: true });
    document.head.append(script);
  });

  return sdkPromise;
}
