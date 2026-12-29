import { createHash } from 'node:crypto';
import type { FontProvider } from 'astro';

// Google sends WOFF2 only to modern browsers.
const USER_AGENT = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';

type SymbolOptions = { glyphs: readonly string[] };

/** Google's icon font with only the axes this site uses, a third of the usual size. */
export function materialSymbols(): FontProvider<SymbolOptions> {
  let fetchCss: ((url: string) => Promise<string>) | undefined;

  return {
    name: 'material-symbols',
    init({ fetch, storage }) {
      // Astro's cache ignores queries, so hash the whole URL.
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
