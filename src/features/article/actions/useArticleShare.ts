import { useEffect, useState } from 'react';
import { copyTextToClipboard } from '@/lib/client/clipboard';
import { showError, showMessage } from '@/lib/client/snackbar';
import type { ArticleLang, PostMeta } from '@/types/content';
import { ARTICLE_LABELS } from '../article-labels';

const STATUS_MS = 2200;

export type ShareStatus = 'idle' | 'copied' | 'error';

export function useArticleShare(meta: PostMeta, lang: ArticleLang) {
  const [status, setStatus] = useState<ShareStatus>('idle');
  const labels = ARTICLE_LABELS[lang].messages;

  useEffect(() => {
    if (status === 'idle') return;
    const timer = window.setTimeout(() => setStatus('idle'), STATUS_MS);
    return () => window.clearTimeout(timer);
  }, [status]);

  const report = (nextStatus: ShareStatus, message: string) => {
    setStatus(nextStatus);
    if (nextStatus === 'error') showError(message);
    else showMessage(message);
  };

  const copyLink = async () => {
    try {
      await copyTextToClipboard(window.location.href);
      report('copied', labels.copied);
    } catch {
      report('error', labels.copyFailed);
    }
  };

  const share = async () => {
    try {
      await navigator.share({
        title: (lang === 'ar' && meta.titleAr) || meta.title,
        text: labels.shareText,
        url: window.location.href,
      });
      report('copied', labels.shared);
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return;
      report('error', labels.shareFailed);
    }
  };

  return { copyLink, share, status };
}
