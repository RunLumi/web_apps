export type TriangleMode = 'sss' | 'sas' | 'asa' | 'aas';

export type TriangleSideType = 'equilateral' | 'isosceles' | 'scalene';
export type TriangleAngleType = 'acute' | 'right' | 'obtuse';

export type TriangleSolution = {
  a: number;
  b: number;
  c: number;
  angleA: number;
  angleB: number;
  angleC: number;
  perimeter: number;
  semiperimeter: number;
  area: number;
  heightA: number;
  heightB: number;
  heightC: number;
  inradius: number;
  circumradius: number;
  typeBySides: TriangleSideType;
  typeByAngles: TriangleAngleType;
};

export type Point2D = { x: number; y: number };

export type TriangleDiagram = {
  width: number;
  height: number;
  points: string;
  vertexA: Point2D;
  vertexB: Point2D;
  vertexC: Point2D;
  labelA: Point2D;
  labelB: Point2D;
  labelC: Point2D;
  labelSideA: Point2D;
  labelSideB: Point2D;
  labelSideC: Point2D;
  rightAngleMarker: string | null;
};

export const MAX_SIDE = 1e7;
const TOLERANCE = 1e-6;
const SIDE_TOLERANCE = 1e-9;
const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

function isValidSide(value: number): boolean {
  return Number.isFinite(value) && value > 0 && value <= MAX_SIDE;
}

function isValidAngle(degrees: number): boolean {
  return Number.isFinite(degrees) && degrees > 0 && degrees < 180;
}

function isPositiveFinite(value: number): boolean {
  return Number.isFinite(value) && value > 0;
}

/** Relative comparison, so very small triangles are not all reported as equilateral. */
function sameLength(x: number, y: number): boolean {
  return Math.abs(x - y) <= SIDE_TOLERANCE * Math.max(x, y);
}

/**
 * True when the sides only look like a triangle because of rounding. For sides x ≥ y ≥ z the slack
 * z − (x − y) is exactly 0 for a flat triangle, and its rounding error is about eps·x. Decimal sides
 * such as 0.1, 0.2 and 0.3 pass the sum test (0.1 + 0.2 > 0.3 in binary floating point), yet they
 * describe a flat triangle whose area comes out near 3e-10 and whose circumradius is in the millions.
 */
function isFlatWithinRounding(a: number, b: number, c: number): boolean {
  const [x, y, z] = [a, b, c].sort((m, n) => n - m);
  return z - (x - y) <= 4 * Number.EPSILON * x;
}

/** SSS sides that are too long, flat, or flat apart from rounding (0.1, 0.2, 0.3). */
export function breaksTriangleInequality(a: number, b: number, c: number): boolean {
  return a + b <= c || a + c <= b || b + c <= a || isFlatWithinRounding(a, b, c);
}

/** Kahan's rearrangement of Heron's formula, which stays accurate for needle-like triangles. */
function areaFromSides(a: number, b: number, c: number): number {
  const [x, y, z] = [a, b, c].sort((m, n) => n - m);
  return Math.sqrt((x + (y + z)) * (z - (x - y)) * (z + (x - y)) * (x + (y - z))) / 4;
}

/** Angle opposite `opposite`, in degrees. Unlike acos, atan2 keeps precision near 0° and 180°. */
function angleFromSides(opposite: number, p: number, q: number, area: number): number {
  return Math.atan2(4 * area, q * q + (p - opposite) * (p + opposite)) * RAD_TO_DEG;
}

function classifyBySides(a: number, b: number, c: number): TriangleSideType {
  const ab = sameLength(a, b);
  const bc = sameLength(b, c);
  const ca = sameLength(c, a);
  if (ab && bc && ca) return 'equilateral';
  if (ab || bc || ca) return 'isosceles';
  return 'scalene';
}

