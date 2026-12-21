export type Rational = {
  n: bigint;
  d: bigint;
};

export type PointR = {
  x: Rational;
  y: Rational;
};

export type PointN = {
  x: number;
  y: number;
};

export type InputErrorCode =
  | 'empty'
  | 'invalid_number'
  | 'out_of_bounds'
  | 'too_many_decimals'
  | 'division_by_zero'
  | 'invalid_ratio';

export type ParseResult =
  | { ok: true; value: Rational }
  | { ok: false; error: InputErrorCode };

export type PresetId =
  | 'radical-demo'
  | 'classic-345'
  | 'negative-slope'
  | 'horizontal'
  | 'vertical'
  | 'origin-diagonal';

export type PresetDefinition = {
  id: PresetId;
  ax: string;
  ay: string;
  bx: string;
  by: string;
  px?: string;
  py?: string;
};

export type SlopeKind = 'oblique' | 'horizontal' | 'vertical' | 'undefined';

export type SectionKind =
  | 'internal'
  | 'midpoint'
  | 'atA'
  | 'atB'
  | 'externalA'
  | 'externalB';

export type RadicalForm = {
  coeff: bigint;
  radicand: bigint;
  denom: bigint;
  text: string;
  rawText: string;
  isExact: boolean;
  isRational: boolean;
};

export type StandardLineForm = {
  a: bigint;
  b: bigint;
  c: bigint;
  equation: string;
};

export type InterceptInfo =
  | { kind: 'point'; value: Rational; num: number; label: string }
  | { kind: 'none' }
  | { kind: 'all' };

export type PerpendicularBisector = {
  kind: SlopeKind;
  slope: Rational | null;
  slopeNum: number | null;
  slopeText: string;
  yIntercept: Rational | null;
  yInterceptNum: number | null;
  slopeInterceptEq: string;
  standardForm: StandardLineForm;
};

export type TestPointResult = {
  point: PointR;
  pointNum: PointN;
  isCollinear: boolean;
  side: 'on' | 'left' | 'right';
  distanceToLine: number;
  distanceToLineRadical: RadicalForm | null;
  distanceToSegment: number;
  nearestOnLine: PointR;
  nearestOnLineNum: PointN;
  projectionT: Rational;
  projectionTNum: number;
  projectionOnSegment: boolean;
};

export type SegmentAnalysis = {
  a: PointR;
  b: PointR;
  aNum: PointN;
  bNum: PointN;
  dx: Rational;
  dy: Rational;
  dxNum: number;
  dyNum: number;
  isCoincident: boolean;
  slopeKind: SlopeKind;
  slope: Rational | null;
  slopeNum: number | null;
  slopeText: string;
  inclinationDeg: number | null;
  inclinationRad: number | null;
  pitchDeg: number | null;
  distanceSquared: Rational;
  distance: number;
  distanceRadical: RadicalForm;
  manhattan: Rational;
  manhattanNum: number;
  chebyshev: Rational;
  chebyshevNum: number;
  midpoint: PointR;
  midpointNum: PointN;
  sectionK: Rational;
  sectionKNum: number;
  sectionPoint: PointR;
  sectionPointNum: PointN;
  sectionKind: SectionKind;
  sectionRatioText: string;
  slopeInterceptEq: string | null;
  pointSlopeEq: string | null;
  standardForm: StandardLineForm | null;
  xIntercept: InterceptInfo;
  yIntercept: InterceptInfo;
  perpBisector: PerpendicularBisector | null;
  testPoint: TestPointResult | null;
};

export type Viewport = {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  step: number;
};

export const BOUNDS = {
  maxAbs: 1_000_000,
  maxDecimals: 6,
  minK: -1,
  maxK: 2,
  radicalFactorLimit: 1_000_000_000_000n, // 10^12 cap for instant trial factoring
} as const;

export const PRESET_ORDER: readonly PresetId[] = [
  'radical-demo',
  'classic-345',
  'negative-slope',
  'horizontal',
  'vertical',
  'origin-diagonal',
];

export const PRESETS: Record<PresetId, PresetDefinition> = {
  'radical-demo': {
    id: 'radical-demo',
    ax: '1',
    ay: '2',
    bx: '5',
    by: '4',
    px: '3',
    py: '8',
  },
  'classic-345': {
    id: 'classic-345',
    ax: '0',
    ay: '0',
    bx: '3',
    by: '4',
    px: '3',
    py: '0',
  },
  'negative-slope': {
    id: 'negative-slope',
    ax: '-2',
    ay: '5',
    bx: '4',
    by: '-3',
    px: '2',
    py: '2',
  },
  horizontal: {
    id: 'horizontal',
    ax: '-3',
    ay: '2',
    bx: '5',
    by: '2',
    px: '1',
    py: '5',
  },
  vertical: {
    id: 'vertical',
    ax: '3',
    ay: '-2',
    bx: '3',
    by: '4',
    px: '-1',
    py: '1',
  },
  'origin-diagonal': {
    id: 'origin-diagonal',
    ax: '-3',
    ay: '-3',
    bx: '3',
    by: '3',
    px: '0',
    py: '3',
  },
};

