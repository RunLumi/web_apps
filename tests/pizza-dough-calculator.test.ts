import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  PIZZA_STYLE_PRESETS,
  YEAST_RATIOS,
  buildFermentationTimeline,
  calculateDough,
  convertYeastPercent,
  estimateIdyPercent,
  estimatePan,
  getStylePreset,
  gramsToOz,
  ozToGrams,
  parseLocalDateTime,
  validateDoughInput,
  type DoughInput,
} from '../src/apps/pizza-dough-calculator/dough.ts';

const neapolitanInput: DoughInput = {
  ballCount: 4,
  ballWeight: 250,
  weightUnit: 'g',
  hydrationPct: 62,
  saltPct: 2.8,
  oilPct: 0,
  sugarPct: 0,
  yeastType: 'idy',
  sourdoughPct: 20,
  roomTemp: 21,
  tempUnit: 'C',
  bulkHours: 2,
  coldHours: 22,
};

describe('pizza-dough-calculator pure math', () => {
  it('provides 6 authentic pizza style presets', () => {
    const ids = PIZZA_STYLE_PRESETS.map((p) => p.id);
    assert.deepEqual(ids, [
      'neapolitan',
      'new-york',
      'detroit',
      'roman-teglia',
      'sicilian',
      'same-day',
    ]);
    assert.equal(getStylePreset('neapolitan').hydrationPct, 62);
    assert.equal(getStylePreset('neapolitan').oilPct, 0);
    assert.equal(getStylePreset('neapolitan').sugarPct, 0);
    assert.equal(getStylePreset('roman-teglia').hydrationPct, 80);
  });

  it('matches exact total dough weight and baker percentage sum for Neapolitan worked example', () => {
    const res = calculateDough(neapolitanInput);
    assert.ok(res !== null);
    assert.ok(Math.abs(res.totalDoughG - 1000) < 1e-6);

    const sumIngredients = res.ingredients.reduce((acc, item) => acc + item.grams, 0);
    assert.ok(Math.abs(sumIngredients - res.totalDoughG) < 1e-6);
    assert.ok(Math.abs(sumIngredients - neapolitanInput.ballCount * neapolitanInput.ballWeight) < 0.1);

    const sumPct = res.ingredients.reduce((acc, item) => acc + item.bakersPct, 0);
    assert.ok(Math.abs(sumPct - res.totalBakersPct) < 1e-6);
    assert.ok(Math.abs(res.flourG * (res.totalBakersPct / 100) - res.totalDoughG) < 1e-6);

    // Check individual ingredient ratios against flour
    assert.ok(Math.abs(res.waterG / res.flourG - 0.62) < 1e-6);
    assert.ok(Math.abs(res.saltG / res.flourG - 0.028) < 1e-6);
    assert.equal(res.oilG, 0);
    assert.equal(res.sugarG, 0);
    assert.ok(Math.abs(res.effectiveHours21C - 7.46) < 1e-6);
    assert.ok(res.yeast.idyPct > 0.15 && res.yeast.idyPct < 0.25);
  });

  it('supports ounces weight unit and matches gram equivalence', () => {
    const ozWeight = gramsToOz(280);
    const resOz = calculateDough({
      ...neapolitanInput,
      ballWeight: ozWeight,
      weightUnit: 'oz',
      hydrationPct: 63,
      saltPct: 2.2,
      oilPct: 2,
      sugarPct: 1.5,
    });
    const resG = calculateDough({
      ...neapolitanInput,
      ballWeight: 280,
      weightUnit: 'g',
      hydrationPct: 63,
      saltPct: 2.2,
      oilPct: 2,
      sugarPct: 1.5,
    });
    assert.ok(resOz !== null && resG !== null);
    assert.ok(Math.abs(resOz.totalDoughG - resG.totalDoughG) < 0.05);
    assert.ok(Math.abs(ozToGrams(ozWeight) - 280) < 1e-6);
    assert.ok(Math.abs(resOz.flourG - resG.flourG) < 0.05);
  });

  it('enforces exact yeast conversion ratios IDY:ADY:Fresh = 1 : 1.25 : 3', () => {
    const baseIdy = 0.2;
    assert.equal(YEAST_RATIOS.idy, 1);
    assert.equal(YEAST_RATIOS.ady, 1.25);
    assert.equal(YEAST_RATIOS.fresh, 3);
    assert.ok(Math.abs(convertYeastPercent(baseIdy, 'idy') - 0.2) < 1e-9);
    assert.ok(Math.abs(convertYeastPercent(baseIdy, 'ady') - 0.25) < 1e-9);
    assert.ok(Math.abs(convertYeastPercent(baseIdy, 'fresh') - 0.6) < 1e-9);

    const res = calculateDough(neapolitanInput);
    assert.ok(res !== null);
    assert.ok(Math.abs(res.yeast.adyG / res.yeast.idyG - 1.25) < 1e-6);
    assert.ok(Math.abs(res.yeast.freshG / res.yeast.idyG - 3) < 1e-6);
  });

  it('recommends strictly less yeast at higher room temperatures and longer times', () => {
    const cool = estimateIdyPercent(16, 2, 22);
    const warm = estimateIdyPercent(28, 2, 22);
    assert.ok(warm.idyPct < cool.idyPct);

    const shortSameDay = estimateIdyPercent(22, 4, 0);
    const longCold = estimateIdyPercent(22, 2, 46);
    assert.ok(longCold.idyPct < shortSameDay.idyPct);

    // Fahrenheit parity check: 69.8°F == 21°C
    const resC = calculateDough({ ...neapolitanInput, roomTemp: 21, tempUnit: 'C' });
    const resF = calculateDough({ ...neapolitanInput, roomTemp: 69.8, tempUnit: 'F' });
    assert.ok(resC !== null && resF !== null);
    assert.ok(Math.abs(resC.yeast.idyPct - resF.yeast.idyPct) < 1e-6);
  });

  it('computes sourdough starter exact total and effective hydration', () => {
    const res = calculateDough({
      ...neapolitanInput,
      yeastType: 'sourdough',
      sourdoughPct: 20,
      hydrationPct: 65,
      saltPct: 2.5,
    });
    assert.ok(res !== null && res.sourdoughInfo !== null);
    const sum = res.ingredients.reduce((acc, i) => acc + i.grams, 0);
    assert.ok(Math.abs(sum - 1000) < 1e-6);
    // (65 + 10) / (100 + 10) = 75 / 110 = 68.1818%
    assert.ok(Math.abs(res.sourdoughInfo.effectiveHydrationPct - (75 / 110) * 100) < 1e-4);
  });

  it('builds strictly chronological fermentation timelines ending at target bake time', () => {
    const target = '2026-12-26T19:00';
    const coldSteps = buildFermentationTimeline(target, 2, 22, 21);
    assert.ok(coldSteps !== null);
    assert.equal(coldSteps.length, 7);
    assert.equal(coldSteps[0].id, 'mix');
    assert.equal(coldSteps[coldSteps.length - 1].id, 'bake');
    const parsedTarget = parseLocalDateTime(target);
    assert.deepEqual(coldSteps[coldSteps.length - 1].at, parsedTarget);

    for (let i = 1; i < coldSteps.length; i += 1) {
      assert.ok(
        coldSteps[i].epochMinutes > coldSteps[i - 1].epochMinutes,
        `step ${coldSteps[i].id} should be after ${coldSteps[i - 1].id}`,
      );
    }

    // Total cold span check: 2h bulk + 15m ball + 22h cold + 1.5h temper + 30m stretch = 26h15m
    const totalMin = coldSteps[coldSteps.length - 1].epochMinutes - coldSteps[0].epochMinutes;
    assert.equal(totalMin, 26 * 60 + 15);

    // Same-day (0 cold hours)
    const sameDaySteps = buildFermentationTimeline(target, 4, 0, 22);
    assert.ok(sameDaySteps !== null);
    assert.equal(sameDaySteps[0].id, 'mix');
    assert.equal(sameDaySteps[sameDaySteps.length - 1].id, 'bake');
    assert.deepEqual(sameDaySteps[sameDaySteps.length - 1].at, parsedTarget);
    for (let i = 1; i < sameDaySteps.length; i += 1) {
      assert.ok(sameDaySteps[i].epochMinutes > sameDaySteps[i - 1].epochMinutes);
    }
    assert.equal(
      sameDaySteps[sameDaySteps.length - 1].epochMinutes - sameDaySteps[0].epochMinutes,
      4 * 60 + 30,
    );
  });

  it('estimates round and rectangular pan areas and thickness factors', () => {
    const round = estimatePan('round', 30, 0, 0, 'cm', 250, 4, 0.35);
    assert.ok(round !== null);
    assert.ok(Math.abs(round.areaCm2 - Math.PI * 225) < 1e-4);
    assert.equal(round.thickness, 'classic');

    const detroit = estimatePan('rect', 0, 20, 25, 'cm', 340, 2, 0.68);
    assert.ok(detroit !== null);
    assert.equal(detroit.areaCm2, 500);
    assert.ok(Math.abs(detroit.doughFactorGPerCm2 - 0.68) < 1e-6);
    assert.equal(detroit.thickness, 'thick');

    const inches = estimatePan('round', 12, 0, 0, 'in', 250, 4, 0.35);
    assert.ok(inches !== null);
    assert.ok(Math.abs(inches.areaCm2 - Math.PI * Math.pow(12 * 2.54 / 2, 2)) < 1e-3);
  });

  it('rejects out-of-range and invalid inputs cleanly', () => {
    assert.ok(validateDoughInput({ ...neapolitanInput, ballCount: 0 }).includes('errorBallCount'));
    assert.ok(validateDoughInput({ ...neapolitanInput, ballCount: 51 }).includes('errorBallCount'));
    assert.ok(validateDoughInput({ ...neapolitanInput, ballCount: 2.5 }).includes('errorBallCount'));
    assert.ok(validateDoughInput({ ...neapolitanInput, ballWeight: 50 }).includes('errorBallWeight'));
    assert.ok(validateDoughInput({ ...neapolitanInput, hydrationPct: 120 }).includes('errorHydration'));
    assert.ok(validateDoughInput({ ...neapolitanInput, saltPct: 8 }).includes('errorSalt'));
    assert.ok(validateDoughInput({ ...neapolitanInput, oilPct: -1 }).includes('errorOil'));
    assert.ok(validateDoughInput({ ...neapolitanInput, sugarPct: 12 }).includes('errorSugar'));
    assert.ok(validateDoughInput({ ...neapolitanInput, roomTemp: 5 }).includes('errorRoomTemp'));
    assert.ok(validateDoughInput({ ...neapolitanInput, bulkHours: 0.1 }).includes('errorBulkHours'));
    assert.ok(validateDoughInput({ ...neapolitanInput, coldHours: 200 }).includes('errorColdHours'));
    assert.equal(calculateDough({ ...neapolitanInput, ballCount: 0 }), null);
    assert.equal(buildFermentationTimeline('2026-02-30T19:00', 2, 22, 21), null);
    assert.equal(estimatePan('round', 5, 0, 0, 'cm', 250, 4), null);
  });
});
