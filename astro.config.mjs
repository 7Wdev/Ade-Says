import react from '@astrojs/react';
import { defineConfig, fontProviders } from 'astro/config';
import { ARTICLE_LANGUAGE_LABELS } from './src/features/article/model/article-languages.ts';
import { GREETINGS } from './src/features/home/model/greetings.ts';
import { materialSymbols as materialSymbolsProvider } from './src/lib/assets/material-symbols-provider.ts';
import { modulePreloads } from './src/lib/assets/module-preloads.ts';

/** Keep each greeting's shaping tables and variable weights while requesting only its characters. */
function greetingOptions(language) {
  const glyphs = GREETINGS.filter(({ lang }) => lang === language).flatMap(({ text }) => [...text]);
  return { experimental: { glyphs } };
}

/**
 * Every character the interface and English articles use. The core faces come first in their font
 * stacks and hold only these glyphs. The full families follow them, so any other character still
 * resolves to the same design, and downloads the full face only when it appears.
 */
const coreGlyphs = [
  // WebKit also looks up the line breaks inside a paragraph, and would fetch the full face for them.
  '\n',
  ...Array.from({ length: 0x7f - 0x20 }, (_, index) => String.fromCodePoint(0x20 + index)),
  ...'\u00a0\u200b©·×–—‘’“”•…',
];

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

/** The icons outside the blog and reader. One small face stays cached across these pages. */
const coreSymbolGlyphs = [
  'arrow_back',
  'arrow_forward',
  'close',
  'description',
  'headphones',
  'layers',
  'menu',
];

const materialSymbols = {
  name: 'Material Symbols Rounded',
  provider: materialSymbolsProvider(),
  styles: ['normal'],
  subsets: ['latin'],
  weights: ['400 500'],
};

export default defineConfig({
  build: {
    // A stylesheet request blocks the first paint for a round trip, and on a slow connection it also
    // shares bandwidth with the fonts and scripts. Every page carries its own styles instead.
    inlineStylesheets: 'always',
  },
  compressHTML: true,
  fonts: [
    {
      ...robotoFlex,
      cssVariable: '--font-body-core',
      fallbacks: [],
      options: {
        experimental: { ...robotoFlex.options.experimental, glyphs: coreGlyphs },
      },
      subsets: ['latin'],
    },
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
      cssVariable: '--font-display-core',
      fallbacks: [],
      name: 'Playfair Display',
      options: { experimental: { glyphs: coreGlyphs } },
      provider: fontProviders.google(),
      styles: ['normal', 'italic'],
      subsets: ['latin'],
      weights: ['400 900'],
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
          // Browsers take the line height from the face that has a space. Without one here, every
          // English article also downloads the 31 KB Latin face of the full Arabic family.
          glyphs: [...ARTICLE_LANGUAGE_LABELS.ar, ' '],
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
      cssVariable: '--font-portuguese-greeting',
      fallbacks: [],
      name: 'Playfair Display',
      options: greetingOptions('pt'),
      provider: fontProviders.google(),
      styles: ['italic'],
      subsets: ['latin'],
      weights: ['400 900'],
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
      options: { glyphs: materialSymbolGlyphs },
    },
    {
      ...materialSymbols,
      cssVariable: '--font-core-symbols',
      fallbacks: ['sans-serif'],
      options: { glyphs: coreSymbolGlyphs },
    },
  ],
  image: {
    service: { entrypoint: './src/lib/assets/image-service.ts', config: {} },
  },
  integrations: [react(), modulePreloads({
    // Not the articles. Their reader is larger than their cover and would delay it.
    routes: ['/', '/blog', '/photography', '/photography/[catalogSlug]', '/portfolio'],
  })],
  markdown: {
    syntaxHighlight: { type: 'shiki', excludeLangs: ['html-live', 'tikz'] },
  },
  output: 'static',
  prefetch: true,
  site: 'https://ade-says.vercel.app',
  trailingSlash: 'never',
});
