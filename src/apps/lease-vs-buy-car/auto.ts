import type { CsvLayout } from '../../lib/i18n/format';

export type TaxPaymentMode = 'financed' | 'upfront';
export type LeaseRateMode = 'moneyFactor' | 'apr';
export type Winner = 'buy' | 'lease' | 'tie';

export type LeaseBuyInput = {
  vehiclePrice: number;
  salesTaxPct: number;
  downPayment: number;
  annualMileageDriven: number;
  horizonMonths: number;
  taxPaymentMode: TaxPaymentMode;
  loanAprPct: number;
  loanTermMonths: number;
  buyResaleValue: number;
  leaseTermMonths: number;
  leaseRateMode: LeaseRateMode;
  leaseMoneyFactor: number;
  leaseAprPct: number;
  leaseResidualPct: number;
  leaseFees: number;
  leaseAnnualMileageAllowance: number;
  leaseExcessMileageFee: number;
};

export type ErrorCode =
  | 'invalidNumber'
  | 'vehiclePriceRange'
  | 'salesTaxRange'
  | 'downPaymentRange'
  | 'downPaymentExceedsPrice'
  | 'annualMileageRange'
  | 'horizonRange'
  | 'loanAprRange'
  | 'loanTermRange'
  | 'resaleValueRange'
  | 'leaseTermRange'
  | 'moneyFactorRange'
  | 'leaseAprRange'
  | 'leaseResidualRange'
  | 'leaseFeesRange'
  | 'mileageAllowanceRange'
  | 'excessMileageFeeRange';

export type BuyBreakdown = {
  taxPaymentMode: TaxPaymentMode;
  upfrontCash: number;
  downPayment: number;
  salesTax: number;
  loanPrincipal: number;
  loanAprPct: number;
  loanTermMonths: number;
  monthsPaidInHorizon: number;
  monthlyPayment: number;
  totalPaymentsInHorizon: number;
  interestPaidInHorizon: number;
  remainingLoanBalance: number;
  resaleValue: number;
  resalePctOfPrice: number;
  depreciation: number;
  endEquity: number;
  netTotalCost: number;
};

export type LeaseBreakdown = {
  leaseTermMonths: number;
  horizonCycles: number;
  moneyFactor: number;
  equivalentAprPct: number;
  residualPct: number;
  residualValue: number;
  capCost: number;
  monthlyDepreciation: number;
  monthlyRentCharge: number;
  monthlyBasePayment: number;
  monthlyTax: number;
  monthlyPayment: number;
  downPaymentInHorizon: number;
  feesPerTerm: number;
  feesInHorizon: number;
  taxInHorizon: number;
  rentChargeInHorizon: number;
  totalPaymentsInHorizon: number;
  milesDrivenInHorizon: number;
  milesAllowedInHorizon: number;
  excessMiles: number;
  excessMileageCost: number;
  netTotalCost: number;
};

export type LeaseBuyBreakdown = {
  horizonMonths: number;
  vehiclePrice: number;
  salesTaxPct: number;
  annualMileageDriven: number;
  buy: BuyBreakdown;
  lease: LeaseBreakdown;
  winner: Winner;
  netSavings: number;
  monthlyNetCostBuy: number;
  monthlyNetCostLease: number;
};

export type CalcResult =
  | { ok: true; data: LeaseBuyBreakdown }
  | { ok: false; error: ErrorCode };

export type CsvLabels = {
  metric: string;
  buy: string;
  lease: string;
  horizonMonths: string;
  vehiclePrice: string;
  salesTaxPct: string;
  downPayment: string;
  taxes: string;
  fees: string;
  effectiveAprPct: string;
  moneyFactor: string;
  monthlyPayment: string;
  totalPaymentsInTerm: string;
  totalInterestOrRent: string;
  remainingLoanBalance: string;
  resaleOrResidualValue: string;
  endEquity: string;
  excessMiles: string;
  excessMileageCost: string;
  netTotalCost: string;
  monthlyNetCost: string;
  winnerLabel: string;
  netSavingsLabel: string;
  winnerBuy: string;
  winnerLease: string;
  winnerTie: string;
  notApplicable: string;
};

export const MONEY_FACTOR_TO_APR = 2400;
export const TIE_EPSILON = 0.005;

