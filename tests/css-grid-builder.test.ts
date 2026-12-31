import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import {
  addTile,
  analyzeGrid,
  buildAreaNameMap,
  buildFullHtmlDocument,
  clampTile,
  detectOverlaps,
  findFirstOpenSlot,
  getPresetConfig,
  GRID_PRESETS,
  MAX_COLUMNS,
  MAX_ROWS,
  MAX_TILES,
  parseBoundedInt,
  removeTile,
  resizeGrid,
  resolveTemplateColumns,
  sanitizeIdentifier,
  updateTile,
  validateCustomTemplate,
  type GridConfig,
} from '../src/apps/css-grid-builder/grid.ts';

test('all presets are valid with zero overlaps and full coverage', () => {
  assert.equal(GRID_PRESETS.length, 6);
  for (const preset of GRID_PRESETS) {
    const analysis = analyzeGrid(preset.config);
    assert.equal(
      analysis.stats.hasOverlaps,
      false,
      `Preset ${preset.id} should not have overlaps`,
    );
    assert.equal(
      analysis.stats.overlapCellCount,
      0,
      `Preset ${preset.id} overlap cell count should be 0`,
    );
    assert.equal(
      analysis.areasValid,
      true,
      `Preset ${preset.id} should produce valid grid-template-areas`,
    );
    assert.equal(
      analysis.stats.coveredCells,
      analysis.stats.totalCells,
      `Preset ${preset.id} should fill all cells`,
    );
    assert.equal(analysis.stats.coverageRatio, 1);
  }
});

test('Classic Bento worked example matches documented output exactly', () => {
  const bento = getPresetConfig('bento');
  const analysis = analyzeGrid(bento);

  assert.equal(analysis.stats.columns, 4);
  assert.equal(analysis.stats.rows, 3);
  assert.equal(analysis.stats.totalCells, 12);
  assert.equal(analysis.stats.tileCount, 6);
  assert.equal(analysis.stats.coveredCells, 12);
  assert.equal(analysis.stats.emptyCells, 0);
  assert.equal(analysis.stats.overlapCellCount, 0);
  assert.equal(analysis.stats.coverageRatio, 1);
  assert.equal(analysis.cssTemplateColumns, 'repeat(4, minmax(0, 1fr))');

  assert.deepEqual(analysis.areaMatrix, [
    ['hero', 'hero', 'stats', 'stats'],
    ['hero', 'hero', 'activity', 'profile'],
    ['footer', 'footer', 'activity', 'quick'],
  ]);

  assert.ok(analysis.areasOutput.includes('"hero hero stats stats"'));
  assert.ok(analysis.areasOutput.includes('"hero hero activity profile"'));
  assert.ok(analysis.areasOutput.includes('"footer footer activity quick";'));
  assert.ok(analysis.cssOutput.includes('gap: 16px;'));
  assert.ok(analysis.cssOutput.includes('min-height: 420px;'));
  assert.ok(analysis.cssOutput.includes('@media (max-width: 768px)'));
});

test('clampTile keeps start positions and spans inside grid bounds', () => {
  const clamped = clampTile(
    {
      id: 'tile-x',
      label: 'Overflow',
      colStart: 10,
      rowStart: -2,
      colSpan: 5,
      rowSpan: 9,
      accent: 99,
    },
    4,
    3,
  );

  assert.equal(clamped.colStart, 4);
  assert.equal(clamped.rowStart, 1);
  assert.equal(clamped.colSpan, 1);
  assert.equal(clamped.rowSpan, 3);
  assert.equal(clamped.accent, 99 % 8);
});

test('resizeGrid clamps existing tiles when shrinking columns or rows', () => {
  const bento = getPresetConfig('bento');
  const shrunk = resizeGrid(bento, 2, 2);
  assert.equal(shrunk.columns, 2);
  assert.equal(shrunk.rows, 2);

  for (const tile of shrunk.tiles) {
    assert.ok(tile.colStart >= 1 && tile.colStart <= 2);
    assert.ok(tile.rowStart >= 1 && tile.rowStart <= 2);
    assert.ok(tile.colStart + tile.colSpan - 1 <= 2);
    assert.ok(tile.rowStart + tile.rowSpan - 1 <= 2);
  }
});

test('findFirstOpenSlot scans row by row and returns null when full', () => {
  const bento = getPresetConfig('bento');
  assert.equal(findFirstOpenSlot(bento.tiles, 4, 3), null);

  const withoutStats = removeTile(bento, 'tile-2');
  const open = findFirstOpenSlot(withoutStats.tiles, 4, 3);
  assert.deepEqual(open, { rowStart: 1, colStart: 3 });
});

