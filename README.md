# Ade Says

A personal blog and photo gallery in English and Arabic: [ade-says.vercel.app](https://ade-says.vercel.app).

Astro builds every page as static HTML. React runs the article reader and the photo galleries. Buttons and other controls come from [M3E](https://www.npmjs.com/package/@m3e/web), Material 3 as web components.

## Start

You need Node 24.16 or newer.

```bash
npm ci
npm run dev
```

The site opens at `http://localhost:4321`.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the site for development |
| `npm run build` | Checks the types and builds the site into `dist/` |
| `npm run preview` | Serves the built site |
| `npm run verify` | Runs lint, unit tests, build and bundle check. Do this before every push |
| `npm run test:e2e` | Tests the site in Chromium |
| `npm run test:visual` | Compares screenshots |
| `npm run test:compatibility` | Tests Chrome, Edge, Firefox, Safari's engine and two phones |
| `npm run generate:photos` | Updates the galleries after photos change |
| `npm run generate:article-images` | Updates sizes and colors after article pictures change |

`package.json` has the rest.

## Folders

```text
src/          The site
scripts/      Generators, checks, narration tools and the notification sender
tests/        Unit, browser and screenshot tests
narration/    Texts of the recorded articles
docs/         Guides
```

## Guides

- [Write an article](docs/CONTENT-AUTHORING.md)
- [Record an article](docs/NARRATION.md)
- [How the code is organized](docs/ARCHITECTURE.md)
- [Testing](docs/TESTING.md)

## Publishing

Vercel publishes every push to `main`. A push with a new article also notifies the subscribers, once the article is live. That needs the repository secrets `ONESIGNAL_APP_ID` and `ONESIGNAL_REST_API_KEY`.
