import { getCollection } from 'astro:content';
import { articleImageMetadata } from '../../generated/article-image-metadata';
import type { PostMeta, PostPage, PostRecord } from '../../types/content';
import {
  isExternalOrRootContentPath,
  resolveRelativeContentAssetPath,
  toContentAssetKey,
} from './post-assets';
import {
  getPostPageId,
  getPostPageOrder,
  parseMarkdownDocument,
} from './post-parser';

export type { PostMeta, PostPage, PostRecord } from '../../types/content';

type ArticleMarkdownFile = {
  articleId: string;
  filename: string;
  path: string;
  rawContent: string;
};

type ArticleAssetResolution = {
  dimensions?: {
    height: number;
    width: number;
  };
  themeColor?: string;
  url?: string;
};

const rawPostFiles = import.meta.glob('../../content/posts/**/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const postAssetUrls = import.meta.glob(
  '../../content/posts/**/*.{avif,gif,jpeg,jpg,json,m4a,mp3,ogg,png,wav,webp}',
  {
    query: '?url',
    import: 'default',
    eager: true,
  },
) as Record<string, string>;

const assetMetaKeys = ['audioEn', 'audioAr', 'thumbnail', 'transcriptEn', 'transcriptAr'] as const;
const requiredPostFields = ['author', 'date', 'excerpt', 'title'] as const;

function resolveArticleAssetInfo(value: string | undefined, markdownPath: string): ArticleAssetResolution {
  if (!value || isExternalOrRootContentPath(value)) {
    return { url: value };
  }

  const assetPath = resolveRelativeContentAssetPath(value, markdownPath);
  const metadata = assetPath ? articleImageMetadata[toContentAssetKey(assetPath)] : undefined;

  return {
    dimensions: metadata,
    themeColor: metadata?.themeColor,
    url: assetPath ? postAssetUrls[assetPath] ?? value : value,
  };
}

function resolveArticleAsset(value: string | undefined, markdownPath: string) {
  return resolveArticleAssetInfo(value, markdownPath).url;
}

function escapeHtmlAttribute(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function normalizeMarkdownImageTitle(rawTitle: string | undefined) {
  if (!rawTitle) {
    return '';
  }

  const trimmedTitle = rawTitle.trim();
  const firstCharacter = trimmedTitle[0];
  const lastCharacter = trimmedTitle[trimmedTitle.length - 1];

  if (
    (firstCharacter === '"' && lastCharacter === '"') ||
    (firstCharacter === "'" && lastCharacter === "'") ||
    (firstCharacter === '(' && lastCharacter === ')')
  ) {
    return trimmedTitle.slice(1, -1);
  }

  return trimmedTitle;
}

function formatMarkdownImageReference(
  alt: string,
  rawUrl: string,
  title: string | undefined,
  markdownPath: string,
  wasAngleWrapped: boolean,
) {
  const asset = resolveArticleAssetInfo(rawUrl, markdownPath);
  const resolvedUrl = asset.url ?? rawUrl;
  const normalizedTitle = normalizeMarkdownImageTitle(title);

  if (!asset.dimensions) {
    const formattedUrl = wasAngleWrapped ? `<${resolvedUrl}>` : resolvedUrl;
    const formattedTitle = normalizedTitle ? ` "${normalizedTitle.replace(/"/g, '\\"')}"` : '';

    return `![${alt}](${formattedUrl}${formattedTitle})`;
  }

  const titleAttribute = normalizedTitle
    ? ` title="${escapeHtmlAttribute(normalizedTitle)}"`
    : '';

  return [
    '<img',
    ` src="${escapeHtmlAttribute(resolvedUrl)}"`,
    ` alt="${escapeHtmlAttribute(alt)}"`,
    ` width="${asset.dimensions.width}"`,
    ` height="${asset.dimensions.height}"`,
    titleAttribute,
    '>',
  ].join('');
}

function formatHtmlImageReference(prefix: string, url: string, suffix: string, markdownPath: string) {
  const asset = resolveArticleAssetInfo(url, markdownPath);
  const resolvedUrl = asset.url ?? url;

  if (!asset.dimensions) {
    return `${prefix}${resolvedUrl}${suffix}`;
  }

  const tag = `${prefix}${resolvedUrl}${suffix}`;
  const widthAttribute = /\swidth\s*=/i.test(tag) ? '' : ` width="${asset.dimensions.width}"`;
  const heightAttribute = /\sheight\s*=/i.test(tag) ? '' : ` height="${asset.dimensions.height}"`;

  if (!widthAttribute && !heightAttribute) {
    return tag;
  }

  return `${prefix}${resolvedUrl}${suffix.replace(/(\s*\/?>)$/i, `${widthAttribute}${heightAttribute}$1`)}`;
}

function transformMarkdownOutsideFences(markdown: string, transform: (segment: string) => string) {
  return markdown
    .split(/(```[\s\S]*?```|~~~[\s\S]*?~~~)/g)
    .map((segment) => (
      segment.startsWith('```') || segment.startsWith('~~~')
        ? segment
        : transform(segment)
    ))
    .join('');
}

function resolveMarkdownAssetReferences(markdown: string, markdownPath: string) {
  return transformMarkdownOutsideFences(markdown, (segment) => segment
    .replace(/!\[([^\]]*)]\(\s*(<([^>]+)>|[^\s)]+)(?:\s+("[^"]*"|'[^']*'|\([^)]*\)))?\s*\)/g, (
      _match,
      alt: string,
      wrappedUrl: string,
      angleUrl: string | undefined,
      title: string | undefined,
    ) => {
      const url = angleUrl ?? wrappedUrl;

      return formatMarkdownImageReference(alt, url, title, markdownPath, Boolean(angleUrl));
    })
    .replace(/(<img\b[^>]*\bsrc\s*=\s*["'])([^"']+)(["'][^>]*>)/gi, (
      _match,
      prefix: string,
      url: string,
      suffix: string,
    ) => formatHtmlImageReference(prefix, url, suffix, markdownPath)));
}

