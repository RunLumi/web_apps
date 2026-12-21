import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BEVERAGES,
  BOUNDS,
  buildCurveCsv,
  buildCutoffTable,
  buildScheduleSummaryText,
  DEFAULT_ENTRIES,
  DEFAULT_SETTINGS,
  doseContributionAt,
  formatClockTime,
  formatDayOffsetClock,
  getEffectiveBedtimeMinute,
  getZone,
  matchMetabolizerProfile,
  parseTimeToMinutes,
  simulateCaffeineCurve,
  solveCutoff,
  totalCaffeineAt,
  validateEntry,
  validateSettings,
  type CaffeineEntry,
  type PlannerSettings,
} from '../src/apps/caffeine-half-life-calculator/caffeine.ts';

test('single-dose bolus exponential decay follows exact half-life formula', () => {
  // 100 mg at 08:00 (480m), half-life 5h (300m)
  assert.equal(doseContributionAt(100, 480, 479, 5, 'bolus', 45), 0);
  assert.equal(doseContributionAt(100, 480, 480, 5, 'bolus', 45), 100);
  assert.ok(Math.abs(doseContributionAt(100, 480, 780, 5, 'bolus', 45) - 50) < 1e-9);
  assert.ok(Math.abs(doseContributionAt(100, 480, 1080, 5, 'bolus', 45) - 25) < 1e-9);
  assert.ok(Math.abs(doseContributionAt(100, 480, 1380, 5, 'bolus', 45) - 12.5) < 1e-9);
});

test('single-dose onset model smoothly rises to peak then decays with exact half-life', () => {
  // 100 mg at 08:00 (480m), onset 45m (peak at 525m), half-life 5h (300m)
  assert.equal(doseContributionAt(100, 480, 480, 5, 'onset', 45), 0);
  const midpoint = doseContributionAt(100, 480, 480 + 22.5, 5, 'onset', 45);
  assert.ok(Math.abs(midpoint - 50) < 1e-9);
  const peak = doseContributionAt(100, 480, 525, 5, 'onset', 45);
  assert.ok(Math.abs(peak - 100) < 1e-9);
  const oneHalfLife = doseContributionAt(100, 480, 525 + 300, 5, 'onset', 45);
  assert.ok(Math.abs(oneHalfLife - 50) < 1e-9);
});

test('worked example: 95mg drip coffee at 08:00 + 30mg green tea at 14:30, 5h half-life, 23:00 bedtime', () => {
  const bolusSettings: PlannerSettings = {
    ...DEFAULT_SETTINGS,
    modelMode: 'bolus',
    halfLifeHours: 5,
    bedtimeMinutes: 23 * 60,
    sleepThresholdMg: 50,
  };
  const bolusResult = simulateCaffeineCurve(DEFAULT_ENTRIES, bolusSettings);
  // Coffee: 95 * 2^(-15/5) = 95 / 8 = 11.875 mg
  // Tea: 30 * 2^(-8.5/5) = 30 * 2^(-1.7) ≈ 9.233088 mg
  // Total ≈ 21.108 mg
  const expectedBolus = 95 * Math.pow(0.5, 3) + 30 * Math.pow(0.5, 1.7);
  assert.ok(Math.abs(bolusResult.bedtimeMg - expectedBolus) < 1e-6);
  assert.equal(bolusResult.bedtimeZone, 'deep-sleep');
  assert.equal(bolusResult.meetsThresholdAtBedtime, true);
  assert.equal(bolusResult.totalDailyMg, 125);

  const onsetResult = simulateCaffeineCurve(DEFAULT_ENTRIES, DEFAULT_SETTINGS);
  // Coffee after peak: 14.25h -> 95 * 2^(-2.85)
  // Tea after peak: 7.75h -> 30 * 2^(-1.55)
  const expectedOnset = 95 * Math.pow(0.5, 14.25 / 5) + 30 * Math.pow(0.5, 7.75 / 5);
  assert.ok(Math.abs(onsetResult.bedtimeMg - expectedOnset) < 1e-6);
  assert.equal(onsetResult.bedtimeZone, 'deep-sleep');
  assert.ok(onsetResult.bedtimeMg > bolusResult.bedtimeMg);
});