export const LIMITS = {
  minVehiclePrice: 1000,
  maxVehiclePrice: 10_000_000,
  minSalesTaxPct: 0,
  maxSalesTaxPct: 30,
  minAnnualMileage: 0,
  maxAnnualMileage: 200_000,
  minHorizonMonths: 12,
  maxHorizonMonths: 120,
  minLoanAprPct: 0,
  maxLoanAprPct: 50,
  minLoanTermMonths: 12,
  maxLoanTermMonths: 120,
  minLeaseTermMonths: 12,
  maxLeaseTermMonths: 84,
  minMoneyFactor: 0,
  maxMoneyFactor: 0.05,
  minLeaseAprPct: 0,
  maxLeaseAprPct: 120,
  minLeaseResidualPct: 10,
  maxLeaseResidualPct: 95,
  minLeaseFees: 0,
  maxLeaseFees: 50_000,
  minMileageAllowance: 0,
  maxMileageAllowance: 100_000,
  minExcessMileageFee: 0,
  maxExcessMileageFee: 10,
} as const;

export const DEFAULT_INPUT: LeaseBuyInput = {
  vehiclePrice: 35000,
  salesTaxPct: 7,
  downPayment: 3000,
  annualMileageDriven: 12000,
  horizonMonths: 36,
  taxPaymentMode: 'financed',
  loanAprPct: 6,
  loanTermMonths: 60,
  buyResaleValue: 20000,
  leaseTermMonths: 36,
  leaseRateMode: 'moneyFactor',
  leaseMoneyFactor: 0.0025,
  leaseAprPct: 6,
  leaseResidualPct: 58,
  leaseFees: 895,
  leaseAnnualMileageAllowance: 12000,
  leaseExcessMileageFee: 0.25,
};

function isFiniteNum(value: number): boolean {
  return typeof value === 'number' && Number.isFinite(value);
}

function isIntegerInRange(value: number, min: number, max: number): boolean {
  return isFiniteNum(value) && Number.isInteger(value) && value >= min && value <= max;
}

export function moneyFactorToApr(moneyFactor: number): number {
  return moneyFactor * MONEY_FACTOR_TO_APR;
}

export function aprToMoneyFactor(aprPct: number): number {
  return aprPct / MONEY_FACTOR_TO_APR;
}

export function computeMonthlyLoanPayment(
  principal: number,
  annualAprPct: number,
  termMonths: number,
): number {
  if (principal <= 0 || termMonths <= 0) return 0;
  const monthlyRate = annualAprPct / 100 / 12;
  if (monthlyRate === 0) {
    return principal / termMonths;
  }
  const factor = (1 + monthlyRate) ** termMonths;
  return (principal * monthlyRate * factor) / (factor - 1);
}

export function computeRemainingLoanBalance(
  principal: number,
  annualAprPct: number,
  termMonths: number,
  monthsPaid: number,
): number {
  if (principal <= 0 || monthsPaid >= termMonths) return 0;
  if (monthsPaid <= 0) return principal;
  const monthlyRate = annualAprPct / 100 / 12;
  if (monthlyRate === 0) {
    return principal * (1 - monthsPaid / termMonths);
  }
  const factorN = (1 + monthlyRate) ** termMonths;
  const factorK = (1 + monthlyRate) ** monthsPaid;
  return (principal * (factorN - factorK)) / (factorN - 1);
}

