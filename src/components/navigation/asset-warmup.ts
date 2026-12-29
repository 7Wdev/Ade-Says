import { onPageActivated } from '../../lib/client/page-activation';

/** Loads the fonts and pictures that other pages show first, once this page is idle. */
export function installAssetWarmup() {
  const { siteFonts, siteImages } = document.querySelector<HTMLScriptElement>('script[data-site-fonts]')?.dataset ?? {};
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
  if (connection?.saveData) return;

  const missing = (urls = '') => urls.split(' ').filter((url) => (
    url && !performance.getEntriesByName(new URL(url, location.href).href).length
  ));
  // One at a time, so a tap never waits behind all of them.
  const warm = async () => {
    for (const url of missing(siteFonts)) {
      await fetch(url, { priority: 'low' }).then((response) => response.arrayBuffer()).catch(() => undefined);
    }
    for (const url of missing(siteImages)) {
      // Unlike fetch(), an image element also fills the image cache.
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
