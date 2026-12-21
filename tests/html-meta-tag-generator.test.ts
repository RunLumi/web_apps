import assert from 'node:assert/strict';
import test from 'node:test';
import {
  PRESET_IDS,
  auditMetaTags,
  buildAstroPropsSnippet,
  buildDownloadableHtmlDocument,
  buildHtmlHeadTags,
  buildJsonManifest,
  buildNextJsMetadata,
  buildRobotsContent,
  createEmptyState,
  createPresetState,
  escapeHtmlAttr,
  escapeHtmlText,
  isValidHexColor,
  isValidHreflangCode,
  isValidIsoDate,
  isValidTwitterHandle,
  measureDescription,
  measureTextPixels,
  measureTitle,
  truncateToPixels,
} from '../src/apps/html-meta-tag-generator/metaTags.ts';

test('pixel-width estimator distinguishes wide vs narrow glyphs and diacritics', () => {
  const narrow = measureTextPixels('iiiiiiiiii', 20);
  const wide = measureTextPixels('WWWWWWWWWW', 20);
  assert.ok(wide > narrow * 3, `Expected wide (${wide}px) > 3x narrow (${narrow}px)`);

  const plain = measureTextPixels('Hoc SEO ky thuat', 20);
  const vi = measureTextPixels('Học SEO kỹ thuật', 20);
  assert.equal(vi, plain, 'Vietnamese diacritics should inherit base glyph advance widths');

  assert.equal(measureTextPixels('   ', 20), 0);
  assert.equal(measureTextPixels('', 14), 0);
});

test('truncateToPixels respects budget and word boundaries', () => {
  const longTitle = 'Complete Technical SEO Meta Tag Checklist for Fast Modern Web Applications';
  const truncated = truncateToPixels(longTitle, 20, 600);
  assert.ok(truncated.endsWith('…'));
  assert.ok(measureTextPixels(truncated, 20) <= 600);

  const shortTitle = 'RunLumi SEO Tool';
  assert.equal(truncateToPixels(shortTitle, 20, 600), shortTitle);
});

test('worked example matches documented SaaS preset metrics and broken score', () => {
  const saas = createPresetState('saas');
  const titleM = measureTitle(saas.title);
  const descM = measureDescription(saas.description);
  const audit = auditMetaTags(saas);

  assert.equal(titleM.chars, 51);
  assert.equal(titleM.pixels, 512);
  assert.equal(titleM.status, 'optimal');

  assert.equal(descM.chars, 135);
  assert.equal(descM.pixels, 802);
  assert.equal(descM.status, 'optimal');
  assert.equal(descM.mobileTruncated, true);

  assert.equal(audit.score, 100);
  assert.equal(audit.grade, 'excellent');
  assert.equal(audit.passedCount, 9);
  assert.equal(audit.failedCount, 0);

  // Flip noindex (-10) and drop og:image:alt (-3) => 87/100
  const broken = { ...saas, robotsIndex: false, ogImageAlt: '' };
  const brokenAudit = auditMetaTags(broken);
  assert.equal(brokenAudit.score, 87);
  assert.equal(brokenAudit.grade, 'good');
  assert.equal(brokenAudit.failedCount, 1);
  assert.equal(brokenAudit.warningCount, 1);
  assert.ok(brokenAudit.checks.some((c) => c.code === 'robots_no_index' && c.status === 'fail'));
  assert.ok(
    brokenAudit.checks.some((c) => c.code === 'og_image_incomplete' && c.status === 'warn'),
  );
});

test('all 4 presets score 100/100 and use runlumi.app URLs', () => {
  for (const id of PRESET_IDS) {
    const state = createPresetState(id);
    const audit = auditMetaTags(state);
    assert.equal(audit.score, 100, `Preset ${id} should score 100/100`);
    assert.ok(state.canonicalUrl.startsWith('https://runlumi.app/webapps/'));
    assert.ok(state.ogImage.startsWith('https://runlumi.app/webapps/'));
    assert.equal(state.canonicalUrl.includes('example.com'), false);
    assert.equal(state.ogImage.includes('example.com'), false);
  }
});

test('HTML escaping prevents attribute and element injection', () => {
  assert.equal(
    escapeHtmlAttr('A "quote" & <script>\'x\'</script>'),
    'A &quot;quote&quot; &amp; &lt;script&gt;&#39;x&#39;&lt;/script&gt;',
  );
  assert.equal(escapeHtmlText('<title>Bad & Ugly</title>'), '&lt;title&gt;Bad &amp; Ugly&lt;/title&gt;');

  const state = createPresetState('saas');
  state.title = 'Best "SEO" <Tool> & More';
  state.description = 'Fast "local" check > 100% safe';
  const html = buildHtmlHeadTags(state);
  assert.ok(html.includes('<title>Best "SEO" &lt;Tool&gt; &amp; More</title>'));
  assert.ok(html.includes('content="Fast &quot;local&quot; check &gt; 100% safe"'));
});

test('buildRobotsContent respects nosnippet override and directives', () => {
  const state = createPresetState('saas');
  state.robotsNoarchive = true;
  state.robotsMaxSnippet = '160';
  state.robotsMaxImagePreview = 'large';
  assert.equal(
    buildRobotsContent(state),
    'index, follow, noarchive, max-snippet:160, max-image-preview:large',
  );

  state.robotsIndex = false;
  state.robotsFollow = false;
  state.robotsNosnippet = true;
  assert.equal(buildRobotsContent(state), 'noindex, nofollow, noarchive, nosnippet');
});

