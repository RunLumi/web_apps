import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HYDRATION_PRESETS,
  buildHourlySchedule,
  buildStackChartSegments,
  calculateHydration,
  computeAwakeMinutes,
  flOzToMl,
  formatSlotVolume,
  formatTime,
  formatVolume,
  getContainerPresetMl,
  getProgressFraction,
  kgToLb,
  lbToKg,
  mlToCups,
  mlToFlOz,
  parseTimeInput,
  validateHydrationInput,
  type HydrationInput,
} from '../src/apps/daily-water-intake-calculator/hydration.ts';

const baseDesk: HydrationInput = {
  weightKg: 70,
  baselineRateMlPerKg: 33,
  includeFoodOffset: true,
  exerciseMinutes: 0,
  exerciseIntensity: 'light',
  climate: 'temperate',
  lifeStage: 'none',
  containerMl: 500,
  coffeeCups: 2,
  alcoholDrinks: 0,
  wakeMinutesOfDay: 420,
  bedMinutesOfDay: 1380,
};

test('worked example: desk worker 70 kg with and without 45-min vigorous run', () => {
  const desk = calculateHydration(baseDesk);
  assert.equal(desk.baselineTotalMl, 2310);
  assert.equal(desk.foodOffsetMl, 462);
  assert.equal(desk.baselineDrinkingMl, 1848);
  assert.equal(desk.totalWaterMl, 2310);
  assert.equal(desk.drinkingGoalMl, 1848);
  assert.equal(desk.flOzExact.toFixed(1), '62.5');
  assert.equal(desk.usCupsExact.toFixed(1), '7.8');
  assert.equal(desk.containersExact.toFixed(1), '3.7');
  assert.equal(desk.fullContainersCount, 4);
  assert.equal(desk.overhydrationLevel, 'normal');
  assert.equal(desk.electrolyteReminder, false);

  const deskWithRun = calculateHydration({
    ...baseDesk,
    exerciseMinutes: 45,
    exerciseIntensity: 'vigorous',
  });
  assert.equal(deskWithRun.exerciseMl, 638);
  assert.equal(deskWithRun.drinkingGoalMl, 2486);
  assert.equal(deskWithRun.totalWaterMl, 2948);
  assert.equal(deskWithRun.flOzExact.toFixed(1), '84.1');
  assert.equal(deskWithRun.containersExact.toFixed(1), '5.0');
  assert.equal(deskWithRun.fullContainersCount, 5);
});

test('all 4 presets compute expected values and safety levels', () => {
  const byId = Object.fromEntries(HYDRATION_PRESETS.map((p) => [p.id, p]));

  const runner = calculateHydration({
    weightKg: byId.runner.weightKg,
    baselineRateMlPerKg: byId.runner.baselineRateMlPerKg,
    includeFoodOffset: byId.runner.includeFoodOffset,
    exerciseMinutes: byId.runner.exerciseMinutes,
    exerciseIntensity: byId.runner.exerciseIntensity,
    climate: byId.runner.climate,
    lifeStage: byId.runner.lifeStage,
    containerMl: getContainerPresetMl(byId.runner.containerPreset, 500),
    coffeeCups: byId.runner.coffeeCups,
    alcoholDrinks: byId.runner.alcoholDrinks,
    wakeMinutesOfDay: parseTimeInput(byId.runner.wakeTime)!,
    bedMinutesOfDay: parseTimeInput(byId.runner.bedTime)!,
  });
  assert.equal(runner.baselineTotalMl, 2145);
  assert.equal(runner.foodOffsetMl, 429);
  assert.equal(runner.exerciseMl, 638);
  assert.equal(runner.drinkingGoalMl, 2354);
  assert.equal(runner.totalWaterMl, 2783);
  assert.equal(runner.overhydrationLevel, 'normal');

  const hike = calculateHydration({
    weightKg: byId.hike.weightKg,
    baselineRateMlPerKg: byId.hike.baselineRateMlPerKg,
    includeFoodOffset: byId.hike.includeFoodOffset,
    exerciseMinutes: byId.hike.exerciseMinutes,
    exerciseIntensity: byId.hike.exerciseIntensity,
    climate: byId.hike.climate,
    lifeStage: byId.hike.lifeStage,
    containerMl: getContainerPresetMl(byId.hike.containerPreset, 500),
    coffeeCups: byId.hike.coffeeCups,
    alcoholDrinks: byId.hike.alcoholDrinks,
    wakeMinutesOfDay: parseTimeInput(byId.hike.wakeTime)!,
    bedMinutesOfDay: parseTimeInput(byId.hike.bedTime)!,
  });
  assert.equal(hike.baselineTotalMl, 2730);
  assert.equal(hike.foodOffsetMl, 546);
  assert.equal(hike.exerciseMl, 2400);
  assert.equal(hike.climateMl, 600);
  assert.equal(hike.drinkingGoalMl, 5184);
  assert.equal(hike.totalWaterMl, 5730);
  assert.equal(hike.overhydrationLevel, 'high');
  assert.equal(hike.electrolyteReminder, true);

  const nursing = calculateHydration({
    weightKg: byId.nursing.weightKg,
    baselineRateMlPerKg: byId.nursing.baselineRateMlPerKg,
    includeFoodOffset: byId.nursing.includeFoodOffset,
    exerciseMinutes: byId.nursing.exerciseMinutes,
    exerciseIntensity: byId.nursing.exerciseIntensity,
    climate: byId.nursing.climate,
    lifeStage: byId.nursing.lifeStage,
    containerMl: getContainerPresetMl(byId.nursing.containerPreset, 500),
    coffeeCups: byId.nursing.coffeeCups,
    alcoholDrinks: byId.nursing.alcoholDrinks,
    wakeMinutesOfDay: parseTimeInput(byId.nursing.wakeTime)!,
    bedMinutesOfDay: parseTimeInput(byId.nursing.bedTime)!,
  });
  assert.equal(nursing.baselineTotalMl, 2046);
  assert.equal(nursing.foodOffsetMl, 409);
  assert.equal(nursing.exerciseMl, 100);
  assert.equal(nursing.lifeStageMl, 700);
  assert.equal(nursing.drinkingGoalMl, 2437);
  assert.equal(nursing.totalWaterMl, 2846);
});

