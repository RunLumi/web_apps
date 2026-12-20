import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_BUILDER_CONFIG,
  DEFAULT_ROBOTS_TXT,
  DEFAULT_TEST_PATHS,
  GOOGLE_SIZE_LIMIT_BYTES,
  MATRIX_BOTS,
  MAX_INPUT_BYTES,
  MAX_LINES,
  MAX_PATH_LENGTH,
  configFromParsed,
  evaluateMatrix,
  generateRobotsTxt,
  getPresetConfig,
  getUtf8ByteLength,
  matchPath,
  normalizePercentEncoding,
  normalizeTestPath,
  parseRobotsTxt,
  patternMatchesPath,
  selectMatchingGroups,
  type LintCode,
} from '../src/apps/robots-txt-generator/robots.ts';

test('empty input parses cleanly with zero stats', () => {
  const res = parseRobotsTxt('');
  if (!res.ok) assert.fail(res.error);

  assert.equal(res.groups.length, 0);
  assert.equal(res.sitemaps.length, 0);
  assert.equal(res.issues.length, 0);
  assert.deepEqual(res.stats, {
    groupCount: 0,
    ruleCount: 0,
    sitemapCount: 0,
    issueCount: 0,
    errorCount: 0,
    warningCount: 0,
    infoCount: 0,
    byteSize: 0,
    lineCount: 0,
  });
});

test('DEFAULT_ROBOTS_TXT worked example matches exact stats and verdicts', () => {
  const res = parseRobotsTxt(DEFAULT_ROBOTS_TXT);
  if (!res.ok) assert.fail(res.error);

  const expectedBytes = getUtf8ByteLength(DEFAULT_ROBOTS_TXT);
  assert.equal(res.stats.groupCount, 3);
  assert.equal(res.stats.ruleCount, 9);
  assert.equal(res.stats.sitemapCount, 1);
  assert.equal(res.stats.issueCount, 1);
  assert.equal(res.stats.errorCount, 0);
  assert.equal(res.stats.warningCount, 0);
  assert.equal(res.stats.infoCount, 1);
  assert.equal(res.stats.lineCount, 18);
  assert.equal(res.stats.byteSize, expectedBytes);
  assert.equal(res.issues[0]?.code, 'crawlDelayIgnored');
  assert.equal(res.issues[0]?.line, 8);

  // /api/v1/health for Bingbot (falls back to *) matches Allow /api/v1/health$ (15) over Disallow /api/ (5)
  const healthBing = matchPath(res.groups, '/api/v1/health', 'Bingbot');
  if (!healthBing.ok) assert.fail(healthBing.error);
  assert.equal(healthBing.verdict, 'allowed');
  assert.deepEqual(healthBing.matchedGroupAgents, ['*']);
  assert.equal(healthBing.winningRule?.line, 4);
  assert.equal(healthBing.winningRule?.pattern, '/api/v1/health$');
  assert.equal(healthBing.matchLength, 15);

  // /api/v1/health?ref=1 for Bingbot does NOT match trailing $, so Disallow /api/ (5) wins
  const healthQueryBing = matchPath(res.groups, '/api/v1/health?ref=1', 'Bingbot');
  if (!healthQueryBing.ok) assert.fail(healthQueryBing.error);
  assert.equal(healthQueryBing.verdict, 'disallowed');
  assert.equal(healthQueryBing.winningRule?.line, 6);
  assert.equal(healthQueryBing.matchLength, 5);

  // /api/v1/users for Googlebot is allowed because Googlebot group overrides *
  const usersGoogle = matchPath(res.groups, '/api/v1/users', 'Googlebot');
  if (!usersGoogle.ok) assert.fail(usersGoogle.error);
  assert.equal(usersGoogle.verdict, 'allowed');
  assert.deepEqual(usersGoogle.matchedGroupAgents, ['Googlebot']);
  assert.equal(usersGoogle.reason, 'noMatchingRule');

  // /api/v1/users for GPTBot is disallowed by line 16 Disallow: /
  const usersGpt = matchPath(res.groups, '/api/v1/users', 'GPTBot');
  if (!usersGpt.ok) assert.fail(usersGpt.error);
  assert.equal(usersGpt.verdict, 'disallowed');
  assert.deepEqual(usersGpt.matchedGroupAgents, ['GPTBot']);
  assert.equal(usersGpt.winningRule?.line, 16);
  assert.equal(usersGpt.matchLength, 1);

  // /products?sort=price for Bingbot matches Disallow: /*?sort= (len 8) over Allow: / (len 1)
  const sortBing = matchPath(res.groups, '/products?sort=price', 'Bingbot');
  if (!sortBing.ok) assert.fail(sortBing.error);
  assert.equal(sortBing.verdict, 'disallowed');
  assert.equal(sortBing.winningRule?.line, 7);
  assert.equal(sortBing.winningRule?.pattern, '/*?sort=');
  assert.equal(sortBing.matchLength, 8);
});

