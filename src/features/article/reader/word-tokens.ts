const TOKENS = /[\p{L}\p{M}\p{N}]+(?:['-][\p{L}\p{M}\p{N}]+)*|\s+|[^\s]/gu;
const WORD = /[\p{L}\p{N}]/u;

export function splitTokens(text: string) {
  return text.match(TOKENS) ?? [text];
}

/** Punctuation and spaces cannot be bookmarked. */
export function isWord(token: string) {
  return WORD.test(token);
}
