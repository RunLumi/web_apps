export type ContributionMode = 'percent' | 'fixed';
export type DisplayMode = 'nominal' | 'real';
export type PresetId = 'balanced' | 'early-fire' | 'late-catchup' | 'conservative';

export const SWR_COMPARISON_RATES = [3.0, 3.5, 4.0, 4.5] as const;

export const BOUNDS = {
  minCurrentAge: 18,
  maxCurrentAge: 80,
  minRetirementAge: 25,
  maxRetirementAge: 85,
  minHorizonAge: 85,
  maxHorizonAge: 100,
  minBalance: 0,
  maxBalance: 50_000_000,
  minSalary: 0,
  maxSalary: 5_000_000,
  minContribPct: 0,
  maxContribPct: 100,
  minContribFixed: 0,
  maxContribFixed: 200_000,
  minIrsLimit: 0,
  maxIrsLimit: 200_000,
  minCatchUpLimit: 0,
  maxCatchUpLimit: 100_000,
  minMatchPct: 0,
  maxMatchPct: 200,
  minMatchCapPct: 0,
  maxMatchCapPct: 50,
  minSalaryGrowthPct: -5,
  maxSalaryGrowthPct: 20,
  minReturnPct: -5,
  maxReturnPct: 15,
  minInflationPct: 0,
  maxInflationPct: 12,
  minOtherIncome: 0,
  maxOtherIncome: 500_000,
  minPrimarySwrPct: 2.5,
  maxPrimarySwrPct: 6.0,
} as const;

export type SimulatorInput = {
  currentAge: number;
  retirementAge: number;
  horizonAge: number;
  currentBalance: number;
  annualSalary: number;
  contributionMode: ContributionMode;
  employeeContribPct: number;
  employeeContribFixed: number;
  applyIrsLimit: boolean;
  irsBaseLimit: number;
  irsCatchUpLimit: number;
  tier1MatchPct: number;
  tier1CapPct: number;
  tier2MatchPct: number;
  tier2CapPct: number;
  annualSalaryGrowthPct: number;
  preRetirementReturnPct: number;
  inflationPct: number;
  postRetirementReturnPct: number;
  otherRetirementIncome: number;
  primarySwrPct: number;
};

export const DEFAULT_INPUT: SimulatorInput = {
  currentAge: 32,
  retirementAge: 65,
  horizonAge: 95,
  currentBalance: 65_000,
  annualSalary: 95_000,
  contributionMode: 'percent',
  employeeContribPct: 12,
  employeeContribFixed: 15_000,
  applyIrsLimit: true,
  irsBaseLimit: 23_500,
  irsCatchUpLimit: 7_500,
  tier1MatchPct: 100,
  tier1CapPct: 3,
  tier2MatchPct: 50,
  tier2CapPct: 2,
  annualSalaryGrowthPct: 3.0,
  preRetirementReturnPct: 7.0,
  inflationPct: 2.5,
  postRetirementReturnPct: 5.5,
  otherRetirementIncome: 24_000,
  primarySwrPct: 4.0,
};

export const PRESET_ORDER: readonly PresetId[] = [
  'balanced',
  'early-fire',
  'late-catchup',
  'conservative',
];

export const PRESETS: Record<PresetId, Partial<SimulatorInput>> = {
  balanced: { ...DEFAULT_INPUT },
  'early-fire': {
    currentAge: 28,
    retirementAge: 50,
    horizonAge: 95,
    currentBalance: 110_000,
    annualSalary: 145_000,
    contributionMode: 'percent',
    employeeContribPct: 18,
    applyIrsLimit: true,
    tier1MatchPct: 100,
    tier1CapPct: 4,
    tier2MatchPct: 50,
    tier2CapPct: 2,
    annualSalaryGrowthPct: 3.5,
    preRetirementReturnPct: 7.5,
    inflationPct: 2.5,
    postRetirementReturnPct: 5.5,
    otherRetirementIncome: 18_000,
    primarySwrPct: 3.5,
  },
  'late-catchup': {
    currentAge: 52,
    retirementAge: 67,
    horizonAge: 92,
    currentBalance: 280_000,
    annualSalary: 125_000,
    contributionMode: 'percent',
    employeeContribPct: 24,
    applyIrsLimit: true,
    tier1MatchPct: 100,
    tier1CapPct: 3,
    tier2MatchPct: 50,
    tier2CapPct: 2,
    annualSalaryGrowthPct: 2.5,
    preRetirementReturnPct: 6.5,
    inflationPct: 2.5,
    postRetirementReturnPct: 5.0,
    otherRetirementIncome: 30_000,
    primarySwrPct: 4.0,
  },
  conservative: {
    currentAge: 38,
    retirementAge: 67,
    horizonAge: 95,
    currentBalance: 90_000,
    annualSalary: 85_000,
    contributionMode: 'percent',
    employeeContribPct: 10,
    applyIrsLimit: true,
    tier1MatchPct: 50,
    tier1CapPct: 6,
    tier2MatchPct: 0,
    tier2CapPct: 0,
    annualSalaryGrowthPct: 2.0,
    preRetirementReturnPct: 6.0,
    inflationPct: 3.0,
    postRetirementReturnPct: 4.5,
    otherRetirementIncome: 22_000,
    primarySwrPct: 3.0,
  },
};

