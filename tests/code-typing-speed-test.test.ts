import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  CODE_SNIPPETS,
  DIFFICULTY_IDS,
  LANGUAGE_IDS,
  MAX_CUSTOM_CODE_LENGTH,
  MAX_CUSTOM_LINES,
  applyKeyInput,
  buildCharHeatmapItems,
  buildSparklineSeries,
  classifyChar,
  computeConsistency,
  computeTypingMetrics,
  countSymbolChars,
  createTypingState,
  filterSnippets,
  formatBenchmarkBadge,
  formatElapsedSeconds,
  getEffectiveSnippetCode,
  getSpeedTier,
  normalizeCode,
  pickNextSnippet,
  pickRandomSnippet,
  stripComments,
  validateCustomSnippet,
  type TypingOptions,
  type TypingState,
} from '../src/apps/code-typing-speed-test/typing.ts';

const RELAXED_AUTO: TypingOptions = {
  errorMode: 'relaxed',
  autoIndent: true,
  indentWidth: 2,
};

const STRICT_MANUAL: TypingOptions = {
  errorMode: 'strict',
  autoIndent: false,
  indentWidth: 2,
};

describe('Curated snippet library', () => {
  it('contains 18 unique snippets: 3 per language across all 6 languages', () => {
    assert.equal(CODE_SNIPPETS.length, 18);
    assert.equal(LANGUAGE_IDS.length, 6);
    assert.equal(DIFFICULTY_IDS.length, 3);

    const ids = new Set<string>();
    for (const lang of LANGUAGE_IDS) {
      const byLang = filterSnippets(CODE_SNIPPETS, lang, 'all');
      assert.equal(byLang.length, 3, `Expected 3 snippets for ${lang}`);
      const diffs = new Set(byLang.map((s) => s.difficulty));
      assert.deepEqual([...diffs].sort(), [...DIFFICULTY_IDS].sort());
      for (const s of byLang) {
        assert.ok(!ids.has(s.id), `Duplicate snippet id: ${s.id}`);
        ids.add(s.id);
        assert.equal(s.code, normalizeCode(s.code), `Snippet ${s.id} should be normalized`);
        assert.ok(s.code.length >= 40, `Snippet ${s.id} unexpectedly short`);
        assert.ok(countSymbolChars(s.code) >= 8, `Snippet ${s.id} should contain real code symbols`);
      }
    }
  });

  it('strips single-line comments cleanly across languages', () => {
    for (const s of CODE_SNIPPETS) {
      const stripped = stripComments(s.code, s.lang);
      assert.ok(stripped.length > 0 && stripped.length < s.code.length, `Expected comment stripped for ${s.id}`);
      const firstLine = stripped.split('\n')[0].trim();
      assert.ok(!firstLine.startsWith('//'));
      assert.ok(!firstLine.startsWith('--'));
      assert.ok(!firstLine.startsWith('/*'));
      if (s.lang === 'python' || s.lang === 'shell') {
        assert.ok(!firstLine.startsWith('#'));
      }
    }
  });

  it('falls back to normalized code when skipping comments would leave empty text', () => {
    const onlyComment = '// just a note\n// second note';
    assert.equal(getEffectiveSnippetCode(onlyComment, 'ts', true), onlyComment);
  });
});

describe('Custom snippet validation', () => {
  it('accepts valid code and normalizes CRLF and tabs', () => {
    const res = validateCustomSnippet('\r\nconst x = 1;\r\n\treturn x;\r\n');
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(res.code, 'const x = 1;\n  return x;');
    }
  });

  it('rejects empty, too short, too long, and too many lines', () => {
    assert.deepEqual(validateCustomSnippet('   \n\t  '), { ok: false, error: 'empty' });
    assert.deepEqual(validateCustomSnippet('let x=1;'), { ok: false, error: 'too_short' });
    assert.deepEqual(validateCustomSnippet('a'.repeat(MAX_CUSTOM_CODE_LENGTH + 1)), {
      ok: false,
      error: 'too_long',
    });
    const manyLines = Array.from({ length: MAX_CUSTOM_LINES + 1 }, () => 'x=1').join('\n');
    assert.deepEqual(validateCustomSnippet(manyLines), { ok: false, error: 'too_many_lines' });
  });
});

