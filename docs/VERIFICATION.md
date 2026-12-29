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
- Pages opened from the site draw their whole first screen at once, and nothing holds them afterwards. Idle pages fetch the fonts of other pages, except with Data Saver.
- Background pages follow the pointer, the mobile menu or the card a visitor stops at, and stay off with Data Saver or a slow connection. They contact OneSignal only after they open.
- The portrait's silk falls back to the main thread when its worker cannot load, and every footer shape exists in the generated sprite.
- Lazy search loading plus upgraded M3E pending, title, full-text, typo, and empty states.
- OneSignal startup, cached returning status before the first paint, token verification, late tokens, dismissed and denied prompts, download and startup retry, the blocked-download and iPhone messages, and unsubscribe across reloads and tabs.
- Page widths, the navbar, catalog titles and gallery columns on small, folded, unfolded, low and large screens.
- Slowly arriving fonts request no additional faces.
- Article controls at their final place without modules, repeated early taps, the preloaded plastic film, and backgrounds that rest under the mobile menu.
- Gallery thumbnail loading before and after a scroll, full-resolution loading feedback, lightbox scroll locking, and focus restoration after activation without focus.
- Gallery recovery with suppressed intersection and load callbacks, a stalled decode promise, an interrupted WebP request, delayed originals, and a failed original followed by reopening. Check that loaded tiles have no active skeleton animations and the lightbox removes its indicator.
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
| Home | 248.2 KiB gzip | 60.3 KiB gzip | 75.7% | 60% |
| Blog before search | 237.2 KiB gzip | 86.8 KiB gzip | 63.4% | 60% |
| Portfolio | 176.0 KiB gzip | 51.9 KiB gzip | 70.5% | 50% |

`npm run check:bundle` rejects home dependencies on OneSignal, Giscus, the search endpoint, KaTeX, TikZ, article bodies, and photography catalog data. It also checks the home, blog, and portfolio HTML and stylesheets for article and gallery detail selectors. Article budgets apply to the markup, with a separate limit for the embedded styles. The check fails when a backdrop filter reaches production for Safari only, except on the lightbox.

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

An earlier build-time Markdown experiment was rolled back. On a cold Pixel 7 emulation profile with 4× CPU slowdown, 150 ms network latency, and 1.6 Mbps downstream, median steganography reader readiness improved from 4.87 s to 3.99 s. Switching to Arabic took 617 ms, up from 523 ms. The later compiled reader is measured separately below.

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

The five-symbol homepage font uses 6,912 bytes compared with 28,468 bytes for the full site subset. Embedding small stylesheets eliminates three blocking CSS requests on home and increases its compressed HTML from about 21 to 32 KiB. Shared styles travel again on subsequent document requests. A later change embeds the article and math stylesheets as well. The browser can reuse the reader's local body font for sandbox demos without relying on Google Fonts availability.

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

### Background rendering at the footer

The mobile footer can fill the viewport. To measure draw calls, the test session forced the main-thread WebGL fallback, scrolled past the portrait and clock to the bottom, waited one second, then counted calls to `drawArrays` for 3.2 seconds. Pixel 7 Chromium went from 192 background calls to zero and iPhone 15 WebKit went from 186 to zero. The offscreen silk canvas already made zero calls. The compatibility tests separately check worker playback messages, rapid jumps between sections and partial exposure of the background.

### Homepage startup

Local Astro preview measurements used Pixel 7 Chromium emulation, disabled HTTP caching, 150 ms latency, 200,000 bytes per second downstream and 90,000 upstream. Three navigations per build measured time from navigation start to `customElements.whenDefined('m3e-button')`. The median moved from 2,122 ms to 1,878 ms. This measures component registration, not first paint or the time a native link becomes usable. The number of JavaScript resource entries at load fell from 18 to 13. The portrait finished at a median of 3,642 ms, previously 3,710 ms.

### Greeting font comparison

The homepage measures all greetings at startup. Russian now requests 2,736 bytes of italic Playfair Display instead of 23,352 bytes of Cyrillic. Keep the normal display stack after the greeting subset in CSS. The subset alone changed vertical positioning despite identical word widths. With the complete stack, captures of the greeting at 390 and 1440 CSS pixels matched the original pixels in Chromium, Firefox and WebKit. The proposed Hebrew subset still changed rendering at 1440 pixels, so the full Hebrew face remains in use.

