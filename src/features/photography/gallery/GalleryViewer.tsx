import { memo, useCallback, useRef, useState } from 'react';
import type { PhotoAsset } from '@/types/photography';
import PhotoLightbox from '../lightbox/PhotoLightbox';
import PhotoMasonry from './PhotoMasonry';

function GalleryViewer({ photos }: { readonly photos: readonly PhotoAsset[] }) {
  const [openPhoto, setOpenPhoto] = useState<PhotoAsset | null>(null);
  const openerRef = useRef<{ frame: HTMLElement | null; tile: HTMLElement }>(null);

  const open = useCallback((photo: PhotoAsset, tile: HTMLElement) => {
    openerRef.current = { frame: tile.closest<HTMLElement>('.photo-masonry-frame'), tile };
    setOpenPhoto(photo);
  }, []);
  const close = useCallback(() => setOpenPhoto(null), []);
  const restoreFocus = useCallback(() => {
    const opener = openerRef.current;
    if (!opener) return;
    openerRef.current = null;
    // A resize can replace the tile while the photo is open.
    const target = opener.tile.isConnected ? opener.tile : opener.frame;
    target?.focus({ preventScroll: true });
  }, []);

  return (
    <>
      <PhotoMasonry onOpen={open} photos={photos} />
      <PhotoLightbox onClose={close} onRestoreFocus={restoreFocus} photo={openPhoto} />
    </>
  );
}

export default memo(GalleryViewer);
