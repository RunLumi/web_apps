import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBomCsv,
  buildBomText,
  calculateDeck,
  convertDeckUnitSystem,
  DEFAULT_DECK_CONFIG,
  round2,
  type BomExportLabels,
  type DeckConfig,
} from '../src/apps/deck-board-joist-calculator/deck.ts';

const SAMPLE_LABELS: BomExportLabels = {
  colCategory: 'Category',
  colItem: 'Item',
  colQty: 'Qty',
  colUnit: 'Unit',
  colNotes: 'Notes',
  colSubtotal: 'Subtotal',
  catDecking: 'Decking',
  catFraming: 'Framing',
  catHardware: 'Hardware',
  catFoundation: 'Foundation',
  itemDeckBoards: 'Decking boards',
  itemCutMix: 'Cut mix',
  itemJoists: 'Joists',
  itemLedger: 'Ledger',
  itemRimJoists: 'Rim joists',
  itemBlocking: 'Blocking',
  itemBeams: 'Beams',
  itemFastenersScrews: 'Deck screws',
  itemFastenersHidden: 'Hidden clips',
  itemBorderScrews: 'Border face screws',
  itemHangers: 'Joist hangers',
  itemFootings: 'Footings',
  itemConcrete: 'Concrete',
  unitPieces: 'pcs',
  unitBoxes: 'boxes',
  unitBags: 'bags',
  unitM3: 'm3',
  unitLengthShort: 'ft',
  unitAreaSq: 'sq ft',
  headerTitle: 'BOM',
  totalEstimate: 'Total',
  noteStockLen: 'Stock {len} {unit}',
  noteLinear: 'Total {len} {unit}',
  noteFramingLen: 'Framing {len} {unit}',
  notePier: '12x36 pier',
  noteFastenerBox: '{count} ({perBox}/box)',
  noteHangers: '2 per joist',
  noteBorderMiter: '10% miter, corner allowance',
  noteMixWaste: '{pct}% waste',
};

