import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  COMMON_PRESETS,
  highlightSegments,
  MAX_MATCHES,
  MAX_PATTERN_LENGTH,
  MAX_TEXT_LENGTH,
  runRegex,
  sanitizeFlags,
} from '../src/apps/regex-tester/regex.ts';

describe('regex-tester', () => {
  it('matches the worked ISO date example with exact ranges and numbered capture groups', () => {
    const res = runRegex(
      '(\\d{4})-(\\d{2})-(\\d{2})',
      'g',
      'Launch: 2026-12-19, Review: 2027-01-15',
    );

    assert.equal(res.error, null);
    assert.equal(res.truncated, false);
    assert.equal(res.matches.length, 2);

    assert.deepEqual(res.matches[0], {
      index: 8,
      end: 18,
      match: '2026-12-19',
      groups: ['2026', '12', '19'],
      namedGroups: {},
    });

    assert.deepEqual(res.matches[1], {
      index: 28,
      end: 38,
      match: '2027-01-15',
      groups: ['2027', '01', '15'],
      namedGroups: {},
    });
  });

  it('extracts named capture groups and normalizes optional unmatched groups to empty strings', () => {
    const named = runRegex(
      '(?<year>\\d{4})-(?<month>\\d{2})-(?<day>\\d{2})',
      'g',
      'Date: 2026-12-19',
    );
    assert.equal(named.error, null);
    assert.equal(named.matches.length, 1);
    assert.deepEqual(named.matches[0].namedGroups, {
      year: '2026',
      month: '12',
      day: '19',
    });

    const optional = runRegex('(a)?(b)', 'g', 'b ab');
    assert.equal(optional.error, null);
    assert.equal(optional.matches.length, 2);
    assert.deepEqual(optional.matches[0].groups, ['', 'b']);
    assert.deepEqual(optional.matches[1].groups, ['a', 'b']);
  });

  it('sanitizes flags and respects non-global vs global, case-insensitive, multiline, and dotAll', () => {
    assert.equal(sanitizeFlags('ggixydmvsux'), 'gimsu');

    const firstOnly = runRegex('\\d+', '', '10, 20, 30');
    assert.equal(firstOnly.matches.length, 1);
    assert.equal(firstOnly.matches[0].match, '10');

    const ignoreCase = runRegex('hello', 'gi', 'Hello HELLO');
    assert.equal(ignoreCase.matches.length, 2);

    const multiline = runRegex('^item', 'gm', 'item 1\nitem 2');
    assert.equal(multiline.matches.length, 2);

    const dotAll = runRegex('a.b', 's', 'a\nb');
    assert.equal(dotAll.matches.length, 1);
    assert.equal(dotAll.matches[0].match, 'a\nb');
  });

  it('guards against infinite loops on zero-length matches', () => {
    const star = runRegex('a*', 'g', 'aba');
    assert.equal(star.error, null);
    assert.equal(star.truncated, false);
    assert.deepEqual(
      star.matches.map((m) => [m.index, m.end, m.match]),
      [
        [0, 1, 'a'],
        [1, 1, ''],
        [2, 3, 'a'],
        [3, 3, ''],
      ],
    );

    const lookahead = runRegex('(?=\\d)', 'g', 'a1b2');
    assert.equal(lookahead.error, null);
    assert.deepEqual(
      lookahead.matches.map((m) => m.index),
      [1, 3],
    );
  });

  it('returns an error message for invalid regex syntax', () => {
    const invalid = runRegex('[unclosed', 'g', 'abc');
    assert.equal(invalid.matches.length, 0);
    assert.equal(invalid.truncated, false);
    assert.ok(typeof invalid.error === 'string' && invalid.error.length > 0 && invalid.error !== 'limit');
  });

  it('enforces pattern and text length limits cleanly', () => {
    const overPattern = runRegex('a'.repeat(MAX_PATTERN_LENGTH + 1), 'g', 'abc');
    assert.deepEqual(overPattern, { matches: [], truncated: false, error: 'limit' });

    const overText = runRegex('a', 'g', 'b'.repeat(MAX_TEXT_LENGTH + 1));
    assert.deepEqual(overText, { matches: [], truncated: false, error: 'limit' });

    const atTextLimit = runRegex('a', 'g', 'b'.repeat(MAX_TEXT_LENGTH));
    assert.equal(atTextLimit.error, null);
    assert.equal(atTextLimit.matches.length, 0);
  });

  it('caps matches at MAX_MATCHES and sets truncated accurately', () => {
    const exact500 = runRegex('a', 'g', 'a'.repeat(MAX_MATCHES));
    assert.equal(exact500.error, null);
    assert.equal(exact500.matches.length, MAX_MATCHES);
    assert.equal(exact500.truncated, false);

    const over500 = runRegex('a', 'g', 'a'.repeat(MAX_MATCHES + 25));
    assert.equal(over500.error, null);
    assert.equal(over500.matches.length, MAX_MATCHES);
    assert.equal(over500.truncated, true);
  });

  it('computes replacement output with numbered and named backreferences', () => {
    const numbered = runRegex(
      '(\\d{4})-(\\d{2})-(\\d{2})',
      'g',
      'Launch: 2026-12-19, Review: 2027-01-15',
      '$3/$2/$1',
    );
    assert.equal(numbered.error, null);
    assert.equal(numbered.replaced, 'Launch: 19/12/2026, Review: 15/01/2027');

    const named = runRegex(
      '(?<first>\\w+) (?<last>\\w+)',
      '',
      'Ada Lovelace',
      '$<last>, $<first>',
    );
    assert.equal(named.error, null);
    assert.equal(named.replaced, 'Lovelace, Ada');
  });

  it('provides valid COMMON_PRESETS covering email, url, iso-date, hex-color, ipv4, and integer', () => {
    const ids = COMMON_PRESETS.map((p) => p.id);
    assert.deepEqual(ids, ['email', 'url', 'iso-date', 'hex-color', 'ipv4', 'integer']);

    for (const preset of COMMON_PRESETS) {
      const res = runRegex(preset.pattern, preset.flags, preset.sampleText);
      assert.equal(res.error, null, `Preset ${preset.id} should not error`);
      assert.ok(res.matches.length >= 2, `Preset ${preset.id} should match sample text`);
    }

    const ipv4Preset = COMMON_PRESETS.find((p) => p.id === 'ipv4')!;
    const ipv4Res = runRegex(ipv4Preset.pattern, ipv4Preset.flags, ipv4Preset.sampleText);
    assert.deepEqual(
      ipv4Res.matches.map((m) => m.match),
      ['192.168.1.1', '10.0.0.254'],
    );

    const intPreset = COMMON_PRESETS.find((p) => p.id === 'integer')!;
    const intRes = runRegex(intPreset.pattern, intPreset.flags, intPreset.sampleText);
    assert.deepEqual(
      intRes.matches.map((m) => m.match),
      ['-42', '0', '1280'],
    );
  });

  it('steps over whole code points after zero-length matches with the u flag', () => {
    // 💩 is one code point but two UTF-16 code units, at indices 1 and 2 of 'a💩b'.
    const text = 'a💩b';
    const withUnicode = runRegex('(?:)', 'gu', text);
    assert.equal(withUnicode.error, null);
    assert.equal(withUnicode.truncated, false);
    assert.deepEqual(
      withUnicode.matches.map((m) => [m.index, m.end]),
      [
        [0, 0],
        [1, 1],
        [3, 3],
        [4, 4],
      ],
    );
    // The built-in matchAll walks the same code-point positions, so it is an independent oracle.
    const nativeEmpty = [...text.matchAll(new RegExp('(?:)', 'gu'))].map((m) => m.index);
    assert.deepEqual(
      withUnicode.matches.map((m) => m.index),
      nativeEmpty,
    );

    // Without u the engine walks code units, so the emoji's two halves are separate positions.
    const withoutUnicode = runRegex('(?:)', 'g', text);
    assert.equal(withoutUnicode.matches.length, 5);

    const astral = '💩1';
    const digitsNative = [...astral.matchAll(new RegExp('\\d*', 'gu'))].map((m) => [
      m.index,
      m.index + m[0].length,
    ]);
    const digitsOurs = runRegex('\\d*', 'gu', astral).matches.map((m) => [m.index, m.end]);
    assert.deepEqual(digitsOurs, digitsNative);
    assert.deepEqual(digitsOurs, [
      [0, 0],
      [2, 3],
      [3, 3],
    ]);
  });

  const segmentsFor = (pattern: string, flags: string, text: string) =>
    highlightSegments(text, runRegex(pattern, flags, text).matches).map((s) => [s.text, s.marked]);

  it('builds highlight segments that agree with the match list', () => {
    assert.deepEqual(segmentsFor('\\d+', 'g', 'a1b22'), [
      ['a', false],
      ['1', true],
      ['b', false],
      ['22', true],
    ]);
  });

  it('marks a zero-length match on empty text', () => {
    assert.deepEqual(segmentsFor('a*', 'g', ''), [['', true]]);
    assert.deepEqual(segmentsFor('a', 'g', ''), []);
  });

  it('never splits a surrogate pair in the highlighted preview', () => {
    assert.deepEqual(segmentsFor('.', 'g', 'a💩b'), [
      ['a', true],
      ['💩', true],
      ['b', true],
    ]);
    assert.deepEqual(segmentsFor('x*', 'g', '💩'), [
      ['', true],
      ['💩', false],
      ['', true],
      ['', true],
    ]);
    assert.deepEqual(segmentsFor('[', 'g', '💩'), [['💩', false]]);
  });
});
