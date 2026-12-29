import type { HTMLAttributes } from 'react';

const HEX_COLOR = /^#(?:[\da-f]{3}|[\da-f]{6})$/i;

/** Hex colors get a chip with a swatch. */
export function InlineCode({ children, ...props }: HTMLAttributes<HTMLElement>) {
  const text = String(children).trim();
  if (!HEX_COLOR.test(text)) return <code {...props}>{children}</code>;

  const color = text.toUpperCase();
  return (
    <span className="article-hex-chip">
      <span className="article-hex-chip-code">{color}</span>
      <span aria-hidden="true" className="article-hex-chip-swatch" style={{ backgroundColor: color }} />
    </span>
  );
}
