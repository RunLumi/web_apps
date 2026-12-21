import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  buildPageGeometry,
  buildRoundedRectPath,
  clipSegmentToBounds,
  DEFAULT_PAPER_CONFIG,
  getPaperDimensions,
  inToMm,
  mmToIn,
  mmToPt,
  ptToMm,
  sanitizeOutputFilename,
  sanitizeWinAnsi,
  validatePaperConfig,
  type PageBounds,
} from '../src/apps/printable-grid-wireframe-paper/paper.ts';

const EPS = 0.06;

function assertLinesInsideBounds(
  lines: { x1: number; y1: number; x2: number; y2: number }[],
  bounds: PageBounds,
  label: string,
) {
  assert.ok(lines.length > 0, `${label}: expected non-empty lines`);
  for (const seg of lines) {
    assert.ok(seg.x1 >= bounds.left - EPS && seg.x1 <= bounds.right + EPS, `${label}: x1=${seg.x1} out of [${bounds.left}, ${bounds.right}]`);
    assert.ok(seg.x2 >= bounds.left - EPS && seg.x2 <= bounds.right + EPS, `${label}: x2=${seg.x2} out of [${bounds.left}, ${bounds.right}]`);
    assert.ok(seg.y1 >= bounds.top - EPS && seg.y1 <= bounds.bottom + EPS, `${label}: y1=${seg.y1} out of [${bounds.top}, ${bounds.bottom}]`);
    assert.ok(seg.y2 >= bounds.top - EPS && seg.y2 <= bounds.bottom + EPS, `${label}: y2=${seg.y2} out of [${bounds.top}, ${bounds.bottom}]`);
  }
}

test('paper dimensions for A4, A5, Letter, Legal, Tabloid (portrait & landscape)', () => {
  assert.deepEqual(getPaperDimensions('a4', 'portrait'), { widthPt: 595.28, heightPt: 841.89, widthMm: 210, heightMm: 297 });
  assert.deepEqual(getPaperDimensions('a4', 'landscape'), { widthPt: 841.89, heightPt: 595.28, widthMm: 297, heightMm: 210 });
  assert.deepEqual(getPaperDimensions('a5', 'portrait'), { widthPt: 419.53, heightPt: 595.28, widthMm: 148, heightMm: 210 });
  assert.deepEqual(getPaperDimensions('letter', 'portrait'), { widthPt: 612, heightPt: 792, widthMm: 215.9, heightMm: 279.4 });
  assert.deepEqual(getPaperDimensions('legal', 'portrait'), { widthPt: 612, heightPt: 1008, widthMm: 215.9, heightMm: 355.6 });
  assert.deepEqual(getPaperDimensions('tabloid', 'portrait'), { widthPt: 792, heightPt: 1224, widthMm: 279.4, heightMm: 431.8 });
  assert.deepEqual(getPaperDimensions('tabloid', 'landscape'), { widthPt: 1224, heightPt: 792, widthMm: 431.8, heightMm: 279.4 });
});

test('unit conversions mm/pt/in round-trip cleanly', () => {
  assert.ok(Math.abs(mmToPt(25.4) - 72) < 0.001);
  assert.ok(Math.abs(ptToMm(72) - 25.4) < 0.001);
  assert.ok(Math.abs(mmToIn(25.4) - 1) < 0.001);
  assert.ok(Math.abs(inToMm(0.25) - 6.35) < 0.001);
});

test('worked example matches locales exactly', () => {
  const geom = buildPageGeometry(
    {
      ...DEFAULT_PAPER_CONFIG,
      template: 'graph',
      paper: 'a4',
      orientation: 'portrait',
      spacingMm: 5,
      marginMm: 12,
      majorEvery: 5,
      showHeader: true,
      headerTitle: 'Floor Plan Notes',
      pageCount: 2,
      showPageNumbers: true,
    },
    1,
  );

  assert.equal(geom.pageWidth, 595.28);
  assert.equal(geom.pageHeight, 841.89);
  assert.equal(geom.marginPt, 34.02);
  assert.equal(geom.spacingPt, 14.17);
  assert.deepEqual(geom.gridBounds, {
    left: 34.02,
    right: 561.26,
    top: 62.02,
    bottom: 793.87,
    width: 527.24,
    height: 731.85,
  });
  assert.equal(geom.gridCols, 37);
  assert.equal(geom.gridRows, 51);
  assert.equal(geom.lines.length, 92);
  assert.equal(geom.lines.filter((l) => l.role === 'major').length, 19);
  assert.equal(geom.lines.filter((l) => l.role === 'minor').length, 71);
  assert.equal(geom.lines.filter((l) => l.role === 'border').length, 2);
  assert.equal(sanitizeOutputFilename('Floor Plan Notes', 'graph', 'a4'), 'floor-plan-notes-paper.pdf');
  assertLinesInsideBounds(geom.lines, geom.gridBounds, 'graph worked example');
});

