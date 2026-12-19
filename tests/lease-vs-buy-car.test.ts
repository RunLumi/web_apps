import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  aprToMoneyFactor,
  buildComparisonCsv,
  calculateLeaseVsBuy,
  computeMonthlyLoanPayment,
  computeRemainingLoanBalance,
  DEFAULT_INPUT,
  moneyFactorToApr,
  type CsvLabels,
  type LeaseBuyInput,
} from '../src/apps/lease-vs-buy-car/auto.ts';

const CSV_LABELS: CsvLabels = {
  metric: 'Line item',
  buy: 'Buy (loan)',
  lease: 'Lease',
  horizonMonths: 'Analysis horizon (months)',
  vehiclePrice: 'Vehicle price',
  salesTaxPct: 'Sales tax rate (%)',
  downPayment: 'Down payment',
  taxes: 'Sales tax',
  fees: 'Acquisition & disposition fees',
  effectiveAprPct: 'Effective APR',
  moneyFactor: 'Money factor',
  monthlyPayment: 'Monthly payment',
  totalPaymentsInTerm: 'Total monthly payments in horizon',
  totalInterestOrRent: 'Interest / rent charge in horizon',
  remainingLoanBalance: 'Remaining loan balance',
  resaleOrResidualValue: 'Resale / residual value',
  endEquity: 'Remaining equity at end',
  excessMiles: 'Excess mileage driven',
  excessMileageCost: 'Excess mileage penalty',
  netTotalCost: 'Net total cost',
  monthlyNetCost: 'Net cost per month',
  winnerLabel: 'Winner',
  netSavingsLabel: 'Net savings',
  winnerBuy: 'Buy',
  winnerLease: 'Lease',
  winnerTie: 'Tie',
  notApplicable: 'N/A',
};

function assertClose(actual: number, expected: number, tolerance = 0.01): void {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `Expected ${actual} to be within ${tolerance} of ${expected}`,
  );
}

