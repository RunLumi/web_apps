import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CM_PER_INCH,
  DEFAULT_VANILLA_SPONGE_RECIPE,
  PAN_PRESETS,
  SUBSTITUTION_PRESETS,
  buildEggAdvice,
  buildSubstitutionCheatSheet,
  cToF,
  classifyFillStatus,
  cmToIn,
  comparePans,
  computePanGeometry,
  fToC,
  findPreset,
  formatDimSummary,
  formatKitchenFraction,
  inToCm,
  matchPresetId,
  parseQuantityToken,
  scaleIngredients,
  validatePan,
  type PanSpec,
} from '../src/apps/baking-pan-size-converter/baking.ts';

function closeTo(actual: number, expected: number, tol = 1e-3, msg?: string): void {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    msg ?? `Expected ${actual} to be within ${tol} of ${expected}`,
  );
}

describe('baking-pan-size-converter geometry engine', () => {
  it('matches the exact worked example: two 8"×2" rounds → one 9"×13"×2" rectangular', () => {
    const src = findPreset('round-8-x2').spec;
    const dst = findPreset('rect-9x13').spec;

    const cmpKeep = comparePans(src, dst, {
      mode: 'keep-recipe',
      sourceFillRatio: 0.65,
      baseTempF: 350,
      baseTimeMin: 30,
    });
    assert.ok(cmpKeep);

    // 2 × π × 4² = 100.531 in²; volume = 201.062 in³
    closeTo(cmpKeep.source.totalAreaIn2, 2 * Math.PI * 16, 1e-3);
    closeTo(cmpKeep.source.totalVolumeIn3, 2 * Math.PI * 16 * 2, 1e-3);

    // 9 × 13 = 117 in²; volume = 234 in³
    closeTo(cmpKeep.target.totalAreaIn2, 117, 1e-3);
    closeTo(cmpKeep.target.totalVolumeIn3, 234, 1e-3);

    // Area & volume ratio = 117 / (32π) ≈ 1.1638
    closeTo(cmpKeep.areaRatio, 1.1638, 1e-3);
    closeTo(cmpKeep.volumeRatio, 1.1638, 1e-3);

    // Unscaled batter depth: (201.062 × 0.65) / 117 ≈ 1.117 in (55.9% of 2" height)
    closeTo(cmpKeep.targetBatterDepthIn, 1.117, 1e-2);
    closeTo(cmpKeep.targetFillRatio, 0.5585, 1e-2);
    assert.equal(cmpKeep.fillStatus, 'optimal');
    assert.equal(cmpKeep.guidance.key, 'slightly-thinner');

    // Scaled by area/volume (1.1638×)
    const scaled = scaleIngredients(DEFAULT_VANILLA_SPONGE_RECIPE, cmpKeep.areaRatio);
    assert.ok(scaled.outputText.includes('2 1/3 cups all-purpose flour (279 g)'));
    assert.ok(scaled.outputText.includes('1 3/4 cups granulated sugar (349 g)'));
    assert.equal(scaled.eggAdvices.length, 1);
    closeTo(scaled.eggAdvices[0].exact, 3.49, 0.02);
    assert.equal(scaled.eggAdvices[0].wholeDown, 3);
    assert.equal(scaled.eggAdvices[0].extraPercent, 49);
    assert.equal(scaled.eggAdvices[0].extraGrams, 25);
  });

  it('subtracts inner tube hole accurately for Bundt pans', () => {
    const bundt = findPreset('bundt-10').spec; // OD 10", ID 3.5", H 4"
    const geo = computePanGeometry(bundt);

    const expectedHole = Math.PI * 1.75 * 1.75; // ~9.621 in²
    const expectedBase = Math.PI * 25 - expectedHole; // ~68.919 in²
    closeTo(geo.holeAreaIn2, expectedHole, 1e-3);
    closeTo(geo.singleAreaIn2, expectedBase, 1e-3);
    closeTo(geo.totalVolumeIn3, expectedBase * 4, 1e-3);

    // Must be strictly less than a solid 10"×4" round pan
    const solidRound: PanSpec = { ...bundt, shape: 'round' };
    const solidGeo = computePanGeometry(solidRound);
    assert.ok(geo.totalVolumeIn3 < solidGeo.totalVolumeIn3);
    closeTo(solidGeo.totalVolumeIn3 - geo.totalVolumeIn3, expectedHole * 4, 1e-3);
  });

  it('computes accurate cavity volume for 6, 12, and 24 well muffin tins', () => {
    const m12 = computePanGeometry(findPreset('muffin-12').spec);
    const m6 = computePanGeometry(findPreset('muffin-6').spec);
    const m24 = computePanGeometry(findPreset('muffin-24').spec);

    // Standard 12-cup muffin well ≈ 6.87 in³ (~113 mL / ~0.48 cup) -> ~5.7 cups total
    closeTo(m12.totalVolumeIn3, Math.PI * 1.25 * 1.25 * 1.4 * 12, 1e-2);
    assert.ok(m12.totalVolumeCups > 5.0 && m12.totalVolumeCups < 6.5);
    assert.ok(m6.totalVolumeIn3 > m24.totalVolumeIn3);
  });

  it('detects all pan presets cleanly and supports round-trip preset matching', () => {
    assert.ok(PAN_PRESETS.length >= 20);
    for (const preset of PAN_PRESETS) {
      assert.equal(validatePan(preset.spec), null, `Preset ${preset.id} must be valid`);
      assert.equal(matchPresetId(preset.spec), preset.id, `Preset ${preset.id} must match back`);
    }
    assert.equal(SUBSTITUTION_PRESETS.length, 4);
    for (const sub of SUBSTITUTION_PRESETS) {
      assert.equal(validatePan(sub.source), null);
      assert.equal(validatePan(sub.target), null);
    }
  });

  it('handles unit conversions accurately', () => {
    closeTo(inToCm(1), CM_PER_INCH, 1e-6);
    closeTo(cmToIn(25.4), 10, 1e-6);
    closeTo(fToC(350), 176.67, 0.05);
    closeTo(cToF(180), 356, 0.05);
  });

  it('classifies fill statuses and oven guidance heuristics correctly', () => {
    assert.equal(classifyFillStatus(1.05), 'rim-overflow');
    assert.equal(classifyFillStatus(0.82), 'overflow');
    assert.equal(classifyFillStatus(0.71), 'slightly-high');
    assert.equal(classifyFillStatus(0.6), 'optimal');
    assert.equal(classifyFillStatus(0.42), 'too-thin');

    // Overflow scenario: two 8" rounds (65% full) poured into one 8×8" square
    const overflowCmp = comparePans(findPreset('round-8-x2').spec, findPreset('square-8').spec, {
      mode: 'keep-recipe',
      sourceFillRatio: 0.65,
      baseTempF: 350,
      baseTimeMin: 30,
    });
    assert.ok(overflowCmp);
    assert.equal(overflowCmp.fillStatus, 'rim-overflow');
    assert.equal(overflowCmp.guidance.key, 'much-deeper');
    assert.equal(overflowCmp.guidance.tempDeltaF, -25);
    assert.equal(overflowCmp.guidance.suggestedTempF, 325);
    assert.ok(overflowCmp.guidance.minTimeMin >= 40);

    // Muffin transition gives shorter bake time
    const muffinCmp = comparePans(findPreset('rect-9x13').spec, findPreset('muffin-12').spec, {
      mode: 'match-volume',
      sourceFillRatio: 0.65,
      baseTempF: 350,
      baseTimeMin: 35,
    });
    assert.ok(muffinCmp);
    assert.equal(muffinCmp.guidance.key, 'muffin-shorter');
    assert.ok(muffinCmp.guidance.maxTimeMin < 30);

    // Bundt transition sets bonus flag
    const bundtCmp = comparePans(findPreset('round-9-x2').spec, findPreset('bundt-10').spec, {
      mode: 'keep-recipe',
      sourceFillRatio: 0.65,
    });
    assert.ok(bundtCmp);
    assert.equal(bundtCmp.guidance.isBundtBonus, true);
  });

  it('parses and formats kitchen fractions, Unicode fractions, and parenthetical metric weights', () => {
    closeTo(parseQuantityToken('1 1/2') ?? 0, 1.5, 1e-6);
    closeTo(parseQuantityToken('¾') ?? 0, 0.75, 1e-6);
    closeTo(parseQuantityToken('1½') ?? 0, 1.5, 1e-6);
    assert.equal(parseQuantityToken('1/0'), null);

    assert.equal(formatKitchenFraction(0.25), '1/4');
    assert.equal(formatKitchenFraction(0.333), '1/3');
    assert.equal(formatKitchenFraction(0.667), '2/3');
    assert.equal(formatKitchenFraction(1.5), '1 1/2');
    assert.equal(formatKitchenFraction(1.98), '2');

    const scaled = scaleIngredients('Frosting:\n1½ cups powdered sugar (180 g)\n2 large eggs', 1.3);
    assert.equal(scaled.lines[0].isHeader, true);
    assert.ok(scaled.outputText.includes('2 cups powdered sugar (234 g)'));
    assert.equal(scaled.eggAdvices.length, 1);
    assert.equal(scaled.eggAdvices[0].wholeDown, 2);
    assert.equal(scaled.eggAdvices[0].wholeUp, 3);
    assert.equal(scaled.eggAdvices[0].extraPercent, 60);
    assert.equal(scaled.eggAdvices[0].preferRoundUp, false);

    // Rounding up preference when fractional part >= 0.65
    const roundUpAdvice = buildEggAdvice(2.72);
    assert.ok(roundUpAdvice);
    assert.equal(roundUpAdvice.preferRoundUp, true);
    assert.equal(roundUpAdvice.wholeUp, 3);
    assert.equal(buildEggAdvice(3.0), null);

    // Empty recipe returns clean empty result
    const empty = scaleIngredients('   ', 1.5);
    assert.equal(empty.lines.length, 0);
    assert.equal(empty.outputText, '');
  });

  it('rejects invalid pan dimensions and builds cheat-sheet ratios', () => {
    const base = findPreset('bundt-10').spec;
    assert.equal(validatePan({ ...base, innerDiameter: 10 }), 'invalid-inner-diameter');
    assert.equal(validatePan({ ...base, innerDiameter: 0.2 }), 'invalid-inner-diameter');
    assert.equal(validatePan({ ...base, diameter: 0 }), 'invalid-diameter');
    assert.equal(validatePan({ ...base, depth: 0.1 }), 'invalid-depth');
    assert.equal(validatePan({ ...base, quantity: 0 }), 'invalid-quantity');
    assert.equal(validatePan({ ...base, quantity: 1.5 }), 'invalid-quantity');
    assert.equal(
      validatePan({ ...findPreset('muffin-12').spec, wells: 99 }),
      'invalid-wells',
    );
    assert.equal(
      validatePan({ ...findPreset('rect-9x13').spec, width: -2 }),
      'invalid-width',
    );
    assert.equal(
      comparePans({ ...base, diameter: 0 }, findPreset('round-8').spec),
      null,
    );

    const sheet = buildSubstitutionCheatSheet();
    assert.equal(sheet.length, 8);
    assert.ok(sheet.every((r) => r.areaRatio > 0 && r.volumeRatio > 0));
    assert.ok(formatDimSummary(findPreset('bundt-10').spec, 'in').includes('3.5'));
  });
});
