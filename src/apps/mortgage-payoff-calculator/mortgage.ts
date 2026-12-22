export const TERM_PRESETS = [10, 15, 20, 25, 30] as const;

export const LIMITS = {
  minLoanBalance: 1000,
  maxLoanBalance: 100_000_000,
  minAnnualRatePct: 0,
  maxAnnualRatePct: 30,
  minRemainingTermYears: 1,
  maxRemainingTermYears: 50,
  minExtraMonthly: 0,
  maxExtraMonthly: 1_000_000,
  minExtraYearly: 0,
  maxExtraYearly: 10_000_000,
  minExtraOneTime: 0,
  maxExtraOneTime: 100_000_000,
  minOneTimeMonth: 1,
} as const;

export type MortgagePayoffInput = {
  loanBalance: number;
  annualRatePct: number;
  remainingTermYears: number;
  extraMonthly: number;
  extraYearly: number;
  extraOneTime: number;
  extraOneTimeMonth: number;
  biweeklyMode: boolean;
};

export const DEFAULT_INPUT: MortgagePayoffInput = {
  loanBalance: 350_000,
  annualRatePct: 6.5,
  remainingTermYears: 30,
  extraMonthly: 300,
  extraYearly: 0,
  extraOneTime: 0,
  extraOneTimeMonth: 1,
  biweeklyMode: false,
};

export type ErrorCode =
  | 'invalidNumber'
  | 'loanBalanceRange'
  | 'annualRateRange'
  | 'remainingTermRange'
  | 'extraMonthlyRange'
  | 'extraYearlyRange'
  | 'extraOneTimeRange'
  | 'extraOneTimeMonthRange';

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

export type BalanceSeriesPoint = {
  year: number;
  standardBalance: number;
  acceleratedBalance: number;
};

export type MortgagePayoffData = {
  loanBalance: number;
  annualRatePct: number;
  remainingTermYears: number;
  termMonths: number;
  extraMonthly: number;
  extraYearly: number;
  extraOneTime: number;
  extraOneTimeMonth: number;
  biweeklyMode: boolean;
  baseMonthlyPayment: number;
  biweeklyHalfPayment: number;
  biweeklyAnnualExtra: number;
  standardPayoffMonths: number;
  standardTotalInterest: number;
  standardTotalPaid: number;
  acceleratedPayoffMonths: number;
  acceleratedTotalInterest: number;
  acceleratedTotalExtraPaid: number;
  acceleratedTotalPaid: number;
  monthsSaved: number;
  yearsSavedWhole: number;
  monthsSavedRemainder: number;
  interestSaved: number;
  balanceSeries: BalanceSeriesPoint[];
  standardYearlySchedule: YearlyRow[];
  monthlySchedule: MonthlyRow[];
  yearlySchedule: YearlyRow[];
};

export type CalcResult = { ok: true; data: MortgagePayoffData } | { ok: false; error: ErrorCode };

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
  const factor = Math.pow(1 + monthlyRate, termMonths);
  return Math.round((principalCents * monthlyRate * factor) / (factor - 1));
}

function biweeklyExtraForMonthCents(baseMonthlyPaymentCents: number, month: number): number {
  const baseShare = Math.floor(baseMonthlyPaymentCents / 12);
  const remainder = baseMonthlyPaymentCents - baseShare * 12;
  const monthInYear = ((month - 1) % 12) + 1;
  return monthInYear === 12 ? baseShare + remainder : baseShare;
}

type ScheduleRun = {
  basePaymentCents: number;
  totalInterestCents: number;
  totalExtraCents: number;
  totalPaymentsCents: number;
  rows: MonthlyRow[];
};

