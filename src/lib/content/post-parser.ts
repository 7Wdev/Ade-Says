export interface ParsedMarkdownDocument {
  content: string;
  fields: Record<string, string>;
}

/** Front matter is a flat list of `key: value` lines. */
export function parseMarkdownDocument(source: string): ParsedMarkdownDocument {
  const markdown = source.replace(/^\uFEFF/, '');
  const [, frontMatter, content] = /^---\r?\n([\s\S]+?)\r?\n---\r?\n([\s\S]*)$/.exec(markdown) ?? [];
  if (frontMatter === undefined) return { content: markdown, fields: {} };

  const fields: Record<string, string> = {};
  for (const line of frontMatter.split('\n')) {
    const separator = line.indexOf(':');
    const key = line.slice(0, Math.max(separator, 0)).trim();
    if (key) fields[key] = line.slice(separator + 1).trim().replace(/^['"]|['"]$/g, '');
  }
  return { content, fields };
}

/** Index first, then numbered files, then the rest. */
export function getPostPageOrder(filename: string) {
  if (/^(index|main)\.md$/i.test(filename)) return 0;

  const number = /^\d+/.exec(filename)?.[0];
  return number ? Number(number) : Number.MAX_SAFE_INTEGER;
}

export function getPostPageId(filename: string) {
  return filename.replace(/\.md$/i, '').replaceAll('\\', '/');
}
