import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  DEFAULT_NEW_CODE,
  DEFAULT_ORIGINAL_CODE,
  MM_PER_INCH,
  MM_PER_KM,
  MM_PER_MILE,
  SAFE_DIAMETER_PCT,
  SPEEDOMETER_POINTS,
  TIRE_BOUNDS,
  TIRE_PRESETS,
  buildSpeedometerTable,
  compareTires,
  computeTireMetrics,
  formatNumber,
  formatSigned,
  formatTireCode,
  invalidInput,
  parseTireField,
  parseTireString,
  validateTireSpec,
} from '../src/apps/tire-size-calculator/tire.ts';

function approxEqual(actual: number, expected: number, epsilon = 1e-6, label?: string): void {
  assert.ok(
    Math.abs(actual - expected) <= epsilon,
    `${label ? `${label}: ` : ''}expected ${actual} to be within ${epsilon} of ${expected}`,
  );
}

test('worked example: 205/55R16 vs 225/45R17 matches exact dimensions and speedo error', () => {
  const res = compareTires(DEFAULT_ORIGINAL_CODE, DEFAULT_NEW_CODE);
  if (!res.ok) assert.fail(res.error);

  const c = res.value;
  assert.equal(c.original.code, '205/55R16');
  assert.equal(c.next.code, '225/45R17');

  // 205/55R16
  approxEqual(c.original.sidewallMm, 112.75, 1e-9, 'orig sidewallMm');
  approxEqual(c.original.rimMm, 406.4, 1e-9, 'orig rimMm');
  approxEqual(c.original.diameterMm, 631.9, 1e-9, 'orig diameterMm');
  approxEqual(c.original.diameterIn, 631.9 / MM_PER_INCH, 1e-9, 'orig diameterIn');
  assert.equal(c.original.diameterIn.toFixed(2), '24.88');
  approxEqual(c.original.circumferenceMm, Math.PI * 631.9, 1e-9, 'orig circumferenceMm');

  // 225/45R17
  approxEqual(c.next.sidewallMm, 101.25, 1e-9, 'new sidewallMm');
  approxEqual(c.next.rimMm, 431.8, 1e-9, 'new rimMm');
  approxEqual(c.next.diameterMm, 634.3, 1e-9, 'new diameterMm');
  approxEqual(c.next.diameterIn, 634.3 / MM_PER_INCH, 1e-9, 'new diameterIn');
  assert.equal(c.next.diameterIn.toFixed(2), '24.97');
  approxEqual(c.next.circumferenceMm, Math.PI * 634.3, 1e-9, 'new circumferenceMm');

  // Deltas
  approxEqual(c.diameterDelta.mm, 2.4, 1e-9, 'diameterDelta mm');
  approxEqual(c.diameterDelta.pct, (2.4 / 631.9) * 100, 1e-9, 'diameterDelta pct');
  assert.equal(c.diameterDelta.pct.toFixed(2), '0.38');
  approxEqual(c.sidewallDelta.mm, -11.5, 1e-9, 'sidewallDelta mm');
  approxEqual(c.widthDelta.mm, 20, 1e-9, 'widthDelta mm');
  approxEqual(c.rimDelta.mm, 25.4, 1e-9, 'rimDelta mm');
  approxEqual(c.groundClearanceDeltaMm, 1.2, 1e-9, 'groundClearanceDeltaMm');
  approxEqual(c.groundClearanceDeltaIn, 1.2 / MM_PER_INCH, 1e-9, 'groundClearanceDeltaIn');

  // Speedometer & fitment
  approxEqual(c.speedRatio, 634.3 / 631.9, 1e-9, 'speedRatio');
  approxEqual(c.speedErrorPct, ((634.3 / 631.9) - 1) * 100, 1e-9, 'speedErrorPct');
  approxEqual(c.actualAt60, (60 * 634.3) / 631.9, 1e-9, 'actualAt60');
  assert.equal(c.actualAt60.toFixed(1), '60.2');
  assert.equal(c.withinSafeLimit, true);
  assert.equal(c.fitmentStatus, 'safe');
});