function classifyByAngles(angleA: number, angleB: number, angleC: number): TriangleAngleType {
  const maxAngle = Math.max(angleA, angleB, angleC);
  if (Math.abs(maxAngle - 90) <= TOLERANCE) return 'right';
  if (maxAngle > 90 + TOLERANCE) return 'obtuse';
  return 'acute';
}

function buildSolution(
  a: number,
  b: number,
  c: number,
  angleA: number,
  angleB: number,
  angleC: number,
  area: number,
): TriangleSolution | null {
  if (
    !isPositiveFinite(a) ||
    !isPositiveFinite(b) ||
    !isPositiveFinite(c) ||
    !isValidAngle(angleA) ||
    !isValidAngle(angleB) ||
    !isValidAngle(angleC) ||
    !isPositiveFinite(area)
  ) {
    return null;
  }

  const perimeter = a + b + c;
  const semiperimeter = perimeter / 2;
  const heightA = (2 * area) / a;
  const heightB = (2 * area) / b;
  const heightC = (2 * area) / c;
  const inradius = area / semiperimeter;
  const circumradius = (a * b * c) / (4 * area);

  if (
    !isPositiveFinite(perimeter) ||
    !isPositiveFinite(semiperimeter) ||
    !isPositiveFinite(heightA) ||
    !isPositiveFinite(heightB) ||
    !isPositiveFinite(heightC) ||
    !isPositiveFinite(inradius) ||
    !isPositiveFinite(circumradius)
  ) {
    return null;
  }

  return {
    a,
    b,
    c,
    angleA,
    angleB,
    angleC,
    perimeter,
    semiperimeter,
    area,
    heightA,
    heightB,
    heightC,
    inradius,
    circumradius,
    typeBySides: classifyBySides(a, b, c),
    typeByAngles: classifyByAngles(angleA, angleB, angleC),
  };
}

/**
 * Solves a Euclidean triangle from 3 known values (angles in degrees).
 * - `sss`: (a, b, c)
 * - `sas`: (a, angleC, b)
 * - `asa`: (angleA, c, angleB)
 * - `aas`: (angleA, angleB, a)
 */
export function solveTriangle(
  mode: TriangleMode,
  v1: number,
  v2: number,
  v3: number,
): TriangleSolution | null {
  if (mode === 'sss') {
    const a = v1;
    const b = v2;
    const c = v3;
    if (!isValidSide(a) || !isValidSide(b) || !isValidSide(c)) return null;
    if (breaksTriangleInequality(a, b, c)) return null;

    const area = areaFromSides(a, b, c);
    if (!isPositiveFinite(area)) return null;

    const angleA = angleFromSides(a, b, c, area);
    const angleB = angleFromSides(b, a, c, area);
    const angleC = angleFromSides(c, a, b, area);

    return buildSolution(a, b, c, angleA, angleB, angleC, area);
  }

  if (mode === 'sas') {
    const a = v1;
    const angleC = v2;
    const b = v3;
    if (!isValidSide(a) || !isValidAngle(angleC) || !isValidSide(b)) return null;

    const radC = angleC * DEG_TO_RAD;
    // (a−b)² + 4ab·sin²(C/2) is the Law of Cosines without cancellation at small C.
    const c = Math.hypot(a - b, 2 * Math.sqrt(a * b) * Math.sin(radC / 2));
    if (!isPositiveFinite(c)) return null;

    const sinC = Math.sin(radC);
    const angleA = Math.atan2(a * sinC, b - a * Math.cos(radC)) * RAD_TO_DEG;
    const angleB = Math.atan2(b * sinC, a - b * Math.cos(radC)) * RAD_TO_DEG;
    const area = 0.5 * a * b * Math.sin(radC);

    return buildSolution(a, b, c, angleA, angleB, angleC, area);
  }

  if (mode === 'asa') {
    const angleA = v1;
    const c = v2;
    const angleB = v3;
    if (!isValidAngle(angleA) || !isValidSide(c) || !isValidAngle(angleB)) return null;
    if (angleA + angleB >= 180) return null;

    const angleC = 180 - angleA - angleB;
    if (!isValidAngle(angleC)) return null;

    const sinC = Math.sin(angleC * DEG_TO_RAD);
    if (!isPositiveFinite(sinC)) return null;
    const ratio = c / sinC;
    const a = ratio * Math.sin(angleA * DEG_TO_RAD);
    const b = ratio * Math.sin(angleB * DEG_TO_RAD);
    const area = 0.5 * a * b * sinC;

    return buildSolution(a, b, c, angleA, angleB, angleC, area);
  }

  if (mode === 'aas') {
    const angleA = v1;
    const angleB = v2;
    const a = v3;
    if (!isValidAngle(angleA) || !isValidAngle(angleB) || !isValidSide(a)) return null;
    if (angleA + angleB >= 180) return null;

    const angleC = 180 - angleA - angleB;
    if (!isValidAngle(angleC)) return null;

    const sinA = Math.sin(angleA * DEG_TO_RAD);
    if (!isPositiveFinite(sinA)) return null;
    const ratio = a / sinA;
    const b = ratio * Math.sin(angleB * DEG_TO_RAD);
    const c = ratio * Math.sin(angleC * DEG_TO_RAD);
    const area = 0.5 * a * b * Math.sin(angleC * DEG_TO_RAD);

    return buildSolution(a, b, c, angleA, angleB, angleC, area);
  }

  return null;
}

