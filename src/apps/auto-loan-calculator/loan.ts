export const TERM_PRESETS = [36, 48, 60, 72, 84] as const;

export const LIMITS = {
  minVehiclePrice: 100,
  maxVehiclePrice: 10_000_000,
  minDownPayment: 0,
  minTradeInValue: 0,
  minSalesTaxPct: 0,
  maxSalesTaxPct: 30,
  minFees: 0,
  maxFees: 50_000,
  minAprPct: 0,
  maxAprPct: 50,
  minLoanTermMonths: 6,
  maxLoanTermMonths: 120,
  minExtraPayment: 0,
  maxExtraPayment: 100_000,
} as const;

import type { CsvLayout } from '../../lib/i18n/format';

export type AutoLoanInput = {
  vehiclePrice: number;
  downPayment: number;
  tradeInValue: number;
  tradeInReducesTax: boolean;
  salesTaxPct: number;
  fees: number;
  aprPct: number;
  loanTermMonths: number;
  extraMonthlyPayment: number;
};

export const DEFAULT_INPUT: AutoLoanInput = {
  vehiclePrice: 32000,
  downPayment: 5000,
  tradeInValue: 3000,
  tradeInReducesTax: true,
  salesTaxPct: 6.5,
  fees: 500,
  aprPct: 6.5,
  loanTermMonths: 60,
  extraMonthlyPayment: 0,
};

export type ErrorCode =
  | 'invalidNumber'
  | 'vehiclePriceRange'
  | 'downPaymentRange'
  | 'downPaymentExceedsPrice'
  | 'tradeInRange'
  | 'salesTaxRange'
  | 'feesRange'
  | 'aprRange'
  | 'loanTermRange'
  | 'extraPaymentRange'
  | 'noLoanBalance';

export type MonthlyRow = {
  month: number;
  year: number;
  startingBalance: number;
  basePayment: number;
  extraPayment: number;
  totalPayment: number;
  principal: number;
  interest: number;
  endingBalance: number;
};

export type YearlyRow = {
  year: number;
  startMonth: number;
  endMonth: number;
  monthsInYear: number;
  startingBalance: number;
  basePayment: number;
  extraPayment: number;
  totalPayment: number;
  principal: number;
  interest: number;
  endingBalance: number;
};

export type TermComparisonRow = {
  termMonths: number;
  monthlyPayment: number;
  actualMonths: number;
  totalInterest: number;
  totalLoanPayments: number;
  totalCost: number;
  monthsSaved: number;
  interestSaved: number;
  isSelected: boolean;
};

export type AutoLoanResult = {
  vehiclePrice: number;
  downPayment: number;
  tradeInValue: number;
  tradeInReducesTax: boolean;
  salesTaxPct: number;
  taxableBase: number;
  salesTax: number;
  fees: number;
  aprPct: number;
  loanTermMonths: number;
  extraMonthlyPayment: number;
  outTheDoorPrice: number;
  principalFinanced: number;
  baseVehicleFinanced: number;
  taxAndFeesFinanced: number;
  baseMonthlyPayment: number;
  effectiveMonthlyPayment: number;
  baseTotalInterest: number;
  totalInterest: number;
  baseTotalLoanPayments: number;
  totalLoanPayments: number;
  totalCost: number;
  basePayoffMonths: number;
  actualPayoffMonths: number;
  monthsSaved: number;
  interestSaved: number;
  monthlySchedule: MonthlyRow[];
  yearlySchedule: YearlyRow[];
  termComparison: TermComparisonRow[];
};

export type CalcResult = { ok: true; data: AutoLoanResult } | { ok: false; error: ErrorCode };

export type CsvHeaders = {
  month: string;
  year: string;
  startingBalance: string;
  basePayment: string;
  extraPayment: string;
  totalPayment: string;
  principal: string;
  interest: string;
  endingBalance: string;
};

function toCents(amount: number): number {
  return Math.round((amount + Number.EPSILON) * 100);
}

function fromCents(cents: number): number {
  return cents / 100;
}

function computeBaseMonthlyPaymentCents(
  principalCents: number,
  monthlyRate: number,
  termMonths: number,
): number {
  if (principalCents <= 0) return 0;
  if (monthlyRate === 0) {
    return Math.round(principalCents / termMonths);
  }
  // P * r / (1 - (1 + r)^-n). expm1 and log1p keep the denominator exact for tiny rates: there
  // (1 + r) rounds to 1 and the textbook form divides by zero.
  const denominator = -Math.expm1(-termMonths * Math.log1p(monthlyRate));
  return Math.round((principalCents * monthlyRate) / denominator);
}

