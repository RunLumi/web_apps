export const MAX_COEFFICIENT = 1e9;
// Below this, b² and 4ac underflow to 0 or a root overflows to Infinity.
export const MIN_NONZERO_COEFFICIENT = 1e-100;
export const DEFAULT_COEFFICIENTS = { a: 1, b: -5, c: 6 } as const;

export type QuadraticErrorCode = 'invalid-number' | 'out-of-bounds' | 'too-small';

export type SolutionKind =
  | 'two-real'
  | 'double-real'
  | 'complex'
  | 'linear'
  | 'no-solution'
  | 'infinite';

export type Concavity = 'up' | 'down';

export type QuadraticFormulaSteps = {
  substitution: string;
  simplified: string;
  result: string;
};

export type CompletingSquareSteps = {
  isolateAndDivide: string;
  addSquareTerm: string;
  factoredSquare: string;
  takeRoot: string;
  solved: string;
};

export type QuadraticSolution = {
  a: number;
  b: number;
  c: number;
  kind: SolutionKind;
  equation: string;
  discriminant: number | null;
  discriminantSubstitution: string | null;
  discriminantCalculation: string | null;
  realRoots: number[];
  complexRoot: { real: number; imag: number } | null;
  root1Text: string;
  root2Text: string;
  rootsInlineText: string;
  vertex: { h: number; k: number } | null;
  vertexForm: string | null;
  factoredForm: string | null;
  axisOfSymmetry: number | null;
  yIntercept: number | null;
  concavity: Concavity | null;
  vietaSum: number | null;
  vietaProduct: number | null;
  quadraticSteps: QuadraticFormulaSteps | null;
  completingSquareSteps: CompletingSquareSteps | null;
  linearSteps: { isolate: string; result: string } | null;
};

export type SolveResult =
  | { ok: false; error: QuadraticErrorCode }
  | { ok: true; data: QuadraticSolution };

export type PlotTick = {
  value: number;
  pos: number;
  label: string;
};

export type PlotPoint = {
  x: number;
  y: number;
  mathX: number;
  mathY: number;
  label: string;
};

export type ParabolaPlot = {
  width: number;
  height: number;
  plotLeft: number;
  plotRight: number;
  plotTop: number;
  plotBottom: number;
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  xTicks: PlotTick[];
  yTicks: PlotTick[];
  xAxisY: number | null;
  yAxisX: number | null;
  curvePath: string;
  axisOfSymmetryX: number | null;
  vertexPoint: PlotPoint | null;
  yInterceptPoint: PlotPoint | null;
  rootPoints: PlotPoint[];
};

const NUMBER_PATTERN = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i;

export function cleanZero(value: number): number {
  return value === 0 ? 0 : value;
}

export function parseCoefficient(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed || !NUMBER_PATTERN.test(trimmed)) return null;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) return null;
  // '1e-400' reads as 0; keep it nonzero so the solver reports it instead of dropping the term.
  if (parsed === 0 && /^[^e]*[1-9]/i.test(trimmed)) return Number.MIN_VALUE;
  return cleanZero(parsed);
}

export function formatNumberPlain(value: number, maxDecimals = 6): string {
  const cleaned = cleanZero(value);
  if (!Number.isFinite(cleaned)) return '0';
  // Whole numbers below 2^53 are exact, so print every digit; exponent form would round them.
  if (Number.isSafeInteger(cleaned)) return String(cleaned);
  const abs = Math.abs(cleaned);
  if (abs === 0) return '0';
  if (abs >= 1e9 || abs < 1e-6) {
    return cleaned.toExponential(4).replace(/\.?0+(?=e)/, '');
  }
  // Six decimals would leave one or two digits of a value this small.
  if (abs < 1e-3) return String(Number(cleaned.toPrecision(5)));
  const factor = 10 ** maxDecimals;
  const rounded = Math.round((cleaned + Number.EPSILON * Math.sign(cleaned)) * factor) / factor;
  if (rounded === 0) return '0';
  const fixed = rounded.toFixed(maxDecimals);
  return fixed.replace(/\.?0+$/, '');
}

