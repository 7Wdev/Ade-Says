export interface ParsedMarkdownDocument {
  content: string;
  fields: Record<string, string>;
}

/** Parses the repository's intentionally flat YAML-compatible frontmatter contract. */
export function parseMarkdownDocument(rawMarkdown: string): ParsedMarkdownDocument {
  const normalizedMarkdown = rawMarkdown.replace(/^\uFEFF/, '');
  const frontmatterMatch = /^---\r?\n([\s\S]+?)\r?\n---\r?\n([\s\S]*)$/.exec(normalizedMarkdown);

  if (!frontmatterMatch) {
    return {
      content: normalizedMarkdown,
      fields: {},
    };
  }

  const fields: Record<string, string> = {};

  frontmatterMatch[1].split('\n').forEach((line) => {
    const separatorIndex = line.indexOf(':');

    if (separatorIndex === -1) {
      return;
    }

    const key = line.slice(0, separatorIndex).trim();
    const value = line
      .slice(separatorIndex + 1)
      .trim()
      .replace(/^['"]|['"]$/g, '');

    if (key) {
      fields[key] = value;
    }
  });

  return {
    content: frontmatterMatch[2],
    fields,
  };
}

/** Maps the established index, numeric-prefix, and lexical page ordering contract. */
export function getPostPageOrder(filename: string): number {
  if (/^(index|main)\.md$/i.test(filename)) {
    return 0;
  }

  const numericPrefix = /^(\d+)/.exec(filename)?.[1];
  return numericPrefix ? Number(numericPrefix) : Number.MAX_SAFE_INTEGER;
}

/** Produces a stable page identifier without changing nested authoring paths. */
export function getPostPageId(filename: string): string {
  return filename.replace(/\.md$/i, '').replace(/\\/g, '/');
}
