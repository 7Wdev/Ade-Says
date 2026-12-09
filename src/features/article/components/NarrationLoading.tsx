import type { NarrationLang } from '../../../types/narration';

/** Displays while the narration controls are being downloaded. */
export function NarrationLoading({ lang, onClose }: { lang: NarrationLang; onClose: () => void }) {
  const label = lang === 'ar' ? 'جارٍ تحميل الصوت' : 'Loading narration';
  return (
    <div className="floating-audio-main" lang={lang}>
      <m3e-loading-indicator aria-hidden="true" variant="contained" />
      <strong className="audio-copy" role="status">{label}</strong>
      <m3e-icon-button
        aria-label="Collapse narration player"
        className="audio-close-button"
        onClick={onClose}
        size="extra-small"
        type="button"
        variant="tonal"
      >
        <m3e-icon aria-hidden="true" filled name="close" variant="rounded" />
      </m3e-icon-button>
    </div>
  );
}
