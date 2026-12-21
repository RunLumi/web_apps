import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  allocateLargestRemainder,
  buildBillCsv,
  buildPaymentSummaryText,
  calculateBill,
  createPresetInput,
  fromMinorUnits,
  type BillInput,
} from '../src/apps/restaurant-bill-tip-splitter/bill.ts';

describe('allocateLargestRemainder', () => {
  it('splits 10000 cents 3 ways with exact sum and deterministic tie-break', () => {
    const shares = allocateLargestRemainder(10000, [1, 1, 1]);
    assert.deepEqual(shares, [3334, 3333, 3333]);
    assert.equal(shares.reduce((a, b) => a + b, 0), 10000);
  });

  it('breaks identical fractional remainders by larger weight, then lower index', () => {
    // 1700 across [5400, 3900, 5200, 5500] (sum = 20000)
    // Exact: 459.0, 331.5, 442.0, 467.5 -> tie between index 1 (w=3900) and index 3 (w=5500)
    const shares = allocateLargestRemainder(1700, [5400, 3900, 5200, 5500]);
    assert.deepEqual(shares, [459, 331, 442, 468]);
    assert.equal(shares.reduce((a, b) => a + b, 0), 1700);
  });

  it('handles zero total, negative total, empty weights, and all-zero weights', () => {
    assert.deepEqual(allocateLargestRemainder(0, [1, 2, 3]), [0, 0, 0]);
    assert.deepEqual(allocateLargestRemainder(-100, [1, 1, 1]), [-34, -33, -33]);
    assert.deepEqual(allocateLargestRemainder(100, []), []);
    assert.deepEqual(allocateLargestRemainder(100, [0, 0, 0]), [34, 33, 33]);
  });

  it('stays exact for very large VND amounts without floating-point overflow', () => {
    const total = 98_765_432;
    const weights = [12_345_678, 23_456_789, 34_567_890, 11_111_111];
    const shares = allocateLargestRemainder(total, weights);
    assert.equal(shares.reduce((a, b) => a + b, 0), total);
  });
});

describe('worked example: Friday Group Dinner (Itemized)', () => {
  it('matches every exact penny documented in en.json and vi.json', () => {
    const result = calculateBill(createPresetInput('fridayDinner'));
    assert.equal(result.ok, true);
    if (!result.ok) return;

    const { data } = result;
    assert.equal(data.grossSubtotalMinor, 20000);
    assert.equal(data.discountMinor, 0);
    assert.equal(data.netSubtotalMinor, 20000);
    assert.equal(data.serviceMinor, 0);
    assert.equal(data.taxMinor, 1700);
    assert.equal(data.tipMinor, 4000);
    assert.equal(data.roundingTotalMinor, 0);
    assert.equal(data.grandTotalMinor, 25700);
    assert.equal(data.reconciledDiffMinor, 0);

    const byName = Object.fromEntries(data.people.map((p) => [p.name, p]));
    assert.equal(byName.Alex.grossSubtotalMinor, 5400);
    assert.equal(byName.Alex.taxMinor, 459);
    assert.equal(byName.Alex.tipMinor, 1080);
    assert.equal(byName.Alex.totalMinor, 6939);

    assert.equal(byName.Maya.grossSubtotalMinor, 3900);
    assert.equal(byName.Maya.taxMinor, 331);
    assert.equal(byName.Maya.tipMinor, 780);
    assert.equal(byName.Maya.totalMinor, 5011);

    assert.equal(byName.Sam.grossSubtotalMinor, 5200);
    assert.equal(byName.Sam.taxMinor, 442);
    assert.equal(byName.Sam.tipMinor, 1040);
    assert.equal(byName.Sam.totalMinor, 6682);

    assert.equal(byName.Linh.grossSubtotalMinor, 5500);
    assert.equal(byName.Linh.taxMinor, 468);
    assert.equal(byName.Linh.tipMinor, 1100);
    assert.equal(byName.Linh.totalMinor, 7068);

    const sumPeople = data.people.reduce((acc, p) => acc + p.totalMinor, 0);
    assert.equal(sumPeople, 25700);
  });
});

