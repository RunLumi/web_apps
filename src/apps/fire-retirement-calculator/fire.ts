export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'VND' | 'JPY';

export type CurrencyMeta = {
  code: CurrencyCode;
  symbol: string;
  decimals: number;
};

export const CURRENCIES: readonly CurrencyMeta[] = [
  { code: 'USD', symbol: '$', decimals: 0 },
  { code: 'EUR', symbol: '€', decimals: 0 },
  { code: 'GBP', symbol: '£', decimals: 0 },
  { code: 'VND', symbol: '₫', decimals: 0 },
  { code: 'JPY', symbol: '¥', decimals: 0 },
];

export const LIMITS = {
  minAge: 16,
  maxAge: 100,
  maxMoney: 1_000_000_000_000,
  minNominalReturnPct: -10,
  maxNominalReturnPct: 30,
  minInflationPct: -5,
  maxInflationPct: 25,
  minSwrPct: 1,
  maxSwrPct: 12,
  maxSimYears: 100,
  maxChartYears: 60,
} as const;

export const LEAN_MULTIPLIER = 0.75;
export const FAT_MULTIPLIER = 1.5;

export const SENSITIVITY_RATES: readonly number[] = [
  0.1, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5, 0.6, 0.65, 0.7, 0.75,
];

export type FireInput = {
  currency: CurrencyCode;
  currentAge: number;
  targetRetirementAge: number;
  annualIncome: number;
  currentExpenses: number;
  retirementExpenses: number;
  currentPortfolio: number;
  nominalReturnPct: number;
  inflationPct: number;
  swrPct: number;
  sideIncome: number;
};

export const DEFAULT_INPUT: FireInput = {
  currency: 'USD',
  currentAge: 30,
  targetRetirementAge: 65,
  annualIncome: 80000,
  currentExpenses: 40000,
  retirementExpenses: 40000,
  currentPortfolio: 50000,
  nominalReturnPct: 7,
  inflationPct: 2.5,
  swrPct: 4.0,
  sideIncome: 12000,
};

export type FireErrorCode =
  | 'invalidNumber'
  | 'invalidCurrentAge'
  | 'invalidTargetAge'
  | 'invalidIncome'
  | 'invalidCurrentExpenses'
  | 'invalidRetirementExpenses'
  | 'invalidPortfolio'
  | 'invalidSideIncome'
  | 'invalidNominalReturn'
  | 'invalidInflation'
  | 'invalidSwr';

export type MilestoneStatus = {
  target: number;
  reached: boolean;
  alreadyReached: boolean;
  months: number | null;
  years: number | null;
  age: number | null;
  gap: number;
};

export type CoastFireStatus = {
  targetToday: number;
  reached: boolean;
  gap: number;
  yearsToTargetAge: number;
  coastAgeReached: number | null;
};

export type ProjectionPoint = {
  month: number;
  year: number;
  age: number;
  portfolio: number;
  contributions: number;
  growth: number;
};

export type SensitivityRow = {
  savingsRate: number;
  annualSpending: number;
  annualSavings: number;
  fireTarget: number;
  yearsFromZero: number | null;
  yearsFromCurrent: number | null;
  isCurrent: boolean;
};

export type FireResult = {
  currency: CurrencyCode;
  realAnnualReturn: number;
  monthlyRealRate: number;
  swr: number;
  annualSavings: number;
  monthlyContribution: number;
  savingsRate: number;
  classic: MilestoneStatus;
  lean: MilestoneStatus;
  fat: MilestoneStatus;
  barista: MilestoneStatus;
  coast: CoastFireStatus;
  projection: ProjectionPoint[];
  chartMaxYears: number;
  sensitivity: SensitivityRow[];
};

export type FireCalcOutcome =
  | { ok: true; data: FireResult }
  | { ok: false; error: FireErrorCode };

export function computeRealAnnualReturn(nominalReturnPct: number, inflationPct: number): number {
  const nominal = nominalReturnPct / 100;
  const inflation = inflationPct / 100;
  return (1 + nominal) / (1 + inflation) - 1;
}

export function computeMonthlyRate(realAnnualReturn: number): number {
  if (realAnnualReturn <= -1) return -1;
  return Math.pow(1 + realAnnualReturn, 1 / 12) - 1;
}

export function isCurrencyCode(value: string): value is CurrencyCode {
  return CURRENCIES.some((c) => c.code === value);
}

