import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyBulkRotation,
  buildRotatedPdfFilename,
  computeRotationSummary,
  createInitialDeltas,
  formatSignedDelta,
  getEffectiveAngle,
  isLargePdfFile,
  LARGE_PDF_BYTES,
  normalizeRotation,
  parseTargetPages,
  resetAllDeltas,
  resetPageDelta,
  rotatePageDelta,
} from '../src/apps/pdf-rotator/rotate.ts';

test('normalizeRotation wraps negative, zero, and multi-turn angles to {0, 90, 180, 270}', () => {
  assert.equal(normalizeRotation(0), 0);
  assert.equal(normalizeRotation(90), 90);
  assert.equal(normalizeRotation(180), 180);
  assert.equal(normalizeRotation(270), 270);
  assert.equal(normalizeRotation(360), 0);
  assert.equal(normalizeRotation(450), 90);
  assert.equal(normalizeRotation(-90), 270);
  assert.equal(normalizeRotation(-180), 180);
  assert.equal(normalizeRotation(-270), 90);
  assert.equal(normalizeRotation(-450), 270);
  assert.equal(normalizeRotation(Number.NaN), 0);
  assert.equal(normalizeRotation(Number.POSITIVE_INFINITY), 0);
});

test('isLargePdfFile flags files strictly above 50 MB', () => {
  assert.equal(isLargePdfFile(0), false);
  assert.equal(isLargePdfFile(LARGE_PDF_BYTES), false);
  assert.equal(isLargePdfFile(LARGE_PDF_BYTES + 1), true);
});

test('parseTargetPages resolves all, odd, even, and range expressions', () => {
  const all = parseTargetPages('all', 5);
  if (!all.ok) assert.fail(all.error.code);
  assert.deepEqual(all.pages, [1, 2, 3, 4, 5]);

  const odd = parseTargetPages('odd', 5);
  if (!odd.ok) assert.fail(odd.error.code);
  assert.deepEqual(odd.pages, [1, 3, 5]);

  const even = parseTargetPages('even', 5);
  if (!even.ok) assert.fail(even.error.code);
  assert.deepEqual(even.pages, [2, 4]);

  const range = parseTargetPages('range', 10, '1, 3-5; 8, 5-3, 1');
  if (!range.ok) assert.fail(range.error.code);
  assert.deepEqual(range.pages, [1, 3, 4, 5, 8]);

  const keywords = parseTargetPages('range', 6, 'first, last, even');
  if (!keywords.ok) assert.fail(keywords.error.code);
  assert.deepEqual(keywords.pages, [1, 2, 4, 6]);
});

test('parseTargetPages returns clear errors for invalid ranges and empty selections', () => {
  const empty = parseTargetPages('range', 5, '   ');
  assert.equal(empty.ok, false);
  if (!empty.ok) assert.equal(empty.error.code, 'empty');

  const syntax = parseTargetPages('range', 5, '1, abc');
  assert.equal(syntax.ok, false);
  if (!syntax.ok) {
    assert.equal(syntax.error.code, 'invalidSyntax');
    assert.equal(syntax.error.token, 'abc');
  }

  const outLow = parseTargetPages('range', 5, '0');
  assert.equal(outLow.ok, false);
  if (!outLow.ok) assert.equal(outLow.error.code, 'outOfRange');

  const outHigh = parseTargetPages('range', 5, '2-7');
  assert.equal(outHigh.ok, false);
  if (!outHigh.ok) {
    assert.equal(outHigh.error.code, 'outOfRange');
    assert.equal(outHigh.error.page, 7);
  }

  const noEven = parseTargetPages('even', 1);
  assert.equal(noEven.ok, false);
  if (!noEven.ok) assert.equal(noEven.error.code, 'emptySelection');

  const badTotal = parseTargetPages('all', 0);
  assert.equal(badTotal.ok, false);
  if (!badTotal.ok) assert.equal(badTotal.error.code, 'invalidTotalPages');
});

test('per-page deltas rotate immutably, wrap mod 360, and reset cleanly', () => {
  const initial = createInitialDeltas(3);
  assert.deepEqual(initial, [0, 0, 0]);

  const afterLeft = rotatePageDelta(initial, 1, -90);
  assert.deepEqual(initial, [0, 0, 0]);
  assert.deepEqual(afterLeft, [270, 0, 0]);

  const afterWrap = rotatePageDelta(afterLeft, 1, 90);
  assert.deepEqual(afterWrap, [0, 0, 0]);

  const after180 = rotatePageDelta(afterLeft, 2, 180);
  assert.deepEqual(after180, [270, 180, 0]);

  const afterResetOne = resetPageDelta(after180, 1);
  assert.deepEqual(afterResetOne, [0, 180, 0]);

  const afterResetAll = resetAllDeltas(afterResetOne.length);
  assert.deepEqual(afterResetAll, [0, 0, 0]);

  const untouched = rotatePageDelta(afterResetOne, 99, 90);
  assert.deepEqual(untouched, [0, 180, 0]);
});

