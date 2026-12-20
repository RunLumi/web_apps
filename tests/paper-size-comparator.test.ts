import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_DPI,
  DEFAULT_GSM,
  DEFAULT_PRIMARY_ID,
  DEFAULT_SECONDARY_ID,
  PAPER_CATALOG,
  PAPER_PRESETS,
  applyOrientation,
  buildReferenceCsv,
  buildReferenceRows,
  buildSheetDimensions,
  calculatePixels,
  calculateWeight,
  compareSheets,
  formatEditableValue,
  getPaperById,
  getPapersBySeries,
  mmToUnit,
  parseCustomDimension,
  unitToMm,
  type PaperSeriesId,
} from '../src/apps/paper-size-comparator/papers.ts';

const SERIES_NAMES: Record<PaperSeriesId, string> = {
  'iso-a': 'ISO A',
  'iso-b': 'ISO B',
  'iso-c': 'ISO C',
  'us-ansi': 'US / ANSI',
  arch: 'Arch',
  photo: 'Photo',
};

describe('paper catalog integrity', () => {
  it('contains all expected standardized series counts and defaults', () => {
    assert.equal(PAPER_CATALOG.length, 38);
    assert.equal(getPapersBySeries('iso-a').length, 9);
    assert.equal(getPapersBySeries('iso-b').length, 9);
    assert.equal(getPapersBySeries('iso-c').length, 5);
    assert.equal(getPapersBySeries('us-ansi').length, 7);
    assert.equal(getPapersBySeries('arch').length, 5);
    assert.equal(getPapersBySeries('photo').length, 3);
    assert.equal(getPapersBySeries('all').length, 38);

    const ids = new Set(PAPER_CATALOG.map((p) => p.id));
    assert.equal(ids.size, PAPER_CATALOG.length);
    assert.ok(getPaperById(DEFAULT_PRIMARY_ID));
    assert.ok(getPaperById(DEFAULT_SECONDARY_ID));
    assert.equal(DEFAULT_PRIMARY_ID, 'a4');
    assert.equal(DEFAULT_SECONDARY_ID, 'letter');
  });

  it('stores exact canonical mm dimensions for key sizes across all series', () => {
    const a0 = getPaperById('a0')!;
    assert.deepEqual([a0.widthMm, a0.heightMm], [841, 1189]);

    const a4 = getPaperById('a4')!;
    assert.deepEqual([a4.widthMm, a4.heightMm], [210, 297]);

    const a8 = getPaperById('a8')!;
    assert.deepEqual([a8.widthMm, a8.heightMm], [52, 74]);

    const b0 = getPaperById('b0')!;
    assert.deepEqual([b0.widthMm, b0.heightMm], [1000, 1414]);

    const b5 = getPaperById('b5')!;
    assert.deepEqual([b5.widthMm, b5.heightMm], [176, 250]);

    const dl = getPaperById('dl')!;
    assert.deepEqual([dl.widthMm, dl.heightMm], [110, 220]);

    const c4 = getPaperById('c4')!;
    assert.deepEqual([c4.widthMm, c4.heightMm], [229, 324]);

    const letter = getPaperById('letter')!;
    assert.deepEqual([letter.widthMm, letter.heightMm], [215.9, 279.4]);

    const legal = getPaperById('legal')!;
    assert.deepEqual([legal.widthMm, legal.heightMm], [215.9, 355.6]);

    const tabloid = getPaperById('tabloid')!;
    assert.deepEqual([tabloid.widthMm, tabloid.heightMm], [279.4, 431.8]);

    const ansiE = getPaperById('ansi-e')!;
    assert.deepEqual([ansiE.widthMm, ansiE.heightMm], [863.6, 1117.6]);

    const archE = getPaperById('arch-e')!;
    assert.deepEqual([archE.widthMm, archE.heightMm], [914.4, 1219.2]);

    const photo4x6 = getPaperById('photo-4x6')!;
    assert.deepEqual([photo4x6.widthMm, photo4x6.heightMm], [101.6, 152.4]);

    const photo8x10 = getPaperById('photo-8x10')!;
    assert.deepEqual([photo8x10.widthMm, photo8x10.heightMm], [203.2, 254]);
  });

  it('has valid preset references', () => {
    assert.equal(PAPER_PRESETS.length, 5);
    for (const preset of PAPER_PRESETS) {
      assert.ok(getPaperById(preset.primaryId), `Missing preset primary ${preset.primaryId}`);
      assert.ok(getPaperById(preset.secondaryId), `Missing preset secondary ${preset.secondaryId}`);
    }
  });
});

