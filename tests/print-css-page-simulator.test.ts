import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CONFIG,
  MM_PER_INCH,
  PAPER_SPECS,
  computePageGeometry,
  convertMarginsUnit,
  generatePrintCss,
  simulatePagination,
  type PrintCssConfig,
} from '../src/apps/print-css-page-simulator/printCss.ts';

function makeConfig(overrides: Partial<PrintCssConfig> = {}): PrintCssConfig {
  return {
    ...DEFAULT_CONFIG,
    margins: { ...DEFAULT_CONFIG.margins, ...(overrides.margins ?? {}) },
    ...overrides,
  };
}

describe('print-css-page-simulator geometry', () => {
  it('computes exact A4 portrait dimensions and printable area', () => {
    const res = computePageGeometry(makeConfig({ paperId: 'a4', orientation: 'portrait' }));
    if (!res.ok) assert.fail(`Expected ok, got ${res.error}`);
    assert.equal(res.value.sheetWidthMm, 210);
    assert.equal(res.value.sheetHeightMm, 297);
    assert.equal(res.value.contentWidthMm, 180);
    assert.equal(res.value.contentHeightMm, 257);
    assert.equal(res.value.contentWidthIn, 7.087);
    assert.equal(res.value.contentHeightIn, 10.118);
    assert.equal(res.value.contentWidthPx, 680);
    assert.equal(res.value.contentHeightPx, 971);
    assert.equal(res.value.printableAreaRatio, 0.7417);
    assert.equal(res.value.warnings.length, 0);
  });

  it('computes exact US Letter dimensions in inches and mm', () => {
    const res = computePageGeometry(
      makeConfig({
        paperId: 'letter',
        orientation: 'portrait',
        unit: 'in',
        margins: { top: 0.75, right: 0.5, bottom: 0.75, left: 0.5 },
      }),
    );
    if (!res.ok) assert.fail(`Expected ok, got ${res.error}`);
    assert.equal(res.value.sheetWidthIn, 8.5);
    assert.equal(res.value.sheetHeightIn, 11);
    assert.equal(res.value.sheetWidthMm, 215.9);
    assert.equal(res.value.sheetHeightMm, 279.4);
    assert.equal(res.value.contentWidthIn, 7.5);
    assert.equal(res.value.contentHeightIn, 9.5);
    assert.equal(res.value.contentWidthMm, 190.5);
    assert.equal(res.value.contentHeightMm, 241.3);
  });

  it('swaps width and height cleanly in landscape mode', () => {
    const portrait = computePageGeometry(makeConfig({ paperId: 'a5', orientation: 'portrait' }));
    const landscape = computePageGeometry(makeConfig({ paperId: 'a5', orientation: 'landscape' }));
    if (!portrait.ok) assert.fail(portrait.error);
    if (!landscape.ok) assert.fail(landscape.error);

    assert.equal(landscape.value.sheetWidthMm, portrait.value.sheetHeightMm);
    assert.equal(landscape.value.sheetHeightMm, portrait.value.sheetWidthMm);
    assert.equal(landscape.value.contentWidthMm, 180);
    assert.equal(landscape.value.contentHeightMm, 108);
  });

  it('converts margin units accurately between mm and in', () => {
    const inVal = convertMarginsUnit({ top: 25.4, right: 12.7, bottom: 25.4, left: 19.05 }, 'mm', 'in');
    assert.deepEqual(inVal, { top: 1, right: 0.5, bottom: 1, left: 0.75 });
    const mmVal = convertMarginsUnit({ top: 1, right: 0.5, bottom: 1, left: 0.75 }, 'in', 'mm');
    assert.deepEqual(mmVal, { top: MM_PER_INCH, right: 12.7, bottom: MM_PER_INCH, left: 19.05 });
  });

  it('flags tight margins and narrow content warnings', () => {
    const tight = computePageGeometry(
      makeConfig({
        paperId: 'a4',
        margins: { top: 2, right: 2, bottom: 2, left: 2 },
      }),
    );
    if (!tight.ok) assert.fail(tight.error);
    assert.ok(tight.value.warnings.includes('tight-margins'));

    const narrow = computePageGeometry(
      makeConfig({
        paperId: 'a5',
        margins: { top: 10, right: 40, bottom: 10, left: 40 },
      }),
    );
    if (!narrow.ok) assert.fail(narrow.error);
    assert.ok(narrow.value.warnings.includes('narrow-content-width'));
  });

  it('rejects excessive margins that collapse content width or height to zero or less', () => {
    const zeroW = computePageGeometry(
      makeConfig({
        paperId: 'a4',
        margins: { top: 10, right: 105, bottom: 10, left: 105 },
      }),
    );
    assert.equal(zeroW.ok, false);
    if (!zeroW.ok) assert.equal(zeroW.error, 'ZERO_CONTENT_WIDTH');

    const zeroH = computePageGeometry(
      makeConfig({
        paperId: 'a5',
        margins: { top: 110, right: 10, bottom: 110, left: 10 },
      }),
    );
    assert.equal(zeroH.ok, false);
    if (!zeroH.ok) assert.equal(zeroH.error, 'ZERO_CONTENT_HEIGHT');
  });

  it('rejects invalid numbers, out-of-range margins, and invalid orphans/widows', () => {
    const badNum = computePageGeometry(
      makeConfig({ margins: { top: Number.NaN, right: 15, bottom: 20, left: 15 } }),
    );
    assert.equal(badNum.ok, false);
    if (!badNum.ok) assert.equal(badNum.error, 'INVALID_NUMBER');

    const negMargin = computePageGeometry(
      makeConfig({ margins: { top: -5, right: 15, bottom: 20, left: 15 } }),
    );
    assert.equal(negMargin.ok, false);
    if (!negMargin.ok) assert.equal(negMargin.error, 'MARGIN_OUT_OF_RANGE');

    const badInMargin = computePageGeometry(
      makeConfig({ unit: 'in', margins: { top: 7, right: 1, bottom: 1, left: 1 } }),
    );
    assert.equal(badInMargin.ok, false);
    if (!badInMargin.ok) assert.equal(badInMargin.error, 'MARGIN_OUT_OF_RANGE');

    const badOrphans = computePageGeometry(makeConfig({ orphans: 0 }));
    assert.equal(badOrphans.ok, false);
    if (!badOrphans.ok) assert.equal(badOrphans.error, 'ORPHANS_OUT_OF_RANGE');

    const badWidows = computePageGeometry(makeConfig({ widows: 2.5 }));
    assert.equal(badWidows.ok, false);
    if (!badWidows.ok) assert.equal(badWidows.error, 'WIDOWS_OUT_OF_RANGE');
  });

  it('verifies all paper specs have positive dimensions', () => {
    for (const spec of Object.values(PAPER_SPECS)) {
      assert.ok(spec.widthMm > 0 && spec.heightMm > 0);
      assert.ok(spec.widthIn > 0 && spec.heightIn > 0);
    }
  });
});