export type ValidationErrorKey =
  | 'errCurrentAge'
  | 'errRetirementAge'
  | 'errRetirementOrder'
  | 'errHorizonAge'
  | 'errHorizonOrder'
  | 'errBalance'
  | 'errSalary'
  | 'errContribPct'
  | 'errContribFixed'
  | 'errIrsLimit'
  | 'errCatchUpLimit'
  | 'errMatchPct'
  | 'errMatchCapPct'
  | 'errSalaryGrowth'
  | 'errPreReturn'
  | 'errPostReturn'
  | 'errInflation'
  | 'errOtherIncome'
  | 'errPrimarySwr';

function inRange(value: number, min: number, max: number): boolean {
  return Number.isFinite(value) && value >= min && value <= max;
}

export function validateInput(input: SimulatorInput): ValidationErrorKey[] {
  const errors: ValidationErrorKey[] = [];

  if (!inRange(input.currentAge, BOUNDS.minCurrentAge, BOUNDS.maxCurrentAge) || !Number.isInteger(input.currentAge)) {
    errors.push('errCurrentAge');
  }
  if (!inRange(input.retirementAge, BOUNDS.minRetirementAge, BOUNDS.maxRetirementAge) || !Number.isInteger(input.retirementAge)) {
    errors.push('errRetirementAge');
  }
  if (
    Number.isFinite(input.currentAge) &&
    Number.isFinite(input.retirementAge) &&
    input.retirementAge <= input.currentAge
  ) {
    errors.push('errRetirementOrder');
  }
  if (!inRange(input.horizonAge, BOUNDS.minHorizonAge, BOUNDS.maxHorizonAge) || !Number.isInteger(input.horizonAge)) {
    errors.push('errHorizonAge');
  }
  if (
    Number.isFinite(input.retirementAge) &&
    Number.isFinite(input.horizonAge) &&
    input.horizonAge <= input.retirementAge
  ) {
    errors.push('errHorizonOrder');
  }
  if (!inRange(input.currentBalance, BOUNDS.minBalance, BOUNDS.maxBalance)) {
    errors.push('errBalance');
  }
  if (!inRange(input.annualSalary, BOUNDS.minSalary, BOUNDS.maxSalary)) {
    errors.push('errSalary');
  }
  if (input.contributionMode === 'percent') {
    if (!inRange(input.employeeContribPct, BOUNDS.minContribPct, BOUNDS.maxContribPct)) {
      errors.push('errContribPct');
    }
  } else {
    if (!inRange(input.employeeContribFixed, BOUNDS.minContribFixed, BOUNDS.maxContribFixed)) {
      errors.push('errContribFixed');
    }
  }
  if (!inRange(input.irsBaseLimit, BOUNDS.minIrsLimit, BOUNDS.maxIrsLimit)) {
    errors.push('errIrsLimit');
  }
  if (!inRange(input.irsCatchUpLimit, BOUNDS.minCatchUpLimit, BOUNDS.maxCatchUpLimit)) {
    errors.push('errCatchUpLimit');
  }
  if (
    !inRange(input.tier1MatchPct, BOUNDS.minMatchPct, BOUNDS.maxMatchPct) ||
    !inRange(input.tier2MatchPct, BOUNDS.minMatchPct, BOUNDS.maxMatchPct)
  ) {
    errors.push('errMatchPct');
  }
  if (
    !inRange(input.tier1CapPct, BOUNDS.minMatchCapPct, BOUNDS.maxMatchCapPct) ||
    !inRange(input.tier2CapPct, BOUNDS.minMatchCapPct, BOUNDS.maxMatchCapPct)
  ) {
    errors.push('errMatchCapPct');
  }
  if (!inRange(input.annualSalaryGrowthPct, BOUNDS.minSalaryGrowthPct, BOUNDS.maxSalaryGrowthPct)) {
    errors.push('errSalaryGrowth');
  }
  if (!inRange(input.preRetirementReturnPct, BOUNDS.minReturnPct, BOUNDS.maxReturnPct)) {
    errors.push('errPreReturn');
  }
  if (!inRange(input.postRetirementReturnPct, BOUNDS.minReturnPct, BOUNDS.maxReturnPct)) {
    errors.push('errPostReturn');
  }
  if (!inRange(input.inflationPct, BOUNDS.minInflationPct, BOUNDS.maxInflationPct)) {
    errors.push('errInflation');
  }
  if (!inRange(input.otherRetirementIncome, BOUNDS.minOtherIncome, BOUNDS.maxOtherIncome)) {
    errors.push('errOtherIncome');
  }
  if (!inRange(input.primarySwrPct, BOUNDS.minPrimarySwrPct, BOUNDS.maxPrimarySwrPct)) {
    errors.push('errPrimarySwr');
  }

  return errors;
}

