import { getColorFromImage } from '@m3e/web/theme';
import { useEffect, useState } from 'react';

const FALLBACK_COLOR = '#6750a4';
const HEX_COLOR = /^#[0-9a-f]{6}$/i;

/** The color found during the build, or else one from the cover image. */
export function useArticleThemeColor(thumbnail?: string, generatedColor = '') {
  const [extractedColor, setExtractedColor] = useState(FALLBACK_COLOR);
  const isGenerated = HEX_COLOR.test(generatedColor);

  useEffect(() => {
    if (!thumbnail || isGenerated) return;

    let isCancelled = false;
    const image = new Image();
    if (new URL(thumbnail, window.location.href).origin !== window.location.origin) image.crossOrigin = 'anonymous';
    image.src = thumbnail;
    void image.decode()
      .then(() => getColorFromImage(image))
      .then((color) => {
        if (!isCancelled && HEX_COLOR.test(color)) setExtractedColor(color);
      })
      .catch(() => undefined);

    return () => { isCancelled = true; };
  }, [isGenerated, thumbnail]);

  return isGenerated ? generatedColor : extractedColor;
}
