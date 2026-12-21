import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildDefaultOutputFilename,
  buildDeletePlan,
  buildPartitionSegments,
  DEFAULT_DEMO_FILENAME,
  formatDeleteRanges,
  formatDeleteSummaryText,
  invertSelection,
  isLargePdfFile,
  LARGE_PDF_THRESHOLD_BYTES,
  normalizeSelection,
  parseDeleteRanges,
  SAMPLE_DEMO_PAGE_COUNT,
  SAMPLE_DEMO_PAGES,
  sanitizeOutputFilename,
  selectBlankHintPages,
  selectEvenPages,
  selectFirstPage,
  selectLastPage,
  selectOddPages,
  togglePageSelection,
} from '../src/apps/pdf-page-deleter/pageDelete.ts';

test('worked example: 2, 4-6, 9-end on 10 pages matches exact documented result', () => {
  const parsed = parseDeleteRanges('2, 4-6, 9-end', 10);
  assert.equal(parsed.ok, true);
  assert.deepEqual(parsed.pages, [2, 4, 5, 6, 9, 10]);

  const plan = buildDeletePlan(parsed.pages, 10);
  assert.deepEqual(plan.deletedPages, [2, 4, 5, 6, 9, 10]);
  assert.deepEqual(plan.keptPages, [1, 3, 7, 8]);
  assert.equal(plan.stats.totalPages, 10);
  assert.equal(plan.stats.deletedCount, 6);
  assert.equal(plan.stats.keptCount, 4);
  assert.equal(plan.stats.removedFraction, 0.6);
  assert.equal(plan.stats.wouldRemoveAll, false);

  const keptPairs = plan.mapping
    .filter((entry) => entry.status === 'kept')
    .map((entry) => [entry.originalPage, entry.newPage]);
  assert.deepEqual(keptPairs, [
    [1, 1],
    [3, 2],
    [7, 3],
    [8, 4],
  ]);

  assert.equal(
    buildDefaultOutputFilename(DEFAULT_DEMO_FILENAME),
    'lumi-demo-10-pages-pages-removed.pdf',
  );
});

test('parseDeleteRanges: tolerant syntax, keywords, deduplication, and empty input', () => {
  assert.deepEqual(parseDeleteRanges('', 10), { ok: true, pages: [] });
  assert.deepEqual(parseDeleteRanges('   ', 10), { ok: true, pages: [] });

  assert.deepEqual(parseDeleteRanges('first, 3 – 5; 8 — last,', 10), {
    ok: true,
    pages: [1, 3, 4, 5, 8, 9, 10],
  });

  assert.deepEqual(parseDeleteRanges('9, 2-4, 3, 4-5, END', 10), {
    ok: true,
    pages: [2, 3, 4, 5, 9, 10],
  });

  assert.deepEqual(parseDeleteRanges('first-first', 5), { ok: true, pages: [1] });
  assert.deepEqual(parseDeleteRanges('LAST', 1), { ok: true, pages: [1] });
});

test('parseDeleteRanges: exact error feedback for invalid, reversed, and out-of-range inputs', () => {
  const invalidAlpha = parseDeleteRanges('2, abc', 10);
  assert.equal(invalidAlpha.ok, false);
  if (!invalidAlpha.ok) {
    assert.equal(invalidAlpha.error.code, 'invalidSyntax');
    assert.equal(invalidAlpha.error.token, 'abc');
  }

  const trailingDash = parseDeleteRanges('2-', 10);
  assert.equal(trailingDash.ok, false);
  if (!trailingDash.ok) {
    assert.equal(trailingDash.error.code, 'invalidSyntax');
    assert.equal(trailingDash.error.token, '2-');
  }

  const leadingDash = parseDeleteRanges('-4', 10);
  assert.equal(leadingDash.ok, false);
  if (!leadingDash.ok) {
    assert.equal(leadingDash.error.code, 'invalidSyntax');
    assert.equal(leadingDash.error.token, '-4');
  }

  const multiDash = parseDeleteRanges('2-4-6', 10);
  assert.equal(multiDash.ok, false);
  if (!multiDash.ok) {
    assert.equal(multiDash.error.code, 'invalidSyntax');
    assert.equal(multiDash.error.token, '2-4-6');
  }

  const reversed = parseDeleteRanges('6-4', 10);
  assert.equal(reversed.ok, false);
  if (!reversed.ok) {
    assert.equal(reversed.error.code, 'reversedRange');
    assert.equal(reversed.error.token, '6-4');
    assert.equal(reversed.error.start, 6);
    assert.equal(reversed.error.end, 4);
  }

  const tooHigh = parseDeleteRanges('1, 11', 10);
  assert.equal(tooHigh.ok, false);
  if (!tooHigh.ok) {
    assert.equal(tooHigh.error.code, 'outOfRange');
    assert.equal(tooHigh.error.page, 11);
    assert.equal(tooHigh.error.totalPages, 10);
  }

  const zeroPage = parseDeleteRanges('0', 10);
  assert.equal(zeroPage.ok, false);
  if (!zeroPage.ok) {
    assert.equal(zeroPage.error.code, 'outOfRange');
    assert.equal(zeroPage.error.page, 0);
  }

  const zeroTotal = parseDeleteRanges('1', 0);
  assert.equal(zeroTotal.ok, false);
  if (!zeroTotal.ok) {
    assert.equal(zeroTotal.error.code, 'outOfRange');
  }
});

