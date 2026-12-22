# Architecture for 500 Apps × 86 Locales

This repository is engineered to scale cleanly from the initial 8 tools to **500+ browser utilities** across **all 86 target locales** defined in `../docs/SEO_STRATEGY.md` while staying fast, static-first, and Cloudflare-friendly.

## 1. 86-Locale System & Progressive Rollout

- **Single source of truth:** `src/lib/i18n/locales.ts` defines all 86 locales across 4 tiers:
  - **Tier 1 (13 locales / 12 AdSense entries):** `en`, `es-419`, `es-ES`, `de`, `ja`, `fr`, `pt-BR`, `pt-PT`, `it`, `nl`, `ko`, `zh-Hans`, `zh-Hant`
  - **Tier 2 (12 AdSense locales):** `sv`, `nb`, `da`, `fi`, `pl`, `cs`, `he`, `el`, `hu`, `ro`, `sk`, `ca`
  - **Tier 3 (26 AdSense locales):** `ar`, `id`, `vi`, `tr`, `th`, `ru`, `uk`, `fil`, `ms`, `hi`, `bn`, `ta`, `te`, `mr`, `gu`, `kn`, `ml`, `pa`, `ur`, `bg`, `hr`, `sr-Latn`, `sl`, `lt`, `lv`, `et`
  - **Tier 4 (35 Non-AdSense locales):** Europe (11), Middle East & Central Asia (9), South & Southeast Asia (8), Africa (7)
- **Zero untranslated / duplicate pages:** A locale only becomes active and emits routes/sitemaps/`hreflang` alternates once:
  1. `src/i18n/ui/<locale-id>.json` and `src/i18n/categories/<locale-id>.json` exist, AND
  2. One or more published apps have a verified `src/apps/<slug>/locales/<locale-id>.json`.
- **Reciprocal `hreflang` precision:** `catalog.ts` tracks exact `localesForPath(path)` so every generated page and sitemap entry only references locales that actually exist for that exact route, plus `x-default` pointing to `en`.
- **Zero 86-locale client JS bloat:** Astro passes ONLY the active locale's `ui` and `common` dictionaries as props into each hydrated `<App client:load />` island. Adding locale #86 adds zero bytes to English or Japanese client bundles.
- **Hard AdSense isolation:** Every page emits `data-adsense="eligible"` (Tiers 1–3, 51 locales) or `data-adsense="excluded"` (Tier 4, 35 locales). `scripts/verify.mjs` enforces that Tier 4 pages never include AdSense scripts.

## 2. Scalable 12-Category Taxonomy (for 500 Apps)

Defined in `src/lib/categories.ts`, grouping ~500 apps into ~40 apps per topical hub:

`pdf` · `images` · `audio-video` · `files` · `text` · `developer` · `design` · `calculators` · `converters` · `productivity` · `security` · `everyday`

- Only categories with ≥1 published tool in a locale emit indexable hub pages (no thin/empty category pages).
- Each app also defines `tags: string[]` in `meta.ts` to power `relatedTools()` (category + shared tag scoring) for internal linking without creating thin tag archive URLs.

## 3. Modular App Anatomy

Each tool is self-contained under `src/apps/<slug>/`:

```text
src/apps/<slug>/
├── meta.ts            # Locale-independent manifest: published, category, tags, order, icon, schemaCategory?
├── locales/
│   ├── en.json        # Canonical English SEO + steps + example + FAQs + tool UI strings
│   ├── vi.json        # Vietnamese localization
│   └── <locale>.json  # Drop any of the 86 locale IDs to enable that language for this tool
├── View.astro         # Astro island boundary injecting ONLY the active locale's ui + common strings
├── App.tsx            # Interactive React component using Intl formatting (src/lib/i18n/format.ts)
└── <logic>.ts         # Pure unit-tested logic (plus optional .worker.ts)
```

## 4. SEO, Sitemaps & Asset Scaling

- **Sitemap Index:** `/webapps/sitemap.xml` is a `<sitemapindex>` referencing per-locale sitemaps (`/webapps/sitemaps/<locale-id>.xml`). Each locale sitemap stays well below Google's 50,000 URL / 50 MB limit even at 500+ apps × 86 locales.
- **Per-locale llms.txt (`src/lib/llms-txt.ts`):** each active locale publishes `/webapps/<locale-id>/llms.txt` (English: `/webapps/llms.txt`). It has an H1, the localized home tagline, the translated tools as absolute links grouped by category, links to every other active locale's llms.txt and to its own locale sitemap. Every page links it from the footer. Its strings come from the locale's site packs, never from English.
- **Structured Data (`src/lib/seo.ts`):**
  - Tool pages emit `WebPage`, `WebApplication` (with accurate `applicationCategory`), `BreadcrumbList`, and `FAQPage`.
  - Directory & category pages emit `CollectionPage`, `ItemList`, and `BreadcrumbList` (plus `<link rel="prev">` / `<link rel="next">` for pagination).
- **Shared Per-Route OG Images (`scripts/pack.mjs`):** Generates 1 branded 1200×630 PNG per canonical route (`/og/index.png`, `/og/category-<cat>.png`, `/og/<slug>.png`) rather than per locale — ~513 PNGs at 500 apps instead of 43,000+, keeping total static files around ~44,700 at full 500×86 scale (well inside Cloudflare Workers Paid 100,000-asset limit) and script-safe across CJK/RTL/Indic locales.
- **RTL & Multi-Script CSS:** `site.css` and `tools.css` use CSS logical properties (`padding-inline`, `margin-inline`, `inset-inline`, `border-inline-start`, `text-align: start`), automatic `[dir="rtl"] .rtl-flip` arrow mirroring, and zero-weight system font stacks via `html[data-script="..."]`.

## 5. Adding a New App or Locale

- **New app:** `npm run new -- <slug> <category>`
- **Track 86-locale coverage:** `npm run i18n:status`
- **Add a new language (e.g. Japanese `ja` or Arabic `ar`):**
  1. Add `src/i18n/ui/<id>.json` and `src/i18n/categories/<id>.json`
  2. Add `src/apps/<slug>/locales/<id>.json` for translated apps
  3. Run `npm run verify` (automatically validates completeness, reciprocal `hreflang`, RTL direction, AdSense gate, and zero orphan pages)
