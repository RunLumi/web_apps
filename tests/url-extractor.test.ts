import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  extractUrls,
  formatOutput,
  MAX_INPUT_LENGTH,
  SAMPLE_TEXT,
  trimTrailingPunctuation,
  type ExtractOptions,
} from '../src/apps/url-extractor/extract.ts';

const defaultOpts: ExtractOptions = {
  dedupe: true,
  stripWww: false,
  stripTracking: false,
  sortOrder: 'original',
};

test('worked example SAMPLE_TEXT produces expected counts with defaults and tracking stripping', () => {
  const result = extractUrls(SAMPLE_TEXT, defaultOpts);

  assert.equal(result.totalFound, 5);
  assert.equal(result.uniqueUrls, 4);
  assert.equal(result.uniqueDomains, 3);
  assert.equal(result.duplicatesRemoved, 1);

  assert.deepEqual(
    result.urls.map((u) => ({ url: u.url, count: u.count })),
    [
      { url: 'https://developer.mozilla.org/en-US/docs/Web/API/URL', count: 1 },
      { url: 'https://en.wikipedia.org/wiki/Uniform_Resource_Locator_(URI)', count: 1 },
      { url: 'https://www.example.com/pricing?utm_source=newsletter&plan=pro', count: 2 },
      { url: 'https://developer.mozilla.org/en-US/docs/Web/API/URL?utm_medium=email', count: 1 },
    ],
  );

  // Domain breakdown sorted by count desc, then domain asc
  assert.deepEqual(result.domains, [
    { domain: 'developer.mozilla.org', count: 2, uniqueUrls: 2 },
    { domain: 'www.example.com', count: 2, uniqueUrls: 1 },
    { domain: 'en.wikipedia.org', count: 1, uniqueUrls: 1 },
  ]);

  const stripped = extractUrls(SAMPLE_TEXT, { ...defaultOpts, stripTracking: true });
  assert.equal(stripped.totalFound, 5);
  assert.equal(stripped.uniqueUrls, 3);
  assert.equal(stripped.uniqueDomains, 3);
  assert.equal(stripped.duplicatesRemoved, 2);
  assert.deepEqual(
    stripped.urls.map((u) => ({ url: u.url, count: u.count })),
    [
      { url: 'https://developer.mozilla.org/en-US/docs/Web/API/URL', count: 2 },
      { url: 'https://en.wikipedia.org/wiki/Uniform_Resource_Locator_(URI)', count: 1 },
      { url: 'https://www.example.com/pricing?plan=pro', count: 2 },
    ],
  );
});

test('trims trailing punctuation cleanly', () => {
  assert.equal(trimTrailingPunctuation('https://example.com/a.'), 'https://example.com/a');
  assert.equal(trimTrailingPunctuation('https://example.com/a,'), 'https://example.com/a');
  assert.equal(trimTrailingPunctuation('https://example.com/a;'), 'https://example.com/a');
  assert.equal(trimTrailingPunctuation('https://example.com/a:'), 'https://example.com/a');
  assert.equal(trimTrailingPunctuation('https://example.com/a!'), 'https://example.com/a');
  assert.equal(trimTrailingPunctuation('https://example.com/a?'), 'https://example.com/a');
  assert.equal(trimTrailingPunctuation('https://example.com/a).'), 'https://example.com/a');
  assert.equal(trimTrailingPunctuation('https://example.com/a]'), 'https://example.com/a');
  assert.equal(trimTrailingPunctuation('https://example.com/a}'), 'https://example.com/a');
  assert.equal(trimTrailingPunctuation('https://example.com/a"\u201d'), 'https://example.com/a');
});

test('preserves balanced parentheses inside Wikipedia-style URLs', () => {
  const input = [
    'See https://en.wikipedia.org/wiki/Foo_(bar).',
    '[Foo](https://en.wikipedia.org/wiki/Foo_(bar))',
    '(check https://en.wikipedia.org/wiki/Baz_(qux)).',
    'Unbalanced [https://example.com/path] and {https://example.com/other}.',
  ].join('\n');

  const result = extractUrls(input, defaultOpts);
  assert.deepEqual(
    result.urls.map((u) => ({ url: u.url, count: u.count })),
    [
      { url: 'https://en.wikipedia.org/wiki/Foo_(bar)', count: 2 },
      { url: 'https://en.wikipedia.org/wiki/Baz_(qux)', count: 1 },
      { url: 'https://example.com/path', count: 1 },
      { url: 'https://example.com/other', count: 1 },
    ],
  );
});

test('handles bare www. domains, avoids double-matching, and respects stripWww', () => {
  const input = [
    'Visit www.example.com/docs and https://www.example.com/docs.',
    'Ignore email user@www.hidden.org and prefixed sub.www.skip.org.',
    'Also check www.another.test:8080/page!',
  ].join('\n');

  const kept = extractUrls(input, defaultOpts);
  assert.equal(kept.totalFound, 3);
  assert.deepEqual(
    kept.urls.map((u) => ({ url: u.url, domain: u.domain, count: u.count })),
    [
      { url: 'https://www.example.com/docs', domain: 'www.example.com', count: 2 },
      { url: 'https://www.another.test:8080/page', domain: 'www.another.test', count: 1 },
    ],
  );

  const stripped = extractUrls(input, { ...defaultOpts, stripWww: true });
  assert.deepEqual(
    stripped.urls.map((u) => ({ url: u.url, domain: u.domain, count: u.count })),
    [
      { url: 'https://example.com/docs', domain: 'example.com', count: 2 },
      { url: 'https://another.test:8080/page', domain: 'another.test', count: 1 },
    ],
  );
});