describe('Character classification', () => {
  it('separates alphanumeric, symbol, and whitespace characters accurately', () => {
    for (const ch of ['a', 'Z', '0', '9']) {
      assert.equal(classifyChar(ch), 'alnum');
    }
    for (const ch of ['{', '}', '[', ']', '(', ')', '=', '>', ':', '&', '!', '-', ';', '`']) {
      assert.equal(classifyChar(ch), 'symbol');
    }
    for (const ch of [' ', '\n', '\t']) {
      assert.equal(classifyChar(ch), 'whitespace');
    }
  });
});

describe('Worked example math verification', () => {
  it('matches the exact documented metrics in en.json / vi.json', () => {
    const target = 'x'.repeat(200);
    const states = Array<'correct' | 'incorrect' | 'corrected'>(200).fill('correct');
    states[10] = 'incorrect';
    states[20] = 'incorrect';
    for (let i = 30; i < 36; i++) states[i] = 'corrected';

    const mockState: TypingState = {
      ...createTypingState(target),
      cursor: 200,
      states,
      totalTypedEvents: 208,
      totalErrors: 8,
      autoIndented: 0,
      alnumAttempts: 160,
      alnumErrors: 3,
      symbolAttempts: 38,
      symbolErrors: 5,
      whitespaceAttempts: 10,
      whitespaceErrors: 0,
      startedAtMs: 1000,
      completedAtMs: 31000,
      isComplete: true,
    };

    const m = computeTypingMetrics(mockState);
    assert.equal(m.elapsedMs, 30000);
    assert.equal(m.minutes, 0.5);
    assert.equal(m.manualChars, 200);
    assert.equal(m.uncorrectedErrors, 2);
    assert.equal(m.correctedErrors, 6);
    assert.equal(m.grossWpm, 80);
    assert.equal(m.errorPenaltyWpm, 4);
    assert.equal(m.netWpm, 76);
    assert.equal(m.cpm, 400);
    assert.ok(Math.abs(m.rawAccuracy - 200 / 208) < 1e-9);
    assert.ok(Math.abs(m.alnumAccuracy - 157 / 160) < 1e-9);
    assert.ok(Math.abs(m.symbolAccuracy - 33 / 38) < 1e-9);
    assert.equal(Math.round(m.rawAccuracy * 100), 96);
    assert.equal(Math.round(m.alnumAccuracy * 100), 98);
    assert.equal(Math.round(m.symbolAccuracy * 100), 87);
    assert.equal(m.tier, 'pro');
  });

  it('computes exact consistency from per-second WPM buckets [72, 84, 78, 86]', () => {
    const { consistency, cv } = computeConsistency([72, 84, 78, 86]);
    assert.ok(consistency !== null && cv !== null);
    const expectedCv = Math.sqrt(30) / 80;
    assert.ok(Math.abs(cv - expectedCv) < 1e-9);
    assert.ok(Math.abs(consistency - (1 - expectedCv)) < 1e-9);
    assert.equal(Math.round(consistency * 100), 93);
  });

  it('returns null consistency with fewer than 2 buckets', () => {
    assert.deepEqual(computeConsistency([]), { consistency: null, cv: null });
    assert.deepEqual(computeConsistency([80]), { consistency: null, cv: null });
  });
});

