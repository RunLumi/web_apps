export type PercentMode =
  | 'change'
  | 'reverse'
  | 'of'
  | 'what-percent'
  | 'adjust'
  | 'stack';

export type AdjustDirection = 'increase' | 'decrease';

export type PercentErrorCode =
  | 'invalidNumber'
  | 'outOfRange'
  | 'fromCannotBeZero'
  | 'wholeCannotBeZero'
  | 'reversePercentNegative'
  | 'percentOutOfRange'
  | 'stackCountInvalid'
  | 'stackStepTooLow'
  | 'overflow';

export type Result<T> = { ok: true; value: T } | { ok: false; error: PercentErrorCode };

export type BarTone = 'neutral' | 'positive' | 'negative' | 'accent';

export type VisualBarItem = {
  id: string;
  labelKey: string;
  value: number;
  widthPct: number;
  tone: BarTone;
};

export type StackStepRow = {
  index: number;
  changePct: number;
  stepMultiplier: number;
  runningMultiplier: number;
  runningValue: number;
  stepDelta: number;
};

export type ChangeCalculation = {
  mode: 'change';
  from: number;
  to: number;
  delta: number;
  percentChange: number;
  symmetricDiffPct: number;
  multiplier: number;
  percentagePoints: number;
  isIncrease: boolean;
  isDecrease: boolean;
  isFlat: boolean;
  bars: VisualBarItem[];
  steps: string[];
};

export type ReverseCalculation = {
  mode: 'reverse';
  finalValue: number;
  percent: number;
  increaseMultiplier: number;
  originalBeforeIncrease: number;
  removedIncreaseAmount: number;
  naiveDecreaseMistake: number;
  naiveIncreaseGap: number;
  discountMultiplier: number | null;
  originalBeforeDiscount: number | null;
  removedDiscountAmount: number | null;
  naiveIncreaseMistake: number | null;
  naiveDiscountGap: number | null;
  bars: VisualBarItem[];
  steps: string[];
};

export type OfCalculation = {
  mode: 'of';
  percent: number;
  whole: number;
  part: number;
  remainder: number;
  remainderPct: number;
  multiplier: number;
  isStackedPart: boolean;
  bars: VisualBarItem[];
  steps: string[];
};

export type WhatPercentCalculation = {
  mode: 'what-percent';
  part: number;
  whole: number;
  percent: number;
  remaining: number;
  remainingPct: number;
  ratio: number;
  isStackedPart: boolean;
  bars: VisualBarItem[];
  steps: string[];
};

export type AdjustCalculation = {
  mode: 'adjust';
  base: number;
  percent: number;
  direction: AdjustDirection;
  increasedValue: number;
  increaseDelta: number;
  increaseMultiplier: number;
  decreasedValue: number;
  decreaseDelta: number;
  decreaseMultiplier: number;
  primaryValue: number;
  primaryDelta: number;
  primaryMultiplier: number;
  bars: VisualBarItem[];
  steps: string[];
};

export type StackCalculation = {
  mode: 'stack';
  base: number;
  changes: number[];
  rows: StackStepRow[];
  finalValue: number;
  totalDelta: number;
  netMultiplier: number;
  netChangePct: number;
  naiveSumPct: number;
  compoundingGapPp: number;
  bars: VisualBarItem[];
  steps: string[];
};

export type PercentCalculation =
  | ChangeCalculation
  | ReverseCalculation
  | OfCalculation
  | WhatPercentCalculation
  | AdjustCalculation
  | StackCalculation;

export const MODE_ORDER: readonly PercentMode[] = [
  'change',
  'reverse',
  'of',
  'what-percent',
  'adjust',
  'stack',
];

export const MAX_AMOUNT = 1_000_000_000_000;
export const MAX_PERCENT = 100_000;
export const MIN_STACK_STEPS = 1;
export const MAX_STACK_STEPS = 5;
const EPS = 1e-12;

