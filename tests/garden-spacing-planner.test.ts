import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BED_PRESETS,
  buildGardenCsv,
  calculateGardenPlan,
  CM_PER_IN,
  CROP_PRESETS,
  DEFAULT_GARDEN_INPUT,
  M_PER_FT,
  MAX_RENDERED_POINTS,
} from '../src/apps/garden-spacing-planner/garden.ts';

const MOCK_LABELS: Record<string, string> = {
  csvField: 'Item',
  csvValue: 'Value',
  cropLabel: 'Crop',
  patternLabel: 'Pattern',
  csvBedDimensions: 'Bed dimensions',
  depthLabel: 'Depth',
  spacingLabel: 'Spacing',
  bedAreaLabel: 'Bed area',
  csvActiveRowsCols: 'Active grid',
  plantsFitLabel: 'Plants fit',
  patternRectangular: 'Square Grid',
  patternTriangular: 'Triangular Staggered',
  extraPlantsLabel: 'Staggered bonus',
  csvSoilCuFt: 'Soil (cu ft)',
  csvSoilCuYd: 'Soil (cu yd)',
  csvSoilLiters: 'Soil (L)',
  csvSoilUsGal: 'Soil (US gal)',
  bag15CuFt: '1.5 cu ft bags',
  bag2CuFt: '2.0 cu ft bags',
  bag40L: '40 L bags',
  bag50L: '50 L bags',
  unitFt: 'ft',
  unitIn: 'in',
  unitM: 'm',
  unitCm: 'cm',
  unitSqFt: 'ft²',
  unitSqM: 'm²',
};

test('default 4x8 ft raised bed with 8 in lettuce matches worked example', () => {
  const res = calculateGardenPlan(DEFAULT_GARDEN_INPUT);
  if (!res.ok) assert.fail(res.error);

  const plan = res.value;
  assert.equal(plan.rectangular.rows, 6);
  assert.equal(plan.rectangular.cols, 12);
  assert.equal(plan.rectangular.totalPlants, 72);
  assert.equal(plan.active.totalPlants, 72);
  assert.equal(plan.active.points.length, 72);
  assert.equal(plan.active.pointsTruncated, false);

  assert.equal(plan.areaSqFt, 32);
  assert.ok(Math.abs(plan.areaSqM - 2.97289728) < 1e-4);

  assert.equal(plan.soil.cuFt, 32);
  assert.ok(Math.abs(plan.soil.cuYd - 32 / 27) < 1e-9);
  assert.equal(Number(plan.soil.cuYd.toFixed(2)), 1.19);
  assert.ok(Math.abs(plan.soil.liters - 906.13909) < 1e-2);
  assert.ok(Math.abs(plan.soil.usGal - 239.37662) < 1e-2);
  assert.equal(plan.soil.bags15CuFt, 22);
  assert.equal(plan.soil.bags2CuFt, 16);
  assert.equal(plan.soil.bags40L, 23);
  assert.equal(plan.soil.bags50L, 19);

  assert.equal(plan.triangular.totalPlants, 84);
  assert.equal(plan.extraPlantsTriangular, 12);
  assert.ok(Math.abs(plan.efficiencyGainPct - 16.666667) < 1e-3);
});

