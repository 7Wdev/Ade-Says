import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, normalize, relative, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

const PROJECT_ROOT = resolve(import.meta.dirname, '..');
const DIST_DIRECTORY = join(PROJECT_ROOT, 'dist');

const ROUTE_BUDGETS = [
  {
    htmlPath: 'index.html',
    label: 'home',
    legacyInitialJavaScriptGzipBytes: 254_202,
    maxInitialJavaScriptGzipBytes: 100_000,
    minimumLegacyReduction: 0.6,
  },
  {
    htmlPath: join('blog', 'index.html'),
    label: 'blog-before-search',
    legacyInitialJavaScriptGzipBytes: 242_847,
    maxInitialJavaScriptGzipBytes: 100_000,
    minimumLegacyReduction: 0.6,
  },
  {
    htmlPath: join('portfolio', 'index.html'),
    label: 'portfolio',
    legacyInitialJavaScriptGzipBytes: 180_252,
    maxInitialJavaScriptGzipBytes: 120_000,
    minimumLegacyReduction: 0.5,
  },
];

const HOME_FORBIDDEN_SIGNATURES = [
  'OneSignalSDK',
  'giscus.app',
  'search-index.json',
  'katex',
  'tikz',
  'freiburg-strassburg-colmar-munich',
  'Histiaeus',
];

const DETAIL_ROUTE_STYLES = ['.article-content', '.photo-lightbox', '.gallery-photo-shell', '.katex'];

function gzipSize(content) {
  return gzipSync(content, { level: 9 }).byteLength;
}