export const DEFAULT_INPUTS = {
  changeFrom: 80,
  changeTo: 100,
  reverseFinal: 120,
  reversePercent: 20,
  ofPercent: 15,
  ofWhole: 240,
  whatPart: 45,
  whatWhole: 180,
  adjustBase: 200,
  adjustPercent: 15,
  adjustDirection: 'increase' as AdjustDirection,
  stackBase: 100,
  stackChanges: [-20, -10] as readonly number[],
};

export function normalizeZero(value: number): number {
  return Math.abs(value) < EPS ? 0 : value;
}

export function fmtPlain(value: number, maxDecimals = 4): string {
  const clean = normalizeZero(value);
  if (!Number.isFinite(clean)) return '0';
  const rounded = Number(clean.toFixed(maxDecimals));
  return Object.is(rounded, -0) ? '0' : String(rounded);
}

export function fmtSigned(value: number, maxDecimals = 4): string {
  const clean = normalizeZero(value);
  const abs = Math.abs(clean);
  const text = fmtPlain(abs, maxDecimals);
  if (clean > 0) return `+${text}`;
  if (clean < 0) return `−${text}`;
  return '0';
}

function clampPct(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  if (value >= 100) return 100;
  return value;
}

function validateAmount(value: number): PercentErrorCode | null {
  if (!Number.isFinite(value)) return 'invalidNumber';
  if (Math.abs(value) > MAX_AMOUNT) return 'outOfRange';
  return null;
}

function validatePercent(value: number): PercentErrorCode | null {
  if (!Number.isFinite(value)) return 'invalidNumber';
  if (Math.abs(value) > MAX_PERCENT) return 'percentOutOfRange';
  return null;
}

function isSafeResult(values: number[]): boolean {
  for (const v of values) {
    if (!Number.isFinite(v)) return false;
  }
  return true;
}

function scaleBars(items: Array<{ id: string; labelKey: string; value: number; tone: BarTone }>): VisualBarItem[] {
  let maxAbs = 0;
  for (const item of items) {
    const abs = Math.abs(item.value);
    if (abs > maxAbs) maxAbs = abs;
  }
  return items.map((item) => ({
    ...item,
    value: normalizeZero(item.value),
    widthPct: maxAbs > 0 ? clampPct((Math.abs(item.value) / maxAbs) * 100) : 0,
  }));
}

export function calculatePercentChange(from: number, to: number): Result<ChangeCalculation> {
  const fromErr = validateAmount(from);
  if (fromErr) return { ok: false, error: fromErr };
  const toErr = validateAmount(to);
  if (toErr) return { ok: false, error: toErr };
  if (Math.abs(from) < EPS) return { ok: false, error: 'fromCannotBeZero' };

  const delta = normalizeZero(to - from);
  const percentChange = normalizeZero((delta / Math.abs(from)) * 100);
  const multiplier = normalizeZero(to / from);
  const avgAbs = (Math.abs(from) + Math.abs(to)) / 2;
  const symmetricDiffPct = avgAbs > EPS ? normalizeZero((Math.abs(delta) / avgAbs) * 100) : 0;

  if (!isSafeResult([delta, percentChange, multiplier, symmetricDiffPct])) {
    return { ok: false, error: 'overflow' };
  }

  const isIncrease = delta > 0;
  const isDecrease = delta < 0;
  const isFlat = delta === 0;

  const bars = scaleBars([
    { id: 'before', labelKey: 'barBefore', value: from, tone: 'neutral' },
    {
      id: 'after',
      labelKey: 'barAfter',
      value: to,
      tone: isIncrease ? 'positive' : isDecrease ? 'negative' : 'accent',
    },
  ]);

  const steps: string[] = [
    `Δ = ${fmtPlain(to)} − ${fmtPlain(from)} = ${fmtSigned(delta)}`,
    `%Δ = (${fmtSigned(delta)} ÷ |${fmtPlain(from)}|) × 100 = ${fmtSigned(percentChange, 2)}%`,
    `× = ${fmtPlain(to)} ÷ ${fmtPlain(from)} = ${fmtPlain(multiplier, 4)}×`,
    `%diff = |${fmtPlain(to)} − ${fmtPlain(from)}| ÷ ((|${fmtPlain(from)}| + |${fmtPlain(to)}|) ÷ 2) × 100 = ${fmtPlain(symmetricDiffPct, 2)}%`,
  ];

  return {
    ok: true,
    value: {
      mode: 'change',
      from: normalizeZero(from),
      to: normalizeZero(to),
      delta,
      percentChange,
      symmetricDiffPct,
      multiplier,
      percentagePoints: delta,
      isIncrease,
      isDecrease,
      isFlat,
      bars,
      steps,
    },
  };
}