function buildMonthlySchedule(
  principalCents: number,
  monthlyRate: number,
  termMonths: number,
  extraPaymentCents: number,
): {
  basePaymentCents: number;
  totalInterestCents: number;
  totalPaymentsCents: number;
  rows: MonthlyRow[];
} {
  const basePaymentCents = computeBaseMonthlyPaymentCents(principalCents, monthlyRate, termMonths);
  let balanceCents = principalCents;
  let totalInterestCents = 0;
  let totalPaymentsCents = 0;
  const rows: MonthlyRow[] = [];

  for (let month = 1; month <= termMonths && balanceCents > 0; month++) {
    const startingBalanceCents = balanceCents;
    const interestCents = monthlyRate === 0 ? 0 : Math.round(startingBalanceCents * monthlyRate);

    const isFinalScheduledMonth = month === termMonths;
    let baseAppliedCents = basePaymentCents;
    let extraAppliedCents = extraPaymentCents;
    let principalCentsPaid: number;

    if (isFinalScheduledMonth) {
      principalCentsPaid = startingBalanceCents;
      const neededTotalCents = startingBalanceCents + interestCents;
      if (extraPaymentCents === 0) {
        baseAppliedCents = neededTotalCents;
        extraAppliedCents = 0;
      } else {
        baseAppliedCents = Math.min(basePaymentCents, neededTotalCents);
        extraAppliedCents = Math.max(0, neededTotalCents - baseAppliedCents);
      }
    } else {
      const targetTotalCents = basePaymentCents + extraPaymentCents;
      const maxPayoffCents = startingBalanceCents + interestCents;
      if (targetTotalCents >= maxPayoffCents) {
        principalCentsPaid = startingBalanceCents;
        baseAppliedCents = Math.min(basePaymentCents, maxPayoffCents);
        extraAppliedCents = maxPayoffCents - baseAppliedCents;
      } else {
        principalCentsPaid = targetTotalCents - interestCents;
      }
    }

    const totalPaymentCents = principalCentsPaid + interestCents;
    balanceCents = startingBalanceCents - principalCentsPaid;

    totalInterestCents += interestCents;
    totalPaymentsCents += totalPaymentCents;

    rows.push({
      month,
      year: Math.ceil(month / 12),
      startingBalance: fromCents(startingBalanceCents),
      basePayment: fromCents(baseAppliedCents),
      extraPayment: fromCents(extraAppliedCents),
      totalPayment: fromCents(totalPaymentCents),
      principal: fromCents(principalCentsPaid),
      interest: fromCents(interestCents),
      endingBalance: fromCents(balanceCents),
    });
  }

  return {
    basePaymentCents,
    totalInterestCents,
    totalPaymentsCents,
    rows,
  };
}

function aggregateYearlySchedule(monthlyRows: MonthlyRow[]): YearlyRow[] {
  const yearly: YearlyRow[] = [];
  for (const row of monthlyRows) {
    let bucket = yearly[yearly.length - 1];
    if (!bucket || bucket.year !== row.year) {
      bucket = {
        year: row.year,
        startMonth: row.month,
        endMonth: row.month,
        monthsInYear: 0,
        startingBalance: row.startingBalance,
        basePayment: 0,
        extraPayment: 0,
        totalPayment: 0,
        principal: 0,
        interest: 0,
        endingBalance: row.endingBalance,
      };
      yearly.push(bucket);
    }
    bucket.endMonth = row.month;
    bucket.monthsInYear += 1;
    bucket.basePayment = fromCents(toCents(bucket.basePayment) + toCents(row.basePayment));
    bucket.extraPayment = fromCents(toCents(bucket.extraPayment) + toCents(row.extraPayment));
    bucket.totalPayment = fromCents(toCents(bucket.totalPayment) + toCents(row.totalPayment));
    bucket.principal = fromCents(toCents(bucket.principal) + toCents(row.principal));
    bucket.interest = fromCents(toCents(bucket.interest) + toCents(row.interest));
    bucket.endingBalance = row.endingBalance;
  }
  return yearly;
}