const ZERO: Rational = { n: 0n, d: 1n };
const ONE: Rational = { n: 1n, d: 1n };
const TWO: Rational = { n: 2n, d: 1n };

export function absBig(v: bigint): bigint {
  return v < 0n ? -v : v;
}

export function gcdBig(a: bigint, b: bigint): bigint {
  let x = absBig(a);
  let y = absBig(b);
  while (y !== 0n) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x === 0n ? 1n : x;
}

export function lcmBig(a: bigint, b: bigint): bigint {
  if (a === 0n || b === 0n) return 1n;
  return (absBig(a) / gcdBig(a, b)) * absBig(b);
}

export function makeRational(n: bigint, d: bigint = 1n): Rational {
  if (d === 0n) {
    throw new Error('Division by zero in rational arithmetic');
  }
  if (n === 0n) return { n: 0n, d: 1n };
  const sign = d < 0n ? -1n : 1n;
  const nn = n * sign;
  const dd = d * sign;
  const g = gcdBig(nn, dd);
  return { n: nn / g, d: dd / g };
}

export function rAdd(a: Rational, b: Rational): Rational {
  return makeRational(a.n * b.d + b.n * a.d, a.d * b.d);
}

export function rSub(a: Rational, b: Rational): Rational {
  return makeRational(a.n * b.d - b.n * a.d, a.d * b.d);
}

export function rMul(a: Rational, b: Rational): Rational {
  return makeRational(a.n * b.n, a.d * b.d);
}

export function rDiv(a: Rational, b: Rational): Rational {
  if (b.n === 0n) throw new Error('Division by zero');
  return makeRational(a.n * b.d, a.d * b.n);
}

export function rNeg(a: Rational): Rational {
  return { n: -a.n, d: a.d };
}

export function rAbs(a: Rational): Rational {
  return { n: absBig(a.n), d: a.d };
}

export function rCmp(a: Rational, b: Rational): number {
  const lhs = a.n * b.d;
  const rhs = b.n * a.d;
  return lhs < rhs ? -1 : lhs > rhs ? 1 : 0;
}

export function rToNumber(r: Rational): number {
  if (r.n === 0n) return 0;
  // Scale numerator/denominator if very large to avoid Infinity when dividing BigInts converted to Number
  const nNum = Number(r.n);
  const dNum = Number(r.d);
  if (Number.isFinite(nNum) && Number.isFinite(dNum) && dNum !== 0) {
    return nNum / dNum;
  }
  const scaled = (r.n * 1_000_000_000n) / r.d;
  return Number(scaled) / 1e9;
}

export function rIsZero(r: Rational): boolean {
  return r.n === 0n;
}

export function rIsInteger(r: Rational): boolean {
  return r.d === 1n;
}

export function formatRational(r: Rational): string {
  if (r.n === 0n) return '0';
  const sign = r.n < 0n ? '−' : '';
  const absN = absBig(r.n);
  if (r.d === 1n) return `${sign}${absN.toString()}`;
  return `${sign}${absN.toString()}/${r.d.toString()}`;
}

export function formatRationalAscii(r: Rational): string {
  if (r.n === 0n) return '0';
  const sign = r.n < 0n ? '-' : '';
  const absN = absBig(r.n);
  if (r.d === 1n) return `${sign}${absN.toString()}`;
  return `${sign}${absN.toString()}/${r.d.toString()}`;
}

export function formatPointExact(p: PointR): string {
  return `(${formatRational(p.x)}, ${formatRational(p.y)})`;
}

export function formatPlainDecimal(value: number, maxDecimals = 4): string {
  if (!Number.isFinite(value)) return '—';
  const clean = Math.abs(value) < 1e-12 ? 0 : value;
  const fixed = clean.toFixed(maxDecimals);
  return fixed.replace(/\.?0+$/, '') || '0';
}

