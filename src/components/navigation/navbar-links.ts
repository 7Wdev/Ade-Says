import { prefetch } from 'astro:prefetch';
import { getConnection } from '@/lib/client/connection';
import { REDUCED_MOTION } from '@/lib/client/media-queries';
import { onPageActivated } from '@/lib/client/page-activation';
import { isPlainClick } from '@/lib/client/plain-click';
import { resumeFeedback, startFeedback } from './navbar-feedback';
import { prerenderMenu } from './page-prerender';

type Buttons = readonly HTMLElement[];

const getUrl = (button: HTMLElement) => new URL(button.getAttribute('href')!, location.href).href;

function navigateOnClick(button: HTMLElement, buttons: Buttons) {
  button.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || !button.matches(':defined')) return;
    if (!isPlainClick(event)) {
      // Follow the link without toggling the M3E selection.
      event.stopPropagation();
      return;
    }

    event.preventDefault();
    const url = getUrl(button);
    if (url === location.href) return;
    if (!window.matchMedia(REDUCED_MOTION).matches) {
      startFeedback(button, event);
      const path = button.getAttribute('href');
      for (const item of buttons) item.toggleAttribute('selected', item.getAttribute('href') === path);
    }
    location.assign(url);
  }, { capture: true });
}

function prefetchOnIntent(button: HTMLElement) {
  const prefetchPage = () => prefetch(getUrl(button));
  button.addEventListener('pointerenter', prefetchPage, { passive: true });
  button.addEventListener('focusin', prefetchPage);
  button.addEventListener('pointerdown', (event) => {
    if (!isPlainClick(event) || getConnection().saveData) return;
    prefetch(getUrl(button), { ignoreSlowConnection: true });
  }, { passive: true });
}

/** Touch screens have no hover, so prefetch when the menu opens. */
function prefetchWithMenu(buttons: Buttons) {
  const opener = document.querySelector('[data-mobile-menu-open]');
  const prefetchMenu = () => {
    if (opener?.getAttribute('aria-expanded') !== 'true') return;
    opener.removeEventListener('click', prefetchMenu);
    for (const button of buttons) prefetch(getUrl(button));
    prerenderMenu(buttons);
  };
  opener?.addEventListener('click', prefetchMenu);
  // It may be open already.
  prefetchMenu();
}

/** Undoes the selection when the browser restores the page after a visit elsewhere. */
function restoreSelection(buttons: Buttons) {
  const wasSelected = buttons.map((button) => button.hasAttribute('selected'));
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) buttons.forEach((button, index) => button.toggleAttribute('selected', wasSelected[index]));
  });
}

export function installNavbarLinks() {
  const buttons = Array.from(document.querySelectorAll<HTMLElement>('m3e-button.nav-button[href]'));
  onPageActivated(() => resumeFeedback(buttons));
  restoreSelection(buttons);
  for (const button of buttons) navigateOnClick(button, buttons);

  // WebKit would download the page twice.
  if (!document.createElement('link').relList.supports?.('prefetch')) return;
  buttons.forEach(prefetchOnIntent);
  prefetchWithMenu(buttons.filter((button) => button.closest('#mobile-navigation')));
}
