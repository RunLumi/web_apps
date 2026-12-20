import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ANCHOR_POSITIONS,
  computeAnchorCenter,
  computeImageDrawSize,
  computeRotatedOrigin,
  computeTiledCenters,
  computeWatermarkPlacements,
  detectImageFormat,
  estimateTextBox,
  expandWatermarkTokens,
  MAX_WATERMARK_TEXT_LENGTH,
  parseHexColor,
  parsePageRange,
  sanitizeBaseFilename,
  sanitizeOutputFilename,
  sanitizeWinAnsi,
  summarizeWatermarkPlan,
  validateWatermarkText,
  type PageDimensions,
} from '../src/apps/pdf-watermark-tool/watermark.ts';

const LETTER: PageDimensions = { width: 612, height: 792 };

describe('parsePageRange', () => {
  it('handles built-in range presets', () => {
    assert.deepEqual(parsePageRange('all', '', 5), { ok: true, pages: [1, 2, 3, 4, 5] });
    assert.deepEqual(parsePageRange('odd', '', 5), { ok: true, pages: [1, 3, 5] });
    assert.deepEqual(parsePageRange('even', '', 5), { ok: true, pages: [2, 4] });
    assert.deepEqual(parsePageRange('even', '', 1), { ok: true, pages: [] });
    assert.deepEqual(parsePageRange('first', '', 5), { ok: true, pages: [1] });
    assert.deepEqual(parsePageRange('skipFirst', '', 3), { ok: true, pages: [2, 3] });
    assert.deepEqual(parsePageRange('skipFirst', '', 1), { ok: true, pages: [] });
  });

  it('parses custom ranges, sorts, and deduplicates', () => {
    assert.deepEqual(parsePageRange('custom', '1-3, 5', 6), { ok: true, pages: [1, 2, 3, 5] });
    assert.deepEqual(parsePageRange('custom', '5, 2-4, 3, 1', 5), { ok: true, pages: [1, 2, 3, 4, 5] });
    assert.deepEqual(parsePageRange('custom', ' 2 - 3 ', 4), { ok: true, pages: [2, 3] });
  });

  it('rejects invalid custom ranges and page counts', () => {
    assert.deepEqual(parsePageRange('custom', '   ', 5), { ok: false, reason: 'empty' });
    assert.deepEqual(parsePageRange('custom', '1,,3', 5), { ok: false, reason: 'syntax' });
    assert.deepEqual(parsePageRange('custom', '1-', 5), { ok: false, reason: 'syntax' });
    assert.deepEqual(parsePageRange('custom', '-3', 5), { ok: false, reason: 'syntax' });
    assert.deepEqual(parsePageRange('custom', 'abc', 5), { ok: false, reason: 'syntax' });
    assert.deepEqual(parsePageRange('custom', '1-2-3', 5), { ok: false, reason: 'syntax' });
    assert.deepEqual(parsePageRange('custom', '0', 5), { ok: false, reason: 'outOfRange' });
    assert.deepEqual(parsePageRange('custom', '1-7', 5), { ok: false, reason: 'outOfRange' });
    assert.deepEqual(parsePageRange('custom', '5-2', 5), { ok: false, reason: 'reversed' });
    assert.deepEqual(parsePageRange('all', '', 0), { ok: false, reason: 'outOfRange' });
  });
});

describe('computeAnchorCenter', () => {
  it('computes exact unrotated 9-point anchor coordinates with margin', () => {
    const w = 120;
    const h = 40;
    const margin = 36;

    assert.deepEqual(computeAnchorCenter('TL', LETTER, w, h, margin, 0), { x: 96, y: 736 });
    assert.deepEqual(computeAnchorCenter('TC', LETTER, w, h, margin, 0), { x: 306, y: 736 });
    assert.deepEqual(computeAnchorCenter('TR', LETTER, w, h, margin, 0), { x: 516, y: 736 });
    assert.deepEqual(computeAnchorCenter('ML', LETTER, w, h, margin, 0), { x: 96, y: 396 });
    assert.deepEqual(computeAnchorCenter('MC', LETTER, w, h, margin, 0), { x: 306, y: 396 });
    assert.deepEqual(computeAnchorCenter('MR', LETTER, w, h, margin, 0), { x: 516, y: 396 });
    assert.deepEqual(computeAnchorCenter('BL', LETTER, w, h, margin, 0), { x: 96, y: 56 });
    assert.deepEqual(computeAnchorCenter('BC', LETTER, w, h, margin, 0), { x: 306, y: 56 });
    assert.deepEqual(computeAnchorCenter('BR', LETTER, w, h, margin, 0), { x: 516, y: 56 });
  });

  it('keeps rotated stamps inside page margins across all 9 anchors', () => {
    for (const pos of ANCHOR_POSITIONS) {
      const center = computeAnchorCenter(pos, LETTER, 100, 30, 24, 90);
      assert.ok(center.x >= 24 && center.x <= LETTER.width - 24, `x out of bounds for ${pos}`);
      assert.ok(center.y >= 24 && center.y <= LETTER.height - 24, `y out of bounds for ${pos}`);
    }
    // Rotated 90 deg: effective width = 30, effective height = 100 -> TL center = (24+15, 792-24-50)
    assert.deepEqual(computeAnchorCenter('TL', LETTER, 100, 30, 24, 90), { x: 39, y: 718 });
  });
});