describe('lease-vs-buy-car auto logic', () => {
  it('matches the verified worked example exactly', () => {
    const res = calculateLeaseVsBuy(DEFAULT_INPUT);
    assert.equal(res.ok, true);
    if (!res.ok) return;

    const { buy, lease, winner, netSavings } = res.data;

    // Buy (financed sales tax)
    assertClose(buy.salesTax, 2450.0, 0.001);
    assertClose(buy.loanPrincipal, 34450.0, 0.001);
    assertClose(buy.monthlyPayment, 666.02, 0.01);
    assertClose(buy.totalPaymentsInHorizon, 23976.54, 0.01);
    assertClose(buy.remainingLoanBalance, 15027.21, 0.01);
    assertClose(buy.interestPaidInHorizon, 4553.75, 0.01);
    assertClose(buy.endEquity, 4972.79, 0.01);
    assertClose(buy.netTotalCost, 22003.75, 0.01);
    // Double-counting check: net cost = depreciation + tax + interest
    assertClose(buy.netTotalCost, buy.depreciation + buy.salesTax + buy.interestPaidInHorizon, 0.001);

    // Lease
    assertClose(lease.moneyFactor, 0.0025, 0.000001);
    assertClose(lease.equivalentAprPct, 6.0, 0.001);
    assertClose(lease.residualValue, 20300.0, 0.001);
    assertClose(lease.capCost, 32000.0, 0.001);
    assertClose(lease.monthlyDepreciation, 325.0, 0.001);
    assertClose(lease.monthlyRentCharge, 130.75, 0.001);
    assertClose(lease.monthlyBasePayment, 455.75, 0.001);
    assertClose(lease.monthlyTax, 31.9025, 0.0001);
    assertClose(lease.monthlyPayment, 487.6525, 0.0001);
    assertClose(lease.totalPaymentsInHorizon, 17555.49, 0.001);
    assertClose(lease.rentChargeInHorizon, 4707.0, 0.001);
    assertClose(lease.taxInHorizon, 1148.49, 0.001);
    assertClose(lease.excessMiles, 0, 0.001);
    assertClose(lease.excessMileageCost, 0, 0.001);
    assertClose(lease.netTotalCost, 21450.49, 0.001);

    assert.equal(winner, 'lease');
    assertClose(netSavings, 553.26, 0.01);
    assertClose(res.data.monthlyNetCostBuy, 611.22, 0.01);
    assertClose(res.data.monthlyNetCostLease, 595.85, 0.01);
  });

  it('handles money factor <-> equivalent APR conversion accurately', () => {
    assertClose(moneyFactorToApr(0.0025), 6.0, 1e-9);
    assertClose(aprToMoneyFactor(6.0), 0.0025, 1e-9);

    const byApr = calculateLeaseVsBuy({
      ...DEFAULT_INPUT,
      leaseRateMode: 'apr',
      leaseAprPct: 6.0,
      leaseMoneyFactor: 0.0099, // ignored when mode is 'apr'
    });
    const byMf = calculateLeaseVsBuy(DEFAULT_INPUT);
    assert.equal(byApr.ok, true);
    assert.equal(byMf.ok, true);
    if (!byApr.ok || !byMf.ok) return;

    assertClose(byApr.data.lease.netTotalCost, byMf.data.lease.netTotalCost, 0.001);
    assertClose(byApr.data.lease.moneyFactor, 0.0025, 1e-9);
  });

  it('handles 0% APR auto loan cleanly with no division by zero', () => {
    assertClose(computeMonthlyLoanPayment(30000, 0, 60), 500, 1e-9);
    assertClose(computeRemainingLoanBalance(30000, 0, 60, 36), 12000, 1e-9);

    const res = calculateLeaseVsBuy({
      ...DEFAULT_INPUT,
      loanAprPct: 0,
      leaseMoneyFactor: 0,
    });
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(Number.isFinite(res.data.buy.monthlyPayment), true);
    assertClose(res.data.buy.monthlyPayment, 34450 / 60, 0.001);
    assertClose(res.data.buy.interestPaidInHorizon, 0, 0.001);
    assertClose(res.data.buy.netTotalCost, 15000 + 2450, 0.001);
    assertClose(res.data.lease.rentChargeInHorizon, 0, 0.001);
    assert.equal(res.data.winner, 'lease');
  });

  it('computes excess mileage penalty and flips winner to buy', () => {
    const res = calculateLeaseVsBuy({
      ...DEFAULT_INPUT,
      annualMileageDriven: 13000, // 1,000 extra/yr * 3 yr = 3,000 mi * $0.25 = $750
    });
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assertClose(res.data.lease.excessMiles, 3000, 0.001);
    assertClose(res.data.lease.excessMileageCost, 750.0, 0.001);
    assertClose(res.data.lease.netTotalCost, 22200.49, 0.001);
    assert.equal(res.data.winner, 'buy');
    assertClose(res.data.netSavings, 196.74, 0.01);
  });

  it('supports upfront sales tax mode without double counting', () => {
    const res = calculateLeaseVsBuy({
      ...DEFAULT_INPUT,
      taxPaymentMode: 'upfront',
    });
    assert.equal(res.ok, true);
    if (!res.ok) return;

    const { buy } = res.data;
    assertClose(buy.salesTax, 2450, 0.001);
    assertClose(buy.loanPrincipal, 32000, 0.001);
    assertClose(buy.upfrontCash, 5450, 0.001);
    assertClose(buy.netTotalCost, buy.depreciation + buy.salesTax + buy.interestPaidInHorizon, 0.001);
    // Lower principal means lower interest than financed tax mode
    assert.ok(buy.netTotalCost < 22003.75);
  });

  it('detects a tie when net costs match within half a cent', () => {
    // Compute exact resale value that equalizes buy net cost to lease net cost
    const baseline = calculateLeaseVsBuy(DEFAULT_INPUT);
    assert.equal(baseline.ok, true);
    if (!baseline.ok) return;

    const diff = baseline.data.buy.netTotalCost - baseline.data.lease.netTotalCost;
    const tiedRes = calculateLeaseVsBuy({
      ...DEFAULT_INPUT,
      buyResaleValue: DEFAULT_INPUT.buyResaleValue + diff,
    });
    assert.equal(tiedRes.ok, true);
    if (!tiedRes.ok) return;

    assert.equal(tiedRes.data.winner, 'tie');
    assert.equal(tiedRes.data.netSavings, 0);
  });

  it('handles horizon longer than lease term and longer than loan term', () => {
    const res = calculateLeaseVsBuy({
      ...DEFAULT_INPUT,
      horizonMonths: 72,
      loanTermMonths: 60,
      leaseTermMonths: 36,
    });
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(res.data.buy.monthsPaidInHorizon, 60);
    assert.equal(res.data.buy.remainingLoanBalance, 0);
    assertClose(res.data.lease.horizonCycles, 2, 1e-9);
    assertClose(res.data.lease.feesInHorizon, 895 * 2, 0.001);
  });

  it('rejects invalid inputs with exact error codes', () => {
    const cases: [Partial<LeaseBuyInput>, string][] = [
      [{ vehiclePrice: Number.NaN }, 'invalidNumber'],
      [{ vehiclePrice: 500 }, 'vehiclePriceRange'],
      [{ salesTaxPct: 35 }, 'salesTaxRange'],
      [{ downPayment: -100 }, 'downPaymentRange'],
      [{ downPayment: 40000 }, 'downPaymentExceedsPrice'],
      [{ annualMileageDriven: -1 }, 'annualMileageRange'],
      [{ horizonMonths: 36.5 }, 'horizonRange'],
      [{ loanAprPct: -0.1 }, 'loanAprRange'],
      [{ loanTermMonths: 6 }, 'loanTermRange'],
      [{ buyResaleValue: 36000 }, 'resaleValueRange'],
      [{ leaseTermMonths: 96 }, 'leaseTermRange'],
      [{ leaseMoneyFactor: 0.06 }, 'moneyFactorRange'],
      [{ leaseRateMode: 'apr', leaseAprPct: 125 }, 'leaseAprRange'],
      [{ leaseResidualPct: 5 }, 'leaseResidualRange'],
      [{ leaseFees: -10 }, 'leaseFeesRange'],
      [{ leaseAnnualMileageAllowance: -500 }, 'mileageAllowanceRange'],
      [{ leaseExcessMileageFee: 15 }, 'excessMileageFeeRange'],
    ];

    for (const [override, expectedError] of cases) {
      const res = calculateLeaseVsBuy({ ...DEFAULT_INPUT, ...override });
      assert.equal(res.ok, false, `Expected failure for ${JSON.stringify(override)}`);
      if (!res.ok) {
        assert.equal(res.error, expectedError);
      }
    }
  });

  it('exports valid RFC-4180 CSV with escaped cells', () => {
    const res = calculateLeaseVsBuy(DEFAULT_INPUT);
    assert.equal(res.ok, true);
    if (!res.ok) return;

    const csv = buildComparisonCsv(res.data, {
      ...CSV_LABELS,
      metric: 'Line, "Item"',
    });
    const lines = csv.split('\r\n');
    assert.equal(lines[0], '"Line, ""Item""",Buy (loan),Lease');
    assert.ok(lines.some((line) => line.startsWith('Net total cost,22003.75,21450.49')));
    assert.ok(lines.some((line) => line.startsWith('Winner,Lease,')));
    assert.ok(lines.some((line) => line.startsWith('Net savings,553.26,')));
  });
});
