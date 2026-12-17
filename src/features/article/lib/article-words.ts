const textTokenPattern = /[\p{L}\p{M}\p{N}]+(?:['-][\p{L}\p{M}\p{N}]+)*|\s+|[^\s]/gu;
const wordPattern = /[\p{L}\p{N}]/u;

/** Keep punctuation and whitespace in the output without assigning them bookmark indices. */
export function splitArticleTextTokens(text: string) {
  return text.match(textTokenPattern) ?? [text];
}

export function isArticleWordToken(token: string) {
  return wordPattern.test(token);
}
