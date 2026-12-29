import type { ArticleLang } from '@/types/content';

export type NotificationStatus = 'denied' | 'granted' | 'idle' | 'requesting';
type Localized = Readonly<Record<ArticleLang, string>>;

export const NOTIFICATION_LABELS: Readonly<Record<NotificationStatus | 'unsubscribe', Localized>> = {
  denied: { ar: 'محظور', en: 'Blocked' },
  granted: { ar: 'مشترك', en: 'Subscribed' },
  idle: { ar: 'اشترك', en: 'Subscribe' },
  requesting: { ar: 'جاري الطلب…', en: 'Requesting…' },
  unsubscribe: { ar: 'إلغاء الاشتراك', en: 'Unsubscribe' },
};

export const NOTIFICATION_ICONS: Readonly<Record<NotificationStatus, string>> = {
  denied: 'notifications_off',
  granted: 'notifications_active',
  idle: 'notifications',
  requesting: 'notifications',
};

export const NOTIFICATION_MESSAGES = {
  subscribed: {
    ar: 'تم تفعيل إشعارات المدونة',
    en: 'Blog notifications turned on',
  },
  unsubscribed: {
    ar: 'تم إيقاف إشعارات المدونة',
    en: 'Blog notifications turned off',
  },
  unsupported: {
    ar: 'الإشعارات غير مدعومة في هذا المتصفح',
    en: 'Notifications are not supported in this browser',
  },
  blocked: {
    ar: 'الإشعارات محظورة في إعدادات المتصفح',
    en: 'Notifications are blocked in your browser settings',
  },
  // iOS allows web push only for sites on the Home Screen.
  homeScreen: {
    ar: 'أضف الموقع إلى الشاشة الرئيسية، ثم اشترك من هناك',
    en: 'Tap Share, choose Add to Home Screen, then subscribe from there',
  },
  unavailable: {
    ar: 'تعذّر تحميل خدمة الإشعارات. قد يكون مانع الإعلانات هو السبب',
    en: 'The notification service could not load. An ad blocker may be stopping it',
  },
  failed: {
    ar: 'تعذّر تحديث إعدادات الإشعارات',
    en: 'Could not update notification settings',
  },
} satisfies Record<string, Localized>;
