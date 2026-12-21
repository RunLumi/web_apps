import assert from 'node:assert/strict';
import test from 'node:test';
import {
  auditHreflangCluster,
  buildBulkEntries,
  canonicalizeHreflangCode,
  DEFAULT_ENTRIES,
  generateHtmlTags,
  generateHttpLinkHeader,
  generateXmlSitemap,
  getOutputMeta,
  LOCALE_PRESETS,
  MAX_ENTRIES,
  validateEntryUrl,
  validateHreflangCode,
} from '../src/apps/hreflang-seo-tag-generator/hreflang.ts';

test('default worked example produces 100 score, 20/20 reciprocal pairs, and exact outputs', () => {
  const audit = auditHreflangCluster(DEFAULT_ENTRIES, {
    activeEntryId: DEFAULT_ENTRIES[0].id,
    includeCanonical: true,
  });

  assert.equal(audit.validEntries.length, 5);
  assert.equal(audit.errorCount, 0);
  assert.equal(audit.warningCount, 0);
  assert.equal(audit.infoCount, 0);
  assert.equal(audit.score, 100);
  assert.equal(audit.hasXDefault, true);
  assert.equal(audit.canonicalStatus, 'ok');
  assert.equal(audit.totalDirectedPairs, 20);
  assert.equal(audit.reciprocalPairs, 20);
  assert.equal(audit.reciprocalRate, 1);

  const html = generateHtmlTags(audit.validEntries, {
    activeEntryId: DEFAULT_ENTRIES[0].id,
    includeCanonical: true,
  });
  const htmlLines = html.split('\n');
  assert.equal(htmlLines.length, 6);
  assert.equal(
    htmlLines[0],
    '<link rel="canonical" href="https://yourdomain.example/en/pricing/" />',
  );
  assert.equal(
    htmlLines[5],
    '<link rel="alternate" hreflang="x-default" href="https://yourdomain.example/pricing/" />',
  );

  const xml = generateXmlSitemap(audit.validEntries);
  assert.equal((xml.match(/<url>/g) ?? []).length, 5);
  assert.equal((xml.match(/<xhtml:link /g) ?? []).length, 25);
  assert.ok(xml.includes('xmlns:xhtml="http://www.w3.org/1999/xhtml"'));

  const http = generateHttpLinkHeader(audit.validEntries, 'header');
  assert.ok(http.startsWith('Link: <https://yourdomain.example/en/pricing/>; rel="alternate"; hreflang="en", '));
  assert.equal((http.match(/rel="alternate"/g) ?? []).length, 5);
});

test('all 25 global locale presets pass strict BCP 47 validation with zero issues', () => {
  assert.equal(LOCALE_PRESETS.length, 25);
  for (const preset of LOCALE_PRESETS) {
    const result = validateHreflangCode(preset.code);
    assert.equal(result.valid, true, `expected ${preset.code} to be valid`);
    assert.equal(result.issues.length, 0, `expected zero issues for ${preset.code}`);
  }
});

test('validates script, UN M.49, and three-part BCP 47 codes', () => {
  for (const code of ['zh-Hans', 'zh-Hant', 'es-419', 'sr-Latn', 'sr-Cyrl-RS', 'zh-Hant-HK', 'x-default', 'fil']) {
    const res = validateHreflangCode(code);
    assert.equal(res.valid, true, `expected ${code} to be valid`);
    assert.equal(res.issues.length, 0, `expected no issues for ${code}`);
  }
});

test('flags common hreflang mistakes with exact suggestions', () => {
  const enUk = validateHreflangCode('en-UK');
  assert.equal(enUk.valid, false);
  assert.equal(enUk.issues[0].code, 'mistake-en-uk');
  assert.equal(enUk.issues[0].suggestion, 'en-GB');

  const jp = validateHreflangCode('jp');
  assert.equal(jp.valid, false);
  assert.equal(jp.issues[0].code, 'mistake-jp');
  assert.equal(jp.issues[0].suggestion, 'ja');

  const underscore = validateHreflangCode('en_US');
  assert.equal(underscore.valid, false);
  assert.equal(underscore.issues[0].code, 'underscore');
  assert.equal(underscore.issues[0].suggestion, 'en-US');

  const iw = validateHreflangCode('iw');
  assert.equal(iw.valid, true);
  assert.equal(iw.issues[0].severity, 'warning');
  assert.equal(iw.issues[0].suggestion, 'he');

  const regionOnly = validateHreflangCode('US');
  assert.equal(regionOnly.valid, false);
  assert.equal(regionOnly.issues[0].code, 'region-only');

  const casing = validateHreflangCode('en-us');
  assert.equal(casing.valid, true);
  assert.equal(casing.issues[0].code, 'casing');
  assert.equal(casing.issues[0].suggestion, 'en-US');

  assert.equal(canonicalizeHreflangCode('en_gb'), 'en-GB');
  assert.equal(canonicalizeHreflangCode('zh_hans'), 'zh-Hans');
  assert.equal(canonicalizeHreflangCode('X-Default'), 'x-default');
});

