import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

/**
 * Bakes the shadow behind the home portrait. It never changes, and as a live filter its blur is so
 * wide that a phone spends several frames on it when the portrait scrolls into view.
 *
 * Units are those of the portrait's view box. `developer-bio-image.css` places the file with the
 * same margins.
 */
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUTPUT_FILE = resolve(ROOT, 'src/generated/portrait-shadow.webp');
const COMPONENT = readFileSync(resolve(ROOT, 'src/features/home/components/DeveloperBioImage.astro'), 'utf8');

const VIEW = { width: 282, height: 281 };
const MARGIN = 141;
const BLUR = 38;
const OFFSET = 24;
const OPACITY = 0.45;
// The blur leaves no detail finer than this.
const UNITS_PER_PIXEL = 4;

const silhouette = /const silhouette = '([^']+)'/.exec(COMPONENT)?.[1];
if (!silhouette) throw new Error('The portrait silhouette has moved.');
const photo = await sharp(resolve(ROOT, 'src/assets/dev.webp')).png().toBuffer();

const width = VIEW.width + 2 * MARGIN;
const height = VIEW.height + 2 * MARGIN;
const outline = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"
  width="${width}" height="${height}" viewBox="${-MARGIN} ${-MARGIN - OFFSET} ${width} ${height}">
  <clipPath id="head"><rect x="56.4" y="-42.15" width="169.2" height="154.55"/></clipPath>
  <path d="${silhouette}"/>
  <image clip-path="url(#head)" x="${-0.05 * VIEW.width}" y="${-0.15 * VIEW.height}" width="${1.2 * VIEW.width}" height="${1.2 * VIEW.height}"
    preserveAspectRatio="xMidYMid slice" xlink:href="data:image/png;base64,${photo.toString('base64')}"/>
</svg>`);

const alpha = await sharp(outline).ensureAlpha().extractChannel(3).toColourspace('b-w').raw().toBuffer();
const blurred = await sharp(alpha, { raw: { width, height, channels: 1 } })
  .blur({ sigma: BLUR, precision: 'float' })
  .linear(OPACITY, 0)
  .toColourspace('b-w')
  .raw()
  .toBuffer();
const small = {
  width: Math.round(width / UNITS_PER_PIXEL),
  height: Math.round(height / UNITS_PER_PIXEL),
};
const shadow = await sharp(blurred, { raw: { width, height, channels: 1 } })
  .resize({ ...small, fit: 'fill' })
  .toColourspace('b-w')
  .raw()
  .toBuffer();

const { size } = await sharp({ create: { ...small, channels: 3, background: '#000' } })
  .joinChannel(shadow, { raw: { ...small, channels: 1 } })
  .webp({ quality: 80, alphaQuality: 100, effort: 6 })
  .toFile(OUTPUT_FILE);
console.log(`Wrote src/generated/portrait-shadow.webp (${small.width} x ${small.height}, ${size} bytes)`);
