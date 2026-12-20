export type CircleMode =
  | 'r-theta'
  | 'd-theta'
  | 'r-arc'
  | 'r-chord'
  | 'r-sagitta'
  | 'chord-sagitta'
  | 'r-sector'
  | 'arc-theta';

export type AngleUnit = 'deg' | 'rad' | 'gon';

export type ArcType = 'minor' | 'semicircle' | 'major' | 'full';

export type CircleErrorCode =
  | 'invalidNumber'
  | 'nonPositive'
  | 'radiusOutOfBounds'
  | 'angleOutOfBounds'
  | 'arcTooLong'
  | 'chordTooLong'
  | 'sagittaTooLarge'
  | 'sectorAreaTooLarge'
  | 'geometryInvalid';

export type CircleFormulaId =
  | 'radius'
  | 'diameter'
  | 'angle'
  | 'circumference'
  | 'circleArea'
  | 'arcLength'
  | 'chordLength'
  | 'sagitta'
  | 'apothem'
  | 'sectorArea'
  | 'segmentArea';

export type CircleFormulaStep = {
  id: CircleFormulaId;
  expression: string;
};

export type CircleSolution = {
  mode: CircleMode;
  radius: number;
  diameter: number;
  circumference: number;
  circleArea: number;
  angleRad: number;
  angleDeg: number;
  angleGon: number;
  turns: number;
  piRatio: string | null;
  arcLength: number;
  chordLength: number;
  sagitta: number;
  apothem: number;
  signedApothem: number;
  sectorArea: number;
  segmentArea: number;
  sectorPerimeter: number;
  segmentPerimeter: number;
  arcType: ArcType;
  formulas: CircleFormulaStep[];
};

export type SolveResult =
  | { ok: true; solution: CircleSolution }
  | { ok: false; error: CircleErrorCode };

export type SolveOptions = {
  angleUnit?: AngleUnit;
  preferMajor?: boolean;
};

export type Point2D = { x: number; y: number };

export type LineSegment = { x1: number; y1: number; x2: number; y2: number };

export type CircleDiagram = {
  width: number;
  height: number;
  cx: number;
  cy: number;
  r: number;
  isFull: boolean;
  isSemicircle: boolean;
  isReflex: boolean;
  p1: Point2D;
  p2: Point2D;
  apex: Point2D;
  chordMid: Point2D;
  sectorPath: string;
  segmentPath: string;
  arcPath: string;
  angleArcPath: string | null;
  chordLine: LineSegment | null;
  sagittaLine: LineSegment;
  apothemLine: LineSegment | null;
  rightAngleMarker: string | null;
  labelArc: Point2D;
  labelChord: Point2D | null;
  labelSagitta: Point2D;
  labelApothem: Point2D | null;
  labelRadius: Point2D;
  labelAngle: Point2D;
  labelCenter: Point2D;
};

export const MAX_RADIUS = 1e7;
const TWO_PI = Math.PI * 2;
const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;
const GON_TO_RAD = Math.PI / 200;
const RAD_TO_GON = 200 / Math.PI;
const TOL = 1e-6;
const REL_TOL = 1e-9;

const PI_DENOMINATORS: readonly number[] = [1, 2, 3, 4, 5, 6, 8, 9, 10, 12, 15, 18, 20, 24, 36];

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

export function angleToRadians(value: number, unit: AngleUnit): number {
  if (unit === 'deg') return value * DEG_TO_RAD;
  if (unit === 'gon') return value * GON_TO_RAD;
  return value;
}

export function radiansToAngle(rad: number, unit: AngleUnit): number {
  if (unit === 'deg') return rad * RAD_TO_DEG;
  if (unit === 'gon') return rad * RAD_TO_GON;
  return rad;
}

export function maxAngleForUnit(unit: AngleUnit): number {
  if (unit === 'deg') return 360;
  if (unit === 'gon') return 400;
  return TWO_PI;
}

/**
 * Formats a positive radian angle as an exact multiple of π (e.g. "π/2", "3π/4", "2π")
 * when it matches a common rational fraction within tolerance.
 */