export type LedgerRow = {
  yearIndex: number;
  age: number;
  phase: 'accumulation' | 'retirement';
  salaryNominal: number;
  salaryReal: number;
  irsLimitNominal: number;
  irsLimitReal: number;
  isCatchUpYear: boolean;
  wasIrsCapped: boolean;
  startBalanceNominal: number;
  startBalanceReal: number;
  employeeContribNominal: number;
  employeeContribReal: number;
  employerMatchNominal: number;
  employerMatchReal: number;
  withdrawalNominal: number;
  withdrawalReal: number;
  otherIncomeNominal: number;
  otherIncomeReal: number;
  growthNominal: number;
  growthReal: number;
  endBalanceNominal: number;
  endBalanceReal: number;
};

export type SwrPoint = {
  age: number;
  balanceNominal: number;
  balanceReal: number;
};

export type SwrScenarioResult = {
  swrPct: number;
  initialAnnualWithdrawalNominal: number;
  initialAnnualWithdrawalReal: number;
  initialMonthlyWithdrawalNominal: number;
  initialMonthlyWithdrawalReal: number;
  totalFirstYearIncomeNominal: number;
  totalFirstYearIncomeReal: number;
  totalFirstYearMonthlyIncomeNominal: number;
  totalFirstYearMonthlyIncomeReal: number;
  peakBalanceNominal: number;
  peakBalanceReal: number;
  horizonBalanceNominal: number;
  horizonBalanceReal: number;
  depletionAge: number | null;
  lastsFullHorizon: boolean;
  points: SwrPoint[];
};

export type ContributionBreakdown = {
  startingBalanceNominal: number;
  startingBalanceReal: number;
  employeeTotalNominal: number;
  employeeTotalReal: number;
  employerTotalNominal: number;
  employerTotalReal: number;
  investmentGrowthNominal: number;
  investmentGrowthReal: number;
};

export type SimulationResult = {
  accumulationYears: number;
  retirementYears: number;
  retirementBalanceNominal: number;
  retirementBalanceReal: number;
  firstYearEmployeeContrib: number;
  firstYearEmployerMatch: number;
  firstYearMaxEmployerMatch: number;
  firstYearUnclaimedMatch: number;
  firstYearIrsLimit: number;
  firstYearWasCapped: boolean;
  yearsCappedByIrs: number;
  yearsWithCatchUp: number;
  breakdown: ContributionBreakdown;
  primaryScenario: SwrScenarioResult;
  swrComparisons: SwrScenarioResult[];
  ledger: LedgerRow[];
};

