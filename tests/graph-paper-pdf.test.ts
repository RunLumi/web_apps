import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildGridFilename,
  buildGridGeometry,
  DEFAULT_GRID_CONFIG,
  GRID_PATTERNS,
  MAX_MARGIN_MM,
  MAX_OPACITY,
  MAX_PAGE_COUNT,
  MAX_SPACING_MM,
  MAX_THICKNESS_PT,
  MIN_MARGIN_MM,
  MIN_OPACITY,
  MIN_PAGE_COUNT,
  MIN_SPACING_MM,
  MIN_THICKNESS_PT,
  type GridConfig,
} from '../src/apps/graph-paper-pdf/grid.ts';

const EPS = 1e-4;

function assertInsideBounds(
  x: number,
  y: number,
  bounds: { xMin: number; yMin: number; xMax: number; yMax: number },
  label: string,
) {
  assert.ok(
    x >= bounds.xMin - EPS && x <= bounds.xMax + EPS,
    `${label}: x=${x} outside [${bounds.xMin}, ${bounds.xMax}]`,
  );
  assert.ok(
    y >= bounds.yMin - EPS && y <= bounds.yMax + EPS,
    `${label}: y=${y} outside [${bounds.yMin}, ${bounds.yMax}]`,
  );
}

test('worked example: A4 portrait 5mm dot grid with 10mm margin', () => {
  const res = buildGridGeometry({
    ...DEFAULT_GRID_CONFIG,
    pattern: 'dot',
    paperSize: 'A4',
    orientation: 'portrait',
    spacingMm: 5,
    marginMm: 10,
    thicknessPt: 0.6,
    opacity: 0.75,
    colorHex: '#94a3b8',
    pageCount: 1,
  });
  if (!res.ok) assert.fail(res.error.code);

  const g = res.value;
  assert.ok(Math.abs(g.pageWidthPt - 595.28) < 0.01);
  assert.ok(Math.abs(g.pageHeightPt - 841.89) < 0.01);
  assert.equal(g.stats.columnCount, 39);
  assert.equal(g.stats.rowCount, 56);
  assert.equal(g.stats.dotCount, 2184);
  assert.equal(g.dots.length, 2184);
  assert.equal(g.lines.length, 0);
  assert.equal(g.filename, 'dot-grid-a4-5mm.pdf');

  for (const dot of g.dots) {
    assertInsideBounds(dot.x, dot.y, g.bounds, 'dot');
  }
});

test('all 5 patterns produce non-empty geometry strictly inside margins', () => {
  for (const pattern of GRID_PATTERNS) {
    const res = buildGridGeometry({
      ...DEFAULT_GRID_CONFIG,
      pattern,
      paperSize: 'A4',
      orientation: 'portrait',
      spacingMm: 5,
      marginMm: 10,
      majorLines: true,
      marginLine: true,
    });
    if (!res.ok) assert.fail(`${pattern} failed: ${res.error.code}`);

    const g = res.value;
    assert.ok(g.stats.elementCount > 0, `${pattern} should produce geometry`);

    for (const dot of g.dots) {
      assertInsideBounds(dot.x, dot.y, g.bounds, `${pattern} dot`);
    }
    for (const line of g.lines) {
      assertInsideBounds(line.x1, line.y1, g.bounds, `${pattern} line start`);
      assertInsideBounds(line.x2, line.y2, g.bounds, `${pattern} line end`);
    }
  }
});

test('A4 portrait vs landscape dimensions swap accurately', () => {
  const portrait = buildGridGeometry({
    ...DEFAULT_GRID_CONFIG,
    paperSize: 'A4',
    orientation: 'portrait',
  });
  if (!portrait.ok) assert.fail(portrait.error.code);

  const landscape = buildGridGeometry({
    ...DEFAULT_GRID_CONFIG,
    paperSize: 'A4',
    orientation: 'landscape',
  });
  if (!landscape.ok) assert.fail(landscape.error.code);

  assert.ok(Math.abs(portrait.value.pageWidthPt - 595.28) < 0.01);
  assert.ok(Math.abs(portrait.value.pageHeightPt - 841.89) < 0.01);
  assert.ok(Math.abs(landscape.value.pageWidthPt - 841.89) < 0.01);
  assert.ok(Math.abs(landscape.value.pageHeightPt - 595.28) < 0.01);
});

