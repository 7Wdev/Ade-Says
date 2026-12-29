import '@m3e/web/fab';
import '@m3e/web/fab-menu';
import { useRef } from 'react';
import NotificationButton from '@/components/notifications/NotificationButton';
import { useHydrated } from '@/lib/client/useHydrated';
import type { ArticleLang, PostMeta } from '@/types/content';
import { ARTICLE_LABELS } from '../article-labels';
import type { NarrationPanelState } from '../narration/useNarrationPanel';
import { BookmarkGuide } from './BookmarkGuide';
import { useArticleShare, type ShareStatus } from './useArticleShare';
import { useDismiss } from './useDismiss';

const STATUS_ICONS: Record<ShareStatus, string> = { copied: 'check', error: 'error', idle: 'tune' };

interface ActionItemProps {
  readonly disabled?: boolean;
  readonly icon: string;
  readonly label: string;
  readonly name: string;
  readonly onClick: () => void;
}

function ActionItem({ disabled, icon, label, name, onClick }: ActionItemProps) {
  return (
    <m3e-fab-menu-item
      aria-disabled={disabled}
      className={`article-share-menu-item is-${name}${disabled ? ' is-disabled' : ''}`}
      disabled={disabled}
      onClick={onClick}
    >
      <m3e-icon aria-hidden="true" filled name={icon} slot="icon" variant="rounded" />
      {label}
    </m3e-fab-menu-item>
  );
}

interface ArticleActionsProps {
  readonly hasBookmark: boolean;
  readonly isOpen: boolean;
  readonly lang: ArticleLang;
  readonly meta: PostMeta;
  readonly narration: NarrationPanelState;
  readonly onClose: () => void;
  readonly onGoToBookmark: () => void;
  readonly onToggle: () => void;
}

export function ArticleActions({
  hasBookmark,
  isOpen,
  lang,
  meta,
  narration,
  onClose,
  onGoToBookmark,
  onToggle,
}: ArticleActionsProps) {
  const isHydrated = useHydrated();
  const stackRef = useRef<HTMLDivElement>(null);
  const { copyLink, share, status } = useArticleShare(meta, lang);
  const isMenuOpen = isOpen && !narration.isExpanded && !narration.isMinimized;
  const { actions: labels, narration: narrationLabels } = ARTICLE_LABELS[lang];
  const statusLabels = { copied: labels.copied, error: labels.copyFailed, idle: labels.openMenu };
  const menuId = `post-share-menu-${meta.id}`;

  useDismiss(stackRef, isMenuOpen, onClose);

  return (
    <div className="article-floating-actions">
      {isHydrated && <BookmarkGuide lang={lang} />}
      <div
        className={`article-share-stack${narration.isExpanded ? ' is-hidden' : ''}`}
        data-lang={lang}
        ref={stackRef}
      >
        {isHydrated && !narration.isMinimized && (
          <div
            aria-hidden={isMenuOpen ? undefined : 'true'}
            aria-label={labels.openMenu}
            className={`article-share-menu${isMenuOpen ? ' is-open' : ''}`}
            id={menuId}
            onClick={onClose}
            role="menu"
          >
            {narration.track && (
              <ActionItem icon="headphones" label={narrationLabels.open} name="narration" onClick={narration.open} />
            )}
            <NotificationButton lang={lang} />
            <ActionItem
              disabled={!hasBookmark}
              icon="bookmark"
              label={labels.goToBookmark}
              name="bookmark"
              onClick={onGoToBookmark}
            />
            {typeof navigator.share === 'function' && (
              <ActionItem icon="ios_share" label={labels.share} name="share" onClick={share} />
            )}
            <ActionItem icon="link" label={labels.copyLink} name="copy-link" onClick={copyLink} />
          </div>
        )}
        {narration.isMinimized ? (
          <m3e-fab
            aria-label={narrationLabels.openPlayer}
            className="article-share-fab is-audio-mode"
            lowered
            onClick={narration.open}
            size="small"
            variant="primary"
          >
            <m3e-icon aria-hidden="true" filled name="graphic_eq" variant="rounded" />
          </m3e-fab>
        ) : (
          <m3e-fab
            aria-controls={menuId}
            aria-expanded={isMenuOpen ? 'true' : 'false'}
            aria-haspopup="menu"
            aria-label={isMenuOpen ? labels.close : statusLabels[status]}
            className={`article-share-fab${isMenuOpen ? ' is-menu-open' : ''}${status === 'idle' ? '' : ` is-${status}`}`}
            data-early-tap=""
            lowered
            onClick={onToggle}
            size="small"
            variant={status === 'error' ? 'tertiary' : 'primary'}
          >
            <m3e-icon
              aria-hidden="true"
              filled
              name={status === 'idle' && isMenuOpen ? 'close' : STATUS_ICONS[status]}
              variant="rounded"
            />
          </m3e-fab>
        )}
      </div>
    </div>
  );
}
