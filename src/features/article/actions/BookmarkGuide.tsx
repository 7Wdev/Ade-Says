import { useMediaQuery } from '@/lib/client/useMediaQuery';
import type { ArticleLang } from '@/types/content';
import { ARTICLE_LABELS } from '../article-labels';
import { ARTICLE_LANGUAGES } from '../article-languages';

export function BookmarkGuide({ lang }: { readonly lang: ArticleLang }) {
  const isTouch = useMediaQuery('(pointer: coarse)') || navigator.maxTouchPoints > 0;
  const labels = ARTICLE_LABELS[lang].bookmarks;

  return (
    <div className="article-bookmark-toast" dir={ARTICLE_LANGUAGES[lang].dir} role="note">
      <span aria-hidden="true" className="article-bookmark-toast-gesture">
        <span className="article-bookmark-toast-rings">
          <span className="article-bookmark-toast-ring" />
          <span className="article-bookmark-toast-ring" />
          <span className="article-bookmark-toast-ring" />
        </span>
        <m3e-icon
          aria-hidden="true"
          className="article-bookmark-toast-hand"
          filled
          name={isTouch ? 'touch_app' : 'mouse'}
          variant="rounded"
        />
      </span>
      <span className="article-bookmark-toast-label">{isTouch ? labels.tap : labels.click}</span>
      <span aria-hidden="true" className="article-bookmark-toast-preview">
        <span className="article-bookmark-toast-word">{labels.word}</span>
        <m3e-icon
          aria-hidden="true"
          className="article-bookmark-toast-icon"
          filled
          name="bookmark"
          variant="rounded"
        />
      </span>
    </div>
  );
}
