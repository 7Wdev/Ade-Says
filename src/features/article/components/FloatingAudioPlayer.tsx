import { memo } from 'react';
import '@m3e/web/progress-indicator';


import type { NarrationLang, NarrationTrackMap } from '../../../types/narration';
import { formatAudioTime } from '../lib/audio-duration';
import { useNarrationPlayer } from '../hooks/useNarrationPlayer';

export type { NarrationTrack, NarrationTrackMap } from '../../../types/narration';

type FloatingAudioPlayerProps = {
  expanded?: boolean;
  lang: NarrationLang;
  onActiveWordChange: (wordIndex: number | null) => void;
  onExpandedChange?: (expanded: boolean) => void;
  onPlayingChange?: (playing: boolean) => void;
  showLauncher?: boolean;
  tracks: NarrationTrackMap;
};

function FloatingAudioPlayer({
  expanded,
  lang,
  onActiveWordChange,
  onExpandedChange,
  onPlayingChange,
  showLauncher = true,
  tracks,
}: FloatingAudioPlayerProps) {
  const {
    activeSrc,
    activeTrack,
    audioRef,
    collapsePlayer,
    currentTime,
    effectiveDuration,
    error,
    expandPlayer,
    handleEnded,
    handlePause,
    handlePlay,
    handleSeekEnd,
    handleSeekInput,
    handleSeekKeyDown,
    handleSeekMove,
    handleSeekStart,
    handleSeeked,
    handleTimeUpdate,
    isExpanded,
    isPlaying,
    isScrubbing,
    progressControlRef,
    progressStyle,
    readAudioDuration,
    seekInputRef,
    togglePlayback,
  } = useNarrationPlayer({
    expanded,
    lang,
    onActiveWordChange,
    onExpandedChange,
    onPlayingChange,
    tracks,
  });

  if (!activeSrc) {
    return null;
  }

  return (
    <>
      <section
        aria-hidden={!isExpanded}
        aria-label="Article narration"
        className={`floating-audio-player ${isExpanded ? 'is-expanded' : 'is-collapsed'}`}
        inert={isExpanded ? undefined : true}
      >
        <audio
          onCanPlay={readAudioDuration}
          onDurationChange={readAudioDuration}
          onEnded={handleEnded}
          onLoadedData={readAudioDuration}
          onLoadedMetadata={readAudioDuration}
          onPause={handlePause}
          onPlay={handlePlay}
          onSeeked={handleSeeked}
          onTimeUpdate={handleTimeUpdate}
          preload="auto"
          ref={audioRef}
          src={activeSrc}
        />

        <div className="floating-audio-main">
          <m3e-icon-button
            aria-label={isPlaying ? 'Pause narration' : 'Play narration'}
            className="audio-play-button"
            onClick={togglePlayback}
            size="small"
            type="button"
            variant="filled"
          >
            <m3e-icon
              aria-hidden="true"
              filled
              name={isPlaying ? 'pause' : 'play_arrow'}
              variant="rounded"
            />
          </m3e-icon-button>

          <div className="audio-copy">
            <span className="audio-kicker">Listen along</span>
            <strong>{activeTrack?.label ?? 'Narration'}</strong>
          </div>

          <m3e-icon-button
            aria-label="Collapse narration player"
            className="audio-close-button"
            onClick={collapsePlayer}
            size="extra-small"
            type="button"
            variant="tonal"
          >
            <m3e-icon aria-hidden="true" filled name="close" variant="rounded" />
          </m3e-icon-button>
        </div>

        <div className="audio-progress-row">
          <span>{formatAudioTime(currentTime)}</span>
          <div
            className={`audio-progress-control${isScrubbing ? ' is-scrubbing' : ''}`}
            onLostPointerCapture={handleSeekEnd}
            onPointerCancel={handleSeekEnd}
            onPointerDown={handleSeekStart}
            onPointerMove={handleSeekMove}
            onPointerUp={handleSeekEnd}
            ref={progressControlRef}
            style={progressStyle}
          >
            <span className="sr-only">Narration position</span>
            <m3e-linear-progress-indicator
              aria-hidden="true"
              className="audio-progress-indicator"
              max={effectiveDuration || 100}
              value={effectiveDuration ? Math.min(currentTime, effectiveDuration) : 0}
              variant="wavy"
            />
            <input
              aria-label="Narration position"
              max={effectiveDuration || 0}
              min="0"
              onChange={handleSeekInput}
              onInput={handleSeekInput}
              onKeyDown={handleSeekKeyDown}
              onPointerCancel={handleSeekEnd}
              onPointerDown={handleSeekStart}
              onPointerUp={handleSeekEnd}
              ref={seekInputRef}
              step="0.01"
              type="range"
              value={effectiveDuration ? Math.min(currentTime, effectiveDuration) : 0}
            />
          </div>
          <span>{formatAudioTime(effectiveDuration)}</span>
        </div>

        {error && <p className="audio-error" role="status">{error}</p>}
      </section>

      {showLauncher && (
        <m3e-fab
          aria-label="Open narration player"
          className={`audio-fab ${isExpanded ? 'is-hidden' : 'is-visible'} ${isPlaying ? 'is-playing' : ''}`}
          onClick={expandPlayer}
          size="small"
          type="button"
          variant="primary"
        >
          <m3e-icon
            aria-hidden="true"
            filled
            name={isPlaying ? 'graphic_eq' : 'headphones'}
            variant="rounded"
          />
        </m3e-fab>
      )}
    </>
  );
}

export default memo(FloatingAudioPlayer);


