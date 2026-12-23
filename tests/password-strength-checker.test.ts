import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_PASSWORD_LENGTH,
  analyzePassword,
  formatDuration,
  getCharacterPool,
  getDurationParts,
  normalizeLeet,
} from '../src/apps/password-strength-checker/entropy.ts';

test('empty password returns zeroed analysis and very-weak tier', () => {
  const res = analyzePassword('');
  assert.equal(res.empty, true);
  assert.equal(res.length, 0);
  assert.equal(res.poolSize, 0);
  assert.equal(res.rawEntropyBits, 0);
  assert.equal(res.effectiveEntropyBits, 0);
  assert.equal(res.tier, 'very-weak');
  assert.equal(res.scorePercent, 0);
  assert.equal(res.penalties.length, 0);
  assert.equal(res.scenarios.length, 4);
  assert.ok(res.scenarios.every((s) => s.seconds === 0 && !s.isInfinite));
});

test('poolSize matches exact standard ASCII pool values (26, 52, 62, 94)', () => {
  assert.equal(getCharacterPool('abcdef').poolSize, 26);
  assert.equal(getCharacterPool('abcDEF').poolSize, 52);
  assert.equal(getCharacterPool('abcDEF12').poolSize, 62);
  assert.equal(getCharacterPool('abcDEF12!').poolSize, 94);
  assert.equal(getCharacterPool('123456').poolSize, 10);
  assert.equal(getCharacterPool('!@#$').poolSize, 32);
});

test('common breached passwords are heavily penalized (case-insensitive and leet-normalized)', () => {
  for (const weak of ['password', 'PASSWORD', '123456', 'p@ssw0rd', 'P@ssw0rd!', 'password123']) {
    const res = analyzePassword(weak);
    assert.equal(res.tier, 'very-weak', `Expected ${weak} to be very-weak, got ${res.tier} (${res.effectiveEntropyBits})`);
    assert.ok(
      res.penalties.some((p) => p.code === 'common-password' || p.code === 'common-base-word'),
      `Expected common password penalty for ${weak}, got ${JSON.stringify(res.penalties)}`,
    );
    assert.ok(res.effectiveEntropyBits < res.rawEntropyBits, `Expected penalty reduction for ${weak}`);
    assert.equal(res.checklist.noCommonPattern, false);
  }
  assert.equal(normalizeLeet('P@ssw0rd'), 'password');
  assert.equal(normalizeLeet('$3cr37!'), 'secreti');
});

test('sequence, repeat, repeated-pattern, year, and short-length penalties trigger properly', () => {
  const repeated = analyzePassword('aaaa1111bbbb');
  assert.ok(repeated.penalties.some((p) => p.code === 'repeated-chars'));
  assert.ok(repeated.effectiveEntropyBits < repeated.rawEntropyBits);

  const chunked = analyzePassword('abcabcabcabc');
  assert.ok(chunked.penalties.some((p) => p.code === 'repeated-pattern'));

  const seqNum = analyzePassword('xyz987654xyz');
  assert.ok(seqNum.penalties.some((p) => p.code === 'sequence'));

  const seqAlpha = analyzePassword('xabcdefx');
  assert.ok(seqAlpha.penalties.some((p) => p.code === 'sequence'));

  const kbWalk = analyzePassword('myqwerty!@#');
  assert.ok(kbWalk.penalties.some((p) => p.code === 'sequence'));

  const withYear = analyzePassword('Falcon2024#x');
  assert.ok(withYear.penalties.some((p) => p.code === 'year'));

  const shortPw = analyzePassword('K7#mP2');
  assert.ok(shortPw.penalties.some((p) => p.code === 'short-length'));

  const leetWord = analyzePassword('Tr0ub4dor&3');
  assert.ok(leetWord.penalties.some((p) => p.code === 'leet-substitution'));
  assert.ok(leetWord.effectiveEntropyBits < leetWord.rawEntropyBits);
});

test('strong mixed 16-char password and 4-word passphrase score very-strong with exact entropy', () => {
  // Worked example #1: 8-char lowercase + digits
  const weak8 = analyzePassword('k7m2p9q4');
  assert.equal(weak8.length, 8);
  assert.equal(weak8.poolSize, 36);
  assert.ok(Math.abs(weak8.rawEntropyBits - 8 * Math.log2(36)) < 1e-9);
  assert.ok(Math.abs(weak8.rawEntropyBits - 41.3594) < 0.01);

  // Worked example #2: 16-char mixed (no patterns)
  const mixed16 = analyzePassword('K7#mP2$vL9@xQ4!n');
  assert.equal(mixed16.length, 16);
  assert.equal(mixed16.poolSize, 94);
  assert.equal(mixed16.penalties.length, 0);
  assert.ok(Math.abs(mixed16.rawEntropyBits - 16 * Math.log2(94)) < 1e-9);
  assert.ok(Math.abs(mixed16.effectiveEntropyBits - mixed16.rawEntropyBits) < 1e-9);
  assert.equal(mixed16.tier, 'very-strong');
  assert.equal(mixed16.checklist.minLength12, true);
  assert.equal(mixed16.checklist.hasLower, true);
  assert.equal(mixed16.checklist.hasUpper, true);
  assert.equal(mixed16.checklist.hasDigit, true);
  assert.equal(mixed16.checklist.hasSymbol, true);
  assert.equal(mixed16.checklist.noCommonPattern, true);

  // Worked example #3: 4-word random passphrase
  const phrase = analyzePassword('amber-velvet-orbit-cedar');
  assert.equal(phrase.length, 24);
  assert.equal(phrase.poolSize, 58); // 26 lowercase + 32 ASCII symbols
  assert.equal(phrase.penalties.length, 0);
  assert.equal(phrase.tier, 'very-strong');
  assert.ok(Math.abs(phrase.rawEntropyBits - 24 * Math.log2(58)) < 1e-9);
});

