import '@m3e/web/loading-indicator';
import type { ArticleLang } from '@/types/content';
import { ARTICLE_LABELS } from '../article-labels';
import { ARTICLE_LANGUAGES } from '../article-languages';
import { CloseButton } from './CloseButton';

interface NarrationLoadingProps {
  readonly lang: ArticleLang;
  readonly onClose: () => void;
}

export function NarrationLoading({ lang, onClose }: NarrationLoadingProps) {
  const labels = ARTICLE_LABELS[lang].narration;
  return (
    <div className="floating-audio-main" lang={lang} dir={ARTICLE_LANGUAGES[lang].dir}>
      <m3e-loading-indicator aria-hidden="true" variant="contained" />
      <strong className="audio-copy" role="status">{labels.loading}</strong>
      <CloseButton label={labels.collapse} onClick={onClose} />
    </div>
  );
}
