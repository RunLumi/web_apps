import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildLogicalPages,
  computeImpositionPlan,
  createDefaultConfig,
  createDemoSourceInfo,
  formatSpreadLabel,
  formatTemplate,
  getDuplexFlipEdge,
  getNupGrid,
  getSheetDimensionsPt,
  mmToPt,
  ptToMm,
  sanitizeOutputBasename,
  sanitizeWinAnsi,
  validateConfig,
  type SourceDocumentInfo,
} from '../src/apps/pdf-booklet-imposition-maker/imposition.ts';

function readPairPages(
  pair: ReturnType<typeof computeImpositionPlan>['sheetPairs'][number],
): { front: [number | null, number | null]; back: [number | null, number | null] } {
  const fl = pair.front.slots[0]?.pageNumber ?? null;
  const fr = pair.front.slots[1]?.pageNumber ?? null;
  const bl = pair.back?.slots[0]?.pageNumber ?? null;
  const br = pair.back?.slots[1]?.pageNumber ?? null;
  return { front: [fl, fr], back: [bl, br] };
}

test('default 8-page demo zine LTR matches exact saddle-stitch worked example', () => {
  const source = createDemoSourceInfo();
  const config = createDefaultConfig();
  const plan = computeImpositionPlan(source, config);

  assert.equal(plan.mode, 'booklet');
  assert.equal(plan.sheetOrientation, 'landscape');
  assert.equal(plan.duplexFlipEdge, 'short');
  assert.equal(plan.sourcePageCount, 8);
  assert.equal(plan.paddedPageCount, 8);
  assert.equal(plan.blankPagesAdded, 0);
  assert.equal(plan.signatureCount, 1);
  assert.equal(plan.physicalSheetCount, 2);
  assert.equal(plan.outputPdfPageCount, 4);
  assert.equal(plan.totalCreepMm, 0);

  assert.deepEqual(readPairPages(plan.sheetPairs[0]), {
    front: [8, 1],
    back: [2, 7],
  });
  assert.deepEqual(readPairPages(plan.sheetPairs[1]), {
    front: [6, 3],
    back: [4, 5],
  });
  assert.equal(validateConfig(config, source).length, 0);
});

test('RTL manga binding mirrors left and right slots cleanly', () => {
  const source = createDemoSourceInfo();
  const config = { ...createDefaultConfig(), bindingDirection: 'rtl' as const };
  const plan = computeImpositionPlan(source, config);

  assert.equal(plan.physicalSheetCount, 2);
  assert.deepEqual(readPairPages(plan.sheetPairs[0]), {
    front: [1, 8],
    back: [7, 2],
  });
  assert.deepEqual(readPairPages(plan.sheetPairs[1]), {
    front: [3, 6],
    back: [5, 4],
  });
});

test('blank padding rounds up to multiple of 4 and honors back vs before-back-cover', () => {
  const padBack = buildLogicalPages(6, 'back', 0);
  assert.equal(padBack.paddedPageCount, 8);
  assert.equal(padBack.blankPagesAdded, 2);
  assert.deepEqual(padBack.signatures[0], [1, 2, 3, 4, 5, 6, null, null]);

  const padBeforeCover = buildLogicalPages(6, 'before-back-cover', 0);
  assert.equal(padBeforeCover.paddedPageCount, 8);
  assert.equal(padBeforeCover.blankPagesAdded, 2);
  assert.deepEqual(padBeforeCover.signatures[0], [1, 2, 3, 4, 5, null, null, 6]);

  const source6: SourceDocumentInfo = { ...createDemoSourceInfo(), pageCount: 6, isDemo: false };
  const planCover = computeImpositionPlan(source6, {
    ...createDefaultConfig(),
    padPosition: 'before-back-cover',
  });
  assert.deepEqual(readPairPages(planCover.sheetPairs[0]), {
    front: [6, 1],
    back: [2, null],
  });
  assert.deepEqual(readPairPages(planCover.sheetPairs[1]), {
    front: [null, 3],
    back: [4, 5],
  });

  // Single-page PDF pads safely to 4 pages without popping the only page incorrectly
  const single = buildLogicalPages(1, 'before-back-cover', 0);
  assert.deepEqual(single.signatures[0], [1, null, null, null]);
});

