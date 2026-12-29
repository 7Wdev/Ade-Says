import { REDUCED_MOTION } from '@/lib/client/media-queries';
import { onVisibilityChange } from '@/lib/client/observe';
import { onPageCovered } from '@/lib/client/page-cover';

/** Runs an animation only while it can be seen. Returns a function that reports other things in front of it. */
export function playWhileVisible(element: Element, setRunning: (isRunning: boolean) => void) {
  const reducedMotion = window.matchMedia(REDUCED_MOTION);
  let isOnScreen = false;
  let isCovered = false;
  let isMenuOpen = false;

  const update = () => setRunning(
    isOnScreen && !isCovered && !isMenuOpen && !document.hidden && !reducedMotion.matches,
  );

  onVisibilityChange(element, (isVisible) => {
    isOnScreen = isVisible;
    update();
  });
  onPageCovered((covered) => {
    isMenuOpen = covered;
    update();
  });
  document.addEventListener('visibilitychange', update);
  reducedMotion.addEventListener('change', update);

  return (covered: boolean) => {
    isCovered = covered;
    update();
  };
}
