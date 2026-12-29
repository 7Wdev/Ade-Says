import sharp from 'sharp';
import { PORTRAIT_HEAD, PORTRAIT_OUTLINE, PORTRAIT_VIEW } from '../../src/features/home/portrait/portrait-shape.ts';
import { fromRoot, writeGeneratedFile } from '../project-files.mjs';

// The blurred shadow is an image, because a live filter this wide is slow on phones.
const MARGIN = 141;
const BLUR = 38;
const OFFSET = 24;
const OPACITY = 0.45;
const UNITS_PER_PIXEL = 4;

const photo = await sharp(fromRoot('src/assets/dev.webp')).png().toBuffer();

const width = PORTRAIT_VIEW.width + 2 * MARGIN;
const height = PORTRAIT_VIEW.height + 2 * MARGIN;
const outline = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"
  width="${width}" height="${height}" viewBox="${-MARGIN} ${-MARGIN - OFFSET} ${width} ${height}">
  <clipPath id="head"><rect x="${PORTRAIT_HEAD.x}" y="${PORTRAIT_HEAD.y}" width="${PORTRAIT_HEAD.width}" height="${PORTRAIT_HEAD.height}"/></clipPath>
  <path d="${PORTRAIT_OUTLINE}"/>
  <image clip-path="url(#head)" x="${-0.05 * PORTRAIT_VIEW.width}" y="${-0.15 * PORTRAIT_VIEW.height}" width="${1.2 * PORTRAIT_VIEW.width}" height="${1.2 * PORTRAIT_VIEW.height}"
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

const image = await sharp({ create: { ...small, channels: 3, background: '#000' } })
  .joinChannel(shadow, { raw: { ...small, channels: 1 } })
  .webp({ quality: 80, alphaQuality: 100, effort: 6 })
  .toBuffer();
writeGeneratedFile(fromRoot('src/generated/portrait-shadow.webp'), image);