describe('print-css-page-simulator pagination', () => {
  it('paginates default report preset cleanly across A4 sheets', () => {
    const res = simulatePagination(DEFAULT_CONFIG);
    if (!res.ok) assert.fail(res.error);
    assert.equal(res.value.pageCount, 2);
    assert.equal(res.value.hiddenChromeCount, 2);
    assert.equal(res.value.overflowCount, 0);
    assert.ok(res.value.totalContentHeightMm > 257);
  });

  it('keeps tall table intact when break-inside: avoid is enabled vs splits when disabled', () => {
    const avoidRes = simulatePagination(
      makeConfig({
        presetId: 'invoice',
        paperId: 'a5',
        orientation: 'portrait',
        margins: { top: 15, right: 12, bottom: 15, left: 12 },
        breakInsideAvoid: true,
      }),
    );
    const splitRes = simulatePagination(
      makeConfig({
        presetId: 'invoice',
        paperId: 'a5',
        orientation: 'portrait',
        margins: { top: 15, right: 12, bottom: 15, left: 12 },
        breakInsideAvoid: false,
      }),
    );
    if (!avoidRes.ok) assert.fail(avoidRes.error);
    if (!splitRes.ok) assert.fail(splitRes.error);

    const avoidTableParts = avoidRes.value.pages.flatMap((p) =>
      p.blocks.filter((b) => b.sourceId === 'inv-table'),
    );
    const splitTableParts = splitRes.value.pages.flatMap((p) =>
      p.blocks.filter((b) => b.sourceId === 'inv-table'),
    );

    assert.equal(avoidTableParts.length, 1);
    assert.equal(avoidTableParts[0].breakReason, 'avoid-split');
    assert.ok(splitTableParts.length >= 2);
  });

  it('shows hidden chrome blocks when hideChrome is disabled', () => {
    const hidden = simulatePagination(makeConfig({ presetId: 'article', hideChrome: true }));
    const shown = simulatePagination(makeConfig({ presetId: 'article', hideChrome: false }));
    if (!hidden.ok) assert.fail(hidden.error);
    if (!shown.ok) assert.fail(shown.error);

    assert.equal(hidden.value.hiddenChromeCount, 3);
    assert.equal(shown.value.hiddenChromeCount, 0);
    assert.ok(shown.value.totalContentHeightMm > hidden.value.totalContentHeightMm);
  });

  it('flags overflow when a single block exceeds shallow printable height', () => {
    const res = simulatePagination(
      makeConfig({
        presetId: 'report',
        paperId: 'a5',
        orientation: 'landscape',
        margins: { top: 40, right: 10, bottom: 40, left: 10 },
      }),
    );
    if (!res.ok) assert.fail(res.error);
    assert.ok(res.value.overflowCount > 0);
  });
});

