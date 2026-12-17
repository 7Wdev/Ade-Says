# Verification

## Release gates

The standard non-browser release gate is:

```bash
npm run verify
```

It runs lint, the unit suite, Astro diagnostics, a production static build, bundle budgets, and home-route isolation checks. Run the browser suites separately after installing the required browsers.

```bash
npm run test:e2e
npm run test:visual
npm run test:compatibility
```

## Automated coverage

Unit tests cover:

- Clock glyphs, minute rollover, watchdog alignment, and hand movement.
- Background animation timing at 60, 90 and 120 Hz, pause and resume, pointer uploads, and field texture reuse.
- Flat frontmatter, bilingual splitting, multi-page ordering, and asset resolution.
- TOC extraction and bookmark compatibility.
- Responsive gallery geometry and repeated virtual items.
- Stable, title-first, typo-tolerant search ranking and cache replacement.
- Canonical, portfolio, structured SEO, and noindex metadata.

Playwright interaction tests cover:

- Server-rendered landmarks, canonicals, and a zero-island portfolio.
- Mobile navigation focus trapping, Escape handling, body locking, and focus restoration.
- Navbar selection and ripple feedback during native navigation, keyboard activation, Back, reduced motion, and desktop modifier-clicks.
- The mobile menu and back links work when external JavaScript fails. The greeting rotates while external scripts are stalled and pauses offscreen.
- Lazy search loading plus upgraded M3E pending, title, full-text, typo, and empty states.
- OneSignal startup, cached returning status, token verification, dismissed and denied prompts, download retry, and unsubscribe across reloads and tabs.
- Gallery thumbnail loading before and after a scroll, full-resolution loading feedback, lightbox scroll locking, and focus restoration after activation without focus.
- One canonical link and one set of structured data per gallery or article, including after switching an article's language.
- Article TOC readiness before interaction, language switching, Giscus mapping, word bookmarks, and persisted indices.
- Compact TOC opening by touch and keyboard, Escape focus restoration, and jumps to sections in both reading directions.
- Both languages expose reading actions only, and the inline RGB example reads left to right within Arabic prose.
- Recovery when the first local font transfer to a sandbox fails.
- Original palettes, navigation colors, and decorative cover masking in both published articles, with JavaScript enabled and disabled.
- Each article preloads the same cover URL used by its CSS and transfers it once.
- Server-rendered article text surviving mobile hydration and keyboard bookmark creation, restoration, and removal.
- Keyboard word navigation reuses the bookmark indexes and rebuilds them when the rendered article changes.
- Pixel-for-pixel canvas comparison of the steganography carrier and secret image with their original PNG fallbacks.
- Shared Tiny Side Quest and back-button computed styles across desktop, mobile, and route boundaries.
- Cyrillic glyph coverage through the self-hosted italic Playfair variable face.
- Arabic greeting shaping through a 7 KB subset of the original 166 KB variable font. Comparison with the original font covered Chromium, Firefox, and WebKit. The subset keeps the original weight range to preserve glyph positioning in WebKit.
- Square, centered photography cover crops with pixel checks at rounded corners, including the zoomed focus state in desktop and iPhone WebKit.
- Styled invalid routes.
- Graceful behavior without WebGL, `IntersectionObserver`, or `ResizeObserver`.
- Home artwork and below-the-fold modules warm without scrolling. The clock initializes on visibility, keeps exact hand targets through midnight, and runs without React.
- Topics expand and change shape on touch and mouse input. Tests cover delayed artwork, interrupted resizes, keyboard activation, and dismissal.
- The archive's position is restored when returning from an article, including with reduced motion.
- Article header geometry is stable before M3E upgrades. The language switch downloads the full Arabic face only when the reader needs it.

Third-party OneSignal and Giscus requests are mocked. The browser clock is frozen for visual tests, WebGL canvases are hidden without covering page content, animations are disabled without advancing virtual layouts, and the self-hosted icon font is loaded before capture.

