import { useCallback, useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react';
import type { ArticleLang } from '@/types/content';

export const DRAWER_QUERY = '(max-width: 1359px)';

const DRAG_THRESHOLD_PX = 4;
const FLICK_DISTANCE_PX = 28;
const FLICK_MS = 360;

export type TocDrawer = ReturnType<typeof useTocDrawer>;

interface Drag {
  /** Where the drawer sits when closed. Positive on the right side. */
  closedOffset: number;
  hasMoved: boolean;
  offset: number;
  pointerId: number;
  startOffset: number;
  startTime: number;
  startX: number;
  wasOpen: boolean;
}

const isDrawer = () => window.matchMedia(DRAWER_QUERY).matches;

function release(drawer: HTMLElement) {
  drawer.classList.remove('is-dragging');
  drawer.style.removeProperty('transform');
}

/** On small screens the contents live in a drawer that opens by a tap on its handle or by a drag. */
export function useTocDrawer(lang: ArticleLang) {
  const [isOpen, setIsOpen] = useState(false);
  const [isHandleOut, setIsHandleOut] = useState(false);
  const dragRef = useRef<Drag | null>(null);
  const frameRef = useRef(0);
  const clickTimerRef = useRef(0);
  const ignoreClickRef = useRef(false);

  useEffect(() => () => {
    window.cancelAnimationFrame(frameRef.current);
    window.clearTimeout(clickTimerRef.current);
  }, []);

  const close = useCallback(() => {
    setIsOpen(false);
    setIsHandleOut(false);
  }, []);

  const toggle = (event: MouseEvent<HTMLElement>) => {
    if (ignoreClickRef.current) return;
    // The first tap only pulls the handle out. A key press opens it directly.
    const isKeyPress = event.detail === 0;
    const opens = !isOpen && (isHandleOut || isKeyPress);
    setIsOpen(opens);
    setIsHandleOut(!isOpen && !opens);
  };

  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    const drawer = event.currentTarget;
    const { width } = drawer.getBoundingClientRect();
    if (!isDrawer() || dragRef.current || !width || (event.pointerType === 'mouse' && event.button !== 0)) return;

    window.cancelAnimationFrame(frameRef.current);
    window.clearTimeout(clickTimerRef.current);
    ignoreClickRef.current = false;
    release(drawer);
    const closedOffset = lang === 'ar' ? width : -width;
    const offset = isOpen ? 0 : closedOffset;
    dragRef.current = {
      closedOffset,
      hasMoved: false,
      offset,
      pointerId: event.pointerId,
      startOffset: offset,
      startTime: performance.now(),
      startX: event.clientX,
      wasOpen: isOpen,
    };
  };

  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    const drawer = event.currentTarget;
    const drag = dragRef.current;
    if (drag?.pointerId !== event.pointerId) return;
    if (!isDrawer()) {
      dragRef.current = null;
      release(drawer);
      return;
    }

    const distance = event.clientX - drag.startX;
    if (!drag.hasMoved) {
      if (Math.abs(distance) <= DRAG_THRESHOLD_PX) return;
      drag.hasMoved = true;
      setIsHandleOut(true);
      drawer.classList.add('is-dragging');
      drawer.setPointerCapture(event.pointerId);
    }

    const offset = drag.startOffset + distance;
    drag.offset = Math.min(Math.max(0, drag.closedOffset), Math.max(Math.min(0, drag.closedOffset), offset));
    drawer.style.transform = `translate3d(${drag.offset}px, 0, 0)`;
  };

  const finishDrag = (event: PointerEvent<HTMLElement>) => {
    const drawer = event.currentTarget;
    const drag = dragRef.current;
    if (drag?.pointerId !== event.pointerId) return;
    dragRef.current = null;
    // A tap ends in the button's click.
    if (!drag.hasMoved) return;

    if (drawer.hasPointerCapture(event.pointerId)) drawer.releasePointerCapture(event.pointerId);
    if (!isDrawer()) {
      release(drawer);
      return;
    }

    const distance = event.clientX - drag.startX;
    const isFlick = performance.now() - drag.startTime < FLICK_MS && Math.abs(distance) > FLICK_DISTANCE_PX;
    const opensByDrag = isFlick
      ? Math.sign(distance) !== Math.sign(drag.closedOffset)
      : Math.abs(drag.offset) <= Math.abs(drag.closedOffset) / 2;
    ignoreClickRef.current = true;
    setIsHandleOut(false);
    setIsOpen(event.type === 'pointercancel' ? drag.wasOpen : opensByDrag);

    drawer.classList.remove('is-dragging');
    window.cancelAnimationFrame(frameRef.current);
    frameRef.current = window.requestAnimationFrame(() => {
      drawer.style.removeProperty('transform');
      clickTimerRef.current = window.setTimeout(() => { ignoreClickRef.current = false; });
    });
  };

  return {
    close,
    dragProps: { onPointerCancel: finishDrag, onPointerDown, onPointerMove, onPointerUp: finishDrag },
    isHandleOut,
    isOpen,
    toggle,
  };
}
