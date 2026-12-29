import { join } from 'node:path';
import sharp from 'sharp';

const postPictures = import.meta.glob<string>('/src/content/posts/**/*.{avif,jpeg,jpg,png,webp}', {
  eager: true,
  import: 'default',
  query: '?url',
});
const postFiles = new Map(Object.entries(postPictures).map(([file, url]) => [url, file]));
const previews = new Map<string, ReturnType<typeof createPreview>>();

async function createPreview(url: string) {
  const file = join(process.cwd(), postFiles.get(url) ?? join('public', url));
  const [preview, { isOpaque }] = await Promise.all([
    sharp(file).resize({ width: 32 }).webp({ effort: 6, quality: 45 }).toBuffer(),
    sharp(file).stats(),
  ]);
  return { image: `url("data:image/webp;base64,${preview.toString('base64')}")`, isOpaque };
}

/** A tiny inline copy of a picture. Translucent ones only get it when the page removes it again. */
export async function picturePreview(url: string | undefined, { removed = false } = {}) {
  if (!url?.startsWith('/')) return;
  const preview = previews.get(url) ?? createPreview(url);
  previews.set(url, preview);
  const { image, isOpaque } = await preview;
  if (isOpaque || removed) return image;
}