test('revs per km and revs per mile match circumference math', () => {
  const res = compareTires('205/55R16', '225/45R17');
  if (!res.ok) assert.fail(res.error);

  const { original, next, revsPerKmDiff, revsPerMileDiff } = res.value;
  approxEqual(original.revsPerKm, MM_PER_KM / (Math.PI * 631.9), 1e-9, 'orig revsPerKm');
  approxEqual(original.revsPerMile, MM_PER_MILE / (Math.PI * 631.9), 1e-9, 'orig revsPerMile');
  approxEqual(next.revsPerKm, MM_PER_KM / (Math.PI * 634.3), 1e-9, 'new revsPerKm');
  approxEqual(next.revsPerMile, MM_PER_MILE / (Math.PI * 634.3), 1e-9, 'new revsPerMile');

  approxEqual(original.revsPerMile / original.revsPerKm, MM_PER_MILE / MM_PER_KM, 1e-9, 'ratio');
  assert.ok(revsPerKmDiff < 0, 'taller tire should have fewer revs/km');
  assert.ok(revsPerMileDiff < 0, 'taller tire should have fewer revs/mile');
  approxEqual(revsPerKmDiff, next.revsPerKm - original.revsPerKm, 1e-9, 'revsPerKmDiff');
  approxEqual(revsPerMileDiff, next.revsPerMile - original.revsPerMile, 1e-9, 'revsPerMileDiff');
  assert.equal(original.revsPerKm.toFixed(1), '503.7');
  assert.equal(original.revsPerMile.toFixed(1), '810.7');
  assert.equal(next.revsPerKm.toFixed(1), '501.8');
  assert.equal(next.revsPerMile.toFixed(1), '807.6');
});

test('parseTireString accepts standard variants and rejects invalid formats', () => {
  const validCases = [
    { input: '205/55R16', expected: { widthMm: 205, aspectRatioPct: 55, rimInches: 16 } },
    { input: '  p225/45zr17  ', expected: { widthMm: 225, aspectRatioPct: 45, rimInches: 17 } },
    { input: 'LT265/70R17', expected: { widthMm: 265, aspectRatioPct: 70, rimInches: 17 } },
    { input: 'ST 205 / 75 R 15', expected: { widthMm: 205, aspectRatioPct: 75, rimInches: 15 } },
    { input: 'C195/65H-15', expected: { widthMm: 195, aspectRatioPct: 65, rimInches: 15 } },
    { input: '245/40VR18', expected: { widthMm: 245, aspectRatioPct: 40, rimInches: 18 } },
    { input: '205/55D16', expected: { widthMm: 205, aspectRatioPct: 55, rimInches: 16 } },
    { input: '205/55B16', expected: { widthMm: 205, aspectRatioPct: 55, rimInches: 16 } },
    { input: '205.5/55.5R16.5', expected: { widthMm: 205.5, aspectRatioPct: 55.5, rimInches: 16.5 } },
  ];

  for (const tc of validCases) {
    const res = parseTireString(tc.input, 'original');
    if (!res.ok) assert.fail(`${tc.input}: ${res.error}`);
    assert.deepEqual(res.value, tc.expected, tc.input);
  }

  const emptyRes = parseTireString('   ', 'new');
  assert.equal(emptyRes.ok, false);
  if (!emptyRes.ok) {
    assert.equal(emptyRes.error, 'empty');
    assert.equal(emptyRes.field, 'code');
    assert.equal(emptyRes.side, 'new');
  }

  const badFormats = ['205-55-16', '205/55X16', 'abc', '95/55R16', '205/55R8', '205/55'];
  for (const raw of badFormats) {
    const res = parseTireString(raw, 'original');
    assert.equal(res.ok, false, `expected failure for ${raw}`);
    if (!res.ok) {
      assert.equal(res.error, 'invalid_format');
      assert.equal(res.field, 'code');
      assert.equal(res.side, 'original');
    }
  }
});