function validateInput(input: AutoLoanInput): ErrorCode | null {
  const nums = [
    input.vehiclePrice,
    input.downPayment,
    input.tradeInValue,
    input.salesTaxPct,
    input.fees,
    input.aprPct,
    input.loanTermMonths,
    input.extraMonthlyPayment,
  ];
  if (nums.some((n) => typeof n !== 'number' || !Number.isFinite(n))) {
    return 'invalidNumber';
  }
  if (input.vehiclePrice < LIMITS.minVehiclePrice || input.vehiclePrice > LIMITS.maxVehiclePrice) {
    return 'vehiclePriceRange';
  }
  if (input.downPayment < LIMITS.minDownPayment) {
    return 'downPaymentRange';
  }
  if (input.downPayment > input.vehiclePrice) {
    return 'downPaymentExceedsPrice';
  }
  if (input.tradeInValue < LIMITS.minTradeInValue || input.tradeInValue > input.vehiclePrice) {
    return 'tradeInRange';
  }
  if (input.salesTaxPct < LIMITS.minSalesTaxPct || input.salesTaxPct > LIMITS.maxSalesTaxPct) {
    return 'salesTaxRange';
  }
  if (input.fees < LIMITS.minFees || input.fees > LIMITS.maxFees) {
    return 'feesRange';
  }
  if (input.aprPct < LIMITS.minAprPct || input.aprPct > LIMITS.maxAprPct) {
    return 'aprRange';
  }
  if (
    !Number.isInteger(input.loanTermMonths) ||
    input.loanTermMonths < LIMITS.minLoanTermMonths ||
    input.loanTermMonths > LIMITS.maxLoanTermMonths
  ) {
    return 'loanTermRange';
  }
  if (
    input.extraMonthlyPayment < LIMITS.minExtraPayment ||
    input.extraMonthlyPayment > LIMITS.maxExtraPayment
  ) {
    return 'extraPaymentRange';
  }
  return null;
}

export type InputField = Exclude<keyof AutoLoanInput, 'tradeInReducesTax'>;

const ERROR_FIELDS: Record<Exclude<ErrorCode, 'invalidNumber'>, InputField[]> = {
  vehiclePriceRange: ['vehiclePrice'],
  downPaymentRange: ['downPayment'],
  downPaymentExceedsPrice: ['downPayment'],
  tradeInRange: ['tradeInValue'],
  salesTaxRange: ['salesTaxPct'],
  feesRange: ['fees'],
  aprRange: ['aprPct'],
  loanTermRange: ['loanTermMonths'],
  extraPaymentRange: ['extraMonthlyPayment'],
  noLoanBalance: ['downPayment', 'tradeInValue'],
};

/** Input fields an error refers to, so the form can mark them as invalid. */
export function fieldsForError(error: ErrorCode, input: AutoLoanInput): InputField[] {
  if (error !== 'invalidNumber') return ERROR_FIELDS[error];
  return (Object.keys(input) as (keyof AutoLoanInput)[]).filter(
    (key): key is InputField => key !== 'tradeInReducesTax' && !Number.isFinite(input[key]),
  );
}