test('Letter, A5, and Legal dimensions are accurate', () => {
  const letter = buildGridGeometry({ ...DEFAULT_GRID_CONFIG, paperSize: 'Letter' });
  if (!letter.ok) assert.fail(letter.error.code);
  assert.equal(letter.value.pageWidthPt, 612);
  assert.equal(letter.value.pageHeightPt, 792);

  const legal = buildGridGeometry({ ...DEFAULT_GRID_CONFIG, paperSize: 'Legal' });
  if (!legal.ok) assert.fail(legal.error.code);
  assert.equal(legal.value.pageWidthPt, 612);
  assert.equal(legal.value.pageHeightPt, 1008);

  const a5 = buildGridGeometry({ ...DEFAULT_GRID_CONFIG, paperSize: 'A5' });
  if (!a5.ok) assert.fail(a5.error.code);
  assert.ok(Math.abs(a5.value.pageWidthPt - 419.53) < 0.01);
  assert.ok(Math.abs(a5.value.pageHeightPt - 595.28) < 0.01);
});

test('graph pattern toggles bold major lines every 5th cell', () => {
  const withMajor = buildGridGeometry({
    ...DEFAULT_GRID_CONFIG,
    pattern: 'graph',
    spacingMm: 5,
    marginMm: 10,
    majorLines: true,
  });
  if (!withMajor.ok) assert.fail(withMajor.error.code);

  const withoutMajor = buildGridGeometry({
    ...DEFAULT_GRID_CONFIG,
    pattern: 'graph',
    spacingMm: 5,
    marginMm: 10,
    majorLines: false,
  });
  if (!withoutMajor.ok) assert.fail(withoutMajor.error.code);

  assert.equal(withMajor.value.lines.length, 39 + 56);
  assert.equal(withMajor.value.stats.majorLineCount, 8 + 12); // cols 0,5..35 (8) + rows 0,5..55 (12)
  assert.equal(withoutMajor.value.stats.majorLineCount, 0);

  const majorLine = withMajor.value.lines.find((l) => l.isMajor);
  const minorLine = withMajor.value.lines.find((l) => !l.isMajor);
  assert.ok(majorLine && minorLine);
  assert.ok(majorLine.thicknessPt > minorLine.thicknessPt);
});

test('lined pattern includes optional left margin line', () => {
  const withMargin = buildGridGeometry({
    ...DEFAULT_GRID_CONFIG,
    pattern: 'lined',
    marginLine: true,
  });
  if (!withMargin.ok) assert.fail(withMargin.error.code);

  const withoutMargin = buildGridGeometry({
    ...DEFAULT_GRID_CONFIG,
    pattern: 'lined',
    marginLine: false,
  });
  if (!withoutMargin.ok) assert.fail(withoutMargin.error.code);

  assert.equal(withMargin.value.lines.length, withoutMargin.value.lines.length + 1);
  assert.equal(withMargin.value.lines.filter((l) => l.isMarginLine).length, 1);
  assert.equal(withoutMargin.value.lines.filter((l) => l.isMarginLine).length, 0);
});