test('addTile places in first open slot and enforces MAX_TILES limit', () => {
  const empty: GridConfig = { ...getPresetConfig('feature-3col'), tiles: [] };
  const added = addTile(empty, 'Card A');
  if (!added.ok) assert.fail(added.error);

  assert.equal(added.value.addedTile.rowStart, 1);
  assert.equal(added.value.addedTile.colStart, 1);
  assert.equal(added.value.addedTile.label, 'Card A');
  assert.equal(added.value.config.tiles.length, 1);

  let current = empty;
  for (let i = 0; i < MAX_TILES; i += 1) {
    const res = addTile(current, `T${i + 1}`);
    if (!res.ok) assert.fail(res.error);
    current = res.value.config;
  }
  assert.equal(current.tiles.length, MAX_TILES);

  const overflow = addTile(current, 'Too many');
  assert.equal(overflow.ok, false);
  if (!overflow.ok) {
    assert.equal(overflow.error, 'too_many_tiles');
  }
});

test('updateTile modifies only the target tile immutably', () => {
  const bento = getPresetConfig('bento');
  const updated = updateTile(bento, 'tile-1', { label: 'Banner', colSpan: 3 });
  assert.equal(bento.tiles[0].label, 'Hero');
  assert.equal(bento.tiles[0].colSpan, 2);
  assert.equal(updated.tiles[0].label, 'Banner');
  assert.equal(updated.tiles[0].colSpan, 3);
  assert.equal(updated.tiles[1].label, 'Stats');
});

test('detectOverlaps catches overlapping cells and counts unique pairs', () => {
  const overlapInfo = detectOverlaps(
    [
      { id: 'a', label: 'A', colStart: 1, rowStart: 1, colSpan: 2, rowSpan: 2, accent: 0 },
      { id: 'b', label: 'B', colStart: 2, rowStart: 2, colSpan: 2, rowSpan: 1, accent: 1 },
      { id: 'c', label: 'C', colStart: 2, rowStart: 2, colSpan: 1, rowSpan: 1, accent: 2 },
    ],
    4,
    3,
  );

  assert.equal(overlapInfo.overlapCellCount, 1);
  assert.deepEqual(overlapInfo.overlappingCells[0], {
    row: 2,
    col: 2,
    tileIds: ['a', 'b', 'c'],
  });
  assert.equal(overlapInfo.pairs.length, 3);
  assert.equal(overlapInfo.overlappingTileIds.length, 3);

  const analysis = analyzeGrid({
    columns: 4,
    rows: 3,
    templateMode: 'minmax',
    customColTemplate: '',
    colGap: 16,
    rowGap: 16,
    minHeight: 300,
    mobileStack: false,
    tiles: [
      { id: 'a', label: 'A', colStart: 1, rowStart: 1, colSpan: 2, rowSpan: 2, accent: 0 },
      { id: 'b', label: 'B', colStart: 2, rowStart: 2, colSpan: 2, rowSpan: 1, accent: 1 },
    ],
  });
  assert.equal(analysis.areasValid, false);
  assert.equal(analysis.stats.hasOverlaps, true);
  assert.equal(analysis.stats.coveredCells, 5);
  assert.ok(analysis.areasOutput.startsWith('/* Warning:'));
});

test('sanitizeIdentifier handles Vietnamese accents, digits, and duplicates', () => {
  const used = new Set<string>();
  assert.equal(sanitizeIdentifier('Tiêu đề chính', 1, used), 'tieu-de-chinh');
  assert.equal(sanitizeIdentifier('Đầu trang', 2, used), 'dau-trang');
  assert.equal(sanitizeIdentifier('123 Box', 3, used), 'area-123-box');
  assert.equal(sanitizeIdentifier('!!!', 4, used), 'item-4');
  assert.equal(sanitizeIdentifier('Đầu trang', 5, used), 'dau-trang-2');

  const map = buildAreaNameMap([
    { id: 't1', label: 'Card', colStart: 1, rowStart: 1, colSpan: 1, rowSpan: 1, accent: 0 },
    { id: 't2', label: 'Card', colStart: 2, rowStart: 1, colSpan: 1, rowSpan: 1, accent: 1 },
  ]);
  assert.equal(map.t1, 'card');
  assert.equal(map.t2, 'card-2');
});

