/** Start and end in milliseconds, followed by the rendered speech target index. */
export type NarrationCue = readonly [number, number, number];

export interface NarrationTimeline {
  count: number;
  cues: NarrationCue[];
}

/** Silence between cues intentionally clears the highlight. Seeking uses the same lookup. */
export function findNarrationTarget(cues: NarrationCue[], seconds: number) {
  const time = Math.round(seconds * 1000);
  let low = 0;
  let high = cues.length;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (cues[mid][0] <= time) low = mid + 1;
    else high = mid;
  }
  const cue = cues[low - 1];
  return cue && time < cue[1] ? cue[2] : -1;
}

/** A complete formula or inline expression receives one cue, without changing bookmark indices. */
export function getNarrationTargets(reader: HTMLElement) {
  const elements = reader.querySelectorAll<HTMLElement>(
    '.article-word, p code, li code, .article-hex-chip, .katex, .article-code-frame',
  );
  return Array.from(elements).filter(element =>
    !element.parentElement?.closest('.katex, .article-code-frame, .article-hex-chip, code'));
}
