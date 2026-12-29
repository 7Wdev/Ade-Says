import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
} from 'react';

const RESUME_DELAY_MS = 80;
const SEEK_TIMEOUT_MS = 120;
const KEYBOARD_STEP_S = 1;
const END_MARGIN_S = 0.05;

interface SeekBarOptions {
  readonly audioRef: RefObject<HTMLAudioElement | null>;
  readonly duration: number;
  readonly onTime: (seconds: number) => void;
  readonly startPlayback: () => void;
}

/** Seeking by drag and keyboard. Playback rests during a drag and continues after it. */
export function useSeekBar({ audioRef, duration, onTime, startPlayback }: SeekBarOptions) {
  const barRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const resumeTimer = useRef(0);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const seek = useRef({ isPending: false, isScrubbing: false, previewTime: 0, resume: false, target: 0, wasPlaying: false });

  useEffect(() => () => window.clearTimeout(resumeTimer.current), []);

  const clamp = (seconds: number) => {
    const limit = duration || audioRef.current?.duration || Infinity;
    return Math.min(Math.max(0, seconds || 0), limit);
  };

  const getPointerTime = (clientX: number) => {
    const rect = barRef.current?.getBoundingClientRect();
    return rect?.width ? clamp(((clientX - rect.left) / rect.width) * duration) : 0;
  };

  const preview = (seconds: number) => {
    seek.current.previewTime = seconds;
    onTime(seconds);
  };

  const seekTo = (seconds: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    // WebKit fires `ended` right away when seeking to the very end.
    const end = audio.duration > 0 ? Math.max(0, audio.duration - END_MARGIN_S) : Infinity;
    const target = Math.min(clamp(seconds), end);
    preview(target);
    Object.assign(seek.current, { isPending: true, target });
    audio.currentTime = target;
  };

  const play = () => {
    if (audioRef.current?.seeking || seek.current.isPending) seek.current.resume = true;
    else startPlayback();
  };

  const settle = () => {
    const audio = audioRef.current;
    if (!audio) return;
    const { resume, target } = seek.current;
    Object.assign(seek.current, { isPending: false, resume: false });
    onTime(Math.abs(audio.currentTime - target) < 0.25 ? target : audio.currentTime);
    window.clearTimeout(resumeTimer.current);
    if (resume) resumeTimer.current = window.setTimeout(play, RESUME_DELAY_MS);
  };

  const startScrubbing = (event: PointerEvent<HTMLDivElement>) => {
    const audio = audioRef.current;
    event.preventDefault();
    window.clearTimeout(resumeTimer.current);
    Object.assign(seek.current, { isPending: false, isScrubbing: true, resume: false, wasPlaying: audio?.paused === false });
    setIsScrubbing(true);
    event.currentTarget.setPointerCapture(event.pointerId);
    inputRef.current?.focus({ preventScroll: true });
    audio?.pause();
    preview(getPointerTime(event.clientX));
  };

  const scrub = (event: PointerEvent<HTMLDivElement>) => {
    if (!seek.current.isScrubbing) return;
    event.preventDefault();
    preview(getPointerTime(event.clientX));
  };

  const stopScrubbing = (event: PointerEvent<HTMLDivElement>) => {
    const { isScrubbing: wasScrubbing, previewTime, wasPlaying } = seek.current;
    if (!wasScrubbing) return;
    event.preventDefault();
    Object.assign(seek.current, { isScrubbing: false, resume: wasPlaying });
    setIsScrubbing(false);
    seekTo(event.type === 'pointerup' ? getPointerTime(event.clientX) : previewTime);

    // Some browsers skip `seeked` when the position did not change.
    window.clearTimeout(resumeTimer.current);
    resumeTimer.current = window.setTimeout(() => {
      if (!audioRef.current?.seeking) settle();
    }, SEEK_TIMEOUT_MS);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!duration || event.altKey || event.ctrlKey || event.metaKey) return;
    const position = event.currentTarget.valueAsNumber;
    const targets: Record<string, number> = {
      ArrowDown: position - KEYBOARD_STEP_S,
      ArrowLeft: position - KEYBOARD_STEP_S,
      ArrowRight: position + KEYBOARD_STEP_S,
      ArrowUp: position + KEYBOARD_STEP_S,
      End: duration,
      Home: 0,
      PageDown: position - duration / 10,
      PageUp: position + duration / 10,
    };
    if (!(event.key in targets)) return;
    event.preventDefault();
    seekTo(targets[event.key]);
  };

  return {
    barProps: {
      onLostPointerCapture: stopScrubbing,
      onPointerCancel: stopScrubbing,
      onPointerDown: startScrubbing,
      onPointerMove: scrub,
      onPointerUp: stopScrubbing,
      ref: barRef,
    },
    inputProps: {
      onChange: (event: ChangeEvent<HTMLInputElement>) => seekTo(event.currentTarget.valueAsNumber),
      onKeyDown: handleKeyDown,
      ref: inputRef,
    },
    isScrubbing,
    /** While seeking, the audio element reports outdated times. */
    isSeeking: () => seek.current.isPending || seek.current.isScrubbing,
    play,
    settle,
  };
}
