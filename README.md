# Ade Says

Ade Says is a static-first, bilingual personal blog and photography portfolio built with Astro 7 and React 19. Astro renders route HTML at build time. React handles the article reader, the virtualized photo viewer, and the homepage clock. The archive search uses a small browser module and loads its full-text index on demand.

The migration preserves the existing URLs, content workflow, visual system, OneSignal integration, Giscus mapping, bookmark storage contract, and gallery originals while substantially reducing route-level JavaScript.

## Quick start

Requirements:

- Node.js 24.16 or newer; the repository pins the recommended version in `.nvmrc`.
- npm 11 or a compatible npm release supplied with Node 24.

```bash
npm ci
npm run dev
```

The local site is available at `http://localhost:4321`. To run browser tests on a new machine, install the pinned Chromium runtime once:

```bash
npx playwright install chromium
```

## Project commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Astro development mode. |
| `npm run build` | Type-check and produce the static site in `dist/`. |
| `npm run preview` | Serve the production build locally. |
| `npm run check` | Run Astro and TypeScript diagnostics. |
| `npm run lint` | Enforce Astro, TypeScript, and React hook rules. |
| `npm run test:unit` | Run deterministic content, search, SEO, bookmark, gallery, and clock tests. |
| `npm run test:e2e` | Build and exercise critical browser interactions. |
| `npm run test:visual` | Build and compare the checked-in responsive screenshots. |
| `npm run test:visual:update` | Rebuild every visual baseline after an approved visual change. |
| `npm run check:bundle` | Validate bundle budgets and home-route isolation after a build. |
| `npm run verify` | Run lint, unit tests, the production build, and bundle gates. |
| `npm run generate:article-images` | Refresh article image dimensions and thumbnail theme colors. |
| `npm run generate:photos` | Refresh typed photography catalogs from source images. |
| `npm run generate:tikz` | Compile fenced TikZ sources into the generated diagram module. |

## Documentation

- [Architecture](docs/ARCHITECTURE.md) describes rendering boundaries, feature ownership, naming rules, and compatibility contracts.
- [Content authoring](docs/CONTENT-AUTHORING.md) documents post folders, bilingual pages, media, and generation steps.
- [Gemini narration guide](docs/GEMINI-NARRATION.md) walks authors and agents through Riko recording, bilingual pronunciation, synchronization and testing.
- [Verification](docs/VERIFICATION.md) records the quality gates, visual matrix, route-isolation rules, and measured bundle reductions.

## Deployment

The project is configured for Vercel as an Astro static site. `vercel.json` intentionally contains no SPA fallback rewrite, so Vercel serves Astro's generated route files directly. Production deployment is not part of the local build or verification commands.

The notification workflow requires the repository secrets `ONESIGNAL_APP_ID` and `ONESIGNAL_REST_API_KEY`. It preserves the established `src/content/posts/<slug>/index.md` trigger contract and waits for the production deployment before notifying subscribers.
