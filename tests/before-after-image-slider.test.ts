import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  buildDiffHeatmapRgba,
  buildEmbedHtml,
  buildExportFilename,
  clamp,
  computeAspectRatioInfo,
  computeDiagonalBeforePolygon,
  computeDiagonalClipSegment,
  computeDiagonalLineEndpoints,
  computeFitRect,
  computeHandlePoint,
  computePixelDiffStats,
  computePositionFromPointer,
  computeSheetLayout,
  computeStageDimensions,
  escapeHtml,
  formatByteSize,
  hexToRgba,
  isSafeImageDataUrl,
  isValidHexColor,
  MAX_FILE_BYTES,
  normalizeHexColor,
  sanitizeFilenameStem,
  stepPositionFromKey,
  validateImageFileMeta,
} from '../src/apps/before-after-image-slider/compare.ts';

function makeRgbaBuffer(width: number, height: number, fill: (x: number, y: number) => [number, number, number]): Uint8ClampedArray {
  const buf = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const [r, g, b] = fill(x, y);
      buf[idx] = r;
      buf[idx + 1] = g;
      buf[idx + 2] = b;
      buf[idx + 3] = 255;
    }
  }
  return buf;
}

describe('before-after-image-slider pure logic', () => {
  it('validates, normalizes, and converts hex colors', () => {
    assert.equal(isValidHexColor('#fff'), true);
    assert.equal(isValidHexColor('#1A2b3c'), true);
    assert.equal(isValidHexColor('#12345'), false);
    assert.equal(isValidHexColor('red'), false);
    assert.equal(normalizeHexColor('#f0a'), '#FF00AA');
    assert.equal(normalizeHexColor('invalid', '#112233'), '#112233');
    assert.equal(hexToRgba('#ffffff', 0.5), 'rgba(255, 255, 255, 0.500)');
    assert.equal(clamp(150, 0, 100), 100);
    assert.equal(clamp(Number.NaN, 5, 10), 5);
  });

  it('validates uploaded image metadata and bounds', () => {
    assert.deepEqual(validateImageFileMeta({ name: 'a.png', type: 'image/png', size: 1024 }), { ok: true });
    assert.deepEqual(validateImageFileMeta({ name: 'b.JPG', type: 'image/jpeg', size: 2048 }), { ok: true });
    assert.deepEqual(validateImageFileMeta({ name: 'c.webp', type: 'image/webp', size: 4096 }), { ok: true });
    assert.deepEqual(validateImageFileMeta({ name: 'd.svg', type: 'image/svg+xml', size: 512 }), { ok: true });
    assert.deepEqual(validateImageFileMeta({ name: 'fallback.webp', type: '', size: 1024 }), { ok: true });

    assert.deepEqual(validateImageFileMeta({ name: 'empty.png', type: 'image/png', size: 0 }), {
      ok: false,
      code: 'empty',
    });
    assert.deepEqual(
      validateImageFileMeta({ name: 'huge.png', type: 'image/png', size: MAX_FILE_BYTES + 1 }),
      { ok: false, code: 'tooLarge' },
    );
    assert.deepEqual(validateImageFileMeta({ name: 'notes.txt', type: 'text/plain', size: 100 }), {
      ok: false,
      code: 'unsupportedType',
    });
  });

  it('computes contain, cover, and stretch fit rects cleanly', () => {
    const stretch = computeFitRect(1000, 500, 800, 800, 'stretch');
    assert.equal(stretch.dstW, 800);
    assert.equal(stretch.dstH, 800);
    assert.equal(stretch.srcW, 1000);
    assert.equal(stretch.srcH, 500);

    const contain = computeFitRect(1600, 800, 800, 800, 'contain');
    assert.equal(contain.dstX, 0);
    assert.equal(contain.dstY, 200);
    assert.equal(contain.dstW, 800);
    assert.equal(contain.dstH, 400);

    const cover = computeFitRect(1600, 800, 800, 800, 'cover');
    assert.equal(cover.dstX, 0);
    assert.equal(cover.dstY, 0);
    assert.equal(cover.srcX, 400);
    assert.equal(cover.srcW, 800);
    assert.equal(cover.srcH, 800);
  });

  it('detects aspect ratio mismatches over 3% and caps stage dimensions', () => {
    const match = computeAspectRatioInfo({ width: 1920, height: 1080 }, { width: 1280, height: 720 });
    assert.equal(match.mismatch, false);
    assert.equal(match.commonWidth, 1920);
    assert.equal(match.commonHeight, 1080);

    const mismatch = computeAspectRatioInfo({ width: 1600, height: 1000 }, { width: 1000, height: 1000 });
    assert.equal(mismatch.mismatch, true);
    assert.ok(mismatch.relativeDiff > 0.35);

    const capped = computeStageDimensions({ width: 6000, height: 4000 }, { width: 6000, height: 4000 }, 2048);
    assert.equal(capped.width, 2048);
    assert.equal(capped.height, 1365);
  });

  it('computes diagonal polygons, segments, and endpoints at extremes and tilted angles', () => {
    assert.deepEqual(computeDiagonalBeforePolygon(1000, 600, 0, 20), []);
    assert.equal(computeDiagonalBeforePolygon(1000, 600, 100, -30).length, 4);

    const halfPoly = computeDiagonalBeforePolygon(1000, 600, 50, 0);
    assert.equal(halfPoly.length, 4);
    assert.ok(halfPoly.every((p) => p.x <= 500.01));

    const diagSeg = computeDiagonalClipSegment(1000, 600, 50, 25);
    assert.ok(diagSeg !== null);
    assert.ok(Math.abs(diagSeg.cx - 500) < 1);
    assert.ok(Math.abs(diagSeg.cy - 300) < 1);

    const negSeg = computeDiagonalClipSegment(1000, 600, 50, -45);
    assert.ok(negSeg !== null);
    assert.equal(computeDiagonalClipSegment(1000, 600, 0, 15), null);
    assert.equal(computeDiagonalClipSegment(1000, 600, 100, 15), null);

    const line = computeDiagonalLineEndpoints(1000, 600, 50, 0);
    assert.equal(line.cx, 500);
    assert.equal(line.cy, 300);
    assert.ok(Math.abs(line.nx - 1) < 1e-6);
  });

  it('maps pointer drag and keyboard navigation including Shift and RTL', () => {
    assert.equal(computePositionFromPointer(250, 300, 1000, 600, 'vertical', 0), 25);
    assert.equal(computePositionFromPointer(500, 150, 1000, 600, 'horizontal', 0), 25);
    assert.equal(computePositionFromPointer(0, 0, 1000, 600, 'diagonal', 30), 0);
    assert.equal(computePositionFromPointer(1000, 600, 1000, 600, 'diagonal', 30), 100);

    const hpH = computeHandlePoint(1000, 600, 'horizontal', 40, 0);
    assert.deepEqual(hpH, { x: 500, y: 240 });

    assert.equal(stepPositionFromKey(50, 'ArrowRight', false, false), 51);
    assert.equal(stepPositionFromKey(50, 'ArrowRight', true, false), 60);
    assert.equal(stepPositionFromKey(50, 'ArrowLeft', false, true), 51);
    assert.equal(stepPositionFromKey(50, 'ArrowUp', true, false), 40);
    assert.equal(stepPositionFromKey(50, 'ArrowDown', false, false), 51);
    assert.equal(stepPositionFromKey(50, 'Home', false, false), 0);
    assert.equal(stepPositionFromKey(50, 'End', false, false), 100);
    assert.equal(stepPositionFromKey(50, 'KeyA', false, false), null);
  });

  it('matches the exact worked example numbers (1920x1080 +20 on right 2/3 & 3896x1176 sheet)', () => {
    const w = 1920;
    const h = 1080;
    const before = makeRgbaBuffer(w, h, () => [100, 100, 100]);
    const after = makeRgbaBuffer(w, h, (x) => (x < 640 ? [100, 100, 100] : [120, 120, 120]));

    const stats = computePixelDiffStats(before, after, w, h, 8);
    assert.equal(stats.pixelCount, 2_073_600);
    assert.equal(stats.changedPixels, 1_382_400);
    assert.equal(stats.changedFraction.toFixed(3), '0.667');
    assert.equal(stats.meanLuminanceDelta.toFixed(2), '13.33');
    assert.equal((stats.meanLuminanceDeltaPct * 100).toFixed(1), '5.2');
    assert.equal(stats.maxLuminanceDelta.toFixed(0), '20');
    assert.equal(stats.rmse.toFixed(2), '16.33');
    assert.ok(stats.psnrDb !== null);
    assert.equal(stats.psnrDb.toFixed(2), '23.87');

    const sheet = computeSheetLayout(1920, 1080, 24, true, 16);
    assert.equal(sheet.totalWidth, 3896);
    assert.equal(sheet.totalHeight, 1176);
    assert.equal(sheet.leftX, 16);
    assert.equal(sheet.leftY, 80);
    assert.equal(sheet.rightX, 1960);
    assert.equal(sheet.rightY, 80);
  });

  it('reports null PSNR and zero delta for identical images', () => {
    const buf = makeRgbaBuffer(40, 30, (x, y) => [x * 4, y * 5, 128]);
    const stats = computePixelDiffStats(buf, buf, 40, 30, 8);
    assert.equal(stats.changedPixels, 0);
    assert.equal(stats.meanLuminanceDelta, 0);
    assert.equal(stats.rmse, 0);
    assert.equal(stats.psnrDb, null);
  });

  it('renders thermal, signed cyan-magenta, and monochrome diff heatmaps', () => {
    const before = makeRgbaBuffer(3, 1, () => [100, 100, 100]);
    const after = makeRgbaBuffer(3, 1, (x) =>
      x === 0 ? [100, 100, 100] : x === 1 ? [160, 160, 160] : [40, 40, 40],
    );

    const signed = buildDiffHeatmapRgba(before, after, 3, 1, 'cyan-magenta', 8, 3);
    // Pixel 1 (brighter) -> cyan (G & B > R)
    assert.ok(signed[5] > signed[4] && signed[6] > signed[4]);
    // Pixel 2 (darker) -> magenta (R & B > G)
    assert.ok(signed[8] > signed[9] && signed[10] > signed[9]);

    const mono = buildDiffHeatmapRgba(before, after, 3, 1, 'mono', 8, 3);
    assert.equal(mono[4], mono[5]);
    assert.equal(mono[5], mono[6]);

    const heat = buildDiffHeatmapRgba(before, after, 3, 1, 'heat', 8, 3);
    assert.equal(heat[3], 255);
    assert.equal(heat[7], 255);
    assert.ok(heat[4] > heat[0]);
  });

  it('formats filenames, byte sizes, escapes HTML, and builds safe standalone embed HTML', () => {
    assert.equal(sanitizeFilenameStem('My Photo (Final).JPG'), 'my-photo-final');
    assert.equal(buildExportFilename('Studio Shot.png', 'split', 'jpeg'), 'studio-shot-split.jpg');
    assert.equal(buildExportFilename('raw.png', 'sheet', 'webp'), 'raw-sheet.webp');
    assert.equal(formatByteSize(0), '0 B');
    assert.equal(formatByteSize(512), '512 B');
    assert.equal(formatByteSize(2048), '2.0 KB');
    assert.equal(formatByteSize(2 * 1024 * 1024), '2.00 MB');

    assert.equal(escapeHtml('<script>"x"</script>'), '&lt;script&gt;&quot;x&quot;&lt;/script&gt;');
    assert.equal(isSafeImageDataUrl('data:image/webp;base64,UklGRh4='), true);
    assert.equal(isSafeImageDataUrl('javascript:alert(1)'), false);

    const html = buildEmbedHtml({
      title: 'Demo <Compare>',
      beforeLabel: 'Raw "A"',
      afterLabel: 'Graded <B>',
      beforeDataUrl: 'data:image/png;base64,AAAA',
      afterDataUrl: 'javascript:alert(1)',
      initialPositionPct: 45,
      dividerColor: '#fff',
      dividerWidth: 3,
      aspectRatio: 1.6,
      labelBgColor: '#0f172a',
      labelOpacityPct: 80,
      labelFontPx: 14,
      labelPosition: 'top',
    });

    assert.ok(html.includes('Demo &lt;Compare&gt;'));
    assert.ok(html.includes('Raw &quot;A&quot;'));
    assert.ok(html.includes('Graded &lt;B&gt;'));
    assert.ok(html.includes('data:image/png;base64,AAAA'));
    assert.ok(!html.includes('javascript:alert(1)'));
    assert.ok(html.includes('role="slider"'));
    assert.ok(!html.includes('http://') && !html.includes('https://'));
  });

  it('maintains 1:1 EN/VI locale ui key parity with zero empty strings or TODOs', () => {
    const enPath = path.resolve('src/apps/before-after-image-slider/locales/en.json');
    const viPath = path.resolve('src/apps/before-after-image-slider/locales/vi.json');
    const en = JSON.parse(fs.readFileSync(enPath, 'utf8')) as {
      title: string;
      description: string;
      steps: string[];
      example: string;
      faqs: { q: string; a: string }[];
      ui: Record<string, string>;
    };
    const vi = JSON.parse(fs.readFileSync(viPath, 'utf8')) as typeof en;

    const enKeys = Object.keys(en.ui).sort();
    const viKeys = Object.keys(vi.ui).sort();
    assert.deepEqual(enKeys, viKeys);
    assert.equal(en.steps.length, 3);
    assert.equal(vi.steps.length, 3);
    assert.ok(en.faqs.length >= 2);
    assert.ok(vi.faqs.length >= 2);

    for (const [k, v] of Object.entries(en.ui)) {
      assert.ok(v.trim().length > 0, `Empty EN ui.${k}`);
      assert.ok(!/todo|noindex/i.test(v), `Forbidden marker in EN ui.${k}`);
    }
    for (const [k, v] of Object.entries(vi.ui)) {
      assert.ok(v.trim().length > 0, `Empty VI ui.${k}`);
      assert.ok(!/todo|noindex/i.test(v), `Forbidden marker in VI ui.${k}`);
    }
  });
});
