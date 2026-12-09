# Verification

## Release gates

The standard non-browser release gate is:

```bash
npm run verify
```

It enforces lint rules, 15 deterministic unit/regression tests, Astro diagnostics, a production static build, bundle budgets, and home-route isolation. Browser coverage is intentionally separate so CI or a maintainer can provision Chromium explicitly:

```bash
npm run test:e2e
npm run test:visual
npm run test:compatibility
```

## Automated coverage

Unit tests cover:

- Clock glyphs, minute rollover, watchdog alignment, and hand movement.
- Flat frontmatter, bilingual splitting, multi-page ordering, and asset resolution.
- TOC extraction, narration mapping, audio duration, and bookmark compatibility.
- Responsive gallery geometry and repeated virtual items.
- Stable, title-first, typo-tolerant search ranking and cache replacement.
- Canonical, portfolio, structured SEO, and noindex metadata.

Playwright interaction tests cover:

- Server-rendered landmarks, canonicals, and a zero-island portfolio.
- Mobile navigation focus trapping, Escape handling, body locking, and focus restoration.
- Navbar selection and ripple feedback before navigation, keyboard activation, Back, reduced motion, and desktop modifier-clicks.
- Lazy search loading plus upgraded M3E pending, result, typo, and empty states.
- OneSignal startup, cached returning status, token verification, dismissed and denied prompts, download retry, and unsubscribe across reloads and tabs.
- Gallery visibility, full-resolution loading feedback, lightbox lifecycle, focus restoration, and scroll locking.
- Article TOC readiness before interaction, language switching, audio, Giscus mapping, word bookmarks, and persisted indices.
- Original palettes, navigation colors, and decorative cover masking in both published articles, with JavaScript enabled and disabled.
- Server-rendered article text surviving mobile hydration and keyboard bookmark creation, restoration, and removal.
- Shared Tiny Side Quest and back-button computed styles across desktop, mobile, and route boundaries.
- Cyrillic glyph coverage through the self-hosted italic Playfair variable face.
- Arabic greeting shaping through a 7 KB subset of the original 166 KB variable font. Comparison with the original font covered Chromium, Firefox, and WebKit. The subset keeps the original weight range to preserve glyph positioning in WebKit.
- Square, centered photography cover crops with pixel checks at rounded corners, including the zoomed focus state in desktop and iPhone WebKit.
- Styled invalid routes.
- Graceful behavior without WebGL, `IntersectionObserver`, or `ResizeObserver`.

Third-party OneSignal and Giscus requests are mocked. The browser clock is frozen for visual tests, WebGL canvases are hidden without covering page content, animations are disabled without advancing virtual layouts, and the self-hosted icon font is loaded before capture.

## Visual matrix

The home page has checked-in Chromium baselines at widths `1440`, `1360`, `1180`, `1120`, `1024`, `980`, `820`, `768`, `620`, and `390`. Blog, photography index, portfolio, both articles, and all three galleries have desktop `1440 × 900` and mobile `390 × 844` baselines. Focused baselines also pin the Tiny Side Quest card at desktop and mobile widths and the Russian greeting's display face.

Use `npm run test:visual:update` only after confirming that a visual change is intentional. The command rebuilds every baseline even when a difference is smaller than the normal comparison tolerance.

Screenshots are browser- and operating-system-specific. CI should use the same pinned Playwright Chromium version as the repository when it owns baseline comparison.

The compatibility suite uses installed Chrome and Edge, Playwright Firefox and WebKit, and Pixel 7 and iPhone 15 emulation. Install the Playwright engines with `npx playwright install chromium firefox webkit`. It checks geometry and interactions across those profiles, with unmasked pixel checks for the home background and portrait. Playwright mobile emulation covers browser-engine behavior and viewport settings. Physical iOS, Android, and macOS still require device runs to verify their GPU compositors, native font fallbacks, and browser chrome.

The Crete build passed all 74 compatibility checks in Ubuntu 26.04 under WSL2 with Playwright Chromium and Firefox. The local static test server supported HTTP byte ranges for the narration seeking check.

The migration was also compared against the local React build and the public Vercel site in Windows Chrome at `1440`, `1024`, `768`, and `390` pixels. The homepage comparison additionally covered the six intermediate widths used by the snapshot suite. Those captures exposed mismatched body-font wrapping and widths in the photography and portfolio layouts. The restored geometry was confirmed against both references before refreshing the affected snapshots. Captures mask WebGL and disable animation. Gallery comparisons also wait for in-view thumbnail decoding. The live deployment and repository can evolve independently, so compare both references before treating a difference as a migration regression.