describe('presets, modes, and features', () => {
  it('calculates Coffee & Brunch (Equal) preset with exact reconciliation', () => {
    const result = calculateBill(createPresetInput('coffeeBrunch'));
    assert.equal(result.ok, true);
    if (!result.ok) return;

    const { data } = result;
    assert.equal(data.mode, 'equal');
    assert.equal(data.grossSubtotalMinor, 8450);
    assert.equal(data.taxMinor, Math.round(8450 * 0.0825)); // 697
    assert.equal(data.tipMinor, Math.round(8450 * 0.18)); // 1521
    assert.equal(data.grandTotalMinor, 8450 + 697 + 1521); // 10668
    assert.equal(data.people.length, 3);
    assert.deepEqual(
      data.people.map((p) => p.totalMinor),
      [3556, 3556, 3556],
    );
    assert.equal(data.people.reduce((acc, p) => acc + p.totalMinor, 0), data.grandTotalMinor);
    assert.equal(data.reconciledDiffMinor, 0);
  });

  it('calculates Birthday Tasting Menu (Auto-Grat + discount + extra tip)', () => {
    const result = calculateBill(createPresetInput('birthdayTasting'));
    assert.equal(result.ok, true);
    if (!result.ok) return;

    const { data } = result;
    assert.equal(data.grossSubtotalMinor, 40000);
    assert.equal(data.discountMinor, 2500);
    assert.equal(data.netSubtotalMinor, 37500);
    assert.equal(data.serviceMinor, 6750); // 18% of 37500
    assert.equal(data.taxMinor, Math.round(37500 * 0.08875)); // 3328
    assert.equal(data.tipBaseMinor, 37500); // pre-tax, does NOT include service fee
    assert.equal(data.tipMinor, 1875); // 5% of 37500
    assert.equal(data.grandTotalMinor, 37500 + 6750 + 3328 + 1875);
    assert.equal(data.reconciledDiffMinor, 0);
    assert.equal(data.people.reduce((acc, p) => acc + p.taxMinor, 0), data.taxMinor);
    assert.equal(data.people.reduce((acc, p) => acc + p.tipMinor, 0), data.tipMinor);
    assert.equal(data.people.reduce((acc, p) => acc + p.serviceMinor, 0), data.serviceMinor);
    assert.equal(data.people.reduce((acc, p) => acc + p.discountMinor, 0), data.discountMinor);
    assert.equal(data.people.reduce((acc, p) => acc + p.totalMinor, 0), data.grandTotalMinor);
  });

  it('differentiates pre-tax vs post-tax tipping and ignores service fee in tip base', () => {
    const base: BillInput = {
      mode: 'equal',
      currency: 'USD',
      subtotal: 100,
      equalDinersCount: 2,
      diners: [],
      items: [],
      taxPct: 10,
      servicePct: 15,
      discountType: 'amount',
      discountValue: 0,
      tipPct: 20,
      tipBasis: 'preTax',
      roundingMode: 'none',
    };
    const pre = calculateBill(base);
    const post = calculateBill({ ...base, tipBasis: 'postTax' });
    assert.equal(pre.ok && post.ok, true);
    if (!pre.ok || !post.ok) return;

    assert.equal(pre.data.tipMinor, 2000); // 20% of $100
    assert.equal(post.data.tipMinor, 2200); // 20% of ($100 + $10 tax)
    assert.equal(post.data.serviceMinor, 1500);
    assert.equal(post.data.grandTotalMinor, 10000 + 1000 + 1500 + 2200);
  });

  it('supports percentage discount including 100% free bill edge case', () => {
    const input = createPresetInput('fridayDinner');
    const half = calculateBill({ ...input, discountType: 'percent', discountValue: 50 });
    assert.equal(half.ok, true);
    if (half.ok) {
      assert.equal(half.data.discountMinor, 10000);
      assert.equal(half.data.netSubtotalMinor, 10000);
      assert.equal(half.data.reconciledDiffMinor, 0);
    }

    const free = calculateBill({ ...input, discountType: 'percent', discountValue: 100 });
    assert.equal(free.ok, true);
    if (free.ok) {
      assert.equal(free.data.netSubtotalMinor, 0);
      assert.equal(free.data.taxMinor, 0);
      assert.equal(free.data.tipMinor, 0);
      assert.equal(free.data.grandTotalMinor, 0);
      assert.equal(free.data.effectiveTipPctOfNet, 0);
      assert.equal(free.data.reconciledDiffMinor, 0);
    }
  });

  it('applies per-person rounding modes cleanly and tracks rounding adjustment', () => {
    const input = createPresetInput('fridayDinner');
    const rSmall = calculateBill({ ...input, roundingMode: 'small' });
    const rLarge = calculateBill({ ...input, roundingMode: 'large' });
    assert.equal(rSmall.ok && rLarge.ok, true);
    if (!rSmall.ok || !rLarge.ok) return;

    // 6939 -> 7000 (+61), 5011 -> 5100 (+89), 6682 -> 6700 (+18), 7068 -> 7100 (+32)
    assert.equal(rSmall.data.roundingTotalMinor, 61 + 89 + 18 + 32);
    assert.equal(rSmall.data.grandTotalMinor, 25900);
    assert.equal(rSmall.data.reconciledDiffMinor, 0);
    for (const p of rSmall.data.people) {
      assert.equal(p.totalMinor % 100, 0);
    }

    // 6939 -> 7000, 5011 -> 5500, 6682 -> 7000, 7068 -> 7500
    assert.equal(rLarge.data.grandTotalMinor, 27000);
    assert.equal(rLarge.data.reconciledDiffMinor, 0);
    for (const p of rLarge.data.people) {
      assert.equal(p.totalMinor % 500, 0);
    }
  });

  it('handles zero-decimal currencies (VND and JPY) with exact whole-unit math', () => {
    const vnd = calculateBill({
      mode: 'equal',
      currency: 'VND',
      subtotal: 1_250_000,
      equalDinersCount: 3,
      diners: [],
      items: [],
      taxPct: 8,
      servicePct: 5,
      discountType: 'amount',
      discountValue: 50_000,
      tipPct: 0,
      tipBasis: 'preTax',
      roundingMode: 'small',
    });
    assert.equal(vnd.ok, true);
    if (vnd.ok) {
      assert.equal(vnd.data.decimals, 0);
      assert.equal(vnd.data.netSubtotalMinor, 1_200_000);
      assert.equal(vnd.data.taxMinor, 96_000);
      assert.equal(vnd.data.serviceMinor, 60_000);
      assert.equal(vnd.data.baseGrandTotalMinor, 1_356_000);
      assert.equal(vnd.data.reconciledDiffMinor, 0);
      for (const p of vnd.data.people) {
        assert.equal(p.totalMinor % 1_000, 0);
      }
    }

    const jpy = calculateBill({
      mode: 'equal',
      currency: 'JPY',
      subtotal: 10_000,
      equalDinersCount: 3,
      diners: [],
      items: [],
      taxPct: 10,
      servicePct: 0,
      discountType: 'amount',
      discountValue: 0,
      tipPct: 0,
      tipBasis: 'preTax',
      roundingMode: 'none',
    });
    assert.equal(jpy.ok, true);
    if (jpy.ok) {
      assert.equal(jpy.data.decimals, 0);
      assert.equal(jpy.data.grandTotalMinor, 11_000);
      assert.deepEqual(
        jpy.data.people.map((p) => p.totalMinor),
        [3667, 3667, 3666],
      );
      assert.equal(jpy.data.reconciledDiffMinor, 0);
    }
  });

  it('handles equal split boundaries (1 diner and 20 diners) and itemized diner with zero dishes', () => {
    const solo = calculateBill({
      ...createPresetInput('coffeeBrunch'),
      equalDinersCount: 1,
    });
    assert.equal(solo.ok, true);
    if (solo.ok) {
      assert.equal(solo.data.people.length, 1);
      assert.equal(solo.data.people[0].totalMinor, solo.data.grandTotalMinor);
    }

    const party = calculateBill({
      ...createPresetInput('coffeeBrunch'),
      subtotal: 999.99,
      equalDinersCount: 20,
    });
    assert.equal(party.ok, true);
    if (party.ok) {
      assert.equal(party.data.people.length, 20);
      assert.equal(party.data.reconciledDiffMinor, 0);
    }

    const withGuest = calculateBill({
      mode: 'itemized',
      currency: 'USD',
      subtotal: 50,
      equalDinersCount: 3,
      diners: [
        { id: 'a', name: 'A' },
        { id: 'b', name: 'B' },
        { id: 'c', name: 'C' },
      ],
      items: [{ id: 'i1', name: 'Steak', price: 50, dinerIds: ['a', 'b'] }],
      taxPct: 10,
      servicePct: 0,
      discountType: 'amount',
      discountValue: 0,
      tipPct: 20,
      tipBasis: 'preTax',
      roundingMode: 'none',
    });
    assert.equal(withGuest.ok, true);
    if (withGuest.ok) {
      assert.equal(withGuest.data.people[2].totalMinor, 0);
      assert.equal(withGuest.data.reconciledDiffMinor, 0);
    }
  });

  it('builds clean payment summary text and RFC-4180 escaped CSV', () => {
    const res = calculateBill({
      ...createPresetInput('fridayDinner'),
      items: [
        { id: 'i1', name: 'Chef "Special", Pizza', price: 40, dinerIds: ['d1', 'd2'] },
      ],
    });
    assert.equal(res.ok, true);
    if (!res.ok) return;

    const fmt = (minor: number) => `$${fromMinorUnits(minor, res.data.decimals).toFixed(2)}`;
    const summary = buildPaymentSummaryText(res.data, fmt, {
      owesTemplate: (name, amount) => `${name} owes ${amount}`,
      totalLabel: 'Total',
      tipLabel: 'Tip',
      taxLabel: 'Tax',
      serviceLabel: 'Service',
      discountLabel: 'Discount',
      roundingLabel: 'Rounding',
    });
    assert.ok(summary.includes('Alex owes $25.70'));
    assert.ok(summary.includes('Maya owes $25.70'));
    assert.ok(summary.includes('Total: $51.40'));

    const csv = buildBillCsv(res.data, {
      person: 'Diner',
      subtotal: 'Subtotal',
      discount: 'Discount',
      netSubtotal: 'Net subtotal',
      service: 'Service',
      tax: 'Tax',
      tip: 'Tip',
      rounding: 'Rounding',
      total: 'Total',
      items: 'Items',
      grandTotalRow: 'Grand total',
    });
    assert.ok(csv.includes('"Chef ""Special"", Pizza (20.00)"'));
    assert.ok(csv.endsWith('Grand total,40.00,0.00,40.00,0.00,3.40,8.00,0.00,51.40,'));
  });
});

