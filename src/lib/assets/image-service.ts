import type { LocalImageService } from 'astro';
import sharpImageService from 'astro/assets/services/sharp';

/** Extends Astro's Sharp service with a lossless preset for pixel-sensitive samples. */
const imageService: LocalImageService = {
  ...sharpImageService,
  transform(input, options, imageConfig, logger) {
    if (options.format !== 'webp' || options.quality !== 'lossless') {
      return sharpImageService.transform(input, options, imageConfig, logger);
    }

    return sharpImageService.transform(input, options, {
      ...imageConfig,
      service: {
        ...imageConfig.service,
        config: { ...imageConfig.service.config, webp: { exact: true, lossless: true, effort: 6 } },
      },
    }, logger);
  },
};

export default imageService;
