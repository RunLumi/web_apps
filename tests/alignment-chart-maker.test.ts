import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyAxisPreset,
  changeGridSize,
  clearCell,
  clearCellImage,
  computeChartStats,
  computeExportLayout,
  computeResizedDimensions,
  contrastTextColor,
  createPresetChart,
  formatMarkdownTable,
  formatPlainTextSummary,
  getAlignmentLabel,
  getCellAt,
  getMonogram,
  getThemePalette,
  isAcceptedImageFile,
  isSafeImageDataUrl,
  isValidHexColor,
  MAX_CELL_CAPTION_LENGTH,
  MAX_CELL_TITLE_LENGTH,
  MAX_HEADER_LENGTH,
  MAX_SUBTITLE_LENGTH,
  MAX_TITLE_LENGTH,
  normalizeHexColor,
  parseChartJson,
  serializeChartJson,
  shiftCell,
  slugifyFilename,
  swapCells,
  updateCell,
  updateChartMeta,
  updateColHeader,
  updateRowHeader,
  updateStyle,
} from '../src/apps/alignment-chart-maker/alignment.ts';

const TINY_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=';

test('starter presets initialize with exact grid sizes and valid themes', () => {
  const dnd = createPresetChart('dnd-dev');
  assert.equal(dnd.gridSize, 3);
  assert.equal(dnd.cells.length, 9);
  assert.deepEqual(dnd.colHeaders, ['Lawful', 'Neutral', 'Chaotic']);
  assert.deepEqual(dnd.rowHeaders, ['Good', 'Neutral', 'Evil']);
  assert.equal(getCellAt(dnd, 0, 0)?.title, 'Strict TypeScript');
  assert.equal(getCellAt(dnd, 2, 2)?.title, 'YOLO Force-Push');

  const quad = createPresetChart('quadrant-matrix');
  assert.equal(quad.gridSize, 2);
  assert.equal(quad.cells.length, 4);
  assert.equal(quad.style.theme, 'light-editorial');

  const sandwich = createPresetChart('sandwich-meme');
  assert.equal(sandwich.gridSize, 3);
  assert.equal(sandwich.cells.length, 9);
  assert.equal(sandwich.style.theme, 'warm-cream');

  const blank = createPresetChart('blank-3x3');
  assert.equal(blank.gridSize, 3);
  assert.equal(blank.cells.length, 9);
  assert.equal(computeChartStats(blank).filledCells, 0);
});

test('worked example verification: default 3×3 stats and 2× PNG export layout', () => {
  const chart = createPresetChart('dnd-dev');
  const stats = computeChartStats(chart);
  assert.equal(stats.totalCells, 9);
  assert.equal(stats.filledCells, 9);
  assert.equal(stats.imageCells, 0);
  assert.equal(stats.textOnlyCells, 9);
  assert.equal(stats.emptyCells, 0);
  assert.equal(stats.completionRatio, 1);

  const layout = computeExportLayout(chart);
  assert.equal(layout.width, 1200);
  assert.equal(layout.scale, 2);
  assert.equal(layout.pixelWidth, 2400);
  assert.ok(layout.pixelHeight > 0);
  assert.equal(layout.cellRects.length, 9);
  assert.equal(layout.colHeaderRects.length, 3);
  assert.equal(layout.rowHeaderRects.length, 3);

  // Verify exact geometry consistency for docs
  console.log('WORKED_EXAMPLE_LAYOUT', {
    width: layout.width,
    height: layout.height,
    pixelWidth: layout.pixelWidth,
    pixelHeight: layout.pixelHeight,
    cellWidth: layout.cellWidth,
    cellHeight: layout.cellHeight,
  });

  // Verify non-overlapping cells & bounds containment
  for (const item of layout.cellRects) {
    assert.ok(item.rect.x >= 0);
    assert.ok(item.rect.y >= 0);
    assert.ok(item.rect.x + item.rect.width <= layout.width);
    assert.ok(item.rect.y + item.rect.height <= layout.height);
  }
  for (let i = 0; i < layout.cellRects.length; i += 1) {
    for (let j = i + 1; j < layout.cellRects.length; j += 1) {
      const a = layout.cellRects[i].rect;
      const b = layout.cellRects[j].rect;
      const overlapX = a.x < b.x + b.width && a.x + a.width > b.x;
      const overlapY = a.y < b.y + b.height && a.y + a.height > b.y;
      assert.equal(overlapX && overlapY, false, 'cells must not overlap');
    }
  }
});