export function computeEmployerMatch(
  salary: number,
  employeeContribution: number,
  tier1MatchPct: number,
  tier1CapPct: number,
  tier2MatchPct: number,
  tier2CapPct: number,
): number {
  if (salary <= 0 || employeeContribution <= 0) return 0;
  const contribPct = employeeContribution / salary;
  const t1Cap = Math.max(0, tier1CapPct / 100);
  const t2Cap = Math.max(0, tier2CapPct / 100);

  const tier1Base = Math.min(contribPct, t1Cap);
  const tier2Base = Math.max(0, Math.min(contribPct - t1Cap, t2Cap));

  return salary * (tier1Base * (tier1MatchPct / 100) + tier2Base * (tier2MatchPct / 100));
}

export function computeMaxEmployerMatch(
  salary: number,
  tier1MatchPct: number,
  tier1CapPct: number,
  tier2MatchPct: number,
  tier2CapPct: number,
): number {
  if (salary <= 0) return 0;
  return (
    salary *
    ((tier1CapPct / 100) * (tier1MatchPct / 100) + (tier2CapPct / 100) * (tier2MatchPct / 100))
  );
}

function simulateDecumulation(
  input: SimulatorInput,
  swrPct: number,
  retirementBalanceNominal: number,
  accumulationYears: number,
  retirementYears: number,
): { scenario: SwrScenarioResult; rows: LedgerRow[] } {
  const infl = input.inflationPct / 100;
  const rPost = input.postRetirementReturnPct / 100;
  const retirementDeflator = Math.pow(1 + infl, accumulationYears);
  const retirementBalanceReal = retirementBalanceNominal / retirementDeflator;

  const initialAnnualWithdrawalNominal = retirementBalanceNominal * (swrPct / 100);
  const initialAnnualWithdrawalReal = retirementBalanceReal * (swrPct / 100);
  const otherYear0Nominal = input.otherRetirementIncome * retirementDeflator;

  let balance = retirementBalanceNominal;
  let peakBalanceNominal = retirementBalanceNominal;
  let peakBalanceReal = retirementBalanceReal;
  let depletionAge: number | null = null;

  const points: SwrPoint[] = [
    {
      age: input.retirementAge,
      balanceNominal: retirementBalanceNominal,
      balanceReal: retirementBalanceReal,
    },
  ];
  const rows: LedgerRow[] = [];

  for (let k = 0; k < retirementYears; k += 1) {
    const age = input.retirementAge + k;
    const endAge = age + 1;
    const yearIndex = accumulationYears + k + 1;
    const flowDeflator = Math.pow(1 + infl, accumulationYears + k);
    const endDeflator = Math.pow(1 + infl, yearIndex);

    const plannedWithdrawalNominal = initialAnnualWithdrawalNominal * Math.pow(1 + infl, k);
    const otherIncomeNominal = input.otherRetirementIncome * flowDeflator;

    const startBalanceNominal = balance;
    const startBalanceReal = startBalanceNominal / flowDeflator;

    let actualWithdrawalNominal = 0;
    if (balance > 0 && plannedWithdrawalNominal > 0) {
      if (balance < plannedWithdrawalNominal) {
        if (depletionAge === null) {
          depletionAge = Math.round((age + balance / plannedWithdrawalNominal) * 10) / 10;
        }
        actualWithdrawalNominal = balance;
      } else {
        actualWithdrawalNominal = plannedWithdrawalNominal;
      }
    } else if (balance <= 0 && depletionAge === null) {
      depletionAge = age;
    }

    const afterWithdrawal = Math.max(0, balance - actualWithdrawalNominal);
    const growthNominal = afterWithdrawal * rPost;
    const endBalanceNominal = Math.max(0, afterWithdrawal + growthNominal);
    const endBalanceReal = endBalanceNominal / endDeflator;

    if (endBalanceNominal <= 0.005 && depletionAge === null) {
      depletionAge = endAge;
    }

    if (endBalanceNominal > peakBalanceNominal) peakBalanceNominal = endBalanceNominal;
    if (endBalanceReal > peakBalanceReal) peakBalanceReal = endBalanceReal;

    points.push({
      age: endAge,
      balanceNominal: endBalanceNominal,
      balanceReal: endBalanceReal,
    });

    rows.push({
      yearIndex,
      age: endAge,
      phase: 'retirement',
      salaryNominal: 0,
      salaryReal: 0,
      irsLimitNominal: 0,
      irsLimitReal: 0,
      isCatchUpYear: true,
      wasIrsCapped: false,
      startBalanceNominal,
      startBalanceReal,
      employeeContribNominal: 0,
      employeeContribReal: 0,
      employerMatchNominal: 0,
      employerMatchReal: 0,
      withdrawalNominal: actualWithdrawalNominal,
      withdrawalReal: actualWithdrawalNominal / flowDeflator,
      otherIncomeNominal,
      otherIncomeReal: otherIncomeNominal / flowDeflator,
      growthNominal,
      growthReal: growthNominal / endDeflator,
      endBalanceNominal,
      endBalanceReal,
    });

    balance = endBalanceNominal;
  }

  const lastPoint = points[points.length - 1];
  const scenario: SwrScenarioResult = {
    swrPct,
    initialAnnualWithdrawalNominal,
    initialAnnualWithdrawalReal,
    initialMonthlyWithdrawalNominal: initialAnnualWithdrawalNominal / 12,
    initialMonthlyWithdrawalReal: initialAnnualWithdrawalReal / 12,
    totalFirstYearIncomeNominal: initialAnnualWithdrawalNominal + otherYear0Nominal,
    totalFirstYearIncomeReal: initialAnnualWithdrawalReal + input.otherRetirementIncome,
    totalFirstYearMonthlyIncomeNominal: (initialAnnualWithdrawalNominal + otherYear0Nominal) / 12,
    totalFirstYearMonthlyIncomeReal: (initialAnnualWithdrawalReal + input.otherRetirementIncome) / 12,
    peakBalanceNominal,
    peakBalanceReal,
    horizonBalanceNominal: lastPoint.balanceNominal,
    horizonBalanceReal: lastPoint.balanceReal,
    depletionAge,
    lastsFullHorizon: depletionAge === null,
    points,
  };

  return { scenario, rows };
}

