import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CONTENT_PACKS,
  TIME_LIMITS,
  applyBackspace,
  applyCharInput,
  buildKeyHeatMap,
  buildSparklineSeries,
  buildWeakKeyStats,
  classifySpeedTier,
  computeAccuracy,
  computeConsistency,
  computeMetrics,
  computeNetWpm,
  computeRawWpm,
  createMulberry32,
  createTypingSession,
  formatDuration,
  formatKeyCap,
  formatSummaryReport,
  generatePassage,
  generateWeakKeyDrill,
  hashSeed,
  normalizeToQwertyKey,
  tickSessionTimer,
} from '../src/apps/touch-typing-speed-test/typingEngine.ts';

test('Mulberry32 PRNG and hashSeed are deterministic', () => {
  const r1 = createMulberry32(42);
  const r2 = createMulberry32(42);
  const seq1 = [r1(), r1(), r1(), r1(), r1()];
  const seq2 = [r2(), r2(), r2(), r2(), r2()];
  assert.deepEqual(seq1, seq2);
  for (const val of seq1) {
    assert.ok(val >= 0 && val < 1);
  }
  assert.equal(hashSeed('typing-test'), hashSeed('typing-test'));
  assert.notEqual(hashSeed('typing-test'), hashSeed('other-test'));
  assert.ok(hashSeed(0) > 0);
});

test('generatePassage produces deterministic content across all modes, packs, and languages', () => {
  for (const pack of CONTENT_PACKS) {
    for (const bankLang of ['en', 'vi'] as const) {
      const a = generatePassage({ mode: 'time', pack, bankLang, timeLimitSec: 30, seed: 1234 });
      const b = generatePassage({ mode: 'time', pack, bankLang, timeLimitSec: 30, seed: 1234 });
      assert.equal(a, b);
      assert.ok(a.split(' ').length >= 40, `Expected long passage for ${pack}/${bankLang}`);

      const q = generatePassage({ mode: 'quote', pack, bankLang, timeLimitSec: 30, seed: 77 });
      assert.ok(q.length > 20, `Expected quote passage for ${pack}/${bankLang}`);
    }
  }

  for (const sec of TIME_LIMITS) {
    const timed = generatePassage({
      mode: 'time',
      pack: 'common',
      bankLang: 'en',
      timeLimitSec: sec,
      seed: 99,
    });
    assert.ok(timed.split(' ').length >= 60);
  }
});

test('generateWeakKeyDrill targets missed keys and handles punctuation/empty fallback', () => {
  const drill = generateWeakKeyDrill(['q', 'z'], 'en', 555, 20);
  const words = drill.split(' ');
  assert.equal(words.length, 20);
  const matched = words.filter((w) => w.includes('q') || w.includes('z'));
  assert.ok(matched.length >= 12);

  const symDrill = generateWeakKeyDrill(['!', ':'], 'en', 777, 15);
  assert.ok(symDrill.includes('1') || symDrill.includes(';'));

  const fallback = generateWeakKeyDrill([], 'vi', 888, 12);
  assert.ok(fallback.length > 10);
});

test('Worked example math matches exact documented values', () => {
  // 30s (0.5 min), 185 keystrokes, 5 errors, 180 correct chars at finish
  const netWpm = computeNetWpm(180, 30_000);
  const rawWpm = computeRawWpm(185, 30_000);
  const accuracy = computeAccuracy(180, 185);
  const cpm = 180 / (30_000 / 60_000);

  assert.equal(netWpm, 72);
  assert.equal(rawWpm, 74);
  assert.equal(cpm, 360);
  assert.equal(Math.round(accuracy * 100), 97);
});

test('Session handles start, errors, backspace correction, and historical accuracy', () => {
  let s = createTypingSession('cat dog', {
    mode: 'quote',
    timeLimitSec: 30,
    pack: 'common',
    bankLang: 'en',
  });
  assert.equal(s.startedAtMs, null);

  s = applyCharInput(s, 'c', 1000);
  assert.equal(s.startedAtMs, 1000);
  s = applyCharInput(s, 'x', 1200); // wrong 'a'
  assert.equal(s.totalErrors, 1);
  assert.equal(s.keyErrors.a, 1);

  // Backspace repairs typed buffer but preserves error history
  s = applyBackspace(s);
  assert.equal(s.typed, 'c');
  assert.equal(s.totalErrors, 1);

  s = applyCharInput(s, 'a', 1400);
  s = applyCharInput(s, 't', 1600);
  s = applyCharInput(s, ' ', 1800);
  s = applyCharInput(s, 'd', 2000);
  s = applyCharInput(s, 'o', 2200);
  s = applyCharInput(s, 'g', 2400);

  assert.equal(s.isComplete, true);
  assert.equal(s.finishedAtMs, 2400);

  const metrics = computeMetrics(s);
  assert.equal(metrics.correctChars, 7);
  assert.equal(metrics.incorrectChars, 0);
  assert.equal(metrics.errorCount, 1);
  assert.equal(metrics.accuracy, 7 / 8);

  // Ignored extra input after completion
  const after = applyCharInput(s, '!', 2600);
  assert.equal(after.typed, s.typed);
});