function formatAxisLabel(value: number): string {
  const cleaned = cleanZero(value);
  const abs = Math.abs(cleaned);
  if (abs === 0) return '0';
  if (abs >= 1e5 || abs < 1e-3) {
    return cleaned.toExponential(1).replace(/\.?0+(?=e)/, '');
  }
  return Number(cleaned.toPrecision(4)).toString();
}

function wrapNegative(value: number): string {
  const formatted = formatNumberPlain(value);
  return value < 0 ? `(${formatted})` : formatted;
}

// With integer coefficients the discriminant is exact: b² and 4ac can pass 2^53 (MAX_COEFFICIENT is 1e9),
// where doubles round away the difference. Example: a = 1e9, b = 999999998, c = 249999999 has Δ = 4.
function exactIntegerDiscriminant(
  a: number,
  b: number,
  c: number,
): { bSquared: bigint; fourAC: bigint; disc: bigint } | null {
  if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b) || !Number.isSafeInteger(c)) return null;
  const bSquared = BigInt(b) * BigInt(b);
  const fourAC = 4n * BigInt(a) * BigInt(c);
  return { bSquared, fourAC, disc: bSquared - fourAC };
}

function wrapBigNegative(value: bigint): string {
  return value < 0n ? `(${value})` : `${value}`;
}

function formatLinearShift(variable: string, value: number): string {
  if (value === 0) return variable;
  const absText = formatNumberPlain(Math.abs(value));
  return value > 0 ? `${variable} - ${absText}` : `${variable} + ${absText}`;
}

function formatSignedConstant(value: number): string {
  const absText = formatNumberPlain(Math.abs(value));
  return value >= 0 ? `+ ${absText}` : `- ${absText}`;
}

export function formatEquation(a: number, b: number, c: number): string {
  const terms: string[] = [];

  if (a !== 0) {
    if (a === 1) terms.push('x²');
    else if (a === -1) terms.push('-x²');
    else terms.push(`${formatNumberPlain(a)}x²`);
  }

  if (b !== 0) {
    const absB = Math.abs(b);
    const mag = absB === 1 ? 'x' : `${formatNumberPlain(absB)}x`;
    if (terms.length === 0) {
      terms.push(b < 0 ? `-${mag}` : mag);
    } else {
      terms.push(b < 0 ? `- ${mag}` : `+ ${mag}`);
    }
  }

  if (c !== 0 || terms.length === 0) {
    const absC = formatNumberPlain(Math.abs(c));
    if (terms.length === 0) {
      terms.push(c < 0 ? `-${absC}` : absC);
    } else {
      terms.push(c < 0 ? `- ${absC}` : `+ ${absC}`);
    }
  }

  return `${terms.join(' ')} = 0`;
}

export function formatVertexForm(a: number, h: number, k: number): string {
  const aPrefix = a === 1 ? '' : a === -1 ? '-' : formatNumberPlain(a);
  const squarePart = h === 0 ? `${aPrefix}x²` : `${aPrefix}(${formatLinearShift('x', h)})²`;
  if (k === 0) return squarePart;
  return `${squarePart} ${formatSignedConstant(k)}`;
}

export function formatFactoredForm(a: number, roots: readonly number[]): string | null {
  if (roots.length === 0) return null;
  const aPrefix = a === 1 ? '' : a === -1 ? '-' : formatNumberPlain(a);
  if (roots.length === 1) {
    const r = roots[0];
    if (r === 0) return `${aPrefix}x² = 0`;
    return `${aPrefix}(${formatLinearShift('x', r)})² = 0`;
  }
  const [r1, r2] = roots;
  const f1 = r1 === 0 ? 'x' : `(${formatLinearShift('x', r1)})`;
  const f2 = r2 === 0 ? 'x' : `(${formatLinearShift('x', r2)})`;
  return `${aPrefix}${f1}${f2} = 0`;
}

