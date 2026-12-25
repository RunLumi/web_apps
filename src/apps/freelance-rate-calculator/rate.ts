import type { CsvLayout } from '../../lib/i18n/format';

export type SolveMode = 'target-to-rate' | 'rate-to-income';
export type RateUnit = 'hourly' | 'day';

export type FreelanceRateInput = {
  mode: SolveMode;
  targetNetIncome: number;
  rateUnit: RateUnit;
  inputRate: number;
  annualExpenses: number;
  taxRatePct: number;
  profitBufferPct: number;
  workingWeeks: number;
  hoursPerWeek: number;
  billablePct: number;
  hoursPerDay: number;
};

export type RateError =
  | 'invalidNumber'
  | 'targetNetRange'
  | 'inputRateRange'
  | 'expensesRange'
  | 'taxRateRange'
  | 'profitBufferRange'
  | 'workingWeeksRange'
  | 'hoursPerWeekRange'
  | 'billablePctRange'
  | 'hoursPerDayRange';

export type RateResult<T> = { ok: true; data: T } | { ok: false; error: RateError };

export type UtilizationRow = {
  billablePct: number;
  billableHoursPerYear: number;
  billableDaysPerYear: number;
  weeklyBillableHours: number;
  hourlyRate: number;
  dayRate: number;
  annualGrossRevenue: number;
  annualNetTakeHome: number;
  monthlyNetTakeHome: number;
  isSelected: boolean;
};

export type FreelanceRateOutput = {
  mode: SolveMode;
  rateUnit: RateUnit;
  hourlyRate: number;
  dayRate: number;
  minimumHourlyRate: number;
  minimumDayRate: number;
  annualGrossRevenue: number;
  monthlyGrossRevenue: number;
  recommendedMonthlyRetainer: number;
  annualNetTakeHome: number;
  monthlyNetTakeHome: number;
  annualTaxReserve: number;
  monthlyTaxReserve: number;
  annualExpenses: number;
  annualProfitBuffer: number;
  preTaxIncome: number;
  salariedPreTaxHourly: number;
  equivalentSalaryMultiple: number;
  totalWorkingHoursPerYear: number;
  billableHoursPerYear: number;
  nonBillableHoursPerYear: number;
  billableDaysPerYear: number;
  weeklyBillableHours: number;
  isNetLoss: boolean;
  sensitivityMatrix: UtilizationRow[];
};

export type CsvLabels = {
  metricCol: string;
  valueCol: string;
  modeRow: string;
  modeTargetToRate: string;
  modeRateToIncome: string;
  hourlyRateRow: string;
  dayRateRow: string;
  monthlyRetainerRow: string;
  annualGrossRow: string;
  annualNetRow: string;
  monthlyNetRow: string;
  annualTaxRow: string;
  annualExpensesRow: string;
  annualBufferRow: string;
  billableHoursRow: string;
  billableDaysRow: string;
  nonBillableHoursRow: string;
  salaryMultipleRow: string;
  utilizationCol: string;
  billableHoursCol: string;
  billableDaysCol: string;
  weeklyBillableCol: string;
  hourlyCol: string;
  dayCol: string;
  grossRevenueCol: string;
  netTakeHomeCol: string;
  monthlyNetCol: string;
};

export type RateSwap = { from: string; unit: RateUnit; to: string; hoursPerDay: string };

/**
 * Converts the entered rate when the hourly/day toggle changes. Switching straight back restores
 * the typed value, so cent rounding does not drift (100/day at 3 h is 33.33/h, not 99.99/day).
 */
export function switchRateUnit(
  rate: string,
  nextUnit: RateUnit,
  hoursPerDay: string,
  last?: RateSwap,
): { rate: string; swap?: RateSwap } {
  const value = rate.trim() === '' ? Number.NaN : Number(rate);
  const hours = Number(hoursPerDay);
  const usableDay = hours > LIMITS.minHoursPerDayExclusive && hours <= LIMITS.maxHoursPerDay;
  if (!Number.isFinite(value) || !usableDay) return { rate };

  const unit: RateUnit = nextUnit === 'day' ? 'hourly' : 'day';
  const restores = last?.unit === nextUnit && last.to === rate && last.hoursPerDay === hoursPerDay;
  const converted = nextUnit === 'day' ? value * hours : value / hours;
  const next = restores ? last.from : String(Math.round(converted * 100) / 100);
  return { rate: next, swap: { from: rate, unit, to: next, hoursPerDay } };
}

export const FULL_TIME_SALARIED_HOURS = 2080;
export const UTILIZATION_LEVELS = [50, 60, 65, 75, 85] as const;

