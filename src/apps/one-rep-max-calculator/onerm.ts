import type { CsvLayout } from '../../lib/i18n/format';

export type WeightUnit = 'kg' | 'lb';

export type FormulaId =
  | 'epley'
  | 'brzycki'
  | 'lombardi'
  | 'mayhew'
  | 'oconner'
  | 'wathan'
  | 'lander';

export type PrimaryMetricId = FormulaId | 'average';

export type RoundingMode = 'exact' | 'micro' | 'standard' | 'large';

export type TrainingGoalId =
  | 'peak'
  | 'maxStrength'
  | 'strength'
  | 'strengthHypertrophy'
  | 'hypertrophy'
  | 'hypertrophyEndurance'
  | 'powerEndurance'
  | 'warmUpEndurance';

export type OneRmInput = {
  weight: number;
  reps: number;
  unit: WeightUnit;
  bodyweight?: number | null;
  primaryFormula?: PrimaryMetricId;
  roundingMode?: RoundingMode;
};

export type OneRmErrorCode =
  | 'weight_required'
  | 'weight_range'
  | 'reps_required'
  | 'reps_integer'
  | 'reps_range'
  | 'bodyweight_invalid'
  | 'bodyweight_range'
  | 'rounding_invalid';

export type FormulaEstimate = {
  id: FormulaId;
  equation: string;
  raw: number;
  rounded: number;
  pctOfAverage: number;
  bwRatio: number | null;
};

export type PercentageRow = {
  pct: number;
  rawWeight: number;
  roundedWeight: number;
  typicalReps: string;
  goal: TrainingGoalId;
};

export type OneRmAnalysis = {
  weight: number;
  reps: number;
  unit: WeightUnit;
  bodyweight: number | null;
  primaryFormula: PrimaryMetricId;
  roundingMode: RoundingMode;
  plateStep: number;
  isExactOneRep: boolean;
  highRepsWarning: boolean;
  formulas: FormulaEstimate[];
  averageRaw: number;
  averageRounded: number;
  averageBwRatio: number | null;
  minRaw: number;
  maxRaw: number;
  selectedRaw: number;
  selectedRounded: number;
  selectedBwRatio: number | null;
  percentageTable: PercentageRow[];
};

export type OneRmResult =
  | { ok: true; value: OneRmAnalysis }
  | { ok: false; error: OneRmErrorCode };

export const KG_TO_LB = 2.2046226218487757;

export const MIN_WEIGHT_KG = 1;
export const MAX_WEIGHT_KG = 1000;
export const MIN_BODYWEIGHT_KG = 25;
export const MAX_BODYWEIGHT_KG = 300;
export const MIN_REPS = 1;
export const MAX_REPS = 20;
export const HIGH_REPS_WARNING_THRESHOLD = 10;

export const FORMULA_IDS: readonly FormulaId[] = [
  'epley',
  'brzycki',
  'lombardi',
  'mayhew',
  'oconner',
  'wathan',
  'lander',
];

export const ROUNDING_MODES: readonly RoundingMode[] = ['exact', 'micro', 'standard', 'large'];

export const FORMULA_EQUATIONS: Record<FormulaId, string> = {
  epley: 'w × (1 + r / 30)',
  brzycki: 'w × 36 / (37 − r)',
  lombardi: 'w × r^0.10',
  mayhew: '100w / (52.2 + 41.9·e^−0.055r)',
  oconner: 'w × (1 + r / 40)',
  wathan: '100w / (48.8 + 53.8·e^−0.075r)',
  lander: '100w / (101.3 − 2.67123·r)',
};

