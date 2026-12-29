import { getConnection } from '@/lib/client/connection';
import { isPlainClick } from '@/lib/client/plain-click';
import { canReturnToArchive } from './article-return';
import { watchReading } from './watch-reading';

const LINKS = 'a[href], m3e-button[href]';
/** Ignores links the pointer only crosses. */
const HOVER_INTENT_MS = 60;
/** Chrome reports about 1.4 for 4G until it has measured. */
const MIN_DOWNLINK_MBPS = 1.2;
/** The menu builds three pages at once. */
const MIN_MENU_DOWNLINK_MBPS = 2.5;

function supportsPrerender() {
  return typeof HTMLScriptElement.supports === 'function' && HTMLScriptElement.supports('speculationrules');
}

function isFastConnection(minDownlink = MIN_DOWNLINK_MBPS) {
  const { downlink = minDownlink, effectiveType = '4g', saveData } = getConnection();
  return !saveData && effectiveType === '4g' && downlink >= minDownlink;
}

function getDestination(link: Element | null) {
  const href = link?.getAttribute('href');
  if (!href || link?.getAttribute('target') === '_blank') return;

  const { origin, pathname, search } = new URL(href, location.href);
  const isFile = pathname.includes('.');
  if (origin !== location.origin || pathname === location.pathname || isFile) return;
  // Goes back in history instead.
  if (link?.matches('.post-back-link') && canReturnToArchive()) return;
  return origin + pathname + search;
}

function addRules(urls: readonly string[]) {
  const rules = document.createElement('script');
  rules.type = 'speculationrules';
  rules.textContent = JSON.stringify({ prerender: [{ source: 'list', urls, eagerness: 'immediate' }] });
  document.head.append(rules);
  return rules;
}

/** Prerenders the page a visitor is about to open. Chromium only, others keep Astro's prefetch. */
export function installPagePrerender() {
  if (!supportsPrerender()) return;

  let current: string | undefined;
  let rules: HTMLScriptElement | undefined;
  const prerender = (url: string) => {
    if (url === current) return;
    rules?.remove();
    current = url;
    rules = addRules([url]);
  };

  // On touch, a press may be the start of a scroll.
  const getPointedUrl = ({ pointerType, target }: PointerEvent) => (
    pointerType === 'mouse' && target instanceof Element ? getDestination(target.closest(LINKS)) : undefined
  );

  let hoverTimer = 0;
  document.addEventListener('pointerover', (event) => {
    if (event.pointerType !== 'mouse') return;
    window.clearTimeout(hoverTimer);
    const url = getPointedUrl(event);
    if (url && isFastConnection()) hoverTimer = window.setTimeout(prerender, HOVER_INTENT_MS, url);
  }, { passive: true });

  document.addEventListener('pointerdown', (event) => {
    if (!isPlainClick(event) || getConnection().saveData) return;
    const url = getPointedUrl(event);
    if (url) prerender(url);
  }, { passive: true });

  if (window.matchMedia('(hover: none)').matches) {
    watchReading((card) => {
      const url = getDestination(card);
      if (url && isFastConnection()) prerender(url);
    });
  }
}

export function prerenderMenu(links: readonly Element[]) {
  if (!supportsPrerender() || !isFastConnection(MIN_MENU_DOWNLINK_MBPS)) return;
  const urls = links.map(getDestination).filter((url) => url !== undefined);
  if (urls.length > 0) addRules([...new Set(urls)]);
}
