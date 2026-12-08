import { getColorFromImage } from '@m3e/web/theme';
import { useEffect, useState } from 'react';

const ARTICLE_THEME_FALLBACK_COLOR = '#6750a4';
const articleThemeColorCache = new Map<string, string>();

/** Resolves an article palette from generated metadata or the cover image. */
export function useArticleThemeColor(thumbnail?: string, generatedColor?: string) {
  const [resolvedTheme, setResolvedTheme] = useState({
    color: ARTICLE_THEME_FALLBACK_COLOR,
    thumbnail: '',
  });
  const precomputedColor = generatedColor && /^#[0-9a-f]{6}$/i.test(generatedColor)
    ? generatedColor
    : undefined;
  const cachedColor = precomputedColor ?? (
    thumbnail ? articleThemeColorCache.get(thumbnail) : undefined
  );
  const color = !thumbnail
    ? ARTICLE_THEME_FALLBACK_COLOR
    : cachedColor ?? (
      resolvedTheme.thumbnail === thumbnail
        ? resolvedTheme.color
        : ARTICLE_THEME_FALLBACK_COLOR
    );

  useEffect(() => {
    if (!thumbnail) {
      return undefined;
    }

    if (precomputedColor) {
      articleThemeColorCache.set(thumbnail, precomputedColor);
      return undefined;
    }

    if (articleThemeColorCache.has(thumbnail)) {
      return undefined;
    }

    let cancelled = false;
    let extractionStarted = false;
    const image = new Image();
    image.decoding = 'async';

    try {
      const imageUrl = new URL(thumbnail, window.location.href);

      if (imageUrl.origin !== window.location.origin) {
        image.crossOrigin = 'anonymous';
      }
    } catch {
      // The image element can resolve nonstandard browser URLs directly.
    }

    const extractThemeColor = () => {
      if (extractionStarted || cancelled || image.naturalWidth === 0) {
        return;
      }

      extractionStarted = true;
      void getColorFromImage(image)
        .then((nextColor) => {
          if (!/^#[0-9a-f]{6}$/i.test(nextColor)) {
            return;
          }

          articleThemeColorCache.set(thumbnail, nextColor);

          if (!cancelled) {
            setResolvedTheme({ color: nextColor, thumbnail });
          }
        })
        .catch(() => {
          // The accessible fallback remains active when image extraction fails.
        });
    };

    image.addEventListener('load', extractThemeColor, { once: true });
    image.src = thumbnail;

    if (image.complete) {
      extractThemeColor();
    }

    return () => {
      cancelled = true;
      image.removeEventListener('load', extractThemeColor);
    };
  }, [precomputedColor, thumbnail]);

  return color;
}
