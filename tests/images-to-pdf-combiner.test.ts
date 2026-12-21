import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  computeGridShape,
  computePdfLayout,
  createDefaultConfig,
  duplicateItem,
  effectiveDimensions,
  estimateImagePdfBytes,
  formatTemplate,
  inferMimeFromFilename,
  isSupportedImageMime,
  MAX_IMAGES,
  PAGE_PRESETS,
  removeItem,
  reorderItems,
  reverseItems,
  rotateAngle,
  sanitizeOutputBasename,
  sanitizeWinAnsi,
  sortItemsByFilename,
  stripExtension,
  toPdfBottomY,
  validateConfig,
  type ImageItemMeta,
} from '../src/apps/images-to-pdf-combiner/layout.ts';

function makeDemoImages(): ImageItemMeta[] {
  return [
    {
      id: '1',
      filename: '01-architectural-study.png',
      mimeType: 'image/png',
      sizeBytes: 180000,
      widthPx: 1200,
      heightPx: 900,
      rotation: 0,
      isDemo: true,
    },
    {
      id: '2',
      filename: '02-botanical-specimen.png',
      mimeType: 'image/png',
      sizeBytes: 160000,
      widthPx: 900,
      heightPx: 1200,
      rotation: 0,
      isDemo: true,
    },
    {
      id: '3',
      filename: '03-typographic-poster.png',
      mimeType: 'image/png',
      sizeBytes: 108000,
      widthPx: 1080,
      heightPx: 1080,
      rotation: 0,
      isDemo: true,
    },
  ];
}