## Visual matrix

The home page has checked-in Chromium baselines at widths `1440`, `1360`, `1180`, `1120`, `1024`, `980`, `820`, `768`, `620`, and `390`. Blog, photography index, portfolio, both articles, and all three galleries have desktop `1440 × 900` and mobile `390 × 844` baselines. Focused baselines also pin the Tiny Side Quest card at desktop and mobile widths and the Russian greeting's display face.

Use `npm run test:visual:update` only after confirming that a visual change is intentional. The command rebuilds every baseline even when a difference is smaller than the normal comparison tolerance.

Screenshots are browser- and operating-system-specific. CI should use the same pinned Playwright Chromium version as the repository when it owns baseline comparison.

The compatibility suite uses installed Chrome and Edge, Playwright Firefox and WebKit, and Pixel 7 and iPhone 15 emulation. Install the Playwright engines with `npx playwright install chromium firefox webkit`. It checks geometry and interactions across those profiles, with unmasked pixel checks for the home background and portrait. Playwright mobile emulation covers browser-engine behavior and viewport settings. Physical iOS, Android, and macOS still require device runs to verify their GPU compositors, native font fallbacks, and browser chrome.

The Crete build passed all 74 compatibility checks in Ubuntu 26.04 under WSL2 with Playwright Chromium and Firefox.

The migration was also compared against the local React build and the public Vercel site in Windows Chrome at `1440`, `1024`, `768`, and `390` pixels. The homepage comparison additionally covered the six intermediate widths used by the snapshot suite. Those captures exposed mismatched body-font wrapping and widths in the photography and portfolio layouts. The restored geometry was confirmed against both references before refreshing the affected snapshots. Captures mask WebGL and disable animation. Gallery comparisons also wait for in-view thumbnail decoding. The live deployment and repository can evolve independently, so compare both references before treating a difference as a migration regression.

Chrome 134 on an Android 16 Pixel 9 Pro XL virtual device rendered the eight routes from before the Crete addition against both local builds at a 448 CSS-pixel viewport. The photography index and both gallery first folds were closely aligned. A second run after the article palette fix captured an identical first article and no pixel differences above 32 of 255 per channel in the steganography article. That run also passed touch checks for opening and closing the mobile menu, opening the article with the TOC ready, and switching to Arabic. After reducing the portrait canvas size, the emulator rendered its WebGL silk and passed pixel checks for the clipped corners and visible texture.

## Bundle budgets

The migration baseline was reconstructed from the committed Vite SPA and measured as the complete statically imported gzip module graph, including its initial OneSignal path. The production budget includes the homepage worker and executable inline scripts. Inline styles and scripts also count toward the compressed document size. Adding the HTML, JavaScript, and CSS columns would count those bytes twice.

| Route | Legacy initial JS | Astro initial JS | Reduction | Required reduction |
| --- | ---: | ---: | ---: | ---: |
| Home | 248.2 KiB gzip | 60.1 KiB gzip | 75.8% | 60% |
| Blog before search | 237.2 KiB gzip | 86.2 KiB gzip | 63.6% | 60% |
| Portfolio | 176.0 KiB gzip | 51.2 KiB gzip | 70.9% | 50% |

`npm run check:bundle` rejects home dependencies on OneSignal, Giscus, the search endpoint, KaTeX, TikZ, article bodies, and photography catalog data. It also checks the home, blog, and portfolio HTML and stylesheets for article and gallery detail selectors.

Rendering the clock in Astro removed its React island and reduced the compressed home document from 10.3 to 8.5 KiB. The route warms a 1.5 KiB gzip controller after load and runs it when the clock becomes visible. The old React renderer alone was about 63 KiB gzip. The small visibility script is included in the initial JavaScript budget.