function parseSingleDecimalOrInt(raw: string): ParseResult {
  const match = raw.match(/^([+-]?)(\d+)(?:\.(\d+))?$/);
  if (!match) return { ok: false, error: 'invalid_number' };
  const sign = match[1] === '-' ? -1n : 1n;
  const intPart = match[2];
  const fracPart = match[3] ?? '';
  if (fracPart.length > BOUNDS.maxDecimals) {
    return { ok: false, error: 'too_many_decimals' };
  }
  const scale = 10n ** BigInt(fracPart.length);
  const numerator = sign * BigInt(intPart + fracPart);
  const r = makeRational(numerator, scale);
  const num = rToNumber(r);
  if (!Number.isFinite(num) || Math.abs(num) > BOUNDS.maxAbs) {
    return { ok: false, error: 'out_of_bounds' };
  }
  return { ok: true, value: r };
}

export function parseRational(rawInput: string): ParseResult {
  const cleaned = rawInput
    .trim()
    .replace(/\u2212/g, '-')
    .replace(/,/g, '');
  if (!cleaned) return { ok: false, error: 'empty' };

  const slashIdx = cleaned.indexOf('/');
  if (slashIdx !== -1) {
    if (cleaned.indexOf('/', slashIdx + 1) !== -1) {
      return { ok: false, error: 'invalid_number' };
    }
    const leftRaw = cleaned.slice(0, slashIdx).trim();
    const rightRaw = cleaned.slice(slashIdx + 1).trim();
    if (!leftRaw || !rightRaw) return { ok: false, error: 'invalid_number' };
    const left = parseSingleDecimalOrInt(leftRaw);
    if (!left.ok) return left;
    const right = parseSingleDecimalOrInt(rightRaw);
    if (!right.ok) return right;
    if (rIsZero(right.value)) return { ok: false, error: 'division_by_zero' };
    const r = rDiv(left.value, right.value);
    const num = rToNumber(r);
    if (!Number.isFinite(num) || Math.abs(num) > BOUNDS.maxAbs) {
      return { ok: false, error: 'out_of_bounds' };
    }
    return { ok: true, value: r };
  }

  return parseSingleDecimalOrInt(cleaned);
}

export function parseSectionK(rawInput: string): ParseResult {
  const parsed = parseRational(rawInput);
  if (!parsed.ok) return parsed;
  const num = rToNumber(parsed.value);
  if (num < BOUNDS.minK || num > BOUNDS.maxK) {
    return { ok: false, error: 'invalid_ratio' };
  }
  return parsed;
}

function extractSquareFactor(n: bigint): { outside: bigint; inside: bigint; exact: boolean } {
  if (n <= 1n) return { outside: n, inside: 1n, exact: true };
  if (n > BOUNDS.radicalFactorLimit) {
    return { outside: 1n, inside: n, exact: false };
  }
  let outside = 1n;
  let inside = n;

  while (inside % 4n === 0n) {
    outside *= 2n;
    inside /= 4n;
  }

  let f = 3n;
  while (f * f <= inside) {
    const sq = f * f;
    while (inside % sq === 0n) {
      outside *= f;
      inside /= sq;
    }
    f += 2n;
  }

  return { outside, inside, exact: true };
}

export function simplifyRadicalFromSquared(distSq: Rational): RadicalForm {
  if (distSq.n <= 0n) {
    return {
      coeff: 0n,
      radicand: 1n,
      denom: 1n,
      text: '0',
      rawText: '0',
      isExact: true,
      isRational: true,
    };
  }

  const reduced = makeRational(distSq.n, distSq.d);
  const rawText =
    reduced.d === 1n
      ? `√${reduced.n.toString()}`
      : `√(${reduced.n.toString()}/${reduced.d.toString()})`;

  // sqrt(p / q) = sqrt(p * q) / q
  const product = reduced.n * reduced.d;
  const factored = extractSquareFactor(product);
  const g = gcdBig(factored.outside, reduced.d);
  const coeff = factored.outside / g;
  const denom = reduced.d / g;
  const radicand = factored.inside;

  if (radicand === 1n) {
    const text = denom === 1n ? coeff.toString() : `${coeff.toString()}/${denom.toString()}`;
    return {
      coeff,
      radicand: 1n,
      denom,
      text,
      rawText,
      isExact: factored.exact,
      isRational: true,
    };
  }

  const radPart = coeff === 1n ? `√${radicand.toString()}` : `${coeff.toString()}√${radicand.toString()}`;
  const text = denom === 1n ? radPart : `${radPart}/${denom.toString()}`;

  return {
    coeff,
    radicand,
    denom,
    text,
    rawText,
    isExact: factored.exact,
    isRational: false,
  };
}

function formatCoeff(c: bigint, variable: string, isFirst: boolean): string {
  if (c === 0n) return '';
  const absC = absBig(c);
  const sign = c < 0n ? (isFirst ? '−' : ' − ') : isFirst ? '' : ' + ';
  const mag = absC === 1n ? '' : absC.toString();
  return `${sign}${mag}${variable}`;
}