describe('computeTiledCenters', () => {
  it('computes exact grid count and top-left-to-bottom-right centers', () => {
    const cells = computeTiledCenters(LETTER, 2, 3, 36, 24, 24);
    assert.equal(cells.length, 6);
    assert.deepEqual(cells[0], { centerX: 118, centerY: 582, row: 0, col: 0 });
    assert.deepEqual(cells[1], { centerX: 306, centerY: 582, row: 0, col: 1 });
    assert.deepEqual(cells[2], { centerX: 494, centerY: 582, row: 0, col: 2 });
    assert.deepEqual(cells[3], { centerX: 118, centerY: 210, row: 1, col: 0 });
    assert.deepEqual(cells[4], { centerX: 306, centerY: 210, row: 1, col: 1 });
    assert.deepEqual(cells[5], { centerX: 494, centerY: 210, row: 1, col: 2 });
  });

  it('clamps out-of-range row/col counts safely', () => {
    const minCells = computeTiledCenters(LETTER, 0, -5, 20, 10, 10);
    assert.equal(minCells.length, 1);
    const maxCells = computeTiledCenters(LETTER, 99, 99, 0, 0, 0);
    assert.equal(maxCells.length, 64); // 8 * 8
  });
});

describe('computeRotatedOrigin', () => {
  it('maps rotated bottom-left origin back to the exact target center', () => {
    const cx = 306;
    const cy = 396;
    const w = 180;
    const h = 36;

    for (const deg of [0, 90, -90, -45, 45, -30, 17]) {
      const origin = computeRotatedOrigin(cx, cy, w, h, deg);
      const rad = (deg * Math.PI) / 180;
      const reconstructedCx = origin.x + (w / 2) * Math.cos(rad) - (h / 2) * Math.sin(rad);
      const reconstructedCy = origin.y + (w / 2) * Math.sin(rad) + (h / 2) * Math.cos(rad);
      assert.ok(Math.abs(reconstructedCx - cx) < 0.01, `centerX mismatch at ${deg} deg`);
      assert.ok(Math.abs(reconstructedCy - cy) < 0.01, `centerY mismatch at ${deg} deg`);
    }
  });
});

describe('parseHexColor', () => {
  it('parses 3-digit and 6-digit hex strings with or without #', () => {
    assert.deepEqual(parseHexColor('#dc2626'), {
      ok: true,
      hex: '#dc2626',
      rgb: { r: 0.8627, g: 0.149, b: 0.149 },
    });
    assert.deepEqual(parseHexColor('FFF'), {
      ok: true,
      hex: '#ffffff',
      rgb: { r: 1, g: 1, b: 1 },
    });
    assert.deepEqual(parseHexColor(' #000000 '), {
      ok: true,
      hex: '#000000',
      rgb: { r: 0, g: 0, b: 0 },
    });
  });

  it('rejects invalid hex strings', () => {
    assert.deepEqual(parseHexColor(''), { ok: false });
    assert.deepEqual(parseHexColor('#12'), { ok: false });
    assert.deepEqual(parseHexColor('#12345'), { ok: false });
    assert.deepEqual(parseHexColor('#zzzzzz'), { ok: false });
    assert.deepEqual(parseHexColor('red'), { ok: false });
  });
});