export function formatPiRatio(angleRad: number): string | null {
  if (!Number.isFinite(angleRad) || angleRad <= 0) return null;
  const ratio = angleRad / Math.PI;
  for (const den of PI_DENOMINATORS) {
    const num = Math.round(ratio * den);
    if (num <= 0) continue;
    if (Math.abs(ratio - num / den) <= 1e-6) {
      const divisor = gcd(num, den);
      const rNum = num / divisor;
      const rDen = den / divisor;
      const numPart = rNum === 1 ? 'π' : `${rNum}π`;
      return rDen === 1 ? numPart : `${numPart}/${rDen}`;
    }
  }
  return null;
}

export function parseCircleInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(trimmed)) return null;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : null;
}

export function formatCircleNumber(value: number, maxDecimals: number = 4): string {
  if (!Number.isFinite(value)) return '';
  const abs = Math.abs(value);
  if (abs === 0) return '0';
  if (abs >= 1e8 || abs < 1e-5) {
    return value.toExponential(4);
  }
  const factor = 10 ** maxDecimals;
  const rounded = Math.round(value * factor) / factor;
  const normalized = Object.is(rounded, -0) ? 0 : rounded;
  return normalized.toString();
}

function classifyArc(angleRad: number): ArcType {
  if (Math.abs(angleRad - TWO_PI) <= TOL) return 'full';
  if (Math.abs(angleRad - Math.PI) <= TOL) return 'semicircle';
  if (angleRad > Math.PI + TOL) return 'major';
  return 'minor';
}

function buildFormulaSteps(
  mode: CircleMode,
  r: number,
  d: number,
  thetaRad: number,
  thetaDeg: number,
  C: number,
  A: number,
  s: number,
  c: number,
  h: number,
  a: number,
  sectorArea: number,
  segmentArea: number,
): CircleFormulaStep[] {
  const rf = formatCircleNumber(r, 4);
  const df = formatCircleNumber(d, 4);
  const trf = formatCircleNumber(thetaRad, 4);
  const tdf = formatCircleNumber(thetaDeg, 2);
  const halfDegF = formatCircleNumber(thetaDeg / 2, 2);
  const Cf = formatCircleNumber(C, 4);
  const Af = formatCircleNumber(A, 4);
  const sf = formatCircleNumber(s, 4);
  const cf = formatCircleNumber(c, 4);
  const hf = formatCircleNumber(h, 4);
  const af = formatCircleNumber(a, 4);
  const secF = formatCircleNumber(sectorArea, 4);
  const segF = formatCircleNumber(segmentArea, 4);

  const steps: CircleFormulaStep[] = [];

  if (mode === 'chord-sagitta') {
    steps.push({
      id: 'radius',
      expression: `r = h/2 + c²/(8h) = ${hf}/2 + ${cf}²/(8×${hf}) = ${rf}`,
    });
  } else if (mode === 'd-theta') {
    steps.push({
      id: 'radius',
      expression: `r = d / 2 = ${df} / 2 = ${rf}`,
    });
  } else if (mode === 'arc-theta') {
    steps.push({
      id: 'radius',
      expression: `r = s / θ = ${sf} / ${trf} = ${rf}`,
    });
  }

  steps.push({
    id: 'diameter',
    expression: `d = 2r = 2 × ${rf} = ${df}`,
  });

  if (mode === 'r-arc') {
    steps.push({
      id: 'angle',
      expression: `θ = s / r = ${sf} / ${rf} = ${trf} rad (${tdf}°)`,
    });
  } else if (mode === 'r-chord') {
    steps.push({
      id: 'angle',
      expression: `θ = 2·arcsin(c/(2r)) = ${trf} rad (${tdf}°)`,
    });
  } else if (mode === 'r-sagitta' || mode === 'chord-sagitta') {
    steps.push({
      id: 'angle',
      expression: `θ = 2·arccos((r−h)/r) = ${trf} rad (${tdf}°)`,
    });
  } else if (mode === 'r-sector') {
    steps.push({
      id: 'angle',
      expression: `θ = 2·A_sector / r² = 2 × ${secF} / ${rf}² = ${trf} rad (${tdf}°)`,
    });
  } else {
    steps.push({
      id: 'angle',
      expression: `θ = ${tdf}° = ${trf} rad`,
    });
  }

  steps.push(
    {
      id: 'circumference',
      expression: `C = 2πr = 2π × ${rf} = ${Cf}`,
    },
    {
      id: 'circleArea',
      expression: `A = πr² = π × ${rf}² = ${Af}`,
    },
    {
      id: 'arcLength',
      expression: `s = r·θ = ${rf} × ${trf} = ${sf}`,
    },
    {
      id: 'chordLength',
      expression: `c = 2r·sin(θ/2) = 2×${rf}×sin(${halfDegF}°) = ${cf}`,
    },
    {
      id: 'sagitta',
      expression: `h = r·(1 − cos(θ/2)) = ${rf}×(1 − cos(${halfDegF}°)) = ${hf}`,
    },
    {
      id: 'apothem',
      expression: `a = |r·cos(θ/2)| = |${rf}×cos(${halfDegF}°)| = ${af}`,
    },
    {
      id: 'sectorArea',
      expression: `A_sector = ½r²θ = ½ × ${rf}² × ${trf} = ${secF}`,
    },
    {
      id: 'segmentArea',
      expression: `A_segment = ½r²(θ − sin θ) = ${segF}`,
    },
  );

  return steps;
}

