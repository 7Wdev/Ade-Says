import type { APIRoute } from 'astro';
import { photoCatalogs } from '../generated/photo-catalogs';
import { allPosts } from '../lib/content/post-repository';
import { createSitemapEntries, serializeSitemap } from '../lib/seo/sitemap';

export const prerender = true;

export const GET: APIRoute = () => new Response(
  serializeSitemap(createSitemapEntries(allPosts, photoCatalogs)),
  {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
    },
  },
);