Rendering article-card badges and metadata in Astro cut another 23.2 KiB of gzipped initial JavaScript from home and 8.3 KiB from the archive. Eight card comparisons on desktop Chromium and Firefox, Pixel 7 Chromium, and iPhone 15 WebKit had identical dimensions. At most 0.17% of pixels differed by more than eight levels per channel.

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

Compare a performance change with the current production build under the same cold-cache conditions, viewport, and throttling. Measure first paint and readiness for the affected interaction. For work deferred to a click or scroll, time the response from that action as well. Keep the current implementation when a change regresses loading, responsiveness, or visual parity.

The following are medians of three runs per route on the Windows production preview using Lighthouse 13.7.0's simulated mobile profile before the homepage warm-up change.

| Route | LCP | TBT | CLS | Performance | Accessibility | SEO |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Home | 1.58 s | 24 ms | 0 | 99 | 100 | 100 |
| Blog | 1.60 s | 9 ms | 0 | 99 | 100 | 100 |
| Photography | 1.61 s | 18 ms | 0 | 99 | 100 | 100 |
| Portfolio | 2.41 s | 6 ms | 0 | 97 | 100 | 100 |

Before the static card change, the homepage warm-up measured a median LCP of 4.82 s, CLS of 0, and TBT of 132 ms in the Astro preview's simulated profile. In a paired test using the same local gzip server, static article cards reduced median LCP under applied mobile throttling from 2.36 s to 2.12 s and TBT from 309 ms to 111 ms. Lighthouse performance moved from 88 to 96. The static-card build also measured a median of 1.84 s LCP and a performance score of 98 in simulation. Accessibility and SEO scored 100. Blog, Photography, and Portfolio passed their simulated gates in the updated navigation build.

After the navbar and motion changes, three applied mobile runs measured a median LCP of 2.11 s, TBT of 119 ms, CLS below 0.001, and Lighthouse scores of 96 performance, 100 accessibility, and 100 SEO. The matching simulated runs varied between 1.08 and 4.62 s of LCP depending on the selected element. Their median was 4.59 s and 82 performance. The simulated homepage gate remains open.

The previous homepage renderer measured 3.91 s median LCP and 1,036 ms median TBT on the same machine. Repeated desktop-hosted mobile runs can select different LCP elements. A run before subsetting the Arabic greeting font reached 5.87 s when Lighthouse selected the homepage subtitle. After subsetting, the three runs ranged from 1.58 to 1.59 s. Prioritizing the blog's first cover also reduced its median from 2.53 s to 1.60 s.

The portfolio's static badge and smaller document icons brought its median LCP from 2.86 s to 2.41 s while keeping the original entrance animation. The favicon is 738 bytes and the Apple touch icon is 22,371 bytes. Both are generated from the original 83,304-byte portrait.

Drawing the portrait silk directly at the mask size reduced the mobile test framebuffer from 1,465,298 to 126,380 pixels per frame. Comparisons in Chromium, Firefox, and WebKit at 1440 px and 390 px showed a mean pixel difference below 1.1 out of 255 in every capture.

Gallery details defer the 5.6 KiB gzip loading-indicator module until a photo opens. The gallery now uses a binary search to select visible tiles within each repeated column. A direct comparison returned the same ordered tiles for 24,039 samples, including 8,460 samples at tile boundaries. On this Windows machine, the best of three timed runs of the same workload fell from 182 ms to 83 ms.

With reduced motion and a fresh browser context, Crete's first fold went from 9 thumbnail requests (486,262 bytes) to 3 (219,708 bytes) in Android Chrome emulation. Windows Chrome and Edge went from 4 thumbnails (142,052 bytes) to 2 (66,040 bytes). Scrolling still loads the new viewport's images using the original WebP thumbnails.

Removing the duplicate Markdown from the steganography reader payload reduced its initial HTML from 65,311 to 37,673 bytes gzip. The carrier and secret image together dropped from 683,530 to 343,954 bytes with lossless WebP. The translucent cover keeps PNG because Chromium's decoding paths round some partially transparent pixels differently.

