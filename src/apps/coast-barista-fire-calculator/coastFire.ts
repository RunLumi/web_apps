export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'VND' | 'CAD' | 'AUD' | 'SGD';

export type CurrencySpec = {
  code: CurrencyCode;
  symbol: string;
  decimals: number;
};

export const CURRENCIES: readonly CurrencySpec[] = [
  { code: 'USD', symbol: '$', decimals: 0 },
  { code: 'EUR', symbol: '€', decimals: 0 },
  { code: 'GBP', symbol: '£', decimals: 0 },
  { code: 'VND', symbol: '₫', decimals: 0 },
  { code: 'CAD', symbol: 'CA$', decimals: 0 },
  { code: 'AUD', symbol: 'A$', decimals: 0 },
  { code: 'SGD', symbol: 'S$', decimals: 0 },
];

export const CURRENCY_CODES: readonly CurrencyCode[] = CURRENCIES.map((c) => c.code);

export function isCurrencyCode(value: string): value is CurrencyCode {
  return CURRENCY_CODES.some((code) => code === value);
}

export type CoastBaristaInput = {
  currency: CurrencyCode;
  currentAge: number;
  targetRetirementAge: number;
  currentPortfolio: number;
  annualSpending: number;
  annualContribution: number;
  nominalReturnPct: number;
  inflationPct: number;
  swrPct: number;
  baristaAnnualIncome: number;
  healthInsuranceBridge: number;
  baristaAnnualSpending: number;
};

export type PresetId = 'starter26' | 'midCareer35' | 'coasting40' | 'barista45';

export type PresetDefinition = {
  id: PresetId;
  input: CoastBaristaInput;
};

export const LIMITS = {
  minAge: 18,
  maxAge: 90,
  minTargetAge: 19,
  maxTargetAge: 100,
  maxMoney: 1_000_000_000_000,
  minSpending: 1,
  minNominalReturn: 0,
  maxNominalReturn: 25,
  minInflation: 0,
  maxInflation: 15,
  minSwr: 3.0,
  maxSwr: 4.5,
  maxProjectionAge: 120,
} as const;

export const DEFAULT_INPUT: CoastBaristaInput = {
  currency: 'USD',
  currentAge: 32,
  targetRetirementAge: 65,
  currentPortfolio: 120_000,
  annualSpending: 60_000,
  annualContribution: 20_000,
  nominalReturnPct: 7.0,
  inflationPct: 2.5,
  swrPct: 4.0,
  baristaAnnualIncome: 24_000,
  healthInsuranceBridge: 8_000,
  baristaAnnualSpending: 52_000,
};

export const PRESETS: readonly PresetDefinition[] = [
  {
    id: 'starter26',
    input: {
      currency: 'USD',
      currentAge: 26,
      targetRetirementAge: 65,
      currentPortfolio: 25_000,
      annualSpending: 55_000,
      annualContribution: 15_000,
      nominalReturnPct: 7.5,
      inflationPct: 2.5,
      swrPct: 4.0,
      baristaAnnualIncome: 25_000,
      healthInsuranceBridge: 6_000,
      baristaAnnualSpending: 45_000,
    },
  },
  {
    id: 'midCareer35',
    input: {
      currency: 'USD',
      currentAge: 35,
      targetRetirementAge: 65,
      currentPortfolio: 180_000,
      annualSpending: 65_000,
      annualContribution: 25_000,
      nominalReturnPct: 7.0,
      inflationPct: 2.5,
      swrPct: 4.0,
      baristaAnnualIncome: 24_000,
      healthInsuranceBridge: 8_000,
      baristaAnnualSpending: 54_000,
    },
  },
  {
    id: 'coasting40',
    input: {
      currency: 'USD',
      currentAge: 40,
      targetRetirementAge: 65,
      currentPortfolio: 600_000,
      annualSpending: 70_000,
      annualContribution: 20_000,
      nominalReturnPct: 7.0,
      inflationPct: 2.5,
      swrPct: 4.0,
      baristaAnnualIncome: 30_000,
      healthInsuranceBridge: 10_000,
      baristaAnnualSpending: 60_000,
    },
  },
  {
    id: 'barista45',
    input: {
      currency: 'USD',
      currentAge: 45,
      targetRetirementAge: 65,
      currentPortfolio: 750_000,
      annualSpending: 68_000,
      annualContribution: 18_000,
      nominalReturnPct: 6.5,
      inflationPct: 2.5,
      swrPct: 3.75,
      baristaAnnualIncome: 32_000,
      healthInsuranceBridge: 12_000,
      baristaAnnualSpending: 56_000,
    },
  },
];