describe('unit conversions', () => {
  it('converts accurately between mm, cm, in, and pt', () => {
    assert.equal(mmToUnit(25.4, 'in'), 1);
    assert.equal(mmToUnit(25.4, 'pt'), 72);
    assert.equal(mmToUnit(210, 'cm'), 21);
    assert.equal(mmToUnit(210, 'mm'), 210);

    assert.ok(Math.abs(unitToMm(8.5, 'in') - 215.9) < 1e-9);
    assert.ok(Math.abs(unitToMm(11, 'in') - 279.4) < 1e-9);
    assert.equal(unitToMm(29.7, 'cm'), 297);
    assert.ok(Math.abs(unitToMm(72, 'pt') - 25.4) < 1e-9);
    assert.equal(formatEditableValue(25.4, 'in'), '1');
    assert.equal(formatEditableValue(215.9, 'in'), '8.5');
  });
});

describe('worked example: A4 vs US Letter', () => {
  it('matches exact documented comparison, pixel, and weight numbers', () => {
    const a4 = getPaperById('a4')!;
    const letter = getPaperById('letter')!;
    const primary = buildSheetDimensions(a4.id, a4.label, a4.series, a4.widthMm, a4.heightMm, 'portrait');
    const secondary = buildSheetDimensions(
      letter.id,
      letter.label,
      letter.series,
      letter.widthMm,
      letter.heightMm,
      'portrait',
    );
    const cmp = compareSheets(primary, secondary, DEFAULT_DPI, DEFAULT_GSM);

    assert.equal(cmp.primary.areaMm2, 62370);
    assert.ok(Math.abs(cmp.secondary.areaMm2 - 60322.46) < 0.01);

    assert.ok(Math.abs(cmp.widthDiffMm - 5.9) < 1e-6);
    assert.ok(Math.abs(cmp.heightDiffMm - -17.6) < 1e-6);

    assert.equal((cmp.areaRatio * 100).toFixed(1), '96.7');
    assert.ok(Math.abs(cmp.overlapAreaMm2 - 58674) < 0.01);
    assert.equal((cmp.overlapOfPrimaryRatio * 100).toFixed(1), '94.1');
    assert.equal((cmp.overlapOfSecondaryRatio * 100).toFixed(1), '97.3');

    // Fit scales
    assert.equal((cmp.fitScalePrimaryIntoSecondary * 100).toFixed(1), '94.1');
    assert.equal((cmp.fitScaleSecondaryIntoPrimary * 100).toFixed(1), '97.3');

    // A4 at 300 DPI
    assert.equal(cmp.primaryPixels.widthPx, 2480);
    assert.equal(cmp.primaryPixels.heightPx, 3508);

    // A4 at 80 GSM
    assert.equal(cmp.primaryWeight.sheetGrams.toFixed(2), '4.99');
    assert.equal(cmp.primaryWeight.reamKg.toFixed(3), '2.495');
    assert.equal(cmp.sameExactSize, false);
  });
});