test('progressive paper creep shifts inner sheets inward toward center spine', () => {
  const source16: SourceDocumentInfo = { ...createDemoSourceInfo(), pageCount: 16, isDemo: false };
  const config = { ...createDefaultConfig(), creepPerSheetMm: 0.5 };
  const plan = computeImpositionPlan(source16, config);

  assert.equal(plan.physicalSheetCount, 4);
  assert.equal(plan.totalCreepMm, 1.5);
  assert.deepEqual(
    plan.sheetPairs.map((p) => p.creepMm),
    [0, 0.5, 1, 1.5],
  );

  // Sheet 1 (outermost) has 0 pt shift
  assert.equal(plan.sheetPairs[0].front.slots[0].creepShiftPt, 0);
  assert.equal(plan.sheetPairs[0].front.slots[1].creepShiftPt, 0);

  // Sheet 4 (innermost) shifts left page right (+1.5 mm) and right page left (-1.5 mm)
  const expectedPt = mmToPt(1.5);
  assert.ok(Math.abs(plan.sheetPairs[3].front.slots[0].creepShiftPt - expectedPt) < 1e-6);
  assert.ok(Math.abs(plan.sheetPairs[3].front.slots[1].creepShiftPt + expectedPt) < 1e-6);
});

test('multi-signature splitting groups pages into independent saddle-stitch folds', () => {
  // 20 pages with 16-page signatures => Sig 1 (1..16, 4 sheets) + Sig 2 (17..20, 1 sheet)
  const source20: SourceDocumentInfo = { ...createDemoSourceInfo(), pageCount: 20, isDemo: false };
  const plan20 = computeImpositionPlan(source20, { ...createDefaultConfig(), signatureSize: 16 });

  assert.equal(plan20.signatureCount, 2);
  assert.deepEqual(plan20.sheetsPerSignature, [4, 1]);
  assert.equal(plan20.blankPagesAdded, 0);
  assert.equal(plan20.physicalSheetCount, 5);
  assert.deepEqual(readPairPages(plan20.sheetPairs[0]), { front: [16, 1], back: [2, 15] });
  assert.deepEqual(readPairPages(plan20.sheetPairs[4]), { front: [20, 17], back: [18, 19] });

  // 18 pages with 16-page signatures => Sig 1 (1..16) + Sig 2 (17, 18, null, null)
  const source18: SourceDocumentInfo = { ...createDemoSourceInfo(), pageCount: 18, isDemo: false };
  const plan18 = computeImpositionPlan(source18, { ...createDefaultConfig(), signatureSize: 16 });
  assert.equal(plan18.signatureCount, 2);
  assert.equal(plan18.blankPagesAdded, 2);
  assert.deepEqual(readPairPages(plan18.sheetPairs[4]), { front: [null, 17], back: [18, null] });
});

