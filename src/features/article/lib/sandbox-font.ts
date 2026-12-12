let bodyFont: Promise<ArrayBuffer> | undefined;

/** Share the cached article font with opaque-origin frames without granting same-origin access. */
export async function sendSandboxFont(frame: Window) {
  const link = document.querySelector<HTMLLinkElement>('link[data-article-font]');
  if (!link) return;
  try {
    bodyFont ??= fetch(link.href, { cache: 'force-cache' }).then((response) => {
      if (!response.ok) throw new Error('Article font unavailable');
      return response.arrayBuffer();
    });
    frame.postMessage({ type: 'interactive-sandbox:font', bytes: await bodyFont }, '*');
  } catch {
    // The demo is usable with system fonts even if the local asset is unavailable.
    bodyFont = undefined;
  }
}

/** The parent sends only public font bytes. No remote stylesheet blocks the demo's load event. */
export const SANDBOX_FONT_SCRIPT = `
  window.addEventListener('message', async function receiveFont(event) {
    if (event.source !== parent || event.data?.type !== 'interactive-sandbox:font') return;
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
