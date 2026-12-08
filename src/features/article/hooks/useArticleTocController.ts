import { setCustomState } from '@m3e/web/core';
import type { M3eTocElement } from '@m3e/web/toc';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';

const ARTICLE_TOC_DRAWER_MEDIA_QUERY = '(max-width: 1359px)';

type M3eTocItemWithNode = HTMLElement & {
  node?: {
    element?: HTMLElement;
  };
  selected?: boolean;
};

type ArticleTocDragState = {
  currentTranslate: number;
  moved: boolean;
  pointerId: number;
  startOpen: boolean;
  startTime: number;
  startTranslate: number;
  startX: number;
  width: number;
};

interface ArticleTocControllerOptions {
  lang: 'ar' | 'en';
  narrationKey: string;
}

/** Coordinates M3E TOC selection, article scrolling, and the responsive drawer gesture. */
export function useArticleTocController({
  lang,
  narrationKey,
}: ArticleTocControllerOptions) {
  const [isOpen, setIsOpen] = useState(false);
  const [isHandleArmed, setIsHandleArmed] = useState(false);
  const [readyKey, setReadyKey] = useState('');
  const [tocElement, setTocElement] = useState<M3eTocElement | null>(null);
  const dragRef = useRef<ArticleTocDragState | null>(null);
  const dragCleanupFrameRef = useRef<number | null>(null);
  const toggleReleaseTimeoutRef = useRef<number | null>(null);
  const toggleSuppressedRef = useRef(false);
  const tocRef = useCallback((element: M3eTocElement | null) => {
    setTocElement(element);
  }, []);

  const close = useCallback(() => {
    setIsOpen(false);
    setIsHandleArmed(false);
  }, []);

  useLayoutEffect(() => {
    const toc = tocElement;
    const tocRoot = toc?.shadowRoot;
    const articleRoot = document.getElementById('article-page-content');

    if (!toc || !tocRoot || !articleRoot) {
      return undefined;
    }

    let syncFrame = 0;
    let cancelled = false;
    let lastActiveHeading: HTMLElement | null = null;
    let lockedHeading: HTMLElement | null = null;
    let mappedTocContent: {
      headings: HTMLElement[];
      items: M3eTocItemWithNode[];
    } | null = null;
    let indicatorMotionTimer = 0;
    let indicatorMotionEnabled = false;
    let scrollSettleTimer = 0;

    setCustomState(toc, '--no-animate', true);

    const getMappedTocContent = () => {
      if (
        mappedTocContent
        && mappedTocContent.headings.every((heading) => heading.isConnected)
        && mappedTocContent.items.every((item) => item.isConnected)
      ) {
        return mappedTocContent;
      }

      const items = Array.from(tocRoot.querySelectorAll<M3eTocItemWithNode>('m3e-toc-item'));
      const allHeadings = Array.from(articleRoot.querySelectorAll<HTMLElement>(
        'h1:not([m3e-toc-ignore]),h2:not([m3e-toc-ignore]),h3:not([m3e-toc-ignore]),h4:not([m3e-toc-ignore]),h5:not([m3e-toc-ignore]),h6:not([m3e-toc-ignore])',
      ));

      if (items.length === 0 || allHeadings.length === 0) {
        return null;
      }

      const headingLevels = allHeadings.map((heading) => Number(heading.tagName.slice(1)));
      const topLevel = Math.min(...headingLevels);
      const headings = allHeadings.filter((_, index) => headingLevels[index] < topLevel + 3);

      if (items.length !== headings.length) {
        return null;
      }

      mappedTocContent = { headings, items };
      return mappedTocContent;
    };

    const applyActiveSection = (
      items: M3eTocItemWithNode[],
      headings: HTMLElement[],
      activeHeading: HTMLElement,
    ) => {
      const activeIndex = headings.indexOf(activeHeading);
      const activeItem = items[activeIndex];

      if (!activeItem) {
        return false;
      }

      const activeIndicator = tocRoot.querySelector<HTMLElement>('.active-indicator');

      if (!activeIndicator || activeItem.clientHeight <= 0) {
        return false;
      }

      let repairedSelection = false;

      for (const item of items) {
        const shouldSelect = item === activeItem;

        if (item.hasAttribute('selected') !== shouldSelect) {
          item.toggleAttribute('selected', shouldSelect);
          repairedSelection = true;
        }
      }

      activeIndicator.style.top = `${activeItem.offsetTop}px`;
      activeIndicator.style.height = `${activeItem.clientHeight}px`;
      activeIndicator.style.visibility = 'visible';

      if (!indicatorMotionEnabled && !indicatorMotionTimer) {
        indicatorMotionTimer = window.setTimeout(() => {
          indicatorMotionTimer = 0;

          if (!cancelled) {
            setCustomState(toc, '--no-animate', false);
            indicatorMotionEnabled = true;
          }
        }, 40);
      }

      if (lastActiveHeading !== activeHeading || repairedSelection) {
        const scrollContainer = tocRoot.querySelector<HTMLElement>('.scroll-container');

        if (scrollContainer?.clientHeight) {
          const itemTop = activeItem.offsetTop;
          const itemBottom = itemTop + activeItem.offsetHeight;
          const visibleTop = scrollContainer.scrollTop;
          const visibleBottom = visibleTop + scrollContainer.clientHeight;

          if (itemTop < visibleTop || itemBottom > visibleBottom) {
            scrollContainer.scrollTo({
              behavior: 'auto',
              top: Math.max(
                0,
                itemTop - (scrollContainer.clientHeight - activeItem.offsetHeight) / 2,
              ),
            });
          }
        }
      }

      lastActiveHeading = activeHeading;
      setReadyKey((currentKey) => (
        currentKey === narrationKey ? currentKey : narrationKey
      ));

      return true;
    };

    const syncActiveSection = () => {
      const mappedContent = getMappedTocContent();

      if (!mappedContent) {
        return;
      }

      const { headings, items } = mappedContent;
      const declaredScrollMargin = Number.parseFloat(
        window.getComputedStyle(headings[0]).scrollMarginTop,
      );
      const activationLine = Math.min(
        Math.max(1, window.innerHeight - 1),
        Math.max(1, (Number.isFinite(declaredScrollMargin) ? declaredScrollMargin : 120) + 1),
      );

      if (lockedHeading && !headings.includes(lockedHeading)) {
        lockedHeading = null;
      }

      let activeHeading = lockedHeading ?? headings[0];

      if (!lockedHeading) {
        for (const heading of headings) {
          if (heading.getBoundingClientRect().top > activationLine) {
            break;
          }

          activeHeading = heading;
        }
      }

      const scrollingElement = document.scrollingElement;
      if (
        !lockedHeading
        && scrollingElement
        && Math.ceil(scrollingElement.scrollTop + scrollingElement.clientHeight)
          >= scrollingElement.scrollHeight - 2
      ) {
        activeHeading = headings[headings.length - 1];
      }

      applyActiveSection(items, headings, activeHeading);
    };

    const syncToc = () => {
      syncFrame = 0;

      if (!cancelled) {
        syncActiveSection();
      }
    };

    const scheduleTocSync = () => {
      if (!syncFrame) {
        syncFrame = window.requestAnimationFrame(syncToc);
      }
    };

    const releaseClickedHeading = () => {
      scrollSettleTimer = 0;
      lockedHeading = null;
      scheduleTocSync();
    };

    const scheduleClickedHeadingRelease = (delay: number) => {
      if (scrollSettleTimer) {
        window.clearTimeout(scrollSettleTimer);
      }

      scrollSettleTimer = window.setTimeout(releaseClickedHeading, delay);
    };

    const handleTocItemClick = (event: Event) => {
      const clickedItem = event.composedPath().find((eventTarget) => (
        eventTarget instanceof HTMLElement && eventTarget.tagName === 'M3E-TOC-ITEM'
      )) as M3eTocItemWithNode | undefined;
      const mappedContent = getMappedTocContent();

      if (!clickedItem || !mappedContent) {
        return;
      }

      const clickedIndex = mappedContent.items.indexOf(clickedItem);
      const clickedHeading = mappedContent.headings[clickedIndex];

      if (!clickedHeading) {
        return;
      }

      event.preventDefault();
      event.stopImmediatePropagation();
      lockedHeading = clickedHeading;
      lastActiveHeading = null;
      applyActiveSection(mappedContent.items, mappedContent.headings, clickedHeading);
      clickedHeading.scrollIntoView({ behavior: 'smooth', block: 'start' });
      close();
      scheduleClickedHeadingRelease(1800);
    };

    const handleWindowScroll = () => {
      scheduleTocSync();

      if (lockedHeading) {
        scheduleClickedHeadingRelease(220);
      }
    };

    const handleUserScrollIntent = () => {
      if (!lockedHeading) {
        return;
      }

      if (scrollSettleTimer) {
        window.clearTimeout(scrollSettleTimer);
        scrollSettleTimer = 0;
      }

      lockedHeading = null;
      scheduleTocSync();
    };

    const handleNavigationKey = (event: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(event.key)) {
        handleUserScrollIntent();
      }
    };

    const tocObserver = typeof MutationObserver === 'undefined'
      ? null
      : new MutationObserver(() => {
        mappedTocContent = null;
        scheduleTocSync();
      });
    tocObserver?.observe(tocRoot, { childList: true, subtree: true });

    const articleObserver = typeof MutationObserver === 'undefined'
      ? null
      : new MutationObserver((mutations) => {
        const headingsChanged = mutations.some((mutation) => (
          [...mutation.addedNodes, ...mutation.removedNodes].some((node) => (
            node instanceof Element && (
              node.matches('h1,h2,h3,h4,h5,h6')
              || node.querySelector('h1,h2,h3,h4,h5,h6') !== null
            )
          ))
        ));

        if (headingsChanged) {
          mappedTocContent = null;
          scheduleTocSync();
        }
      });
    articleObserver?.observe(articleRoot, { childList: true, subtree: true });

    const resizeObserver = typeof ResizeObserver === 'undefined'
      ? null
      : new ResizeObserver(scheduleTocSync);
    resizeObserver?.observe(articleRoot);

    const tocList = tocRoot.querySelector<HTMLElement>('.list');
    if (tocList) {
      resizeObserver?.observe(tocList);
    }

    tocRoot.addEventListener('click', handleTocItemClick, true);
    window.addEventListener('scroll', handleWindowScroll, { passive: true });
    window.addEventListener('wheel', handleUserScrollIntent, { passive: true });
    window.addEventListener('touchstart', handleUserScrollIntent, { passive: true });
    window.addEventListener('keydown', handleNavigationKey);
    window.addEventListener('resize', scheduleTocSync);
    window.visualViewport?.addEventListener('resize', scheduleTocSync);

    void document.fonts?.ready.then(() => {
      if (!cancelled) {
        scheduleTocSync();
      }
    });

    scheduleTocSync();

    return () => {
      cancelled = true;
      tocObserver?.disconnect();
      articleObserver?.disconnect();
      resizeObserver?.disconnect();
      tocRoot.removeEventListener('click', handleTocItemClick, true);
      window.removeEventListener('scroll', handleWindowScroll);
      window.removeEventListener('wheel', handleUserScrollIntent);
      window.removeEventListener('touchstart', handleUserScrollIntent);
      window.removeEventListener('keydown', handleNavigationKey);
      window.removeEventListener('resize', scheduleTocSync);
      window.visualViewport?.removeEventListener('resize', scheduleTocSync);
      window.cancelAnimationFrame(syncFrame);

      if (indicatorMotionTimer) {
        window.clearTimeout(indicatorMotionTimer);
      }

      if (scrollSettleTimer) {
        window.clearTimeout(scrollSettleTimer);
      }
    };
  }, [close, narrationKey, tocElement]);

  const handleToggle = useCallback(() => {
    if (toggleSuppressedRef.current) {
      return;
    }

    if (isOpen) {
      close();
      return;
    }

    if (!isHandleArmed) {
      setIsHandleArmed(true);
      return;
    }

    setIsHandleArmed(false);
    setIsOpen(true);
  }, [close, isHandleArmed, isOpen]);

  const handlePointerDown = useCallback((event: ReactPointerEvent<HTMLElement>) => {
    if (
      !window.matchMedia(ARTICLE_TOC_DRAWER_MEDIA_QUERY).matches
      || dragRef.current
      || (event.pointerType === 'mouse' && event.button !== 0)
    ) {
      return;
    }

    const drawer = event.currentTarget;
    const width = drawer.getBoundingClientRect().width;

    if (width <= 0) {
      return;
    }

    if (dragCleanupFrameRef.current !== null) {
      window.cancelAnimationFrame(dragCleanupFrameRef.current);
      dragCleanupFrameRef.current = null;
    }

    if (toggleReleaseTimeoutRef.current !== null) {
      window.clearTimeout(toggleReleaseTimeoutRef.current);
      toggleReleaseTimeoutRef.current = null;
    }

    toggleSuppressedRef.current = false;
    drawer.classList.remove('is-dragging');
    drawer.style.removeProperty('transform');

    const startTranslate = isOpen ? 0 : (lang === 'ar' ? width : -width);
    dragRef.current = {
      currentTranslate: startTranslate,
      moved: false,
      pointerId: event.pointerId,
      startOpen: isOpen,
      startTime: performance.now(),
      startTranslate,
      startX: event.clientX,
      width,
    };
  }, [isOpen, lang]);

  const handlePointerMove = useCallback((event: ReactPointerEvent<HTMLElement>) => {
    const drag = dragRef.current;

    if (!drag || drag.pointerId !== event.pointerId) {
      return;
    }

    if (!window.matchMedia(ARTICLE_TOC_DRAWER_MEDIA_QUERY).matches) {
      dragRef.current = null;
      event.currentTarget.classList.remove('is-dragging');
      event.currentTarget.style.removeProperty('transform');
      return;
    }

    const deltaX = event.clientX - drag.startX;
    const minTranslate = lang === 'ar' ? 0 : -drag.width;
    const maxTranslate = lang === 'ar' ? drag.width : 0;
    const nextTranslate = Math.min(
      maxTranslate,
      Math.max(minTranslate, drag.startTranslate + deltaX),
    );

    if (!drag.moved) {
      if (Math.abs(deltaX) <= 4) {
        return;
      }

      drag.moved = true;
      setIsHandleArmed(true);
      event.currentTarget.classList.add('is-dragging');
      event.currentTarget.setPointerCapture(event.pointerId);
    }

    drag.currentTranslate = nextTranslate;
    event.currentTarget.style.transform = `translate3d(${nextTranslate}px, 0, 0)`;
  }, [lang]);

  const finishDrag = useCallback((
    event: ReactPointerEvent<HTMLElement>,
    cancelled: boolean,
  ) => {
    const drag = dragRef.current;

    if (!drag || drag.pointerId !== event.pointerId) {
      return;
    }

    const drawer = event.currentTarget;
    const deltaX = event.clientX - drag.startX;
    const elapsed = performance.now() - drag.startTime;
    let nextOpen = drag.startOpen;

    if (!cancelled && drag.moved) {
      nextOpen = 1 - Math.abs(drag.currentTranslate) / drag.width >= 0.5;

      if (elapsed < 360 && Math.abs(deltaX) > 28) {
        nextOpen = lang === 'ar' ? deltaX < 0 : deltaX > 0;
      }
    }

    if (drawer.hasPointerCapture(event.pointerId)) {
      drawer.releasePointerCapture(event.pointerId);
    }

    dragRef.current = null;

    if (!window.matchMedia(ARTICLE_TOC_DRAWER_MEDIA_QUERY).matches) {
      toggleSuppressedRef.current = false;
      drawer.classList.remove('is-dragging');
      drawer.style.removeProperty('transform');
      return;
    }

    toggleSuppressedRef.current = drag.moved;
    setIsHandleArmed(false);
    setIsOpen(nextOpen);
    drawer.classList.remove('is-dragging');

    if (dragCleanupFrameRef.current !== null) {
      window.cancelAnimationFrame(dragCleanupFrameRef.current);
    }

    dragCleanupFrameRef.current = window.requestAnimationFrame(() => {
      dragCleanupFrameRef.current = null;
      drawer.style.removeProperty('transform');

      if (toggleReleaseTimeoutRef.current !== null) {
        window.clearTimeout(toggleReleaseTimeoutRef.current);
      }

      toggleReleaseTimeoutRef.current = window.setTimeout(() => {
        toggleReleaseTimeoutRef.current = null;
        toggleSuppressedRef.current = false;
      }, 0);
    });
  }, [lang]);

  useEffect(() => () => {
    if (dragCleanupFrameRef.current !== null) {
      window.cancelAnimationFrame(dragCleanupFrameRef.current);
    }

    if (toggleReleaseTimeoutRef.current !== null) {
      window.clearTimeout(toggleReleaseTimeoutRef.current);
    }

    dragRef.current = null;
    toggleSuppressedRef.current = false;
  }, []);

  return {
    close,
    finishDrag,
    handlePointerDown,
    handlePointerMove,
    handleToggle,
    isHandleArmed,
    isOpen,
    isReady: readyKey === narrationKey,
    tocRef,
  };
}
