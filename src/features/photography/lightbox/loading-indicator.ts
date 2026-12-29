/** Loads the indicator before a photo opens. The lightbox also works without it. */
export function warmLoadingIndicator() {
  void import('@m3e/web/loading-indicator').catch(() => undefined);
}
