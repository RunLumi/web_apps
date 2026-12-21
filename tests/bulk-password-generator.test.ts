import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AMBIGUOUS_CHARS,
  BRACKET_CHARS,
  CONSONANTS_LOWER,
  DEFAULT_BATCH_OPTIONS,
  DEFAULT_FULL_POOL_SIZE,
  DEFAULT_SYMBOLS,
  DIGIT_CHARS,
  LOWER_CHARS,
  PRESETS,
  UPPER_CHARS,
  VOWELS_LOWER,
  buildCharacterPools,
  computeExactConstrainedEntropyBits,
  createDeterministicRng,
  createRngTracker,
  csvEscapeFormulaSafe,
  formatBatchCsv,
  formatBatchForCopy,
  formatBatchTxt,
  formatDurationFromLog10,
  generateBatch,
  parsePattern,
  randomIntUnbiased,
  shuffleInPlace,
  type BatchOptions,
  type DurationLabels,
} from '../src/apps/bulk-password-generator/generator.ts';

function clonePreset(id: string): BatchOptions {
  const found = PRESETS.find((p) => p.id === id);
  assert.ok(found, `Missing preset ${id}`);
  return structuredClone(found.config);
}

test('randomIntUnbiased applies strict rejection sampling at uint32 boundary', () => {
  // For maxExclusive = 6: floor(2^32 / 6) * 6 = 4294967292
  const maxExclusive = 6;
  const limit = Math.floor(0x1_0000_0000 / maxExclusive) * maxExclusive;
  assert.equal(limit, 4294967292);

  const sequence = [0xffffffff, 4294967295, limit, limit - 1];
  let idx = 0;
  const tracker = createRngTracker(() => sequence[idx++]);
  const result = randomIntUnbiased(maxExclusive, tracker);

  assert.equal(result, (limit - 1) % maxExclusive);
  assert.equal(tracker.drawn, 4);
  assert.equal(tracker.rejected, 3);
});

test('randomIntUnbiased handles maxExclusive=1 without consuming randomness', () => {
  const tracker = createRngTracker(() => {
    throw new Error('should not be called');
  });
  assert.equal(randomIntUnbiased(1, tracker), 0);
  assert.equal(tracker.drawn, 0);
  assert.equal(tracker.rejected, 0);
});

test('randomIntUnbiased fails cleanly on pathological constant biased RNG', () => {
  const tracker = createRngTracker(() => 0xffffffff);
  assert.throws(() => randomIntUnbiased(6, tracker));
});

test('shuffleInPlace preserves multiset and is deterministic with fixed RNG', () => {
  const a = [1, 2, 3, 4, 5, 6, 7, 8];
  const b = [...a];
  shuffleInPlace(a, createRngTracker(createDeterministicRng(12345)));
  shuffleInPlace(b, createRngTracker(createDeterministicRng(12345)));
  assert.deepEqual(a, b);
  assert.deepEqual([...a].sort((x, y) => x - y), [1, 2, 3, 4, 5, 6, 7, 8]);
});

test('worked example: Vault 24-char exact constrained entropy and scenarios', () => {
  const cfg = clonePreset('vault-24');
  const res = generateBatch(cfg, createDeterministicRng(42));
  assert.equal(res.ok, true);
  assert.equal(res.entropy.poolSize, DEFAULT_FULL_POOL_SIZE);
  assert.equal(res.entropy.poolSize, 86);
  assert.ok(Math.abs(res.entropy.entropyBits - 154.153) < 0.01);
  assert.ok(Math.abs(res.entropy.naivePoolEntropyBits - 154.23) < 0.01);
  assert.equal(res.entropy.keyspaceLabel, '~10^46.4');
  assert.equal(res.entropy.tier, 'very-strong');
  assert.equal(res.entropy.scenarios.length, 4);

  const nationState = res.entropy.scenarios.find((s) => s.id === 'nation-state');
  assert.ok(nationState);
  const log10Years = nationState.log10Seconds - Math.log10(365.25 * 24 * 3600);
  assert.ok(Math.abs(log10Years - 26.6) < 0.05);

  for (const item of res.items) {
    assert.equal(item.raw.length, 24);
    assert.ok(/[A-Z]/.test(item.raw));
    assert.ok(/[a-z]/.test(item.raw));
    assert.ok(/[0-9]/.test(item.raw));
    assert.ok([...item.raw].some((ch) => DEFAULT_SYMBOLS.includes(ch)));
  }
});

