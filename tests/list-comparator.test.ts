import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildCsvReport,
  compareLists,
  DEFAULT_LIST_A,
  DEFAULT_LIST_B,
  detectDelimiter,
  escapeCsvField,
  formatOutput,
  ListComparatorError,
  MAX_LIST_CHARS,
  MAX_LIST_ITEMS,
  nextTabIndex,
} from '../src/apps/list-comparator/compare.ts';

test('default example matches exact worked numbers', () => {
  const result = compareLists(DEFAULT_LIST_A, DEFAULT_LIST_B);

  assert.deepEqual(result.both, ['banana', 'cherry']);
  assert.deepEqual(result.onlyA, ['apple', 'date']);
  assert.deepEqual(result.onlyB, ['elderberry', 'fig']);
  assert.deepEqual(result.union, ['apple', 'banana', 'cherry', 'date', 'elderberry', 'fig']);
  assert.deepEqual(result.symmetricDiff, ['apple', 'date', 'elderberry', 'fig']);

  assert.equal(result.rawCountA, 5);
  assert.equal(result.rawCountB, 4);
  assert.equal(result.uniqueCountA, 4);
  assert.equal(result.uniqueCountB, 4);
  assert.equal(result.duplicatesA, 1);
  assert.equal(result.duplicatesB, 0);
  assert.ok(Math.abs(result.jaccardSimilarity - 2 / 6) < 1e-12);
});

test('case-insensitive mode preserves first-seen casing and deduplicates accurately', () => {
  const result = compareLists(
    ['Apple', 'apple', 'BANANA', 'Cherry'].join('\n'),
    ['apple', 'banana', 'Date', 'DATE'].join('\n'),
    { caseSensitive: false },
  );

  assert.deepEqual(result.both, ['Apple', 'BANANA']);
  assert.deepEqual(result.onlyA, ['Cherry']);
  assert.deepEqual(result.onlyB, ['Date']);
  assert.deepEqual(result.union, ['Apple', 'BANANA', 'Cherry', 'Date']);
  assert.deepEqual(result.symmetricDiff, ['Cherry', 'Date']);
  assert.equal(result.duplicatesA, 1);
  assert.equal(result.duplicatesB, 1);
});

test('case-sensitive mode treats different casing as distinct entries', () => {
  const result = compareLists('Apple\napple', 'apple\nBanana', { caseSensitive: true });

  assert.deepEqual(result.both, ['apple']);
  assert.deepEqual(result.onlyA, ['Apple']);
  assert.deepEqual(result.onlyB, ['Banana']);
  assert.deepEqual(result.union, ['Apple', 'apple', 'Banana']);
  assert.equal(result.duplicatesA, 0);
  assert.equal(result.duplicatesB, 0);
  assert.ok(Math.abs(result.jaccardSimilarity - 1 / 3) < 1e-12);
});

test('trimItems and ignoreEmpty options behave correctly', () => {
  const trimmed = compareLists('  alpha  \n\n  beta ', 'beta\n   \ngamma', {
    trimItems: true,
    ignoreEmpty: true,
  });
  assert.deepEqual(trimmed.both, ['beta']);
  assert.deepEqual(trimmed.onlyA, ['alpha']);
  assert.deepEqual(trimmed.onlyB, ['gamma']);
  assert.equal(trimmed.emptyRemovedA, 1);
  assert.equal(trimmed.emptyRemovedB, 1);

  const raw = compareLists('alpha \n\nalpha', 'alpha\n', {
    trimItems: false,
    ignoreEmpty: false,
  });
  assert.deepEqual(raw.both, ['', 'alpha']);
  assert.deepEqual(raw.onlyA, ['alpha ']);
  assert.deepEqual(raw.onlyB, []);
});

