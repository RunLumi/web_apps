import assert from 'node:assert/strict';
import test from 'node:test';
import {
  A4_HEIGHT_PT,
  A4_WIDTH_PT,
  buildCroppedFilename,
  buildDocumentCropPreview,
  computePageCrop,
  convertMargins,
  formatCropSummaryText,
  fromPoints,
  getPresetMargins,
  isLargePdfFile,
  LARGE_FILE_BYTES,
  MIN_CROP_SIZE_PT,
  parsePageRange,
  PT_PER_IN,
  PT_PER_MM,
  resolveMarginsForPage,
  resolveTargetPages,
  roundForUnit,
  sanitizeFilenameStem,
  toPoints,
  type PageBox,
} from '../src/apps/pdf-margin-cropper/crop.ts';

const A4_BOX: PageBox = { x: 0, y: 0, width: A4_WIDTH_PT, height: A4_HEIGHT_PT };

test('unit conversions between pt, mm, in, and pct are accurate', () => {
  assert.equal(toPoints(1, 'in', A4_WIDTH_PT), PT_PER_IN);
  assert.ok(Math.abs(toPoints(25.4, 'mm', A4_WIDTH_PT) - PT_PER_IN) < 1e-6);
  assert.ok(Math.abs(toPoints(10, 'pct', 600) - 60) < 1e-6);

  assert.ok(Math.abs(fromPoints(72, 'in', A4_WIDTH_PT) - 1) < 1e-6);
  assert.ok(Math.abs(fromPoints(72, 'mm', A4_WIDTH_PT) - 25.4) < 1e-6);
  assert.ok(Math.abs(fromPoints(60, 'pct', 600) - 10) < 1e-6);
  assert.equal(fromPoints(50, 'pct', 0), 0);

  const inMargins = convertMargins(
    { top: 72, right: 36, bottom: 18, left: 0 },
    'pt',
    'in',
    A4_WIDTH_PT,
    A4_HEIGHT_PT,
  );
  assert.deepEqual(inMargins, { top: 1, right: 0.5, bottom: 0.25, left: 0 });

  const backToMm = convertMargins(inMargins, 'in', 'mm', A4_WIDTH_PT, A4_HEIGHT_PT);
  assert.deepEqual(backToMm, { top: 25.4, right: 12.7, bottom: 6.4, left: 0 });

  assert.ok(Math.abs(PT_PER_MM * 25.4 - 72) < 1e-9);
});

test('worked example: A4 uniform 0.5 in (36 pt) trim matches published locale numbers', () => {
  const preset = getPresetMargins('uniformHalfIn', 'pt', A4_WIDTH_PT, A4_HEIGHT_PT);
  assert.equal(preset.mirrorOddEven, false);
  assert.deepEqual(preset.margins, { top: 36, right: 36, bottom: 36, left: 36 });

  const comp = computePageCrop(A4_BOX, preset.margins, 'pt', 1, false);
  assert.equal(comp.clamped, false);
  assert.equal(comp.isEffective, true);
  assert.equal(comp.mirrored, false);

  assert.equal(comp.cropped.x, 36);
  assert.equal(comp.cropped.y, 36);
  assert.ok(Math.abs(comp.cropped.width - 523.28) < 1e-6);
  assert.ok(Math.abs(comp.cropped.height - 769.89) < 1e-6);

  assert.equal(roundForUnit(comp.cropped.width, 'pt'), 523.3);
  assert.equal(roundForUnit(comp.cropped.height, 'pt'), 769.9);
  assert.equal(roundForUnit(fromPoints(comp.cropped.width, 'mm', 1), 'mm'), 184.6);
  assert.equal(roundForUnit(fromPoints(comp.cropped.height, 'mm', 1), 'mm'), 271.6);

  const pct = (comp.areaSavedFraction * 100).toFixed(1);
  assert.equal(pct, '19.6');
  assert.equal(Math.round(comp.areaSavedFraction * 100), 20);
});

