import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import type { AstroIntegration } from 'astro';

const MODULE_SCRIPT = /<script\b[^>]*\btype="module"[^>]*\bsrc="([^"]+)"/g;
const ISLAND = /<astro-island\b[^>]*>/g;
const ISLAND_URL = /\b(?:component|renderer)-url="([^"]+)"/g;
const WORKER_URL = /new Worker\(new URL\([`'"]([^`'"]+)/g;

/** Preloads the whole module graph of a page, so slow connections skip the round trips in between. */
export function modulePreloads({ routes }: { routes: readonly string[] }): AstroIntegration {
  const staticImports = new Map<string, readonly string[]>();
  const workers = new Map<string, readonly string[]>();
  let base = '/';

  const addDependencies = (url: string, found: Set<string>) => {
    for (const dependency of staticImports.get(url) ?? []) {
      if (found.has(dependency)) continue;
      found.add(dependency);
      addDependencies(dependency, found);
    }
  };

  return {
    name: 'module-preloads',
    hooks: {
      'astro:config:setup'({ updateConfig }) {
        updateConfig({
          vite: {
            plugins: [{
              name: 'module-preloads:graph',
              applyToEnvironment: ({ name }) => name === 'client',
              writeBundle(_options, bundle) {
                for (const chunk of Object.values(bundle)) {
                  if (chunk.type !== 'chunk') continue;
                  const url = base + chunk.fileName;
                  staticImports.set(url, chunk.imports.map((fileName) => base + fileName));
                  workers.set(url, Array.from(chunk.code.matchAll(WORKER_URL), ([, worker]) => worker!));
                }
              },
            }],
          },
        });
      },
      'astro:config:done'({ config }) {
        base = config.base.endsWith('/') ? config.base : `${config.base}/`;
      },
      async 'astro:build:done'({ assets }) {
        const pages = routes.flatMap((route) => {
          const files = assets.get(route)?.filter(({ pathname }) => pathname.endsWith('.html'));
          if (!files?.length) throw new Error(`No page was built for the module preload route ${route}.`);
          return files;
        });

        await Promise.all(pages.map(async (page) => {
          const path = fileURLToPath(page);
          const html = await readFile(path, 'utf8');
          const scripts = Array.from(html.matchAll(MODULE_SCRIPT), ([, url]) => url!);
          const islands = (html.match(ISLAND) ?? [])
            .flatMap((tag) => Array.from(tag.matchAll(ISLAND_URL), ([, url]) => url!));
          const modules = new Set(islands);
          for (const url of [...islands, ...scripts]) addDependencies(url, modules);
          for (const url of [...scripts, ...modules]) for (const worker of workers.get(url) ?? []) modules.add(worker);
          // Scripts in the body come after the pictures, so preload those too.
          const head = html.slice(0, html.indexOf('</head>'));
          for (const url of scripts) {
            if (head.includes(`src="${url}"`)) modules.delete(url);
            else modules.add(url);
          }
          const links = Array.from(modules, (url) => `<link rel="modulepreload" href="${url}">`).join('');
          await writeFile(path, html.replace('</head>', () => `${links}</head>`));
        }));
      },
    },
  };
}
