import { createHash } from 'node:crypto';
import type { FontProvider } from 'astro';

// Google picks the file format by browser. This one gets WOFF2.
const USER_AGENT = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';

type SymbolOptions = { glyphs: readonly string[] };

/**
 * Google's icon fonts with only the settings this site draws: optical size 24, normal grade, and
 * weights 400 and 500, both outlined and filled. The outlines are the same as in the full font that
 * Astro's own provider requests, and the file is a third of its size.
 */
export function materialSymbols(): FontProvider<SymbolOptions> {
  let fetchCss: ((url: string) => Promise<string>) | undefined;

  return {
    name: 'material-symbols',
    init({ fetch, storage }) {
      // The build cache ignores the query of a key, so the address itself would mix up the icon sets.
      fetchCss = (url) => storage.getItem(`${createHash('sha256').update(url).digest('hex')}.css`, async () => (
        (await fetch(url, { headers: { 'user-agent': USER_AGENT } })).text()
      ));
    },
    async resolveFont({ familyName, options }) {
      const family = `${familyName.replaceAll(' ', '+')}:opsz,wght,FILL,GRAD@24,400..500,0..1,0`;
      const icons = [...options?.glyphs ?? []].sort().join(',');
      const css = await fetchCss?.(`https://fonts.googleapis.com/css2?family=${family}&icon_names=${icons}`);
      const url = /src: url\(([^)]+)\) format\('woff2'\)/.exec(css ?? '')?.[1];
      if (!url) throw new Error(`Google returned no font file for ${familyName}.`);
      return { fonts: [{ src: [{ url, format: 'woff2' }], style: 'normal', weight: [400, 500] }] };
    },
  };
}
