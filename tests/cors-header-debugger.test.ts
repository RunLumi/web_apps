import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEBUG_PRESETS,
  DEFAULT_CONFIG_INPUT,
  DEFAULT_DEBUG_INPUT,
  MAX_INPUT_LENGTH,
  SERVER_TARGETS,
  analyzeCors,
  generateCorsConfig,
  parseHeaderBlock,
  parseOriginValue,
  parseRequestHeaderNames,
  parseTargetUrlValue,
  shellQuote,
  type CorsConfigInput,
  type CorsDebugInput,
} from '../src/apps/cors-header-debugger/cors.ts';

test('worked example: default preset catches wildcard * with credentials on both stages', () => {
  const res = analyzeCors(DEFAULT_DEBUG_INPUT);
  if (!res.ok) assert.fail(res.error.code);

  assert.equal(res.result.verdict, 'blocked');
  assert.equal(res.result.requestType, 'preflight');
  assert.equal(res.result.errorCount, 2);
  assert.equal(res.result.warningCount, 0);
  assert.equal(res.result.preflightStatus, 204);
  assert.equal(res.result.actualStatus, 200);

  const codes: string[] = res.result.issues.map((i) => i.code);
  assert.deepEqual(codes, ['wildcard-with-credentials', 'wildcard-with-credentials']);

  const reasons: string[] = res.result.preflightReasons.map((r) => r.code);
  assert.ok(reasons.includes('content-type'));
  assert.ok(reasons.includes('header'));
  assert.ok(res.result.recommendedHeaders.includes('Access-Control-Allow-Origin: https://app.example.com'));
  assert.ok(res.result.recommendedHeaders.includes('Vary: Origin'));
  assert.ok(res.result.curlPreflight.includes('curl -i -X OPTIONS'));
  assert.ok(res.result.curlPreflight.includes('Origin: https://app.example.com'));
});

test('all 6 debug presets produce expected verdicts and issue diagnostics', () => {
  const missingAcao = analyzeCors(DEBUG_PRESETS['missing-acao']);
  if (!missingAcao.ok) assert.fail(missingAcao.error.code);
  assert.equal(missingAcao.result.verdict, 'blocked');
  assert.ok(missingAcao.result.issues.some((i) => i.code === 'missing-acao' && i.stage === 'preflight'));
  assert.ok(missingAcao.result.issues.some((i) => i.code === 'missing-acao' && i.stage === 'actual'));

  const wildcardCreds = analyzeCors(DEBUG_PRESETS['wildcard-credentials']);
  if (!wildcardCreds.ok) assert.fail(wildcardCreds.error.code);
  assert.equal(wildcardCreds.result.verdict, 'blocked');
  assert.equal(wildcardCreds.result.errorCount, 2);

  const missingAuth = analyzeCors(DEBUG_PRESETS['missing-auth-header']);
  if (!missingAuth.ok) assert.fail(missingAuth.error.code);
  assert.equal(missingAuth.result.verdict, 'blocked');
  assert.ok(missingAuth.result.issues.some((i) => i.code === 'header-not-allowed' && i.detail === 'Authorization'));

  const missingVary = analyzeCors(DEBUG_PRESETS['missing-vary-origin']);
  if (!missingVary.ok) assert.fail(missingVary.error.code);
  assert.equal(missingVary.result.verdict, 'pass');
  assert.equal(missingVary.result.errorCount, 0);
  assert.equal(missingVary.result.warningCount, 2);
  assert.ok(missingVary.result.issues.every((i) => i.code === 'missing-vary-origin'));

  const options204 = analyzeCors(DEBUG_PRESETS['options-204-allowed']);
  if (!options204.ok) assert.fail(options204.error.code);
  assert.equal(options204.result.verdict, 'pass');
  assert.equal(options204.result.errorCount, 0);
  assert.equal(options204.result.warningCount, 0);

  const workingCreds = analyzeCors(DEBUG_PRESETS['working-credentials']);
  if (!workingCreds.ok) assert.fail(workingCreds.error.code);
  assert.equal(workingCreds.result.verdict, 'pass');
  assert.equal(workingCreds.result.errorCount, 0);
  assert.equal(workingCreds.result.warningCount, 0);
});

