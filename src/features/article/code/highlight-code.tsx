import type { ReactNode } from 'react';
import { CONSTANTS, KEYWORDS } from './code-keywords';
import { normalizeLanguage } from './code-languages';

const HASH_COMMENT_LANGUAGES = new Set(['python', 'ruby', 'shell', 'yaml']);
const NUMBER = String.raw`0[xX][0-9a-fA-F]+|0[bB][01]+|0[oO][0-7]+|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?`;
const TOKENS = [
  String.raw`\`(?:\\[\s\S]|[^\\\`])*\``,
  String.raw`'(?:\\.|[^\\'])*'`,
  String.raw`"(?:\\.|[^\\"])*"`,
  String.raw`\b[A-Za-z_$][\w$]*\b`,
  String.raw`\b(?:${NUMBER})\b`,
  String.raw`[&|^~!?=<>+\-*/%]+`,
  String.raw`[{}()[\].,;:]`,
].join('|');

const IS_NUMBER = new RegExp(`^(?:${NUMBER})$`);
const IS_NAME = /^[A-Za-z_$][\w$]*$/;
const IS_OPERATOR = /^[&|^~!?=<>+\-*/%]+$/;
const IS_PUNCTUATION = /^[{}()[\].,;:]$/;

function getCommentPattern(language: string) {
  if (language === 'sql') return String.raw`--[^\n\r]*|\/\*[\s\S]*?\*\/`;
  return HASH_COMMENT_LANGUAGES.has(language) ? String.raw`#[^\n\r]*` : String.raw`\/\/[^\n\r]*|\/\*[\s\S]*?\*\/`;
}

function classifyName(code: string, start: number, end: number) {
  if (code.slice(end).trimStart().startsWith('(')) return 'function';
  return /(?:\.|::|->)$/.test(code.slice(0, start).trimEnd()) ? 'property' : 'variable';
}

function classify(token: string, language: string) {
  if (/^(?:\/\/|\/\*|#)/.test(token) || (language === 'sql' && token.startsWith('--'))) return 'comment';
  if (/^["'`]/.test(token)) return 'string';
  if (CONSTANTS.has(token)) return 'constant';
  if (IS_NUMBER.test(token)) return 'number';
  if (KEYWORDS[language]?.has(language === 'sql' ? token.toUpperCase() : token)) return 'keyword';
  if (IS_OPERATOR.test(token)) return 'operator';
  return IS_PUNCTUATION.test(token) ? 'punctuation' : undefined;
}

export function highlightCode(languageName: string, code: string): ReactNode[] {
  const language = normalizeLanguage(languageName);
  const pattern = new RegExp(`${getCommentPattern(language)}|${TOKENS}`, 'g');
  const nodes: ReactNode[] = [];
  let end = 0;

  for (const match of code.matchAll(pattern)) {
    const [token] = match;
    if (match.index > end) nodes.push(code.slice(end, match.index));
    end = match.index + token.length;

    const kind = classify(token, language) ?? (IS_NAME.test(token) ? classifyName(code, match.index, end) : undefined);
    nodes.push(kind ? <span className={`syntax-token syntax-${kind}`} key={match.index}>{token}</span> : token);
  }

  if (end < code.length) nodes.push(code.slice(end));
  return nodes;
}