test('mirror odd/even swaps Left and Right only on even pages', () => {
  const bookPreset = getPresetMargins('bookGutter', 'pt', A4_WIDTH_PT, A4_HEIGHT_PT);
  assert.equal(bookPreset.mirrorOddEven, true);
  assert.equal(bookPreset.margins.left, 64);
  assert.equal(bookPreset.margins.right, 28);

  const odd = resolveMarginsForPage(bookPreset.margins, 1, true);
  assert.equal(odd.mirrored, false);
  assert.equal(odd.trimPt.left, 64);
  assert.equal(odd.trimPt.right, 28);

  const even = resolveMarginsForPage(bookPreset.margins, 2, true);
  assert.equal(even.mirrored, true);
  assert.equal(even.trimPt.left, 28);
  assert.equal(even.trimPt.right, 64);
  assert.equal(even.trimPt.top, bookPreset.margins.top);
  assert.equal(even.trimPt.bottom, bookPreset.margins.bottom);

  const evenCrop = computePageCrop(A4_BOX, bookPreset.margins, 'pt', 2, true);
  assert.equal(evenCrop.cropped.x, 28);
  assert.ok(Math.abs(evenCrop.cropped.width - (A4_WIDTH_PT - 92)) < 1e-6);
});

test('clamping enforces positive minimum dimensions and sanitizes invalid margin inputs', () => {
  const extreme = computePageCrop(
    A4_BOX,
    { top: 1000, right: 900, bottom: 1000, left: 300 },
    'pt',
    1,
    false,
  );
  assert.equal(extreme.clamped, true);
  assert.ok(extreme.cropped.width >= MIN_CROP_SIZE_PT - 1e-6);
  assert.ok(extreme.cropped.height >= MIN_CROP_SIZE_PT - 1e-6);
  // Ratio of left:right (300:900 = 1:3) preserved proportionally
  assert.ok(Math.abs(extreme.trimPt.right / extreme.trimPt.left - 3) < 1e-5);

  const tinyPage: PageBox = { x: 10, y: 20, width: 12, height: 10 };
  const tinyCrop = computePageCrop(tinyPage, { top: 5, right: 5, bottom: 5, left: 5 }, 'pt', 1, false);
  assert.equal(tinyCrop.clamped, true);
  assert.equal(tinyCrop.cropped.width, 12);
  assert.equal(tinyCrop.cropped.height, 10);
  assert.equal(tinyCrop.cropped.x, 10);
  assert.equal(tinyCrop.cropped.y, 20);

  const badNums = computePageCrop(
    A4_BOX,
    { top: Number.NaN, right: -20, bottom: Number.POSITIVE_INFINITY, left: -1 },
    'pt',
    1,
    false,
  );
  assert.equal(badNums.clamped, false);
  assert.equal(badNums.isEffective, false);
  assert.equal(badNums.areaSavedFraction, 0);
});

test('percentage unit applies trims independently to width and height axes', () => {
  const comp = computePageCrop(
    { x: 0, y: 0, width: 500, height: 800 },
    { top: 10, right: 10, bottom: 10, left: 10 },
    'pct',
    1,
    false,
  );
  assert.equal(comp.trimPt.top, 80);
  assert.equal(comp.trimPt.bottom, 80);
  assert.equal(comp.trimPt.left, 50);
  assert.equal(comp.trimPt.right, 50);
  assert.equal(comp.cropped.width, 400);
  assert.equal(comp.cropped.height, 640);
  assert.ok(Math.abs(comp.areaSavedFraction - 0.36) < 1e-6);
});

test('parsePageRange handles valid expressions, keywords, duplicates, and errors', () => {
  const r1 = parsePageRange('1-2, 4, 4, 6-end', 8);
  assert.deepEqual(r1, { ok: true, pages: [1, 2, 4, 6, 7, 8] });

  const r2 = parsePageRange('odd', 6);
  assert.deepEqual(r2, { ok: true, pages: [1, 3, 5] });

  const r3 = parsePageRange('even', 6);
  assert.deepEqual(r3, { ok: true, pages: [2, 4, 6] });

  const r4 = parsePageRange('4-2, first, last', 5);
  assert.deepEqual(r4, { ok: true, pages: [1, 2, 3, 4, 5] });

  const empty = parsePageRange('   ', 5);
  assert.equal(empty.ok, false);
  if (!empty.ok) assert.equal(empty.error.code, 'emptyRange');

  const syntax = parsePageRange('1-2, foo', 5);
  assert.equal(syntax.ok, false);
  if (!syntax.ok) {
    assert.equal(syntax.error.code, 'invalidSyntax');
    assert.equal(syntax.error.token, 'foo');
  }

  const oor = parsePageRange('1-9', 5);
  assert.equal(oor.ok, false);
  if (!oor.ok) {
    assert.equal(oor.error.code, 'outOfRange');
    assert.equal(oor.error.page, 9);
  }
});

