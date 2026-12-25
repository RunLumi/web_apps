import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  buildExtractedPdfFilename,
  formatPageRanges,
  formatRangeError,
  parsePageSelection,
} from '../src/apps/pdf-page-extractor/pages.ts';

const en = JSON.parse(
  readFileSync(new URL('../src/apps/pdf-page-extractor/locales/en.json', import.meta.url), 'utf8'),
);

const pagesFor = (input: string, total = 10): number[] => {
  const res = parsePageSelection(input, total);
  assert.ok(res.ok, `Expected "${input}" to parse`);
  return res.pages;
};

const messageFor = (input: string, total = 10): string => {
  const res = parsePageSelection(input, total);
  assert.ok(!res.ok, `Expected "${input}" to fail`);
  return formatRangeError(res.error, en.ui, total);
};

describe('CJK input method characters', () => {
  it('accepts full-width digits, commas, semicolons and dashes', () => {
    assert.deepEqual(pagesFor('１，３－５；８'), [1, 3, 4, 5, 8]);
    assert.deepEqual(pagesFor('1、3〜5、8'), [1, 3, 4, 5, 8]);
    assert.deepEqual(pagesFor('3～5'), [3, 4, 5]);
    assert.deepEqual(pagesFor('5ー3'), [5, 4, 3]);
    assert.deepEqual(pagesFor('1−2'), [1, 2]);
    assert.deepEqual(pagesFor('ａｌｌ', 3), [1, 2, 3]);
  });

  it('still range-checks and syntax-checks the folded input', () => {
    assert.equal(messageFor('１１'), 'Page 11 is out of range. Enter values from 1 to 10.');
    const res = parsePageSelection('1、、3', 10);
    assert.ok(!res.ok);
    assert.equal(res.error.code, 'invalidSyntax');
  });
});

describe('formatRangeError', () => {
  it('names a stray separator instead of quoting an empty token', () => {
    for (const input of ['1,,3', '1, ', ',1', '2;']) {
      assert.equal(messageFor(input), en.ui.errorRangeStraySeparator, input);
    }
  });

  it('keeps the other messages', () => {
    assert.match(messageFor('abc'), /near "abc"/);
    assert.equal(messageFor('  '), en.ui.errorRangeEmpty);
    assert.equal(messageFor('even', 1), en.ui.errorRangeNoPages);
    assert.match(messageFor('all', 10_001), /limit of 10000 /);
  });
});

describe('long output filenames', () => {
  it('never cuts inside a page number and marks a shortened list', () => {
    const label = formatPageRanges(pagesFor('odd', 100));
    const name = buildExtractedPdfFilename('report.pdf', label);
    assert.ok(name.endsWith('-etc.pdf'), name);
    const kept = name.slice('report-pages-'.length, -'-etc.pdf'.length);
    assert.ok(kept.length <= 48);
    assert.ok(label.replaceAll(', ', '-').startsWith(`${kept}-`), name);
  });

  it('keeps a list of exactly 48 characters whole', () => {
    // 15 two-digit pages (44 characters) plus "-100" is exactly 48.
    const parts = Array.from({ length: 15 }, (_, i) => String(10 + i * 2));
    parts.push('100');
    assert.equal(buildExtractedPdfFilename('r.pdf', parts.join(', ')), `r-pages-${parts.join('-')}.pdf`);
  });
});
