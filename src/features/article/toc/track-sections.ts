import type { M3eTocElement } from '@m3e/web/toc';
import { REDUCED_MOTION } from '@/lib/client/media-queries';
import { onResize } from '@/lib/client/observe';
import { findCurrentSection, getScrollMargin, HEADINGS, readSections, type Section } from './sections';
import { createTocIndicator } from './toc-indicator';

const SCROLL_QUIET_MS = 220;
const LAYOUT_SETTLE_MS = 1500;
const SCROLL_KEYS = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ']);

interface TrackSectionsOptions {
  article: HTMLElement;
  onNavigate: () => void;
  onReady: () => void;
  toc: M3eTocElement;
  tocRoot: ShadowRoot;
}

function hasHeadings(nodes: NodeList) {
  return [...nodes].some((node) => (
    node instanceof Element && (node.matches(HEADINGS) || node.querySelector(HEADINGS))
  ));
}

function focusHeading(heading: HTMLElement) {
  if (!heading.hasAttribute('tabindex')) {
    heading.tabIndex = -1;
    heading.addEventListener('blur', () => heading.removeAttribute('tabindex'), { once: true });
  }
  heading.focus({ preventScroll: true });
}

/** The blocks above a heading may change their height during a jump to it. */
function correctPosition(heading: HTMLElement) {
  const page = document.scrollingElement;
  const maxScroll = page ? Math.max(0, page.scrollHeight - page.clientHeight) : Infinity;
  const top = window.scrollY + heading.getBoundingClientRect().top - (getScrollMargin(heading) || 0);
  if (Math.abs(Math.min(maxScroll, Math.max(0, top)) - window.scrollY) > 2) {
    heading.scrollIntoView({ behavior: 'instant', block: 'start' });
  }
}

/** Keeps the contents list in step with the page and scrolls to a chosen section. */
export function trackSections({ article, onNavigate, onReady, toc, tocRoot }: TrackSectionsOptions) {
  const controller = new AbortController();
  const { signal } = controller;
  const indicator = createTocIndicator(toc, tocRoot);
  let sections: Section[] = [];
  let currentHeading: HTMLElement | undefined;
  /** The chosen heading stays selected until its scroll has settled. */
  let target: HTMLElement | undefined;
  let settleBy = 0;
  let settleTimer = 0;
  let frame = 0;

  const getSections = () => {
    const isCurrent = sections.length > 0
      && sections.every(({ heading, item }) => heading.isConnected && item.isConnected);
    if (!isCurrent) sections = readSections(article, tocRoot);
    return sections;
  };

  const select = ({ heading, item }: Section) => {
    if (!indicator.show(item, sections.map((section) => section.item))) return;
    if (!currentHeading) onReady();
    currentHeading = heading;
  };

  const sync = () => {
    frame = 0;
    if (!getSections().length) return;
    const targetSection = sections.find(({ heading }) => heading === target);
    if (!targetSection) target = undefined;
    select(targetSection ?? findCurrentSection(sections, currentHeading));
  };
  const scheduleSync = () => { frame ||= window.requestAnimationFrame(sync); };

  const releaseTarget = () => {
    target = undefined;
    window.clearTimeout(settleTimer);
    scheduleSync();
  };
  const settle = () => {
    const remaining = settleBy - performance.now();
    if (!target?.isConnected || remaining <= 0) {
      releaseTarget();
      return;
    }
    correctPosition(target);
    settleTimer = window.setTimeout(releaseTarget, remaining);
  };
  const scheduleSettle = () => {
    window.clearTimeout(settleTimer);
    settleTimer = window.setTimeout(settle, SCROLL_QUIET_MS);
  };

  const handleChoice = (event: Event) => {
    const path = event.composedPath();
    const section = getSections().find(({ item }) => path.includes(item));
    if (!section) return;

    event.preventDefault();
    event.stopImmediatePropagation();
    target = section.heading;
    settleBy = performance.now() + LAYOUT_SETTLE_MS;
    select(section);
    target.scrollIntoView({
      behavior: window.matchMedia(REDUCED_MOTION).matches ? 'instant' : 'smooth',
      block: 'start',
    });
    const isKeyboardClick = event instanceof MouseEvent && event.detail === 0;
    if (isKeyboardClick) focusHeading(target);
    onNavigate();
    scheduleSettle();
  };

  const handleScroll = () => {
    scheduleSync();
    if (target) scheduleSettle();
  };
  const handleResize = () => {
    indicator.invalidate();
    handleScroll();
  };
  const handleUserScroll = () => {
    if (target) releaseTarget();
  };

  const tocObserver = new MutationObserver(() => {
    sections = [];
    indicator.invalidate();
    scheduleSync();
  });
  tocObserver.observe(tocRoot, { childList: true, subtree: true });

  const articleObserver = new MutationObserver((mutations) => {
    if (!mutations.some(({ addedNodes, removedNodes }) => hasHeadings(addedNodes) || hasHeadings(removedNodes))) return;
    sections = [];
    scheduleSync();
  });
  articleObserver.observe(article, { childList: true, subtree: true });

  const stopArticleResize = onResize(article, handleResize);
  const stopListResize = onResize(tocRoot.querySelector('.list') ?? toc, handleResize);

  tocRoot.addEventListener('click', handleChoice, { capture: true, signal });
  window.addEventListener('scroll', handleScroll, { passive: true, signal });
  window.addEventListener('wheel', handleUserScroll, { passive: true, signal });
  window.addEventListener('pointerdown', handleUserScroll, { passive: true, signal });
  window.addEventListener('keydown', ({ key }) => { if (SCROLL_KEYS.has(key)) handleUserScroll(); }, { signal });
  window.visualViewport?.addEventListener('resize', handleResize, { signal });
  void document.fonts.ready.then(() => { if (!signal.aborted) handleResize(); });
  scheduleSync();

  return () => {
    controller.abort();
    tocObserver.disconnect();
    articleObserver.disconnect();
    stopArticleResize();
    stopListResize();
    indicator.dispose();
    window.cancelAnimationFrame(frame);
    window.clearTimeout(settleTimer);
  };
}
