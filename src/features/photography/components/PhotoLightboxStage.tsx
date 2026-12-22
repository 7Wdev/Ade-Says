import { useEffect, useState, type CSSProperties } from 'react';
import type { PhotoAsset } from '../../../types/photography';
import { usePhotoLoad } from '../hooks/usePhotoLoad';

const PREVIEW_DELAY_MS = 1800;

/** A slow original can replace the sharp preview at any time, without blocking on decode(). */
export function PhotoLightboxStage({ photo }: { readonly photo: PhotoAsset }) {
  const { status, imageRef, onLoad, onError } = usePhotoLoad(true);
  const [slow, setSlow] = useState(false);
  const [previewFailed, setPreviewFailed] = useState(false);
  const loaded = status === 'loaded';
  const loading = status === 'pending' && !slow;
  const [showIndicator, setShowIndicator] = useState(true);
  const style = { '--photo-aspect': photo.width / photo.height } as CSSProperties;

  useEffect(() => {
    if (loading) return;
    const timer = window.setTimeout(() => setShowIndicator(false), 300);
    return () => window.clearTimeout(timer);
  }, [loading]);

  useEffect(() => {
    if (status !== 'pending') return;
    const timer = window.setTimeout(() => setSlow(true), PREVIEW_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [status]);

  return (
    <figure className={`photo-lightbox-stage ${loaded ? 'is-loaded' : loading ? '' : 'is-preview'}`} style={style}>
      <img
        alt=""
        aria-hidden="true"
        className="photo-lightbox-preview"
        decoding="async"
        height={photo.thumbHeight}
        onError={() => setPreviewFailed(true)}
        src={photo.thumbSrc}
        width={photo.thumbWidth}
      />
      <span className={`photo-lightbox-loader${loading ? '' : ' is-hidden'}`} aria-hidden="true">
        {showIndicator && <m3e-loading-indicator aria-label="Loading full resolution photo" variant="contained" />}
      </span>
      <img
        ref={imageRef}
        onLoad={onLoad}
        onError={onError}
        alt={photo.alt}
        className={`photo-lightbox-image${loaded ? ' is-loaded' : ''}`}
        data-photo-id={photo.id}
        decoding="async"
        fetchPriority="high"
        height={photo.height}
        loading="eager"
        src={photo.originalSrc}
        width={photo.width}
      />
      {previewFailed && status === 'failed' && <figcaption>Photo unavailable</figcaption>}
    </figure>
  );
}
