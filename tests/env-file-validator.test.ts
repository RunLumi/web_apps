import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_COMPARE_LENGTH,
  MAX_INPUT_LENGTH,
  MAX_LINES,
  SAMPLE_ENV,
  SAMPLE_ENV_EXAMPLE,
  compareEnvWithExample,
  generateDockerComposeOutput,
  generateJsonOutput,
  generateMaskedEnv,
  generateShellExportOutput,
  isSafeKey,
  isSensitiveKey,
  parseEnv,
} from '../src/apps/env-file-validator/env.ts';

test('empty input returns zero stats and empty collections', () => {
  const res = parseEnv('');
  if (!res.ok) assert.fail(res.error);

  assert.equal(res.entries.length, 0);
  assert.equal(res.uniqueEntries.length, 0);
  assert.equal(res.issues.length, 0);
  assert.equal(res.nodes.length, 0);
  assert.deepEqual(res.stats, {
    keysParsed: 0,
    uniqueKeys: 0,
    errorCount: 0,
    warningCount: 0,
    sensitiveCount: 0,
    lineCount: 0,
  });
});

test('parses KEY=value, export prefix, blank lines, comments, and inline comments', () => {
  const input = [
    '# Leading comment',
    '',
    'NODE_ENV=production',
    'export PORT=3000 # listen port',
    'LOG_LEVEL=debug',
    'EMPTY_COMMENT=   # trailing comment',
  ].join('\r\n');

  const res = parseEnv(input);
  if (!res.ok) assert.fail(res.error);

  assert.equal(res.stats.keysParsed, 4);
  assert.equal(res.stats.errorCount, 0);
  assert.equal(res.entries[0]?.key, 'NODE_ENV');
  assert.equal(res.entries[0]?.value, 'production');
  assert.equal(res.entries[1]?.hasExport, true);
  assert.equal(res.entries[1]?.value, '3000');
  assert.equal(res.entries[1]?.inlineComment, '# listen port');
  assert.equal(res.entries[3]?.value, '');
  assert.equal(res.entries[3]?.inlineComment, '# trailing comment');
});

test('handles double-quoted escapes, single quotes literal text, and multiline quoted values', () => {
  const input = [
    'ESCAPED="line1\\nline2\\t\\"quoted\\"\\\\slash"',
    "SINGLE='literal\\nno_escape'",
    'MULTI_DOUBLE="first',
    'second',
    'third" # multiline comment',
    "MULTI_SINGLE='alpha",
    "beta'",
  ].join('\n');

  const res = parseEnv(input);
  if (!res.ok) assert.fail(res.error);

  assert.equal(res.stats.errorCount, 0);
  assert.equal(res.stats.warningCount, 0);
  assert.equal(res.entries[0]?.value, 'line1\nline2\t"quoted"\\slash');
  assert.equal(res.entries[1]?.value, 'literal\\nno_escape');
  assert.equal(res.entries[2]?.value, 'first\nsecond\nthird');
  assert.equal(res.entries[2]?.line, 3);
  assert.equal(res.entries[2]?.endLine, 5);
  assert.equal(res.entries[2]?.inlineComment, '# multiline comment');
  assert.equal(res.entries[3]?.value, 'alpha\nbeta');
  assert.equal(res.entries[3]?.line, 6);
  assert.equal(res.entries[3]?.endLine, 7);
});

test('reports syntax errors: missing equals, empty key, and unclosed quote', () => {
  const input = ['NO_EQUALS_HERE', '=orphan_value', 'UNCLOSED="hello world', 'still inside'].join(
    '\n',
  );
  const res = parseEnv(input);
  if (!res.ok) assert.fail(res.error);

  assert.equal(res.stats.errorCount, 3);
  const codes = res.issues.filter((i) => i.severity === 'error').map((i) => i.code);
  assert.deepEqual(codes, ['missingEquals', 'emptyKey', 'unclosedQuote']);
  assert.equal(res.issues[2]?.line, 3);
  assert.equal(res.issues[2]?.endLine, 4);
});

