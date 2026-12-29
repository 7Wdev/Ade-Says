import '@m3e/web/loading-indicator';

export function TikzFallback() {
  return (
    <div className="tikz-wrapper">
      <div className="tikz-loading" role="status" aria-live="polite">
        <m3e-loading-indicator variant="contained" aria-label="Loading article block" />
        <span>Loading block</span>
      </div>
    </div>
  );
}
