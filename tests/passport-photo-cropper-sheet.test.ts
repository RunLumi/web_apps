import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildSheetFilename,
  buildSingleFilename,
  computeCropDrawParams,
  computePrintSheetLayout,
  DEFAULT_HEAD_GUIDE,
  DEFAULT_TRANSFORM,
  DOCUMENT_PRESETS,
  evaluateCompliance,
  formatByteSize,
  getPresetById,
  getSheetById,
  idealHeadGuideForPreset,
  interpolateTemplate,
  mmToPx,
  resolvePhotoSize,
  SHEET_PRESETS,
  validateCustomDimensions,
  validateImageDimensions,
  validateImageFileMeta,
} from '../src/apps/passport-photo-cropper-sheet/passport.ts';

describe('passport-photo-cropper-sheet specs & conversions', () => {
  it('defines 10 official document presets plus custom size', () => {
    assert.equal(DOCUMENT_PRESETS.length, 11);
    const official = DOCUMENT_PRESETS.filter((p) => p.id !== 'custom');
    assert.equal(official.length, 10);
    for (const preset of DOCUMENT_PRESETS) {
      assert.ok(preset.widthMm > 0 && preset.heightMm > 0, `${preset.id} dims must be positive`);
      assert.ok(preset.headHeightMinPct < preset.headHeightMaxPct, `${preset.id} head range valid`);
      assert.ok(preset.eyeFromBottomMinPct < preset.eyeFromBottomMaxPct, `${preset.id} eye range valid`);
    }
  });

  it('computes exact pixel dimensions at 300 and 600 DPI', () => {
    const us = getPresetById('us-passport');
    assert.equal(mmToPx(us.widthMm, 300), 600);
    assert.equal(mmToPx(us.heightMm, 300), 600);
    assert.equal(mmToPx(us.widthMm, 600), 1200);

    const schengen = getPresetById('schengen-eu');
    assert.equal(mmToPx(schengen.widthMm, 300), 413);
    assert.equal(mmToPx(schengen.heightMm, 300), 531);

    const dv = getPresetById('dv-lottery');
    const dvSize = resolvePhotoSize(dv, 600, { unit: 'mm', width: 35, height: 45 });
    assert.equal(dvSize.widthPx, 600);
    assert.equal(dvSize.heightPx, 600);
  });

  it('validates custom mm and px dimensions with strict bounds', () => {
    const validMm = validateCustomDimensions({ unit: 'mm', width: 35, height: 45 }, 300);
    assert.equal(validMm.ok, true);
    if (validMm.ok) {
      assert.equal(validMm.value.widthPx, 413);
      assert.equal(validMm.value.heightPx, 531);
    }

    assert.equal(validateCustomDimensions({ unit: 'mm', width: 10, height: 45 }, 300).ok, false);
    assert.equal(validateCustomDimensions({ unit: 'mm', width: 35, height: 200 }, 300).ok, false);
    assert.equal(validateCustomDimensions({ unit: 'px', width: 600, height: 600 }, 300).ok, true);
    assert.equal(validateCustomDimensions({ unit: 'px', width: 100, height: 600 }, 300).ok, false);
    assert.equal(validateCustomDimensions({ unit: 'px', width: 3500, height: 600 }, 300).ok, false);
    assert.equal(validateCustomDimensions({ unit: 'mm', width: Number.NaN, height: 45 }, 300).ok, false);
  });

  it('validates image file metadata and megapixel limits', () => {
    assert.equal(validateImageFileMeta('image/jpeg', 512_000).ok, true);
    assert.equal(validateImageFileMeta('image/png', 1024).ok, true);
    assert.equal(validateImageFileMeta('image/webp', 2048).ok, true);
    assert.equal(validateImageFileMeta('image/gif', 2048).ok, false);
    assert.equal(validateImageFileMeta('image/jpeg', 0).ok, false);
    assert.equal(validateImageFileMeta('image/jpeg', 25 * 1024 * 1024).ok, false);

    assert.equal(validateImageDimensions(1200, 1600).ok, true);
    assert.equal(validateImageDimensions(0, 100).ok, false);
    assert.equal(validateImageDimensions(6000, 5000).ok, false); // 30 MP > 24 MP
  });
});