export type CoastBaristaErrorCode =
  | 'invalidNumber'
  | 'invalidCurrentAge'
  | 'invalidTargetAge'
  | 'invalidPortfolio'
  | 'invalidAnnualSpending'
  | 'invalidContribution'
  | 'invalidNominalReturn'
  | 'invalidInflation'
  | 'invalidSwr'
  | 'invalidBaristaIncome'
  | 'invalidHealthBridge'
  | 'invalidBaristaSpending';

export type ValidationResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: CoastBaristaErrorCode };

export type MilestoneProgress = {
  target: number;
  fundedPct: number;
  surplus: number;
  alreadyReached: boolean;
  reachedBeforeTarget: boolean;
  yearsToReach: number | null;
  ageReached: number | null;
  yearsSavedVsTarget: number | null;
};

export type TrajectoryStatus = 'full' | 'coast' | 'barista' | 'accumulating';

export type TrajectoryPoint = {
  yearOffset: number;
  age: number;
  keepSaving: number;
  stopSavingNow: number;
  coastAtTargetPath: number;
  coastNeededAtAge: number;
  fullFireTarget: number;
  baristaFireTarget: number;
  status: TrajectoryStatus;
};

export type CoastBaristaResult = {
  input: CoastBaristaInput;
  realReturn: number;
  monthlyRealReturn: number;
  realReturnWarning: boolean;
  yearsRemaining: number;
  fullFireNumber: number;
  coastFireToday: number;
  baristaTotalAnnualNeed: number;
  baristaNetWithdrawal: number;
  baristaIncomeCoversAll: boolean;
  baristaFireNumber: number;
  baristaGapVsFull: number;
  coast: MilestoneProgress;
  barista: MilestoneProgress;
  fullFire: MilestoneProgress;
  projectedKeepSavingAtTarget: number;
  projectedCoastNowAtTarget: number;
  projectedCoastAtTargetAge: number;
  coastStopAgeForChart: number | null;
  trajectory: TrajectoryPoint[];
};

export function validateInput(input: CoastBaristaInput): CoastBaristaErrorCode | null {
  const nums: number[] = [
    input.currentAge,
    input.targetRetirementAge,
    input.currentPortfolio,
    input.annualSpending,
    input.annualContribution,
    input.nominalReturnPct,
    input.inflationPct,
    input.swrPct,
    input.baristaAnnualIncome,
    input.healthInsuranceBridge,
    input.baristaAnnualSpending,
  ];
  if (nums.some((n) => !Number.isFinite(n))) {
    return 'invalidNumber';
  }
  if (input.currentAge < LIMITS.minAge || input.currentAge > LIMITS.maxAge) {
    return 'invalidCurrentAge';
  }
  if (
    input.targetRetirementAge <= input.currentAge ||
    input.targetRetirementAge > LIMITS.maxTargetAge
  ) {
    return 'invalidTargetAge';
  }
  if (input.currentPortfolio < 0 || input.currentPortfolio > LIMITS.maxMoney) {
    return 'invalidPortfolio';
  }
  if (input.annualSpending < LIMITS.minSpending || input.annualSpending > LIMITS.maxMoney) {
    return 'invalidAnnualSpending';
  }
  if (input.annualContribution < 0 || input.annualContribution > LIMITS.maxMoney) {
    return 'invalidContribution';
  }
  if (
    input.nominalReturnPct < LIMITS.minNominalReturn ||
    input.nominalReturnPct > LIMITS.maxNominalReturn
  ) {
    return 'invalidNominalReturn';
  }
  if (input.inflationPct < LIMITS.minInflation || input.inflationPct > LIMITS.maxInflation) {
    return 'invalidInflation';
  }
  if (input.swrPct < LIMITS.minSwr || input.swrPct > LIMITS.maxSwr) {
    return 'invalidSwr';
  }
  if (input.baristaAnnualIncome < 0 || input.baristaAnnualIncome > LIMITS.maxMoney) {
    return 'invalidBaristaIncome';
  }
  if (input.healthInsuranceBridge < 0 || input.healthInsuranceBridge > LIMITS.maxMoney) {
    return 'invalidHealthBridge';
  }
  if (
    input.baristaAnnualSpending < LIMITS.minSpending ||
    input.baristaAnnualSpending > LIMITS.maxMoney
  ) {
    return 'invalidBaristaSpending';
  }
  return null;
}

