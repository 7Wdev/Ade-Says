import { useEffect, type RefObject } from 'react';

/** Closes a menu on Escape, on a resize, and on a press outside of it. */
export function useDismiss(menuRef: RefObject<HTMLElement | null>, isOpen: boolean, onDismiss: () => void) {
  useEffect(() => {
    if (!isOpen) return;

    const controller = new AbortController();
    const { signal } = controller;
    document.addEventListener('pointerdown', ({ target }) => {
      if (target instanceof Node && !menuRef.current?.contains(target)) onDismiss();
    }, { capture: true, signal });
    document.addEventListener('keydown', ({ key }) => {
      if (key === 'Escape') onDismiss();
    }, { signal });
    window.addEventListener('resize', onDismiss, { signal });

    return () => controller.abort();
  }, [isOpen, menuRef, onDismiss]);
}
