import { useCallback, useEffect, useRef, type RefObject } from 'react';
import { findNarrationTarget, getNarrationTargets, type NarrationTimeline } from '../lib/narration';

/** Playback only mutates the old and new highlight. The reader never rerenders per word. */
export function useNarrationCues(src: string, audio: RefObject<HTMLAudioElement | null>) {
  const timeline = useRef<NarrationTimeline | null>(null);
  const targets = useRef<HTMLElement[]>([]);
  const current = useRef<HTMLElement | null>(null);
  const update = useCallback((seconds: number) => {
    const data = timeline.current;
    const index = data ? findNarrationTarget(data.cues, seconds) : -1;
    const next = targets.current[index] ?? null;
    if (current.current === next) return;
    current.current?.classList.remove('narration-word-active');
    next?.classList.add('narration-word-active');
    current.current = next;
  }, []);

  useEffect(() => {
    const reader = document.querySelector<HTMLElement>('#article-page-content .virtual-article');
    if (!src || !reader) return;
    const controller = new AbortController();
    let frame = 0;

    // A jump to a deferred chapter must wait for math and code to finish mounting.
    const collect = () => {
      const data = timeline.current;
      if (!data) return;
      const nodes = getNarrationTargets(reader);
      if (nodes.length !== data.count) return;
      targets.current = nodes;
      observer.disconnect();
      update(audio.current?.currentTime ?? 0);
    };
    const observer = new MutationObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(collect);
    });
    void fetch(src, { signal: controller.signal })
      .then(response => response.ok ? response.json() : null)
      .then((data: NarrationTimeline | null) => {
        if (controller.signal.aborted || !data || !Array.isArray(data.cues)) return;
        timeline.current = data;
        observer.observe(reader, { childList: true, subtree: true });
        collect();
      })
      .catch(() => { /* Audio remains playable if the timing file is unavailable. */ });
    return () => {
      controller.abort();
      observer.disconnect();
      cancelAnimationFrame(frame);
      timeline.current = null;
      targets.current = [];
      update(-1);
    };
  }, [audio, src, update]);
  return update;
}
