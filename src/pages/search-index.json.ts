import type { APIRoute } from 'astro';
import { allPosts } from '../lib/content/post-repository';
import type { SearchIndexDocument } from '../types/search';

export const prerender = true;

export const GET: APIRoute = () => {
  const documents: SearchIndexDocument[] = allPosts.map((post) => ({
    content: post.content,
    meta: post.meta,
  }));

  return new Response(JSON.stringify(documents), {
    headers: {
      'Cache-Control': 'public, max-age=0, must-revalidate',
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
};