test('formatDeleteRanges: compacts consecutive runs cleanly and round-trips', () => {
  assert.equal(formatDeleteRanges([], 10), '');
  assert.equal(formatDeleteRanges([2, 4, 5, 6, 9, 10], 10), '2, 4-6, 9-10');
  assert.equal(formatDeleteRanges([10, 1, 2, 1, 99, -3], 10), '1-2, 10');

  const roundTrip = parseDeleteRanges(formatDeleteRanges([1, 3, 4, 5, 8], 10), 10);
  assert.deepEqual(roundTrip, { ok: true, pages: [1, 3, 4, 5, 8] });
});

test('quick selection helpers behave deterministically across edge cases', () => {
  assert.deepEqual(selectOddPages(10), [1, 3, 5, 7, 9]);
  assert.deepEqual(selectEvenPages(10), [2, 4, 6, 8, 10]);
  assert.deepEqual(selectEvenPages(1), []);
  assert.deepEqual(selectFirstPage(10), [1]);
  assert.deepEqual(selectLastPage(10), [10]);
  assert.deepEqual(selectFirstPage(0), []);
  assert.deepEqual(selectLastPage(0), []);

  assert.equal(SAMPLE_DEMO_PAGES.length, SAMPLE_DEMO_PAGE_COUNT);
  assert.deepEqual(selectBlankHintPages(SAMPLE_DEMO_PAGES), [7]);

  assert.deepEqual(invertSelection([2, 4, 5, 6, 9, 10], 10), [1, 3, 7, 8]);
  assert.deepEqual(togglePageSelection([2, 4], 4, 10), [2]);
  assert.deepEqual(togglePageSelection([2, 4], 7, 10), [2, 4, 7]);
  assert.deepEqual(togglePageSelection([2, 4], 99, 10), [2, 4]);
  assert.deepEqual(normalizeSelection([5, 5, 2, 0, 12, 3.5], 10), [2, 5]);
});

test('buildDeletePlan flags wouldRemoveAll when deleting every page and handles zero total', () => {
  const allDeleted = buildDeletePlan([1, 2, 3], 3);
  assert.equal(allDeleted.stats.wouldRemoveAll, true);
  assert.equal(allDeleted.stats.keptCount, 0);
  assert.equal(allDeleted.stats.deletedCount, 3);
  assert.equal(allDeleted.stats.removedFraction, 1);
  assert.deepEqual(allDeleted.keptPages, []);

  const zeroTotal = buildDeletePlan([1], 0);
  assert.equal(zeroTotal.stats.wouldRemoveAll, false);
  assert.equal(zeroTotal.stats.removedFraction, 0);
  assert.deepEqual(zeroTotal.mapping, []);
});

test('buildPartitionSegments compresses consecutive kept and deleted runs', () => {
  assert.deepEqual(buildPartitionSegments([], 0), []);
  assert.deepEqual(buildPartitionSegments([2, 4, 5, 6, 9, 10], 10), [
    { start: 1, end: 1, count: 1, status: 'kept' },
    { start: 2, end: 2, count: 1, status: 'deleted' },
    { start: 3, end: 3, count: 1, status: 'kept' },
    { start: 4, end: 6, count: 3, status: 'deleted' },
    { start: 7, end: 8, count: 2, status: 'kept' },
    { start: 9, end: 10, count: 2, status: 'deleted' },
  ]);
});

test('filename sanitization, summary formatter, and large-file threshold', () => {
  assert.equal(buildDefaultOutputFilename('report.PDF'), 'report-pages-removed.pdf');
  assert.equal(buildDefaultOutputFilename('   '), 'document-pages-removed.pdf');
  assert.equal(sanitizeOutputFilename('clean:draft/v2'), 'clean-draft-v2.pdf');
  assert.equal(sanitizeOutputFilename('final.pdf'), 'final.pdf');
  assert.equal(sanitizeOutputFilename('   ', 'notes.pdf'), 'notes-pages-removed.pdf');

  assert.equal(isLargePdfFile(LARGE_PDF_THRESHOLD_BYTES - 1), false);
  assert.equal(isLargePdfFile(LARGE_PDF_THRESHOLD_BYTES), true);

  const plan = buildDeletePlan([2, 4, 5, 6, 9, 10], 10);
  const summary = formatDeleteSummaryText(
    'lumi-demo-10-pages.pdf',
    'lumi-demo-10-pages-pages-removed.pdf',
    plan,
  );
  assert.match(summary, /Delete: 2, 4-6, 9-10 \(6\/10, 60%\)/);
  assert.match(summary, /Keep: 1, 3, 7-8 \(4 pages\)/);
  assert.match(summary, /Mapping: 1->1, 3->2, 7->3, 8->4/);
});
