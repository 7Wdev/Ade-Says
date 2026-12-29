import { useEffect, type RefObject } from 'react';

const FOCUSABLE = 'a[href], button, m3e-button, m3e-icon-button, [tabindex]:not([tabindex="-1"])';

function getFocusable(panel: HTMLElement) {
  return [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((element) => !element.hasAttribute('disabled'));
}

/** Where Tab continues at the edges of the panel. Undefined inside it. */
function getNextFocus(panel: HTMLElement, isBackward: boolean) {
  const focusable = getFocusable(panel);
  const [first = panel] = focusable;
  const last = focusable.at(-1) ?? panel;
  const active = document.activeElement;
  const isOutside = active === panel || !panel.contains(active);
  if (isBackward) return isOutside || active === first ? last : undefined;
  return isOutside || active === last ? first : undefined;
}

/** Keeps the focus inside an open panel and gives it back afterwards. */
export function useModalFocus(
  panelRef: RefObject<HTMLElement | null>,
  isOpen: boolean,
  { onClose, onRestoreFocus }: { onClose: () => void; onRestoreFocus: () => void },
) {
  useEffect(() => {
    const panel = panelRef.current;
    if (!isOpen || !panel) return;

    const frame = window.requestAnimationFrame(() => {
      getFocusable(panel)[0]?.focus({ preventScroll: true });
      if (!panel.contains(document.activeElement)) panel.focus({ preventScroll: true });
    });
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      const next = event.key === 'Tab' && getNextFocus(panel, event.shiftKey);
      if (!next) return;
      event.preventDefault();
      next.focus({ preventScroll: true });
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener('keydown', handleKeyDown);
      onRestoreFocus();
    };
  }, [isOpen, onClose, onRestoreFocus, panelRef]);
}