test('export layout works for 2×2, 3×3, and 5×5 at 1200/1800 and 1×/2×', () => {
  const base = createPresetChart('dnd-dev');
  for (const size of [2, 3, 5] as const) {
    for (const width of [1200, 1800] as const) {
      for (const scale of [1, 2] as const) {
        let state = changeGridSize(base, size);
        state = updateStyle(state, { exportWidth: width, exportScale: scale });
        const layout = computeExportLayout(state);
        assert.equal(layout.pixelWidth, width * scale);
        assert.equal(layout.pixelHeight, layout.height * scale);
        assert.equal(layout.cellRects.length, size * size);
        assert.ok(layout.cellWidth > 50);
        assert.ok(layout.cellHeight > 50);
      }
    }
  }
  const noAxes = computeExportLayout(updateStyle(base, { showAxes: false }));
  assert.equal(noAxes.cornerRect, null);
  assert.equal(noAxes.colHeaderRects.length, 0);
  assert.equal(noAxes.rowHeaderRects.length, 0);
});

test('changeGridSize preserves overlapping cells and resizes headers', () => {
  const dnd = createPresetChart('dnd-dev');
  const mega = changeGridSize(dnd, 5);
  assert.equal(mega.gridSize, 5);
  assert.equal(mega.cells.length, 25);
  assert.equal(mega.colHeaders.length, 5);
  assert.equal(mega.rowHeaders.length, 5);
  assert.equal(getCellAt(mega, 0, 0)?.title, 'Strict TypeScript');
  assert.equal(getCellAt(mega, 2, 2)?.title, 'YOLO Force-Push');
  assert.equal(getCellAt(mega, 4, 4)?.title, '');

  const quad = changeGridSize(dnd, 2);
  assert.equal(quad.gridSize, 2);
  assert.equal(quad.cells.length, 4);
  assert.equal(getCellAt(quad, 0, 0)?.title, 'Strict TypeScript');
  assert.equal(getCellAt(quad, 1, 1)?.title, 'Works on My Machine');
});

test('axis presets & alignment labels handle neutral center and empty headers', () => {
  const dnd = createPresetChart('dnd-dev');
  assert.equal(getAlignmentLabel(dnd, 0, 0), 'Lawful Good');
  assert.equal(getAlignmentLabel(dnd, 1, 1), 'True Neutral');
  assert.equal(getAlignmentLabel(dnd, 2, 2), 'Chaotic Evil');

  const cleared = updateColHeader(updateRowHeader(dnd, 0, ''), 0, '');
  assert.equal(getAlignmentLabel(cleared, 0, 0), 'R1 · C1');

  const mega = applyAxisPreset(changeGridSize(dnd, 5), 'quadrant-impact');
  assert.equal(mega.colHeaders.length, 5);
  assert.equal(mega.rowHeaders.length, 5);
  assert.equal(mega.colHeaders[0], 'Trivial');
});

test('swapCells and shiftCell keep fixed coordinates while exchanging content', () => {
  const dnd = createPresetChart('dnd-dev');
  const swapped = swapCells(dnd, 'r0c0', 'r2c2');
  assert.equal(getCellAt(swapped, 0, 0)?.id, 'r0c0');
  assert.equal(getCellAt(swapped, 0, 0)?.title, 'YOLO Force-Push');
  assert.equal(getCellAt(swapped, 2, 2)?.id, 'r2c2');
  assert.equal(getCellAt(swapped, 2, 2)?.title, 'Strict TypeScript');

  const edgeMove = shiftCell(dnd, 'r0c0', 'up');
  assert.equal(edgeMove.nextSelectedId, 'r0c0');
  assert.equal(getCellAt(edgeMove.state, 0, 0)?.title, 'Strict TypeScript');

  const rightMove = shiftCell(dnd, 'r0c0', 'right');
  assert.equal(rightMove.nextSelectedId, 'r0c1');
  assert.equal(getCellAt(rightMove.state, 0, 1)?.title, 'Strict TypeScript');
  assert.equal(getCellAt(rightMove.state, 0, 0)?.title, 'Auto-Formatter');
});

test('cell updates enforce bounds, hex validation, and safe data URLs', () => {
  let state = createPresetChart('blank-3x3');
  state = updateChartMeta(state, {
    title: 'A'.repeat(200),
    subtitle: 'B'.repeat(200),
  });
  assert.equal(state.title.length, MAX_TITLE_LENGTH);
  assert.equal(state.subtitle.length, MAX_SUBTITLE_LENGTH);

  state = updateColHeader(state, 0, 'C'.repeat(80));
  assert.equal(state.colHeaders[0].length, MAX_HEADER_LENGTH);

  state = updateCell(state, 'r0c0', {
    title: 'T'.repeat(100),
    caption: 'D'.repeat(200),
    color: '#abc',
    imageDataUrl: TINY_PNG_DATA_URL,
    imageFit: 'contain',
  });
  const cell = getCellAt(state, 0, 0)!;
  assert.equal(cell.title.length, MAX_CELL_TITLE_LENGTH);
  assert.equal(cell.caption.length, MAX_CELL_CAPTION_LENGTH);
  assert.equal(cell.color, '#AABBCC');
  assert.equal(cell.imageDataUrl, TINY_PNG_DATA_URL);
  assert.equal(cell.imageFit, 'contain');

  // Reject unsafe SVG/JS image URLs
  state = updateCell(state, 'r0c0', { imageDataUrl: 'data:image/svg+xml;base64,PHN2Zz4=' });
  assert.equal(getCellAt(state, 0, 0)?.imageDataUrl, TINY_PNG_DATA_URL);

  state = clearCellImage(state, 'r0c0');
  assert.equal(getCellAt(state, 0, 0)?.imageDataUrl, null);
  assert.ok(getCellAt(state, 0, 0)!.title.length > 0);

  state = clearCell(state, 'r0c0');
  assert.equal(getCellAt(state, 0, 0)?.title, '');
  assert.equal(getCellAt(state, 0, 0)?.caption, '');
});

