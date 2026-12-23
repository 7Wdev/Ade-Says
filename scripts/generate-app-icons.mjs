/** Creates the square icons for the Home Screen, the app switcher and notifications from the portrait. */
import { mkdir } from 'node:fs/promises';
import sharp from 'sharp';

const SOURCE = 'src/assets/dev.webp';
const OUTPUT = 'public/icons';
const BACKGROUND = '#34A853';

await mkdir(OUTPUT, { recursive: true });
for (const size of [180, 192, 512]) {
  await sharp(SOURCE)
    .resize(size, size, { fit: 'cover', position: 'centre' })
    .flatten({ background: BACKGROUND })
    .png({ palette: true, effort: 10 })
    .toFile(`${OUTPUT}/icon-${size}.png`);
}
