import { parse } from 'parse5';
import { strict as assert } from 'node:assert';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import {
  abs,
  base,
  defaultLocale,
  directories,
  getLocale,
  isLocaleId,
  llmsTxtPath,
  localeSitemapPath,
  origin,
  url,
} from '../src/lib/model.ts';

const read = (path) => readFileSync(path, 'utf8');
const dist = 'dist' + base;
const analyticsScript = read(`${dist}/landing-analytics.js`);
assert(analyticsScript.includes('G-V8Y0WNBFML'), 'site analytics asset uses the shared measurement ID');
assert(analyticsScript.includes('location.pathname') && !analyticsScript.includes('location.search'), 'analytics page URLs omit query values');
const siteHeaders = read('scripts/headers');
assert(siteHeaders.includes('https://www.googletagmanager.com') && siteHeaders.includes('https://www.google-analytics.com'), 'site CSP allows Google Analytics');
const expected = new Set();
const titles = new Set();
const descriptions = new Set();
const links = new Map();
const icons = new Set();
const allPages = new Set();
const expectedLocalesByPath = new Map();
const localePages = new Map();

const wrangler = JSON.parse(read('wrangler.jsonc'));
assert.deepEqual(
  wrangler.routes.map((r) => r.pattern),
  ['runlumi.app/webapps', 'runlumi.app/webapps/*'],
);
assert.equal(wrangler.assets.directory, './dist');
assert.equal(wrangler.assets.html_handling, 'drop-trailing-slash');
assert.deepEqual(readdirSync('dist').sort(), ['_headers', 'webapps']);

// 1. Verify Sitemap Index and discover active locales
const sitemapIndexXml = read(dist + '/sitemap.xml');
assert(sitemapIndexXml.includes('<sitemapindex'), 'Root sitemap.xml must be a sitemapindex');
const sitemapLocs = [...sitemapIndexXml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
assert(sitemapLocs.length > 0, 'Sitemap index must reference at least one locale sitemap');

const activeLocales = sitemapLocs.map((loc) => {
  const pathname = new URL(loc).pathname;
  const match = pathname.match(/^\/webapps\/sitemaps\/([a-z0-9-]+)\.xml$/);
  assert(match && isLocaleId(match[1]), 'Invalid locale sitemap URL: ' + loc);
  assert.equal(loc, abs(localeSitemapPath(match[1])), 'Unexpected sitemap URL format: ' + loc);
  return match[1];
});
assert(activeLocales.includes(defaultLocale), 'Default English locale must be active');

// 2. Build expected canonical path -> locale map across all active locales
for (const lang of activeLocales) {
  const cards = JSON.parse(read(dist + '/catalog-' + lang + '.json'));
  const sections = directories(cards);
  const paths = [...sections.map((s) => s.path), ...cards.map((c) => c.slug)];
  localePages.set(lang, { cards, paths });

  const localeXml = read(dist + '/sitemaps/' + lang + '.xml');
  const xmlLocs = new Set([...localeXml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]));
  const expectedLocs = new Set(paths.map((p) => abs(url(lang, p))));
  assert.deepEqual(xmlLocs, expectedLocs, `Locale sitemap differs from catalog for ${lang}`);

  // Each locale has its own llms.txt: an H1 and summary, every translated tool, its own
  // sitemap, and links to the llms.txt of every other active locale.
  const llmsFile = dist + (lang === defaultLocale ? '' : '/' + lang) + '/llms.txt';
  assert(existsSync(llmsFile), 'Missing llms.txt for ' + lang);
  const llms = read(llmsFile);
  assert(
    llms.startsWith('# Lumi Web Apps\n\n> '),
    'llms.txt must open with an H1 and summary for ' + lang,
  );
  assert(
    llms.includes(`(${abs(localeSitemapPath(lang))})`),
    'llms.txt must link the locale sitemap for ' + lang,
  );
  for (const card of cards) {
    assert(
      llms.includes(`(${abs(url(lang, card.slug))})`),
      `llms.txt for ${lang} is missing ${card.slug}`,
    );
  }
  for (const other of activeLocales) {
    if (other !== lang) {
      assert(llms.includes(`(${abs(llmsTxtPath(other))})`), `llms.txt for ${lang} must link ${other}`);
    }
  }

  for (const t of cards) icons.add(t.icon);
  for (const p of paths) {
    allPages.add(abs(url(lang, p)));
    const list = expectedLocalesByPath.get(p) ?? [];
    list.push(lang);
    expectedLocalesByPath.set(p, list);
  }
}

