import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  applyCenterSnap,
  buildCanvasFontCss,
  buildTemplateLayers,
  clamp,
  computeCanvasLayout,
  computeExportDimensions,
  computeLayerBoxBounds,
  computeLayerDragUpdate,
  contrastRatio,
  countActiveWords,
  createBlankLayer,
  fitTextToBox,
  formatByteSize,
  getExportExtension,
  getExportMime,
  getTemplateSpec,
  hexToRgb,
  hexToRgba,
  hitTestLayer,
  isValidHexColor,
  MAX_EXPORT_DIMENSION,
  MAX_LAYERS,
  MAX_UPLOAD_BYTES,
  normalizeHexColor,
  relativeLuminance,
  sanitizeFilename,
  TEMPLATE_IDS,
  validateImageFileMeta,
  wrapTextLines,
} from '../src/apps/meme-generator/meme.ts';

const fixedMeasure = (charWidth: number) => (text: string) => text.length * charWidth;

describe('meme-generator templates and specs', () => {
  it('exposes exactly 6 distinct original procedural templates', () => {
    assert.equal(TEMPLATE_IDS.length, 6);
    assert.equal(new Set(TEMPLATE_IDS).size, 6);

    for (const id of TEMPLATE_IDS) {
      const spec = getTemplateSpec(id);
      assert.equal(spec.id, id);
      assert.ok(spec.width >= 600);
      assert.ok(spec.height >= 600);
      assert.ok(spec.slots.length >= 1 && spec.slots.length <= MAX_LAYERS);
    }
  });

  it('builds template layers with localized text keys and bar-adjusted coordinates', () => {
    const layers = buildTemplateLayers(
      'modern-caption-header',
      (key) => `LOC:${key}`,
      'header-top',
      22,
    );
    assert.equal(layers.length, 1);
    assert.equal(layers[0].text, 'LOC:sampleHeaderCaption');
    // Header bar should center the caption near top strip (~9% of total height)
    assert.ok(layers[0].yPct > 5 && layers[0].yPct < 15);
  });

  it('shifts classic overlay slots downward when header-top is enabled', () => {
    const overlay = buildTemplateLayers(
      'top-bottom-classic',
      (k) => k,
      'classic-overlay',
      20,
    );
    const withBar = buildTemplateLayers('top-bottom-classic', (k) => k, 'header-top', 20);
    assert.ok(withBar[0].yPct > overlay[0].yPct);
  });
});

describe('worked example verification', () => {
  it('matches exact dimensions and contrast values documented in locale copy', () => {
    // 1200 x 900 photo with Modern Header Top bar set to 22%
    const layout = computeCanvasLayout(1200, 900, 'header-top', 22);
    assert.equal(layout.barHeight, 198);
    assert.equal(layout.canvasWidth, 1200);
    assert.equal(layout.canvasHeight, 1098);
    assert.equal(layout.imageX, 0);
    assert.equal(layout.imageY, 198);

    // 2x export dimensions
    const exp = computeExportDimensions(layout.canvasWidth, layout.canvasHeight, 2);
    assert.equal(exp.width, 2400);
    assert.equal(exp.height, 2196);
    assert.equal(exp.effectiveScale, 2);
    assert.equal(exp.wasCapped, false);

    // Pure white #FFFFFF against dark stroke #111111 contrast ratio
    const ratio = contrastRatio('#FFFFFF', '#111111');
    assert.equal(ratio.toFixed(2), '18.88');
  });
});

describe('canvas layout and export scaling bounds', () => {
  it('handles classic-overlay with zero caption bar', () => {
    const layout = computeCanvasLayout(1000, 750, 'classic-overlay', 25);
    assert.equal(layout.barHeight, 0);
    assert.equal(layout.canvasWidth, 1000);
    assert.equal(layout.canvasHeight, 750);
    assert.equal(layout.imageY, 0);
  });

  it('positions header-bottom directly below the image', () => {
    const layout = computeCanvasLayout(1000, 800, 'header-bottom', 20);
    assert.equal(layout.imageY, 0);
    assert.equal(layout.barY, 800);
    assert.equal(layout.barHeight, 160);
    assert.equal(layout.canvasHeight, 960);
  });

  it('caps oversized 2x export dimensions at MAX_EXPORT_DIMENSION', () => {
    const exp = computeExportDimensions(3000, 2000, 2);
    assert.equal(exp.wasCapped, true);
    assert.equal(exp.width, MAX_EXPORT_DIMENSION);
    assert.equal(exp.height, Math.round(4000 * (MAX_EXPORT_DIMENSION / 6000)));
    assert.ok(exp.effectiveScale < 2);
  });

  it('returns correct MIME types and extensions', () => {
    assert.equal(getExportMime('png'), 'image/png');
    assert.equal(getExportMime('jpeg'), 'image/jpeg');
    assert.equal(getExportMime('webp'), 'image/webp');
    assert.equal(getExportExtension('png'), 'png');
    assert.equal(getExportExtension('jpeg'), 'jpg');
    assert.equal(getExportExtension('webp'), 'webp');
  });
});