test('filename builder produces safe predictable filenames', () => {
  assert.equal(
    buildGridFilename({
      pattern: 'dot',
      paperSize: 'A4',
      orientation: 'portrait',
      spacingMm: 5,
    }),
    'dot-grid-a4-5mm.pdf',
  );
  assert.equal(
    buildGridFilename({
      pattern: 'graph',
      paperSize: 'Letter',
      orientation: 'landscape',
      spacingMm: 6.5,
    }),
    'graph-paper-letter-6-5mm-landscape.pdf',
  );
  assert.equal(
    buildGridFilename({
      pattern: 'isometric',
      paperSize: 'A5',
      orientation: 'portrait',
      spacingMm: 10,
    }),
    'isometric-grid-a5-10mm.pdf',
  );
  assert.equal(
    buildGridFilename({
      pattern: 'hex',
      paperSize: 'Legal',
      orientation: 'portrait',
      spacingMm: 8,
    }),
    'hex-grid-legal-8mm.pdf',
  );
  assert.equal(
    buildGridFilename({
      pattern: 'lined',
      paperSize: 'A4',
      orientation: 'portrait',
      spacingMm: 7,
    }),
    'lined-paper-a4-7mm.pdf',
  );
});

test('isometric and hex lines stay strictly inside 0mm margins', () => {
  for (const pattern of ['isometric', 'hex'] as const) {
    const res = buildGridGeometry({
      ...DEFAULT_GRID_CONFIG,
      pattern,
      paperSize: 'A5',
      orientation: 'landscape',
      spacingMm: 6,
      marginMm: 0,
    });
    if (!res.ok) assert.fail(`${pattern}: ${res.error.code}`);

    assert.ok(res.value.lines.length > 20, `${pattern} should generate many clipped lines`);
    for (const line of res.value.lines) {
      assertInsideBounds(line.x1, line.y1, res.value.bounds, `${pattern} start`);
      assertInsideBounds(line.x2, line.y2, res.value.bounds, `${pattern} end`);
    }
  }
});

test('rejects invalid spacing, margin, thickness, opacity, color, and page count bounds', () => {
  const cases: Array<[Partial<GridConfig>, string]> = [
    [{ spacingMm: MIN_SPACING_MM - 0.5 }, 'invalidSpacing'],
    [{ spacingMm: MAX_SPACING_MM + 1 }, 'invalidSpacing'],
    [{ spacingMm: Number.NaN }, 'invalidSpacing'],
    [{ marginMm: MIN_MARGIN_MM - 1 }, 'invalidMargin'],
    [{ marginMm: MAX_MARGIN_MM + 1 }, 'invalidMargin'],
    [{ marginMm: -5 }, 'invalidMargin'],
    [{ thicknessPt: MIN_THICKNESS_PT - 0.05 }, 'invalidThickness'],
    [{ thicknessPt: MAX_THICKNESS_PT + 0.5 }, 'invalidThickness'],
    [{ opacity: MIN_OPACITY - 0.05 }, 'invalidOpacity'],
    [{ opacity: MAX_OPACITY + 0.1 }, 'invalidOpacity'],
    [{ colorHex: '#xyz' }, 'invalidColor'],
    [{ colorHex: '94a3b8' }, 'invalidColor'],
    [{ pageCount: MIN_PAGE_COUNT - 1 }, 'invalidPageCount'],
    [{ pageCount: MAX_PAGE_COUNT + 1 }, 'invalidPageCount'],
    [{ pageCount: 2.5 }, 'invalidPageCount'],
  ];

  for (const [override, expectedCode] of cases) {
    const res = buildGridGeometry({ ...DEFAULT_GRID_CONFIG, ...override });
    assert.equal(res.ok, false, `Expected error ${expectedCode} for ${JSON.stringify(override)}`);
    if (!res.ok) {
      assert.equal(res.error.code, expectedCode);
    }
  }
});

test('filename keeps two-decimal spacing instead of rounding it to one decimal', () => {
  const name = (spacingMm: number) =>
    buildGridFilename({ pattern: 'graph', paperSize: 'A4', orientation: 'portrait', spacingMm });
  assert.equal(name(6.25), 'graph-paper-a4-6-25mm.pdf');
  assert.equal(name(2), 'graph-paper-a4-2mm.pdf');
  // binary floating point noise must not reach the name
  assert.equal(name(7.000000001), 'graph-paper-a4-7mm.pdf');
});