test('validateCustomTemplate accepts safe tracks and rejects unsafe characters', () => {
  const okRes = validateCustomTemplate('240px repeat(2, minmax(0, 1fr)) 20%');
  if (!okRes.ok) assert.fail(okRes.error);
  assert.equal(okRes.value, '240px repeat(2, minmax(0, 1fr)) 20%');

  const badInputs = ['', '   ', '1fr; background: red', '1fr } body {', '<script>', 'a'.repeat(201)];
  for (const bad of badInputs) {
    const res = validateCustomTemplate(bad);
    assert.equal(res.ok, false, `Should reject template: ${bad}`);
  }

  assert.equal(resolveTemplateColumns(4, 'fr', 'ignored'), 'repeat(4, 1fr)');
  assert.equal(
    resolveTemplateColumns(4, 'custom', 'bad;value'),
    'repeat(4, minmax(0, 1fr))',
  );
  assert.equal(
    resolveTemplateColumns(3, 'custom', '1fr 2fr 1fr'),
    '1fr 2fr 1fr',
  );
});

test('dashboard and holy grail presets apply their sidebar tracks', () => {
  const tracks = {
    dashboard: '240px repeat(3, minmax(0, 1fr))',
    'holy-grail': '220px repeat(2, minmax(0, 1fr)) 220px',
  } as const;
  const tailwind = {
    dashboard: 'min-[769px]:grid-cols-[240px_repeat(3,minmax(0,1fr))]',
    'holy-grail': 'min-[769px]:grid-cols-[220px_repeat(2,minmax(0,1fr))_220px]',
  } as const;
  for (const id of ['dashboard', 'holy-grail'] as const) {
    const analysis = analyzeGrid(getPresetConfig(id));
    assert.equal(analysis.cssTemplateColumns, tracks[id]);
    assert.ok(analysis.cssOutput.includes(`grid-template-columns: ${tracks[id]};`));
    assert.ok(analysis.areasOutput.includes(`grid-template-columns: ${tracks[id]};`));
    assert.ok(analysis.tailwindOutput.includes(tailwind[id]));
  }
});

test('changing the column count drops preset sidebar tracks but keeps typed ones', () => {
  const dashboard = getPresetConfig('dashboard');
  assert.equal(resizeGrid(dashboard, 4, 2).customColTemplate, dashboard.customColTemplate);

  const wider = analyzeGrid(resizeGrid(dashboard, 6, 3));
  assert.equal(wider.cssTemplateColumns, 'repeat(6, minmax(0, 1fr))');

  assert.equal(resizeGrid(getPresetConfig('holy-grail'), 6, 3).templateMode, 'minmax');

  const typed = { ...dashboard, customColTemplate: '100px 1fr 1fr 1fr' };
  assert.equal(resizeGrid(typed, 6, 3).customColTemplate, '100px 1fr 1fr 1fr');
});

test('parseBoundedInt accepts only plain decimal integer text', () => {
  for (const bad of ['0x4', '4.5', '4.0', '1e0', '+4', '']) {
    assert.deepEqual(
      parseBoundedInt(bad, 1, MAX_ROWS, 'invalid_rows'),
      { ok: false, error: 'invalid_number' },
      `Should reject ${JSON.stringify(bad)}`,
    );
  }
  for (const good of [' 4 ', '4']) {
    assert.deepEqual(parseBoundedInt(good, 1, MAX_ROWS, 'invalid_rows'), { ok: true, value: 4 });
  }
});

test('parseBoundedInt checks integers and range bounds', () => {
  const valid = parseBoundedInt('6', 1, MAX_COLUMNS, 'invalid_columns');
  if (!valid.ok) assert.fail(valid.error);
  assert.equal(valid.value, 6);

  const empty = parseBoundedInt('', 1, MAX_ROWS, 'invalid_rows');
  assert.equal(empty.ok, false);
  if (!empty.ok) assert.equal(empty.error, 'invalid_number');

  const decimal = parseBoundedInt('3.5', 1, MAX_ROWS, 'invalid_rows');
  assert.equal(decimal.ok, false);
  if (!decimal.ok) assert.equal(decimal.error, 'invalid_number');

  const outOfRange = parseBoundedInt('12', 1, MAX_ROWS, 'invalid_rows');
  assert.equal(outOfRange.ok, false);
  if (!outOfRange.ok) assert.equal(outOfRange.error, 'invalid_rows');
});

