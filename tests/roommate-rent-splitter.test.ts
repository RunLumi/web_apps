import assert from 'node:assert/strict';
import test from 'node:test';
import {
  allocateMinorUnits,
  buildAgreementSummary,
  buildBreakdownCsv,
  calculateRentSplit,
  convertAreaValue,
  CURRENCY_CODES,
  CURRENCY_DECIMALS,
  DEFAULT_INPUT,
  emptyAmenities,
  getPresetInput,
  PRESET_IDS,
  type RentSplitInput,
} from '../src/apps/roommate-rent-splitter/split.ts';

test('default city3bed preset matches documented worked example exactly', () => {
  const res = calculateRentSplit(DEFAULT_INPUT);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  const { data } = res;
  assert.equal(data.totalRent, 3600);
  assert.equal(data.commonArea, 480);
  assert.equal(data.totalBedroomArea, 500);
  assert.equal(data.totalHomeArea, 980);
  assert.equal(data.totalOccupants, 3);
  assert.equal(data.commonPoolAmount, 1763.27);
  assert.equal(data.privatePoolAmount, 1836.73);
  assert.equal(data.totalUtilities, 280);
  assert.equal(data.totalAllIn, 3880);

  const [master, mid, small] = data.rooms;

  assert.equal(master.amenityMultiplier, 1.29);
  assert.equal(Number(master.adjustedScore.toFixed(1)), 283.8);
  assert.equal(master.hybridCommon, 587.76);
  assert.equal(master.hybridPrivate, 927.19);
  assert.equal(master.hybridTotal, 1514.95);
  assert.equal(master.hybridDiffVsEqual, 314.95);
  assert.equal(master.pureTotal, 1817.29);
  assert.equal(master.equalTotal, 1200);
  assert.equal(master.utilitiesShare, 93.34);
  assert.equal(master.hybridAllIn, 1608.29);

  assert.equal(mid.amenityMultiplier, 1.05);
  assert.equal(Number(mid.adjustedScore.toFixed(1)), 168.0);
  assert.equal(mid.hybridCommon, 587.76);
  assert.equal(mid.hybridPrivate, 548.86);
  assert.equal(mid.hybridTotal, 1136.62);
  assert.equal(mid.hybridDiffVsEqual, -63.38);
  assert.equal(mid.pureTotal, 1075.77);
  assert.equal(mid.equalTotal, 1200);
  assert.equal(mid.utilitiesShare, 93.33);
  assert.equal(mid.hybridAllIn, 1229.95);

  assert.equal(small.amenityMultiplier, 0.92);
  assert.equal(Number(small.adjustedScore.toFixed(1)), 110.4);
  assert.equal(small.hybridCommon, 587.75);
  assert.equal(small.hybridPrivate, 360.68);
  assert.equal(small.hybridTotal, 948.43);
  assert.equal(small.hybridDiffVsEqual, -251.57);
  assert.equal(small.pureTotal, 706.94);
  assert.equal(small.equalTotal, 1200);
  assert.equal(small.utilitiesShare, 93.33);
  assert.equal(small.hybridAllIn, 1041.76);

  assert.equal(data.sumHybridCheck, 3600);
  assert.equal(data.sumPureCheck, 3600);
  assert.equal(data.sumEqualCheck, 3600);
  assert.equal(data.sumUtilitiesCheck, 280);
  assert.equal(data.sumAllInCheck, 3880);
});

test('exact sum invariant holds across all presets and all 6 currencies', () => {
  for (const presetId of PRESET_IDS) {
    for (const currency of CURRENCY_CODES) {
      const decimals = CURRENCY_DECIMALS[currency];
      const factor = Math.pow(10, decimals);
      const base = getPresetInput(presetId);
      const totalRent = currency === 'VND' ? 25_000_003 : 3701.13;
      const utilities =
        currency === 'VND'
          ? { electric: 850_001, water: 190_000, gas: 120_000, wifi: 280_000, trash: 50_000 }
          : { electric: 111.11, water: 33.33, gas: 22.22, wifi: 59.99, trash: 14.07 };

      const res = calculateRentSplit({ ...base, currency, totalRent, utilities });
      assert.equal(res.ok, true, `${presetId}/${currency} should succeed`);
      if (!res.ok) continue;

      const sumMinor = (vals: number[]) =>
        vals.reduce((acc, v) => acc + Math.round(v * factor), 0);

      const expectedRentMinor = Math.round(totalRent * factor);
      const expectedUtilMinor = Object.values(utilities).reduce(
        (acc, v) => acc + Math.round(v * factor),
        0,
      );

      assert.equal(
        sumMinor(res.data.rooms.map((r) => r.hybridTotal)),
        expectedRentMinor,
        `hybrid sum exact for ${presetId}/${currency}`,
      );
      assert.equal(
        sumMinor(res.data.rooms.map((r) => r.hybridCommon)) +
          sumMinor(res.data.rooms.map((r) => r.hybridPrivate)),
        expectedRentMinor,
        `common + private exact for ${presetId}/${currency}`,
      );
      assert.equal(
        sumMinor(res.data.rooms.map((r) => r.pureTotal)),
        expectedRentMinor,
        `pure sum exact for ${presetId}/${currency}`,
      );
      assert.equal(
        sumMinor(res.data.rooms.map((r) => r.equalTotal)),
        expectedRentMinor,
        `equal sum exact for ${presetId}/${currency}`,
      );
      assert.equal(
        sumMinor(res.data.rooms.map((r) => r.utilitiesShare)),
        expectedUtilMinor,
        `utilities sum exact for ${presetId}/${currency}`,
      );
      assert.equal(
        sumMinor(res.data.rooms.map((r) => r.hybridAllIn)),
        expectedRentMinor + expectedUtilMinor,
        `all-in sum exact for ${presetId}/${currency}`,
      );
      assert.equal(
        sumMinor(res.data.rooms.map((r) => r.hybridDiffVsEqual)),
        0,
        `diff vs equal sums to zero for ${presetId}/${currency}`,
      );
    }
  }
});

