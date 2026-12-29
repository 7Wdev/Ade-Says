import { memo, useMemo, useRef } from 'react';
import type { PhotoAsset } from '@/types/photography';
import { buildMasonryLayout } from './gallery-layout';
import { GallerySkeleton } from './GallerySkeleton';
import { PhotoColumn, SCROLL_STEP_PX } from './PhotoColumn';
import type { OpenPhoto } from './PhotoTile';
import { useColumnMotion } from './useColumnMotion';
import { useGalleryViewport } from './useGalleryViewport';
import { useOpeningPhotosSettled } from './useOpeningPhotosSettled';

interface PhotoMasonryProps {
  readonly onOpen: OpenPhoto;
  readonly photos: readonly PhotoAsset[];
}

function PhotoMasonry({ onOpen, photos }: PhotoMasonryProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const { viewport, width } = useGalleryViewport(frameRef, SCROLL_STEP_PX);
  const isMeasured = width > 0;
  const canPrefetch = useOpeningPhotosSettled(frameRef, isMeasured);
  const { isFrozen, motionTime } = useColumnMotion();
  const layout = useMemo(() => buildMasonryLayout(photos, width), [photos, width]);

  return (
    <div className="photo-masonry-frame" ref={frameRef} tabIndex={-1}>
      {isMeasured ? (
        <div
          className={`photo-masonry-canvas${isFrozen ? ' is-scroll-freeze' : ''}`}
          style={{ height: layout.height }}
        >
          {layout.columns.map((column) => (
            <PhotoColumn
              canPrefetch={canPrefetch}
              canvasHeight={layout.height}
              column={column}
              key={`${column.index}-${Math.round(column.height)}-${Math.round(column.width)}`}
              motionTime={motionTime}
              onOpen={onOpen}
              viewport={viewport}
            />
          ))}
        </div>
      ) : <GallerySkeleton />}
    </div>
  );
}

export default memo(PhotoMasonry);
