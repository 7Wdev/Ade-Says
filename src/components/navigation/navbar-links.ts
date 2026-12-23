import { prefetch } from 'astro:prefetch';
import { onPageActivated } from '../../lib/client/page-activation';
import { resumeFeedback, startFeedback } from './navbar-feedback';
import { prerenderMenu } from './page-prerender';

/** Warm likely destinations without changing native history or modifier-click behavior. */
export function installNavbarLinks() {
  const buttons = Array.from(document.querySelectorAll<HTMLElement>('m3e-button.nav-button[href]'));
  const initialSelection = buttons.map((button) => button.hasAttribute('selected'));
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  // WebKit can download a fetch() response again for a native navigation.
  // Only speculate when the browser has a document prefetch cache.
  const supportsPrefetch = document.createElement('link').relList.supports?.('prefetch');
  onPageActivated(() => { void resumeFeedback(buttons, reducedMotion); });

  // A touch screen has no hover interval. Warm just the menu documents while
  // the visitor chooses a section. Astro skips slow connections and Data Saver.
  const opener = document.querySelector('[data-mobile-menu-open]');
  const menuButtons = buttons.filter((button) => button.closest('#mobile-navigation'));
  let menuWarmed = false;
  function warmMenu() {
    if (menuWarmed || !supportsPrefetch || opener?.getAttribute('aria-expanded') !== 'true') return;
    menuWarmed = true;
    for (const button of menuButtons) prefetch(new URL(button.getAttribute('href')!, location.href).href);
    prerenderMenu(menuButtons);
  }
  opener?.addEventListener('click', warmMenu);
  warmMenu();

  window.addEventListener('pageshow', (event) => {
    if (!event.persisted) return;
    buttons.forEach((button, index) => button.toggleAttribute('selected', initialSelection[index]));
  });

  for (const button of buttons) {
    const destination = button.getAttribute('href');
    if (!destination) continue;
    button.addEventListener('click', handleClick, { capture: true });
    if (!supportsPrefetch) continue;
    const warmDestination = () => prefetch(new URL(destination, location.href).href);
    button.addEventListener('pointerenter', warmDestination, { passive: true });
    button.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
      if (!connection?.saveData) prefetch(new URL(destination, location.href).href, { ignoreSlowConnection: true });
    }, { passive: true });
    button.addEventListener('focusin', warmDestination);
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
    if (url.href === window.location.href) return;
    if (!reducedMotion.matches) {
      startFeedback(button, destination, event);
      buttons.forEach((item) => item.toggleAttribute('selected', item.getAttribute('href') === destination));
    }
    window.location.assign(url.href);
  }
}