test('crack-time scenarios decrease monotonically as attacker speed increases', () => {
  const res = analyzePassword('K7#mP2$vL9@xQ4!n');
  const [throttled, unthrottled, slow, fast] = res.scenarios;
  assert.equal(throttled.id, 'online-throttled');
  assert.equal(unthrottled.id, 'online-unthrottled');
  assert.equal(slow.id, 'offline-slow');
  assert.equal(fast.id, 'offline-fast');
  assert.ok(throttled.guessesPerSecond < unthrottled.guessesPerSecond);
  assert.ok(unthrottled.guessesPerSecond < slow.guessesPerSecond);
  assert.ok(slow.guessesPerSecond < fast.guessesPerSecond);
  assert.ok(throttled.seconds > unthrottled.seconds);
  assert.ok(unthrottled.seconds > slow.seconds);
  assert.ok(slow.seconds > fast.seconds);
});

test('duration formatter covers all buckets cleanly', () => {
  assert.equal(getDurationParts(0).unit, 'instant');
  assert.equal(getDurationParts(0.4).unit, 'instant');
  assert.equal(getDurationParts(12).unit, 'seconds');
  assert.equal(getDurationParts(180).unit, 'minutes');
  assert.equal(getDurationParts(7200).unit, 'hours');
  assert.equal(getDurationParts(86400 * 10).unit, 'days');
  assert.equal(getDurationParts(31_557_600 * 5).unit, 'years');
  assert.equal(getDurationParts(31_557_600 * 250).unit, 'centuries');
  assert.equal(getDurationParts(31_557_600 * 4_000_000).unit, 'millionYears');
  assert.equal(getDurationParts(31_557_600 * 4_000_000_000).unit, 'billionYears');
  assert.equal(getDurationParts(31_557_600 * 4_000_000_000_000).unit, 'trillionYears');
  assert.equal(getDurationParts(Number.POSITIVE_INFINITY, true).unit, 'beyondTrillion');

  assert.equal(formatDuration(0.1), '< 1 second');
  assert.equal(formatDuration(14.1), '14 seconds');
  assert.equal(formatDuration(3600 * 3), '3 hours');
  assert.equal(formatDuration(Number.POSITIVE_INFINITY, undefined, undefined, true), '> 1 trillion years');
});

test('rejects inputs exceeding MAX_PASSWORD_LENGTH', () => {
  const over = 'a'.repeat(MAX_PASSWORD_LENGTH + 1);
  assert.throws(() => analyzePassword(over), RangeError);
  const exact = analyzePassword('A1!b'.repeat(MAX_PASSWORD_LENGTH / 4));
  assert.equal(exact.length, MAX_PASSWORD_LENGTH);
  assert.equal(exact.tier, 'very-strong');
});

test('an emoji counts as one character, so its entropy is per character, not per UTF-16 unit', () => {
  // Four emoji are four characters (each one is two UTF-16 units). The Unicode pool is 64,
  // so the raw estimate is 4 × log2(64) = 24 bits, not 8 × log2(64) = 48 bits.
  const res = analyzePassword('😀😀😀😀');
  assert.equal(res.length, 4);
  assert.equal(res.poolSize, 64);
  assert.ok(Math.abs(res.rawEntropyBits - 24) < 1e-9);
  assert.ok(res.penalties.some((p) => p.code === 'short-length'));
  assert.ok(res.penalties.some((p) => p.code === 'repeated-chars'));
});

test('a repeated-pattern detail is made of whole characters', () => {
  const res = analyzePassword('😀a😀a');
  const repeated = res.penalties.find((p) => p.code === 'repeated-pattern');
  assert.ok(repeated);
  assert.equal(repeated.detail, '😀a');
  assert.equal(Array.from(repeated.detail ?? '').join(''), repeated.detail);
});

test('ASCII passwords keep their length and entropy', () => {
  const res = analyzePassword('Abcd1234!');
  assert.equal(res.length, 9);
  assert.ok(Math.abs(res.rawEntropyBits - 9 * Math.log2(94)) < 1e-9);
});