describe('orientation, DPI, weight, and identity cases', () => {
  it('applies portrait and landscape orientation correctly', () => {
    const landscape = applyOrientation(210, 297, 'landscape');
    assert.deepEqual(landscape, { widthMm: 297, heightMm: 210 });

    const portrait = applyOrientation(297, 210, 'portrait');
    assert.deepEqual(portrait, { widthMm: 210, heightMm: 297 });

    // Custom sheet keeps explicit entered width & height order
    const custom = buildSheetDimensions('custom', 'Custom', 'custom', 300, 150, 'portrait');
    assert.equal(custom.widthMm, 300);
    assert.equal(custom.heightMm, 150);
    assert.equal(custom.orientation, 'landscape');
  });

  it('detects identical dimensions and computes DPI/GSM accurately', () => {
    const a4p = buildSheetDimensions('a4', 'A4', 'iso-a', 210, 297, 'portrait');
    const customA4 = buildSheetDimensions('custom', 'Custom', 'custom', 210, 297, 'portrait');
    const cmp = compareSheets(a4p, customA4, 150, 120);
    assert.equal(cmp.sameExactSize, true);
    assert.equal(cmp.areaRatio, 1);
    assert.equal(cmp.fitScalePrimaryIntoSecondary, 1);

    const px72 = calculatePixels(25.4, 50.8, 72);
    assert.equal(px72.widthPx, 72);
    assert.equal(px72.heightPx, 144);

    const px600 = calculatePixels(210, 297, 600);
    assert.equal(px600.widthPx, 4961);
    assert.equal(px600.heightPx, 7016);

    const wt = calculateWeight(1000, 1000, 100);
    assert.equal(wt.sheetGrams, 100);
    assert.equal(wt.reamKg, 50);
  });
});

describe('custom dimension parsing & validation', () => {
  it('parses valid values including comma decimals', () => {
    const resMm = parseCustomDimension('210,5', 'mm', 'width', 'primary');
    if (!resMm.ok) assert.fail(resMm.error);
    assert.equal(resMm.value, 210.5);

    const resIn = parseCustomDimension('8.5', 'in', 'width', 'secondary');
    if (!resIn.ok) assert.fail(resIn.error);
    assert.ok(Math.abs(resIn.value - 215.9) < 1e-9);

    const resCm = parseCustomDimension('29.7', 'cm', 'height', 'primary');
    if (!resCm.ok) assert.fail(resCm.error);
    assert.equal(resCm.value, 297);
  });

  it('rejects empty, non-numeric, non-positive, and out-of-range inputs', () => {
    const empty = parseCustomDimension('   ', 'mm', 'width', 'primary');
    assert.equal(empty.ok, false);
    if (!empty.ok) assert.equal(empty.error, 'empty');

    const bad = parseCustomDimension('12abc', 'mm', 'height', 'secondary');
    assert.equal(bad.ok, false);
    if (!bad.ok) assert.equal(bad.error, 'invalid_number');

    const zero = parseCustomDimension('0', 'mm', 'width', 'primary');
    assert.equal(zero.ok, false);
    if (!zero.ok) assert.equal(zero.error, 'non_positive');

    const neg = parseCustomDimension('-50', 'mm', 'width', 'primary');
    assert.equal(neg.ok, false);
    if (!neg.ok) assert.equal(neg.error, 'non_positive');

    const tooSmall = parseCustomDimension('0.5', 'mm', 'width', 'primary');
    assert.equal(tooSmall.ok, false);
    if (!tooSmall.ok) assert.equal(tooSmall.error, 'too_small');

    const tooLarge = parseCustomDimension('250', 'in', 'height', 'secondary');
    assert.equal(tooLarge.ok, false);
    if (!tooLarge.ok) assert.equal(tooLarge.error, 'too_large');
  });
});

describe('reference rows and CSV export', () => {
  it('filters reference rows and builds well-formed CSV output', () => {
    const photoRows = buildReferenceRows('photo', 300, 250);
    assert.equal(photoRows.length, 3);
    assert.equal(photoRows[0].paper.id, 'photo-4x6');

    const headers = [
      'Size',
      'Series',
      'Width (mm)',
      'Height (mm)',
      'Width (in)',
      'Height (in)',
      'Width (pt)',
      'Height (pt)',
      'Area (cm2)',
      'Ratio',
      'Pixels',
      'Sheet Weight',
      'Ream Weight',
    ];
    const csv = buildReferenceCsv(photoRows, headers, SERIES_NAMES, 300, 250);
    const lines = csv.split('\r\n');
    assert.equal(lines.length, 4);
    assert.ok(lines[0].startsWith('Size,Series,'));
    assert.ok(lines[1].startsWith('4×6 in,Photo,101.6,152.4,4.00,6.00,'));
  });
});