test('request classification handles same-origin, simple, and preflight accurately', () => {
  const sameOrigin: CorsDebugInput = {
    ...DEFAULT_DEBUG_INPUT,
    targetUrl: 'https://app.example.com/api/items',
  };
  const rSame = analyzeCors(sameOrigin);
  if (!rSame.ok) assert.fail(rSame.error.code);
  assert.equal(rSame.result.requestType, 'same-origin');
  assert.equal(rSame.result.verdict, 'pass');
  assert.equal(rSame.result.issues.length, 0);

  const simpleGet: CorsDebugInput = {
    pageOrigin: 'https://app.example.com',
    targetUrl: 'https://cdn.example.com/data.json',
    method: 'GET',
    contentType: 'none',
    requestHeaders: 'Accept, Accept-Language',
    credentials: false,
    privateNetwork: false,
    preflightResponseHeaders: 'HTTP/1.1 200 OK\nAccess-Control-Allow-Origin: *',
    actualResponseHeaders: '',
  };
  const rSimple = analyzeCors(simpleGet);
  if (!rSimple.ok) assert.fail(rSimple.error.code);
  assert.equal(rSimple.result.requestType, 'simple');
  assert.equal(rSimple.result.verdict, 'pass');
  assert.equal(rSimple.result.errorCount, 0);

  const simplePost: CorsDebugInput = {
    ...simpleGet,
    method: 'POST',
    contentType: 'text/plain',
    requestHeaders: '',
  };
  const rSimplePost = analyzeCors(simplePost);
  if (!rSimplePost.ok) assert.fail(rSimplePost.error.code);
  assert.equal(rSimplePost.result.requestType, 'simple');

  const pnaReq: CorsDebugInput = {
    ...simpleGet,
    privateNetwork: true,
    preflightResponseHeaders: [
      'HTTP/1.1 204 No Content',
      'Access-Control-Allow-Origin: *',
      'Access-Control-Allow-Methods: GET',
    ].join('\n'),
  };
  const rPna = analyzeCors(pnaReq);
  if (!rPna.ok) assert.fail(rPna.error.code);
  assert.equal(rPna.result.requestType, 'preflight');
  assert.equal(rPna.result.verdict, 'blocked');
  assert.ok(rPna.result.issues.some((i) => i.code === 'missing-acapn'));
});

test('Fetch spec edge cases: Authorization wildcard, trailing slash, duplicate ACAO, credentials case, non-2xx preflight', () => {
  const authWildcard: CorsDebugInput = {
    pageOrigin: 'https://app.example.com',
    targetUrl: 'https://api.example.com/v1/me',
    method: 'GET',
    contentType: 'none',
    requestHeaders: 'Authorization',
    credentials: false,
    privateNetwork: false,
    preflightResponseHeaders: [
      'HTTP/1.1 204 No Content',
      'Access-Control-Allow-Origin: *',
      'Access-Control-Allow-Methods: GET',
      'Access-Control-Allow-Headers: *',
    ].join('\n'),
    actualResponseHeaders: '',
  };
  const rAuth = analyzeCors(authWildcard);
  if (!rAuth.ok) assert.fail(rAuth.error.code);
  assert.equal(rAuth.result.verdict, 'blocked');
  assert.ok(rAuth.result.issues.some((i) => i.code === 'auth-not-covered-by-wildcard'));

  const trailingSlash: CorsDebugInput = {
    ...authWildcard,
    requestHeaders: 'X-Custom',
    preflightResponseHeaders: [
      'HTTP/1.1 302 Found',
      'Access-Control-Allow-Origin: https://app.example.com/',
      'Access-Control-Allow-Methods: get',
      'Access-Control-Allow-Headers: X-Custom',
      'Access-Control-Max-Age: abc',
      'Vary: Origin',
      'bad header line',
    ].join('\n'),
  };
  const rSlash = analyzeCors(trailingSlash);
  if (!rSlash.ok) assert.fail(rSlash.error.code);
  assert.ok(rSlash.result.issues.some((i) => i.code === 'preflight-status'));
  assert.ok(rSlash.result.issues.some((i) => i.code === 'acao-trailing-slash'));
  assert.ok(rSlash.result.issues.some((i) => i.code === 'method-case-mismatch'));
  assert.ok(rSlash.result.issues.some((i) => i.code === 'invalid-max-age'));
  assert.ok(rSlash.result.issues.some((i) => i.code === 'malformed-header-line'));

  const multiAndCase: CorsDebugInput = {
    ...authWildcard,
    credentials: true,
    requestHeaders: 'X-Token',
    preflightResponseHeaders: [
      'HTTP/1.1 200 OK',
      'Access-Control-Allow-Origin: https://app.example.com',
      'Access-Control-Allow-Origin: https://admin.example.com',
      'Access-Control-Allow-Credentials: TRUE',
      'Access-Control-Allow-Methods: *',
      'Access-Control-Allow-Headers: *',
      'Vary: Origin',
    ].join('\n'),
    actualResponseHeaders: [
      'HTTP/1.1 200 OK',
      'Access-Control-Allow-Origin: https://app.example.com',
      'Access-Control-Allow-Credentials: true',
      'Access-Control-Expose-Headers: *',
      'Vary: Origin',
    ].join('\n'),
  };
  const rMulti = analyzeCors(multiAndCase);
  if (!rMulti.ok) assert.fail(rMulti.error.code);
  assert.ok(rMulti.result.issues.some((i) => i.code === 'multiple-acao'));
  assert.ok(rMulti.result.issues.some((i) => i.code === 'acac-case'));
  assert.ok(rMulti.result.issues.some((i) => i.code === 'wildcard-methods-credentials'));
  assert.ok(rMulti.result.issues.some((i) => i.code === 'wildcard-headers-credentials'));
  assert.ok(rMulti.result.issues.some((i) => i.code === 'wildcard-expose-credentials'));
});

