import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  buildPrintableSummary,
  calculateRoastSchedule,
  convertWeight,
  CUT_ORDER,
  CUT_SPECS,
  DEFAULT_INPUT,
  fToC,
  cToF,
  formatDuration,
  lbToKg,
  kgToLb,
  PRESETS,
  validateInput,
  weightBoundsForUnit,
  type RoastInput,
} from '../src/apps/turkey-roast-time-calculator/roastMath.ts';

const DUR_LABELS = { days: 'd', hours: 'h', minutes: 'm' };

test('exact worked example: 14 lb unstuffed whole turkey, fridge thaw, serve 2026-11-26 18:00', () => {
  const result = calculateRoastSchedule(DEFAULT_INPUT);
  assert.ok(result, 'expected valid calculation');

  assert.equal(result.ovenTempF, 325);
  assert.equal(result.ovenTempC, 163);
  assert.equal(result.cookBracketLabel, '14–18 lb');
  assert.equal(result.cookLowMinutes, 225);
  assert.equal(result.cookHighMinutes, 255);
  assert.equal(result.cookMidMinutes, 240);
  assert.equal(result.restMinutes, 20);
  assert.equal(result.probeLeadMinutes, 30);
  assert.equal(result.targetTempF, 165);
  assert.equal(result.targetTempC, 74);
  assert.equal(result.pullTempF, 165);
  assert.equal(result.belowUsdaMinimum, false);
  assert.equal(result.safeHoldDaysMin, 1);
  assert.equal(result.safeHoldDaysMax, 2);

  // Fridge thaw: 14 / 5 * 24 = 67.2 h = 4032 min; 14 / 4 * 24 = 84 h = 5040 min
  assert.equal(result.thawMinMinutes, 4032);
  assert.equal(result.thawMaxMinutes, 5040);
  assert.equal(result.thawPlannedMinutes, 5040);
  assert.equal(formatDuration(result.thawMinMinutes, DUR_LABELS), '2d 19h 12m');
  assert.equal(formatDuration(result.thawMaxMinutes, DUR_LABELS), '3d 12h');
  assert.equal(Math.round(result.weightKg * 10) / 10, 6.4);

  const byId = new Map(result.steps.map((s) => [s.id, s]));
  assert.equal(byId.get('thaw-start')?.parts.isoDate, '2026-11-23');
  assert.equal(byId.get('thaw-start')?.parts.time24, '00:55');
  assert.equal(byId.get('prep-preheat')?.parts.isoDate, '2026-11-26');
  assert.equal(byId.get('prep-preheat')?.parts.time24, '12:55');
  assert.equal(byId.get('oven-in')?.parts.time24, '13:40');
  assert.equal(byId.get('temp-check')?.parts.time24, '17:10');
  assert.equal(byId.get('remove-rest')?.parts.time24, '17:40');
  assert.equal(byId.get('serve')?.parts.time24, '18:00');
});

test('cold-water thaw computes exact 30-min intervals, refills, and start clock', () => {
  const input: RoastInput = { ...DEFAULT_INPUT, thawMethod: 'cold-water' };
  const result = calculateRoastSchedule(input);
  assert.ok(result);

  assert.equal(result.thawPlannedMinutes, 420);
  assert.equal(result.coldWaterIntervals, 14);
  assert.equal(result.coldWaterRefills, 13);

  const thawStart = result.steps.find((s) => s.id === 'thaw-start');
  assert.equal(thawStart?.parts.isoDate, '2026-11-26');
  assert.equal(thawStart?.parts.time24, '05:55');
  assert.equal(thawStart?.dayOffsetFromServe, 0);
});

test('fresh / thawed skips thaw-start step and keeps cooking-day schedule', () => {
  const input: RoastInput = { ...PRESETS['sunday-roast-chicken'], thawMethod: 'fresh' };
  const result = calculateRoastSchedule(input);
  assert.ok(result);
  assert.equal(result.thawPlannedMinutes, 0);
  assert.equal(result.steps.length, 5);
  assert.equal(result.steps[0].id, 'prep-preheat');
  assert.equal(result.ovenTempF, 350);
  assert.equal(result.fullTimelineSegments.some((s) => s.id === 'thaw'), false);
});