test('parseTireString enforces dimension bounds after parsing', () => {
  const cases = [
    { raw: '500/100R30', ok: true },
    { raw: '100/20R10', ok: true },
    { raw: '501/55R16', ok: false, field: 'widthMm' },
    { raw: '205/19R16', ok: false, field: 'aspectRatioPct' },
    { raw: '205/101R16', ok: false, field: 'aspectRatioPct' },
    { raw: '205/55R31', ok: false, field: 'rimInches' },
  ] as const;

  for (const tc of cases) {
    const res = parseTireString(tc.raw, 'new');
    assert.equal(res.ok, tc.ok, tc.raw);
    if (!tc.ok && !res.ok) {
      assert.equal(res.error, 'out_of_range');
      assert.equal(res.field, tc.field);
      assert.equal(res.side, 'new');
    }
  }
});

test('parseTireField handles trimming, comma decimals, invalid numbers, and bounds', () => {
  const okComma = parseTireField(' 205,5 ', 'widthMm', 'original');
  if (!okComma.ok) assert.fail(okComma.error);
  assert.equal(okComma.value, 205.5);

  const emptyRes = parseTireField('', 'aspectRatioPct', 'new');
  assert.equal(emptyRes.ok, false);
  if (!emptyRes.ok) {
    assert.equal(emptyRes.error, 'empty');
    assert.equal(emptyRes.field, 'aspectRatioPct');
    assert.equal(emptyRes.side, 'new');
  }

  for (const bad of ['abc', '12e3', 'NaN', 'Infinity', '205px']) {
    const res = parseTireField(bad, 'rimInches', 'original');
    assert.equal(res.ok, false, bad);
    if (!res.ok) {
      assert.equal(res.error, 'invalid_number');
      assert.equal(res.field, 'rimInches');
      assert.equal(res.side, 'original');
    }
  }

  const belowWidth = parseTireField(String(TIRE_BOUNDS.widthMm.min - 0.1), 'widthMm', 'original');
  assert.equal(belowWidth.ok, false);
  if (!belowWidth.ok) assert.equal(belowWidth.error, 'out_of_range');

  const aboveAspect = parseTireField(String(TIRE_BOUNDS.aspectRatioPct.max + 1), 'aspectRatioPct', 'new');
  assert.equal(aboveAspect.ok, false);
  if (!aboveAspect.ok) assert.equal(aboveAspect.error, 'out_of_range');

  const belowRim = parseTireField(String(TIRE_BOUNDS.rimInches.min - 1), 'rimInches', 'new');
  assert.equal(belowRim.ok, false);
  if (!belowRim.ok) assert.equal(belowRim.error, 'out_of_range');
});

test('validateTireSpec rejects non-finite and out-of-range values', () => {
  const nanWidth = validateTireSpec({ widthMm: Number.NaN, aspectRatioPct: 55, rimInches: 16 }, 'original');
  assert.equal(nanWidth.ok, false);
  if (!nanWidth.ok) {
    assert.equal(nanWidth.error, 'invalid_number');
    assert.equal(nanWidth.field, 'widthMm');
    assert.equal(nanWidth.side, 'original');
  }

  const infAspect = validateTireSpec({ widthMm: 205, aspectRatioPct: Number.POSITIVE_INFINITY, rimInches: 16 }, 'new');
  assert.equal(infAspect.ok, false);
  if (!infAspect.ok) {
    assert.equal(infAspect.error, 'invalid_number');
    assert.equal(infAspect.field, 'aspectRatioPct');
    assert.equal(infAspect.side, 'new');
  }

  const negInfRim = validateTireSpec({ widthMm: 205, aspectRatioPct: 55, rimInches: Number.NEGATIVE_INFINITY }, 'new');
  assert.equal(negInfRim.ok, false);
  if (!negInfRim.ok) {
    assert.equal(negInfRim.error, 'invalid_number');
    assert.equal(negInfRim.field, 'rimInches');
    assert.equal(negInfRim.side, 'new');
  }

  const lowRim = validateTireSpec({ widthMm: 205, aspectRatioPct: 55, rimInches: 9 }, 'original');
  assert.equal(lowRim.ok, false);
  if (!lowRim.ok) {
    assert.equal(lowRim.error, 'out_of_range');
    assert.equal(lowRim.field, 'rimInches');
    assert.equal(lowRim.side, 'original');
  }
});

