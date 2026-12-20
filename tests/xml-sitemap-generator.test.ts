import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_INPUT_LENGTH,
  MAX_LINES,
  SAMPLE_URLS,
  SITEMAP_MAX_BYTES,
  SITEMAP_MAX_URLS,
  escapeXml,
  generateSitemap,
  getDefaultOptions,
  isValidDateOnly,
  isValidIsoDate,
  parseCsvLine,
  parseHreflangLocales,
  parsePriority,
  utf8ByteLength,
  type SitemapOptions,
} from '../src/apps/xml-sitemap-generator/sitemap.ts';

function makeOptions(overrides: Partial<SitemapOptions> = {}): SitemapOptions {
  return {
    ...getDefaultOptions('2026-04-15'),
    ...overrides,
  };
}

describe('xml-sitemap-generator', () => {
  it('verifies the built-in SAMPLE_URLS worked example with default options', () => {
    const res = generateSitemap(SAMPLE_URLS, makeOptions());
    if (!res.ok) assert.fail(res.error);

    assert.equal(res.stats.inputLines, 7);
    assert.equal(res.stats.validUrls, 6);
    assert.equal(res.stats.duplicatesRemoved, 1);
    assert.equal(res.stats.invalidCount, 0);
    assert.equal(res.stats.normalizedCount, 2);
    assert.equal(res.stats.fileCount, 1);
    assert.equal(res.stats.hasHreflang, false);
    assert.equal(res.stats.exceedsLimit, false);
    assert.equal(res.indexXml, null);

    const locs: string[] = res.entries.map((entry) => entry.loc);
    assert.deepEqual(locs, [
      'https://example.com/',
      'https://example.com/pricing',
      'https://example.com/features',
      'https://example.com/docs/getting-started',
      'https://example.com/blog/launch-notes',
      'https://example.com/contact',
    ]);

    const blogEntry = res.entries.find((e) => e.loc === 'https://example.com/blog/launch-notes');
    assert.ok(blogEntry);
    assert.equal(blogEntry.lastmod, '2026-03-15');
    assert.equal(blogEntry.changefreq, 'monthly');
    assert.equal(blogEntry.priority, '0.8');

    const codes: string[] = res.diagnostics.map((d) => `${d.line}:${d.code}`);
    assert.deepEqual(codes, [
      '3:upgradedHttps',
      '3:strippedHash',
      '6:normalizedSlash',
      '6:duplicateUrl',
    ]);

    const xml = res.files[0].xml;
    assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
    assert.ok(xml.includes('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'));
    assert.ok(xml.includes('<loc>https://example.com/features</loc>'));
    assert.ok(xml.includes('<lastmod>2026-03-15</lastmod>'));
    assert.ok(xml.includes('<changefreq>monthly</changefreq>'));
    assert.ok(xml.includes('<priority>0.8</priority>'));
    assert.equal(res.files[0].byteSize, utf8ByteLength(xml));
    assert.equal(res.stats.totalByteSize, res.files[0].byteSize);
    assert.ok(res.stats.totalByteSize > 0 && res.stats.totalByteSize < SITEMAP_MAX_BYTES);
  });

  it('escapes RFC/XML reserved characters and strips illegal XML 1.0 control chars', () => {
    const escaped = escapeXml('https://example.com/a?x=1&y=<tag>"q"\'z\u0000\u0007\u000B');
    assert.equal(
      escaped,
      'https://example.com/a?x=1&amp;y=&lt;tag&gt;&quot;q&quot;&apos;z',
    );

    const res = generateSitemap(
      'https://example.com/search?a=1&b=2&c=\'test\'',
      makeOptions({ stripQuery: false }),
    );
    if (!res.ok) assert.fail(res.error);
    assert.ok(res.files[0].xml.includes('<loc>https://example.com/search?a=1&amp;b=2&amp;c=%27test%27</loc>'));
  });

  it('normalizes trailing slashes, query parameters, hashes, HTTPS, and sorting', () => {
    const input = [
      'http://example.com/zeta/?utm_source=x#top',
      'https://example.com/alpha',
      'https://example.com/file.pdf',
      'https://example.com/',
    ].join('\n');

    const res = generateSitemap(
      input,
      makeOptions({
        enforceHttps: true,
        trailingSlash: 'add',
        stripQuery: true,
        stripHash: true,
        sortAlphabetically: true,
      }),
    );
    if (!res.ok) assert.fail(res.error);

    const locs: string[] = res.entries.map((e) => e.loc);
    assert.deepEqual(locs, [
      'https://example.com/',
      'https://example.com/alpha/',
      'https://example.com/file.pdf',
      'https://example.com/zeta/',
    ]);
  });

  it('rejects non-HTTP(S) protocols and malformed URLs with line-level diagnostics', () => {
    const input = [
      'javascript:alert(1)',
      'ftp://files.example.com/archive.zip',
      'mailto:hello@example.com',
      'not a valid url',
      'data:text/html,hi',
      'https://example.com/ok',
    ].join('\n');

    const res = generateSitemap(input, makeOptions());
    if (!res.ok) assert.fail(res.error);

    assert.equal(res.stats.inputLines, 6);
    assert.equal(res.stats.validUrls, 1);
    assert.equal(res.stats.invalidCount, 5);
    assert.deepEqual(
      res.diagnostics.map((d) => `${d.line}:${d.code}`),
      [
        '1:nonHttpProtocol',
        '2:nonHttpProtocol',
        '3:nonHttpProtocol',
        '4:invalidUrl',
        '5:nonHttpProtocol',
      ],
    );
  });

  it('skips comments, blank lines, and CSV header rows while supporting quoted CSV fields', () => {
    const input = [
      '# Exported URLs',
      '',
      'url,lastmod,changefreq,priority',
      '"https://example.com/items/a,b",2026-01-20,weekly,0.7',
      'https://example.com/bad-meta,2026-02-30,sometimes,1.5',
    ].join('\n');

    assert.deepEqual(parseCsvLine('"https://example.com/a,b",2026-01-01,daily,1.0'), [
      'https://example.com/a,b',
      '2026-01-01',
      'daily',
      '1.0',
    ]);

    const res = generateSitemap(input, makeOptions());
    if (!res.ok) assert.fail(res.error);

    assert.equal(res.stats.inputLines, 2);
    assert.equal(res.stats.validUrls, 2);
    assert.equal(res.entries[0].loc, 'https://example.com/items/a,b');
    assert.equal(res.entries[0].lastmod, '2026-01-20');
    assert.equal(res.entries[0].changefreq, 'weekly');
    assert.equal(res.entries[0].priority, '0.7');
    assert.deepEqual(
      res.diagnostics.map((d) => d.code),
      ['invalidLastMod', 'invalidChangeFreq', 'invalidPriority'],
    );
  });

  it('applies default metadata and allows per-line CSV overrides', () => {
    const input = [
      'https://example.com/default',
      'https://example.com/override,2025-12-01T10:30:00Z,yearly,0.3',
    ].join('\n');

    const res = generateSitemap(
      input,
      makeOptions({
        defaultLastModMode: 'custom',
        defaultLastModCustom: '2026-04-01',
        defaultChangeFreq: 'weekly',
        defaultPriority: '0.5',
      }),
    );
    if (!res.ok) assert.fail(res.error);

    assert.equal(res.entries[0].lastmod, '2026-04-01');
    assert.equal(res.entries[0].changefreq, 'weekly');
    assert.equal(res.entries[0].priority, '0.5');

    assert.equal(res.entries[1].lastmod, '2025-12-01T10:30:00Z');
    assert.equal(res.entries[1].changefreq, 'yearly');
    assert.equal(res.entries[1].priority, '0.3');
  });

  it('expands reciprocal hreflang clusters with x-default and strips existing locale prefixes', () => {
    const input = [
      'https://example.com/en/pricing',
      'https://example.com/vi/pricing',
    ].join('\n');

    const res = generateSitemap(
      input,
      makeOptions({
        hreflangEnabled: true,
        hreflangLocales: 'en, vi, ja',
        hreflangDefault: 'en',
        hreflangStripExistingPrefix: true,
        hreflangOmitDefaultPrefix: false,
      }),
    );
    if (!res.ok) assert.fail(res.error);

    assert.equal(res.stats.hasHreflang, true);
    assert.equal(res.stats.validUrls, 3);
    assert.deepEqual(
      res.entries.map((e) => e.loc),
      [
        'https://example.com/en/pricing',
        'https://example.com/vi/pricing',
        'https://example.com/ja/pricing',
      ],
    );

    const xml = res.files[0].xml;
    assert.ok(xml.includes('xmlns:xhtml="http://www.w3.org/1999/xhtml"'));
    assert.ok(
      xml.includes(
        '<xhtml:link rel="alternate" hreflang="x-default" href="https://example.com/en/pricing" />',
      ),
    );
    assert.ok(
      xml.includes(
        '<xhtml:link rel="alternate" hreflang="ja" href="https://example.com/ja/pricing" />',
      ),
    );
  });

  it('supports omitDefaultPrefix for hreflang root-locale sites', () => {
    const res = generateSitemap(
      'https://example.com/about',
      makeOptions({
        hreflangEnabled: true,
        hreflangLocales: 'en, de',
        hreflangDefault: 'en',
        hreflangOmitDefaultPrefix: true,
      }),
    );
    if (!res.ok) assert.fail(res.error);

    assert.deepEqual(
      res.entries.map((e) => e.loc),
      ['https://example.com/about', 'https://example.com/de/about'],
    );
    assert.equal(res.entries[0].alternates?.[2].hreflang, 'x-default');
    assert.equal(res.entries[0].alternates?.[2].href, 'https://example.com/about');
  });

  it('splits large lists into numbered sitemap files and emits sitemap-index.xml', () => {
    const res = generateSitemap(
      SAMPLE_URLS,
      makeOptions({
        chunkSize: 2,
        indexBaseUrl: 'https://cdn.example.com/sitemaps/',
        indexFilenamePrefix: 'pages',
        defaultLastModMode: 'today',
        todayDate: '2026-04-15',
      }),
    );
    if (!res.ok) assert.fail(res.error);

    assert.equal(res.stats.fileCount, 3);
    assert.deepEqual(
      res.files.map((f) => `${f.filename}:${f.urlCount}`),
      ['pages-1.xml:2', 'pages-2.xml:2', 'pages-3.xml:2'],
    );
    assert.ok(res.indexXml !== null);
    assert.ok(res.indexXml.includes('<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'));
    assert.ok(res.indexXml.includes('<loc>https://cdn.example.com/sitemaps/pages-1.xml</loc>'));
    assert.ok(res.indexXml.includes('<loc>https://cdn.example.com/sitemaps/pages-3.xml</loc>'));
    assert.ok(res.indexXml.includes('<lastmod>2026-04-15</lastmod>'));

    const fallbackRes = generateSitemap(SAMPLE_URLS, makeOptions({ chunkSize: 4 }));
    if (!fallbackRes.ok) assert.fail(fallbackRes.error);
    assert.equal(fallbackRes.stats.fileCount, 2);
    assert.ok(fallbackRes.indexXml !== null);
    assert.ok(fallbackRes.indexXml.includes('<loc>https://example.com/sitemap-1.xml</loc>'));
    assert.ok(fallbackRes.indexXml.includes('<loc>https://example.com/sitemap-2.xml</loc>'));
  });

  it('supports minified output without XML declaration', () => {
    const res = generateSitemap(
      'https://example.com/one',
      makeOptions({
        format: 'minified',
        includeDeclaration: false,
      }),
    );
    if (!res.ok) assert.fail(res.error);

    assert.equal(
      res.files[0].xml,
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://example.com/one</loc></url></urlset>',
    );
  });

  it('enforces input and option bounds with typed error codes', () => {
    const tooLong = generateSitemap('a'.repeat(MAX_INPUT_LENGTH + 1), makeOptions());
    assert.equal(tooLong.ok, false);
    if (!tooLong.ok) assert.equal(tooLong.error, 'inputTooLong');

    const tooManyLines = generateSitemap('\n'.repeat(MAX_LINES), makeOptions());
    assert.equal(tooManyLines.ok, false);
    if (!tooManyLines.ok) assert.equal(tooManyLines.error, 'tooManyLines');

    const badDate = generateSitemap(
      'https://example.com/',
      makeOptions({ defaultLastModMode: 'custom', defaultLastModCustom: '2026-02-30' }),
    );
    assert.equal(badDate.ok, false);
    if (!badDate.ok) assert.equal(badDate.error, 'invalidCustomLastMod');

    const badPriority = generateSitemap(
      'https://example.com/',
      makeOptions({ defaultPriority: '1.5' }),
    );
    assert.equal(badPriority.ok, false);
    if (!badPriority.ok) assert.equal(badPriority.error, 'invalidPriority');

    const badChunk = generateSitemap(
      'https://example.com/',
      makeOptions({ chunkSize: SITEMAP_MAX_URLS + 1 }),
    );
    assert.equal(badChunk.ok, false);
    if (!badChunk.ok) assert.equal(badChunk.error, 'invalidChunkSize');

    const badLocales = generateSitemap(
      'https://example.com/',
      makeOptions({ hreflangEnabled: true, hreflangLocales: '123, @@@' }),
    );
    assert.equal(badLocales.ok, false);
    if (!badLocales.ok) assert.equal(badLocales.error, 'invalidHreflangLocales');

    const badBase = generateSitemap(
      'https://example.com/',
      makeOptions({ indexBaseUrl: 'ftp://example.com' }),
    );
    assert.equal(badBase.ok, false);
    if (!badBase.ok) assert.equal(badBase.error, 'invalidIndexBaseUrl');
  });

  it('validates dates, priorities, and hreflang locale normalization', () => {
    assert.equal(isValidDateOnly('2024-02-29'), true);
    assert.equal(isValidDateOnly('2026-02-29'), false);
    assert.equal(isValidIsoDate('2026-04-15T12:00:00+07:00'), true);
    assert.equal(isValidIsoDate('2026-13-01'), false);

    assert.equal(parsePriority('0.75'), '0.8');
    assert.equal(parsePriority('1'), '1.0');
    assert.equal(parsePriority('0'), '0.0');
    assert.equal(parsePriority('1.1'), null);
    assert.equal(parsePriority('-0.2'), null);

    assert.deepEqual(parseHreflangLocales('en-us, VI, pt-br, en-US, zh-hant'), [
      'en-US',
      'vi',
      'pt-BR',
      'zh-Hant',
    ]);
    assert.equal(parseHreflangLocales(''), null);
  });
});
