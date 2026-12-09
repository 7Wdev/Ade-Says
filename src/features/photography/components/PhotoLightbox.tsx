import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type SyntheticEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { usePortalTarget } from '../../../lib/client/usePortalTarget';
import type { PhotoAsset } from '../../../types/photography';

const LIGHTBOX_EXIT_MS = 280;

type LightboxStageStyle = CSSProperties & Record<`--${string}`, string | number>;

interface PhotoLightboxProps {
  readonly photo: PhotoAsset | null;
  readonly onClose: () => void;
}

/** Displays a full-resolution photo in an SSR-safe, focus-trapped portal. */
function PhotoLightbox({ photo, onClose }: PhotoLightboxProps) {
  const portalTarget = usePortalTarget();
  const [closing, setClosing] = useState(false);
  const [displayedPhoto, setDisplayedPhoto] = useState(photo);
  const [loadedPhotoId, setLoadedPhotoId] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);
  const currentPhoto = photo ?? displayedPhoto;
  const currentPhotoId = currentPhoto?.id ?? null;

  useEffect(() => {
    if (currentPhotoId !== null) {
      void import('@m3e/web/loading-indicator').catch(() => {
        // The preview and loading surface remain available if the indicator module fails.
      });
    }
  }, [currentPhotoId]);

  if (photo && photo !== displayedPhoto) {
    setDisplayedPhoto(photo);
  }

  if (photo && closing) {
    setClosing(false);
  }

  if (!photo && displayedPhoto && !closing) {
    setClosing(true);
  }

  if (currentPhoto && loadedPhotoId && loadedPhotoId !== currentPhoto.id) {
    setLoadedPhotoId(null);
  }

  useEffect(() => {
    if (!closing || photo || !displayedPhoto) {
      return undefined;
    }

    const timer = window.setTimeout(() => {
      setDisplayedPhoto(null);
      setClosing(false);
      setLoadedPhotoId(null);
    }, LIGHTBOX_EXIT_MS);

    return () => window.clearTimeout(timer);
  }, [closing, displayedPhoto, photo]);

  const loaded = currentPhoto ? loadedPhotoId === currentPhoto.id : false;

  useLayoutEffect(() => {
    if (!currentPhoto) {
      return undefined;
    }

    const lockedScrollY = window.scrollY;
    let scrollFrame = 0;

    const syncScrollbarGutter = () => {
      const scrollbarWidth = Math.max(0, window.innerWidth - document.documentElement.clientWidth);
      document.documentElement.style.setProperty('--viewer-scrollbar-width', `${scrollbarWidth}px`);
    };

    const preventScroll = (event: Event) => {
      event.preventDefault();
    };

    const keepScrollLocked = () => {
      if (window.scrollY === lockedScrollY || scrollFrame) {
        return;
      }

      scrollFrame = window.requestAnimationFrame(() => {
        scrollFrame = 0;
        window.scrollTo(0, lockedScrollY);
      });
    };

    syncScrollbarGutter();
    document.body.classList.add('photo-viewer-open');
    window.addEventListener('resize', syncScrollbarGutter);
    window.addEventListener('wheel', preventScroll, { passive: false });
    window.addEventListener('touchmove', preventScroll, { passive: false });
    window.addEventListener('scroll', keepScrollLocked, { passive: true });

    return () => {
      document.body.classList.remove('photo-viewer-open');
      document.documentElement.style.removeProperty('--viewer-scrollbar-width');
      window.removeEventListener('resize', syncScrollbarGutter);
      window.removeEventListener('wheel', preventScroll);
      window.removeEventListener('touchmove', preventScroll);
      window.removeEventListener('scroll', keepScrollLocked);

      if (scrollFrame) {
        window.cancelAnimationFrame(scrollFrame);
      }

      if (window.scrollY !== lockedScrollY) {
        window.scrollTo(0, lockedScrollY);
      }
    };
  }, [currentPhoto]);

  useEffect(() => {
    if (!currentPhoto) {
      return undefined;
    }

    previouslyFocusedRef.current = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
    const focusFrame = window.requestAnimationFrame(() => {
      const panel = panelRef.current;
      const focusTarget = panel
        ?.querySelector<HTMLElement>('m3e-icon-button, button, a[href], [tabindex]:not([tabindex="-1"])');

      focusTarget?.focus({ preventScroll: true });
      if (panel && !panel.contains(document.activeElement)) panel.focus({ preventScroll: true });
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key !== 'Tab' || !panelRef.current) {
        return;
      }

      const focusable = Array.from(panelRef.current.querySelectorAll<HTMLElement>(
        'a[href], button, m3e-button, m3e-icon-button, [tabindex]:not([tabindex="-1"])',
      )).filter((element) => !element.hasAttribute('disabled'));
      const first = focusable[0];
      const last = focusable.at(-1);

      const activeElement = document.activeElement;
      if (!first || !last) {
        event.preventDefault();
        panelRef.current.focus({ preventScroll: true });
      } else if (activeElement === panelRef.current || !panelRef.current.contains(activeElement)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus({ preventScroll: true });
      } else if (event.shiftKey && activeElement === first) {
        event.preventDefault();
        last.focus({ preventScroll: true });
      } else if (!event.shiftKey && activeElement === last) {
        event.preventDefault();
        first.focus({ preventScroll: true });
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.cancelAnimationFrame(focusFrame);
      document.removeEventListener('keydown', handleKeyDown);
      previouslyFocusedRef.current?.focus({ preventScroll: true });
    };
  }, [currentPhoto, onClose]);

  const handleMouseDown = useCallback((event: ReactMouseEvent) => {
    if (event.target === event.currentTarget) {
      onClose();
    }
  }, [onClose]);

  const handleImageLoaded = useCallback((event: SyntheticEvent<HTMLImageElement>) => {
    const image = event.currentTarget;
    const loadedId = image.dataset.photoId;

    if (!loadedId) {
      return;
    }

    const revealImage = () => {
      if (currentPhotoId === loadedId) {
        window.requestAnimationFrame(() => setLoadedPhotoId(loadedId));
      }
    };

    if (typeof image.decode === 'function') {
      void image.decode().then(revealImage, revealImage);
      return;
    }

    revealImage();
  }, [currentPhotoId]);

  const stageStyle = useMemo<LightboxStageStyle | undefined>(() => (
    currentPhoto
      ? { '--photo-aspect': currentPhoto.width / currentPhoto.height }
      : undefined
  ), [currentPhoto]);

  if (!currentPhoto || !portalTarget) {
    return null;
  }

  return createPortal(
    <div
      aria-label={currentPhoto.alt}
      aria-modal="true"
      className={`photo-lightbox${closing ? ' is-closing' : ''}`}
      onMouseDown={handleMouseDown}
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

        <figure className={`photo-lightbox-stage${loaded ? ' is-loaded' : ''}`} style={stageStyle}>
          <img
            alt=""
            aria-hidden="true"
            className="photo-lightbox-preview"
            decoding="async"
            height={currentPhoto.thumbHeight}
            src={currentPhoto.thumbSrc}
            width={currentPhoto.thumbWidth}
          />
          <span className={`photo-lightbox-loader${loaded ? ' is-hidden' : ''}`} aria-hidden="true">
            <m3e-loading-indicator aria-label="Loading full resolution photo" variant="contained" />
          </span>
          <img
            alt={currentPhoto.alt}
            className={`photo-lightbox-image${loaded ? ' is-loaded' : ''}`}
            data-photo-id={currentPhoto.id}
            decoding="async"
            fetchPriority="high"
            height={currentPhoto.height}
            loading="eager"
            onError={handleImageLoaded}
            onLoad={handleImageLoaded}
            src={currentPhoto.originalSrc}
            width={currentPhoto.width}
          />
        </figure>
      </div>
    </div>,
    portalTarget,
  );
}

export default memo(PhotoLightbox);
