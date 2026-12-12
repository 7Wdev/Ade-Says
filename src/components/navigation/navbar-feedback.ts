import type { M3eRippleElement } from '@m3e/web/core';

const FEEDBACK_KEY = 'ade:navbar-feedback';
const RIPPLE_MS = 450;
const SELECTION_MS = 200;

/** Start the request immediately. Only the unfinished part of a fast navigation crosses documents. */
export function startFeedback(button: HTMLElement, destination: string, event: MouseEvent) {
  const ripple = button.shadowRoot?.querySelector<M3eRippleElement>('m3e-ripple');
  const rect = button.getBoundingClientRect();
  const x = event.detail ? (event.clientX - rect.left) / rect.width : 0.5;
  const y = event.detail ? (event.clientY - rect.top) / rect.height : 0.5;
  if (ripple && !ripple.visible) ripple.show(rect.left + rect.width * x, rect.top + rect.height * y);

  // The mobile dialog closes with its document. Only the desktop bar persists visually.
  if (!button.closest('.navbar-links')) return;
  const from = document.querySelector('.navbar-links [aria-current="page"]')?.getAttribute('href');
  try {
    sessionStorage.setItem(FEEDBACK_KEY, JSON.stringify({ from, destination, x, y, started: Date.now() }));
  } catch {
    // Private browsing can restrict session storage. Navigation remains native.
  }
}

/** Continue M3E's selection and ripple using elapsed time so a slow response never replays them. */
export async function resumeFeedback(buttons: HTMLElement[], reducedMotion: MediaQueryList) {
  try {
    const saved = sessionStorage.getItem(FEEDBACK_KEY);
    if (!saved) return;
    sessionStorage.removeItem(FEEDBACK_KEY);
    const { destination, from, started, x, y } = JSON.parse(saved);
    if (destination !== location.pathname || !Number.isFinite(started) || Date.now() - started >= RIPPLE_MS) return;
    if (performance.getEntriesByType('navigation').some((item) => (item as PerformanceNavigationTiming).type !== 'navigate')) return;
    await customElements.whenDefined('m3e-button');
    await customElements.whenDefined('m3e-ripple');
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    const elapsed = Date.now() - started;
    if (elapsed < 0 || elapsed >= RIPPLE_MS || reducedMotion.matches) return;

    for (const button of buttons) {
      const path = button.getAttribute('href');
      if ((path !== destination && path !== from) || !button.closest('.navbar-links') || !button.offsetWidth) continue;
      const base = button.shadowRoot?.querySelector<HTMLElement>('.base');
      if (!base) continue;
      if (elapsed < SELECTION_MS && from !== destination) {
        const tone = path === destination ? 'secondary-container' : 'secondary';
        const timing = { duration: SELECTION_MS, delay: -elapsed, easing: 'cubic-bezier(0.2,0,0,1)' };
        base.animate([{ backgroundColor: 'var(--md-sys-color-' + tone + ')' }, {}], timing);
        base.querySelector('.label')?.animate([{ color: 'var(--md-sys-color-on-' + tone + ')' }, {}], timing);
      }
      if (path !== destination) continue;
      const ripple = base.querySelector<M3eRippleElement>('m3e-ripple');
      if (!ripple || !Number.isFinite(x) || !Number.isFinite(y)) continue;
      const rect = button.getBoundingClientRect();
      ripple.show(rect.left + x * rect.width, rect.top + y * rect.height);
      for (const animation of ripple.shadowRoot?.lastElementChild?.getAnimations() ?? []) {
        animation.currentTime = elapsed;
      }
    }
  } catch {
    // An unavailable effect or a stale entry must never interrupt the destination.
  }
}
