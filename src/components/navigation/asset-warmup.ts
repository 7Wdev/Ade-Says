import { onPageActivated } from '../../lib/client/page-activation';

/**
 * Fetches what only other pages draw in their first screen once this page is idle. The next page then
 * has its headings, icons and pictures in the first frame, even on a slow connection.
 */
export function installAssetWarmup() {
  const { siteFonts, siteImages } = document.querySelector<HTMLScriptElement>('script[data-site-fonts]')?.dataset ?? {};
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
  if (connection?.saveData) return;

  const missing = (urls = '') => urls.split(' ').filter((url) => (
    url && !performance.getEntriesByName(new URL(url, location.href).href).length
  ));
  // One file at a time. On a slow connection a tap, or a picture the visitor scrolls to, would
  // otherwise wait behind all of them.
  const warm = async () => {
    for (const url of missing(siteFonts)) {
      // Faces are immutable files, so the browser cache serves the next page.
      await fetch(url, { priority: 'low' }).then((response) => response.arrayBuffer()).catch(() => undefined);
    }
    for (const url of missing(siteImages)) {
      // An image element also fills the image cache, which the next page can read without waiting.
      await new Promise((resolve) => {
        Object.assign(new Image(), { fetchPriority: 'low', onerror: resolve, onload: resolve, src: url });
      });
    }
  };
  const whenIdle = () => {
    if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(warm, { timeout: 2000 });
    else window.setTimeout(warm, 1000);
  };
  onPageActivated(() => {
    if (document.readyState === 'complete') whenIdle();
    else window.addEventListener('load', whenIdle, { once: true });
  });
}
