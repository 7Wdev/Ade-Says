import { fromRoot } from '../project-files.mjs';
import { openBuiltSite } from './built-site.mjs';

/** Gzip bytes a page may load at the start. */
const BUDGETS = {
  '/': { javascript: 75_000 },
  '/blog': { javascript: 100_000 },
  '/portfolio': { javascript: 65_000 },
  '/post/01-my-first-post': { javascript: 245_000, markup: 20_000, css: 30_000 },
  '/post/02-steganography': { javascript: 245_000, markup: 60_000, css: 30_000 },
};

/** Pages without React. */
const STATIC_PAGES = ['/', '/blog', '/portfolio'];
const DETAIL_PAGE_STYLES = ['.article-content', '.photo-lightbox', '.gallery-photo-shell', '.katex'];

/** Things only other pages need. */
const FORBIDDEN_ON_HOME = [
  'OneSignalSDK',
  'giscus.app',
  'search-index.json',
  'katex',
  'tikz',
  'freiburg-strassburg-colmar-munich',
  'Histiaeus',
];

// The lightbox uses the prefixed property alone on purpose.
const LIGHTBOX_STYLES = /@keyframes lightbox(?:In|Out)\{(?:[^{}]*\{[^{}]*\})*\}|\.photo-lightbox\{[^{}]*\}/g;
const SAFARI_ONLY_BACKDROP = /-webkit-backdrop-filter:([^;}]*)(?!;backdrop-filter:)[;}]/g;

const site = openBuiltSite(fromRoot('dist'));
const failures = [];

for (const [route, budget] of Object.entries(BUDGETS)) {
  const { modules, sizes } = site.readPage(route);
  const report = Object.entries(sizes).map(([kind, size]) => `${kind} ${(size / 1000).toFixed(1).padStart(6)} kB`);
  console.log(route.padEnd(24), report.join('  '));

  for (const [kind, limit] of Object.entries(budget)) {
    if (sizes[kind] > limit) failures.push(`${route} loads ${sizes[kind]} bytes of ${kind}. The limit is ${limit}.`);
  }
  if (route.startsWith('/post/') && ![...modules.keys()].some((url) => url.includes('/ArticlePage.'))) {
    failures.push(`${route} does not load the reader, so its sizes mean nothing.`);
  }
}

for (const route of STATIC_PAGES) {
  const { css, hasIslands } = site.readPage(route);
  if (hasIslands) failures.push(`${route} hydrates a React component.`);
  for (const selector of DETAIL_PAGE_STYLES) {
    if (css.includes(selector)) failures.push(`${route} includes styles of a detail page: ${selector}.`);
  }
}

for (const route of ['/', '/blog', '/photography', '/photography/crete', '/post/02-steganography']) {
  const css = site.readPage(route).css.replace(LIGHTBOX_STYLES, '');
  for (const [, value] of css.matchAll(SAFARI_ONLY_BACKDROP)) {
    failures.push(`${route} has a backdrop filter for Safari only: ${value}. List the prefixed property first.`);
  }
}

const home = site.readPage('/');
const homeSource = [home.html, ...home.modules.values()].join('\n').toLowerCase();
for (const text of FORBIDDEN_ON_HOME) {
  if (homeSource.includes(text.toLowerCase())) failures.push(`The home page loads something it does not need: ${text}.`);
}

if (failures.length > 0) {
  console.error(`\nBundle check failed:\n- ${failures.join('\n- ')}`);
  process.exitCode = 1;
} else {
  console.log('\nBundle check passed.');
}
