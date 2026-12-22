import react from '@astrojs/react';
import { defineConfig, fontProviders } from 'astro/config';
import { ARTICLE_LANGUAGE_LABELS } from './src/features/article/model/article-languages.ts';
import { GREETINGS } from './src/features/home/model/greetings.ts';

/** Keep each greeting's shaping tables and variable weights while requesting only its characters. */
function greetingOptions(language) {
  const glyphs = GREETINGS.filter(({ lang }) => lang === language).flatMap(({ text }) => [...text]);
  return { experimental: { glyphs } };
}
const robotoFlex = {
  name: 'Roboto Flex',
  options: {
    experimental: {
      variableAxis: { opsz: [['8', '144']] },
    },
  },
  provider: fontProviders.google(),
  styles: ['normal'],
  subsets: ['latin', 'latin-ext'],
  weights: ['300 1000'],
};

const materialSymbolGlyphs = [
  'arrow_back',
  'arrow_forward',
  'bookmark',
  'check',
  'chevron_left',
  'chevron_right',
  'close',
  'content_copy',
  'data_object',
  'description',
  'error',
  'graphic_eq',
  'headphones',
  'ios_share',
  'layers',
  'link',
  'menu',
  'mouse',
  'notifications',
  'notifications_active',
  'notifications_off',
  'pause',
  'play_arrow',
  'search',
  'touch_app',
  'tune',
];

const materialSymbols = {
  name: 'Material Symbols Rounded',
  provider: fontProviders.googleicons(),
  styles: ['normal'],
  subsets: ['latin'],
  weights: ['100 700'],
};

export default defineConfig({
  build: {
    inlineStylesheets: 'auto',
  },
  compressHTML: true,
  fonts: [
    {
      ...robotoFlex,
      cssVariable: '--font-body',
      fallbacks: ['sans-serif'],
    },
    {
      ...robotoFlex,
      cssVariable: '--font-article-body',
      fallbacks: ['Article Body Fallback', 'sans-serif'],
      optimizedFallbacks: false,
    },
    {
      cssVariable: '--font-display',
      fallbacks: ['serif'],
      name: 'Playfair Display',
      provider: fontProviders.google(),
      styles: ['normal', 'italic'],
      subsets: ['cyrillic', 'latin', 'latin-ext'],
      weights: ['400 900'],
    },
    {
      cssVariable: '--font-arabic',
      fallbacks: ['sans-serif'],
      name: 'Noto Sans Arabic',
      provider: fontProviders.google(),
      styles: ['normal'],
      subsets: ['arabic', 'latin'],
      weights: ['300 800'],
    },
    {
      cssVariable: '--font-arabic-language-label',
      fallbacks: [],
      name: 'Noto Sans Arabic',
      options: {
        experimental: {
          glyphs: [...ARTICLE_LANGUAGE_LABELS.ar],
        },
      },
      provider: fontProviders.google(),
      styles: ['normal'],
      subsets: ['arabic'],
      weights: ['300 800'],
    },
    {
      cssVariable: '--font-arabic-greeting',
      fallbacks: ['sans-serif'],
      name: 'Noto Sans Arabic',
      options: greetingOptions('ar'),
      provider: fontProviders.google(),
      styles: ['normal'],
      subsets: ['arabic'],
      weights: ['300 800'],
    },
    {
      cssVariable: '--font-hebrew',
      fallbacks: ['sans-serif'],
      name: 'Noto Sans Hebrew',
      provider: fontProviders.google(),
      styles: ['normal'],
      subsets: ['hebrew', 'latin'],
      weights: ['300 900'],
    },
    {
      cssVariable: '--font-russian-greeting',
      fallbacks: [],
      name: 'Playfair Display',
      options: greetingOptions('ru'),
      provider: fontProviders.google(),
      styles: ['italic'],
      subsets: ['cyrillic'],
      weights: ['400 900'],
    },
    {
      ...materialSymbols,
      cssVariable: '--font-symbols',
      fallbacks: ['sans-serif'],
      options: {
        experimental: {
          glyphs: materialSymbolGlyphs,
        },
      },
    },
    {
      ...materialSymbols,
      cssVariable: '--font-home-symbols',
      fallbacks: ['sans-serif'],
      options: {
        experimental: {
          glyphs: ['arrow_forward', 'close', 'description', 'headphones', 'layers', 'menu'],
        },
      },
    },
  ],
  image: {
    service: { entrypoint: './src/lib/assets/image-service.ts', config: {} },
  },
  integrations: [react()],
  markdown: {
    syntaxHighlight: { type: 'shiki', excludeLangs: ['html-live', 'tikz'] },
  },
  output: 'static',
  prefetch: true,
  site: 'https://ade-says.vercel.app',
  trailingSlash: 'never',
  vite: {
    build: {
      // Avoid blocking first paint on small route styles. Keep reader and math CSS cacheable.
      assetsInlineLimit(file, source) {
        if (file.endsWith('.css')) return source.byteLength <= 25 * 1024;
      },
    },
  },
});