/**
 * Exact Fisher real annual return: ((1 + nominal) / (1 + inflation)) - 1
 */
export function computeRealReturn(nominalReturnPct: number, inflationPct: number): number {
  return (1 + nominalReturnPct / 100) / (1 + inflationPct / 100) - 1;
}

/**
 * Required Coast FIRE balance at a given age so pure compounding hits fullFireNumber at targetAge.
 */
export function coastTargetAtAge(
  fullFireNumber: number,
  realReturn: number,
  age: number,
  targetAge: number,
): number {
  const remaining = Math.max(0, targetAge - age);
  if (remaining === 0) return fullFireNumber;
  const factor = Math.pow(1 + realReturn, remaining);
  if (factor <= 0 || !Number.isFinite(factor)) return fullFireNumber;
  return fullFireNumber / factor;
}

function resolveStatus(
  portfolio: number,
  fullTarget: number,
  coastNeeded: number,
  baristaTarget: number,
): TrajectoryStatus {
  if (portfolio >= fullTarget) return 'full';
  if (portfolio >= coastNeeded) return 'coast';
  if (portfolio >= baristaTarget) return 'barista';
  return 'accumulating';
}

export function calculateCoastBarista(
  input: CoastBaristaInput,
): ValidationResult<CoastBaristaResult> {
  const err = validateInput(input);
  if (err !== null) {
    return { ok: false, error: err };
  }

  const realReturn = computeRealReturn(input.nominalReturnPct, input.inflationPct);
  const realReturnWarning = realReturn <= 0;
  const monthlyRealReturn = Math.pow(1 + realReturn, 1 / 12) - 1;
  const monthlyContribution = input.annualContribution / 12;

  const yearsRemaining = input.targetRetirementAge - input.currentAge;
  const targetMonths = Math.round(yearsRemaining * 12);
  const maxSimMonths = Math.max(
    targetMonths,
    Math.round((LIMITS.maxProjectionAge - input.currentAge) * 12),
  );

  const swrFraction = input.swrPct / 100;
  const fullFireNumber = input.annualSpending / swrFraction;
  const coastFireToday = coastTargetAtAge(
    fullFireNumber,
    realReturn,
    input.currentAge,
    input.targetRetirementAge,
  );

  const baristaTotalAnnualNeed = input.baristaAnnualSpending + input.healthInsuranceBridge;
  const baristaNetWithdrawal = Math.max(0, baristaTotalAnnualNeed - input.baristaAnnualIncome);
  const baristaIncomeCoversAll = baristaNetWithdrawal === 0;
  const baristaFireNumber = baristaNetWithdrawal / swrFraction;
  const baristaGapVsFull = Math.max(0, fullFireNumber - baristaFireNumber);

  // Track exact month-by-month milestone crossings on the Keep Saving path.
  const coastAlready = input.currentPortfolio >= coastFireToday;
  const baristaAlready = input.currentPortfolio >= baristaFireNumber;
  const fullAlready = input.currentPortfolio >= fullFireNumber;

  let coastMonth: number | null = coastAlready ? 0 : null;
  let baristaMonth: number | null = baristaAlready ? 0 : null;
  let fullMonth: number | null = fullAlready ? 0 : null;

  let bal = input.currentPortfolio;
  for (let m = 1; m <= maxSimMonths; m++) {
    bal = bal * (1 + monthlyRealReturn) + monthlyContribution;
    const ageAtM = input.currentAge + m / 12;

    if (baristaMonth === null && bal >= baristaFireNumber) {
      baristaMonth = m;
    }
    if (coastMonth === null && m <= targetMonths) {
      const coastNeeded = coastTargetAtAge(
        fullFireNumber,
        realReturn,
        ageAtM,
        input.targetRetirementAge,
      );
      if (bal >= coastNeeded) {
        coastMonth = m;
      }
    }
    if (fullMonth === null && bal >= fullFireNumber) {
      fullMonth = m;
    }

    if (
      baristaMonth !== null &&
      fullMonth !== null &&
      (coastMonth !== null || m > targetMonths)
    ) {
      break;
    }
  }

  const coastStopMonth: number | null = coastMonth !== null && coastMonth <= targetMonths ? coastMonth : null;
  const coastStopAgeForChart: number | null =
    coastStopMonth !== null ? input.currentAge + coastStopMonth / 12 : null;

  const makeMilestone = (
    target: number,
    monthReached: number | null,
    alreadyReached: boolean,
  ): MilestoneProgress => {
    const fundedPct = target > 0 ? input.currentPortfolio / target : 1;
    const surplus = input.currentPortfolio - target;
    const yearsToReach = monthReached !== null ? monthReached / 12 : null;
    const ageReached = yearsToReach !== null ? input.currentAge + yearsToReach : null;
    const reachedBeforeTarget = ageReached !== null && ageReached <= input.targetRetirementAge;
    const yearsSavedVsTarget =
      ageReached !== null ? input.targetRetirementAge - ageReached : null;
    return {
      target,
      fundedPct,
      surplus,
      alreadyReached,
      reachedBeforeTarget,
      yearsToReach,
      ageReached,
      yearsSavedVsTarget,
    };
  };

  const coast = makeMilestone(coastFireToday, coastMonth, coastAlready);
  const barista = makeMilestone(baristaFireNumber, baristaMonth, baristaAlready);
  const fullFire = makeMilestone(fullFireNumber, fullMonth, fullAlready);

  // Build integer-year trajectory from currentAge to targetRetirementAge (monthly compounding underneath).
  const trajectory: TrajectoryPoint[] = [];
  let keepBal = input.currentPortfolio;
  let stopNowBal = input.currentPortfolio;
  let coastPathBal = input.currentPortfolio;

  const totalYears = Math.ceil(yearsRemaining);
  let monthCounter = 0;

  for (let y = 0; y <= totalYears; y++) {
    const age = Math.min(input.targetRetirementAge, input.currentAge + y);
    const coastNeededAtAge = coastTargetAtAge(
      fullFireNumber,
      realReturn,
      age,
      input.targetRetirementAge,
    );

    trajectory.push({
      yearOffset: age - input.currentAge,
      age,
      keepSaving: keepBal,
      stopSavingNow: stopNowBal,
      coastAtTargetPath: coastPathBal,
      coastNeededAtAge,
      fullFireTarget: fullFireNumber,
      baristaFireTarget: baristaFireNumber,
      status: resolveStatus(keepBal, fullFireNumber, coastNeededAtAge, baristaFireNumber),
    });

    if (age >= input.targetRetirementAge) {
      break;
    }

    const nextAge = Math.min(input.targetRetirementAge, input.currentAge + y + 1);
    const monthsThisStep = Math.max(1, Math.round((nextAge - age) * 12));

    for (let sm = 0; sm < monthsThisStep; sm++) {
      monthCounter += 1;
      keepBal = keepBal * (1 + monthlyRealReturn) + monthlyContribution;
      stopNowBal = stopNowBal * (1 + monthlyRealReturn);
      const shouldContributeOnCoastPath =
        coastStopMonth === null ? true : monthCounter <= coastStopMonth;
      coastPathBal =
        coastPathBal * (1 + monthlyRealReturn) +
        (shouldContributeOnCoastPath ? monthlyContribution : 0);
    }
  }

  const lastPoint = trajectory[trajectory.length - 1];
  const projectedKeepSavingAtTarget = lastPoint ? lastPoint.keepSaving : input.currentPortfolio;
  const projectedCoastNowAtTarget = lastPoint ? lastPoint.stopSavingNow : input.currentPortfolio;
  const projectedCoastAtTargetAge = lastPoint
    ? lastPoint.coastAtTargetPath
    : input.currentPortfolio;

  return {
    ok: true,
    data: {
      input,
      realReturn,
      monthlyRealReturn,
      realReturnWarning,
      yearsRemaining,
      fullFireNumber,
      coastFireToday,
      baristaTotalAnnualNeed,
      baristaNetWithdrawal,
      baristaIncomeCoversAll,
      baristaFireNumber,
      baristaGapVsFull,
      coast,
      barista,
      fullFire,
      projectedKeepSavingAtTarget,
      projectedCoastNowAtTarget,
      projectedCoastAtTargetAge,
      coastStopAgeForChart,
      trajectory,
    },
  };
}

