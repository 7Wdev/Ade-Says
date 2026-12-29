# Testing

```bash
npm run verify
```

This runs lint, unit tests, type checks, the build and the bundle check. Run the browser tests too when you change how something looks or behaves.

| Command | Tests |
| --- | --- |
| `npm run test:unit` | Content, search, bookmarks, gallery layout, clock, background, narration, notifications |
| `npm run test:e2e` | Every page and control in Chromium |
| `npm run test:compatibility` | The same and more in Chrome, Edge, Firefox, WebKit, a Pixel 7 and an iPhone 15 |
| `npm run test:visual` | Screenshots of every page, compared with `tests/__screenshots__` |

Install the browsers once:

```bash
npx playwright install chromium firefox webkit
```

The compatibility tests also use the Chrome and Edge on your computer.

To test a site that already runs, set `PLAYWRIGHT_TEST_BASE_URL` to its address.

## Folders

```text
tests/
├── unit/            Plain functions, with the test runner of Node
├── e2e/             What visitors do
├── compatibility/   Drawing and layout that differ between browsers
├── visual/          Screenshots
└── helpers/
```

OneSignal and Giscus are replaced by local answers, so tests never notify anyone.

## Screenshots

`npm run test:visual:update` replaces all of them. Use it only after a visual change you wanted, and look at every changed picture. Screenshots depend on the browser and the operating system.

## Bundle check

`npm run check:bundle` reads `dist/` and fails when

- a page loads more code or styles than its limit in `scripts/checks/bundle-budget.mjs`
- home, blog or portfolio load React or styles of a detail page
- home loads something only other pages need, such as formulas or search
- frosted glass reaches Safari only

`node scripts/checks/module-graph.mjs /_astro/<file>.js` lists what a file pulls in.

## By hand

Playwright imitates phones, but not their speed or graphics chip. After changes to animations, scroll through home on a real phone and open a few topics.

To compare performance, measure the old and the new build on the same computer with the same slowed connection, several times each. Aim for a largest contentful paint under 2.5 s, a layout shift under 0.1 and less than 200 ms of blocking time.