export function formatComplex(real: number, imagAbs: number, sign: '+' | '-'): string {
  const imagText = imagAbs === 1 ? 'i' : `${formatNumberPlain(imagAbs)}i`;
  if (real === 0) {
    return sign === '+' ? imagText : `-${imagText}`;
  }
  return `${formatNumberPlain(real)} ${sign} ${imagText}`;
}

function formatXFactorSquare(halfB: number): string {
  if (halfB === 0) return 'x²';
  const absText = formatNumberPlain(Math.abs(halfB));
  return halfB > 0 ? `(x + ${absText})²` : `(x - ${absText})²`;
}

function formatXShiftFromHalfB(halfB: number): string {
  if (halfB === 0) return 'x';
  const absText = formatNumberPlain(Math.abs(halfB));
  return halfB > 0 ? `x + ${absText}` : `x - ${absText}`;
}

export function solveQuadratic(aRaw: number, bRaw: number, cRaw: number): SolveResult {
  if (!Number.isFinite(aRaw) || !Number.isFinite(bRaw) || !Number.isFinite(cRaw)) {
    return { ok: false, error: 'invalid-number' };
  }
  if (
    Math.abs(aRaw) > MAX_COEFFICIENT ||
    Math.abs(bRaw) > MAX_COEFFICIENT ||
    Math.abs(cRaw) > MAX_COEFFICIENT
  ) {
    return { ok: false, error: 'out-of-bounds' };
  }
  if ([aRaw, bRaw, cRaw].some((v) => v !== 0 && Math.abs(v) < MIN_NONZERO_COEFFICIENT)) {
    return { ok: false, error: 'too-small' };
  }

  const a = cleanZero(aRaw);
  const b = cleanZero(bRaw);
  const c = cleanZero(cRaw);
  const equation = formatEquation(a, b, c);

  // Degenerate cases when a = 0
  if (a === 0) {
    if (b === 0) {
      if (c === 0) {
        return {
          ok: true,
          data: {
            a,
            b,
            c,
            kind: 'infinite',
            equation,
            discriminant: null,
            discriminantSubstitution: null,
            discriminantCalculation: null,
            realRoots: [],
            complexRoot: null,
            root1Text: '',
            root2Text: '',
            rootsInlineText: '',
            vertex: null,
            vertexForm: null,
            factoredForm: null,
            axisOfSymmetry: null,
            yIntercept: 0,
            concavity: null,
            vietaSum: null,
            vietaProduct: null,
            quadraticSteps: null,
            completingSquareSteps: null,
            linearSteps: null,
          },
        };
      }
      return {
        ok: true,
        data: {
          a,
          b,
          c,
          kind: 'no-solution',
          equation,
          discriminant: null,
          discriminantSubstitution: null,
          discriminantCalculation: null,
          realRoots: [],
          complexRoot: null,
          root1Text: '',
          root2Text: '',
          rootsInlineText: '',
          vertex: null,
          vertexForm: null,
          factoredForm: null,
          axisOfSymmetry: null,
          yIntercept: c,
          concavity: null,
          vietaSum: null,
          vietaProduct: null,
          quadraticSteps: null,
          completingSquareSteps: null,
          linearSteps: null,
        },
      };
    }

    const root = cleanZero(-c / b);
    const rootText = formatNumberPlain(root);
    return {
      ok: true,
      data: {
        a,
        b,
        c,
        kind: 'linear',
        equation,
        discriminant: null,
        discriminantSubstitution: null,
        discriminantCalculation: null,
        realRoots: [root],
        complexRoot: null,
        root1Text: rootText,
        root2Text: '',
        rootsInlineText: `x = ${rootText}`,
        vertex: null,
        vertexForm: null,
        factoredForm: null,
        axisOfSymmetry: null,
        yIntercept: c,
        concavity: null,
        vietaSum: null,
        vietaProduct: null,
        quadraticSteps: null,
        completingSquareSteps: null,
        linearSteps: {
          isolate: `${formatNumberPlain(b)}x = ${formatNumberPlain(cleanZero(-c))}`,
          result: `x = ${formatNumberPlain(cleanZero(-c))} / ${wrapNegative(b)} = ${rootText}`,
        },
      },
    };
  }

  // Standard quadratic case (a !== 0)
  const exact = exactIntegerDiscriminant(a, b, c);
  const bSquared = cleanZero(b * b);
  const fourAC = cleanZero(4 * a * c);
  const rawDiscriminant = exact ? Number(exact.disc) : bSquared - fourAC;
  const scale = Math.max(bSquared, Math.abs(fourAC));
  const discTolerance = 64 * Number.EPSILON * scale;
  const isZeroDisc = exact ? exact.disc === 0n : Math.abs(rawDiscriminant) <= discTolerance;
  const discriminant = isZeroDisc ? 0 : cleanZero(rawDiscriminant);

  const discSub = `${wrapNegative(b)}² - 4 × ${wrapNegative(a)} × ${wrapNegative(c)}`;
  const discCalc = exact
    ? `${exact.bSquared} - ${wrapBigNegative(exact.fourAC)} = ${exact.disc}`
    : `${formatNumberPlain(bSquared)} - ${wrapNegative(fourAC)} = ${formatNumberPlain(discriminant)}`;

  const h = cleanZero(-b / (2 * a));
  const k = cleanZero(discriminant === 0 ? 0 : -discriminant / (4 * a));
  const vertexForm = formatVertexForm(a, h, k);
  const concavity: Concavity = a > 0 ? 'up' : 'down';
  const vietaSum = cleanZero(-b / a);
  const vietaProduct = cleanZero(c / a);

  // Completing the square common quantities: x² + (b/a)x = -c/a
  const bOverA = cleanZero(b / a);
  const negCOverA = cleanZero(-c / a);
  const halfBOverA = cleanZero(b / (2 * a));
  const squareAdd = cleanZero(halfBOverA * halfBOverA);
  // Δ / 4a² rather than -c/a + (b/2a)², which cancels to noise when the two roots are close.
  const rhsAfterAdd = cleanZero(discriminant / (4 * a * a));

  const lhsMonic =
    bOverA === 0
      ? 'x²'
      : `x² ${bOverA > 0 ? '+' : '-'} ${Math.abs(bOverA) === 1 ? '' : formatNumberPlain(Math.abs(bOverA))}x`;
  const ctsIsolate = `${lhsMonic} = ${formatNumberPlain(negCOverA)}`;
  const ctsAdd =
    squareAdd === 0
      ? `${lhsMonic} = ${formatNumberPlain(negCOverA)}`
      : `${lhsMonic} + ${formatNumberPlain(squareAdd)} = ${formatNumberPlain(negCOverA)} + ${formatNumberPlain(squareAdd)}`;
  const ctsFactored = `${formatXFactorSquare(halfBOverA)} = ${formatNumberPlain(rhsAfterAdd)}`;

  const denomText = wrapNegative(cleanZero(2 * a));
  const negBText = formatNumberPlain(cleanZero(-b));
  const formulaSub = `x = (${negBText} ± √${wrapNegative(discriminant)}) / (2 × ${wrapNegative(a)})`;

  if (discriminant > 0) {
    const sqrtD = Math.sqrt(discriminant);
    // Numerically stable Citardauq / sign-avoiding cancellation formula
    const signB = b >= 0 ? 1 : -1;
    const q = -0.5 * (b + signB * sqrtD);
    let r1: number;
    let r2: number;
    if (q === 0) {
      r1 = 0;
      r2 = 0;
    } else {
      r1 = cleanZero(q / a);
      r2 = cleanZero(c / q);
    }
    if (r2 > r1) {
      const tmp = r1;
      r1 = r2;
      r2 = tmp;
    }

    const r1Text = formatNumberPlain(r1);
    const r2Text = formatNumberPlain(r2);
    const sqrtDText = formatNumberPlain(sqrtD);
    const rhsSqrtText = formatNumberPlain(Math.sqrt(Math.max(0, rhsAfterAdd)));
    const rootsInline = `x₁ = ${r1Text}, x₂ = ${r2Text}`;

    return {
      ok: true,
      data: {
        a,
        b,
        c,
        kind: 'two-real',
        equation,
        discriminant,
        discriminantSubstitution: discSub,
        discriminantCalculation: discCalc,
        realRoots: [r1, r2],
        complexRoot: null,
        root1Text: r1Text,
        root2Text: r2Text,
        rootsInlineText: rootsInline,
        vertex: { h, k },
        vertexForm,
        factoredForm: formatFactoredForm(a, [r1, r2]),
        axisOfSymmetry: h,
        yIntercept: c,
        concavity,
        vietaSum,
        vietaProduct,
        quadraticSteps: {
          substitution: formulaSub,
          simplified: `x = (${negBText} ± ${sqrtDText}) / ${denomText}`,
          result: rootsInline,
        },
        completingSquareSteps: {
          isolateAndDivide: ctsIsolate,
          addSquareTerm: ctsAdd,
          factoredSquare: ctsFactored,
          takeRoot: `${formatXShiftFromHalfB(halfBOverA)} = ±${rhsSqrtText}`,
          solved: rootsInline,
        },
        linearSteps: null,
      },
    };
  }

  if (discriminant === 0) {
    const r = h;
    const rText = formatNumberPlain(r);
    const rootsInline = `x = ${rText}`;
    return {
      ok: true,
      data: {
        a,
        b,
        c,
        kind: 'double-real',
        equation,
        discriminant: 0,
        discriminantSubstitution: discSub,
        discriminantCalculation: discCalc,
        realRoots: [r],
        complexRoot: null,
        root1Text: rText,
        root2Text: rText,
        rootsInlineText: rootsInline,
        vertex: { h, k: 0 },
        vertexForm,
        factoredForm: formatFactoredForm(a, [r]),
        axisOfSymmetry: h,
        yIntercept: c,
        concavity,
        vietaSum,
        vietaProduct,
        quadraticSteps: {
          substitution: formulaSub,
          simplified: `x = ${negBText} / ${denomText}`,
          result: rootsInline,
        },
        completingSquareSteps: {
          isolateAndDivide: ctsIsolate,
          addSquareTerm: ctsAdd,
          factoredSquare: ctsFactored,
          takeRoot: `${formatXShiftFromHalfB(halfBOverA)} = 0`,
          solved: rootsInline,
        },
        linearSteps: null,
      },
    };
  }

  // Complex conjugate roots (discriminant < 0)
  const sqrtAbsD = Math.sqrt(Math.abs(discriminant));
  const realPart = h;
  const imagPart = cleanZero(Math.abs(sqrtAbsD / (2 * a)));
  const r1Text = formatComplex(realPart, imagPart, '+');
  const r2Text = formatComplex(realPart, imagPart, '-');
  const imagSqrtText = sqrtAbsD === 1 ? 'i' : `${formatNumberPlain(sqrtAbsD)}i`;
  const rhsImagText =
    Math.abs(imagPart) === 1 ? 'i' : `${formatNumberPlain(imagPart)}i`;
  const rootsInline = `x₁ = ${r1Text}, x₂ = ${r2Text}`;

  return {
    ok: true,
    data: {
      a,
      b,
      c,
      kind: 'complex',
      equation,
      discriminant,
      discriminantSubstitution: discSub,
      discriminantCalculation: discCalc,
      realRoots: [],
      complexRoot: { real: realPart, imag: imagPart },
      root1Text: r1Text,
      root2Text: r2Text,
      rootsInlineText: rootsInline,
      vertex: { h, k },
      vertexForm,
      factoredForm: null,
      axisOfSymmetry: h,
      yIntercept: c,
      concavity,
      vietaSum,
      vietaProduct,
      quadraticSteps: {
        substitution: formulaSub,
        simplified: `x = (${negBText} ± ${imagSqrtText}) / ${denomText}`,
        result: rootsInline,
      },
      completingSquareSteps: {
        isolateAndDivide: ctsIsolate,
        addSquareTerm: ctsAdd,
        factoredSquare: ctsFactored,
        takeRoot: `${formatXShiftFromHalfB(halfBOverA)} = ±${rhsImagText}`,
        solved: rootsInline,
      },
      linearSteps: null,
    },
  };
}

