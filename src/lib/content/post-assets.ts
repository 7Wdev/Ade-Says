export function normalizeContentPath(path: string): string {
  const normalizedSegments: string[] = [];

  path.replace(/\\/g, '/').split('/').forEach((segment) => {
    if (!segment || segment === '.') {
      return;
    }

    if (segment === '..') {
      if (normalizedSegments.length > 0 && normalizedSegments.at(-1) !== '..') {
        normalizedSegments.pop();
      } else {
        normalizedSegments.push(segment);
      }
      return;
    }

    normalizedSegments.push(segment);
  });

  return normalizedSegments.join('/');
}

export function isExternalOrRootContentPath(value: string): boolean {
  return /^(?:[a-z][a-z\d+.-]*:|\/|#)/i.test(value);
}

export function resolveRelativeContentAssetPath(
  value: string,
  markdownPath: string,
): string | undefined {
  if (!value || isExternalOrRootContentPath(value)) {
    return undefined;
  }

  const normalizedMarkdownPath = markdownPath.replace(/\\/g, '/');
  const directoryEnd = normalizedMarkdownPath.lastIndexOf('/') + 1;
  return normalizeContentPath(`${normalizedMarkdownPath.slice(0, directoryEnd)}${value}`);
}

export function toContentAssetKey(path: string): string {
  const normalizedPath = normalizeContentPath(path);
  const contentRootIndex = normalizedPath.indexOf('content/posts/');

  return contentRootIndex === -1
    ? normalizedPath
    : normalizedPath.slice(contentRootIndex);
}
