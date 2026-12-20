import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildEconomicsSummary,
  buildLandedCostCsv,
  calculateLandedCost,
  DEFAULT_LANDED_INPUT,
  solveTargetDtcPrice,
  solveTargetWholesalePrice,
  type SensitivityCell,
} from '../src/apps/ecommerce-landed-cost-calculator/landed.ts';

const EPS = 1e-6;

test('default worked example matches exact CFO unit economics', () => {
  const res = calculateLandedCost(DEFAULT_LANDED_INPUT);
  if (!res.ok) assert.fail(res.error);

  const v = res.value;
  assert.ok(Math.abs(v.fobGoodsTotal - 12000) < EPS);
  assert.ok(Math.abs(v.packagingTotal - 800) < EPS);
  assert.ok(Math.abs(v.merchandiseTotal - 12800) < EPS);
  assert.ok(Math.abs(v.dutiableBase - 12800) < EPS);
  assert.ok(Math.abs(v.dutyTotal - 1088) < EPS);
  assert.ok(Math.abs(v.totalShipmentInvestment - 16588) < EPS);

  assert.ok(Math.abs(v.defectUnits - 20) < EPS);
  assert.ok(Math.abs(v.sellableUnits - 980) < EPS);
  assert.ok(Math.abs(v.landedCostPerOrderedUnit - 16.588) < EPS);
  assert.ok(Math.abs(v.landedCostPerSellableUnit - 16588 / 980) < EPS);
  assert.ok(Math.abs(v.defectCostPerSellableUnit - (16588 / 980 - 16.588)) < EPS);

  const layerSum =
    v.layersPerSellableUnit.fobGoods +
    v.layersPerSellableUnit.packaging +
    v.layersPerSellableUnit.freightAndInsurance +
    v.layersPerSellableUnit.duty +
    v.layersPerSellableUnit.brokerageAndInland;
  assert.ok(Math.abs(layerSum - v.landedCostPerSellableUnit) < EPS);

  // DTC retail at $49.00
  const expectedLanded = 16588 / 980;
  const expectedPaymentFee = 49 * 0.029 + 0.3;
  const expectedFees = expectedPaymentFee + 4.5 + 3.0;
  const expectedDtcNet = 49 - expectedLanded - expectedFees - 8.0;
  assert.ok(Math.abs(v.dtc.grossProfitPerUnit - (49 - expectedLanded)) < EPS);
  assert.ok(Math.abs(v.dtc.grossMarginPct - ((49 - expectedLanded) / 49) * 100) < EPS);
  assert.ok(Math.abs(v.dtc.netProfitPerUnit - expectedDtcNet) < EPS);
  assert.ok(Math.abs(v.dtc.netMarginPct - (expectedDtcNet / 49) * 100) < EPS);
  assert.ok(Math.abs(v.dtc.totalBatchNetProfit - expectedDtcNet * 980) < EPS);
  assert.equal(v.dtc.isLoss, false);
  assert.ok(v.dtc.breakEvenUnits !== null && Math.ceil(v.dtc.breakEvenUnits) === 522);

  // Wholesale B2B at $24.50 (50% off retail)
  const expectedWsProfit = 24.5 - expectedLanded;
  assert.ok(Math.abs(v.wholesale.grossPrice - 24.5) < EPS);
  assert.ok(Math.abs(v.wholesale.netProfitPerUnit - expectedWsProfit) < EPS);
  assert.ok(Math.abs(v.wholesale.grossMarginPct - (expectedWsProfit / 24.5) * 100) < EPS);
  assert.ok(Math.abs(v.wholesale.totalBatchNetProfit - 7422) < EPS);
  assert.ok(Math.abs(v.retailDiscountPct - 50) < EPS);
  assert.equal(v.wholesale.isLoss, false);
});

test('CIF duty base adds freight and marine insurance to dutiable value', () => {
  const fobRes = calculateLandedCost({ ...DEFAULT_LANDED_INPUT, dutyBase: 'fob' });
  const cifRes = calculateLandedCost({ ...DEFAULT_LANDED_INPUT, dutyBase: 'cif' });
  if (!fobRes.ok) assert.fail(fobRes.error);
  if (!cifRes.ok) assert.fail(cifRes.error);

  assert.ok(Math.abs(cifRes.value.dutiableBase - 14750) < EPS);
  assert.ok(Math.abs(cifRes.value.dutyTotal - 1253.75) < EPS);
  assert.ok(Math.abs(cifRes.value.dutyTotal - fobRes.value.dutyTotal - 165.75) < EPS);
  assert.ok(
    Math.abs(cifRes.value.totalShipmentInvestment - fobRes.value.totalShipmentInvestment - 165.75) <
      EPS,
  );
});