test('worked example: Pattern License Key exact entropy and exclusions', () => {
  const cfg = clonePreset('pattern-license-key');
  const res = generateBatch(cfg, createDeterministicRng(42));
  assert.equal(res.ok, true);
  assert.ok(Math.abs(res.entropy.entropyBits - 77.003) < 0.01);
  assert.equal(res.entropy.keyspaceLabel, '~10^23.2');
  assert.equal(res.entropy.tier, 'fair');

  const gpu = res.entropy.scenarios.find((s) => s.id === 'gpu-cluster');
  assert.ok(gpu);
  const gpuYears = Math.pow(10, gpu.log10Seconds - Math.log10(365.25 * 24 * 3600));
  assert.ok(Math.abs(gpuYears - 239922) < 200);

  assert.equal(res.items.length, 10);
  for (const item of res.items) {
    assert.match(item.raw, /^[A-Z]{4}-[A-Za-z0-9]{4}-[A-Za-z0-9]{4}-[0-9]{4}$/);
    for (const ch of item.raw) {
      assert.equal(AMBIGUOUS_CHARS.has(ch), false);
    }
  }
});

test('worked example: Wi-Fi Friendly pronounceable CVC codes', () => {
  const cfg = clonePreset('wifi-friendly');
  const res = generateBatch(cfg, createDeterministicRng(42));
  assert.equal(res.ok, true);
  // 4 * log2(20 * 5 * 20) + 2 * log2(8) = 49.8631 bits
  assert.ok(Math.abs(res.entropy.entropyBits - 49.863) < 0.01);
  assert.equal(res.entropy.keyspaceLabel, '~10^15.0');
  assert.equal(res.entropy.tier, 'weak');

  const consonants = [...CONSONANTS_LOWER].filter((c) => !AMBIGUOUS_CHARS.has(c)).join('');
  for (const item of res.items) {
    const match = /^([A-Z][a-z]{2})-([A-Z][a-z]{2})-([A-Z][a-z]{2})-([A-Z][a-z]{2})([2-9]{2})$/.exec(item.raw);
    assert.ok(match, `Unexpected format: ${item.raw}`);
    for (let g = 1; g <= 4; g += 1) {
      const syl = match[g];
      assert.ok(consonants.includes(syl[0].toLowerCase()));
      assert.ok(VOWELS_LOWER.includes(syl[1]));
      assert.ok(consonants.includes(syl[2]));
    }
  }
});

test('worked example: No-Symbols API 32 and DB Secret 48 presets', () => {
  const api = clonePreset('api-no-symbols-32');
  const apiRes = generateBatch(api, createDeterministicRng(7));
  assert.equal(apiRes.ok, true);
  assert.equal(apiRes.entropy.poolSize, 57); // 24 upper + 25 lower + 8 digits
  assert.ok(Math.abs(apiRes.entropy.entropyBits - 186.58) < 0.05);
  for (const item of apiRes.items) {
    assert.equal(item.raw.length, 32);
    assert.ok(/^[A-Za-z0-9]+$/.test(item.raw));
    for (const ch of item.raw) assert.equal(AMBIGUOUS_CHARS.has(ch), false);
    assert.ok([...item.raw].filter((c) => UPPER_CHARS.includes(c)).length >= 2);
    assert.ok([...item.raw].filter((c) => LOWER_CHARS.includes(c)).length >= 2);
    assert.ok([...item.raw].filter((c) => DIGIT_CHARS.includes(c)).length >= 2);
  }

  const db = clonePreset('db-secret-48');
  const dbRes = generateBatch(db, createDeterministicRng(99));
  assert.equal(dbRes.ok, true);
  for (const item of dbRes.items) {
    assert.equal(item.raw.length, 48);
    for (const ch of item.raw) assert.equal(BRACKET_CHARS.has(ch), false);
  }
});

