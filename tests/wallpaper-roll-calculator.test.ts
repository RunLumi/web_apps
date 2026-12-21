import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  buildRollCutDiagramGeometry,
  buildShoppingListText,
  buildWallDiagramGeometry,
  calculateWallpaper,
  CM_PER_FOOT,
  CM_PER_INCH,
  computeCutLengthCm,
  computeStripsPerRoll,
  createDefaultInput,
  getRollPreset,
  unitToCm,
  type WallpaperInput,
} from '../src/apps/wallpaper-roll-calculator/wallpaper.ts';

test('worked example: Euro roll, 53 cm straight match, two walls + standard door', () => {
  const input = createDefaultInput();
  const res = calculateWallpaper(input);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(res.wallResults[0].grossStrips, 7); // ceil(360 / 53)
  assert.equal(res.wallResults[1].grossStrips, 6); // ceil(300 / 53)
  assert.equal(res.totalGrossStrips, 13);
  assert.equal(res.totalDeductedStrips, 0); // door not full-height
  assert.equal(res.totalNetStrips, 13);

  assert.equal(res.uniformCutLengthCm, 265); // ceil(250 / 53) * 53 = 5 * 53
  assert.equal(res.wallResults[0].patternWastePerStripCm, 15);
  assert.equal(res.uniformStripsPerRoll, 3); // floor(1005 / 265)
  assert.equal(res.rollPlans[0].endOffcutCm, 210); // 1005 - 3 * 265

  assert.equal(res.rollsRequired, 5); // ceil(13 / 3)
  assert.equal(res.spareRolls, 1);
  assert.equal(res.recommendedRolls, 6);
  assert.equal(res.freeMatchRolls, 4); // floor(1005 / 250) = 4 -> ceil(13 / 4) = 4
  assert.equal(res.naiveRolls, 3); // ceil((15.84 - 1.80) / 5.3265) = 3
  assert.equal(res.naiveUnderOrder, 2);
  assert.equal(res.patternPenaltyRolls, 1);
  assert.equal(res.warnings.includes('partial_openings'), true);
});

test('cut length phase math: free, straight, and half-drop offset match', () => {
  // Free match ignores repeat
  assert.equal(computeCutLengthCm(250, 'free', 64), 250);
  assert.equal(computeCutLengthCm(250, 'straight', 0), 250);

  // Straight match rounds up to exact repeat multiple
  assert.equal(computeCutLengthCm(240, 'straight', 60), 240);
  assert.equal(computeCutLengthCm(250, 'straight', 60), 300);
  assert.equal(computeCutLengthCm(254, 'straight', 64), 256);

  // Half-drop sequential phase math:
  // Exact full-repeat drop (mod = 0) requires +0.5 repeat
  assert.equal(computeCutLengthCm(240, 'half_drop', 60), 270);
  // Drop slightly past full repeat (250 mod 60 = 10 <= 30) fits opposite half-phase (270 < 300!)
  assert.equal(computeCutLengthCm(250, 'half_drop', 60), 270);
  // Drop exactly at half repeat offset (270 = 4.5 * 60) fits exactly
  assert.equal(computeCutLengthCm(270, 'half_drop', 60), 270);
  // Drop past half repeat (271 mod 60 = 31 > 30) jumps to next half-repeat (330)
  assert.equal(computeCutLengthCm(271, 'half_drop', 60), 330);
  // Euro 64 cm repeat on 254 cm drop: 4.5 * 64 = 288 cm
  assert.equal(computeCutLengthCm(254, 'half_drop', 64), 288);

  // Strips per roll boundary epsilon handling (exact fit must count!)
  assert.equal(computeStripsPerRoll(1000, 250), 4);
  assert.equal(computeStripsPerRoll(1005, 250), 4);
  assert.equal(computeStripsPerRoll(249, 250), 0);
});

