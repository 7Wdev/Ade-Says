import { onVisibilityChange } from '@/lib/client/observe';

/** Start following a section a little before it reaches the screen. */
const NEAR_MARGIN = '256px 0px';

/** Whether the cover hides every part of the background that is on screen. */
function hidesBackground(cover: Element, background: Element) {
  const { clientHeight, clientWidth } = document.documentElement;
  const front = cover.getBoundingClientRect();
  const back = background.getBoundingClientRect();
  return front.top <= Math.max(back.top, 0)
    && front.bottom >= Math.min(back.bottom, clientHeight)
    && front.left <= Math.max(back.left, 0)
    && front.right >= Math.min(back.right, clientWidth)
    && getComputedStyle(cover).opacity === '1';
}

/** Reports when an opaque section starts or stops hiding the background. */
export function watchCovers(
  background: Element,
  covers: Iterable<Element>,
  onChange: (isCovered: boolean) => void,
) {
  const nearby = new Set<Element>();
  let isCovered = false;
  let frame = 0;

  const update = () => {
    frame = 0;
    const isNowCovered = [...nearby].some((cover) => hidesBackground(cover, background));
    if (isNowCovered === isCovered) return;
    isCovered = isNowCovered;
    onChange(isCovered);
  };
  const scheduleUpdate = () => {
    frame ||= window.requestAnimationFrame(update);
  };

  for (const cover of covers) {
    onVisibilityChange(cover, (isNear) => {
      if (isNear) nearby.add(cover);
      else nearby.delete(cover);
      if (nearby.size) window.addEventListener('scroll', scheduleUpdate, { passive: true });
      else window.removeEventListener('scroll', scheduleUpdate);
      scheduleUpdate();
    }, { rootMargin: NEAR_MARGIN });
    // Sections fade in, and only an opaque one hides the background.
    cover.addEventListener('animationend', scheduleUpdate);
  }
  window.addEventListener('resize', scheduleUpdate);
  window.addEventListener('pageshow', scheduleUpdate);
}
