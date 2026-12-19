import { parse } from 'parse5';
import { strict as assert } from 'node:assert';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { abs, base, languages, url, directories, origin } from '../src/lib/model.ts';

const read = (path) => readFileSync(path, 'utf8');
const dist = 'dist' + base;
const expected = new Set();
const titles = new Set();
const descriptions = new Set();
const links = new Map();
const pages = new Set([...read(dist + '/sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]));
const icons = new Set();
const wrangler = JSON.parse(read('wrangler.jsonc'));
assert.deepEqual(
  wrangler.routes.map((r) => r.pattern),
  ['runlumi.app/webapps', 'runlumi.app/webapps/*'],
);
assert.equal(wrangler.assets.directory, './dist');
assert.equal(wrangler.assets.html_handling, 'drop-trailing-slash');
assert.deepEqual(readdirSync('dist').sort(), ['_headers', 'webapps']);
for (const lang of languages) {
  const cards = JSON.parse(read(dist + '/catalog-' + lang + '.json'));
  const sections = directories(cards);
  const paths = [...sections.map((s) => s.path), ...cards.map((c) => c.slug)];
  for (const t of cards) icons.add(t.icon);
  for (const path of paths) {
    const canonical = abs(url(lang, path));
    assert(!expected.has(canonical), 'Duplicate path ' + canonical);
    expected.add(canonical);
    const html = read('dist' + url(lang, path) + '/index.html');
    const nodes = [];
    function visit(node) {
      if (node.tagName)
        nodes.push({
          tag: node.tagName,
          attrs: Object.fromEntries(node.attrs.map((a) => [a.name, a.value])),
          text: node.childNodes[0]?.value,
        });
      node.childNodes?.forEach(visit);
    }
    visit(parse(html));
    const one = (tag, key, value) => {
      const found = nodes.filter((n) => n.tag === tag && (!key || n.attrs[key] === value));
      assert.equal(found.length, 1, canonical + ' needs one ' + (value || tag));
      return found[0];
    };
    one('h1');
    assert.equal(one('html').attrs.lang, lang);
    assert.equal(one('link', 'rel', 'canonical').attrs.href, canonical);
    assert.equal(one('meta', 'property', 'og:url').attrs.content, canonical);
    for (const l of languages) assert.equal(one('link', 'hreflang', l).attrs.href, abs(url(l, path)));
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
    assert.equal(graph[1]['@id'], canonical + '#main');
    if (graph[1]['@type'] === 'WebApplication') {
      assert(html.includes('class="workbench"') && graph[2]['@type'] === 'BreadcrumbList', canonical);
      assert(
        nodes.some(
          (n) => n.tag === 'astro-island' && n.attrs['component-url']?.startsWith(base + '/_astro/App.'),
        ),
        canonical,
      );
    } else assert(graph[1].itemListElement.length > 0, canonical);
    const linked = [];
    for (const { tag, attrs } of nodes) {
      for (const key of ['href', 'src', 'component-url', 'renderer-url']) {
        const ref = attrs[key];
        if (!ref || ref.startsWith('#') || ref === origin) continue;
        const target = new URL(ref, canonical);
        assert(
          target.origin === origin &&
            (target.pathname === base || target.pathname.startsWith(base + '/')),
          'Unscoped resource ' + ref,
        );
        if (tag === 'a' && pages.has(target.href.split('#')[0])) linked.push(target.href.split('#')[0]);
        else if (!pages.has(target.href))
          assert(existsSync('dist' + target.pathname), canonical + ' missing ' + ref);
      }
    }
    links.set(canonical, linked);
  }
}
assert.deepEqual(pages, expected, 'Sitemap differs from catalog');
for (const lang of languages) {
  const visited = new Set([abs(url(lang))]);
  for (const href of visited) for (const next of links.get(href)) visited.add(next);
  for (const page of pages) assert(visited.has(page), 'Orphan page ' + page);
}
for (const icon of icons) assert(existsSync(dist + '/icons/' + icon + '.svg'));
const files = readdirSync(dist, { recursive: true }).filter((path) => path.endsWith('.html'));
assert.equal(files.length, pages.size + 1, 'Unexpected HTML outside catalog and 404');
assert(read(dist + '/404.html').includes('noindex'));
console.log(`Verified ${pages.size} canonical URLs, localized metadata, links, assets and 404.`);