test('half-drop warning triggers when sequential phase saves vs straight match', () => {
  const input: WallpaperInput = {
    ...createDefaultInput(),
    walls: [{ id: 'w1', label: 'Wall A', widthCm: 400, heightCm: 240 }],
    openings: [],
    patternMatch: 'half_drop',
    patternRepeatCm: 60,
    trimAllowanceCm: 10, // rawDrop = 250 -> straight = 300, half-drop = 270
  };
  const res = calculateWallpaper(input);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(res.uniformCutLengthCm, 270);
  assert.equal(res.warnings.includes('half_drop_saves_vs_straight'), true);
  // Alternate strips marked with half-repeat phase offset
  assert.equal(res.stripAllocations[0].phaseOffsetCm, 0);
  assert.equal(res.stripAllocations[1].phaseOffsetCm, 30);
  assert.equal(res.stripAllocations[2].phaseOffsetCm, 0);
});

test('US double roll, US single roll, peel-and-stick, and custom roll presets', () => {
  const usDouble205 = getRollPreset('us_double_205');
  assert.equal(Math.abs(usDouble205.widthCm - 20.5 * CM_PER_INCH) < 1e-6, true);
  assert.equal(Math.abs(usDouble205.lengthCm - 33 * CM_PER_FOOT) < 1e-6, true);

  const inputUs: WallpaperInput = {
    walls: [{ id: 'w1', label: 'Feature', widthCm: unitToCm(12, 'ft'), heightCm: unitToCm(8, 'ft') }],
    openings: [],
    rollPreset: 'us_double_27',
    customRollWidthCm: 53,
    customRollLengthCm: 1005,
    patternMatch: 'free',
    patternRepeatCm: 0,
    trimAllowanceCm: unitToCm(4, 'in'),
    includeSpareRoll: false,
    pricePerRoll: 85,
  };
  const resUs = calculateWallpaper(inputUs);
  assert.equal(resUs.ok, true);
  if (!resUs.ok) return;

  // 12 ft = 144 in; 144 / 27 = 5.333 -> 6 strips
  assert.equal(resUs.totalNetStrips, 6);
  // Roll 27 ft = 324 in; drop = 96 + 4 = 100 in -> 3 strips/roll -> 2 rolls!
  assert.equal(resUs.uniformStripsPerRoll, 3);
  assert.equal(resUs.rollsRequired, 2);
  assert.equal(resUs.materialCost, 170);
  assert.equal(resUs.recommendedCost, 170);

  // Custom roll exact dimensions
  const resCustom = calculateWallpaper({
    ...inputUs,
    rollPreset: 'custom',
    customRollWidthCm: 100,
    customRollLengthCm: 1000,
    walls: [{ id: 'w1', label: 'W', widthCm: 400, heightCm: 240 }],
    trimAllowanceCm: 10,
  });
  assert.equal(resCustom.ok, true);
  if (!resCustom.ok) return;
  assert.equal(resCustom.totalNetStrips, 4);
  assert.equal(resCustom.uniformStripsPerRoll, 4);
  assert.equal(resCustom.rollsRequired, 1);
});

test('full-height opening deducts whole roll widths conservatively', () => {
  const base = createDefaultInput();
  const resPartial = calculateWallpaper(base);
  assert.equal(resPartial.ok, true);
  if (!resPartial.ok) return;
  assert.equal(resPartial.totalDeductedStrips, 0);

  // 90 cm wide opening on 53 cm roll -> floor(90 / 53) = 1 whole strip deducted
  const resFull = calculateWallpaper({
    ...base,
    openings: [{ ...base.openings[0], widthCm: 90, fullHeight: true }],
  });
  assert.equal(resFull.ok, true);
  if (!resFull.ok) return;
  assert.equal(resFull.totalDeductedStrips, 1);
  assert.equal(resFull.totalNetStrips, 12);
  assert.equal(resFull.rollsRequired, 4); // ceil(12 / 3) = 4!

  // 120 cm wide opening on 53 cm roll -> floor(120 / 53) = 2 whole strips deducted
  const resWideFull = calculateWallpaper({
    ...base,
    openings: [{ ...base.openings[0], widthCm: 120, fullHeight: true }],
  });
  assert.equal(resWideFull.ok, true);
  if (!resWideFull.ok) return;
  assert.equal(resWideFull.totalDeductedStrips, 2);
  assert.equal(resWideFull.totalNetStrips, 11);
});

