import type { ArticleLang, PostMeta } from '@/types/content';
import type { PhotoCatalog } from '@/types/photography';
import type { StructuredData } from '@/types/seo';
import { getCatalogCover } from '../content/catalog-cover.ts';
import { buildAbsoluteUrl, formatIsoDate, SITE_AUTHOR, SITE_LOGO_PATH, SITE_NAME, SITE_ORIGIN } from './site.ts';

const PUBLISHER = {
  '@type': 'Organization',
  logo: {
    '@type': 'ImageObject',
    url: buildAbsoluteUrl(SITE_LOGO_PATH),
  },
  name: SITE_NAME,
  url: SITE_ORIGIN,
};

const describe = (type: string, data: StructuredData): StructuredData => ({
  '@context': 'https://schema.org',
  '@type': type,
  ...data,
});

const person = (name: string) => ({ '@type': 'Person', name, url: SITE_ORIGIN });

export function describeWebSite(description: string) {
  return describe('WebSite', {
    author: person(SITE_AUTHOR),
    description,
    inLanguage: 'en',
    name: SITE_NAME,
    alternateName: 'Ade Says Blog',
    publisher: PUBLISHER,
    url: SITE_ORIGIN,
  });
}

export function describeAuthor() {
  return describe('Person', {
    name: SITE_AUTHOR,
    sameAs: [
      'https://github.com/7Wdev',
      'https://www.instagram.com/adeissawe/',
      'https://www.youtube.com/@AdeTheCoder',
    ],
    url: SITE_ORIGIN,
  });
}

export function describeBreadcrumbs(items: readonly { name: string; path: string }[]) {
  return describe('BreadcrumbList', {
    itemListElement: items.map(({ name, path }, index) => ({
      '@type': 'ListItem',
      item: buildAbsoluteUrl(path),
      name,
      position: index + 1,
    })),
  });
}

export function describeCollection(name: string, description: string, path: string, image?: string) {
  return describe('CollectionPage', {
    about: name,
    description,
    image: image && buildAbsoluteUrl(image),
    name,
    url: buildAbsoluteUrl(path),
  });
}

export function describeGallery(catalog: PhotoCatalog) {
  const cover = getCatalogCover(catalog);
  return describe('ImageGallery', {
    description: catalog.description,
    image: cover && buildAbsoluteUrl(cover.originalSrc),
    name: catalog.name,
    numberOfItems: catalog.photos.length,
    url: buildAbsoluteUrl(`/photography/${catalog.slug}`),
  });
}

interface ArticleText {
  description: string;
  image: string;
  lang: ArticleLang;
  title: string;
}

export function describeArticle(meta: PostMeta, { description, image, lang, title }: ArticleText) {
  const publishedTime = formatIsoDate(meta.date);
  return describe('BlogPosting', {
    alternativeHeadline: (lang === 'ar' ? meta.title : meta.titleAr) || undefined,
    author: person(meta.author || SITE_AUTHOR),
    dateModified: publishedTime,
    datePublished: publishedTime,
    description,
    headline: title,
    image: [buildAbsoluteUrl(image)],
    inLanguage: lang,
    isAccessibleForFree: true,
    keywords: meta.tags?.join(', ') || undefined,
    mainEntityOfPage: buildAbsoluteUrl(`/post/${meta.id}`),
    publisher: PUBLISHER,
  });
}
