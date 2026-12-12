import { M3eShapeElement, type ShapeName } from '@m3e/web/shape';

/** Reads Material's generated polygons at build time so the first paint uses the final crop. */
export function buildTopicShapeStyles(names: readonly ShapeName[]) {
  const [, shapeStyles] = M3eShapeElement.styles;
  if (!Array.isArray(shapeStyles)) throw new Error('The Material shape stylesheet format has changed.');
  const polygons = new Map(shapeStyles.map((style) => {
    const cssText = 'cssText' in style ? style.cssText : '';
    const match = /^:host\(\[name="([^"]+)"\]\) \.wrapper \{ clip-path: (polygon\([^)]+\)); \}$/.exec(cssText);
    if (!match) throw new Error('The Material shape stylesheet format has changed.');
    return [match[1], match[2].replaceAll(', ', ',')];
  }));

  return [...new Set(names)].map((name) => {
    const polygon = polygons.get(name);
    if (!polygon) throw new Error(`Material shape "${name}" is missing.`);
    return `.gallery-panel-mask[data-shape="${name}"]{clip-path:${polygon}}`;
  }).join('');
}