export function validateInput(input: LeaseBuyInput): ErrorCode | null {
  const numericFields = [
    input.vehiclePrice,
    input.salesTaxPct,
    input.downPayment,
    input.annualMileageDriven,
    input.horizonMonths,
    input.loanAprPct,
    input.loanTermMonths,
    input.buyResaleValue,
    input.leaseTermMonths,
    input.leaseResidualPct,
    input.leaseFees,
    input.leaseAnnualMileageAllowance,
    input.leaseExcessMileageFee,
    input.leaseRateMode === 'moneyFactor' ? input.leaseMoneyFactor : input.leaseAprPct,
  ];
  if (!numericFields.every(isFiniteNum)) {
    return 'invalidNumber';
  }

  if (
    input.vehiclePrice < LIMITS.minVehiclePrice ||
    input.vehiclePrice > LIMITS.maxVehiclePrice
  ) {
    return 'vehiclePriceRange';
  }
  if (input.salesTaxPct < LIMITS.minSalesTaxPct || input.salesTaxPct > LIMITS.maxSalesTaxPct) {
    return 'salesTaxRange';
  }
  if (input.downPayment < 0) {
    return 'downPaymentRange';
  }
  if (input.downPayment > input.vehiclePrice) {
    return 'downPaymentExceedsPrice';
  }
  if (
    input.annualMileageDriven < LIMITS.minAnnualMileage ||
    input.annualMileageDriven > LIMITS.maxAnnualMileage
  ) {
    return 'annualMileageRange';
  }
  if (
    !isIntegerInRange(input.horizonMonths, LIMITS.minHorizonMonths, LIMITS.maxHorizonMonths)
  ) {
    return 'horizonRange';
  }
  if (input.loanAprPct < LIMITS.minLoanAprPct || input.loanAprPct > LIMITS.maxLoanAprPct) {
    return 'loanAprRange';
  }
  if (
    !isIntegerInRange(input.loanTermMonths, LIMITS.minLoanTermMonths, LIMITS.maxLoanTermMonths)
  ) {
    return 'loanTermRange';
  }
  if (input.buyResaleValue < 0 || input.buyResaleValue > input.vehiclePrice) {
    return 'resaleValueRange';
  }
  if (
    !isIntegerInRange(input.leaseTermMonths, LIMITS.minLeaseTermMonths, LIMITS.maxLeaseTermMonths)
  ) {
    return 'leaseTermRange';
  }
  if (input.leaseRateMode === 'moneyFactor') {
    if (
      input.leaseMoneyFactor < LIMITS.minMoneyFactor ||
      input.leaseMoneyFactor > LIMITS.maxMoneyFactor
    ) {
      return 'moneyFactorRange';
    }
  } else if (
    input.leaseAprPct < LIMITS.minLeaseAprPct ||
    input.leaseAprPct > LIMITS.maxLeaseAprPct
  ) {
    return 'leaseAprRange';
  }
  if (
    input.leaseResidualPct < LIMITS.minLeaseResidualPct ||
    input.leaseResidualPct > LIMITS.maxLeaseResidualPct
  ) {
    return 'leaseResidualRange';
  }
  if (input.leaseFees < LIMITS.minLeaseFees || input.leaseFees > LIMITS.maxLeaseFees) {
    return 'leaseFeesRange';
  }
  if (
    input.leaseAnnualMileageAllowance < LIMITS.minMileageAllowance ||
    input.leaseAnnualMileageAllowance > LIMITS.maxMileageAllowance
  ) {
    return 'mileageAllowanceRange';
  }
  if (
    input.leaseExcessMileageFee < LIMITS.minExcessMileageFee ||
    input.leaseExcessMileageFee > LIMITS.maxExcessMileageFee
  ) {
    return 'excessMileageFeeRange';
  }

  return null;
}