export type SummaryLabels = {
  title: string;
  realReturn: string;
  fullFire: string;
  coastToday: string;
  funded: string;
  surplus: string;
  shortfall: string;
  coastAge: string;
  baristaFire: string;
  baristaSavings: string;
  fullFireAge: string;
  yearsSaved: string;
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

export function buildSummaryText(
  result: CoastBaristaResult,
  labels: SummaryLabels,
  fmt: SummaryFormatters,
): string {
  const coastStatus = result.coast.alreadyReached
    ? labels.alreadyReached
    : result.coast.ageReached !== null
      ? `${labels.ageUnit} ${fmt.decimal(result.coast.ageReached, 1)}`
      : labels.unreachable;

  const fullStatus = result.fullFire.alreadyReached
    ? labels.alreadyReached
    : result.fullFire.ageReached !== null
      ? `${labels.ageUnit} ${fmt.decimal(result.fullFire.ageReached, 1)}`
      : labels.unreachable;

  const diffLabel = result.coast.surplus >= 0 ? labels.surplus : labels.shortfall;
  const savedStr =
    result.coast.yearsSavedVsTarget !== null
      ? `${fmt.decimal(result.coast.yearsSavedVsTarget, 1)} ${labels.yearsUnit}`
      : '—';

  const lines: string[] = [
    labels.title,
    `${labels.realReturn}: ${fmt.percent(result.realReturn)}`,
    `${labels.fullFire}: ${fmt.money(result.fullFireNumber)} (${labels.fullFireAge}: ${fullStatus})`,
    `${labels.coastToday}: ${fmt.money(result.coastFireToday)} (${labels.funded}: ${fmt.percent(result.coast.fundedPct)}, ${diffLabel}: ${fmt.money(Math.abs(result.coast.surplus))})`,
    `${labels.coastAge}: ${coastStatus} (${labels.yearsSaved}: ${savedStr})`,
    `${labels.baristaFire}: ${fmt.money(result.baristaFireNumber)} (${labels.baristaSavings}: ${fmt.money(result.baristaGapVsFull)})`,
    '',
    labels.disclaimer,
  ];
  return lines.join('\n');
}

export type CsvLabels = {
  year: string;
  age: string;
  keepSaving: string;
  stopSavingNow: string;
  coastAtTarget: string;
  coastThreshold: string;
  fullTarget: string;
  baristaTarget: string;
  status: string;
  statusFull: string;
  statusCoast: string;
  statusBarista: string;
  statusAccumulating: string;
};

function csvCell(value: string | number): string {
  const str = String(value);
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (safe.includes(',') || safe.includes('"') || safe.includes('\n')) {
    return `"${safe.replaceAll('"', '""')}"`;
  }
  return safe;
}

export function buildProjectionCsv(result: CoastBaristaResult, labels: CsvLabels): string {
  const header = [
    labels.year,
    labels.age,
    labels.keepSaving,
    labels.stopSavingNow,
    labels.coastAtTarget,
    labels.coastThreshold,
    labels.fullTarget,
    labels.baristaTarget,
    labels.status,
  ]
    .map(csvCell)
    .join(',');

  const statusText = (s: TrajectoryStatus): string => {
    switch (s) {
      case 'full':
        return labels.statusFull;
      case 'coast':
        return labels.statusCoast;
      case 'barista':
        return labels.statusBarista;
      default:
        return labels.statusAccumulating;
    }
  };

  const rows = result.trajectory.map((pt) =>
    [
      pt.yearOffset,
      Math.round(pt.age * 10) / 10,
      Math.round(pt.keepSaving),
      Math.round(pt.stopSavingNow),
      Math.round(pt.coastAtTargetPath),
      Math.round(pt.coastNeededAtAge),
      Math.round(pt.fullFireTarget),
      Math.round(pt.baristaFireTarget),
      statusText(pt.status),
    ]
      .map(csvCell)
      .join(','),
  );

  return [header, ...rows].join('\n');
}