function getArticleFileInfo(path: string, rawContent: string): ArticleMarkdownFile {
  const normalizedPath = path.replace(/\\/g, '/');
  const relativePath = normalizedPath.split('/content/posts/').at(-1) ?? normalizedPath;
  const parts = relativePath.split('/');

  if (parts.length === 1) {
    const filename = parts[0];

    return {
      articleId: filename.replace(/\.md$/, ''),
      filename,
      path,
      rawContent,
    };
  }

  return {
    articleId: parts[0],
    filename: parts.slice(1).join('/'),
    path,
    rawContent,
  };
}

function getPageLabel(fields: Record<string, string>, pageNumber: number) {
  return fields.pageTitle || fields.title || (pageNumber === 1 ? 'Page 1' : `Page ${pageNumber}`);
}

function createPostMeta(fields: Record<string, string>, articleId: string, markdownPath: string): PostMeta {
  const missingFields = requiredPostFields.filter((field) => !fields[field]?.trim());

  if (missingFields.length > 0) {
    throw new Error(
      `Post ${articleId} is missing required frontmatter: ${missingFields.join(', ')}.`,
    );
  }

  const meta: PostMeta = {
    id: articleId,
    title: fields.title || 'Untitled',
    author: fields.author || '',
    date: fields.date || '',
    excerpt: fields.excerpt || '',
  };

  ([
    'titleAr',
    'excerptAr',
    'audioEn',
    'audioAr',
    'transcriptEn',
    'transcriptAr',
    'thumbnail',
  ] as const).forEach((key) => {
    const value = fields[key];

    if (value) {
      meta[key] = value;
    }
  });

  assetMetaKeys.forEach((key) => {
    meta[key] = resolveArticleAsset(meta[key], markdownPath);
  });

  const thumbnailAsset = resolveArticleAssetInfo(fields.thumbnail, markdownPath);
  if (thumbnailAsset.themeColor) {
    meta.thumbnailThemeColor = thumbnailAsset.themeColor;
  }

  if (fields.pinned) {
    meta.pinned = ['true', 'yes', '1'].includes(fields.pinned.toLowerCase());
  }

  if (fields.pinnedRank) {
    const parsedRank = Number(fields.pinnedRank);

    if (Number.isFinite(parsedRank)) {
      meta.pinnedRank = parsedRank;
    }
  }

  if (fields.tags) {
    meta.tags = fields.tags.split(',').map((tag) => tag.trim()).filter(Boolean);
  }

  return meta;
}

function createPost(articleId: string, files: ArticleMarkdownFile[]): PostRecord {
  const sortedFiles = [...files].sort((a, b) => (
    getPostPageOrder(a.filename) - getPostPageOrder(b.filename) || a.filename.localeCompare(b.filename)
  ));
  const mainFile = sortedFiles[0];
  const mainParsed = parseMarkdownDocument(mainFile.rawContent);
  const meta = createPostMeta(mainParsed.fields, articleId, mainFile.path);

  const pages = sortedFiles.map((file, index): PostPage => {
    const parsed = file === mainFile ? mainParsed : parseMarkdownDocument(file.rawContent);

    return {
      id: getPostPageId(file.filename),
      content: resolveMarkdownAssetReferences(parsed.content.trim(), file.path),
      label: getPageLabel(parsed.fields, index + 1),
      labelAr: parsed.fields.pageTitleAr || parsed.fields.titleAr,
      order: index,
      sourcePath: file.path,
    };
  });

  return {
    meta,
    content: pages.map((page) => page.content).join('\n\n'),
    pages,
  };
}

// Read validated entries from Astro and keep raw Markdown for the legacy frontmatter and token contracts.
const articleFileGroups = (await getCollection('posts')).reduce((groups, entry) => {
  const path = entry.filePath && `../../${toContentAssetKey(entry.filePath)}`;
  const rawContent = path && rawPostFiles[path];
  if (!path || rawContent === undefined) throw new Error(`Missing Markdown source for post entry ${entry.id}.`);

  const file = getArticleFileInfo(path, rawContent);
  const currentFiles = groups.get(file.articleId) ?? [];

  currentFiles.push(file);
  groups.set(file.articleId, currentFiles);

  return groups;
}, new Map<string, ArticleMarkdownFile[]>());

export const allPosts: PostRecord[] = Array.from(articleFileGroups.entries())
  .map(([articleId, files]) => createPost(articleId, files))
  .sort((a, b) => new Date(b.meta.date).getTime() - new Date(a.meta.date).getTime());

