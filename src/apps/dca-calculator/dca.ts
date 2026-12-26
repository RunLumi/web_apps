import type { CsvLayout } from '../../lib/i18n/format';

export type DcaScenario = 'steady' | 'earlyCrash' | 'lateCrash' | 'flat';

export type DcaWinner = 'lumpSum' | 'dca' | 'tie';

export type DcaInput = {
  totalCapital: number;
  dcaMonths: number;
  horizonYears: number;
  annualReturnPct: number;
  cashApyPct: number;
  scenario: DcaScenario;
};

export type DcaErrorCode =
  | 'invalidNumber'
  | 'totalCapitalRange'
  | 'horizonYearsRange'
  | 'dcaMonthsRange'
  | 'annualReturnRange'
  | 'cashApyRange'
  | 'invalidScenario';

export type DcaValidationResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: DcaErrorCode };

export type DcaMonthlyPoint = {
  month: number;
  year: number;
  marketPrice: number;
  lumpSumValue: number;
  dcaInvestedValue: number;
  dcaCashValue: number;
  dcaTotalValue: number;
  difference: number;
};

export type DcaYearlyRow = {
  year: number;
  marketPrice: number;
  marketChangePct: number;
  lumpSumValue: number;
  lumpSumGain: number;
  dcaInvestedValue: number;
  dcaCashValue: number;
  dcaTotalValue: number;
  dcaGain: number;
  difference: number;
};

export type ScenarioSummary = {
  scenario: DcaScenario;
  lumpSumFinal: number;
  lumpSumGain: number;
  lumpSumReturnPct: number;
  lumpSumAvgCost: number;
  lumpSumMaxDrawdownPct: number;
  dcaFinal: number;
  dcaGain: number;
  dcaReturnPct: number;
  dcaCashInterestEarned: number;
  dcaAvgCost: number;
  dcaMaxDrawdownPct: number;
  difference: number;
  differencePct: number;
  winner: DcaWinner;
};

export type DcaResult = {
  input: DcaInput;
  horizonMonths: number;
  monthlyTranche: number;
  effectiveAnnualReturnPct: number;
  recoveryAnnualReturnPct: number | null;
  active: ScenarioSummary;
  scenarios: ScenarioSummary[];
  monthlySeries: DcaMonthlyPoint[];
  yearlySchedule: DcaYearlyRow[];
};

export type YearlyCsvHeaders = {
  year: string;
  marketPrice: string;
  lumpSumValue: string;
  lumpSumGain: string;
  dcaTotalValue: string;
  dcaInvestedValue: string;
  dcaCashValue: string;
  dcaGain: string;
  difference: string;
};

export const SCENARIOS: readonly DcaScenario[] = ['steady', 'earlyCrash', 'lateCrash', 'flat'];

export const INITIAL_PRICE = 100;
export const CRASH_YEAR_RETURN_PCT = -25;
export const TIE_EPSILON = 0.01;

export const LIMITS = {
  minTotalCapital: 100,
  maxTotalCapital: 100_000_000,
  minHorizonYears: 1,
  maxHorizonYears: 50,
  minDcaMonths: 1,
  minAnnualReturnPct: -90,
  maxAnnualReturnPct: 50,
  minCashApyPct: 0,
  maxCashApyPct: 25,
} as const;

export const DEFAULT_INPUT: DcaInput = {
  totalCapital: 12000,
  dcaMonths: 12,
  horizonYears: 10,
  annualReturnPct: 8,
  cashApyPct: 3,
  scenario: 'steady',
};

function isValidScenario(value: unknown): value is DcaScenario {
  return (
    value === 'steady' ||
    value === 'earlyCrash' ||
    value === 'lateCrash' ||
    value === 'flat'
  );
}

/**
 * Converts an effective annual percentage return into the equivalent monthly
 * compounding rate so 12 months multiply to (1 + annualPct / 100).
 */
export function effectiveMonthlyRate(annualPct: number): number {
  return Math.pow(1 + annualPct / 100, 1 / 12) - 1;
}

/**
 * Builds deterministic monthly market return rates for a hypothetical scenario.
 * Steady, Early Crash, and Late Crash share the exact same ending cumulative
 * multiple when horizonYears > 1 to isolate sequence-of-returns effects.
 */