test('allocateMinorUnits handles odd remainders, zero totals, and zero weights', () => {
  assert.deepEqual(allocateMinorUnits(100, [1, 1, 1]), [34, 33, 33]);
  assert.deepEqual(allocateMinorUnits(10000001, [1, 1, 1]), [3333334, 3333334, 3333333]);
  assert.deepEqual(allocateMinorUnits(0, [2, 3, 5]), [0, 0, 0]);
  assert.deepEqual(allocateMinorUnits(100, [0, 0]), [50, 50]);
  assert.deepEqual(allocateMinorUnits(10, []), []);
});

test('couple occupancy splits common space and utilities strictly per person and honors surcharge', () => {
  const zeroSurcharge = calculateRentSplit({
    ...getPresetInput('house4bedCouple'),
    coupleSurchargePct: 0,
  });
  const twentySurcharge = calculateRentSplit({
    ...getPresetInput('house4bedCouple'),
    coupleSurchargePct: 20,
  });
  assert.equal(zeroSurcharge.ok, true);
  assert.equal(twentySurcharge.ok, true);
  if (!zeroSurcharge.ok || !twentySurcharge.ok) return;

  // Common pool is split across 5 occupants: couple room (2) pays twice a single room (1).
  const [couple0, single0] = zeroSurcharge.data.rooms;
  assert.ok(Math.abs(couple0.hybridCommon - single0.hybridCommon * 2) <= 0.02);
  assert.ok(Math.abs(couple0.utilitiesShare - single0.utilitiesShare * 2) <= 0.02);

  // Increasing couple surcharge increases couple's private share and lowers singles' private shares.
  const [couple20, single20] = twentySurcharge.data.rooms;
  assert.ok(couple20.hybridPrivate > couple0.hybridPrivate);
  assert.ok(single20.hybridPrivate < single0.hybridPrivate);
  assert.equal(twentySurcharge.data.sumHybridCheck, 4400);
});

test('manual common pool at 0% matches Pure Area + Amenities method strictly', () => {
  const res = calculateRentSplit({
    ...DEFAULT_INPUT,
    useAutoCommonShare: false,
    manualCommonPct: 0,
  });
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(res.data.commonPoolAmount, 0);
  assert.equal(res.data.privatePoolAmount, res.data.totalRent);
  for (const room of res.data.rooms) {
    assert.equal(room.hybridCommon, 0);
    assert.equal(room.hybridTotal, room.pureTotal);
  }
});

test('extreme negative amenity penalty is floored at 0.25x multiplier', () => {
  const input: RentSplitInput = {
    totalRent: 2000,
    commonArea: 200,
    useAutoCommonShare: true,
    manualCommonPct: 40,
    coupleSurchargePct: 0,
    areaUnit: 'sqm',
    currency: 'EUR',
    includeUtilities: false,
    utilities: { electric: 0, water: 0, gas: 0, wifi: 0, trash: 0 },
    rooms: [
      {
        id: 'a',
        name: 'Tiny',
        area: 12,
        occupants: 1,
        amenities: { ...emptyAmenities(), streetNoise: true },
        customAdjustmentPct: -40,
      },
      {
        id: 'b',
        name: 'Big',
        area: 18,
        occupants: 1,
        amenities: emptyAmenities(),
        customAdjustmentPct: 0,
      },
    ],
  };
  const res = calculateRentSplit(input);
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.equal(res.data.rooms[0].amenityMultiplier, 0.52);

  const clampedInput: RentSplitInput = {
    ...input,
    rooms: [
      {
        ...input.rooms[0],
        amenities: { ...emptyAmenities(), streetNoise: true },
        customAdjustmentPct: -90,
      },
      input.rooms[1],
    ],
  };
  assert.equal(calculateRentSplit(clampedInput).ok, false);
});

