import type { OneSignalSdk } from '../../types/onesignal';
import { readSubscriptionHint } from './subscription-cache';

const SDK_URL = 'https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js';
const SDK_OPTIONS = {
  appId: '84aecbe4-2769-4b27-a901-224056a03cb9',
  safari_web_id: 'web.onesignal.auto.00b75e31-4d41-4106-ab79-a5c68121f393',
  notifyButton: { enable: false },
};

let sdkPromise: Promise<OneSignalSdk> | undefined;

/** The download never arrived, which usually means that a content blocker stopped it. */
export class OneSignalUnavailableError extends Error {}

/** Shares one initialization per page and lets a later action retry a failed one. */
export function loadOneSignal(): Promise<OneSignalSdk> {
  sdkPromise ??= new Promise((resolve, reject) => {
    // OneSignal replaces this array when it loads. Its own push() then runs the callback at once.
    const deferred = window.OneSignalDeferred ??= [];
    const initialize = async (sdk: OneSignalSdk) => {
      try {
        await sdk.init({ ...SDK_OPTIONS, autoResubscribe: readSubscriptionHint() !== 'unsubscribed' });
      } catch (error) {
        // An attempt that failed late can still have completed the setup.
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