export function formatStandardEquation(a: bigint, b: bigint, c: bigint): string {
  const parts: string[] = [];
  if (a !== 0n) parts.push(formatCoeff(a, 'x', true));
  if (b !== 0n) parts.push(formatCoeff(b, 'y', parts.length === 0));
  const rhs = c < 0n ? `−${absBig(c).toString()}` : c.toString();
  return `${parts.join('')} = ${rhs}`;
}

export function buildStandardForm(dx: Rational, dy: Rational, p: PointR): StandardLineForm {
  // Line through p with direction (dx, dy):
  // dy * (x - p.x) - dx * (y - p.y) = 0
  // => dy * x + (-dx) * y = dy * p.x - dx * p.y
  const aR = dy;
  const bR = rNeg(dx);
  const cR = rSub(rMul(dy, p.x), rMul(dx, p.y));

  const commonDen = lcmBig(lcmBig(aR.d, bR.d), cR.d);
  let a = (aR.n * commonDen) / aR.d;
  let b = (bR.n * commonDen) / bR.d;
  let c = (cR.n * commonDen) / cR.d;

  const g = gcdBig(gcdBig(a, b), c);
  a /= g;
  b /= g;
  c /= g;

  if (a < 0n || (a === 0n && b < 0n)) {
    a = -a;
    b = -b;
    c = -c;
  }

  return {
    a,
    b,
    c,
    equation: formatStandardEquation(a, b, c),
  };
}

export function formatSlopeIntercept(slope: Rational, yIntercept: Rational): string {
  if (rIsZero(slope)) {
    return `y = ${formatRational(yIntercept)}`;
  }

  let mPart: string;
  if (slope.n === 1n && slope.d === 1n) {
    mPart = 'x';
  } else if (slope.n === -1n && slope.d === 1n) {
    mPart = '−x';
  } else if (slope.d === 1n) {
    mPart = `${formatRational(slope)}x`;
  } else {
    mPart = `(${formatRational(slope)})x`;
  }

  if (rIsZero(yIntercept)) {
    return `y = ${mPart}`;
  }
  const absB = formatRational(rAbs(yIntercept));
  const op = yIntercept.n < 0n ? ' − ' : ' + ';
  return `y = ${mPart}${op}${absB}`;
}

export function formatPointSlope(slope: Rational, p: PointR): string {
  const lhs = rIsZero(p.y)
    ? 'y'
    : p.y.n < 0n
      ? `y + ${formatRational(rAbs(p.y))}`
      : `y − ${formatRational(p.y)}`;

  const xTerm = rIsZero(p.x)
    ? 'x'
    : p.x.n < 0n
      ? `(x + ${formatRational(rAbs(p.x))})`
      : `(x − ${formatRational(p.x)})`;

  if (rIsZero(slope)) {
    return `${lhs} = 0`;
  }
  if (slope.n === 1n && slope.d === 1n) {
    return `${lhs} = ${rIsZero(p.x) ? 'x' : xTerm.slice(1, -1)}`;
  }
  if (slope.n === -1n && slope.d === 1n) {
    return `${lhs} = −${xTerm}`;
  }
  const mText = slope.d === 1n ? formatRational(slope) : `(${formatRational(slope)})`;
  return `${lhs} = ${mText}${xTerm}`;
}

function classifySection(k: Rational): SectionKind {
  if (rCmp(k, ZERO) === 0) return 'atA';
  if (rCmp(k, ONE) === 0) return 'atB';
  if (rCmp(k, { n: 1n, d: 2n }) === 0) return 'midpoint';
  if (rCmp(k, ZERO) < 0) return 'externalA';
  if (rCmp(k, ONE) > 0) return 'externalB';
  return 'internal';
}