A build-time Markdown experiment was rolled back. On a cold Pixel 7 emulation profile with 4× CPU slowdown, 150 ms network latency, and 1.6 Mbps downstream, median steganography reader readiness improved from 4.87 s to 3.99 s. Switching to Arabic took 617 ms, up from 523 ms. The reader keeps its existing Markdown path to preserve the faster switch.

On that profile, five cold-cache runs per build showed median first paint at 1.20 s before and 1.18 s after reusing the bookmark indexes. Reader readiness was about 4.98 s in both builds. Median largest paint varied from 3.38 s to 3.42 s across the two builds. After the article loaded, a burst of 48 arrow-key events took 129 ms before and 39 ms after. The number of full word scans during that burst fell from 48 to zero.

An early, low-priority request for the existing article cover improved median largest paint from 4.25 s to 3.30 s on the first post and from 3.40 s to 1.98 s on steganography. Five cold runs per variant used the same Pixel 7 emulation and throttling. Reader readiness improved by 14 ms and 73 ms, respectively. First paint moved by −8 ms and +40 ms, with overlapping run times, and median layout shift held at 0.133 and 0.086. The cover retained its original format, crop, mask, and single request.

Subsequent cold Pixel 7 trials compared the existing preload with early module hints and a high-priority cover. Normal-priority reader module hints delayed the largest paint. Low-priority hints for the full reader graph started its requests about 450 ms earlier, but moved median bookmark readiness by only 124–152 ms. A high-priority cover alone cut median largest paint by 460 ms on the first post and 632 ms on steganography, while delaying first contentful paint by 52 ms and 148 ms. The build keeps the existing low-priority cover so the opening text can paint promptly.

The article controls now reserve their final dimensions before M3E upgrades, the body font has a closer fallback, and the Arabic toggle uses a 3,624-byte subset instead of the 166,152-byte prose font. In three cold runs per build on the same profile, median layout shift fell from 0.133 to 0.041 for the first post and from 0.086 to 0.034 for steganography. The bookmark index was ready in 4.77 s and 4.77 s, down from 5.32 s and 4.98 s. Largest paint changed from 3.29 s to 3.36 s on the first post and from 2.00 s to 1.89 s on steganography.

Touch retains the Topics card's full expansion, silhouette, crop, color, and title animation. Each card uses a single animated image. The home pixel renderer pauses while the opaque Topics section covers it, then resumes when the user scrolls back to the visible background.

In one emulated Economics tap per build, frame gaps above 24 ms fell from 31 to 4 in iPhone WebKit and from 15 to 11 in CPU-throttled Pixel Chromium. The Pixel 95th-percentile frame interval was roughly 50 ms in both runs. These samples verify the animation path and identify remaining rendering work on slower devices.

Topics now places the original Material polygons in the initial document. This removes the late crop change when the component registers. A paired capture of expanded Economics produced no channel differences above 8 of 255 in Pixel Chromium or iPhone WebKit. Across three warm runs per build, the median 95th-percentile frame interval was 18 ms in Pixel Chromium at 4× CPU throttling and 81 ms in Windows-hosted iPhone WebKit. The preceding build measured 18 ms and 82 ms respectively. Physical phone frame pacing remains open.

When the opaque Topics section covers the homepage background, the paused WebGL surface now leaves the compositor. Four alternating runs per build in the Windows-hosted iPhone 15 WebKit profile reduced the median frame interval during Economics expansion from 98 ms to about 85 ms. The Pixel 7 Chromium profile held about 16.6 ms in both builds while a strip of the WebGL background remained visible. The compatibility check verifies that the background stays visible through partial coverage and appears again when the visitor returns to the hero.

Android Chrome 158 in the read-only Pixel 9 Pro XL emulator passed touch collapse in Topics, opening an article from the archive, TOC readiness, switching to Arabic, and return to the archive. That emulator used software graphics. Its variable frame timings are insufficient for physical Android performance sign-off.