test('constrained entropy collapses exactly to L * log2(N) when all mins are 0', () => {
  const bits = computeExactConstrainedEntropyBits(16, [
    { poolSize: 26, minCount: 0 },
    { poolSize: 26, minCount: 0 },
    { poolSize: 10, minCount: 0 },
    { poolSize: 24, minCount: 0 },
  ]);
  assert.ok(Math.abs(bits - 16 * Math.log2(86)) < 1e-10);
});

test('random mode enforces exact minimum class counts and excludes brackets/ambiguous', () => {
  const opts: BatchOptions = {
    ...structuredClone(DEFAULT_BATCH_OPTIONS),
    mode: 'random',
    batchCount: 25,
    random: {
      length: 20,
      useUpper: true,
      useLower: true,
      useDigits: true,
      useSymbols: true,
      customSymbols: '!@#$()[]{}<>0O1lI|',
      excludeAmbiguous: true,
      excludeBrackets: true,
      minUpper: 4,
      minLower: 4,
      minDigits: 4,
      minSymbols: 4,
    },
  };
  const pools = buildCharacterPools(opts.random);
  assert.equal(pools.symbols, '!@#$');
  const res = generateBatch(opts, createDeterministicRng(2026));
  assert.equal(res.ok, true);
  for (const item of res.items) {
    assert.equal(item.raw.length, 20);
    assert.ok([...item.raw].filter((c) => pools.upper.includes(c)).length >= 4);
    assert.ok([...item.raw].filter((c) => pools.lower.includes(c)).length >= 4);
    assert.ok([...item.raw].filter((c) => pools.digits.includes(c)).length >= 4);
    assert.ok([...item.raw].filter((c) => pools.symbols.includes(c)).length >= 4);
    for (const ch of item.raw) {
      assert.equal(AMBIGUOUS_CHARS.has(ch), false);
      assert.equal(BRACKET_CHARS.has(ch), false);
    }
  }
});

test('pattern mode supports escaping, literal passthrough, consonant/vowel tokens', () => {
  const parsed = parsePattern({
    pattern: '\\A\\9\\\\-cv!a',
    customSymbols: '*#',
    excludeAmbiguous: false,
    excludeBrackets: false,
  });
  assert.equal(parsed.ok, true);
  const expectedBits =
    Math.log2(21) + Math.log2(5) + Math.log2(2) + Math.log2(26);
  assert.ok(Math.abs(parsed.entropyBits - expectedBits) < 1e-10);

  const res = generateBatch(
    {
      ...structuredClone(DEFAULT_BATCH_OPTIONS),
      mode: 'pattern',
      batchCount: 5,
      pattern: {
        pattern: '\\A\\9\\\\-cv!a',
        customSymbols: '*#',
        excludeAmbiguous: false,
        excludeBrackets: false,
      },
    },
    createDeterministicRng(321),
  );
  assert.equal(res.ok, true);
  for (const item of res.items) {
    assert.ok(item.raw.startsWith('A9\\-'));
    assert.equal(item.raw.length, 8);
    assert.ok(CONSONANTS_LOWER.includes(item.raw[4]));
    assert.ok(VOWELS_LOWER.includes(item.raw[5]));
    assert.ok('*#'.includes(item.raw[6]));
    assert.ok(LOWER_CHARS.includes(item.raw[7]));
  }
});

test('pronounceable mode supports random-title bonus entropy and symbol append', () => {
  const opts: BatchOptions = {
    ...structuredClone(DEFAULT_BATCH_OPTIONS),
    mode: 'pronounceable',
    batchCount: 10,
    pronounceable: {
      syllableCount: 3,
      separator: '.',
      capitalizeMode: 'random-title',
      appendDigits: 0,
      appendSymbol: true,
      customSymbols: '!@',
      excludeAmbiguous: false,
      excludeBrackets: false,
    },
  };
  const res = generateBatch(opts, createDeterministicRng(777));
  assert.equal(res.ok, true);
  const expected = 3 * Math.log2(21 * 5 * 21) + 3 + Math.log2(2);
  assert.ok(Math.abs(res.entropy.entropyBits - expected) < 1e-10);
  for (const item of res.items) {
    assert.match(item.raw, /^[A-Za-z]{3}\.[A-Za-z]{3}\.[A-Za-z]{3}[!@]$/);
  }
});