test('graph major line intervals toggle cleanly', () => {
  const off = buildPageGeometry({ ...DEFAULT_PAPER_CONFIG, template: 'graph', majorEvery: 0 });
  assert.equal(off.lines.filter((l) => l.role === 'major').length, 0);

  const every4 = buildPageGeometry({ ...DEFAULT_PAPER_CONFIG, template: 'graph', majorEvery: 4 });
  const every8 = buildPageGeometry({ ...DEFAULT_PAPER_CONFIG, template: 'graph', majorEvery: 8 });
  assert.ok(every4.lines.filter((l) => l.role === 'major').length > every8.lines.filter((l) => l.role === 'major').length);
});

test('dot grid strictly stays inside printable bounds and honors dot radius', () => {
  const geom = buildPageGeometry({
    ...DEFAULT_PAPER_CONFIG,
    template: 'dot-grid',
    spacingMm: 5,
    dotRadiusPt: 1.25,
  });

  assert.ok(geom.dots.length > 500);
  assert.equal(geom.lines.length, 0);
  for (const d of geom.dots) {
    assert.equal(d.r, 1.25);
    assert.ok(d.x >= geom.gridBounds.left - EPS && d.x <= geom.gridBounds.right + EPS);
    assert.ok(d.y >= geom.gridBounds.top - EPS && d.y <= geom.gridBounds.bottom + EPS);
  }
});

test('isometric grid generates vertical + 30deg diagonals clipped strictly inside bounds', () => {
  const geom = buildPageGeometry({
    ...DEFAULT_PAPER_CONFIG,
    template: 'isometric',
    paper: 'letter',
    spacingMm: 8,
    majorEvery: 5,
  });

  assertLinesInsideBounds(geom.lines, geom.gridBounds, 'isometric');
  const verticals = geom.lines.filter((l) => Math.abs(l.x1 - l.x2) < 0.01 && l.role !== 'border');
  const diagonals = geom.lines.filter((l) => Math.abs(l.x1 - l.x2) > 1 && Math.abs(l.y1 - l.y2) > 1);
  assert.ok(verticals.length > 10);
  assert.ok(diagonals.length > 20);
  assert.ok(geom.lines.some((l) => l.role === 'major'));
});

test('hexagonal honeycomb (flat & pointy) clips cleanly and deduplicates shared edges', () => {
  for (const hexOrientation of ['flat', 'pointy'] as const) {
    const geom = buildPageGeometry({
      ...DEFAULT_PAPER_CONFIG,
      template: 'hexagonal',
      hexOrientation,
      spacingMm: 10,
      paper: 'a4',
    });
    assertLinesInsideBounds(geom.lines, geom.gridBounds, `hex-${hexOrientation}`);

    // Verify no duplicate non-border segments
    const seen = new Set<string>();
    for (const seg of geom.lines) {
      if (seg.role === 'border') continue;
      const ax = Math.round(seg.x1 * 10);
      const ay = Math.round(seg.y1 * 10);
      const bx = Math.round(seg.x2 * 10);
      const by = Math.round(seg.y2 * 10);
      const key = ax < bx || (ax === bx && ay <= by) ? `${ax},${ay}:${bx},${by}` : `${bx},${by}:${ax},${ay}`;
      assert.ok(!seen.has(key), `duplicate hex edge found for ${hexOrientation}: ${key}`);
      seen.add(key);
    }
  }
});

test('lined paper respects spacing and optional red margin line', () => {
  const withMargin = buildPageGeometry({ ...DEFAULT_PAPER_CONFIG, template: 'lined', spacingMm: 7, showMarginLine: true });
  const noMargin = buildPageGeometry({ ...DEFAULT_PAPER_CONFIG, template: 'lined', spacingMm: 7, showMarginLine: false });

  assert.equal(withMargin.lines.filter((l) => l.role === 'accent').length, 1);
  assert.equal(noMargin.lines.filter((l) => l.role === 'accent').length, 0);
  assertLinesInsideBounds(withMargin.lines, withMargin.gridBounds, 'lined');
});

test('desktop wireframe renders 12-column viewport frames inside bounds', () => {
  const portrait = buildPageGeometry({ ...DEFAULT_PAPER_CONFIG, template: 'desktop-wireframe', orientation: 'portrait' });
  const landscape = buildPageGeometry({ ...DEFAULT_PAPER_CONFIG, template: 'desktop-wireframe', orientation: 'landscape' });

  // 2 frames x 12 columns = 24 filled column rects in portrait; 1 x 12 = 12 in landscape
  assert.equal(portrait.rects.filter((r) => r.fillSubtle).length, 24);
  assert.equal(landscape.rects.filter((r) => r.fillSubtle).length, 12);
  assertLinesInsideBounds(portrait.lines, portrait.gridBounds, 'desktop wireframe portrait');
  for (const r of portrait.rects) {
    assert.ok(r.x >= portrait.gridBounds.left - EPS && r.x + r.width <= portrait.gridBounds.right + EPS);
    assert.ok(r.y >= portrait.gridBounds.top - EPS && r.y + r.height <= portrait.gridBounds.bottom + EPS);
  }
});