function computeTestPoint(
  a: PointR,
  b: PointR,
  dx: Rational,
  dy: Rational,
  distSq: Rational,
  p: PointR,
): TestPointResult {
  const apx = rSub(p.x, a.x);
  const apy = rSub(p.y, a.y);

  // 2D cross product (B - A) × (P - A) = dx * apy - dy * apx
  const cross = rSub(rMul(dx, apy), rMul(dy, apx));
  const isCollinear = rIsZero(cross);
  const side: 'on' | 'left' | 'right' = isCollinear ? 'on' : cross.n > 0n ? 'left' : 'right';

  // Projection parameter t = ((P - A) · (B - A)) / |B - A|^2
  const dot = rAdd(rMul(apx, dx), rMul(apy, dy));
  const projectionT = rDiv(dot, distSq);
  const projectionTNum = rToNumber(projectionT);

  const hx = rAdd(a.x, rMul(projectionT, dx));
  const hy = rAdd(a.y, rMul(projectionT, dy));
  const nearestOnLine: PointR = { x: hx, y: hy };
  const nearestOnLineNum: PointN = { x: rToNumber(hx), y: rToNumber(hy) };

  const perpDistSq = rDiv(rMul(cross, cross), distSq);
  const distanceToLine = Math.sqrt(Math.max(0, rToNumber(perpDistSq)));
  const distanceToLineRadical = isCollinear
    ? simplifyRadicalFromSquared(ZERO)
    : simplifyRadicalFromSquared(perpDistSq);

  const projectionOnSegment = rCmp(projectionT, ZERO) >= 0 && rCmp(projectionT, ONE) <= 0;
  let distanceToSegment = distanceToLine;
  if (!projectionOnSegment) {
    const bpx = rSub(p.x, b.x);
    const bpy = rSub(p.y, b.y);
    const distAP = Math.sqrt(Math.max(0, rToNumber(rAdd(rMul(apx, apx), rMul(apy, apy)))));
    const distBP = Math.sqrt(Math.max(0, rToNumber(rAdd(rMul(bpx, bpx), rMul(bpy, bpy)))));
    distanceToSegment = Math.min(distAP, distBP);
  }

  return {
    point: p,
    pointNum: { x: rToNumber(p.x), y: rToNumber(p.y) },
    isCollinear,
    side,
    distanceToLine,
    distanceToLineRadical,
    distanceToSegment,
    nearestOnLine,
    nearestOnLineNum,
    projectionT,
    projectionTNum,
    projectionOnSegment,
  };
}

