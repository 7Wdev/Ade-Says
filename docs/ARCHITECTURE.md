# Architecture

## Design goals

The codebase follows four constraints, in priority order:

1. Preserve public behavior and visual output.
2. Ship complete static HTML and the smallest practical client runtime.
3. Keep route-specific code and styles isolated from unrelated pages.
4. Make ownership, naming, and generated boundaries obvious to future maintainers.

Astro owns routing, document composition, metadata, and build-time content work. React owns only stateful interfaces that benefit from component lifecycle or coordinated browser APIs. Pages use native document navigation with an optional browser-rendered crossfade.

## Source layout

```text
src/
├── assets/                  Build-managed shared assets
├── components/              Cross-feature UI and infrastructure adapters
├── content/posts/           Author-owned post folders
├── features/                Route-domain implementations
│   ├── article/
│   ├── blog/
│   ├── home/
│   ├── photography/
│   └── portfolio/
├── generated/               Script-owned typed modules
├── layouts/                 Shared document and navigation shell
├── lib/                     Framework-neutral content, search, SEO, and client helpers
├── pages/                   Astro route composition only
├── styles/                  Global tokens, reset, and shared shell styles
└── types/                   Contracts shared across feature boundaries
```

Feature folders contain their own `components`, `hooks`, `lib`, `model`, and `styles` directories only when that responsibility exists. A page file selects data, builds metadata, and composes a layout; it does not contain feature behavior.

## Route and hydration boundaries

| Route | Static responsibility | Client responsibility |
| --- | --- | --- |
| `/` | Shell, prose, topic cards, portrait, post cards, clock, and footer | Browser modules run the greeting, shaders, and topic hover effects. A small clock controller starts when the clock section is visible. |
| `/blog` | Archive heading, search field, notification control, and all post cards | Browser modules handle search and subscriptions. Ranking code and the index load on focus or input. OneSignal loads on interaction or idle. |
| `/portfolio` | Entire page | Shared navigation controller only; the route has no Astro island. |
| `/photography` | Catalog cards and optimized covers | Shared navigation controller only. |
| `/photography/:catalogSlug` | Heading, metadata, selected photos, and gallery fallback HTML | One gallery island owns virtualization, motion, lightbox state, portals, and scroll restoration. |
| `/post/:id` | Compiled bilingual blocks, math markup, canonical metadata and opening paragraphs | One article island owns languages, pages, progressive rendering, TOC, bookmarks, narration, sharing, interactive examples and Giscus. |

Every React island receives only the selected route record. Full post bodies, gallery catalogs, search data, Giscus, KaTeX, TikZ, and OneSignal are excluded from the home module graph.

## Content and asset pipeline

`src/content.config.ts` defines and validates the built-in Astro posts collection. `src/lib/content/post-repository.ts` uses its entries to resolve the original Markdown and post-relative assets at build time. Dedicated parsing and path modules preserve the authoring contract. The repository and summary module supply ordered `PostRecord`, `PostPage`, and `PostSummary` objects to routes and features.

`src/lib/content/post-reader.ts` sends the article island only the post metadata and its individual pages. The search index uses the concatenated body from the repository. The reader also requests native-resolution lossless WebP variants from Astro for the two opaque steganography specimens. The Markdown image component keeps the original PNG as the fallback, and the translucent cover uses PNG in every browser.

Build-generated data has an explicit owner:

| Generated module | Owning command |
| --- | --- |
| `src/generated/article-image-metadata.ts` | `npm run generate:article-images` |
| `src/generated/photo-catalogs.ts` | `npm run generate:photos` |
| `src/generated/tikz-diagrams.ts` | `npm run generate:tikz` |

Generated modules may contain an ownership header and must not be edited manually. Ordinary builds consume them but do not rewrite tracked source files.

Astro's image pipeline handles imported source images. Photography thumbnails remain pre-generated WebP files, while full-resolution originals stay in `public/` and are requested only by the lightbox.

