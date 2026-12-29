import react from '@astrojs/react';
import { defineConfig } from 'astro/config';
import { fonts } from './src/config/fonts.ts';
import { modulePreloads } from './src/lib/assets/module-preloads.ts';

export default defineConfig({
  site: 'https://ade-says.vercel.app',
  output: 'static',
  trailingSlash: 'never',
  prefetch: true,
  compressHTML: true,
  build: { inlineStylesheets: 'always' },
  fonts,
  image: {
    service: { entrypoint: './src/lib/assets/image-service.ts', config: {} },
  },
  integrations: [
    react(),
    modulePreloads({
      routes: ['/', '/blog', '/photography', '/photography/[catalogSlug]', '/portfolio'],
    }),
  ],
  markdown: {
    syntaxHighlight: { type: 'shiki', excludeLangs: ['html-live', 'tikz'] },
  },
});
