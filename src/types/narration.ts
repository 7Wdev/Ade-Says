export type NarrationLang = 'en' | 'ar';

export interface NarrationTrack {
  src?: string;
  transcriptSrc?: string;
}

export type NarrationTrackMap = Partial<Record<NarrationLang, NarrationTrack>>;