The home Topics gallery emits Material's generated clip polygons at build time, preserving the original crop on the first paint and throughout the CSS morph. The footer draws its shapes from `src/generated/footer-shapes.svg`, one cached sprite that `npm run generate:footer-shapes` builds from Material's polygons. The browser fetches it after the hero has painted. Vercel uses immutable caching for hashed Astro assets. The Topics images, the photos and the plastic film stay fresh for a day and may be shown for another month while the browser checks for a new version, so give a changed picture a new file name. HTML and the OneSignal worker use the deployment defaults.

The gallery projects each tile's position from the column animation timeline. It requests visible thumbnails immediately at high priority. Photos just outside the viewport wait until the visible ones settle, the visitor scrolls, or three seconds pass, so they do not compete on a slow connection. A shared intersection observer then watches the actual moving tiles within 360 CSS pixels of the viewport. Browsers without the observer use native lazy loading.

`picture-preview.ts` puts a 32 px copy of each large picture into the page, about 300 bytes per picture. Topics, article cards, catalog covers and the article cover show it, enlarged and soft, until the picture arrives. A preview that stays behind its picture would show through transparent pixels, so such a picture gets one only where the page removes it again, as Topics does.

`OpeningThumbnails.astro` embeds the photo geometry, and `opening-thumbnails.ts` runs the viewer's own layout code to preload the first viewport's thumbnails once the viewer's modules have arrived. It does nothing when the viewer renders first. In Firefox a preload that joins a tile's request can keep a failed result and defeat the tile's retry.

`usePhotoLoad` checks pending images on mount and page restoration, then backs off between checks if the browser misses a load event. A failed thumbnail gets one retry. Settled thumbnails stop both skeleton animations, and tiles that have not requested their photo keep theirs paused. Only the lightbox requests an original. Its load event reveals the image without waiting on a separate decode promise. After 1.8 seconds, or on error, the overlay fades out and the preview loses its blur. A late original still replaces it. Each photo has a separate keyed stage so an earlier request cannot reveal a different photo.

The lightbox records the tile that opened it so focus returns to that tile even when pointer activation leaves focus elsewhere. If resizing removes the tile, focus returns to the gallery frame.

## Search architecture

The search endpoint is generated as a separate static resource, keeping article bodies out of the blog HTML and initial JavaScript. The search implementation is separated by responsibility:

- `search-tokenizer.ts` normalizes multilingual text and supplies bounded fuzzy primitives.
- `search-index.ts` builds and caches the inverted index.
- `search-expansion.ts` applies exact, prefix, typo, and substring expansion.
- `search-scoring.ts` applies field-weighted BM25-style scoring and established boosts.
- `search-ranking.ts` coordinates candidates and preserves the public result contract.

An empty query returns the original article order. Ranking changes require regression tests because archive ordering and typo behavior are user-visible contracts.

## SEO and external services

`src/lib/seo/seo-metadata.ts` is the canonical source for titles, canonical URLs, social metadata, robots directives, and JSON-LD. Sitemap generation shares the same route data and includes the portfolio. Invalid routes render the styled `404.astro` document with `noindex,follow`.

The archive and article subscription controls share a OneSignal loader and controller. Returning visitors with push permission initialize the SDK immediately. Other visits warm it on interaction or idle. The controller uses a browser-local display hint before the SDK is ready and reconciles it against permission, opt-in state, and the push token when available. OneSignal's recovery runs for eligible subscriptions and skips explicit opt-outs. The worker path and application identifiers are shared with the notification workflow.

The archive button takes its known state from an inline script, before it is painted. While the SDK is still restoring a device's push token, the controller keeps that state for up to ten seconds instead of offering to subscribe again. A failed SDK start can be repeated, and the messages tell a blocked download and an iPhone outside the Home Screen apart from other failures.

`notify-subscribers.yml` runs `scripts/notify-subscribers.mjs` after a push that touches the articles. It announces every added `index.md` of the pushed range once the public article answers. Edits and renames are not announced. The idempotency key comes from the slug, so repeating a failed run cannot notify twice. A manual run takes a slug and always sends. The run fails when OneSignal reports an error, including errors in an HTTP 200 answer.