function niceStep(range: number, targetTicks: number): number {
  const safeRange = range > 0 ? range : 10;
  const rough = safeRange / Math.max(2, targetTicks);
  const exponent = Math.floor(Math.log10(rough));
  const fraction = rough / 10 ** exponent;
  let niceFraction = 10;
  if (fraction <= 1) niceFraction = 1;
  else if (fraction <= 2) niceFraction = 2;
  else if (fraction <= 5) niceFraction = 5;
  return niceFraction * 10 ** exponent;
}

function generateTicks(min: number, max: number, targetTicks: number): number[] {
  const step = niceStep(max - min, targetTicks);
  const start = Math.ceil(min / step) * step;
  const ticks: number[] = [];
  for (let v = start; v <= max + step * 1e-6; v += step) {
    const cleaned = Math.abs(v) < step * 1e-9 ? 0 : cleanZero(Number(v.toPrecision(10)));
    ticks.push(cleaned);
    if (ticks.length > 20) break;
  }
  return ticks;
}

export function evaluateFunction(a: number, b: number, c: number, x: number): number {
  return a * x * x + b * x + c;
}

export function computeParabolaPlot(
  solution: QuadraticSolution,
  width = 420,
  height = 280,
): ParabolaPlot {
  const plotLeft = 44;
  const plotRight = width - 20;
  const plotTop = 20;
  const plotBottom = height - 32;
  const plotWidth = plotRight - plotLeft;
  const plotHeight = plotBottom - plotTop;

  const { a, b, c, vertex, realRoots } = solution;

  let xMin: number;
  let xMax: number;
  let yMin: number;
  let yMax: number;

  if (a !== 0 && vertex) {
    const keyXs = [vertex.h, 0, ...realRoots];
    const minXKey = Math.min(...keyXs);
    const maxXKey = Math.max(...keyXs);
    const xSpanRaw = maxXKey - minXKey;
    const xHalfPad = Math.max(2, xSpanRaw * 0.45);
    let xLow = minXKey - xHalfPad;
    let xHigh = maxXKey + xHalfPad;

    // Ensure symmetry feel when there are real roots or vertex is near origin
    if (xHigh - xLow < 6) {
      const center = (xLow + xHigh) / 2;
      xLow = center - 3;
      xHigh = center + 3;
    }

    // Also make sure curve spans comfortably around vertex
    const distFromVertex = Math.max(Math.abs(vertex.h - xLow), Math.abs(xHigh - vertex.h));
    if (distFromVertex < 2.5) {
      xLow = vertex.h - 3;
      xHigh = vertex.h + 3;
    }

    xMin = xLow;
    xMax = xHigh;

    const samples = 100;
    let minY = Math.min(vertex.k, 0);
    let maxY = Math.max(vertex.k, 0);
    if (0 >= xMin && 0 <= xMax) {
      minY = Math.min(minY, c);
      maxY = Math.max(maxY, c);
    }

    for (let i = 0; i <= samples; i++) {
      const x = xMin + ((xMax - xMin) * i) / samples;
      const y = evaluateFunction(a, b, c, x);
      if (Number.isFinite(y)) {
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
      }
    }

    const ySpan = Math.max(2, maxY - minY);
    yMin = minY - ySpan * 0.14;
    yMax = maxY + ySpan * 0.14;
  } else if (b !== 0) {
    const xInt = realRoots[0] ?? 0;
    const keyXs = [0, xInt];
    const minXKey = Math.min(...keyXs);
    const maxXKey = Math.max(...keyXs);
    const padX = Math.max(3, (maxXKey - minXKey) * 0.5);
    xMin = minXKey - padX;
    xMax = maxXKey + padX;

    const y1 = evaluateFunction(0, b, c, xMin);
    const y2 = evaluateFunction(0, b, c, xMax);
    const minY = Math.min(0, c, y1, y2);
    const maxY = Math.max(0, c, y1, y2);
    const padY = Math.max(2, (maxY - minY) * 0.15);
    yMin = minY - padY;
    yMax = maxY + padY;
  } else {
    xMin = -5;
    xMax = 5;
    const minY = Math.min(-4, c - 2);
    const maxY = Math.max(4, c + 2);
    yMin = minY;
    yMax = maxY;
  }

  const toSvgX = (mathX: number): number =>
    plotLeft + ((mathX - xMin) / (xMax - xMin)) * plotWidth;
  const toSvgY = (mathY: number): number =>
    plotBottom - ((mathY - yMin) / (yMax - yMin)) * plotHeight;

  const xTicks: PlotTick[] = generateTicks(xMin, xMax, 6).map((v) => ({
    value: v,
    pos: toSvgX(v),
    label: formatAxisLabel(v),
  }));

  const yTicks: PlotTick[] = generateTicks(yMin, yMax, 5).map((v) => ({
    value: v,
    pos: toSvgY(v),
    label: formatAxisLabel(v),
  }));

  const xAxisY = yMin <= 0 && yMax >= 0 ? toSvgY(0) : null;
  const yAxisX = xMin <= 0 && xMax >= 0 ? toSvgX(0) : null;

  const curveSegments: string[] = [];
  const curveSteps = a === 0 ? 2 : 120;
  for (let i = 0; i <= curveSteps; i++) {
    const mx = xMin + ((xMax - xMin) * i) / curveSteps;
    const my = evaluateFunction(a, b, c, mx);
    if (!Number.isFinite(my)) continue;
    const sx = toSvgX(mx);
    const sy = Math.max(plotTop - 2, Math.min(plotBottom + 2, toSvgY(my)));
    curveSegments.push(`${i === 0 ? 'M' : 'L'} ${sx.toFixed(2)} ${sy.toFixed(2)}`);
  }

  const isInBounds = (mx: number, my: number): boolean =>
    mx >= xMin && mx <= xMax && my >= yMin && my <= yMax;

  const vertexPoint: PlotPoint | null =
    vertex && isInBounds(vertex.h, vertex.k)
      ? {
          x: toSvgX(vertex.h),
          y: toSvgY(vertex.k),
          mathX: vertex.h,
          mathY: vertex.k,
          label: `V(${formatAxisLabel(vertex.h)}, ${formatAxisLabel(vertex.k)})`,
        }
      : null;

  const yInterceptPoint: PlotPoint | null =
    solution.yIntercept !== null && isInBounds(0, solution.yIntercept)
      ? {
          x: toSvgX(0),
          y: toSvgY(solution.yIntercept),
          mathX: 0,
          mathY: solution.yIntercept,
          label: `(0, ${formatAxisLabel(solution.yIntercept)})`,
        }
      : null;

  const rootPoints: PlotPoint[] = realRoots
    .filter((r) => isInBounds(r, 0))
    .map((r, index) => ({
      x: toSvgX(r),
      y: toSvgY(0),
      mathX: r,
      mathY: 0,
      label: realRoots.length === 2 ? `x${index === 0 ? '₁' : '₂'}=${formatAxisLabel(r)}` : `x=${formatAxisLabel(r)}`,
    }));

  const axisOfSymmetryX =
    vertex && vertex.h >= xMin && vertex.h <= xMax ? toSvgX(vertex.h) : null;

  return {
    width,
    height,
    plotLeft,
    plotRight,
    plotTop,
    plotBottom,
    xMin,
    xMax,
    yMin,
    yMax,
    xTicks,
    yTicks,
    xAxisY,
    yAxisX,
    curvePath: curveSegments.join(' '),
    axisOfSymmetryX,
    vertexPoint,
    yInterceptPoint,
    rootPoints,
  };
}