export function calculateReversePercent(
  finalValue: number,
  percent: number,
): Result<ReverseCalculation> {
  const valErr = validateAmount(finalValue);
  if (valErr) return { ok: false, error: valErr };
  const pctErr = validatePercent(percent);
  if (pctErr) return { ok: false, error: pctErr };
  if (percent < 0) return { ok: false, error: 'reversePercentNegative' };

  const p = normalizeZero(percent);
  const f = normalizeZero(finalValue);
  const increaseMultiplier = normalizeZero(1 + p / 100);
  const originalBeforeIncrease = normalizeZero(f / increaseMultiplier);
  const removedIncreaseAmount = normalizeZero(f - originalBeforeIncrease);
  const naiveDecreaseMistake = normalizeZero(f * (1 - p / 100));
  const naiveIncreaseGap = normalizeZero(originalBeforeIncrease - naiveDecreaseMistake);

  const canReverseDiscount = Math.abs(1 - p / 100) > EPS && p < 100;
  const discountMultiplier = canReverseDiscount ? normalizeZero(1 - p / 100) : null;
  const originalBeforeDiscount =
    discountMultiplier !== null ? normalizeZero(f / discountMultiplier) : null;
  const removedDiscountAmount =
    originalBeforeDiscount !== null ? normalizeZero(originalBeforeDiscount - f) : null;
  const naiveIncreaseMistake =
    discountMultiplier !== null ? normalizeZero(f * (1 + p / 100)) : null;
  const naiveDiscountGap =
    originalBeforeDiscount !== null && naiveIncreaseMistake !== null
      ? normalizeZero(originalBeforeDiscount - naiveIncreaseMistake)
      : null;

  const check: number[] = [
    increaseMultiplier,
    originalBeforeIncrease,
    removedIncreaseAmount,
    naiveDecreaseMistake,
  ];
  if (originalBeforeDiscount !== null) check.push(originalBeforeDiscount);
  if (removedDiscountAmount !== null) check.push(removedDiscountAmount);
  if (!isSafeResult(check)) return { ok: false, error: 'overflow' };

  const barItems: Array<{ id: string; labelKey: string; value: number; tone: BarTone }> = [
    {
      id: 'orig-inc',
      labelKey: 'barOrigBeforeIncrease',
      value: originalBeforeIncrease,
      tone: 'positive',
    },
    { id: 'final', labelKey: 'barFinalValue', value: f, tone: 'neutral' },
  ];
  if (originalBeforeDiscount !== null) {
    barItems.push({
      id: 'orig-disc',
      labelKey: 'barOrigBeforeDiscount',
      value: originalBeforeDiscount,
      tone: 'accent',
    });
  }

  const steps: string[] = [
    `+${fmtPlain(p)}% ⇒ ${fmtPlain(f)} ÷ (1 + ${fmtPlain(p / 100, 4)}) = ${fmtPlain(f)} ÷ ${fmtPlain(increaseMultiplier, 4)} = ${fmtPlain(originalBeforeIncrease, 4)}`,
  ];
  if (discountMultiplier !== null && originalBeforeDiscount !== null) {
    steps.push(
      `−${fmtPlain(p)}% ⇒ ${fmtPlain(f)} ÷ (1 − ${fmtPlain(p / 100, 4)}) = ${fmtPlain(f)} ÷ ${fmtPlain(discountMultiplier, 4)} = ${fmtPlain(originalBeforeDiscount, 4)}`,
    );
  }
  steps.push(
    `(${fmtPlain(originalBeforeIncrease, 2)} × ${fmtPlain(increaseMultiplier, 4)} = ${fmtPlain(f, 2)})`,
  );

  return {
    ok: true,
    value: {
      mode: 'reverse',
      finalValue: f,
      percent: p,
      increaseMultiplier,
      originalBeforeIncrease,
      removedIncreaseAmount,
      naiveDecreaseMistake,
      naiveIncreaseGap,
      discountMultiplier,
      originalBeforeDiscount,
      removedDiscountAmount,
      naiveIncreaseMistake,
      naiveDiscountGap,
      bars: scaleBars(barItems),
      steps,
    },
  };
}