export function analyzeSegment(
  a: PointR,
  b: PointR,
  sectionK: Rational = { n: 1n, d: 2n },
  testPointInput: PointR | null = null,
): SegmentAnalysis {
  const dx = rSub(b.x, a.x);
  const dy = rSub(b.y, a.y);
  const dxNum = rToNumber(dx);
  const dyNum = rToNumber(dy);

  const aNum: PointN = { x: rToNumber(a.x), y: rToNumber(a.y) };
  const bNum: PointN = { x: rToNumber(b.x), y: rToNumber(b.y) };

  const distSq = rAdd(rMul(dx, dx), rMul(dy, dy));
  const distance = Math.sqrt(Math.max(0, rToNumber(distSq)));
  const distanceRadical = simplifyRadicalFromSquared(distSq);

  const manhattan = rAdd(rAbs(dx), rAbs(dy));
  const manhattanNum = rToNumber(manhattan);
  const chebyshev = rCmp(rAbs(dx), rAbs(dy)) >= 0 ? rAbs(dx) : rAbs(dy);
  const chebyshevNum = rToNumber(chebyshev);

  const midpoint: PointR = {
    x: rDiv(rAdd(a.x, b.x), TWO),
    y: rDiv(rAdd(a.y, b.y), TWO),
  };
  const midpointNum: PointN = { x: rToNumber(midpoint.x), y: rToNumber(midpoint.y) };

  const sectionPoint: PointR = {
    x: rAdd(a.x, rMul(sectionK, dx)),
    y: rAdd(a.y, rMul(sectionK, dy)),
  };
  const sectionPointNum: PointN = {
    x: rToNumber(sectionPoint.x),
    y: rToNumber(sectionPoint.y),
  };
  const oneMinusK = rSub(ONE, sectionK);
  const sectionKind = classifySection(sectionK);
  const sectionRatioText = `${formatRational(sectionK)} : ${formatRational(oneMinusK)}`;

  const isCoincident = rIsZero(dx) && rIsZero(dy);

  if (isCoincident) {
    return {
      a,
      b,
      aNum,
      bNum,
      dx,
      dy,
      dxNum,
      dyNum,
      isCoincident: true,
      slopeKind: 'undefined',
      slope: null,
      slopeNum: null,
      slopeText: '—',
      inclinationDeg: null,
      inclinationRad: null,
      pitchDeg: null,
      distanceSquared: ZERO,
      distance: 0,
      distanceRadical,
      manhattan,
      manhattanNum,
      chebyshev,
      chebyshevNum,
      midpoint,
      midpointNum,
      sectionK,
      sectionKNum: rToNumber(sectionK),
      sectionPoint,
      sectionPointNum,
      sectionKind,
      sectionRatioText,
      slopeInterceptEq: null,
      pointSlopeEq: null,
      standardForm: null,
      xIntercept: { kind: 'none' },
      yIntercept: { kind: 'none' },
      perpBisector: null,
      testPoint: null,
    };
  }

  const standardForm = buildStandardForm(dx, dy, a);

  let slopeKind: SlopeKind;
  let slope: Rational | null = null;
  let slopeNum: number | null = null;
  let slopeText: string;
  let inclinationRad: number;
  let inclinationDeg: number;
  let pitchDeg: number;
  let slopeInterceptEq: string;
  let pointSlopeEq: string;
  let xIntercept: InterceptInfo;
  let yIntercept: InterceptInfo;
  let perpBisector: PerpendicularBisector;

  if (rIsZero(dx)) {
    // Vertical line x = a.x
    slopeKind = 'vertical';
    slope = null;
    slopeNum = null;
    slopeText = '∞';
    inclinationRad = Math.PI / 2;
    inclinationDeg = 90;
    pitchDeg = 90;
    slopeInterceptEq = `x = ${formatRational(a.x)}`;
    pointSlopeEq = `x = ${formatRational(a.x)}`;
    xIntercept = {
      kind: 'point',
      value: a.x,
      num: rToNumber(a.x),
      label: `(${formatRational(a.x)}, 0)`,
    };
    yIntercept = rIsZero(a.x) ? { kind: 'all' } : { kind: 'none' };

    const perpStd = buildStandardForm(ONE, ZERO, midpoint);
    perpBisector = {
      kind: 'horizontal',
      slope: ZERO,
      slopeNum: 0,
      slopeText: '0',
      yIntercept: midpoint.y,
      yInterceptNum: midpointNum.y,
      slopeInterceptEq: `y = ${formatRational(midpoint.y)}`,
      standardForm: perpStd,
    };
  } else if (rIsZero(dy)) {
    // Horizontal line y = a.y
    slopeKind = 'horizontal';
    slope = ZERO;
    slopeNum = 0;
    slopeText = '0';
    inclinationRad = 0;
    inclinationDeg = 0;
    pitchDeg = 0;
    slopeInterceptEq = `y = ${formatRational(a.y)}`;
    pointSlopeEq = formatPointSlope(ZERO, a);
    xIntercept = rIsZero(a.y) ? { kind: 'all' } : { kind: 'none' };
    yIntercept = {
      kind: 'point',
      value: a.y,
      num: rToNumber(a.y),
      label: `(0, ${formatRational(a.y)})`,
    };

    const perpStd = buildStandardForm(ZERO, ONE, midpoint);
    perpBisector = {
      kind: 'vertical',
      slope: null,
      slopeNum: null,
      slopeText: '∞',
      yIntercept: null,
      yInterceptNum: null,
      slopeInterceptEq: `x = ${formatRational(midpoint.x)}`,
      standardForm: perpStd,
    };
  } else {
    slopeKind = 'oblique';
    slope = rDiv(dy, dx);
    slopeNum = rToNumber(slope);
    slopeText = formatRational(slope);

    const rawAngle = Math.atan2(dyNum, dxNum);
    let inc = rawAngle;
    if (inc < 0) inc += Math.PI;
    if (inc >= Math.PI - 1e-12) inc -= Math.PI;
    inclinationRad = inc;
    inclinationDeg = (inc * 180) / Math.PI;
    pitchDeg = (Math.atan(slopeNum) * 180) / Math.PI;

    const yInt = rSub(a.y, rMul(slope, a.x));
    const xInt = rDiv(rNeg(yInt), slope);

    slopeInterceptEq = formatSlopeIntercept(slope, yInt);
    pointSlopeEq = formatPointSlope(slope, a);

    xIntercept = {
      kind: 'point',
      value: xInt,
      num: rToNumber(xInt),
      label: `(${formatRational(xInt)}, 0)`,
    };
    yIntercept = {
      kind: 'point',
      value: yInt,
      num: rToNumber(yInt),
      label: `(0, ${formatRational(yInt)})`,
    };

    const perpSlope = rDiv(rNeg(dx), dy);
    const perpYInt = rSub(midpoint.y, rMul(perpSlope, midpoint.x));
    const perpStd = buildStandardForm(dy, rNeg(dx), midpoint);
    perpBisector = {
      kind: 'oblique',
      slope: perpSlope,
      slopeNum: rToNumber(perpSlope),
      slopeText: formatRational(perpSlope),
      yIntercept: perpYInt,
      yInterceptNum: rToNumber(perpYInt),
      slopeInterceptEq: formatSlopeIntercept(perpSlope, perpYInt),
      standardForm: perpStd,
    };
  }

  const testPoint = testPointInput
    ? computeTestPoint(a, b, dx, dy, distSq, testPointInput)
    : null;

  return {
    a,
    b,
    aNum,
    bNum,
    dx,
    dy,
    dxNum,
    dyNum,
    isCoincident: false,
    slopeKind,
    slope,
    slopeNum,
    slopeText,
    inclinationDeg,
    inclinationRad,
    pitchDeg,
    distanceSquared: distSq,
    distance,
    distanceRadical,
    manhattan,
    manhattanNum,
    chebyshev,
    chebyshevNum,
    midpoint,
    midpointNum,
    sectionK,
    sectionKNum: rToNumber(sectionK),
    sectionPoint,
    sectionPointNum,
    sectionKind,
    sectionRatioText,
    slopeInterceptEq,
    pointSlopeEq,
    standardForm,
    xIntercept,
    yIntercept,
    perpBisector,
    testPoint,
  };
}