export function simulateRetirement(input: SimulatorInput): SimulationResult {
  const infl = input.inflationPct / 100;
  const rPre = input.preRetirementReturnPct / 100;
  const salaryGrowth = input.annualSalaryGrowthPct / 100;

  const accumulationYears = Math.max(1, Math.round(input.retirementAge - input.currentAge));
  const retirementYears = Math.max(1, Math.round(input.horizonAge - input.retirementAge));

  let balance = input.currentBalance;
  let employeeTotalNominal = 0;
  let employeeTotalReal = 0;
  let employerTotalNominal = 0;
  let employerTotalReal = 0;
  let yearsCappedByIrs = 0;
  let yearsWithCatchUp = 0;

  let firstYearEmployeeContrib = 0;
  let firstYearEmployerMatch = 0;
  let firstYearMaxEmployerMatch = 0;
  let firstYearIrsLimit = 0;
  let firstYearWasCapped = false;

  const accumulationRows: LedgerRow[] = [];

  for (let t = 0; t < accumulationYears; t += 1) {
    const age = input.currentAge + t;
    const endAge = age + 1;
    const yearIndex = t + 1;
    const flowDeflator = Math.pow(1 + infl, t);
    const endDeflator = Math.pow(1 + infl, yearIndex);

    const salaryNominal = input.annualSalary * Math.pow(1 + salaryGrowth, t);
    const isCatchUpYear = age >= 50;
    const irsLimitNominal =
      (input.irsBaseLimit + (isCatchUpYear ? input.irsCatchUpLimit : 0)) * flowDeflator;

    const rawEmployee =
      input.contributionMode === 'percent'
        ? salaryNominal * (input.employeeContribPct / 100)
        : input.employeeContribFixed * flowDeflator;

    const wasIrsCapped = input.applyIrsLimit && rawEmployee > irsLimitNominal + 0.005;
    const employeeContribNominal = input.applyIrsLimit
      ? Math.min(rawEmployee, irsLimitNominal)
      : rawEmployee;

    const employerMatchNominal = computeEmployerMatch(
      salaryNominal,
      employeeContribNominal,
      input.tier1MatchPct,
      input.tier1CapPct,
      input.tier2MatchPct,
      input.tier2CapPct,
    );

    const maxMatchNominal = computeMaxEmployerMatch(
      salaryNominal,
      input.tier1MatchPct,
      input.tier1CapPct,
      input.tier2MatchPct,
      input.tier2CapPct,
    );

    if (t === 0) {
      firstYearEmployeeContrib = employeeContribNominal;
      firstYearEmployerMatch = employerMatchNominal;
      firstYearMaxEmployerMatch = maxMatchNominal;
      firstYearIrsLimit = irsLimitNominal;
      firstYearWasCapped = wasIrsCapped;
    }

    if (wasIrsCapped) yearsCappedByIrs += 1;
    if (isCatchUpYear) yearsWithCatchUp += 1;

    const startBalanceNominal = balance;
    const startBalanceReal = startBalanceNominal / flowDeflator;

    // Beginning balance earns full-year return; contributions earn half-year return (mid-year average)
    const growthNominal =
      startBalanceNominal * rPre + (employeeContribNominal + employerMatchNominal) * (rPre / 2);
    const endBalanceNominal = Math.max(
      0,
      startBalanceNominal + employeeContribNominal + employerMatchNominal + growthNominal,
    );
    const endBalanceReal = endBalanceNominal / endDeflator;

    employeeTotalNominal += employeeContribNominal;
    employeeTotalReal += employeeContribNominal / flowDeflator;
    employerTotalNominal += employerMatchNominal;
    employerTotalReal += employerMatchNominal / flowDeflator;

    accumulationRows.push({
      yearIndex,
      age: endAge,
      phase: 'accumulation',
      salaryNominal,
      salaryReal: salaryNominal / flowDeflator,
      irsLimitNominal,
      irsLimitReal: irsLimitNominal / flowDeflator,
      isCatchUpYear,
      wasIrsCapped,
      startBalanceNominal,
      startBalanceReal,
      employeeContribNominal,
      employeeContribReal: employeeContribNominal / flowDeflator,
      employerMatchNominal,
      employerMatchReal: employerMatchNominal / flowDeflator,
      withdrawalNominal: 0,
      withdrawalReal: 0,
      otherIncomeNominal: 0,
      otherIncomeReal: 0,
      growthNominal,
      growthReal: growthNominal / endDeflator,
      endBalanceNominal,
      endBalanceReal,
    });

    balance = endBalanceNominal;
  }

  const retirementBalanceNominal = balance;
  const retirementDeflator = Math.pow(1 + infl, accumulationYears);
  const retirementBalanceReal = retirementBalanceNominal / retirementDeflator;

  const investmentGrowthNominal = Math.max(
    0,
    retirementBalanceNominal - input.currentBalance - employeeTotalNominal - employerTotalNominal,
  );
  const investmentGrowthReal = Math.max(
    0,
    retirementBalanceReal - input.currentBalance - employeeTotalReal - employerTotalReal,
  );

  const primarySim = simulateDecumulation(
    input,
    input.primarySwrPct,
    retirementBalanceNominal,
    accumulationYears,
    retirementYears,
  );

  const swrComparisons: SwrScenarioResult[] = SWR_COMPARISON_RATES.map(
    (rate) =>
      simulateDecumulation(
        input,
        rate,
        retirementBalanceNominal,
        accumulationYears,
        retirementYears,
      ).scenario,
  );

  return {
    accumulationYears,
    retirementYears,
    retirementBalanceNominal,
    retirementBalanceReal,
    firstYearEmployeeContrib,
    firstYearEmployerMatch,
    firstYearMaxEmployerMatch,
    firstYearUnclaimedMatch: Math.max(0, firstYearMaxEmployerMatch - firstYearEmployerMatch),
    firstYearIrsLimit,
    firstYearWasCapped,
    yearsCappedByIrs,
    yearsWithCatchUp,
    breakdown: {
      startingBalanceNominal: input.currentBalance,
      startingBalanceReal: input.currentBalance,
      employeeTotalNominal,
      employeeTotalReal,
      employerTotalNominal,
      employerTotalReal,
      investmentGrowthNominal,
      investmentGrowthReal,
    },
    primaryScenario: primarySim.scenario,
    swrComparisons,
    ledger: [...accumulationRows, ...primarySim.rows],
  };
}

