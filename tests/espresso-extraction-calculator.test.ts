import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  STYLE_PRESETS,
  calcBrewRatio,
  calcDilutedTds,
  calcExtractionYield,
  calcFlowRate,
  calcRequiredTds,
  calculateEspresso,
  classifyExtractionZone,
  classifyShotStyle,
  classifyTimeZone,
  computeIsoRatioSegment,
} from '../src/apps/espresso-extraction-calculator/espresso.ts';

const baseInput = {
  mode: 'solveEy' as const,
  doseG: 18,
  yieldG: 36,
  shotTimeS: 28,
  tdsPct: 10.0,
  targetEyPct: 20.0,
  bypassWaterG: 0,
  tasteTag: 'none' as const,
};

describe('espresso core math', () => {
  it('verifies the worked example: 18g dose / 36g yield / 10% TDS = 20.0% EY', () => {
    const res = calculateEspresso(baseInput);
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(res.value.brewRatio, 2.0);
    assert.equal(res.value.eyPct, 20.0);
    assert.equal(res.value.tdsPct, 10.0);
    assert.ok(Math.abs(res.value.dissolvedSolidsG - 3.6) < 1e-9);
    assert.ok(Math.abs(res.value.flowRateGps - 36 / 28) < 1e-9);
    assert.equal(res.value.extractionZone, 'ideal');
    assert.equal(res.value.shotStyle, 'espresso');
    assert.equal(res.value.timeZone, 'ideal');
    assert.equal(res.value.dialInStatus, 'dialed');
    assert.equal(res.value.chartPoint.isOutOfBounds, false);
    assert.equal(res.value.suggestedYieldLowG, 32.4);
    assert.equal(res.value.suggestedYieldHighG, 39.6);
  });

  it('solves required TDS% in reverse mode', () => {
    const classic = calculateEspresso({ ...baseInput, mode: 'solveTds', targetEyPct: 20 });
    assert.equal(classic.ok, true);
    if (classic.ok) {
      assert.equal(classic.value.tdsPct, 10.0);
      assert.equal(classic.value.eyPct, 20.0);
    }

    const modern = calculateEspresso({
      ...baseInput,
      mode: 'solveTds',
      doseG: 18,
      yieldG: 45,
      targetEyPct: 20,
    });
    assert.equal(modern.ok, true);
    if (modern.ok) {
      assert.equal(modern.value.tdsPct, 8.0);
      assert.equal(modern.value.brewRatio, 2.5);
      assert.equal(modern.value.shotStyle, 'espresso');
    }

    assert.equal(calcRequiredTds(18, 36, 20), 10);
    assert.equal(calcExtractionYield(18, 36, 10), 20);
    assert.equal(calcBrewRatio(18, 36), 2);
    assert.ok(Math.abs(calcFlowRate(36, 28) - 1.2857142857) < 1e-6);
  });

  it('computes Americano bypass dilution without changing EY%', () => {
    const res = calculateEspresso({ ...baseInput, bypassWaterG: 108 });
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(res.value.finalBeverageG, 144);
    assert.equal(res.value.totalWaterRatio, 8);
    assert.equal(res.value.dilutedTdsPct, 2.5);
    assert.equal(res.value.dilutionFactor, 4);
    assert.equal(res.value.eyPct, 20.0);
    assert.equal(calcDilutedTds(36, 10, 144), 2.0);
  });

  it('keeps all 5 style presets valid and inside the 18–22% EY sweet spot', () => {
    assert.equal(STYLE_PRESETS.length, 5);
    for (const preset of STYLE_PRESETS) {
      const res = calculateEspresso({
        mode: 'solveEy',
        doseG: preset.doseG,
        yieldG: preset.yieldG,
        shotTimeS: preset.shotTimeS,
        tdsPct: preset.tdsPct,
        targetEyPct: preset.targetEyPct,
        bypassWaterG: 0,
        tasteTag: 'none',
      });
      assert.equal(res.ok, true, `Preset ${preset.id} should be valid`);
      if (res.ok) {
        assert.equal(
          res.value.extractionZone,
          'ideal',
          `Preset ${preset.id} should land in sweet spot (EY=${res.value.eyPct})`,
        );
      }
    }
  });
});