test('input parsers and validation reject bad origins, URLs, and oversized headers', () => {
  assert.deepEqual(parseOriginValue(''), { ok: false, code: 'origin-empty' });
  assert.deepEqual(parseOriginValue('app.example.com'), { ok: false, code: 'origin-invalid' });
  assert.deepEqual(parseOriginValue('ftp://app.example.com'), { ok: false, code: 'origin-scheme' });
  assert.deepEqual(parseOriginValue('https://app.example.com/'), { ok: false, code: 'origin-has-path' });
  assert.deepEqual(parseOriginValue('https://app.example.com/api'), { ok: false, code: 'origin-has-path' });
  assert.deepEqual(parseOriginValue('https://app.example.com\nX: y'), { ok: false, code: 'input-injection' });
  assert.deepEqual(parseOriginValue('https://app.example.com'), { ok: true, origin: 'https://app.example.com' });

  assert.deepEqual(parseTargetUrlValue(''), { ok: false, code: 'target-empty' });
  assert.deepEqual(parseTargetUrlValue('javascript:alert(1)'), { ok: false, code: 'target-scheme' });
  assert.deepEqual(parseHeaderBlock('a'.repeat(MAX_INPUT_LENGTH + 1)), { ok: false, code: 'headers-too-long' });

  assert.deepEqual(parseRequestHeaderNames('Authorization: Bearer abc, content-type, AUTHORIZATION'), [
    'Authorization',
    'content-type',
  ]);
  assert.equal(shellQuote("https://a.example/it's"), "'https://a.example/it'\\''s'");
});

