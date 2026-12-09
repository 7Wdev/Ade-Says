import { memo, useCallback, useRef, useState } from 'react';
import type { PhotoAsset } from '../../../types/photography';
import PhotoLightbox from './PhotoLightbox';
import PhotoMasonry from './PhotoMasonry';

interface GalleryViewerProps {
  readonly photos: readonly PhotoAsset[];
}

/** Coordinates photo selection between the masonry and its lightbox. */
function GalleryViewer({ photos }: GalleryViewerProps) {
  const [activePhoto, setActivePhoto] = useState<PhotoAsset | null>(null);
  const openerRef = useRef<{ frame: HTMLElement | null; tile: HTMLButtonElement } | null>(null);
  const openPhoto = useCallback((photo: PhotoAsset, tile: HTMLButtonElement) => {
    openerRef.current = { frame: tile.closest<HTMLElement>('.photo-masonry-frame'), tile };
    setActivePhoto(photo);
  }, []);
  const closePhoto = useCallback(() => setActivePhoto(null), []);
  const restoreFocus = useCallback(() => {
    const opener = openerRef.current;
    if (!opener) return;
    openerRef.current = null;

    // A resize can replace the tile while the dialog is open.
    const target = opener.tile.isConnected ? opener.tile : opener.frame;
    target?.focus({ preventScroll: true });
  }, []);

  return (
    <>
      <PhotoMasonry photos={photos} onOpenPhoto={openPhoto} />
      <PhotoLightbox photo={activePhoto} onClose={closePhoto} onRestoreFocus={restoreFocus} />
    </>
  );
}

export default memo(GalleryViewer);