test('food moisture offset toggle does not discount exercise, climate, or life stage', () => {
  const withOffset = calculateHydration({
    ...baseDesk,
    includeFoodOffset: true,
    exerciseMinutes: 60,
    exerciseIntensity: 'moderate',
    climate: 'dry-altitude',
    lifeStage: 'pregnancy',
  });
  const withoutOffset = calculateHydration({
    ...baseDesk,
    includeFoodOffset: false,
    exerciseMinutes: 60,
    exerciseIntensity: 'moderate',
    climate: 'dry-altitude',
    lifeStage: 'pregnancy',
  });
  assert.equal(withoutOffset.foodOffsetMl, 0);
  assert.equal(withoutOffset.drinkingGoalMl, withoutOffset.totalWaterMl);
  assert.equal(withoutOffset.totalWaterMl, withOffset.totalWaterMl);
  assert.equal(withOffset.totalWaterMl - withOffset.drinkingGoalMl, withOffset.foodOffsetMl);
  assert.equal(withOffset.climateMl, 500);
  assert.equal(withOffset.lifeStageMl, 300);
});

test('caution threshold triggers between 4000 and 4999 mL', () => {
  const res = calculateHydration({
    ...baseDesk,
    weightKg: 100,
    baselineRateMlPerKg: 35,
    includeFoodOffset: false,
    climate: 'hot-humid',
  });
  assert.equal(res.drinkingGoalMl, 4100);
  assert.equal(res.overhydrationLevel, 'caution');
});

test('beverage awareness notes activate accurately', () => {
  const normal = calculateHydration({ ...baseDesk, coffeeCups: 4, alcoholDrinks: 0 });
  assert.equal(normal.highCaffeineNote, false);
  assert.equal(normal.suggestedAlcoholWaterMl, 0);

  const high = calculateHydration({ ...baseDesk, coffeeCups: 5, alcoholDrinks: 3 });
  assert.equal(high.highCaffeineNote, true);
  assert.equal(high.suggestedAlcoholWaterMl, 750);
});

test('unit conversions are lossless round-trips', () => {
  assert.ok(Math.abs(lbToKg(kgToLb(73.4)) - 73.4) < 1e-9);
  assert.ok(Math.abs(flOzToMl(mlToFlOz(625)) - 625) < 1e-9);
  assert.ok(Math.abs(mlToCups(236.5882365) - 1) < 1e-9);
  assert.equal(formatVolume(1848, 'metric'), '1.85 L');
  assert.equal(formatVolume(462, 'metric'), '462 mL');
  assert.equal(formatVolume(1848, 'imperial'), '62.5 fl oz');
  assert.equal(formatSlotVolume(250, 'metric'), '250 mL');
  assert.equal(formatSlotVolume(250, 'imperial'), '8.5 fl oz');
});

