import { useEffect, useState, type CSSProperties } from 'react';
import type { PhotoAsset } from '@/types/photography';
import { usePhotoLoad } from '../usePhotoLoad';

const PREVIEW_DELAY_MS = 1800;
const INDICATOR_EXIT_MS = 300;

/** Shows the thumbnail when the original takes too long. */
export function PhotoLightboxStage({ photo }: { readonly photo: PhotoAsset }) {
  const { imageRef, onError, onLoad, status } = usePhotoLoad(true);
  const [isSlow, setIsSlow] = useState(false);
  const [hasPreviewFailed, setHasPreviewFailed] = useState(false);
  const [showIndicator, setShowIndicator] = useState(true);
  const isLoaded = status === 'loaded';
  const isWaiting = status === 'pending' && !isSlow;

  useEffect(() => {
    if (isWaiting) return;
    const timer = window.setTimeout(() => setShowIndicator(false), INDICATOR_EXIT_MS);
    return () => window.clearTimeout(timer);
  }, [isWaiting]);

  useEffect(() => {
    if (status !== 'pending') return;
    const timer = window.setTimeout(() => setIsSlow(true), PREVIEW_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [status]);

  let state = 'is-preview';
  if (isLoaded) state = 'is-loaded';
  else if (isWaiting) state = '';

  return (
    <figure
      className={`photo-lightbox-stage ${state}`}
      style={{ '--photo-aspect': photo.width / photo.height } as CSSProperties}
    >
      <img
        alt=""
        aria-hidden="true"
        className="photo-lightbox-preview"
        decoding="async"
        height={photo.thumbHeight}
        onError={() => setHasPreviewFailed(true)}
        src={photo.thumbSrc}
        width={photo.thumbWidth}
      />
      <span className={`photo-lightbox-loader${isWaiting ? '' : ' is-hidden'}`} aria-hidden="true">
        {showIndicator && <m3e-loading-indicator aria-label="Loading full resolution photo" variant="contained" />}
      </span>
      <img
        ref={imageRef}
        onLoad={onLoad}
        onError={onError}
        alt={photo.alt}
        className={`photo-lightbox-image${isLoaded ? ' is-loaded' : ''}`}
        data-photo-id={photo.id}
        decoding="async"
        fetchPriority="high"
        height={photo.height}
        loading="eager"
        src={photo.originalSrc}
        width={photo.width}
      />
      {hasPreviewFailed && status === 'failed' && <figcaption>Photo unavailable</figcaption>}
    </figure>
  );
}
