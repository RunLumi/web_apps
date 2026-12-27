import { formatNumber } from '../../lib/i18n/format.ts';
import type { LocaleId } from '../../lib/i18n/locales.ts';

export type InputMode = 'percent' | 'probability';

export type BayesPreset = {
  id: 'base-rate' | 'spam-filter' | 'manufacturing-qa' | 'coin-bias';
  labelKey: string;
  /** Prior P(H) as percent (0..100). */
  priorPercent: number;
  /** Sensitivity P(E|H) as percent (0..100). */
  sensitivityPercent: number;
  /** False positive rate P(E|¬H) as percent (0..100). */
  falsePositivePercent: number;
  /** Default sample population for natural frequencies. */
  population: number;
};

export const DEFAULT_MODE: InputMode = 'percent';
export const DEFAULT_PRIOR_PERCENT = 1;
export const DEFAULT_SENSITIVITY_PERCENT = 99;
export const DEFAULT_FALSE_POSITIVE_PERCENT = 5;
export const DEFAULT_POPULATION = 10000;

export const MIN_POPULATION = 10;
export const MAX_POPULATION = 100_000_000;

export const BAYES_PRESETS: readonly BayesPreset[] = [
  {
    id: 'base-rate',
    labelKey: 'presetBaseRate',
    priorPercent: 1,
    sensitivityPercent: 99,
    falsePositivePercent: 5,
    population: 10000,
  },
  {
    id: 'spam-filter',
    labelKey: 'presetSpamFilter',
    priorPercent: 20,
    sensitivityPercent: 90,
    falsePositivePercent: 5,
    population: 10000,
  },
  {
    id: 'manufacturing-qa',
    labelKey: 'presetManufacturing',
    priorPercent: 2,
    sensitivityPercent: 95,
    falsePositivePercent: 3,
    population: 10000,
  },
  {
    id: 'coin-bias',
    labelKey: 'presetCoinBias',
    priorPercent: 50,
    sensitivityPercent: 80,
    falsePositivePercent: 50,
    population: 10000,
  },
];

export type BayesValidationField =
  | 'prior'
  | 'sensitivity'
  | 'falsePositiveRate'
  | 'population'
  | 'evidence';

export type BayesValidationErrorCode =
  | 'empty'
  | 'invalid_number'
  | 'out_of_range_percent'
  | 'out_of_range_probability'
  | 'not_integer'
  | 'population_out_of_range'
  | 'zero_evidence';

export type Result<T> =
  | { ok: true; value: T }
  | { ok: false; field: BayesValidationField; error: BayesValidationErrorCode };

export type BayesInputs = {
  /** P(H) in [0, 1] */
  prior: number;
  /** P(E|H) in [0, 1] */
  sensitivity: number;
  /** P(E|¬H) in [0, 1] */
  falsePositiveRate: number;
  /** Integer population size for natural frequency tree */
  population: number;
};

export type NaturalFrequencies = {
  population: number;
  /** True positives: H and E */
  tp: number;
  /** False negatives: H and ¬E */
  fn: number;
  /** False positives: ¬H and E */
  fp: number;
  /** True negatives: ¬H and ¬E */
  tn: number;
  /** Exact floating-point counts before largest-remainder rounding */
  tpRaw: number;
  fnRaw: number;
  fpRaw: number;
  tnRaw: number;
  /** Row/column totals (rounded consistently) */
  totalHypothesis: number;
  totalNotHypothesis: number;
  totalPositive: number;
  totalNegative: number;
};

export type BayesResult = {
  prior: number;
  notPrior: number;
  sensitivity: number;
  falseNegativeRate: number;
  falsePositiveRate: number;
  specificity: number;
  /** P(E|H) * P(H) */
  jointTruePositive: number;
  /** P(¬E|H) * P(H) */
  jointFalseNegative: number;
  /** P(E|¬H) * P(¬H) */
  jointFalsePositive: number;
  /** P(¬E|¬H) * P(¬H) */
  jointTrueNegative: number;
  /** P(E) total probability of positive evidence */
  evidencePositive: number;
  /** P(¬E) total probability of negative evidence */
  evidenceNegative: number;
  /** P(H|E) posterior / positive predictive value (PPV) */
  posterior: number;
  /** P(¬H|E) false discovery rate (FDR) */
  falseDiscoveryRate: number;
  /** P(¬H|¬E) negative predictive value (NPV), null if P(¬E) === 0 */
  npv: number | null;
  /** P(H|¬E) false omission rate (FOR), null if P(¬E) === 0 */
  falseOmissionRate: number | null;
  /** LR+ = P(E|H) / P(E|¬H); Infinity when FPR=0 & TPR>0; null when both 0 */
  lrPositive: number | null;
  /** LR- = P(¬E|H) / P(¬E|¬H); Infinity when FPR=1 & FNR>0; null when both 0 */
  lrNegative: number | null;
  /** P(H) / P(¬H); Infinity when P(H)=1 */
  priorOdds: number;
  /** P(H|E) / P(¬H|E); Infinity when P(H|E)=1 */
  posteriorOdds: number;
  frequencies: NaturalFrequencies;
};

