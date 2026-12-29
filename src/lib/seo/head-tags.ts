import type { SeoMetadata } from '@/types/seo';
import { buildAbsoluteUrl, SITE_NAME } from './site';

const DEFAULT_ROBOTS = 'index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1';

export interface HeadTag {
  attributes: Record<string, string>;
  key: string;
  tag: 'link' | 'meta';
}

function metaTags(attribute: 'name' | 'property', contents: Record<string, string | undefined>): HeadTag[] {
  return Object.entries(contents).flatMap(([key, content]) => (
    content ? { attributes: { [attribute]: key, content }, key, tag: 'meta' } : []
  ));
}

/** Every head tag of a page. Used for the built page and after a language change. */
export function getHeadTags({ article, image, ...metadata }: SeoMetadata): HeadTag[] {
  const canonicalUrl = buildAbsoluteUrl(metadata.canonicalPath);
  const imageUrl = image && buildAbsoluteUrl(image.url);

  return [
    ...metaTags('name', {
      'application-name': SITE_NAME,
      author: metadata.author,
      description: metadata.description,
      keywords: metadata.keywords.join(', '),
      robots: metadata.robots ?? DEFAULT_ROBOTS,
    }),
    { attributes: { rel: 'canonical', href: canonicalUrl }, key: 'canonical', tag: 'link' },
    ...metaTags('property', {
      'og:site_name': SITE_NAME,
      'og:type': metadata.type,
      'og:title': metadata.title,
      'og:description': metadata.description,
      'og:url': canonicalUrl,
      'og:locale': metadata.locale,
      'og:image': imageUrl,
      'og:image:secure_url': imageUrl,
      'og:image:alt': image?.alt,
    }),
    ...metaTags('name', {
      'twitter:card': image ? 'summary_large_image' : 'summary',
      'twitter:title': metadata.title,
      'twitter:description': metadata.description,
      'twitter:image': imageUrl,
      'twitter:image:alt': image?.alt,
    }),
    ...metaTags('property', {
      'article:published_time': article?.publishedTime,
      'article:modified_time': article?.modifiedTime,
      'article:author': article?.author,
      'article:section': article?.section,
    }),
    ...(article?.tags ?? []).map((content, index): HeadTag => (
      { attributes: { property: 'article:tag', content }, key: `article:tag:${index}`, tag: 'meta' }
    )),
  ];
}