test('emits advisory info note for zh-CN and zh-TW without failing validation', () => {
  const zhCn = validateHreflangCode('zh-CN');
  assert.equal(zhCn.valid, true);
  assert.equal(zhCn.issues.length, 1);
  assert.equal(zhCn.issues[0].severity, 'info');
  assert.equal(zhCn.issues[0].code, 'note-zh-cn');
  assert.equal(zhCn.issues[0].suggestion, 'zh-Hans');
});

test('switching one row to en-UK lowers score by 20 points', () => {
  const modified = DEFAULT_ENTRIES.map((entry) =>
    entry.code === 'en' ? { ...entry, code: 'en-UK' } : { ...entry },
  );
  const audit = auditHreflangCluster(modified);
  assert.equal(audit.errorCount, 1);
  assert.equal(audit.score, 80);
});

test('detects duplicate codes, duplicate non-x-default URLs, and allows x-default URL sharing', () => {
  const audit = auditHreflangCluster([
    { id: '1', code: 'en', url: 'https://yourdomain.example/pricing/', hasReturnTags: true },
    { id: '2', code: 'EN', url: 'https://yourdomain.example/en-alt/', hasReturnTags: true },
    { id: '3', code: 'de', url: 'https://yourdomain.example/pricing/', hasReturnTags: true },
    { id: '4', code: 'x-default', url: 'https://yourdomain.example/pricing/', hasReturnTags: true },
  ]);

  assert.ok(audit.issues.some((i) => i.code === 'duplicate-code'));
  assert.ok(audit.issues.some((i) => i.code === 'duplicate-url'));
  assert.ok(audit.issues.some((i) => i.code === 'x-default-shared' && i.severity === 'info'));
});

test('tracks missing return tags in reciprocal matrix accurately', () => {
  const entries = DEFAULT_ENTRIES.map((entry) =>
    entry.code === 'de' ? { ...entry, hasReturnTags: false } : { ...entry },
  );
  const audit = auditHreflangCluster(entries);
  assert.equal(audit.totalDirectedPairs, 20);
  // 4 remaining pages link reciprocally to 3 others = 12 reciprocal pairs
  assert.equal(audit.reciprocalPairs, 12);
  assert.equal(audit.reciprocalRate, 0.6);
  assert.ok(audit.issues.some((i) => i.code === 'non-reciprocal' && i.entryCode === 'de'));
  const deIdx = audit.matrixEntries.findIndex((e) => e.code === 'de');
  const enIdx = audit.matrixEntries.findIndex((e) => e.code === 'en');
  assert.equal(audit.matrix[enIdx][deIdx].status, 'one-way');
  assert.equal(audit.matrix[deIdx][enIdx].status, 'missing');
  assert.equal(audit.matrix[deIdx][deIdx].status, 'missing');
});

test('checks canonical disabled and mismatch conditions', () => {
  const missing = auditHreflangCluster(DEFAULT_ENTRIES, {
    includeCanonical: false,
  });
  assert.equal(missing.canonicalStatus, 'missing');
  assert.ok(missing.issues.some((i) => i.code === 'missing-canonical'));

  const mismatch = auditHreflangCluster(DEFAULT_ENTRIES, {
    activeEntryId: 'row-de',
    includeCanonical: true,
    canonicalOverride: 'https://yourdomain.example/en/pricing/',
  });
  assert.equal(mismatch.canonicalStatus, 'mismatch');
  assert.ok(mismatch.issues.some((i) => i.code === 'canonical-mismatch'));
});

test('validates URL bounds, protocol, and fragments', () => {
  assert.equal(validateEntryUrl('').issues[0].code, 'empty-url');
  assert.equal(validateEntryUrl('/pricing/').issues[0].code, 'relative-url');
  assert.equal(validateEntryUrl('not a url').issues[0].code, 'invalid-url');
  assert.equal(
    validateEntryUrl(`https://yourdomain.example/${'a'.repeat(2050)}`).issues[0].code,
    'url-too-long',
  );

  const httpRes = validateEntryUrl('http://yourdomain.example/en/');
  assert.equal(httpRes.valid, true);
  assert.equal(httpRes.issues[0].code, 'insecure-http');
  assert.equal(httpRes.issues[0].suggestion, 'https://yourdomain.example/en/');

  const fragRes = validateEntryUrl('https://yourdomain.example/en/#plans');
  assert.equal(fragRes.valid, true);
  assert.equal(fragRes.issues[0].code, 'url-fragment');
  assert.equal(fragRes.issues[0].suggestion, 'https://yourdomain.example/en/');
});