test('bulk batch creates 500 unique passwords with sequential labels and literal prefix/suffix', () => {
  const opts: BatchOptions = {
    ...structuredClone(DEFAULT_BATCH_OPTIONS),
    batchCount: 500,
    prefix: 'pk_',
    suffix: '_v1',
    numbered: true,
    labelPrefix: 'user-',
  };
  const res = generateBatch(opts, createDeterministicRng(8888));
  assert.equal(res.ok, true);
  assert.equal(res.items.length, 500);
  assert.equal(res.audit.uniqueGuaranteed, true);

  const unique = new Set(res.items.map((i) => i.raw));
  assert.equal(unique.size, 500);
  assert.equal(res.items[0].label, 'user-001');
  assert.equal(res.items[499].label, 'user-500');
  assert.ok(res.items[0].raw.startsWith('pk_'));
  assert.ok(res.items[0].raw.endsWith('_v1'));

  // Literal prefix/suffix add 0 bits
  const baseline = generateBatch(
    { ...opts, prefix: '', suffix: '', batchCount: 1 },
    createDeterministicRng(8888),
  );
  assert.equal(baseline.ok, true);
  assert.equal(res.entropy.entropyBits, baseline.entropy.entropyBits);
});

test('csvEscapeFormulaSafe neutralizes spreadsheet formula prefixes and quotes', () => {
  assert.equal(csvEscapeFormulaSafe('=SUM(A1)'), `"'=SUM(A1)"`);
  assert.equal(csvEscapeFormulaSafe('+cmd|x'), `"'+cmd|x"`);
  assert.equal(csvEscapeFormulaSafe('-1+1'), `"'-1+1"`);
  assert.equal(csvEscapeFormulaSafe('@risk'), `"'@risk"`);
  assert.equal(csvEscapeFormulaSafe('\ttab'), `"'\ttab"`);
  assert.equal(csvEscapeFormulaSafe('\rcr'), `"'\rcr"`);
  assert.equal(csvEscapeFormulaSafe('a"b'), `"a""b"`);
  assert.equal(csvEscapeFormulaSafe('safePass123'), `"safePass123"`);
});

test('export formatters produce exact newline, comma, txt, and safe csv output', () => {
  const items = [
    { index: 1, label: 'user-001', raw: '=danger"1', formatted: 'user-001: =danger"1', entropyBits: 80.123 },
    { index: 2, label: 'user-002', raw: 'safePass2', formatted: 'user-002: safePass2', entropyBits: 80.123 },
  ];
  assert.equal(formatBatchForCopy(items, 'newline', false), '=danger"1\nsafePass2');
  assert.equal(formatBatchForCopy(items, 'comma', false), '=danger"1, safePass2');
  assert.equal(formatBatchTxt(items, true), 'user-001: =danger"1\nuser-002: safePass2');

  const csv = formatBatchCsv(items, {
    index: 'Index',
    label: 'Label',
    password: 'Password',
    entropyBits: 'Entropy',
  });
  const lines = csv.split('\n');
  assert.equal(lines.length, 3);
  assert.equal(lines[0], '"Index","Label","Password","Entropy"');
  assert.equal(lines[1], '"1","user-001","\'=danger""1","80.12"');
  assert.equal(lines[2], '"2","user-002","safePass2","80.12"');
});