test('whole turkey stuffed vs unstuffed brackets and >24 lb extrapolation', () => {
  const stuffed14 = calculateRoastSchedule({ ...DEFAULT_INPUT, stuffing: 'stuffed' });
  assert.ok(stuffed14);
  assert.equal(stuffed14.cookLowMinutes, 240);
  assert.equal(stuffed14.cookHighMinutes, 255);
  assert.equal(stuffed14.cookMidMinutes, 248);

  const unstuffed10 = calculateRoastSchedule({ ...DEFAULT_INPUT, weight: 10, stuffing: 'unstuffed' });
  const stuffed10 = calculateRoastSchedule({ ...DEFAULT_INPUT, weight: 10, stuffing: 'stuffed' });
  assert.ok(unstuffed10 && stuffed10);
  assert.equal(unstuffed10.cookLowMinutes, 165);
  assert.equal(unstuffed10.cookHighMinutes, 180);
  assert.equal(stuffed10.cookLowMinutes, 180);
  assert.equal(stuffed10.cookHighMinutes, 210);

  const big26 = calculateRoastSchedule({ ...DEFAULT_INPUT, weight: 26, stuffing: 'unstuffed' });
  assert.ok(big26);
  assert.equal(big26.cookBracketLabel, '> 24 lb');
  assert.equal(big26.cookMidMinutes, 330);
  assert.equal(big26.restMinutes, 30); // > 14 lb gets 30 min rest
});

test('prime rib doneness levels set proper carryover temps and USDA advisory flag', () => {
  const rare = calculateRoastSchedule({ ...PRESETS['christmas-prime-rib'], doneness: 'rare' });
  const medRare = calculateRoastSchedule({ ...PRESETS['christmas-prime-rib'], doneness: 'medium-rare' });
  const med = calculateRoastSchedule({ ...PRESETS['christmas-prime-rib'], doneness: 'medium' });
  assert.ok(rare && medRare && med);

  assert.equal(rare.pullTempF, 120);
  assert.equal(rare.targetTempF, 125);
  assert.equal(rare.belowUsdaMinimum, true);

  assert.equal(medRare.pullTempF, 128);
  assert.equal(medRare.targetTempF, 135);
  assert.equal(medRare.belowUsdaMinimum, true);
  assert.equal(medRare.safeHoldDaysMin, 3);
  assert.equal(medRare.safeHoldDaysMax, 5);

  assert.equal(med.pullTempF, 140);
  assert.equal(med.targetTempF, 145);
  assert.equal(med.belowUsdaMinimum, false);
  assert.ok(med.cookMidMinutes > medRare.cookMidMinutes);
  assert.ok(medRare.cookMidMinutes > rare.cookMidMinutes);
});

test('all 7 cuts calculate cleanly with valid defaults', () => {
  for (const cut of CUT_ORDER) {
    const res = calculateRoastSchedule({
      ...DEFAULT_INPUT,
      cut,
      weight: CUT_SPECS[cut].defaultLb,
    });
    assert.ok(res, `expected valid result for ${cut}`);
    assert.ok(res.cookLowMinutes > 0 && res.cookHighMinutes >= res.cookLowMinutes);
    assert.ok(res.restMinutes >= 15);
    assert.ok(res.steps.length === 6);

    const fullSum = res.fullTimelineSegments.reduce((acc, seg) => acc + seg.widthPct, 0);
    const cookSum = res.cookDaySegments.reduce((acc, seg) => acc + seg.widthPct, 0);
    assert.ok(Math.abs(fullSum - 100) < 0.001);
    assert.ok(Math.abs(cookSum - 100) < 0.001);
  }
});

test('unit conversions keep imperial and metric cooking times consistent', () => {
  assert.equal(fToC(325), 163);
  assert.equal(fToC(165), 74);
  assert.equal(cToF(163), 325);
  assert.ok(Math.abs(kgToLb(lbToKg(14)) - 14) < 1e-9);

  const imperial = calculateRoastSchedule({ ...DEFAULT_INPUT, unitSystem: 'imperial', weight: 14 });
  const metricWeight = convertWeight(14, 'imperial', 'metric'); // 6.4 kg
  const metric = calculateRoastSchedule({
    ...DEFAULT_INPUT,
    unitSystem: 'metric',
    weight: metricWeight,
  });
  assert.ok(imperial && metric);
  assert.equal(imperial.cookBracketLabel, metric.cookBracketLabel);
  assert.equal(imperial.cookMidMinutes, metric.cookMidMinutes);
});

test('year rollover works deterministically in UTC across Dec 31 -> Jan 1', () => {
  const res = calculateRoastSchedule({
    ...DEFAULT_INPUT,
    weight: 16, // 16 / 4 * 24 = 96 hours = 4 days
    serveDate: '2027-01-01',
    serveTime: '17:00',
  });
  assert.ok(res);
  const thaw = res.steps.find((s) => s.id === 'thaw-start');
  assert.equal(thaw?.parts.isoDate, '2026-12-28');
  assert.equal(thaw?.dayOffsetFromServe, -4);
});

