import { fontData } from 'astro/assets/fonts/runtime.js';

export type FontVariable = keyof typeof fontData;
export type SymbolsFont = '--font-core-symbols' | '--font-symbols';

/** The first file of every variant. */
export function getFontUrls(...variables: FontVariable[]) {
  return variables.flatMap((variable) => fontData[variable].flatMap(({ src }) => src[0]?.url ?? []));
}