test('reports warnings for invalid keys, duplicates, empty values, whitespace, special chars, trailing garbage, and secrets', () => {
  const input = [
    'lowercase_key=1',
    'HYPHEN-KEY=2',
    '9DIGIT=3',
    'PORT=3000',
    'PORT=8080',
    'EMPTY_VAR=',
    'LEAD_SPACE= value',
    'TRAIL_SPACE=value   ',
    'SPECIAL_VAR=foo & $bar',
    'HASH_VAR=#ff0000',
    'QUOTED="ok" extra',
    'API_KEY=demo_example_value',
    'EMPTY_SECRET=',
  ].join('\n');

  const res = parseEnv(input);
  if (!res.ok) assert.fail(res.error);

  assert.equal(res.stats.errorCount, 0);
  const invalidKeys = res.issues.filter((i) => i.code === 'invalidKey').map((i) => i.key);
  assert.deepEqual(invalidKeys, ['lowercase_key', 'HYPHEN-KEY', '9DIGIT']);

  const dup = res.issues.find((i) => i.code === 'duplicateKey');
  assert.ok(dup);
  assert.equal(dup.key, 'PORT');
  assert.deepEqual(dup.lines, [4, 5]);

  const emptyKeys = res.issues.filter((i) => i.code === 'emptyValue').map((i) => i.key);
  assert.deepEqual(emptyKeys, ['EMPTY_VAR', 'EMPTY_SECRET']);

  const whitespaceKeys = res.issues
    .filter((i) => i.code === 'unquotedWhitespace')
    .map((i) => i.key);
  assert.deepEqual(whitespaceKeys, ['LEAD_SPACE', 'TRAIL_SPACE']);

  const specialKeys = res.issues
    .filter((i) => i.code === 'unquotedSpecialChars')
    .map((i) => i.key);
  assert.deepEqual(specialKeys, ['SPECIAL_VAR', 'HASH_VAR']);

  const garbage = res.issues.find((i) => i.code === 'trailingGarbage');
  assert.ok(garbage);
  assert.equal(garbage.key, 'QUOTED');

  const secrets = res.issues.filter((i) => i.code === 'possibleSecret').map((i) => i.key);
  assert.deepEqual(secrets, ['API_KEY']);
  assert.equal(res.stats.sensitiveCount, 1);
});

test('generates masked .env.example in all three modes with safe key preservation', () => {
  const input = [
    '# App config',
    'NODE_ENV=development',
    'PORT=3000 # port',
    'export API_KEY=demo_example_value',
    'BROKEN_LINE',
  ].join('\n');
  const res = parseEnv(input);
  if (!res.ok) assert.fail(res.error);

  const placeholderOut = generateMaskedEnv(res.nodes, {
    mode: 'placeholder',
    preserveSafeKeys: true,
    preserveComments: true,
    preserveExport: true,
  });
  assert.equal(
    placeholderOut,
    [
      '# App config',
      'NODE_ENV=development',
      'PORT=3000 # port',
      'export API_KEY=<YOUR_API_KEY>',
      '# [INVALID LINE 5 REMOVED]',
    ].join('\n'),
  );

  const emptyOut = generateMaskedEnv(res.nodes, {
    mode: 'empty',
    preserveSafeKeys: false,
    preserveComments: false,
    preserveExport: false,
  });
  assert.equal(
    emptyOut,
    ['NODE_ENV=""', 'PORT=""', 'API_KEY=""'].join('\n'),
  );

  const asterisksOut = generateMaskedEnv(res.nodes, {
    mode: 'asterisks',
    preserveSafeKeys: true,
    preserveComments: false,
    preserveExport: false,
  });
  assert.equal(
    asterisksOut,
    ['NODE_ENV=development', 'PORT=3000', 'API_KEY=***'].join('\n'),
  );
});

test('generates JSON, Docker Compose, and Shell export outputs with proper escaping', () => {
  const input = [
    'Z_KEY="value with $DOLLAR and \\"quotes\\""',
    "A_KEY='it'\"'\"'s fine'",
    'SIMPLE=123',
    'BAD-KEY=ignored_in_shell',
    'SIMPLE=456',
  ].join('\n');

  const res = parseEnv(input);
  if (!res.ok) assert.fail(res.error);

  const json = generateJsonOutput(res.uniqueEntries, true);
  assert.deepEqual(JSON.parse(json), {
    A_KEY: 'it',
    'BAD-KEY': 'ignored_in_shell',
    SIMPLE: '456',
    Z_KEY: 'value with $DOLLAR and "quotes"',
  });

  const compose = generateDockerComposeOutput(res.uniqueEntries, true);
  assert.ok(compose.includes('Z_KEY: "value with $$DOLLAR and \\"quotes\\""'));
  assert.ok(compose.includes('SIMPLE: "456"'));

  const shell = generateShellExportOutput(res.uniqueEntries, true);
  assert.ok(shell.includes("export SIMPLE='456'"));
  assert.ok(shell.includes('# Skipped invalid shell identifier: BAD-KEY'));
});

test('shell export escapes embedded single quotes safely', () => {
  const res = parseEnv(`GREETING="don't stop"`);
  if (!res.ok) assert.fail(res.error);

  assert.equal(generateShellExportOutput(res.uniqueEntries, true), `export GREETING='don'\\''t stop'`);
});