test('speedometer calibration table computes expected rows and diffs', () => {
  const rows = buildSpeedometerTable(600, 630);
  assert.equal(rows.length, SPEEDOMETER_POINTS.length);
  assert.deepEqual(
    rows.map((r) => r.indicated),
    [...SPEEDOMETER_POINTS],
  );

  for (const row of rows) {
    approxEqual(row.actual, row.indicated * 1.05, 1e-9, `actual @ ${row.indicated}`);
    approxEqual(row.diff, row.indicated * 0.05, 1e-9, `diff @ ${row.indicated}`);
  }

  const customRows = buildSpeedometerTable(631.9, 631.9, [50, 100]);
  assert.deepEqual(customRows, [
    { indicated: 50, actual: 50, diff: 0 },
    { indicated: 100, actual: 100, diff: 0 },
  ]);
});

test('±3% warning flag triggers properly for oversize, undersize, and exact boundary', () => {
  // SUV oversize preset exceeds +3%
  const oversize = compareTires('245/70R16', '265/70R17');
  if (!oversize.ok) assert.fail(oversize.error);
  assert.ok(oversize.value.diameterDelta.pct > SAFE_DIAMETER_PCT);
  assert.equal(oversize.value.withinSafeLimit, false);
  assert.equal(oversize.value.fitmentStatus, 'warning');
  assert.ok(oversize.value.actualAt60 > 60);

  // Undersize exceeds -3%
  const undersize = compareTires('205/55R16', '185/55R15');
  if (!undersize.ok) assert.fail(undersize.error);
  assert.ok(undersize.value.diameterDelta.pct < -SAFE_DIAMETER_PCT);
  assert.equal(undersize.value.withinSafeLimit, false);
  assert.equal(undersize.value.fitmentStatus, 'warning');
  assert.ok(undersize.value.speedErrorPct < 0);
  assert.ok(undersize.value.actualAt60 < 60);

  // Exact +3% boundary should be safe (<= 3%) despite IEEE 754 rounding:
  // 120/55R20 = 640 mm, 120/63R20 = 659.2 mm -> (659.2 - 640) / 640 = 0.03 exactly
  const exact3 = compareTires('120/55R20', '120/63R20');
  if (!exact3.ok) assert.fail(exact3.error);
  approxEqual(exact3.value.diameterDelta.pct, 3, 1e-9, 'exact 3%');
  assert.equal(exact3.value.withinSafeLimit, true);
  assert.equal(exact3.value.fitmentStatus, 'safe');

  // Slightly over +3% should warn
  const over3 = compareTires('120/55R20', '120/63.1R20');
  if (!over3.ok) assert.fail(over3.error);
  assert.ok(over3.value.diameterDelta.pct > 3);
  assert.equal(over3.value.withinSafeLimit, false);
  assert.equal(over3.value.fitmentStatus, 'warning');
});

test('all presets compute cleanly and swapping tires inverts ratio and delta sign', () => {
  for (const preset of TIRE_PRESETS) {
    const res = compareTires(preset.original, preset.next);
    if (!res.ok) assert.fail(`${preset.id}: ${res.error}`);
    assert.equal(res.value.fitmentStatus, preset.id === 'suvOversize' ? 'warning' : 'safe');

    const swapped = compareTires(preset.next, preset.original);
    if (!swapped.ok) assert.fail(`${preset.id} swapped: ${swapped.error}`);
    approxEqual(res.value.diameterDelta.mm, -swapped.value.diameterDelta.mm, 1e-9);
    approxEqual(res.value.speedRatio * swapped.value.speedRatio, 1, 1e-9);
  }
});

