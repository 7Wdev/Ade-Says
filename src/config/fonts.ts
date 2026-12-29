import { fontProviders } from 'astro/config';
import { ARTICLE_LANGUAGES } from '../features/article/article-languages.ts';
import { GREETINGS } from '../features/home/hero/greetings.ts';
import { materialSymbols } from '../lib/assets/material-symbols-provider.ts';

/** All characters of the interface and the English articles. The full fonts load only when needed. */
const CORE_GLYPHS = [
  // WebKit looks up line breaks too, and would load the full font for them.
  '\n',
  ...Array.from({ length: 0x7f - 0x20 }, (_, index) => String.fromCodePoint(0x20 + index)),
  ...'\u00a0\u200b©·×–—‘’“”•…',
];

/** Icons outside the blog and the articles. */
const CORE_SYMBOLS = [
  'arrow_back',
  'arrow_forward',
  'close',
  'description',
  'headphones',
  'layers',
  'menu',
];

const SYMBOLS = [
  ...CORE_SYMBOLS,
  'bookmark',
  'check',
  'chevron_left',
  'chevron_right',
  'content_copy',
  'data_object',
  'error',
  'graphic_eq',
  'ios_share',
  'link',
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

const provider = fontProviders.google();
const variableAxis = { opsz: [['8', '144'] as [string, string]] };

const robotoFlex = {
  name: 'Roboto Flex',
  options: { experimental: { variableAxis } },
  provider,
  styles: ['normal'] as const,
  subsets: ['latin', 'latin-ext'],
  weights: ['300 1000'],
};

const playfairDisplay = {
  name: 'Playfair Display',
  provider,
  styles: ['normal', 'italic'] as const,
  weights: ['400 900'],
};

const notoSansArabic = {
  name: 'Noto Sans Arabic',
  provider,
  styles: ['normal'] as const,
  subsets: ['arabic'],
  weights: ['300 800'],
};

const materialSymbolsRounded = {
  fallbacks: ['sans-serif'],
  name: 'Material Symbols Rounded',
  provider: materialSymbols(),
  styles: ['normal'] as const,
  subsets: ['latin'],
  weights: ['400 500'],
};

const onlyGlyphs = (glyphs: string[]) => ({ experimental: { glyphs } });

function onlyGreeting(language: string) {
  return onlyGlyphs(GREETINGS.filter(({ lang }) => lang === language).flatMap(({ text }) => [...text]));
}

export const fonts = [
  {
    ...robotoFlex,
    cssVariable: '--font-body-core',
    fallbacks: [],
    options: { experimental: { glyphs: CORE_GLYPHS, variableAxis } },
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
    ...playfairDisplay,
    cssVariable: '--font-display-core',
    fallbacks: [],
    options: onlyGlyphs(CORE_GLYPHS),
    subsets: ['latin'],
  },
  {
    ...playfairDisplay,
    cssVariable: '--font-display',
    fallbacks: ['serif'],
    subsets: ['cyrillic', 'latin', 'latin-ext'],
  },
  {
    ...notoSansArabic,
    cssVariable: '--font-arabic',
    fallbacks: ['sans-serif'],
    subsets: ['arabic', 'latin'],
  },
  {
    ...notoSansArabic,
    cssVariable: '--font-arabic-language-label',
    fallbacks: [],
    // Without its own space, the browser would load the full family for the line height.
    options: onlyGlyphs([...ARTICLE_LANGUAGES.ar.label, ' ']),
  },
  {
    ...notoSansArabic,
    cssVariable: '--font-arabic-greeting',
    fallbacks: ['sans-serif'],
    options: onlyGreeting('ar'),
  },
  {
    cssVariable: '--font-hebrew',
    fallbacks: ['sans-serif'],
    name: 'Noto Sans Hebrew',
    provider,
    styles: ['normal'],
    subsets: ['hebrew', 'latin'],
    weights: ['300 900'],
  },
  {
    ...playfairDisplay,
    cssVariable: '--font-portuguese-greeting',
    fallbacks: [],
    options: onlyGreeting('pt'),
    styles: ['italic'],
    subsets: ['latin'],
  },
  {
    ...playfairDisplay,
    cssVariable: '--font-russian-greeting',
    fallbacks: [],
    options: onlyGreeting('ru'),
    styles: ['italic'],
    subsets: ['cyrillic'],
  },
  {
    ...materialSymbolsRounded,
    cssVariable: '--font-symbols',
    options: { glyphs: SYMBOLS },
  },
  {
    ...materialSymbolsRounded,
    cssVariable: '--font-core-symbols',
    options: { glyphs: CORE_SYMBOLS },
  },
];
