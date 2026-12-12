import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import type { PhotoAsset } from '../../../types/photography';
import {
  buildMasonryLayout,
  getColumnDurationMs,
  getMotionDelay,
  getVirtualColumnItems,
  type MasonryColumn,
  type MasonryItem,
  type VirtualMasonryItem,
} from '../lib/gallery-layout';
import { observeGalleryThumbnail } from '../lib/gallery-thumbnail-loading';
import {
  useColumnMotionFreeze,
  useElementMetrics,
  useMotionTimeline,
  useReducedMotionPreference,
  useWindowMetrics,
} from '../hooks/useGalleryMotion';

const VIRTUAL_OVERSCAN_MIN = 1600;
const VIRTUAL_OVERSCAN_VIEWPORT_MULTIPLIER = 1.35;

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
  readonly item: MasonryItem;
  readonly onOpenPhoto: OpenPhoto;
  readonly top: number;
}

const PhotoTile = memo(function PhotoTile({
  item,
  onOpenPhoto,
  top,
}: PhotoTileProps) {
  const [loaded, setLoaded] = useState(false);
  const [requestPriority, setRequestPriority] = useState<'high' | 'low' | null>(null);
  // Tiles mount after the client measures the frame. Older browsers use native lazy loading.
  const nativeLoading = typeof IntersectionObserver === 'undefined';
  const imageRef = useRef<HTMLImageElement>(null);
  const handleTileLoaded = useCallback(() => setLoaded(true), []);
  useEffect(() => {
    const image = imageRef.current;
    if (!image || nativeLoading) return;

    return observeGalleryThumbnail(image, (visible) => setRequestPriority(visible ? 'high' : 'low'));
  }, [nativeLoading]);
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
      style={style}
      type="button"
    >
      <span className={`gallery-photo-motion${loaded ? ' is-loaded' : ''}`}>
        <span className="gallery-photo-skeleton" aria-hidden="true" />
        <img
          alt={item.photo.alt}
          className="gallery-photo-image"
          decoding="async"
          fetchPriority={requestPriority ?? undefined}
          height={item.photo.thumbHeight}
          loading={nativeLoading ? 'lazy' : 'eager'}
          onError={handleTileLoaded}
          onLoad={handleTileLoaded}
          ref={imageRef}
          src={nativeLoading || requestPriority ? item.photo.thumbSrc : undefined}
          width={item.photo.thumbWidth}
        />
      </span>
    </button>
  );
});

interface PhotoColumnProps {
  readonly column: MasonryColumn;
  readonly durationMs: number;
  readonly motionTime: number;
  readonly onOpenPhoto: OpenPhoto;
  readonly virtualItems: readonly VirtualMasonryItem[];
}

const PhotoColumn = memo(function PhotoColumn({
  column,
  durationMs,
  motionTime,
  onOpenPhoto,
  virtualItems,
}: PhotoColumnProps) {
  const cycleHeight = Math.max(column.height, 1);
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
        {virtualItems.map((virtualItem) => (
          <PhotoTile
            item={virtualItem.item}
            key={`${virtualItem.key}-${Math.round(column.height)}-${Math.round(column.width)}`}
            onOpenPhoto={onOpenPhoto}
            top={virtualItem.top}
          />
        ))}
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
  const { scrollY, viewportHeight } = useWindowMetrics(VIRTUAL_OVERSCAN_MIN / 4);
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
  const visibleTop = scrollY - containerMetrics.pageTop - virtualOverscan;
  const visibleBottom = scrollY + viewportHeight - containerMetrics.pageTop + virtualOverscan;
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
