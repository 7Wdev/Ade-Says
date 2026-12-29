import type { ImgHTMLAttributes } from 'react';

type ArticleImageProps = ImgHTMLAttributes<HTMLImageElement> & { 'data-webp-src'?: string };

export function ArticleImage({ alt = '', 'data-webp-src': webpSrc, style, ...props }: ArticleImageProps) {
  const width = Number(props.width);
  const height = Number(props.height);
  const size = width > 0 && height > 0
    ? { '--article-image-width': `${width}px`, aspectRatio: `auto ${width} / ${height}` }
    : undefined;
  const image = (
    <img
      {...props}
      data-intrinsic-size={size && ''}
      style={size ? { ...size, ...style } : style}
      alt={alt}
      decoding={props.decoding ?? 'async'}
      loading={props.loading ?? 'lazy'}
    />
  );
  if (!webpSrc) return image;

  return (
    <picture>
      <source srcSet={webpSrc} type="image/webp" />
      {image}
    </picture>
  );
}