export const LIMITS = {
  minTargetNet: 0,
  maxTargetNet: 10_000_000,
  minInputRate: 0,
  maxInputRate: 100_000,
  minExpenses: 0,
  maxExpenses: 5_000_000,
  minTaxPct: 0,
  maxTaxPctExclusive: 90,
  minProfitBufferPct: 0,
  maxProfitBufferPct: 200,
  minWorkingWeeksExclusive: 0,
  maxWorkingWeeks: 52,
  minHoursPerWeekExclusive: 0,
  maxHoursPerWeek: 100,
  minBillablePctExclusive: 0,
  maxBillablePct: 100,
  minHoursPerDayExclusive: 0,
  maxHoursPerDay: 24,
} as const;

export const DEFAULT_INPUT: FreelanceRateInput = {
  mode: 'target-to-rate',
  targetNetIncome: 90_000,
  rateUnit: 'hourly',
  inputRate: 150,
  annualExpenses: 8_000,
  taxRatePct: 28,
  profitBufferPct: 10,
  workingWeeks: 46,
  hoursPerWeek: 40,
  billablePct: 65,
  hoursPerDay: 8,
};

function validateInput(input: FreelanceRateInput): RateError | null {
  const numericValues = [
    input.annualExpenses,
    input.taxRatePct,
    input.profitBufferPct,
    input.workingWeeks,
    input.hoursPerWeek,
    input.billablePct,
    input.hoursPerDay,
    input.mode === 'target-to-rate' ? input.targetNetIncome : input.inputRate,
  ];
  if (!numericValues.every((value) => Number.isFinite(value))) {
    return 'invalidNumber';
  }

  if (input.mode === 'target-to-rate') {
    if (input.targetNetIncome < LIMITS.minTargetNet || input.targetNetIncome > LIMITS.maxTargetNet) {
      return 'targetNetRange';
    }
  } else if (input.inputRate < LIMITS.minInputRate || input.inputRate > LIMITS.maxInputRate) {
    return 'inputRateRange';
  }

  if (input.annualExpenses < LIMITS.minExpenses || input.annualExpenses > LIMITS.maxExpenses) {
    return 'expensesRange';
  }
  if (input.taxRatePct < LIMITS.minTaxPct || input.taxRatePct >= LIMITS.maxTaxPctExclusive) {
    return 'taxRateRange';
  }
  if (
    input.profitBufferPct < LIMITS.minProfitBufferPct ||
    input.profitBufferPct > LIMITS.maxProfitBufferPct
  ) {
    return 'profitBufferRange';
  }
  if (
    input.workingWeeks <= LIMITS.minWorkingWeeksExclusive ||
    input.workingWeeks > LIMITS.maxWorkingWeeks
  ) {
    return 'workingWeeksRange';
  }
  if (
    input.hoursPerWeek <= LIMITS.minHoursPerWeekExclusive ||
    input.hoursPerWeek > LIMITS.maxHoursPerWeek
  ) {
    return 'hoursPerWeekRange';
  }
  if (
    input.billablePct <= LIMITS.minBillablePctExclusive ||
    input.billablePct > LIMITS.maxBillablePct
  ) {
    return 'billablePctRange';
  }
  if (
    input.hoursPerDay <= LIMITS.minHoursPerDayExclusive ||
    input.hoursPerDay > LIMITS.maxHoursPerDay
  ) {
    return 'hoursPerDayRange';
  }

  return null;
}

const ERROR_FIELDS = {
  targetNetRange: 'targetNetIncome',
  inputRateRange: 'inputRate',
  expensesRange: 'annualExpenses',
  taxRateRange: 'taxRatePct',
  profitBufferRange: 'profitBufferPct',
  workingWeeksRange: 'workingWeeks',
  hoursPerWeekRange: 'hoursPerWeek',
  billablePctRange: 'billablePct',
  hoursPerDayRange: 'hoursPerDay',
} as const;

type ErrorField = (typeof ERROR_FIELDS)[keyof typeof ERROR_FIELDS];

/** Names the input behind the current error, so the page can mark it. */
export function invalidField(input: FreelanceRateInput): ErrorField | null {
  const error = validateInput(input);
  if (error === null) return null;
  if (error !== 'invalidNumber') return ERROR_FIELDS[error];
  const unused = input.mode === 'target-to-rate' ? 'inputRate' : 'targetNetIncome';
  const bad = Object.values(ERROR_FIELDS).find(
    (field) => field !== unused && !Number.isFinite(input[field]),
  );
  return bad ?? null;
}

