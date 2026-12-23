import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  MAX_LINES,
  MAX_TEXT_LENGTH,
  processLines,
  type LineOptions,
} from '../src/apps/dedupe-sort-lines/lines.ts';

const defaults: LineOptions = {
  dedupe: true,
  caseSensitive: false,
  trimLines: true,
  removeEmpty: true,
  sort: 'asc',
  locale: 'en',
};

describe('dedupe-sort-lines', () => {
  it('matches the worked example with trimming, empty removal, case-insensitive dedupe, and natural sort', () => {
    const input = '  Apple \nbanana\napple\n\n10 items\n2 items';
    const res = processLines(input, defaults);

    assert.equal(res.output, '2 items\n10 items\nApple\nbanana');
    assert.equal(res.inputLines, 6);
    assert.equal(res.outputLines, 4);
    assert.equal(res.removedDuplicates, 1);
    assert.equal(res.removedEmpty, 1);
    assert.deepEqual(res.topDuplicates, [{ value: 'Apple', count: 2 }]);
  });

  it('distinguishes case-insensitive vs case-sensitive deduplication and preserves first occurrence', () => {
    const input = 'Alpha\nbeta\nalpha\nALPHA\nBeta';

    const insensitive = processLines(input, { ...defaults, sort: 'none', caseSensitive: false });
    assert.equal(insensitive.output, 'Alpha\nbeta');
    assert.equal(insensitive.removedDuplicates, 3);
    assert.deepEqual(insensitive.topDuplicates, [
      { value: 'Alpha', count: 3 },
      { value: 'beta', count: 2 },
    ]);

    const sensitive = processLines(input, { ...defaults, sort: 'none', caseSensitive: true });
    assert.equal(sensitive.output, 'Alpha\nbeta\nalpha\nALPHA\nBeta');
    assert.equal(sensitive.removedDuplicates, 0);
    assert.deepEqual(sensitive.topDuplicates, []);
  });

  it('supports Vietnamese locale collation and natural numeric collation in asc and desc', () => {
    const viInput = 'Đà Nẵng\nAn Giang\nCần Thơ\nDương Đông\nÂn Thi';
    const viAsc = processLines(viInput, { ...defaults, sort: 'asc', locale: 'vi' });
    assert.equal(viAsc.output, 'An Giang\nÂn Thi\nCần Thơ\nDương Đông\nĐà Nẵng');

    const viDesc = processLines(viInput, { ...defaults, sort: 'desc', locale: 'vi' });
    assert.equal(viDesc.output, 'Đà Nẵng\nDương Đông\nCần Thơ\nÂn Thi\nAn Giang');

    const natural = processLines('file10\nfile2\nfile1', { ...defaults, sort: 'asc' });
    assert.equal(natural.output, 'file1\nfile2\nfile10');
  });

  it('sorts by numeric prefix/value and places non-numeric lines cleanly after numeric ones', () => {
    const input = 'zebra\n10\n-3.5\n2. Second\nalpha\n100px\n0';

    const numAsc = processLines(input, { ...defaults, sort: 'numeric-asc' });
    assert.equal(numAsc.output, '-3.5\n0\n2. Second\n10\n100px\nalpha\nzebra');

    const numDesc = processLines(input, { ...defaults, sort: 'numeric-desc' });
    assert.equal(numDesc.output, '100px\n10\n2. Second\n0\n-3.5\nzebra\nalpha');
  });

  it('sorts by line length ascending and descending', () => {
    const input = 'medium\na\nlongest line\nbb';

    const lenAsc = processLines(input, { ...defaults, sort: 'length-asc' });
    assert.equal(lenAsc.output, 'a\nbb\nmedium\nlongest line');

    const lenDesc = processLines(input, { ...defaults, sort: 'length-desc' });
    assert.equal(lenDesc.output, 'longest line\nmedium\nbb\na');
  });

  it('measures line length in visible characters, so an emoji counts as one', () => {
    const family = '\u{1F468}\u200D\u{1F469}\u200D\u{1F467}';
    const input = `abcd\n\u{1F600}\u{1F600}\n${family}`;

    const lenAsc = processLines(input, { ...defaults, sort: 'length-asc' });
    assert.equal(lenAsc.output, `${family}\n\u{1F600}\u{1F600}\nabcd`);

    const lenDesc = processLines(input, { ...defaults, sort: 'length-desc' });
    assert.equal(lenDesc.output, `abcd\n\u{1F600}\u{1F600}\n${family}`);
  });

  it('handles CRLF normalization, whitespace trimming, and empty line toggles', () => {
    const input = '  foo \r\n\r\n  bar\r\n   \r\nfoo  ';

    const cleaned = processLines(input, { ...defaults, sort: 'none' });
    assert.equal(cleaned.output, 'foo\nbar');
    assert.equal(cleaned.inputLines, 5);
    assert.equal(cleaned.outputLines, 2);
    assert.equal(cleaned.removedEmpty, 2);
    assert.equal(cleaned.removedDuplicates, 1);

    const keepEmptyNoTrim = processLines(input, {
      ...defaults,
      sort: 'none',
      trimLines: false,
      removeEmpty: false,
      dedupe: true,
    });
    assert.equal(keepEmptyNoTrim.inputLines, 5);
    assert.equal(keepEmptyNoTrim.outputLines, 5);
    assert.equal(keepEmptyNoTrim.removedEmpty, 0);
    assert.equal(keepEmptyNoTrim.removedDuplicates, 0);
  });

  it('keeps duplicates when dedupe is false while still reporting topDuplicates', () => {
    const input = 'x\ny\nx\nz\nx\ny';
    const res = processLines(input, { ...defaults, dedupe: false, sort: 'none' });
    assert.equal(res.output, 'x\ny\nx\nz\nx\ny');
    assert.equal(res.outputLines, 6);
    assert.equal(res.removedDuplicates, 0);
    assert.deepEqual(res.topDuplicates, [
      { value: 'x', count: 3 },
      { value: 'y', count: 2 },
    ]);
  });

  it('caps topDuplicates to top 10 entries sorted by count descending', () => {
    const lines: string[] = [];
    for (let i = 1; i <= 12; i += 1) {
      for (let c = 0; c < i + 1; c += 1) {
        lines.push(`item-${i}`);
      }
    }
    const res = processLines(lines.join('\n'), { ...defaults, sort: 'none' });
    assert.equal(res.topDuplicates.length, 10);
    assert.deepEqual(res.topDuplicates[0], { value: 'item-12', count: 13 });
    assert.deepEqual(res.topDuplicates[9], { value: 'item-3', count: 4 });
  });

  it('handles empty input cleanly', () => {
    const res = processLines('', defaults);
    assert.deepEqual(res, {
      output: '',
      inputLines: 0,
      outputLines: 0,
      removedDuplicates: 0,
      removedEmpty: 0,
      topDuplicates: [],
    });
  });

  it('enforces MAX_TEXT_LENGTH and MAX_LINES boundaries', () => {
    const atCharLimit = 'a'.repeat(MAX_TEXT_LENGTH);
    const okChar = processLines(atCharLimit, defaults);
    assert.equal(okChar.outputLines, 1);

    assert.throws(() => processLines('a'.repeat(MAX_TEXT_LENGTH + 1), defaults), {
      message: 'limit',
    });

    const atLineLimit = Array.from({ length: MAX_LINES }, () => 'x').join('\n');
    const okLines = processLines(atLineLimit, defaults);
    assert.equal(okLines.inputLines, MAX_LINES);
    assert.equal(okLines.outputLines, 1);
    assert.equal(okLines.removedDuplicates, MAX_LINES - 1);

    const overLineLimit = `${atLineLimit}\nx`;
    assert.throws(() => processLines(overLineLimit, defaults), {
      message: 'limit',
    });
  });
});
