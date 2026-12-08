export interface BilingualContent {
  ar: string;
  en: string;
}

/** Splits the preserved `===AR===` authoring delimiter into language variants. */
export function parseBilingualContent(content: string): BilingualContent {
  const [english = '', ...arabicParts] = content.split('===AR===');

  return {
    ar: arabicParts.join('===AR===').trim(),
    en: english.trim(),
  };
}