function finalizeSolution(mode: CircleMode, r: number, rawAngleRad: number): SolveResult {
  if (!Number.isFinite(r) || r <= 0 || r > MAX_RADIUS) {
    return { ok: false, error: 'radiusOutOfBounds' };
  }
  if (!Number.isFinite(rawAngleRad) || rawAngleRad <= 0 || rawAngleRad > TWO_PI * (1 + REL_TOL)) {
    return { ok: false, error: 'angleOutOfBounds' };
  }

  const angleRad = Math.min(rawAngleRad, TWO_PI);
  const arcType = classifyArc(angleRad);
  const isFull = arcType === 'full';
  const isSemi = arcType === 'semicircle';
  const normalizedRad = isFull ? TWO_PI : isSemi ? Math.PI : angleRad;

  const diameter = 2 * r;
  const circumference = TWO_PI * r;
  const circleArea = Math.PI * r * r;
  const angleDeg = normalizedRad * RAD_TO_DEG;
  const angleGon = normalizedRad * RAD_TO_GON;
  const turns = normalizedRad / TWO_PI;
  const piRatio = formatPiRatio(normalizedRad);

  const half = normalizedRad / 2;
  const arcLength = r * normalizedRad;
  const chordLength = isFull ? 0 : isSemi ? diameter : 2 * r * Math.sin(half);
  const signedApothem = isFull ? -r : isSemi ? 0 : r * Math.cos(half);
  const apothem = Math.abs(signedApothem);
  const sagitta = isFull ? diameter : isSemi ? r : r - signedApothem;

  const sectorArea = isFull ? circleArea : 0.5 * r * r * normalizedRad;
  const segmentArea = isFull
    ? circleArea
    : isSemi
      ? circleArea / 2
      : 0.5 * r * r * (normalizedRad - Math.sin(normalizedRad));

  const sectorPerimeter = 2 * r + arcLength;
  const segmentPerimeter = chordLength + arcLength;

  if (
    !Number.isFinite(diameter) ||
    !Number.isFinite(circumference) ||
    !Number.isFinite(circleArea) ||
    !Number.isFinite(arcLength) ||
    !Number.isFinite(chordLength) ||
    !Number.isFinite(sagitta) ||
    !Number.isFinite(sectorArea) ||
    !Number.isFinite(segmentArea)
  ) {
    return { ok: false, error: 'geometryInvalid' };
  }

  const formulas = buildFormulaSteps(
    mode,
    r,
    diameter,
    normalizedRad,
    angleDeg,
    circumference,
    circleArea,
    arcLength,
    chordLength,
    sagitta,
    apothem,
    sectorArea,
    segmentArea,
  );

  return {
    ok: true,
    solution: {
      mode,
      radius: r,
      diameter,
      circumference,
      circleArea,
      angleRad: normalizedRad,
      angleDeg,
      angleGon,
      turns,
      piRatio,
      arcLength,
      chordLength,
      sagitta,
      apothem,
      signedApothem,
      sectorArea,
      segmentArea,
      sectorPerimeter,
      segmentPerimeter,
      arcType,
      formulas,
    },
  };
}

