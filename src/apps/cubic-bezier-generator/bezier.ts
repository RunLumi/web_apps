export type BezierPoints = {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
};

export type BezierErrorCode =
  | 'INVALID_NUMBER'
  | 'X_OUT_OF_RANGE'
  | 'Y_OUT_OF_RANGE'
  | 'DURATION_OUT_OF_RANGE';

export type Result<T> = { ok: true; value: T } | { ok: false; error: BezierErrorCode };

export type CurvePoint = {
  x: number;
  y: number;
};

export type CurveSample = {
  points: CurvePoint[];
  minY: number;
  maxY: number;
  hasOvershootHigh: boolean;
  hasOvershootLow: boolean;
  hasOvershoot: boolean;
};

export type PresetId =
  | 'ease'
  | 'ease-in'
  | 'ease-out'
  | 'ease-in-out'
  | 'linear'
  | 'ease-out-back'
  | 'snappy-ui'
  | 'smooth-decel'
  | 'material-standard';

export type BezierPreset = {
  id: PresetId;
  keyword: string | null;
  points: BezierPoints;
};

export type CssSnippets = {
  functionValue: string;
  timingDeclaration: string;
  transitionDeclaration: string;
  matchedKeyword: string | null;
};

export const X_MIN = 0;
export const X_MAX = 1;
export const Y_MIN = -0.6;
export const Y_MAX = 1.6;
export const DURATION_MIN = 150;
export const DURATION_MAX = 2000;
export const DEFAULT_DURATION_MS = 600;

export const DEFAULT_POINTS: BezierPoints = {
  x1: 0.25,
  y1: 0.1,
  x2: 0.25,
  y2: 1,
};

export const PRESETS: readonly BezierPreset[] = [
  { id: 'ease', keyword: 'ease', points: { x1: 0.25, y1: 0.1, x2: 0.25, y2: 1 } },
  { id: 'ease-in', keyword: 'ease-in', points: { x1: 0.42, y1: 0, x2: 1, y2: 1 } },
  { id: 'ease-out', keyword: 'ease-out', points: { x1: 0, y1: 0, x2: 0.58, y2: 1 } },
  { id: 'ease-in-out', keyword: 'ease-in-out', points: { x1: 0.42, y1: 0, x2: 0.58, y2: 1 } },
  { id: 'linear', keyword: 'linear', points: { x1: 0, y1: 0, x2: 1, y2: 1 } },
  { id: 'ease-out-back', keyword: null, points: { x1: 0.34, y1: 1.56, x2: 0.64, y2: 1 } },
  { id: 'snappy-ui', keyword: null, points: { x1: 0.16, y1: 1, x2: 0.3, y2: 1 } },
  { id: 'smooth-decel', keyword: null, points: { x1: 0, y1: 0, x2: 0.2, y2: 1 } },
  { id: 'material-standard', keyword: null, points: { x1: 0.4, y1: 0, x2: 0.2, y2: 1 } },
];

