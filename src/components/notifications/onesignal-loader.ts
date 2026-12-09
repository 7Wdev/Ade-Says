import type { OneSignalSdk } from '../../types/onesignal';
import { readSubscriptionHint } from './subscription-cache';

const SDK_URL = 'https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js';
const SDK_OPTIONS = {
  appId: '84aecbe4-2769-4b27-a901-224056a03cb9',
  safari_web_id: 'web.onesignal.auto.00b75e31-4d41-4106-ab79-a5c68121f393',
  notifyButton: { enable: false },
};

let sdkPromise: Promise<OneSignalSdk> | undefined;

/** Shares one initialization per page and lets a later action retry a failed download. */
export function loadOneSignal(): Promise<OneSignalSdk> {
  sdkPromise ??= new Promise((resolve, reject) => {
    const deferred = window.OneSignalDeferred ??= [];
    const initialize = async (sdk: OneSignalSdk) => {
      try {
        await sdk.init({ ...SDK_OPTIONS, autoResubscribe: readSubscriptionHint() !== 'unsubscribed' });
        resolve(sdk);
      } catch (error) {
        reject(error);
      }
    };
    deferred.push(initialize);

    const script = document.createElement('script');
    script.dataset.onesignalSdk = 'true';
    script.src = SDK_URL;
    script.addEventListener('error', () => {
      const index = deferred.indexOf(initialize);
      if (index !== -1) deferred.splice(index, 1);
      script.remove();
      sdkPromise = undefined;
      reject(new Error('Could not load OneSignal'));
    }, { once: true });
    document.head.append(script);
  });

  return sdkPromise;
}