describe('classification and dial-in coach', () => {
  it('classifies extraction zones accurately', () => {
    assert.equal(classifyExtractionZone(17.99), 'under');
    assert.equal(classifyExtractionZone(18), 'ideal');
    assert.equal(classifyExtractionZone(22), 'ideal');
    assert.equal(classifyExtractionZone(22.01), 'over');
  });

  it('classifies shot styles and time zones accurately', () => {
    assert.equal(classifyShotStyle(1.5), 'ristretto');
    assert.equal(classifyShotStyle(1.8), 'espresso');
    assert.equal(classifyShotStyle(2.5), 'espresso');
    assert.equal(classifyShotStyle(2.51), 'lungo');

    assert.equal(classifyTimeZone(16), 'fast');
    assert.equal(classifyTimeZone(22), 'slightlyFast');
    assert.equal(classifyTimeZone(25), 'ideal');
    assert.equal(classifyTimeZone(32), 'ideal');
    assert.equal(classifyTimeZone(35), 'slightlySlow');
    assert.equal(classifyTimeZone(37), 'choked');
  });

  it('recognizes an intentional Turbo Shot without flagging it as choked or failed', () => {
    const res = calculateEspresso({
      mode: 'solveEy',
      doseG: 18,
      yieldG: 54,
      shotTimeS: 16,
      tdsPct: 7.2,
      targetEyPct: 21.6,
      bypassWaterG: 0,
      tasteTag: 'balanced',
    });
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(res.value.dialInStatus, 'turboOk');
    assert.ok(res.value.advice.some((a) => a.code === 'turboProfile'));
    assert.ok(res.value.advice.some((a) => a.code === 'tasteBalanced'));
  });

  it('advises finer grind and longer yield for under-extracted sour fast shots', () => {
    const res = calculateEspresso({
      ...baseInput,
      yieldG: 30,
      shotTimeS: 19,
      tdsPct: 9.5,
      tasteTag: 'sour',
    });
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(res.value.extractionZone, 'under');
    assert.equal(res.value.dialInStatus, 'under');
    assert.ok(res.value.advice.some((a) => a.code === 'timeFastGrindFiner'));
    assert.ok(res.value.advice.some((a) => a.code === 'eyLowPush'));
    assert.ok(res.value.advice.some((a) => a.code === 'tasteSour'));
  });

  it('advises coarser grind and shorter yield for choked over-extracted bitter shots', () => {
    const res = calculateEspresso({
      ...baseInput,
      yieldG: 42,
      shotTimeS: 44,
      tdsPct: 10.5,
      tasteTag: 'bitter',
    });
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(res.value.extractionZone, 'over');
    assert.equal(res.value.dialInStatus, 'over');
    assert.ok(res.value.advice.some((a) => a.code === 'timeChokedGrindCoarser'));
    assert.ok(res.value.advice.some((a) => a.code === 'eyHighPullBack'));
    assert.ok(res.value.advice.some((a) => a.code === 'tasteBitter'));
  });
});

describe('chart geometry and input bounds', () => {
  it('clips iso-ratio segments within the Brewing Control Chart bounds', () => {
    const twoToOne = computeIsoRatioSegment(2.0);
    assert.ok(twoToOne);
    assert.equal(twoToOne.x1, 14);
    assert.equal(twoToOne.y1, 7);
    assert.equal(twoToOne.x2, 26);
    assert.equal(twoToOne.y2, 13);

    const ristretto = computeIsoRatioSegment(1.5);
    assert.ok(ristretto);
    assert.equal(ristretto.x1, 14);
    assert.equal(ristretto.y2, 16);
    assert.equal(ristretto.x2, 24);
  });

  it('clamps extreme shots to chart borders and flags isOutOfBounds', () => {
    const res = calculateEspresso({
      ...baseInput,
      yieldG: 72,
      tdsPct: 8.0,
    });
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(res.value.eyPct, 32.0);
    assert.equal(res.value.chartPoint.isOutOfBounds, true);
    assert.equal(res.value.chartPoint.clampedEy, 26);
  });

  it('rejects zero, negative, NaN, and out-of-range inputs', () => {
    assert.deepEqual(calculateEspresso({ ...baseInput, doseG: 0 }), {
      ok: false,
      error: 'doseRange',
    });
    assert.deepEqual(calculateEspresso({ ...baseInput, doseG: -5 }), {
      ok: false,
      error: 'doseRange',
    });
    assert.deepEqual(calculateEspresso({ ...baseInput, doseG: Number.NaN }), {
      ok: false,
      error: 'doseRange',
    });
    assert.deepEqual(calculateEspresso({ ...baseInput, yieldG: 0 }), {
      ok: false,
      error: 'yieldRange',
    });
    assert.deepEqual(calculateEspresso({ ...baseInput, shotTimeS: 5 }), {
      ok: false,
      error: 'shotTimeRange',
    });
    assert.deepEqual(calculateEspresso({ ...baseInput, tdsPct: 0 }), {
      ok: false,
      error: 'tdsRange',
    });
    assert.deepEqual(calculateEspresso({ ...baseInput, mode: 'solveTds', targetEyPct: 5 }), {
      ok: false,
      error: 'targetEyRange',
    });
    assert.deepEqual(calculateEspresso({ ...baseInput, bypassWaterG: -10 }), {
      ok: false,
      error: 'bypassRange',
    });
  });
});