test('dedupe false retains all occurrences with count 1', () => {
  const input = 'https://a.example https://b.example https://a.example/';
  const result = extractUrls(input, { ...defaultOpts, dedupe: false });

  assert.equal(result.totalFound, 3);
  assert.equal(result.uniqueUrls, 2);
  assert.equal(result.duplicatesRemoved, 0);
  assert.equal(result.urls.length, 3);
  assert.deepEqual(
    result.urls.map((u) => ({ url: u.url, count: u.count })),
    [
      { url: 'https://a.example', count: 1 },
      { url: 'https://b.example', count: 1 },
      { url: 'https://a.example/', count: 1 },
    ],
  );
  assert.deepEqual(result.domains, [
    { domain: 'a.example', count: 2, uniqueUrls: 1 },
    { domain: 'b.example', count: 1, uniqueUrls: 1 },
  ]);
});

test('strips UTM and common ad tracking parameters while keeping functional query params', () => {
  const input =
    'https://shop.example/item?utm_source=x&utm_campaign=spring&fbclid=abc&gclid=xyz&msclkid=9&id=42&sort=asc#reviews';
  const result = extractUrls(input, { ...defaultOpts, stripTracking: true });

  assert.equal(result.urls.length, 1);
  assert.equal(result.urls[0].url, 'https://shop.example/item?id=42&sort=asc#reviews');
  assert.equal(result.urls[0].query, '?id=42&sort=asc');

  const onlyTracking = 'https://shop.example/item?utm_source=mail&gclid=123';
  const cleanOnly = extractUrls(onlyTracking, { ...defaultOpts, stripTracking: true });
  assert.equal(cleanOnly.urls[0].url, 'https://shop.example/item');
  assert.equal(cleanOnly.urls[0].query, '');
});

test('extracts from HTML snippets and decodes &amp; in query strings', () => {
  const html =
    '<p><a href="https://example.org/search?q=cats&amp;utm_source=html&amp;page=2">Cats</a> <img src=\'http://cdn.example.org/a.png\' /></p>';
  const result = extractUrls(html, { ...defaultOpts, stripTracking: true });

  assert.deepEqual(
    result.urls.map((u) => u.url),
    ['https://example.org/search?q=cats&page=2', 'http://cdn.example.org/a.png'],
  );
});

test('supports ftp protocol and localhost while rejecting invalid hosts', () => {
  const input = 'ftp://files.example.org/pub/data.zip http://localhost:3000/api https://invalidhost';
  const result = extractUrls(input, defaultOpts);

  assert.deepEqual(
    result.urls.map((u) => ({ url: u.url, protocol: u.protocol, domain: u.domain })),
    [
      { url: 'ftp://files.example.org/pub/data.zip', protocol: 'ftp', domain: 'files.example.org' },
      { url: 'http://localhost:3000/api', protocol: 'http', domain: 'localhost' },
    ],
  );
});

test('sorts URLs by alpha and domain', () => {
  const input = 'https://zeta.example/b https://alpha.example/z https://alpha.example/a';

  const alpha = extractUrls(input, { ...defaultOpts, sortOrder: 'alpha' });
  assert.deepEqual(
    alpha.urls.map((u) => u.url),
    ['https://alpha.example/a', 'https://alpha.example/z', 'https://zeta.example/b'],
  );

  const byDomain = extractUrls(input, { ...defaultOpts, sortOrder: 'domain' });
  assert.deepEqual(
    byDomain.urls.map((u) => u.url),
    ['https://alpha.example/a', 'https://alpha.example/z', 'https://zeta.example/b'],
  );
});

test('formats urls, domains, markdown, and RFC-4180 CSV outputs', () => {
  const input = [
    'https://beta.example/a,b?x=1',
    'https://alpha.example/docs',
    'https://beta.example/a,b?x=1',
  ].join('\n');

  const result = extractUrls(input, defaultOpts);

  assert.equal(
    formatOutput(result, 'urls', 'original'),
    'https://beta.example/a,b?x=1\nhttps://alpha.example/docs',
  );

  assert.equal(formatOutput(result, 'domains', 'original'), 'beta.example\nalpha.example');
  assert.equal(formatOutput(result, 'domains', 'alpha'), 'alpha.example\nbeta.example');

  assert.equal(
    formatOutput(result, 'markdown', 'original'),
    '[beta.example](https://beta.example/a,b?x=1)\n[alpha.example](https://alpha.example/docs)',
  );

  const csv = formatOutput(result, 'csv', 'original');
  assert.equal(
    csv,
    [
      'URL,Domain,Protocol,Path,Count',
      '"https://beta.example/a,b?x=1",beta.example,https,"/a,b",2',
      'https://alpha.example/docs,alpha.example,https,/docs,1',
    ].join('\r\n'),
  );
});

test('handles empty input, no-match text, and enforces max input length', () => {
  const empty = extractUrls('   \n\t  ', defaultOpts);
  assert.equal(empty.totalFound, 0);
  assert.equal(empty.uniqueUrls, 0);
  assert.equal(empty.uniqueDomains, 0);
  assert.equal(formatOutput(empty, 'csv', 'original'), '');

  const noMatch = extractUrls('Plain prose with no links at all.', defaultOpts);
  assert.equal(noMatch.totalFound, 0);
  assert.deepEqual(noMatch.domains, []);

  assert.throws(
    () => extractUrls('a'.repeat(MAX_INPUT_LENGTH + 1), defaultOpts),
    { message: 'INPUT_TOO_LARGE' },
  );
});
