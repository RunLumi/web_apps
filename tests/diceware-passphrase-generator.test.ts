import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BITS_PER_WORD,
  DIGIT_ENTROPY_BITS,
  DIGIT_POOL,
  EFF_LONG_BITS_PER_WORD,
  SAMPLE_MANUAL_ROLLS,
  SPECIAL_SYMBOLS,
  SYMBOL_ENTROPY_BITS,
  WORDLIST_1296,
  WORDLIST_SIZE,
  buildCrackTimeScenarios,
  calculateEntropy,
  createUint32Sampler,
  diceRollToIndex,
  formatDurationFromLog10,
  generatePassphrases,
  getStrengthTier,
  indexToDiceRoll,
  lookupDiceRoll,
  parseManualDiceInput,
  type DurationLabels,
  type GetUint32ArrayFn,
} from '../src/apps/diceware-passphrase-generator/diceware.ts';

function makeDeterministicRng(values: readonly number[]): GetUint32ArrayFn {
  let cursor = 0;
  return (length: number): Uint32Array => {
    const out = new Uint32Array(length);
    for (let i = 0; i < length; i++) {
      out[i] = values[cursor % values.length]! >>> 0;
      cursor += 1;
    }
    return out;
  };
}

const TEST_DURATION_LABELS: DurationLabels = {
  instant: '< 1s',
  seconds: '{n} s',
  minutes: '{n} min',
  hours: '{n} hr',
  days: '{n} d',
  years: '{n} yr',
  thousandYears: '{n}k yr',
  millionYears: '{n}M yr',
  billionYears: '{n}B yr',
  trillionYears: '{n}T yr',
  powYears: '~10^{n} yr',
};

const fmtNum = (val: number, maxDigits: number = 1): string =>
  val.toFixed(maxDigits).replace(/\.0$/, '');

test('WORDLIST_1296 has exactly 1,296 unique, clean, sorted English words', () => {
  assert.equal(WORDLIST_1296.length, WORDLIST_SIZE);
  assert.equal(WORDLIST_SIZE, 1296);
  const seen = new Set<string>();
  for (let i = 0; i < WORDLIST_1296.length; i++) {
    const word: string = WORDLIST_1296[i]!;
    assert.match(word, /^[a-z]{4,7}$/);
    assert.equal(seen.has(word), false, `duplicate word: ${word}`);
    seen.add(word);
    if (i > 0) {
      assert.equal(
        WORDLIST_1296[i - 1]! < word,
        true,
        `wordlist not strictly sorted at index ${i}: ${WORDLIST_1296[i - 1]} vs ${word}`,
      );
    }
  }
});

test('4-dice code mapping is a full bijection across 0..1295 (1111..6666)', () => {
  assert.equal(indexToDiceRoll(0), '1111');
  assert.equal(indexToDiceRoll(1295), '6666');
  assert.equal(diceRollToIndex('1111'), 0);
  assert.equal(diceRollToIndex('6666'), 1295);

  const codes = new Set<string>();
  for (let i = 0; i < WORDLIST_SIZE; i++) {
    const code = indexToDiceRoll(i);
    assert.match(code, /^[1-6]{4}$/);
    assert.equal(codes.has(code), false);
    codes.add(code);
    assert.equal(diceRollToIndex(code), i);
  }
  assert.equal(codes.size, WORDLIST_SIZE);

  assert.equal(indexToDiceRoll(-1), '');
  assert.equal(indexToDiceRoll(1296), '');
  assert.equal(diceRollToIndex('0123'), -1);
  assert.equal(diceRollToIndex('7111'), -1);
  assert.equal(diceRollToIndex('123'), -1);
  assert.equal(diceRollToIndex('11111'), -1);
});

test('worked example matches exact words, entropy, and keyspace', () => {
  const manual = parseManualDiceInput(SAMPLE_MANUAL_ROLLS, '-', 'lower');
  if (!manual.ok) assert.fail(manual.error);

  assert.equal(manual.validCount, 6);
  assert.equal(manual.invalidTokens.length, 0);
  assert.equal(manual.passphrase, 'acorn-drape-known-omen-press-zoom');
  assert.equal(manual.charLength, 33);
  assert.equal(Math.abs(manual.entropy.totalBits - 62.0391) < 0.001, true);
  assert.equal(manual.entropy.keyspaceBigInt, 4738381338321616896n);
  assert.equal(manual.entropy.keyspacePow10Label, '10^18.7');
  assert.equal(manual.entropy.strengthTier, 'fair');
  assert.equal(
    Math.abs(manual.entropy.effLongWordsEquivalent - 62.0391 / EFF_LONG_BITS_PER_WORD) < 0.001,
    true,
  );

  // Verify 7 and 8 words
  const e7 = calculateEntropy(7, 'lower', false, false);
  assert.equal(Math.abs(e7.totalBits - 7 * BITS_PER_WORD) < 1e-9, true);
  assert.equal(e7.strengthTier, 'strong');
  assert.equal(e7.totalBits.toFixed(1), '72.4');

  const e8 = calculateEntropy(8, 'lower', false, false);
  assert.equal(e8.strengthTier, 'strong');
  assert.equal(e8.totalBits.toFixed(1), '82.7');

  // Verify 6 words + 1 digit + 1 symbol (16-char pool)
  const eExtras = calculateEntropy(6, 'lower', true, true);
  assert.equal(Math.abs(eExtras.digitBits - DIGIT_ENTROPY_BITS) < 1e-9, true);
  assert.equal(Math.abs(eExtras.symbolBits - SYMBOL_ENTROPY_BITS) < 1e-9, true);
  assert.equal(eExtras.symbolBits, 4);
  assert.equal(eExtras.totalBits.toFixed(2), '69.36');
  assert.equal(eExtras.keyspaceBigInt, 4738381338321616896n * 10n * 16n);
  assert.equal(eExtras.keyspacePow10Label, '10^20.9');

  // Verify 6 words + random upper
  const eRandUpper = calculateEntropy(6, 'random-upper', false, false);
  assert.equal(Math.abs(eRandUpper.randomUpperBits - Math.log2(6)) < 1e-9, true);
  assert.equal(eRandUpper.totalBits.toFixed(2), '64.62');
  assert.equal(eRandUpper.keyspaceBigInt, 4738381338321616896n * 6n);
});