describe('filename sanitization and file validation', () => {
  it('sanitizes unsafe filesystem characters and extensions cleanly', () => {
    assert.equal(sanitizeFilename('My Cool Meme?.png', 'webp'), 'My-Cool-Meme.webp');
    assert.equal(sanitizeFilename('  ///:::***  ', 'jpeg'), 'meme.jpg');
    assert.equal(sanitizeFilename('photo-final.JPEG', 'png'), 'photo-final.png');
  });

  it('truncates overly long filenames to 64 base characters', () => {
    const long = 'a'.repeat(120);
    const out = sanitizeFilename(long, 'png');
    assert.equal(out.length, 64 + 4);
  });

  it('validates uploaded image metadata accurately', () => {
    assert.equal(validateImageFileMeta({ name: 'pic.png', type: 'image/png', size: 1024 }), null);
    assert.equal(validateImageFileMeta({ name: 'pic.JPG', type: '', size: 2048 }), null);
    assert.equal(validateImageFileMeta({ name: 'empty.png', type: 'image/png', size: 0 }), 'empty');
    assert.equal(
      validateImageFileMeta({ name: 'huge.png', type: 'image/png', size: MAX_UPLOAD_BYTES + 1 }),
      'too-large',
    );
    assert.equal(
      validateImageFileMeta({ name: 'notes.pdf', type: 'application/pdf', size: 1024 }),
      'bad-type',
    );
  });

  it('formats byte sizes cleanly', () => {
    assert.equal(formatByteSize(0), '0 B');
    assert.equal(formatByteSize(512), '512 B');
    assert.equal(formatByteSize(2048), '2.0 KB');
    assert.equal(formatByteSize(2 * 1024 * 1024), '2.00 MB');
  });
});

describe('color parsing and contrast helpers', () => {
  it('validates and normalizes 3- and 6-digit hex colors', () => {
    assert.equal(isValidHexColor('#fff'), true);
    assert.equal(isValidHexColor('0ea5e9'), true);
    assert.equal(isValidHexColor('#12345'), false);
    assert.equal(isValidHexColor('orange'), false);
    assert.equal(normalizeHexColor('#f0a'), '#FF00AA');
    assert.equal(normalizeHexColor('invalid', '#222222'), '#222222');
  });

  it('converts hex to RGB/RGBA and computes WCAG luminance', () => {
    assert.deepEqual(hexToRgb('#0F172A'), { r: 15, g: 23, b: 42 });
    assert.equal(hexToRgba('#FFFFFF', 75), 'rgba(255, 255, 255, 0.75)');
    assert.equal(relativeLuminance('#000000'), 0);
    assert.equal(relativeLuminance('#FFFFFF'), 1);
    assert.equal(contrastRatio('#FFFFFF', '#000000'), 21);
  });
});

describe('text wrapping and auto-shrink fitting', () => {
  it('wraps words respecting maxWidth and uppercase option', () => {
    const lines = wrapTextLines(
      'hello world from meme studio',
      120,
      fixedMeasure(10),
      true,
    );
    assert.deepEqual(lines, ['HELLO WORLD', 'FROM MEME', 'STUDIO']);
  });

  it('preserves explicit newlines and hard-breaks overly long single words', () => {
    const lines = wrapTextLines('top\nSUPERCALIFRAGILISTIC', 60, fixedMeasure(10), false);
    assert.equal(lines[0], 'top');
    assert.ok(lines.length >= 4);
    assert.ok(lines.every((l) => l.length <= 6));
  });

  it('auto-shrinks font size until text fits both width and height constraints', () => {
    const fitted = fitTextToBox({
      text: 'This is a deliberately long meme caption that should shrink cleanly inside its panel',
      maxWidthPx: 220,
      maxHeightPx: 90,
      baseFontSize: 48,
      autoShrink: true,
      measureAtSize: (sizePx, line) => line.length * (sizePx * 0.55),
    });
    assert.equal(fitted.didShrink, true);
    assert.ok(fitted.fontSize < 48);
    assert.ok(fitted.maxLineWidthPx <= 220);
    assert.ok(fitted.totalHeightPx <= 90);
  });

  it('keeps base font size when autoShrink is disabled', () => {
    const fitted = fitTextToBox({
      text: 'Very long line that stays at requested size',
      maxWidthPx: 140,
      maxHeightPx: 40,
      baseFontSize: 44,
      autoShrink: false,
      measureAtSize: (sizePx, line) => line.length * (sizePx * 0.6),
    });
    assert.equal(fitted.didShrink, false);
    assert.equal(fitted.fontSize, 44);
  });
});