function escapeCsvCell(value: string | number): string {
  const s = String(value);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replaceAll('"', '""')}"`;
  }
  return s;
}

export type CsvHeaders = {
  year: string;
  age: string;
  phase: string;
  phaseAccumulation: string;
  phaseRetirement: string;
  salary: string;
  employeeContrib: string;
  employerMatch: string;
  irsLimit: string;
  withdrawal: string;
  otherIncome: string;
  growth: string;
  endBalance: string;
};

export function buildCsvReport(
  result: SimulationResult,
  mode: DisplayMode,
  headers: CsvHeaders,
): string {
  const isReal = mode === 'real';
  const lines: string[] = [
    [
      headers.year,
      headers.age,
      headers.phase,
      headers.salary,
      headers.employeeContrib,
      headers.employerMatch,
      headers.irsLimit,
      headers.withdrawal,
      headers.otherIncome,
      headers.growth,
      headers.endBalance,
    ]
      .map(escapeCsvCell)
      .join(','),
  ];

  for (const row of result.ledger) {
    lines.push(
      [
        row.yearIndex,
        row.age,
        row.phase === 'accumulation' ? headers.phaseAccumulation : headers.phaseRetirement,
        Math.round(isReal ? row.salaryReal : row.salaryNominal),
        Math.round(isReal ? row.employeeContribReal : row.employeeContribNominal),
        Math.round(isReal ? row.employerMatchReal : row.employerMatchNominal),
        Math.round(isReal ? row.irsLimitReal : row.irsLimitNominal),
        Math.round(isReal ? row.withdrawalReal : row.withdrawalNominal),
        Math.round(isReal ? row.otherIncomeReal : row.otherIncomeNominal),
        Math.round(isReal ? row.growthReal : row.growthNominal),
        Math.round(isReal ? row.endBalanceReal : row.endBalanceNominal),
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }

  return lines.join('\n');
}

export type SummaryLabels = {
  title: string;
  displayMode: string;
  modeNominal: string;
  modeReal: string;
  ages: string;
  retirementBalance: string;
  primarySwr: string;
  annualWithdrawal: string;
  monthlyWithdrawal: string;
  totalMonthlyIncome: string;
  horizonBalance: string;
  depletionAge: string;
  lastsFullHorizon: string;
  matrixHeading: string;
  disclaimer: string;
};

export function buildTextSummary(
  input: SimulatorInput,
  result: SimulationResult,
  mode: DisplayMode,
  labels: SummaryLabels,
  fmtCurrency: (value: number) => string,
): string {
  const isReal = mode === 'real';
  const retBal = isReal ? result.retirementBalanceReal : result.retirementBalanceNominal;
  const p = result.primaryScenario;
  const annW = isReal ? p.initialAnnualWithdrawalReal : p.initialAnnualWithdrawalNominal;
  const monW = isReal ? p.initialMonthlyWithdrawalReal : p.initialMonthlyWithdrawalNominal;
  const totM = isReal ? p.totalFirstYearMonthlyIncomeReal : p.totalFirstYearMonthlyIncomeNominal;
  const hBal = isReal ? p.horizonBalanceReal : p.horizonBalanceNominal;

  const lines: string[] = [
    labels.title,
    `${labels.displayMode}: ${isReal ? labels.modeReal : labels.modeNominal}`,
    `${labels.ages}: ${input.currentAge} → ${input.retirementAge} → ${input.horizonAge}`,
    `${labels.retirementBalance}: ${fmtCurrency(retBal)}`,
    `${labels.primarySwr}: ${input.primarySwrPct.toFixed(1)}%`,
    `${labels.annualWithdrawal}: ${fmtCurrency(annW)}`,
    `${labels.monthlyWithdrawal}: ${fmtCurrency(monW)}`,
    `${labels.totalMonthlyIncome}: ${fmtCurrency(totM)}`,
    `${labels.horizonBalance}: ${fmtCurrency(hBal)}`,
    `${labels.depletionAge}: ${p.lastsFullHorizon ? labels.lastsFullHorizon : String(p.depletionAge)}`,
    '',
    labels.matrixHeading,
    ...result.swrComparisons.map((s) => {
      const mW = isReal ? s.initialMonthlyWithdrawalReal : s.initialMonthlyWithdrawalNominal;
      const sEnd = isReal ? s.horizonBalanceReal : s.horizonBalanceNominal;
      const status = s.lastsFullHorizon ? labels.lastsFullHorizon : `${labels.depletionAge} ${s.depletionAge}`;
      return `- ${s.swrPct.toFixed(1)}%: ${fmtCurrency(mW)}/mo | ${labels.horizonBalance}: ${fmtCurrency(sEnd)} | ${status}`;
    }),
    '',
    labels.disclaimer,
  ];

  return lines.join('\n');
}