function readDistAsset(publicPath) {
  const normalizedPublicPath = publicPath.split(/[?#]/, 1)[0].replace(/^\//, '');
  const absolutePath = normalize(join(DIST_DIRECTORY, normalizedPublicPath));
  const relativePath = relative(DIST_DIRECTORY, absolutePath);

  if (relativePath.startsWith('..') || !existsSync(absolutePath)) {
    throw new Error(`Build asset is missing or outside dist: ${publicPath}`);
  }

  return {
    absolutePath,
    content: readFileSync(absolutePath),
    publicPath: `/${relativePath.replace(/\\/g, '/')}`,
  };
}

function getAttribute(tag, attribute) {
  return new RegExp(`\\b${attribute}=["']([^"']+)["']`, 'i').exec(tag)?.[1];
}

function collectHtmlModuleRoots(html) {
  const roots = new Set();
  const moduleScriptPattern = /<script\b[^>]*\btype=["']module["'][^>]*>/gi;

  for (const match of html.matchAll(moduleScriptPattern)) {
    const source = getAttribute(match[0], 'src');
    if (source?.startsWith('/_astro/')) {
      roots.add(source);
    }
  }

  const islandPattern = /<astro-island\b[^>]*>/gi;
  for (const match of html.matchAll(islandPattern)) {
    if (getAttribute(match[0], 'client') !== 'load') {
      continue;
    }

    for (const attribute of ['component-url', 'renderer-url']) {
      const source = getAttribute(match[0], attribute);
      if (source?.startsWith('/_astro/')) {
        roots.add(source);
      }
    }
  }

  return roots;
}

function collectStaticModuleGraph(rootPaths) {
  const modules = new Map();
  const pendingPaths = [...rootPaths];
  const staticImportPattern = /(?:\bimport\s*(?!\()(?:(?:[^"']*?\bfrom\s*)?)|\bexport\s+[^"']*?\bfrom\s*)["']([^"']+)["']/g;
  const workerPathPattern = /\bnew Worker\(\s*new URL\(\s*(["'`])(\/_astro\/[^"'`]+)\1/g;

  while (pendingPaths.length > 0) {
    const publicPath = pendingPaths.pop();
    if (!publicPath || modules.has(publicPath)) {
      continue;
    }

    const asset = readDistAsset(publicPath);
    modules.set(asset.publicPath, asset);
    const source = asset.content.toString('utf8');

    for (const match of source.matchAll(staticImportPattern)) {
      const specifier = match[1];
      if (!specifier.startsWith('.')) {
        continue;
      }

      const dependencyPath = join(dirname(asset.publicPath), specifier).replace(/\\/g, '/');
      pendingPaths.push(dependencyPath.startsWith('/') ? dependencyPath : `/${dependencyPath}`);
    }

    for (const [, , workerPath] of source.matchAll(workerPathPattern)) {
      pendingPaths.push(workerPath);
    }
  }

  return modules;
}

function collectStylesheets(html) {
  const stylesheets = new Map();
  const stylesheetPattern = /<link\b[^>]*\brel=["']stylesheet["'][^>]*>/gi;

  for (const match of html.matchAll(stylesheetPattern)) {
    const href = getAttribute(match[0], 'href');
    if (href?.startsWith('/_astro/')) {
      const asset = readDistAsset(href);
      stylesheets.set(asset.publicPath, asset);
    }
  }

  return stylesheets;
}

function analyzeRoute(route) {
  const absoluteHtmlPath = join(DIST_DIRECTORY, route.htmlPath);
  if (!existsSync(absoluteHtmlPath)) {
    throw new Error(`Run the production build before bundle checks: ${route.htmlPath} is missing.`);
  }

  const htmlBuffer = readFileSync(absoluteHtmlPath);
  const html = htmlBuffer.toString('utf8');
  const modules = collectStaticModuleGraph(collectHtmlModuleRoots(html));
  const stylesheets = collectStylesheets(html);
  // Include executable inline code in the JS budget even though it travels with the HTML.
  const inlineCode = Array.from(html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi))
    .filter(([, attributes]) => {
      const type = getAttribute(attributes, 'type');
      return !getAttribute(attributes, 'src') && (!type || type === 'module' || type.endsWith('/javascript'));
    })
    .map(([, , code]) => code)
    .join('\n');
  const javascriptGzipBytes = [...modules.values()]
    .reduce((total, asset) => total + gzipSize(asset.content), inlineCode ? gzipSize(inlineCode) : 0);
  const inlineStyles = Array.from(html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi), ([, css]) => css).join('\n');
  const stylesheetGzipBytes = [...stylesheets.values()]
    .reduce((total, asset) => total + gzipSize(asset.content), inlineStyles ? gzipSize(inlineStyles) : 0);

  return {
    ...route,
    html,
    inlineStyles,
    htmlGzipBytes: gzipSize(htmlBuffer),
    markupGzipBytes: gzipSize(html.replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')),
    javascriptGzipBytes,
    javascriptModules: [...modules.keys()].sort(),
    stylesheetGzipBytes,
    stylesheets: [...stylesheets.keys()].sort(),
  };
}

function formatKilobytes(bytes) {
  return `${(bytes / 1024).toFixed(1)} kB`;
}

const analyses = ROUTE_BUDGETS.map(analyzeRoute);
const failures = [];

// Bound the parser savings on both a prose page and a math-heavy page. Count the
// markup separately because it carries compiled elements for both languages. Its
// embedded styles have their own limit, so neither can hide growth in the other.
const MAX_READER_STYLES = 30_000;
for (const [slug, maxMarkup] of [['01-my-first-post', 20_000], ['02-steganography', 60_000]]) {
  const reader = analyzeRoute({ htmlPath: join('post', slug, 'index.html') });
  if (!reader.javascriptModules.some(path => path.includes('ArticlePage.'))) {
    failures.push(`${slug} reader entry missing from the module graph.`);
  }
  if (reader.javascriptGzipBytes > 245_000 || reader.markupGzipBytes > maxMarkup || reader.stylesheetGzipBytes > MAX_READER_STYLES) {
    failures.push(`${slug} exceeds its article JavaScript, markup or style budget.`);
  }
  process.stdout.write(
    `${slug} HTML ${formatKilobytes(reader.htmlGzipBytes)} | markup ${formatKilobytes(reader.markupGzipBytes)} | `
    + `CSS ${formatKilobytes(reader.stylesheetGzipBytes)} | initial JS ${formatKilobytes(reader.javascriptGzipBytes)}\n`,
  );
}

for (const analysis of analyses) {
  const legacyReduction = 1 - (
    analysis.javascriptGzipBytes / analysis.legacyInitialJavaScriptGzipBytes
  );

  if (analysis.javascriptGzipBytes > analysis.maxInitialJavaScriptGzipBytes) {
    failures.push(
      `${analysis.label} initial JavaScript is ${formatKilobytes(analysis.javascriptGzipBytes)}; `
      + `budget is ${formatKilobytes(analysis.maxInitialJavaScriptGzipBytes)}.`,
    );
  }

  if (legacyReduction < analysis.minimumLegacyReduction) {
    failures.push(
      `${analysis.label} reduced initial JavaScript by ${(legacyReduction * 100).toFixed(1)}%; `
      + `required reduction is ${(analysis.minimumLegacyReduction * 100).toFixed(0)}%.`,
    );
  }

  if (/<astro-island\b/i.test(analysis.html)) {
    failures.push(`${analysis.label} unexpectedly hydrates a framework island.`);
  }

  const routeStyles = [
    analysis.inlineStyles,
    ...analysis.stylesheets.map((publicPath) => readDistAsset(publicPath).content.toString('utf8')),
  ].join('\n');
  for (const selector of DETAIL_ROUTE_STYLES) {
    if (routeStyles.includes(selector)) {
      failures.push(`${analysis.label} includes detail-route styles for ${selector}.`);
    }
  }

  process.stdout.write(
    `${analysis.label.padEnd(18)} HTML ${formatKilobytes(analysis.htmlGzipBytes).padStart(9)} | `
    + `initial JS ${formatKilobytes(analysis.javascriptGzipBytes).padStart(9)} | `
    + `CSS ${formatKilobytes(analysis.stylesheetGzipBytes).padStart(9)} | `
    + `${(legacyReduction * 100).toFixed(1)}% less JS\n`,
  );
}

// The CSS minifier removes a standard property that precedes its prefixed copy. Only Safari reads the
// copy, so Chrome, Edge and Firefox would silently lose the effect. The lightbox leaves it out on purpose.
const LIGHTBOX_BACKDROP = /@keyframes lightbox(?:In|Out)\{(?:[^{}]*\{[^{}]*\})*\}|\.photo-lightbox\{[^{}]*\}/g;
for (const htmlPath of ['index.html', ...['blog', 'photography', 'photography/crete', 'post/02-steganography']
  .map((route) => join(route, 'index.html'))]) {
  const { inlineStyles } = analyzeRoute({ htmlPath });
  for (const [, value] of inlineStyles.replace(LIGHTBOX_BACKDROP, '')
    .matchAll(/-webkit-backdrop-filter:([^;}]*)(?!;backdrop-filter:)[;}]/g)) {
    failures.push(`${htmlPath} has a backdrop filter for Safari only: ${value}. List the prefixed property first.`);
  }
}

const homeAnalysis = analyses.find((analysis) => analysis.label === 'home');
if (homeAnalysis) {
  const homeInitialSource = [
    homeAnalysis.html,
    ...homeAnalysis.javascriptModules.map((publicPath) => readDistAsset(publicPath).content.toString('utf8')),
  ].join('\n');

  for (const signature of HOME_FORBIDDEN_SIGNATURES) {
    if (homeInitialSource.toLowerCase().includes(signature.toLowerCase())) {
      failures.push(`home initial route contains forbidden route-scoped signature: ${signature}`);
    }
  }
}

if (failures.length > 0) {
  process.stderr.write(`\nBundle budget failed:\n- ${failures.join('\n- ')}\n`);
  process.exitCode = 1;
} else {
  process.stdout.write('\nBundle budgets and home route-isolation checks passed.\n');
}