test('reverse cutoff solver matches exact analytic values for double espresso (126mg)', () => {
  // Bolus: 5 * log2(126/50) = 6.6671 h = 400.02 min -> floor(1380 - 400.02) = 979 (16:19)
  const bolus = solveCutoff(
    126,
    { ...DEFAULT_SETTINGS, modelMode: 'bolus', halfLifeHours: 5, bedtimeMinutes: 23 * 60, sleepThresholdMg: 50 },
    0,
  );
  assert.equal(bolus.standalone.status, 'ok');
  assert.equal(bolus.standalone.latestMinute, 979);
  assert.equal(formatClockTime(bolus.standalone.latestMinute!), '16:19');

  // Onset (45m): floor(1380 - 400.02 - 45) = 934 (15:34)
  const onset = solveCutoff(126, DEFAULT_SETTINGS, 0);
  assert.equal(onset.standalone.status, 'ok');
  assert.equal(onset.standalone.latestMinute, 934);
  assert.equal(formatClockTime(onset.standalone.latestMinute!), '15:34');

  // Residual-adjusted cutoff must be earlier than standalone when existing bedtime caffeine > 0
  const withResidual = solveCutoff(126, DEFAULT_SETTINGS, 23.4);
  assert.equal(withResidual.adjusted.status, 'ok');
  assert.ok(withResidual.adjusted.latestMinute! < onset.standalone.latestMinute!);

  // Existing caffeine already over threshold -> 'already-over'
  const alreadyOver = solveCutoff(126, DEFAULT_SETTINGS, 55);
  assert.equal(alreadyOver.adjusted.status, 'already-over');
  assert.equal(alreadyOver.adjusted.latestMinute, null);

  // Dose <= threshold -> 'anytime'
  const tinyDose = solveCutoff(30, DEFAULT_SETTINGS, 0);
  assert.equal(tinyDose.standalone.status, 'anytime');
  assert.equal(tinyDose.standalone.latestMinute, null);
});

test('late-night bedtime after midnight is treated as Day 2 and previous-day cutoff handled', () => {
  assert.equal(getEffectiveBedtimeMinute(60), 1500); // 01:00 -> 25:00
  assert.equal(getEffectiveBedtimeMinute(23 * 60), 1380); // 23:00 -> 23:00

  const slowPregnancy: PlannerSettings = {
    halfLifeHours: 10.5,
    modelMode: 'onset',
    onsetMinutes: 45,
    bedtimeMinutes: 22 * 60, // 1320
    sleepThresholdMg: 25,
    dailyLimitMg: 200,
  };
  // 200 mg cold brew -> 10.5 * log2(200/25) = 31.5h + 0.75h = 32.25h -> previous day
  const res = solveCutoff(200, slowPregnancy, 0);
  assert.equal(res.standalone.status, 'previous-day');
  assert.ok(res.standalone.latestMinute! < 0);
  const offset = formatDayOffsetClock(res.standalone.latestMinute!);
  assert.equal(offset.dayOffset, -1);
});

test('time parsing, formatting, zones, and metabolizer profile matching', () => {
  assert.equal(parseTimeToMinutes('08:30'), 510);
  assert.equal(parseTimeToMinutes('00:00'), 0);
  assert.equal(parseTimeToMinutes('23:59'), 1439);
  assert.equal(parseTimeToMinutes('24:00'), null);
  assert.equal(parseTimeToMinutes('08:60'), null);
  assert.equal(parseTimeToMinutes('bad'), null);

  assert.equal(formatClockTime(0), '00:00');
  assert.equal(formatClockTime(1440 + 90), '01:30');
  assert.deepEqual(formatDayOffsetClock(1440 + 90), { hhmm: '01:30', dayOffset: 1 });

  assert.equal(getZone(24.9), 'deep-sleep');
  assert.equal(getZone(25), 'caution');
  assert.equal(getZone(50), 'caution');
  assert.equal(getZone(50.1), 'alert');

  assert.equal(matchMetabolizerProfile(5.0), 'average');
  assert.equal(matchMetabolizerProfile(10.5), 'pregnancy');
  assert.equal(matchMetabolizerProfile(6.5), 'custom');
});

test('empty schedule and peak/clearance milestones behave cleanly', () => {
  const emptyRes = simulateCaffeineCurve([], DEFAULT_SETTINGS);
  assert.equal(emptyRes.totalDailyMg, 0);
  assert.equal(emptyRes.bedtimeMg, 0);
  assert.equal(emptyRes.peak.mg, 0);
  assert.equal(emptyRes.clearanceBelow50.neverExceeded, true);
  assert.equal(emptyRes.clearanceBelow25.neverExceeded, true);
  assert.equal(emptyRes.curve.length, 193); // 0..2880 step 15

  const heavyEntries: CaffeineEntry[] = [
    { id: '1', beverageId: 'cold-brew', mg: 200, timeMinutes: 9 * 60 },
    { id: '2', beverageId: 'vietnamese-phin', mg: 140, timeMinutes: 13 * 60 },
  ];
  const heavyRes = simulateCaffeineCurve(heavyEntries, DEFAULT_SETTINGS);
  assert.equal(heavyRes.totalDailyMg, 340);
  assert.equal(heavyRes.overDailyBudget, false);
  assert.ok(heavyRes.clearanceBelow50.minute !== null);
  assert.ok(heavyRes.clearanceBelow25.minute !== null);
  assert.ok(heavyRes.clearanceBelow25.minute! > heavyRes.clearanceBelow50.minute!);
  // Verify exact clearance boundary
  const cAtClear = totalCaffeineAt(
    heavyEntries,
    heavyRes.clearanceBelow50.minute!,
    DEFAULT_SETTINGS.halfLifeHours,
    DEFAULT_SETTINGS.modelMode,
    DEFAULT_SETTINGS.onsetMinutes,
  );
  const cBeforeClear = totalCaffeineAt(
    heavyEntries,
    heavyRes.clearanceBelow50.minute! - 1,
    DEFAULT_SETTINGS.halfLifeHours,
    DEFAULT_SETTINGS.modelMode,
    DEFAULT_SETTINGS.onsetMinutes,
  );
  assert.ok(cAtClear <= 50);
  assert.ok(cBeforeClear > 50);
});

