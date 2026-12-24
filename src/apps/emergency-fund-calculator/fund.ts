export const TARGET_MONTH_PRESETS = [3, 6, 9, 12] as const;
export const MAX_SIMULATION_MONTHS = 600;
export const MIN_TARGET_MONTHS = 1;
export const MAX_TARGET_MONTHS = 24;
export const MAX_EXPENSE_AMOUNT = 100_000_000;
export const MAX_SAVINGS_AMOUNT = 1_000_000_000;
export const MAX_APY_PCT = 50;
export const COVERAGE_MILESTONES = [1, 3, 6, 9, 12, 18, 24] as const;

export const EXPENSE_FIELDS = [
  'housing',
  'utilities',
  'groceries',
  'transport',
  'insurance',
  'debt',
  'other',
] as const;

export type ExpenseField = (typeof EXPENSE_FIELDS)[number];

export type FundExpenses = Record<ExpenseField, number>;

export type FundInput = FundExpenses & {
  targetMonths: number;
  currentSavings: number;
  monthlyContribution: number;
  apyPct: number;
  startMonth?: string;
};

export type FundErrorCode =
  | 'invalidNumber'
  | 'negativeValue'
  | 'expenseOutOfRange'
  | 'savingsOutOfRange'
  | 'zeroExpenses'
  | 'invalidTargetMonths'
  | 'invalidApy'
  | 'invalidStartMonth';

export type FundScheduleRow = {
  month: number;
  date: string | null;
  monthlyContribution: number;
  monthlyInterest: number;
  totalContributions: number;
  totalInterest: number;
  balance: number;
  coverageMonths: number;
};

export type FundMilestone = {
  month: number;
  date: string | null;
  totalContributions: number;
  totalInterest: number;
  balance: number;
  coverageMonths: number;
  milestoneMonths: number | null;
  isStart: boolean;
  isGoal: boolean;
};

export type FundResult = {
  monthlyEssentials: number;
  targetMonths: number;
  targetFund: number;
  currentSavings: number;
  currentCoverageMonths: number;
  fundingPercent: number;
  rawFundingPercent: number;
  remainingGap: number;
  alreadyFunded: boolean;
  reachable: boolean;
  cappedAtMaxMonths: boolean;
  monthsToGoal: number | null;
  projectedDate: string | null;
  totalContributions: number;
  totalInterestEarned: number;
  finalBalance: number;
  milestones: FundMilestone[];
  schedule: FundScheduleRow[];
};

export type FundCalculation = { ok: true; result: FundResult } | { ok: false; error: FundErrorCode };

export const DEFAULT_FUND_INPUT: FundInput = {
  housing: 1500,
  utilities: 250,
  groceries: 450,
  transport: 250,
  insurance: 200,
  debt: 150,
  other: 200,
  targetMonths: 6,
  currentSavings: 6000,
  monthlyContribution: 500,
  apyPct: 4,
  startMonth: '',
};

const START_MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const EPSILON = 1e-9;

export function isValidStartMonth(value: string): boolean {
  return START_MONTH_RE.test(value);
}

