import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCsvReport,
  buildJsonReport,
  buildMarkdownReport,
  classifyPageStatus,
  computePixelDiff,
  escapeCsvCell,
  sanitizeReportBasename,
  summarizeBatchDiff,
  thresholdToDistance,
  type PageSummaryInput,
  type RgbaImage,
} from '../src/apps/pdf-visual-diff-checker/visualDiff.ts';

function makeSolidImage(
  width: number,
  height: number,
  r: number,
  g: number,
  b: number,
  a = 255,
): RgbaImage {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
    data[i + 3] = a;
  }
  return { width, height, data };
}

function paintRect(
  img: RgbaImage,
  x0: number,
  y0: number,
  w: number,
  h: number,
  r: number,
  g: number,
  b: number,
  a = 255,
): void {
  for (let y = y0; y < y0 + h; y += 1) {
    for (let x = x0; x < x0 + w; x += 1) {
      if (x < 0 || y < 0 || x >= img.width || y >= img.height) continue;
      const idx = (y * img.width + x) * 4;
      img.data[idx] = r;
      img.data[idx + 1] = g;
      img.data[idx + 2] = b;
      img.data[idx + 3] = a;
    }
  }
}

describe('pdf-visual-diff-checker: pixel diff engine', () => {
  it('matches the worked example exactly (100x100 white vs 10x20 black block at threshold 18)', () => {
    const imgA = makeSolidImage(100, 100, 255, 255, 255);
    const imgB = makeSolidImage(100, 100, 255, 255, 255);
    paintRect(imgB, 20, 30, 10, 20, 0, 0, 0);

    const res = computePixelDiff(imgA, imgB, { threshold: 18, mode: 'diff-heatmap' });

    assert.equal(res.width, 100);
    assert.equal(res.height, 100);
    assert.equal(res.dimensionMismatch, false);
    assert.equal(res.totalPixels, 10_000);
    assert.equal(res.changedPixels, 200);
    assert.equal(res.changeFraction, 0.02);
    assert.equal(res.similarityFraction, 0.98);
    assert.equal(res.addedInkPixels, 200);
    assert.equal(res.removedInkPixels, 0);
    assert.equal(res.effectiveColorDistance, 32.4);
    assert.equal(res.meanDelta, 8.83);
    assert.equal(res.status, 'changed');
    assert.equal(res.regions.length, 1);
    assert.equal(res.regions[0].x, 20);
    assert.equal(res.regions[0].y, 30);
    assert.equal(res.regions[0].width, 10);
    assert.equal(res.regions[0].height, 20);
    assert.equal(res.regions[0].kind, 'added');
  });

  it('reports identical pages cleanly with zero regions', () => {
    const imgA = makeSolidImage(40, 40, 248, 250, 252);
    paintRect(imgA, 5, 5, 10, 4, 20, 30, 40);
    const imgB: RgbaImage = { width: 40, height: 40, data: new Uint8ClampedArray(imgA.data) };

    const res = computePixelDiff(imgA, imgB, { threshold: 0 });

    assert.equal(res.changedPixels, 0);
    assert.equal(res.changeFraction, 0);
    assert.equal(res.similarityFraction, 1);
    assert.equal(res.meanDelta, 0);
    assert.equal(res.status, 'identical');
    assert.equal(res.regions.length, 0);
  });

  it('suppresses subtle anti-aliasing noise at threshold 18 but catches it at threshold 0', () => {
    const imgA = makeSolidImage(20, 20, 255, 255, 255);
    const imgB = makeSolidImage(20, 20, 255, 255, 255);
    // Distance between (255,255,255) and (240,240,240) is ~25.98 < 32.4
    paintRect(imgB, 2, 2, 5, 5, 240, 240, 240);

    assert.equal(thresholdToDistance(0), 0);
    assert.equal(thresholdToDistance(100), 180);

    const strict = computePixelDiff(imgA, imgB, { threshold: 0 });
    assert.equal(strict.changedPixels, 25);

    const filtered = computePixelDiff(imgA, imgB, { threshold: 18 });
    assert.equal(filtered.changedPixels, 0);
    assert.equal(filtered.status, 'identical');
  });

  it('computes exact red/blue anaglyph overlay cancellation', () => {
    const imgA = makeSolidImage(4, 1, 255, 255, 255);
    const imgB = makeSolidImage(4, 1, 255, 255, 255);

    // px 0: both white -> (255,255,255)
    // px 1: both black -> (0,0,0)
    paintRect(imgA, 1, 0, 1, 1, 0, 0, 0);
    paintRect(imgB, 1, 0, 1, 1, 0, 0, 0);
    // px 2: ink only in A -> pure red (255,0,0)
    paintRect(imgA, 2, 0, 1, 1, 0, 0, 0);
    // px 3: ink only in B -> pure blue (0,0,255)
    paintRect(imgB, 3, 0, 1, 1, 0, 0, 0);

    const res = computePixelDiff(imgA, imgB, { threshold: 10, mode: 'overlay-red-blue' });
    const o = res.output;

    assert.deepEqual([o[0], o[1], o[2], o[3]], [255, 255, 255, 255]);
    assert.deepEqual([o[4], o[5], o[6], o[7]], [0, 0, 0, 255]);
    assert.deepEqual([o[8], o[9], o[10], o[11]], [255, 0, 0, 255]);
    assert.deepEqual([o[12], o[13], o[14], o[15]], [0, 0, 255, 255]);
  });

  it('distinguishes added ink, removed ink, and hue-only color shifts', () => {
    const imgA = makeSolidImage(10, 10, 255, 255, 255);
    const imgB = makeSolidImage(10, 10, 255, 255, 255);

    // Added ink (white -> black)
    paintRect(imgB, 0, 0, 2, 2, 0, 0, 0);
    // Removed ink (black -> white)
    paintRect(imgA, 4, 0, 2, 2, 0, 0, 0);
    // Equal-luminance color shift (red -> green-blue adjusted to close luminance)
    paintRect(imgA, 8, 0, 2, 2, 255, 0, 0); // lum ~76.2
    paintRect(imgB, 8, 0, 2, 2, 0, 130, 0); // lum ~76.3

    const res = computePixelDiff(imgA, imgB, { threshold: 15, mode: 'diff-heatmap' });
    assert.equal(res.addedInkPixels, 4);
    assert.equal(res.removedInkPixels, 4);
    assert.equal(res.changedPixels, 12);

    // Verify magenta pixel for hue-only shift at (8, 0)
    const idx = (0 * 10 + 8) * 4;
    assert.ok(res.heatmapOutput[idx] > 180, 'magenta R should be high');
    assert.ok(res.heatmapOutput[idx + 2] > 180, 'magenta B should be high');
    assert.ok(res.heatmapOutput[idx + 1] < res.heatmapOutput[idx], 'magenta G should be lower than R');
  });

  it('handles dimension mismatch via union canvas alignment', () => {
    const imgA = makeSolidImage(10, 10, 255, 255, 255);
    const imgB = makeSolidImage(15, 10, 255, 255, 255);
    // Paint dark ink in the extra right margin strip of B
    paintRect(imgB, 11, 2, 3, 4, 0, 0, 0);

    const res = computePixelDiff(imgA, imgB, { threshold: 18 });
    assert.equal(res.dimensionMismatch, true);
    assert.equal(res.width, 15);
    assert.equal(res.height, 10);
    assert.equal(res.totalPixels, 150);
    assert.equal(res.changedPixels, 12);
    assert.equal(res.addedInkPixels, 12);
  });

  it('composites semi-transparent pixels over white paper', () => {
    const imgA = makeSolidImage(4, 4, 255, 255, 255, 255);
    // Fully transparent black should composite to pure white and match A!
    const imgB = makeSolidImage(4, 4, 0, 0, 0, 0);

    const res = computePixelDiff(imgA, imgB, { threshold: 0 });
    assert.equal(res.changedPixels, 0);
    assert.equal(res.status, 'identical');
  });

  it('groups separated changes into distinct bounding-box regions sorted top-to-bottom', () => {
    const imgA = makeSolidImage(120, 160, 255, 255, 255);
    const imgB = makeSolidImage(120, 160, 255, 255, 255);
    // Top-left addition
    paintRect(imgB, 10, 12, 16, 10, 0, 0, 0);
    // Bottom-right removal
    paintRect(imgA, 82, 120, 20, 12, 0, 0, 0);

    const res = computePixelDiff(imgA, imgB, { threshold: 18 });
    assert.equal(res.regions.length, 2);
    assert.equal(res.regions[0].id, 1);
    assert.equal(res.regions[0].kind, 'added');
    assert.equal(res.regions[1].id, 2);
    assert.equal(res.regions[1].kind, 'removed');
    assert.ok(res.regions[0].y < res.regions[1].y);
  });

  it('throws clear validation errors for invalid image buffers or dimensions', () => {
    assert.throws(
      () =>
        computePixelDiff(
          { width: 0, height: 10, data: new Uint8ClampedArray(0) },
          makeSolidImage(10, 10, 255, 255, 255),
        ),
      /positive integers/i,
    );
    assert.throws(
      () =>
        computePixelDiff(
          { width: 10, height: 10, data: new Uint8ClampedArray(12) },
          makeSolidImage(10, 10, 255, 255, 255),
        ),
      /length must equal 400/i,
    );
  });
});

