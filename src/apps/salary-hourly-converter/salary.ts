export type PayPeriod =
  'hourly' | 'daily' | 'weekly' | 'biweekly' | 'semimonthly' | 'monthly' | 'annual';

export const PAY_PERIODS: readonly PayPeriod[] = [
  'hourly',
  'daily',
  'weekly',
  'biweekly',
  'semimonthly',
  'monthly',
  'annual',
];

export type SalaryInput = {
  amount: number;
  period: PayPeriod;
  hoursPerWeek: number;
  daysPerWeek: number;
  weeksPerYear: number;
  unpaidVacationDays: number;
  unpaidHolidays: number;
  paidPtoDays: number;
  paidHolidays: number;
};

export type PeriodBreakdown = Record<PayPeriod, number>;

export type SalaryErrorCode =
  | 'invalidNumber'
  | 'invalidPeriod'
  | 'amountRange'
  | 'hoursPerWeekRange'
  | 'daysPerWeekRange'
  | 'weeksPerYearRange'
  | 'hoursPerDayExceeds24'
  | 'unpaidVacationRange'
  | 'unpaidHolidaysRange'
  | 'paidPtoRange'
  | 'paidHolidaysRange'
  | 'unpaidExceedsScheduledDays'
  | 'paidTimeOffExceedsPaidDays';

export type SalaryResultData = {
  input: SalaryInput;
  hoursPerDay: number;
  totalScheduledDays: number;
  totalScheduledHours: number;
  totalUnpaidDays: number;
  totalUnpaidHours: number;
  paidDays: number;
  paidHours: number;
  paidWeeks: number;
  totalPaidTimeOffDays: number;
  totalPaidTimeOffHours: number;
  actualWorkedDays: number;
  actualWorkedHours: number;
  hasUnpaidAdjustment: boolean;
  adjusted: PeriodBreakdown;
  unadjusted: PeriodBreakdown;
  differenceAnnual: number;
  differencePct: number;
  effectiveHourlyRate: number;
  effectiveDailyRate: number;
  effectivePremiumPct: number;
  divisors: PeriodBreakdown;
  unadjustedDivisors: PeriodBreakdown;
};

export type SalaryCalculationResult =
  { ok: true; data: SalaryResultData } | { ok: false; error: SalaryErrorCode };

export const STANDARD_WEEKS_PER_YEAR = 52;
export const BIWEEKLY_PERIODS_PER_YEAR = 26;
export const SEMIMONTHLY_PERIODS_PER_YEAR = 24;
export const MONTHS_PER_YEAR = 12;

// Absorbs float error: 1.1 weeks x 3 days is 3.3000000000000003, not 3.3.
const DAY_TOLERANCE = 1e-9;

export const LIMITS = {
  minAmount: 0,
  maxAmount: 100_000_000,
  minHoursPerWeek: 1,
  maxHoursPerWeek: 168,
  minDaysPerWeek: 1,
  maxDaysPerWeek: 7,
  minWeeksPerYear: 1,
  maxWeeksPerYear: 52,
  minDaysOff: 0,
  maxDaysOff: 365,
} as const;

export const DEFAULT_INPUT: SalaryInput = {
  amount: 50,
  period: 'hourly',
  hoursPerWeek: 40,
  daysPerWeek: 5,
  weeksPerYear: 52,
  unpaidVacationDays: 0,
  unpaidHolidays: 0,
  paidPtoDays: 15,
  paidHolidays: 10,
};

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function isPayPeriod(value: unknown): value is PayPeriod {
  return typeof value === 'string' && (PAY_PERIODS as readonly string[]).includes(value);
}

function buildBreakdown(annualAmount: number, divisors: PeriodBreakdown): PeriodBreakdown {
  return {
    hourly: annualAmount / divisors.hourly,
    daily: annualAmount / divisors.daily,
    weekly: annualAmount / divisors.weekly,
    biweekly: annualAmount / divisors.biweekly,
    semimonthly: annualAmount / divisors.semimonthly,
    monthly: annualAmount / divisors.monthly,
    annual: annualAmount / divisors.annual,
  };
}

