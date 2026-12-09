import { memo, useCallback, useState } from 'react';
import type { PhotoAsset } from '../../../types/photography';
import PhotoLightbox from './PhotoLightbox';
import PhotoMasonry from './PhotoMasonry';

interface GalleryViewerProps {
  readonly photos: readonly PhotoAsset[];
}

/** Coordinates photo selection between the masonry and its lightbox. */
function GalleryViewer({ photos }: GalleryViewerProps) {
  const [activePhoto, setActivePhoto] = useState<PhotoAsset | null>(null);
  const closePhoto = useCallback(() => setActivePhoto(null), []);

  return (
    <>
      <PhotoMasonry photos={photos} onOpenPhoto={setActivePhoto} />
      <PhotoLightbox photo={activePhoto} onClose={closePhoto} />
    </>
  );
}

export default memo(GalleryViewer);
