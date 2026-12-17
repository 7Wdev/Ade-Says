let bodyFont: Promise<ArrayBuffer> | undefined;

async function fetchBodyFont(url: string) {
  const response = await fetch(url, { cache: 'force-cache' });
  if (!response.ok) throw new Error('Article font unavailable');
  return response.arrayBuffer();
}

/** Share the cached article font with opaque-origin frames without granting same-origin access. */
export async function sendSandboxFont(frame: Window) {
  const link = document.querySelector<HTMLLinkElement>('link[data-article-font]');
  if (!link) return;
  try {
    // Keep all frames subscribed to the retry, including the first one to request the font.
    bodyFont ??= fetchBodyFont(link.href)
      .catch(() => fetchBodyFont(link.href))
      .catch((error) => {
        bodyFont = undefined;
        throw error;
      });
    frame.postMessage({ type: 'interactive-sandbox:font', bytes: await bodyFont }, '*');
  } catch {
    // The demo is usable with system fonts even if the local asset is unavailable.
  }
}

/** A lazy frame may miss the load-time message during hydration. Request one bounded retry. */
export const SANDBOX_FONT_SCRIPT = `
  const retryFont = window.setTimeout(() => {
    parent.postMessage({ type: 'interactive-sandbox:request-font' }, '*');
  }, 1500);
  window.addEventListener('message', async function receiveFont(event) {
    if (event.source !== parent || event.data?.type !== 'interactive-sandbox:font') return;
    window.clearTimeout(retryFont);
    window.removeEventListener('message', receiveFont);
    const face = new FontFace('Roboto Flex', event.data.bytes, { weight: '300 1000' });
    try {
      document.fonts.add(await face.load());
      window.dispatchEvent(new Event('resize'));
    } catch {
      // Retain the system font if the browser rejects the variable face.
    }
  });
`;