export const TRAINING_PERCENTAGES: readonly {
  pct: number;
  typicalReps: string;
  goal: TrainingGoalId;
}[] = [
  { pct: 100, typicalReps: '1', goal: 'peak' },
  { pct: 95, typicalReps: '2', goal: 'maxStrength' },
  { pct: 90, typicalReps: '3–4', goal: 'maxStrength' },
  { pct: 85, typicalReps: '5–6', goal: 'strength' },
  { pct: 80, typicalReps: '7–8', goal: 'strengthHypertrophy' },
  { pct: 75, typicalReps: '9–10', goal: 'hypertrophy' },
  { pct: 70, typicalReps: '11–12', goal: 'hypertrophy' },
  { pct: 65, typicalReps: '13–15', goal: 'hypertrophyEndurance' },
  { pct: 60, typicalReps: '16–20', goal: 'powerEndurance' },
  { pct: 55, typicalReps: '20+', goal: 'powerEndurance' },
  { pct: 50, typicalReps: '20+', goal: 'warmUpEndurance' },
];

export const DEFAULT_ONERM_INPUT: {
  weight: number;
  reps: number;
  unit: WeightUnit;
  primaryFormula: PrimaryMetricId;
  roundingMode: RoundingMode;
} = {
  weight: 100,
  reps: 5,
  unit: 'kg',
  primaryFormula: 'epley',
  roundingMode: 'exact',
};

export function toKg(value: number, unit: WeightUnit): number {
  return unit === 'kg' ? value : value / KG_TO_LB;
}

export function fromKg(valueKg: number, unit: WeightUnit): number {
  return unit === 'kg' ? valueKg : valueKg * KG_TO_LB;
}

export type DecimalSeparator = '.' | ',';

/**
 * Reads a typed weight. A point or a comma marks the decimals. The other locale's mark before exactly
 * three digits ("1,000" with a decimal point, "1.000" with a decimal comma) looks like a thousands
 * group, so it is NaN instead of being read as 1. Other text without a comma is read by Number().
 */
export function parseDecimalField(raw: string, decimal: DecimalSeparator = '.'): number {
  const text = raw.trim();
  if (text === '') return Number.NaN;
  if (decimal === ',' && /^[1-9]\d{0,2}(?:\.\d{3})+$/.test(text)) return Number.NaN;
  if (!text.includes(',')) return Number(text);
  if (!/^(?:\d+,\d*|,\d+)$/.test(text)) return Number.NaN;
  if (decimal === '.' && /^[1-9]\d{0,2},\d{3}$/.test(text)) return Number.NaN;
  return Number(text.replace(',', '.'));
}

export type UnitMemo = { unit: WeightUnit; source: string; shown: string };

/**
 * Converts a form field to another unit, to one decimal. Switching back without editing restores
 * the typed text, because converting the rounded number again drifts (135 lb, 61.2 kg, 134.9 lb).
 */
export function switchFieldUnit(
  raw: string,
  from: WeightUnit,
  to: WeightUnit,
  memo?: UnitMemo,
  decimal: DecimalSeparator = '.',
): { text: string; memo?: UnitMemo } {
  if (from === to) return { text: raw, memo };
  if (memo && memo.unit === to && memo.shown === raw) {
    return { text: memo.source, memo: { unit: from, source: raw, shown: memo.source } };
  }
  const value = parseDecimalField(raw, decimal);
  if (!Number.isFinite(value) || value <= 0) return { text: raw };
  const text = String(roundToTenth(fromKg(toKg(value, from), to))).replace('.', decimal);
  return { text, memo: { unit: from, source: raw, shown: text } };
}

export function getPlateStep(mode: RoundingMode, unit: WeightUnit): number {
  if (mode === 'exact') return 0;
  if (unit === 'kg') {
    if (mode === 'micro') return 1.25;
    if (mode === 'standard') return 2.5;
    return 5;
  }
  if (mode === 'micro') return 2.5;
  if (mode === 'standard') return 5;
  return 10;
}

export function roundToIncrement(value: number, step: number): number {
  if (!Number.isFinite(value)) return value;
  if (step <= 0) return value;
  return Math.round(value / step) * step;
}

