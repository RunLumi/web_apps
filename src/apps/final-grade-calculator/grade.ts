export type CalcMode = 'final-needed' | 'weighted';

export type FinalGradeStatus = 'guaranteed' | 'achievable' | 'extra-credit';

export type WeightStatus = 'under' | 'exact' | 'over';

export type FinalNeededErrorCode =
  'invalidCurrentGrade' | 'invalidTargetGrade' | 'invalidFinalWeight' | 'finalWeightOutOfRange';

export type WeightedErrorCode =
  | 'noRows'
  | 'tooManyRows'
  | 'invalidRowScore'
  | 'invalidRowWeight'
  | 'zeroTotalWeight'
  | 'invalidCustomScore';

export type Result<T, E extends string> = { ok: true; value: T } | { ok: false; error: E };

export type FinalNeededInput = {
  currentGrade: number;
  targetGrade: number;
  finalWeight: number;
};

export type TargetMatrixKey = 'a' | 'a-minus' | 'b-plus' | 'b' | 'b-minus' | 'c' | 'pass';

export type TargetMatrixRow = {
  key: TargetMatrixKey;
  letter: string | null;
  targetGrade: number;
  requiredFinal: number;
  status: FinalGradeStatus;
};

export type FinalNeededResult = {
  currentGrade: number;
  targetGrade: number;
  finalWeight: number;
  currentWeight: number;
  currentContribution: number;
  requiredFinal: number;
  status: FinalGradeStatus;
  maxPossibleGrade: number;
  minPossibleGrade: number;
  extraCreditNeeded: number;
  matrix: TargetMatrixRow[];
};

export type WeightedRowInput = {
  id: string;
  name: string;
  score: number;
  weight: number;
};

export type WeightedRowResult = WeightedRowInput & {
  contribution: number;
  shareOfCurrentPct: number;
};

export type WeightedInput = {
  rows: readonly WeightedRowInput[];
  customRemainingScore: number;
};

export type WeightedResult = {
  rows: WeightedRowResult[];
  weightedPoints: number;
  totalWeight: number;
  remainingWeight: number;
  weightStatus: WeightStatus;
  currentAverage: number;
  projectedIfZero: number | null;
  projectedIfHundred: number | null;
  projectedIfCustom: number | null;
  customRemainingScore: number;
};

export const MIN_SCORE = 0;
export const MAX_SCORE = 1000;
export const MIN_WEIGHT = 0;
export const MAX_WEIGHT = 100;
export const MAX_ROWS = 50;

const EPS = 1e-9;

export const MODE_ORDER: readonly CalcMode[] = ['final-needed', 'weighted'];

export const DEFAULT_FINAL_NEEDED: FinalNeededInput = {
  currentGrade: 86,
  targetGrade: 90,
  finalWeight: 30,
};

export const DEFAULT_CUSTOM_REMAINING_SCORE = 85;

export const DEFAULT_WEIGHTED_ROWS: readonly WeightedRowInput[] = [
  { id: 'hw', name: 'Homework', score: 92, weight: 20 },
  { id: 'quizzes', name: 'Quizzes', score: 88, weight: 15 },
  { id: 'midterm', name: 'Midterm', score: 82, weight: 25 },
  { id: 'lab', name: 'Lab project', score: 81, weight: 10 },
];

export type TargetPresetKey = 'a-minus' | 'b' | 'b-minus' | 'c';

export const TARGET_PRESETS: readonly { key: TargetPresetKey; letter: string; grade: number }[] = [
  { key: 'a-minus', letter: 'A-', grade: 90 },
  { key: 'b', letter: 'B', grade: 85 },
  { key: 'b-minus', letter: 'B-', grade: 80 },
  { key: 'c', letter: 'C', grade: 70 },
];

export const TARGET_MATRIX_DEFINITIONS: readonly {
  key: TargetMatrixKey;
  letter: string | null;
  targetGrade: number;
}[] = [
  { key: 'a', letter: 'A', targetGrade: 93 },
  { key: 'a-minus', letter: 'A-', targetGrade: 90 },
  { key: 'b-plus', letter: 'B+', targetGrade: 87 },
  { key: 'b', letter: 'B', targetGrade: 83 },
  { key: 'b-minus', letter: 'B-', targetGrade: 80 },
  { key: 'c', letter: 'C', targetGrade: 70 },
  { key: 'pass', letter: null, targetGrade: 60 },
];