test('rejection sampling discards biased values >= limit (4,294,966,032 for 1,296)', () => {
  const limit = 0x1_0000_0000 - (0x1_0000_0000 % WORDLIST_SIZE);
  assert.equal(limit, 4294966032);

  // First two values are biased (>= limit), third value is valid (index 5)
  const rng = makeDeterministicRng([limit, 0xffffffff, limit + 100, 1296 * 2 + 5]);
  const sampler = createUint32Sampler(rng);
  const res = sampler.nextInt(WORDLIST_SIZE);
  if (!res.ok) assert.fail(res.error);

  assert.equal(res.value, 5);
  assert.equal(sampler.getStats().rejectedSamples, 3);
  assert.equal(sampler.getStats().totalSamplesDrawn, 4);
});

test('generatePassphrases works deterministically with all options and tracks rejections', () => {
  const limit = 0x1_0000_0000 - (0x1_0000_0000 % WORDLIST_SIZE);
  // 1st draw: randomUpperIndex (1 mod 3 = 1)
  // 2nd draw: biased value >= limit (discarded)
  // 3rd–5th draws: word indices 0 ('acorn'), 310 ('drape'), 1295 ('zoom')
  // 6th draw: digit index 7 ('7')
  // 7th draw: symbol index 2 ('#')
  const rng = makeDeterministicRng([1, limit, 0, 310, 1295, 7, 2]);
  const res = generatePassphrases(
    {
      wordCount: 3,
      batchCount: 1,
      separator: '_',
      capitalization: 'random-upper',
      includeDigit: true,
      includeSymbol: true,
    },
    rng,
  );
  if (!res.ok) assert.fail(res.error);

  assert.equal(res.passphrases.length, 1);
  const first = res.passphrases[0]!;
  assert.equal(first.passphrase, `acorn_DRAPE_zoom${DIGIT_POOL[7]}${SPECIAL_SYMBOLS[2]}`);
  assert.equal(first.words[0]!.rollCode, '1111');
  assert.equal(first.words[1]!.rollCode, '2345');
  assert.equal(first.words[1]!.isRandomUpper, true);
  assert.equal(first.words[2]!.rollCode, '6666');
  assert.equal(res.rejectedSamples, 1);
  assert.equal(res.minLength, first.charLength);
  assert.equal(res.maxLength, first.charLength);
});

test('generatePassphrases handles separators, title/upper/lower modes, and batch counts', () => {
  const rng = makeDeterministicRng([0, 1, 2, 3, 4, 5]);
  const titleRes = generatePassphrases(
    {
      wordCount: 3,
      batchCount: 2,
      separator: '',
      capitalization: 'title',
    },
    rng,
  );
  if (!titleRes.ok) assert.fail(titleRes.error);
  assert.equal(titleRes.passphrases.length, 2);
  assert.equal(titleRes.passphrases[0]!.passphrase, 'AcornAdaptAdopt');
  assert.equal(titleRes.passphrases[1]!.passphrase, 'AdultAfarAgave');

  const upperRes = generatePassphrases(
    {
      wordCount: 3,
      batchCount: 1,
      separator: '.',
      capitalization: 'upper',
    },
    makeDeterministicRng([0, 1, 1295]),
  );
  if (!upperRes.ok) assert.fail(upperRes.error);
  assert.equal(upperRes.passphrases[0]!.passphrase, 'ACORN.ADAPT.ZOOM');
});

