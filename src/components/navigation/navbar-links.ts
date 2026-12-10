import type { M3eRippleElement } from '@m3e/web/core';
import { prefetch } from 'astro:prefetch';

const MAX_NAVIGATION_FEEDBACK_MS = 450;

function nextPaint() {
  return new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
}

function waitForFeedback(button: HTMLElement, keyboard: boolean) {
  const surface = button.shadowRoot?.querySelector('.base');
  const ripple = surface?.querySelector<M3eRippleElement>('m3e-ripple');
  if (keyboard && ripple && !ripple.visible) {
    const { left, top, width, height } = button.getBoundingClientRect();
    ripple.show(left + width / 2, top + height / 2);
  }

  return new Promise<void>((resolve) => {
    const timeout = window.setTimeout(resolve, MAX_NAVIGATION_FEEDBACK_MS);
    const finish = () => {
      window.clearTimeout(timeout);
      resolve();
    };

    void nextPaint().then(() => {
      const animations = [
        ...(surface?.getAnimations?.({ subtree: true }) ?? []),
        ...Array.from(ripple?.shadowRoot?.children ?? []).flatMap((element) => element.getAnimations?.() ?? []),
      ].filter((animation) => Number.isFinite(animation.effect?.getComputedTiming().endTime));

      return animations.length
        ? Promise.allSettled(animations.map((animation) => animation.finished)).then(finish)
        : nextPaint().then(finish);
    }).catch(finish);
  });
}

/** Plays M3E's selection feedback on the outgoing page, then follows the static route. */
export function installNavbarLinks() {
  const buttons = Array.from(document.querySelectorAll<HTMLElement>('m3e-button.nav-button[href]'));
  const initialSelection = buttons.map((button) => button.hasAttribute('selected'));
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let pendingDestination: string | undefined;

  window.addEventListener('pageshow', (event) => {
    if (!event.persisted) return;
    pendingDestination = undefined;
    buttons.forEach((button, index) => button.toggleAttribute('selected', initialSelection[index]));
  });

  for (const button of buttons) {
    const destination = button.getAttribute('href');
    if (!destination) continue;
    const warmDestination = () => prefetch(new URL(destination, location.href).href);
    button.addEventListener('pointerenter', warmDestination, { passive: true });
    button.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
      if (!connection?.saveData) prefetch(new URL(destination, location.href).href, { ignoreSlowConnection: true });
    }, { passive: true });
    button.addEventListener('focusin', warmDestination);
    button.addEventListener('click', handleClick, { capture: true });
  }

  function handleClick(event: MouseEvent) {
    if (event.defaultPrevented || event.button !== 0) return;
    const button = event.currentTarget;
    if (!(button instanceof HTMLElement)) return;
    if (!button.matches(':defined')) return;
    const destination = button.getAttribute('href');
    if (!destination) return;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
      // Let the shadow anchor perform its native action without toggling M3E selection.
      event.stopPropagation();
      return;
    }

    event.preventDefault();
    const url = new URL(destination, window.location.href);
    if (url.href === window.location.href || pendingDestination === url.href) return;
    if (reducedMotion.matches) {
      window.location.assign(url.href);
      return;
    }

    pendingDestination = url.href;
    buttons.forEach((item) => item.toggleAttribute('selected', item.getAttribute('href') === destination));
    void waitForFeedback(button, event.detail === 0).then(() => {
      if (pendingDestination === url.href) window.location.assign(url.href);
    });
  }
}