export function buildMonthlyRates(
  scenario: DcaScenario,
  horizonYears: number,
  annualReturnPct: number,
): { rates: number[]; recoveryAnnualReturnPct: number | null } {
  const totalMonths = horizonYears * 12;

  if (scenario === 'flat') {
    return {
      rates: Array.from({ length: totalMonths }, () => 0),
      recoveryAnnualReturnPct: null,
    };
  }

  if (scenario === 'steady') {
    const steadyMonthly = effectiveMonthlyRate(annualReturnPct);
    return {
      rates: Array.from({ length: totalMonths }, () => steadyMonthly),
      recoveryAnnualReturnPct: null,
    };
  }

  const crashMonths = Math.min(12, totalMonths);
  const crashMonthly = effectiveMonthlyRate(CRASH_YEAR_RETURN_PCT);
  const remainingMonths = totalMonths - crashMonths;

  if (remainingMonths === 0) {
    return {
      rates: Array.from({ length: totalMonths }, () => crashMonthly),
      recoveryAnnualReturnPct: null,
    };
  }

  const targetTotalMultiple = Math.pow(1 + annualReturnPct / 100, horizonYears);
  const crashMultiple = 1 + CRASH_YEAR_RETURN_PCT / 100;
  const recoveryTotalMultiple = targetTotalMultiple / crashMultiple;
  const recoveryMonthly = Math.pow(recoveryTotalMultiple, 1 / remainingMonths) - 1;
  const recoveryAnnualReturnPct = (Math.pow(1 + recoveryMonthly, 12) - 1) * 100;

  const rates =
    scenario === 'earlyCrash'
      ? [
          ...Array.from({ length: crashMonths }, () => crashMonthly),
          ...Array.from({ length: remainingMonths }, () => recoveryMonthly),
        ]
      : [
          ...Array.from({ length: remainingMonths }, () => recoveryMonthly),
          ...Array.from({ length: crashMonths }, () => crashMonthly),
        ];

  return { rates, recoveryAnnualReturnPct };
}

/**
 * Year labels for the chart axis. The horizon is always the last label; a regular tick
 * less than half a step before it is dropped so the two labels do not overlap.
 */
export function buildYearTicks(horizonYears: number): number[] {
  const step = horizonYears <= 10 ? 1 : horizonYears <= 20 ? 2 : horizonYears <= 35 ? 5 : 10;
  const ticks: number[] = [];
  for (let y = 0; y < horizonYears; y += step) ticks.push(y);
  if (horizonYears - ticks[ticks.length - 1] < step / 2) ticks.pop();
  ticks.push(horizonYears);
  return ticks;
}

function computeMaxDrawdownPct(values: readonly number[]): number {
  if (values.length === 0) return 0;
  let peak = values[0];
  let maxDd = 0;
  for (const val of values) {
    if (val > peak) {
      peak = val;
    } else if (peak > 0) {
      const dd = ((peak - val) / peak) * 100;
      if (dd > maxDd) maxDd = dd;
    }
  }
  return maxDd;
}

