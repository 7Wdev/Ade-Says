import { mkdir } from 'node:fs/promises';
import sharp from 'sharp';
import { fromRoot } from '../project-files.mjs';

const BACKGROUND = '#34A853';
const SIZES = [180, 192, 512];

await mkdir(fromRoot('public/icons'), { recursive: true });
for (const size of SIZES) {
  await sharp(fromRoot('src/assets/dev.webp'))
    .resize(size, size, { fit: 'cover', position: 'centre' })
    .flatten({ background: BACKGROUND })
    .png({ palette: true, effort: 10 })
    .toFile(fromRoot(`public/icons/icon-${size}.png`));
}