test('compares .env against .env.example to find missing, extra, empty, and matched keys', () => {
  const cmp = compareEnvWithExample(SAMPLE_ENV, SAMPLE_ENV_EXAMPLE);
  if (!cmp.ok) assert.fail(cmp.error);

  assert.equal(cmp.templateKeys, 9);
  assert.equal(cmp.actualKeys, 12);
  assert.deepEqual(cmp.missing, ['SMTP_HOST']);
  assert.deepEqual(cmp.empty, ['EMPTY_WEBHOOK']);
  assert.deepEqual(cmp.extra, ['BAD_UNQUOTED', 'COLOR', 'PRIVATE_KEY', 'debug_mode']);
  assert.deepEqual(cmp.matched, [
    'API_KEY',
    'APP_NAME',
    'DATABASE_URL',
    'JWT_SECRET',
    'LOG_LEVEL',
    'NODE_ENV',
    'PORT',
  ]);
  assert.equal(cmp.missing.length + cmp.empty.length + cmp.matched.length, cmp.templateKeys);
});

test('sample .env worked example stats match exact parser output', () => {
  const res = parseEnv(SAMPLE_ENV);
  if (!res.ok) assert.fail(res.error);

  assert.deepEqual(res.stats, {
    keysParsed: 13,
    uniqueKeys: 12,
    errorCount: 1,
    warningCount: 9,
    sensitiveCount: 4,
    lineCount: 19,
  });

  const sensitiveKeys = res.entries.filter((e) => e.sensitive).map((e) => e.key);
  assert.deepEqual(sensitiveKeys, ['API_KEY', 'JWT_SECRET', 'DATABASE_URL', 'PRIVATE_KEY']);
});

test('enforces input length and line count bounds', () => {
  const tooLong = 'A=' + 'x'.repeat(MAX_INPUT_LENGTH);
  const longRes = parseEnv(tooLong);
  assert.equal(longRes.ok, false);
  if (!longRes.ok) {
    assert.equal(longRes.error, 'inputTooLong');
  }

  const tooManyLines = Array.from({ length: MAX_LINES + 1 }, (_, i) => `K${i}=${i}`).join('\n');
  const linesRes = parseEnv(tooManyLines);
  assert.equal(linesRes.ok, false);
  if (!linesRes.ok) {
    assert.equal(linesRes.error, 'tooManyLines');
  }

  const cmpTooLong = compareEnvWithExample('PORT=3000', 'A=' + 'x'.repeat(MAX_COMPARE_LENGTH));
  assert.equal(cmpTooLong.ok, false);
  if (!cmpTooLong.ok) {
    assert.equal(cmpTooLong.error, 'inputTooLong');
  }
});

test('safe key and sensitive key helpers classify common names accurately', () => {
  assert.equal(isSafeKey('PORT'), true);
  assert.equal(isSafeKey('node_env'), true);
  assert.equal(isSafeKey('API_KEY'), false);

  assert.equal(isSensitiveKey('STRIPE_SECRET_KEY'), true);
  assert.equal(isSensitiveKey('GITHUB_TOKEN'), true);
  assert.equal(isSensitiveKey('DB_PASSWORD'), true);
  assert.equal(isSensitiveKey('DATABASE_URL'), true);
  assert.equal(isSensitiveKey('PRIVATE_KEY'), true);
  assert.equal(isSensitiveKey('PWD'), false);
  assert.equal(isSensitiveKey('PORT'), false);
});

test('JSON output keeps a key named __proto__', () => {
  const res = parseEnv('__proto__=a\nB=2');
  if (!res.ok) assert.fail(res.error);

  const json = generateJsonOutput(res.uniqueEntries, true);
  assert.deepEqual(Object.keys(JSON.parse(json)), ['B', '__proto__']);
});

test('a final newline does not count toward the line limit', () => {
  const lines = Array.from({ length: MAX_LINES }, (_, i) => `K${i}=${i}`).join('\n');

  assert.equal(parseEnv(`${lines}\n`).ok, true);
  assert.equal(parseEnv(`${lines}\r\n`).ok, true);
  assert.equal(parseEnv(`${lines}\n\n`).ok, false);
});

test('an unclosed quote reports the last real line, not the slot after a final newline', () => {
  const single = parseEnv('A="x\n');
  if (!single.ok) assert.fail(single.error);
  const singleIssue = single.issues.find((i) => i.code === 'unclosedQuote');
  assert.equal(singleIssue?.line, 1);
  assert.equal(singleIssue?.endLine, 1);

  const multi = parseEnv('A="x\nB=2\n');
  if (!multi.ok) assert.fail(multi.error);
  const multiIssue = multi.issues.find((i) => i.code === 'unclosedQuote');
  assert.equal(multiIssue?.endLine, 2);
});

test('Docker Compose output escapes control characters so the YAML stays valid', () => {
  const res = parseEnv('TITLE="ready\u001b[0m\u000bdone"');
  if (!res.ok) assert.fail(res.error);

  const compose = generateDockerComposeOutput(res.uniqueEntries, true);
  assert.equal(compose, 'environment:\n  TITLE: "ready\\x1B[0m\\x0Bdone"');
  assert.equal(compose.includes('\u001b'), false);
  assert.equal(compose.includes('\u000b'), false);
});
