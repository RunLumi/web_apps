import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CURL_PRESETS,
  DEFAULT_CODE_GEN_OPTIONS,
  MAX_INPUT_LENGTH,
  OUTPUT_LANGUAGES,
  generateCode,
  parseCurlCommand,
  tokenizeShell,
} from '../src/apps/curl-code-converter/curl.ts';

test('tokenizeShell handles line continuations, quotes, ANSI-C escapes, and comments', () => {
  const input = [
    '# Leading comment',
    "curl -X POST 'https://api.runlumi.app/v1/items' \\",
    '  -H "X-Note: hello \\"world\\" \\\\ ok" \\',
    "  -d $'line1\\nline2\\t\\x41\\u00e9' ''",
  ].join('\n');

  const res = tokenizeShell(input);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.deepEqual(res.tokens, [
    'curl',
    '-X',
    'POST',
    'https://api.runlumi.app/v1/items',
    '-H',
    'X-Note: hello "world" \\ ok',
    '-d',
    'line1\nline2\tAé',
    '',
  ]);
});

test('tokenizeShell reports unterminated single, double, and ANSI-C quotes', () => {
  for (const broken of ["curl 'https://api.runlumi.app", 'curl "https://api.runlumi.app', "curl $'abc"]) {
    const res = tokenizeShell(broken);
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.equal(res.error, 'unterminated-quote');
    }
  }
});