test('FX multiplier scales supplier FOB and packaging only', () => {
  const res = calculateLandedCost({
    ...DEFAULT_LANDED_INPUT,
    fxRate: 1.1,
    dutyBase: 'fob',
  });
  if (!res.ok) assert.fail(res.error);

  assert.ok(Math.abs(res.value.unitFobConverted - 13.2) < EPS);
  assert.ok(Math.abs(res.value.packagingConverted - 0.88) < EPS);
  assert.ok(Math.abs(res.value.merchandiseTotal - 14080) < EPS);
  assert.ok(Math.abs(res.value.freightTotal - 1800) < EPS);
  assert.ok(Math.abs(res.value.dutyTotal - 14080 * 0.085) < EPS);
});

test('wholesale multiplier mode and broker commission calculate accurately', () => {
  const res = calculateLandedCost({
    ...DEFAULT_LANDED_INPUT,
    wholesaleMode: 'multiplier',
    wholesaleMultiplier: 2,
    brokerCommissionPct: 10,
  });
  if (!res.ok) assert.fail(res.error);

  const landed = res.value.landedCostPerSellableUnit;
  assert.ok(Math.abs(res.value.wholesale.grossPrice - landed * 2) < EPS);
  assert.ok(Math.abs(res.value.wholesale.commissionPerUnit - landed * 0.2) < EPS);
  assert.ok(Math.abs(res.value.wholesale.netProfitPerUnit - landed * 0.8) < EPS);
  assert.ok(Math.abs(res.value.wholesale.netMarginPct - 40) < EPS);
});

test('DTC return rate reserve reduces net revenue while payment fee applies to gross price', () => {
  const res = calculateLandedCost({
    ...DEFAULT_LANDED_INPUT,
    returnRatePct: 10,
  });
  if (!res.ok) assert.fail(res.error);

  const v = res.value;
  assert.ok(Math.abs(v.dtc.returnReservePerUnit - 4.9) < EPS);
  assert.ok(Math.abs(v.dtc.netRevenuePerUnit - 44.1) < EPS);
  const expectedFees = 49 * 0.029 + 0.3 + 4.5 + 3.0;
  assert.ok(Math.abs(v.dtc.channelFeesPerUnit - expectedFees) < EPS);
  const expectedNet = 44.1 - v.landedCostPerSellableUnit - expectedFees - 8.0;
  assert.ok(Math.abs(v.dtc.netProfitPerUnit - expectedNet) < EPS);
});

test('target net margin reverse solver round-trips exactly for DTC and wholesale', () => {
  const baseRes = calculateLandedCost({
    ...DEFAULT_LANDED_INPUT,
    returnRatePct: 5,
    brokerCommissionPct: 8,
    targetNetMarginPct: 25,
  });
  if (!baseRes.ok) assert.fail(baseRes.error);

  const requiredDtc = baseRes.value.targetPricing.requiredDtcPrice;
  const requiredWs = baseRes.value.targetPricing.requiredWholesalePrice;
  assert.ok(requiredDtc !== null);
  assert.ok(requiredWs !== null);

  const verifyRes = calculateLandedCost({
    ...DEFAULT_LANDED_INPUT,
    returnRatePct: 5,
    brokerCommissionPct: 8,
    dtcPrice: requiredDtc,
    wholesaleMode: 'price',
    wholesalePrice: requiredWs,
    targetNetMarginPct: 25,
  });
  if (!verifyRes.ok) assert.fail(verifyRes.error);

  assert.ok(Math.abs(verifyRes.value.dtc.netMarginPct - 25) < EPS);
  assert.ok(Math.abs(verifyRes.value.wholesale.netMarginPct - 25) < EPS);

  // Unreachable cases return null:
  // DTC: (1 - 0.97) * (1 - 0.10) - 0.03 = -0.003 <= 0
  assert.equal(solveTargetDtcPrice(15, 3, 0.3, 4, 2, 5, 10, 97), null);
  assert.equal(solveTargetWholesalePrice(15, 15, 85), null);
  assert.equal(solveTargetWholesalePrice(15, 15, 90), null);
});

