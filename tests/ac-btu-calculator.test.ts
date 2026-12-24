import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import {
  BTU_PER_HP,
  BTU_PER_KW,
  BTU_PER_TON,
  calculateBtu,
  convertDimension,
  DEFAULT_BTU_INPUT,
  lookupBaseBtu,
  METERS_PER_FOOT,
  roundUpStandardBtu,
  type BtuInput,
} from '../src/apps/ac-btu-calculator/btu.ts';

function assertClose(actual: number, expected: number, eps = 1e-6) {
  assert(
    Math.abs(actual - expected) <= eps,
    `Expected ${actual} to be within ${eps} of ${expected}`,
  );
}

test('calculateBtu matches the worked default example (15 ft x 20 ft, 8 ft ceiling)', () => {
  const res = calculateBtu(DEFAULT_BTU_INPUT);
  assert.notEqual(res, null);
  if (!res) return;

  assertClose(res.areaSqFt, 300, 1e-9);
  assertClose(res.areaSqM, 300 * METERS_PER_FOOT * METERS_PER_FOOT, 1e-9);
  assertClose(res.areaSqM, 27.870912, 1e-6);
  assert.equal(res.baseBtu, 7000);
  assert.equal(res.heightFactor, 1);
  assert.equal(res.sunAdjBtu, 0);
  assert.equal(res.occupantAdjBtu, 0);
  assert.equal(res.kitchenAdjBtu, 0);
  assert.equal(res.insulationAdjBtu, 0);
  assert.equal(res.totalBtu, 7000);
  assert.equal(res.recommendedBtu, 8000);
  assertClose(res.kwCooling, 7000 / BTU_PER_KW, 1e-9);
  assertClose(res.tonsCooling, 7000 / BTU_PER_TON, 1e-9);
  assertClose(res.hpApprox, 7000 / BTU_PER_HP, 1e-9);
});

test('lookupBaseBtu covers all ENERGY STAR chart brackets and large rooms', () => {
  assert.equal(lookupBaseBtu(100), 5000);
  assert.equal(lookupBaseBtu(150), 5000);
  assert.equal(lookupBaseBtu(250), 6000);
  assert.equal(lookupBaseBtu(300), 7000);
  assert.equal(lookupBaseBtu(350), 8000);
  assert.equal(lookupBaseBtu(400), 9000);
  assert.equal(lookupBaseBtu(450), 10000);
  assert.equal(lookupBaseBtu(550), 12000);
  assert.equal(lookupBaseBtu(700), 14000);
  assert.equal(lookupBaseBtu(1000), 18000);
  assert.equal(lookupBaseBtu(1200), 21000);
  assert.equal(lookupBaseBtu(1400), 23000);
  assert.equal(lookupBaseBtu(1500), 24000);
  assert.equal(lookupBaseBtu(2000), 30000);
  assert.equal(lookupBaseBtu(2500), 34000);
  assert.equal(lookupBaseBtu(3000), 60000);
  assert.equal(lookupBaseBtu(3200.4), 64008);
});

test('applies ceiling height, sun exposure, occupants, kitchen, and insulation adjustments', () => {
  const res = calculateBtu({
    units: 'imperial',
    length: 20,
    width: 20, // 400 sq ft -> 9,000 base BTU
    ceilingHeight: 10, // 10 / 8 = 1.25 -> 11,250 height-adjusted base
    sun: 'sunny', // +10% of 11,250 = +1,125
    occupants: 5, // (5 - 2) * 600 = +1,800
    isKitchen: true, // +4,000
    insulation: 'poor', // +15% of 11,250 = +1,687.5
  });
  assert.notEqual(res, null);
  if (!res) return;

  assert.equal(res.baseBtu, 9000);
  assertClose(res.heightFactor, 1.25, 1e-9);
  assertClose(res.sunAdjBtu, 1125, 1e-9);
  assert.equal(res.occupantAdjBtu, 1800);
  assert.equal(res.kitchenAdjBtu, 4000);
  assertClose(res.insulationAdjBtu, 1687.5, 1e-9);
  assertClose(res.totalBtu, 19862.5, 1e-9);
  assert.equal(res.recommendedBtu, 21000);
});

test('applies negative adjustments for shaded rooms and good insulation without scaling down ceilings below 8 ft', () => {
  const res = calculateBtu({
    units: 'imperial',
    length: 10,
    width: 15, // 150 sq ft -> 5,000 base BTU
    ceilingHeight: 7, // below 8 ft -> factor remains 1
    sun: 'shaded', // -10% = -500
    occupants: 1, // <= 2 -> 0
    isKitchen: false,
    insulation: 'good', // -5% = -250
  });
  assert.notEqual(res, null);
  if (!res) return;

  assert.equal(res.heightFactor, 1);
  assert.equal(res.sunAdjBtu, -500);
  assert.equal(res.occupantAdjBtu, 0);
  assert.equal(res.kitchenAdjBtu, 0);
  assert.equal(res.insulationAdjBtu, -250);
  assert.equal(res.totalBtu, 4250);
  assert.equal(res.recommendedBtu, 5000);
});

