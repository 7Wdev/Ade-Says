import {
  memo,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';

import type { ArticleNarrationState } from '../../../types/narration';
import { ArticleBlockSkeleton, ArticleMarkdownBlock } from './ArticleMarkdownBlock';
import ViewportRender from './ViewportRender';
import { countNarrationWords } from '../lib/narration';
import {
  ARTICLE_ROOT_MARGIN,
  createArticleChunks,
  getArticleWidthClass,
  getChunkIndexForWord,
  getInitialRenderCount,
  getResponsiveChunkHeight,
  scheduleArticleIdleRender,
  type ArticleIdleRenderState,
  type ArticleWidthClass,
} from '../lib/article-virtualization';
import {
  applyBookmarkStyles,
  applyNarrationIncrementally,
  applyNarrationStyles,
  getArticleWord,
  getArticleWordFromEventTarget,
  getArticleWordFromPoint,
  getArticleWordIndex,
  getBookmarkLineMarkerPlacement,
  normalizeArticleWordIndexes,
  type ArticleBookmarkLineMarkerState,
} from '../lib/article-word-dom';

interface ArticleRendererProps {
  bookmark?: {
    activeWordIndex: number | null;
    onToggle: (wordIndex: number) => void;
    scrollRequest: number;
  };
  content: string;
  lang: 'en' | 'ar';
  narration?: ArticleNarrationState;
}

const ARTICLE_TOUCH_TRIPLE_TAP_DELAY = 520;
const ARTICLE_TOUCH_CLICK_SUPPRESSION = 700;
const ARTICLE_BOOKMARK_WORD_ENTRY_DURATION = 460;

type ArticleTapState = {
  count: number;
  lastTapTime: number;
  wordIndex: number | null;
};

function ArticleRenderer({ bookmark, content, lang, narration }: ArticleRendererProps) {
  const chunks = useMemo(() => createArticleChunks(content), [content]);
  const rootRef = useRef<HTMLDivElement>(null);
  const bookmarkInstructionsId = useId();
  // Hydration starts from the server layout. The layout effect measures the reader before paint.
  const [articleWidthClass, setArticleWidthClass] = useState<ArticleWidthClass>('wide');
  const initialRenderCount = useMemo(() => getInitialRenderCount(chunks, articleWidthClass), [articleWidthClass, chunks]);
  const articleRenderKey = useMemo(() => (
    `${chunks.length}:${chunks[0]?.id ?? ''}:${chunks[chunks.length - 1]?.id ?? ''}`
  ), [chunks]);
  const [idleRenderState, setIdleRenderState] = useState<ArticleIdleRenderState>(() => ({
    count: initialRenderCount,
    key: articleRenderKey,
  }));
  const idleRenderCount = idleRenderState.key === articleRenderKey
    ? Math.max(idleRenderState.count, initialRenderCount)
    : initialRenderCount;
  const wordRenderingEnabled = Boolean(narration?.enabled || bookmark);
  const { wordCounts, wordOffsets } = useMemo(() => {
    let offset = 0;
    const wordCounts: number[] = [];
    const wordOffsets: number[] = [];
    for (const { content } of chunks) {
      const count = countNarrationWords(content);
      wordCounts.push(count);
      wordOffsets.push(offset);
      offset += count;
    }
    return { wordCounts, wordOffsets };
  }, [chunks]);
  const bookmarkedWordIndex = bookmark?.activeWordIndex ?? null;
  const scrollTargetChunkIndex = bookmark?.scrollRequest
    ? getChunkIndexForWord(bookmarkedWordIndex, wordOffsets, wordCounts)
    : -1;
  const renderedVirtualCount = scrollTargetChunkIndex >= 0
    ? Math.max(idleRenderCount, bookmark?.scrollRequest ? chunks.length : scrollTargetChunkIndex + 1)
    : idleRenderCount;
  const shouldVirtualize = chunks.length > 1;
  const previousActiveWordRef = useRef<number | null>(null);
  const activeWordRef = useRef<number | null>(null);
  const bookmarkEntryTimersRef = useRef<number[]>([]);
  const bookmarkCleanupTimersRef = useRef<number[]>([]);
  const bookmarkMarkerRemovalTimerRef = useRef<number | null>(null);
  const bookmarkMarkerSequenceRef = useRef(0);
  const pendingBookmarkEntryWordRef = useRef<number | null>(null);
  const touchTapStateRef = useRef<ArticleTapState>({
    count: 0,
    lastTapTime: 0,
    wordIndex: null,
  });
  const suppressClickUntilRef = useRef(0);
  const [bookmarkMarker, setBookmarkMarker] = useState<ArticleBookmarkLineMarkerState | null>(null);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const updateWidthClass = () => {
      const nextWidthClass = getArticleWidthClass(root.getBoundingClientRect().width || window.innerWidth);
      setArticleWidthClass((currentWidthClass) => (
        currentWidthClass === nextWidthClass ? currentWidthClass : nextWidthClass
      ));
    };

    updateWidthClass();

    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', updateWidthClass);
      return () => window.removeEventListener('resize', updateWidthClass);
    }

    const resizeObserver = new ResizeObserver(updateWidthClass);
    resizeObserver.observe(root);
    window.addEventListener('resize', updateWidthClass);

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener('resize', updateWidthClass);
    };
  }, [content]);

  useEffect(() => {
    previousActiveWordRef.current = null;
    activeWordRef.current = null;
    pendingBookmarkEntryWordRef.current = null;
    touchTapStateRef.current = {
      count: 0,
      lastTapTime: 0,
      wordIndex: null,
    };
    suppressClickUntilRef.current = 0;
  }, [content]);

  useEffect(() => () => {
    for (const timer of bookmarkEntryTimersRef.current) {
      window.clearTimeout(timer);
    }

    bookmarkEntryTimersRef.current = [];

    for (const timer of bookmarkCleanupTimersRef.current) {
      window.clearTimeout(timer);
    }

    bookmarkCleanupTimersRef.current = [];

    if (bookmarkMarkerRemovalTimerRef.current !== null) {
      window.clearTimeout(bookmarkMarkerRemovalTimerRef.current);
      bookmarkMarkerRemovalTimerRef.current = null;
    }
  }, []);

  const scheduleBookmarkEntryCompletion = useCallback((word: HTMLElement) => {
    const timer = window.setTimeout(() => {
      if (word.getAttribute('data-bookmark-state') === 'entering') {
        word.setAttribute('data-bookmark-state', 'active');
      }

      bookmarkEntryTimersRef.current = bookmarkEntryTimersRef.current.filter((item) => item !== timer);
    }, ARTICLE_BOOKMARK_WORD_ENTRY_DURATION);

    bookmarkEntryTimersRef.current.push(timer);
  }, []);

  const scheduleBookmarkCleanup = useCallback((word: HTMLElement) => {
    const timer = window.setTimeout(() => {
      if (word.getAttribute('data-bookmark-state') === 'removing') {
        word.removeAttribute('data-bookmark-state');
      }

      bookmarkCleanupTimersRef.current = bookmarkCleanupTimersRef.current.filter((item) => item !== timer);
    }, 600);

    bookmarkCleanupTimersRef.current.push(timer);
  }, []);

  const clearBookmarkMarkerRemoval = useCallback(() => {
    if (bookmarkMarkerRemovalTimerRef.current === null) {
      return;
    }

    window.clearTimeout(bookmarkMarkerRemovalTimerRef.current);
    bookmarkMarkerRemovalTimerRef.current = null;
  }, []);

  const scheduleBookmarkMarkerRemoval = useCallback(() => {
    clearBookmarkMarkerRemoval();
    setBookmarkMarker((currentMarker) => (
      currentMarker ? { ...currentMarker, state: 'removing' } : null
    ));

    bookmarkMarkerRemovalTimerRef.current = window.setTimeout(() => {
      setBookmarkMarker(null);
      bookmarkMarkerRemovalTimerRef.current = null;
    }, 520);
  }, [clearBookmarkMarkerRemoval]);

  const toggleBookmarkedWord = useCallback((word: HTMLElement) => {
    if (!bookmark) {
      return false;
    }

    const wordIndex = getArticleWordIndex(word);
    if (wordIndex === null) {
      return false;
    }

    pendingBookmarkEntryWordRef.current = bookmark.activeWordIndex === wordIndex ? null : wordIndex;
    window.getSelection()?.removeAllRanges();
    bookmark.onToggle(wordIndex);

    return true;
  }, [bookmark]);

  const shouldAnimateBookmarkEntry = useCallback((wordIndex: number) => {
    if (pendingBookmarkEntryWordRef.current !== wordIndex) {
      return false;
    }

    pendingBookmarkEntryWordRef.current = null;
    return true;
  }, []);

  const handleArticlePointerUp = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    if (!bookmark || event.pointerType === 'mouse') {
      return;
    }

    const root = rootRef.current;
    if (!root) {
      return;
    }

    normalizeArticleWordIndexes(root);

    const word = getArticleWordFromEventTarget(root, event.target)
      ?? getArticleWordFromPoint(root, event.clientX, event.clientY);
    if (!word) {
      touchTapStateRef.current = {
        count: 0,
        lastTapTime: 0,
        wordIndex: null,
      };
      return;
    }

    const wordIndex = getArticleWordIndex(word);
    if (wordIndex === null) {
      return;
    }

    const now = event.timeStamp;
    const previousTapState = touchTapStateRef.current;
    const isSameSequence = (
      previousTapState.wordIndex === wordIndex &&
      now - previousTapState.lastTapTime <= ARTICLE_TOUCH_TRIPLE_TAP_DELAY
    );
    const nextCount = isSameSequence ? previousTapState.count + 1 : 1;

    touchTapStateRef.current = {
      count: nextCount,
      lastTapTime: now,
      wordIndex,
    };

    if (nextCount >= 3) {
      event.preventDefault();
      event.stopPropagation();
      touchTapStateRef.current = {
        count: 0,
        lastTapTime: 0,
        wordIndex: null,
      };
      suppressClickUntilRef.current = Date.now() + ARTICLE_TOUCH_CLICK_SUPPRESSION;
      toggleBookmarkedWord(word);
    }
  }, [bookmark, toggleBookmarkedWord]);

  const handleArticleClick = useCallback((event: ReactMouseEvent<HTMLDivElement>) => {
    if (Date.now() < suppressClickUntilRef.current) {
      return;
    }

    if (event.detail !== 3 || !bookmark) {
      return;
    }

    const root = rootRef.current;
    if (!root) {
      return;
    }

    normalizeArticleWordIndexes(root);

    const word = getArticleWordFromEventTarget(root, event.target)
      ?? getArticleWordFromPoint(root, event.clientX, event.clientY);
    if (!word) {
      return;
    }

    if (!toggleBookmarkedWord(word)) {
      return;
    }

    event.preventDefault();
  }, [bookmark, toggleBookmarkedWord]);

  const handleBookmarkKeys = useCallback((event: ReactKeyboardEvent<HTMLDivElement>) => {
    const root = rootRef.current;
    if (!root || !bookmark || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

    const currentWord = getArticleWordFromEventTarget(root, event.target);
    if (!currentWord && event.target !== root) return;

    if (currentWord && (event.key === 'Enter' || event.key === ' ')) {
      if (toggleBookmarkedWord(currentWord)) event.preventDefault();
      return;
    }
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;

    const forward = event.key === (lang === 'ar' ? 'ArrowLeft' : 'ArrowRight');
    normalizeArticleWordIndexes(root);
    const currentIndex = currentWord ? getArticleWordIndex(currentWord) : null;
    const nextWord = currentIndex === null
      ? root.querySelector<HTMLElement>('.narration-word')
      : getArticleWord(root, currentIndex + (forward ? 1 : -1));
    if (!nextWord) return;

    // Keep one tab stop for the reader and move focus between words with arrows.
    nextWord.tabIndex = -1;
    nextWord.focus();
    event.preventDefault();
  }, [bookmark, lang, toggleBookmarkedWord]);

  useEffect(() => {
    if (!wordRenderingEnabled || !bookmark) {
      return undefined;
    }

    const root = rootRef.current;
    if (!root) {
      return undefined;
    }

    applyBookmarkStyles(
      root,
      bookmarkedWordIndex,
      scheduleBookmarkEntryCompletion,
      scheduleBookmarkCleanup,
      shouldAnimateBookmarkEntry,
    );

    const observer = new MutationObserver((mutations) => {
      if (mutations.some((mutation) => mutation.addedNodes.length > 0)) {
        applyBookmarkStyles(
          root,
          bookmarkedWordIndex,
          scheduleBookmarkEntryCompletion,
          scheduleBookmarkCleanup,
          shouldAnimateBookmarkEntry,
        );
      }
    });

    observer.observe(root, { childList: true, subtree: true });

    return () => observer.disconnect();
  }, [
    bookmark,
    bookmarkedWordIndex,
    scheduleBookmarkCleanup,
    scheduleBookmarkEntryCompletion,
    shouldAnimateBookmarkEntry,
    wordRenderingEnabled,
  ]);

  useLayoutEffect(() => {
    if (!wordRenderingEnabled || !bookmark) {
      const removalFrame = window.requestAnimationFrame(scheduleBookmarkMarkerRemoval);

      return () => window.cancelAnimationFrame(removalFrame);
    }

    if (bookmarkedWordIndex === null) {
      const removalFrame = window.requestAnimationFrame(scheduleBookmarkMarkerRemoval);

      return () => window.cancelAnimationFrame(removalFrame);
    }

    const root = rootRef.current;
    if (!root) {
      return undefined;
    }

    let frame = 0;
    let observer: MutationObserver | null = null;
    let resizeObserver: ResizeObserver | null = null;
    let cancelled = false;

    const updateBookmarkMarker = () => {
      frame = 0;

      if (cancelled) {
        return;
      }

      normalizeArticleWordIndexes(root);

      const word = getArticleWord(root, bookmarkedWordIndex);
      const placement = word ? getBookmarkLineMarkerPlacement(root, word) : null;

      if (!placement) {
        return;
      }

      clearBookmarkMarkerRemoval();
      setBookmarkMarker((currentMarker) => {
        if (
          currentMarker?.state === 'active' &&
          currentMarker.wordIndex === bookmarkedWordIndex &&
          currentMarker.side === placement.side &&
          Math.abs(currentMarker.top - placement.top) < 0.5
        ) {
          return currentMarker;
        }

        const canReuseSequence = currentMarker?.state === 'active' && currentMarker.wordIndex === bookmarkedWordIndex;

        if (!canReuseSequence) {
          bookmarkMarkerSequenceRef.current += 1;
        }

        return {
          ...placement,
          sequence: canReuseSequence ? currentMarker.sequence : bookmarkMarkerSequenceRef.current,
          state: 'active',
          wordIndex: bookmarkedWordIndex,
        };
      });
    };

    const requestBookmarkMarkerUpdate = () => {
      if (frame) {
        window.cancelAnimationFrame(frame);
      }

      frame = window.requestAnimationFrame(updateBookmarkMarker);
    };

    requestBookmarkMarkerUpdate();

    observer = new MutationObserver((mutations) => {
      if (mutations.some((mutation) => mutation.addedNodes.length > 0 || mutation.removedNodes.length > 0)) {
        requestBookmarkMarkerUpdate();
      }
    });
    observer.observe(root, { childList: true, subtree: true });

    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(requestBookmarkMarkerUpdate);
      resizeObserver.observe(root);
    }

    window.addEventListener('resize', requestBookmarkMarkerUpdate);
    document.fonts?.ready.then(() => {
      if (!cancelled) {
        requestBookmarkMarkerUpdate();
      }
    });

    return () => {
      cancelled = true;

      if (frame) {
        window.cancelAnimationFrame(frame);
      }

      observer?.disconnect();
      resizeObserver?.disconnect();
      window.removeEventListener('resize', requestBookmarkMarkerUpdate);
    };
  }, [
    bookmark,
    bookmarkedWordIndex,
    clearBookmarkMarkerRemoval,
    renderedVirtualCount,
    scheduleBookmarkMarkerRemoval,
    wordRenderingEnabled,
  ]);

  useLayoutEffect(() => {
    if (!bookmark?.scrollRequest || bookmarkedWordIndex === null) {
      return undefined;
    }

    const root = rootRef.current;
    if (!root) {
      return undefined;
    }

    let focusTimer = 0;
    let observer: MutationObserver | null = null;
    let observerTimer = 0;
    const scrollToBookmark = () => {
      normalizeArticleWordIndexes(root);

      const word = getArticleWord(root, bookmarkedWordIndex);

      if (!word) {
        return false;
      }

      observer?.disconnect();
      observer = null;
      word.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
        inline: 'nearest',
      });
      word.setAttribute('data-bookmark-focus', 'true');

      focusTimer = window.setTimeout(() => {
        word.removeAttribute('data-bookmark-focus');
      }, 1100);

      return true;
    };
    const frame = window.requestAnimationFrame(() => {
      if (scrollToBookmark()) {
        return;
      }

      observer = new MutationObserver(() => {
        scrollToBookmark();
      });
      observer.observe(root, { childList: true, subtree: true });

      observerTimer = window.setTimeout(() => {
        observer?.disconnect();
        observer = null;
      }, 1600);
    });

    return () => {
      window.cancelAnimationFrame(frame);
      observer?.disconnect();

      if (focusTimer) {
        window.clearTimeout(focusTimer);
      }

      if (observerTimer) {
        window.clearTimeout(observerTimer);
      }
    };
  }, [bookmark?.scrollRequest, bookmarkedWordIndex, renderedVirtualCount]);

  useEffect(() => {
    if (!shouldVirtualize || idleRenderCount >= chunks.length) {
      return undefined;
    }

    let cancelled = false;
    const cancelIdleRender = scheduleArticleIdleRender((deadline) => {
      if (cancelled) {
        return;
      }

      setIdleRenderState((currentState) => {
        const currentCount = currentState.key === articleRenderKey
          ? Math.max(currentState.count, initialRenderCount)
          : initialRenderCount;

        if (currentCount >= chunks.length) {
          return currentState.key === articleRenderKey
            ? currentState
            : { count: currentCount, key: articleRenderKey };
        }

        const increment = deadline.didTimeout || deadline.timeRemaining() > 18 ? 2 : 1;
        const nextCount = Math.min(chunks.length, currentCount + increment);

        return {
          count: nextCount,
          key: articleRenderKey,
        };
      });
    });

    return () => {
      cancelled = true;
      cancelIdleRender();
    };
  }, [articleRenderKey, chunks.length, idleRenderCount, initialRenderCount, shouldVirtualize]);

  useEffect(() => {
    if (!narration?.enabled) return;

    const root = rootRef.current;
    if (!root) return;

    const activeIndex = narration.activeWordIndex;
    applyNarrationIncrementally(root, previousActiveWordRef.current, activeIndex);
    previousActiveWordRef.current = activeIndex;
    activeWordRef.current = activeIndex;
  }, [narration?.activeWordIndex, narration?.enabled]);

  useEffect(() => {
    if (!narration?.enabled) return;

    const root = rootRef.current;
    if (!root) return;

    applyNarrationStyles(root, activeWordRef.current);

    const observer = new MutationObserver((mutations) => {
      if (mutations.some((mutation) => mutation.addedNodes.length > 0)) {
        applyNarrationStyles(root, activeWordRef.current);
      }
    });

    observer.observe(root, { childList: true, subtree: true });

    return () => observer.disconnect();
  }, [narration?.enabled]);


  const bookmarkMarkerNode = bookmarkMarker ? (
    <span
      aria-hidden="true"
      className={`article-bookmark-line-marker is-${bookmarkMarker.side} is-${bookmarkMarker.state}`}
      key={bookmarkMarker.sequence}
      style={{
        '--article-bookmark-marker-top': `${bookmarkMarker.top}px`,
      } as CSSProperties}
    >
      <m3e-icon filled name="bookmark" variant="rounded" weight={500} />
    </span>
  ) : null;

  const bookmarkInstructions = bookmark && (
    <span id={bookmarkInstructionsId} className="sr-only">
      {lang === 'ar'
        ? 'استخدم السهمين للتنقل بين الكلمات، واضغط Enter أو مفتاح المسافة لوضع إشارة مرجعية أو إزالتها.'
        : 'Use the left and right arrows to select a word. Press Enter or Space to add or remove its bookmark.'}
    </span>
  );

  const readerProps = {
    'aria-describedby': bookmark ? bookmarkInstructionsId : undefined,
    className: 'virtual-article',
    onClick: handleArticleClick,
    onKeyDown: handleBookmarkKeys,
    onPointerUp: handleArticlePointerUp,
    ref: rootRef,
    tabIndex: bookmark ? 0 : undefined,
  };

  if (shouldVirtualize) {
    return (
      <div {...readerProps}>
        {bookmarkInstructions}
        {bookmarkMarkerNode}
        {chunks.map((chunk, index) => {
          const estimatedHeight = getResponsiveChunkHeight(chunk, articleWidthClass);

          if (index < initialRenderCount || chunk.isHeadingOnly) {
            return (
              <div className="lazy-article-block" key={chunk.id}>
                <ArticleMarkdownBlock
                  content={chunk.content}
                  hasMath={chunk.hasMath}
                  narration={narration}
                  wordRenderingEnabled={wordRenderingEnabled}
                  wordOffset={wordOffsets[index]}
                />
              </div>
            );
          }

          return (
            <ViewportRender
              cacheKey={chunk.id}
              className="lazy-article-block"
              initialRender={index < renderedVirtualCount}
              key={chunk.id}
              minHeight={estimatedHeight}
              placeholder={<ArticleBlockSkeleton estimatedHeight={estimatedHeight} />}
              rootMargin={ARTICLE_ROOT_MARGIN}
              unmountWhenOutside={false}
            >
              <ArticleMarkdownBlock
                content={chunk.content}
                hasMath={chunk.hasMath}
                narration={narration}
                wordRenderingEnabled={wordRenderingEnabled}
                wordOffset={wordOffsets[index]}
              />
            </ViewportRender>
          );
        })}
      </div>
    );
  }

  return (
    <div {...readerProps}>
      {bookmarkInstructions}
      {bookmarkMarkerNode}
      <ArticleMarkdownBlock
        content={content}
        hasMath={chunks[0]?.hasMath ?? false}
        narration={narration}
        wordRenderingEnabled={wordRenderingEnabled}
        wordOffset={0}
      />
    </div>
  );
}

export default memo(ArticleRenderer);



