const TILE_HEIGHTS = [300, 220, 260, 300, 220, 260, 300, 220, 260, 300];

export function GallerySkeleton() {
  return (
    <div className="gallery-skeleton-grid" aria-hidden="true">
      {TILE_HEIGHTS.map((height, index) => <span className="gallery-skeleton-tile" key={index} style={{ height }} />)}
    </div>
  );
}