In three cold runs per build at 150 ms latency and 1.6 Mbps downstream, the same Pixel profile reached the home load event at a median of 4.34 s, down from 4.44 s. First contentful paint and largest contentful paint remained within 20 ms of their previous medians. The browser can render the archive toolbar and search field before component registration, with their first-paint geometry covered by the six-profile compatibility suite.

On the same Chromium CPU profile, rendering and scrolling through the steganography article reduced chunk resize subscriptions from 44 to zero, chunk layout reads from 134 to zero, and chunk intersection observers from 22 to one. The fully rendered reader had the same 36 chunks, 11 headings, text length, and height in all six before-and-after runs.

The TOC reuses its indicator geometry while the active section stays selected. Three before-and-after runs on the same CPU profile recorded 129 TOC item layout reads before and zero after during 45 frames within one section. The selected heading stayed the same and the 95th-percentile frame interval remained about 18 ms. Changes in selection, content size, and viewport size still update the indicator.

## Slow connections and native navigation

In a local Home → Blog keyboard activation, the previous build started the document request after 457 ms in Chromium, 486 ms in WebKit and 454 ms in Firefox. Two runs of the revised navigation in each browser started it after 4 ms, 5 ms and 3 ms respectively. The destination resumed the Material ripple with its clock already advanced. The last sampled animation positions were 438–448 ms into its 450 ms duration. These measurements cover input to request start. Network and rendering time are additional.

The desktop handoff uses one short-lived entry in session storage. Slow arrivals, history traversals and reduced motion skip the replay. If storage is unavailable the outgoing button still responds and the browser follows its link immediately. The mobile menu closes with the outgoing document. Internal entrances share a 220 ms duration. Direct visits keep the original entrance timings.

The five-symbol homepage font uses 6,912 bytes compared with 28,468 bytes for the full site subset. Embedding small stylesheets eliminates three blocking CSS requests on home and increases its compressed HTML from about 21 to 32 KiB. Shared styles travel again on subsequent document requests. The larger article and math stylesheets remain separately cacheable. The browser can reuse the reader's local body font for sandbox demos without relying on Google Fonts availability.

In five alternating cold runs per build on a local gzip server, the Pixel 7 profile used 4× CPU slowdown, 150 ms latency and 1.6 Mbps downstream. The font and stylesheet changes brought median first contentful paint from 1.00 s to 0.75 s, largest contentful paint from 1.06 s to 1.00 s, and icon font completion from 997 ms to 526 ms. The homepage artwork finished at 4.18 s, down from 4.37 s. Layout shift was 0.017 in both builds.

Three separate Lighthouse runs of that optimization measured median LCP of 1.56 s, TBT of 294 ms, CLS of 0.017 and scores of 93/100/100 with DevTools throttling. Simulated throttling measured 4.36 s, 169 ms, 0 and 83/100/100 respectively. The two profiles disagree and neither clears every release target. These startup measurements precede the final navigation and greeting changes.

After the navigation and greeting updates, three mobile Lighthouse runs with DevTools throttling gave medians of 1.49 s LCP, 241 ms TBT, 0.017 CLS and scores of 95/100/100. Blocking time remains above 200 ms. One run measured the rotating greeting during a fade and flagged its transient contrast.

During a 35-frame scroll near the footer, the background renderer measured the distant Topics section 34 times in the previous build and zero times after gating the scroll listener. The Pixel 7 profile kept 17 ms at the 95th percentile for Economics expansion and collapse with 4× CPU slowdown. Windows-hosted WebKit in iPhone 15 emulation still showed roughly 100 ms intervals. The mobile mask keeps a dark backing during a resize, and the downloaded image retains its original crop, zoom, color changes and silhouette. Physical phone compositing and frame pacing remain unverified.

### Browser caching and mobile animation

