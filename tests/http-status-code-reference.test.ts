import assert from 'node:assert/strict';
import test from 'node:test';
import {
  COMPARISON_GROUPS,
  DEFAULT_FILTER_OPTIONS,
  DEFAULT_SELECTED_CODE,
  HTTP_STATUS_CODES,
  MAX_QUERY_LENGTH,
  SNIPPET_TARGETS,
  STATUS_CLASSES,
  computeCatalogStats,
  exportAsCsv,
  exportAsJson,
  filterStatusCodes,
  findComparisonGroup,
  findStatusCode,
  generateSnippet,
  validateSearchQuery,
  type HttpStatusCode,
  type SnippetTarget,
} from '../src/apps/http-status-code-reference/codes.ts';

test('catalog contains 64 unique, ascending status codes across all 5 classes', () => {
  assert.equal(HTTP_STATUS_CODES.length, 64);

  const seen = new Set<number>();
  let prev = 0;
  const counts: Record<string, number> = {
    '1xx': 0,
    '2xx': 0,
    '3xx': 0,
    '4xx': 0,
    '5xx': 0,
  };

  for (const item of HTTP_STATUS_CODES) {
    assert.equal(seen.has(item.code), false, `duplicate status code ${item.code}`);
    assert.ok(item.code > prev, `codes must be sorted ascending: ${item.code} after ${prev}`);
    assert.ok(item.phrase.trim().length > 0, `empty phrase for ${item.code}`);
    assert.ok(item.rfc.trim().length > 0, `empty RFC for ${item.code}`);
    assert.ok(item.summary.trim().length > 0, `empty summary for ${item.code}`);
    assert.ok(item.description.trim().length > 0, `empty description for ${item.code}`);
    assert.ok(item.triggers.length > 0, `missing triggers for ${item.code}`);
    assert.ok(item.fixes.length > 0, `missing fixes for ${item.code}`);
    assert.ok(item.goConstant.length > 0, `missing goConstant for ${item.code}`);
    assert.equal(item.statusClass, `${Math.floor(item.code / 100)}xx`);
    counts[item.statusClass] += 1;
    seen.add(item.code);
    prev = item.code;
  }

  for (const cls of STATUS_CLASSES) {
    assert.ok(counts[cls] > 0, `class ${cls} must have at least one code`);
  }
  assert.equal(counts['1xx'], 4);
  assert.equal(counts['2xx'], 10);
  assert.equal(counts['3xx'], 9);
  assert.equal(counts['4xx'], 30);
  assert.equal(counts['5xx'], 11);
});

test('worked example: retryable filter returns exact 6 codes and 429 metadata matches docs', () => {
  const retryable = filterStatusCodes({
    ...DEFAULT_FILTER_OPTIONS,
    retryableOnly: true,
  });
  const codes: number[] = retryable.map((item: HttpStatusCode) => item.code);
  assert.deepEqual(codes, [408, 425, 429, 502, 503, 504]);

  const entry429 = findStatusCode(DEFAULT_SELECTED_CODE);
  assert.ok(entry429);
  assert.equal(entry429.code, 429);
  assert.equal(entry429.phrase, 'Too Many Requests');
  assert.equal(entry429.rfc, 'RFC 6585 §4');
  assert.equal(entry429.cacheableByDefault, false);
  assert.equal(entry429.retryable, true);
  assert.equal(entry429.allowsBody, true);
  assert.ok(entry429.keyHeaders.includes('Retry-After'));
  assert.ok(entry429.keyHeaders.includes('RateLimit-Limit'));
  assert.equal(entry429.goConstant, 'http.StatusTooManyRequests');

  const goSnippet = generateSnippet(entry429, 'go');
  assert.ok(goSnippet.includes('http.StatusTooManyRequests'));
});

test('RFC 9110/9111 cacheable-by-default set contains exactly the 13 standard codes', () => {
  const cacheable = filterStatusCodes({
    ...DEFAULT_FILTER_OPTIONS,
    cacheableOnly: true,
  });
  const codes: number[] = cacheable.map((item: HttpStatusCode) => item.code);
  assert.deepEqual(codes, [200, 203, 204, 206, 300, 301, 308, 404, 405, 410, 414, 451, 501]);
});

