import { existsSync, readFileSync } from 'node:fs';
import { posix, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

const STATIC_IMPORT = /(?:\bimport\s*(?!\()(?:(?:[^"']*?\bfrom\s*)?)|\bexport\s+[^"']*?\bfrom\s*)["']([^"']+)["']/g;
const WORKER = /\bnew Worker\(\s*new URL\(\s*(["'`])(\/_astro\/[^"'`]+)\1/g;
const MODULE_SCRIPT = /<script\b[^>]*\btype="module"[^>]*>/g;
const ISLAND = /<astro-island\b[^>]*>/g;
const SCRIPT = /<script\b([^>]*)>([\s\S]*?)<\/script>/g;
const STYLE = /<style\b[^>]*>([\s\S]*?)<\/style>/g;

export const gzipSize = (content) => (content ? gzipSync(content, { level: 9 }).byteLength : 0);
const sum = (numbers) => numbers.reduce((total, number) => total + number, 0);

const getAttribute = (tag, name) => new RegExp(`\\b${name}="([^"]+)"`).exec(tag)?.[1];
const isBuiltFile = (url) => url?.startsWith('/_astro/');

/** Reads the production build in `directory`. */
export function openBuiltSite(directory) {
  const read = (url) => {
    const path = resolve(directory, `.${url}`);
    if (!existsSync(path)) throw new Error(`${url} is missing. Run npm run build first.`);
    return readFileSync(path, 'utf8');
  };

  /** All modules the given ones need at once, workers included. */
  const collectModules = (roots) => {
    const modules = new Map();
    const pending = [...roots];
    while (pending.length > 0) {
      const url = pending.pop();
      if (modules.has(url)) continue;

      const code = read(url);
      modules.set(url, code);
      for (const [, path] of code.matchAll(STATIC_IMPORT)) {
        if (path.startsWith('.')) pending.push(posix.join(posix.dirname(url), path));
      }
      for (const [, , worker] of code.matchAll(WORKER)) pending.push(worker);
    }
    return modules;
  };

  const readPage = (route) => {
    const html = read(posix.join('/', route, 'index.html'));
    const scripts = Array.from(html.matchAll(MODULE_SCRIPT), ([tag]) => getAttribute(tag, 'src'));
    const islands = Array.from(html.matchAll(ISLAND), ([tag]) => tag)
      .filter((tag) => getAttribute(tag, 'client') === 'load')
      .flatMap((tag) => [getAttribute(tag, 'component-url'), getAttribute(tag, 'renderer-url')]);
    const modules = collectModules([...scripts, ...islands].filter(isBuiltFile));

    const inlineCode = Array.from(html.matchAll(SCRIPT))
      .filter(([, attributes]) => !getAttribute(attributes, 'src') && !/\btype="(?!module")/.test(attributes))
      .map(([, , code]) => code)
      .join('\n');
    const css = Array.from(html.matchAll(STYLE), ([, content]) => content).join('\n');

    return {
      css,
      hasIslands: /<astro-island\b/.test(html),
      html,
      modules,
      sizes: {
        html: gzipSize(html),
        markup: gzipSize(html.replace(STYLE, '')),
        css: gzipSize(css),
        javascript: sum([gzipSize(inlineCode), ...Array.from(modules.values(), gzipSize)]),
      },
    };
  };

  return { collectModules, readPage };
}
