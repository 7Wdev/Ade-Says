import type { PostSummary } from '@/types/content';
import { allPosts } from './post-repository';

const MAX_PINNED_POSTS = 5;

export const allPostSummaries: PostSummary[] = allPosts.map(({ meta, pages }) => ({ meta, pageCount: pages.length }));

const getRank = ({ meta }: PostSummary) => meta.pinnedRank ?? Number.MAX_SAFE_INTEGER;

/** By rank. Posts with the same rank keep the newest first. */
export const pinnedPostSummaries = allPostSummaries
  .filter(({ meta }) => meta.pinned)
  .sort((a, b) => getRank(a) - getRank(b))
  .slice(0, MAX_PINNED_POSTS);
