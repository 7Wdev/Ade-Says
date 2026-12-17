import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type SyntheticEvent,
} from 'react';
import type {
  NarrationLang,
  NarrationTrackMap,
} from '../../../types/narration';
import { useNarrationCues } from './useNarrationCues';

const SEEK_RESUME_DELAY_MS = 80;
const KEYBOARD_SEEK_STEP_SECONDS = 1;
const END_SEEK_MARGIN_SECONDS = 0.05;

interface NarrationPlayerOptions {
  expanded: boolean;
  lang: NarrationLang;
  onExpandedChange: (expanded: boolean) => void;
  onPlayingChange?: (playing: boolean) => void;
  tracks: NarrationTrackMap;
}

/** Owns narration loading, playback, transcript alignment, and seeking state. */
export function useNarrationPlayer({
  expanded: isExpanded,
  lang,
  onExpandedChange,
  onPlayingChange,
  tracks,
}: NarrationPlayerOptions) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const committedSeekTimeRef = useRef(0);
  const progressControlRef = useRef<HTMLDivElement | null>(null);
  const seekInputRef = useRef<HTMLInputElement | null>(null);
  const isSeekPendingRef = useRef(false);
  const isScrubbingRef = useRef(false);
  const lastPreviewSeekTimeRef = useRef(0);
  const pendingResumeAfterSeekRef = useRef(false);
  const resumeAfterScrubRef = useRef(false);
  const seekResumeTimerRef = useRef<number | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasOpenedPlayer, setHasOpenedPlayer] = useState(false);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [error, setError] = useState(false);
  const activeTrack = tracks[lang];
  const activeSrc = activeTrack?.src ?? '';
  if (isExpanded && !hasOpenedPlayer) setHasOpenedPlayer(true);

  // Leave the source attached after collapsing so playback and position are retained.
  const mediaSrc = hasOpenedPlayer ? activeSrc : '';
  const activeTranscriptSrc = mediaSrc ? activeTrack?.transcriptSrc ?? '' : '';
  const effectiveDuration = duration;
  const updateWordFromTime = useNarrationCues(activeTranscriptSrc, audioRef);
  const progress = effectiveDuration > 0 ? Math.min((currentTime / effectiveDuration) * 100, 100) : 0;
  const progressStyle = { '--audio-progress': `${progress}%` } as CSSProperties;
  const collapsePlayer = useCallback(() => onExpandedChange(false), [onExpandedChange]);

  const readAudioDuration = useCallback(() => {
    const audio = audioRef.current;

    if (!audio || !Number.isFinite(audio.duration) || audio.duration <= 0) {
      return;
    }

    setDuration((currentDuration) => (
      Math.abs(currentDuration - audio.duration) > 0.05 ? audio.duration : currentDuration
    ));
  }, []);

  useEffect(() => {
    onPlayingChange?.(isPlaying);
  }, [isPlaying, onPlayingChange]);

  useEffect(() => () => {
    onPlayingChange?.(false);
  }, [onPlayingChange]);

  useEffect(() => () => {
    if (seekResumeTimerRef.current !== null) {
      window.clearTimeout(seekResumeTimerRef.current);
    }
  }, []);

  const getBoundedTime = useCallback((time: number) => {
    if (!Number.isFinite(time)) {
      return 0;
    }

    const audioDuration = audioRef.current?.duration ?? 0;
    const maxTime = effectiveDuration > 0
      ? effectiveDuration
      : (Number.isFinite(audioDuration) && audioDuration > 0 ? audioDuration : duration);

    if (!Number.isFinite(maxTime) || maxTime <= 0) {
      return Math.max(0, time);
    }

    return Math.min(Math.max(0, time), maxTime);
  }, [duration, effectiveDuration]);

  const getPointerSeekTime = useCallback((clientX: number) => {
    const control = progressControlRef.current;

    if (!control || effectiveDuration <= 0) {
      return 0;
    }

    const rect = control.getBoundingClientRect();
    const ratio = rect.width > 0 ? (clientX - rect.left) / rect.width : 0;

    return getBoundedTime(ratio * effectiveDuration);
  }, [effectiveDuration, getBoundedTime]);

  const previewSeekTime = useCallback((time: number) => {
    const nextTime = getBoundedTime(time);

    lastPreviewSeekTimeRef.current = nextTime;
    setCurrentTime(nextTime);
    updateWordFromTime(nextTime);

    return nextTime;
  }, [getBoundedTime, updateWordFromTime]);

  const syncToTime = useCallback((time: number) => {
    readAudioDuration();
    setCurrentTime(time);
    updateWordFromTime(time);
  }, [readAudioDuration, updateWordFromTime]);

  const syncFromAudioTime = useCallback((force = false) => {
    const audio = audioRef.current;

    if (!audio || ((isScrubbingRef.current || isSeekPendingRef.current) && !force)) {
      return;
    }

    syncToTime(audio.currentTime);
  }, [syncToTime]);

  const playAudio = useCallback(async () => {
    const audio = audioRef.current;

    if (!audio || !activeSrc) {
      return;
    }

    if (audio.seeking || isSeekPendingRef.current) {
      pendingResumeAfterSeekRef.current = true;
      return;
    }

    try {
      setError(false);
      await audio.play();
    } catch {
      setIsPlaying(false);
      setError(true);
    }
  }, [activeSrc]);

  const togglePlayback = useCallback(() => {
    const audio = audioRef.current;

    if (!audio || !activeSrc) {
      return;
    }

    if (audio.paused) {
      void playAudio();
      return;
    }

    audio.pause();
  }, [activeSrc, playAudio]);

  const resumeAfterSeekSettles = useCallback(() => {
    const audio = audioRef.current;

    if (!audio || audio.seeking) {
      return;
    }

    if (isSeekPendingRef.current) {
      isSeekPendingRef.current = false;
      syncToTime(committedSeekTimeRef.current);
    }

    if (!pendingResumeAfterSeekRef.current) {
      return;
    }

    pendingResumeAfterSeekRef.current = false;
    seekResumeTimerRef.current = window.setTimeout(() => {
      seekResumeTimerRef.current = null;
      void playAudio();
    }, SEEK_RESUME_DELAY_MS);
  }, [playAudio, syncToTime]);

  const handleTimeUpdate = useCallback(() => {
    syncFromAudioTime();
  }, [syncFromAudioTime]);

  const commitSeekTime = useCallback((time: number) => {
    const audio = audioRef.current;
    if (!audio) {
      return;
    }

    const boundedTime = getBoundedTime(time);
    // Seeking to or beyond the media endpoint can immediately fire ended in WebKit.
    const mediaEnd = Number.isFinite(audio.duration) && audio.duration > 0
      ? Math.max(0, audio.duration - END_SEEK_MARGIN_SECONDS)
      : boundedTime;
    const nextTime = Math.min(boundedTime, mediaEnd);

    setCurrentTime(nextTime);
    updateWordFromTime(nextTime);
    lastPreviewSeekTimeRef.current = nextTime;
    isSeekPendingRef.current = true;
    committedSeekTimeRef.current = nextTime;
    audio.currentTime = nextTime;
  }, [getBoundedTime, updateWordFromTime]);

  const finishScrubbing = useCallback((time: number) => {
    const shouldResume = resumeAfterScrubRef.current;

    isScrubbingRef.current = false;
    setIsScrubbing(false);
    resumeAfterScrubRef.current = false;
    pendingResumeAfterSeekRef.current = shouldResume;
    commitSeekTime(time);

    if (seekResumeTimerRef.current !== null) {
      window.clearTimeout(seekResumeTimerRef.current);
    }

    seekResumeTimerRef.current = window.setTimeout(resumeAfterSeekSettles, 120);
  }, [commitSeekTime, resumeAfterSeekSettles]);

  const handleSeekStart = useCallback((event: PointerEvent<HTMLDivElement>) => {
    const audio = audioRef.current;
    const nextTime = getPointerSeekTime(event.clientX);

    event.preventDefault();
    isScrubbingRef.current = true;
    setIsScrubbing(true);
    isSeekPendingRef.current = false;
    pendingResumeAfterSeekRef.current = false;
    resumeAfterScrubRef.current = Boolean(audio && !audio.paused);
    event.currentTarget.setPointerCapture(event.pointerId);
    seekInputRef.current?.focus({ preventScroll: true });

    if (audio && !audio.paused) {
      audio.pause();
    }

    previewSeekTime(nextTime);
  }, [getPointerSeekTime, previewSeekTime]);

  const handleSeekMove = useCallback((event: PointerEvent<HTMLDivElement>) => {
    if (!isScrubbingRef.current) {
      return;
    }

    event.preventDefault();
    previewSeekTime(getPointerSeekTime(event.clientX));
  }, [getPointerSeekTime, previewSeekTime]);

  const handleSeekInput = useCallback((event: SyntheticEvent<HTMLInputElement>) => {
    const nextTime = Number(event.currentTarget.value);

    if (!Number.isFinite(nextTime)) {
      return;
    }

    if (event.type === 'change') {
      if (isScrubbingRef.current) {
        finishScrubbing(nextTime);
      } else {
        commitSeekTime(nextTime);
      }
      return;
    }

    if (isScrubbingRef.current) {
      previewSeekTime(nextTime);
      return;
    }

    commitSeekTime(nextTime);
  }, [commitSeekTime, finishScrubbing, previewSeekTime]);

  const handleSeekKeyDown = useCallback((event: KeyboardEvent<HTMLInputElement>) => {
    if (!effectiveDuration || event.altKey || event.ctrlKey || event.metaKey) return;

    const position = event.currentTarget.valueAsNumber;
    let nextTime: number;
    switch (event.key) {
      case 'Home': nextTime = 0; break;
      case 'End': nextTime = effectiveDuration; break;
      case 'ArrowUp':
      case 'ArrowRight': nextTime = position + KEYBOARD_SEEK_STEP_SECONDS; break;
      case 'ArrowDown':
      case 'ArrowLeft': nextTime = position - KEYBOARD_SEEK_STEP_SECONDS; break;
      case 'PageUp': nextTime = position + effectiveDuration / 10; break;
      case 'PageDown': nextTime = position - effectiveDuration / 10; break;
      default: return;
    }

    event.preventDefault();
    commitSeekTime(nextTime);
  }, [commitSeekTime, effectiveDuration]);

  const handleSeekEnd = useCallback((event: PointerEvent<HTMLDivElement>) => {
    if (!isScrubbingRef.current) {
      return;
    }

    event.preventDefault();
    finishScrubbing(event.type === 'pointerup'
      ? getPointerSeekTime(event.clientX)
      : lastPreviewSeekTimeRef.current);
  }, [finishScrubbing, getPointerSeekTime]);

  const handlePlay = useCallback(() => {
    syncFromAudioTime();
    setIsPlaying(true);
  }, [syncFromAudioTime]);

  const handlePause = useCallback(() => {
    syncFromAudioTime();
    setIsPlaying(false);
  }, [syncFromAudioTime]);

  const handleSeeked = useCallback(() => {
    const audio = audioRef.current;
    const syncTime = audio && Math.abs(audio.currentTime - committedSeekTimeRef.current) < 0.25
      ? committedSeekTimeRef.current
      : audio?.currentTime ?? committedSeekTimeRef.current;

    isSeekPendingRef.current = false;
    syncToTime(syncTime);

    if (seekResumeTimerRef.current !== null) {
      window.clearTimeout(seekResumeTimerRef.current);
      seekResumeTimerRef.current = null;
    }

    if (pendingResumeAfterSeekRef.current) {
      pendingResumeAfterSeekRef.current = false;
      seekResumeTimerRef.current = window.setTimeout(() => {
        seekResumeTimerRef.current = null;
        void playAudio();
      }, SEEK_RESUME_DELAY_MS);
    }
  }, [playAudio, syncToTime]);

  const handleEnded = useCallback(() => {
    const audio = audioRef.current;

    if (audio) {
      audio.currentTime = 0;
    }

    setIsPlaying(false);
    setCurrentTime(0);
    updateWordFromTime(-1);
  }, [updateWordFromTime]);

  useEffect(() => {
    if (!isPlaying) {
      return undefined;
    }

    let animationFrame = 0;
    let lastProgressUpdate = 0;

    const tick = () => {
      const audio = audioRef.current;

      if (audio && !isScrubbingRef.current && !isSeekPendingRef.current) {
        const now = performance.now();

        updateWordFromTime(audio.currentTime);

        if (now - lastProgressUpdate > 140) {
          setCurrentTime(audio.currentTime);
          lastProgressUpdate = now;
        }
      }

      animationFrame = window.requestAnimationFrame(tick);
    };

    animationFrame = window.requestAnimationFrame(tick);

    return () => window.cancelAnimationFrame(animationFrame);
  }, [isPlaying, updateWordFromTime]);

  return {
    activeSrc,
    audioRef,
    collapsePlayer,
    currentTime,
    effectiveDuration,
    error,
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
    isPlaying,
    isScrubbing,
    mediaSrc,
    progressControlRef,
    progressStyle,
    readAudioDuration,
    seekInputRef,
    togglePlayback,
  };
}
