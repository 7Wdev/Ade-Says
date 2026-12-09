import { memo, useLayoutEffect, useRef, useState } from 'react';
import {
  connectNotifications,
  getNotificationIcon,
  getNotificationLabels,
  type NotificationStatus,
} from './notification-controller';

interface NotificationButtonProps {
  lang: 'ar' | 'en';
}

/** Places the shared notification action in the article's React action menu. */
function NotificationButton({ lang }: NotificationButtonProps) {
  const [status, setStatus] = useState<NotificationStatus>('idle');
  const controller = useRef<ReturnType<typeof connectNotifications> | null>(null);

  useLayoutEffect(() => {
    const connection = connectNotifications(setStatus);
    controller.current = connection;
    return () => {
      controller.current = null;
      connection.dispose();
    };
  }, []);

  const labels = getNotificationLabels(lang);
  const disabled = status === 'requesting' || status === 'denied';
  const label = {
    denied: labels.blocked,
    granted: labels.unsubscribe,
    idle: labels.subscribe,
    requesting: labels.requesting,
  }[status];

  return (
    <m3e-fab-menu-item
      aria-busy={status === 'requesting'}
      aria-disabled={disabled}
      className={`article-share-menu-item is-subscribe${disabled ? ' is-disabled' : ''}`}
      disabled={disabled}
      onClick={() => void controller.current?.toggle(lang)}
      onFocus={() => controller.current?.warm()}
      onPointerEnter={() => controller.current?.warm()}
    >
      <m3e-icon aria-hidden="true" filled name={getNotificationIcon(status)} slot="icon" variant="rounded" />
      {label}
    </m3e-fab-menu-item>
  );
}

export default memo(NotificationButton);