function computeFromGross(
  grossRevenue: number,
  annualExpenses: number,
  taxRate: number,
  profitBufferRate: number,
) {
  const subtotalBeforeBuffer = grossRevenue / (1 + profitBufferRate);
  const annualProfitBuffer = grossRevenue - subtotalBeforeBuffer;
  const difference = subtotalBeforeBuffer - annualExpenses;
  // Float noise at exact break-even must not read as a loss (or print "-0.00").
  const preTaxIncome = Math.abs(difference) < 0.005 ? 0 : difference;
  const annualTaxReserve = preTaxIncome > 0 ? preTaxIncome * taxRate : 0;
  const annualNetTakeHome = preTaxIncome > 0 ? preTaxIncome - annualTaxReserve : preTaxIncome;
  return {
    annualProfitBuffer,
    preTaxIncome,
    annualTaxReserve,
    annualNetTakeHome,
  };
}

/**
 * Calculates freelance hourly/day rates from a target annual net income,
 * or reverses an hourly/day rate into projected annual and monthly income.
 *
 * Forward formula:
 *   grossRevenue = (targetNet / (1 - taxRate) + expenses) * (1 + profitBuffer)
 */
export function calculateFreelanceRate(
  input: FreelanceRateInput,
): RateResult<FreelanceRateOutput> {
  const error = validateInput(input);
  if (error !== null) {
    return { ok: false, error };
  }

  const taxRate = input.taxRatePct / 100;
  const profitBufferRate = input.profitBufferPct / 100;
  const billableRatio = input.billablePct / 100;

  const totalWorkingHoursPerYear = input.workingWeeks * input.hoursPerWeek;
  const billableHoursPerYear = totalWorkingHoursPerYear * billableRatio;
  const nonBillableHoursPerYear = totalWorkingHoursPerYear - billableHoursPerYear;
  const billableDaysPerYear = billableHoursPerYear / input.hoursPerDay;
  const weeklyBillableHours = input.hoursPerWeek * billableRatio;

  let hourlyRate: number;
  let dayRate: number;
  let annualGrossRevenue: number;
  let annualNetTakeHome: number;
  let annualTaxReserve: number;
  let annualProfitBuffer: number;
  let preTaxIncome: number;

  if (input.mode === 'target-to-rate') {
    annualNetTakeHome = input.targetNetIncome;
    preTaxIncome = input.targetNetIncome / (1 - taxRate);
    annualTaxReserve = preTaxIncome - input.targetNetIncome;
    const subtotalBeforeBuffer = preTaxIncome + input.annualExpenses;
    annualGrossRevenue = subtotalBeforeBuffer * (1 + profitBufferRate);
    annualProfitBuffer = annualGrossRevenue - subtotalBeforeBuffer;
    hourlyRate = annualGrossRevenue / billableHoursPerYear;
    dayRate = hourlyRate * input.hoursPerDay;
  } else {
    hourlyRate =
      input.rateUnit === 'hourly' ? input.inputRate : input.inputRate / input.hoursPerDay;
    dayRate = hourlyRate * input.hoursPerDay;
    annualGrossRevenue = hourlyRate * billableHoursPerYear;
    const reversed = computeFromGross(
      annualGrossRevenue,
      input.annualExpenses,
      taxRate,
      profitBufferRate,
    );
    annualProfitBuffer = reversed.annualProfitBuffer;
    preTaxIncome = reversed.preTaxIncome;
    annualTaxReserve = reversed.annualTaxReserve;
    annualNetTakeHome = reversed.annualNetTakeHome;
  }

  const salariedPreTaxHourly = preTaxIncome > 0 ? preTaxIncome / FULL_TIME_SALARIED_HOURS : 0;
  const equivalentSalaryMultiple =
    salariedPreTaxHourly > 0 ? hourlyRate / salariedPreTaxHourly : 0;

  const sensitivityMatrix: UtilizationRow[] = UTILIZATION_LEVELS.map((pct) => {
    const ratio = pct / 100;
    const rowBillableHours = totalWorkingHoursPerYear * ratio;
    const rowBillableDays = rowBillableHours / input.hoursPerDay;
    const rowWeeklyBillable = input.hoursPerWeek * ratio;

    if (input.mode === 'target-to-rate') {
      const rowHourly = annualGrossRevenue / rowBillableHours;
      const rowDay = rowHourly * input.hoursPerDay;
      return {
        billablePct: pct,
        billableHoursPerYear: rowBillableHours,
        billableDaysPerYear: rowBillableDays,
        weeklyBillableHours: rowWeeklyBillable,
        hourlyRate: rowHourly,
        dayRate: rowDay,
        annualGrossRevenue,
        annualNetTakeHome,
        monthlyNetTakeHome: annualNetTakeHome / 12,
        isSelected: Math.abs(input.billablePct - pct) < 0.001,
      };
    }

    const rowGross = hourlyRate * rowBillableHours;
    const rowIncome = computeFromGross(rowGross, input.annualExpenses, taxRate, profitBufferRate);
    return {
      billablePct: pct,
      billableHoursPerYear: rowBillableHours,
      billableDaysPerYear: rowBillableDays,
      weeklyBillableHours: rowWeeklyBillable,
      hourlyRate,
      dayRate,
      annualGrossRevenue: rowGross,
      annualNetTakeHome: rowIncome.annualNetTakeHome,
      monthlyNetTakeHome: rowIncome.annualNetTakeHome / 12,
      isSelected: Math.abs(input.billablePct - pct) < 0.001,
    };
  });

  return {
    ok: true,
    data: {
      mode: input.mode,
      rateUnit: input.rateUnit,
      hourlyRate,
      dayRate,
      minimumHourlyRate: hourlyRate,
      minimumDayRate: dayRate,
      annualGrossRevenue,
      monthlyGrossRevenue: annualGrossRevenue / 12,
      recommendedMonthlyRetainer: annualGrossRevenue / 12,
      annualNetTakeHome,
      monthlyNetTakeHome: annualNetTakeHome / 12,
      annualTaxReserve,
      monthlyTaxReserve: annualTaxReserve / 12,
      annualExpenses: input.annualExpenses,
      annualProfitBuffer,
      preTaxIncome,
      salariedPreTaxHourly,
      equivalentSalaryMultiple,
      totalWorkingHoursPerYear,
      billableHoursPerYear,
      nonBillableHoursPerYear,
      billableDaysPerYear,
      weeklyBillableHours,
      isNetLoss: annualNetTakeHome < 0,
      sensitivityMatrix,
    },
  };
}