describe('deck-board-joist-calculator', () => {
  it('matches exact worked example for 16x12 ft rectangular deck', () => {
    const res = calculateDeck(DEFAULT_DECK_CONFIG);
    assert.equal(res.ok, true);
    if (!res.ok) return;

    const e = res.estimate;
    assert.equal(e.areaSqFt, 192);
    assert.equal(e.perimeterDisplay, 56);
    assert.equal(e.actualBoardWidthIn, 5.5);
    assert.equal(e.gapIn, 0.1875);
    assert.equal(e.effectivePitchIn, 5.6875);
    assert.equal(e.infieldRowCount, 26);
    assert.equal(e.infieldLinearIn, 26 * 192);
    assert.equal(round2(e.infieldLinearWithWasteIn / 12), 457.6);
    assert.equal(e.deckBoardCount, 29);
    assert.equal(e.cutMixTotalBoards, 26);
    assert.deepEqual(e.cutMix, [{ stockLength: 16, count: 26, totalLinear: 416 }]);

    // Framing at 16" OC
    assert.equal(e.joistCount, 13);
    assert.equal(e.ledgerLinearIn, 192);
    assert.equal(e.rimLinearIn, 480); // 12 + 16 + 12 = 40 ft
    assert.equal(e.blockingRowCount, 1);
    assert.equal(e.blockingPieceCount, 12);
    assert.equal(e.beamLineCount, 1);
    assert.equal(e.footingCount, 3);
    assert.equal(e.concreteBags80lb, 12);

    // Hardware
    assert.equal(e.joistCrossings, 338);
    assert.equal(e.fastenerCount, 676);
    assert.equal(e.fastenerBoxes, 2);
    assert.equal(e.joistHangers, 26);
    assert.equal(e.warnings.length, 0);
  });

  it('computes L-shaped deck area, perimeter, wing beam, and blueprint outline', () => {
    const cfg: DeckConfig = {
      ...DEFAULT_DECK_CONFIG,
      shape: 'l-shape',
      width: 20,
      depth: 12,
      extWidth: 10,
      extDepth: 8,
    };
    const res = calculateDeck(cfg);
    assert.equal(res.ok, true);
    if (!res.ok) return;

    const e = res.estimate;
    assert.equal(e.areaSqFt, 20 * 12 + 10 * 8); // 320 sq ft
    assert.equal(e.perimeterDisplay, 2 * (20 + 12 + 8)); // 80 ft
    assert.equal(e.blueprint.outline.length, 6);
    assert.equal(e.beamLineCount, 2); // main beam + wing beam
    assert.ok(e.footingCount >= 5);
    assert.ok(e.warnings.includes('long_joist_span'));
  });

  it('handles metric unit conversion and metric joist spacing presets', () => {
    const metricCfg = convertDeckUnitSystem(DEFAULT_DECK_CONFIG, 'metric');
    assert.equal(metricCfg.unitSystem, 'metric');
    assert.equal(metricCfg.boardProfile, 'metric-140');
    assert.ok(metricCfg.width > 4.5 && metricCfg.width < 5.2);

    const res = calculateDeck({
      ...metricCfg,
      width: 4.8,
      depth: 3.6,
      joistSpacing: '16', // 400 mm OC
      boardLength: 4.8,
    });
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(res.estimate.areaSqM, 17.28);
    assert.equal(res.estimate.joistCount, 13); // ceil(4800/400) + 1 = 13
    assert.equal(round2(res.estimate.joistSpacingIn * 25.4), 400);
  });

  it('calculates 45-degree diagonal boards with extra cut allowance and composite spacing warning', () => {
    const compositeDiag16: DeckConfig = {
      ...DEFAULT_DECK_CONFIG,
      boardProfile: 'composite-5.5',
      orientation: 'diagonal',
      joistSpacing: '16',
    };
    const res16 = calculateDeck(compositeDiag16);
    assert.equal(res16.ok, true);
    if (!res16.ok) return;

    assert.ok(res16.estimate.warnings.includes('composite_diagonal_12'));
    assert.ok(res16.estimate.diagonalExtraPct > 0);
    assert.ok(res16.estimate.infieldLinearIn > 26 * 192);

    const res12 = calculateDeck({ ...compositeDiag16, joistSpacing: '12' });
    assert.equal(res12.ok, true);
    if (!res12.ok) return;
    assert.equal(res12.estimate.warnings.includes('composite_diagonal_12'), false);
  });

  it('warns when composite decking uses 24 in OC or perpendicular orientation is chosen', () => {
    const comp24 = calculateDeck({
      ...DEFAULT_DECK_CONFIG,
      boardProfile: 'composite-5.5',
      joistSpacing: '24',
    });
    assert.equal(comp24.ok, true);
    if (comp24.ok) {
      assert.ok(comp24.estimate.warnings.includes('composite_24_unsupported'));
    }

    const perp = calculateDeck({
      ...DEFAULT_DECK_CONFIG,
      orientation: 'perpendicular',
    });
    assert.equal(perp.ok, true);
    if (perp.ok) {
      assert.ok(perp.estimate.warnings.includes('perpendicular_framing'));
      assert.equal(perp.estimate.joistCount, 10); // ceil(144/16)+1 = 10 joists running along X
    }
  });

  it('supports single and double picture-frame borders with hidden fasteners', () => {
    const singleRes = calculateDeck({
      ...DEFAULT_DECK_CONFIG,
      pictureFrame: 'single',
      fastenerType: 'hidden',
    });
    assert.equal(singleRes.ok, true);
    if (!singleRes.ok) return;

    const doubleRes = calculateDeck({
      ...DEFAULT_DECK_CONFIG,
      pictureFrame: 'double',
      fastenerType: 'hidden',
    });
    assert.equal(doubleRes.ok, true);
    if (!doubleRes.ok) return;

    assert.equal(singleRes.estimate.borderCourseCount, 1);
    assert.equal(doubleRes.estimate.borderCourseCount, 2);
    assert.ok(singleRes.estimate.warnings.includes('picture_frame_blocking'));
    assert.ok(singleRes.estimate.borderExtraScrews > 0);
    assert.ok(doubleRes.estimate.borderLinearIn > singleRes.estimate.borderLinearIn);
    assert.ok(singleRes.estimate.blueprint.borderBands.length === 4);
  });

  it('computes accurate optional cost breakdown and exports valid CSV/TXT', () => {
    const cfg: DeckConfig = {
      ...DEFAULT_DECK_CONFIG,
      pricing: {
        enabled: true,
        currency: 'USD',
        deckBoardPrice: 30,
        framingPiecePrice: 20,
        fastenerBoxPrice: 50,
        hangerPrice: 4,
        footingPrice: 35,
      },
    };
    const res = calculateDeck(cfg);
    assert.equal(res.ok, true);
    if (!res.ok) return;

    const c = res.estimate.cost;
    assert.ok(c !== null);
    assert.equal(c.currency, 'USD');
    assert.equal(c.deckBoardsCost, 29 * 30);
    assert.equal(c.fastenersCost, 2 * 50);
    assert.equal(c.hangersCost, 26 * 4);
    assert.equal(c.footingsCost, 3 * 35);
    assert.equal(
      c.totalCost,
      round2(c.deckBoardsCost + c.framingCost + c.fastenersCost + c.hangersCost + c.footingsCost),
    );

    const csv = buildBomCsv(res.estimate, SAMPLE_LABELS);
    assert.ok(csv.includes('Category,Item,Qty,Unit,Notes,Subtotal'));
    assert.ok(csv.includes('"10% miter, corner allowance"') || csv.includes('Total'));
    assert.ok(csv.includes(`${c.totalCost} USD`));

    const txt = buildBomText(res.estimate, SAMPLE_LABELS);
    assert.ok(txt.includes('192 sq ft'));
    assert.ok(txt.includes(`Total: ${c.totalCost} USD`));
  });

  it('rejects out-of-bounds and invalid configurations cleanly', () => {
    const badWidth = calculateDeck({ ...DEFAULT_DECK_CONFIG, width: 1 });
    assert.equal(badWidth.ok, false);
    if (!badWidth.ok) assert.equal(badWidth.error, 'invalid_width');

    const badDepth = calculateDeck({ ...DEFAULT_DECK_CONFIG, depth: 200 });
    assert.equal(badDepth.ok, false);
    if (!badDepth.ok) assert.equal(badDepth.error, 'invalid_depth');

    const badExtWidth = calculateDeck({
      ...DEFAULT_DECK_CONFIG,
      shape: 'l-shape',
      width: 12,
      extWidth: 12,
    });
    assert.equal(badExtWidth.ok, false);
    if (!badExtWidth.ok) assert.equal(badExtWidth.error, 'ext_width_too_wide');

    const badGap = calculateDeck({
      ...DEFAULT_DECK_CONFIG,
      gapPreset: 'custom',
      customGap: 2,
    });
    assert.equal(badGap.ok, false);
    if (!badGap.ok) assert.equal(badGap.error, 'invalid_gap');

    const badWaste = calculateDeck({ ...DEFAULT_DECK_CONFIG, wastePct: 25 });
    assert.equal(badWaste.ok, false);
    if (!badWaste.ok) assert.equal(badWaste.error, 'invalid_waste');

    const tooSmallBorder = calculateDeck({
      ...DEFAULT_DECK_CONFIG,
      width: 2,
      depth: 2,
      pictureFrame: 'double',
    });
    assert.equal(tooSmallBorder.ok, false);
    if (!tooSmallBorder.ok) assert.equal(tooSmallBorder.error, 'deck_too_small_for_border');

    const badPrice = calculateDeck({
      ...DEFAULT_DECK_CONFIG,
      pricing: { ...DEFAULT_DECK_CONFIG.pricing, enabled: true, deckBoardPrice: -5 },
    });
    assert.equal(badPrice.ok, false);
    if (!badPrice.ok) assert.equal(badPrice.error, 'invalid_price');
  });
});