test('generatePassphrases returns typed errors for invalid bounds and RNG failures', () => {
  const dummyRng = makeDeterministicRng([0]);

  const tooFewWords = generatePassphrases({ wordCount: 2 }, dummyRng);
  assert.equal(tooFewWords.ok, false);
  if (!tooFewWords.ok) assert.equal(tooFewWords.error, 'invalid-word-count');

  const tooManyWords = generatePassphrases({ wordCount: 13 }, dummyRng);
  assert.equal(tooManyWords.ok, false);
  if (!tooManyWords.ok) assert.equal(tooManyWords.error, 'invalid-word-count');

  const floatWords = generatePassphrases({ wordCount: 5.5 }, dummyRng);
  assert.equal(floatWords.ok, false);
  if (!floatWords.ok) assert.equal(floatWords.error, 'invalid-word-count');

  const badBatchLow = generatePassphrases({ batchCount: 0 }, dummyRng);
  assert.equal(badBatchLow.ok, false);
  if (!badBatchLow.ok) assert.equal(badBatchLow.error, 'invalid-batch-count');

  const badBatchHigh = generatePassphrases({ batchCount: 11 }, dummyRng);
  assert.equal(badBatchHigh.ok, false);
  if (!badBatchHigh.ok) assert.equal(badBatchHigh.error, 'invalid-batch-count');

  const unavailableRng = generatePassphrases({}, () => {
    throw new Error('rng-unavailable');
  });
  assert.equal(unavailableRng.ok, false);
  if (!unavailableRng.ok) assert.equal(unavailableRng.error, 'rng-unavailable');

  const brokenRng = generatePassphrases({}, () => {
    throw new Error('boom');
  });
  assert.equal(brokenRng.ok, false);
  if (!brokenRng.ok) assert.equal(brokenRng.error, 'rng-failed');

  const emptyRng = generatePassphrases({}, () => new Uint32Array(0));
  assert.equal(emptyRng.ok, false);
  if (!emptyRng.ok) assert.equal(emptyRng.error, 'rng-failed');

  // Always biased values must trip MAX_REJECTION_ROUNDS safely
  const alwaysBiased = generatePassphrases({}, () => new Uint32Array([0xffffffff]));
  assert.equal(alwaysBiased.ok, false);
  if (!alwaysBiased.ok) assert.equal(alwaysBiased.error, 'rng-failed');
});

test('manual physical dice lookup validates tokens and handles empty/mixed inputs', () => {
  const empty = parseManualDiceInput('   ', '-', 'lower');
  if (!empty.ok) assert.fail(empty.error);
  assert.equal(empty.validCount, 0);
  assert.equal(empty.invalidTokens.length, 0);
  assert.equal(empty.passphrase, '');

  const mixed = parseManualDiceInput('1111, 0123\n7111; 6666 | bad 2345', ' ', 'title');
  if (!mixed.ok) assert.fail(mixed.error);
  assert.equal(mixed.validCount, 3);
  assert.deepEqual(mixed.invalidTokens, ['0123', '7111', 'bad']);
  assert.equal(mixed.passphrase, 'Acorn Zoom Drape');

  // lookupDiceRoll direct checks
  const okLookup = lookupDiceRoll(' 2345 ');
  if (!okLookup.ok) assert.fail(okLookup.error);
  assert.equal(okLookup.rollCode, '2345');
  assert.equal(okLookup.word, 'drape');

  const badLookup = lookupDiceRoll('1238');
  assert.equal(badLookup.ok, false);
  if (!badLookup.ok) assert.equal(badLookup.error, 'invalid-dice-roll');
});

test('crack-time scenarios and log10 duration formatting handle small and cosmic scales', () => {
  const entropy6 = calculateEntropy(6, 'lower', false, false);
  const scenarios = buildCrackTimeScenarios(entropy6.log10Keyspace);
  assert.equal(scenarios.length, 4);
  assert.equal(scenarios[0]!.id, 'online-throttled');
  assert.equal(scenarios[1]!.id, 'slow-kdf-gpu');
  assert.equal(scenarios[2]!.id, 'fast-gpu-farm');
  assert.equal(scenarios[3]!.id, 'nation-state');

  // Verify 6 plain words at 10^6/s ≈ 75.1 thousand years
  const slowKdf = formatDurationFromLog10(scenarios[1]!.log10Seconds, TEST_DURATION_LABELS, fmtNum);
  assert.equal(slowKdf, '75.1k yr');

  // Edge scales
  assert.equal(formatDurationFromLog10(-2, TEST_DURATION_LABELS, fmtNum), '< 1s');
  assert.equal(formatDurationFromLog10(Math.log10(30), TEST_DURATION_LABELS, fmtNum), '30 s');
  assert.equal(formatDurationFromLog10(Math.log10(120), TEST_DURATION_LABELS, fmtNum), '2 min');
  assert.equal(formatDurationFromLog10(Math.log10(7200), TEST_DURATION_LABELS, fmtNum), '2 hr');
  assert.equal(formatDurationFromLog10(Math.log10(86400 * 10), TEST_DURATION_LABELS, fmtNum), '10 d');
  assert.equal(formatDurationFromLog10(30, TEST_DURATION_LABELS, fmtNum), '~10^22 yr');

  // Strength tiers
  assert.equal(getStrengthTier(30), 'very-weak');
  assert.equal(getStrengthTier(45), 'weak');
  assert.equal(getStrengthTier(62), 'fair');
  assert.equal(getStrengthTier(75), 'strong');
  assert.equal(getStrengthTier(90), 'very-strong');
});