const usesDecimalComma = (lang: LocaleId) => formatNumber(lang, 1.5).includes(',');

/** Reads a number as the page locale writes it; anything ambiguous is rejected, not guessed. */
function parseFiniteNumber(raw: string, lang: LocaleId): number | null {
  const text = raw.trim();
  const comma = usesDecimalComma(lang);
  const [group, decimal] = comma ? ['.', ','] : [',', '.'];
  // Thousands: 1 to 3 leading digits (never 0), then groups of exactly three.
  const grouped = new RegExp(
    `^[+-]?[1-9]\\d{0,2}([${group}\\s_])\\d{3}(\\1\\d{3})*([${decimal}]\\d*)?$`,
  ).exec(text);
  let normalized = grouped ? text.replaceAll(grouped[1], '') : text;
  // Decimal-comma locales also take a point as decimal: presets fill "0.01".
  if (comma) normalized = normalized.replace(',', '.');
  if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(normalized)) return null;
  const num = Number(normalized);
  return Number.isFinite(num) ? num : null;
}

function validateProbabilityInput(
  raw: string,
  field: 'prior' | 'sensitivity' | 'falsePositiveRate',
  mode: InputMode,
  lang: LocaleId,
): Result<number> {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, field, error: 'empty' };
  const parsed = parseFiniteNumber(trimmed, lang);
  if (parsed === null) return { ok: false, field, error: 'invalid_number' };

  if (mode === 'percent') {
    if (parsed < 0 || parsed > 100) {
      return { ok: false, field, error: 'out_of_range_percent' };
    }
    return { ok: true, value: parsed / 100 };
  }

  if (parsed < 0 || parsed > 1) {
    return { ok: false, field, error: 'out_of_range_probability' };
  }
  return { ok: true, value: parsed };
}

function validatePopulationInput(raw: string, lang: LocaleId): Result<number> {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, field: 'population', error: 'empty' };
  const parsed = parseFiniteNumber(trimmed, lang);
  if (parsed === null) return { ok: false, field: 'population', error: 'invalid_number' };
  if (!Number.isInteger(parsed)) return { ok: false, field: 'population', error: 'not_integer' };
  if (parsed < MIN_POPULATION || parsed > MAX_POPULATION) {
    return { ok: false, field: 'population', error: 'population_out_of_range' };
  }
  return { ok: true, value: parsed };
}

export function parseAndValidateInputs(
  priorRaw: string,
  sensitivityRaw: string,
  falsePositiveRaw: string,
  populationRaw: string,
  mode: InputMode,
  lang: LocaleId = 'en',
): Result<BayesInputs> {
  const priorRes = validateProbabilityInput(priorRaw, 'prior', mode, lang);
  if (!priorRes.ok) return priorRes;

  const sensRes = validateProbabilityInput(sensitivityRaw, 'sensitivity', mode, lang);
  if (!sensRes.ok) return sensRes;

  const fprRes = validateProbabilityInput(falsePositiveRaw, 'falsePositiveRate', mode, lang);
  if (!fprRes.ok) return fprRes;

  const popRes = validatePopulationInput(populationRaw, lang);
  if (!popRes.ok) return popRes;

  return {
    ok: true,
    value: {
      prior: priorRes.value,
      sensitivity: sensRes.value,
      falsePositiveRate: fprRes.value,
      population: popRes.value,
    },
  };
}

/**
 * Largest-remainder rounding so integer counts TP + FN + FP + TN always sum to population.
 */
function allocateRoundedCounts(rawCounts: readonly [number, number, number, number], total: number): [number, number, number, number] {
  const floors = rawCounts.map((v) => Math.floor(v));
  const remainders = rawCounts.map((v, i) => ({ index: i, frac: v - floors[i] }));
  let deficit = total - floors.reduce((sum, v) => sum + v, 0);

  remainders.sort((a, b) => b.frac - a.frac || a.index - b.index);
  for (let i = 0; i < remainders.length && deficit > 0; i++) {
    floors[remainders[i].index] += 1;
    deficit -= 1;
  }
  return [floors[0], floors[1], floors[2], floors[3]];
}

