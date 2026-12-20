import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildNumberedPdfFilename,
  computeLabelCoordinates,
  estimateTextWidth,
  formatPageLabel,
  isLargePdfFile,
  LARGE_PDF_BYTES,
  parseHexColor,
  planPageNumbers,
  toRoman,
  validateNumberingOptions,
  type PageSize,
} from '../src/apps/pdf-page-numbers/layout.ts';

const LETTER: PageSize = { width: 612, height: 792 };

function makePages(count: number, size: PageSize = LETTER): PageSize[] {
  return Array.from({ length: count }, () => size);
}

test('toRoman converts key values and rejects out-of-range inputs', () => {
  assert.equal(toRoman(1), 'I');
  assert.equal(toRoman(4), 'IV');
  assert.equal(toRoman(9), 'IX');
  assert.equal(toRoman(42), 'XLII');
  assert.equal(toRoman(1999), 'MCMXCIX');
  assert.equal(toRoman(3999), 'MMMCMXCIX');

  assert.equal(toRoman(0), '');
  assert.equal(toRoman(-1), '');
  assert.equal(toRoman(4000), '');
  assert.equal(toRoman(3.5), '');
});

test('formatPageLabel handles all 6 presets and >3999 roman fallback', () => {
  assert.equal(formatPageLabel(1, 10, 'plain'), '1');
  assert.equal(formatPageLabel(1, 10, 'page-n'), 'Page 1');
  assert.equal(formatPageLabel(1, 10, 'n-of-total'), '1 / 10');
  assert.equal(formatPageLabel(1, 10, 'page-n-of-total'), 'Page 1 of 10');
  assert.equal(formatPageLabel(4, 10, 'roman-lower'), 'iv');
  assert.equal(formatPageLabel(4, 10, 'roman-upper'), 'IV');
  assert.equal(formatPageLabel(4000, 4010, 'roman-lower'), '4000');
  assert.equal(formatPageLabel(4000, 4010, 'roman-upper'), '4000');
});

test('computeLabelCoordinates places all 6 positions accurately from bottom-left origin', () => {
  const width = 612;
  const height = 792;
  const margin = 24;
  const fontSize = 10;
  const text = 'Page 1 of 10';
  const measured = 60;

  const bl = computeLabelCoordinates({
    pageWidth: width,
    pageHeight: height,
    position: 'bottom-left',
    marginPx: margin,
    fontSize,
    text,
    textWidth: measured,
  });
  assert.deepEqual(bl, { x: 24, y: 24, textWidth: 60 });

  const bc = computeLabelCoordinates({
    pageWidth: width,
    pageHeight: height,
    position: 'bottom-center',
    marginPx: margin,
    fontSize,
    text,
    textWidth: measured,
  });
  assert.deepEqual(bc, { x: 276, y: 24, textWidth: 60 });

  const br = computeLabelCoordinates({
    pageWidth: width,
    pageHeight: height,
    position: 'bottom-right',
    marginPx: margin,
    fontSize,
    text,
    textWidth: measured,
  });
  assert.deepEqual(br, { x: 528, y: 24, textWidth: 60 });

  const tl = computeLabelCoordinates({
    pageWidth: width,
    pageHeight: height,
    position: 'top-left',
    marginPx: margin,
    fontSize,
    text,
    textWidth: measured,
  });
  assert.deepEqual(tl, { x: 24, y: 758, textWidth: 60 });

  const tc = computeLabelCoordinates({
    pageWidth: width,
    pageHeight: height,
    position: 'top-center',
    marginPx: margin,
    fontSize,
    text,
    textWidth: measured,
  });
  assert.deepEqual(tc, { x: 276, y: 758, textWidth: 60 });

  const tr = computeLabelCoordinates({
    pageWidth: width,
    pageHeight: height,
    position: 'top-right',
    marginPx: margin,
    fontSize,
    text,
    textWidth: measured,
  });
  assert.deepEqual(tr, { x: 528, y: 758, textWidth: 60 });

  const estimated = estimateTextWidth(text, fontSize);
  assert.ok(estimated > 40 && estimated < 90);
});

test('planPageNumbers verifies exact worked example from locales', () => {
  const res = planPageNumbers(makePages(10, LETTER), {
    position: 'bottom-center',
    format: 'page-n-of-total',
    startNumber: 1,
    skipFirstPage: true,
    fromPage: 1,
    toPage: 10,
    marginPx: 24,
    fontSize: 10,
    colorHex: '#334155',
  });
  if (!res.ok) assert.fail(res.error.code);

  assert.equal(res.value.totalPages, 10);
  assert.equal(res.value.numberedCount, 9);
  assert.equal(res.value.skippedCount, 1);
  assert.equal(res.value.firstLabel, 'Page 1 of 9');
  assert.equal(res.value.lastLabel, 'Page 9 of 9');
  assert.equal(res.value.placements[0].pageNumber, 2);
  assert.equal(res.value.placements[0].y, 24);
  assert.equal(res.value.placements[8].pageNumber, 10);
  assert.equal(res.value.placements[8].label, 'Page 9 of 9');
});