/**
 * Solves all circular properties from one of 8 known-input pairs.
 */
export function solveCircle(
  mode: CircleMode,
  v1: number,
  v2: number,
  options: SolveOptions = {},
): SolveResult {
  const angleUnit: AngleUnit = options.angleUnit ?? 'deg';
  const preferMajor: boolean = options.preferMajor ?? false;

  if (!Number.isFinite(v1) || !Number.isFinite(v2)) {
    return { ok: false, error: 'invalidNumber' };
  }
  if (v1 <= 0 || v2 <= 0) {
    return { ok: false, error: 'nonPositive' };
  }

  const maxAngle = maxAngleForUnit(angleUnit);

  switch (mode) {
    case 'r-theta': {
      if (v1 > MAX_RADIUS) return { ok: false, error: 'radiusOutOfBounds' };
      if (v2 > maxAngle * (1 + REL_TOL)) return { ok: false, error: 'angleOutOfBounds' };
      const thetaRad = angleToRadians(Math.min(v2, maxAngle), angleUnit);
      return finalizeSolution(mode, v1, thetaRad);
    }

    case 'd-theta': {
      const r = v1 / 2;
      if (r > MAX_RADIUS) return { ok: false, error: 'radiusOutOfBounds' };
      if (v2 > maxAngle * (1 + REL_TOL)) return { ok: false, error: 'angleOutOfBounds' };
      const thetaRad = angleToRadians(Math.min(v2, maxAngle), angleUnit);
      return finalizeSolution(mode, r, thetaRad);
    }

    case 'r-arc': {
      if (v1 > MAX_RADIUS) return { ok: false, error: 'radiusOutOfBounds' };
      const maxArc = TWO_PI * v1;
      if (v2 > maxArc * (1 + REL_TOL)) return { ok: false, error: 'arcTooLong' };
      const thetaRad = Math.min(v2 / v1, TWO_PI);
      return finalizeSolution(mode, v1, thetaRad);
    }

    case 'r-chord': {
      if (v1 > MAX_RADIUS) return { ok: false, error: 'radiusOutOfBounds' };
      const maxChord = 2 * v1;
      if (v2 > maxChord * (1 + REL_TOL)) return { ok: false, error: 'chordTooLong' };
      const ratio = clamp(v2 / maxChord, 0, 1);
      const minorTheta = 2 * Math.asin(ratio);
      const thetaRad = preferMajor && minorTheta < Math.PI - TOL ? TWO_PI - minorTheta : minorTheta;
      return finalizeSolution(mode, v1, thetaRad);
    }

    case 'r-sagitta': {
      if (v1 > MAX_RADIUS) return { ok: false, error: 'radiusOutOfBounds' };
      const maxH = 2 * v1;
      if (v2 > maxH * (1 + REL_TOL)) return { ok: false, error: 'sagittaTooLarge' };
      const h = Math.min(v2, maxH);
      const cosHalf = clamp((v1 - h) / v1, -1, 1);
      const thetaRad = 2 * Math.acos(cosHalf);
      return finalizeSolution(mode, v1, thetaRad);
    }

    case 'chord-sagitta': {
      const c = v1;
      const h = v2;
      const r = h / 2 + (c * c) / (8 * h);
      if (!Number.isFinite(r) || r <= 0 || r > MAX_RADIUS) {
        return { ok: false, error: 'radiusOutOfBounds' };
      }
      const cosHalf = clamp((r - h) / r, -1, 1);
      const thetaRad = 2 * Math.acos(cosHalf);
      return finalizeSolution(mode, r, thetaRad);
    }

    case 'r-sector': {
      if (v1 > MAX_RADIUS) return { ok: false, error: 'radiusOutOfBounds' };
      const maxArea = Math.PI * v1 * v1;
      if (v2 > maxArea * (1 + REL_TOL)) return { ok: false, error: 'sectorAreaTooLarge' };
      const thetaRad = Math.min((2 * v2) / (v1 * v1), TWO_PI);
      return finalizeSolution(mode, v1, thetaRad);
    }

    case 'arc-theta': {
      if (v2 > maxAngle * (1 + REL_TOL)) return { ok: false, error: 'angleOutOfBounds' };
      const thetaRad = angleToRadians(Math.min(v2, maxAngle), angleUnit);
      if (thetaRad <= 0) return { ok: false, error: 'angleOutOfBounds' };
      const r = v1 / thetaRad;
      if (!Number.isFinite(r) || r <= 0 || r > MAX_RADIUS) {
        return { ok: false, error: 'radiusOutOfBounds' };
      }
      return finalizeSolution(mode, r, thetaRad);
    }

    default:
      return { ok: false, error: 'geometryInvalid' };
  }
}

