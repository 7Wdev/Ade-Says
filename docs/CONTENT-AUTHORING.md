# Content authoring

## Post folder contract

Every article lives in its own slug directory:

```text
src/content/posts/<slug>/
├── index.md
├── banner.webp
└── assets/
```

The `index.md` path is part of the notification workflow contract. Do not rename the main file or move posts outside `src/content/posts`.

## Main frontmatter

The main page requires `title`, `author`, `date`, and `excerpt`. Other fields are optional and retain the existing flat frontmatter format.

```yaml
---
title: "English title"
titleAr: "العنوان العربي"
author: "Ade"
date: "August 30, 2026"
excerpt: "English archive and social description."
excerptAr: "الوصف العربي"
tags: "topic-one, topic-two"
thumbnail: "./banner.webp"
pinned: true
pinnedRank: 1
---
```

Use a comma-separated string for `tags`. Dates must be parseable by JavaScript and should use an unambiguous English month name. Asset paths may be post-relative, root-relative, or external; post-relative paths are resolved and fingerprinted during the build.

## Bilingual body

English and Arabic share a Markdown file. Separate them with the exact standalone delimiter:

```markdown
English content appears first.

===AR===

المحتوى العربي يأتي بعد الفاصل.
```

The reader, headings, and bookmark indices depend on this delimiter and the resulting token order. Do not insert a second delimiter or change it to a heading.

## Multi-page posts

Additional Markdown files may sit beside `index.md`. Ordering is deterministic:

1. `index.md` or `main.md`.
2. Files with a numeric prefix, ordered numerically.
3. Remaining files, ordered lexically.

Use `pageTitle` and `pageTitleAr` for page-specific labels:

```yaml
---
pageTitle: "Experiment"
pageTitleAr: "التجربة"
---
```

Keep media relative to the Markdown page that references it. Nested page filenames produce stable page identifiers, so renaming a published page should be treated as a compatibility change.

## Article media and extensions

- Markdown images and HTML `<img>` sources accept post-relative paths. Generated dimensions prevent layout shift.
- Fenced `html-live` blocks render in isolated interactive sandboxes. The optional first-line directive `<!-- sandbox-height: 500 -->` sets the initial frame height.
- Fenced `tikz` blocks must be regenerated before commit with `npm run generate:tikz`.
- Math uses the existing Remark/Rehype KaTeX pipeline.

After adding or replacing article images, run:

```bash
npm run generate:article-images
npm run check
npm run test:unit
```

## Photography catalogs

Full-resolution photographs live in the catalog's public directory, and matching WebP thumbnails live in its `thumbs/` directory. Catalog metadata is declared in `scripts/generate-photo-catalogs.mjs` and emitted as typed data.

When adding or changing photographs:

1. Preserve the original filename stem as the stable photo identifier.
2. Remove the matching thumbnail if the contents of an existing original changed.
3. Verify that the configured cover photo identifier still exists.
4. Run `npm run generate:photos` to create missing thumbnails and refresh the catalog data.
5. Exercise the catalog and lightbox with `npm run test:e2e`.

The gallery grid loads thumbnails only. The lightbox is the sole consumer of original image paths.

## Article narration

Follow the [Gemini narration guide](GEMINI-NARRATION.md) when adding or replacing English or Arabic audio. Record each language separately. A changed recording needs its own timing file even when the article text stays the same.

## Publishing checklist

Before merging a post:

- Confirm both languages, headings, links, image alt text, and metadata.
- Run every applicable generator and review its diff.
- Run `npm run verify`.
- Run `npm run test:e2e` and `npm run test:visual` for reader or layout changes.
- Pushing a new article to `main` notifies the subscribers once it is live. Edits do not. Add `[skip-notify]` to the message of the last commit to publish an article silently.
- To announce an article again, or after a failed run, start the "Notify Subscribers on New Post" workflow by hand and enter the article's folder name.
