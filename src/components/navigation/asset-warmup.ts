import { getConnection } from '@/lib/client/connection';
import { onPageLoaded } from '@/lib/client/page-activation';
import { whenIdle } from '@/lib/client/when-idle';

function getMissing(urls = '') {
  return urls.split(' ').filter((url) => (
    url && performance.getEntriesByName(new URL(url, location.href).href).length === 0
  ));
}

async function loadFont(url: string) {
  await fetch(url, { priority: 'low' }).then((response) => response.arrayBuffer()).catch(() => undefined);
}

/** Unlike `fetch()`, an image element also fills the image cache. */
function loadImage(url: string) {
  return new Promise((resolve) => {
    Object.assign(new Image(), { fetchPriority: 'low', onerror: resolve, onload: resolve, src: url });
  });
}

async function warmAssets() {
  const { siteFonts, siteImages } = document.querySelector<HTMLScriptElement>('script[data-site-fonts]')?.dataset ?? {};
  // One at a time, so a tap never waits behind all of them.
  for (const url of getMissing(siteFonts)) await loadFont(url);
  for (const url of getMissing(siteImages)) await loadImage(url);
}

/** Loads the fonts and pictures that other pages show first, once this page is idle. */
export function installAssetWarmup() {
  if (getConnection().saveData) return;
  onPageLoaded(() => whenIdle(warmAssets, { fallbackDelay: 1000, timeout: 2000 }));
}