export function calculateSalary(input: SalaryInput): SalaryCalculationResult {
  if (!isPayPeriod(input.period)) {
    return { ok: false, error: 'invalidPeriod' };
  }

  const numericValues = [
    input.amount,
    input.hoursPerWeek,
    input.daysPerWeek,
    input.weeksPerYear,
    input.unpaidVacationDays,
    input.unpaidHolidays,
    input.paidPtoDays,
    input.paidHolidays,
  ];
  if (numericValues.some((v) => !isFiniteNumber(v))) {
    return { ok: false, error: 'invalidNumber' };
  }

  if (input.amount < LIMITS.minAmount || input.amount > LIMITS.maxAmount) {
    return { ok: false, error: 'amountRange' };
  }
  if (input.hoursPerWeek < LIMITS.minHoursPerWeek || input.hoursPerWeek > LIMITS.maxHoursPerWeek) {
    return { ok: false, error: 'hoursPerWeekRange' };
  }
  if (input.daysPerWeek < LIMITS.minDaysPerWeek || input.daysPerWeek > LIMITS.maxDaysPerWeek) {
    return { ok: false, error: 'daysPerWeekRange' };
  }
  if (input.weeksPerYear < LIMITS.minWeeksPerYear || input.weeksPerYear > LIMITS.maxWeeksPerYear) {
    return { ok: false, error: 'weeksPerYearRange' };
  }

  const hoursPerDay = input.hoursPerWeek / input.daysPerWeek;
  if (hoursPerDay > 24 + 1e-9) {
    return { ok: false, error: 'hoursPerDayExceeds24' };
  }

  if (input.unpaidVacationDays < LIMITS.minDaysOff || input.unpaidVacationDays > LIMITS.maxDaysOff) {
    return { ok: false, error: 'unpaidVacationRange' };
  }
  if (input.unpaidHolidays < LIMITS.minDaysOff || input.unpaidHolidays > LIMITS.maxDaysOff) {
    return { ok: false, error: 'unpaidHolidaysRange' };
  }
  if (input.paidPtoDays < LIMITS.minDaysOff || input.paidPtoDays > LIMITS.maxDaysOff) {
    return { ok: false, error: 'paidPtoRange' };
  }
  if (input.paidHolidays < LIMITS.minDaysOff || input.paidHolidays > LIMITS.maxDaysOff) {
    return { ok: false, error: 'paidHolidaysRange' };
  }

  const totalScheduledDays = input.weeksPerYear * input.daysPerWeek;
  const totalScheduledHours = input.weeksPerYear * input.hoursPerWeek;
  const totalUnpaidDays = input.unpaidVacationDays + input.unpaidHolidays;
  const totalUnpaidHours = totalUnpaidDays * hoursPerDay;

  if (totalUnpaidDays >= totalScheduledDays - DAY_TOLERANCE) {
    return { ok: false, error: 'unpaidExceedsScheduledDays' };
  }

  const paidDays = totalScheduledDays - totalUnpaidDays;
  const paidHours = totalScheduledHours - totalUnpaidHours;
  const paidWeeks = paidDays / input.daysPerWeek;

  const totalPaidTimeOffDays = input.paidPtoDays + input.paidHolidays;
  const totalPaidTimeOffHours = totalPaidTimeOffDays * hoursPerDay;

  if (totalPaidTimeOffDays >= paidDays - DAY_TOLERANCE) {
    return { ok: false, error: 'paidTimeOffExceedsPaidDays' };
  }

  const actualWorkedDays = paidDays - totalPaidTimeOffDays;
  const actualWorkedHours = paidHours - totalPaidTimeOffHours;

  const divisors: PeriodBreakdown = {
    hourly: paidHours,
    daily: paidDays,
    weekly: paidWeeks,
    biweekly: BIWEEKLY_PERIODS_PER_YEAR,
    semimonthly: SEMIMONTHLY_PERIODS_PER_YEAR,
    monthly: MONTHS_PER_YEAR,
    annual: 1,
  };

  const adjustedAnnual = input.amount * divisors[input.period];
  const adjusted = buildBreakdown(adjustedAnnual, divisors);

  const unadjustedDivisors: PeriodBreakdown = {
    hourly: STANDARD_WEEKS_PER_YEAR * input.hoursPerWeek,
    daily: STANDARD_WEEKS_PER_YEAR * input.daysPerWeek,
    weekly: STANDARD_WEEKS_PER_YEAR,
    biweekly: BIWEEKLY_PERIODS_PER_YEAR,
    semimonthly: SEMIMONTHLY_PERIODS_PER_YEAR,
    monthly: MONTHS_PER_YEAR,
    annual: 1,
  };

  const unadjustedAnnual = adjusted.hourly * unadjustedDivisors.hourly;
  const unadjusted = buildBreakdown(unadjustedAnnual, unadjustedDivisors);

  const differenceAnnual = adjusted.annual - unadjusted.annual;
  const differencePct = unadjusted.annual > 0 ? (differenceAnnual / unadjusted.annual) * 100 : 0;

  const effectiveHourlyRate = adjusted.annual / actualWorkedHours;
  const effectiveDailyRate = adjusted.annual / actualWorkedDays;
  const effectivePremiumPct =
    adjusted.hourly > 0 ? ((effectiveHourlyRate - adjusted.hourly) / adjusted.hourly) * 100 : 0;

  const hasUnpaidAdjustment =
    totalUnpaidDays > 0 || Math.abs(input.weeksPerYear - STANDARD_WEEKS_PER_YEAR) > 1e-9;

  return {
    ok: true,
    data: {
      input: { ...input },
      hoursPerDay,
      totalScheduledDays,
      totalScheduledHours,
      totalUnpaidDays,
      totalUnpaidHours,
      paidDays,
      paidHours,
      paidWeeks,
      totalPaidTimeOffDays,
      totalPaidTimeOffHours,
      actualWorkedDays,
      actualWorkedHours,
      hasUnpaidAdjustment,
      adjusted,
      unadjusted,
      differenceAnnual,
      differencePct,
      effectiveHourlyRate,
      effectiveDailyRate,
      effectivePremiumPct,
      divisors,
      unadjustedDivisors,
    },
  };
}