export function addMonthsToYearMonth(startMonth: string, offset: number): string {
  const [yearStr, monthStr] = startMonth.split('-');
  const totalMonths = Number(yearStr) * 12 + (Number(monthStr) - 1) + offset;
  const year = Math.floor(totalMonths / 12);
  const month = (totalMonths % 12) + 1;
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}`;
}

export function sumMonthlyEssentials(expenses: FundExpenses): number {
  let total = 0;
  for (const field of EXPENSE_FIELDS) {
    total += expenses[field];
  }
  return total;
}

export function validateFundInput(input: FundInput): FundErrorCode | null {
  for (const field of EXPENSE_FIELDS) {
    const val = input[field];
    if (!Number.isFinite(val)) return 'invalidNumber';
    if (val < 0) return 'negativeValue';
    if (val > MAX_EXPENSE_AMOUNT) return 'expenseOutOfRange';
  }

  const numericFields = [
    input.currentSavings,
    input.monthlyContribution,
    input.apyPct,
    input.targetMonths,
  ];
  for (const val of numericFields) {
    if (!Number.isFinite(val)) return 'invalidNumber';
  }

  if (input.currentSavings < 0 || input.monthlyContribution < 0 || input.apyPct < 0) {
    return 'negativeValue';
  }

  if (input.currentSavings > MAX_SAVINGS_AMOUNT || input.monthlyContribution > MAX_SAVINGS_AMOUNT) {
    return 'savingsOutOfRange';
  }

  if (
    !Number.isInteger(input.targetMonths) ||
    input.targetMonths < MIN_TARGET_MONTHS ||
    input.targetMonths > MAX_TARGET_MONTHS
  ) {
    return 'invalidTargetMonths';
  }

  if (input.apyPct > MAX_APY_PCT) {
    return 'invalidApy';
  }

  const startMonth = (input.startMonth ?? '').trim();
  if (startMonth !== '' && !isValidStartMonth(startMonth)) {
    return 'invalidStartMonth';
  }

  if (sumMonthlyEssentials(input) <= 0) {
    return 'zeroExpenses';
  }

  return null;
}

function getCheckpointStep(months: number): number {
  if (months <= 12) return 1;
  if (months <= 24) return 3;
  if (months <= 60) return 6;
  return 12;
}

function buildMilestones(
  currentSavings: number,
  monthlyEssentials: number,
  targetMonths: number,
  startMonth: string | null,
  schedule: FundScheduleRow[],
  monthsToGoal: number | null,
): FundMilestone[] {
  const byMonth = new Map<number, FundMilestone>();

  const startCoverage = currentSavings / monthlyEssentials;
  byMonth.set(0, {
    month: 0,
    date: startMonth ? addMonthsToYearMonth(startMonth, 0) : null,
    totalContributions: 0,
    totalInterest: 0,
    balance: currentSavings,
    coverageMonths: startCoverage,
    milestoneMonths: null,
    isStart: true,
    isGoal: monthsToGoal === 0,
  });

  if (schedule.length === 0) {
    return Array.from(byMonth.values());
  }

  const pendingThresholds = COVERAGE_MILESTONES.filter(
    (m) => m <= targetMonths && m > startCoverage + EPSILON,
  );
  let nextThresholdIdx = 0;

  const checkpointStep = getCheckpointStep(monthsToGoal ?? schedule.length);
  const maxShownMonth = monthsToGoal ?? Math.min(schedule.length, 60);

  for (const row of schedule) {
    let crossedMilestone: number | null = null;
    while (
      nextThresholdIdx < pendingThresholds.length &&
      row.coverageMonths >= pendingThresholds[nextThresholdIdx] - EPSILON
    ) {
      crossedMilestone = pendingThresholds[nextThresholdIdx];
      nextThresholdIdx += 1;
    }

    const isGoal = monthsToGoal !== null && row.month === monthsToGoal;
    const isCheckpoint =
      row.month <= maxShownMonth &&
      (row.month % checkpointStep === 0 || (monthsToGoal === null && row.month === maxShownMonth));

    if (crossedMilestone !== null || isGoal || isCheckpoint) {
      byMonth.set(row.month, {
        month: row.month,
        date: row.date,
        totalContributions: row.totalContributions,
        totalInterest: row.totalInterest,
        balance: row.balance,
        coverageMonths: row.coverageMonths,
        milestoneMonths: crossedMilestone,
        isStart: false,
        isGoal,
      });
    }
  }

  return Array.from(byMonth.values()).sort((a, b) => a.month - b.month);
}

export function calculateEmergencyFund(input: FundInput): FundCalculation {
  const error = validateFundInput(input);
  if (error) {
    return { ok: false, error };
  }

  const startMonthRaw = (input.startMonth ?? '').trim();
  const startMonth = startMonthRaw === '' ? null : startMonthRaw;

  const monthlyEssentials = sumMonthlyEssentials(input);
  const targetFund = monthlyEssentials * input.targetMonths;
  const currentCoverageMonths = input.currentSavings / monthlyEssentials;
  const rawFundingPercent = (input.currentSavings / targetFund) * 100;
  const fundingPercent = Math.min(100, rawFundingPercent);
  const remainingGap = Math.max(0, targetFund - input.currentSavings);
  const alreadyFunded = input.currentSavings >= targetFund - EPSILON;

  if (alreadyFunded) {
    const milestones = buildMilestones(
      input.currentSavings,
      monthlyEssentials,
      input.targetMonths,
      startMonth,
      [],
      0,
    );
    return {
      ok: true,
      result: {
        monthlyEssentials,
        targetMonths: input.targetMonths,
        targetFund,
        currentSavings: input.currentSavings,
        currentCoverageMonths,
        fundingPercent: 100,
        rawFundingPercent,
        remainingGap: 0,
        alreadyFunded: true,
        reachable: true,
        cappedAtMaxMonths: false,
        monthsToGoal: 0,
        projectedDate: startMonth,
        totalContributions: 0,
        totalInterestEarned: 0,
        finalBalance: input.currentSavings,
        milestones,
        schedule: [],
      },
    };
  }

  const monthlyRate = input.apyPct / 100 / 12;
  const canGrow = input.monthlyContribution > 0 || (input.currentSavings > 0 && monthlyRate > 0);

  if (!canGrow) {
    const milestones = buildMilestones(
      input.currentSavings,
      monthlyEssentials,
      input.targetMonths,
      startMonth,
      [],
      null,
    );
    return {
      ok: true,
      result: {
        monthlyEssentials,
        targetMonths: input.targetMonths,
        targetFund,
        currentSavings: input.currentSavings,
        currentCoverageMonths,
        fundingPercent,
        rawFundingPercent,
        remainingGap,
        alreadyFunded: false,
        reachable: false,
        cappedAtMaxMonths: false,
        monthsToGoal: null,
        projectedDate: null,
        totalContributions: 0,
        totalInterestEarned: 0,
        finalBalance: input.currentSavings,
        milestones,
        schedule: [],
      },
    };
  }

  let balance = input.currentSavings;
  let totalContributions = 0;
  let totalInterestEarned = 0;
  let monthsToGoal: number | null = null;
  const schedule: FundScheduleRow[] = [];

  for (let month = 1; month <= MAX_SIMULATION_MONTHS; month += 1) {
    const monthlyInterest = balance * monthlyRate;
    const monthlyContribution = input.monthlyContribution;
    balance += monthlyInterest + monthlyContribution;
    totalContributions += monthlyContribution;
    totalInterestEarned += monthlyInterest;

    schedule.push({
      month,
      date: startMonth ? addMonthsToYearMonth(startMonth, month) : null,
      monthlyContribution,
      monthlyInterest,
      totalContributions,
      totalInterest: totalInterestEarned,
      balance,
      coverageMonths: balance / monthlyEssentials,
    });

    if (balance >= targetFund - EPSILON) {
      monthsToGoal = month;
      break;
    }
  }

  const reachable = monthsToGoal !== null;
  const projectedDate =
    monthsToGoal !== null && startMonth ? addMonthsToYearMonth(startMonth, monthsToGoal) : null;

  const milestones = buildMilestones(
    input.currentSavings,
    monthlyEssentials,
    input.targetMonths,
    startMonth,
    schedule,
    monthsToGoal,
  );

  return {
    ok: true,
    result: {
      monthlyEssentials,
      targetMonths: input.targetMonths,
      targetFund,
      currentSavings: input.currentSavings,
      currentCoverageMonths,
      fundingPercent,
      rawFundingPercent,
      remainingGap,
      alreadyFunded: false,
      reachable,
      cappedAtMaxMonths: !reachable,
      monthsToGoal,
      projectedDate,
      totalContributions,
      totalInterestEarned,
      finalBalance: balance,
      milestones,
      schedule,
    },
  };
}

/**
 * Funding percentage rounded for display. A plan with a remaining gap never rounds up to 100%.
 */
export function displayFundingPercent(
  result: Pick<FundResult, 'alreadyFunded' | 'fundingPercent'>,
  digits: number,
): number {
  if (result.alreadyFunded) return 100;
  const scale = 10 ** digits;
  return Math.min(Math.round(result.fundingPercent * scale), 100 * scale - 1) / scale;
}

/**
 * Months of cover rounded down to one decimal for display, so a plan never shows a
 * month threshold (such as 6.0) before the balance actually reaches it.
 */
export function displayCoverageMonths(months: number): number {
  return Math.floor(months * 10 + 1e-6) / 10;
}

export type FundSummaryLabels = {
  title: string;
  monthlyEssentials: string;
  targetCoverage: string;
  targetFund: string;
  currentSavings: string;
  currentRunway: string;
  remainingGap: string;
  monthlyContribution: string;
  apyRate: string;
  monthsToGoal: string;
  projectedDate: string;
  totalContributions: string;
  interestEarned: string;
  finalBalance: string;
  alreadyFunded: string;
  unreachable: string;
  cappedWarning: string;
  monthsUnit: string;
};

export type FundSummaryFormatters = {
  money: (value: number) => string;
  decimal: (value: number, digits?: number) => string;
  percent: (pct: number) => string;
  date: (yearMonth: string) => string;
};

export function buildFundSummary(
  input: FundInput,
  result: FundResult,
  labels: FundSummaryLabels,
  fmt: FundSummaryFormatters,
): string {
  const lines = [
    labels.title,
    `${labels.monthlyEssentials}: ${fmt.money(result.monthlyEssentials)}`,
    `${labels.targetCoverage}: ${result.targetMonths} ${labels.monthsUnit}`,
    `${labels.targetFund}: ${fmt.money(result.targetFund)}`,
    `${labels.currentSavings}: ${fmt.money(result.currentSavings)}`,
    `${labels.currentRunway}: ${fmt.decimal(displayCoverageMonths(result.currentCoverageMonths), 1)} ${labels.monthsUnit}`,
    `${labels.remainingGap}: ${fmt.money(result.remainingGap)}`,
    `${labels.monthlyContribution}: ${fmt.money(input.monthlyContribution)}`,
    `${labels.apyRate}: ${fmt.percent(input.apyPct)}`,
  ];

  if (result.alreadyFunded) {
    lines.push(`${labels.monthsToGoal}: 0 ${labels.monthsUnit} (${labels.alreadyFunded})`);
  } else if (result.reachable && result.monthsToGoal !== null) {
    lines.push(`${labels.monthsToGoal}: ${result.monthsToGoal} ${labels.monthsUnit}`);
    if (result.projectedDate) {
      lines.push(`${labels.projectedDate}: ${fmt.date(result.projectedDate)}`);
    }
    lines.push(`${labels.totalContributions}: ${fmt.money(result.totalContributions)}`);
    lines.push(`${labels.interestEarned}: ${fmt.money(result.totalInterestEarned)}`);
    lines.push(`${labels.finalBalance}: ${fmt.money(result.finalBalance)}`);
  } else if (result.cappedAtMaxMonths) {
    lines.push(`${labels.monthsToGoal}: ${labels.cappedWarning}`);
  } else {
    lines.push(`${labels.monthsToGoal}: ${labels.unreachable}`);
  }

  return lines.join('\n');
}
