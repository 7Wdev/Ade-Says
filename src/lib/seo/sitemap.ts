import type { PhotoCatalog } from '../../types/photography';
import type { PostRecord } from '../../types/content';
import { formatIsoDate, SITE_ORIGIN } from './seo-metadata';

export interface SitemapEntry {
  lastModified: string;
  path: string;
}

/**
 * Preserves the last content update from the pre-migration sitemap. Update this
 * value when a shared static page or photography catalog changes.
 */
export const SITE_CONTENT_LAST_MODIFIED = '2026-08-29T18:01:10.652Z';

const STATIC_PATHS = ['/', '/blog', '/photography', '/portfolio'] as const;

function escapeXml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/** Creates the canonical sitemap entry set in stable navigation order. */
export function createSitemapEntries(
  posts: readonly PostRecord[],
  catalogs: readonly PhotoCatalog[],
): SitemapEntry[] {
  return [
    ...STATIC_PATHS.map((path) => ({
      lastModified: SITE_CONTENT_LAST_MODIFIED,
      path,
    })),
    ...posts.map((post) => ({
      lastModified: formatIsoDate(post.meta.date) ?? SITE_CONTENT_LAST_MODIFIED,
      path: `/post/${post.meta.id}`,
    })),
    ...catalogs.map((catalog) => ({
      lastModified: SITE_CONTENT_LAST_MODIFIED,
      path: `/photography/${catalog.slug}`,
    })),
  ];
}

/** Serializes sitemap entries without exposing build-time repository data. */
export function serializeSitemap(entries: readonly SitemapEntry[]) {
  const urls = entries.map(({ lastModified, path }) => [
    '  <url>',
    `    <loc>${escapeXml(new URL(path, SITE_ORIGIN).href)}</loc>`,
    `    <lastmod>${escapeXml(lastModified)}</lastmod>`,
    '  </url>',
  ].join('\n'));

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n');
}
