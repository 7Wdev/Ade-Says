import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import type { AstroIntegration } from 'astro';

const MODULE_SCRIPT = /<script\b[^>]*\btype="module"[^>]*\bsrc="([^"]+)"/g;
const ISLAND = /<astro-island\b[^>]*>/g;
const ISLAND_URL = /\b(?:component|renderer)-url="([^"]+)"/g;

/**
 * Lists the modules that a page's scripts and islands import in its head. Without the list, a browser
 * finds each level of imports only after downloading the level above it, one round trip at a time.
 *
 * Name only routes that measure faster with it. Where the largest element is a photo, the earlier
 * modules take bandwidth from that photo and delay it.
 */
export function modulePreloads({ routes }: { routes: readonly string[] }): AstroIntegration {
  const staticImports = new Map<string, readonly string[]>();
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
                  staticImports.set(base + chunk.fileName, chunk.imports.map((fileName) => base + fileName));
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
          // The browser already finds the scripts themselves while parsing the page.
          for (const url of scripts) modules.delete(url);
          const links = Array.from(modules, (url) => `<link rel="modulepreload" href="${url}">`).join('');
          await writeFile(path, html.replace('</head>', () => `${links}</head>`));
        }));
      },
    },
  };
}