test('mixed wall heights pack sequentially into rolls and emit warning', () => {
  const input: WallpaperInput = {
    walls: [
      { id: 'w1', label: 'Tall', widthCm: 106, heightCm: 300 }, // 2 strips @ 310 cm
      { id: 'w2', label: 'Short', widthCm: 106, heightCm: 170 }, // 2 strips @ 180 cm
    ],
    openings: [],
    rollPreset: 'euro_single', // 1005 cm
    customRollWidthCm: 53,
    customRollLengthCm: 1005,
    patternMatch: 'free',
    patternRepeatCm: 0,
    trimAllowanceCm: 10,
    includeSpareRoll: false,
    pricePerRoll: null,
  };
  const res = calculateWallpaper(input);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(res.hasMixedHeights, true);
  assert.equal(res.uniformCutLengthCm, null);
  assert.equal(res.uniformStripsPerRoll, null);
  assert.equal(res.warnings.includes('mixed_heights'), true);
  // 310 + 310 + 180 + 180 = 980 <= 1005 -> ALL 4 strips fit on ONE Euro roll!
  assert.equal(res.rollsRequired, 1);
  assert.equal(res.rollPlans[0].endOffcutCm, 25);
});

test('validation rejects invalid bounds and impossible roll lengths', () => {
  const base = createDefaultInput();

  assert.deepEqual(calculateWallpaper({ ...base, walls: [] }), { ok: false, code: 'no_walls' });
  assert.deepEqual(
    calculateWallpaper({ ...base, walls: [{ id: 'w1', label: 'W', widthCm: 0, heightCm: 240 }] }),
    { ok: false, code: 'invalid_wall' },
  );
  assert.deepEqual(
    calculateWallpaper({
      ...base,
      openings: [{ ...base.openings[0], heightCm: -1 }],
    }),
    { ok: false, code: 'invalid_opening' },
  );
  assert.deepEqual(
    calculateWallpaper({
      ...base,
      rollPreset: 'custom',
      customRollWidthCm: 600,
    }),
    { ok: false, code: 'invalid_roll' },
  );
  assert.deepEqual(
    calculateWallpaper({
      ...base,
      patternRepeatCm: 350,
    }),
    { ok: false, code: 'invalid_repeat' },
  );
  assert.deepEqual(
    calculateWallpaper({
      ...base,
      trimAllowanceCm: 150,
    }),
    { ok: false, code: 'invalid_trim' },
  );
  assert.deepEqual(
    calculateWallpaper({
      ...base,
      pricePerRoll: -10,
    }),
    { ok: false, code: 'invalid_price' },
  );
  assert.deepEqual(
    calculateWallpaper({
      ...base,
      rollPreset: 'peel_24_12', // 365.76 cm
      walls: [{ id: 'w1', label: 'Atrium', widthCm: 200, heightCm: 400 }],
    }),
    { ok: false, code: 'roll_too_short' },
  );
  assert.deepEqual(
    calculateWallpaper({
      ...base,
      walls: [{ id: 'w1', label: 'Narrow', widthCm: 100, heightCm: 240 }],
      openings: [{ ...base.openings[0], widthCm: 120, fullHeight: true }],
    }),
    { ok: false, code: 'zero_strips' },
  );
});