test('unit conversion converts sqft to sqm and back accurately', () => {
  const sqm = convertAreaValue(220, 'sqft', 'sqm');
  assert.equal(sqm, 20.4);
  const back = convertAreaValue(sqm, 'sqm', 'sqft');
  assert.ok(Math.abs(back - 220) <= 1);
  assert.equal(convertAreaValue(15, 'sqm', 'sqm'), 15);
});

test('CSV and agreement summary exports escape quotes and include reconciled totals', () => {
  const input: RentSplitInput = {
    ...DEFAULT_INPUT,
    rooms: [
      { ...DEFAULT_INPUT.rooms[0], name: 'Alex, "Master"' },
      DEFAULT_INPUT.rooms[1],
      DEFAULT_INPUT.rooms[2],
    ],
  };
  const res = calculateRentSplit(input);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  const csv = buildBreakdownCsv(res.data, {
    room: 'Room',
    area: 'Area',
    occupants: 'Occ',
    multiplier: 'Mult',
    hybridCommon: 'Common',
    hybridPrivate: 'Private',
    hybridRent: 'Hybrid',
    hybridPerPerson: 'Per person',
    pureRent: 'Pure',
    equalRent: 'Equal',
    diffVsEqual: 'Diff',
    utilities: 'Utilities',
    allIn: 'All-in',
    totalRow: 'Total',
  });
  assert.ok(csv.includes('"Alex, ""Master"""'));
  assert.ok(csv.includes('3600.00'));
  assert.ok(csv.includes('3880.00'));

  const summary = buildAgreementSummary(
    res.data,
    {
      heading: 'Agreement',
      rentLine: 'Rent',
      commonPoolLine: 'Common',
      privatePoolLine: 'Private',
      utilitiesLine: 'Utilities',
      methodLine: 'Hybrid',
      roomHeader: 'Room',
      perPerson: 'per person',
      rentOnly: 'Rent',
      utilitiesLabel: 'Util',
      allIn: 'All-in',
      vsEqual: 'vs equal',
      totalCheck: 'Check',
    },
    (v) => `$${v.toFixed(2)}`,
    'sq ft',
  );
  assert.ok(summary.includes('Agreement'));
  assert.ok(summary.includes('$1514.95'));
  assert.ok(summary.includes('$3880.00'));
});

test('validation rejects invalid numbers and out-of-range inputs', () => {
  assert.deepEqual(
    calculateRentSplit({ ...DEFAULT_INPUT, totalRent: Number.NaN }),
    { ok: false, error: 'invalidNumber' },
  );
  assert.deepEqual(
    calculateRentSplit({ ...DEFAULT_INPUT, totalRent: 0 }),
    { ok: false, error: 'rentRange' },
  );
  assert.deepEqual(
    calculateRentSplit({ ...DEFAULT_INPUT, commonArea: -1 }),
    { ok: false, error: 'commonAreaRange' },
  );
  assert.deepEqual(
    calculateRentSplit({ ...DEFAULT_INPUT, manualCommonPct: 85 }),
    { ok: false, error: 'manualCommonPctRange' },
  );
  assert.deepEqual(
    calculateRentSplit({ ...DEFAULT_INPUT, coupleSurchargePct: 60 }),
    { ok: false, error: 'coupleSurchargeRange' },
  );
  assert.deepEqual(
    calculateRentSplit({ ...DEFAULT_INPUT, rooms: [DEFAULT_INPUT.rooms[0]] }),
    { ok: false, error: 'roomCountRange' },
  );
  assert.deepEqual(
    calculateRentSplit({
      ...DEFAULT_INPUT,
      rooms: [{ ...DEFAULT_INPUT.rooms[0], area: 0 }, DEFAULT_INPUT.rooms[1]],
    }),
    { ok: false, error: 'roomAreaRange' },
  );
  assert.deepEqual(
    calculateRentSplit({
      ...DEFAULT_INPUT,
      rooms: [{ ...DEFAULT_INPUT.rooms[0], occupants: 3 }, DEFAULT_INPUT.rooms[1]],
    }),
    { ok: false, error: 'occupantsRange' },
  );
  assert.deepEqual(
    calculateRentSplit({
      ...DEFAULT_INPUT,
      rooms: [{ ...DEFAULT_INPUT.rooms[0], customAdjustmentPct: 45 }, DEFAULT_INPUT.rooms[1]],
    }),
    { ok: false, error: 'customAdjustmentRange' },
  );
  assert.deepEqual(
    calculateRentSplit({
      ...DEFAULT_INPUT,
      includeUtilities: true,
      utilities: { ...DEFAULT_INPUT.utilities, wifi: -5 },
    }),
    { ok: false, error: 'utilityRange' },
  );
});