Chrome 134 on an Android 16 Pixel 9 Pro XL virtual device rendered the eight routes from before the Crete addition against both local builds at a 448 CSS-pixel viewport. The photography index and both gallery first folds were closely aligned. A second run after the article palette fix captured an identical first article and no pixel differences above 32 of 255 per channel in the steganography article. That run also passed touch checks for opening and closing the mobile menu, opening the article with the TOC ready, and switching to Arabic. After reducing the portrait canvas size, the emulator rendered its WebGL silk and passed pixel checks for the clipped corners and visible texture.

## Bundle budgets

The migration baseline was reconstructed from the committed Vite SPA and measured as the complete statically imported gzip module graph, including its initial OneSignal path. The production budget also includes the homepage worker fetched at startup.

| Route | Legacy initial JS | Astro initial JS | Reduction | Required reduction |
| --- | ---: | ---: | ---: | ---: |
| Home | 248.2 KiB gzip | 94.5 KiB gzip | 61.9% | 60% |
| Blog before search | 237.2 KiB gzip | 91.7 KiB gzip | 61.3% | 60% |
| Portfolio | 176.0 KiB gzip | 49.2 KiB gzip | 72.0% | 50% |

`npm run check:bundle` rejects home dependencies on OneSignal, Giscus, the search endpoint, KaTeX, TikZ, article bodies, and photography catalog data. It also checks the home, blog, and portfolio HTML and stylesheets for article and gallery detail selectors.

## Static output inspection

The build must produce complete HTML for all public routes plus:

- `/404.html`
- `/search-index.json`
- `/sitemap.xml`
- `/manifest.json`
- `/robots.txt`
- `/OneSignalSDKWorker.js`

Inspect initial HTML when changing metadata or rendering boundaries. Canonical links, robots rules, social tags, JSON-LD, and the appropriate `lang`/`dir` values must be present before hydration.

## Performance audit procedure

Bundle gates are deterministic and checked in. Runtime Web Vitals and Lighthouse depend on the test machine, so run them against `npm run preview` under mobile throttling before a production release. The acceptance targets are:

- Median mobile LCP at or below 2.5 seconds.
- CLS at or below 0.1.
- TBT at or below 200 milliseconds.
- Lighthouse performance, accessibility, and SEO scores of at least 95 on static routes.

If a performance change alters approved visuals or behavior, parity remains the hard gate. Record the measured tradeoff and retain the parity-safe implementation.

The following are medians of three runs per route on the Windows production preview using Lighthouse 13.7.0's simulated mobile profile.

| Route | LCP | TBT | CLS | Performance | Accessibility | SEO |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Home | 1.58 s | 24 ms | 0 | 99 | 100 | 100 |
| Blog | 1.60 s | 9 ms | 0 | 99 | 100 | 100 |
| Photography | 1.61 s | 18 ms | 0 | 99 | 100 | 100 |
| Portfolio | 2.41 s | 6 ms | 0 | 97 | 100 | 100 |

The previous homepage renderer measured 3.91 s median LCP and 1,036 ms median TBT on the same machine. Repeated desktop-hosted mobile runs can select different LCP elements. A run before subsetting the Arabic greeting font reached 5.87 s when Lighthouse selected the homepage subtitle. After subsetting, the three runs ranged from 1.58 to 1.59 s. Prioritizing the blog's first cover also reduced its median from 2.53 s to 1.60 s.

The portfolio's static badge and smaller document icons brought its median LCP from 2.86 s to 2.41 s while keeping the original entrance animation. The favicon is 738 bytes and the Apple touch icon is 22,371 bytes. Both are generated from the original 83,304-byte portrait.

Drawing the portrait silk directly at the mask size reduced the mobile test framebuffer from 1,465,298 to 126,380 pixels per frame. Comparisons in Chromium, Firefox, and WebKit at 1440 px and 390 px showed a mean pixel difference below 1.1 out of 255 in every capture.

## Deployment boundary

`npm run build` and all test commands are local operations. They do not deploy or notify subscribers. Vercel production deployment and the post-deployment OneSignal workflow remain external release steps.
