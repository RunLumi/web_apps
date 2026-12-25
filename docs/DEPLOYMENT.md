# Cloudflare deployment and rollback

The main RunLumi site has its own Worker on `runlumi.app/*`. This repository configures a separate Worker named `runlumi-web-apps`. Only `/webapps/mcp` runs the [public MCP handler](MCP.md) before assets. Other paths retain static routing. Keep the ASSETS and MCP_LIMIT bindings, HTTPS enforcement and disabled Worker observability. Verify a clean GET returns 405 with no-store, then run tools/list and all eight synthetic calls over HTTPS after release. GitHub Actions validates changes and deploys pushes to `main` after validation passes.

| Entry | Expected behavior |
| --- | --- |
| `runlumi.app/webapps` | Exact English directory |
| `runlumi.app/webapps/*` | Apps, localized routes, category pages, scoped sitemap and static assets |
| `runlumi.app/webapps/` | Redirect to the no-slash canonical address |
| `runlumi.app/webapps/unknown` | Real 404 and noindex |
| `runlumi.app/`, `/vi`, `/workspace`, `/robots.txt` and other paths | Existing site remains responsible |

Astro uses `base: '/webapps'` and writes to `dist/webapps`. Wrangler serves **dist** so the prefix is retained. The build places `_headers` at the asset root. Keep `html_handling` set to `drop-trailing-slash`. Do not add the root wildcard, a zone-wide custom domain, a SPA fallback or a root service worker.

[Cloudflare matches the full URL and prefers the most specific route](https://developers.cloudflare.com/workers/configuration/routing/routes/#matching-behavior). A query string on the exact entry, for example `/webapps?utm_source=demo`, reaches the parent wildcard. Use the clean directory link or tag a specific tool URL. If campaign links to that exact entry are essential, arrange a narrowly scoped redirect on the parent site to strip the query. Avoid `/webapps*` because it would also take sibling paths like `/webapps-old`.

## GitHub Actions

Configure repository secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` before enabling the production workflow. Use an API token scoped to the RunLumi account and `runlumi.app` zone with the permissions needed to deploy Workers and edit Worker routes. Pull requests run checks without deployment credentials. Pushes to `main` and manual runs on `main` deploy only after verification and Playwright pass. Production deployments are serialized. Check the [Actions runs](https://github.com/RunLumi/web_apps/actions/workflows/verify.yml) for the verification and deployment results. After rotating the token, update the GitHub secret before the next deployment.

## First launch

1. In the intended Cloudflare account, check that the apex record is proxied, the zone is active and neither of the two specific routes is already assigned. Save the current route owners and version IDs. Check if any parent service worker, analytics injection, access policy or redirect affects the namespace.
2. In an authenticated checkout run `npm ci`, `npm run verify` and `npm run test:e2e`. The preview and dry run need no production credentials. Use `./node_modules/.bin/wrangler login` for an authorized interactive release. Keep tokens out of the repo and client code.
3. Run `npm run deploy` only for an approved production release. This runs verification again, then deploys this Worker and the two routes. Record the version ID. The paths-in-assets Wrangler warning is expected with this directory layout.
4. Confirm a fresh browser can use an app in both languages, download a real result and reach the sitemap. Confirm the existing homepage and unrelated routes are unchanged. Check the network panel while processing a file. The browser must never send file bytes or tool inputs.
5. Once live, link the directory from the main site's English and Vietnamese navigation and submit the sitemap to the corresponding Search Console property. Any root robots or parent site changes belong to the existing site owner. These steps are outside this repository.

```sh
curl -I https://runlumi.app/webapps
curl -I https://runlumi.app/webapps/vi
curl -I https://runlumi.app/webapps/running-pace
curl -I https://runlumi.app/webapps/running-pace/
curl -I https://runlumi.app/webapps/sitemap.xml
curl -I https://runlumi.app/webapps/does-not-exist
curl -I https://runlumi.app/
```

## Rollback

For a content regression, restore the prior recorded version of `runlumi-web-apps` in Cloudflare and test both locales. A version rollback alone cannot undo route changes. For a routing regression, restore just the two prior route assignments. If both paths were new, removing only these two assignments hands traffic back to the existing wildcard. Keep the parent Worker untouched.

## Privacy boundaries

Paths on the same origin share browser storage and some credentials. Keep the tool inputs in memory and use versioned, namespaced keys for preferences. Do not inject tracking scripts, load arbitrary HTML, read parent-site data or send same-origin API requests. The site's content policy includes Astro script hashes, allows local fonts, styles, workers and image previews, and blocks framing. Hosting still involves ordinary request metadata. Avoid claims of anonymity or guaranteed offline relaunch.

References include [Astro base paths](https://docs.astro.build/en/reference/configuration-reference/#base), [Cloudflare HTML handling](https://developers.cloudflare.com/workers/static-assets/routing/advanced/html-handling/) and [headers](https://developers.cloudflare.com/workers/static-assets/headers/).