test('color, monogram, image file, filename, and resize helpers', () => {
  assert.equal(isValidHexColor('#0f0'), true);
  assert.equal(isValidHexColor('#10B981'), true);
  assert.equal(isValidHexColor('red'), false);
  assert.equal(normalizeHexColor('#f0a'), '#FF00AA');
  assert.equal(normalizeHexColor('nope'), null);

  assert.equal(contrastTextColor('#FFFFFF'), '#0F172A');
  assert.equal(contrastTextColor('#0F172A'), '#FFFFFF');

  assert.equal(getMonogram('Strict TypeScript'), 'ST');
  assert.equal(getMonogram('Burrito'), 'BU');
  assert.equal(getMonogram('   '), '·');

  assert.equal(isSafeImageDataUrl(TINY_PNG_DATA_URL), true);
  assert.equal(isSafeImageDataUrl('https://evil.example/a.png'), false);
  assert.equal(isSafeImageDataUrl('data:image/svg+xml;base64,AAA='), false);

  assert.equal(isAcceptedImageFile('cat.png', 'image/png'), true);
  assert.equal(isAcceptedImageFile('cat.webp', ''), true);
  assert.equal(isAcceptedImageFile('cat.svg', 'image/svg+xml'), false);

  assert.equal(slugifyFilename('Dev Workflow Alignment!'), 'dev-workflow-alignment');
  assert.equal(slugifyFilename('   '), 'alignment-chart');

  assert.deepEqual(computeResizedDimensions(400, 300, 512), { width: 400, height: 300 });
  assert.deepEqual(computeResizedDimensions(2048, 1024, 512), { width: 512, height: 256 });
  assert.equal(getThemePalette('dark-parchment').isDark, true);
  assert.equal(getThemePalette('warm-cream').isDark, false);
});

test('JSON backup serialization and strict schema validation', () => {
  const original = updateCell(createPresetChart('dnd-dev'), 'r0c1', {
    imageDataUrl: TINY_PNG_DATA_URL,
  });
  const json = serializeChartJson(original);
  const parsed = parseChartJson(json);
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.deepEqual(parsed.state, original);
  }

  assert.deepEqual(parseChartJson('   '), { ok: false, code: 'empty' });
  assert.deepEqual(parseChartJson('{broken'), { ok: false, code: 'invalid-json' });
  assert.deepEqual(parseChartJson('[]'), { ok: false, code: 'not-object' });
  assert.deepEqual(parseChartJson(JSON.stringify({ schemaVersion: 99 })), {
    ok: false,
    code: 'bad-version',
  });
  assert.deepEqual(parseChartJson(JSON.stringify({ ...original, gridSize: 4 })), {
    ok: false,
    code: 'bad-grid-size',
  });
  assert.deepEqual(parseChartJson(JSON.stringify({ ...original, colHeaders: ['OnlyOne'] })), {
    ok: false,
    code: 'bad-headers',
  });
  assert.deepEqual(parseChartJson(JSON.stringify({ ...original, cells: [] })), {
    ok: false,
    code: 'bad-cells',
  });
  const badImageCells = original.cells.map((c, i) =>
    i === 0 ? { ...c, imageDataUrl: 'javascript:alert(1)' } : c,
  );
  assert.deepEqual(parseChartJson(JSON.stringify({ ...original, cells: badImageCells })), {
    ok: false,
    code: 'bad-image-url',
  });
  assert.deepEqual(
    parseChartJson(JSON.stringify({ ...original, style: { ...original.style, theme: 'neon' } })),
    { ok: false, code: 'bad-style' },
  );
});

test('Markdown table and plain-text summaries escape pipes and preserve alignment', () => {
  const chart = updateCell(createPresetChart('quadrant-matrix'), 'r0c0', {
    title: 'Fast | Easy',
  });
  const md = formatMarkdownTable(chart);
  assert.match(md, /## Product Priority Matrix/);
  assert.match(md, /\| Low Effort \| High Effort \|/);
  assert.match(md, /Fast \\\| Easy/);

  const txt = formatPlainTextSummary(chart);
  assert.match(txt, /\[Low Effort High Impact\] Fast \| Easy/);
  assert.match(txt, /\[High Effort Low Impact\] Time Sinks/);
});