export function parseTriangleInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(trimmed)) return null;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : null;
}

export function formatTriangleNumber(value: number, maxDecimals = 4): string {
  if (!Number.isFinite(value)) return '';
  if (Math.abs(value) >= 1e7 || (Math.abs(value) > 0 && Math.abs(value) < 1e-4)) {
    return value.toExponential(4);
  }
  // Values below 1 keep at least four significant digits, so 0.00015 does not show as 0.0002.
  const size = Math.abs(value);
  const decimals =
    size > 0 && size < 1 ? Math.max(maxDecimals, 3 - Math.floor(Math.log10(size))) : maxDecimals;
  const factor = 10 ** decimals;
  const rounded = Math.round(value * factor) / factor;
  const normalized = Object.is(rounded, -0) ? 0 : rounded;
  return normalized.toString();
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function pushOutward(
  point: Point2D,
  centroid: Point2D,
  distance: number,
  width: number,
  height: number,
  fallback: Point2D,
): Point2D {
  let dx = point.x - centroid.x;
  let dy = point.y - centroid.y;
  const len = Math.hypot(dx, dy);
  if (len < 1e-6) {
    dx = fallback.x;
    dy = fallback.y;
  } else {
    dx /= len;
    dy /= len;
  }
  return {
    x: clamp(point.x + dx * distance, 14, width - 14),
    y: clamp(point.y + dy * distance, 14, height - 14),
  };
}

function buildRightAngleMarker(
  corner: Point2D,
  p1: Point2D,
  p2: Point2D,
  size: number,
): string | null {
  const len1 = Math.hypot(p1.x - corner.x, p1.y - corner.y);
  const len2 = Math.hypot(p2.x - corner.x, p2.y - corner.y);
  const markerSize = Math.min(size, len1 * 0.25, len2 * 0.25);
  if (markerSize < 4) return null;

  const u1x = (p1.x - corner.x) / len1;
  const u1y = (p1.y - corner.y) / len1;
  const u2x = (p2.x - corner.x) / len2;
  const u2y = (p2.y - corner.y) / len2;

  const m1x = corner.x + u1x * markerSize;
  const m1y = corner.y + u1y * markerSize;
  const m2x = corner.x + u1x * markerSize + u2x * markerSize;
  const m2y = corner.y + u1y * markerSize + u2y * markerSize;
  const m3x = corner.x + u2x * markerSize;
  const m3y = corner.y + u2y * markerSize;

  return `${m1x.toFixed(1)},${m1y.toFixed(1)} ${m2x.toFixed(1)},${m2y.toFixed(1)} ${m3x.toFixed(1)},${m3y.toFixed(1)}`;
}

/**
 * Computes scaled SVG triangle geometry and label positions inside a 260×180 viewBox.
 */
export function computeTriangleDiagram(solution: TriangleSolution): TriangleDiagram {
  const width = 260;
  const height = 180;
  const padX = 36;
  const padY = 30;

  const radA = solution.angleA * DEG_TO_RAD;
  const rawA: Point2D = { x: 0, y: 0 };
  const rawB: Point2D = { x: solution.c, y: 0 };
  const rawC: Point2D = {
    x: solution.b * Math.cos(radA),
    y: solution.b * Math.sin(radA),
  };

  const minX = Math.min(rawA.x, rawB.x, rawC.x);
  const maxX = Math.max(rawA.x, rawB.x, rawC.x);
  const minY = Math.min(rawA.y, rawB.y, rawC.y);
  const maxY = Math.max(rawA.y, rawB.y, rawC.y);

  const bboxW = Math.max(maxX - minX, 1e-9);
  const bboxH = Math.max(maxY - minY, 1e-9);
  const scale = Math.min((width - padX * 2) / bboxW, (height - padY * 2) / bboxH);

  const offsetX = (width - bboxW * scale) / 2;
  const offsetY = (height - bboxH * scale) / 2;

  const transform = (p: Point2D): Point2D => ({
    x: offsetX + (p.x - minX) * scale,
    y: height - offsetY - (p.y - minY) * scale,
  });

  const vertexA = transform(rawA);
  const vertexB = transform(rawB);
  const vertexC = transform(rawC);

  const centroid: Point2D = {
    x: (vertexA.x + vertexB.x + vertexC.x) / 3,
    y: (vertexA.y + vertexB.y + vertexC.y) / 3,
  };

  const midSideA: Point2D = {
    x: (vertexB.x + vertexC.x) / 2,
    y: (vertexB.y + vertexC.y) / 2,
  };
  const midSideB: Point2D = {
    x: (vertexA.x + vertexC.x) / 2,
    y: (vertexA.y + vertexC.y) / 2,
  };
  const midSideC: Point2D = {
    x: (vertexA.x + vertexB.x) / 2,
    y: (vertexA.y + vertexB.y) / 2,
  };

  const labelA = pushOutward(vertexA, centroid, 16, width, height, { x: -1, y: 1 });
  const labelB = pushOutward(vertexB, centroid, 16, width, height, { x: 1, y: 1 });
  const labelC = pushOutward(vertexC, centroid, 16, width, height, { x: 0, y: -1 });

  const labelSideA = pushOutward(midSideA, centroid, 13, width, height, { x: 1, y: -1 });
  const labelSideB = pushOutward(midSideB, centroid, 13, width, height, { x: -1, y: -1 });
  const labelSideC = pushOutward(midSideC, centroid, 13, width, height, { x: 0, y: 1 });

  let rightAngleMarker: string | null = null;
  if (Math.abs(solution.angleA - 90) <= TOLERANCE) {
    rightAngleMarker = buildRightAngleMarker(vertexA, vertexB, vertexC, 10);
  } else if (Math.abs(solution.angleB - 90) <= TOLERANCE) {
    rightAngleMarker = buildRightAngleMarker(vertexB, vertexA, vertexC, 10);
  } else if (Math.abs(solution.angleC - 90) <= TOLERANCE) {
    rightAngleMarker = buildRightAngleMarker(vertexC, vertexA, vertexB, 10);
  }

  return {
    width,
    height,
    points: `${vertexA.x.toFixed(1)},${vertexA.y.toFixed(1)} ${vertexB.x.toFixed(1)},${vertexB.y.toFixed(1)} ${vertexC.x.toFixed(1)},${vertexC.y.toFixed(1)}`,
    vertexA,
    vertexB,
    vertexC,
    labelA,
    labelB,
    labelC,
    labelSideA,
    labelSideB,
    labelSideC,
    rightAngleMarker,
  };
}