test('N-up handout grids compute exact orientations, duplex flips, and flow orders', () => {
  const source = createDemoSourceInfo(); // 8 pages

  // 4-up portrait (US Letter) => 2 sides = 1 physical duplex sheet, LONG edge flip
  const plan4 = computeImpositionPlan(source, {
    ...createDefaultConfig(),
    mode: 'nup',
    nupCount: 4,
    flowOrder: 'row-major',
  });
  assert.equal(plan4.sheetOrientation, 'portrait');
  assert.equal(plan4.duplexFlipEdge, 'long');
  assert.equal(plan4.outputPdfPageCount, 2);
  assert.equal(plan4.physicalSheetCount, 1);
  assert.deepEqual(
    plan4.sides[0].slots.map((s) => ({ p: s.pageNumber, r: s.row, c: s.col })),
    [
      { p: 1, r: 0, c: 0 },
      { p: 2, r: 0, c: 1 },
      { p: 3, r: 1, c: 0 },
      { p: 4, r: 1, c: 1 },
    ],
  );
  assert.deepEqual(
    plan4.sides[1].slots.map((s) => s.pageNumber),
    [5, 6, 7, 8],
  );

  // Column-major 4-up
  const plan4Col = computeImpositionPlan(source, {
    ...createDefaultConfig(),
    mode: 'nup',
    nupCount: 4,
    flowOrder: 'col-major',
  });
  assert.deepEqual(
    plan4Col.sides[0].slots.map((s) => ({ p: s.pageNumber, r: s.row, c: s.col })),
    [
      { p: 1, r: 0, c: 0 },
      { p: 2, r: 1, c: 0 },
      { p: 3, r: 0, c: 1 },
      { p: 4, r: 1, c: 1 },
    ],
  );

  // RTL mirrors columns within rows
  const plan4Rtl = computeImpositionPlan(source, {
    ...createDefaultConfig(),
    mode: 'nup',
    nupCount: 4,
    flowOrder: 'row-major',
    bindingDirection: 'rtl',
  });
  assert.deepEqual(
    plan4Rtl.sides[0].slots.map((s) => ({ p: s.pageNumber, r: s.row, c: s.col })),
    [
      { p: 1, r: 0, c: 1 },
      { p: 2, r: 0, c: 0 },
      { p: 3, r: 1, c: 1 },
      { p: 4, r: 1, c: 0 },
    ],
  );

  // Verify all N-up grid dimensions and duplex recommendations
  assert.deepEqual(getNupGrid(2), { cols: 2, rows: 1, orientation: 'landscape' });
  assert.deepEqual(getNupGrid(4), { cols: 2, rows: 2, orientation: 'portrait' });
  assert.deepEqual(getNupGrid(6), { cols: 3, rows: 2, orientation: 'landscape' });
  assert.deepEqual(getNupGrid(8), { cols: 4, rows: 2, orientation: 'landscape' });
  assert.deepEqual(getNupGrid(9), { cols: 3, rows: 3, orientation: 'portrait' });
  assert.equal(getDuplexFlipEdge('landscape'), 'short');
  assert.equal(getDuplexFlipEdge('portrait'), 'long');

  // Odd side count (9-up with 8 pages) produces 1 side with back = null and 1 trailing blank
  const plan9 = computeImpositionPlan(source, {
    ...createDefaultConfig(),
    mode: 'nup',
    nupCount: 9,
  });
  assert.equal(plan9.outputPdfPageCount, 1);
  assert.equal(plan9.physicalSheetCount, 1);
  assert.equal(plan9.sheetPairs[0].back, null);
  assert.equal(plan9.sides[0].slots[8].pageNumber, null);
});

test('validateConfig flags out-of-range inputs and oversized margins', () => {
  const source = createDemoSourceInfo();
  const base = createDefaultConfig();

  assert.ok(
    validateConfig({ ...base, marginMm: -1 }, source).some((i) => i.code === 'margin_range'),
  );
  assert.ok(
    validateConfig({ ...base, gutterMm: 30 }, source).some((i) => i.code === 'gutter_range'),
  );
  assert.ok(
    validateConfig({ ...base, creepPerSheetMm: 3 }, source).some((i) => i.code === 'creep_range'),
  );
  assert.ok(
    validateConfig(base, {
      ...source,
      pageCount: 0,
    }).some((i) => i.code === 'page_count_range'),
  );
  assert.ok(
    validateConfig(base, { ...source, widthPt: 0 }).some((i) => i.code === 'invalid_source_size'),
  );

  // Oversized margins on 8-up grid collapse usable cell size below 1 in
  assert.ok(
    validateConfig(
      { ...base, mode: 'nup', nupCount: 8, marginMm: 45, gutterMm: 40 },
      source,
    ).some((i) => i.code === 'margins_exceed_sheet'),
  );
});

test('geometry and string helpers behave accurately', () => {
  assert.ok(Math.abs(ptToMm(mmToPt(12.5)) - 12.5) < 1e-9);
  const letterLand = getSheetDimensionsPt('letter', 'landscape');
  assert.equal(letterLand.widthPt, 792);
  assert.equal(letterLand.heightPt, 612);
  const a4Port = getSheetDimensionsPt('a4', 'portrait');
  assert.ok(a4Port.widthPt < a4Port.heightPt);

  assert.equal(formatSpreadLabel(8, 1), '[8 | 1]');
  assert.equal(formatSpreadLabel(null, 1, '—'), '[— | 1]');
  assert.equal(formatTemplate('Sheet {n}/{t}', { n: 1, t: 2 }), 'Sheet 1/2');
  assert.equal(sanitizeOutputBasename('My Zine v2.pdf'), 'My-Zine-v2');
  assert.equal(sanitizeOutputBasename('   .pdf'), 'booklet');
  assert.equal(sanitizeWinAnsi('Zine — Issue “1”…'), 'Zine - Issue "1"...');
});