test('validation enforces bounds and rejects invalid dates and times', () => {
  assert.deepEqual(validateInput(DEFAULT_INPUT), []);

  const lowBounds = weightBoundsForUnit('whole-turkey', 'imperial');
  assert.ok(validateInput({ ...DEFAULT_INPUT, weight: lowBounds.min - 0.1 }).includes('errWeightRange'));
  assert.ok(validateInput({ ...DEFAULT_INPUT, weight: lowBounds.max + 1 }).includes('errWeightRange'));
  assert.ok(validateInput({ ...DEFAULT_INPUT, weight: Number.NaN }).includes('errWeightRange'));
  assert.ok(validateInput({ ...DEFAULT_INPUT, prepMinutes: 5 }).includes('errPrepMinutes'));
  assert.ok(validateInput({ ...DEFAULT_INPUT, prepMinutes: 150 }).includes('errPrepMinutes'));
  assert.ok(validateInput({ ...DEFAULT_INPUT, serveDate: '2026-02-30' }).includes('errServeDate'));
  assert.ok(validateInput({ ...DEFAULT_INPUT, serveDate: 'bad-date' }).includes('errServeDate'));
  assert.ok(validateInput({ ...DEFAULT_INPUT, serveTime: '25:00' }).includes('errServeTime'));
  assert.equal(calculateRoastSchedule({ ...DEFAULT_INPUT, serveTime: '99:99' }), null);
});

test('printable summary includes cold-water details, schedule times, and disclaimer', () => {
  const input: RoastInput = { ...DEFAULT_INPUT, thawMethod: 'cold-water' };
  const calc = calculateRoastSchedule(input);
  assert.ok(calc);
  const summary = buildPrintableSummary(calc, input, {
    heading: 'Kitchen Cheat-Sheet',
    cutLine: 'Cut',
    cutName: 'Whole Turkey',
    weightLine: 'Weight',
    ovenLine: 'Oven temp',
    thawMethodLine: 'Thaw method',
    thawMethodName: 'Cold-water bath',
    thawDurationLine: 'Thaw time',
    waterChangeLine: 'Cold-water schedule',
    cookRangeLine: 'Roast window',
    pullTempLine: 'Pull temp',
    targetTempLine: 'Target temp',
    restLine: 'Rest',
    fridgeHoldLine: 'Fridge hold',
    scheduleHeading: 'Schedule',
    stepLabels: {
      'thaw-start': 'Start thawing',
      'prep-preheat': 'Prep & preheat',
      'oven-in': 'Put in oven',
      'temp-check': 'Check temp',
      'remove-rest': 'Remove & rest',
      serve: 'Serve',
    },
    disclaimer: 'Always verify with an instant-read thermometer.',
    unitLb: 'lb',
    unitKg: 'kg',
    unitHoursShort: 'h',
    unitMinutesShort: 'm',
    unitDaysShort: 'd',
    waterChangesSuffix: 'intervals',
    waterRefillsSuffix: 'refills',
    dayLabel: (d) => d,
    formatClock: (p) => p.time24,
  });

  assert.match(summary, /14 intervals \(13 refills\)/);
  assert.match(summary, /2026-11-26 05:55 — Start thawing/);
  assert.match(summary, /2026-11-26 18:00 — Serve/);
  assert.match(summary, /instant-read thermometer/);
});

test('EN and VI locales share identical ui keys with zero empty strings or placeholders', () => {
  const baseDir = path.resolve(
    import.meta.dirname,
    '../src/apps/turkey-roast-time-calculator/locales',
  );
  const en = JSON.parse(fs.readFileSync(path.join(baseDir, 'en.json'), 'utf8')) as {
    title: string;
    description: string;
    steps: string[];
    example: string;
    faqs: { q: string; a: string }[];
    ui: Record<string, string>;
  };
  const vi = JSON.parse(fs.readFileSync(path.join(baseDir, 'vi.json'), 'utf8')) as {
    title: string;
    description: string;
    steps: string[];
    example: string;
    faqs: { q: string; a: string }[];
    ui: Record<string, string>;
  };

  assert.deepEqual(Object.keys(en.ui).sort(), Object.keys(vi.ui).sort());
  for (const [k, v] of Object.entries(en.ui)) {
    assert.ok(v.trim().length > 0, `empty en.ui.${k}`);
    assert.ok(!/TODO|noindex|example\.com/i.test(v), `forbidden token in en.ui.${k}`);
  }
  for (const [k, v] of Object.entries(vi.ui)) {
    assert.ok(v.trim().length > 0, `empty vi.ui.${k}`);
    assert.ok(!/TODO|noindex|example\.com/i.test(v), `forbidden token in vi.ui.${k}`);
  }
  assert.equal(en.steps.length, 3);
  assert.equal(vi.steps.length, 3);
  assert.ok(en.faqs.length >= 2);
  assert.ok(vi.faqs.length >= 2);
});
