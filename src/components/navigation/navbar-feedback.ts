import type { M3eRippleElement } from '@m3e/web/core';
import { REDUCED_MOTION } from '@/lib/client/media-queries';

const FEEDBACK_KEY = 'ade:navbar-feedback';
const RIPPLE_MS = 450;
const SELECTION_MS = 200;

interface Feedback {
  destination: string;
  from?: string | null;
  started: number;
  /** Where the button was pressed, from 0 to 1. */
  x: number;
  y: number;
}

const getRipple = (button: HTMLElement) => button.shadowRoot?.querySelector<M3eRippleElement>('m3e-ripple');

function showRipple(button: HTMLElement, { x, y }: Pick<Feedback, 'x' | 'y'>) {
  const { height, left, top, width } = button.getBoundingClientRect();
  getRipple(button)?.show(left + width * x, top + height * y);
}

function getPressPoint(button: HTMLElement, { clientX, clientY, detail }: MouseEvent) {
  // A key press has no position.
  if (!detail) return { x: 0.5, y: 0.5 };
  const { height, left, top, width } = button.getBoundingClientRect();
  return { x: (clientX - left) / width, y: (clientY - top) / height };
}

/** Hands an unfinished ripple and selection over to the next page. */
export function startFeedback(button: HTMLElement, event: MouseEvent) {
  const point = getPressPoint(button, event);
  if (!getRipple(button)?.visible) showRipple(button, point);
  if (!button.closest('.navbar-links')) return;

  const feedback: Feedback = {
    destination: button.getAttribute('href')!,
    from: document.querySelector('.navbar-links [aria-current="page"]')?.getAttribute('href'),
    started: Date.now(),
    ...point,
  };
  try {
    sessionStorage.setItem(FEEDBACK_KEY, JSON.stringify(feedback));
  } catch {
    // Storage can be blocked.
  }
}

function takeFeedback(): Feedback | undefined {
  const saved = sessionStorage.getItem(FEEDBACK_KEY);
  if (!saved) return;
  sessionStorage.removeItem(FEEDBACK_KEY);
  return JSON.parse(saved);
}

function isUnfinished({ started }: Feedback) {
  const elapsed = Date.now() - started;
  return elapsed >= 0 && elapsed < RIPPLE_MS;
}

/** False after a reload or a step through the history. */
function isNewVisit() {
  const [visit] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
  return !visit || visit.type === 'navigate';
}

function resumeSelection(button: HTMLElement, isSelected: boolean, elapsed: number) {
  const base = button.shadowRoot?.querySelector('.base');
  const tone = isSelected ? 'secondary-container' : 'secondary';
  const timing = { duration: SELECTION_MS, delay: -elapsed, easing: 'cubic-bezier(0.2,0,0,1)' };
  base?.animate([{ backgroundColor: `var(--md-sys-color-${tone})` }, {}], timing);
  base?.querySelector('.label')?.animate([{ color: `var(--md-sys-color-on-${tone})` }, {}], timing);
}

function resumeRipple(button: HTMLElement, feedback: Feedback, elapsed: number) {
  showRipple(button, feedback);
  for (const animation of getRipple(button)?.shadowRoot?.lastElementChild?.getAnimations() ?? []) {
    animation.currentTime = elapsed;
  }
}

async function continueFeedback(buttons: readonly HTMLElement[]) {
  const feedback = takeFeedback();
  if (feedback?.destination !== location.pathname || !isUnfinished(feedback) || !isNewVisit()) return;

  await customElements.whenDefined('m3e-button');
  await customElements.whenDefined('m3e-ripple');
  await new Promise(requestAnimationFrame);
  if (!isUnfinished(feedback) || window.matchMedia(REDUCED_MOTION).matches) return;

  const { destination, from, started } = feedback;
  const elapsed = Date.now() - started;
  for (const button of buttons) {
    if (!button.closest('.navbar-links') || !button.offsetWidth) continue;

    const path = button.getAttribute('href');
    const isSelected = path === destination;
    const hasChanged = (isSelected || path === from) && from !== destination;
    if (hasChanged && elapsed < SELECTION_MS) resumeSelection(button, isSelected, elapsed);
    if (isSelected) resumeRipple(button, feedback, elapsed);
  }
}

/** Resumes the animation where the previous page left it. */
export function resumeFeedback(buttons: readonly HTMLElement[]) {
  // The feedback is only decoration.
  continueFeedback(buttons).catch(() => undefined);
}