test('all 6 server config generators emit valid tailored configs and warnings', () => {
  for (const target of SERVER_TARGETS) {
    const res = generateCorsConfig(DEFAULT_CONFIG_INPUT, target.id);
    if (!res.ok) assert.fail(`${target.id}: ${res.error.code}`);
    assert.equal(res.filename, target.filename);
    assert.ok(res.lineCount > 5);
    if (target.id === 'apache') {
      assert.ok(res.config.includes('https://app\\.example\\.com'));
      assert.ok(res.config.includes('https://admin\\.example\\.com'));
    } else {
      assert.ok(res.config.includes('https://app.example.com'));
      assert.ok(res.config.includes('https://admin.example.com'));
    }
    assert.ok(res.warnings.some((w) => w.code === 'max-age-capped'));
  }

  const wildcardCredsConfig: CorsConfigInput = {
    ...DEFAULT_CONFIG_INPUT,
    allowedOrigins: '*',
    allowedHeaders: '*, Authorization',
    exposedHeaders: '*',
    allowCredentials: true,
    varyOrigin: false,
    allowPrivateNetwork: true,
    maxAge: '3600',
  };
  const nginx = generateCorsConfig(wildcardCredsConfig, 'nginx');
  if (!nginx.ok) assert.fail(nginx.error.code);
  assert.ok(nginx.warnings.some((w) => w.code === 'wildcard-with-credentials'));
  assert.ok(nginx.warnings.some((w) => w.code === 'wildcard-auth-header'));
  assert.ok(nginx.warnings.some((w) => w.code === 'wildcard-expose-credentials'));
  assert.ok(nginx.config.includes('Access-Control-Allow-Private-Network'));

  const fastapi = generateCorsConfig(
    {
      ...DEFAULT_CONFIG_INPUT,
      allowedOrigins: '*',
      allowCredentials: false,
      allowPrivateNetwork: true,
      maxAge: '600',
    },
    'fastapi',
  );
  if (!fastapi.ok) assert.fail(fastapi.error.code);
  assert.ok(fastapi.config.includes('allow_origins=["*"]'));
  assert.ok(fastapi.config.includes('PrivateNetworkMiddleware'));
  assert.ok(!fastapi.warnings.some((w) => w.code === 'wildcard-with-credentials'));

  const worker = generateCorsConfig(
    { ...DEFAULT_CONFIG_INPUT, allowedOrigins: 'https://app.example.com', maxAge: '600' },
    'cloudflare-workers',
  );
  if (!worker.ok) assert.fail(worker.error.code);
  assert.ok(worker.config.includes("headers.append('Vary', 'Origin')"));
  assert.ok(worker.config.includes('status: 204'));
});

test('config generator rejects empty, invalid, oversized, and injection inputs', () => {
  const emptyOrigins = generateCorsConfig({ ...DEFAULT_CONFIG_INPUT, allowedOrigins: '   ' }, 'nginx');
  assert.equal(emptyOrigins.ok, false);
  if (!emptyOrigins.ok) assert.equal(emptyOrigins.error.code, 'origins-empty');

  const injection = generateCorsConfig(
    { ...DEFAULT_CONFIG_INPUT, allowedOrigins: 'https://evil.com";add_header X 1' },
    'nginx',
  );
  assert.equal(injection.ok, false);
  if (!injection.ok) assert.equal(injection.error.code, 'origin-injection');

  const trailingSlash = generateCorsConfig(
    { ...DEFAULT_CONFIG_INPUT, allowedOrigins: 'https://app.example.com/' },
    'caddy',
  );
  assert.equal(trailingSlash.ok, false);
  if (!trailingSlash.ok) assert.equal(trailingSlash.error.code, 'origin-has-path');

  const tooManyOrigins = generateCorsConfig(
    {
      ...DEFAULT_CONFIG_INPUT,
      allowedOrigins: Array.from({ length: 26 }, (_, i) => `https://a${i}.example.com`).join('\n'),
    },
    'apache',
  );
  assert.equal(tooManyOrigins.ok, false);
  if (!tooManyOrigins.ok) assert.equal(tooManyOrigins.error.code, 'origins-limit');

  const emptyMethods = generateCorsConfig({ ...DEFAULT_CONFIG_INPUT, allowedMethods: [] }, 'express');
  assert.equal(emptyMethods.ok, false);
  if (!emptyMethods.ok) assert.equal(emptyMethods.error.code, 'methods-empty');

  const badHeader = generateCorsConfig(
    { ...DEFAULT_CONFIG_INPUT, allowedHeaders: 'Bad Header Name' },
    'express',
  );
  assert.equal(badHeader.ok, false);
  if (!badHeader.ok) assert.equal(badHeader.error.code, 'header-invalid');

  const badMaxAge = generateCorsConfig({ ...DEFAULT_CONFIG_INPUT, maxAge: '9999999' }, 'nginx');
  assert.equal(badMaxAge.ok, false);
  if (!badMaxAge.ok) assert.equal(badMaxAge.error.code, 'max-age-invalid');
});
