/**
 * Runs work that belongs to a real visit. Browsers can build a page in the background before anyone
 * opens it, and may then discard it.
 */
export function onPageActivated(callback: () => void) {
  if ((document as Document & { prerendering?: boolean }).prerendering) {
    document.addEventListener('prerenderingchange', callback, { once: true });
  } else {
    callback();
  }
}