The six browser profiles passed all 36 greeting and Topics checks. All 13 homepage visual comparisons passed against unchanged baselines. The Russian visual test sets the language attribute used by the rotating greeting.

### Compiled article reader

The comparison build used the source at `483d8af` with the same installed dependencies. With third parties blocked, a 390 px Chromium viewport and both languages visited, the sum of gzip-compressed local JavaScript responses fell from 311,992 to 223,031 bytes on the first post and from 396,633 to 226,544 bytes on Steganography. The corresponding gzip HTML sizes rose from 15,732 to 15,830 and from 43,034 to 51,480 bytes. This measurement includes code requested during reading and excludes inline scripts. The bundle budget separately counts the static entry graph and executable inline scripts.

All 3,207 sampled elements in the two bilingual readers retained their tag, classes, text and bookmark index. After image decoding and font loading at 390 px, each of Chromium, Firefox and WebKit matched its previous Steganography build within one CSS pixel for the widths, heights and horizontal positions of 1,698 English and 1,314 Arabic elements. The delayed-image test holds back five photos, checks the reserved boxes and then verifies their decoded dimensions. The test covers a Firefox shift that could move the last word during a triple-click.

Three cold runs per build in the order previous, current, current, previous, previous, current used a local gzip server and Pixel 7 Chromium with 4× CPU slowdown, 150 ms latency and 1.6 Mbps downstream. The Steganography medians were as follows.

| Measurement | Previous | Compiled |
| --- | ---: | ---: |
| First contentful paint | 992 ms | 1,004 ms |
| Largest contentful paint before switching | 3,212 ms | 2,100 ms |
| First indexed English word | 4,145 ms | 3,715 ms |
| Arabic selection to first indexed word and next frame | 303 ms | 303 ms |
| Arabic selection to document fonts ready | 1,422 ms | 1,448 ms |
| Layout shift before switching | 0.034 | 0.034 |

The small differences in first paint and font completion fall within the observed run ranges. The Arabic prose font starts on selection. Chromium, Firefox and WebKit each requested it zero times in English and once in total through Arabic, English and Arabic switches. The six-profile suite passed 411 checks with three existing modifier-click skips. All 29 visual baselines passed. After the final font request adjustment, all 78 focused reader checks passed.

## Core fonts, staged photos and embedded styles

Three alternating cold loads per build used the Pixel 7 profile with 4× CPU slowdown, 150 ms latency and 1.6 Mbps downstream on a local HTTP/2 server. Values are medians, before → after.

| Route | First contentful paint | Largest contentful paint | Load event | Transferred before load |
| --- | ---: | ---: | ---: | ---: |
| Home | 692 → 648 ms | 1,064 → 840 ms | 4,063 → 3,812 ms | 713 → 674 kB |
| Blog | 476 → 476 ms | 2,072 → 2,016 ms | 2,546 → 2,329 ms | 421 → 378 kB |
| Photography | 456 → 436 ms | 1,596 → 1,508 ms | 2,680 → 2,334 ms | 451 → 385 kB |
| Crete gallery | 412 → 428 ms | 1,496 → 900 ms | 5,549 → 1,863 ms | 964 → 295 kB |
| Portfolio | 436 → 456 ms | 1,132 → 648 ms | 1,473 → 1,335 ms | 208 → 153 kB |
| First article | 968 → 524 ms | 3,036 → 2,784 ms | 3,013 → 2,756 ms | 511 → 465 kB |
| Steganography | 1,120 → 464 ms | 2,076 → 1,996 ms | 2,744 → 2,137 ms | 484 → 293 kB |

In the gallery the first photo appeared at 2.87 s instead of 4.12 s, and every photo in the first viewport at 3.70 s instead of 5.59 s. Its main thread was busy for 12 ms per second while idle, down from 123 ms, because skeletons of unrequested tiles no longer animate offscreen. Splitting the greeting into an entrance and an exit reduced home from 60 to 38 style recalculations per second. 223 samples of the greeting's opacity, blur and transform matched the original in each engine.

