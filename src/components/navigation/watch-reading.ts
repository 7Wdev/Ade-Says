import { onPageLoaded } from '@/lib/client/page-activation';

const READING_MS = 600;
const CARDS = 'a[data-astro-prefetch]';

function getDistanceToMiddle(element: Element) {
  const { height, top } = element.getBoundingClientRect();
  return Math.abs(top + height / 2 - window.innerHeight / 2);
}

/** Reports the card closest to the middle once scrolling stops. On touch screens that is the only hint. */
export function watchReading(onRead: (card: Element) => void) {
  const cards = document.querySelectorAll(CARDS);
  if (cards.length === 0) return;

  const visible = new Set<Element>();
  const observer = new IntersectionObserver((entries) => {
    for (const { isIntersecting, target } of entries) {
      if (isIntersecting) visible.add(target);
      else visible.delete(target);
    }
  }, { threshold: 0.6 });
  cards.forEach((card) => observer.observe(card));

  let timer = 0;
  const cancel = () => window.clearTimeout(timer);
  const rest = () => {
    cancel();
    timer = window.setTimeout(() => {
      const [card] = [...visible].sort((a, b) => getDistanceToMiddle(a) - getDistanceToMiddle(b));
      if (card) onRead(card);
    }, READING_MS);
  };

  document.addEventListener('scrollend', rest, { passive: true });
  document.addEventListener('touchstart', cancel, { passive: true });
  document.addEventListener('scroll', cancel, { passive: true });
  onPageLoaded(rest);
}