export function calculateBayes(inputs: BayesInputs): Result<BayesResult> {
  const { prior, sensitivity, falsePositiveRate, population } = inputs;

  if (!Number.isFinite(prior) || prior < 0 || prior > 1) {
    return { ok: false, field: 'prior', error: 'out_of_range_probability' };
  }
  if (!Number.isFinite(sensitivity) || sensitivity < 0 || sensitivity > 1) {
    return { ok: false, field: 'sensitivity', error: 'out_of_range_probability' };
  }
  if (!Number.isFinite(falsePositiveRate) || falsePositiveRate < 0 || falsePositiveRate > 1) {
    return { ok: false, field: 'falsePositiveRate', error: 'out_of_range_probability' };
  }
  if (
    !Number.isFinite(population) ||
    !Number.isInteger(population) ||
    population < MIN_POPULATION ||
    population > MAX_POPULATION
  ) {
    return { ok: false, field: 'population', error: 'population_out_of_range' };
  }

  const notPrior = 1 - prior;
  const falseNegativeRate = 1 - sensitivity;
  const specificity = 1 - falsePositiveRate;

  const jointTruePositive = sensitivity * prior;
  const jointFalseNegative = falseNegativeRate * prior;
  const jointFalsePositive = falsePositiveRate * notPrior;
  const jointTrueNegative = specificity * notPrior;

  const evidencePositive = jointTruePositive + jointFalsePositive;
  const evidenceNegative = jointFalseNegative + jointTrueNegative;

  if (evidencePositive === 0) {
    return { ok: false, field: 'evidence', error: 'zero_evidence' };
  }

  const posterior = jointTruePositive / evidencePositive;
  const falseDiscoveryRate = jointFalsePositive / evidencePositive;

  const npv = evidenceNegative > 0 ? jointTrueNegative / evidenceNegative : null;
  const falseOmissionRate = evidenceNegative > 0 ? jointFalseNegative / evidenceNegative : null;

  const lrPositive =
    falsePositiveRate === 0
      ? sensitivity > 0
        ? Number.POSITIVE_INFINITY
        : null
      : sensitivity / falsePositiveRate;

  const lrNegative =
    specificity === 0
      ? falseNegativeRate > 0
        ? Number.POSITIVE_INFINITY
        : null
      : falseNegativeRate / specificity;

  const priorOdds = notPrior === 0 ? Number.POSITIVE_INFINITY : prior / notPrior;
  const posteriorOdds =
    falseDiscoveryRate === 0 ? Number.POSITIVE_INFINITY : posterior / falseDiscoveryRate;

  const tpRaw = jointTruePositive * population;
  const fnRaw = jointFalseNegative * population;
  const fpRaw = jointFalsePositive * population;
  const tnRaw = jointTrueNegative * population;

  const [tp, fn, fp, tn] = allocateRoundedCounts([tpRaw, fnRaw, fpRaw, tnRaw], population);

  return {
    ok: true,
    value: {
      prior,
      notPrior,
      sensitivity,
      falseNegativeRate,
      falsePositiveRate,
      specificity,
      jointTruePositive,
      jointFalseNegative,
      jointFalsePositive,
      jointTrueNegative,
      evidencePositive,
      evidenceNegative,
      posterior,
      falseDiscoveryRate,
      npv,
      falseOmissionRate,
      lrPositive,
      lrNegative,
      priorOdds,
      posteriorOdds,
      frequencies: {
        population,
        tp,
        fn,
        fp,
        tn,
        tpRaw,
        fnRaw,
        fpRaw,
        tnRaw,
        totalHypothesis: tp + fn,
        totalNotHypothesis: fp + tn,
        totalPositive: tp + fp,
        totalNegative: fn + tn,
      },
    },
  };
}

export function formatInputNumber(value: number, maxDecimals = 6): string {
  if (!Number.isFinite(value)) return '';
  // toFixed, not toString: small values must not turn into exponent notation.
  return value.toFixed(maxDecimals).replace(/\.?0+$/, '');
}