// 3. Validate every generated HTML page across every active locale
for (const lang of activeLocales) {
  const locale = getLocale(lang);
  const { paths } = localePages.get(lang);

  for (const path of paths) {
    const canonical = abs(url(lang, path));
    assert(!expected.has(canonical), 'Duplicate path ' + canonical);
    expected.add(canonical);

    const html = read('dist' + url(lang, path) + '/index.html');
    const nodes = [];
    function visit(node) {
      if (node.tagName) {
        nodes.push({
          tag: node.tagName,
          attrs: Object.fromEntries(node.attrs.map((a) => [a.name, a.value])),
          text: node.childNodes[0]?.value,
        });
      }
      node.childNodes?.forEach(visit);
    }
    visit(parse(html));
    assert(
      nodes.some((n) => n.tag === 'a' && n.attrs.href === llmsTxtPath(lang)),
      'Missing llms.txt footer link on ' + canonical,
    );

    const one = (tag, key, value) => {
      const found = nodes.filter((n) => n.tag === tag && (!key || n.attrs[key] === value));
      assert.equal(found.length, 1, canonical + ' needs one ' + (value || tag));
      return found[0];
    };

    one('h1');
    assert(
      nodes.some(
        (n) => n.tag === 'time' && n.attrs.datetime && !Number.isNaN(Date.parse(n.attrs.datetime)),
      ),
      canonical + ' missing valid <time datetime> build timestamp',
    );
    const htmlNode = one('html');
    assert.equal(htmlNode.attrs.lang, locale.code, canonical + ' wrong <html lang>');
    assert.equal(htmlNode.attrs.dir, locale.dir, canonical + ' wrong <html dir>');
    assert.equal(
      htmlNode.attrs['data-adsense'],
      locale.adsense ? 'eligible' : 'excluded',
      canonical + ' wrong AdSense gate',
    );
    if (!locale.adsense) {
      assert(
        !html.includes('googlesyndication') && !html.includes('adsbygoogle'),
        'Tier 4 page must never include AdSense scripts: ' + canonical,
      );
    }

    assert.equal(one('link', 'rel', 'canonical').attrs.href, canonical);
    assert.equal(one('meta', 'property', 'og:url').attrs.content, canonical);
    assert.equal(one('meta', 'property', 'og:locale').attrs.content, locale.ogLocale);

    const expectedAlternates = expectedLocalesByPath.get(path);
    for (const altLang of expectedAlternates) {
      const altCode = getLocale(altLang).code;
      assert.equal(
        one('link', 'hreflang', altCode).attrs.href,
        abs(url(altLang, path)),
        `${canonical} missing reciprocal hreflang=${altCode}`,
      );
    }
    const xDefaultLocale = expectedAlternates.includes(defaultLocale)
      ? defaultLocale
      : expectedAlternates[0];
    assert.equal(
      one('link', 'hreflang', 'x-default').attrs.href,
      abs(url(xDefaultLocale, path)),
      `${canonical} wrong x-default`,
    );

    const title = one('title').text;
    const desc = one('meta', 'name', 'description').attrs.content;
    assert(title && !titles.has(title), 'Repeated title ' + title);
    assert(desc && !descriptions.has(desc), 'Repeated description ' + desc);
    assert(!html.includes('noindex') && !html.includes('TODO'), canonical);

    const image = one('meta', 'property', 'og:image').attrs.content;
    assert(image.startsWith(abs(base + '/og/')) && existsSync('dist' + new URL(image).pathname), image);

    titles.add(title);
    descriptions.add(desc);

    const graph = JSON.parse(one('script', 'type', 'application/ld+json').text)['@graph'];
    assert.equal(graph[0].url, canonical);
    assert.equal(graph[0].description, desc);
    assert.equal(graph[0].inLanguage, locale.code);
    assert.equal(graph[1]['@id'], canonical + '#main');

    if (graph[1]['@type'] === 'WebApplication') {
      assert(
        html.includes('class="workbench"') &&
          graph.some((e) => e['@type'] === 'BreadcrumbList') &&
          graph.some((e) => e['@type'] === 'FAQPage'),
        canonical + ' missing workbench, BreadcrumbList, or FAQPage schema',
      );
      assert(
        nodes.some(
          (n) => n.tag === 'astro-island' && n.attrs['component-url']?.startsWith(base + '/_astro/App.'),
        ),
        canonical + ' missing App hydration island',
      );
    } else {
      assert(graph[1].itemListElement.length > 0, canonical);
    }

    assert(html.includes('landing-analytics.js'), canonical + ' must load site analytics');
    assert(html.includes('class="landing-note"'), canonical + ' must disclose site analytics inside main');

    const linked = [];
    for (const { tag, attrs } of nodes) {
      for (const key of ['href', 'src', 'component-url', 'renderer-url']) {
        const ref = attrs[key];
        if (!ref || ref.startsWith('#') || ref === origin) continue;
        if (tag === 'a' && key === 'href' && ref === 'https://policies.google.com/privacy') continue;
        if (tag === 'img' && key === 'src' && ref.startsWith('data:image/svg+xml;charset=utf-8,')) continue;
        const target = new URL(ref, canonical);
        assert(
          target.origin === origin &&
            (target.pathname === base || target.pathname.startsWith(base + '/')),
          'Unscoped resource ' + ref,
        );
        if (tag === 'a' && allPages.has(target.href.split('#')[0])) {
          linked.push(target.href.split('#')[0]);
        } else if (!allPages.has(target.href)) {
          assert(existsSync('dist' + target.pathname), canonical + ' missing ' + ref);
        }
      }
    }
    links.set(canonical, linked);
  }
}

assert.deepEqual(allPages, expected, 'Sitemap differs from catalog');

// 4. Verify zero orphan pages across all active locales
const visited = new Set([abs(url(defaultLocale))]);
for (const href of visited) {
  for (const next of links.get(href) ?? []) visited.add(next);
}
for (const page of allPages) {
  assert(visited.has(page), 'Orphan page ' + page);
}

for (const icon of icons) {
  assert(existsSync(dist + '/icons/' + icon + '.svg'), 'Missing icon ' + icon);
}

const files = readdirSync(dist, { recursive: true }).filter((path) => path.endsWith('.html'));
assert.equal(files.length, allPages.size + 1, 'Unexpected HTML outside catalog and 404');
assert(read(dist + '/404.html').includes('noindex'));

console.log(
  `Verified ${allPages.size} canonical URLs across ${activeLocales.length} locale(s) (${activeLocales.join(', ')}), sitemap index, hreflang reciprocity, RTL/AdSense gates, JSON-LD, links, assets and 404.`,
);
