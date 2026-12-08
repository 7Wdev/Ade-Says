import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const posts = defineCollection({
  loader: glob({ base: './src/content/posts', deferRender: true, pattern: '**/*.md' }),
  schema: z.object({
    audioAr: z.string().optional(),
    audioEn: z.string().optional(),
    author: z.string().optional(),
    date: z.string().optional(),
    excerpt: z.string().optional(),
    excerptAr: z.string().optional(),
    pageTitle: z.string().optional(),
    pageTitleAr: z.string().optional(),
    pinned: z.union([z.boolean(), z.string(), z.number()]).optional(),
    pinnedRank: z.union([z.number(), z.string()]).optional(),
    tags: z.union([z.string(), z.array(z.string())]).optional(),
    thumbnail: z.string().optional(),
    title: z.string().optional(),
    titleAr: z.string().optional(),
    transcriptAr: z.string().optional(),
    transcriptEn: z.string().optional(),
  }),
});

export const collections = { posts };