test('RFC 9309 tie-breaker: Allow wins equal-length ties over Disallow', () => {
  const txt = [
    'User-agent: *',
    'Disallow: /docs/private',
    'Allow: /docs/private',
  ].join('\n');

  const res = parseRobotsTxt(txt);
  if (!res.ok) assert.fail(res.error);

  assert.ok(res.issues.some((i) => i.code === 'conflictingRule'));

  const m = matchPath(res.groups, '/docs/private/page', '*');
  if (!m.ok) assert.fail(m.error);
  assert.equal(m.verdict, 'allowed');
  assert.equal(m.reason, 'tieBreakAllow');
  assert.equal(m.tieBrokenByAllow, true);
  assert.equal(m.winningRule?.line, 3);
  assert.equal(m.matchLength, '/docs/private'.length);
});

test('RFC 9309 combines multiple groups sharing the same product token', () => {
  const txt = [
    'User-agent: Googlebot',
    'Disallow: /private/',
    '',
    'User-agent: googlebot',
    'Disallow: /secret/',
    'Allow: /private/open/',
  ].join('\n');

  const res = parseRobotsTxt(txt);
  if (!res.ok) assert.fail(res.error);

  const priv = matchPath(res.groups, '/private/file', 'Googlebot/2.1');
  if (!priv.ok) assert.fail(priv.error);
  assert.equal(priv.verdict, 'disallowed');

  const open = matchPath(res.groups, '/private/open/file', 'Googlebot');
  if (!open.ok) assert.fail(open.error);
  assert.equal(open.verdict, 'allowed');

  const secret = matchPath(res.groups, '/secret/key', 'Googlebot-Image');
  if (!secret.ok) assert.fail(secret.error);
  assert.equal(secret.verdict, 'disallowed');
});

test('selectMatchingGroups prefers longest matching product token before *', () => {
  const txt = [
    'User-agent: *',
    'Disallow: /',
    '',
    'User-agent: Googlebot',
    'Allow: /',
    '',
    'User-agent: Googlebot-Image',
    'Disallow: /private-images/',
  ].join('\n');

  const res = parseRobotsTxt(txt);
  if (!res.ok) assert.fail(res.error);

  const img = selectMatchingGroups(res.groups, 'Googlebot-Image');
  assert.deepEqual(img.matchedAgents, ['Googlebot-Image']);

  const web = selectMatchingGroups(res.groups, 'Googlebot-News');
  assert.deepEqual(web.matchedAgents, ['Googlebot']);

  const other = selectMatchingGroups(res.groups, 'DuckDuckBot');
  assert.deepEqual(other.matchedAgents, ['*']);
});

test('wildcard * and end-anchor $ pattern matching works without ReDoS', () => {
  assert.equal(patternMatchesPath('/fish', '/fish.html'), true);
  assert.equal(patternMatchesPath('/fish*', '/fishheads'), true);
  assert.equal(patternMatchesPath('/fish/$', '/fish/'), true);
  assert.equal(patternMatchesPath('/fish/$', '/fish/salmon.html'), false);
  assert.equal(patternMatchesPath('/*.php$', '/index.php'), true);
  assert.equal(patternMatchesPath('/*.php$', '/index.php?v=1'), false);
  assert.equal(patternMatchesPath('/*.php', '/index.php?v=1'), true);
  assert.equal(patternMatchesPath('/*?sort=', '/products?sort=price'), true);
  assert.equal(patternMatchesPath('/a*b$', '/axbxb'), true);
  assert.equal(patternMatchesPath('/a*b$', '/axb/c'), false);
  assert.equal(patternMatchesPath('/a$b', '/a$b/c'), true);
  assert.equal(patternMatchesPath('/a$b', '/ab'), false);

  // ReDoS resistance check: many consecutive wildcards complete immediately
  const evilPattern = '/' + '*a'.repeat(30) + 'b';
  const evilPath = '/' + 'a'.repeat(60) + 'c';
  assert.equal(patternMatchesPath(evilPattern, evilPath), false);
});

test('percent-encoding normalization matches RFC 9309 §2.2.2', () => {
  assert.equal(normalizePercentEncoding('/%7euser/%2fdoc'), '/~user/%2Fdoc');
  assert.equal(normalizePercentEncoding('/%41%42%43'), '/ABC');
  assert.equal(normalizePercentEncoding('/café menu'), '/caf%C3%A9%20menu');

  const normUrl = normalizeTestPath('https://example.com/a%2fb/%7etest?q=1#section');
  if (!normUrl.ok) assert.fail(normUrl.error);
  assert.equal(normUrl.path, '/a%2Fb/~test?q=1');

  const txt = ['User-agent: *', 'Disallow: /~private/'].join('\n');
  const res = parseRobotsTxt(txt);
  if (!res.ok) assert.fail(res.error);

  const match = matchPath(res.groups, '/%7eprivate/secret', '*');
  if (!match.ok) assert.fail(match.error);
  assert.equal(match.verdict, 'disallowed');
});