test('diagram geometry and shopping list export generate clean structured output', () => {
  const input = { ...createDefaultInput(), pricePerRoll: 40 };
  const res = calculateWallpaper(input);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  const wallGeo = buildWallDiagramGeometry(res, input.openings, (cm) => `${(cm / 100).toFixed(2)} m`);
  assert.equal(wallGeo.walls.length, 2);
  assert.equal(wallGeo.walls[0].strips.length, 7);
  assert.equal(wallGeo.walls[1].strips.length, 6);
  assert.equal(wallGeo.walls[0].openings.length, 1);

  const rollGeo = buildRollCutDiagramGeometry(res, 'Roll', 3);
  assert.equal(rollGeo.rows.length, 3);
  assert.equal(rollGeo.hiddenRollCount, 2); // 5 total rolls - 3 visible
  assert.equal(rollGeo.rows[0].segments.some((s) => s.kind === 'wall_drop'), true);
  assert.equal(rollGeo.rows[0].segments.some((s) => s.kind === 'pattern_waste'), true);
  assert.equal(rollGeo.rows[0].segments.some((s) => s.kind === 'end_offcut'), true);

  const text = buildShoppingListText(
    res,
    {
      heading: 'Shopping List',
      rollSize: 'Roll size',
      matchType: 'Match',
      patternRepeat: 'Repeat',
      trimAllowance: 'Trim',
      wallsHeading: 'Walls',
      wallLineStrips: 'strips',
      wallLineCut: 'cut',
      wallLinePerRoll: '/roll',
      summaryHeading: 'Summary',
      stripsTotal: 'Total strips',
      stripsPerRoll: 'Strips per roll',
      cutLength: 'Cut length',
      rollsRequired: 'Rolls required',
      spareRoll: 'Spare',
      totalToBuy: 'Total to buy',
      naiveComparison: 'Naive',
      wasteRate: 'Waste',
      suppliesHeading: 'Supplies',
      primer: 'Primer',
      paste: 'Paste',
      costHeading: 'Cost',
      materialCost: 'Material',
      totalWithSpare: 'Total',
    },
    {
      formatMajor: (cm) => `${(cm / 100).toFixed(2)} m`,
      formatMinor: (cm) => `${cm} cm`,
      formatPercent: (f) => `${Math.round(f * 100)}%`,
      formatPrimer: (l) => `${l.toFixed(1)} L`,
      formatPaste: (l, p) => `${l.toFixed(1)} L (${p} pkt)`,
      formatMoney: (v) => `$${v.toFixed(2)}`,
      matchTypeLabel: 'Straight',
      rollPresetLabel: 'Euro',
    },
  );
  assert.equal(text.includes('Total to buy: 6'), true);
  assert.equal(text.includes('Naive: 3'), true);
  assert.equal(text.includes('$200.00'), true);
  assert.equal(text.includes('$240.00'), true);
});

test('en.json and vi.json have exact ui key parity, non-empty values, and zero TODOs', () => {
  const dir = path.resolve('src/apps/wallpaper-roll-calculator/locales');
  const enRaw = fs.readFileSync(path.join(dir, 'en.json'), 'utf8');
  const viRaw = fs.readFileSync(path.join(dir, 'vi.json'), 'utf8');
  assert.equal(enRaw.includes('TODO'), false);
  assert.equal(viRaw.includes('TODO'), false);

  const en = JSON.parse(enRaw) as {
    steps: string[];
    faqs: { q: string; a: string }[];
    ui: Record<string, string>;
  };
  const vi = JSON.parse(viRaw) as {
    steps: string[];
    faqs: { q: string; a: string }[];
    ui: Record<string, string>;
  };

  assert.equal(en.steps.length, 3);
  assert.equal(vi.steps.length, 3);
  assert.equal(en.faqs.length, 3);
  assert.equal(vi.faqs.length, 3);

  const enKeys = Object.keys(en.ui).sort();
  const viKeys = Object.keys(vi.ui).sort();
  assert.deepEqual(viKeys, enKeys);

  for (const key of enKeys) {
    assert.ok(en.ui[key].trim().length > 0, `Empty en.ui.${key}`);
    assert.ok(vi.ui[key].trim().length > 0, `Empty vi.ui.${key}`);
  }
});