test('hreflang audit catches duplicates, missing self-reference, HTTP, and missing x-default', () => {
  const base = createPresetState('saas');

  const dup = {
    ...base,
    hreflangs: [
      { lang: 'en', url: 'https://runlumi.app/webapps/' },
      { lang: 'EN', url: 'https://runlumi.app/webapps/en/' },
    ],
  };
  assert.ok(auditMetaTags(dup).checks.some((c) => c.code === 'hreflang_duplicate'));

  const noSelf = {
    ...base,
    hreflangs: [{ lang: 'vi', url: 'https://runlumi.app/webapps/vi/' }],
  };
  assert.ok(auditMetaTags(noSelf).checks.some((c) => c.code === 'hreflang_no_self'));

  const noDefault = { ...base, hreflangXDefault: '' };
  assert.ok(auditMetaTags(noDefault).checks.some((c) => c.code === 'hreflang_no_default'));

  const insecure = {
    ...base,
    hreflangs: [
      { lang: 'en', url: 'http://runlumi.app/webapps/' },
      { lang: 'vi', url: 'https://runlumi.app/webapps/vi/' },
    ],
  };
  assert.ok(auditMetaTags(insecure).checks.some((c) => c.code === 'hreflang_invalid'));
});

test('article date audit catches invalid ISO format and inverted timestamps', () => {
  const blog = createPresetState('blog');
  assert.equal(auditMetaTags(blog).score, 100);

  const badFormat = { ...blog, articlePublishedTime: '12/10/2026' };
  const badAudit = auditMetaTags(badFormat);
  assert.ok(badAudit.checks.some((c) => c.code === 'article_date_invalid'));
  assert.ok(badAudit.score < 100);

  const inverted = {
    ...blog,
    articlePublishedTime: '2026-11-10T00:00:00Z',
    articleModifiedTime: '2026-10-01T00:00:00Z',
  };
  const invAudit = auditMetaTags(inverted);
  assert.ok(invAudit.checks.some((c) => c.code === 'article_date_order'));
  assert.equal(invAudit.score, 97);
});

test('validators enforce handle, hex color, hreflang code, and ISO date rules', () => {
  assert.equal(isValidTwitterHandle('@runlumi'), true);
  assert.equal(isValidTwitterHandle('runlumi'), false);
  assert.equal(isValidTwitterHandle('@too_long_handle_12345'), false);

  assert.equal(isValidHexColor('#fff'), true);
  assert.equal(isValidHexColor('#2563eb'), true);
  assert.equal(isValidHexColor('2563eb'), false);
  assert.equal(isValidHexColor('#12345'), false);

  assert.equal(isValidHreflangCode('en'), true);
  assert.equal(isValidHreflangCode('pt-BR'), true);
  assert.equal(isValidHreflangCode('x-default'), true);
  assert.equal(isValidHreflangCode('e'), false);

  assert.equal(isValidIsoDate('2026-10-12'), true);
  assert.equal(isValidIsoDate('2026-10-12T08:00:00Z'), true);
  assert.equal(isValidIsoDate('not-a-date'), false);
});

test('HTML, Next.js, Astro, JSON manifest, and downloadable HTML exporters stay consistent', () => {
  const blog = createPresetState('blog');

  const html = buildHtmlHeadTags(blog);
  assert.ok(html.includes('<meta charset="utf-8" />'));
  assert.ok(html.includes('property="article:published_time"'));
  assert.ok(html.includes('hreflang="x-default"'));
  assert.ok(html.includes('media="(prefers-color-scheme: dark)"'));

  const next = buildNextJsMetadata(blog);
  assert.ok(next.includes("import type { Metadata, Viewport } from 'next';"));
  assert.ok(next.includes('export const metadata: Metadata ='));
  assert.ok(next.includes('export const viewport: Viewport ='));
  assert.ok(next.includes('"publishedTime": "2026-10-12T08:00:00Z"'));

  const astro = buildAstroPropsSnippet(blog);
  assert.ok(astro.includes('<BaseLayout {...seoProps} />'));
  assert.ok(astro.includes('"ogType": "article"'));

  const manifest = JSON.parse(buildJsonManifest(blog)) as {
    audit: { score: number; grade: string };
    metrics: { title: { pixels: number } };
    openGraph: { type: string };
  };
  assert.equal(manifest.audit.score, 100);
  assert.equal(manifest.audit.grade, 'excellent');
  assert.equal(manifest.metrics.title.pixels, 510);
  assert.equal(manifest.openGraph.type, 'article');

  const doc = buildDownloadableHtmlDocument(blog);
  assert.ok(doc.startsWith('<!doctype html>'));
  assert.ok(doc.includes('<html lang="en">'));
  assert.ok(doc.includes('</html>'));
});

test('empty state produces safe low-scoring audit with clear failures', () => {
  const empty = createEmptyState();
  const audit = auditMetaTags(empty);
  assert.equal(audit.grade, 'critical');
  assert.ok(audit.failedCount >= 4);
  assert.equal(audit.score, 20); // robots ok (10) + twitter card enum (4) + theme missing warn (2) + hreflang none (4)
});