test('lints invalid directives, relative sitemaps, missing leading slash, crawl-delay, dollar quirk, and size warning', () => {
  const txt = [
    '\uFEFFDisallow: /orphan/',
    'InvalidLineNoColon',
    'User-agent:',
    'User-agent: Bad Bot!',
    'Allow: admin/no-slash',
    'Disallow: /foo$bar',
    'Disallow: /dup',
    'Disallow: /dup',
    'Crawl-delay: abc',
    'Host: example.com',
    'Clean-param: ref /',
    'Custom-unknown: 1',
    'Sitemap:',
    'Sitemap: /relative-sitemap.xml',
    'Sitemap: https://example.com/ok-sitemap.xml',
  ].join('\n');

  const res = parseRobotsTxt(txt);
  if (!res.ok) assert.fail(res.error);

  const codes: LintCode[] = res.issues.map((i) => i.code);
  assert.ok(codes.includes('orphanRule'));
  assert.ok(codes.includes('missingColon'));
  assert.ok(codes.includes('emptyUserAgent'));
  assert.ok(codes.includes('invalidUserAgent'));
  assert.ok(codes.includes('missingLeadingSlash'));
  assert.ok(codes.includes('trailingDollarQuirk'));
  assert.ok(codes.includes('duplicateRule'));
  assert.ok(codes.includes('invalidCrawlDelay'));
  assert.ok(codes.includes('deprecatedHost'));
  assert.ok(codes.includes('nonStandardDirective'));
  assert.ok(codes.includes('unknownDirective'));
  assert.ok(codes.includes('emptySitemap'));
  assert.ok(codes.includes('relativeSitemap'));

  // File exceeding Google 500 KiB limit produces warning
  const oversized = 'User-agent: *\n' + `# ${'x'.repeat(GOOGLE_SIZE_LIMIT_BYTES + 100)}\nDisallow: /`;
  const bigRes = parseRobotsTxt(oversized);
  if (!bigRes.ok) assert.fail(bigRes.error);
  assert.ok(bigRes.issues.some((i) => i.code === 'fileTooLarge' && i.severity === 'warning'));
});

test('multi-bot matrix evaluates batch paths across all 6 default bots', () => {
  const res = parseRobotsTxt(DEFAULT_ROBOTS_TXT);
  if (!res.ok) assert.fail(res.error);

  const matrix = evaluateMatrix(res.groups, DEFAULT_TEST_PATHS, MATRIX_BOTS);
  assert.equal(matrix.length, DEFAULT_TEST_PATHS.length);

  const healthRow = matrix.find((r) => r.input === '/api/v1/health');
  assert.ok(healthRow);
  const googleCell = healthRow.cells.find((c) => c.bot === 'Googlebot');
  const gptCell = healthRow.cells.find((c) => c.bot === 'GPTBot');
  const bingCell = healthRow.cells.find((c) => c.bot === 'Bingbot');
  assert.equal(googleCell?.verdict, 'allowed');
  assert.equal(gptCell?.verdict, 'disallowed');
  assert.equal(bingCell?.verdict, 'allowed');
  assert.equal(bingCell?.line, 4);
});

test('presets and builder round-trip generate valid robots.txt', () => {
  const presets = ['standard', 'blockAi', 'staging', 'wordpressSaas', 'ecommerce'] as const;
  for (const preset of presets) {
    const cfg = getPresetConfig(preset);
    const txt = generateRobotsTxt(cfg);
    assert.ok(txt.length > 0);
    const parsed = parseRobotsTxt(txt);
    if (!parsed.ok) assert.fail(parsed.error);
    assert.equal(parsed.stats.errorCount, 0);
    assert.ok(parsed.groups.length >= 1);
  }

  const fromDefault = generateRobotsTxt(DEFAULT_BUILDER_CONFIG);
  const parsed = parseRobotsTxt(fromDefault);
  if (!parsed.ok) assert.fail(parsed.error);
  const hydrated = configFromParsed(parsed.groups, parsed.sitemaps);
  assert.equal(generateRobotsTxt(hydrated), fromDefault);
});

test('enforces input byte, line count, and path length bounds', () => {
  const tooBig = 'x'.repeat(MAX_INPUT_BYTES + 1);
  const bigRes = parseRobotsTxt(tooBig);
  assert.equal(bigRes.ok, false);
  if (!bigRes.ok) assert.equal(bigRes.error, 'inputTooLarge');

  const tooMany = Array.from({ length: MAX_LINES + 1 }, () => '').join('\n');
  const linesRes = parseRobotsTxt(tooMany);
  assert.equal(linesRes.ok, false);
  if (!linesRes.ok) assert.equal(linesRes.error, 'tooManyLines');

  const emptyPath = normalizeTestPath('   ');
  assert.equal(emptyPath.ok, false);
  if (!emptyPath.ok) assert.equal(emptyPath.error, 'invalidPath');

  const longPath = normalizeTestPath('/' + 'a'.repeat(MAX_PATH_LENGTH));
  assert.equal(longPath.ok, false);
  if (!longPath.ok) assert.equal(longPath.error, 'pathTooLong');
});
