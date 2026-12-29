import type { ArticleLang, PostMeta } from '@/types/content';
import type { PhotoCatalog } from '@/types/photography';
import type { SeoMetadata } from '@/types/seo';
import { getCatalogCover } from '../content/catalog-cover.ts';
import { formatIsoDate, SITE_AUTHOR, SITE_NAME } from './site.ts';
import {
  describeArticle,
  describeAuthor,
  describeBreadcrumbs,
  describeCollection,
  describeGallery,
  describeWebSite,
} from './structured-data.ts';

const WEBSITE_DEFAULTS = {
  author: SITE_AUTHOR,
  lang: 'en',
  locale: 'en_US',
  type: 'website',
} as const;

const HOME = { name: 'Home', path: '/' };
const BLOG = { name: 'Blog', path: '/blog' };
const PHOTOGRAPHY = { name: 'Photography', path: '/photography' };
const PORTFOLIO = { name: 'Portfolio', path: '/portfolio' };

const describeImage = (url: string | undefined, alt: string) => (url ? { alt, url } : undefined);

/** Drops empty and repeated keywords. */
function uniqueKeywords(keywords: readonly (string | undefined)[]) {
  const unique = new Map<string, string>();
  for (const keyword of keywords) {
    const text = keyword?.trim();
    if (text && !unique.has(text.toLowerCase())) unique.set(text.toLowerCase(), text);
  }
  return [...unique.values()];
}

/** Posts without a thumbnail share a card from `public/og/posts`. */
export function resolvePostSeoImage({ id, thumbnail }: Pick<PostMeta, 'id' | 'thumbnail'>) {
  return thumbnail && /^(?:[a-z][a-z\d+.-]*:)?\//i.test(thumbnail) ? thumbnail : `/og/posts/${id}.webp`;
}

export function buildHomeSeo(image?: string): SeoMetadata {
  const description = 'Personal notebook by Ade Issawe about software, experiments, physics, mathematics, design, photography, and curious ideas.';

  return {
    ...WEBSITE_DEFAULTS,
    canonicalPath: HOME.path,
    description,
    image: describeImage(image, 'Ade Says featured image'),
    keywords: [
      'Ade Says',
      'Ade Issawe',
      'personal blog',
      'software engineering',
      'creative coding',
      'physics',
      'mathematics',
      'photography',
      'experiments',
    ],
    structuredData: [describeWebSite(description), describeAuthor()],
    title: SITE_NAME,
  };
}

export function buildBlogSeo(image?: string): SeoMetadata {
  const description = 'Browse the full Ade Says archive: software notes, experiments, essays, math, physics, and curious side projects.';

  return {
    ...WEBSITE_DEFAULTS,
    canonicalPath: BLOG.path,
    description,
    image: describeImage(image, 'Ade Says blog archive'),
    keywords: [
      'Ade Says blog',
      'blog archive',
      'technical writing',
      'software engineering',
      'experiments',
      'physics',
      'mathematics',
      'design',
    ],
    structuredData: [
      describeCollection('Ade Says Blog Archive', description, BLOG.path, image),
      describeBreadcrumbs([HOME, BLOG]),
    ],
    title: `Blog Archive | ${SITE_NAME}`,
  };
}

export function buildPhotographySeo(image?: string): SeoMetadata {
  const description = 'Photography galleries by Ade Issawe: travel, streets, architecture, and small moments from life.';

  return {
    ...WEBSITE_DEFAULTS,
    canonicalPath: PHOTOGRAPHY.path,
    description,
    image: describeImage(image, 'Ade Says photography galleries'),
    keywords: [
      'Ade Says photography',
      'photography gallery',
      'travel photography',
      'street photography',
      'urban photography',
      'visual journal',
    ],
    structuredData: [
      describeCollection('Ade Says Photography', description, PHOTOGRAPHY.path, image),
      describeBreadcrumbs([HOME, PHOTOGRAPHY]),
    ],
    title: `Photography | ${SITE_NAME}`,
  };
}

export function buildPhotographyCatalogSeo(catalog: PhotoCatalog): SeoMetadata {
  const { description, locationLabel, name } = catalog;
  const path = `${PHOTOGRAPHY.path}/${catalog.slug}`;

  return {
    ...WEBSITE_DEFAULTS,
    canonicalPath: path,
    description,
    image: describeImage(getCatalogCover(catalog)?.originalSrc, `${name} gallery cover image`),
    keywords: uniqueKeywords([
      name,
      locationLabel,
      'photography gallery',
      'travel photography',
      'street photography',
    ]),
    structuredData: [
      describeGallery(catalog),
      describeBreadcrumbs([HOME, PHOTOGRAPHY, { name, path }]),
    ],
    title: `${name} | Photography | ${SITE_NAME}`,
  };
}

export function buildPortfolioSeo(image?: string): SeoMetadata {
  const description = 'Portfolio by Ade Issawe featuring selected software engineering, design, and creative technology work.';

  return {
    ...WEBSITE_DEFAULTS,
    canonicalPath: PORTFOLIO.path,
    description,
    image: describeImage(image, 'Ade Issawe portfolio'),
    keywords: [
      'Ade Issawe portfolio',
      'software engineering portfolio',
      'creative technology',
      'web development',
      'product design',
    ],
    structuredData: [
      describeCollection('Ade Issawe Portfolio', description, PORTFOLIO.path, image),
      describeBreadcrumbs([HOME, PORTFOLIO]),
    ],
    title: `Portfolio | ${SITE_NAME}`,
  };
}

export function buildPostSeo(meta: PostMeta, lang: ArticleLang): SeoMetadata {
  const isArabic = lang === 'ar';
  const title = (isArabic && meta.titleAr) || meta.title;
  const description = (isArabic && meta.excerptAr) || meta.excerpt;
  const author = meta.author || SITE_AUTHOR;
  const image = resolvePostSeoImage(meta);
  const path = `/post/${meta.id}`;
  const publishedTime = formatIsoDate(meta.date);

  return {
    article: {
      author,
      modifiedTime: publishedTime,
      publishedTime,
      section: meta.tags?.[0],
      tags: meta.tags,
    },
    author,
    canonicalPath: path,
    description,
    dir: isArabic ? 'rtl' : 'ltr',
    image: { alt: `${title} article cover image`, url: image },
    keywords: uniqueKeywords([meta.title, meta.titleAr, ...meta.tags ?? [], 'Ade Says article']),
    lang,
    locale: isArabic ? 'ar' : 'en_US',
    structuredData: [
      describeArticle(meta, { description, image, lang, title }),
      describeBreadcrumbs([HOME, BLOG, { name: meta.title, path }]),
    ],
    title: `${title} | ${SITE_NAME}`,
    type: 'article',
  };
}

export function buildNotFoundSeo(title: string, description: string, canonicalPath: string): SeoMetadata {
  return {
    ...WEBSITE_DEFAULTS,
    canonicalPath,
    description,
    keywords: [title, SITE_NAME],
    robots: 'noindex,follow',
    title: `${title} | ${SITE_NAME}`,
  };
}