export function calculateLeaseVsBuy(input: LeaseBuyInput): CalcResult {
  const error = validateInput(input);
  if (error !== null) {
    return { ok: false, error };
  }

  const {
    vehiclePrice,
    salesTaxPct,
    downPayment,
    annualMileageDriven,
    horizonMonths,
    taxPaymentMode,
    loanAprPct,
    loanTermMonths,
    buyResaleValue,
    leaseTermMonths,
    leaseRateMode,
    leaseResidualPct,
    leaseFees,
    leaseAnnualMileageAllowance,
    leaseExcessMileageFee,
  } = input;

  // Buy (Auto Loan) calculations
  const buySalesTax = vehiclePrice * (salesTaxPct / 100);
  const loanPrincipal =
    taxPaymentMode === 'financed'
      ? vehiclePrice + buySalesTax - downPayment
      : vehiclePrice - downPayment;
  const buyUpfrontCash =
    taxPaymentMode === 'financed' ? downPayment : downPayment + buySalesTax;

  const buyMonthlyPayment = computeMonthlyLoanPayment(loanPrincipal, loanAprPct, loanTermMonths);
  const monthsPaidInHorizon = Math.min(horizonMonths, loanTermMonths);
  const buyTotalPaymentsInHorizon = buyMonthlyPayment * monthsPaidInHorizon;
  const remainingLoanBalance = computeRemainingLoanBalance(
    loanPrincipal,
    loanAprPct,
    loanTermMonths,
    monthsPaidInHorizon,
  );
  const principalRepaid = loanPrincipal - remainingLoanBalance;
  const interestPaidInHorizon = Math.max(0, buyTotalPaymentsInHorizon - principalRepaid);
  const buyDepreciation = vehiclePrice - buyResaleValue;
  const buyEndEquity = buyResaleValue - remainingLoanBalance;
  // Exact net economic cost (zero double-counting):
  // upfront + paymentsMade + remainingBalance - resaleValue = depreciation + salesTax + interestPaid
  const buyNetTotalCost =
    buyUpfrontCash + buyTotalPaymentsInHorizon + remainingLoanBalance - buyResaleValue;

  const buy: BuyBreakdown = {
    taxPaymentMode,
    upfrontCash: buyUpfrontCash,
    downPayment,
    salesTax: buySalesTax,
    loanPrincipal,
    loanAprPct,
    loanTermMonths,
    monthsPaidInHorizon,
    monthlyPayment: buyMonthlyPayment,
    totalPaymentsInHorizon: buyTotalPaymentsInHorizon,
    interestPaidInHorizon,
    remainingLoanBalance,
    resaleValue: buyResaleValue,
    resalePctOfPrice: (buyResaleValue / vehiclePrice) * 100,
    depreciation: buyDepreciation,
    endEquity: buyEndEquity,
    netTotalCost: buyNetTotalCost,
  };

  // Lease calculations
  const effectiveMoneyFactor =
    leaseRateMode === 'moneyFactor'
      ? input.leaseMoneyFactor
      : aprToMoneyFactor(input.leaseAprPct);
  const equivalentAprPct = moneyFactorToApr(effectiveMoneyFactor);

  const residualValue = vehiclePrice * (leaseResidualPct / 100);
  const capCost = vehiclePrice - downPayment;
  const monthlyDepreciation = (capCost - residualValue) / leaseTermMonths;
  const monthlyRentCharge = (capCost + residualValue) * effectiveMoneyFactor;
  const monthlyBasePayment = monthlyDepreciation + monthlyRentCharge;
  const monthlyTax = monthlyBasePayment * (salesTaxPct / 100);
  const leaseMonthlyPayment = monthlyBasePayment + monthlyTax;

  // Scale lease cycles smoothly when horizon differs from a single lease term
  const horizonCycles = horizonMonths / leaseTermMonths;
  const downPaymentInHorizon = downPayment * horizonCycles;
  const feesInHorizon = leaseFees * horizonCycles;
  const leaseTaxInHorizon = monthlyTax * horizonMonths;
  const rentChargeInHorizon = monthlyRentCharge * horizonMonths;
  const leaseTotalPaymentsInHorizon = leaseMonthlyPayment * horizonMonths;

  const horizonYears = horizonMonths / 12;
  const milesDrivenInHorizon = annualMileageDriven * horizonYears;
  const milesAllowedInHorizon = leaseAnnualMileageAllowance * horizonYears;
  const excessMiles = Math.max(0, milesDrivenInHorizon - milesAllowedInHorizon);
  const excessMileageCost = excessMiles * leaseExcessMileageFee;

  const leaseNetTotalCost =
    downPaymentInHorizon + feesInHorizon + leaseTotalPaymentsInHorizon + excessMileageCost;

  const lease: LeaseBreakdown = {
    leaseTermMonths,
    horizonCycles,
    moneyFactor: effectiveMoneyFactor,
    equivalentAprPct,
    residualPct: leaseResidualPct,
    residualValue,
    capCost,
    monthlyDepreciation,
    monthlyRentCharge,
    monthlyBasePayment,
    monthlyTax,
    monthlyPayment: leaseMonthlyPayment,
    downPaymentInHorizon,
    feesPerTerm: leaseFees,
    feesInHorizon,
    taxInHorizon: leaseTaxInHorizon,
    rentChargeInHorizon,
    totalPaymentsInHorizon: leaseTotalPaymentsInHorizon,
    milesDrivenInHorizon,
    milesAllowedInHorizon,
    excessMiles,
    excessMileageCost,
    netTotalCost: leaseNetTotalCost,
  };

  const diff = leaseNetTotalCost - buyNetTotalCost;
  let winner: Winner;
  let netSavings: number;
  if (Math.abs(diff) < TIE_EPSILON) {
    winner = 'tie';
    netSavings = 0;
  } else if (diff > 0) {
    winner = 'buy';
    netSavings = diff;
  } else {
    winner = 'lease';
    netSavings = -diff;
  }

  return {
    ok: true,
    data: {
      horizonMonths,
      vehiclePrice,
      salesTaxPct,
      annualMileageDriven,
      buy,
      lease,
      winner,
      netSavings,
      monthlyNetCostBuy: buyNetTotalCost / horizonMonths,
      monthlyNetCostLease: leaseNetTotalCost / horizonMonths,
    },
  };
}