export function calculateAutoLoan(input: AutoLoanInput): CalcResult {
  const error = validateInput(input);
  if (error !== null) {
    return { ok: false, error };
  }

  const vehiclePriceCents = toCents(input.vehiclePrice);
  const downPaymentCents = toCents(input.downPayment);
  const tradeInValueCents = toCents(input.tradeInValue);
  const feesCents = toCents(input.fees);
  const extraPaymentCents = toCents(input.extraMonthlyPayment);

  const taxableBaseCents = input.tradeInReducesTax
    ? Math.max(0, vehiclePriceCents - tradeInValueCents)
    : vehiclePriceCents;
  const salesTaxCents = Math.round(taxableBaseCents * (input.salesTaxPct / 100));
  const outTheDoorPriceCents = vehiclePriceCents + salesTaxCents + feesCents;
  const principalFinancedCents = outTheDoorPriceCents - downPaymentCents - tradeInValueCents;

  if (principalFinancedCents <= 0) {
    return { ok: false, error: 'noLoanBalance' };
  }

  const monthlyRate = input.aprPct / 100 / 12;

  const baseRun = buildMonthlySchedule(principalFinancedCents, monthlyRate, input.loanTermMonths, 0);
  const actualRun =
    extraPaymentCents > 0
      ? buildMonthlySchedule(
          principalFinancedCents,
          monthlyRate,
          input.loanTermMonths,
          extraPaymentCents,
        )
      : baseRun;

  const baseVehicleFinancedCents = Math.max(0, principalFinancedCents - salesTaxCents - feesCents);
  const taxAndFeesFinancedCents = principalFinancedCents - baseVehicleFinancedCents;

  const totalCostCents = outTheDoorPriceCents + actualRun.totalInterestCents;
  const basePayoffMonths = baseRun.rows.length;
  const actualPayoffMonths = actualRun.rows.length;
  const monthsSaved = Math.max(0, basePayoffMonths - actualPayoffMonths);
  const interestSavedCents = Math.max(0, baseRun.totalInterestCents - actualRun.totalInterestCents);

  const termComparison: TermComparisonRow[] = TERM_PRESETS.map((termMonths) => {
    const compBase = buildMonthlySchedule(principalFinancedCents, monthlyRate, termMonths, 0);
    const compActual =
      extraPaymentCents > 0
        ? buildMonthlySchedule(principalFinancedCents, monthlyRate, termMonths, extraPaymentCents)
        : compBase;
    return {
      termMonths,
      monthlyPayment: fromCents(compBase.basePaymentCents),
      actualMonths: compActual.rows.length,
      totalInterest: fromCents(compActual.totalInterestCents),
      totalLoanPayments: fromCents(compActual.totalPaymentsCents),
      totalCost: fromCents(outTheDoorPriceCents + compActual.totalInterestCents),
      monthsSaved: Math.max(0, compBase.rows.length - compActual.rows.length),
      interestSaved: fromCents(Math.max(0, compBase.totalInterestCents - compActual.totalInterestCents)),
      isSelected: termMonths === input.loanTermMonths,
    };
  });

  return {
    ok: true,
    data: {
      vehiclePrice: fromCents(vehiclePriceCents),
      downPayment: fromCents(downPaymentCents),
      tradeInValue: fromCents(tradeInValueCents),
      tradeInReducesTax: input.tradeInReducesTax,
      salesTaxPct: input.salesTaxPct,
      taxableBase: fromCents(taxableBaseCents),
      salesTax: fromCents(salesTaxCents),
      fees: fromCents(feesCents),
      aprPct: input.aprPct,
      loanTermMonths: input.loanTermMonths,
      extraMonthlyPayment: fromCents(extraPaymentCents),
      outTheDoorPrice: fromCents(outTheDoorPriceCents),
      principalFinanced: fromCents(principalFinancedCents),
      baseVehicleFinanced: fromCents(baseVehicleFinancedCents),
      taxAndFeesFinanced: fromCents(taxAndFeesFinancedCents),
      baseMonthlyPayment: fromCents(baseRun.basePaymentCents),
      effectiveMonthlyPayment: fromCents(baseRun.basePaymentCents + extraPaymentCents),
      baseTotalInterest: fromCents(baseRun.totalInterestCents),
      totalInterest: fromCents(actualRun.totalInterestCents),
      baseTotalLoanPayments: fromCents(baseRun.totalPaymentsCents),
      totalLoanPayments: fromCents(actualRun.totalPaymentsCents),
      totalCost: fromCents(totalCostCents),
      basePayoffMonths,
      actualPayoffMonths,
      monthsSaved,
      interestSaved: fromCents(interestSavedCents),
      monthlySchedule: actualRun.rows,
      yearlySchedule: aggregateYearlySchedule(actualRun.rows),
      termComparison,
    },
  };
}

function escapeCsvCell(value: string | number, delimiter: string): string {
  const str = String(value);
  if (/["\r\n]/.test(str) || str.includes(delimiter)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildScheduleCsv(
  rows: MonthlyRow[],
  headers: CsvHeaders,
  layout: CsvLayout = { delimiter: ',', decimal: '.' },
): string {
  const escape = (value: string | number) => escapeCsvCell(value, layout.delimiter);
  const money = (value: number) => value.toFixed(2).replace('.', layout.decimal);
  const lines: string[] = [
    [
      headers.month,
      headers.year,
      headers.startingBalance,
      headers.basePayment,
      headers.extraPayment,
      headers.totalPayment,
      headers.principal,
      headers.interest,
      headers.endingBalance,
    ]
      .map(escape)
      .join(layout.delimiter),
  ];

  for (const row of rows) {
    lines.push(
      [
        row.month,
        row.year,
        money(row.startingBalance),
        money(row.basePayment),
        money(row.extraPayment),
        money(row.totalPayment),
        money(row.principal),
        money(row.interest),
        money(row.endingBalance),
      ]
        .map(escape)
        .join(layout.delimiter),
    );
  }

  return lines.join('\r\n');
}
