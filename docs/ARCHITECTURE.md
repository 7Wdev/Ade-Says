# How the code is organized

Astro builds every page as complete HTML. React only runs where a page keeps a lot of state: the article reader and the photo galleries. Everything else is HTML, CSS and small browser modules.

## Folders

```text
src/
├── pages/        Routes. They pick the data and put a page together
├── layouts/      The document around every page
├── features/     One folder per part of the site
│   ├── article/      reader, contents, bookmarks, narration, sandbox, code, diagrams
│   ├── blog/         archive and search
│   ├── home/         hero, background, topics, portrait, clock, footer
│   ├── photography/  catalogs, gallery, lightbox
│   └── portfolio/
├── components/   Shared by several pages: navigation, fonts, notifications, SEO tags
├── lib/          Shared code without UI: content, search, SEO, assets, browser helpers
├── content/      The articles
├── generated/    Written by scripts. Never edit these by hand
├── config/       Font setup
├── styles/       Design tokens and the styles of the page frame
└── types/        Types used across folders
```

- A file lives next to the part of the page it belongs to, and so does its stylesheet.
- Features never import each other. `lib` imports neither features nor components.
- Imports start with `@/` when they leave the folder of a feature, and are relative inside it.
- Node loads some files directly, for the unit tests, the scripts and the Astro config. Their imports are relative and end in `.ts`, because Node does not know `@/`.

## What runs in the browser

| Page | Code |
| --- | --- |
| Every page | Navigation, tooltips off, loading other pages ahead of time |
| `/` | Greeting, pixel background, topics, portrait, clock |
| `/blog` | Search and notifications. The search index loads on first use |
| `/photography` | Nothing more |
| `/photography/<catalog>` | `GalleryViewer` (React) |
| `/portfolio` | Nothing more |
| `/post/<slug>` | `ArticlePage` (React) |

## Articles

`lib/content` reads the Markdown files and finds their pictures. `features/article/compile` turns them into a compact tree at build time, formulas included. The reader draws the opening blocks into the HTML and adds the rest while the visitor scrolls.

Bookmarks count the words of the finished article in order. Changing how text is split into words, or the length of the source text in the key, loses the bookmarks of visitors.

The buttons work before the code arrives: `ArticleStartup.astro` remembers an early tap and repeats it when the reader is ready.

## Photos

`npm run generate:photos` lists the photos and creates missing thumbnails. A gallery only loads thumbnails. The lightbox is the only place that loads an original.

`gallery-layout.ts` places the photos without measuring them, so `OpeningThumbnails.astro` can ask for the first ones before React starts.

## Home

`home-effects.ts` starts each effect shortly before it scrolls into view. The background and the silk behind the portrait draw in a worker, or on the page where workers cannot use WebGL. `canvas/canvas-renderer.ts` handles both.

Effects rest while they are off screen, covered or under the open menu, and with reduced motion.

## Changing pages

- `PageTransitionReveal.astro` keeps the old page visible until the first screen of the new one is complete, for 300 ms at most.
- `page-prerender.ts` lets Chromium build the likely next page in the background. Other browsers fetch its HTML.
- `asset-warmup.ts` loads fonts and pictures of other pages when the current one is idle.
- All of them respect Data Saver.

A page can run its scripts before anyone sees it. Anything that belongs to a real visit has to wait for `onPageActivated`.

## Fonts

`config/fonts.ts` defines them. Most families have a small file with the characters of the interface and a full one that loads only when a text needs it. A new icon has to be added to `SYMBOLS` there, or to `CORE_SYMBOLS` when it appears outside the blog.

## Notifications

`notification-controller.ts` keeps the button in sync with the browser, OneSignal and other tabs. A saved hint shows the right state before OneSignal has loaded.

`scripts/notify-subscribers.mjs` runs on GitHub after a push with a new `index.md`. The slug makes sure that nobody gets the same article twice.

## Easy to break

- **Topics pictures.** An animated `transform`, `filter` or `opacity` puts a picture into its own layer, which flickers on phones. They animate registered custom properties instead.
- **Frosted glass.** Write `-webkit-backdrop-filter` before `backdrop-filter`. The other way round, the minifier removes the effect everywhere except Safari.
- **Menu width.** The menu button disappears at 660 px. `shell.css`, `navigation-fallback.css` and `MobileMenuController.astro` have to agree.
- **Article cards.** `content-visibility` makes the page jump, because the browser guesses their height.
- **Hyphenated titles.** They set `hyphenate-character`, or Chromium loads a full font for one hyphen.
- **Changed pictures.** Browsers keep files from `public/` for up to a month. Give a changed picture a new name.

## Keep these as they are

Visitors, search engines or other services depend on them:

- Addresses of pages, articles, galleries and pictures
- `https://ade-says.vercel.app` as the main address
- `src/content/posts/<slug>/index.md`
- The OneSignal worker path and app settings
- The comments, which Giscus finds by the path of the page
- The bookmark key `ade-says:article-word-bookmarks:v1` and its word numbers

## Style

- Components are `PascalCase`, hooks `useSomething`, other files `kebab-case`.
- Fixed values are `UPPER_CASE` with their unit: `HOVER_INTENT_MS`.
- Yes-or-no values start with `is`, `has` or `can`.
- Comments are short and say why, not what.
