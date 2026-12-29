import '@m3e/web/theme';
import type { M3eThemeElement } from '@m3e/web/theme';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ClientSeoMetadata from '@/components/seo/ClientSeoMetadata';
import { buildPostSeo } from '@/lib/seo/seo-metadata';
import type { ArticleLang, PostReaderRecord } from '@/types/content';
import { ArticleActions } from './actions/ArticleActions';
import ArticleDiscussion from './ArticleDiscussion';
import { ArticleHeader } from './ArticleHeader';
import { ArticlePagination } from './ArticlePagination';
import { ArticleToolbar } from './ArticleToolbar';
import { ARTICLE_LANGUAGES } from './article-languages';
import { useBookmark } from './bookmarks/useBookmark';
import { NarrationPanel } from './narration/NarrationPanel';
import { useNarrationPanel } from './narration/useNarrationPanel';
import ArticleReader from './reader/ArticleReader';
import { ArticleToc } from './toc/ArticleToc';
import { useTocDrawer } from './toc/useTocDrawer';
import { useArticleThemeColor } from './useArticleThemeColor';
import { useNavbarPalette } from './useNavbarPalette';
import './styles/article.css';

function preloadArabicFont() {
  const family = window.getComputedStyle(document.documentElement).getPropertyValue('--font-arabic');
  if (family) void document.fonts.load(`400 18px ${family}`, ARTICLE_LANGUAGES.ar.label).catch(() => undefined);
}

function ArticlePage({ post }: { readonly post: PostReaderRecord }) {
  const { meta, pages } = post;
  const [lang, setLang] = useState<ArticleLang>('en');
  const [hasChangedLanguage, setHasChangedLanguage] = useState(false);
  const [pageIndex, setPageIndex] = useState(0);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const themeRef = useRef<M3eThemeElement>(null);
  const themeColor = useArticleThemeColor(meta.thumbnail, meta.thumbnailThemeColor);

  const page = pages[pageIndex];
  const content = page[lang] ?? page.en;
  const articleKey = `${meta.id}:${page.id}:${lang}:${content.length}`;
  const { dir } = ARTICLE_LANGUAGES[lang];

  const closeMenu = useCallback(() => setIsMenuOpen(false), []);
  const bookmark = useBookmark(articleKey);
  const narration = useNarrationPanel(meta, lang, closeMenu);
  const tocDrawer = useTocDrawer(lang);
  const seo = useMemo(() => hasChangedLanguage ? buildPostSeo(post, lang) : null, [hasChangedLanguage, lang, post]);
  useNavbarPalette(themeRef);

  // [id].astro repeats a tap that came before hydration.
  useEffect(() => {
    document.dispatchEvent(new Event('ade:article-ready'));
  }, []);

  const changeLanguage = (nextLang: ArticleLang) => {
    if (nextLang === 'ar') {
      preloadArabicFont();
      setHasChangedLanguage(true);
    }
    setLang(nextLang);
    bookmark.cancelScroll();
    closeMenu();
    tocDrawer.close();
  };

  const selectPage = (index: number) => {
    setPageIndex(index);
    bookmark.cancelScroll();
  };

  return (
    <>
      {seo && <ClientSeoMetadata meta={seo} />}
      <ArticleActions
        hasBookmark={bookmark.wordIndex !== null}
        isOpen={isMenuOpen}
        lang={lang}
        meta={meta}
        narration={narration}
        onClose={closeMenu}
        onGoToBookmark={bookmark.requestScroll}
        onToggle={() => setIsMenuOpen((isOpen) => !isOpen)}
      />
      <ArticleToc
        articleKey={articleKey}
        drawer={tocDrawer}
        headings={content.headings}
        lang={lang}
        themeColor={themeColor}
      />
      <m3e-theme
        className="article-dynamic-theme"
        color={themeColor}
        contrast="standard"
        motion="expressive"
        scheme="dark"
        strong-focus
        ref={themeRef}
        variant="content"
      >
        <div aria-hidden="true" className="article-theme-backdrop" />
        <article className="post-view">
          <ArticleToolbar lang={lang} onLanguageChange={changeLanguage} />
          <ArticleHeader lang={lang} meta={meta} />
          <div className="article-reading-layout" dir={dir}>
            <div className="article-content" dir={dir} id="article-page-content">
              <ArticleReader blocks={content.blocks} bookmark={bookmark} lang={lang} />
            </div>
          </div>
          {pages.length > 1 && (
            <ArticlePagination lang={lang} onSelect={selectPage} pages={pages} selectedIndex={pageIndex} />
          )}
          <ArticleDiscussion lang={lang} postId={meta.id} />
        </article>
      </m3e-theme>
      <NarrationPanel articleKey={articleKey} lang={lang} narration={narration} />
    </>
  );
}

export default memo(ArticlePage);