test('applyBulkRotation applies deltas to target sets and propagates range errors', () => {
  const base = createInitialDeltas(5);

  const oddRes = applyBulkRotation(base, 'odd', 90);
  if (!oddRes.ok) assert.fail(oddRes.error.code);
  assert.deepEqual(oddRes.deltas, [90, 0, 90, 0, 90]);

  const allRes = applyBulkRotation(oddRes.deltas, 'all', 90);
  if (!allRes.ok) assert.fail(allRes.error.code);
  assert.deepEqual(allRes.deltas, [180, 90, 180, 90, 180]);

  const rangeRes = applyBulkRotation(allRes.deltas, 'range', -90, '2, 4-5');
  if (!rangeRes.ok) assert.fail(rangeRes.error.code);
  assert.deepEqual(rangeRes.deltas, [180, 0, 180, 0, 90]);

  const badRes = applyBulkRotation(base, 'range', 90, '1-99');
  assert.equal(badRes.ok, false);
  if (!badRes.ok) assert.equal(badRes.error.code, 'outOfRange');
});

test('worked example: scan-notes.pdf (4 pages) even +90° CW and page 1 +180°', () => {
  const existing = [0, 0, 0, 0];
  let deltas = createInitialDeltas(4);

  const evenRes = applyBulkRotation(deltas, 'even', 90);
  if (!evenRes.ok) assert.fail(evenRes.error.code);
  deltas = evenRes.deltas;

  deltas = rotatePageDelta(deltas, 1, 180);

  const summary = computeRotationSummary(existing, deltas);
  assert.equal(summary.totalPages, 4);
  assert.equal(summary.modifiedCount, 3);
  assert.deepEqual(summary.changedPages, [1, 2, 4]);
  assert.deepEqual(summary.effectiveAngles, [180, 90, 0, 90]);
  assert.equal(buildRotatedPdfFilename('scan-notes.pdf'), 'scan-notes-rotated.pdf');
});

test('getEffectiveAngle combines existing PDF page rotation with delta mod 360', () => {
  assert.equal(getEffectiveAngle(90, 90), 180);
  assert.equal(getEffectiveAngle(270, 90), 0);
  assert.equal(getEffectiveAngle(90, -90), 0);
  assert.equal(getEffectiveAngle(180, 270), 90);
});

test('formatSignedDelta displays 270° as -90° and others with + prefix', () => {
  assert.equal(formatSignedDelta(0), '0°');
  assert.equal(formatSignedDelta(90), '+90°');
  assert.equal(formatSignedDelta(180), '+180°');
  assert.equal(formatSignedDelta(270), '-90°');
  assert.equal(formatSignedDelta(-90), '-90°');
});

test('buildRotatedPdfFilename produces safe output names', () => {
  assert.equal(buildRotatedPdfFilename('report.pdf'), 'report-rotated.pdf');
  assert.equal(buildRotatedPdfFilename('C:\\docs\\Q4 Report.PDF'), 'Q4 Report-rotated.pdf');
  assert.equal(buildRotatedPdfFilename('draft:v1*.pdf'), 'draft-v1--rotated.pdf');
  assert.equal(buildRotatedPdfFilename('.pdf'), 'document-rotated.pdf');
  assert.equal(buildRotatedPdfFilename(''), 'document-rotated.pdf');
});

test('a PDF above 10,000 pages keeps one delta per page so it can still be saved', () => {
  const deltas = createInitialDeltas(10_001);
  assert.equal(deltas.length, 10_001);
  const result = applyBulkRotation(deltas, 'range', 90, 'last');
  if (!result.ok) assert.fail(result.error.code);
  assert.deepEqual(computeRotationSummary([], result.deltas).changedPages, [10_001]);
});

test('parseTargetPages accepts full-width digits, commas and range marks from CJK keyboards', () => {
  for (const input of ['１，３－５', '1、3〜5', '1；3～5', '1, 3~5', '1, 3−5']) {
    const result = parseTargetPages('range', 8, input);
    if (!result.ok) assert.fail(`${input}: ${result.error.code}`);
    assert.deepEqual(result.pages, [1, 3, 4, 5], input);
  }
  for (const input of ['1²', '①']) {
    assert.equal(parseTargetPages('range', 20, input).ok, false, input);
  }
});