describe('images-to-pdf-combiner layout engine', () => {
  it('matches the worked example under default US Letter Auto Contain settings', () => {
    const imgs = makeDemoImages();
    const cfg = createDefaultConfig();
    const plan = computePdfLayout(imgs, cfg);

    assert.equal(plan.totalImages, 3);
    assert.equal(plan.totalPages, 3);
    assert.equal(plan.marginPt, 36);
    assert.equal(plan.estimatedBytes, 452750);

    // Page 1: 4:3 landscape flips Letter to 792x612
    const p1 = plan.pages[0]!;
    assert.equal(p1.pageWidthPt, 792);
    assert.equal(p1.pageHeightPt, 612);
    assert.equal(p1.isLandscape, true);
    assert.deepEqual(p1.placements[0]!.drawRect, { x: 48, y: 36, w: 696, h: 522 });
    assert.equal(p1.placements[0]!.effectiveDpi, 124);
    assert.equal(p1.placements[0]!.isClipped, false);

    // Page 2: 3:4 portrait stays 612x792
    const p2 = plan.pages[1]!;
    assert.equal(p2.pageWidthPt, 612);
    assert.equal(p2.pageHeightPt, 792);
    assert.equal(p2.isLandscape, false);
    assert.deepEqual(p2.placements[0]!.drawRect, { x: 42.75, y: 36, w: 526.5, h: 702 });
    assert.equal(p2.placements[0]!.effectiveDpi, 123);

    // Page 3: 1:1 square stays portrait 612x792
    const p3 = plan.pages[2]!;
    assert.equal(p3.pageWidthPt, 612);
    assert.equal(p3.pageHeightPt, 792);
    assert.deepEqual(p3.placements[0]!.drawRect, { x: 36, y: 117, w: 540, h: 540 });
    assert.equal(p3.placements[0]!.effectiveDpi, 144);
  });

  it('matches the worked example under A4 Portrait 4-up JPEG 80% / 150 DPI', () => {
    const imgs = makeDemoImages();
    const cfg = {
      ...createDefaultConfig(),
      pageSize: 'a4' as const,
      orientation: 'portrait' as const,
      gridMode: 4 as const,
      marginPreset: 'narrow' as const,
      showCaptions: true,
      compressionMode: 'jpeg' as const,
      jpegQuality: 80,
      maxDpi: 150 as const,
    };
    const plan = computePdfLayout(imgs, cfg);

    assert.equal(plan.totalPages, 1);
    const page = plan.pages[0]!;
    assert.equal(page.pageWidthPt, 595.28);
    assert.equal(page.pageHeightPt, 841.89);
    assert.equal(page.gridCols, 2);
    assert.equal(page.gridRows, 2);
    assert.equal(page.placements.length, 3);

    assert.deepEqual(page.placements[0]!.drawRect, { x: 18, y: 101.36, w: 273.64, h: 205.23 });
    assert.equal(page.placements[0]!.outputWidthPx, 570);
    assert.equal(page.placements[0]!.outputHeightPx, 428);
    assert.equal(page.placements[0]!.estimatedImageBytes, 26700);

    assert.deepEqual(page.placements[1]!.drawRect, { x: 303.64, y: 21.55, w: 273.64, h: 364.85 });
    assert.equal(page.placements[1]!.outputWidthPx, 570);
    assert.equal(page.placements[1]!.outputHeightPx, 760);
    assert.equal(page.placements[1]!.estimatedImageBytes, 47411);

    assert.deepEqual(page.placements[2]!.drawRect, { x: 18, y: 467.11, w: 273.64, h: 273.64 });
    assert.equal(page.placements[2]!.outputWidthPx, 570);
    assert.equal(page.placements[2]!.outputHeightPx, 570);
    assert.equal(page.placements[2]!.estimatedImageBytes, 35559);

    assert.equal(plan.estimatedBytes, 113520);
    assert.equal(plan.originalTotalBytes, 448000);
    assert.equal(plan.estimatedSavingsBytes, 334480);
  });

  it('handles empty queue cleanly', () => {
    const plan = computePdfLayout([], createDefaultConfig());
    assert.equal(plan.totalImages, 0);
    assert.equal(plan.totalPages, 0);
    assert.equal(plan.pages.length, 0);
    assert.equal(plan.estimatedBytes, 0);
    assert.equal(plan.warnings.length, 0);
  });

  it('supports fit-to-image sizing with margins and footer', () => {
    const img: ImageItemMeta = {
      id: 'a',
      filename: 'card.jpg',
      mimeType: 'image/jpeg',
      sizeBytes: 90000,
      widthPx: 1500,
      heightPx: 900,
      rotation: 0,
    };
    const cfg = {
      ...createDefaultConfig(),
      pageSize: 'fit' as const,
      marginPreset: 'none' as const,
      showPageNumbers: false,
      showCaptions: false,
      maxDpi: 150 as const,
    };
    const plan = computePdfLayout([img], cfg);
    assert.equal(plan.pages[0]!.pageWidthPt, 720);
    assert.equal(plan.pages[0]!.pageHeightPt, 432);
    assert.equal(plan.pages[0]!.placements[0]!.effectiveDpi, 150);
  });

  it('supports all fixed page presets and 2-up orientation-aware grid shapes', () => {
    assert.deepEqual(computeGridShape(1, false), { cols: 1, rows: 1 });
    assert.deepEqual(computeGridShape(2, false), { cols: 1, rows: 2 });
    assert.deepEqual(computeGridShape(2, true), { cols: 2, rows: 1 });
    assert.deepEqual(computeGridShape(4, false), { cols: 2, rows: 2 });
    assert.deepEqual(computeGridShape(4, true), { cols: 2, rows: 2 });

    const img = makeDemoImages()[0]!;
    for (const presetId of Object.keys(PAGE_PRESETS) as Array<keyof typeof PAGE_PRESETS>) {
      const plan = computePdfLayout([img], {
        ...createDefaultConfig(),
        pageSize: presetId,
        orientation: 'portrait',
      });
      assert.equal(plan.totalPages, 1);
      assert.ok(plan.pages[0]!.pageWidthPt > 0);
      assert.ok(plan.pages[0]!.pageHeightPt > 0);
    }
  });

  it('flags clipped images in cover mode and original DPI overflow', () => {
    const wideImg: ImageItemMeta = {
      id: 'w',
      filename: 'panorama.jpg',
      mimeType: 'image/jpeg',
      sizeBytes: 240000,
      widthPx: 3000,
      heightPx: 1000,
      rotation: 0,
    };

    const coverPlan = computePdfLayout([wideImg], {
      ...createDefaultConfig(),
      pageSize: 'square8',
      scaleMode: 'cover',
      marginPreset: 'none',
      showPageNumbers: false,
    });
    const coverPlacement = coverPlan.pages[0]!.placements[0]!;
    assert.equal(coverPlacement.isClipped, true);
    assert.ok(coverPlacement.drawRect.w > coverPlacement.clipRect.w);
    assert.ok(coverPlan.warnings.some((w) => w.code === 'clipped_image'));

    const origPlan = computePdfLayout([wideImg], {
      ...createDefaultConfig(),
      pageSize: 'a5',
      orientation: 'portrait',
      scaleMode: 'original',
      maxDpi: 150,
    });
    assert.equal(origPlan.pages[0]!.placements[0]!.isClipped, true);
  });

  it('warns on low DPI placements and clamps excessive custom margins', () => {
    const tinyImg: ImageItemMeta = {
      id: 't',
      filename: 'thumb.png',
      mimeType: 'image/png',
      sizeBytes: 12000,
      widthPx: 320,
      heightPx: 240,
      rotation: 0,
    };
    const lowDpiPlan = computePdfLayout([tinyImg], {
      ...createDefaultConfig(),
      pageSize: 'letter',
      marginPreset: 'none',
    });
    assert.ok(lowDpiPlan.pages[0]!.placements[0]!.effectiveDpi < 100);
    assert.ok(lowDpiPlan.warnings.some((w) => w.code === 'low_dpi'));

    // Tiny fit image with huge custom margin should clamp safely
    const clampPlan = computePdfLayout([tinyImg], {
      ...createDefaultConfig(),
      pageSize: 'fit',
      marginPreset: 'custom',
      customMarginPt: 144,
    });
    assert.ok(clampPlan.pages[0]!.contentRect.w >= 12);
    assert.ok(clampPlan.pages[0]!.contentRect.h >= 12);
  });

  it('handles rotation geometry and WebP format conversion estimates', () => {
    assert.equal(rotateAngle(0, 90), 90);
    assert.equal(rotateAngle(270, 90), 0);
    assert.equal(rotateAngle(0, -90), 270);
    assert.deepEqual(effectiveDimensions(1200, 800, 0), { widthPx: 1200, heightPx: 800 });
    assert.deepEqual(effectiveDimensions(1200, 800, 90), { widthPx: 800, heightPx: 1200 });
    assert.deepEqual(effectiveDimensions(1200, 800, 180), { widthPx: 1200, heightPx: 800 });
    assert.deepEqual(effectiveDimensions(1200, 800, 270), { widthPx: 800, heightPx: 1200 });

    const jpg: ImageItemMeta = {
      id: 'j',
      filename: 'photo.jpg',
      mimeType: 'image/jpeg',
      sizeBytes: 150000,
      widthPx: 2000,
      heightPx: 1500,
      rotation: 0,
    };
    const origEst = estimateImagePdfBytes(jpg, createDefaultConfig(), 500, 375);
    assert.equal(origEst.bytes, 150000);
    assert.equal(origEst.willReencode, false);
    assert.equal(origEst.willConvertFormat, false);

    const webp: ImageItemMeta = {
      ...jpg,
      id: 'wp',
      filename: 'photo.webp',
      mimeType: 'image/webp',
    };
    const webpEst = estimateImagePdfBytes(webp, createDefaultConfig(), 500, 375);
    assert.equal(webpEst.willConvertFormat, true);
    assert.equal(webpEst.willReencode, true);

    const q60 = estimateImagePdfBytes(
      jpg,
      { ...createDefaultConfig(), compressionMode: 'jpeg', jpegQuality: 60 },
      500,
      375,
    );
    const q90 = estimateImagePdfBytes(
      jpg,
      { ...createDefaultConfig(), compressionMode: 'jpeg', jpegQuality: 90 },
      500,
      375,
    );
    assert.ok(q90.bytes > q60.bytes);
  });

  it('performs queue reorder, reverse, sort, duplicate, and remove accurately', () => {
    const items = [
      { id: 'a', filename: 'page-10.png' },
      { id: 'b', filename: 'page-2.png' },
      { id: 'c', filename: 'page-1.png' },
    ];

    assert.deepEqual(
      reorderItems(items, 0, 2).map((x) => x.id),
      ['b', 'c', 'a'],
    );
    assert.deepEqual(
      reorderItems(items, -1, 1).map((x) => x.id),
      ['a', 'b', 'c'],
    );
    assert.deepEqual(
      reverseItems(items).map((x) => x.id),
      ['c', 'b', 'a'],
    );
    assert.deepEqual(
      sortItemsByFilename(items).map((x) => x.id),
      ['c', 'b', 'a'],
    );
    assert.deepEqual(
      duplicateItem(items, 1, 'b-copy').map((x) => x.id),
      ['a', 'b', 'b-copy', 'c'],
    );
    assert.deepEqual(
      removeItem(items, 1).map((x) => x.id),
      ['a', 'c'],
    );

    const full = Array.from({ length: MAX_IMAGES }, (_, i) => ({
      id: `i-${i}`,
      filename: `f-${i}.png`,
    }));
    assert.equal(duplicateItem(full, 0, 'overflow').length, MAX_IMAGES);
  });

  it('validates config bounds and converts PDF coordinates cleanly', () => {
    assert.deepEqual(validateConfig(createDefaultConfig()), []);
    assert.equal(
      validateConfig({ ...createDefaultConfig(), marginPreset: 'custom', customMarginPt: 200 })[0]
        ?.code,
      'margin_range',
    );
    assert.equal(
      validateConfig({ ...createDefaultConfig(), marginPreset: 'custom', customMarginPt: -5 })[0]
        ?.code,
      'margin_range',
    );
    assert.equal(
      validateConfig({ ...createDefaultConfig(), compressionMode: 'jpeg', jpegQuality: 30 })[0]
        ?.code,
      'quality_range',
    );

    assert.equal(toPdfBottomY(36, 702, 792), 54);
    assert.equal(toPdfBottomY(0, 100, 500), 400);
  });

  it('sanitizes filenames, WinAnsi text, MIME checks, and templates', () => {
    assert.equal(stripExtension('01-study.final.png'), '01-study.final');
    assert.equal(stripExtension('README'), 'README');
    assert.equal(sanitizeWinAnsi('Hồ sơ ảnh — 2026'), 'Ho so anh - 2026');
    assert.equal(sanitizeOutputBasename('Báo cáo thiết kế #1'), 'bao-cao-thiet-ke-1');
    assert.equal(sanitizeOutputBasename('   ', 'combined-images'), 'combined-images');
    assert.equal(isSupportedImageMime('image/webp'), true);
    assert.equal(isSupportedImageMime('image/svg+xml'), false);
    assert.equal(inferMimeFromFilename('scan.JPEG'), 'image/jpeg');
    assert.equal(inferMimeFromFilename('doc.pdf'), '');
    assert.equal(formatTemplate('{a} / {b}', { a: 1, b: 3 }), '1 / 3');
  });
});