function fmtCoord(n: number): string {
  return n.toFixed(2);
}

function fullCirclePath(cx: number, cy: number, r: number): string {
  const topY = cy - r;
  const botY = cy + r;
  return `M ${fmtCoord(cx)} ${fmtCoord(topY)} A ${fmtCoord(r)} ${fmtCoord(r)} 0 1 1 ${fmtCoord(cx)} ${fmtCoord(botY)} A ${fmtCoord(r)} ${fmtCoord(r)} 0 1 1 ${fmtCoord(cx)} ${fmtCoord(topY)} Z`;
}

/**
 * Computes crisp annotated SVG geometry inside a 320×320 viewBox,
 * centering the arc symmetrically toward the top (12 o'clock).
 */
export function computeCircleDiagram(solution: CircleSolution): CircleDiagram {
  const width = 320;
  const height = 320;
  const cx = 160;
  const cy = 160;
  const r = 104;

  const isFull = solution.arcType === 'full';
  const isSemicircle = solution.arcType === 'semicircle';
  const isReflex = solution.arcType === 'major';
  const half = solution.angleRad / 2;
  const largeArc = solution.angleRad > Math.PI + TOL ? 1 : 0;

  const p1: Point2D = {
    x: cx - r * Math.sin(half),
    y: cy - r * Math.cos(half),
  };
  const p2: Point2D = {
    x: cx + r * Math.sin(half),
    y: cy - r * Math.cos(half),
  };
  const apex: Point2D = { x: cx, y: cy - r };
  const chordMid: Point2D = { x: cx, y: p1.y };

  const sectorPath = isFull
    ? fullCirclePath(cx, cy, r)
    : `M ${fmtCoord(cx)} ${fmtCoord(cy)} L ${fmtCoord(p1.x)} ${fmtCoord(p1.y)} A ${fmtCoord(r)} ${fmtCoord(r)} 0 ${largeArc} 1 ${fmtCoord(p2.x)} ${fmtCoord(p2.y)} Z`;

  const segmentPath = isFull
    ? fullCirclePath(cx, cy, r)
    : `M ${fmtCoord(p1.x)} ${fmtCoord(p1.y)} A ${fmtCoord(r)} ${fmtCoord(r)} 0 ${largeArc} 1 ${fmtCoord(p2.x)} ${fmtCoord(p2.y)} Z`;

  const arcPath = isFull
    ? fullCirclePath(cx, cy, r).replace(/ Z$/, '')
    : `M ${fmtCoord(p1.x)} ${fmtCoord(p1.y)} A ${fmtCoord(r)} ${fmtCoord(r)} 0 ${largeArc} 1 ${fmtCoord(p2.x)} ${fmtCoord(p2.y)}`;

  const angleR = 26;
  const angleArcPath = isFull
    ? `M ${fmtCoord(cx)} ${fmtCoord(cy + angleR)} A ${fmtCoord(angleR)} ${fmtCoord(angleR)} 0 1 1 ${fmtCoord(cx)} ${fmtCoord(cy - angleR)} A ${fmtCoord(angleR)} ${fmtCoord(angleR)} 0 1 1 ${fmtCoord(cx)} ${fmtCoord(cy + angleR)}`
    : `M ${fmtCoord(cx - angleR * Math.sin(half))} ${fmtCoord(cy - angleR * Math.cos(half))} A ${fmtCoord(angleR)} ${fmtCoord(angleR)} 0 ${largeArc} 1 ${fmtCoord(cx + angleR * Math.sin(half))} ${fmtCoord(cy - angleR * Math.cos(half))}`;

  const chordLine: LineSegment | null = isFull
    ? null
    : { x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y };

  const sagittaLine: LineSegment = isFull
    ? { x1: cx, y1: cy + r, x2: cx, y2: cy - r }
    : { x1: cx, y1: chordMid.y, x2: cx, y2: apex.y };

  const apothemDist = Math.abs(chordMid.y - cy);
  const apothemLine: LineSegment | null =
    !isFull && !isSemicircle && apothemDist > 1
      ? { x1: cx, y1: cy, x2: cx, y2: chordMid.y }
      : null;

  let rightAngleMarker: string | null = null;
  if (!isFull && !isSemicircle && apothemDist > 12 && Math.abs(p2.x - cx) > 12) {
    const markerSize = 8;
    const dirY = chordMid.y > cy ? -1 : 1;
    rightAngleMarker = [
      `${fmtCoord(cx + markerSize)},${fmtCoord(chordMid.y)}`,
      `${fmtCoord(cx + markerSize)},${fmtCoord(chordMid.y + dirY * markerSize)}`,
      `${fmtCoord(cx)},${fmtCoord(chordMid.y + dirY * markerSize)}`,
    ].join(' ');
  }

  const labelArc: Point2D = {
    x: clamp(cx, 24, width - 24),
    y: clamp(apex.y - 18, 18, height - 18),
  };

  const labelChord: Point2D | null = isFull
    ? null
    : {
        x: clamp(cx + Math.min(44, Math.abs(p2.x - cx) * 0.56), 28, width - 28),
        y: clamp(chordMid.y + (isReflex ? -12 : 14), 20, height - 20),
      };

  const sagittaMidY = (sagittaLine.y1 + sagittaLine.y2) / 2;
  const labelSagitta: Point2D = {
    x: clamp(cx + 14, 24, width - 24),
    y: clamp(
      Math.abs(sagittaLine.y2 - sagittaLine.y1) < 22 ? apex.y + 7 : sagittaMidY,
      20,
      height - 20,
    ),
  };

  const labelApothem: Point2D | null = apothemLine
    ? {
        x: clamp(cx - 14, 24, width - 24),
        y: clamp((apothemLine.y1 + apothemLine.y2) / 2, 20, height - 20),
      }
    : null;

  const rMidAngle = -Math.PI / 2 + half;
  const labelRadius: Point2D = {
    x: clamp(cx + r * 0.56 * Math.cos(rMidAngle) + (isReflex ? -14 : 14), 26, width - 26),
    y: clamp(cy + r * 0.56 * Math.sin(rMidAngle) + (isReflex ? -10 : 10), 22, height - 22),
  };

  const labelAngle: Point2D =
    isReflex || isFull
      ? { x: clamp(cx - 42, 28, width - 28), y: cy - 8 }
      : { x: cx, y: clamp(cy + 20, 24, height - 24) };

  const labelCenter: Point2D =
    isReflex || isFull ? { x: cx - 12, y: cy + 12 } : { x: cx - 13, y: cy + 4 };

  return {
    width,
    height,
    cx,
    cy,
    r,
    isFull,
    isSemicircle,
    isReflex,
    p1,
    p2,
    apex,
    chordMid,
    sectorPath,
    segmentPath,
    arcPath,
    angleArcPath,
    chordLine,
    sagittaLine,
    apothemLine,
    rightAngleMarker,
    labelArc,
    labelChord,
    labelSagitta,
    labelApothem,
    labelRadius,
    labelAngle,
    labelCenter,
  };
}