export function calculatePercentOf(percent: number, whole: number): Result<OfCalculation> {
  const pctErr = validatePercent(percent);
  if (pctErr) return { ok: false, error: pctErr };
  const wholeErr = validateAmount(whole);
  if (wholeErr) return { ok: false, error: wholeErr };

  const p = normalizeZero(percent);
  const w = normalizeZero(whole);
  const multiplier = normalizeZero(p / 100);
  const part = normalizeZero(multiplier * w);
  const remainder = normalizeZero(w - part);
  const remainderPct = normalizeZero(100 - p);

  if (!isSafeResult([multiplier, part, remainder, remainderPct])) {
    return { ok: false, error: 'overflow' };
  }

  const isStackedPart = p >= 0 && p <= 100 && w >= 0;
  const bars: VisualBarItem[] = isStackedPart
    ? [
        { id: 'part', labelKey: 'barPart', value: part, tone: 'accent', widthPct: clampPct(p) },
        {
          id: 'remainder',
          labelKey: 'barRemainder',
          value: remainder,
          tone: 'neutral',
          widthPct: clampPct(remainderPct),
        },
      ]
    : scaleBars([
        { id: 'whole', labelKey: 'barWhole', value: w, tone: 'neutral' },
        {
          id: 'part',
          labelKey: 'barPart',
          value: part,
          tone: p >= 0 ? 'accent' : 'negative',
        },
      ]);

  const steps: string[] = [
    `${fmtPlain(p)}% = ${fmtPlain(p)} ÷ 100 = ${fmtPlain(multiplier, 4)}`,
    `${fmtPlain(multiplier, 4)} × ${fmtPlain(w)} = ${fmtPlain(part, 4)}`,
    `${fmtPlain(w)} − ${fmtPlain(part, 4)} = ${fmtPlain(remainder, 4)} (${fmtPlain(remainderPct, 2)}%)`,
  ];

  return {
    ok: true,
    value: {
      mode: 'of',
      percent: p,
      whole: w,
      part,
      remainder,
      remainderPct,
      multiplier,
      isStackedPart,
      bars,
      steps,
    },
  };
}

