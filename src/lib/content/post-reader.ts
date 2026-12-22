import type { ImageMetadata } from 'astro';
import { getImage } from 'astro:assets';
import { parseBilingualContent } from '../../features/article/lib/bilingual-content';
import { compileArticle } from './compile-article';
import type { PostReaderRecord, PostRecord } from '../../types/content';

// Chromium rounds translucent PNG and WebP pixels differently. Use native-resolution
// lossless variants for the opaque specimens and keep the translucent cover as PNG.
const losslessSamples = import.meta.glob<ImageMetadata>(
  '../../content/posts/02-steganography/assets/{carrier-lsb,hidden-source}.png',
  { eager: true, import: 'default' },
);
const losslessSampleUrls = import.meta.glob<string>(
  '../../content/posts/02-steganography/assets/{carrier-lsb,hidden-source}.png',
  { eager: true, import: 'default', query: '?url' },
);

/** Projects a repository record into the data needed to render and hydrate the reader. */
export async function buildPostReader({ meta, pages }: PostRecord): Promise<PostReaderRecord> {
  const variants = new Map(await Promise.all(Object.entries(losslessSamples)
    .filter(([path]) => pages.some(({ content }) => content.includes(losslessSampleUrls[path])))
    .map(async ([path, image]) => {
      const variant = await getImage({ src: image, format: 'webp', quality: 'lossless' });
      return [losslessSampleUrls[path], variant.src] as const;
    })));

  return {
    meta,
    pages: pages.map(({ id, label, labelAr, content }) => {
      const markup = content.replace(/<img\b[^>]*?\ssrc=(["'])([^"']+)\1/gi, (tag, _quote, src: string) => {
        const variant = variants.get(src);
        return variant ? `${tag} data-webp-src="${variant}"` : tag;
      });
      const { en, ar } = parseBilingualContent(markup);
      return { id, label, labelAr, en: compileArticle(en), ar: ar ? compileArticle(ar) : undefined };
    }),
  };
}
