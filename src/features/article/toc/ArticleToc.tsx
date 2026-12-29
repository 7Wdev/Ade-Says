import '@m3e/web/icon-button';
import '@m3e/web/theme';
import { createElement, useCallback, useState } from 'react';
import { useHydrated } from '@/lib/client/useHydrated';
import type { ReaderHeading } from '@/types/article-reader';
import type { ArticleLang } from '@/types/content';
import { ARTICLE_LABELS } from '../article-labels';
import { ARTICLE_LANGUAGES } from '../article-languages';
import { TocNavigation } from './TocNavigation';
import type { TocDrawer } from './useTocDrawer';

interface ArticleTocProps {
  readonly articleKey: string;
  readonly drawer: TocDrawer;
  readonly headings: readonly ReaderHeading[];
  readonly lang: ArticleLang;
  readonly themeColor: string;
}

function getToggleLabel({ isHandleOut, isOpen }: TocDrawer) {
  if (isOpen) return 'Close table of contents';
  return isHandleOut ? 'Open table of contents' : 'Pull out table of contents handle';
}

export function ArticleToc({ articleKey, drawer, headings, lang, themeColor }: ArticleTocProps) {
  const isHydrated = useHydrated();
  const [initialKey] = useState(articleKey);
  const [readyKey, setReadyKey] = useState('');
  const handleReady = useCallback(() => setReadyKey(articleKey), [articleKey]);
  const { close, dragProps, isHandleOut, isOpen, toggle } = drawer;
  const pointsLeft = isOpen === (lang === 'en');

  let state = '';
  if (readyKey === articleKey) state = ' is-ready';
  // The handle is in the first paint. Its list is measured after hydration.
  else if (articleKey === initialKey && headings.length > 0) state = ' is-handle-ready';

  return (
    <div className="article-toc-theme-portal">
      <m3e-theme
        color={themeColor}
        contrast="standard"
        motion="expressive"
        scheme="dark"
        strong-focus
        variant="content"
      >
        {isHydrated && (
          <div aria-hidden="true" className="article-toc-source" id="article-toc-source" key={`source:${articleKey}`}>
            {headings.map(({ label, level }, index) => createElement(`h${level}`, { key: index }, label))}
          </div>
        )}
        <div aria-hidden="true" className={`article-toc-scrim${isOpen ? ' is-open' : ''}`} onPointerDown={close} />
        <aside
          aria-label={ARTICLE_LABELS[lang].toc.label}
          className={`article-toc-rail${isOpen ? ' is-open' : ''}${state}`}
          dir={ARTICLE_LANGUAGES[lang].dir}
          {...dragProps}
        >
          <div className={`article-toc-toggle-shell${isHandleOut ? ' is-armed' : ''}`}>
            <m3e-icon-button
              aria-controls="article-toc-navigation"
              aria-expanded={isOpen ? 'true' : 'false'}
              aria-label={getToggleLabel(drawer)}
              className="article-toc-toggle"
              data-early-tap=""
              onClick={toggle}
              size="small"
              variant="tonal"
            >
              <m3e-icon
                aria-hidden="true"
                filled
                name={pointsLeft ? 'chevron_left' : 'chevron_right'}
                variant="rounded"
              />
            </m3e-icon-button>
          </div>
          {isHydrated && (
            <TocNavigation isOpen={isOpen} key={articleKey} lang={lang} onClose={close} onReady={handleReady} />
          )}
        </aside>
      </m3e-theme>
    </div>
  );
}
