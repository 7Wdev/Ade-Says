import { articleImageMetadata, type ArticleImageMetadata } from '@/generated/article-image-metadata';
import { resolveRelativeContentAssetPath, toContentAssetKey } from './post-assets';

const FENCED_CODE = /(```[\s\S]*?```|~~~[\s\S]*?~~~)/g;
const MARKDOWN_IMAGE = /!\[([^\]]*)]\(\s*(<([^>]+)>|[^\s)]+)(?:\s+("[^"]*"|'[^']*'|\([^)]*\)))?\s*\)/g;
const HTML_IMAGE = /(<img\b[^>]*\bsrc\s*=\s*["'])([^"']+)(["'][^>]*>)/gi;

const assetUrls = import.meta.glob<string>(
  '../../content/posts/**/*.{avif,gif,jpeg,jpg,json,mp3,png,webp}',
  { query: '?url', import: 'default', eager: true },
);

interface PostAsset {
  /** Known for images only. */
  metadata?: ArticleImageMetadata;
  url: string;
}

/** Finds the published address of a file next to a post. Other addresses stay as they are. */
export function resolvePostAsset(path: string, markdownPath: string): PostAsset {
  const assetPath = resolveRelativeContentAssetPath(path, markdownPath);
  if (!assetPath) return { url: path };

  return {
    metadata: articleImageMetadata[toContentAssetKey(assetPath)],
    url: assetUrls[assetPath] ?? path,
  };
}

function escapeAttribute(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function resolveMarkdownImage(alt: string, path: string, title: string, isWrapped: boolean, markdownPath: string) {
  const { metadata, url } = resolvePostAsset(path, markdownPath);
  if (!metadata) {
    const address = isWrapped ? `<${url}>` : url;
    return `![${alt}](${address}${title && ` "${title.replaceAll('"', '\\"')}"`})`;
  }

  const { height, width } = metadata;
  const titleAttribute = title && ` title="${escapeAttribute(title)}"`;
  return `<img src="${escapeAttribute(url)}" alt="${escapeAttribute(alt)}" width="${width}" height="${height}"${titleAttribute}>`;
}

function resolveHtmlImage(before: string, path: string, after: string, markdownPath: string) {
  const { metadata, url } = resolvePostAsset(path, markdownPath);
  const tag = `${before}${url}${after}`;
  if (!metadata) return tag;

  const size = (['width', 'height'] as const)
    .filter((name) => !new RegExp(`\\s${name}\\s*=`, 'i').test(tag))
    .map((name) => ` ${name}="${metadata[name]}"`)
    .join('');
  return `${before}${url}${after.replace(/\s*\/?>$/, (end) => `${size}${end}`)}`;
}

/** Gives every image its published address and its size, so the text never jumps while it loads. */
export function resolveArticleImages(markdown: string, markdownPath: string) {
  const resolve = (text: string) => text
    .replace(MARKDOWN_IMAGE, (_match, alt: string, path: string, wrappedPath?: string, title = '""') => (
      // The title still has its quotes or brackets.
      resolveMarkdownImage(alt, wrappedPath ?? path, title.slice(1, -1), Boolean(wrappedPath), markdownPath)
    ))
    .replace(HTML_IMAGE, (_match, before: string, path: string, after: string) => (
      resolveHtmlImage(before, path, after, markdownPath)
    ));

  // Every second part is a code block.
  return markdown.split(FENCED_CODE).map((part, index) => (index % 2 ? part : resolve(part))).join('');
}