describe('pdf-visual-diff-checker: classification, batch summary & reports', () => {
  it('classifies page statuses accurately', () => {
    assert.equal(classifyPageStatus(0, true, true), 'identical');
    assert.equal(classifyPageStatus(0.002, true, true), 'minor');
    assert.equal(classifyPageStatus(0.005, true, true), 'minor');
    assert.equal(classifyPageStatus(0.02, true, true), 'changed');
    assert.equal(classifyPageStatus(1, false, true), 'added');
    assert.equal(classifyPageStatus(1, true, false), 'removed');
  });

  it('summarizes multi-page diffs and produces RFC 4180 CSV, JSON, and Markdown reports', () => {
    const pages: PageSummaryInput[] = [
      {
        pageNumber: 1,
        status: 'identical',
        similarityFraction: 1,
        changeFraction: 0,
        changedPixels: 0,
        totalPixels: 1000,
        addedInkPixels: 0,
        removedInkPixels: 0,
        meanDelta: 0,
        widthA: 100,
        heightA: 10,
        widthB: 100,
        heightB: 10,
        regions: [],
      },
      {
        pageNumber: 2,
        status: 'changed',
        similarityFraction: 0.9,
        changeFraction: 0.1,
        changedPixels: 100,
        totalPixels: 1000,
        addedInkPixels: 60,
        removedInkPixels: 40,
        meanDelta: 22.5,
        widthA: 100,
        heightA: 10,
        widthB: 100,
        heightB: 10,
        regions: [
          {
            id: 1,
            x: 10,
            y: 2,
            width: 20,
            height: 5,
            normX: 0.1,
            normY: 0.2,
            normWidth: 0.2,
            normHeight: 0.5,
            intensity: 1,
            changedPixels: 100,
            kind: 'modified',
          },
        ],
      },
      {
        pageNumber: 3,
        status: 'added',
        similarityFraction: 0,
        changeFraction: 1,
        changedPixels: 1000,
        totalPixels: 1000,
        addedInkPixels: 1000,
        removedInkPixels: 0,
        meanDelta: 0,
        widthA: null,
        heightA: null,
        widthB: 100,
        heightB: 10,
        regions: [],
      },
    ];

    const summary = summarizeBatchDiff(pages, 2, 3);
    assert.equal(summary.totalPagesA, 2);
    assert.equal(summary.totalPagesB, 3);
    assert.equal(summary.alignedPageCount, 2);
    assert.equal(summary.identicalPages, 1);
    assert.equal(summary.changedPages, 1);
    assert.equal(summary.addedPages, 1);
    assert.equal(summary.removedPages, 0);
    assert.equal(summary.totalChangedPixels, 1100);
    assert.equal(summary.totalPixels, 3000);
    assert.equal(summary.totalRegions, 1);
    assert.equal(summary.totalAddedInkPixels, 1060);
    assert.equal(summary.totalRemovedInkPixels, 40);

    const meta = {
      fileAName: 'contract, "v1".pdf',
      fileBName: 'contract-v2.pdf',
      dpi: 108,
      threshold: 18,
      generatedAtIso: '2026-12-21T00:00:00.000Z',
    };

    // RFC 4180 escaping
    assert.equal(escapeCsvCell('plain'), 'plain');
    assert.equal(escapeCsvCell('a, b'), '"a, b"');
    assert.equal(escapeCsvCell('say "hi"'), '"say ""hi"""');
    assert.equal(escapeCsvCell('line1\nline2'), '"line1\nline2"');

    const csv = buildCsvReport(summary, meta);
    const csvLines = csv.split('\r\n');
    assert.equal(csvLines.length, 4);
    assert.ok(csvLines[1].includes('"contract, ""v1"".pdf"'));

    const jsonParsed = JSON.parse(buildJsonReport(summary, meta));
    assert.equal(jsonParsed.meta.dpi, 108);
    assert.equal(jsonParsed.summary.totalRegions, 1);
    assert.equal(jsonParsed.pages.length, 3);
    assert.equal(jsonParsed.pages[2].dimensionsA, null);

    const md = buildMarkdownReport(summary, meta);
    assert.ok(md.includes('# PDF Visual Diff QA Report'));
    assert.ok(md.includes('Zone #1 (modified)'));

    assert.equal(sanitizeReportBasename('My Contract v1.pdf'), 'My-Contract-v1');
    assert.equal(sanitizeReportBasename('   '), 'pdf-diff');
  });
});
