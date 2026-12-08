export type NarrationLang = 'en' | 'ar';

export interface ArticleNarrationState {
  activeWordIndex: number | null;
  enabled: boolean;
}

export interface NarrationWordTiming {
  wordIndex: number;
  start: number;
}

export interface NarrationTranscriptSegment {
  text: string;
  timestamp: [number, number | null];
}

export interface NarrationTrack {
  content: string;
  label: string;
  src?: string;
  transcriptSrc?: string;
}

export type NarrationTrackMap = Partial<Record<NarrationLang, NarrationTrack>>;
