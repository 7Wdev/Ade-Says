const textTokenPattern = /[\p{L}\p{M}\p{N}]+(?:['-][\p{L}\p{M}\p{N}]+)*|\s+|[^\s]/gu;
const wordPattern = /[\p{L}\p{N}]/u;

/** Only words count as bookmark positions, not punctuation or spaces. */
export function splitArticleTextTokens(text: string) {
  return text.match(textTokenPattern) ?? [text];
}

export function isArticleWordToken(token: string) {
  return wordPattern.test(token);
}
