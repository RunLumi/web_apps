# Lumi Web Apps

Eight browser tools in English and Vietnamese, built with Astro, React, Tailwind CSS and strict TypeScript. Shared UI can use code-owned shadcn/ui components backed by Base UI. Cloudflare Workers Static Assets serves the generated site under [runlumi.app/webapps](https://runlumi.app/webapps). This is the intended production address. Pushes to `main` deploy after the verification and browser tests pass.

## Run locally

Use Node 24 and the committed npm lockfile.

```sh
npm ci
npm run dev
```

Open [localhost:4321/webapps](http://localhost:4321/webapps) or [the Vietnamese directory](http://localhost:4321/webapps/vi). Astro dev includes drafts. To check redirects, production metadata, previews and headers, use the production build.

```sh
npm run verify
npm run preview
```

Open [127.0.0.1:8787/webapps](http://127.0.0.1:8787/webapps). Stop the preview before running Playwright, which launches its own local Worker.

## Start another tool

```sh
npm run new -- print-photo-sheet files
```

This creates `src/apps/print-photo-sheet/`. A draft is visible during development. Production discovers only entries with `published: true`. Use `files`, `build`, `daily` or `work` for the initial category.

| File | Owns |
| --- | --- |
| `meta.ts` | Display order, Tabler Outline icon name, category, localized title, description, search aliases, instructions, example and limitation |
| `App.tsx` | The interactive React component. Access browser APIs in event handlers or effects |
| `View.astro` | The static entry and per-tool React hydration boundary |
| Local `*.ts` files | Testable conversion or calculation functions and optional browser workers |

The directory discovers manifests, renders 24 cards per page, and links each category and pagination page in HTML. Search loads the language-specific index only when the current cards do not span the whole catalog. A detail page loads its own interactive module. No router bundle imports every app. Local storage holds only saved app IDs and list preference.

## Included tools

| Tool | Working result |
| --- | --- |
| [Image compressor](src/apps/image-compressor) | JPEG or WebP output, dimensions and size comparison |
| [JSON to CSV](src/apps/json-to-csv) | CPU work in a browser worker, nested columns, formula guard and UTF-8 export |
| [Focus timer](src/apps/focus-timer) | Custom work and break intervals, tab countdown and pause |
| [Pour-over coffee](src/apps/pour-over-coffee) | Cumulative scale targets and a timed four-pour recipe |
| [Subtitle shifter](src/apps/subtitle-shifter) | Millisecond adjustment, zero-time handling and SRT download |
| [CSS box shadow](src/apps/css-box-shadow) | Live preview, CSS declaration and validated fragment links |
| [Random teams](src/apps/team-generator) | Balanced teams with copy and text export |
| [Running pace](src/apps/running-pace) | Kilometer or mile checkpoints and fractional split CSV |

Files and calculations are handled in the tab. Page delivery still needs a connection. There is no service worker, account, analytics SDK, database or cloud sync. Closing or refreshing clears unsaved work.

## Checks

```sh
npm run verify
./node_modules/.bin/playwright install chromium --only-shell
npm run test:e2e
npm run test:scale
```

- `verify` runs Astro diagnostics, Node unit tests, a production build, metadata and internal link checks, and a Wrangler dry run.
- Playwright runs real tasks against local Wrangler, including downloads, keyboard search, shared settings, timing and responsive layouts. Set `CHROMIUM_PATH` to use an existing Chromium binary.
- The optional scale test builds 1,000 additional synthetic apps in a temporary checkout. It measures catalog and routing capacity. It does not model large media binaries, real user traffic or acquisition.
- The site emits canonical and language alternates, Schema.org WebApplication and breadcrumb data, catalog ItemLists, 1200 × 630 branded social previews and a [scoped sitemap](https://runlumi.app/webapps/sitemap.xml).

Read the [client-library guide](docs/CLIENT_LIBRARIES.md), [app registry](docs/APP_REGISTRY.md), [deployment and rollback](docs/DEPLOYMENT.md), [the roadmap](docs/ROADMAP.md) and [contributor guidance](AGENTS.md). The Lumi marks are owned by CLOUDJET SOLUTIONS PTE. LTD. See the [original notice](public/brand/NOTICE.md). Dependency license notices are bundled at `/webapps/notices.txt`.