test('compareTires propagates invalid side metadata and formatting helpers clean -0', () => {
  const badOrig = compareTires('invalid', '225/45R17');
  assert.equal(badOrig.ok, false);
  if (!badOrig.ok) {
    assert.equal(badOrig.side, 'original');
    assert.equal(badOrig.error, 'invalid_format');
  }

  const badNew = compareTires('205/55R16', { widthMm: 225, aspectRatioPct: 45, rimInches: 5 });
  assert.equal(badNew.ok, false);
  if (!badNew.ok) {
    assert.equal(badNew.side, 'new');
    assert.equal(badNew.field, 'rimInches');
    assert.equal(badNew.error, 'out_of_range');
  }

  const single = computeTireMetrics('205/55R16');
  if (!single.ok) assert.fail(single.error);
  assert.equal(formatTireCode(single.value), '205/55R16');
  assert.equal(formatNumber(-0.0001, 2), '0');
  assert.equal(formatNumber(Number.NaN, 1), '—');
  assert.equal(formatSigned(2.44, 1), '+2.4');
  assert.equal(formatSigned(-0.0001, 2), '0.00');
  assert.equal(formatSigned(-11.5, 1), '-11.5');
  assert.equal(formatSigned(Number.POSITIVE_INFINITY, 1), '—');
});


test('parseTireString accepts the load index, speed symbol, C and XL printed on the sidewall', () => {
  const cases = [
    ['205/55R16 91V', '205/55R16'],
    ['225/45 ZR17 94W XL', '225/45R17'],
    ['225/45R17 XL', '225/45R17'],
    ['LT275/70R18 125/122S', '275/70R18'],
    ['195/70R15C', '195/70R15'],
    ['195/70 R15C 104/102R', '195/70R15'],
    ['P215/65R15 95H XL', '215/65R15'],
    ['205/55ZR16 (96W)', '205/55R16'],
  ] as const;
  for (const [raw, code] of cases) {
    const res = computeTireMetrics(raw);
    if (!res.ok) assert.fail(`${raw}: ${res.error}`);
    assert.equal(res.value.code, code, raw);
  }

  for (const raw of [
    '205/55R16 abc',
    '205/55R1691V',
    '205/55R16 91',
    '205/55R165',
    '205/55R16 (96W',
    '205/55R16 96W)',
  ]) {
    assert.equal(parseTireString(raw).ok, false, raw);
  }
});

test('invalidInput names the input to correct', () => {
  assert.equal(invalidInput(parseTireString('205/55R16'), 'code'), undefined);
  // An out-of-range dimension typed inside a code is fixed in the code input.
  assert.equal(invalidInput(parseTireString('205/55R31'), 'code'), 'code');
  assert.equal(invalidInput(parseTireField('99', 'widthMm'), 'fields'), 'width');
  assert.equal(invalidInput(parseTireField('', 'aspectRatioPct'), 'fields'), 'aspect');
  assert.equal(invalidInput(parseTireField('31', 'rimInches'), 'fields'), 'rim');
});

test('inputs and presets expose their state to assistive technology', () => {
  const source = readFileSync(
    new URL('../src/apps/tire-size-calculator/App.tsx', import.meta.url),
    'utf8',
  );
  for (const side of ['original', 'new']) {
    for (const key of ['code', 'width', 'aspect', 'rim']) {
      assert.ok(source.includes(`aria-invalid={${side}Invalid === '${key}'}`), `${side} ${key}`);
      assert.ok(
        source.includes(`aria-describedby={${side}Invalid === '${key}' ? ${side}ErrorId : undefined}`),
        `${side} ${key}`,
      );
    }
    assert.ok(source.includes(`id={${side}ErrorId} role="alert"`), side);
  }
  assert.ok(source.includes('aria-pressed={activePresetId === preset.id}'));
});

test('table headers name their column or row for assistive technology', () => {
  const source = readFileSync(
    new URL('../src/apps/tire-size-calculator/App.tsx', import.meta.url),
    'utf8',
  );
  const count = (re: RegExp) => source.match(re)?.length ?? 0;
  // Five comparison columns and three speedometer columns.
  assert.equal(count(/<th scope="col">/g), 8);
  assert.equal(count(/<th(?![a-z])(?! scope=)/g), 0);
  // Eight comparison rows and the indicated speed of each speedometer row.
  assert.equal(count(/<th scope="row" className="row-head"/g), 9);
  assert.equal(count(/<td>\{ui\.row/g), 0);
});