export type SalaryCsvLabels = {
  metricCol: string;
  adjustedCol: string;
  unadjustedCol: string;
  differenceCol: string;
  periodLabels: Record<PayPeriod, string>;
  effectiveHourlyLabel: string;
  effectiveDailyLabel: string;
  paidHoursLabel: string;
  unpaidHoursLabel: string;
  paidTimeOffHoursLabel: string;
  actualWorkedHoursLabel: string;
};

/** Field delimiter and decimal separator for the CSV. Spreadsheets that use ';' also expect decimal commas. */
export type CsvLayout = {
  delimiter: ',' | ';';
  decimal: '.' | ',';
};

const COMMA_CSV_LAYOUT: CsvLayout = { delimiter: ',', decimal: '.' };

function csvCell(value: string | number, layout: CsvLayout): string {
  const str = typeof value === 'number' ? value.toFixed(2).replace('.', layout.decimal) : value;
  if (str.includes(layout.delimiter) || /["\r\n]/.test(str)) {
    return '"' + str.replaceAll('"', '""') + '"';
  }
  return str;
}

export function buildSalaryCsv(
  data: SalaryResultData,
  labels: SalaryCsvLabels,
  layout: CsvLayout = COMMA_CSV_LAYOUT,
): string {
  const rows: (string | number)[][] = [
    [labels.metricCol, labels.adjustedCol, labels.unadjustedCol, labels.differenceCol],
  ];

  for (const period of PAY_PERIODS) {
    rows.push([
      labels.periodLabels[period],
      data.adjusted[period],
      data.unadjusted[period],
      data.adjusted[period] - data.unadjusted[period],
    ]);
  }

  rows.push([labels.effectiveHourlyLabel, data.effectiveHourlyRate, '', '']);
  rows.push([labels.effectiveDailyLabel, data.effectiveDailyRate, '', '']);
  rows.push([
    labels.paidHoursLabel,
    data.paidHours,
    data.unadjustedDivisors.hourly,
    data.paidHours - data.unadjustedDivisors.hourly,
  ]);
  rows.push([labels.unpaidHoursLabel, data.totalUnpaidHours, 0, data.totalUnpaidHours]);
  rows.push([labels.paidTimeOffHoursLabel, data.totalPaidTimeOffHours, '', '']);
  rows.push([labels.actualWorkedHoursLabel, data.actualWorkedHours, '', '']);

  return rows.map((row) => row.map((cell) => csvCell(cell, layout)).join(layout.delimiter)).join('\r\n');
}
