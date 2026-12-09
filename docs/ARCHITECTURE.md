# Architecture

## Design goals

The codebase follows four constraints, in priority order:

1. Preserve public behavior and visual output.
2. Ship complete static HTML and the smallest practical client runtime.
3. Keep route-specific code and styles isolated from unrelated pages.
4. Make ownership, naming, and generated boundaries obvious to future maintainers.

Astro owns routing, document composition, metadata, and build-time content work. React owns only stateful interfaces that benefit from component lifecycle or coordinated browser APIs. There is no client router and no view-transition layer.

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
| `/` | Shell, prose, topic cards, portrait, post cards, and footer | Small browser modules run the greeting, shaders, and topic hover effects. The clock hydrates when visible. |
| `/blog` | Archive heading, search field, notification control, and all post cards | Browser modules handle search and subscriptions. Ranking code and the index load on focus or input. OneSignal loads on interaction or idle. |
| `/portfolio` | Entire page | Shared navigation controller only; the route has no Astro island. |
| `/photography` | Catalog cards and optimized covers | Shared navigation controller only. |
| `/photography/:catalogSlug` | Selected catalog data and island fallback HTML | One gallery island owns virtualization, motion, lightbox state, portals, and scroll restoration. |
| `/post/:id` | Selected post data, canonical metadata, and island fallback HTML | One article island owns languages, pages, TOC, bookmarks, narration, audio, Markdown extensions, sharing, TikZ, math, and Giscus. |

Every React island receives only the selected route record. Full post bodies, gallery catalogs, search data, Giscus, KaTeX, TikZ, and OneSignal are excluded from the home module graph.

## Content and asset pipeline

`src/content.config.ts` defines and validates the built-in Astro posts collection. `src/lib/content/post-repository.ts` uses its entries to resolve the original Markdown and post-relative assets at build time. Dedicated parsing and path modules preserve the authoring and narration contracts. The repository and summary module supply ordered `PostRecord`, `PostPage`, and `PostSummary` objects to routes and features.

Build-generated data has an explicit owner:

| Generated module | Owning command |
| --- | --- |
| `src/generated/article-image-metadata.ts` | `npm run generate:article-images` |
| `src/generated/photo-catalogs.ts` | `npm run generate:photos` |
| `src/generated/tikz-diagrams.ts` | `npm run generate:tikz` |

Generated modules may contain an ownership header and must not be edited manually. Ordinary builds consume them but do not rewrite tracked source files.

Astro's image pipeline handles imported source images. Photography thumbnails remain pre-generated WebP files, while full-resolution originals stay in `public/` and are requested only by the lightbox.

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

Giscus maps discussions by pathname. Browser tests replace both services with deterministic local responses.

## Styling and fonts

`src/styles/` contains the design tokens, base styles, navigation shell, shared page layout, and motion preferences. The home and archive load the shared editorial card styles alongside their own stylesheets. The article loading styles live with the component that renders that state. Existing selectors and breakpoint values preserve the reviewed appearance.

Typography is self-hosted through Astro's Fonts API. Roboto Flex uses the original `opsz` range so the browser applies the same optical sizing and line wrapping as the legacy site. Playfair Display includes the Cyrillic face for the Russian greeting. Unicode ranges constrain when browsers request that file. `MaterialSymbolsFont.astro` adapts Astro's subset to the family name used inside M3E Shadow DOM. Preloads target the above-fold variants.

The shared layout serves a small WebP favicon and a PNG Apple touch icon generated from the existing portrait. The homepage requests the glyphs used by the Arabic greeting through Astro's Google font provider. The greeting model supplies the text for both the component and the subset. Articles keep the full Arabic font for their prose. The Hebrew font is available on home for the greeting.

M3E components are registered by the smallest route owner that needs them. In particular, the loading indicator ships with blog search, article rendering, and the gallery lightbox, while static home, photography-index, and portfolio documents do not load that component.

The portrait uses the same silhouette for the photo's SVG clip and the silk canvas's CSS mask. Keeping the canvas outside the SVG avoids clipping inconsistencies when WebKit composites accelerated content. The shader samples the original texture crop directly within the portrait-sized canvas. The silk renderer loads as the portrait enters the viewport and pauses offscreen, in hidden tabs, and under reduced motion.

Photography catalog media has its own rounded clip and stacking context. It contains the center-cropped photo and its texture, so zooming or blending stays inside the frame while the card's focus ring remains outside it.

Primary navbar links give M3E time to show the selected state and finish its feedback before normal document navigation. Reduced motion skips the wait, and a page restored by browser Back recovers the selection originally rendered for that URL.

The homepage pixel effect calculates the noise and pointer ripples once per cell, then composites the squares at the canvas resolution. The browser transfers the canvas to a worker when it supports worker WebGL. A failed startup replaces the transferred canvas and starts the same renderer on the main thread. Both paths use the same animation clock, resize logic, and shaders.

Astro renders the decorative cover in the initial article document. Its gradient mask, center crop, and entrance motion live with the cover component. The two migrated articles declare their original Material color tokens in `published-article-palettes.css`. The tokens apply to the reader and menu from the first paint and to the TOC when it opens. New articles use the cover-derived theme.

The article island imports its primary renderer with the island entry so hydration preserves the server-rendered opening paragraphs. Markdown extensions such as math and interactive demos remain route-scoped async modules.

## Compatibility contracts

The following values are deliberately stable:

- Public routes and catalog/post slugs.
- Canonical origin `https://ade-says.vercel.app`.
- OneSignal worker path and application configuration.
- Giscus pathname mapping.
- Bookmark key `ade-says:article-word-bookmarks:v1` and stored `wordIndex` values.
- Narration token ordering and transcript indices.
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
