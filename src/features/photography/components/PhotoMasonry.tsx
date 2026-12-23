import {
  memo,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
} from 'react';
import type { PhotoAsset } from '../../../types/photography';
import {
  buildMasonryLayout,
  getColumnDurationMs,
  getMotionDelay,
  getVirtualColumnItems,
  getVisibleCanvasRange,
  type MasonryColumn,
  type MasonryItem,
  type VirtualMasonryItem,
} from '../lib/gallery-layout';
import { observeGalleryThumbnail } from '../lib/gallery-thumbnail-loading';
import { useOpeningThumbnailsSettled } from '../hooks/useOpeningThumbnails';
import { usePhotoLoad } from '../hooks/usePhotoLoad';
import { warmLightboxIndicator } from './PhotoLightbox';
import {
  useColumnMotionFreeze,
  useElementMetrics,
  useMotionTimeline,
  useReducedMotionPreference,
  useWindowMetrics,
} from '../hooks/useGalleryMotion';

const VIRTUAL_OVERSCAN_MIN = 1600;
const VIRTUAL_OVERSCAN_VIEWPORT_MULTIPLIER = 1.35;
const SCROLL_THRESHOLD = VIRTUAL_OVERSCAN_MIN / 4;

type GalleryTileStyle = CSSProperties & Record<`--${string}`, string | number>;
type GalleryColumnStyle = CSSProperties & Record<`--${string}`, string | number>;
type OpenPhoto = (photo: PhotoAsset, tile: HTMLButtonElement) => void;

const GallerySkeleton = memo(function GallerySkeleton() {
  return (
    <div className="gallery-skeleton-grid" aria-hidden="true">
      {Array.from({ length: 10 }, (_, index) => (
        <span
          className="gallery-skeleton-tile"
          key={index}
          style={{ height: index % 3 === 0 ? 300 : index % 3 === 1 ? 220 : 260 }}
        />
      ))}
    </div>
  );
});

interface PhotoTileProps {
  /** Photos beyond the viewport wait for the ones the visitor sees first. */
  readonly loadNearby: boolean;
  /** The tile is close enough to appear before the next measurement. */
  readonly nearby: boolean;
  /** The tile was on screen at the last measurement. */
  readonly visible: boolean;
  readonly item: MasonryItem;
  readonly onOpenPhoto: OpenPhoto;
  readonly top: number;
}

const PhotoTile = memo(function PhotoTile({
  loadNearby,
  nearby,
  visible,
  item,
  onOpenPhoto,
  top,
}: PhotoTileProps) {
  const [requestPriority, setRequestPriority] = useState<'high' | 'low' | null>(null);
  // Tiles mount after the client measures the frame. Older browsers use native lazy loading.
  const nativeLoading = typeof IntersectionObserver === 'undefined';
  const requested = nativeLoading || requestPriority !== null;
  const { attempt, status, imageRef, onLoad, onError } = usePhotoLoad(requested, true);
  useEffect(() => {
    const image = imageRef.current;
    if (!image || requested || !loadNearby) return;

    return observeGalleryThumbnail(image, (visible) => setRequestPriority(visible ? 'high' : 'low'));
  }, [imageRef, loadNearby, requested]);

  // A transformed column can enter the viewport without an observer notification.
  if (visible && requestPriority !== 'high') setRequestPriority('high');
  else if (loadNearby && nearby && requestPriority === null) setRequestPriority('low');
  const style = useMemo<GalleryTileStyle>(() => ({
    top,
    left: 0,
    width: item.width,
    height: item.height,
    '--tile-delay': `${Math.min(item.index, 12) * 36}ms`,
  }), [item.height, item.index, item.width, top]);

  return (
    <button
      aria-label={`Open ${item.photo.alt}`}
      className="gallery-photo-shell"
      onClick={(event) => onOpenPhoto(item.photo, event.currentTarget)}
      onFocus={warmLightboxIndicator}
      onPointerEnter={warmLightboxIndicator}
      style={style}
      type="button"
    >
      <span className={`gallery-photo-motion is-${requested ? status : 'idle'}`}>
        <span className="gallery-photo-skeleton" aria-hidden="true" />
        <img
          key={attempt}
          ref={imageRef}
          onLoad={onLoad}
          onError={onError}
          alt={item.photo.alt}
          className="gallery-photo-image"
          decoding="async"
          fetchPriority={requestPriority ?? undefined}
          height={item.photo.thumbHeight}
          loading={nativeLoading ? 'lazy' : 'eager'}
          src={requested ? item.photo.thumbSrc : undefined}
          width={item.photo.thumbWidth}
        />
      </span>
    </button>
  );
});

interface PhotoColumnProps {
  readonly loadNearby: boolean;
  readonly canvasHeight: number;
  readonly viewportTop: number;
  readonly viewportBottom: number;
  readonly column: MasonryColumn;
  readonly durationMs: number;
  readonly motionTime: number;
  readonly onOpenPhoto: OpenPhoto;
  readonly virtualItems: readonly VirtualMasonryItem[];
}