function escapeCsvCell(value: string | number, delimiter: string): string {
  const raw = String(value);
  if (raw.includes('"') || raw.includes(delimiter) || raw.includes('\n') || raw.includes('\r')) {
    return `"${raw.replaceAll('"', '""')}"`;
  }
  return raw;
}

export function buildComparisonCsv(
  data: LeaseBuyBreakdown,
  labels: CsvLabels,
  layout: CsvLayout = { delimiter: ',', decimal: '.' },
): string {
  const formatCsvNumber = (value: number, digits: number) =>
    value.toFixed(digits).replace('.', layout.decimal);
  const formatCsvMoney = (value: number) => formatCsvNumber(value, 2);

  const winnerText =
    data.winner === 'buy'
      ? labels.winnerBuy
      : data.winner === 'lease'
        ? labels.winnerLease
        : labels.winnerTie;

  const rows: (string | number)[][] = [
    [labels.metric, labels.buy, labels.lease],
    [labels.horizonMonths, data.horizonMonths, data.horizonMonths],
    [labels.vehiclePrice, formatCsvMoney(data.vehiclePrice), formatCsvMoney(data.vehiclePrice)],
    [labels.salesTaxPct, formatCsvNumber(data.salesTaxPct, 2), formatCsvNumber(data.salesTaxPct, 2)],
    [
      labels.downPayment,
      formatCsvMoney(data.buy.downPayment),
      formatCsvMoney(data.lease.downPaymentInHorizon),
    ],
    [labels.taxes, formatCsvMoney(data.buy.salesTax), formatCsvMoney(data.lease.taxInHorizon)],
    [labels.fees, formatCsvMoney(0), formatCsvMoney(data.lease.feesInHorizon)],
    [
      labels.effectiveAprPct,
      formatCsvNumber(data.buy.loanAprPct, 2),
      formatCsvNumber(data.lease.equivalentAprPct, 2),
    ],
    [labels.moneyFactor, labels.notApplicable, formatCsvNumber(data.lease.moneyFactor, 5)],
    [
      labels.monthlyPayment,
      formatCsvMoney(data.buy.monthlyPayment),
      formatCsvMoney(data.lease.monthlyPayment),
    ],
    [
      labels.totalPaymentsInTerm,
      formatCsvMoney(data.buy.totalPaymentsInHorizon),
      formatCsvMoney(data.lease.totalPaymentsInHorizon),
    ],
    [
      labels.totalInterestOrRent,
      formatCsvMoney(data.buy.interestPaidInHorizon),
      formatCsvMoney(data.lease.rentChargeInHorizon),
    ],
    [
      labels.remainingLoanBalance,
      formatCsvMoney(data.buy.remainingLoanBalance),
      formatCsvMoney(0),
    ],
    [
      labels.resaleOrResidualValue,
      formatCsvMoney(data.buy.resaleValue),
      formatCsvMoney(data.lease.residualValue),
    ],
    [labels.endEquity, formatCsvMoney(data.buy.endEquity), formatCsvMoney(0)],
    [labels.excessMiles, '0', data.lease.excessMiles.toFixed(0)],
    [labels.excessMileageCost, formatCsvMoney(0), formatCsvMoney(data.lease.excessMileageCost)],
    [
      labels.netTotalCost,
      formatCsvMoney(data.buy.netTotalCost),
      formatCsvMoney(data.lease.netTotalCost),
    ],
    [
      labels.monthlyNetCost,
      formatCsvMoney(data.monthlyNetCostBuy),
      formatCsvMoney(data.monthlyNetCostLease),
    ],
    [labels.winnerLabel, winnerText, ''],
    [labels.netSavingsLabel, formatCsvMoney(data.netSavings), ''],
  ];

  return rows
    .map((row) => row.map((cell) => escapeCsvCell(cell, layout.delimiter)).join(layout.delimiter))
    .join('\r\n');
}