function isValidScore(value: number): boolean {
  return Number.isFinite(value) && value >= MIN_SCORE && value <= MAX_SCORE;
}

// Classify the score as it is shown (two decimals), so the status never contradicts the printed
// number: 100.004% prints as 100.00% and is achievable, not "extra credit needed".
function classifyFinalStatus(requiredFinal: number): FinalGradeStatus {
  const shown = roundTo(requiredFinal, 2);
  if (shown <= 0) return 'guaranteed';
  if (shown > 100) return 'extra-credit';
  return 'achievable';
}

function cleanZero(value: number): number {
  return Math.abs(value) < EPS ? 0 : value;
}

export function roundTo(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return cleanZero(Math.round((value + Number.EPSILON) * factor) / factor);
}

export function computeRequiredFinal(
  currentGrade: number,
  targetGrade: number,
  finalWeight: number,
): number {
  const currentWeight = 100 - finalWeight;
  const currentContribution = (currentGrade * currentWeight) / 100;
  return cleanZero((targetGrade - currentContribution) / (finalWeight / 100));
}

export function calculateFinalNeeded(
  input: FinalNeededInput,
): Result<FinalNeededResult, FinalNeededErrorCode> {
  const { currentGrade, targetGrade, finalWeight } = input;

  if (!isValidScore(currentGrade)) {
    return { ok: false, error: 'invalidCurrentGrade' };
  }
  if (!isValidScore(targetGrade)) {
    return { ok: false, error: 'invalidTargetGrade' };
  }
  if (!Number.isFinite(finalWeight)) {
    return { ok: false, error: 'invalidFinalWeight' };
  }
  if (finalWeight <= 0 || finalWeight > MAX_WEIGHT) {
    return { ok: false, error: 'finalWeightOutOfRange' };
  }

  const currentWeight = cleanZero(100 - finalWeight);
  const currentContribution = cleanZero((currentGrade * currentWeight) / 100);
  const requiredFinal = computeRequiredFinal(currentGrade, targetGrade, finalWeight);
  const status = classifyFinalStatus(requiredFinal);
  const maxPossibleGrade = cleanZero(currentContribution + finalWeight);
  const minPossibleGrade = currentContribution;
  const extraCreditNeeded = status === 'extra-credit' ? roundTo(requiredFinal - 100, 2) : 0;

  const matrix: TargetMatrixRow[] = TARGET_MATRIX_DEFINITIONS.map((def) => {
    const req = computeRequiredFinal(currentGrade, def.targetGrade, finalWeight);
    return {
      key: def.key,
      letter: def.letter,
      targetGrade: def.targetGrade,
      requiredFinal: req,
      status: classifyFinalStatus(req),
    };
  });

  return {
    ok: true,
    value: {
      currentGrade,
      targetGrade,
      finalWeight,
      currentWeight,
      currentContribution,
      requiredFinal,
      status,
      maxPossibleGrade,
      minPossibleGrade,
      extraCreditNeeded,
      matrix,
    },
  };
}

