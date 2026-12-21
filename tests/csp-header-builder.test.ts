import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CSP_DIRECTIVE_SPECS,
  CSP_PRESETS,
  EXPORT_FORMATS,
  MAX_HEADER_LENGTH,
  MAX_SOURCES_PER_DIRECTIVE,
  MAX_TOKEN_LENGTH,
  addDirectiveSource,
  buildPolicyString,
  clearDirective,
  createEmptyPolicy,
  evaluateCsp,
  getPresetPolicy,
  parseCspHeader,
  removeDirectiveSource,
  serializeCsp,
  toggleDirectiveSource,
  toggleFlagDirective,
  validateSourceToken,
} from '../src/apps/csp-header-builder/csp.ts';

describe('CSP Header Builder pure logic', () => {
  it('defines all 17 CSP Level 3 directives and 5 presets', () => {
    assert.equal(CSP_DIRECTIVE_SPECS.length, 17);
    assert.equal(CSP_PRESETS.length, 5);
    assert.equal(EXPORT_FORMATS.length, 6);

    const names = new Set(CSP_DIRECTIVE_SPECS.map((d) => d.name));
    for (const expected of [
      'default-src',
      'script-src',
      'style-src',
      'img-src',
      'font-src',
      'connect-src',
      'media-src',
      'object-src',
      'frame-src',
      'frame-ancestors',
      'base-uri',
      'form-action',
      'worker-src',
      'manifest-src',
      'upgrade-insecure-requests',
      'block-all-mixed-content',
      'report-to',
    ]) {
      assert.ok((names as Set<string>).has(expected), `Missing directive ${expected}`);
    }
  });

  it('verifies the worked example scores verbatim', () => {
    const weak = parseCspHeader(
      "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'",
    );
    assert.equal(weak.ok, true);
    const weakEval = evaluateCsp(weak.policy, weak.diagnostics);
    // Deductions: unsafe-inline (30) + unsafe-eval (20) + object-src (15)
    // + base-uri (10) + frame-ancestors (10) + form-action (5) + upgrade-insecure-requests (3) = 93
    assert.equal(weakEval.rawDeductions, 93);
    assert.equal(weakEval.score, 7);
    assert.equal(weakEval.grade, 'F');

    const strict = getPresetPolicy('strict-spa');
    const strictEval = evaluateCsp(strict);
    assert.equal(strictEval.score, 100);
    assert.equal(strictEval.rawDeductions, 0);
    assert.equal(strictEval.grade, 'A+');
  });

  it('grades all 5 framework presets strongly', () => {
    const strict = evaluateCsp(getPresetPolicy('strict-spa'));
    assert.equal(strict.grade, 'A+');
    assert.equal(strict.score, 100);

    const gaFonts = evaluateCsp(getPresetPolicy('ga-fonts'));
    assert.equal(gaFonts.grade, 'A+');
    assert.equal(gaFonts.score, 100);

    const astro = evaluateCsp(getPresetPolicy('astro-static'));
    assert.equal(astro.grade, 'A+');
    assert.equal(astro.score, 97);

    const stripe = evaluateCsp(getPresetPolicy('stripe'));
    assert.equal(stripe.grade, 'A+');
    assert.equal(stripe.score, 97);

    const youtube = evaluateCsp(getPresetPolicy('youtube'));
    assert.equal(youtube.grade, 'A+');
    assert.equal(youtube.score, 97);
  });

  it('parses HTTP headers, Report-Only headers, and HTML meta tags', () => {
    const ro = parseCspHeader(
      "Content-Security-Policy-Report-Only: default-src 'none'; script-src 'self'; object-src 'none'; upgrade-insecure-requests",
    );
    assert.equal(ro.ok, true);
    assert.equal(ro.detectedReportOnly, true);
    assert.equal(ro.policy.reportOnly, true);
    assert.equal(ro.policy.flags['upgrade-insecure-requests'], true);
    assert.deepEqual(ro.policy.directives['default-src'], ["'none'"]);

    const meta = parseCspHeader(
      `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; object-src 'none'">`,
    );
    assert.equal(meta.ok, true);
    assert.equal(meta.extractedFromMeta, true);
    assert.deepEqual(meta.policy.directives['script-src'], ["'self'"]);
  });

  it('detects duplicate directives, duplicate tokens, unquoted keywords, and legacy report-uri', () => {
    const parsed = parseCspHeader(
      "default-src self 'self' 'self'; script-src 'self'; script-src 'none'; report-uri /csp-report; block-all-mixed-content",
    );
    assert.equal(parsed.ok, true);
    assert.deepEqual(parsed.diagnostics.duplicateDirectives, ['script-src']);
    assert.deepEqual(parsed.diagnostics.duplicateTokens, [
      { directive: 'default-src', token: "'self'" },
    ]);
    assert.deepEqual(parsed.diagnostics.unquotedKeywords, [
      { directive: 'default-src', token: 'self' },
    ]);
    // CSP3: first occurrence of script-src wins
    assert.deepEqual(parsed.policy.directives['script-src'], ["'self'"]);
    assert.equal(parsed.policy.flags['block-all-mixed-content'], true);
    assert.equal(parsed.policy.extraDirectives[0]?.name, 'report-uri');

    const evaluated = evaluateCsp(parsed.policy, parsed.diagnostics);
    assert.ok(evaluated.findings.some((f) => f.detailKey === 'findingDuplicateDirective'));
    assert.ok(evaluated.findings.some((f) => f.detailKey === 'findingDuplicateToken'));
    assert.ok(evaluated.findings.some((f) => f.detailKey === 'findingUnquotedKeyword'));
    assert.ok(evaluated.findings.some((f) => f.detailKey === 'findingReportUriDeprecated'));
    assert.ok(evaluated.findings.some((f) => f.detailKey === 'findingBlockMixedDeprecated'));
  });

  it('detects wildcards, data: scripts, broad schemes, and JSONP bypass hosts', () => {
    const parsed = parseCspHeader(
      "default-src 'self'; script-src * data: https: https://ajax.googleapis.com http://cdn.yourapp.invalid; object-src 'self'",
    );
    assert.equal(parsed.ok, true);
    const evaluated = evaluateCsp(parsed.policy, parsed.diagnostics);
    assert.equal(evaluated.grade, 'F');
    assert.equal(evaluated.score, 0);
    assert.ok(evaluated.findings.some((f) => f.detailKey === 'findingScriptWildcard'));
    assert.ok(evaluated.findings.some((f) => f.detailKey === 'findingScriptDataUri'));
    assert.ok(evaluated.findings.some((f) => f.detailKey === 'findingScriptBroadScheme'));
    assert.ok(evaluated.findings.some((f) => f.detailKey === 'findingScriptJsonpHost'));
    assert.ok(evaluated.findings.some((f) => f.detailKey === 'findingScriptInsecureHttp'));
    assert.ok(evaluated.findings.some((f) => f.detailKey === 'findingObjectSrcNotNone'));
  });

  it('ignores unsafe-inline and allowlists when strict-dynamic + nonce are present', () => {
    const parsed = parseCspHeader(
      "default-src 'none'; script-src 'nonce-abc123' 'strict-dynamic' https: 'unsafe-inline'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests",
    );
    assert.equal(parsed.ok, true);
    const evaluated = evaluateCsp(parsed.policy, parsed.diagnostics);
    assert.equal(evaluated.score, 100);
    assert.equal(evaluated.grade, 'A+');
    assert.ok(
      evaluated.findings.some((f) => f.detailKey === 'findingScriptUnsafeInlineIgnored'),
    );
    assert.ok(
      evaluated.findings.some((f) => f.detailKey === 'findingStrictDynamicIgnoresAllowlist'),
    );
  });

  it('warns when strict-dynamic is used without a nonce or hash', () => {
    const parsed = parseCspHeader(
      "default-src 'none'; script-src 'strict-dynamic'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests",
    );
    assert.equal(parsed.ok, true);
    const evaluated = evaluateCsp(parsed.policy, parsed.diagnostics);
    assert.equal(evaluated.score, 90);
    assert.equal(evaluated.grade, 'A');
    assert.ok(
      evaluated.findings.some((f) => f.detailKey === 'findingStrictDynamicNoNonce'),
    );
  });

  it('serializes all 6 export formats and warns on meta-ignored directives', () => {
    const policy = getPresetPolicy('strict-spa');
    policy.directives['report-to'] = ['csp-endpoint'];
    policy.reportOnly = true;

    const http = serializeCsp(policy, 'http');
    assert.ok(http.snippet.startsWith('Content-Security-Policy-Report-Only: '));
    assert.ok(http.snippet.includes('frame-ancestors'));
    assert.ok(http.snippet.includes('report-to csp-endpoint'));

    const cf = serializeCsp(policy, 'cloudflare');
    assert.ok(cf.snippet.startsWith('/*\n  Content-Security-Policy-Report-Only: '));
    assert.equal(cf.filename, '_headers');

    const nginx = serializeCsp(policy, 'nginx');
    assert.ok(nginx.snippet.startsWith('add_header Content-Security-Policy-Report-Only "'));
    assert.ok(nginx.snippet.endsWith('" always;'));

    const apache = serializeCsp(policy, 'apache');
    assert.ok(apache.snippet.includes('<IfModule mod_headers.c>'));
    assert.ok(apache.snippet.includes('Header set Content-Security-Policy-Report-Only "'));

    const nextjs = serializeCsp(policy, 'nextjs');
    assert.ok(nextjs.snippet.includes('module.exports = {'));
    assert.ok(nextjs.snippet.includes("key: 'Content-Security-Policy-Report-Only'"));

    const meta = serializeCsp(policy, 'meta');
    assert.ok(meta.snippet.startsWith('<meta http-equiv="Content-Security-Policy" content="'));
    assert.ok(!meta.snippet.includes('frame-ancestors'));
    assert.ok(!meta.snippet.includes('report-to'));
    assert.deepEqual(meta.omittedInMeta, ['frame-ancestors', 'report-to']);
    assert.equal(meta.reportOnlyUnsupportedInMeta, true);
  });

  it('handles source token mutations and validation bounds cleanly', () => {
    let policy = createEmptyPolicy();
    const added = addDirectiveSource(policy, 'script-src', "'SELF'");
    assert.equal(added.result.ok, true);
    assert.equal(added.result.token, "'self'");
    policy = added.policy;

    const dup = addDirectiveSource(policy, 'script-src', "'self'");
    assert.equal(dup.result.ok, false);
    assert.equal(dup.result.error, 'duplicate-token');

    const badChars = validateSourceToken('https://a.invalid;drop', [], 'script-src');
    assert.equal(badChars.ok, false);
    assert.equal(badChars.error, 'invalid-chars');

    const ws = validateSourceToken("'self' https:", [], 'script-src');
    assert.equal(ws.ok, false);
    assert.equal(ws.error, 'has-whitespace');

    const tooLong = validateSourceToken('a'.repeat(MAX_TOKEN_LENGTH + 1), [], 'script-src');
    assert.equal(tooLong.ok, false);
    assert.equal(tooLong.error, 'too-long');

    const fullList = Array.from({ length: MAX_SOURCES_PER_DIRECTIVE }, (_, i) => `https://s${i}.invalid`);
    const tooMany = validateSourceToken('https://overflow.invalid', fullList, 'script-src');
    assert.equal(tooMany.ok, false);
    assert.equal(tooMany.error, 'too-many-sources');

    const unquoted = validateSourceToken('self', [], 'default-src');
    assert.equal(unquoted.ok, true);
    assert.equal(unquoted.warning, 'unquoted-keyword');

    policy = toggleDirectiveSource(policy, 'script-src', "'nonce-XYZ'");
    assert.deepEqual(policy.directives['script-src'], ["'self'", "'nonce-XYZ'"]);
    policy = removeDirectiveSource(policy, 'script-src', "'self'");
    assert.deepEqual(policy.directives['script-src'], ["'nonce-XYZ'"]);
    policy = toggleFlagDirective(policy, 'upgrade-insecure-requests');
    assert.equal(buildPolicyString(policy), "script-src 'nonce-XYZ'; upgrade-insecure-requests");
    policy = clearDirective(policy, 'script-src');
    assert.equal(policy.directives['script-src'], undefined);
  });

  it('rejects empty, oversized, and directive-less paste inputs', () => {
    const empty = parseCspHeader('   ');
    assert.equal(empty.ok, false);
    assert.equal(empty.error, 'empty-input');

    const huge = parseCspHeader('a'.repeat(MAX_HEADER_LENGTH + 1));
    assert.equal(huge.ok, false);
    assert.equal(huge.error, 'too-long');

    const noDirs = parseCspHeader(';;;   ;');
    assert.equal(noDirs.ok, false);
    assert.equal(noDirs.error, 'no-directives');
  });
});