test('all 12 curated crop presets are defined with valid spacing and colors', () => {
  const expectedIds = [
    'tomatoes',
    'peppers',
    'lettuce',
    'carrots',
    'radishes',
    'spinach',
    'bushBeans',
    'basil',
    'cucumbers',
    'broccoli',
    'onions',
    'strawberries',
  ];
  assert.equal(CROP_PRESETS.length, 12);
  for (const id of expectedIds) {
    const preset = CROP_PRESETS.find((c) => c.id === id);
    assert.ok(preset, `Missing crop preset ${id}`);
    assert.ok(preset.spacingIn >= 2 && preset.spacingIn <= 24);
    assert.ok(preset.spacingCm >= 5 && preset.spacingCm <= 65);
    assert.ok(preset.sfgPerSqFt > 0);
    assert.match(preset.color, /^#[0-9a-f]{6}$/i);
  }
});

test('triangular staggered packs >= rectangular and preserves minimum spacing for all crops & presets', () => {
  for (const bed of BED_PRESETS) {
    for (const crop of CROP_PRESETS) {
      const spacing = bed.units === 'imperial' ? crop.spacingIn : crop.spacingCm;
      const res = calculateGardenPlan({
        units: bed.units,
        width: bed.width,
        length: bed.length,
        depth: bed.depth,
        spacing,
        crop: crop.id,
        pattern: 'triangular',
      });
      if (!res.ok) assert.fail(`${bed.id} / ${crop.id}: ${res.error}`);
      const plan = res.value;
      assert.ok(
        plan.triangular.totalPlants >= plan.rectangular.totalPlants,
        `Triangular (${plan.triangular.totalPlants}) < Rectangular (${plan.rectangular.totalPlants}) for ${bed.id} / ${crop.id}`,
      );
      assert.equal(plan.extraPlantsTriangular, plan.triangular.totalPlants - plan.rectangular.totalPlants);

      // Verify exact coordinates when not truncated
      if (!plan.triangular.pointsTruncated) {
        assert.equal(plan.triangular.points.length, plan.triangular.totalPlants);
        for (let i = 0; i < plan.triangular.points.length; i++) {
          const a = plan.triangular.points[i];
          assert.ok(a.xIn > 0 && a.xIn < plan.lengthIn, `Point X out of bounds for ${bed.id}/${crop.id}`);
          assert.ok(a.yIn > 0 && a.yIn < plan.widthIn, `Point Y out of bounds for ${bed.id}/${crop.id}`);
          for (let j = i + 1; j < plan.triangular.points.length; j++) {
            const b = plan.triangular.points[j];
            const dist = Math.hypot(a.xIn - b.xIn, a.yIn - b.yIn);
            assert.ok(
              dist + 1e-6 >= plan.spacingIn,
              `Points too close (${dist.toFixed(4)} < ${plan.spacingIn.toFixed(4)}) for ${bed.id}/${crop.id}`,
            );
          }
        }
      }
    }
  }
});

test('metric conversion produces consistent plant counts and soil volume', () => {
  const imp = calculateGardenPlan(DEFAULT_GARDEN_INPUT);
  if (!imp.ok) assert.fail(imp.error);

  const met = calculateGardenPlan({
    units: 'metric',
    width: 4 * M_PER_FT,
    length: 8 * M_PER_FT,
    depth: 12 * CM_PER_IN,
    spacing: 8 * CM_PER_IN,
    crop: 'lettuce',
    pattern: 'rectangular',
  });
  if (!met.ok) assert.fail(met.error);

  assert.equal(met.value.rectangular.totalPlants, imp.value.rectangular.totalPlants);
  assert.equal(met.value.triangular.totalPlants, imp.value.triangular.totalPlants);
  assert.ok(Math.abs(met.value.soil.cuFt - imp.value.soil.cuFt) < 1e-6);
  assert.ok(Math.abs(met.value.soil.liters - imp.value.soil.liters) < 1e-4);
  assert.equal(met.value.soil.bags15CuFt, imp.value.soil.bags15CuFt);
  assert.equal(met.value.soil.bags40L, imp.value.soil.bags40L);
});

test('large dense beds truncate SVG points safely while preserving exact counts', () => {
  const res = calculateGardenPlan({
    units: 'imperial',
    width: 4,
    length: 8,
    depth: 12,
    spacing: 2, // 24 x 48 = 1152 radishes (> 600)
    crop: 'radishes',
    pattern: 'rectangular',
  });
  if (!res.ok) assert.fail(res.error);
  assert.equal(res.value.rectangular.totalPlants, 1152);
  assert.equal(res.value.active.pointsTruncated, true);
  assert.equal(res.value.active.points.length, 0);
  assert.ok(res.value.rectangular.totalPlants > MAX_RENDERED_POINTS);
});

test('validates bounds strictly and returns discriminated union errors', () => {
  const badBedZero = calculateGardenPlan({ ...DEFAULT_GARDEN_INPUT, width: 0 });
  assert.equal(badBedZero.ok, false);
  if (!badBedZero.ok) assert.equal(badBedZero.error, 'invalidBedSize');

  const badBedHuge = calculateGardenPlan({ ...DEFAULT_GARDEN_INPUT, length: 150 });
  assert.equal(badBedHuge.ok, false);
  if (!badBedHuge.ok) assert.equal(badBedHuge.error, 'invalidBedSize');

  const badBedNaN = calculateGardenPlan({ ...DEFAULT_GARDEN_INPUT, width: Number.NaN });
  assert.equal(badBedNaN.ok, false);
  if (!badBedNaN.ok) assert.equal(badBedNaN.error, 'invalidBedSize');

  const badDepth = calculateGardenPlan({ ...DEFAULT_GARDEN_INPUT, depth: 0.5 });
  assert.equal(badDepth.ok, false);
  if (!badDepth.ok) assert.equal(badDepth.error, 'invalidDepth');

  const badSpacing = calculateGardenPlan({ ...DEFAULT_GARDEN_INPUT, spacing: 90 });
  assert.equal(badSpacing.ok, false);
  if (!badSpacing.ok) assert.equal(badSpacing.error, 'invalidSpacing');

  const tooWideSpacing = calculateGardenPlan({
    ...DEFAULT_GARDEN_INPUT,
    width: 1, // 12 in
    spacing: 18,
  });
  assert.equal(tooWideSpacing.ok, false);
  if (!tooWideSpacing.ok) assert.equal(tooWideSpacing.error, 'spacingTooLarge');
});

test('buildGardenCsv outputs valid rows and escapes special characters', () => {
  const res = calculateGardenPlan(DEFAULT_GARDEN_INPUT);
  if (!res.ok) assert.fail(res.error);

  const csv = buildGardenCsv(res.value, 'Lettuce, "Romaine"', 'Square Grid', MOCK_LABELS);
  const lines = csv.split('\n');
  assert.ok(lines.length >= 15);
  assert.equal(lines[0], 'Item,Value');
  assert.ok(lines.includes('Crop,"Lettuce, ""Romaine"""'));
  assert.ok(lines.includes('Plants fit,72'));
  assert.ok(lines.includes('1.5 cu ft bags,22'));
  assert.ok(lines.includes('Soil (cu ft),32.00'));
});