Giscus maps discussions by pathname. Browser tests replace both services with deterministic local responses.

## Styling and fonts

`src/styles/` contains the design tokens, base styles, navigation shell, shared page layout, and motion preferences. The home and archive load the shared editorial card styles alongside their own stylesheets. The article loading styles live with the component that renders that state. Existing selectors and breakpoint values preserve the reviewed appearance.

The four navigation links replace the menu button from 660 px, the width of an unfolded phone. `shell.css`, `navigation-fallback.css` and `MobileMenuController.astro` must agree on that value. Page widths come from the `--app-*-width` tokens, which stay fixed up to a 1920 px screen and then grow. Catalog cards adapt to their own width through a container query, because the same card is small on a folded phone and in a three-column grid. Low, wide screens get a flatter navbar and hero. Hover effects of cards are limited to devices that can hover. Touch screens answer the press instead.

The reduced-motion rule in `motion.css` ends every animation at once. An element whose position comes from a paused animation, such as a gallery column, needs its own duration there.

Every page embeds its styles (`build.inlineStylesheets: 'always'`), so no stylesheet request blocks the first paint. List `-webkit-backdrop-filter` before `backdrop-filter`: the minifier drops the standard property in the opposite order, which removes the frosted glass from every browser except Safari. `npm run check:bundle` fails if that happens.

`module-preloads.ts` adds `modulepreload` links for the static imports, the workers and the late scripts of the routes listed in `astro.config.mjs`. Without them a slow connection fetches the pictures before the code that makes the buttons work. Articles are left out, because their reader is larger than their cover and would delay it.

The order of the head decides what a slow connection delivers first: the fonts of the opening screen, then the modules, then pictures. `openingStyles` in `SiteLayout.astro` picks the title faces that each section needs first.

Typography is self-hosted through Astro's Fonts API. Each main family has a core face with the characters in `coreGlyphs`, listed first in the font stack. The full family follows, and the browser downloads it only for characters the core face lacks. The explicit `font-kerning: normal` in `base.css` keeps Firefox's word spacing the same with either face. Roboto Flex uses the original `opsz` range so the browser applies the same optical sizing and line wrapping as the legacy site. The article fallback matches average text advances more closely while Roboto Flex loads. Playfair Display includes the Cyrillic face for the Russian greeting. `material-symbols-provider.ts` requests the icons with only the weights and settings that the site draws, which makes the icon font a third of its usual size. An icon with another weight, size or grade needs a change there. `MaterialSymbolsFont.astro` adapts that subset to the family name used inside M3E Shadow DOM.

The shared layout serves a small WebP favicon and a PNG Apple touch icon generated from the existing portrait. A title that hyphenates sets `hyphenate-character`, because Chromium otherwise downloads the full family for "‐" while the core face loads. Home preloads its opening typefaces and renders the hidden greeting measurements in the initial HTML, which starts loading the other language faces before they rotate onscreen. The greeting model supplies the text for both the component and the Arabic subset. The article language switch uses a separate subset with its two letters and a space, and the full Arabic font loads when needed for prose.

M3E components are registered by the smallest route owner that needs them. Blog search and the article reader load the indicator for their pending states. Gallery details load the indicator when a photo opens.

The home and archive article cards render their pinned badges and metadata labels in the document. The shared editorial styles use the same Material typography, spacing, colors, and icon font as the interactive controls.

The portrait uses the same silhouette for the photo's SVG clip and the silk canvas's CSS mask. Keeping the canvas outside the SVG avoids clipping inconsistencies when WebKit composites accelerated content. The shader samples the original texture crop directly within the portrait-sized canvas. A worker draws the silk, so its shader and frames cannot interrupt a scroll. `canvas-worker.ts` holds the startup handshake that it shares with the pixel background, including the fallback to the main thread. The worker reports when its file has loaded, and only the drawing after that has a deadline. A slow download must not move the drawing to the main thread. The renderer loads shortly before the portrait enters the viewport and pauses offscreen, in hidden tabs, and under reduced motion. The portrait's shadow is a small picture behind the canvas, which `npm run generate:portrait-shadow` draws from the same silhouette. A filter would be computed again whenever the browser redraws that part of the page.