describe('passport-photo-cropper-sheet print sheet packing', () => {
  it('packs 6 US 2x2 in photos on a borderless 4x6 in sheet at 300 DPI (worked example)', () => {
    const sheet4x6 = getSheetById('4x6');
    const layout = computePrintSheetLayout({
      sheet: sheet4x6,
      photoWidthMm: 50.8,
      photoHeightMm: 50.8,
      dpi: 300,
      gapMm: 0,
      marginMm: 0,
      showHeader: false,
    });
    assert.equal(layout.sheetWidthPx, 1800);
    assert.equal(layout.sheetHeightPx, 1200);
    assert.equal(layout.cols, 3);
    assert.equal(layout.rows, 2);
    assert.equal(layout.count, 6);
    assert.equal(layout.cells.length, 6);
    assert.equal(layout.rotated, false);
    assert.equal(layout.fitsAtLeastOne, true);
  });

  it('packs 8 Schengen/EU 35x45 mm photos on 4x6 in with 2 mm margin and 2 mm gap (worked example)', () => {
    const sheet4x6 = getSheetById('4x6');
    const layout = computePrintSheetLayout({
      sheet: sheet4x6,
      photoWidthMm: 35,
      photoHeightMm: 45,
      dpi: 300,
      gapMm: 2,
      marginMm: 2,
      showHeader: false,
    });
    assert.equal(layout.cols, 4);
    assert.equal(layout.rows, 2);
    assert.equal(layout.count, 8);
    assert.equal(layout.rotated, false);
  });

  it('auto-rotates Canada 50x70 mm photos 90 degrees to maximize count on 4x6 in', () => {
    const sheet4x6 = getSheetById('4x6');
    const layout = computePrintSheetLayout({
      sheet: sheet4x6,
      photoWidthMm: 50,
      photoHeightMm: 70,
      dpi: 300,
      gapMm: 0,
      marginMm: 0,
      showHeader: false,
    });
    assert.equal(layout.rotated, true);
    assert.equal(layout.cols, 2);
    assert.equal(layout.rows, 2);
    assert.equal(layout.count, 4);
  });

  it('packs expected counts on A4 and handles 5x7 / A5 sheets', () => {
    const a4 = getSheetById('a4');
    const usOnA4 = computePrintSheetLayout({
      sheet: a4,
      photoWidthMm: 50.8,
      photoHeightMm: 50.8,
      dpi: 300,
      gapMm: 0,
      marginMm: 0,
      showHeader: false,
    });
    assert.equal(usOnA4.count, 20); // 4 x 5

    const euOnA4 = computePrintSheetLayout({
      sheet: a4,
      photoWidthMm: 35,
      photoHeightMm: 45,
      dpi: 300,
      gapMm: 0,
      marginMm: 0,
      showHeader: false,
    });
    assert.equal(euOnA4.count, 36); // 6 x 6

    assert.equal(SHEET_PRESETS.length, 4);
    const a5 = getSheetById('a5');
    const euOnA5 = computePrintSheetLayout({
      sheet: a5,
      photoWidthMm: 35,
      photoHeightMm: 45,
      dpi: 300,
      gapMm: 2,
      marginMm: 2,
      showHeader: true,
    });
    assert.ok(euOnA5.count >= 12);
    assert.equal(euOnA5.headerReservedMm, 5);
  });

  it('returns fitsAtLeastOne = false when margins exceed usable sheet area', () => {
    const sheet4x6 = getSheetById('4x6');
    const layout = computePrintSheetLayout({
      sheet: sheet4x6,
      photoWidthMm: 120,
      photoHeightMm: 120,
      dpi: 300,
      gapMm: 0,
      marginMm: 15,
      showHeader: true,
    });
    assert.equal(layout.count, 0);
    assert.equal(layout.fitsAtLeastOne, false);
  });
});

