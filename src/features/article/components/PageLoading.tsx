import '@m3e/web/loading-indicator';
import '../styles/page-loading.css';

type PageLoadingProps = {
  label?: string;
};

/** Presents the route-scoped M3E progress state used by lazy article content. */
export default function PageLoading({ label = 'Loading content' }: PageLoadingProps) {
  return (
    <div className="page-loading" role="status" aria-live="polite" aria-atomic="true">
      <m3e-loading-indicator variant="contained" aria-label={label} />
      <span>{label}</span>
    </div>
  );
}