Chromium, Firefox and WebKit rendered every route in both builds at five scroll positions on desktop and phone viewports, along with the open lightbox, mobile menu, contents drawer, search results, and hovered cards and links. Page heights matched. Differences stayed at antialiasing level, apart from a blinking light in one demo and Firefox's word spacing. Explicit kerning moves some Firefox words by less than half a pixel, which can wrap a contents entry where Chromium does.

The minifier had removed the standard `backdrop-filter`, so Chrome, Edge and Firefox showed no frosted glass on the article navbar, the catalog labels and other glass surfaces, while Safari did. The new build restores it. The lightbox keeps its production appearance because the page behind it already has a blur. The mobile menu no longer declares a 40 px blur, which its nearly opaque background hid.

Chrome and Edge passed all 74 interaction tests and Android passed 73 with one skip. The remaining failures also occur with the previous build in the same environment:

- Firefox: narration seeking (1).
- WebKit and iPhone: the portrait's silk rendering, the steganography pixel check (iPhone), and three timing races. The lightbox test loses the tile when WebKit remeasures the gallery, the contents drawer test presses Enter before WebKit can focus the button, and the Topics test samples a colour that lasts a few frames.
- Visual: the 390 px blog and article baselines differ by about 1% (3 of 29).

These runs used Playwright's engines on Linux. They do not replace checks on physical iOS, macOS, Windows and Android devices.

## Home scrolling and page changes

Real touch swipes moved the Pixel 7 profile through Home and back at 4× CPU slowdown, starting 700 ms after load. Medians of three alternating runs, before → after: main-thread work 875 → 504 ms per second, long tasks 169 → 0 ms, dropped frames 9 → 2, slowest touch hit test 49 → 10 ms. `Input.synthesizeScrollGesture` does not scroll this page in headless Chromium, so the swipes use individual touch events.

Page changes were recorded in headless Chrome at a phone-sized window with 4× CPU slowdown. Times count from the tap.

| Change | Page visible | Buttons ready | Article or gallery interactive |
| --- | ---: | ---: | ---: |
| Home → Blog | 173 → 124 ms | 246 ms → before the tap | |
| Blog → Photography | 128 → 93 ms | 202 ms → before the tap | |
| Photography → Portfolio | 108 → 95 ms | 170 ms → before the tap | |
| Portfolio → Home | 161 → 128 ms | 253 ms → before the tap | |
| Blog → article | 128 → 87 ms | 219 ms → before the tap | 612 ms → before the tap |
| Photography → Crete | 164 → 94 ms | 282 ms → before the tap | 454 ms → before the tap |

These numbers apply when Chromium has built the page in the background. Without that, a page appears up to 65 ms later than before, or 190 ms on Home, and then shows its first screen complete with the right fonts. On a 150 ms, 1.6 Mbps connection Home appeared in 136 to 293 ms, compared with 137 to 240 ms before. Cold loads were unchanged on Home, Blog, Crete and the first article.

Two traps for later measurements: phone emulation gives a prerendered page a different size from the visible one, which breaks its crossfade only in the recording, and Chrome does not cache files from a server with an untrusted certificate, so slow-network runs need plain HTTP on localhost.

Chromium, Firefox and WebKit matched the previous build on every route at five scroll positions, desktop and phone. Only Home differs: the footer shapes and the portrait's shadow vary at antialiasing level, and WebKit no longer cuts off the top of the portrait's hair. The failures listed in the previous section remain the same.

## Phone tuning, notifications and screen sizes

The home page was measured at a phone-sized window in headless Chrome, which draws WebGL on the processor here. "GPU" is the time of the process that rasterizes and composites, in milliseconds per second.

| Situation | GPU | Renderer |
| --- | ---: | ---: |
| Idle | 230 → 155 | 160 → 135 |
| Scrolling | 223 → 138 | 199 → 185 |
| Opening and closing the menu | 405 → 237 | 334 → 206 |

At 4× CPU slowdown the menu's first frame appeared after 75 ms instead of 150 ms. Linux WebKit drew the menu at 21 to 24 frames per second instead of 11, and an opening Topics card at 16 to 17 instead of 8. The flicker of an opening picture was reproduced only in WebKit. Chromium shows an undecoded picture as an empty tile for a frame, so pictures are decoded before they can move.

The controls that need a module now look the same before and after it runs: 278 pixels of the article's first phone screen change, instead of 1,869, and 89 pixels of the archive, instead of 2,118.