export function convertInputValue(
  raw: string,
  from: InputMode,
  to: InputMode,
  lang: LocaleId = 'en',
): string {
  if (from === to) return raw;
  const parsed = parseFiniteNumber(raw, lang);
  if (parsed === null) return raw;
  const converted =
    to === 'probability' ? formatInputNumber(parsed / 100, 10) : formatInputNumber(parsed * 100, 8);
  // Write the locale's decimal mark, so "1.125" is never read back as 1125.
  return usesDecimalComma(lang) ? converted.replace('.', ',') : converted;
}

function formatFixed(lang: LocaleId, value: number, decimals: number): string {
  return formatNumber(lang, value, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

/**
 * Prints a value in [0, limit] without rounding it onto a bound it does not reach:
 * a tiny non-zero value reads "<0.01%", and one just under 1 reads ">99.99%".
 */
function withinBounds(value: number, step: number, print: (n: number) => string, top?: number) {
  const text = print(value + 0); // + 0 turns -0 into 0
  if (value > 0 && text === print(0)) return `<${print(step)}`;
  if (top !== undefined && value < top && text === print(top)) return `>${print(top - step)}`;
  return text;
}

export function formatPercent(value: number | null, decimals = 2, lang: LocaleId = 'en'): string {
  if (value === null || Number.isNaN(value)) return '—';
  if (!Number.isFinite(value)) return '∞';
  const print = (n: number) =>
    formatNumber(lang, n, {
      style: 'percent',
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
  return withinBounds(value, 10 ** -(decimals + 2), print, 1);
}

export function formatProbability(value: number | null, decimals = 4, lang: LocaleId = 'en'): string {
  if (value === null || Number.isNaN(value)) return '—';
  if (!Number.isFinite(value)) return '∞';
  return withinBounds(value, 10 ** -decimals, (n) => formatFixed(lang, n, decimals), 1);
}

export function formatRatio(value: number | null, lang: LocaleId = 'en'): string {
  if (value === null || Number.isNaN(value)) return '—';
  if (!Number.isFinite(value)) return '∞';
  if (value === 0) return '0';
  if (value >= 100) return formatFixed(lang, value, 1);
  if (value >= 1) return formatFixed(lang, value, 2);
  return withinBounds(value, 0.0001, (n) => formatFixed(lang, n, 4));
}

export function formatCount(value: number, lang: LocaleId = 'en'): string {
  return formatNumber(lang, Math.round(value));
}

/**
 * The share of true positives among positive results. The counts are rounded, so the fraction is
 * shown only when it reproduces the exact posterior: never "0 / 0 = 100%" or "2 / 9 = 16.67%".
 */
export function formatPositiveShare(result: BayesResult, lang: LocaleId = 'en') {
  const { tp, totalPositive } = result.frequencies;
  const exact = formatPercent(result.posterior, 2, lang);
  if (totalPositive === 0 || formatPercent(tp / totalPositive, 2, lang) !== exact) return exact;
  return `${formatCount(tp, lang)} / ${formatCount(totalPositive, lang)} = ${exact}`;
}

/** The text of the "Copy summary" button, with the same "Undefined" wording as the page. */
export function buildSummary(result: BayesResult, ui: Record<string, string>, lang: LocaleId = 'en') {
  const freq = result.frequencies;
  const orUndefined = (value: number | null, print: (n: number) => string) =>
    value === null ? ui.undefinedValue : print(value);
  const percent = (value: number) => formatPercent(value, 2, lang);
  const ratio = (value: number) => formatRatio(value, lang);
  return [
    `${ui.statPosteriorLabel}: ${percent(result.posterior)} (${formatProbability(result.posterior, 4, lang)})`,
    `${ui.statEvidenceLabel}: ${percent(result.evidencePositive)} (${formatProbability(result.evidencePositive, 4, lang)})`,
    `${ui.statNpvLabel}: ${orUndefined(result.npv, percent)}`,
    `${ui.statLrPosLabel}: ${orUndefined(result.lrPositive, ratio)}`,
    `${ui.statLrNegLabel}: ${orUndefined(result.lrNegative, ratio)}`,
    `${ui.inputPriorLabel}: ${percent(result.prior)}`,
    `${ui.inputSensitivityLabel}: ${percent(result.sensitivity)}`,
    `${ui.inputFalsePositiveLabel}: ${percent(result.falsePositiveRate)}`,
    `${ui.tableHeading} (${formatCount(freq.population, lang)}): ${ui.abbrTp}=${formatCount(freq.tp, lang)}, ${ui.abbrFn}=${formatCount(freq.fn, lang)}, ${ui.abbrFp}=${formatCount(freq.fp, lang)}, ${ui.abbrTn}=${formatCount(freq.tn, lang)}`,
  ].join('\n');
}