const PhotoColumn = memo(function PhotoColumn({
  loadNearby,
  canvasHeight,
  viewportTop,
  viewportBottom,
  column,
  durationMs,
  motionTime,
  onOpenPhoto,
  virtualItems,
}: PhotoColumnProps) {
  const cycleHeight = Math.max(column.height, 1);
  const visibleRange = getVisibleCanvasRange(viewportTop, viewportBottom, canvasHeight);
  const [motionDelay] = useState(() => getMotionDelay(motionTime, column.index, durationMs));
  const columnStyle = useMemo<GalleryColumnStyle>(() => ({
    left: column.left,
    width: column.width,
  }), [column.left, column.width]);
  const trackStyle = useMemo<GalleryColumnStyle>(() => ({
    '--column-cycle': `${cycleHeight}px`,
    '--column-cycle-negative': `-${cycleHeight}px`,
    '--column-duration': `${durationMs}ms`,
    '--motion-delay': `${motionDelay}ms`,
  }), [cycleHeight, durationMs, motionDelay]);

  return (
    <div className="gallery-column" style={columnStyle}>
      <div className={`gallery-column-track gallery-motion-${column.direction}`} style={trackStyle}>
        {virtualItems.map(({ item, key, projectedTop, top }) => {
          const projectedBottom = projectedTop + item.height;
          return (
            <PhotoTile
              loadNearby={loadNearby}
              nearby={projectedTop < viewportBottom + SCROLL_THRESHOLD
                && projectedBottom > viewportTop - SCROLL_THRESHOLD}
              visible={projectedTop < visibleRange.bottom && projectedBottom > visibleRange.top}
              item={item}
              key={`${key}-${Math.round(column.height)}-${Math.round(column.width)}`}
              onOpenPhoto={onOpenPhoto}
              top={top}
            />
          );
        })}
      </div>
    </div>
  );
});

interface PhotoMasonryProps {
  readonly photos: readonly PhotoAsset[];
  readonly onOpenPhoto: OpenPhoto;
}

/** Renders the continuously moving, viewport-virtualized photo grid. */
function PhotoMasonry({ photos, onOpenPhoto }: PhotoMasonryProps) {
  const [containerRef, containerMetrics] = useElementMetrics<HTMLDivElement>();
  const loadNearby = useOpeningThumbnailsSettled(containerRef, containerMetrics.width > 0);
  const { scrollY, viewportHeight } = useWindowMetrics(SCROLL_THRESHOLD);
  const scrollMotionFrozen = useColumnMotionFreeze();
  const reducedMotion = useReducedMotionPreference();
  const motionTime = useMotionTimeline(scrollMotionFrozen || reducedMotion);
  const layout = useMemo(
    () => buildMasonryLayout(photos, containerMetrics.width),
    [containerMetrics.width, photos],
  );
  const virtualOverscan = Math.max(
    VIRTUAL_OVERSCAN_MIN,
    viewportHeight * VIRTUAL_OVERSCAN_VIEWPORT_MULTIPLIER,
  );
  const viewportTop = scrollY - containerMetrics.pageTop;
  const viewportBottom = viewportTop + viewportHeight;
  const visibleTop = viewportTop - virtualOverscan;
  const visibleBottom = viewportBottom + virtualOverscan;
  const visibleColumns = useMemo(() => (
    layout.columns.map((column) => {
      const durationMs = getColumnDurationMs(column.height);

      return {
        column,
        durationMs,
        virtualItems: getVirtualColumnItems(
          column,
          visibleTop,
          visibleBottom,
          motionTime,
          durationMs,
        ),
      };
    })
  ), [layout.columns, motionTime, visibleBottom, visibleTop]);
  const canvasStyle = useMemo<CSSProperties>(() => ({ height: layout.height }), [layout.height]);

  return (
    <div className="photo-masonry-frame" ref={containerRef} tabIndex={-1}>
      {containerMetrics.width > 0 ? (
        <div
          className={`photo-masonry-canvas${scrollMotionFrozen ? ' is-scroll-freeze' : ''}`}
          style={canvasStyle}
        >
          {visibleColumns.map(({ column, durationMs, virtualItems }) => (
            <PhotoColumn
              loadNearby={loadNearby}
              canvasHeight={layout.height}
              viewportTop={viewportTop}
              viewportBottom={viewportBottom}
              column={column}
              durationMs={durationMs}
              key={`${column.index}-${Math.round(column.height)}-${Math.round(column.width)}`}
              motionTime={motionTime}
              onOpenPhoto={onOpenPhoto}
              virtualItems={virtualItems}
            />
          ))}
        </div>
      ) : (
        <GallerySkeleton />
      )}
    </div>
  );
}

export default memo(PhotoMasonry);