test('bulk URL builder generates subfolder, subdomain, and query clusters cleanly', () => {
  const sub = buildBulkEntries({
    origin: 'https://yourdomain.example',
    slug: 'pricing/',
    pattern: 'subfolder',
    queryParam: 'lang',
    codes: ['en', 'pt-BR', 'zh-Hans'],
    includeXDefault: true,
    lowercasePath: true,
  });
  assert.equal(sub.ok, true);
  if (sub.ok) {
    assert.equal(sub.entries.length, 4);
    assert.equal(sub.entries[1].url, 'https://yourdomain.example/pt-br/pricing/');
    assert.equal(sub.entries[3].code, 'x-default');
    assert.equal(sub.entries[3].url, 'https://yourdomain.example/pricing/');
  }

  const dom = buildBulkEntries({
    origin: 'https://www.yourdomain.example',
    slug: '/pricing/',
    pattern: 'subdomain',
    queryParam: 'lang',
    codes: ['de', 'ja'],
    includeXDefault: false,
    lowercasePath: true,
  });
  assert.equal(dom.ok, true);
  if (dom.ok) {
    assert.equal(dom.entries.length, 2);
    assert.equal(dom.entries[0].url, 'https://de.yourdomain.example/pricing/');
  }

  const qry = buildBulkEntries({
    origin: 'https://yourdomain.example',
    slug: '/pricing/?plan=pro',
    pattern: 'query',
    queryParam: 'hl',
    codes: ['fr', 'es-419'],
    includeXDefault: true,
    lowercasePath: false,
  });
  assert.equal(qry.ok, true);
  if (qry.ok) {
    assert.equal(qry.entries[0].url, 'https://yourdomain.example/pricing/?plan=pro&hl=fr');
    assert.equal(qry.entries[2].url, 'https://yourdomain.example/pricing/?plan=pro');
  }
});

test('bulk URL builder rejects invalid inputs and enforces max limit', () => {
  const badOrigin = buildBulkEntries({
    origin: 'yourdomain.example',
    slug: '/',
    pattern: 'subfolder',
    queryParam: 'lang',
    codes: ['en'],
    includeXDefault: true,
    lowercasePath: true,
  });
  assert.deepEqual(badOrigin, { ok: false, error: 'invalid-origin' });

  const noCodes = buildBulkEntries({
    origin: 'https://yourdomain.example',
    slug: '/',
    pattern: 'subfolder',
    queryParam: 'lang',
    codes: [],
    includeXDefault: true,
    lowercasePath: true,
  });
  assert.deepEqual(noCodes, { ok: false, error: 'empty-codes' });

  const badParam = buildBulkEntries({
    origin: 'https://yourdomain.example',
    slug: '/',
    pattern: 'query',
    queryParam: 'bad param!',
    codes: ['en'],
    includeXDefault: false,
    lowercasePath: true,
  });
  assert.deepEqual(badParam, { ok: false, error: 'invalid-query-param' });

  const tooMany = buildBulkEntries({
    origin: 'https://yourdomain.example',
    slug: '/',
    pattern: 'subfolder',
    queryParam: 'lang',
    codes: Array.from({ length: MAX_ENTRIES }, (_, i) => `l${i}`),
    includeXDefault: true,
    lowercasePath: true,
  });
  assert.deepEqual(tooMany, { ok: false, error: 'too-many-entries' });
});

test('escapes special characters across HTML, XML, and Nginx Link output', () => {
  const entries = [
    {
      id: 'a',
      code: 'en',
      url: 'https://yourdomain.example/pricing/?a=1&b=2',
      hasReturnTags: true,
    },
  ];
  const html = generateHtmlTags(entries, { activeEntryId: 'a', includeCanonical: true });
  assert.ok(html.includes('?a=1&amp;b=2'));

  const xml = generateXmlSitemap(entries);
  assert.ok(xml.includes('<loc>https://yourdomain.example/pricing/?a=1&amp;b=2</loc>'));

  const nginx = generateHttpLinkHeader(entries, 'nginx');
  assert.ok(nginx.startsWith("add_header Link '<https://yourdomain.example/pricing/?a=1&b=2>"));
  assert.ok(nginx.endsWith("';"));

  assert.deepEqual(getOutputMeta('html'), { filename: 'hreflang-tags.html', mimeType: 'text/html' });
  assert.deepEqual(getOutputMeta('xml'), { filename: 'hreflang-sitemap.xml', mimeType: 'application/xml' });
  assert.deepEqual(getOutputMeta('http'), { filename: 'hreflang-link-header.txt', mimeType: 'text/plain' });
});
