export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'VND' | 'JPY';

export type ContributionFrequency = 'monthly' | 'biweekly' | 'quarterly' | 'annual';

export type ContributionTiming = 'end' | 'beginning';

export type CompoundingFrequency = 'daily' | 'monthly' | 'quarterly' | 'semiannual' | 'annual';

export type CompoundInput = {
  currency: CurrencyCode;
  initialPrincipal: number;
  regularContribution: number;
  contributionFrequency: ContributionFrequency;
  contributionTiming: ContributionTiming;
  annualReturnPct: number;
  compoundingFrequency: CompoundingFrequency;
  horizonYears: number;
  inflationPct: number;
  annualStepUpPct: number;
  annualTaxDragPct: number;
};

export type CompoundErrorCode =
  | 'invalidNumber'
  | 'invalidCurrency'
  | 'invalidContributionFrequency'
  | 'invalidContributionTiming'
  | 'invalidCompoundingFrequency'
  | 'principalRange'
  | 'contributionRange'
  | 'annualReturnRange'
  | 'horizonYearsRange'
  | 'inflationRange'
  | 'stepUpRange'
  | 'taxDragRange';

export type CompoundResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: CompoundErrorCode };

export type YearlyRow = {
  year: number;
  startingBalance: number;
  annualContribution: number;
  annualInterest: number;
  cumulativeContributions: number;
  totalContributed: number;
  totalInterest: number;
  endingBalance: number;
  realBalance: number;
  isCrossover: boolean;
};

export type MilestoneHit = {
  amount: number;
  reachedYear: number | null;
  reachedMonth: number | null;
  alreadyReached: boolean;
};

export type ScenarioSummary = {
  id: 'low' | 'baseline' | 'high';
  annualReturnPct: number;
  netAnnualReturnPct: number;
  effectiveAnnualRatePct: number;
  endingBalance: number;
  realBalance: number;
  totalContributed: number;
  totalInterest: number;
};

export type DelayComparison = {
  delayYears: number;
  delayedHorizonYears: number;
  delayedEndingBalance: number;
  delayedRealBalance: number;
  delayedTotalContributed: number;
  costOfWaitingNominal: number;
  costOfWaitingReal: number;
};

export type RuleOf72Summary = {
  netAnnualReturnPct: number;
  rule72NominalYears: number | null;
  exactNominalDoublingYears: number | null;
  realEffectiveAnnualRatePct: number;
  exactRealDoublingYears: number | null;
};

export type CompoundChartPoint = {
  year: number;
  principalLayer: number;
  contributionsLayer: number;
  interestLayer: number;
  endingBalance: number;
  realBalance: number;
  lowBalance: number;
  highBalance: number;
};

export type CompoundSimulation = {
  input: CompoundInput;
  netAnnualReturnPct: number;
  effectiveAnnualRatePct: number;
  realEffectiveAnnualRatePct: number;
  endingBalance: number;
  realBalance: number;
  totalContributionsOnly: number;
  totalContributed: number;
  totalInterest: number;
  interestSharePct: number;
  annualizedContributionYear1: number;
  annualizedContributionFinalYear: number;
  crossoverYear: number | null;
  milestones: MilestoneHit[];
  yearlySchedule: YearlyRow[];
  chartPoints: CompoundChartPoint[];
  scenarios: {
    low: ScenarioSummary;
    baseline: ScenarioSummary;
    high: ScenarioSummary;
  };
  delayComparison: DelayComparison | null;
  ruleOf72: RuleOf72Summary;
};

export type CsvHeaders = {
  year: string;
  startingBalance: string;
  annualContribution: string;
  annualInterest: string;
  totalContributed: string;
  totalInterest: string;
  endingBalance: string;
  realBalance: string;
};

export type StackedChartGeometry = {
  width: number;
  height: number;
  padLeft: number;
  padRight: number;
  padTop: number;
  padBottom: number;
  plotW: number;
  plotH: number;
  maxVal: number;
  yTicks: number[];
  xTicks: number[];
  principalPath: string;
  contributionsPath: string;
  interestPath: string;
  totalLinePath: string;
  realLinePath: string;
  highLinePath: string;
  lowLinePath: string;
  coords: Array<{
    year: number;
    x: number;
    yPrincipal: number;
    yContribTop: number;
    yTotal: number;
    yReal: number;
    yHigh: number;
    yLow: number;
  }>;
};

