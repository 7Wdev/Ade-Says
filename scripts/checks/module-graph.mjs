// Lists what a built module loads: node scripts/checks/module-graph.mjs /_astro/<file>.js
import { fromRoot } from '../project-files.mjs';
import { gzipSize, openBuiltSite } from './built-site.mjs';

const roots = process.argv.slice(2);
if (roots.length === 0) throw new Error('Name at least one file of the build, such as /_astro/ArticlePage.abc.js.');

const modules = Array.from(openBuiltSite(fromRoot('dist')).collectModules(roots), ([url, code]) => [url, gzipSize(code)]);
for (const [url, size] of modules.sort(([, a], [, b]) => b - a)) console.log(url.padEnd(64), size);
console.log('Total gzip bytes'.padEnd(64), modules.reduce((total, [, size]) => total + size, 0));
