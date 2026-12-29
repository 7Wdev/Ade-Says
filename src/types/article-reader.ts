export type ReaderNode = string | [tag: string, attributes: Record<string, unknown> | null, children: ReaderNode[]];

export type ReaderWidth = 'compact' | 'regular' | 'wide';

export interface ReaderHeading {
  label: string;
  level: 1 | 2 | 3 | 4 | 5 | 6;
}

export interface ReaderBlock {
  id: string;
  isHeadingOnly: boolean;
  /** Estimated before the block is rendered. */
  heights: Record<ReaderWidth, number>;
  nodes: ReaderNode[];
}

export interface ReaderDocument {
  blocks: ReaderBlock[];
  headings: ReaderHeading[];
  hasMath: boolean;
  /** Part of the stored bookmark key. */
  length: number;
}