test('hourly schedule sums exactly to drinking goal and supports overnight shifts', () => {
  const schedule = buildHourlySchedule(1848, 420, 1380);
  assert.ok(schedule.length >= 12 && schedule.length <= 16);
  const sum = schedule.reduce((acc, s) => acc + s.amountMl, 0);
  assert.equal(sum, 1848);
  assert.equal(schedule[schedule.length - 1].cumulativeMl, 1848);
  assert.equal(schedule[0].phase, 'wake');
  assert.equal(schedule[schedule.length - 1].phase, 'taper');
  assert.ok(schedule[0].amountMl > schedule[1].amountMl);
  assert.ok(schedule[schedule.length - 1].amountMl < schedule[1].amountMl);

  const overnight = buildHourlySchedule(2100, 14 * 60, 6 * 60);
  assert.equal(computeAwakeMinutes(14 * 60, 6 * 60), 960);
  assert.equal(overnight.reduce((acc, s) => acc + s.amountMl, 0), 2100);
  assert.equal(overnight[0].minutesOfDay, 14 * 60);

  // Invalid short/long awake windows
  assert.deepEqual(buildHourlySchedule(2000, 420, 540), []);
  assert.deepEqual(buildHourlySchedule(2000, 0, 1380), []);
});

test('stack chart segments span exact bar width and fractions sum to 1', () => {
  const res = calculateHydration({
    ...baseDesk,
    exerciseMinutes: 45,
    exerciseIntensity: 'vigorous',
    climate: 'warm',
    lifeStage: 'pregnancy',
  });
  const segs = buildStackChartSegments(res, 16, 528);
  assert.equal(segs.length, 4);
  const totalWidth = segs.reduce((acc, s) => acc + s.width, 0);
  const totalFraction = segs.reduce((acc, s) => acc + s.fraction, 0);
  assert.ok(Math.abs(totalWidth - 528) < 1e-9);
  assert.ok(Math.abs(totalFraction - 1) < 1e-9);
});

test('time parsing, formatting, and progress clamping work on boundaries', () => {
  assert.equal(parseTimeInput('00:00'), 0);
  assert.equal(parseTimeInput('23:59'), 1439);
  assert.equal(parseTimeInput('24:00'), null);
  assert.equal(parseTimeInput('7:00'), null);
  assert.equal(formatTime(0, '24h'), '00:00');
  assert.equal(formatTime(0, '12h'), '12:00 AM');
  assert.equal(formatTime(720, '12h'), '12:00 PM');
  assert.equal(formatTime(1395, '12h'), '11:15 PM');
  assert.equal(getProgressFraction(-50, 2000), 0);
  assert.equal(getProgressFraction(1000, 2000), 0.5);
  assert.equal(getProgressFraction(2500, 2000), 1);
  assert.equal(getProgressFraction(100, 0), 0);
});

test('validation rejects out-of-range inputs and calculateHydration throws RangeError', () => {
  assert.equal(validateHydrationInput(baseDesk), null);
  assert.equal(validateHydrationInput({ ...baseDesk, weightKg: 20 }), 'weight');
  assert.equal(validateHydrationInput({ ...baseDesk, weightKg: 251 }), 'weight');
  assert.equal(validateHydrationInput({ ...baseDesk, baselineRateMlPerKg: 20 }), 'rate');
  assert.equal(validateHydrationInput({ ...baseDesk, exerciseMinutes: 250 }), 'exercise');
  assert.equal(validateHydrationInput({ ...baseDesk, containerMl: 50 }), 'container');
  assert.equal(validateHydrationInput({ ...baseDesk, coffeeCups: 9 }), 'beverages');
  assert.equal(validateHydrationInput({ ...baseDesk, alcoholDrinks: 7 }), 'beverages');
  assert.equal(validateHydrationInput({ ...baseDesk, wakeMinutesOfDay: -1 }), 'time');
  assert.equal(validateHydrationInput({ ...baseDesk, wakeMinutesOfDay: 420, bedMinutesOfDay: 500 }), 'awake-window');
  assert.throws(() => calculateHydration({ ...baseDesk, weightKg: 10 }), RangeError);
});