Photography catalog media has its own rounded clip and stacking context. It contains the center-cropped photo and its texture, so zooming or blending stays inside the frame while the card's focus ring remains outside it.

Primary navbar links have server-rendered pill geometry and colors while M3E registers. Native navigation starts immediately. The destination resumes any remaining desktop selection feedback. Browsers with native prefetch support warm destination HTML on hover, focus or mobile menu open. Astro skips menu prefetch on connections reporting Data Saver or 2G. Static pages have a 60-second browser cache lifetime on Vercel so completed prefetches can be reused. Changes published during that minute may appear on the next revalidation.

### Page changes

A page opened from the site stays hidden until its first screen can be drawn complete. `PageTransitionReveal.astro` preloads the core faces and adds a render-blocking `rel="expect"` link for the last element of that screen, while the previous page remains visible. The hold ends after 300 ms at most. `SiteLayout.astro` picks the element: Topics on Home, the cover on articles, and the main content elsewhere. The first visit from another site is never held. `asset-warmup.ts` fetches the faces, the plastic film and the first two catalog covers that only other pages use once the current page is idle, one file at a time, so a tap on a slow connection does not wait behind them.

Chromium also builds the likely next page in the background, through `page-prerender.ts`. A mouse triggers it by resting on or pressing a link, a touch screen by stopping at a card, and the mobile menu by opening. Data Saver, connections below 4G and low measured speeds turn it off, and the menu needs a faster connection because it builds three pages. Other browsers keep the HTML prefetch.

A page built this way runs its scripts before anyone sees it. Work that belongs to a real visit, such as contacting OneSignal or replaying the navbar feedback, must go through `onPageActivated`.

Visible article cards warm their destination documents. The article and archive use a short entrance fade for internal visits when the browser skips the native crossfade. Browser Back restores the previous position, and the reader's Back to Blog action reuses the archive entry when available. The archive stores a scroll offset for browsers that need to rebuild the previous document. Reduced motion uses immediate native navigation.

The homepage pixel effect calculates the noise and pointer ripples once per cell in `pixel-blast-field.ts`, uploads them as a small texture, and composites the squares at the canvas resolution in a single shader pass. On touch screens it draws 15 frames per second at rest and 30 during a ripple, and rests while the page scrolls. The browser transfers the canvas to a worker when it supports worker WebGL. A failed startup replaces the transferred canvas and starts the same renderer on the main thread. Both paths use the same animation clock, resize logic, and shaders. Playback pauses while Topics or the footer fully covers the canvas, and under the open mobile menu, which announces itself through `page-cover.ts`. Only sections with an opaque background across their entire rectangle may use `data-pixel-cover`. One observer tracks nearby sections and one animation frame checks their bounds after scrolling.

The Topics gallery uses the same artwork and M3E shapes for all input methods. A single image per card keeps the full expansion, silhouette, crop, color, and title animations while removing the second filtered surface on touch. Buttons expose the expanded state to keyboard and assistive-technology users. `steady-image.ts` decodes each picture before it can move, so Chromium never leaves it out of a frame. The zoom, colours and title of a card animate through registered custom properties, which keeps the picture in the page's own layer. An animated `transform`, `filter` or `opacity` would move it to a layer of its own and back, and phones show that change as a flicker. WebKit filters a picture without its own layer on the processor, so there the layer is permanent. A closed card has no clip path. `topic-gallery.ts` sets `data-morphing` before the first change of shape and removes it once the shape is square again.

Entrance animations on Home use `backwards` instead of `both`, so no section keeps a layer after its entrance. The article cards do not use `content-visibility`: the browser would guess their height, and the page would jump when a visitor scrolls to them for the first time.

