import type { PostSummary } from '@/types/content';

const CARD_COLORS = [
  'mag-color-dark',
  'mag-color-yellow',
  'mag-color-green',
  'mag-color-orange',
  'mag-color-brown',
  'mag-color-lilac',
  'mag-color-red',
  'mag-color-pink',
  'mag-color-blue',
  'mag-color-teal',
  'mag-color-glass',
] as const;

/** Posts without a picture take turns through the colors. */
export function getCardColorClass({ meta }: PostSummary, index: number) {
  return meta.thumbnail ? 'has-thumbnail' : CARD_COLORS[index % CARD_COLORS.length];
}
