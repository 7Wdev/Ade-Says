type OneSignalSubscriptionChangeEvent = {
  current: {
    optedIn: boolean;
    token: string | null;
  };
};

type OneSignalPushSubscription = {
  readonly optedIn: boolean;
  readonly token?: string | null;
  addEventListener: (
    eventName: "change",
    listener: (event: OneSignalSubscriptionChangeEvent) => void,
  ) => void;
  removeEventListener: (
    eventName: "change",
    listener: (event: OneSignalSubscriptionChangeEvent) => void,
  ) => void;
  optIn: () => Promise<void>;
  optOut: () => Promise<void>;
};

export type OneSignalSdk = {
  init: (options: {
    appId: string;
    autoResubscribe: boolean;
    notifyButton: {
      enable: boolean;
    };
    safari_web_id: string;
  }) => Promise<void>;
  Notifications: {
    isPushSupported: () => boolean;
    requestPermission: () => Promise<boolean>;
    addEventListener: (name: 'permissionChange', listener: (granted: boolean) => void) => void;
    removeEventListener: (name: 'permissionChange', listener: (granted: boolean) => void) => void;
  };
  User: {
    PushSubscription: OneSignalPushSubscription;
  };
};

declare global {
  interface Window {
    OneSignalDeferred?: Array<(sdk: OneSignalSdk) => void | Promise<void>>;
  }
}