const EPSILON = 1e-7;
const NEWTON_ITERATIONS = 8;
const BISECTION_ITERATIONS = 32;

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  const rounded = Math.round(value * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function formatCoord(value: number): string {
  const rounded = roundTo(value, 3);
  return rounded === 0 ? '0' : String(rounded);
}

export function clampCoord(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function clampBezier(points: BezierPoints): BezierPoints {
  return {
    x1: roundTo(clampCoord(points.x1, X_MIN, X_MAX), 2),
    y1: roundTo(clampCoord(points.y1, Y_MIN, Y_MAX), 2),
    x2: roundTo(clampCoord(points.x2, X_MIN, X_MAX), 2),
    y2: roundTo(clampCoord(points.y2, Y_MIN, Y_MAX), 2),
  };
}

export function validateBezier(points: BezierPoints): Result<BezierPoints> {
  const { x1, y1, x2, y2 } = points;
  if (
    !isFiniteNumber(x1) ||
    !isFiniteNumber(y1) ||
    !isFiniteNumber(x2) ||
    !isFiniteNumber(y2)
  ) {
    return { ok: false, error: 'INVALID_NUMBER' };
  }
  if (x1 < X_MIN || x1 > X_MAX || x2 < X_MIN || x2 > X_MAX) {
    return { ok: false, error: 'X_OUT_OF_RANGE' };
  }
  if (y1 < Y_MIN || y1 > Y_MAX || y2 < Y_MIN || y2 > Y_MAX) {
    return { ok: false, error: 'Y_OUT_OF_RANGE' };
  }
  return { ok: true, value: { x1, y1, x2, y2 } };
}

export function validateDuration(durationMs: number): Result<number> {
  if (!isFiniteNumber(durationMs)) {
    return { ok: false, error: 'INVALID_NUMBER' };
  }
  if (durationMs < DURATION_MIN || durationMs > DURATION_MAX) {
    return { ok: false, error: 'DURATION_OUT_OF_RANGE' };
  }
  return { ok: true, value: Math.round(durationMs) };
}

function coeffC(p1: number): number {
  return 3 * p1;
}

function coeffB(p1: number, p2: number): number {
  return 3 * (p2 - p1) - 3 * p1;
}

function coeffA(p1: number, p2: number): number {
  return 1 - coeffC(p1) - coeffB(p1, p2);
}

function sampleAxis(t: number, p1: number, p2: number): number {
  const c = coeffC(p1);
  const b = coeffB(p1, p2);
  const a = 1 - c - b;
  return ((a * t + b) * t + c) * t;
}

function sampleAxisDerivative(t: number, p1: number, p2: number): number {
  const c = coeffC(p1);
  const b = coeffB(p1, p2);
  const a = 1 - c - b;
  return (3 * a * t + 2 * b) * t + c;
}

function solveCurveT(x: number, x1: number, x2: number): number {
  // First attempt fast Newton-Raphson iterations
  let t = x;
  for (let i = 0; i < NEWTON_ITERATIONS; i++) {
    const err = sampleAxis(t, x1, x2) - x;
    if (Math.abs(err) < EPSILON) {
      return t;
    }
    const slope = sampleAxisDerivative(t, x1, x2);
    if (Math.abs(slope) < 1e-6) {
      break;
    }
    const next = t - err / slope;
    if (next < 0 || next > 1) {
      break;
    }
    t = next;
  }

  // Fallback to guaranteed-convergent bisection on [0, 1]
  let low = 0;
  let high = 1;
  t = x;
  for (let i = 0; i < BISECTION_ITERATIONS; i++) {
    const value = sampleAxis(t, x1, x2);
    if (Math.abs(value - x) < EPSILON) {
      return t;
    }
    if (x > value) {
      low = t;
    } else {
      high = t;
    }
    t = (low + high) * 0.5;
  }
  return t;
}

/**
 * Evaluates a CSS cubic-bezier easing function y(x) for input progress x.
 * Follows CSS Easing Functions Level 1 using Newton-Raphson with bisection fallback.
 */
export function evaluateBezierY(
  x: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  if (x1 === y1 && x2 === y2) return x;
  const t = solveCurveT(x, x1, x2);
  return sampleAxis(t, y1, y2);
}

export function evaluateBezierSafe(x: number, points: BezierPoints): Result<number> {
  const checked = validateBezier(points);
  if (!checked.ok) return checked;
  if (!isFiniteNumber(x)) return { ok: false, error: 'INVALID_NUMBER' };
  const { x1, y1, x2, y2 } = checked.value;
  return { ok: true, value: evaluateBezierY(x, x1, y1, x2, y2) };
}

export function sampleCurve(points: BezierPoints, steps = 60): Result<CurveSample> {
  const checked = validateBezier(points);
  if (!checked.ok) return checked;
  const safeSteps = Math.max(8, Math.min(240, Math.round(steps)));
  const { x1, y1, x2, y2 } = checked.value;

  const samples: CurvePoint[] = [];
  let minY = 0;
  let maxY = 1;

  // Evaluate both by uniform parameter t (accurate for extreme vertical tangents)
  // and track overshoot extrema across the full parametric curve.
  for (let i = 0; i <= safeSteps; i++) {
    const t = i / safeSteps;
    const x = i === 0 ? 0 : i === safeSteps ? 1 : sampleAxis(t, x1, x2);
    const y = i === 0 ? 0 : i === safeSteps ? 1 : sampleAxis(t, y1, y2);
    samples.push({ x, y });
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }

  // Analytical extrema for cubic polynomial B_y(t) derivative = 0
  const a = 3 * coeffA(y1, y2);
  const b = 2 * coeffB(y1, y2);
  const c = coeffC(y1);
  const candidateTs: number[] = [];

  if (Math.abs(a) < 1e-10) {
    if (Math.abs(b) > 1e-10) {
      candidateTs.push(-c / b);
    }
  } else {
    const disc = b * b - 4 * a * c;
    if (disc >= 0) {
      const sqrtDisc = Math.sqrt(disc);
      candidateTs.push((-b + sqrtDisc) / (2 * a));
      candidateTs.push((-b - sqrtDisc) / (2 * a));
    }
  }

  for (const t of candidateTs) {
    if (t > 0 && t < 1) {
      const y = sampleAxis(t, y1, y2);
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }

  // Judge overshoot on the rounded values the app prints, so "Overshoot" never sits beside "0 / 1".
  const low = roundTo(minY, 3);
  const high = roundTo(maxY, 3);
  const hasOvershootHigh = high > 1;
  const hasOvershootLow = low < 0;

  return {
    ok: true,
    value: {
      points: samples,
      minY: low,
      maxY: high,
      hasOvershootHigh,
      hasOvershootLow,
      hasOvershoot: hasOvershootHigh || hasOvershootLow,
    },
  };
}

export function reverseBezier(points: BezierPoints): Result<BezierPoints> {
  const checked = validateBezier(points);
  if (!checked.ok) return checked;
  const { x1, y1, x2, y2 } = checked.value;
  return {
    ok: true,
    value: {
      x1: roundTo(1 - x2, 4),
      y1: roundTo(1 - y2, 4),
      x2: roundTo(1 - x1, 4),
      y2: roundTo(1 - y1, 4),
    },
  };
}

export function bezierMatches(a: BezierPoints, b: BezierPoints, tolerance = 1e-3): boolean {
  return (
    Math.abs(a.x1 - b.x1) <= tolerance &&
    Math.abs(a.y1 - b.y1) <= tolerance &&
    Math.abs(a.x2 - b.x2) <= tolerance &&
    Math.abs(a.y2 - b.y2) <= tolerance
  );
}

export function matchPreset(points: BezierPoints): BezierPreset | null {
  return PRESETS.find((preset) => bezierMatches(points, preset.points)) ?? null;
}

const ARROW_STEPS: Record<string, readonly [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
};

/**
 * Moves one control point for an arrow key (0.01, or 0.1 with Shift). Returns null for other keys
 * and for Alt, Ctrl or Meta combinations, so browser shortcuts such as Alt+Left keep working.
 */
export function nudgeHandle(
  points: BezierPoints,
  handle: 'p1' | 'p2',
  event: { key: string; shiftKey?: boolean; altKey?: boolean; ctrlKey?: boolean; metaKey?: boolean },
): BezierPoints | null {
  if (event.altKey || event.ctrlKey || event.metaKey) return null;
  if (!Object.hasOwn(ARROW_STEPS, event.key)) return null;
  const [dx, dy] = ARROW_STEPS[event.key];
  const step = event.shiftKey ? 0.1 : 0.01;
  const x = handle === 'p1' ? points.x1 : points.x2;
  const y = handle === 'p1' ? points.y1 : points.y2;
  const nextX = roundTo(clampCoord(x + dx * step, X_MIN, X_MAX), 2);
  const nextY = roundTo(clampCoord(y + dy * step, Y_MIN, Y_MAX), 2);
  return handle === 'p1' ? { ...points, x1: nextX, y1: nextY } : { ...points, x2: nextX, y2: nextY };
}

/**
 * Scale of the motion preview, as fractions of the rail: where progress 0 sits and how far progress 1
 * is from it. The whole range from minY to maxY fits, so overshoot never leaves the clipped track.
 */
export function previewTrack(minY: number, maxY: number): { start: number; span: number } {
  const low = Math.min(0, minY);
  const span = 1 / (Math.max(1, maxY) - low);
  return { start: low === 0 ? 0 : -low * span, span };
}

/** Screen-reader value of a handle. A bare pair of numbers would not say which is time. */
export function handleValueText(x: number, y: number, xLabel: string, yLabel: string): string {
  return `${xLabel}: ${formatCoord(x)}, ${yLabel}: ${formatCoord(y)}`;
}

export function formatBezierFunction(points: BezierPoints): Result<string> {
  const checked = validateBezier(points);
  if (!checked.ok) return checked;
  const { x1, y1, x2, y2 } = checked.value;
  return {
    ok: true,
    value: `cubic-bezier(${formatCoord(x1)}, ${formatCoord(y1)}, ${formatCoord(x2)}, ${formatCoord(y2)})`,
  };
}

export function formatCssSnippets(points: BezierPoints, durationMs: number): Result<CssSnippets> {
  const fnRes = formatBezierFunction(points);
  if (!fnRes.ok) return fnRes;
  const durRes = validateDuration(durationMs);
  if (!durRes.ok) return durRes;

  const functionValue = fnRes.value;
  const preset = matchPreset(points);
  const matchedKeyword = preset?.keyword ?? null;

  return {
    ok: true,
    value: {
      functionValue,
      timingDeclaration: `transition-timing-function: ${functionValue};`,
      transitionDeclaration: `transition: transform ${durRes.value}ms ${functionValue};`,
      matchedKeyword,
    },
  };
}