export const CURRENCIES: readonly CurrencyCode[] = ['USD', 'EUR', 'GBP', 'VND', 'JPY'];

export const CURRENCY_META: Record<CurrencyCode, { symbol: string; decimals: number; milestoneScale: number }> = {
  USD: { symbol: '$', decimals: 2, milestoneScale: 1 },
  EUR: { symbol: '€', decimals: 2, milestoneScale: 1 },
  GBP: { symbol: '£', decimals: 2, milestoneScale: 1 },
  VND: { symbol: '₫', decimals: 0, milestoneScale: 10_000 },
  JPY: { symbol: '¥', decimals: 0, milestoneScale: 100 },
};

export const CONTRIBUTION_FREQUENCIES: readonly ContributionFrequency[] = [
  'monthly',
  'biweekly',
  'quarterly',
  'annual',
];

export const CONTRIBUTION_TIMINGS: readonly ContributionTiming[] = ['end', 'beginning'];

export const COMPOUNDING_FREQUENCIES: readonly CompoundingFrequency[] = [
  'daily',
  'monthly',
  'quarterly',
  'semiannual',
  'annual',
];

export const COMPOUNDING_PERIODS: Record<CompoundingFrequency, number> = {
  daily: 365,
  monthly: 12,
  quarterly: 4,
  semiannual: 2,
  annual: 1,
};

export const BASE_MILESTONES: readonly number[] = [100_000, 250_000, 500_000, 1_000_000];

export const COMPARISON_DELTA_PCT = 2;
export const DELAY_YEARS = 5;

export const LIMITS = {
  minPrincipal: 0,
  maxPrincipal: 100_000_000_000,
  minContribution: 0,
  maxContribution: 10_000_000_000,
  minAnnualReturnPct: -50,
  maxAnnualReturnPct: 50,
  minHorizonYears: 1,
  maxHorizonYears: 60,
  minInflationPct: 0,
  maxInflationPct: 30,
  minStepUpPct: 0,
  maxStepUpPct: 15,
  minTaxDragPct: 0,
  maxTaxDragPct: 15,
} as const;

export const DEFAULT_INPUT: CompoundInput = {
  currency: 'USD',
  initialPrincipal: 10_000,
  regularContribution: 500,
  contributionFrequency: 'monthly',
  contributionTiming: 'end',
  annualReturnPct: 7,
  compoundingFrequency: 'monthly',
  horizonYears: 20,
  inflationPct: 2.5,
  annualStepUpPct: 0,
  annualTaxDragPct: 0,
};

function isCurrency(value: unknown): value is CurrencyCode {
  return CURRENCIES.includes(value as CurrencyCode);
}

function isContributionFrequency(value: unknown): value is ContributionFrequency {
  return CONTRIBUTION_FREQUENCIES.includes(value as ContributionFrequency);
}

function isContributionTiming(value: unknown): value is ContributionTiming {
  return CONTRIBUTION_TIMINGS.includes(value as ContributionTiming);
}

function isCompoundingFrequency(value: unknown): value is CompoundingFrequency {
  return COMPOUNDING_FREQUENCIES.includes(value as CompoundingFrequency);
}