test('validation returns explicit error codes for out-of-bounds and invalid inputs', () => {
  const base = () => structuredClone(DEFAULT_BATCH_OPTIONS);
  const rng = createDeterministicRng(1);

  assert.deepEqual(generateBatch({ ...base(), batchCount: 0 }, rng), { ok: false, error: 'invalid-batch-count' });
  assert.deepEqual(generateBatch({ ...base(), batchCount: 501 }, rng), { ok: false, error: 'invalid-batch-count' });
  assert.deepEqual(generateBatch({ ...base(), prefix: 'x'.repeat(33) }, rng), { ok: false, error: 'prefix-suffix-too-long' });
  assert.deepEqual(generateBatch({ ...base(), labelPrefix: 'l'.repeat(25) }, rng), { ok: false, error: 'label-prefix-too-long' });

  const badLen = base();
  badLen.random.length = 5;
  assert.deepEqual(generateBatch(badLen, rng), { ok: false, error: 'invalid-length' });
  badLen.random.length = 129;
  assert.deepEqual(generateBatch(badLen, rng), { ok: false, error: 'invalid-length' });

  const noClass = base();
  noClass.random.useUpper = false;
  noClass.random.useLower = false;
  noClass.random.useDigits = false;
  noClass.random.useSymbols = false;
  assert.deepEqual(generateBatch(noClass, rng), { ok: false, error: 'no-char-class' });

  const emptySym = base();
  emptySym.random.customSymbols = '()[]';
  emptySym.random.excludeBrackets = true;
  assert.deepEqual(generateBatch(emptySym, rng), { ok: false, error: 'empty-pool' });

  const minOver = base();
  minOver.random.length = 8;
  minOver.random.minUpper = 3;
  minOver.random.minLower = 3;
  minOver.random.minDigits = 3;
  assert.deepEqual(generateBatch(minOver, rng), { ok: false, error: 'min-exceeds-length' });

  const badMin = base();
  badMin.random.minUpper = -1;
  assert.deepEqual(generateBatch(badMin, rng), { ok: false, error: 'invalid-min-count' });

  const emptyPat = base();
  emptyPat.mode = 'pattern';
  emptyPat.pattern.pattern = '';
  assert.deepEqual(generateBatch(emptyPat, rng), { ok: false, error: 'empty-pattern' });

  const longPat = base();
  longPat.mode = 'pattern';
  longPat.pattern.pattern = 'X'.repeat(129);
  assert.deepEqual(generateBatch(longPat, rng), { ok: false, error: 'pattern-too-long' });

  const trailingEsc = base();
  trailingEsc.mode = 'pattern';
  trailingEsc.pattern.pattern = 'AAAA-\\';
  assert.deepEqual(generateBatch(trailingEsc, rng), { ok: false, error: 'trailing-escape' });

  const tinySpace = base();
  tinySpace.mode = 'pattern';
  tinySpace.pattern.pattern = '99';
  tinySpace.batchCount = 101;
  assert.deepEqual(generateBatch(tinySpace, rng), { ok: false, error: 'insufficient-keyspace' });

  const badSyl = base();
  badSyl.mode = 'pronounceable';
  badSyl.pronounceable.syllableCount = 1;
  assert.deepEqual(generateBatch(badSyl, rng), { ok: false, error: 'invalid-syllable-count' });

  const badDigits = base();
  badDigits.mode = 'pronounceable';
  badDigits.pronounceable.appendDigits = 5;
  assert.deepEqual(generateBatch(badDigits, rng), { ok: false, error: 'invalid-append-digits' });

  const badSymLen = base();
  badSymLen.random.customSymbols = '!'.repeat(65);
  assert.deepEqual(generateBatch(badSymLen, rng), { ok: false, error: 'custom-symbols-too-long' });

  const failingRng = () => Number.NaN;
  assert.deepEqual(generateBatch(base(), failingRng), { ok: false, error: 'rng-failed' });
});

test('formatDurationFromLog10 formats instant through power-of-ten years', () => {
  const labels: DurationLabels = {
    instant: '< 1s',
    seconds: '{n}s',
    minutes: '{n}m',
    hours: '{n}h',
    days: '{n}d',
    years: '{n}y',
    thousandYears: '{n}ky',
    millionYears: '{n}My',
    billionYears: '{n}Gy',
    trillionYears: '{n}Ty',
    powYears: '10^{n}y',
  };
  const fmt = (v: number, d = 1) => v.toFixed(d);

  assert.equal(formatDurationFromLog10(-2, labels, fmt), '< 1s');
  assert.equal(formatDurationFromLog10(1, labels, fmt), '10.0s');
  assert.equal(formatDurationFromLog10(Math.log10(180), labels, fmt), '3.0m');
  assert.equal(formatDurationFromLog10(Math.log10(7200), labels, fmt), '2.0h');
  assert.equal(formatDurationFromLog10(Math.log10(86400 * 5), labels, fmt), '5.0d');
  assert.equal(formatDurationFromLog10(Math.log10(365.25 * 86400 * 10), labels, fmt), '10.0y');
  assert.equal(formatDurationFromLog10(34.1, labels, fmt), '10^26.6y');
});