test('applyBackspace with deleteWord clears current word cleanly', () => {
  let s = createTypingSession('hello world test', {
    mode: 'quote',
    timeLimitSec: 30,
    pack: 'common',
    bankLang: 'en',
  });
  for (const ch of 'hello wor') {
    s = applyCharInput(s, ch, 1000);
  }
  s = applyBackspace(s, true);
  assert.equal(s.typed, 'hello ');
  s = applyBackspace(s, true);
  assert.equal(s.typed, '');
});

test('Timed mode expires accurately via tickSessionTimer and blocks extra chars', () => {
  let s = createTypingSession('alpha beta gamma delta', {
    mode: 'time',
    timeLimitSec: 15,
    pack: 'common',
    bankLang: 'en',
  });
  s = applyCharInput(s, 'a', 1000);
  assert.equal(tickSessionTimer(s, 15_999).isComplete, false);
  const expired = tickSessionTimer(s, 16_000);
  assert.equal(expired.isComplete, true);
  assert.equal(expired.finishedAtMs, 16_000);

  const lateInput = applyCharInput(s, 'l', 17_000);
  assert.equal(lateInput.isComplete, true);
  assert.equal(lateInput.typed, 'a');
});

test('Shift normalization maps symbols and uppercase letters to physical QWERTY keys', () => {
  assert.equal(normalizeToQwertyKey('A'), 'a');
  assert.equal(normalizeToQwertyKey('!'), '1');
  assert.equal(normalizeToQwertyKey(':'), ';');
  assert.equal(normalizeToQwertyKey('?'), '/');
  assert.equal(normalizeToQwertyKey('"'), "'");
  assert.equal(normalizeToQwertyKey(' '), ' ');
  assert.equal(formatKeyCap(' '), 'Space');
  assert.equal(formatKeyCap('q'), 'Q');
});

test('Consistency calculation uses coefficient of variation cleanly', () => {
  assert.equal(computeConsistency([]), 1);
  assert.equal(computeConsistency([60]), 1);
  assert.equal(computeConsistency([60, 60, 60, 60]), 1);
  const variable = computeConsistency([40, 80, 40, 80]);
  // mean = 60, stdDev = 20 -> 1 - 20/60 = 0.6667
  assert.equal(variable, 0.6667);
  const erratic = computeConsistency([0, 0, 0, 120]);
  assert.ok(erratic >= 0 && erratic < 0.3);
});

test('Sparkline series and weak key stats reflect per-second errors and heat severity', () => {
  let s = createTypingSession('abcd efgh', {
    mode: 'quote',
    timeLimitSec: 30,
    pack: 'common',
    bankLang: 'en',
  });
  s = applyCharInput(s, 'a', 1000);
  s = applyCharInput(s, 'b', 1200);
  s = applyCharInput(s, 'x', 2100); // err on c (sec 2)
  s = applyCharInput(s, 'd', 2300);
  s = applyCharInput(s, ' ', 3100);

  const series = buildSparklineSeries(s, 2500);
  assert.equal(series.length, 3);
  assert.equal(series[0].errors, 0);
  assert.equal(series[1].errors, 1);
  assert.equal(series[2].errors, 0);

  const weak = buildWeakKeyStats(s);
  assert.equal(weak.length, 1);
  assert.equal(weak[0].key, 'c');
  assert.equal(weak[0].errors, 1);
  assert.equal(weak[0].severity, 'high'); // 1 error out of 1 attempt = 100% rate

  const heat = buildKeyHeatMap(s);
  assert.equal(heat.a.severity, 'none');
  assert.equal(heat.c.severity, 'high');
});

test('Speed tier classification, duration formatting, summary report, and edge cases', () => {
  assert.equal(classifySpeedTier(20), 'warmup');
  assert.equal(classifySpeedTier(40), 'steady');
  assert.equal(classifySpeedTier(65), 'pro');
  assert.equal(classifySpeedTier(90), 'blazing');
  assert.equal(classifySpeedTier(120), 'legend');

  assert.equal(formatDuration(0), '0:00');
  assert.equal(formatDuration(75), '1:15');
  assert.equal(formatDuration(-5), '0:00');

  assert.equal(computeNetWpm(100, 0), 0);
  assert.equal(computeRawWpm(100, -100), 0);
  assert.equal(computeAccuracy(0, 0), 1);

  const emptyTarget = createTypingSession('', {
    mode: 'quote',
    timeLimitSec: 30,
    pack: 'common',
    bankLang: 'en',
  });
  assert.ok(emptyTarget.target.length > 0);
  const ignored = applyCharInput(emptyTarget, '\n', 1000);
  assert.equal(ignored.typed, '');
  assert.equal(ignored.startedAtMs, null);

  const metrics = computeMetrics(emptyTarget);
  const report = formatSummaryReport(metrics, [], {
    header: 'Summary',
    netWpm: 'Net WPM',
    rawWpm: 'Raw WPM',
    accuracy: 'Accuracy',
    consistency: 'Consistency',
    errors: 'Errors',
    time: 'Time',
    weakKeys: 'Weak Keys',
    none: 'None',
    secondsShort: 's',
  });
  assert.ok(report.includes('Summary'));
  assert.ok(report.includes('Weak Keys: None'));
});