describe('print-css-page-simulator CSS output', () => {
  it('generates @page and @media print rules honoring all toggles', () => {
    const res = generatePrintCss(
      makeConfig({
        paperId: 'letter',
        orientation: 'landscape',
        unit: 'in',
        margins: { top: 0.5, right: 0.75, bottom: 0.5, left: 0.75 },
        orphans: 4,
        widows: 2,
        breakInsideAvoid: true,
        breakAfterAvoid: true,
        printColorAdjustExact: true,
        showLinkUrls: true,
        hideChrome: true,
        pageMarginBoxes: true,
        headerTitle: 'Annual "Brief"\n2026',
      }),
    );
    if (!res.ok) assert.fail(res.error);
    const css = res.value;
    assert.ok(css.includes('@page {'));
    assert.ok(css.includes('size: letter landscape;'));
    assert.ok(css.includes('margin: 0.5in 0.75in 0.5in 0.75in;'));
    assert.ok(css.includes('@top-left {'));
    assert.ok(css.includes('content: "Annual \\"Brief\\" 2026";'));
    assert.ok(css.includes('counter(page)'));
    assert.ok(css.includes('counter(pages)'));
    assert.ok(css.includes('@media print {'));
    assert.ok(css.includes('print-color-adjust: exact;'));
    assert.ok(css.includes('.no-print'));
    assert.ok(css.includes('orphans: 4;'));
    assert.ok(css.includes('widows: 2;'));
    assert.ok(css.includes('break-after: avoid;'));
    assert.ok(css.includes('break-inside: avoid;'));
    assert.ok(css.includes('a[href^="http"]::after'));
  });

  it('omits optional blocks when toggles are disabled', () => {
    const res = generatePrintCss(
      makeConfig({
        paperId: 'tabloid',
        orientation: 'portrait',
        breakInsideAvoid: false,
        breakAfterAvoid: false,
        printColorAdjustExact: false,
        showLinkUrls: false,
        hideChrome: false,
        pageMarginBoxes: false,
      }),
    );
    if (!res.ok) assert.fail(res.error);
    const css = res.value;
    assert.ok(css.includes('size: 11in 17in;'));
    assert.ok(!css.includes('@top-left'));
    assert.ok(!css.includes('print-color-adjust: exact'));
    assert.ok(!css.includes('.no-print'));
    assert.ok(!css.includes('break-after: avoid'));
    assert.ok(!css.includes('break-inside: avoid'));
    assert.ok(!css.includes('a[href^="http"]::after'));
  });
});
