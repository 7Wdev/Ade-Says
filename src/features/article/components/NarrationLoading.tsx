import { NARRATION_LABELS } from '../lib/narration-labels';
import type { NarrationLang } from '../../../types/narration';

/** Displays while the narration controls are being downloaded. */
export function NarrationLoading({ lang, onClose }: { lang: NarrationLang; onClose: () => void }) {
  const labels = NARRATION_LABELS[lang];
  return (
    <div className="floating-audio-main" lang={lang} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      <m3e-loading-indicator aria-hidden="true" variant="contained" />
      <strong className="audio-copy" role="status">{labels.loading}</strong>
      <m3e-icon-button
        aria-label={labels.collapse}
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
