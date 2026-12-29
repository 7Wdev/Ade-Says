import { TOUCH_ONLY } from '@/lib/client/media-queries';
import { steadyImage } from '@/lib/client/steady-image';

export function installTopicGallery(gallery: HTMLElement) {
  let activePanel: HTMLElement | null = null;
  const touchInput = window.matchMedia(TOUCH_ONLY);

  const updatePanel = (panel: HTMLElement, expanded: boolean) => {
    const mask = panel.querySelector<HTMLElement>('.gallery-panel-mask');
    if (mask && !mask.hasAttribute('data-morphing')) {
      // Set the closed outline first, so there is a shape to start from.
      mask.setAttribute('data-morphing', '');
      void getComputedStyle(mask).clipPath;
    }
    panel.toggleAttribute('data-expanded', expanded);
    panel.querySelector('button')?.setAttribute('aria-expanded', String(expanded));
    mask?.setAttribute('data-shape', expanded ? panel.dataset.hoverShape ?? 'square' : 'square');
  };

  gallery.addEventListener('transitionend', (event) => {
    const mask = event.target as HTMLElement;
    if (event.propertyName === 'clip-path' && mask.dataset.shape === 'square') mask.removeAttribute('data-morphing');
  });

  const select = (panel: HTMLElement | null) => {
    if (panel === activePanel) return;
    if (activePanel) updatePanel(activePanel, false);
    activePanel = panel;
    if (panel) updatePanel(panel, true);
  };

  for (const panel of gallery.querySelectorAll<HTMLElement>('.gallery-panel')) {
    const trigger = panel.querySelector('button');
    const image = panel.querySelector<HTMLImageElement>('.gallery-img');
    if (image) {
      void steadyImage(image).then((usable) => {
        if (usable) image.dataset.ready = '';
      });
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
      // Some WebKit versions send a click without a pointerType.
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