In a local Home → Portfolio test, the server delayed HTML responses by 300 ms. The mobile menu stayed open for 750 ms before the tap. With immediate revalidation, navigation response start took 319 ms in Chromium and 307 ms in Firefox. With a 60-second browser cache lifetime, those figures were 1 ms and 0 ms. Both browsers reused the prefetched document. These single-run Navigation Timing measurements exclude rendering and assume the prefetch completed before the tap.

WebKit fetched the page again after an ordinary speculative fetch. The navbar now skips speculation without native prefetch support. The iPhone WebKit profile made one document request and waited 312 ms for the response. The test used local response headers. Production headers still need verification after deployment.

Ten seconds of simulated display timestamps rounded to 0.1 ms previously produced 200, 250 and 266 background frames at 60, 90 and 120 Hz. Retaining the next frame deadline produced 300 frames at each rate. This increases draw calls on affected displays. The renderer reuses unchanged pointer uniforms and field textures. The simulation checks scheduling, not GPU throughput.

Removing whitespace from the inline Topics shapes preserved all 4,200 coordinates. In Windows-hosted iPhone WebKit, removing image filters in a diagnostic run reduced the 95th-percentile frame interval for Art / Design expansion from 90 ms to 46 ms. Precomputing the inactive colors also reduced rendering time but changed the rounded edges. Neither experiment shipped. The full color, crop and zoom animations remain enabled.

Two alternating runs in the Windows-hosted iPhone 15 WebKit profile covered all seven Topics expansions and a collapse. With strict containment on each mobile panel, median frame intervals fell from 88 and 89 ms to 82 and 84 ms. The 95th percentile fell from 101 and 100 ms to 98 and 99 ms. Settled screenshots matched at CSS pixel resolution in all eight states. Pixel 7 Chromium at 4× CPU slowdown maintained 17 ms intervals but containment changed its pixels, so the mobile rule is limited to browsers supporting the WebKit-prefixed hyphenation property. These results do not establish smooth motion on physical iPhones.

Three cold homepage loads of the reading-only build on a local gzip server used the Pixel 7 Chromium profile with 4× CPU slowdown, 150 ms latency and 1.6 Mbps downstream. Median first contentful paint was 672 ms, LCP was 1,016 ms and CLS was 0.017. All seven Topics images decoded within the 8.5-second observation window in each run. The median sum of long-task time above 50 ms after first paint was 75 ms during that window. This fixed-window measurement is separate from Lighthouse TBT.

### Topics proportions and portrait redraws

Each expanded Material mask fits a centered square with the shorter dimension of its final panel. The photo fills that mask with a proportional center crop. The square reaches its final size with the 200 ms polygon morph. Flex expansion and the image zoom continue for 600 and 800 ms respectively. The title uses the final available width throughout the transition.

The Topics compatibility suite checks all seven shapes at 320, 390, 768, 769, 1024, 1025, 1180 and 1440 pixels. It also exercises rapid changes, keyboard input and slow image delivery. All 30 Topics checks and six portrait checks passed across Chrome, Edge, Firefox, desktop WebKit, Android Chromium emulation and iPhone WebKit emulation. Ten existing homepage visual baselines passed without updates. The portrait test checks that ten resize events with unchanged dimensions produce zero extra WebGL draws when WebGL is available.

In one alternating Windows-hosted iPhone 15 WebKit session, opening Photography, Art / Design, Economics and then collapsing produced median frame intervals of 76 and 81 ms with the previous sizing rules and 68 and 78 ms with the new rules. The respective 95th percentiles were 108 and 102 ms versus 101 and 105 ms. Other sessions varied substantially. Pixel 7 Chromium with 4× CPU slowdown measured 17 ms at the 95th percentile before and after. Physical Apple and Android device performance remains unverified.

## Deployment boundary

`npm run build` and all test commands are local operations. They do not deploy or notify subscribers. Vercel production deployment and the post-deployment OneSignal workflow remain external release steps.
