# Lumi Web Apps

Browser tools built for **500+ apps across 86 target locales**, powered by Astro, React, Tailwind CSS, and strict TypeScript. Shared UI can use code-owned shadcn/ui components backed by Base UI. Cloudflare Workers Static Assets serves the generated site under [runlumi.app/webapps](https://runlumi.app/webapps). Pushes to `main` deploy after the verification and browser tests pass.

## Agent access

Connect an MCP client to **https://runlumi.app/webapps/mcp** for all eight tools over Streamable HTTP. Cloudflare processes these calls remotely. Use synthetic or non-sensitive data. Browser tools remain local. For private work use local MCP with a trusted client. After `npm ci` on Node 24, use [.mcp.json](.mcp.json) for stdio or start `npm run mcp:http` at `http://127.0.0.1:8788/mcp`. See the [connection guide and first call](docs/MCP.md). Run `npm run test:mcp` to check both transports.

## Run locally

Use Node 24 and the committed npm lockfile.

```sh
npm ci
npm run dev
```

Open [localhost:4321/webapps](http://localhost:4321/webapps) or [the Vietnamese directory](http://localhost:4321/webapps/vi). Astro dev includes drafts. To check redirects, production metadata, previews, sitemaps, and headers, use the production build:

```sh
npm run verify
npm run preview
```

Open [127.0.0.1:8787/webapps](http://127.0.0.1:8787/webapps). Stop the preview before running Playwright, which launches its own local Worker.

## Start another tool

```sh
npm run new -- print-photo-sheet images
```

This creates `src/apps/print-photo-sheet/` with `meta.ts`, `locales/en.json`, `locales/vi.json`, `View.astro`, and `App.tsx`. Production discovers only entries with `published: true`.

Available categories (12 topical hubs designed for 500+ apps):
`pdf`, `images`, `audio-video`, `files`, `text`, `developer`, `design`, `calculators`, `converters`, `productivity`, `security`, `everyday`.

| File | Owns |
| --- | --- |
| `meta.ts` | Locale-independent manifest: `published`, `category`, `tags`, `order`, `icon`, optional `schemaCategory` |
| `locales/<lang>.json` | Per-locale SEO & content pack: `name`, optional `h1`, `title`, `summary`, `description`, `keywords`, `steps`, `example`, `faqs`, and `ui` strings |
| `App.tsx` | Interactive React component receiving only the active locale's `ui` and `common` props (zero cross-locale bundle bloat) |
| `View.astro` | Static entry and per-tool React hydration boundary |
| Local `*.ts` files | Testable conversion or calculation functions and optional browser workers |

## 86-Locale Support & Coverage

All 86 target locales (51 AdSense-eligible locales across Tiers 1–3 + 35 AdSense-excluded Tier 4 locales, including 5 RTL languages) are registered in `src/lib/i18n/locales.ts`. Only locales with installed site packs (`src/i18n/ui/<id>.json` and `src/i18n/categories/<id>.json`) and verified app translations emit routes, per-locale sitemaps, and reciprocal `hreflang` alternates.

Check translation progress anytime:

```sh
npm run i18n:status
```

Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full 500-app × 86-locale architecture, Sitemap Index design, RTL/multi-script typography, and Cloudflare asset budget.

## Included tools

| Tool | Category | Working result |
| --- | --- | --- |
| [Image compressor](src/apps/image-compressor) | `images` | JPEG or WebP output, dimensions and size comparison |
| [JSON to CSV](src/apps/json-to-csv) | `developer` | CPU work in a browser worker, nested columns, formula guard and UTF-8 export |
| [Focus timer](src/apps/focus-timer) | `productivity` | Custom work and break intervals, tab countdown and pause |
| [Pour-over coffee](src/apps/pour-over-coffee) | `everyday` | Cumulative scale targets and a timed four-pour recipe |
| [Subtitle shifter](src/apps/subtitle-shifter) | `audio-video` | Millisecond adjustment, zero-time handling and SRT download |
| [CSS box shadow](src/apps/css-box-shadow) | `design` | Live preview, CSS declaration and validated fragment links |
| [Random teams](src/apps/team-generator) | `productivity` | Balanced teams with copy and text export |
| [Running pace](src/apps/running-pace) | `calculators` | Kilometer or mile checkpoints and fractional split CSV |

## Checks

```sh
npm run verify
npm run i18n:status
./node_modules/.bin/playwright install chromium --only-shell
npm run test:e2e
npm run test:scale
```

- `verify` runs Astro diagnostics, Node unit tests, a production build, Sitemap Index & per-locale sitemap validation, reciprocal `hreflang`, RTL/AdSense gate checks, JSON-LD checks, link/asset validation, and a Wrangler dry run.
- `test:scale` builds 500 synthetic apps across 5 diverse locales (`en`, `vi`, `ja` [CJK], `ar` [RTL], `is` [Tier 4 AdSense-excluded]) in a temporary isolated checkout to prove 500-app multilingual capacity.

Read the [client-library guide](docs/CLIENT_LIBRARIES.md), [app registry](docs/APP_REGISTRY.md), [architecture](docs/ARCHITECTURE.md), [deployment and rollback](docs/DEPLOYMENT.md), [the roadmap](docs/ROADMAP.md), and [contributor guidance](AGENTS.md). The Lumi marks are owned by CLOUDJET SOLUTIONS PTE. LTD. See the [original notice](public/brand/NOTICE.md). Dependency license notices are bundled at `/webapps/notices.txt`.