function niceStep(rawStep: number): number {
  if (!Number.isFinite(rawStep) || rawStep <= 0) return 1;
  const exp = Math.floor(Math.log10(rawStep));
  const frac = rawStep / Math.pow(10, exp);
  let nice: number;
  if (frac <= 1) nice = 1;
  else if (frac <= 2) nice = 2;
  else if (frac <= 5) nice = 5;
  else nice = 10;
  return nice * Math.pow(10, exp);
}

export function computeViewport(
  analysis: SegmentAnalysis,
  options: { includeTestPoint?: boolean; includeIntercepts?: boolean } = {},
): Viewport {
  const xs: number[] = [analysis.aNum.x, analysis.bNum.x, analysis.midpointNum.x, analysis.sectionPointNum.x, 0];
  const ys: number[] = [analysis.aNum.y, analysis.bNum.y, analysis.midpointNum.y, analysis.sectionPointNum.y, 0];

  if (options.includeTestPoint && analysis.testPoint) {
    xs.push(analysis.testPoint.pointNum.x, analysis.testPoint.nearestOnLineNum.x);
    ys.push(analysis.testPoint.pointNum.y, analysis.testPoint.nearestOnLineNum.y);
  }

  const baseMinX = xs.reduce((m, v) => (v < m ? v : m), xs[0]);
  const baseMaxX = xs.reduce((m, v) => (v > m ? v : m), xs[0]);
  const baseMinY = ys.reduce((m, v) => (v < m ? v : m), ys[0]);
  const baseMaxY = ys.reduce((m, v) => (v > m ? v : m), ys[0]);
  const baseSpan = Math.max(baseMaxX - baseMinX, baseMaxY - baseMinY, 4);

  if (options.includeIntercepts) {
    if (analysis.xIntercept.kind === 'point') {
      const ix = analysis.xIntercept.num;
      if (ix >= baseMinX - baseSpan && ix <= baseMaxX + baseSpan) {
        xs.push(ix);
      }
    }
    if (analysis.yIntercept.kind === 'point') {
      const iy = analysis.yIntercept.num;
      if (iy >= baseMinY - baseSpan && iy <= baseMaxY + baseSpan) {
        ys.push(iy);
      }
    }
  }

  const rawMinX = xs.reduce((m, v) => (v < m ? v : m), xs[0]);
  const rawMaxX = xs.reduce((m, v) => (v > m ? v : m), xs[0]);
  const rawMinY = ys.reduce((m, v) => (v < m ? v : m), ys[0]);
  const rawMaxY = ys.reduce((m, v) => (v > m ? v : m), ys[0]);

  const spanX = Math.max(rawMaxX - rawMinX, 4);
  const spanY = Math.max(rawMaxY - rawMinY, 4);
  const span = Math.max(spanX, spanY) * 1.32;
  const cx = (rawMinX + rawMaxX) / 2;
  const cy = (rawMinY + rawMaxY) / 2;
  const half = span / 2;

  const step = niceStep(span / 8);
  const minX = Math.floor((cx - half) / step) * step;
  const maxX = Math.ceil((cx + half) / step) * step;
  const minY = Math.floor((cy - half) / step) * step;
  const maxY = Math.ceil((cy + half) / step) * step;

  // Keep square grid scale
  const finalSpan = Math.max(maxX - minX, maxY - minY);
  const fcx = (minX + maxX) / 2;
  const fcy = (minY + maxY) / 2;
  return {
    minX: fcx - finalSpan / 2,
    maxX: fcx + finalSpan / 2,
    minY: fcy - finalSpan / 2,
    maxY: fcy + finalSpan / 2,
    step,
  };
}

