/** Coordinates pointer hover and button activation for the homepage topic cards. */
export function installTopicGallery(gallery: HTMLElement) {
  let activePanel: HTMLElement | null = null;
  let settleTimer = 0;
  const touchInput = window.matchMedia('(hover: none) and (pointer: coarse)');

  const updatePanel = (panel: HTMLElement, expanded: boolean) => {
    panel.toggleAttribute('data-expanded', expanded);
    panel.querySelector('button')?.setAttribute('aria-expanded', String(expanded));
    panel.querySelector('.gallery-panel-mask')?.setAttribute('data-shape', expanded ? panel.dataset.hoverShape ?? 'square' : 'square');
  };

  const select = (panel: HTMLElement | null) => {
    if (panel === activePanel) return;
    if (touchInput.matches) {
      // Every sibling changes size. Keep a backing surface until the longest
      // image transition finishes, including when another tap reverses it.
      gallery.setAttribute('data-resizing', '');
      window.clearTimeout(settleTimer);
      settleTimer = window.setTimeout(() => gallery.removeAttribute('data-resizing'), 850);
    }
    if (activePanel) updatePanel(activePanel, false);
    activePanel = panel;
    if (panel) updatePanel(panel, true);
  };

  for (const panel of gallery.querySelectorAll<HTMLElement>('.gallery-panel')) {
    const trigger = panel.querySelector('button');
    const image = panel.querySelector<HTMLImageElement>('.gallery-img');
    if (image) {
      // Decode after the browser's lazy request, before the visitor starts a zoom.
      const prepare = async () => {
        if (!image.naturalWidth) return;
        await image.decode?.().catch(() => undefined);
        if (image.naturalWidth) image.dataset.ready = '';
      };
      if (image.complete) void prepare();
      else image.addEventListener('load', prepare, { once: true });
    }
    let lastPointerType = '';
    panel.addEventListener('pointerenter', (event) => {
      if (event.pointerType !== 'mouse' || touchInput.matches) return;
      select(panel);
    });
    panel.addEventListener('pointerleave', (event) => {
      if (event.pointerType === 'mouse' && !touchInput.matches && activePanel === panel) select(null);
    });
    trigger?.addEventListener('pointerdown', (event) => { lastPointerType = event.pointerType; });
    trigger?.addEventListener('click', (event) => {
      // Some WebKit versions dispatch click as MouseEvent without a pointerType.
      const pointerType = (event as PointerEvent).pointerType || (event.detail > 0 ? lastPointerType : '');
      lastPointerType = '';
      const usesTouch = pointerType === 'touch' || pointerType === 'pen' || touchInput.matches;
      if (!usesTouch && pointerType === 'mouse' && event.detail > 0) return;
      select(activePanel === panel ? null : panel);
    });
  }

  gallery.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') select(null);
  });
  document.addEventListener('click', (event) => {
    if (activePanel && event.target instanceof Node && !gallery.contains(event.target)) select(null);
  });
}
