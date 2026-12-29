import { posix } from 'node:path';

export const isExternalOrRootPath = (path: string) => /^(?:[a-z][a-z\d+.-]*:|\/|#)/i.test(path);

export const normalizeContentPath = (path: string) => posix.normalize(path.replaceAll('\\', '/'));

/** Resolves `./photo.png` from the Markdown file that mentions it. */
export function resolveRelativeContentAssetPath(path: string, markdownPath: string) {
  if (!path || isExternalOrRootPath(path)) return undefined;
  return posix.join(posix.dirname(normalizeContentPath(markdownPath)), path);
}

/** The part of a path that is the same for importers and generators. */
export function toContentAssetKey(path: string) {
  const normalized = normalizeContentPath(path);
  return normalized.slice(Math.max(normalized.indexOf('content/posts/'), 0));
}