describe('validation and error paths', () => {
  const baseEqual = createPresetInput('coffeeBrunch');
  const baseItemized = createPresetInput('fridayDinner');

  it('rejects non-finite numbers and out-of-range rates', () => {
    assert.deepEqual(calculateBill({ ...baseEqual, taxPct: Number.NaN }), {
      ok: false,
      error: 'invalidNumber',
    });
    assert.deepEqual(calculateBill({ ...baseEqual, taxPct: 41 }), {
      ok: false,
      error: 'invalidTaxPct',
    });
    assert.deepEqual(calculateBill({ ...baseEqual, servicePct: -1 }), {
      ok: false,
      error: 'invalidServicePct',
    });
    assert.deepEqual(calculateBill({ ...baseEqual, tipPct: 101 }), {
      ok: false,
      error: 'invalidTipPct',
    });
  });

  it('rejects invalid equal-mode inputs and excessive discounts', () => {
    assert.deepEqual(calculateBill({ ...baseEqual, subtotal: 0 }), {
      ok: false,
      error: 'invalidSubtotal',
    });
    assert.deepEqual(calculateBill({ ...baseEqual, equalDinersCount: 0 }), {
      ok: false,
      error: 'invalidDinersCount',
    });
    assert.deepEqual(calculateBill({ ...baseEqual, equalDinersCount: 2.5 }), {
      ok: false,
      error: 'invalidDinersCount',
    });
    assert.deepEqual(calculateBill({ ...baseEqual, equalDinersCount: 21 }), {
      ok: false,
      error: 'invalidDinersCount',
    });
    assert.deepEqual(
      calculateBill({ ...baseEqual, discountType: 'percent', discountValue: 105 }),
      { ok: false, error: 'invalidDiscount' },
    );
    assert.deepEqual(
      calculateBill({ ...baseEqual, discountType: 'amount', discountValue: 100 }),
      { ok: false, error: 'discountExceedsSubtotal' },
    );
  });

  it('rejects invalid itemized-mode diners and dishes', () => {
    assert.deepEqual(
      calculateBill({ ...baseItemized, diners: [{ id: 'd1', name: 'Solo' }] }),
      { ok: false, error: 'tooFewDiners' },
    );
    assert.deepEqual(
      calculateBill({
        ...baseItemized,
        diners: Array.from({ length: 13 }, (_, i) => ({ id: `d${i}`, name: `P${i}` })),
      }),
      { ok: false, error: 'tooManyDiners' },
    );
    assert.deepEqual(
      calculateBill({
        ...baseItemized,
        diners: [
          { id: 'd1', name: '   ' },
          { id: 'd2', name: 'Maya' },
        ],
      }),
      { ok: false, error: 'invalidDinerName' },
    );
    assert.deepEqual(calculateBill({ ...baseItemized, items: [] }), {
      ok: false,
      error: 'emptyItems',
    });
    assert.deepEqual(
      calculateBill({
        ...baseItemized,
        items: Array.from({ length: 41 }, (_, i) => ({
          id: `i${i}`,
          name: `Dish ${i}`,
          price: 10,
          dinerIds: ['d1'],
        })),
      }),
      { ok: false, error: 'tooManyItems' },
    );
    assert.deepEqual(
      calculateBill({
        ...baseItemized,
        items: [{ id: 'i1', name: ' ', price: 10, dinerIds: ['d1'] }],
      }),
      { ok: false, error: 'invalidItemName' },
    );
    assert.deepEqual(
      calculateBill({
        ...baseItemized,
        items: [{ id: 'i1', name: 'Soup', price: 0, dinerIds: ['d1'] }],
      }),
      { ok: false, error: 'invalidItemPrice', itemName: 'Soup' },
    );
    assert.deepEqual(
      calculateBill({
        ...baseItemized,
        items: [{ id: 'i1', name: 'Bread', price: 8, dinerIds: [] }],
      }),
      { ok: false, error: 'unassignedItem', itemName: 'Bread' },
    );
  });
});