function runAmortization(
  principalCents: number,
  monthlyRate: number,
  termMonths: number,
  extraOptions: {
    extraMonthlyCents: number;
    extraYearlyCents: number;
    extraOneTimeCents: number;
    extraOneTimeMonth: number;
    biweeklyMode: boolean;
  },
): ScheduleRun {
  const basePaymentCents = computeBaseMonthlyPaymentCents(principalCents, monthlyRate, termMonths);
  let balanceCents = principalCents;
  let totalInterestCents = 0;
  let totalExtraCents = 0;
  let totalPaymentsCents = 0;
  const rows: MonthlyRow[] = [];

  for (let month = 1; month <= termMonths && balanceCents > 0; month++) {
    const startingBalanceCents = balanceCents;
    const interestCents = monthlyRate === 0 ? 0 : Math.round(startingBalanceCents * monthlyRate);

    let scheduledExtraCents = extraOptions.extraMonthlyCents;
    if (extraOptions.extraYearlyCents > 0 && month % 12 === 0) {
      scheduledExtraCents += extraOptions.extraYearlyCents;
    }
    if (extraOptions.extraOneTimeCents > 0 && month === extraOptions.extraOneTimeMonth) {
      scheduledExtraCents += extraOptions.extraOneTimeCents;
    }
    if (extraOptions.biweeklyMode) {
      scheduledExtraCents += biweeklyExtraForMonthCents(basePaymentCents, month);
    }

    const neededTotalCents = startingBalanceCents + interestCents;
    let baseAppliedCents = basePaymentCents;
    let extraAppliedCents = scheduledExtraCents;
    let principalPaidCents: number;

    if (month === termMonths) {
      principalPaidCents = startingBalanceCents;
      if (scheduledExtraCents === 0) {
        baseAppliedCents = neededTotalCents;
        extraAppliedCents = 0;
      } else {
        baseAppliedCents = Math.min(basePaymentCents, neededTotalCents);
        extraAppliedCents = Math.max(0, neededTotalCents - baseAppliedCents);
      }
    } else {
      const targetTotalCents = basePaymentCents + scheduledExtraCents;
      if (targetTotalCents >= neededTotalCents) {
        principalPaidCents = startingBalanceCents;
        baseAppliedCents = Math.min(basePaymentCents, neededTotalCents);
        extraAppliedCents = neededTotalCents - baseAppliedCents;
      } else {
        principalPaidCents = targetTotalCents - interestCents;
      }
    }

    const totalPaymentCents = principalPaidCents + interestCents;
    balanceCents = startingBalanceCents - principalPaidCents;

    totalInterestCents += interestCents;
    totalExtraCents += extraAppliedCents;
    totalPaymentsCents += totalPaymentCents;

    rows.push({
      month,
      year: Math.ceil(month / 12),
      startingBalance: fromCents(startingBalanceCents),
      basePayment: fromCents(baseAppliedCents),
      extraPayment: fromCents(extraAppliedCents),
      totalPayment: fromCents(totalPaymentCents),
      principal: fromCents(principalPaidCents),
      interest: fromCents(interestCents),
      endingBalance: fromCents(balanceCents),
    });
  }

  return {
    basePaymentCents,
    totalInterestCents,
    totalExtraCents,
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

function buildBalanceSeries(
  loanBalance: number,
  remainingTermYears: number,
  standardYearly: YearlyRow[],
  acceleratedYearly: YearlyRow[],
): BalanceSeriesPoint[] {
  const stdByYear = new Map<number, number>();
  for (const row of standardYearly) stdByYear.set(row.year, row.endingBalance);

  const accByYear = new Map<number, number>();
  for (const row of acceleratedYearly) accByYear.set(row.year, row.endingBalance);

  const points: BalanceSeriesPoint[] = [
    { year: 0, standardBalance: loanBalance, acceleratedBalance: loanBalance },
  ];

  for (let year = 1; year <= remainingTermYears; year++) {
    points.push({
      year,
      standardBalance: stdByYear.get(year) ?? 0,
      acceleratedBalance: accByYear.get(year) ?? 0,
    });
  }

  return points;
}

function validateInput(input: MortgagePayoffInput): ErrorCode | null {
  const nums = [
    input.loanBalance,
    input.annualRatePct,
    input.remainingTermYears,
    input.extraMonthly,
    input.extraYearly,
    input.extraOneTime,
    input.extraOneTimeMonth,
  ];
  if (nums.some((n) => typeof n !== 'number' || !Number.isFinite(n))) {
    return 'invalidNumber';
  }
  if (input.loanBalance < LIMITS.minLoanBalance || input.loanBalance > LIMITS.maxLoanBalance) {
    return 'loanBalanceRange';
  }
  if (input.annualRatePct < LIMITS.minAnnualRatePct || input.annualRatePct > LIMITS.maxAnnualRatePct) {
    return 'annualRateRange';
  }
  if (
    !Number.isInteger(input.remainingTermYears) ||
    input.remainingTermYears < LIMITS.minRemainingTermYears ||
    input.remainingTermYears > LIMITS.maxRemainingTermYears
  ) {
    return 'remainingTermRange';
  }
  if (input.extraMonthly < LIMITS.minExtraMonthly || input.extraMonthly > LIMITS.maxExtraMonthly) {
    return 'extraMonthlyRange';
  }
  if (input.extraYearly < LIMITS.minExtraYearly || input.extraYearly > LIMITS.maxExtraYearly) {
    return 'extraYearlyRange';
  }
  if (input.extraOneTime < LIMITS.minExtraOneTime || input.extraOneTime > LIMITS.maxExtraOneTime) {
    return 'extraOneTimeRange';
  }
  const termMonths = input.remainingTermYears * 12;
  if (
    !Number.isInteger(input.extraOneTimeMonth) ||
    input.extraOneTimeMonth < LIMITS.minOneTimeMonth ||
    input.extraOneTimeMonth > termMonths
  ) {
    return 'extraOneTimeMonthRange';
  }
  return null;
}

export function calculateMortgagePayoff(input: MortgagePayoffInput): CalcResult {
  const error = validateInput(input);
  if (error !== null) {
    return { ok: false, error };
  }

  const principalCents = toCents(input.loanBalance);
  const termMonths = input.remainingTermYears * 12;
  const monthlyRate = input.annualRatePct / 100 / 12;

  const extraMonthlyCents = toCents(input.extraMonthly);
  const extraYearlyCents = toCents(input.extraYearly);
  const extraOneTimeCents = toCents(input.extraOneTime);

  const hasExtras =
    extraMonthlyCents > 0 || extraYearlyCents > 0 || extraOneTimeCents > 0 || input.biweeklyMode;

  const standardRun = runAmortization(principalCents, monthlyRate, termMonths, {
    extraMonthlyCents: 0,
    extraYearlyCents: 0,
    extraOneTimeCents: 0,
    extraOneTimeMonth: input.extraOneTimeMonth,
    biweeklyMode: false,
  });

  const acceleratedRun = hasExtras
    ? runAmortization(principalCents, monthlyRate, termMonths, {
        extraMonthlyCents,
        extraYearlyCents,
        extraOneTimeCents,
        extraOneTimeMonth: input.extraOneTimeMonth,
        biweeklyMode: input.biweeklyMode,
      })
    : standardRun;

  const standardYearlySchedule = aggregateYearlySchedule(standardRun.rows);
  const yearlySchedule = hasExtras
    ? aggregateYearlySchedule(acceleratedRun.rows)
    : standardYearlySchedule;

  const standardPayoffMonths = standardRun.rows.length;
  const acceleratedPayoffMonths = acceleratedRun.rows.length;
  const monthsSaved = Math.max(0, standardPayoffMonths - acceleratedPayoffMonths);
  const yearsSavedWhole = Math.floor(monthsSaved / 12);
  const monthsSavedRemainder = monthsSaved % 12;
  const interestSavedCents = Math.max(
    0,
    standardRun.totalInterestCents - acceleratedRun.totalInterestCents,
  );

  const loanBalance = fromCents(principalCents);

  return {
    ok: true,
    data: {
      loanBalance,
      annualRatePct: input.annualRatePct,
      remainingTermYears: input.remainingTermYears,
      termMonths,
      extraMonthly: fromCents(extraMonthlyCents),
      extraYearly: fromCents(extraYearlyCents),
      extraOneTime: fromCents(extraOneTimeCents),
      extraOneTimeMonth: input.extraOneTimeMonth,
      biweeklyMode: input.biweeklyMode,
      baseMonthlyPayment: fromCents(standardRun.basePaymentCents),
      biweeklyHalfPayment: fromCents(Math.round(standardRun.basePaymentCents / 2)),
      biweeklyAnnualExtra: input.biweeklyMode ? fromCents(standardRun.basePaymentCents) : 0,
      standardPayoffMonths,
      standardTotalInterest: fromCents(standardRun.totalInterestCents),
      standardTotalPaid: fromCents(standardRun.totalPaymentsCents),
      acceleratedPayoffMonths,
      acceleratedTotalInterest: fromCents(acceleratedRun.totalInterestCents),
      acceleratedTotalExtraPaid: fromCents(acceleratedRun.totalExtraCents),
      acceleratedTotalPaid: fromCents(acceleratedRun.totalPaymentsCents),
      monthsSaved,
      yearsSavedWhole,
      monthsSavedRemainder,
      interestSaved: fromCents(interestSavedCents),
      balanceSeries: buildBalanceSeries(
        loanBalance,
        input.remainingTermYears,
        standardYearlySchedule,
        yearlySchedule,
      ),
      standardYearlySchedule,
      monthlySchedule: acceleratedRun.rows,
      yearlySchedule,
    },
  };
}

/** Field delimiter and decimal separator for the CSV. Spreadsheets that use ';' also expect decimal commas. */
export type CsvLayout = {
  delimiter: ',' | ';';
  decimal: '.' | ',';
};

const COMMA_CSV_LAYOUT: CsvLayout = { delimiter: ',', decimal: '.' };

function escapeCsvCell(value: string, delimiter: ',' | ';'): string {
  if (value.includes(delimiter) || /["\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function buildScheduleCsv(
  rows: MonthlyRow[],
  headers: CsvHeaders,
  layout: CsvLayout = COMMA_CSV_LAYOUT,
): string {
  const money = (amount: number) => amount.toFixed(2).replace('.', layout.decimal);
  const toLine = (cells: string[]) =>
    cells.map((cell) => escapeCsvCell(cell, layout.delimiter)).join(layout.delimiter);

  const lines: string[] = [
    toLine([
      headers.month,
      headers.year,
      headers.startingBalance,
      headers.basePayment,
      headers.extraPayment,
      headers.totalPayment,
      headers.principal,
      headers.interest,
      headers.endingBalance,
    ]),
  ];

  for (const row of rows) {
    lines.push(
      toLine([
        String(row.month),
        String(row.year),
        money(row.startingBalance),
        money(row.basePayment),
        money(row.extraPayment),
        money(row.totalPayment),
        money(row.principal),
        money(row.interest),
        money(row.endingBalance),
      ]),
    );
  }

  return lines.join('\r\n');
}