test('delimiter parsing supports comma, semicolon, tab, and auto-detection', () => {
  assert.equal(detectDelimiter('a, b, c'), 'comma');
  assert.equal(detectDelimiter('a; b; c'), 'semicolon');
  assert.equal(detectDelimiter('a\tb\tc'), 'tab');
  assert.equal(detectDelimiter('Smith, John\nDoe, Jane'), 'newline');

  const commaResult = compareLists('a, b, c', 'b, c, d', { delimiter: 'comma' });
  assert.deepEqual(commaResult.both, ['b', 'c']);
  assert.deepEqual(commaResult.onlyA, ['a']);
  assert.deepEqual(commaResult.onlyB, ['d']);

  const semiResult = compareLists('x; y; z', 'y; w', { delimiter: 'semicolon' });
  assert.deepEqual(semiResult.both, ['y']);
  assert.deepEqual(semiResult.onlyA, ['x', 'z']);
  assert.deepEqual(semiResult.onlyB, ['w']);

  const tabResult = compareLists('one\ttwo\tthree', 'two\tfour', { delimiter: 'tab' });
  assert.deepEqual(tabResult.both, ['two']);
  assert.deepEqual(tabResult.onlyA, ['one', 'three']);
  assert.deepEqual(tabResult.onlyB, ['four']);

  const autoResult = compareLists('red, green, blue', 'green\tyellow', { delimiter: 'auto' });
  assert.equal(autoResult.resolvedDelimiterA, 'comma');
  assert.equal(autoResult.resolvedDelimiterB, 'tab');
  assert.deepEqual(autoResult.both, ['green']);
});

test('sorting modes cover asc, desc, and numeric order', () => {
  const alphaAsc = compareLists('pear\napple\nmango', 'banana\napple', {
    sortOutput: 'asc',
    locale: 'en',
  });
  assert.deepEqual(alphaAsc.union, ['apple', 'banana', 'mango', 'pear']);

  const alphaDesc = compareLists('pear\napple\nmango', 'banana\napple', {
    sortOutput: 'desc',
    locale: 'en',
  });
  assert.deepEqual(alphaDesc.union, ['pear', 'mango', 'banana', 'apple']);

  const numeric = compareLists('10\n-2\nitem\n2.5', '100\n3\nalpha', {
    sortOutput: 'numeric',
    locale: 'en',
  });
  assert.deepEqual(numeric.union, ['-2', '2.5', '3', '10', '100', 'alpha', 'item']);
});

test('handles empty lists and disjoint lists cleanly', () => {
  const bothEmpty = compareLists('', '');
  assert.deepEqual(bothEmpty.both, []);
  assert.deepEqual(bothEmpty.onlyA, []);
  assert.deepEqual(bothEmpty.onlyB, []);
  assert.deepEqual(bothEmpty.union, []);
  assert.deepEqual(bothEmpty.symmetricDiff, []);
  assert.equal(bothEmpty.jaccardSimilarity, 0);

  const disjoint = compareLists('a\nb', 'c\nd');
  assert.deepEqual(disjoint.both, []);
  assert.deepEqual(disjoint.union, ['a', 'b', 'c', 'd']);
  assert.deepEqual(disjoint.symmetricDiff, ['a', 'b', 'c', 'd']);
  assert.equal(disjoint.jaccardSimilarity, 0);

  const identical = compareLists('a\nb', 'b\na');
  assert.equal(identical.jaccardSimilarity, 1);
  assert.deepEqual(identical.symmetricDiff, []);
});

test('formatOutput joins using newline, comma, or semicolon', () => {
  assert.equal(formatOutput(['a', 'b', 'c'], 'newline'), 'a\nb\nc');
  assert.equal(formatOutput(['a', 'b', 'c'], 'comma'), 'a, b, c');
  assert.equal(formatOutput(['a', 'b', 'c'], 'semicolon'), 'a; b; c');
});

test('RFC-4180 CSV escaping and report generation handle special characters', () => {
  assert.equal(escapeCsvField('plain'), 'plain');
  assert.equal(escapeCsvField('a,b'), '"a,b"');
  assert.equal(escapeCsvField('say "hi"'), '"say ""hi"""');
  assert.equal(escapeCsvField('line1\nline2'), '"line1\nline2"');

  const result = compareLists('Smith, "Jr"\nalpha', 'alpha\nbeta', { delimiter: 'newline' });
  const csv = buildCsvReport(result);
  const lines = csv.split('\r\n');

  assert.equal(lines[0], 'Category,Item');
  assert.ok(lines.includes('only_a,"Smith, ""Jr"""'));
  assert.ok(lines.includes('only_b,beta'));
  assert.ok(lines.includes('both,alpha'));
  assert.ok(lines.includes('union,"Smith, ""Jr"""'));
  assert.ok(lines.includes('union,alpha'));
  assert.ok(lines.includes('union,beta'));
  assert.ok(lines.includes('symmetric_diff,"Smith, ""Jr"""'));
  assert.ok(lines.includes('symmetric_diff,beta'));
});

