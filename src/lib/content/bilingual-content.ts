export interface BilingualContent {
  ar: string;
  en: string;
}

/** Splits a post into its languages at `===AR===`. */
export function parseBilingualContent(content: string): BilingualContent {
  const [english = '', ...arabicParts] = content.split('===AR===');

  return {
    ar: arabicParts.join('===AR===').trim(),
    en: english.trim(),
  };
}
