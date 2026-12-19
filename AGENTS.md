# Working on Lumi Web Apps

Deliver useful browser tools for specific tasks. The product is a directory of independent tools under `https://runlumi.app/webapps`. Treat 1,000 tools as capacity. A new page earns its place with a distinct task, a usable result and evidence that somebody needs it.

## Before coding

- Read [README.md](README.md), [the roadmap](docs/ROADMAP.md) and a neighboring app. State the user, the input, the output, the prior workaround and how to check the result. Extend a relevant app if a preset solves the same job.
- Run `npm ci` on Node 24. Create a draft with `npm run new -- <slug> <pdf|images|audio-video|files|text|developer|design|calculators|converters|productivity|security|everyday>`. Keep slugs stable. No central route registration is needed.
- Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) before adding locales or changing routing/SEO. All 86 locales live in `src/lib/i18n/locales.ts`, site UI/categories live in `src/i18n/`, and per-app translations live in `src/apps/<slug>/locales/<id>.json`. Never inject AdSense scripts on Tier 4 routes.
- Use the [Lumi brand system](https://github.com/RunLumi/brand.runlumi/blob/main/DESIGN.md), the supplied marks and [their ownership notice](public/brand/NOTICE.md). Match the existing warm paper, white work surfaces, navy headings, blue actions, self-hosted Geist and intact Tabler Outline icons. Keep glass in navigation. Use purposeful layouts that fit the task.

## Implementation

- Return useful static HTML and hydrate only the active tool. Keep heavy libraries inside the app, lazy-load them on demand and bound CPU, memory and output. Move expensive conversions to a browser worker.
- No app backend, credentials, tracking pixels, third-party runtime resources or network transmission of user inputs. Treat pasted data, files, URL fragments and storage as untrusted. Avoid raw HTML rendering. Never read other applications’ storage, cookies or APIs on this shared origin.
- Keep private content in memory by default. Save preferences under `lumi.webapps.`. Disclose any new persistence. A share link is public to whoever has it. Allowlist fields and validate limits. Provide user-initiated export before adding long-lived data.
- Use the shared URL helpers. Keep the parent site, root robots file, other routes and Cloudflare resources untouched. This project manages only its own static assets and path-scoped Worker.
- Keep English and every translated locale natural and search-intent localized (never ship untranslated English fallback pages under non-English routes). Write the real method, an independently checked example, and real FAQs. Never generate extra indexable routes by varying keywords. No fabricated traffic, testimonials, reviews or guarantees.

## Release checks

1. Add tests of a valid case, boundary and failure path. Exercise a real download or completed action in Playwright. Keep revisions small enough to review.
2. Set `published: true` only after both locales work. Run `npm run format`, `npm run verify` and `npm run test:e2e`. Review at 320, 375, 768 and 1440 px with keyboard and touch. Inspect network requests and local storage while processing a private example.
3. After directory or routing changes, run `npm run test:scale`. Its fixtures are temporary. Never commit generated pages, local credentials or test outputs.
4. Report the exact checks and distinguish repository changes, local proof and production results. Deployment and changes to other repositories need explicit direction. Follow [deployment notes](docs/DEPLOYMENT.md).
