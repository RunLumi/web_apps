import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildExtractedPdfFilename,
  formatPageRanges,
  isLargePdfFile,
  LARGE_PDF_BYTES,
  parsePageSelection,
  togglePageInSelection,
} from '../src/apps/pdf-page-extractor/pages.ts';

describe('parsePageSelection', () => {
  it('matches worked example: 1, 3-5, 8 on a 10-page PDF', () => {
    const res = parsePageSelection('1, 3-5, 8', 10);
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.deepEqual(res.pages, [1, 3, 4, 5, 8]);
    assert.equal(formatPageRanges(res.pages), '1, 3-5, 8');
    assert.equal(
      buildExtractedPdfFilename('report.pdf', formatPageRanges(res.pages)),
      'report-pages-1-3-5-8.pdf',
    );
  });

  it('supports odd, even, all, *, first, and last keywords', () => {
    const oddRes = parsePageSelection('odd', 7);
    assert.equal(oddRes.ok, true);
    if (oddRes.ok) assert.deepEqual(oddRes.pages, [1, 3, 5, 7]);

    const evenRes = parsePageSelection('EVEN', 7);
    assert.equal(evenRes.ok, true);
    if (evenRes.ok) assert.deepEqual(evenRes.pages, [2, 4, 6]);

    const allRes = parsePageSelection('all', 4);
    assert.equal(allRes.ok, true);
    if (allRes.ok) assert.deepEqual(allRes.pages, [1, 2, 3, 4]);

    const starRes = parsePageSelection('*', 3);
    assert.equal(starRes.ok, true);
    if (starRes.ok) assert.deepEqual(starRes.pages, [1, 2, 3]);

    const edgesRes = parsePageSelection('first, last', 12);
    assert.equal(edgesRes.ok, true);
    if (edgesRes.ok) assert.deepEqual(edgesRes.pages, [1, 12]);
  });

  it('handles whitespace tolerance, semicolons, and en/em dashes', () => {
    const res = parsePageSelection('  1 ; 3 – 4 , 7—8  ', 10);
    assert.equal(res.ok, true);
    if (res.ok) assert.deepEqual(res.pages, [1, 3, 4, 7, 8]);
  });

  it('preserves typed order and reversed ranges by default', () => {
    const res = parsePageSelection('8, 5-3, 1', 10, { preserveOrder: true });
    assert.equal(res.ok, true);
    if (res.ok) assert.deepEqual(res.pages, [8, 5, 4, 3, 1]);
  });

  it('sorts ascending when preserveOrder is false', () => {
    const res = parsePageSelection('8, 5-3, 1', 10, { preserveOrder: false });
    assert.equal(res.ok, true);
    if (res.ok) assert.deepEqual(res.pages, [1, 3, 4, 5, 8]);
  });

  it('deduplicates by default and keeps duplicates when deduplicate is false', () => {
    const deduped = parsePageSelection('2, 1-3, 2, 3', 5);
    assert.equal(deduped.ok, true);
    if (deduped.ok) assert.deepEqual(deduped.pages, [2, 1, 3]);

    const kept = parsePageSelection('2, 1-3, 2', 5, { deduplicate: false, preserveOrder: true });
    assert.equal(kept.ok, true);
    if (kept.ok) assert.deepEqual(kept.pages, [2, 1, 2, 3, 2]);
  });

  it('rejects empty input and invalid totalPages', () => {
    const empty = parsePageSelection('   ', 10);
    assert.equal(empty.ok, false);
    if (!empty.ok) assert.equal(empty.error.code, 'empty');

    for (const total of [0, -2, 2.5, Number.NaN]) {
      const badTotal = parsePageSelection('1', total);
      assert.equal(badTotal.ok, false);
      if (!badTotal.ok) assert.equal(badTotal.error.code, 'invalidTotal');
    }
  });

  it('rejects 0, negative numbers, and out-of-range pages', () => {
    const zero = parsePageSelection('0', 10);
    assert.equal(zero.ok, false);
    if (!zero.ok) {
      assert.equal(zero.error.code, 'outOfRange');
      assert.equal(zero.error.page, 0);
    }

    const neg = parsePageSelection('-1', 10);
    assert.equal(neg.ok, false);
    if (!neg.ok) assert.equal(neg.error.code, 'invalidSyntax');

    const over = parsePageSelection('1, 11', 10);
    assert.equal(over.ok, false);
    if (!over.ok) {
      assert.equal(over.error.code, 'outOfRange');
      assert.equal(over.error.page, 11);
    }

    const rangeOver = parsePageSelection('2-12', 10);
    assert.equal(rangeOver.ok, false);
    if (!rangeOver.ok) {
      assert.equal(rangeOver.error.code, 'outOfRange');
      assert.equal(rangeOver.error.page, 12);
    }
  });

  it('rejects malformed syntax and empty keyword results', () => {
    for (const bad of ['1-', '-5', 'abc', '1,,3', '1, ', '1.5', '1-2-3', '1 2']) {
      const res = parsePageSelection(bad, 10);
      assert.equal(res.ok, false, `Expected "${bad}" to fail`);
      if (!res.ok) assert.equal(res.error.code, 'invalidSyntax');
    }

    const emptyEven = parsePageSelection('even', 1);
    assert.equal(emptyEven.ok, false);
    if (!emptyEven.ok) assert.equal(emptyEven.error.code, 'emptySelection');
  });
});

describe('formatPageRanges', () => {
  it('formats consecutive runs cleanly', () => {
    assert.equal(formatPageRanges([1, 2, 3, 5, 8, 9]), '1-3, 5, 8-9');
    assert.equal(formatPageRanges([4]), '4');
    assert.equal(formatPageRanges([]), '');
    assert.equal(formatPageRanges([5, 1, 2, 3]), '5, 1-3');
  });
});

describe('togglePageInSelection', () => {
  it('adds and removes pages while honoring preserveOrder', () => {
    assert.deepEqual(togglePageInSelection([5, 1], 3, 10, { preserveOrder: true }), [5, 1, 3]);
    assert.deepEqual(togglePageInSelection([5, 1], 3, 10, { preserveOrder: false }), [1, 3, 5]);
    assert.deepEqual(togglePageInSelection([5, 1, 3], 1, 10, { preserveOrder: true }), [5, 3]);
    assert.deepEqual(togglePageInSelection([1, 2], 99, 10), [1, 2]);
  });
});

describe('buildExtractedPdfFilename', () => {
  it('sanitizes filenames and range labels', () => {
    assert.equal(buildExtractedPdfFilename('report.pdf', '1-3, 5'), 'report-pages-1-3-5.pdf');
    assert.equal(
      buildExtractedPdfFilename('Q4 Annual Report.PDF', '2–4, 9'),
      'Q4-Annual-Report-pages-2-4-9.pdf',
    );
    assert.equal(buildExtractedPdfFilename('C:\\docs\\deck.pdf', '1'), 'deck-pages-1.pdf');
    assert.equal(buildExtractedPdfFilename('.pdf', '1-2'), 'document-pages-1-2.pdf');
    assert.equal(buildExtractedPdfFilename('report.pdf', ''), 'report-extracted.pdf');
  });
});

describe('isLargePdfFile', () => {
  it('warns only above 50 MB', () => {
    assert.equal(isLargePdfFile(LARGE_PDF_BYTES), false);
    assert.equal(isLargePdfFile(LARGE_PDF_BYTES + 1), true);
  });
});