test('supports metric units consistently with imperial equivalents', () => {
  const metricRes = calculateBtu({
    units: 'metric',
    length: 15 * METERS_PER_FOOT,
    width: 20 * METERS_PER_FOOT,
    ceilingHeight: 8 * METERS_PER_FOOT, // 2.4384 m
    sun: 'average',
    occupants: 2,
    isKitchen: false,
    insulation: 'average',
  });
  assert.notEqual(metricRes, null);
  if (!metricRes) return;

  assertClose(metricRes.areaSqFt, 300, 1e-6);
  assert.equal(metricRes.baseBtu, 7000);
  assert.equal(metricRes.heightFactor, 1);
  assert.equal(metricRes.totalBtu, 7000);
  assert.equal(metricRes.recommendedBtu, 8000);
});

test('roundUpStandardBtu handles exact boundaries and loads above 60,000 BTU/h', () => {
  assert.equal(roundUpStandardBtu(4500), 5000);
  assert.equal(roundUpStandardBtu(6000), 6000);
  assert.equal(roundUpStandardBtu(6000.0000000001), 6000);
  assert.equal(roundUpStandardBtu(6001), 8000);
  assert.equal(roundUpStandardBtu(7000), 8000);
  assert.equal(roundUpStandardBtu(60000), 60000);
  assert.equal(roundUpStandardBtu(61000), 66000);
});

test('rejects invalid dimensions, ceiling height, occupants, and enum values', () => {
  const invalidPatches: Partial<BtuInput>[] = [
    { length: 0 },
    { length: -5 },
    { length: 1001 },
    { length: Number.NaN },
    { width: 0 },
    { width: Number.POSITIVE_INFINITY },
    { width: 1000.1 },
    { ceilingHeight: 0 },
    { ceilingHeight: -2 },
    { ceilingHeight: 101 },
    { occupants: 0 },
    { occupants: 2.5 },
    { occupants: 501 },
    { occupants: Number.NaN },
  ];

  for (const patch of invalidPatches) {
    assert.equal(
      calculateBtu({ ...DEFAULT_BTU_INPUT, ...patch }),
      null,
      `Expected null for patch ${JSON.stringify(patch)}`,
    );
  }
});

test('switching units and back keeps the load of the default room', () => {
  const metric = {
    ...DEFAULT_BTU_INPUT,
    units: 'metric' as const,
    length: Number(convertDimension('15', METERS_PER_FOOT)),
    width: Number(convertDimension('20', METERS_PER_FOOT)),
    ceilingHeight: Number(convertDimension('8', METERS_PER_FOOT)),
  };
  assert.equal(metric.length, 4.572);
  const res = calculateBtu(metric);
  assert.equal(res?.baseBtu, 7000);
  assert.equal(res?.totalBtu, 7000);
  assert.equal(res?.recommendedBtu, 8000);
  assert.equal(convertDimension(String(metric.length), 1 / METERS_PER_FOOT), '15');
  for (const raw of ['', '  ', 'abc', '0', '-3']) {
    assert.equal(convertDimension(raw, METERS_PER_FOOT), raw);
  }
});

test('a 2.44 m ceiling counts as standard height and a taller one is adjusted', () => {
  const metric = { ...DEFAULT_BTU_INPUT, units: 'metric' as const, length: 4.572, width: 6.096 };
  assert.equal(calculateBtu({ ...metric, ceilingHeight: 2.44 })?.heightFactor, 1);
  assert.equal(calculateBtu({ ...metric, ceilingHeight: 2.44 })?.totalBtu, 7000);
  const taller = calculateBtu({ ...metric, ceilingHeight: 2.45 });
  assert.ok(taller && taller.heightFactor > 1 && taller.totalBtu > 7000);
});

test('every locale keeps titles within 60 and descriptions within 155 characters', () => {
  const dir = new URL('../src/apps/ac-btu-calculator/locales/', import.meta.url);
  for (const file of readdirSync(dir).filter((name) => name.endsWith('.json'))) {
    const { title, description } = JSON.parse(readFileSync(new URL(file, dir), 'utf8'));
    assert.ok(
      title.length > 0 && title.length <= 60,
      file + ' title has ' + title.length + ' characters',
    );
    assert.ok(
      description.length > 0 && description.length <= 155,
      file + ' description has ' + description.length + ' characters',
    );
  }
});
