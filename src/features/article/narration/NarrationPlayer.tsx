import '@m3e/web/icon-button';
import '@m3e/web/progress-indicator';
import { memo, type CSSProperties } from 'react';
import type { ArticleLang } from '@/types/content';
import type { NarrationTrack } from '@/types/narration';
import { ARTICLE_LABELS } from '../article-labels';
import { ARTICLE_LANGUAGES } from '../article-languages';
import { CloseButton } from './CloseButton';
import { useNarrationPlayer } from './useNarrationPlayer';

function formatTime(seconds: number) {
  const total = Math.floor(seconds);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

interface NarrationPlayerProps {
  readonly isExpanded: boolean;
  readonly lang: ArticleLang;
  readonly onClose: () => void;
  readonly onPlayingChange: (playing: boolean) => void;
  readonly track: NarrationTrack;
}

function NarrationPlayer({ isExpanded, lang, onClose, onPlayingChange, track }: NarrationPlayerProps) {
  const {
    audioProps,
    currentTime,
    duration,
    hasFailed,
    isPlaying,
    seekBar,
    togglePlayback,
  } = useNarrationPlayer({ isExpanded, onPlayingChange, track });
  const labels = ARTICLE_LABELS[lang].narration;
  const position = Math.min(currentTime, duration);
  const progress = duration ? (position / duration) * 100 : 0;

  return (
    <>
      <audio {...audioProps} preload="metadata" />

      <div className="floating-audio-main" dir={ARTICLE_LANGUAGES[lang].dir}>
        <m3e-icon-button
          aria-label={isPlaying ? labels.pause : labels.play}
          className="audio-play-button"
          onClick={togglePlayback}
          size="small"
          type="button"
          variant="filled"
        >
          <m3e-icon aria-hidden="true" filled name={isPlaying ? 'pause' : 'play_arrow'} variant="rounded" />
        </m3e-icon-button>

        <div className="audio-copy">
          <span className="audio-kicker">{labels.heading}</span>
          <strong>{labels.language}</strong>
        </div>

        <CloseButton label={labels.collapse} onClick={onClose} />
      </div>

      <div className="audio-progress-row" dir="ltr">
        <span>{formatTime(currentTime)}</span>
        <div
          className={`audio-progress-control${seekBar.isScrubbing ? ' is-scrubbing' : ''}`}
          style={{ '--audio-progress': `${progress}%` } as CSSProperties}
          {...seekBar.barProps}
        >
          <span className="sr-only">{labels.position}</span>
          <m3e-linear-progress-indicator
            aria-hidden="true"
            className="audio-progress-indicator"
            max={duration || 100}
            value={position}
            variant="wavy"
          />
          <input
            aria-label={labels.position}
            max={duration}
            min="0"
            step="0.01"
            type="range"
            value={position}
            {...seekBar.inputProps}
          />
        </div>
        <span>{formatTime(duration)}</span>
      </div>

      {hasFailed && <p className="audio-error" role="status">{labels.retry}</p>}
    </>
  );
}

export default memo(NarrationPlayer);