/**
 * Escapes a single CSV field according to RFC-4180.
 */
export function escapeCsvCell(value: string | number, delimiter = ','): string {
  const str = String(value);
  if (str.includes(delimiter) || /["\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Builds an RFC-4180 CSV containing the rate summary and utilization sensitivity matrix.
 */
export function buildRateCsv(
  data: FreelanceRateOutput,
  labels: CsvLabels,
  layout: CsvLayout = { delimiter: ',', decimal: '.' },
): string {
  const formatCsvNumber = (value: number, decimals = 2) =>
    value.toFixed(decimals).replace('.', layout.decimal);
  const rows: (string | number)[][] = [
    [labels.metricCol, labels.valueCol],
    [
      labels.modeRow,
      data.mode === 'target-to-rate' ? labels.modeTargetToRate : labels.modeRateToIncome,
    ],
    [labels.hourlyRateRow, formatCsvNumber(data.hourlyRate)],
    [labels.dayRateRow, formatCsvNumber(data.dayRate)],
    [labels.monthlyRetainerRow, formatCsvNumber(data.recommendedMonthlyRetainer)],
    [labels.annualGrossRow, formatCsvNumber(data.annualGrossRevenue)],
    [labels.annualNetRow, formatCsvNumber(data.annualNetTakeHome)],
    [labels.monthlyNetRow, formatCsvNumber(data.monthlyNetTakeHome)],
    [labels.annualTaxRow, formatCsvNumber(data.annualTaxReserve)],
    [labels.annualExpensesRow, formatCsvNumber(data.annualExpenses)],
    [labels.annualBufferRow, formatCsvNumber(data.annualProfitBuffer)],
    [labels.billableHoursRow, formatCsvNumber(data.billableHoursPerYear, 1)],
    [labels.billableDaysRow, formatCsvNumber(data.billableDaysPerYear, 2)],
    [labels.nonBillableHoursRow, formatCsvNumber(data.nonBillableHoursPerYear, 1)],
    // 0 means there is no pre-tax income to compare with; the page hides the row then.
    [
      labels.salaryMultipleRow,
      data.equivalentSalaryMultiple > 0 ? formatCsvNumber(data.equivalentSalaryMultiple, 2) : '',
    ],
    [],
    [
      labels.utilizationCol,
      labels.billableHoursCol,
      labels.billableDaysCol,
      labels.weeklyBillableCol,
      labels.hourlyCol,
      labels.dayCol,
      labels.grossRevenueCol,
      labels.netTakeHomeCol,
      labels.monthlyNetCol,
    ],
    ...data.sensitivityMatrix.map((row) => [
      `${row.billablePct}%`,
      formatCsvNumber(row.billableHoursPerYear, 1),
      formatCsvNumber(row.billableDaysPerYear, 2),
      formatCsvNumber(row.weeklyBillableHours, 1),
      formatCsvNumber(row.hourlyRate),
      formatCsvNumber(row.dayRate),
      formatCsvNumber(row.annualGrossRevenue),
      formatCsvNumber(row.annualNetTakeHome),
      formatCsvNumber(row.monthlyNetTakeHome),
    ]),
  ];

  return rows
    .map((row) => row.map((cell) => escapeCsvCell(cell, layout.delimiter)).join(layout.delimiter))
    .join('\r\n');
}
