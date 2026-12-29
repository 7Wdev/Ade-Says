import { getHeadTags, type HeadTag } from '@/lib/seo/head-tags';
import type { SeoMetadata } from '@/types/seo';

function updateTag({ attributes, key, tag }: HeadTag) {
  const existing = document.head.querySelector(`${tag}[data-ade-seo="${key}"]`);
  const element = existing ?? document.createElement(tag);
  element.setAttribute('data-ade-seo', key);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  if (!existing) document.head.append(element);
}

/** Brings the head in line with a new language. SeoMetadata.astro writes the first version. */
export function updateHead(metadata: SeoMetadata) {
  document.title = metadata.title;
  document.documentElement.lang = metadata.lang;
  // Only the article itself follows the reading direction.
  document.documentElement.removeAttribute('dir');

  const tags = getHeadTags(metadata);
  const keys = new Set(tags.map(({ key }) => key));
  for (const element of document.head.querySelectorAll<HTMLElement>('[data-ade-seo]')) {
    if (!keys.has(element.dataset.adeSeo!)) element.remove();
  }
  tags.forEach(updateTag);

  for (const script of document.head.querySelectorAll('[data-ade-seo-json-ld]')) script.remove();
  for (const entry of metadata.structuredData ?? []) {
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.setAttribute('data-ade-seo-json-ld', 'true');
    script.textContent = JSON.stringify(entry);
    document.head.append(script);
  }
}
