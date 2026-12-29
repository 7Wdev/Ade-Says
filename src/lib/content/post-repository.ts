import { getCollection } from 'astro:content';
import type { PostMeta, PostPage, PostRecord } from '@/types/content';
import { resolveArticleImages, resolvePostAsset } from './article-images';
import { toContentAssetKey } from './post-assets';
import { getPostPageId, getPostPageOrder, parseMarkdownDocument } from './post-parser';

const REQUIRED_FIELDS = ['author', 'date', 'excerpt', 'title'] as const;

const markdownFiles = import.meta.glob<string>('../../content/posts/**/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
});

interface PostFile {
  filename: string;
  path: string;
  source: string;
}

/** Leaves out the optional fields a post does not use. */
function withoutEmpty(meta: Partial<PostMeta>): Partial<PostMeta> {
  return Object.fromEntries(Object.entries(meta).filter(([, value]) => value !== undefined && value !== ''));
}

function createPostMeta(id: string, fields: Record<string, string>, markdownPath: string): PostMeta {
  const missing = REQUIRED_FIELDS.filter((field) => !fields[field]?.trim());
  if (missing.length > 0) throw new Error(`Post ${id} is missing required frontmatter: ${missing.join(', ')}.`);

  const resolveFile = (field: string) => (fields[field] ? resolvePostAsset(fields[field], markdownPath) : undefined);
  const thumbnail = resolveFile('thumbnail');
  const pinnedRank = Number(fields.pinnedRank || NaN);

  return {
    id,
    title: fields.title,
    author: fields.author,
    date: fields.date,
    excerpt: fields.excerpt,
    ...withoutEmpty({
      titleAr: fields.titleAr,
      excerptAr: fields.excerptAr,
      audioEn: resolveFile('audioEn')?.url,
      audioAr: resolveFile('audioAr')?.url,
      transcriptEn: resolveFile('transcriptEn')?.url,
      transcriptAr: resolveFile('transcriptAr')?.url,
      thumbnail: thumbnail?.url,
      thumbnailThemeColor: thumbnail?.metadata?.themeColor,
      pinned: fields.pinned ? ['true', 'yes', '1'].includes(fields.pinned.toLowerCase()) : undefined,
      pinnedRank: Number.isFinite(pinnedRank) ? pinnedRank : undefined,
      tags: fields.tags ? fields.tags.split(',').map((tag) => tag.trim()).filter(Boolean) : undefined,
    }),
  };
}

function createPost(id: string, files: readonly PostFile[]): PostRecord {
  const documents = files
    .toSorted((a, b) => (
      getPostPageOrder(a.filename) - getPostPageOrder(b.filename) || a.filename.localeCompare(b.filename)
    ))
    .map((file) => ({ ...file, ...parseMarkdownDocument(file.source) }));

  const pages = documents.map(({ content, fields, filename, path }, index): PostPage => ({
    id: getPostPageId(filename),
    content: resolveArticleImages(content.trim(), path),
    label: fields.pageTitle || fields.title || `Page ${index + 1}`,
    labelAr: fields.pageTitleAr || fields.titleAr,
  }));

  return {
    meta: createPostMeta(id, documents[0].fields, documents[0].path),
    content: pages.map(({ content }) => content).join('\n\n'),
    pages,
  };
}

async function readPostFiles() {
  const posts = new Map<string, PostFile[]>();
  for (const entry of await getCollection('posts')) {
    const key = toContentAssetKey(entry.filePath ?? '');
    const path = `../../${key}`;
    const source = markdownFiles[path];
    if (source === undefined) throw new Error(`Missing Markdown source for post entry ${entry.id}.`);

    // A post is a folder of pages, or a single file.
    const [folder, ...rest] = key.replace('content/posts/', '').split('/');
    const file = { filename: rest.join('/') || folder, path, source };
    const id = folder.replace(/\.md$/, '');
    posts.set(id, [...posts.get(id) ?? [], file]);
  }
  return posts;
}

/** Newest first. */
export const allPosts = Array.from(await readPostFiles(), ([id, files]) => createPost(id, files))
  .sort((a, b) => Date.parse(b.meta.date) - Date.parse(a.meta.date));