export function calculateWhatPercent(part: number, whole: number): Result<WhatPercentCalculation> {
  const partErr = validateAmount(part);
  if (partErr) return { ok: false, error: partErr };
  const wholeErr = validateAmount(whole);
  if (wholeErr) return { ok: false, error: wholeErr };
  if (Math.abs(whole) < EPS) return { ok: false, error: 'wholeCannotBeZero' };

  const pt = normalizeZero(part);
  const w = normalizeZero(whole);
  const ratio = normalizeZero(pt / w);
  const percent = normalizeZero(ratio * 100);
  const remaining = normalizeZero(w - pt);
  const remainingPct = normalizeZero(100 - percent);

  if (!isSafeResult([ratio, percent, remaining, remainingPct])) {
    return { ok: false, error: 'overflow' };
  }

  const isStackedPart = percent >= 0 && percent <= 100 && w > 0;
  const bars: VisualBarItem[] = isStackedPart
    ? [
        { id: 'part', labelKey: 'barPart', value: pt, tone: 'accent', widthPct: clampPct(percent) },
        {
          id: 'remainder',
          labelKey: 'barRemainder',
          value: remaining,
          tone: 'neutral',
          widthPct: clampPct(remainingPct),
        },
      ]
    : scaleBars([
        { id: 'whole', labelKey: 'barWhole', value: w, tone: 'neutral' },
        {
          id: 'part',
          labelKey: 'barPart',
          value: pt,
          tone: percent >= 0 ? 'accent' : 'negative',
        },
      ]);

  const steps: string[] = [
    `${fmtPlain(pt)} ÷ ${fmtPlain(w)} = ${fmtPlain(ratio, 4)}`,
    `${fmtPlain(ratio, 4)} × 100 = ${fmtPlain(percent, 2)}%`,
    `${fmtPlain(w)} − ${fmtPlain(pt)} = ${fmtPlain(remaining, 4)} (${fmtPlain(remainingPct, 2)}%)`,
  ];

  return {
    ok: true,
    value: {
      mode: 'what-percent',
      part: pt,
      whole: w,
      percent,
      remaining,
      remainingPct,
      ratio,
      isStackedPart,
      bars,
      steps,
    },
  };
}

export function calculateAdjustByPercent(
  base: number,
  percent: number,
  direction: AdjustDirection = 'increase',
): Result<AdjustCalculation> {
  const baseErr = validateAmount(base);
  if (baseErr) return { ok: false, error: baseErr };
  const pctErr = validatePercent(percent);
  if (pctErr) return { ok: false, error: pctErr };

  const b = normalizeZero(base);
  const p = normalizeZero(percent);
  const increaseMultiplier = normalizeZero(1 + p / 100);
  const decreaseMultiplier = normalizeZero(1 - p / 100);
  const increaseDelta = normalizeZero(b * (p / 100));
  const decreaseDelta = normalizeZero(-increaseDelta);
  const increasedValue = normalizeZero(b + increaseDelta);
  const decreasedValue = normalizeZero(b + decreaseDelta);

  if (
    !isSafeResult([
      increaseMultiplier,
      decreaseMultiplier,
      increaseDelta,
      increasedValue,
      decreasedValue,
    ])
  ) {
    return { ok: false, error: 'overflow' };
  }

  const isInc = direction === 'increase';
  const bars = scaleBars([
    { id: 'dec', labelKey: 'barDecreased', value: decreasedValue, tone: 'negative' },
    { id: 'base', labelKey: 'barOriginal', value: b, tone: 'neutral' },
    { id: 'inc', labelKey: 'barIncreased', value: increasedValue, tone: 'positive' },
  ]);

  const steps: string[] = [
    `+ ${fmtPlain(p)}%: ${fmtPlain(b)} × ${fmtPlain(increaseMultiplier, 4)} = ${fmtPlain(increasedValue, 4)} (${fmtSigned(increaseDelta, 4)})`,
    `− ${fmtPlain(p)}%: ${fmtPlain(b)} × ${fmtPlain(decreaseMultiplier, 4)} = ${fmtPlain(decreasedValue, 4)} (${fmtSigned(decreaseDelta, 4)})`,
  ];

  return {
    ok: true,
    value: {
      mode: 'adjust',
      base: b,
      percent: p,
      direction,
      increasedValue,
      increaseDelta,
      increaseMultiplier,
      decreasedValue,
      decreaseDelta,
      decreaseMultiplier,
      primaryValue: isInc ? increasedValue : decreasedValue,
      primaryDelta: isInc ? increaseDelta : decreaseDelta,
      primaryMultiplier: isInc ? increaseMultiplier : decreaseMultiplier,
      bars,
      steps,
    },
  };
}

