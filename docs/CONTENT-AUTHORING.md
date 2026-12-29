# Write an article

Every article has its own folder. Its name is the address: `02-steganography` becomes `/post/02-steganography`.

```text
src/content/posts/<slug>/
├── index.md
├── banner.webp
└── assets/
```

## Front matter

`title`, `author`, `date` and `excerpt` are required.

```yaml
---
title: "English title"
titleAr: "العنوان العربي"
author: "Ade"
date: "August 30, 2026"
excerpt: "Shown on the card and in search results."
excerptAr: "الوصف العربي"
tags: "topic-one, topic-two"
thumbnail: "./banner.webp"
pinned: true
pinnedRank: 1
---
```

Write one field per line, tags separated by commas, and dates with an English month name.

## Two languages

English comes first, then this line, then Arabic. Use it once.

```markdown
English text.

===AR===

النص العربي.
```

## Several pages

Put more Markdown files next to `index.md`. Numbered files follow in order, then the rest by name. `pageTitle` and `pageTitleAr` name a page. Renaming a published page loses its bookmarks.

## Pictures, code and formulas

- Link pictures relative to the Markdown file: `![Alt text](./assets/chart.png)`.
- Formulas go between `$` or `$$`.
- A code block with the language `html-live` becomes a small interactive page. It can start with `<!-- sandbox-height: 500 -->`, with `<!-- sandbox-chrome: none -->` to hide the frame, and with `<!-- sandbox-type: diagram -->` for a drawing without controls.
- A code block with the language `tikz` becomes a diagram.

Run these after a change, and commit the results:

```bash
npm run generate:article-images
```

```bash
npm run generate:tikz
```

## Photos

Originals are in `public/<catalog>/` and thumbnails in its `thumbs/` folder. Names and covers of the catalogs are in `scripts/generate/photo-catalogs.mjs`.

1. Add the photos. Their file names are their ids, so keep existing names.
2. If you replaced a photo, delete its old thumbnail.
3. Run `npm run generate:photos`.

## Publish

1. Read both languages in `npm run dev`. Check headings, links and alt texts.
2. Run `npm run verify`.
3. Push to `main`.

A new article notifies all subscribers. Later edits do not. Put `[skip-notify]` in the message of the last commit to publish silently.

To announce an article again, start the workflow "Notify Subscribers on New Post" on GitHub and enter the folder name.

For audio, see [Record an article](NARRATION.md).
