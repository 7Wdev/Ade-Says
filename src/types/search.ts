import type { PostMeta } from './content';

export type SearchIndexDocument = {
  readonly content: string;
  readonly meta: PostMeta;
};