export function calculateSuccessiveChanges(
  base: number,
  changes: readonly number[],
): Result<StackCalculation> {
  const baseErr = validateAmount(base);
  if (baseErr) return { ok: false, error: baseErr };
  if (changes.length < MIN_STACK_STEPS || changes.length > MAX_STACK_STEPS) {
    return { ok: false, error: 'stackCountInvalid' };
  }

  const normalizedChanges: number[] = [];
  for (const rawPct of changes) {
    const err = validatePercent(rawPct);
    if (err) return { ok: false, error: err };
    if (rawPct < -100) return { ok: false, error: 'stackStepTooLow' };
    normalizedChanges.push(normalizeZero(rawPct));
  }

  const b = normalizeZero(base);
  const rows: StackStepRow[] = [];
  let runningMultiplier = 1;
  let runningValue = b;
  let naiveSumPct = 0;

  for (let i = 0; i < normalizedChanges.length; i += 1) {
    const changePct = normalizedChanges[i];
    const stepMultiplier = normalizeZero(1 + changePct / 100);
    const nextMultiplier = normalizeZero(runningMultiplier * stepMultiplier);
    const nextValue = normalizeZero(b * nextMultiplier);
    const stepDelta = normalizeZero(nextValue - runningValue);

    if (!isSafeResult([stepMultiplier, nextMultiplier, nextValue, stepDelta])) {
      return { ok: false, error: 'overflow' };
    }

    rows.push({
      index: i + 1,
      changePct,
      stepMultiplier,
      runningMultiplier: nextMultiplier,
      runningValue: nextValue,
      stepDelta,
    });

    runningMultiplier = nextMultiplier;
    runningValue = nextValue;
    naiveSumPct += changePct;
  }

  const netMultiplier = normalizeZero(runningMultiplier);
  const netChangePct = normalizeZero((netMultiplier - 1) * 100);
  const cleanNaiveSum = normalizeZero(naiveSumPct);
  const compoundingGapPp = normalizeZero(netChangePct - cleanNaiveSum);
  const totalDelta = normalizeZero(runningValue - b);

  const barItems: Array<{ id: string; labelKey: string; value: number; tone: BarTone }> = [
    { id: 'start', labelKey: 'barStart', value: b, tone: 'neutral' },
  ];
  for (const row of rows) {
    barItems.push({
      id: `step-${row.index}`,
      labelKey: `barStep${row.index}`,
      value: row.runningValue,
      tone:
        row.runningValue > b
          ? 'positive'
          : row.runningValue < b
            ? 'negative'
            : 'accent',
    });
  }

  const factorExpr = rows.map((r) => fmtPlain(r.stepMultiplier, 4)).join(' × ');
  const steps: string[] = [
    `× = ${factorExpr} = ${fmtPlain(netMultiplier, 6)}×`,
    `%net = (${fmtPlain(netMultiplier, 6)} − 1) × 100 = ${fmtSigned(netChangePct, 2)}%`,
    `${fmtPlain(b)} × ${fmtPlain(netMultiplier, 6)} = ${fmtPlain(runningValue, 4)} (${fmtSigned(totalDelta, 4)})`,
    `Δnaive = ${fmtSigned(netChangePct, 2)}% − (${fmtSigned(cleanNaiveSum, 2)}%) = ${fmtSigned(compoundingGapPp, 2)} pp`,
  ];

  return {
    ok: true,
    value: {
      mode: 'stack',
      base: b,
      changes: normalizedChanges,
      rows,
      finalValue: runningValue,
      totalDelta,
      netMultiplier,
      netChangePct,
      naiveSumPct: cleanNaiveSum,
      compoundingGapPp,
      bars: scaleBars(barItems),
      steps,
    },
  };
}

