import { onPageActivated } from '../../lib/client/page-activation';

/**
 * Fetches the faces that only other pages draw once this page is idle. The next page then has its
 * headings and icons in the first frame, even on a slow connection.
 */
export function installFontWarmup() {
  const urls = document.querySelector<HTMLScriptElement>('script[data-site-fonts]')?.dataset.siteFonts;
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
  if (!urls || connection?.saveData) return;

  const warm = () => {
    for (const url of urls.split(' ')) {
      if (performance.getEntriesByName(new URL(url, location.href).href).length) continue;
      // Faces are immutable files, so the browser cache serves the next page.
      void fetch(url, { priority: 'low' }).then((response) => response.arrayBuffer()).catch(() => undefined);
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
