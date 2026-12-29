/** Waits until a prerendered page is really opened. */
export function onPageActivated(callback: () => void) {
  if ((document as Document & { prerendering?: boolean }).prerendering) {
    document.addEventListener('prerenderingchange', callback, { once: true });
  } else {
    callback();
  }
}

/** Waits until the page is open and its load event is over. */
export function onPageLoaded(callback: () => void) {
  onPageActivated(() => {
    if (document.readyState === 'complete') callback();
    else window.addEventListener('load', callback, { once: true });
  });
}
