const THUMBNAIL_PREFETCH_MARGIN = '360px 0px';

type StartThumbnail = (visible: boolean) => void;

const pendingThumbnails = new Map<HTMLImageElement, StartThumbnail>();
let thumbnailObserver: IntersectionObserver | undefined;

/** Starts thumbnail requests near the viewport using one observer for the moving grid. */
export function observeGalleryThumbnail(image: HTMLImageElement, start: StartThumbnail) {
  thumbnailObserver ??= new IntersectionObserver((entries, observer) => {
    for (const entry of entries) {
      if (!entry.isIntersecting || !(entry.target instanceof HTMLImageElement)) continue;

      const image = entry.target;
      const bounds = entry.intersectionRect;
      const begin = pendingThumbnails.get(image);
      pendingThumbnails.delete(image);
      observer.unobserve(image);
      begin?.(bounds.bottom > 0 && bounds.top < window.innerHeight);
    }
  }, { rootMargin: THUMBNAIL_PREFETCH_MARGIN });

  pendingThumbnails.set(image, start);
  thumbnailObserver.observe(image);

  return () => {
    pendingThumbnails.delete(image);
    thumbnailObserver?.unobserve(image);
  };
}