test('HTML, CSS, Tailwind, and full document generators format and escape properly', () => {
  const custom = {
    columns: 3,
    rows: 2,
    templateMode: 'fr' as const,
    customColTemplate: '',
    colGap: 16,
    rowGap: 18,
    minHeight: 0,
    mobileStack: false,
    tiles: [
      {
        id: 'tile-1',
        label: '<Hero & "Main">',
        colStart: 1,
        rowStart: 1,
        colSpan: 2,
        rowSpan: 1,
        accent: 0,
      },
    ],
  };

  const analysis = analyzeGrid(custom);
  assert.ok(analysis.cssOutput.includes('column-gap: 16px;'));
  assert.ok(analysis.cssOutput.includes('row-gap: 18px;'));
  assert.equal(analysis.cssOutput.includes('min-height:'), false);
  assert.equal(analysis.cssOutput.includes('@media (max-width: 768px)'), false);

  assert.ok(analysis.htmlOutput.includes('&lt;Hero &amp; &quot;Main&quot;&gt;'));
  assert.equal(analysis.htmlOutput.includes('<Hero'), false);

  assert.ok(
    analysis.tailwindOutput.includes('grid grid-cols-[repeat(3,1fr)] grid-rows-2 gap-x-4 gap-y-[18px]'),
  );
  assert.ok(analysis.tailwindOutput.includes('col-start-1 col-span-2 row-start-1 row-span-1'));

  const mobileAnalysis = analyzeGrid({ ...custom, colGap: 16, rowGap: 16, mobileStack: true });
  const mobileGrid = 'grid-cols-1 min-[769px]:grid-cols-[repeat(3,1fr)] min-[769px]:grid-rows-2 gap-4';
  assert.ok(mobileAnalysis.tailwindOutput.includes(mobileGrid));
  assert.ok(mobileAnalysis.tailwindOutput.includes('min-[769px]:col-start-1 min-[769px]:col-span-2'));

  const doc = buildFullHtmlDocument('Grid <Demo>', analysis.cssOutput, analysis.htmlOutput);
  assert.ok(doc.startsWith('<!doctype html>'));
  assert.ok(doc.includes('<title>Grid &lt;Demo&gt;</title>'));
  assert.ok(doc.includes('<style>'));
  assert.ok(doc.includes('.grid-layout {'));
});

test('full HTML document declares the page language and defaults to en', () => {
  assert.ok(buildFullHtmlDocument('Raster', '', '', 'de').includes('<html lang="de">'));
  assert.ok(buildFullHtmlDocument('Grid', '', '').includes('<html lang="en">'));
});

test('Tailwind export keeps the selected column tracks', () => {
  const threeCols = {
    ...getPresetConfig('feature-3col'),
    templateMode: 'custom' as const,
    customColTemplate: '240px minmax(0, 1fr) 300px',
    mobileStack: false,
  };
  const custom = analyzeGrid(threeCols);
  assert.ok(custom.tailwindOutput.includes('grid-cols-[240px_minmax(0,1fr)_300px]'));
  assert.equal(custom.tailwindOutput.includes('grid-cols-3'), false);

  const equal = analyzeGrid({ ...threeCols, templateMode: 'fr' as const });
  assert.ok(equal.tailwindOutput.includes('grid-cols-[repeat(3,1fr)]'));

  const fallback = analyzeGrid({ ...threeCols, customColTemplate: 'bad;value' });
  assert.equal(fallback.cssTemplateColumns, 'repeat(3, minmax(0, 1fr))');
  assert.ok(fallback.tailwindOutput.includes('grid-cols-3'));
});

test('sanitizeIdentifier avoids CSS keywords that grid-area would misread', () => {
  const used = new Set<string>();
  assert.equal(sanitizeIdentifier('Auto', 1, used), 'area-auto');
  assert.equal(sanitizeIdentifier('Span', 2, used), 'area-span');
  assert.equal(sanitizeIdentifier('Inherit', 3, used), 'area-inherit');
  assert.equal(sanitizeIdentifier('Default', 5, used), 'area-default');
  assert.equal(sanitizeIdentifier('Auto', 4, used), 'area-auto-2');
});

test('named-area CSS places a tile called Auto in its own area', () => {
  const analysis = analyzeGrid({
    columns: 2,
    rows: 1,
    templateMode: 'minmax',
    customColTemplate: '',
    colGap: 16,
    rowGap: 16,
    minHeight: 0,
    mobileStack: false,
    tiles: [{ id: 'a', label: 'Auto', colStart: 1, rowStart: 1, colSpan: 2, rowSpan: 1, accent: 0 }],
  });
  assert.equal(analysis.areasValid, true);
  assert.ok(analysis.areasOutput.includes('"area-auto area-auto"'));
  assert.ok(analysis.areasOutput.includes('grid-area: area-auto;'));
  assert.equal(analysis.areasOutput.includes('grid-area: auto;'), false);
});

test('every locale title and description fits the search result limits', () => {
  const dir = new URL('../src/apps/css-grid-builder/locales/', import.meta.url);
  for (const file of readdirSync(dir)) {
    const pack = JSON.parse(readFileSync(new URL(file, dir), 'utf8'));
    assert.ok([...pack.title].length <= 60, `${file} title`);
    assert.ok([...pack.description].length <= 155, `${file} description`);
  }
});