describe('Typing engine mechanics', () => {
  it('auto-indents on Enter, excludes auto-indented spaces from WPM, and undoes cleanly', () => {
    const code = 'if (ok) {\n    go();\n}';
    let st = createTypingState(code);
    const prefix = 'if (ok) {\n';
    for (let i = 0; i < prefix.length; i++) {
      st = applyKeyInput(st, { type: 'char', char: prefix[i] }, RELAXED_AUTO, 1000 + i * 100);
    }
    assert.equal(st.cursor, prefix.length + 4);
    assert.equal(st.autoIndented, 4);
    assert.equal(st.target[st.cursor], 'g');

    const m = computeTypingMetrics(st, 1000 + prefix.length * 100);
    assert.equal(m.manualChars, prefix.length);
    assert.equal(m.autoIndentedChars, 4);

    // Backspace should remove the auto-indent block AND the newline together
    st = applyKeyInput(st, { type: 'backspace' }, RELAXED_AUTO, 2500);
    assert.equal(st.cursor, prefix.length - 1);
    assert.equal(st.autoIndented, 0);
  });

  it('supports Tab-to-spaces with configurable indent width without overshooting code', () => {
    let st = createTypingState('  a\n  b');
    st = applyKeyInput(st, { type: 'tab' }, { errorMode: 'relaxed', autoIndent: false, indentWidth: 4 }, 1000);
    assert.equal(st.cursor, 2);
    assert.equal(st.totalErrors, 0);
    assert.equal(st.target[st.cursor], 'a');

    st = createTypingState('    x');
    st = applyKeyInput(st, { type: 'tab' }, { errorMode: 'relaxed', autoIndent: false, indentWidth: 4 }, 1000);
    assert.equal(st.cursor, 4);
    assert.equal(st.totalErrors, 0);

    st = createTypingState('a\n  b');
    st = applyKeyInput(st, { type: 'char', char: 'a' }, { errorMode: 'relaxed', autoIndent: false, indentWidth: 4 }, 1000);
    st = applyKeyInput(st, { type: 'char', char: '\n' }, { errorMode: 'relaxed', autoIndent: false, indentWidth: 4 }, 1100);
    st = applyKeyInput(st, { type: 'tab' }, { errorMode: 'relaxed', autoIndent: false, indentWidth: 4 }, 1200);
    assert.equal(st.cursor, 4);
    assert.equal(st.target[st.cursor], 'b');
    assert.equal(st.totalErrors, 0);

    // Pressing Tab when non-space is expected records a single error
    st = createTypingState('abc');
    st = applyKeyInput(st, { type: 'tab' }, { errorMode: 'strict', autoIndent: false, indentWidth: 2 }, 1000);
    assert.equal(st.strictBlocked, true);
    assert.equal(st.totalErrors, 1);
  });

  it('enforces strict mode cursor block and marks corrected chars after Backspace', () => {
    let st = createTypingState('a=>b');
    st = applyKeyInput(st, { type: 'char', char: 'a' }, STRICT_MANUAL, 1000);
    assert.equal(st.cursor, 1);

    // Wrong key at '='
    st = applyKeyInput(st, { type: 'char', char: '-' }, STRICT_MANUAL, 1200);
    assert.equal(st.strictBlocked, true);
    assert.equal(st.cursor, 1);
    assert.equal(st.lastBlockedChar, '=');
    assert.equal(st.states[1], 'incorrect');
    assert.equal(st.symbolErrors, 1);

    // Backspace clears strict block
    st = applyKeyInput(st, { type: 'backspace' }, STRICT_MANUAL, 1400);
    assert.equal(st.strictBlocked, false);
    assert.equal(st.states[1], 'pending');

    // Typing correct '=' transitions state to 'corrected'
    st = applyKeyInput(st, { type: 'char', char: '=' }, STRICT_MANUAL, 1600);
    assert.equal(st.states[1], 'corrected');
    assert.equal(st.cursor, 2);

    st = applyKeyInput(st, { type: 'char', char: '>' }, STRICT_MANUAL, 1800);
    st = applyKeyInput(st, { type: 'char', char: 'b' }, STRICT_MANUAL, 2000);
    assert.equal(st.isComplete, true);
    assert.equal(st.completedAtMs, 2000);

    const m = computeTypingMetrics(st);
    assert.equal(m.uncorrectedErrors, 0);
    assert.equal(m.correctedErrors, 1);
    assert.equal(m.weakKeys[0].char, '=');
    assert.equal(m.weakKeys[0].errors, 1);
  });

  it('keeps relaxed mode moving and penalizes uncorrected errors at finish', () => {
    let st = createTypingState('ab');
    st = applyKeyInput(st, { type: 'char', char: 'a' }, RELAXED_AUTO, 0);
    st = applyKeyInput(st, { type: 'char', char: 'z' }, RELAXED_AUTO, 60000);
    assert.equal(st.isComplete, true);
    const m = computeTypingMetrics(st);
    assert.equal(m.uncorrectedErrors, 1);
    assert.equal(m.netWpm, 0); // Gross 0.4 - penalty 1.0 clamped to 0
  });
});