export function calculateWeightedGrade(input: WeightedInput): Result<WeightedResult, WeightedErrorCode> {
  const { rows, customRemainingScore } = input;

  if (rows.length === 0) {
    return { ok: false, error: 'noRows' };
  }
  if (rows.length > MAX_ROWS) {
    return { ok: false, error: 'tooManyRows' };
  }
  if (!isValidScore(customRemainingScore)) {
    return { ok: false, error: 'invalidCustomScore' };
  }

  let totalWeight = 0;
  let weightedPoints = 0;

  for (const row of rows) {
    if (!isValidScore(row.score)) {
      return { ok: false, error: 'invalidRowScore' };
    }
    if (!Number.isFinite(row.weight) || row.weight < MIN_WEIGHT || row.weight > MAX_WEIGHT) {
      return { ok: false, error: 'invalidRowWeight' };
    }
    totalWeight += row.weight;
    weightedPoints += (row.score * row.weight) / 100;
  }

  if (totalWeight <= EPS) {
    return { ok: false, error: 'zeroTotalWeight' };
  }

  const remainingWeight = cleanZero(100 - totalWeight);
  const weightStatus: WeightStatus =
    Math.abs(remainingWeight) <= EPS ? 'exact' : remainingWeight > 0 ? 'under' : 'over';
  const currentAverage = cleanZero((weightedPoints / totalWeight) * 100);

  const hasRemaining = remainingWeight > EPS;
  const projectedIfZero = hasRemaining ? cleanZero(weightedPoints) : null;
  const projectedIfHundred = hasRemaining ? cleanZero(weightedPoints + remainingWeight) : null;
  const projectedIfCustom = hasRemaining
    ? cleanZero(weightedPoints + (customRemainingScore * remainingWeight) / 100)
    : null;

  const computedRows: WeightedRowResult[] = rows.map((row) => ({
    ...row,
    contribution: cleanZero((row.score * row.weight) / 100),
    shareOfCurrentPct: cleanZero((row.weight / totalWeight) * 100),
  }));

  return {
    ok: true,
    value: {
      rows: computedRows,
      weightedPoints: cleanZero(weightedPoints),
      totalWeight: cleanZero(totalWeight),
      remainingWeight,
      weightStatus,
      currentAverage,
      projectedIfZero,
      projectedIfHundred,
      projectedIfCustom,
      customRemainingScore,
    },
  };
}

/**
 * Field values the weighted result hands to the final exam solver. `finalWeight` is null when the
 * remaining weight shows as 0.00% or less, so the solver keeps its own weight instead of "0".
 */
export function carryToFinal(result: WeightedResult): {
  currentGrade: string;
  finalWeight: string | null;
} {
  const remaining = roundTo(result.remainingWeight, 2);
  return {
    currentGrade: String(roundTo(result.currentAverage, 2)),
    finalWeight: remaining > 0 && remaining <= MAX_WEIGHT ? String(remaining) : null,
  };
}

/** Prints an already rounded number; the app passes the page locale's formatter. */
export type NumberText = (value: number) => string;

export function buildFinalNeededFormula(result: FinalNeededResult, num: NumberText = String): string {
  const c = num(roundTo(result.currentGrade, 2));
  const cw = num(roundTo(result.currentWeight / 100, 4));
  const t = num(roundTo(result.targetGrade, 2));
  const fw = num(roundTo(result.finalWeight / 100, 4));
  const req = num(roundTo(result.requiredFinal, 2));
  return `(${t} - ${c} × ${cw}) ÷ ${fw} = ${req}%`;
}

export function buildFinalNeededSummary(
  result: FinalNeededResult,
  labels: {
    current: string;
    target: string;
    finalWeight: string;
    required: string;
    maxPossible: string;
    minPossible: string;
    statusText: string;
  },
  num: NumberText = String,
): string {
  const pct = (value: number) => `${num(roundTo(value, 2))}%`;
  return [
    `${labels.current}: ${pct(result.currentGrade)}`,
    `${labels.target}: ${pct(result.targetGrade)}`,
    `${labels.finalWeight}: ${pct(result.finalWeight)}`,
    `${labels.required}: ${pct(result.requiredFinal)} (${labels.statusText})`,
    `${labels.minPossible}: ${pct(result.minPossibleGrade)}`,
    `${labels.maxPossible}: ${pct(result.maxPossibleGrade)}`,
  ].join('\n');
}

export function buildWeightedSummary(
  result: WeightedResult,
  labels: {
    currentAvg: string;
    totalWeight: string;
    remainingWeight: string;
    ifZero: string;
    ifHundred: string;
    ifCustom: string;
  },
  num: NumberText = String,
): string {
  const pct = (value: number) => `${num(roundTo(value, 2))}%`;
  const lines = [
    `${labels.currentAvg}: ${pct(result.currentAverage)}`,
    `${labels.totalWeight}: ${pct(result.totalWeight)}`,
    `${labels.remainingWeight}: ${pct(result.remainingWeight)}`,
  ];
  if (result.projectedIfZero !== null) {
    lines.push(`${labels.ifZero}: ${pct(result.projectedIfZero)}`);
  }
  if (result.projectedIfHundred !== null) {
    lines.push(`${labels.ifHundred}: ${pct(result.projectedIfHundred)}`);
  }
  if (result.projectedIfCustom !== null) {
    lines.push(`${labels.ifCustom}: ${pct(result.projectedIfCustom)}`);
  }
  return lines.join('\n');
}