test('enforces maximum character limit with typed error', () => {
  const oversized = 'a'.repeat(MAX_LIST_CHARS + 1);
  assert.throws(
    () => compareLists(oversized, 'b'),
    (err: unknown) =>
      err instanceof ListComparatorError && err.code === 'CHARS_LIMIT' && err.list === 'A',
  );
  assert.throws(
    () => compareLists('a', oversized),
    (err: unknown) =>
      err instanceof ListComparatorError && err.code === 'CHARS_LIMIT' && err.list === 'B',
  );
});

test('numeric sort reads the grouping and decimal separators of the page locale', () => {
  const sort = (input: string, locale: string) =>
    compareLists(input, '', { sortOutput: 'numeric', locale }).union;

  assert.deepEqual(sort('1,000\n2\n30\nbeta\nalpha', 'en'), ['2', '30', '1,000', 'alpha', 'beta']);
  assert.deepEqual(sort('2,5\n2,25\n1.000\n2.1', 'de'), ['2.1', '2,25', '2,5', '1.000']);
});

test('canonically equivalent Unicode spellings count as one item', () => {
  const composed = 'caf\u00e9';
  const decomposed = 'cafe\u0301';
  for (const caseSensitive of [false, true]) {
    const result = compareLists(`${composed}\n${decomposed}`, decomposed, { caseSensitive });
    assert.deepEqual(result.both, [composed]);
    assert.deepEqual(result.onlyB, []);
    assert.equal(result.duplicatesA, 1);
  }
});

test('numeric sort keeps exponent notation for English and German', () => {
  const en = compareLists('1.5e3\n2.5e-3\n2', '', { sortOutput: 'numeric', locale: 'en' }).union;
  assert.deepEqual(en, ['2.5e-3', '2', '1.5e3']);
  const de = compareLists('1,5e3\n2', '', { sortOutput: 'numeric', locale: 'de' }).union;
  assert.deepEqual(de, ['2', '1,5e3']);
});

test('numeric sort reads space and dot grouping in French and Portuguese', () => {
  for (const locale of ['fr', 'pt-PT']) {
    const result = compareLists('1 000\n2\n1.500\n1,5\n30', '', { sortOutput: 'numeric', locale });
    assert.deepEqual(result.union, ['1,5', '2', '30', '1 000', '1.500'], locale);
  }
});

test('ignoreEmpty drops whitespace-only lines when trimming is off', () => {
  const result = compareLists(' a\n   \n\t\nb', '  ', { trimItems: false, ignoreEmpty: true });
  assert.deepEqual(result.union, [' a', 'b']);
  assert.equal(result.emptyRemovedA, 2);
  assert.equal(result.emptyRemovedB, 1);
});

test('tab keys move between result tabs and wrap at both ends', () => {
  assert.equal(nextTabIndex(0, 'ArrowRight', 5), 1);
  assert.equal(nextTabIndex(4, 'ArrowRight', 5), 0);
  assert.equal(nextTabIndex(0, 'ArrowLeft', 5), 4);
  assert.equal(nextTabIndex(2, 'Home', 5), 0);
  assert.equal(nextTabIndex(2, 'End', 5), 4);
});

test('tab keys are mirrored right-to-left and other keys are ignored', () => {
  assert.equal(nextTabIndex(0, 'ArrowLeft', 5, true), 1);
  assert.equal(nextTabIndex(0, 'ArrowRight', 5, true), 4);
  assert.equal(nextTabIndex(0, 'Tab', 5), null);
  assert.equal(nextTabIndex(0, 'ArrowDown', 5), null);
  assert.equal(nextTabIndex(0, 'ArrowRight', 0), null);
});

test('item limit accepts the maximum and names the list that goes over it', () => {
  const max = Array.from({ length: MAX_LIST_ITEMS }, (_, i) => String(i)).join('\n');
  assert.equal(compareLists(max, '').uniqueCountA, MAX_LIST_ITEMS);
  assert.throws(
    () => compareLists('a', `${max}\nextra`),
    (err: unknown) =>
      err instanceof ListComparatorError && err.code === 'ITEMS_LIMIT' && err.list === 'B',
  );
});