test('validation rejects out-of-bounds settings and entries', () => {
  assert.deepEqual(validateSettings(DEFAULT_SETTINGS), []);
  assert.ok(validateSettings({ ...DEFAULT_SETTINGS, halfLifeHours: 1.5 }).includes('invalidHalfLife'));
  assert.ok(validateSettings({ ...DEFAULT_SETTINGS, halfLifeHours: 15 }).includes('invalidHalfLife'));
  assert.ok(validateSettings({ ...DEFAULT_SETTINGS, onsetMinutes: 150 }).includes('invalidOnset'));
  assert.ok(validateSettings({ ...DEFAULT_SETTINGS, sleepThresholdMg: 2 }).includes('invalidThreshold'));
  assert.ok(validateSettings({ ...DEFAULT_SETTINGS, dailyLimitMg: 2000 }).includes('invalidDailyLimit'));
  assert.ok(validateSettings({ ...DEFAULT_SETTINGS, bedtimeMinutes: 1500 }).includes('invalidBedtime'));

  assert.deepEqual(validateEntry({ mg: 95, timeMinutes: 480 }, 0), []);
  assert.ok(validateEntry({ mg: 0, timeMinutes: 480 }, 0).includes('invalidDose'));
  assert.ok(validateEntry({ mg: 1500, timeMinutes: 480 }, 0).includes('invalidDose'));
  assert.ok(validateEntry({ mg: 95, timeMinutes: -5 }, 0).includes('invalidTime'));
  assert.ok(validateEntry({ mg: 95, timeMinutes: 480 }, BOUNDS.maxEntries).includes('tooManyEntries'));
});

test('beverage library, cutoff table, CSV export, and summary text generation', () => {
  assert.equal(BEVERAGES.length, 12);
  assert.equal(BEVERAGES.find((b) => b.id === 'vietnamese-phin')?.mg, 140);

  const sim = simulateCaffeineCurve(DEFAULT_ENTRIES, DEFAULT_SETTINGS);
  const cutoffs = buildCutoffTable(DEFAULT_SETTINGS, sim.bedtimeMg);
  assert.equal(cutoffs.length, 12);

  const csv = buildCurveCsv(sim.curve);
  const lines = csv.split('\n');
  assert.equal(lines[0], 'time,elapsed_hours,day,caffeine_mg,zone');
  assert.equal(lines.length, sim.curve.length + 1);

  const summary = buildScheduleSummaryText(DEFAULT_SETTINGS, sim, cutoffs, {
    title: 'Caffeine Schedule',
    halfLifeLabel: 'Half-life',
    modelLabel: 'Smooth onset (45 min)',
    bedtimeLabel: 'Bedtime',
    thresholdLabel: 'Threshold',
    dailyLimitLabel: 'Daily limit',
    totalIntakeLabel: 'Total',
    peakLabel: 'Peak',
    atBedtimeLabel: 'At bedtime',
    nextMorningLabel: 'Next morning',
    scheduleHeading: 'Drinks',
    emptySchedule: 'None',
    cutoffHeading: 'Cutoff times',
    cutoffAnytime: 'Anytime',
    cutoffAlreadyOver: 'Over threshold',
    previousDaySuffix: 'prev day',
    nextDaySuffix: 'next day',
    mgUnit: 'mg',
    hourUnit: 'h',
    disclaimer: 'Educational estimate only.',
    entryName: (e) => e.beverageId,
    zoneName: (z) => z,
    cutoffName: (r) => r.beverageId,
  });
  assert.ok(summary.includes('Caffeine Schedule'));
  assert.ok(summary.includes('08:00 | drip-coffee (95 mg)'));
  assert.ok(summary.includes('Educational estimate only.'));
});