test('sensitivity matrix has 9 cells, exact base cell, and clamps duty at 0%', () => {
  const res = calculateLandedCost({
    ...DEFAULT_LANDED_INPUT,
    dutyPct: 3,
  });
  if (!res.ok) assert.fail(res.error);

  const matrix: SensitivityCell[] = res.value.sensitivity;
  assert.equal(matrix.length, 9);

  const baseCell = matrix.find((c) => c.freightDeltaPct === 0 && c.dutyDeltaPts === 0);
  assert.ok(baseCell);
  assert.ok(Math.abs(baseCell.landedCostPerUnit - res.value.landedCostPerSellableUnit) < EPS);
  assert.ok(Math.abs(baseCell.landedCostDelta) < EPS);

  const clampedCells = matrix.filter((c) => c.dutyDeltaPts === -5);
  assert.equal(clampedCells.length, 3);
  for (const cell of clampedCells) {
    assert.equal(cell.effectiveDutyPct, 0);
  }

  const highCell = matrix.find((c) => c.freightDeltaPct === 20 && c.dutyDeltaPts === 5);
  assert.ok(highCell);
  assert.ok(highCell.landedCostPerUnit > baseCell.landedCostPerUnit);
  assert.ok(highCell.dtcGrossMarginPct < baseCell.dtcGrossMarginPct);
});

test('loss scenario sets isLoss flags and returns null break-even when contribution <= 0', () => {
  const res = calculateLandedCost({
    ...DEFAULT_LANDED_INPUT,
    dtcPrice: 12,
    wholesalePrice: 10,
  });
  if (!res.ok) assert.fail(res.error);

  assert.equal(res.value.dtc.isLoss, true);
  assert.equal(res.value.wholesale.isLoss, true);
  assert.equal(res.value.dtc.breakEvenUnits, null);
});

test('strict input validation rejects invalid bounds cleanly', () => {
  assert.deepEqual(calculateLandedCost({ ...DEFAULT_LANDED_INPUT, fxRate: 0 }), {
    ok: false,
    error: 'invalidFxRate',
  });
  assert.deepEqual(calculateLandedCost({ ...DEFAULT_LANDED_INPUT, orderQuantity: 10.5 }), {
    ok: false,
    error: 'invalidQuantity',
  });
  assert.deepEqual(calculateLandedCost({ ...DEFAULT_LANDED_INPUT, defectRatePct: 100 }), {
    ok: false,
    error: 'invalidDefectRate',
  });
  assert.deepEqual(calculateLandedCost({ ...DEFAULT_LANDED_INPUT, dtcPrice: 0 }), {
    ok: false,
    error: 'invalidDtcPrice',
  });
  assert.deepEqual(calculateLandedCost({ ...DEFAULT_LANDED_INPUT, targetNetMarginPct: 100 }), {
    ok: false,
    error: 'invalidTargetMargin',
  });
  assert.deepEqual(calculateLandedCost({ ...DEFAULT_LANDED_INPUT, dutyPct: Number.NaN }), {
    ok: false,
    error: 'invalidDutyPct',
  });
  assert.deepEqual(calculateLandedCost({ ...DEFAULT_LANDED_INPUT, brokerCommissionPct: 100 }), {
    ok: false,
    error: 'invalidBrokerCommission',
  });
});

test('economics summary and RFC-4180 CSV export format properly and handle VND', () => {
  const res = calculateLandedCost(DEFAULT_LANDED_INPUT);
  if (!res.ok) assert.fail(res.error);

  const summary = buildEconomicsSummary(res.value, {
    summaryTitle: 'Unit Economics Report',
  });
  assert.ok(summary.includes('Unit Economics Report'));
  assert.ok(summary.includes('$16588.00'));
  assert.ok(summary.includes('$16.93'));
  assert.ok(summary.includes('$14555.42'));
  assert.ok(summary.includes('$7422.00'));

  const csv = buildLandedCostCsv(res.value, {
    csvSectionShipment: 'Shipment, "Batch 1"',
  });
  assert.ok(csv.includes('\r\n'));
  assert.ok(csv.startsWith('"Shipment, ""Batch 1""",'));
  assert.ok(csv.includes('16588.00,16.93'));
  assert.ok(csv.includes('14555.42,7422.00'));

  const vndRes = calculateLandedCost({
    ...DEFAULT_LANDED_INPUT,
    currency: '₫',
    fxRate: 25000,
    freightTotal: 45_000_000,
    insuranceTotal: 3_750_000,
    brokerageTotal: 8_750_000,
    inlandFreightTotal: 10_000_000,
    dtcPrice: 1_200_000,
    paymentFeeFixed: 5_000,
    fulfillmentPerUnit: 50_000,
    shippingSubsidyPerUnit: 30_000,
    cacPerOrder: 150_000,
    wholesalePrice: 600_000,
  });
  if (!vndRes.ok) assert.fail(vndRes.error);
  const vndSummary = buildEconomicsSummary(vndRes.value, {});
  assert.ok(vndSummary.includes('₫'));
  assert.ok(!vndSummary.includes('.00₫'));
});
