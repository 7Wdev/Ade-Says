import {
  createElement,
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import '@m3e/web/chips';
import '@m3e/web/divider';
import '@m3e/web/fab';
import '@m3e/web/fab-menu';
import '@m3e/web/segmented-button';
import type { M3eThemeElement } from '@m3e/web/theme';
import '@m3e/web/toc';
import { M3eSnackbar } from '@m3e/web/snackbar';

import type FloatingAudioPlayer from './FloatingAudioPlayer';
import ArticleRenderer from './ArticleRenderer';
import { NarrationLoading } from './NarrationLoading';
import NavigationButton from '../../../components/navigation/NavigationButton';
import PostDiscussion from './PostDiscussion';
import type { PostReaderRecord } from '../../../types/content';
import type { NarrationTrackMap } from '../../../types/narration';
import ClientSeoMetadata from '../../../components/seo/ClientSeoMetadata';
import { buildNotFoundSeo, buildPostSeo } from '../../../lib/seo/seo-metadata';
import NotificationButton from '../../../components/notifications/NotificationButton';
import { usePortalTarget } from '../../../lib/client/usePortalTarget';
import { useArticleThemeColor } from '../hooks/useArticleThemeColor';
import { useArticleTocController } from '../hooks/useArticleTocController';
import {
  ARTICLE_BOOKMARK_STORAGE_KEY,
  readArticleBookmarks,
  writeArticleBookmarks,
  type ArticleBookmarkStore,
} from '../lib/article-bookmarks';
import { extractArticleTocHeadings } from '../lib/article-toc';
import { parseBilingualContent } from '../lib/bilingual-content';
import { copyTextToClipboard } from '../lib/clipboard';
import { ARTICLE_LANGUAGE_LABELS } from '../model/article-languages';
import '../styles/article.css';
import '../styles/article-header-fallback.css';

type ArticlePageProps = {
  readonly post?: PostReaderRecord;
};

function ArticlePage({ post }: ArticlePageProps) {
  const articleThemeColor = useArticleThemeColor(
    post?.meta.thumbnail,
    post?.meta.thumbnailThemeColor,
  );
  const [lang, setLang] = useState<'en' | 'ar'>('en');
  const [hasChangedLanguage, setHasChangedLanguage] = useState(false);
  const [isAudioExpanded, setIsAudioExpanded] = useState(false);
  const [AudioPlayer, setAudioPlayer] = useState<typeof FloatingAudioPlayer | null>(null);
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);
  const [isFabMenuOpen, setIsFabMenuOpen] = useState(false);
  const [shareStatus, setShareStatus] = useState<'idle' | 'copied' | 'error'>('idle');
  const [bookmarks, setBookmarks] = useState<ArticleBookmarkStore>(readArticleBookmarks);
  const [bookmarkScrollRequest, setBookmarkScrollRequest] = useState(0);
  const [pageSelection, setPageSelection] = useState({
    pageIndex: 0,
    postId: '',
  });
  const [narrationProgress, setNarrationProgress] = useState({
    key: '',
    wordIndex: null as number | null,
  });
  const [bookmarkGuideMode, setBookmarkGuideMode] = useState<'click' | 'tap'>('tap');
  const portalTarget = usePortalTarget();
  const articleThemeRef = useRef<M3eThemeElement | null>(null);
  const shareResetTimeoutRef = useRef<number | null>(null);
  const shareStackRef = useRef<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    const theme = articleThemeRef.current;

    if (!theme) {
      return undefined;
    }

    let cancelled = false;
    let syncFrame = 0;
    const rootStyle = document.documentElement.style;
    const syncNavbarPalette = () => {
      syncFrame = 0;
      const themeStyle = window.getComputedStyle(theme);
      const container = themeStyle.getPropertyValue('--md-sys-color-primary-container').trim();
      const onContainer = themeStyle.getPropertyValue('--md-sys-color-on-primary-container').trim();

      if (container && onContainer) {
        rootStyle.setProperty('--app-nav-tonal-container', container);
        rootStyle.setProperty('--app-nav-on-tonal-container', onContainer);
      }
    };
    const scheduleNavbarPaletteSync = () => {
      if (!cancelled && !syncFrame) {
        syncFrame = window.requestAnimationFrame(syncNavbarPalette);
      }
    };

    theme.addEventListener('change', scheduleNavbarPaletteSync);
    void theme.updateComplete.then(scheduleNavbarPaletteSync);

    return () => {
      cancelled = true;
      theme.removeEventListener('change', scheduleNavbarPaletteSync);

      if (syncFrame) {
        window.cancelAnimationFrame(syncFrame);
      }

      rootStyle.removeProperty('--app-nav-tonal-container');
      rootStyle.removeProperty('--app-nav-on-tonal-container');
    };
  }, []);

  const selectedPageIndex = post && pageSelection.postId === post.meta.id
    ? Math.min(pageSelection.pageIndex, post.pages.length - 1)
    : 0;
  const activePage = post?.pages[selectedPageIndex];

  const { ar: arContent, en: enContent } = useMemo(
    () => parseBilingualContent(activePage?.content ?? ''),
    [activePage],
  );

  const activeContent = lang === 'en' ? enContent : (arContent || enContent);
  const narrationTracks = useMemo<NarrationTrackMap>(() => ({
    en: post?.meta.audioEn
      ? {
        content: enContent,
        label: 'English narration',
        src: post.meta.audioEn,
        transcriptSrc: post.meta.transcriptEn,
      }
      : undefined,
    ar: post?.meta.audioAr
      ? {
        content: arContent || enContent,
        label: 'Arabic narration',
        src: post.meta.audioAr,
        transcriptSrc: post.meta.transcriptAr,
      }
      : undefined,
  }), [arContent, enContent, post]);

  const activeNarrationTrack = narrationTracks[lang];
  const narrationKey = `${post?.meta.id ?? 'missing'}:${activePage?.id ?? 'page'}:${lang}:${activeContent.length}`;
  const {
    close: closeToc,
    finishDrag: finishTocDrag,
    handlePointerDown: handleTocPointerDown,
    handlePointerMove: handleTocPointerMove,
    handleToggle: handleTocToggle,
    isHandleArmed: isTocHandleArmed,
    isOpen: isTocOpen,
    isReady: isTocReady,
    tocRef,
  } = useArticleTocController({ lang, narrationKey });
  const tocSourceHeadings = useMemo(
    () => extractArticleTocHeadings(activeContent),
    [activeContent],
  );
  const bookmarkKey = narrationKey;
  const activeBookmarkWord = bookmarks[bookmarkKey]?.wordIndex ?? null;
  const activeNarrationWord = narrationProgress.key === narrationKey ? narrationProgress.wordIndex : null;
  const articleNarration = useMemo(() => ({
    activeWordIndex: activeNarrationWord,
    enabled: Boolean(activeNarrationTrack?.src),
  }), [activeNarrationTrack?.src, activeNarrationWord]);
  const articleBookmark = useMemo(() => ({
    activeWordIndex: activeBookmarkWord,
    onToggle: (wordIndex: number) => {
      setBookmarks((currentBookmarks) => {
        const currentBookmark = currentBookmarks[bookmarkKey];
        const nextBookmarks = { ...currentBookmarks };

        if (currentBookmark?.wordIndex === wordIndex) {
          delete nextBookmarks[bookmarkKey];
        } else {
          nextBookmarks[bookmarkKey] = {
            updatedAt: Date.now(),
            wordIndex,
          };
        }

        return nextBookmarks;
      });
    },
    scrollRequest: bookmarkScrollRequest,
  }), [activeBookmarkWord, bookmarkKey, bookmarkScrollRequest]);

  const handleFabMenuToggle = useCallback(() => {
    setIsFabMenuOpen((currentOpen) => !currentOpen);
  }, []);

  const shareMenuId = `post-share-menu-${post?.meta.id ?? 'missing'}`;
  const canUseNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  const hasNarration = Boolean(activeNarrationTrack?.src);
  const isAudioExpandedVisible = hasNarration && isAudioExpanded;
  const isAudioFabMode = hasNarration && isAudioPlaying && !isAudioExpandedVisible;
  const isFabMenuVisible = isFabMenuOpen && !isAudioExpandedVisible && !isAudioFabMode;
  const articleActionsLabel = lang === 'ar'
    ? '\u062e\u064a\u0627\u0631\u0627\u062a \u0627\u0644\u0645\u0642\u0627\u0644'
    : 'Article actions';
  const shareButtonLabel = shareStatus === 'copied'
    ? (lang === 'ar' ? '\u062a\u0645 \u0627\u0644\u0646\u0633\u062e' : 'Copied')
    : shareStatus === 'error'
      ? (lang === 'ar' ? '\u0641\u0634\u0644 \u0627\u0644\u0646\u0633\u062e' : 'Copy failed')
      : (lang === 'ar' ? '\u0634\u0627\u0631\u0643 \u0627\u0644\u0645\u0642\u0627\u0644' : 'Share Article');
  const shareFabAriaLabel = shareStatus === 'idle'
    ? articleActionsLabel
    : shareButtonLabel;
  const audioFabAriaLabel = lang === 'ar'
    ? '\u0627\u0641\u062a\u062d \u0645\u0634\u063a\u0644 \u0627\u0644\u0646\u0637\u0642 \u0627\u0644\u0635\u0648\u062a\u064a'
    : 'Open narration player';
  const closeFabAriaLabel = lang === 'ar'
    ? '\u0623\u063a\u0644\u0642 \u062e\u064a\u0627\u0631\u0627\u062a \u0627\u0644\u0645\u0642\u0627\u0644'
    : 'Close article actions';
  const audioMenuLabel = lang === 'ar' ? '\u0641\u062a\u062d \u0627\u0644\u0646\u0637\u0642 \u0627\u0644\u0635\u0648\u062a\u064a' : 'Open narration';
  const bookmarkMenuLabel = lang === 'ar' ? '\u0627\u0630\u0647\u0628 \u0644\u0644\u0639\u0644\u0627\u0645\u0629' : 'Go to bookmark';
  const bookmarkGuideLabel = lang === 'ar'
    ? (bookmarkGuideMode === 'tap'
      ? '\u0627\u0636\u063a\u0637 \u062b\u0644\u0627\u062b \u0645\u0631\u0627\u062a \u0639\u0644\u0649 \u0643\u0644\u0645\u0629 \u0644\u0648\u0636\u0639 \u0639\u0644\u0627\u0645\u0629'
      : '\u0627\u0646\u0642\u0631 \u062b\u0644\u0627\u062b \u0645\u0631\u0627\u062a \u0639\u0644\u0649 \u0643\u0644\u0645\u0629 \u0644\u0648\u0636\u0639 \u0639\u0644\u0627\u0645\u0629')
    : (bookmarkGuideMode === 'tap'
      ? 'Triple-tap a word to bookmark'
      : 'Triple-click a word to bookmark');
  const bookmarkGuideDemoWord = lang === 'ar'
    ? '\u0643\u0644\u0645\u0629'
    : 'word';
  const copyLinkLabel = lang === 'ar' ? '\u0627\u0646\u0633\u062e \u0627\u0644\u0631\u0627\u0628\u0637' : 'Copy link';
  const nativeShareLabel = lang === 'ar' ? '\u0645\u0634\u0627\u0631\u0643\u0629 \u0645\u0628\u0627\u0634\u0631\u0629' : 'Share...';
  const shareUrl = typeof window === 'undefined' ? '' : window.location.href;

  const handleLanguageChange = useCallback((nextLang: 'en' | 'ar') => {
    if (nextLang === 'ar') setHasChangedLanguage(true);
    setLang(nextLang);
    setIsFabMenuOpen(false);
    closeToc();

    if (!narrationTracks[nextLang]?.src) {
      setIsAudioExpanded(false);
      setIsAudioPlaying(false);
    }
  }, [closeToc, narrationTracks]);

  const showEnglish = useCallback(() => {
    handleLanguageChange('en');
  }, [handleLanguageChange]);

  const showArabic = useCallback(() => {
    handleLanguageChange('ar');
  }, [handleLanguageChange]);

  const handleActiveNarrationWord = useCallback((wordIndex: number | null) => {
    setNarrationProgress({ key: narrationKey, wordIndex });
  }, [narrationKey]);

  const handleGoToBookmark = useCallback(() => {
    setIsFabMenuOpen(false);

    if (activeBookmarkWord === null) {
      return;
    }

    setBookmarkScrollRequest((request) => request + 1);
  }, [activeBookmarkWord]);

  const handlePageSelect = useCallback((pageIndex: number) => {
    if (!post) {
      return;
    }

    setPageSelection({
      pageIndex,
      postId: post.meta.id,
    });
  }, [post]);

  const handleCopyLink = useCallback(async () => {
    setIsFabMenuOpen(false);

    if (!shareUrl) {
      setShareStatus('error');
      return;
    }

    try {
      await copyTextToClipboard(shareUrl);
      setShareStatus('copied');
      M3eSnackbar.open(
        lang === 'ar' ? '\u062a\u0645 \u0646\u0633\u062e \u0627\u0644\u0631\u0627\u0628\u0637' : 'Link copied',
        { duration: 2200 },
      );
    } catch {
      setShareStatus('error');
      M3eSnackbar.open(
        lang === 'ar' ? '\u062a\u0639\u0630\u0651\u0631 \u0646\u0633\u062e \u0627\u0644\u0631\u0627\u0628\u0637' : 'Could not copy the link',
        true,
        { duration: 3600 },
      );
    }
  }, [lang, shareUrl]);
  const handleNativeShare = useCallback(async () => {
    setIsFabMenuOpen(false);

    if (!post || !shareUrl || typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
      setShareStatus('error');
      return;
    }

    try {
      await navigator.share({
        title: lang === 'ar' && post.meta.titleAr ? post.meta.titleAr : post.meta.title,
        text: lang === 'ar'
          ? '\u0642\u0631\u0623\u062a \u0647\u0630\u0647 \u0627\u0644\u0645\u0642\u0627\u0644\u0629 \u0639\u0644\u0649 Ade Says \u0648\u062d\u0628\u064a\u062a \u0623\u0634\u0627\u0631\u0643\u0647\u0627 \u0645\u0639\u0643'
          : 'I found this article on Ade Says and thought you might like it.',
        url: shareUrl,
      });
      setShareStatus('copied');
      M3eSnackbar.open(
        lang === 'ar' ? '\u062a\u0645\u0651\u062a \u0645\u0634\u0627\u0631\u0643\u0629 \u0627\u0644\u0645\u0642\u0627\u0644' : 'Article shared',
        { duration: 2200 },
      );
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        return;
      }

      setShareStatus('error');
      M3eSnackbar.open(
        lang === 'ar' ? '\u062a\u0639\u0630\u0651\u0631\u062a \u0645\u0634\u0627\u0631\u0643\u0629 \u0627\u0644\u0645\u0642\u0627\u0644' : 'Could not share the article',
        true,
        { duration: 3600 },
      );
    }
  }, [lang, post, shareUrl]);
  const handleAudioExpandedChange = useCallback((nextExpanded: boolean) => {
    setIsAudioExpanded(nextExpanded);

    if (nextExpanded) {
      setIsFabMenuOpen(false);
    }
  }, []);
  const handleOpenAudio = useCallback(async () => {
    handleAudioExpandedChange(true);
    if (AudioPlayer) return;

    try {
      const { default: Player } = await import('./FloatingAudioPlayer');
      setAudioPlayer(() => Player);
    } catch {
      handleAudioExpandedChange(false);
      M3eSnackbar.open(
        lang === 'ar' ? 'تعذر تحميل مشغّل الصوت' : 'Could not load the narration player',
        true,
        { duration: 3600 },
      );
    }
  }, [AudioPlayer, handleAudioExpandedChange, lang]);
  const handleCloseAudio = useCallback(() => handleAudioExpandedChange(false), [handleAudioExpandedChange]);
  const handleAudioPlayingChange = useCallback((playing: boolean) => {
    setIsAudioPlaying(playing);

    if (playing) {
      setIsFabMenuOpen(false);
    }
  }, []);

  useEffect(() => {
    writeArticleBookmarks(bookmarks);
  }, [bookmarks]);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const mediaQuery = window.matchMedia('(pointer: coarse)');
    const updateBookmarkGuideMode = () => {
      const prefersTap = mediaQuery.matches || navigator.maxTouchPoints > 0;
      setBookmarkGuideMode(prefersTap ? 'tap' : 'click');
    };

    updateBookmarkGuideMode();
    mediaQuery.addEventListener?.('change', updateBookmarkGuideMode);

    return () => mediaQuery.removeEventListener?.('change', updateBookmarkGuideMode);
  }, []);

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === ARTICLE_BOOKMARK_STORAGE_KEY) {
        setBookmarks(readArticleBookmarks());
      }
    };

    window.addEventListener('storage', handleStorage);

    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  useEffect(() => {
    if (shareStatus === 'idle') {
      return;
    }

    if (shareResetTimeoutRef.current !== null) {
      window.clearTimeout(shareResetTimeoutRef.current);
    }

    shareResetTimeoutRef.current = window.setTimeout(() => {
      setShareStatus('idle');
      shareResetTimeoutRef.current = null;
    }, 2200);

    return () => {
      if (shareResetTimeoutRef.current !== null) {
        window.clearTimeout(shareResetTimeoutRef.current);
        shareResetTimeoutRef.current = null;
      }
    };
  }, [shareStatus]);

  useEffect(() => {
    if (!isFabMenuVisible) {
      return undefined;
    }

    const closeMenu = () => setIsFabMenuOpen(false);
    const handleOutsidePointer = (event: PointerEvent) => {
      if (event.target instanceof Node && !shareStackRef.current?.contains(event.target)) {
        closeMenu();
      }
    };
    const handleMenuKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeMenu();
      }
    };

    document.addEventListener('pointerdown', handleOutsidePointer, true);
    document.addEventListener('keydown', handleMenuKeyDown);
    window.addEventListener('resize', closeMenu);

    return () => {
      document.removeEventListener('pointerdown', handleOutsidePointer, true);
      document.removeEventListener('keydown', handleMenuKeyDown);
      window.removeEventListener('resize', closeMenu);
    };
  }, [isFabMenuVisible]);

  const seoMeta = useMemo(() => (
    post
      ? buildPostSeo(post, lang)
      : buildNotFoundSeo(
        'Post not found',
        'The requested article could not be found on Ade Says.',
        '/blog',
      )
  ), [lang, post]);

  if (!post) {
    return (
      <div className="not-found">
        <ClientSeoMetadata meta={seoMeta} />
        <h1>Post not found</h1>
        <NavigationButton href="/blog" className="back-link" size="extra-small" variant="tonal">
          Return to blog
        </NavigationButton>
      </div>
    );
  }

  return (
    <>
      {hasChangedLanguage && <ClientSeoMetadata meta={seoMeta} />}
      {portalTarget && createPortal(
        <div className="article-floating-actions">
          <div
            className="article-bookmark-toast"
            dir={lang === 'ar' ? 'rtl' : 'ltr'}
            key={post.meta.id}
            role="note"
          >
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
                name={bookmarkGuideMode === 'tap' ? 'touch_app' : 'mouse'}
                variant="rounded"
              />
            </span>
            <span className="article-bookmark-toast-label">{bookmarkGuideLabel}</span>
            <span aria-hidden="true" className="article-bookmark-toast-preview">
              <span className="article-bookmark-toast-word">{bookmarkGuideDemoWord}</span>
              <m3e-icon
                aria-hidden="true"
                className="article-bookmark-toast-icon"
                filled
                name="bookmark"
                variant="rounded"
              />
            </span>
          </div>
          <div
            className={`article-share-stack${isAudioExpandedVisible ? ' is-hidden' : ''}`}
            data-lang={lang}
            ref={shareStackRef}
          >
            {!isAudioFabMode && (
              <div
                aria-hidden={isFabMenuVisible ? undefined : 'true'}
                aria-label={articleActionsLabel}
                className={`article-share-menu${isFabMenuVisible ? ' is-open' : ''}`}
                id={shareMenuId}
                onClick={() => setIsFabMenuOpen(false)}
                role="menu"
              >
                {hasNarration && (
                  <m3e-fab-menu-item
                    className="article-share-menu-item is-narration"
                    onClick={handleOpenAudio}
                  >
                    <m3e-icon aria-hidden="true" filled name="headphones" slot="icon" variant="rounded" />
                    {audioMenuLabel}
                  </m3e-fab-menu-item>
                )}
                <NotificationButton lang={lang} />
                <m3e-fab-menu-item
                  aria-disabled={activeBookmarkWord === null ? 'true' : 'false'}
                  className={`article-share-menu-item is-bookmark${activeBookmarkWord === null ? ' is-disabled' : ''}`}
                  disabled={activeBookmarkWord === null}
                  onClick={handleGoToBookmark}
                >
                  <m3e-icon aria-hidden="true" filled name="bookmark" slot="icon" variant="rounded" />
                  {bookmarkMenuLabel}
                </m3e-fab-menu-item>
                {canUseNativeShare && (
                  <m3e-fab-menu-item
                    className="article-share-menu-item is-share"
                    onClick={handleNativeShare}
                  >
                    <m3e-icon aria-hidden="true" filled name="ios_share" slot="icon" variant="rounded" />
                    {nativeShareLabel}
                  </m3e-fab-menu-item>
                )}
                <m3e-fab-menu-item
                  className="article-share-menu-item is-copy-link"
                  onClick={handleCopyLink}
                >
                  <m3e-icon aria-hidden="true" filled name="link" slot="icon" variant="rounded" />
                  {copyLinkLabel}
                </m3e-fab-menu-item>
              </div>
            )}
            {isAudioFabMode ? (
              <m3e-fab
                aria-label={audioFabAriaLabel}
                className="article-share-fab is-audio-mode"
                lowered
                onClick={handleOpenAudio}
                size="small"
                variant="primary"
              >
                <m3e-icon aria-hidden="true" filled name="graphic_eq" variant="rounded" />
              </m3e-fab>
            ) : (
              <m3e-fab
                aria-controls={shareMenuId}
                aria-expanded={isFabMenuVisible ? 'true' : 'false'}
                aria-haspopup="menu"
                aria-label={isFabMenuVisible ? closeFabAriaLabel : shareFabAriaLabel}
                className={`article-share-fab${isFabMenuVisible ? ' is-menu-open' : ''}${shareStatus !== 'idle' ? ` is-${shareStatus}` : ''}`}
                lowered
                onClick={handleFabMenuToggle}
                size="small"
                variant={shareStatus === 'error' ? 'tertiary' : 'primary'}
              >
                <m3e-icon
                  aria-hidden="true"
                  filled
                  name={shareStatus === 'copied'
                    ? 'check'
                    : shareStatus === 'error'
                      ? 'error'
                      : isFabMenuVisible
                        ? 'close'
                        : 'tune'}
                  variant="rounded"
                />
              </m3e-fab>
            )}
          </div>
        </div>,
        portalTarget
      )}
      {portalTarget && createPortal(
        <div className="article-toc-theme-portal">
          <m3e-theme
            color={articleThemeColor}
            contrast="standard"
            motion="expressive"
            scheme="dark"
            strong-focus
            variant="content"
          >
          <div
            aria-hidden="true"
            className="article-toc-source"
            id="article-toc-source"
            key={`toc-source:${narrationKey}`}
          >
            {tocSourceHeadings.map((heading, index) => createElement(
              `h${heading.level}`,
              { key: `${heading.level}:${index}:${heading.label}` },
              heading.label,
            ))}
          </div>
          <div
            aria-hidden="true"
            className={`article-toc-scrim${isTocOpen ? ' is-open' : ''}`}
            onPointerDown={closeToc}
          />
          <aside
            aria-label={lang === 'ar' ? '\u062c\u062f\u0648\u0644 \u0645\u062d\u062a\u0648\u064a\u0627\u062a \u0627\u0644\u0645\u0642\u0627\u0644' : 'Article table of contents'}
            className={`article-toc-rail${isTocOpen ? ' is-open' : ''}${isTocReady ? ' is-ready' : ''}`}
            dir={lang === 'ar' ? 'rtl' : 'ltr'}
            onPointerCancel={(event) => finishTocDrag(event, true)}
            onPointerDown={handleTocPointerDown}
            onPointerMove={handleTocPointerMove}
            onPointerUp={(event) => finishTocDrag(event, false)}
          >
            <div className={`article-toc-toggle-shell${isTocHandleArmed ? ' is-armed' : ''}`}>
              <m3e-icon-button
                aria-controls="article-toc-navigation"
                aria-expanded={isTocOpen ? 'true' : 'false'}
                aria-label={isTocOpen
                  ? 'Close table of contents'
                  : isTocHandleArmed
                    ? 'Open table of contents'
                    : 'Pull out table of contents handle'}
                className="article-toc-toggle"
                onClick={handleTocToggle}
                size="small"
                variant="tonal"
              >
                <m3e-icon
                  aria-hidden="true"
                  filled
                  name={lang === 'ar'
                    ? (isTocOpen ? 'chevron_right' : 'chevron_left')
                    : (isTocOpen ? 'chevron_left' : 'chevron_right')}
                  variant="rounded"
                />
              </m3e-icon-button>
            </div>
            <m3e-toc
              aria-label={lang === 'ar' ? '\u062c\u062f\u0648\u0644 \u0645\u062d\u062a\u0648\u064a\u0627\u062a \u0627\u0644\u0645\u0642\u0627\u0644' : 'Article table of contents'}
              className="article-toc"
              for="article-toc-source"
              id="article-toc-navigation"
              key={`toc:${narrationKey}`}
              max-depth={3}
              onClick={closeToc}
              ref={tocRef}
            >
              <span slot="overline">{lang === 'ar' ? '\u0641\u064a \u0647\u0630\u0647 \u0627\u0644\u0635\u0641\u062d\u0629' : 'On this page'}</span>
              <span slot="title">{lang === 'ar' ? '\u0627\u0644\u0645\u062d\u062a\u0648\u064a\u0627\u062a' : 'Contents'}</span>
            </m3e-toc>
          </aside>
          </m3e-theme>
        </div>,
        portalTarget
      )}
      <m3e-theme
        className="article-dynamic-theme"
        color={articleThemeColor}
        contrast="standard"
        motion="expressive"
        scheme="dark"
        strong-focus
        ref={articleThemeRef}
        variant="content"
      >
        <div aria-hidden="true" className="article-theme-backdrop" />
        <article className="post-view">
        <div className="article-toolbar">
          <m3e-button className="back-link post-back-link" href="/blog" role="link" shape="rounded" size="extra-small" variant="filled">
            <m3e-icon aria-hidden="true" filled name="arrow_back" slot="icon" variant="rounded" />
            <span className="navigation-upgraded-label">Back to Blog</span>
            <a className="navigation-fallback-link" href="/blog">Back to Blog</a>
          </m3e-button>
          <div className="article-toolbar-actions">
            <m3e-segmented-button aria-label="Article language" className="lang-switcher">
              <m3e-button-segment checked={lang === 'en'} onClick={showEnglish} value="en">{ARTICLE_LANGUAGE_LABELS.en}</m3e-button-segment>
              <m3e-button-segment checked={lang === 'ar'} className="arabic-text" lang="ar" onClick={showArabic} value="ar">{ARTICLE_LANGUAGE_LABELS.ar}</m3e-button-segment>
            </m3e-segmented-button>
          </div>
        </div>

        <header className="article-header" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
          <h1 className="article-title">{lang === 'ar' && post.meta.titleAr ? post.meta.titleAr : post.meta.title}</h1>
          <div className="article-meta">
            <span>{post.meta.date}</span> {'\u2022'} <span>{post.meta.author}</span>
          </div>
          {post.meta.tags && post.meta.tags.length > 0 && (
            <m3e-chip-set aria-label="Article tags" className="article-tags">
              {post.meta.tags.map((tag) => (
                <m3e-chip key={tag} variant="outlined">{tag}</m3e-chip>
              ))}
            </m3e-chip-set>
          )}
          {(post.meta.excerpt || post.meta.excerptAr) && (
            <p className="article-excerpt">
              {lang === 'ar' && post.meta.excerptAr ? post.meta.excerptAr : post.meta.excerpt}
            </p>
          )}
          <m3e-divider className="article-header-divider" />
        </header>

        <div className="article-reading-layout" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
          <div className="article-content" dir={lang === 'ar' ? 'rtl' : 'ltr'} id="article-page-content">
            <ArticleRenderer
              bookmark={articleBookmark}
              content={activeContent}
              lang={lang}
              narration={articleNarration}
            />
          </div>
        </div>
        {post.pages.length > 1 && (
          <>
            <m3e-divider className="article-page-divider" />
            <nav className="article-page-nav" aria-label="Article pages">
              <span className="article-page-nav-label">Pages</span>
              <div className="article-page-nav-buttons">
                {post.pages.map((page, index) => (
                  <m3e-button
                    aria-current={index === selectedPageIndex ? 'page' : undefined}
                    key={page.id}
                    onClick={() => handlePageSelect(index)}
                    selected={index === selectedPageIndex}
                    shape="square"
                    size="extra-small"
                    toggle
                    type="button"
                    variant="tonal"
                  >
                    {lang === 'ar' && page.labelAr ? page.labelAr : page.label}
                  </m3e-button>
                ))}
              </div>
            </nav>
          </>
        )}
        <PostDiscussion
          lang={lang}
          postId={post.meta.id}
        />
        </article>
      </m3e-theme>
      {hasNarration && (AudioPlayer || isAudioExpandedVisible) && (
        <section
          aria-hidden={!isAudioExpandedVisible}
          aria-label="Article narration"
          className={`floating-audio-player ${isAudioExpandedVisible ? 'is-expanded' : 'is-collapsed'}`}
          inert={!isAudioExpandedVisible}
        >
          {AudioPlayer ? (
            <AudioPlayer
              expanded={isAudioExpandedVisible}
              key={narrationKey}
              lang={lang}
              onActiveWordChange={handleActiveNarrationWord}
              onExpandedChange={handleAudioExpandedChange}
              onPlayingChange={handleAudioPlayingChange}
              tracks={narrationTracks}
            />
          ) : <NarrationLoading lang={lang} onClose={handleCloseAudio} />}
        </section>
      )}
    </>
  );
}

export default memo(ArticlePage);

