import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  A4_HEIGHT_PT,
  A4_WIDTH_PT,
  DEFAULT_DEMO_FILENAME,
  DEFAULT_STAMP_DIMENSIONS,
  DEMO_AGREEMENT_GUIDES,
  INK_COLORS,
  LETTER_HEIGHT_PT,
  LETTER_WIDTH_PT,
  MAX_STAMP_ITEMS,
  MAX_STAMP_SCALE,
  MAX_STROKE_WIDTH,
  MIN_STAMP_SCALE,
  MIN_STROKE_WIDTH,
  addStampItem,
  buildSignedOutputFilename,
  clampNormalizedPoint,
  clampStampScale,
  clampStrokeWidth,
  computeFontSizePt,
  computeInitialsFromName,
  countStampsByKind,
  createStampItem,
  detectNonWinAnsiChars,
  filterStampsByPage,
  findDemoGuideForKind,
  fitImageAspectRatio,
  formatCoordPair,
  formatIsoDate,
  hexToRgb01,
  normalizedToPdfRect,
  nudgeStampItem,
  pdfPointToNormalized,
  removeStampItem,
  sanitizeOutputFilename,
  updateStampItem,
  type StampItem,
} from '../src/apps/pdf-fill-and-sign/signPlacement.ts';

describe('pdf-fill-and-sign pure placement logic', () => {
  it('matches the exact worked example geometry on the demo A4 agreement', () => {
    const sigGuide = findDemoGuideForKind('signature');
    assert.ok(sigGuide, 'demo agreement should include a signature guide');
    assert.equal(Math.round(sigGuide.xPct * 100), 34);
    assert.equal(Math.round(sigGuide.yPct * 100), 81);

    const rect = normalizedToPdfRect(
      {
        xPct: sigGuide.xPct,
        yPct: sigGuide.yPct,
        widthPct: DEFAULT_STAMP_DIMENSIONS.signature.widthPct,
        aspectRatio: DEFAULT_STAMP_DIMENSIONS.signature.aspectRatio,
        scale: 1,
      },
      { widthPt: A4_WIDTH_PT, heightPt: A4_HEIGHT_PT },
    );

    assert.equal(rect.width, 202.4);
    assert.equal(rect.height, 63.25);
    assert.equal(rect.x, 103.8);
    assert.equal(rect.y, 132.38);

    assert.equal(buildSignedOutputFilename(DEFAULT_DEMO_FILENAME), 'lumi-service-agreement-signed.pdf');
  });

  it('round-trips top-left normalized points and bottom-left PDF coordinates', () => {
    const page = { widthPt: LETTER_WIDTH_PT, heightPt: LETTER_HEIGHT_PT };
    const originalPdfX = 183.6;
    const originalPdfY = 594;
    const norm = pdfPointToNormalized(originalPdfX, originalPdfY, page);
    assert.ok(Math.abs(norm.xPct - 0.3) < 1e-6);
    assert.ok(Math.abs(norm.yPct - 0.25) < 1e-6);

    const tiny = normalizedToPdfRect(
      { xPct: norm.xPct, yPct: norm.yPct, widthPct: 0.02, aspectRatio: 1, scale: 1 },
      page,
    );
    assert.ok(Math.abs(tiny.x + tiny.width / 2 - originalPdfX) < 0.05);
    assert.ok(Math.abs(tiny.y + tiny.height / 2 - originalPdfY) < 0.05);
  });

  it('clamps normalized coordinates and PDF rectangles inside page bounds', () => {
    const page = { widthPt: A4_WIDTH_PT, heightPt: A4_HEIGHT_PT };
    assert.deepEqual(clampNormalizedPoint(-0.4, 1.8), { xPct: 0, yPct: 1 });
    assert.deepEqual(clampNormalizedPoint(Number.NaN, Number.POSITIVE_INFINITY), { xPct: 0, yPct: 0 });

    const topLeftRect = normalizedToPdfRect(
      { xPct: 0, yPct: 0, widthPct: 0.34, aspectRatio: 3.2, scale: 1 },
      page,
    );
    assert.equal(topLeftRect.x, 0);
    assert.equal(topLeftRect.y, Math.round((A4_HEIGHT_PT - topLeftRect.height) * 100) / 100);

    const bottomRightRect = normalizedToPdfRect(
      { xPct: 1, yPct: 1, widthPct: 0.4, aspectRatio: 2, scale: 2.2 },
      page,
    );
    assert.ok(bottomRightRect.x >= 0);
    assert.ok(bottomRightRect.y >= 0);
    assert.ok(bottomRightRect.x + bottomRightRect.width <= A4_WIDTH_PT + 0.01);
    assert.ok(bottomRightRect.y + bottomRightRect.height <= A4_HEIGHT_PT + 0.01);
  });

  it('validates scale, stroke width, aspect ratio, and font size bounds', () => {
    assert.equal(clampStampScale(0.01), MIN_STAMP_SCALE);
    assert.equal(clampStampScale(99), MAX_STAMP_SCALE);
    assert.equal(clampStampScale(1.234), 1.23);

    assert.equal(clampStrokeWidth(0), MIN_STROKE_WIDTH);
    assert.equal(clampStrokeWidth(25), MAX_STROKE_WIDTH);
    assert.equal(clampStrokeWidth(3.26), 3.3);

    assert.equal(fitImageAspectRatio(640, 200), 3.2);
    assert.equal(fitImageAspectRatio(0, 100), 3.2);
    assert.equal(fitImageAspectRatio(5000, 10), 8);
    assert.equal(fitImageAspectRatio(10, 5000), 0.35);

    assert.equal(computeFontSizePt({ fontSizePt: 12, scale: 1.5 }), 18);
    assert.equal(computeFontSizePt({ fontSizePt: 40, scale: 2 }), 48);
    assert.equal(computeFontSizePt({ fontSizePt: 4, scale: 0.5 }), 6);
  });

  it('supports stamp list CRUD, page filtering, nudging, counting, and max item cap', () => {
    let list: StampItem[] = [];
    const s1 = createStampItem('signature', 0, 's1', { xPct: 0.3, yPct: 0.8, color: INK_COLORS[1] });
    const s2 = createStampItem('date', 1, 's2', { xPct: 0.7, yPct: 0.2, text: '2026-12-21' });
    const s3 = createStampItem('check', 0, 's3', { xPct: 0.1, yPct: 0.5 });

    list = addStampItem(list, s1);
    list = addStampItem(list, s2);
    list = addStampItem(list, s3);

    assert.equal(list.length, 3);
    assert.equal(filterStampsByPage(list, 0).length, 2);
    assert.equal(filterStampsByPage(list, 1).length, 1);

    list = nudgeStampItem(list, 's1', 0.05, -0.1);
    const moved = list.find((item) => item.id === 's1');
    assert.ok(moved);
    assert.equal(moved.xPct, 0.35);
    assert.equal(moved.yPct, 0.7);

    // Invalid hex color keeps existing valid color
    list = updateStampItem(list, 's1', { color: 'not-a-color', scale: 1.5 });
    const updated = list.find((item) => item.id === 's1');
    assert.ok(updated);
    assert.equal(updated.color, INK_COLORS[1]);
    assert.equal(updated.scale, 1.5);

    const counts = countStampsByKind(list);
    assert.equal(counts.signature, 1);
    assert.equal(counts.date, 1);
    assert.equal(counts.check, 1);
    assert.equal(counts.initials, 0);
    assert.equal(counts.text, 0);

    list = removeStampItem(list, 's2');
    assert.equal(list.length, 2);

    // Enforce MAX_STAMP_ITEMS cap
    let full: StampItem[] = [];
    for (let i = 0; i < MAX_STAMP_ITEMS + 5; i += 1) {
      full = addStampItem(full, createStampItem('check', 0, `item-${i}`));
    }
    assert.equal(full.length, MAX_STAMP_ITEMS);
  });

  it('sanitizes filenames and avoids duplicating the -signed suffix', () => {
    assert.equal(sanitizeOutputFilename('  My Contract: v2?.pdf  '), 'My-Contract-v2.pdf');
    assert.equal(sanitizeOutputFilename('   '), 'document-signed.pdf');
    assert.equal(buildSignedOutputFilename('nda.pdf'), 'nda-signed.pdf');
    assert.equal(buildSignedOutputFilename('nda-signed.pdf'), 'nda-signed.pdf');
    assert.equal(buildSignedOutputFilename(''), 'document-signed.pdf');
  });

  it('detects non-WinAnsi Unicode characters including Vietnamese diacritics', () => {
    assert.equal(detectNonWinAnsiChars('Alex Rivera - 2026-12-21'), false);
    assert.equal(detectNonWinAnsiChars('Café Résumé'), false);
    assert.equal(detectNonWinAnsiChars('Nguyễn Minh Anh'), true);
    assert.equal(detectNonWinAnsiChars('✓'), true);
  });

  it('converts hex ink colors and formats initials, dates, and coordinates', () => {
    assert.deepEqual(hexToRgb01('#1d4ed8'), { r: 0.1137, g: 0.3059, b: 0.8471 });
    assert.deepEqual(hexToRgb01('invalid'), { r: 0.06, g: 0.09, b: 0.16 });

    assert.equal(computeInitialsFromName('  Alex   Rivera  '), 'AR');
    assert.equal(computeInitialsFromName('Nguyễn Minh Anh'), 'NA');
    assert.equal(computeInitialsFromName('Lumi'), 'LU');
    assert.equal(computeInitialsFromName('   '), '');

    assert.equal(formatIsoDate(new Date(2026, 11, 21)), '2026-12-21');
    assert.equal(formatCoordPair(0.3444, 0.8052), '34%, 81%');
  });

  it('keeps all demo agreement guides strictly inside normalized page bounds', () => {
    assert.equal(DEMO_AGREEMENT_GUIDES.length, 5);
    for (const guide of DEMO_AGREEMENT_GUIDES) {
      assert.ok(guide.xPct > 0 && guide.xPct < 1);
      assert.ok(guide.yPct > 0 && guide.yPct < 1);
      assert.ok(guide.widthPct > 0 && guide.widthPct < 1);
      assert.ok(guide.heightPct > 0 && guide.heightPct < 1);
    }
  });
});