The mobile menu's surface is a circle that scales from the corner. Its layer is drawn once, unlike a clip path over the menu. Work that needs layout, such as locking the scroll position and moving focus, runs after the first frame.

The document head starts the shared component module first, then the navigation modules, then the page-specific scripts. The modules execute after parsing. The portrait is far below the opening screen and is not preloaded.

`home-effects.ts` coordinates the portrait, clock, footer and artwork from a single startup module. Each effect still loads independently. Astro renders the clock's 24 faces with their placeholder hands. Home warms below-the-fold images and the clock and portrait modules after load. The clock and portrait effects start 800 px before they become visible, so their setup does not land in the middle of a scroll. The clock controller updates the same elements and the accessible local time. It shares the digit and shortest-path model with the unit tests, updates on minute boundaries, and resynchronizes after visibility, focus, or page restoration changes.

Astro renders the decorative cover in the initial article document. Its gradient mask, center crop, and entrance motion live with the cover component. On a slow connection the reader's code arrives long after the text. The browser then inserts the article into the theme element again, which restarts its entrance. An inline script in `post/[id].astro` moves the restarted animations to where they were, so the text never disappears. The two migrated articles declare their original Material color tokens in `published-article-palettes.css`. The tokens apply to the reader and menu from the first paint and to the TOC when it opens. New articles use the cover-derived theme.

`compile-article.ts` runs the Markdown, raw HTML and KaTeX pipeline at build time. It serializes native elements, React attributes and text as compact tuples, with heading descriptors and estimated block heights for each width class. The original language-specific source length stays in the document because it forms part of the bookmark key. Only posts with math embed the KaTeX stylesheet.

The article island reconstructs React elements as each virtual block mounts. The same renderer produces the opening HTML during the static build and hydrates it in the browser. The actions button and the contents handle are part of that HTML at their final place, so nothing may render them through a portal. An inline script remembers a tap on them that arrives early and repeats it on `ade:article-ready`. Interactive demos, code highlighting, TikZ and narration still load independently. Astro renders the English metadata, and the reader updates those same head elements when the language changes.

The reader assigns bookmark indices in rendered document order. Formatting, punctuation and code do not consume indices. A bookmark jump mounts the deferred blocks so it can locate the saved word. Switching pages or languages clears the jump request and restores progressive rendering.

The compact table of contents separates pointer taps from drawer drags. Keyboard activation opens the drawer directly, and selecting an entry transfers focus to the article heading. After a jump, the controller briefly corrects heading placement if progressive content shifts the layout. Pointer, wheel, and keyboard scroll input end that correction.

## Compatibility contracts

The following values are deliberately stable:

- Public routes and catalog/post slugs.
- Canonical origin `https://ade-says.vercel.app`.
- OneSignal worker path and application configuration.
- Giscus pathname mapping.
- Bookmark key `ade-says:article-word-bookmarks:v1` and stored `wordIndex` values.
- Post folder contract `src/content/posts/<slug>/index.md`.
- Existing public media paths and external links.

Any migration that changes one of these contracts requires an explicit compatibility strategy and regression coverage.

## Engineering conventions

- Components and domain types use PascalCase; React hooks use `useXxx`.
- Functions and variables use camelCase; module constants use `UPPER_SNAKE_CASE` when they are true fixed configuration.
- Component files use PascalCase. Non-component modules and folders use kebab-case.
- Shared domain contracts belong in `src/types`; feature-private types remain beside their implementation.
- Imports flow from routes to features to shared libraries. Shared libraries must not import route or feature components.
- Comments explain invariants, browser compatibility, generated ownership, or non-obvious algorithms. They do not narrate syntax or retain debugging history.
- A module should have one cohesive reason to change. New behavior belongs beside the feature that owns it, not in a generic utility collection.
- Runtime fallbacks are required for optional browser APIs such as WebGL, observers, clipboard, notifications, and storage.