export function buildCalculationSummary(
  calc: PercentCalculation,
  ui: Record<string, string>,
): string {
  const lines: string[] = [];
  const label = (key: string): string => ui[key] ?? key;

  if (calc.mode === 'change') {
    lines.push(`${label('modeChange')}: ${fmtPlain(calc.from)} → ${fmtPlain(calc.to)}`);
    lines.push(`${label('primaryChangeLabel')}: ${fmtSigned(calc.percentChange, 2)}%`);
    lines.push(`${label('differenceLabel')}: ${fmtSigned(calc.delta, 4)}`);
    lines.push(`${label('multiplierLabel')}: ${fmtPlain(calc.multiplier, 4)}×`);
    lines.push(`${label('symmetricDiffLabel')}: ${fmtPlain(calc.symmetricDiffPct, 2)}%`);
    lines.push(`${label('percentagePointsLabel')}: ${fmtSigned(calc.percentagePoints, 2)} pp`);
  } else if (calc.mode === 'reverse') {
    lines.push(
      `${label('modeReverse')}: ${fmtPlain(calc.finalValue)} (${fmtPlain(calc.percent)}%)`,
    );
    lines.push(
      `${label('removeIncreaseLabel')}: ${fmtPlain(calc.originalBeforeIncrease, 4)} (${label('removedAmountLabel')}: ${fmtPlain(calc.removedIncreaseAmount, 4)})`,
    );
    if (calc.originalBeforeDiscount !== null && calc.removedDiscountAmount !== null) {
      lines.push(
        `${label('removeDiscountLabel')}: ${fmtPlain(calc.originalBeforeDiscount, 4)} (${label('removedAmountLabel')}: ${fmtPlain(calc.removedDiscountAmount, 4)})`,
      );
    }
  } else if (calc.mode === 'of') {
    lines.push(`${label('modeOf')}: ${fmtPlain(calc.percent)}% × ${fmtPlain(calc.whole)}`);
    lines.push(`${label('partResultLabel')}: ${fmtPlain(calc.part, 4)}`);
    lines.push(
      `${label('remainderLabel')}: ${fmtPlain(calc.remainder, 4)} (${fmtPlain(calc.remainderPct, 2)}%)`,
    );
    lines.push(`${label('multiplierLabel')}: ${fmtPlain(calc.multiplier, 4)}×`);
  } else if (calc.mode === 'what-percent') {
    lines.push(`${label('modeWhatPercent')}: ${fmtPlain(calc.part)} / ${fmtPlain(calc.whole)}`);
    lines.push(`${label('percentResultLabel')}: ${fmtPlain(calc.percent, 2)}%`);
    lines.push(
      `${label('remainderLabel')}: ${fmtPlain(calc.remaining, 4)} (${fmtPlain(calc.remainingPct, 2)}%)`,
    );
    lines.push(`${label('multiplierLabel')}: ${fmtPlain(calc.ratio, 4)}×`);
  } else if (calc.mode === 'adjust') {
    lines.push(`${label('modeAdjust')}: ${fmtPlain(calc.base)} ± ${fmtPlain(calc.percent)}%`);
    lines.push(
      `${label('increasedLabel')}: ${fmtPlain(calc.increasedValue, 4)} (${fmtSigned(calc.increaseDelta, 4)}, ${fmtPlain(calc.increaseMultiplier, 4)}×)`,
    );
    lines.push(
      `${label('decreasedLabel')}: ${fmtPlain(calc.decreasedValue, 4)} (${fmtSigned(calc.decreaseDelta, 4)}, ${fmtPlain(calc.decreaseMultiplier, 4)}×)`,
    );
  } else {
    lines.push(
      `${label('modeStack')}: ${fmtPlain(calc.base)} → ${fmtPlain(calc.finalValue, 4)}`,
    );
    lines.push(`${label('netChangeLabel')}: ${fmtSigned(calc.netChangePct, 2)}%`);
    lines.push(`${label('naiveSumLabel')}: ${fmtSigned(calc.naiveSumPct, 2)}%`);
    lines.push(`${label('compoundingGapLabel')}: ${fmtSigned(calc.compoundingGapPp, 2)} pp`);
    lines.push(`${label('multiplierLabel')}: ${fmtPlain(calc.netMultiplier, 4)}×`);
    for (const row of calc.rows) {
      lines.push(
        `#${row.index}: ${fmtSigned(row.changePct, 2)}% → ${fmtPlain(row.runningValue, 4)} (${fmtPlain(row.runningMultiplier, 4)}×)`,
      );
    }
  }

  for (const step of calc.steps) {
    lines.push(step);
  }

  return lines.join('\n');
}