test('planPageNumbers supports custom startNumber and page range filtering', () => {
  const res = planPageNumbers(makePages(8), {
    position: 'top-right',
    format: 'n-of-total',
    startNumber: 5,
    skipFirstPage: false,
    fromPage: 3,
    toPage: 6,
    marginPx: 20,
    fontSize: 12,
    colorHex: '#1e293b',
  });
  if (!res.ok) assert.fail(res.error.code);

  assert.equal(res.value.numberedCount, 4);
  assert.equal(res.value.skippedCount, 4);
  assert.equal(res.value.totalDisplayNumber, 8);
  assert.deepEqual(
    res.value.placements.map((p) => ({ page: p.pageNumber, label: p.label })),
    [
      { page: 3, label: '5 / 8' },
      { page: 4, label: '6 / 8' },
      { page: 5, label: '7 / 8' },
      { page: 6, label: '8 / 8' },
    ],
  );
});

test('planPageNumbers with skipFirstPage and custom range starting at page 2 does not double-skip', () => {
  const res = planPageNumbers(makePages(5), {
    skipFirstPage: true,
    fromPage: 2,
    toPage: 4,
    format: 'plain',
  });
  if (!res.ok) assert.fail(res.error.code);

  assert.deepEqual(
    res.value.placements.map((p) => p.pageNumber),
    [2, 3, 4],
  );
  assert.equal(res.value.firstLabel, '1');
  assert.equal(res.value.lastLabel, '3');
});

test('buildNumberedPdfFilename handles extensions, uppercase, paths, and duplicates', () => {
  assert.equal(buildNumberedPdfFilename('report.pdf'), 'report-numbered.pdf');
  assert.equal(buildNumberedPdfFilename('REPORT.PDF'), 'REPORT-numbered.pdf');
  assert.equal(buildNumberedPdfFilename('my.annual.report.pdf'), 'my.annual.report-numbered.pdf');
  assert.equal(buildNumberedPdfFilename('folder/sub/draft.pdf'), 'draft-numbered.pdf');
  assert.equal(buildNumberedPdfFilename('notes'), 'notes-numbered.pdf');
  assert.equal(buildNumberedPdfFilename('report-numbered.pdf'), 'report-numbered.pdf');
  assert.equal(buildNumberedPdfFilename('   '), 'document-numbered.pdf');
});

test('parseHexColor and isLargePdfFile behave strictly', () => {
  const c = parseHexColor('#334155');
  assert.ok(c);
  assert.equal(Math.round(c.r * 255), 0x33);
  assert.equal(Math.round(c.g * 255), 0x41);
  assert.equal(Math.round(c.b * 255), 0x55);
  assert.equal(parseHexColor('#fff'), null);
  assert.equal(parseHexColor('334155'), null);
  assert.equal(parseHexColor('#zzzzzz'), null);

  assert.equal(isLargePdfFile(LARGE_PDF_BYTES), false);
  assert.equal(isLargePdfFile(LARGE_PDF_BYTES + 1), true);
});

test('validateNumberingOptions rejects invalid parameters clearly', () => {
  const r0 = validateNumberingOptions({}, 0);
  assert.equal(r0.ok, false);
  if (!r0.ok) assert.equal(r0.error.code, 'invalidPageCount');

  const rStart = validateNumberingOptions({ startNumber: 0 }, 5);
  assert.equal(rStart.ok, false);
  if (!rStart.ok) assert.equal(rStart.error.code, 'invalidStartNumber');

  const rFont = validateNumberingOptions({ fontSize: 100 }, 5);
  assert.equal(rFont.ok, false);
  if (!rFont.ok) assert.equal(rFont.error.code, 'invalidFontSize');

  const rMargin = validateNumberingOptions({ marginPx: 1 }, 5);
  assert.equal(rMargin.ok, false);
  if (!rMargin.ok) assert.equal(rMargin.error.code, 'invalidMargin');

  const rColor = validateNumberingOptions({ colorHex: 'red' }, 5);
  assert.equal(rColor.ok, false);
  if (!rColor.ok) assert.equal(rColor.error.code, 'invalidColor');

  const rRange = validateNumberingOptions({ fromPage: 4, toPage: 2 }, 5);
  assert.equal(rRange.ok, false);
  if (!rRange.ok) assert.equal(rRange.error.code, 'invalidRange');

  const rOver = validateNumberingOptions({ fromPage: 1, toPage: 9 }, 5);
  assert.equal(rOver.ok, false);
  if (!rOver.ok) assert.equal(rOver.error.code, 'invalidRange');

  const rNone = validateNumberingOptions({ skipFirstPage: true, fromPage: 1, toPage: 1 }, 5);
  assert.equal(rNone.ok, false);
  if (!rNone.ok) assert.equal(rNone.error.code, 'noPagesSelected');
});