test('mobile storyboard renders 6 phone frames for both 2x3 and 3x2 layouts inside bounds', () => {
  for (const mobileLayout of ['2x3', '3x2'] as const) {
    const geom = buildPageGeometry({
      ...DEFAULT_PAPER_CONFIG,
      template: 'mobile-wireframe',
      mobileLayout,
      paper: 'a4',
    });
    assert.equal(geom.rects.filter((r) => r.role === 'border').length, 6);
    assert.equal(geom.gridCols, mobileLayout === '3x2' ? 3 : 2);
    assert.equal(geom.gridRows, mobileLayout === '3x2' ? 2 : 3);
    for (const r of geom.rects) {
      assert.ok(r.x >= geom.gridBounds.left - EPS && r.x + r.width <= geom.gridBounds.right + EPS);
      assert.ok(r.y >= geom.gridBounds.top - EPS && r.y + r.height <= geom.gridBounds.bottom + EPS);
    }
    assertLinesInsideBounds(geom.lines, geom.gridBounds, `mobile-${mobileLayout}`);
  }
});

test('blueprint cross-grid includes crosshair ticks, double border, and title block', () => {
  const geom = buildPageGeometry({
    ...DEFAULT_PAPER_CONFIG,
    template: 'blueprint',
    theme: 'blueprint',
    spacingMm: 6,
    majorEvery: 5,
  });

  assert.ok(geom.titleBlock !== null);
  assert.ok(geom.lines.some((l) => l.role === 'accent'));
  assertLinesInsideBounds(geom.lines, geom.gridBounds, 'blueprint');
  const tb = geom.titleBlock!;
  assert.ok(tb.x >= geom.gridBounds.left && tb.x + tb.width <= geom.gridBounds.right);
  assert.ok(tb.y >= geom.gridBounds.top && tb.y + tb.height <= geom.gridBounds.bottom);
});

test('validatePaperConfig clamps out-of-range and invalid inputs safely', () => {
  const clamped = validatePaperConfig({
    ...DEFAULT_PAPER_CONFIG,
    spacingMm: -5,
    lineWeightPt: 99,
    dotRadiusPt: Number.NaN,
    marginMm: 200,
    pageCount: 0,
    majorEvery: 7 as 5,
  });

  assert.equal(clamped.spacingMm, 2);
  assert.equal(clamped.lineWeightPt, 1.5);
  assert.equal(clamped.dotRadiusPt, 0.35);
  assert.equal(clamped.marginMm, 30);
  assert.equal(clamped.pageCount, 1);
  assert.equal(clamped.majorEvery, 5);
});

test('clipSegmentToBounds and buildRoundedRectPath work accurately', () => {
  const bounds: PageBounds = { left: 10, right: 110, top: 20, bottom: 120, width: 100, height: 100 };
  const clipped = clipSegmentToBounds(-50, 70, 200, 70, bounds);
  assert.deepEqual(clipped, { x1: 10, y1: 70, x2: 110, y2: 70 });
  assert.equal(clipSegmentToBounds(0, 0, 5, 5, bounds), null);

  const sharp = buildRoundedRectPath(10, 20, 50, 40, 0);
  assert.equal(sharp, 'M 10 20 L 60 20 L 60 60 L 10 60 Z');
  const rounded = buildRoundedRectPath(10, 20, 50, 40, 6);
  assert.ok(rounded.includes('Q '));
  assert.ok(rounded.endsWith('Z'));
});

test('WinAnsi sanitization transliterates Vietnamese accents and symbols safely', () => {
  assert.equal(sanitizeWinAnsi('Bản vẽ kỹ thuật — Tầng 1 × 2'), 'Ban ve ky thuat - Tang 1 x 2');
  assert.equal(sanitizeWinAnsi('“Draft”… Đường đỏ'), '"Draft"... Duong do');
  assert.equal(sanitizeOutputFilename('Đồ Án Tầng 1!', 'blueprint', 'a4'), 'do-an-tang-1-paper.pdf');
});

test('locales en.json and vi.json have exact 1:1 ui key parity and no TODOs', () => {
  const baseDir = path.resolve('src/apps/printable-grid-wireframe-paper/locales');
  const en = JSON.parse(fs.readFileSync(path.join(baseDir, 'en.json'), 'utf8'));
  const vi = JSON.parse(fs.readFileSync(path.join(baseDir, 'vi.json'), 'utf8'));

  const enKeys = Object.keys(en.ui).sort();
  const viKeys = Object.keys(vi.ui).sort();
  assert.deepEqual(enKeys, viKeys);
  assert.equal(en.steps.length, 3);
  assert.equal(vi.steps.length, 3);
  assert.equal(en.faqs.length, 3);
  assert.equal(vi.faqs.length, 3);
  assert.ok(!JSON.stringify(en).includes('TODO'));
  assert.ok(!JSON.stringify(vi).includes('TODO'));
});
