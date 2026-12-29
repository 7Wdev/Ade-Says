import '@m3e/web/segmented-button';
import type { ArticleLang } from '@/types/content';
import { ARTICLE_LANGUAGES } from './article-languages';

interface ArticleToolbarProps {
  readonly lang: ArticleLang;
  readonly onLanguageChange: (lang: ArticleLang) => void;
}

export function ArticleToolbar({ lang, onLanguageChange }: ArticleToolbarProps) {
  return (
    <div className="article-toolbar">
      <m3e-button className="back-link post-back-link" href="/blog" role="link" shape="rounded" size="extra-small" variant="filled">
        <m3e-icon aria-hidden="true" filled name="arrow_back" slot="icon" variant="rounded" />
        <span className="navigation-upgraded-label">Back to Blog</span>
        <a className="navigation-fallback-link" href="/blog">Back to Blog</a>
      </m3e-button>
      <div className="article-toolbar-actions">
        <m3e-segmented-button aria-label="Article language" className="lang-switcher">
          <m3e-button-segment
            checked={lang === 'en'}
            data-early-tap=""
            onClick={() => onLanguageChange('en')}
            value="en"
          >
            {ARTICLE_LANGUAGES.en.label}
          </m3e-button-segment>
          <m3e-button-segment
            checked={lang === 'ar'}
            className="arabic-text"
            data-early-tap=""
            lang="ar"
            onClick={() => onLanguageChange('ar')}
            value="ar"
          >
            {ARTICLE_LANGUAGES.ar.label}
          </m3e-button-segment>
        </m3e-segmented-button>
      </div>
    </div>
  );
}