export function clipLineToViewport(
  std: StandardLineForm,
  vp: Viewport,
): [PointN, PointN] | null {
  const a = Number(std.a);
  const b = Number(std.b);
  const c = Number(std.c);
  if (!Number.isFinite(a) || !Number.isFinite(b) || !Number.isFinite(c)) return null;
  if (a === 0 && b === 0) return null;

  const candidates: PointN[] = [];
  const eps = 1e-9;

  if (Math.abs(b) > eps) {
    const yLeft = (c - a * vp.minX) / b;
    if (yLeft >= vp.minY - eps && yLeft <= vp.maxY + eps) {
      candidates.push({ x: vp.minX, y: yLeft });
    }
    const yRight = (c - a * vp.maxX) / b;
    if (yRight >= vp.minY - eps && yRight <= vp.maxY + eps) {
      candidates.push({ x: vp.maxX, y: yRight });
    }
  }
  if (Math.abs(a) > eps) {
    const xBottom = (c - b * vp.minY) / a;
    if (xBottom >= vp.minX - eps && xBottom <= vp.maxX + eps) {
      candidates.push({ x: xBottom, y: vp.minY });
    }
    const xTop = (c - b * vp.maxY) / a;
    if (xTop >= vp.minX - eps && xTop <= vp.maxX + eps) {
      candidates.push({ x: xTop, y: vp.maxY });
    }
  }

  // Deduplicate close points
  const unique: PointN[] = [];
  for (const pt of candidates) {
    const exists = unique.some(
      (u) => Math.hypot(u.x - pt.x, u.y - pt.y) < (vp.maxX - vp.minX) * 1e-6,
    );
    if (!exists) unique.push(pt);
  }
  if (unique.length < 2) return null;
  return [unique[0], unique[1]];
}

export function snapToGrid(value: number, step: number): number {
  const snapUnit = step >= 2 ? 0.5 : step >= 1 ? 0.5 : step >= 0.5 ? 0.25 : 0.1;
  const snapped = Math.round(value / snapUnit) * snapUnit;
  return Math.max(-BOUNDS.maxAbs, Math.min(BOUNDS.maxAbs, Number(snapped.toFixed(4))));
}

export function buildSummaryText(analysis: SegmentAnalysis): string {
  const lines: string[] = [
    `A = ${formatPointExact(analysis.a)}`,
    `B = ${formatPointExact(analysis.b)}`,
    `dx = ${formatRational(analysis.dx)}, dy = ${formatRational(analysis.dy)}`,
  ];

  if (analysis.isCoincident) {
    lines.push('Status: Coincident points (distance = 0, slope undefined)');
    return lines.join('\n');
  }

  lines.push(
    `Slope (m): ${analysis.slopeText}${analysis.slopeNum !== null ? ` (${formatPlainDecimal(analysis.slopeNum, 4)})` : ''}`,
    `Inclination: ${analysis.inclinationDeg !== null ? `${formatPlainDecimal(analysis.inclinationDeg, 2)}° (${formatPlainDecimal(analysis.inclinationRad ?? 0, 4)} rad)` : '—'}`,
    `Distance (AB): ${analysis.distanceRadical.text} ≈ ${formatPlainDecimal(analysis.distance, 4)}`,
    `Manhattan (L1): ${formatRational(analysis.manhattan)}`,
    `Chebyshev (L∞): ${formatRational(analysis.chebyshev)}`,
    `Midpoint (M): ${formatPointExact(analysis.midpoint)}`,
    `Section point S(${formatRational(analysis.sectionK)}): ${formatPointExact(analysis.sectionPoint)} [${analysis.sectionRatioText}]`,
  );

  if (analysis.slopeInterceptEq) {
    lines.push(`Slope-Intercept: ${analysis.slopeInterceptEq}`);
  }
  if (analysis.pointSlopeEq) {
    lines.push(`Point-Slope: ${analysis.pointSlopeEq}`);
  }
  if (analysis.standardForm) {
    lines.push(`Standard Form: ${analysis.standardForm.equation}`);
  }
  if (analysis.xIntercept.kind === 'point') {
    lines.push(`X-Intercept: ${analysis.xIntercept.label}`);
  }
  if (analysis.yIntercept.kind === 'point') {
    lines.push(`Y-Intercept: ${analysis.yIntercept.label}`);
  }
  if (analysis.perpBisector) {
    lines.push(
      `Perpendicular Bisector: ${analysis.perpBisector.slopeInterceptEq} | ${analysis.perpBisector.standardForm.equation}`,
    );
  }
  if (analysis.testPoint) {
    lines.push(
      `Test Point P: ${formatPointExact(analysis.testPoint.point)}`,
      `Collinear: ${analysis.testPoint.isCollinear ? 'Yes' : 'No'}`,
      `Distance P→line AB: ${analysis.testPoint.distanceToLineRadical ? analysis.testPoint.distanceToLineRadical.text : formatPlainDecimal(analysis.testPoint.distanceToLine, 4)} ≈ ${formatPlainDecimal(analysis.testPoint.distanceToLine, 4)}`,
      `Nearest Point H: ${formatPointExact(analysis.testPoint.nearestOnLine)} (t = ${formatRational(analysis.testPoint.projectionT)})`,
    );
  }

  return lines.join('\n');
}
