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
- Gallery visibility, full-resolution loading feedback, lightbox lifecycle, focus restoration, and scroll locking.
- Article TOC readiness before interaction, language switching, audio, Giscus mapping, word bookmarks, and persisted indices.
- Server-rendered article text surviving mobile hydration and keyboard bookmark creation, restoration, and removal.
- Shared Tiny Side Quest and back-button computed styles across desktop, mobile, and route boundaries.
- Cyrillic glyph coverage through the self-hosted italic Playfair variable face.
- Square, centered photography cover crops with pixel checks at rounded corners, including the zoomed focus state in desktop and iPhone WebKit.
- Styled invalid routes.
- Graceful behavior without WebGL, `IntersectionObserver`, or `ResizeObserver`.

Third-party OneSignal and Giscus requests are mocked. The browser clock is frozen for visual tests, WebGL canvases are hidden without covering page content, animations are disabled without advancing virtual layouts, and the self-hosted icon font is loaded before capture.

## Visual matrix

The home page has checked-in Chromium baselines at widths `1440`, `1360`, `1180`, `1120`, `1024`, `980`, `820`, `768`, `620`, and `390`. Blog, photography index, portfolio, article, and gallery routes have desktop `1440 × 900` and mobile `390 × 844` baselines. Focused baselines also pin the Tiny Side Quest card at desktop and mobile widths and the Russian greeting's display face.

Use `npm run test:visual:update` only after confirming that a visual change is intentional. The command rebuilds every baseline even when a difference is smaller than the normal comparison tolerance.

Screenshots are browser- and operating-system-specific. CI should use the same pinned Playwright Chromium version as the repository when it owns baseline comparison.

The compatibility suite uses installed Chrome and Edge, Playwright Firefox and WebKit, and Pixel 7 and iPhone 15 emulation. Install the Playwright engines with `npx playwright install chromium firefox webkit`. It checks geometry and interactions across those profiles, with unmasked pixel checks for the home background and portrait. Playwright mobile emulation covers browser-engine behavior and viewport settings. Physical iOS, Android, and macOS still require device runs to verify their GPU compositors, native font fallbacks, and browser chrome.

The migration was also compared against the local React build and the public Vercel site in Windows Chrome at `1440`, `1024`, `768`, and `390` pixels. The homepage comparison additionally covered the six intermediate widths used by the snapshot suite. Those captures exposed mismatched body-font wrapping and widths in the photography and portfolio layouts. The restored geometry was confirmed against both references before refreshing the affected snapshots. Captures mask WebGL and disable animation. Gallery comparisons also wait for in-view thumbnail decoding. The live deployment and repository can evolve independently, so compare both references before treating a difference as a migration regression.

Native Chrome 134 on an Android 16 Pixel 9 Pro XL virtual device also rendered all eight routes from both local builds at a 448 CSS-pixel viewport. The photography index and both gallery first folds were closely aligned. The article captures need a follow-up comparison with matching reader readiness, and the emulator disconnected during the portrait interaction check.

## Bundle budgets

The migration baseline was reconstructed from the committed Vite SPA and measured as the complete statically imported gzip module graph, including its initial OneSignal path. The production budget also includes the homepage worker fetched at startup.

| Route | Legacy initial JS | Astro initial JS | Reduction | Required reduction |
| --- | ---: | ---: | ---: | ---: |
| Home | 248.2 KiB gzip | 94.9 KiB gzip | 61.8% | 60% |
| Blog before search | 237.2 KiB gzip | 91.2 KiB gzip | 61.5% | 60% |
| Portfolio | 176.0 KiB gzip | 60.6 KiB gzip | 65.6% | 50% |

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
| Home | 0.91 s | 22 ms | 0 | 100 | 100 | 100 |
| Blog | 1.60 s | 24 ms | 0 | 99 | 100 | 100 |
| Photography | 1.75 s | 18 ms | 0 | 99 | 100 | 100 |
| Portfolio | 2.86 s | 11 ms | 0 | 95 | 100 | 100 |

The previous homepage renderer measured 3.91 s median LCP and 1,036 ms median TBT on the same machine. Repeated desktop-hosted mobile runs can select different LCP elements and produce slower outliers. Portfolio exceeds the 2.5 s target with its original entrance animation. Inlining the shared stylesheet did not improve that measurement.

## Deployment boundary

`npm run build` and all test commands are local operations. They do not deploy or notify subscribers. Vercel production deployment and the post-deployment OneSignal workflow remain external release steps.