describe('Charts, navigation, and badge formatting', () => {
  it('builds sparkline series and heatmap items correctly', () => {
    let st = createTypingState('a=b;');
    st = applyKeyInput(st, { type: 'char', char: 'a' }, RELAXED_AUTO, 1000);
    st = applyKeyInput(st, { type: 'char', char: '-' }, RELAXED_AUTO, 2500);
    st = applyKeyInput(st, { type: 'char', char: 'b' }, RELAXED_AUTO, 3500);
    const m = computeTypingMetrics(st, 3500);
    const spark = buildSparklineSeries(st, m.elapsedMs);
    assert.equal(spark.length, 3);
    assert.equal(spark[1].errors, 1);

    const heat = buildCharHeatmapItems(m.weakKeys);
    assert.equal(heat.length, 1);
    assert.equal(heat[0].char, '=');
    assert.equal(heat[0].ratio, 1);
  });

  it('navigates next and random snippets deterministically', () => {
    const pool = filterSnippets(CODE_SNIPPETS, 'rust', 'all');
    const next = pickNextSnippet(pool, pool[0].id);
    assert.equal(next.id, pool[1].id);
    const wrap = pickNextSnippet(pool, pool[2].id);
    assert.equal(wrap.id, pool[0].id);

    const rand = pickRandomSnippet(pool, pool[0].id, 7);
    assert.notEqual(rand.id, pool[0].id);
  });

  it('formats elapsed time, tiers, and benchmark badge cleanly', () => {
    assert.equal(formatElapsedSeconds(0), '00:00.0');
    assert.equal(formatElapsedSeconds(65400), '01:05.4');
    assert.equal(getSpeedTier(25), 'warmup');
    assert.equal(getSpeedTier(45), 'steady');
    assert.equal(getSpeedTier(75), 'pro');
    assert.equal(getSpeedTier(95), 'blazing');
    assert.equal(getSpeedTier(120), 'legend');

    const st = createTypingState('const x = 1;');
    const m = computeTypingMetrics(st);
    const badge = formatBenchmarkBadge(m, 'Test', 'TS / JS', {
      title: 'Code Typing Benchmark',
      netWpm: 'Net WPM',
      grossWpm: 'Gross WPM',
      accuracy: 'Accuracy',
      consistency: 'Consistency',
      cpm: 'CPM',
      alnum: 'Alphanumeric',
      symbols: 'Symbols',
      time: 'Time',
      secondsUnit: 's',
      na: '—',
    });
    assert.ok(badge.includes('Code Typing Benchmark — TS / JS · Test'));
    assert.ok(badge.includes('Consistency: —'));
  });
});

describe('Locale parity and hygiene', () => {
  it('has identical ui keys and non-empty strings across en.json and vi.json', () => {
    const baseDir = path.resolve(
      process.cwd(),
      'src/apps/code-typing-speed-test/locales',
    );
    const en = JSON.parse(fs.readFileSync(path.join(baseDir, 'en.json'), 'utf8'));
    const vi = JSON.parse(fs.readFileSync(path.join(baseDir, 'vi.json'), 'utf8'));

    const enKeys = Object.keys(en.ui).sort();
    const viKeys = Object.keys(vi.ui).sort();
    assert.deepEqual(enKeys, viKeys);

    for (const key of enKeys) {
      assert.ok(String(en.ui[key]).trim().length > 0, `Empty en.ui.${key}`);
      assert.ok(String(vi.ui[key]).trim().length > 0, `Empty vi.ui.${key}`);
    }

    const rawEn = JSON.stringify(en);
    const rawVi = JSON.stringify(vi);
    assert.ok(!/TODO|noindex/i.test(rawEn));
    assert.ok(!/TODO|noindex/i.test(rawVi));
  });
});