export function roundToTenth(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * Pure single-formula 1RM calculation (caller validates inputs).
 * For reps === 1, all 7 formulas return the lifted weight directly.
 */
export function estimateSingleFormula(id: FormulaId, weight: number, reps: number): number {
  if (reps === 1) return weight;
  switch (id) {
    case 'epley':
      return weight * (1 + reps / 30);
    case 'brzycki':
      return weight * (36 / (37 - reps));
    case 'lombardi':
      return weight * Math.pow(reps, 0.1);
    case 'mayhew':
      return (100 * weight) / (52.2 + 41.9 * Math.exp(-0.055 * reps));
    case 'oconner':
      return weight * (1 + reps / 40);
    case 'wathan':
      return (100 * weight) / (48.8 + 53.8 * Math.exp(-0.075 * reps));
    case 'lander':
      return (100 * weight) / (101.3 - 2.67123 * reps);
  }
}

export function calculateOneRm(input: OneRmInput): OneRmResult {
  const { weight, reps, unit } = input;
  const primaryFormula: PrimaryMetricId = input.primaryFormula ?? 'epley';
  const roundingMode: RoundingMode = input.roundingMode ?? 'exact';

  if (!ROUNDING_MODES.includes(roundingMode)) {
    return { ok: false, error: 'rounding_invalid' };
  }

  if (!Number.isFinite(weight) || weight <= 0) {
    return { ok: false, error: 'weight_required' };
  }

  const weightKg = toKg(weight, unit);
  // Small epsilon avoids floating-point rejection at exact converted bounds.
  if (weightKg < MIN_WEIGHT_KG - 0.05 || weightKg > MAX_WEIGHT_KG + 0.05) {
    return { ok: false, error: 'weight_range' };
  }

  if (!Number.isFinite(reps)) {
    return { ok: false, error: 'reps_required' };
  }

  if (!Number.isInteger(reps)) {
    return { ok: false, error: 'reps_integer' };
  }

  if (reps < MIN_REPS || reps > MAX_REPS) {
    return { ok: false, error: 'reps_range' };
  }

  let bodyweight: number | null = null;
  if (input.bodyweight !== undefined && input.bodyweight !== null) {
    if (!Number.isFinite(input.bodyweight) || input.bodyweight <= 0) {
      return { ok: false, error: 'bodyweight_invalid' };
    }
    const bwKg = toKg(input.bodyweight, unit);
    if (bwKg < MIN_BODYWEIGHT_KG - 0.05 || bwKg > MAX_BODYWEIGHT_KG + 0.05) {
      return { ok: false, error: 'bodyweight_range' };
    }
    bodyweight = input.bodyweight;
  }

  const plateStep = getPlateStep(roundingMode, unit);
  const rawByFormula = FORMULA_IDS.map((id) => ({
    id,
    raw: estimateSingleFormula(id, weight, reps),
  }));

  const sumRaw = rawByFormula.reduce((acc, entry) => acc + entry.raw, 0);
  // One rep is the lifted weight itself; summing and dividing would drift by a few ulps.
  const averageRaw = reps === 1 ? weight : sumRaw / rawByFormula.length;
  const averageRounded = plateStep > 0 ? roundToIncrement(averageRaw, plateStep) : averageRaw;

  const minRaw = Math.min(...rawByFormula.map((entry) => entry.raw));
  const maxRaw = Math.max(...rawByFormula.map((entry) => entry.raw));

  const formulas: FormulaEstimate[] = rawByFormula.map(({ id, raw }) => ({
    id,
    equation: FORMULA_EQUATIONS[id],
    raw,
    rounded: plateStep > 0 ? roundToIncrement(raw, plateStep) : raw,
    pctOfAverage: averageRaw > 0 ? (raw / averageRaw) * 100 : 100,
    bwRatio: bodyweight !== null ? raw / bodyweight : null,
  }));

  const selectedEntry =
    primaryFormula === 'average'
      ? { raw: averageRaw, rounded: averageRounded }
      : formulas.find((f) => f.id === primaryFormula) ?? formulas[0];

  const selectedRaw = selectedEntry.raw;
  const selectedRounded = selectedEntry.rounded;
  const selectedBwRatio = bodyweight !== null ? selectedRaw / bodyweight : null;
  const averageBwRatio = bodyweight !== null ? averageRaw / bodyweight : null;

  const percentageTable: PercentageRow[] = TRAINING_PERCENTAGES.map(
    ({ pct, typicalReps, goal }) => {
      const rawWeight = selectedRaw * (pct / 100);
      const roundedWeight = plateStep > 0 ? roundToIncrement(rawWeight, plateStep) : rawWeight;
      return {
        pct,
        rawWeight,
        roundedWeight,
        typicalReps,
        goal,
      };
    },
  );

  return {
    ok: true,
    value: {
      weight,
      reps,
      unit,
      bodyweight,
      primaryFormula,
      roundingMode,
      plateStep,
      isExactOneRep: reps === 1,
      highRepsWarning: reps > HIGH_REPS_WARNING_THRESHOLD,
      formulas,
      averageRaw,
      averageRounded,
      averageBwRatio,
      minRaw,
      maxRaw,
      selectedRaw,
      selectedRounded,
      selectedBwRatio,
      percentageTable,
    },
  };
}

export type OneRmCsvLabels = {
  sectionFormulas: string;
  colFormula: string;
  colEquation: string;
  colEstimated1rm: string;
  colBwRatio: string;
  sectionPercentages: string;
  colPercent: string;
  colWeight: string;
  colTypicalReps: string;
  colGoal: string;
  averageLabel: string;
  formulaNames: Record<FormulaId, string>;
  goalNames: Record<TrainingGoalId, string>;
  unitLabel: string;
  notApplicable: string;
  bwSuffix: string;
};

function csvEscape(value: string | number, delimiter: string): string {
  const str = String(value);
  if (str.includes(delimiter) || /["\r\n]/.test(str)) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

function formatCsvNumber(value: number, plateStep: number): string {
  const rounded = plateStep > 0 ? value : roundToTenth(value);
  const decimals = plateStep === 1.25 || plateStep === 2.5 ? (Number.isInteger(rounded) ? 0 : Math.abs(rounded * 10 - Math.round(rounded * 10)) > 0.01 ? 2 : 1) : plateStep >= 5 ? 0 : 1;
  return rounded.toFixed(decimals);
}

export function oneRmToCsv(
  analysis: OneRmAnalysis,
  labels: OneRmCsvLabels,
  layout: CsvLayout = { delimiter: ',', decimal: '.' },
): string {
  const lines: string[] = [];
  const cell = (value: string | number) => csvEscape(value, layout.delimiter);
  const num = (value: string) => value.replace('.', layout.decimal);

  lines.push(cell(labels.sectionFormulas));
  lines.push(
    [
      cell(labels.colFormula),
      cell(labels.colEquation),
      cell(`${labels.colEstimated1rm} (${labels.unitLabel})`),
      cell(labels.colBwRatio),
    ].join(layout.delimiter),
  );

  for (const row of analysis.formulas) {
    lines.push(
      [
        cell(labels.formulaNames[row.id]),
        cell(row.equation),
        cell(num(formatCsvNumber(row.rounded, analysis.plateStep))),
        cell(
          row.bwRatio !== null
            ? `${num(row.bwRatio.toFixed(2))}${labels.bwSuffix}`
            : labels.notApplicable,
        ),
      ].join(layout.delimiter),
    );
  }

  lines.push(
    [
      cell(labels.averageLabel),
      cell('—'),
      cell(num(formatCsvNumber(analysis.averageRounded, analysis.plateStep))),
      cell(
        analysis.averageBwRatio !== null
          ? `${num(analysis.averageBwRatio.toFixed(2))}${labels.bwSuffix}`
          : labels.notApplicable,
      ),
    ].join(layout.delimiter),
  );

  lines.push('');
  lines.push(cell(labels.sectionPercentages));
  lines.push(
    [
      cell(labels.colPercent),
      cell(`${labels.colWeight} (${labels.unitLabel})`),
      cell(labels.colTypicalReps),
      cell(labels.colGoal),
    ].join(layout.delimiter),
  );

  for (const row of analysis.percentageTable) {
    lines.push(
      [
        cell(`${row.pct}%`),
        cell(num(formatCsvNumber(row.roundedWeight, analysis.plateStep))),
        cell(row.typicalReps),
        cell(labels.goalNames[row.goal]),
      ].join(layout.delimiter),
    );
  }

  return lines.join('\n');
}