export function validateFireInput(input: FireInput): FireErrorCode | null {
  const numericFields: number[] = [
    input.currentAge,
    input.targetRetirementAge,
    input.annualIncome,
    input.currentExpenses,
    input.retirementExpenses,
    input.currentPortfolio,
    input.nominalReturnPct,
    input.inflationPct,
    input.swrPct,
    input.sideIncome,
  ];
  if (numericFields.some((v) => !Number.isFinite(v))) {
    return 'invalidNumber';
  }
  if (input.currentAge < LIMITS.minAge || input.currentAge > LIMITS.maxAge) {
    return 'invalidCurrentAge';
  }
  if (
    input.targetRetirementAge <= input.currentAge ||
    input.targetRetirementAge > LIMITS.maxAge + 20
  ) {
    return 'invalidTargetAge';
  }
  if (input.annualIncome <= 0 || input.annualIncome > LIMITS.maxMoney) {
    return 'invalidIncome';
  }
  if (input.currentExpenses < 0 || input.currentExpenses > LIMITS.maxMoney) {
    return 'invalidCurrentExpenses';
  }
  if (input.retirementExpenses <= 0 || input.retirementExpenses > LIMITS.maxMoney) {
    return 'invalidRetirementExpenses';
  }
  if (input.currentPortfolio < 0 || input.currentPortfolio > LIMITS.maxMoney) {
    return 'invalidPortfolio';
  }
  if (input.sideIncome < 0 || input.sideIncome > LIMITS.maxMoney) {
    return 'invalidSideIncome';
  }
  if (
    input.nominalReturnPct < LIMITS.minNominalReturnPct ||
    input.nominalReturnPct > LIMITS.maxNominalReturnPct
  ) {
    return 'invalidNominalReturn';
  }
  if (
    input.inflationPct < LIMITS.minInflationPct ||
    input.inflationPct > LIMITS.maxInflationPct
  ) {
    return 'invalidInflation';
  }
  if (input.swrPct < LIMITS.minSwrPct || input.swrPct > LIMITS.maxSwrPct) {
    return 'invalidSwr';
  }
  return null;
}

export function solveMonthsToTarget(
  startingPortfolio: number,
  monthlyContribution: number,
  monthlyRealRate: number,
  target: number,
  maxMonths: number = LIMITS.maxSimYears * 12,
): number | null {
  if (target <= startingPortfolio) return 0;
  if (maxMonths <= 0) return null;

  let balance = startingPortfolio;
  for (let m = 1; m <= maxMonths; m++) {
    balance = balance * (1 + monthlyRealRate) + monthlyContribution;
    if (balance >= target) return m;
    if (balance <= 0 && monthlyContribution <= 0) return null;
  }
  return null;
}

function buildMilestone(
  startingPortfolio: number,
  monthlyContribution: number,
  monthlyRealRate: number,
  target: number,
  currentAge: number,
): MilestoneStatus {
  const safeTarget = Math.max(0, target);
  const gap = Math.max(0, safeTarget - startingPortfolio);
  if (startingPortfolio >= safeTarget) {
    return {
      target: safeTarget,
      reached: true,
      alreadyReached: true,
      months: 0,
      years: 0,
      age: currentAge,
      gap: 0,
    };
  }
  const months = solveMonthsToTarget(startingPortfolio, monthlyContribution, monthlyRealRate, safeTarget);
  if (months === null) {
    return {
      target: safeTarget,
      reached: false,
      alreadyReached: false,
      months: null,
      years: null,
      age: null,
      gap,
    };
  }
  return {
    target: safeTarget,
    reached: true,
    alreadyReached: false,
    months,
    years: months / 12,
    age: currentAge + months / 12,
    gap,
  };
}

function findCoastAge(
  startingPortfolio: number,
  monthlyContribution: number,
  monthlyRealRate: number,
  realAnnualReturn: number,
  classicTarget: number,
  currentAge: number,
  targetRetirementAge: number,
): number | null {
  const yearsRemaining0 = Math.max(0, targetRetirementAge - currentAge);
  const coastToday = classicTarget / Math.pow(1 + realAnnualReturn, yearsRemaining0);
  if (startingPortfolio >= coastToday) return currentAge;

  const maxMonths = Math.round(yearsRemaining0 * 12);
  let balance = startingPortfolio;
  for (let m = 1; m <= maxMonths; m++) {
    balance = balance * (1 + monthlyRealRate) + monthlyContribution;
    const yearsRemaining = Math.max(0, yearsRemaining0 - m / 12);
    const required = classicTarget / Math.pow(1 + realAnnualReturn, yearsRemaining);
    if (balance >= required) {
      return currentAge + m / 12;
    }
    if (balance <= 0 && monthlyContribution <= 0) return null;
  }
  return null;
}

