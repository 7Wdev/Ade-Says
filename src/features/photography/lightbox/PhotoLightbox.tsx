import { memo, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { usePortalTarget } from '@/lib/client/usePortalTarget';
import type { PhotoAsset } from '@/types/photography';
import { warmLoadingIndicator } from './loading-indicator';
import { PhotoLightboxStage } from './PhotoLightboxStage';
import { useModalFocus } from './useModalFocus';
import { useScrollLock } from './useScrollLock';

const EXIT_MS = 280;

interface PhotoLightboxProps {
  readonly onClose: () => void;
  readonly onRestoreFocus: () => void;
  readonly photo: PhotoAsset | null;
}

function PhotoLightbox({ onClose, onRestoreFocus, photo }: PhotoLightboxProps) {
  const portalTarget = usePortalTarget();
  const panelRef = useRef<HTMLDivElement>(null);
  // The last photo stays during the exit animation.
  const [shownPhoto, setShownPhoto] = useState(photo);
  if (photo && photo !== shownPhoto) setShownPhoto(photo);
  const isShown = shownPhoto !== null;
  const isClosing = isShown && !photo;

  useScrollLock(isShown);
  useModalFocus(panelRef, isShown, { onClose, onRestoreFocus });

  useEffect(() => {
    if (isShown) warmLoadingIndicator();
  }, [isShown]);

  useEffect(() => {
    if (!isClosing) return;
    const timer = window.setTimeout(() => setShownPhoto(null), EXIT_MS);
    return () => window.clearTimeout(timer);
  }, [isClosing]);

  if (!shownPhoto || !portalTarget) return null;

  return createPortal(
    <div
      aria-label={shownPhoto.alt}
      aria-modal="true"
      className={`photo-lightbox${isClosing ? ' is-closing' : ''}`}
      onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}
      role="dialog"
    >
      <div className="photo-lightbox-panel" ref={panelRef} tabIndex={-1}>
        <m3e-icon-button
          aria-label="Close photo"
          className="photo-lightbox-close"
          onClick={onClose}
          size="small"
          type="button"
          variant="filled"
        >
          <m3e-icon filled name="close" variant="rounded" />
        </m3e-icon-button>

        <PhotoLightboxStage key={shownPhoto.id} photo={shownPhoto} />
      </div>
    </div>,
    portalTarget,
  );
}

export default memo(PhotoLightbox);