test('instant search ranks exact code, phrase, header, RFC, and keyword matches accurately', () => {
  const byCode = filterStatusCodes({ ...DEFAULT_FILTER_OPTIONS, query: '404' });
  assert.equal(byCode[0]?.code, 404);

  const byPhrase = filterStatusCodes({ ...DEFAULT_FILTER_OPTIONS, query: 'rate limit' });
  assert.ok(byPhrase.some((c: HttpStatusCode) => c.code === 429));

  const byHeader = filterStatusCodes({ ...DEFAULT_FILTER_OPTIONS, query: 'WWW-Authenticate' });
  assert.ok(byHeader.some((c: HttpStatusCode) => c.code === 401));

  const byRfc = filterStatusCodes({ ...DEFAULT_FILTER_OPTIONS, query: '8297' });
  assert.deepEqual(
    byRfc.map((c: HttpStatusCode) => c.code),
    [103],
  );

  const byOldName = filterStatusCodes({ ...DEFAULT_FILTER_OPTIONS, query: 'unprocessable entity' });
  assert.equal(byOldName[0]?.code, 422);

  const byTeapot = filterStatusCodes({ ...DEFAULT_FILTER_OPTIONS, query: 'teapot' });
  assert.equal(byTeapot[0]?.code, 418);

  const combined = filterStatusCodes({
    query: '',
    classFilter: '3xx',
    cacheableOnly: true,
    retryableOnly: false,
    commonOnly: true,
  });
  assert.deepEqual(
    combined.map((c: HttpStatusCode) => c.code),
    [301, 308],
  );

  const empty = filterStatusCodes({ ...DEFAULT_FILTER_OPTIONS, query: 'zzzznonexistent999' });
  assert.equal(empty.length, 0);
});

test('validateSearchQuery enforces MAX_QUERY_LENGTH boundary', () => {
  const okRes = validateSearchQuery('429');
  if (!okRes.ok) assert.fail(okRes.error);
  assert.equal(okRes.value, '429');

  const exactRes = validateSearchQuery('a'.repeat(MAX_QUERY_LENGTH));
  if (!exactRes.ok) assert.fail(exactRes.error);
  assert.equal(exactRes.value.length, MAX_QUERY_LENGTH);

  const tooLongRes = validateSearchQuery('a'.repeat(MAX_QUERY_LENGTH + 1));
  assert.equal(tooLongRes.ok, false);
  if (tooLongRes.ok) assert.fail('expected query-too-long error');
  assert.equal(tooLongRes.error, 'query-too-long');
});

test('computeCatalogStats handles full, filtered, and empty sets cleanly', () => {
  const allStats = computeCatalogStats(HTTP_STATUS_CODES);
  assert.equal(allStats.showing, 64);
  assert.equal(allStats.total, 64);
  assert.equal(allStats.ratio, 1);
  assert.equal(allStats.cacheableCount, 13);
  assert.equal(allStats.retryableCount, 6);
  assert.equal(allStats.commonCount, 28);

  const emptyStats = computeCatalogStats([], 0);
  assert.equal(emptyStats.showing, 0);
  assert.equal(emptyStats.ratio, 0);
});

test('all 5 comparison groups reference valid codes in catalog', () => {
  assert.equal(COMPARISON_GROUPS.length, 5);
  for (const group of COMPARISON_GROUPS) {
    const found = findComparisonGroup(group.id);
    assert.ok(found);
    for (const code of group.codes) {
      const entry = findStatusCode(code);
      assert.ok(entry, `comparison group ${group.id} references unknown code ${code}`);
      assert.ok(group.whenToUse[code]?.length, `missing whenToUse for ${code} in ${group.id}`);
    }
  }
});

test('snippet generator produces valid syntax across all 5 targets for body, empty, and redirect codes', () => {
  const sampleCodes: number[] = [103, 200, 204, 301, 308, 401, 429, 499, 503];

  for (const code of sampleCodes) {
    const entry = findStatusCode(code);
    assert.ok(entry);
    for (const target of SNIPPET_TARGETS) {
      const snippet = generateSnippet(entry, target as SnippetTarget);
      assert.ok(snippet.length > 0, `empty snippet for ${code} (${target})`);
    }
  }

  const entry204 = findStatusCode(204);
  assert.ok(entry204);
  const http204 = generateSnippet(entry204, 'http');
  assert.ok(http204.startsWith('HTTP/1.1 204 No Content'));
  assert.equal(http204.includes('Content-Length:'), false);

  const entry308 = findStatusCode(308);
  assert.ok(entry308);
  assert.ok(generateSnippet(entry308, 'express').includes('res.redirect(308,'));
  assert.ok(generateSnippet(entry308, 'fastapi').includes('RedirectResponse'));
  assert.ok(generateSnippet(entry308, 'go').includes('http.StatusPermanentRedirect'));
  assert.ok(generateSnippet(entry308, 'nginx').includes('return 308'));

  const entry499 = findStatusCode(499);
  assert.ok(entry499);
  assert.ok(generateSnippet(entry499, 'go').includes('w.WriteHeader(499)'));
});

test('exportAsJson and exportAsCsv produce valid, properly escaped outputs', () => {
  const subset = filterStatusCodes({ ...DEFAULT_FILTER_OPTIONS, retryableOnly: true });

  const jsonText = exportAsJson(subset);
  const parsed = JSON.parse(jsonText) as Array<{ code: number; retryable: boolean }>;
  assert.equal(parsed.length, 6);
  assert.ok(parsed.every((row) => row.retryable === true));

  const csvText = exportAsCsv(subset);
  const lines = csvText.split('\n');
  assert.equal(lines.length, 7);
  assert.equal(
    lines[0],
    'code,phrase,class,rfc,cacheable_by_default,retryable,common,allows_body,key_headers,summary',
  );
  assert.ok(lines.some((line) => line.startsWith('429,Too Many Requests,4xx,')));
});