export function calculateFire(input: FireInput): FireCalcOutcome {
  const err = validateFireInput(input);
  if (err !== null) {
    return { ok: false, error: err };
  }

  const realAnnualReturn = computeRealAnnualReturn(input.nominalReturnPct, input.inflationPct);
  const monthlyRealRate = computeMonthlyRate(realAnnualReturn);
  const swr = input.swrPct / 100;

  const annualSavings = input.annualIncome - input.currentExpenses;
  const monthlyContribution = annualSavings / 12;
  const savingsRate = annualSavings / input.annualIncome;

  const classicTarget = input.retirementExpenses / swr;
  const leanTarget = (input.retirementExpenses * LEAN_MULTIPLIER) / swr;
  const fatTarget = (input.retirementExpenses * FAT_MULTIPLIER) / swr;
  const baristaAnnualGap = Math.max(0, input.retirementExpenses - input.sideIncome);
  const baristaTarget = baristaAnnualGap / swr;

  const classic = buildMilestone(
    input.currentPortfolio,
    monthlyContribution,
    monthlyRealRate,
    classicTarget,
    input.currentAge,
  );
  const lean = buildMilestone(
    input.currentPortfolio,
    monthlyContribution,
    monthlyRealRate,
    leanTarget,
    input.currentAge,
  );
  const fat = buildMilestone(
    input.currentPortfolio,
    monthlyContribution,
    monthlyRealRate,
    fatTarget,
    input.currentAge,
  );
  const barista = buildMilestone(
    input.currentPortfolio,
    monthlyContribution,
    monthlyRealRate,
    baristaTarget,
    input.currentAge,
  );

  const yearsToTargetAge = Math.max(0, input.targetRetirementAge - input.currentAge);
  const coastTargetToday = classicTarget / Math.pow(1 + realAnnualReturn, yearsToTargetAge);
  const coastReached = input.currentPortfolio >= coastTargetToday;
  const coastAgeReached = findCoastAge(
    input.currentPortfolio,
    monthlyContribution,
    monthlyRealRate,
    realAnnualReturn,
    classicTarget,
    input.currentAge,
    input.targetRetirementAge,
  );

  const coast: CoastFireStatus = {
    targetToday: coastTargetToday,
    reached: coastReached,
    gap: Math.max(0, coastTargetToday - input.currentPortfolio),
    yearsToTargetAge,
    coastAgeReached,
  };

  // Determine a readable chart horizon that frames FI targets cleanly
  const candidateYears: number[] = [15, yearsToTargetAge];
  if (classic.years !== null) {
    candidateYears.push(Math.ceil(classic.years) + 5);
  }
  if (fat.years !== null && fat.years <= LIMITS.maxChartYears) {
    candidateYears.push(Math.ceil(fat.years) + 2);
  }
  const chartMaxYears = Math.min(
    LIMITS.maxChartYears,
    Math.max(10, Math.round(Math.max(...candidateYears))),
  );

  const totalMonths = chartMaxYears * 12;
  const projection: ProjectionPoint[] = [];
  let balance = input.currentPortfolio;
  let totalContributions = input.currentPortfolio;

  projection.push({
    month: 0,
    year: 0,
    age: input.currentAge,
    portfolio: balance,
    contributions: totalContributions,
    growth: 0,
  });

  for (let m = 1; m <= totalMonths; m++) {
    balance = Math.max(0, balance * (1 + monthlyRealRate) + monthlyContribution);
    totalContributions += monthlyContribution;
    if (m % 12 === 0) {
      projection.push({
        month: m,
        year: m / 12,
        age: input.currentAge + m / 12,
        portfolio: balance,
        contributions: Math.max(0, totalContributions),
        growth: balance - Math.max(0, totalContributions),
      });
    }
  }

  const sensitivity: SensitivityRow[] = SENSITIVITY_RATES.map((rate) => {
    const impliedSpending = input.annualIncome * (1 - rate);
    const impliedSavings = input.annualIncome * rate;
    const impliedTarget = impliedSpending / swr;
    const impliedMonthlySavings = impliedSavings / 12;
    const monthsZero = solveMonthsToTarget(0, impliedMonthlySavings, monthlyRealRate, impliedTarget);
    const monthsCurrent = solveMonthsToTarget(
      input.currentPortfolio,
      impliedMonthlySavings,
      monthlyRealRate,
      impliedTarget,
    );
    return {
      savingsRate: rate,
      annualSpending: impliedSpending,
      annualSavings: impliedSavings,
      fireTarget: impliedTarget,
      yearsFromZero: monthsZero === null ? null : monthsZero / 12,
      yearsFromCurrent: monthsCurrent === null ? null : monthsCurrent / 12,
      isCurrent: Math.abs(rate - savingsRate) < 0.005,
    };
  });

  return {
    ok: true,
    data: {
      currency: input.currency,
      realAnnualReturn,
      monthlyRealRate,
      swr,
      annualSavings,
      monthlyContribution,
      savingsRate,
      classic,
      lean,
      fat,
      barista,
      coast,
      projection,
      chartMaxYears,
      sensitivity,
    },
  };
}