On a 150 ms, 1.6 Mbps connection first paints and page weights stayed the same. On Photography the plastic film arrives after 1.68 s instead of 1.87 s. The first cover shares the connection with it and arrives after 1.49 s instead of 1.25 s, so the finished card appears earlier.

Every route was checked at 19 sizes from 320 × 568 to 2560 × 1440, including folded and unfolded phones, tablets in both directions and phones on their side. No page scrolls sideways, no text is cut off, and `responsive-layout.spec.ts` keeps six of these sizes under test. The visual baselines were regenerated after a review of every difference.

All Chrome and Android interaction tests pass. The remaining failures also occur with the previous build: narration seeking in Firefox, and in WebKit and iPhone the portrait's silk, the steganography pixel check and the lightbox focus race.

OneSignal cannot be reached from the test environment. The subscription flow ran against a mock, and the notification script against recorded answers. A real subscription and a real notification must be checked after a deployment.

## Topics flicker, phone rendering and slow connections

A phone flicker of the Topics pictures could not be seen in recordings from a computer, so its cause was measured instead. Headless Chrome with a software GPU (`--enable-gpu-rasterization --ignore-gpu-blocklist --use-angle=vulkan --use-vulkan=swiftshader --enable-features=Vulkan --enable-unsafe-swiftshader`) and the DevTools `LayerTree` domain list the layers of the page. Opening and closing one card used to take Home from 28 layers to 36 and back, moving the pictures between layers each time. It now stays at 15. `home-topics.spec.ts` fails if a picture changes its layer.

The same setup measured the drawing cost at a Pixel 7 size: Topics 365 → 98 ms, the photography sign 181 → 92 ms, the portrait's shadow 97 → 25 ms, and a series of swipes through Home about 5,000 → 3,475 ms. The page height no longer changes during the first scroll. It used to jump by up to 150 px in every engine.

For slow connections, a local HTTP/2 server with a trusted key ran behind a relay that shares one real bandwidth between all requests. Playwright's `route()` turns the browser cache off, so blocked hosts need `Network.setBlockedURLs`. Medians of cold visits, counted in milliseconds from the server's first answer, before → after:

| Page | 3G (700 kbps, 300 ms): buttons work | 3G: title and text fonts | 1.6 Mbps, 150 ms: buttons work |
| --- | ---: | ---: | ---: |
| Home | 3,377 → 2,718 | 7,947 → 2,724 | 1,389 → 1,209 |
| Blog | 4,984 → 2,857 | 3,860 → 1,893 | 2,261 → 1,994 |
| Photography | 4,786 → 3,259 | 4,226 → 2,379 | 2,142 → 2,065 |
| Portfolio | 2,408 → 2,018 | 1,506 → 1,487 | 1,112 → 928 |

First paints are unchanged. On the faster of the two lines the first cover of Blog and Photography arrives 0.3 to 0.4 s later than before, because the code goes first. Its preview is visible from the first paint.

| Tap 300 ms after loading | 3G: next page visible | 3G: its buttons work | 1.6 Mbps: next page visible |
| --- | ---: | ---: | ---: |
| Home → Blog | 4,723 → 555 | 8,490 → 3,190 | 943 → 551 |
| Blog → Photography | 2,579 → 619 | 2,542 → 589 | 1,027 → 555 |

On 3G the pixel background used to give up on its worker after four seconds and draw on the main thread for the whole visit. It now waits for the file. Articles no longer fade in a second time when their code arrives, which happened after 6.4 s on 3G in Chromium.

Blog, Photography and the first article matched the previous build pixel by pixel in Firefox, and at antialiasing level in Chromium and WebKit. On Home the cards have the same height in every engine at four widths. A picture of the whole previous page shows empty cards, because it skipped cards outside the viewport.

The remaining failures also occur with the previous build: narration seeking and an occasional sandbox timeout in Firefox, and in WebKit and iPhone the portrait's silk, the steganography pixel check and the lightbox focus race. No physical phone was available, so the flicker and the smoothness of scrolling still need a look on one.

## Deployment boundary

`npm run build` and all test commands are local operations. They do not deploy or notify subscribers. Vercel production deployment and the post-deployment OneSignal workflow remain external release steps.