function round2(value: number): number {
  const rounded = Math.round(value * 100) / 100;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function simulateScenario(
  input: DcaInput,
  scenario: DcaScenario,
): {
  summary: ScenarioSummary;
  monthlySeries: DcaMonthlyPoint[];
  yearlySchedule: DcaYearlyRow[];
  recoveryAnnualReturnPct: number | null;
} {
  const horizonMonths = input.horizonYears * 12;
  const tranche = input.totalCapital / input.dcaMonths;
  const cashMonthlyRate = effectiveMonthlyRate(input.cashApyPct);
  const { rates, recoveryAnnualReturnPct } = buildMonthlyRates(
    scenario,
    input.horizonYears,
    input.annualReturnPct,
  );

  let price = INITIAL_PRICE;
  const lumpShares = input.totalCapital / price;

  let dcaShares = 0;
  let dcaCash = input.totalCapital;
  let dcaCashInterestEarned = 0;
  let dcaTotalCostBasis = 0;

  // Month 0: Day-1 allocation happens at initial market price.
  const firstPurchase = input.dcaMonths === 1 ? dcaCash : tranche;
  dcaShares += firstPurchase / price;
  dcaCash -= firstPurchase;
  if (dcaCash < 1e-12) dcaCash = 0;
  dcaTotalCostBasis += firstPurchase;

  const monthlySeries: DcaMonthlyPoint[] = [
    {
      month: 0,
      year: 0,
      marketPrice: price,
      lumpSumValue: input.totalCapital,
      dcaInvestedValue: dcaShares * price,
      dcaCashValue: dcaCash,
      dcaTotalValue: dcaShares * price + dcaCash,
      difference: input.totalCapital - (dcaShares * price + dcaCash),
    },
  ];

  const lumpValues: number[] = [input.totalCapital];
  const dcaValues: number[] = [dcaShares * price + dcaCash];
  const yearlySchedule: DcaYearlyRow[] = [];

  for (let m = 1; m <= horizonMonths; m++) {
    // Market grows / drops during month m; uninvested cash earns cash APY.
    const r = rates[m - 1];
    price *= 1 + r;

    if (dcaCash > 0) {
      const interest = dcaCash * cashMonthlyRate;
      dcaCash += interest;
      dcaCashInterestEarned += interest;
    }

    // At the start of month m + 1 (end of month m), invest the next scheduled tranche.
    // On the final tranche, sweep all remaining cash (including earned cash interest) into shares.
    const nextTrancheIndex = m + 1;
    if (nextTrancheIndex <= input.dcaMonths) {
      const purchase =
        nextTrancheIndex === input.dcaMonths ? dcaCash : Math.min(tranche, dcaCash);
      if (purchase > 0) {
        dcaShares += purchase / price;
        dcaCash -= purchase;
        if (dcaCash < 1e-12) dcaCash = 0;
        dcaTotalCostBasis += purchase;
      }
    }

    const lumpSumValue = lumpShares * price;
    const dcaInvestedValue = dcaShares * price;
    const dcaTotalValue = dcaInvestedValue + dcaCash;
    const difference = lumpSumValue - dcaTotalValue;

    monthlySeries.push({
      month: m,
      year: m / 12,
      marketPrice: price,
      lumpSumValue,
      dcaInvestedValue,
      dcaCashValue: dcaCash,
      dcaTotalValue,
      difference,
    });

    lumpValues.push(lumpSumValue);
    dcaValues.push(dcaTotalValue);

    if (m % 12 === 0) {
      const year = m / 12;
      yearlySchedule.push({
        year,
        marketPrice: price,
        marketChangePct: ((price - INITIAL_PRICE) / INITIAL_PRICE) * 100,
        lumpSumValue,
        lumpSumGain: lumpSumValue - input.totalCapital,
        dcaInvestedValue,
        dcaCashValue: dcaCash,
        dcaTotalValue,
        dcaGain: dcaTotalValue - input.totalCapital,
        difference,
      });
    }
  }

  const last = monthlySeries[monthlySeries.length - 1];
  const lumpSumFinal = last.lumpSumValue;
  const dcaFinal = last.dcaTotalValue;
  const difference = lumpSumFinal - dcaFinal;

  let winner: DcaWinner = 'tie';
  if (Math.abs(difference) >= TIE_EPSILON) {
    winner = difference > 0 ? 'lumpSum' : 'dca';
  }

  const summary: ScenarioSummary = {
    scenario,
    lumpSumFinal,
    lumpSumGain: lumpSumFinal - input.totalCapital,
    lumpSumReturnPct: ((lumpSumFinal - input.totalCapital) / input.totalCapital) * 100,
    lumpSumAvgCost: INITIAL_PRICE,
    lumpSumMaxDrawdownPct: computeMaxDrawdownPct(lumpValues),
    dcaFinal,
    dcaGain: dcaFinal - input.totalCapital,
    dcaReturnPct: ((dcaFinal - input.totalCapital) / input.totalCapital) * 100,
    dcaCashInterestEarned,
    dcaAvgCost: dcaShares > 0 ? dcaTotalCostBasis / dcaShares : INITIAL_PRICE,
    dcaMaxDrawdownPct: computeMaxDrawdownPct(dcaValues),
    difference,
    // "Wins by X%" is measured against the losing strategy, whichever side wins.
    differencePct:
      Math.min(lumpSumFinal, dcaFinal) > 0 ? (difference / Math.min(lumpSumFinal, dcaFinal)) * 100 : 0,
    winner,
  };

  return {
    summary,
    monthlySeries,
    yearlySchedule,
    recoveryAnnualReturnPct,
  };
}

/** Share of the capital the losing strategy must still hold before its relative gap is shown. */
export const MIN_RELATIVE_GAP_SHARE = 0.01;

/**
 * "Wins by X%" divides the difference by the losing strategy's final value. On an extreme path
 * (for example -90% a year for 50 years, a 600-month split and 25% cash yield) that value falls
 * to almost nothing and the percentage runs past 10^50. Once the losing strategy keeps less than
 * 1% of the capital, the app shows only the currency difference.
 */
export function relativeGapIsMeaningful(summary: ScenarioSummary, totalCapital: number): boolean {
  return Math.min(summary.lumpSumFinal, summary.dcaFinal) >= totalCapital * MIN_RELATIVE_GAP_SHARE;
}

export function validateDcaInput(input: DcaInput): DcaValidationResult<DcaInput> {
  if (
    !Number.isFinite(input.totalCapital) ||
    !Number.isFinite(input.dcaMonths) ||
    !Number.isFinite(input.horizonYears) ||
    !Number.isFinite(input.annualReturnPct) ||
    !Number.isFinite(input.cashApyPct)
  ) {
    return { ok: false, error: 'invalidNumber' };
  }

  if (
    input.totalCapital < LIMITS.minTotalCapital ||
    input.totalCapital > LIMITS.maxTotalCapital
  ) {
    return { ok: false, error: 'totalCapitalRange' };
  }

  if (
    !Number.isInteger(input.horizonYears) ||
    input.horizonYears < LIMITS.minHorizonYears ||
    input.horizonYears > LIMITS.maxHorizonYears
  ) {
    return { ok: false, error: 'horizonYearsRange' };
  }

  const maxMonths = input.horizonYears * 12;
  if (
    !Number.isInteger(input.dcaMonths) ||
    input.dcaMonths < LIMITS.minDcaMonths ||
    input.dcaMonths > maxMonths
  ) {
    return { ok: false, error: 'dcaMonthsRange' };
  }

  if (
    input.annualReturnPct < LIMITS.minAnnualReturnPct ||
    input.annualReturnPct > LIMITS.maxAnnualReturnPct
  ) {
    return { ok: false, error: 'annualReturnRange' };
  }

  if (
    input.cashApyPct < LIMITS.minCashApyPct ||
    input.cashApyPct > LIMITS.maxCashApyPct
  ) {
    return { ok: false, error: 'cashApyRange' };
  }

  if (!isValidScenario(input.scenario)) {
    return { ok: false, error: 'invalidScenario' };
  }

  return { ok: true, data: input };
}

export function simulateDcaVsLumpSum(input: DcaInput): DcaValidationResult<DcaResult> {
  const validated = validateDcaInput(input);
  if (!validated.ok) return validated;

  const clean = validated.data;
  const horizonMonths = clean.horizonYears * 12;
  const monthlyTranche = clean.totalCapital / clean.dcaMonths;

  const scenarios: ScenarioSummary[] = [];
  let activeSim: ReturnType<typeof simulateScenario> | null = null;

  for (const s of SCENARIOS) {
    const sim = simulateScenario(clean, s);
    scenarios.push(sim.summary);
    if (s === clean.scenario) {
      activeSim = sim;
    }
  }

  if (!activeSim) {
    return { ok: false, error: 'invalidScenario' };
  }

  const effectiveAnnualReturnPct =
    clean.scenario === 'flat'
      ? 0
      : clean.horizonYears === 1 &&
          (clean.scenario === 'earlyCrash' || clean.scenario === 'lateCrash')
        ? CRASH_YEAR_RETURN_PCT
        : clean.annualReturnPct;

  return {
    ok: true,
    data: {
      input: clean,
      horizonMonths,
      monthlyTranche,
      effectiveAnnualReturnPct,
      recoveryAnnualReturnPct: activeSim.recoveryAnnualReturnPct,
      active: activeSim.summary,
      scenarios,
      monthlySeries: activeSim.monthlySeries,
      yearlySchedule: activeSim.yearlySchedule,
    },
  };
}

function escapeCsvCell(value: string | number, delimiter: string): string {
  const str = String(value);
  if (str.includes('"') || str.includes(delimiter) || str.includes('\n') || str.includes('\r')) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

export function buildYearlyCsv(
  rows: readonly DcaYearlyRow[],
  headers: YearlyCsvHeaders,
  layout: CsvLayout = { delimiter: ',', decimal: '.' },
): string {
  const { delimiter, decimal } = layout;
  const cell = (value: string | number) => escapeCsvCell(value, delimiter);
  const money = (value: number) => round2(value).toFixed(2).replace('.', decimal);
  const headerLine = [
    headers.year,
    headers.marketPrice,
    headers.lumpSumValue,
    headers.lumpSumGain,
    headers.dcaTotalValue,
    headers.dcaInvestedValue,
    headers.dcaCashValue,
    headers.dcaGain,
    headers.difference,
  ]
    .map(cell)
    .join(delimiter);

  const lines = rows.map((row) =>
    [
      row.year,
      money(row.marketPrice),
      money(row.lumpSumValue),
      money(row.lumpSumGain),
      money(row.dcaTotalValue),
      money(row.dcaInvestedValue),
      money(row.dcaCashValue),
      money(row.dcaGain),
      money(row.difference),
    ]
      .map(cell)
      .join(delimiter),
  );

  return [headerLine, ...lines].join('\r\n');
}