describe('sanitizeWinAnsi & expandWatermarkTokens', () => {
  it('transliterates Vietnamese accents, smart punctuation, and unsupported symbols', () => {
    assert.equal(sanitizeWinAnsi('Tài liệu Mật — “Độc quyền”…'), 'Tai lieu Mat - "Doc quyen"...');
    assert.equal(sanitizeWinAnsi('Hello\u00A0World’s #1'), "Hello World's #1");
    assert.equal(sanitizeWinAnsi('OK ✅'), 'OK ?');
  });

  it('expands {page} and {total} tokens accurately', () => {
    assert.equal(
      expandWatermarkTokens('CONFIDENTIAL - {page}/{total}', 2, 3),
      'CONFIDENTIAL - 2/3',
    );
    assert.equal(
      expandWatermarkTokens('Page {page} of {total} ({other})', 1, 10),
      'Page 1 of 10 ({other})',
    );
    assert.equal(expandWatermarkTokens('{page}/{total}', 0, -4), '1/1');
  });
});

describe('computeWatermarkPlacements & image helpers', () => {
  it('clamps diagonal rotation to -45..+45 degrees', () => {
    const clamped = computeWatermarkPlacements(LETTER, 100, 30, {
      placement: 'diagonal',
      anchor: 'MC',
      rotationDeg: -80,
      marginPt: 36,
      tileRows: 2,
      tileCols: 3,
      tileGapX: 24,
      tileGapY: 24,
    });
    assert.equal(clamped.length, 1);
    assert.equal(clamped[0].rotationDeg, -45);
    assert.equal(clamped[0].centerX, 306);
    assert.equal(clamped[0].centerY, 396);
  });

  it('scales image proportionally and caps height at 95% of page height', () => {
    const wide = computeImageDrawSize(400, 200, LETTER, 50);
    assert.deepEqual(wide, { width: 306, height: 153 });

    const tall = computeImageDrawSize(100, 1000, LETTER, 50);
    assert.equal(tall.height, 752.4); // 792 * 0.95
    assert.equal(tall.width, 75.24);
  });

  it('detects PNG and JPEG formats from magic bytes', () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
    const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00]);
    const bad = new Uint8Array([0x25, 0x50, 0x44, 0x46]);
    assert.equal(detectImageFormat(png), 'png');
    assert.equal(detectImageFormat(jpg), 'jpeg');
    assert.equal(detectImageFormat(bad), null);
    assert.equal(detectImageFormat(new Uint8Array([])), null);
  });
});

describe('validation, filenames, and worked example', () => {
  it('validates watermark text and sanitizes output filenames', () => {
    assert.deepEqual(validateWatermarkText('   '), { ok: false, reason: 'empty' });
    assert.deepEqual(validateWatermarkText('a'.repeat(MAX_WATERMARK_TEXT_LENGTH + 1)), {
      ok: false,
      reason: 'tooLong',
    });
    assert.deepEqual(validateWatermarkText('  DRAFT  '), { ok: true, value: 'DRAFT' });

    assert.equal(sanitizeBaseFilename('C:\\docs\\Q4 Proposal.pdf'), 'Q4-Proposal');
    assert.equal(
      sanitizeOutputFilename('project-proposal-sample.pdf'),
      'project-proposal-sample-watermarked.pdf',
    );
    assert.ok(estimateTextBox('CONFIDENTIAL', 48, true).width > 0);
  });

  it('matches the documented worked example numbers exactly', () => {
    const range = parsePageRange('skipFirst', '', 3);
    assert.deepEqual(range, { ok: true, pages: [2, 3] });

    const color = parseHexColor('#dc2626');
    assert.equal(color.ok, true);
    if (color.ok) {
      assert.deepEqual(color.rgb, { r: 0.8627, g: 0.149, b: 0.149 });
    }

    const summary = summarizeWatermarkPlan(3, range.ok ? range.pages : [], 'tiled', 2, 3);
    assert.deepEqual(summary, {
      targetedPages: 2,
      skippedPages: 1,
      stampsPerPage: 6,
      totalStamps: 12,
    });

    assert.equal(
      expandWatermarkTokens('CONFIDENTIAL - {page}/{total}', 2, 3),
      'CONFIDENTIAL - 2/3',
    );
    assert.equal(
      expandWatermarkTokens('CONFIDENTIAL - {page}/{total}', 3, 3),
      'CONFIDENTIAL - 3/3',
    );
  });
});