describe('passport-photo-cropper-sheet transforms & compliance', () => {
  it('computes cover crop draw parameters accurately', () => {
    const dt = computeCropDrawParams({
      srcWidth: 1600,
      srcHeight: 1200,
      dstWidth: 600,
      dstHeight: 600,
      transform: {
        ...DEFAULT_TRANSFORM,
        zoom: 1.5,
        panX: 0.1,
        rotationDeg: 5,
        flipX: true,
        brightness: 110,
        contrast: 105,
      },
    });
    assert.equal(dt.baseScale, 0.5);
    assert.equal(dt.effectiveScale, 0.75);
    assert.equal(dt.drawWidth, 1200);
    assert.equal(dt.drawHeight, 900);
    assert.equal(dt.offsetX, 60);
    assert.equal(dt.scaleX, -1);
    assert.ok(Math.abs(dt.rotationRad - (5 * Math.PI) / 180) < 1e-6);
    assert.equal(dt.cssFilter, 'brightness(110%) contrast(105%)');
  });

  it('matches worked example biometric compliance for US Passport', () => {
    const us = getPresetById('us-passport');
    const report = evaluateCompliance({
      preset: us,
      photoHeightMm: 50.8,
      targetWidthPx: 600,
      targetHeightPx: 600,
      srcWidth: 1000,
      srcHeight: 1000,
      zoom: 1,
      rotationDeg: 0,
      guide: DEFAULT_HEAD_GUIDE,
    });
    assert.equal(report.headHeightPct, 60);
    assert.equal(report.headHeightMm, 30.5);
    assert.equal(report.eyeLineFromBottomPct, 59);
    assert.equal(report.topMarginPct, 14);
    assert.equal(report.headHeightStatus, 'pass');
    assert.equal(report.eyeLineStatus, 'pass');
    assert.equal(report.topMarginStatus, 'pass');
    assert.equal(report.resolutionOk, true);
    assert.equal(report.rotationOk, true);
    assert.equal(report.overallStatus, 'pass');
  });

  it('flags out-of-range head height, excessive tilt, and low source resolution', () => {
    const us = getPresetById('us-passport');
    const tooSmall = evaluateCompliance({
      preset: us,
      photoHeightMm: 50.8,
      targetWidthPx: 600,
      targetHeightPx: 600,
      srcWidth: 1000,
      srcHeight: 1000,
      zoom: 1,
      rotationDeg: 0,
      guide: { crownY: 0.25, chinY: 0.6 }, // 35% < 50%
    });
    assert.equal(tooSmall.headHeightStatus, 'too_low');
    assert.equal(tooSmall.overallStatus, 'fail');

    const tiltedLowRes = evaluateCompliance({
      preset: us,
      photoHeightMm: 50.8,
      targetWidthPx: 1200,
      targetHeightPx: 1200,
      srcWidth: 500,
      srcHeight: 500,
      zoom: 1.5,
      rotationDeg: 8,
      guide: idealHeadGuideForPreset(us),
    });
    assert.equal(tiltedLowRes.rotationOk, false);
    assert.equal(tiltedLowRes.resolutionOk, false);
    assert.equal(tiltedLowRes.overallStatus, 'warn');
  });

  it('builds deterministic filenames, byte strings, and templates', () => {
    assert.equal(buildSingleFilename('us-passport', 600, 600, 'jpeg'), 'us-passport-600x600.jpg');
    assert.equal(buildSheetFilename('us-passport', '4x6', 6, 300, 'png'), 'us-passport-sheet-4x6-6up-300dpi.png');
    assert.equal(formatByteSize(1536), '1.5 KB');
    assert.equal(
      interpolateTemplate('{count} photos ({cols}×{rows})', { count: 6, cols: 3, rows: 2 }),
      '6 photos (3×2)',
    );
  });
});
