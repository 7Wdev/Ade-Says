import { onPageActivated } from '../../lib/client/page-activation';
import { canReturnToArchive } from './article-return';

const LINKS = 'a[href], m3e-button[href]';
// Ignores links the pointer only crosses.
const HOVER_INTENT_MS = 60;
// On touch screens, resting on a card is the hint.
const READING_MS = 600;
const CARDS = 'a[data-astro-prefetch]';
// Chrome reports about 1.4 for 4G until it has measured.
const MIN_DOWNLINK_MBPS = 1.2;
// The menu builds three pages at once.
const MIN_MENU_DOWNLINK_MBPS = 2.5;

type Connection = { downlink?: number; effectiveType?: string; saveData?: boolean };

function supportsPrerender() {
  return typeof HTMLScriptElement.supports === 'function' && HTMLScriptElement.supports('speculationrules');
}

function getConnection() {
  return (navigator as Navigator & { connection?: Connection }).connection;
}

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
  if (url.origin !== location.origin || url.pathname === location.pathname || url.pathname.includes('.')) return;
  // Goes back in history instead.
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

/** Reports the card closest to the middle once scrolling stops. */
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

/** Prerenders the page a visitor is about to open. Chromium only, others keep Astro's prefetch. */
export function installPagePrerender() {
  if (!supportsPrerender()) return;

  let current: string | undefined;
  let rules: HTMLScriptElement | undefined;
  let intent = 0;

  const prerender = (url: string) => {
    if (url === current) return;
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
    // On touch this may be the start of a scroll.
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

export function prerenderMenu(links: Iterable<Element>) {
  if (!supportsPrerender() || !canSpeculate(MIN_MENU_DOWNLINK_MBPS)) return;
  const urls = [...new Set(Array.from(links, getDestination).filter((url) => url !== undefined))];
  if (urls.length) addRules(urls);
}
