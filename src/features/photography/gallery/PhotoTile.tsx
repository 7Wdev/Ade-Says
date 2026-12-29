import { memo, useEffect, useState, type CSSProperties } from 'react';
import { whenNear } from '@/lib/client/observe';
import type { PhotoAsset } from '@/types/photography';
import { warmLoadingIndicator } from '../lightbox/loading-indicator';
import { usePhotoLoad } from '../usePhotoLoad';
import type { MasonryItem } from './gallery-layout';

const PREFETCH_MARGIN = '360px 0px';
/** Without observers the browser decides when to load. */
const LOADING = typeof IntersectionObserver === 'undefined' ? 'lazy' : 'eager';
const LAST_STAGGERED_TILE = 12;
const STAGGER_MS = 36;

export type OpenPhoto = (photo: PhotoAsset, tile: HTMLButtonElement) => void;

interface PhotoTileProps {
  /** Photos further away wait for the visible ones. */
  readonly canPrefetch: boolean;
  readonly isNearby: boolean;
  readonly isVisible: boolean;
  readonly item: MasonryItem;
  readonly onOpen: OpenPhoto;
  readonly top: number;
}

function isOnScreen({ intersectionRect: { bottom, top } }: IntersectionObserverEntry) {
  return bottom > 0 && top < window.innerHeight;
}

export const PhotoTile = memo(function PhotoTile({
  canPrefetch,
  isNearby,
  isVisible,
  item: { height, index, photo, width },
  onOpen,
  top,
}: PhotoTileProps) {
  const [priority, setPriority] = useState<'high' | 'low'>();
  const isRequested = priority !== undefined;
  const { attempt, imageRef, onError, onLoad, status } = usePhotoLoad(isRequested, true);

  useEffect(() => {
    const image = imageRef.current;
    if (!image || isRequested || !canPrefetch) return;
    return whenNear(image, (entry) => setPriority(entry && isOnScreen(entry) ? 'high' : 'low'), {
      rootMargin: PREFETCH_MARGIN,
    });
  }, [canPrefetch, imageRef, isRequested]);

  // Observers can miss tiles that move in with their column.
  if (isVisible && priority !== 'high') setPriority('high');
  else if (canPrefetch && isNearby && !isRequested) setPriority('low');

  return (
    <button
      aria-label={`Open ${photo.alt}`}
      className="gallery-photo-shell"
      onClick={(event) => onOpen(photo, event.currentTarget)}
      onFocus={warmLoadingIndicator}
      onPointerEnter={warmLoadingIndicator}
      style={{
        '--tile-delay': `${Math.min(index, LAST_STAGGERED_TILE) * STAGGER_MS}ms`,
        height,
        left: 0,
        top,
        width,
      } as CSSProperties}
      type="button"
    >
      <span className={`gallery-photo-motion is-${isRequested ? status : 'idle'}`}>
        <span className="gallery-photo-skeleton" aria-hidden="true" />
        <img
          key={attempt}
          ref={imageRef}
          onLoad={onLoad}
          onError={onError}
          alt={photo.alt}
          className="gallery-photo-image"
          decoding="async"
          fetchPriority={priority}
          height={photo.thumbHeight}
          loading={LOADING}
          src={isRequested ? photo.thumbSrc : undefined}
          width={photo.thumbWidth}
        />
      </span>
    </button>
  );
});