function roundTo(value: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  const rounded = Math.round(value * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

/**
 * Returns the effective annual rate (as a decimal fraction) for a nominal rate
 * compounded `periodsPerYear` times per year.
 */
export function effectiveAnnualRate(annualRatePct: number, frequency: CompoundingFrequency): number {
  const n = COMPOUNDING_PERIODS[frequency];
  const r = annualRatePct / 100;
  return Math.pow(1 + r / n, n) - 1;
}

/**
 * Equivalent single-month growth factor for a nominal annual rate and compounding schedule.
 */
export function monthlyGrowthFactor(annualRatePct: number, frequency: CompoundingFrequency): number {
  const n = COMPOUNDING_PERIODS[frequency];
  const r = annualRatePct / 100;
  return Math.pow(1 + r / n, n / 12);
}

function contributionsPerYear(freq: ContributionFrequency): number {
  if (freq === 'monthly') return 12;
  if (freq === 'biweekly') return 26;
  if (freq === 'quarterly') return 4;
  return 1;
}

function monthlyContributionAmount(
  monthIndex: number,
  baseContribution: number,
  frequency: ContributionFrequency,
  timing: ContributionTiming,
  stepUpPct: number,
): number {
  if (baseContribution <= 0) return 0;
  const zeroBasedYear = Math.floor((monthIndex - 1) / 12);
  const scaled = baseContribution * Math.pow(1 + stepUpPct / 100, zeroBasedYear);

  if (frequency === 'monthly') return scaled;
  if (frequency === 'biweekly') return scaled * (26 / 12);
  if (frequency === 'quarterly') {
    const isDue = timing === 'beginning' ? (monthIndex - 1) % 3 === 0 : monthIndex % 3 === 0;
    return isDue ? scaled : 0;
  }
  const isDue = timing === 'beginning' ? (monthIndex - 1) % 12 === 0 : monthIndex % 12 === 0;
  return isDue ? scaled : 0;
}

export function validateCompoundInput(input: CompoundInput): CompoundResult<CompoundInput> {
  if (!isCurrency(input.currency)) {
    return { ok: false, error: 'invalidCurrency' };
  }
  if (!isContributionFrequency(input.contributionFrequency)) {
    return { ok: false, error: 'invalidContributionFrequency' };
  }
  if (!isContributionTiming(input.contributionTiming)) {
    return { ok: false, error: 'invalidContributionTiming' };
  }
  if (!isCompoundingFrequency(input.compoundingFrequency)) {
    return { ok: false, error: 'invalidCompoundingFrequency' };
  }

  if (
    !Number.isFinite(input.initialPrincipal) ||
    !Number.isFinite(input.regularContribution) ||
    !Number.isFinite(input.annualReturnPct) ||
    !Number.isFinite(input.horizonYears) ||
    !Number.isFinite(input.inflationPct) ||
    !Number.isFinite(input.annualStepUpPct) ||
    !Number.isFinite(input.annualTaxDragPct)
  ) {
    return { ok: false, error: 'invalidNumber' };
  }

  if (input.initialPrincipal < LIMITS.minPrincipal || input.initialPrincipal > LIMITS.maxPrincipal) {
    return { ok: false, error: 'principalRange' };
  }
  if (
    input.regularContribution < LIMITS.minContribution ||
    input.regularContribution > LIMITS.maxContribution
  ) {
    return { ok: false, error: 'contributionRange' };
  }
  if (
    input.annualReturnPct < LIMITS.minAnnualReturnPct ||
    input.annualReturnPct > LIMITS.maxAnnualReturnPct
  ) {
    return { ok: false, error: 'annualReturnRange' };
  }
  if (
    !Number.isInteger(input.horizonYears) ||
    input.horizonYears < LIMITS.minHorizonYears ||
    input.horizonYears > LIMITS.maxHorizonYears
  ) {
    return { ok: false, error: 'horizonYearsRange' };
  }
  if (input.inflationPct < LIMITS.minInflationPct || input.inflationPct > LIMITS.maxInflationPct) {
    return { ok: false, error: 'inflationRange' };
  }
  if (
    input.annualStepUpPct < LIMITS.minStepUpPct ||
    input.annualStepUpPct > LIMITS.maxStepUpPct
  ) {
    return { ok: false, error: 'stepUpRange' };
  }
  if (
    input.annualTaxDragPct < LIMITS.minTaxDragPct ||
    input.annualTaxDragPct > LIMITS.maxTaxDragPct
  ) {
    return { ok: false, error: 'taxDragRange' };
  }

  return { ok: true, data: input };
}

type CorePathResult = {
  netAnnualReturnPct: number;
  ear: number;
  realEar: number;
  yearlySchedule: YearlyRow[];
  endingBalance: number;
  realBalance: number;
  totalContributionsOnly: number;
  totalContributed: number;
  totalInterest: number;
  crossoverYear: number | null;
  milestoneHits: MilestoneHit[];
};

function runCoreSimulation(
  input: CompoundInput,
  grossAnnualReturnPct: number,
  horizonYears: number,
): CorePathResult {
  const netAnnualReturnPct = grossAnnualReturnPct - input.annualTaxDragPct;
  const factor = monthlyGrowthFactor(netAnnualReturnPct, input.compoundingFrequency);
  const ear = effectiveAnnualRate(netAnnualReturnPct, input.compoundingFrequency);
  const inflationRate = input.inflationPct / 100;
  const realEar = (1 + ear) / (1 + inflationRate) - 1;

  const scale = CURRENCY_META[input.currency].milestoneScale;
  const thresholds = BASE_MILESTONES.map((m) => m * scale);
  const milestoneHits: MilestoneHit[] = thresholds.map((amount) => ({
    amount,
    reachedYear: input.initialPrincipal >= amount ? 0 : null,
    reachedMonth: input.initialPrincipal >= amount ? 0 : null,
    alreadyReached: input.initialPrincipal >= amount,
  }));

  let balance = input.initialPrincipal;
  let cumulativeContributions = 0;
  let crossoverYear: number | null = null;
  const yearlySchedule: YearlyRow[] = [];

  for (let year = 1; year <= horizonYears; year++) {
    const startingBalance = balance;
    let annualContribution = 0;

    for (let mInYear = 1; mInYear <= 12; mInYear++) {
      const m = (year - 1) * 12 + mInYear;
      const contrib = monthlyContributionAmount(
        m,
        input.regularContribution,
        input.contributionFrequency,
        input.contributionTiming,
        input.annualStepUpPct,
      );

      if (input.contributionTiming === 'beginning') {
        balance += contrib;
        balance *= factor;
      } else {
        balance *= factor;
        balance += contrib;
      }

      annualContribution += contrib;
      cumulativeContributions += contrib;

      for (const hit of milestoneHits) {
        if (hit.reachedMonth === null && balance >= hit.amount) {
          hit.reachedMonth = m;
          hit.reachedYear = m / 12;
        }
      }
    }

    const totalContributed = input.initialPrincipal + cumulativeContributions;
    const annualInterest = balance - startingBalance - annualContribution;
    const totalInterest = balance - totalContributed;
    const realBalance = balance / Math.pow(1 + inflationRate, year);
    const isCrossover = annualContribution > 0 && annualInterest > annualContribution;

    if (isCrossover && crossoverYear === null) {
      crossoverYear = year;
    }

    yearlySchedule.push({
      year,
      startingBalance,
      annualContribution,
      annualInterest,
      cumulativeContributions,
      totalContributed,
      totalInterest,
      endingBalance: balance,
      realBalance,
      isCrossover,
    });
  }

  const totalContributed = input.initialPrincipal + cumulativeContributions;
  const totalInterest = balance - totalContributed;
  const realBalance = balance / Math.pow(1 + inflationRate, horizonYears);

  return {
    netAnnualReturnPct,
    ear,
    realEar,
    yearlySchedule,
    endingBalance: balance,
    realBalance,
    totalContributionsOnly: cumulativeContributions,
    totalContributed,
    totalInterest,
    crossoverYear,
    milestoneHits,
  };
}

function toScenarioSummary(
  id: 'low' | 'baseline' | 'high',
  grossAnnualReturnPct: number,
  core: CorePathResult,
): ScenarioSummary {
  return {
    id,
    annualReturnPct: grossAnnualReturnPct,
    netAnnualReturnPct: core.netAnnualReturnPct,
    effectiveAnnualRatePct: core.ear * 100,
    endingBalance: core.endingBalance,
    realBalance: core.realBalance,
    totalContributed: core.totalContributed,
    totalInterest: core.totalInterest,
  };
}

export function simulateCompoundGrowth(
  input: CompoundInput,
): CompoundResult<CompoundSimulation> {
  const validated = validateCompoundInput(input);
  if (!validated.ok) return validated;

  const clean = validated.data;
  const baseline = runCoreSimulation(clean, clean.annualReturnPct, clean.horizonYears);

  const lowRate = Math.max(LIMITS.minAnnualReturnPct, clean.annualReturnPct - COMPARISON_DELTA_PCT);
  const highRate = Math.min(LIMITS.maxAnnualReturnPct, clean.annualReturnPct + COMPARISON_DELTA_PCT);

  const low = runCoreSimulation(clean, lowRate, clean.horizonYears);
  const high = runCoreSimulation(clean, highRate, clean.horizonYears);

  const chartPoints: CompoundChartPoint[] = [
    {
      year: 0,
      principalLayer: clean.initialPrincipal,
      contributionsLayer: 0,
      interestLayer: 0,
      endingBalance: clean.initialPrincipal,
      realBalance: clean.initialPrincipal,
      lowBalance: clean.initialPrincipal,
      highBalance: clean.initialPrincipal,
    },
  ];

  for (let i = 0; i < baseline.yearlySchedule.length; i++) {
    const row = baseline.yearlySchedule[i];
    const lowRow = low.yearlySchedule[i];
    const highRow = high.yearlySchedule[i];

    const clampedPrincipal = Math.max(0, Math.min(clean.initialPrincipal, row.endingBalance));
    const clampedContribTop = Math.max(
      clampedPrincipal,
      Math.min(clean.initialPrincipal + row.cumulativeContributions, row.endingBalance),
    );
    const totalTop = Math.max(clampedContribTop, row.endingBalance);

    chartPoints.push({
      year: row.year,
      principalLayer: clampedPrincipal,
      contributionsLayer: clampedContribTop - clampedPrincipal,
      interestLayer: totalTop - clampedContribTop,
      endingBalance: Math.max(0, row.endingBalance),
      realBalance: Math.max(0, row.realBalance),
      lowBalance: Math.max(0, lowRow.endingBalance),
      highBalance: Math.max(0, highRow.endingBalance),
    });
  }

  let delayComparison: DelayComparison | null = null;
  if (clean.horizonYears > 1) {
    const delayYears = Math.min(DELAY_YEARS, clean.horizonYears - 1);
    const delayedHorizon = clean.horizonYears - delayYears;
    const delayed = runCoreSimulation(clean, clean.annualReturnPct, delayedHorizon);
    delayComparison = {
      delayYears,
      delayedHorizonYears: delayedHorizon,
      delayedEndingBalance: delayed.endingBalance,
      delayedRealBalance: delayed.realBalance,
      delayedTotalContributed: delayed.totalContributed,
      costOfWaitingNominal: baseline.endingBalance - delayed.endingBalance,
      costOfWaitingReal: baseline.realBalance - delayed.realBalance,
    };
  }

  const rule72: RuleOf72Summary = {
    netAnnualReturnPct: baseline.netAnnualReturnPct,
    rule72NominalYears:
      baseline.netAnnualReturnPct > 0 ? 72 / baseline.netAnnualReturnPct : null,
    exactNominalDoublingYears:
      baseline.ear > 0 ? Math.log(2) / Math.log(1 + baseline.ear) : null,
    realEffectiveAnnualRatePct: baseline.realEar * 100,
    exactRealDoublingYears:
      baseline.realEar > 0 ? Math.log(2) / Math.log(1 + baseline.realEar) : null,
  };

  const paymentsPerYear = contributionsPerYear(clean.contributionFrequency);
  const annualizedContributionYear1 = clean.regularContribution * paymentsPerYear;
  const annualizedContributionFinalYear =
    annualizedContributionYear1 *
    Math.pow(1 + clean.annualStepUpPct / 100, Math.max(0, clean.horizonYears - 1));

  const interestSharePct =
    baseline.endingBalance > 0 ? (baseline.totalInterest / baseline.endingBalance) * 100 : 0;

  return {
    ok: true,
    data: {
      input: clean,
      netAnnualReturnPct: baseline.netAnnualReturnPct,
      effectiveAnnualRatePct: baseline.ear * 100,
      realEffectiveAnnualRatePct: baseline.realEar * 100,
      endingBalance: baseline.endingBalance,
      realBalance: baseline.realBalance,
      totalContributionsOnly: baseline.totalContributionsOnly,
      totalContributed: baseline.totalContributed,
      totalInterest: baseline.totalInterest,
      interestSharePct,
      annualizedContributionYear1,
      annualizedContributionFinalYear,
      crossoverYear: baseline.crossoverYear,
      milestones: baseline.milestoneHits,
      yearlySchedule: baseline.yearlySchedule,
      chartPoints,
      scenarios: {
        low: toScenarioSummary('low', lowRate, low),
        baseline: toScenarioSummary('baseline', clean.annualReturnPct, baseline),
        high: toScenarioSummary('high', highRate, high),
      },
      delayComparison,
      ruleOf72: rule72,
    },
  };
}

function buildLinePath(
  coords: readonly { x: number; y: number }[],
): string {
  if (coords.length === 0) return '';
  return coords
    .map((pt, i) => `${i === 0 ? 'M' : 'L'}${pt.x.toFixed(2)},${pt.y.toFixed(2)}`)
    .join(' ');
}

function buildAreaBandPath(
  topCoords: readonly { x: number; y: number }[],
  bottomCoords: readonly { x: number; y: number }[],
): string {
  if (topCoords.length === 0 || bottomCoords.length === 0) return '';
  const forward = topCoords
    .map((pt, i) => `${i === 0 ? 'M' : 'L'}${pt.x.toFixed(2)},${pt.y.toFixed(2)}`)
    .join(' ');
  const backward = [...bottomCoords]
    .reverse()
    .map((pt) => `L${pt.x.toFixed(2)},${pt.y.toFixed(2)}`)
    .join(' ');
  return `${forward} ${backward} Z`;
}

export function buildStackedChartGeometry(
  points: readonly CompoundChartPoint[],
  includeComparison: boolean = false,
): StackedChartGeometry {
  const width = 760;
  const height = 310;
  const padLeft = 68;
  const padRight = 24;
  const padTop = 24;
  const padBottom = 42;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxYear = Math.max(1, points[points.length - 1]?.year ?? 1);
  let maxVal = 0;
  for (const pt of points) {
    if (pt.endingBalance > maxVal) maxVal = pt.endingBalance;
    if (pt.realBalance > maxVal) maxVal = pt.realBalance;
    if (includeComparison) {
      if (pt.highBalance > maxVal) maxVal = pt.highBalance;
      if (pt.lowBalance > maxVal) maxVal = pt.lowBalance;
    }
  }
  if (!Number.isFinite(maxVal) || maxVal <= 0) {
    maxVal = 1;
  } else {
    maxVal *= 1.08;
  }

  const getX = (year: number) => padLeft + (year / maxYear) * plotW;
  const getY = (val: number) => padTop + (1 - val / maxVal) * plotH;
  const baseLineY = padTop + plotH;

  const coords = points.map((pt) => {
    const x = getX(pt.year);
    const contribTopVal = pt.principalLayer + pt.contributionsLayer;
    const totalVal = contribTopVal + pt.interestLayer;
    return {
      year: pt.year,
      x,
      yPrincipal: getY(pt.principalLayer),
      yContribTop: getY(contribTopVal),
      yTotal: getY(totalVal),
      yReal: getY(pt.realBalance),
      yHigh: getY(pt.highBalance),
      yLow: getY(pt.lowBalance),
    };
  });

  const baseCoords = coords.map((c) => ({ x: c.x, y: baseLineY }));
  const principalCoords = coords.map((c) => ({ x: c.x, y: c.yPrincipal }));
  const contribTopCoords = coords.map((c) => ({ x: c.x, y: c.yContribTop }));
  const totalCoords = coords.map((c) => ({ x: c.x, y: c.yTotal }));
  const realCoords = coords.map((c) => ({ x: c.x, y: c.yReal }));
  const highCoords = coords.map((c) => ({ x: c.x, y: c.yHigh }));
  const lowCoords = coords.map((c) => ({ x: c.x, y: c.yLow }));

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => maxVal * t);

  const yearStep = maxYear <= 10 ? 1 : maxYear <= 20 ? 2 : maxYear <= 35 ? 5 : 10;
  const xTicks: number[] = [];
  for (let y = 0; y <= maxYear; y += yearStep) {
    xTicks.push(y);
  }
  if (xTicks[xTicks.length - 1] !== maxYear) {
    xTicks.push(maxYear);
  }

  return {
    width,
    height,
    padLeft,
    padRight,
    padTop,
    padBottom,
    plotW,
    plotH,
    maxVal,
    yTicks,
    xTicks,
    principalPath: buildAreaBandPath(principalCoords, baseCoords),
    contributionsPath: buildAreaBandPath(contribTopCoords, principalCoords),
    interestPath: buildAreaBandPath(totalCoords, contribTopCoords),
    totalLinePath: buildLinePath(totalCoords),
    realLinePath: buildLinePath(realCoords),
    highLinePath: buildLinePath(highCoords),
    lowLinePath: buildLinePath(lowCoords),
    coords,
  };
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (str.includes('"') || str.includes(',') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

export function buildGrowthCsv(
  rows: readonly YearlyRow[],
  headers: CsvHeaders,
  decimals: number = 2,
): string {
  const headerLine = [
    headers.year,
    headers.startingBalance,
    headers.annualContribution,
    headers.annualInterest,
    headers.totalContributed,
    headers.totalInterest,
    headers.endingBalance,
    headers.realBalance,
  ]
    .map(escapeCsvCell)
    .join(',');

  const fmt = (val: number) => roundTo(val, decimals).toFixed(decimals);

  const lines = rows.map((row) =>
    [
      row.year,
      fmt(row.startingBalance),
      fmt(row.annualContribution),
      fmt(row.annualInterest),
      fmt(row.totalContributed),
      fmt(row.totalInterest),
      fmt(row.endingBalance),
      fmt(row.realBalance),
    ]
      .map(escapeCsvCell)
      .join(','),
  );

  return [headerLine, ...lines].join('\r\n');
}
