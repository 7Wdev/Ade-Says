import { onPageActivated } from '../../lib/client/page-activation';
import { canReturnToArchive } from './article-return';

const LINKS = 'a[href], m3e-button[href]';
// Crossing a link on the way to another should not build its page.
const HOVER_INTENT_MS = 60;
// A finger gives no warning before a tap, and most touches on a card start a scroll. Reading one is the hint.
const READING_MS = 600;
const CARDS = 'a[data-astro-prefetch]';
// Chrome assumes about 1.4 for 4G until it has measured the connection, and blurs every value by 10%.
const MIN_DOWNLINK_MBPS = 1.2;
// The menu builds three pages at once. On less than this they would delay each other.
const MIN_MENU_DOWNLINK_MBPS = 2.5;

type Connection = { downlink?: number; effectiveType?: string; saveData?: boolean };

function supportsPrerender() {
  return typeof HTMLScriptElement.supports === 'function' && HTMLScriptElement.supports('speculationrules');
}

function getConnection() {
  return (navigator as Navigator & { connection?: Connection }).connection;
}

/** A page costs more than its HTML. Guess only where the extra requests cannot slow the current page. */
function canSpeculate(minDownlink = MIN_DOWNLINK_MBPS) {
  const connection = getConnection();
  return !connection?.saveData
    && (connection?.effectiveType ?? '4g') === '4g'
    && (connection?.downlink ?? minDownlink) >= minDownlink;
}

function getDestination(link: Element | null) {
  const href = link?.getAttribute('href');
  if (!href || link?.getAttribute('target') === '_blank') return;
  const url = new URL(href, location.href);
  // Photo originals and other files are not pages.
  if (url.origin !== location.origin || url.pathname === location.pathname || url.pathname.includes('.')) return;
  // This button goes back in history, where the finished archive is already waiting.
  if (link?.matches('.post-back-link') && canReturnToArchive()) return;
  return url.origin + url.pathname + url.search;
}

function addRules(urls: string[]) {
  const rules = document.createElement('script');
  rules.type = 'speculationrules';
  rules.textContent = JSON.stringify({ prerender: [{ source: 'list', urls, eagerness: 'immediate' }] });
  document.head.append(rules);
  return rules;
}

/** Reports the card closest to the middle of the screen once the page has rested for a moment. */
function watchReading(onRead: (card: Element) => void) {
  const cards = document.querySelectorAll(CARDS);
  if (!cards.length) return;

  const visible = new Set<Element>();
  const observer = new IntersectionObserver((entries) => {
    for (const { isIntersecting, target } of entries) {
      if (isIntersecting) visible.add(target);
      else visible.delete(target);
    }
  }, { threshold: 0.6 });
  cards.forEach((card) => observer.observe(card));

  let timer = 0;
  const rest = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      const middle = window.innerHeight / 2;
      const distance = (card: Element) => {
        const { top, height } = card.getBoundingClientRect();
        return Math.abs(top + height / 2 - middle);
      };
      const [card] = [...visible].sort((a, b) => distance(a) - distance(b));
      if (card) onRead(card);
    }, READING_MS);
  };
  const move = () => window.clearTimeout(timer);

  document.addEventListener('scrollend', rest, { passive: true });
  document.addEventListener('touchstart', move, { passive: true });
  document.addEventListener('scroll', move, { passive: true });
  onPageActivated(() => {
    if (document.readyState === 'complete') rest();
    else window.addEventListener('load', rest, { once: true });
  });
}

/**
 * Builds the next page in the background once a visitor points at its link or stops at its card, so
 * the click shows it with its type, controls and images in place. Only Chromium supports this. Other
 * browsers keep the HTML prefetch.
 */
export function installPagePrerender() {
  if (!supportsPrerender()) return;

  let current: string | undefined;
  let rules: HTMLScriptElement | undefined;
  let intent = 0;

  const prerender = (url: string) => {
    if (url === current) return;
    // Removing the previous rules releases a page that the visitor moved past.
    rules?.remove();
    current = url;
    rules = addRules([url]);
  };

  document.addEventListener('pointerover', (event) => {
    if (event.pointerType !== 'mouse') return;
    window.clearTimeout(intent);
    const url = event.target instanceof Element && getDestination(event.target.closest(LINKS));
    if (url && canSpeculate()) intent = window.setTimeout(prerender, HOVER_INTENT_MS, url);
  }, { passive: true });

  document.addEventListener('pointerdown', (event) => {
    // On a touch screen this can also be the start of a scroll.
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || getConnection()?.saveData) return;
    const url = event.target instanceof Element && getDestination(event.target.closest(LINKS));
    if (url) prerender(url);
  }, { passive: true });

  if (window.matchMedia('(hover: none)').matches) {
    watchReading((card) => {
      const url = getDestination(card);
      if (url && canSpeculate()) prerender(url);
    });
  }
}

/** Builds every destination of the mobile menu while the visitor chooses one. */
export function prerenderMenu(links: Iterable<Element>) {
  if (!supportsPrerender() || !canSpeculate(MIN_MENU_DOWNLINK_MBPS)) return;
  const urls = [...new Set(Array.from(links, getDestination).filter((url) => url !== undefined))];
  if (urls.length) addRules(urls);
}