test('resolveTargetPages supports all scope modes including single-page edge case', () => {
  assert.deepEqual(resolveTargetPages('all', 4, 1, ''), { ok: true, pages: [1, 2, 3, 4] });
  assert.deepEqual(resolveTargetPages('odd', 4, 1, ''), { ok: true, pages: [1, 3] });
  assert.deepEqual(resolveTargetPages('even', 4, 1, ''), { ok: true, pages: [2, 4] });
  assert.deepEqual(resolveTargetPages('single', 4, 3, ''), { ok: true, pages: [3] });
  assert.deepEqual(resolveTargetPages('custom', 4, 1, '1, 3-4'), { ok: true, pages: [1, 3, 4] });

  const singlePdfEven = resolveTargetPages('even', 1, 1, '');
  assert.equal(singlePdfEven.ok, false);
  if (!singlePdfEven.ok) assert.equal(singlePdfEven.error.code, 'outOfRange');

  const singleOor = resolveTargetPages('single', 3, 5, '');
  assert.equal(singleOor.ok, false);
  if (!singleOor.ok) assert.equal(singleOor.error.code, 'outOfRange');
});

test('buildDocumentCropPreview computes per-page summaries and aggregate stats', () => {
  const pages: PageBox[] = [A4_BOX, A4_BOX, A4_BOX, A4_BOX];
  const preset = getPresetMargins('bookGutter', 'pt', A4_WIDTH_PT, A4_HEIGHT_PT);
  const { summaries, stats } = buildDocumentCropPreview(
    pages,
    preset.margins,
    'pt',
    preset.mirrorOddEven,
    new Set([1, 2]),
  );

  assert.equal(summaries.length, 4);
  assert.equal(stats.affectedCount, 2);
  assert.equal(stats.totalPages, 4);
  assert.equal(stats.clampedCount, 0);

  assert.equal(summaries[0].inScope, true);
  assert.equal(summaries[0].mirrored, false);
  assert.equal(summaries[1].inScope, true);
  assert.equal(summaries[1].mirrored, true);
  assert.equal(summaries[2].inScope, false);
  assert.equal(summaries[2].areaSavedFraction, 0);

  assert.ok(stats.averageAreaSavedFraction > 0);
  assert.ok(Math.abs(stats.totalAreaSavedFraction - stats.averageAreaSavedFraction / 2) < 1e-6);
});

test('filename sanitization, large file check, and summary report formatting', () => {
  assert.equal(sanitizeFilenameStem('My Thesis (Final).pdf'), 'My-Thesis-Final');
  assert.equal(sanitizeFilenameStem('   .pdf'), 'document');
  assert.equal(buildCroppedFilename('report.pdf', 'cropOnly'), 'report-cropped.pdf');
  assert.equal(buildCroppedFilename('report.pdf', 'cropAndMedia'), 'report-trimmed.pdf');

  assert.equal(isLargePdfFile(LARGE_FILE_BYTES), false);
  assert.equal(isLargePdfFile(LARGE_FILE_BYTES + 1), true);

  const comp = computePageCrop(A4_BOX, { top: 36, right: 36, bottom: 36, left: 36 }, 'pt', 1, false);
  const text = formatCropSummaryText('report.pdf', 'cropAndMedia', 'pt', comp, 4, 4);
  assert.ok(text.includes('File: report.pdf'));
  assert.ok(text.includes('Mode: MediaBox + CropBox'));
  assert.ok(text.includes('19.6%'));
});