test('worked example: -G appends --data-urlencode payloads onto query string', () => {
  const cmd =
    "curl -G 'https://api.runlumi.app/v1/products/search' --data-urlencode 'q=mechanical keyboard' --data-urlencode 'limit=25'";
  const parsed = parseCurlCommand(cmd);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;

  const req = parsed.request;
  assert.equal(req.method, 'GET');
  assert.equal(req.bodyKind, 'none');
  assert.equal(req.rawBody, null);
  assert.equal(req.baseUrl, 'https://api.runlumi.app/v1/products/search');
  assert.equal(req.url, 'https://api.runlumi.app/v1/products/search?q=mechanical+keyboard&limit=25');
  assert.deepEqual(req.queryParams, [
    { key: 'q', value: 'mechanical keyboard' },
    { key: 'limit', value: '25' },
  ]);

  const py = generateCode(req, 'python-requests', DEFAULT_CODE_GEN_OPTIONS);
  assert.match(py, /"GET"/);
  assert.match(py, /params = \{/);
  assert.match(py, /"q": "mechanical keyboard"/);
  assert.match(py, /"limit": "25"/);
});

test('all 5 realistic presets parse cleanly and generate output in all 8 languages', () => {
  assert.equal(CURL_PRESETS.length, 5);
  assert.equal(OUTPUT_LANGUAGES.length, 8);

  for (const preset of CURL_PRESETS) {
    assert.doesNotMatch(preset.command, /example\.com/i);
    const parsed = parseCurlCommand(preset.command);
    assert.equal(parsed.ok, true, `Preset ${preset.id} failed to parse`);
    if (!parsed.ok) continue;

    for (const lang of OUTPUT_LANGUAGES) {
      const code = generateCode(parsed.request, lang, DEFAULT_CODE_GEN_OPTIONS);
      assert.ok(code.trim().length > 20, `Empty output for ${preset.id} -> ${lang}`);
      assert.doesNotMatch(code, /TODO:/);
    }
  }
});

test('handles --json flag, Bearer detection, and pretty/compact JSON output', () => {
  const cmd = `curl --json '{"ok":true,"count":3,"note":null}' -H 'Authorization: Bearer rl_live_test_123456' https://api.runlumi.app/v1/check`;
  const parsed = parseCurlCommand(cmd);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;

  const req = parsed.request;
  assert.equal(req.method, 'POST');
  assert.equal(req.bodyKind, 'json');
  assert.equal(req.hasValidJson, true);
  assert.deepEqual(req.auth, { type: 'bearer', token: 'rl_live_test_123456' });
  assert.ok(req.headers.some((h) => h.key.toLowerCase() === 'content-type' && h.value === 'application/json'));
  assert.ok(req.headers.some((h) => h.key.toLowerCase() === 'accept' && h.value === 'application/json'));

  const pyPretty = generateCode(req, 'python-requests', { ...DEFAULT_CODE_GEN_OPTIONS, prettyJson: true });
  assert.match(pyPretty, /"ok": True/);
  assert.match(pyPretty, /"note": None/);
  assert.match(pyPretty, /token = "rl_live_test_123456"/);

  const jsCompact = generateCode(req, 'js-fetch', {
    ...DEFAULT_CODE_GEN_OPTIONS,
    prettyJson: false,
    inlineAuthHelper: false,
  });
  assert.match(jsCompact, /JSON\.stringify\(\{"ok":true,"count":3,"note":null\}\)/);
  assert.doesNotMatch(jsCompact, /const token =/);
});

test('handles Basic Auth (-u), cookies (-b), combined flags (-sSLk), and attached values (-XPUT)', () => {
  const cmd = `$ /usr/bin/curl -sSLk -XPUT -u 'admin:p@ss:with:colons' -b 'sid=abc; theme=dark' -A 'Bot/1.0' -e 'https://app.runlumi.app' --compressed 'https://api.acme.invalid/v1/profile'`;
  const parsed = parseCurlCommand(cmd);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;

  const req = parsed.request;
  assert.equal(req.method, 'PUT');
  assert.equal(req.followRedirects, true);
  assert.equal(req.insecure, true);
  assert.equal(req.silent, true);
  assert.equal(req.compressed, true);
  assert.deepEqual(req.auth, { type: 'basic', username: 'admin', password: 'p@ss:with:colons' });
  assert.deepEqual(req.cookies, [
    { key: 'sid', value: 'abc' },
    { key: 'theme', value: 'dark' },
  ]);
  assert.equal(req.userAgent, 'Bot/1.0');
  assert.equal(req.referer, 'https://app.runlumi.app');
  assert.ok(req.warnings.some((w) => w.code === 'insecure-tls'));
  assert.ok(req.warnings.some((w) => w.code === 'secret-header'));

  const axiosCode = generateCode(req, 'axios', DEFAULT_CODE_GEN_OPTIONS);
  assert.match(axiosCode, /auth: \{/);
  assert.match(axiosCode, /username: 'admin'/);
  assert.match(axiosCode, /rejectUnauthorized: false/);

  const rawHttp = generateCode(req, 'http-raw', DEFAULT_CODE_GEN_OPTIONS);
  assert.match(rawHttp, /^PUT \/v1\/profile HTTP\/1\.1/m);
  assert.match(rawHttp, /^Host: api\.acme\.invalid$/m);
  assert.match(rawHttp, /^Authorization: Basic /m);

  const rust = generateCode(req, 'rust-reqwest', DEFAULT_CODE_GEN_OPTIONS);
  assert.match(rust, /\.danger_accept_invalid_certs\(true\)/);
  assert.match(rust, /\.basic_auth\("admin", Some\("p@ss:with:colons"\)\)/);

  const php = generateCode(req, 'php-curl', DEFAULT_CODE_GEN_OPTIONS);
  assert.match(php, /CURLOPT_SSL_VERIFYPEER => false/);
  assert.match(php, /CURLOPT_USERPWD => 'admin:p@ss:with:colons'/);
});

test('handles multipart -F file upload and omits hardcoded multipart Content-Type', () => {
  const cmd = `curl -F 'title=Report' -F 'doc=@./docs/a.pdf;type=application/pdf' --form-string 'raw=@not-a-file' 'https://api.runlumi.app/v1/upload'`;
  const parsed = parseCurlCommand(cmd);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;

  const req = parsed.request;
  assert.equal(req.method, 'POST');
  assert.equal(req.bodyKind, 'multipart');
  assert.equal(req.multipartFields.length, 3);
  assert.deepEqual(req.multipartFields[1], {
    name: 'doc',
    value: './docs/a.pdf',
    isFile: true,
    filePath: './docs/a.pdf',
    contentType: 'application/pdf',
  });
  assert.equal(req.multipartFields[2].isFile, false);
  assert.equal(req.multipartFields[2].value, '@not-a-file');

  const js = generateCode(req, 'js-fetch', DEFAULT_CODE_GEN_OPTIONS);
  assert.match(js, /new FormData\(\)/);
  assert.doesNotMatch(js, /multipart\/form-data/);

  const go = generateCode(req, 'go-http', DEFAULT_CODE_GEN_OPTIONS);
  assert.match(go, /multipart\.NewWriter/);
  assert.match(go, /writer\.CreateFormFile\("doc", "a\.pdf"\)/);

  const php = generateCode(req, 'php-curl', DEFAULT_CODE_GEN_OPTIONS);
  assert.match(php, /new CURLFile\('\.\/docs\/a\.pdf', 'application\/pdf'\)/);
});

test('properly escapes quotes, backslashes, and newlines in every target language', () => {
  const cmd = String.raw`curl -X POST 'https://api.runlumi.app/v1/echo' -H 'X-Quote: a\' -H "X-Test: hi \"dev\"" -d '{"msg":"it'\''s a \"test\"\\path\nline2"}'`;
  const parsed = parseCurlCommand(cmd);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;

  const js = generateCode(parsed.request, 'js-fetch', DEFAULT_CODE_GEN_OPTIONS);
  assert.ok(js.includes("X-Quote': 'a\\\\'") || js.includes("'X-Quote': 'a\\\\'"));
  assert.ok(js.includes("it's") || js.includes("it\\'s"));

  const php = generateCode(parsed.request, 'php-curl', DEFAULT_CODE_GEN_OPTIONS);
  assert.ok(php.includes("it\\'s"));

  const py = generateCode(parsed.request, 'python-requests', DEFAULT_CODE_GEN_OPTIONS);
  assert.ok(py.includes('\\"test\\"'));

  const rust = generateCode(parsed.request, 'rust-reqwest', DEFAULT_CODE_GEN_OPTIONS);
  assert.ok(rust.includes('\\"test\\"'));

  const go = generateCode(parsed.request, 'go-http', DEFAULT_CODE_GEN_OPTIONS);
  assert.ok(go.includes(String.raw`\\\"test\\\"`));
  assert.ok(go.includes(String.raw`\\\\path\\nline2`));
});

test('respects code generation options (asyncAwait, extractQueryParams, typeScriptTyping, warnSecrets)', () => {
  const cmd = `curl 'https://api.runlumi.app/v1/items?page=2&tag=ui' -H 'X-API-Key: super_secret_value_123'`;
  const parsedWithWarn = parseCurlCommand(cmd, { warnSecrets: true });
  assert.equal(parsedWithWarn.ok, true);
  if (!parsedWithWarn.ok) return;

  const secretWarn = parsedWithWarn.request.warnings.find((w) => w.code === 'secret-header');
  assert.ok(secretWarn);
  assert.ok(!secretWarn.detail.includes('super_secret_value_123'), 'Warning must not leak raw secret value');

  const parsedNoWarn = parseCurlCommand(cmd, { warnSecrets: false });
  assert.equal(parsedNoWarn.ok, true);
  if (!parsedNoWarn.ok) return;
  assert.equal(
    parsedNoWarn.request.warnings.some((w) => w.code === 'secret-header'),
    false,
  );

  const tsPromise = generateCode(parsedWithWarn.request, 'ts-fetch', {
    ...DEFAULT_CODE_GEN_OPTIONS,
    asyncAwait: false,
    extractQueryParams: false,
    typeScriptTyping: true,
  });
  assert.doesNotMatch(tsPromise, /async function/);
  assert.match(tsPromise, /\.then\(/);
  assert.match(tsPromise, /RequestInit/);
  assert.match(tsPromise, /https:\/\/api\.runlumi\.app\/v1\/items\?page=2&tag=ui/);

  const axiosUntyped = generateCode(parsedWithWarn.request, 'axios', {
    ...DEFAULT_CODE_GEN_OPTIONS,
    typeScriptTyping: false,
  });
  assert.doesNotMatch(axiosUntyped, /AxiosRequestConfig/);
});

test('reports warnings for unknown flags, missing flag values, and HEAD requests', () => {
  const parsed = parseCurlCommand('curl -I --bogus-flag https://api.runlumi.app/health -H');
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;

  assert.equal(parsed.request.method, 'HEAD');
  assert.ok(parsed.request.warnings.some((w) => w.code === 'head-method'));
  assert.ok(parsed.request.warnings.some((w) => w.code === 'unknown-flag' && w.detail === '--bogus-flag'));
  assert.ok(parsed.request.warnings.some((w) => w.code === 'missing-flag-value' && w.detail === '-H'));
});

test('returns typed errors for invalid, empty, missing-URL, and oversized inputs', () => {
  const empty = parseCurlCommand('   \n\t  ');
  assert.deepEqual(empty, { ok: false, error: 'empty-input' });

  const notCurl = parseCurlCommand('https://api.runlumi.app/v1/items');
  assert.equal(notCurl.ok, false);
  if (!notCurl.ok) assert.equal(notCurl.error, 'not-curl-command');

  const noUrl = parseCurlCommand('curl -X POST -H "Accept: application/json"');
  assert.deepEqual(noUrl, { ok: false, error: 'missing-url' });

  const tooLong = parseCurlCommand('curl ' + 'a'.repeat(MAX_INPUT_LENGTH));
  assert.equal(tooLong.ok, false);
  if (!tooLong.ok) assert.equal(tooLong.error, 'input-too-long');
});
