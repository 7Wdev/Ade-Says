import type { LocalImageService } from 'astro';
import sharpImageService from 'astro/assets/services/sharp';

/** Astro's Sharp service plus a lossless WebP preset. */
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
