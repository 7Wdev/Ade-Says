import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { NarrationTrack } from '@/types/narration';
import { useNarrationCues } from './useNarrationCues';
import { useSeekBar } from './useSeekBar';

const TIME_UPDATE_MS = 140;

interface NarrationPlayerOptions {
  readonly isExpanded: boolean;
  readonly onPlayingChange: (playing: boolean) => void;
  readonly track: NarrationTrack;
}

export function useNarrationPlayer({ isExpanded, onPlayingChange, track }: NarrationPlayerOptions) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [hasFailed, setHasFailed] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  // Keep the source after collapsing, so the position survives.
  const [hasOpened, setHasOpened] = useState(isExpanded);
  if (isExpanded && !hasOpened) setHasOpened(true);
  const highlightWordAt = useNarrationCues(hasOpened ? track.transcriptSrc : undefined, audioRef);

  const showTime = (seconds: number) => {
    setCurrentTime(seconds);
    highlightWordAt(seconds);
  };

  const startPlayback = async () => {
    try {
      setHasFailed(false);
      await audioRef.current?.play();
    } catch {
      setIsPlaying(false);
      setHasFailed(true);
    }
  };

  const seekBar = useSeekBar({ audioRef, duration, onTime: showTime, startPlayback });

  const syncTime = () => {
    const audio = audioRef.current;
    if (audio && !seekBar.isSeeking()) showTime(audio.currentTime);
  };

  const togglePlayback = () => {
    if (audioRef.current?.paused) seekBar.play();
    else audioRef.current?.pause();
  };

  const readDuration = () => {
    const seconds = audioRef.current?.duration ?? 0;
    if (Number.isFinite(seconds) && seconds > 0) setDuration(seconds);
  };

  useEffect(() => {
    onPlayingChange(isPlaying);
    return () => onPlayingChange(false);
  }, [isPlaying, onPlayingChange]);

  const readPlayingTime = useEffectEvent(() => (
    seekBar.isSeeking() ? undefined : audioRef.current?.currentTime
  ));

  useEffect(() => {
    if (!isPlaying) return;

    let lastUpdate = 0;
    const follow = (now: number) => {
      const seconds = readPlayingTime();
      if (seconds !== undefined) {
        highlightWordAt(seconds);
        if (now - lastUpdate > TIME_UPDATE_MS) {
          setCurrentTime(seconds);
          lastUpdate = now;
        }
      }
      frame = window.requestAnimationFrame(follow);
    };
    let frame = window.requestAnimationFrame(follow);
    return () => window.cancelAnimationFrame(frame);
  }, [highlightWordAt, isPlaying]);

  return {
    audioProps: {
      onCanPlay: readDuration,
      onDurationChange: readDuration,
      onEnded: () => {
        if (audioRef.current) audioRef.current.currentTime = 0;
        setIsPlaying(false);
        setCurrentTime(0);
        highlightWordAt(-1);
      },
      onLoadedMetadata: readDuration,
      onPause: () => {
        syncTime();
        setIsPlaying(false);
      },
      onPlay: () => {
        syncTime();
        setIsPlaying(true);
      },
      onSeeked: seekBar.settle,
      onTimeUpdate: syncTime,
      ref: audioRef,
      src: hasOpened ? track.src : undefined,
    },
    currentTime,
    duration,
    hasFailed,
    isPlaying,
    seekBar,
    togglePlayback,
  };
}
