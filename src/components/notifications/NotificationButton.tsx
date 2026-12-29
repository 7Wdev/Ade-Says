import { memo, useLayoutEffect, useRef, useState } from 'react';
import type { ArticleLang } from '@/types/content';
import { connectNotifications } from './notification-controller';
import { NOTIFICATION_ICONS, NOTIFICATION_LABELS, type NotificationStatus } from './notification-texts';

function NotificationButton({ lang }: { readonly lang: ArticleLang }) {
  const [status, setStatus] = useState<NotificationStatus>('idle');
  const connection = useRef<ReturnType<typeof connectNotifications>>(null);

  useLayoutEffect(() => {
    const current = connectNotifications(setStatus);
    connection.current = current;
    return () => {
      connection.current = null;
      current.dispose();
    };
  }, []);

  const isDisabled = status === 'requesting' || status === 'denied';
  const warm = () => connection.current?.warm();

  return (
    <m3e-fab-menu-item
      aria-busy={status === 'requesting'}
      aria-disabled={isDisabled}
      className={`article-share-menu-item is-subscribe${isDisabled ? ' is-disabled' : ''}`}
      disabled={isDisabled}
      onClick={() => void connection.current?.toggle(lang)}
      onFocus={warm}
      onPointerEnter={warm}
    >
      <m3e-icon aria-hidden="true" filled name={NOTIFICATION_ICONS[status]} slot="icon" variant="rounded" />
      {NOTIFICATION_LABELS[status === 'granted' ? 'unsubscribe' : status][lang]}
    </m3e-fab-menu-item>
  );
}

export default memo(NotificationButton);