export type CsvLabels = {
  year: string;
  age: string;
  portfolio: string;
  contributions: string;
  growth: string;
  classicTarget: string;
  leanTarget: string;
  fatTarget: string;
  status: string;
  statusReached: string;
  statusAccumulating: string;
};

function escapeCsvCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

export function buildProjectionCsv(result: FireResult, labels: CsvLabels): string {
  const header = [
    labels.year,
    labels.age,
    labels.portfolio,
    labels.contributions,
    labels.growth,
    labels.classicTarget,
    labels.leanTarget,
    labels.fatTarget,
    labels.status,
  ]
    .map(escapeCsvCell)
    .join(',');

  const lines: string[] = [header];
  for (const pt of result.projection) {
    const status =
      pt.portfolio >= result.classic.target ? labels.statusReached : labels.statusAccumulating;
    const row = [
      String(pt.year),
      pt.age.toFixed(1).replace(/\.0$/, ''),
      pt.portfolio.toFixed(2),
      pt.contributions.toFixed(2),
      pt.growth.toFixed(2),
      result.classic.target.toFixed(2),
      result.lean.target.toFixed(2),
      result.fat.target.toFixed(2),
      status,
    ]
      .map(escapeCsvCell)
      .join(',');
    lines.push(row);
  }
  return lines.join('\n');
}

export type SummaryLabels = {
  title: string;
  realReturn: string;
  savingsRate: string;
  annualSavings: string;
  classicFire: string;
  leanFire: string;
  fatFire: string;
  coastFire: string;
  baristaFire: string;
  yearsToFi: string;
  fiAge: string;
  alreadyReached: string;
  unreachable: string;
  yearsUnit: string;
  ageUnit: string;
  disclaimer: string;
};

export type SummaryFormatters = {
  money: (value: number) => string;
  percent: (fraction: number) => string;
  decimal: (value: number, digits?: number) => string;
};

export function buildPlanSummary(
  result: FireResult,
  labels: SummaryLabels,
  fmt: SummaryFormatters,
): string {
  const classicTime = result.classic.alreadyReached
    ? labels.alreadyReached
    : result.classic.years !== null && result.classic.age !== null
      ? `${fmt.decimal(result.classic.years, 1)} ${labels.yearsUnit} (${labels.fiAge}: ${fmt.decimal(result.classic.age, 1)})`
      : labels.unreachable;

  return [
    labels.title,
    `${labels.realReturn}: ${fmt.percent(result.realAnnualReturn)}`,
    `${labels.savingsRate}: ${fmt.percent(result.savingsRate)} (${fmt.money(result.annualSavings)})`,
    `${labels.classicFire}: ${fmt.money(result.classic.target)}`,
    `${labels.yearsToFi}: ${classicTime}`,
    `${labels.leanFire}: ${fmt.money(result.lean.target)}`,
    `${labels.fatFire}: ${fmt.money(result.fat.target)}`,
    `${labels.coastFire}: ${fmt.money(result.coast.targetToday)}`,
    `${labels.baristaFire}: ${fmt.money(result.barista.target)}`,
    '',
    labels.disclaimer,
  ].join('\n');
}