describe('layer bounds, rotation hit-testing, and center snap guides', () => {
  it('computes rotated bounding box expansion accurately', () => {
    const unrotated = computeLayerBoxBounds(
      { id: 'a', xPct: 50, yPct: 50, widthPct: 50, rotationDeg: 0, pillBg: false },
      1000,
      1000,
      { maxLineWidthPx: 200, totalHeightPx: 60, fontSize: 40 },
    );
    const rotated = computeLayerBoxBounds(
      { id: 'a', xPct: 50, yPct: 50, widthPct: 50, rotationDeg: 45, pillBg: false },
      1000,
      1000,
      { maxLineWidthPx: 200, totalHeightPx: 60, fontSize: 40 },
    );
    const rad = (45 * Math.PI) / 180;
    const expectedWidth =
      unrotated.boxWidth * Math.abs(Math.cos(rad)) +
      unrotated.boxHeight * Math.abs(Math.sin(rad));
    const expectedHeight =
      unrotated.boxWidth * Math.abs(Math.sin(rad)) +
      unrotated.boxHeight * Math.abs(Math.cos(rad));
    assert.ok(rotated.rotatedHeight > unrotated.boxHeight);
    assert.ok(Math.abs(rotated.rotatedWidth - expectedWidth) < 0.001);
    assert.ok(Math.abs(rotated.rotatedHeight - expectedHeight) < 0.001);
  });

  it('hit-tests topmost layer and respects rotation transform', () => {
    const bottom = computeLayerBoxBounds(
      { id: 'bottom', xPct: 50, yPct: 50, widthPct: 60, rotationDeg: 0, pillBg: false },
      1000,
      1000,
      { maxLineWidthPx: 300, totalHeightPx: 80, fontSize: 40 },
    );
    const top = computeLayerBoxBounds(
      { id: 'top', xPct: 50, yPct: 50, widthPct: 40, rotationDeg: 45, pillBg: false },
      1000,
      1000,
      { maxLineWidthPx: 200, totalHeightPx: 50, fontSize: 40 },
    );
    // Center hits topmost
    assert.equal(hitTestLayer(500, 500, [bottom, top])?.id, 'top');
    // Far right on horizontal axis misses rotated top bar and hits bottom
    assert.equal(hitTestLayer(620, 500, [bottom, top])?.id, 'bottom');
    // Completely outside returns null
    assert.equal(hitTestLayer(50, 50, [bottom, top]), null);
  });

  it('snaps coordinates to canvas center within threshold', () => {
    const snapped = applyCenterSnap(508, 390, 1000, 800, 14);
    assert.equal(snapped.xPx, 500);
    assert.equal(snapped.yPx, 400);
    assert.equal(snapped.snappedX, true);
    assert.equal(snapped.snappedY, true);

    const unsnapped = applyCenterSnap(540, 440, 1000, 800, 14);
    assert.equal(unsnapped.xPx, 540);
    assert.equal(unsnapped.yPx, 440);
    assert.equal(unsnapped.snappedX, false);
    assert.equal(unsnapped.snappedY, false);
  });

  it('clamps drag updates within canvas safe bounds and snaps to center', () => {
    const out = computeLayerDragUpdate(100, 100, -500, -500, 1000, 1000, 14);
    assert.equal(out.xPct, 2);
    assert.equal(out.yPct, 2);

    const centered = computeLayerDragUpdate(400, 400, 96, 105, 1000, 1000, 14);
    assert.equal(centered.xPct, 50);
    assert.equal(centered.yPct, 50);
    assert.equal(centered.snappedX, true);
    assert.equal(centered.snappedY, true);
  });
});

describe('utility helpers', () => {
  it('builds canvas CSS font strings and counts words cleanly', () => {
    assert.match(buildCanvasFontCss('impact', 64, true, false), /^normal 700 64px Impact/);
    assert.match(buildCanvasFontCss('serif', 32, false, true), /^italic 400 32px Georgia/);
    assert.equal(countActiveWords('   hello   world  '), 2);
    assert.equal(countActiveWords('   '), 0);
    assert.equal(clamp(150, 0, 100), 100);
    assert.equal(clamp(Number.NaN, 5, 10), 5);
  });

  it('creates valid blank layers with bounded defaults', () => {
    const layer = createBlankLayer('l1', 'New caption', 2);
    assert.equal(layer.id, 'l1');
    assert.equal(layer.text, 'New caption');
    assert.equal(layer.strokeWidth, 5);
    assert.equal(layer.autoShrink, true);
  });
});
