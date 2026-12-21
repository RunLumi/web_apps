export type CommandLetter = 'M' | 'L' | 'H' | 'V' | 'C' | 'S' | 'Q' | 'T' | 'A' | 'Z';
export type RawCommandLetter =
  | CommandLetter
  | 'm'
  | 'l'
  | 'h'
  | 'v'
  | 'c'
  | 's'
  | 'q'
  | 't'
  | 'a'
  | 'z';

export type CoordinateMode = 'original' | 'absolute' | 'relative' | 'shortest';

export type Point = {
  x: number;
  y: number;
};

export type HandleLine = {
  anchor: Point;
  control: Point;
};

export type ArcGeometry = {
  rx: number;
  ry: number;
  clampedRx: number;
  clampedRy: number;
  xAxisRotation: number;
  largeArcFlag: 0 | 1;
  sweepFlag: 0 | 1;
  cx: number;
  cy: number;
  startAngle: number;
  deltaAngle: number;
  degenerate: boolean;
};

export type PathCommand = {
  index: number;
  code: RawCommandLetter;
  type: CommandLetter;
  relative: boolean;
  args: number[];
  absArgs: number[];
  relArgs: number[];
  start: Point;
  end: Point;
  controlPoints: Point[];
  handles: HandleLine[];
  arcInfo?: ArcGeometry;
};

export type BoundingBox = {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
};

export type CommandCounts = Record<CommandLetter, number>;

export type ParsedPath = {
  commands: PathCommand[];
  subpathCount: number;
  closedCount: number;
  bbox: BoundingBox;
  counts: CommandCounts;
  lengthApprox: number;
  hasArcs: boolean;
  hasCurves: boolean;
  polylineVertexCount: number;
};

export type PathErrorCode =
  | 'EMPTY_INPUT'
  | 'TOO_LONG'
  | 'TOO_MANY_COMMANDS'
  | 'INVALID_COMMAND'
  | 'MISSING_FIRST_MOVETO'
  | 'INVALID_NUMBER'
  | 'MISSING_ARGUMENTS'
  | 'INVALID_ARC_FLAG'
  | 'TRAILING_TOKENS'
  | 'INVALID_SCALE'
  | 'INVALID_TRANSLATE'
  | 'INVALID_PRECISION'
  | 'INVALID_TOLERANCE';

export type PathError = {
  code: PathErrorCode;
  position?: number;
  token?: string;
};

export type ParseResult =
  | { ok: true; value: ParsedPath }
  | { ok: false; error: PathError };

export type TransformOptions = {
  mode: CoordinateMode;
  compact: boolean;
  roundEnabled: boolean;
  precision: number;
  dx: number;
  dy: number;
  sx: number;
  sy: number;
  normalizeOrigin: boolean;
  reverse: boolean;
  rdpTolerance: number;
};

export type TransformOutput = {
  original: ParsedPath;
  transformed: ParsedPath;
  originalD: string;
  outputD: string;
  absoluteD: string;
  relativeD: string;
  chosenMode: 'original' | 'absolute' | 'relative';
  originalBytes: number;
  outputBytes: number;
  savedBytes: number;
  savingsFraction: number;
  removedVertices: number;
  svgSnippet: string;
};

export type TransformResult =
  | { ok: true; value: TransformOutput }
  | { ok: false; error: PathError };

export type StarterPathId = 'heart' | 'lightning' | 'mapPin' | 'paperPlane' | 'windingStar';

export type StarterPath = {
  id: StarterPathId;
  labelKey: string;
  d: string;
};

export const MAX_PATH_LENGTH = 50_000;
export const MAX_COMMANDS = 2_500;
export const MIN_PRECISION = 0;
export const MAX_PRECISION = 4;
export const MIN_RDP_TOLERANCE = 0;
export const MAX_RDP_TOLERANCE = 20;
export const MIN_SCALE = 0.01;
export const MAX_SCALE = 100;
export const MAX_TRANSLATE = 100_000;

export const DEFAULT_TRANSFORM_OPTIONS: TransformOptions = {
  mode: 'shortest',
  compact: true,
  roundEnabled: true,
  precision: 2,
  dx: 0,
  dy: 0,
  sx: 1,
  sy: 1,
  normalizeOrigin: false,
  reverse: false,
  rdpTolerance: 0,
};

export const STARTER_PATHS: readonly StarterPath[] = [
  {
    id: 'heart',
    labelKey: 'starterHeart',
    d: 'M12 21.35C12 21.35 3 15.2 3 8.8C3 5.55 5.45 3.5 8.1 3.5C9.8 3.5 11.2 4.35 12 5.6C12.8 4.35 14.2 3.5 15.9 3.5C18.55 3.5 21 5.55 21 8.8C21 15.2 12 21.35 12 21.35Z',
  },
  {
    id: 'lightning',
    labelKey: 'starterLightning',
    d: 'M13.5 2L9.8 7.5L6 13H9.2L11.5 13L10.3 17.6L9.2 22L13.8 16.2L18 11H14.5L12.6 11L13.5 2Z',
  },
  {
    id: 'mapPin',
    labelKey: 'starterMapPin',
    d: 'M12 2C7.58 2 4 5.58 4 10c0 5.25 8 12 8 12s8-6.75 8-12c0-4.42-3.58-8-8-8ZM12 7a3 3 0 013 3 3 3 0 01-3 3 3 3 0 01-3-3 3 3 0 013-3Z',
  },
  {
    id: 'paperPlane',
    labelKey: 'starterPaperPlane',
    d: 'M21 3L3 10.5L10 13.5L13.5 21L21 3ZM10 13.5L21 3',
  },
  {
    id: 'windingStar',
    labelKey: 'starterWindingStar',
    d: 'M12 2L13.3 5.2L14.8 8.6L18.4 8.9L22 9.2L19.1 11.7L16.5 13.9L17.4 17.5L18.2 21L15.1 19.1L12 17.3L8.9 19.1L5.8 21L6.6 17.5L7.5 13.9L4.9 11.7L2 9.2L5.6 8.9L9.2 8.6L10.7 5.2L12 2Z',
  },
];

const COMMAND_ARITY: Record<CommandLetter, number> = {
  M: 2,
  L: 2,
  H: 1,
  V: 1,
  C: 6,
  S: 4,
  Q: 4,
  T: 2,
  A: 7,
  Z: 0,
};

const VALID_COMMAND_CHARS = new Set<string>([
  'M', 'm', 'L', 'l', 'H', 'h', 'V', 'v',
  'C', 'c', 'S', 's', 'Q', 'q', 'T', 't',
  'A', 'a', 'Z', 'z',
]);

const COMMAND_KEYS: readonly CommandLetter[] = ['M', 'L', 'H', 'V', 'C', 'S', 'Q', 'T', 'A', 'Z'];

function emptyCounts(): CommandCounts {
  return { M: 0, L: 0, H: 0, V: 0, C: 0, S: 0, Q: 0, T: 0, A: 0, Z: 0 };
}

function isWhitespace(ch: string): boolean {
  return ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r' || ch === '\f';
}

function isDigit(ch: string): boolean {
  return ch >= '0' && ch <= '9';
}

function cleanZero(n: number): number {
  return Object.is(n, -0) || Math.abs(n) === 0 ? 0 : n;
}

function roundValue(n: number, precision: number): number {
  const factor = Math.pow(10, precision);
  const rounded = Math.round((n + Number.EPSILON * (n >= 0 ? 1 : -1)) * factor) / factor;
  return cleanZero(rounded);
}

function skipWs(src: string, idx: number): number {
  while (idx < src.length && isWhitespace(src[idx])) idx++;
  return idx;
}

function skipWsAndOptionalComma(src: string, idx: number): number {
  let i = skipWs(src, idx);
  if (i < src.length && src[i] === ',') {
    i = skipWs(src, i + 1);
  }
  return i;
}

function readNumber(src: string, start: number): { ok: true; value: number; next: number } | { ok: false; error: PathError } {
  const len = src.length;
  let i = start;

  if (i >= len) {
    return { ok: false, error: { code: 'MISSING_ARGUMENTS', position: start } };
  }

  if (src[i] === '+' || src[i] === '-') {
    i++;
  }

  let hasIntDigits = false;
  while (i < len && isDigit(src[i])) {
    hasIntDigits = true;
    i++;
  }

  let hasFracDigits = false;
  if (i < len && src[i] === '.') {
    i++;
    while (i < len && isDigit(src[i])) {
      hasFracDigits = true;
      i++;
    }
  }

  if (!hasIntDigits && !hasFracDigits) {
    return {
      ok: false,
      error: { code: 'INVALID_NUMBER', position: start, token: src.slice(start, start + 12) },
    };
  }

  if (i < len && (src[i] === 'e' || src[i] === 'E')) {
    const expStart = i;
    i++;
    if (i < len && (src[i] === '+' || src[i] === '-')) {
      i++;
    }
    let hasExpDigits = false;
    while (i < len && isDigit(src[i])) {
      hasExpDigits = true;
      i++;
    }
    if (!hasExpDigits) {
      return {
        ok: false,
        error: {
          code: 'INVALID_NUMBER',
          position: expStart,
          token: src.slice(start, i + 4),
        },
      };
    }
  }

  const raw = src.slice(start, i);
  const value = Number(raw);
  if (!Number.isFinite(value)) {
    return {
      ok: false,
      error: { code: 'INVALID_NUMBER', position: start, token: raw },
    };
  }

  return { ok: true, value: cleanZero(value), next: i };
}

function readArcFlag(src: string, start: number): { ok: true; value: 0 | 1; next: number } | { ok: false; error: PathError } {
  if (start >= src.length) {
    return { ok: false, error: { code: 'MISSING_ARGUMENTS', position: start } };
  }
  const ch = src[start];
  if (ch === '0' || ch === '1') {
    return { ok: true, value: ch === '0' ? 0 : 1, next: start + 1 };
  }
  return {
    ok: false,
    error: { code: 'INVALID_ARC_FLAG', position: start, token: ch },
  };
}

function canStartNumber(src: string, idx: number): boolean {
  if (idx >= src.length) return false;
  const ch = src[idx];
  return isDigit(ch) || ch === '+' || ch === '-' || ch === '.';
}

function angleBetween(ux: number, uy: number, vx: number, vy: number): number {
  const dot = ux * vx + uy * vy;
  const len = Math.sqrt((ux * ux + uy * uy) * (vx * vx + vy * vy));
  if (len === 0) return 0;
  let ratio = dot / len;
  if (ratio > 1) ratio = 1;
  if (ratio < -1) ratio = -1;
  const ang = Math.acos(ratio);
  return ux * vy - uy * vx < 0 ? -ang : ang;
}

export function computeArcGeometry(
  start: Point,
  rxRaw: number,
  ryRaw: number,
  xAxisRotationDeg: number,
  largeArcFlag: 0 | 1,
  sweepFlag: 0 | 1,
  end: Point,
): ArcGeometry {
  const rxAbs = Math.abs(rxRaw);
  const ryAbs = Math.abs(ryRaw);
  const dx = start.x - end.x;
  const dy = start.y - end.y;

  if (rxAbs === 0 || ryAbs === 0 || (Math.abs(dx) < 1e-12 && Math.abs(dy) < 1e-12)) {
    return {
      rx: rxAbs,
      ry: ryAbs,
      clampedRx: rxAbs,
      clampedRy: ryAbs,
      xAxisRotation: xAxisRotationDeg,
      largeArcFlag,
      sweepFlag,
      cx: (start.x + end.x) / 2,
      cy: (start.y + end.y) / 2,
      startAngle: 0,
      deltaAngle: 0,
      degenerate: true,
    };
  }

  const phi = (xAxisRotationDeg * Math.PI) / 180;
  const cosPhi = Math.cos(phi);
  const sinPhi = Math.sin(phi);

  const halfDx = dx / 2;
  const halfDy = dy / 2;
  const x1p = cosPhi * halfDx + sinPhi * halfDy;
  const y1p = -sinPhi * halfDx + cosPhi * halfDy;

  let rx = rxAbs;
  let ry = ryAbs;
  const lambda = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
  if (lambda > 1) {
    const scale = Math.sqrt(lambda);
    rx *= scale;
    ry *= scale;
  }

  const rx2 = rx * rx;
  const ry2 = ry * ry;
  const x1p2 = x1p * x1p;
  const y1p2 = y1p * y1p;

  const num = Math.max(0, rx2 * ry2 - rx2 * y1p2 - ry2 * x1p2);
  const den = rx2 * y1p2 + ry2 * x1p2;
  const factor = den === 0 ? 0 : (largeArcFlag === sweepFlag ? -1 : 1) * Math.sqrt(num / den);

  const cxp = (factor * rx * y1p) / ry;
  const cyp = (factor * -ry * x1p) / rx;

  const cx = cosPhi * cxp - sinPhi * cyp + (start.x + end.x) / 2;
  const cy = sinPhi * cxp + cosPhi * cyp + (start.y + end.y) / 2;

  const ux = (x1p - cxp) / rx;
  const uy = (y1p - cyp) / ry;
  const vx = (-x1p - cxp) / rx;
  const vy = (-y1p - cyp) / ry;

  const startAngle = angleBetween(1, 0, ux, uy);
  let deltaAngle = angleBetween(ux, uy, vx, vy);

  if (sweepFlag === 0 && deltaAngle > 0) {
    deltaAngle -= Math.PI * 2;
  } else if (sweepFlag === 1 && deltaAngle < 0) {
    deltaAngle += Math.PI * 2;
  }

  return {
    rx: rxAbs,
    ry: ryAbs,
    clampedRx: rx,
    clampedRy: ry,
    xAxisRotation: xAxisRotationDeg,
    largeArcFlag,
    sweepFlag,
    cx: cleanZero(cx),
    cy: cleanZero(cy),
    startAngle,
    deltaAngle,
    degenerate: false,
  };
}

function pointOnArc(geo: ArcGeometry, theta: number): Point {
  const phi = (geo.xAxisRotation * Math.PI) / 180;
  const cosPhi = Math.cos(phi);
  const sinPhi = Math.sin(phi);
  const cosT = Math.cos(theta);
  const sinT = Math.sin(theta);
  return {
    x: geo.cx + cosPhi * geo.clampedRx * cosT - sinPhi * geo.clampedRy * sinT,
    y: geo.cy + sinPhi * geo.clampedRx * cosT + cosPhi * geo.clampedRy * sinT,
  };
}

function isAngleInSweep(angle: number, startAngle: number, deltaAngle: number): boolean {
  const twoPi = Math.PI * 2;
  const norm = (a: number) => ((a % twoPi) + twoPi) % twoPi;
  if (deltaAngle >= 0) {
    const rel = norm(angle - startAngle);
    return rel <= deltaAngle + 1e-9;
  }
  const rel = norm(startAngle - angle);
  return rel <= Math.abs(deltaAngle) + 1e-9;
}

function cubicAt(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const mt = 1 - t;
  return mt * mt * mt * p0 + 3 * mt * mt * t * p1 + 3 * mt * t * t * p2 + t * t * t * p3;
}

function quadAt(p0: number, p1: number, p2: number, t: number): number {
  const mt = 1 - t;
  return mt * mt * p0 + 2 * mt * t * p1 + t * t * p2;
}

function solveCubicExtrema(p0: number, p1: number, p2: number, p3: number): number[] {
  const a = -3 * p0 + 9 * p1 - 9 * p2 + 3 * p3;
  const b = 6 * p0 - 12 * p1 + 6 * p2;
  const c = 3 * (p1 - p0);
  const roots: number[] = [];

  if (Math.abs(a) < 1e-12) {
    if (Math.abs(b) > 1e-12) {
      const t = -c / b;
      if (t > 0 && t < 1) roots.push(t);
    }
    return roots;
  }

  const disc = b * b - 4 * a * c;
  if (disc < 0) return roots;
  const sqrtDisc = Math.sqrt(disc);
  const t1 = (-b + sqrtDisc) / (2 * a);
  const t2 = (-b - sqrtDisc) / (2 * a);
  if (t1 > 0 && t1 < 1) roots.push(t1);
  if (t2 > 0 && t2 < 1 && Math.abs(t2 - t1) > 1e-12) roots.push(t2);
  return roots;
}

function solveQuadExtremum(p0: number, p1: number, p2: number): number[] {
  const denom = p0 - 2 * p1 + p2;
  if (Math.abs(denom) < 1e-12) return [];
  const t = (p0 - p1) / denom;
  return t > 0 && t < 1 ? [t] : [];
}

function sampleSegmentLength(cmd: PathCommand): number {
  if (cmd.type === 'M' || (cmd.type === 'Z' && cmd.start.x === cmd.end.x && cmd.start.y === cmd.end.y)) {
    return 0;
  }
  if (cmd.type === 'L' || cmd.type === 'H' || cmd.type === 'V' || cmd.type === 'Z') {
    return Math.hypot(cmd.end.x - cmd.start.x, cmd.end.y - cmd.start.y);
  }
  if (cmd.type === 'C' || cmd.type === 'S') {
    const [c1, c2] = cmd.controlPoints;
    const steps = 16;
    let total = 0;
    let px = cmd.start.x;
    let py = cmd.start.y;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const nx = cubicAt(cmd.start.x, c1.x, c2.x, cmd.end.x, t);
      const ny = cubicAt(cmd.start.y, c1.y, c2.y, cmd.end.y, t);
      total += Math.hypot(nx - px, ny - py);
      px = nx;
      py = ny;
    }
    return total;
  }
  if (cmd.type === 'Q' || cmd.type === 'T') {
    const [q1] = cmd.controlPoints;
    const steps = 12;
    let total = 0;
    let px = cmd.start.x;
    let py = cmd.start.y;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const nx = quadAt(cmd.start.x, q1.x, cmd.end.x, t);
      const ny = quadAt(cmd.start.y, q1.y, cmd.end.y, t);
      total += Math.hypot(nx - px, ny - py);
      px = nx;
      py = ny;
    }
    return total;
  }
  if (cmd.type === 'A') {
    const geo = cmd.arcInfo;
    if (!geo || geo.degenerate) {
      return Math.hypot(cmd.end.x - cmd.start.x, cmd.end.y - cmd.start.y);
    }
    const steps = Math.max(12, Math.ceil((Math.abs(geo.deltaAngle) / Math.PI) * 16));
    let total = 0;
    let prev = cmd.start;
    for (let i = 1; i <= steps; i++) {
      const t = geo.startAngle + (geo.deltaAngle * i) / steps;
      const next = pointOnArc(geo, t);
      total += Math.hypot(next.x - prev.x, next.y - prev.y);
      prev = next;
    }
    return total;
  }
  return 0;
}

export function computeBBox(commands: readonly PathCommand[]): BoundingBox {
  if (commands.length === 0) {
    return { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, height: 0 };
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const include = (x: number, y: number) => {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  };

  for (const cmd of commands) {
    if (cmd.type === 'M') {
      include(cmd.end.x, cmd.end.y);
      continue;
    }
    include(cmd.start.x, cmd.start.y);
    include(cmd.end.x, cmd.end.y);

    if (cmd.type === 'C' || cmd.type === 'S') {
      const [c1, c2] = cmd.controlPoints;
      for (const t of solveCubicExtrema(cmd.start.x, c1.x, c2.x, cmd.end.x)) {
        include(cubicAt(cmd.start.x, c1.x, c2.x, cmd.end.x, t), cmd.start.y);
      }
      for (const t of solveCubicExtrema(cmd.start.y, c1.y, c2.y, cmd.end.y)) {
        include(cmd.start.x, cubicAt(cmd.start.y, c1.y, c2.y, cmd.end.y, t));
      }
    } else if (cmd.type === 'Q' || cmd.type === 'T') {
      const [q1] = cmd.controlPoints;
      for (const t of solveQuadExtremum(cmd.start.x, q1.x, cmd.end.x)) {
        include(quadAt(cmd.start.x, q1.x, cmd.end.x, t), cmd.start.y);
      }
      for (const t of solveQuadExtremum(cmd.start.y, q1.y, cmd.end.y)) {
        include(cmd.start.x, quadAt(cmd.start.y, q1.y, cmd.end.y, t));
      }
    } else if (cmd.type === 'A' && cmd.arcInfo && !cmd.arcInfo.degenerate) {
      const geo = cmd.arcInfo;
      const phi = (geo.xAxisRotation * Math.PI) / 180;
      const tanPhi = Math.tan(phi);
      const candidates: number[] = [];

      if (Math.abs(Math.cos(phi)) < 1e-12) {
        candidates.push(Math.PI / 2, -Math.PI / 2, 0, Math.PI);
      } else {
        const tx = Math.atan((-geo.clampedRy / geo.clampedRx) * tanPhi);
        candidates.push(tx, tx + Math.PI);
        if (Math.abs(tanPhi) < 1e-12) {
          candidates.push(Math.PI / 2, -Math.PI / 2);
        } else {
          const ty = Math.atan((geo.clampedRy / geo.clampedRx) / tanPhi);
          candidates.push(ty, ty + Math.PI);
        }
      }

      for (const angle of candidates) {
        if (isAngleInSweep(angle, geo.startAngle, geo.deltaAngle)) {
          const p = pointOnArc(geo, angle);
          include(p.x, p.y);
        }
      }
    }
  }

  if (!Number.isFinite(minX)) {
    return { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, height: 0 };
  }

  return {
    minX: cleanZero(minX),
    minY: cleanZero(minY),
    maxX: cleanZero(maxX),
    maxY: cleanZero(maxY),
    width: cleanZero(maxX - minX),
    height: cleanZero(maxY - minY),
  };
}

type RawTokenCommand = {
  code: RawCommandLetter;
  args: number[];
};

function buildParsedPath(rawCommands: readonly RawTokenCommand[]): ParsedPath {
  const commands: PathCommand[] = [];
  const counts = emptyCounts();
  let cur: Point = { x: 0, y: 0 };
  let subpathStart: Point = { x: 0, y: 0 };
  let lastCubicCtrl: Point | null = null;
  let lastQuadCtrl: Point | null = null;
  let prevType: CommandLetter | null = null;
  let subpathCount = 0;
  let closedCount = 0;
  let lengthApprox = 0;
  let hasArcs = false;
  let hasCurves = false;
  let polylineVertexCount = 0;

  for (let i = 0; i < rawCommands.length; i++) {
    const raw = rawCommands[i];
    const type = raw.code.toUpperCase() as CommandLetter;
    const relative = raw.code !== type;
    const start: Point = { x: cur.x, y: cur.y };
    let end: Point = { x: cur.x, y: cur.y };
    let absArgs: number[] = [];
    let relArgs: number[] = [];
    let controlPoints: Point[] = [];
    let handles: HandleLine[] = [];
    let arcInfo: ArcGeometry | undefined;

    counts[type] += 1;

    switch (type) {
      case 'M': {
        const x = relative ? cur.x + raw.args[0] : raw.args[0];
        const y = relative ? cur.y + raw.args[1] : raw.args[1];
        end = { x: cleanZero(x), y: cleanZero(y) };
        absArgs = [end.x, end.y];
        relArgs = [cleanZero(end.x - start.x), cleanZero(end.y - start.y)];
        cur = end;
        subpathStart = end;
        subpathCount += 1;
        lastCubicCtrl = null;
        lastQuadCtrl = null;
        break;
      }
      case 'L': {
        const x = relative ? cur.x + raw.args[0] : raw.args[0];
        const y = relative ? cur.y + raw.args[1] : raw.args[1];
        end = { x: cleanZero(x), y: cleanZero(y) };
        absArgs = [end.x, end.y];
        relArgs = [cleanZero(end.x - start.x), cleanZero(end.y - start.y)];
        cur = end;
        lastCubicCtrl = null;
        lastQuadCtrl = null;
        polylineVertexCount += 1;
        break;
      }
      case 'H': {
        const x = relative ? cur.x + raw.args[0] : raw.args[0];
        end = { x: cleanZero(x), y: cur.y };
        absArgs = [end.x];
        relArgs = [cleanZero(end.x - start.x)];
        cur = end;
        lastCubicCtrl = null;
        lastQuadCtrl = null;
        polylineVertexCount += 1;
        break;
      }
      case 'V': {
        const y = relative ? cur.y + raw.args[0] : raw.args[0];
        end = { x: cur.x, y: cleanZero(y) };
        absArgs = [end.y];
        relArgs = [cleanZero(end.y - start.y)];
        cur = end;
        lastCubicCtrl = null;
        lastQuadCtrl = null;
        polylineVertexCount += 1;
        break;
      }
      case 'C': {
        const c1x = relative ? cur.x + raw.args[0] : raw.args[0];
        const c1y = relative ? cur.y + raw.args[1] : raw.args[1];
        const c2x = relative ? cur.x + raw.args[2] : raw.args[2];
        const c2y = relative ? cur.y + raw.args[3] : raw.args[3];
        const ex = relative ? cur.x + raw.args[4] : raw.args[4];
        const ey = relative ? cur.y + raw.args[5] : raw.args[5];
        const c1: Point = { x: cleanZero(c1x), y: cleanZero(c1y) };
        const c2: Point = { x: cleanZero(c2x), y: cleanZero(c2y) };
        end = { x: cleanZero(ex), y: cleanZero(ey) };
        absArgs = [c1.x, c1.y, c2.x, c2.y, end.x, end.y];
        relArgs = [
          cleanZero(c1.x - start.x),
          cleanZero(c1.y - start.y),
          cleanZero(c2.x - start.x),
          cleanZero(c2.y - start.y),
          cleanZero(end.x - start.x),
          cleanZero(end.y - start.y),
        ];
        controlPoints = [c1, c2];
        handles = [
          { anchor: start, control: c1 },
          { anchor: end, control: c2 },
        ];
        cur = end;
        lastCubicCtrl = c2;
        lastQuadCtrl = null;
        hasCurves = true;
        break;
      }
      case 'S': {
        const c1: Point =
          (prevType === 'C' || prevType === 'S') && lastCubicCtrl
            ? {
                x: cleanZero(2 * cur.x - lastCubicCtrl.x),
                y: cleanZero(2 * cur.y - lastCubicCtrl.y),
              }
            : { x: cur.x, y: cur.y };
        const c2x = relative ? cur.x + raw.args[0] : raw.args[0];
        const c2y = relative ? cur.y + raw.args[1] : raw.args[1];
        const ex = relative ? cur.x + raw.args[2] : raw.args[2];
        const ey = relative ? cur.y + raw.args[3] : raw.args[3];
        const c2: Point = { x: cleanZero(c2x), y: cleanZero(c2y) };
        end = { x: cleanZero(ex), y: cleanZero(ey) };
        absArgs = [c2.x, c2.y, end.x, end.y];
        relArgs = [
          cleanZero(c2.x - start.x),
          cleanZero(c2.y - start.y),
          cleanZero(end.x - start.x),
          cleanZero(end.y - start.y),
        ];
        controlPoints = [c1, c2];
        handles = [
          { anchor: start, control: c1 },
          { anchor: end, control: c2 },
        ];
        cur = end;
        lastCubicCtrl = c2;
        lastQuadCtrl = null;
        hasCurves = true;
        break;
      }
      case 'Q': {
        const qx = relative ? cur.x + raw.args[0] : raw.args[0];
        const qy = relative ? cur.y + raw.args[1] : raw.args[1];
        const ex = relative ? cur.x + raw.args[2] : raw.args[2];
        const ey = relative ? cur.y + raw.args[3] : raw.args[3];
        const q1: Point = { x: cleanZero(qx), y: cleanZero(qy) };
        end = { x: cleanZero(ex), y: cleanZero(ey) };
        absArgs = [q1.x, q1.y, end.x, end.y];
        relArgs = [
          cleanZero(q1.x - start.x),
          cleanZero(q1.y - start.y),
          cleanZero(end.x - start.x),
          cleanZero(end.y - start.y),
        ];
        controlPoints = [q1];
        handles = [
          { anchor: start, control: q1 },
          { anchor: end, control: q1 },
        ];
        cur = end;
        lastQuadCtrl = q1;
        lastCubicCtrl = null;
        hasCurves = true;
        break;
      }
      case 'T': {
        const q1: Point =
          (prevType === 'Q' || prevType === 'T') && lastQuadCtrl
            ? {
                x: cleanZero(2 * cur.x - lastQuadCtrl.x),
                y: cleanZero(2 * cur.y - lastQuadCtrl.y),
              }
            : { x: cur.x, y: cur.y };
        const ex = relative ? cur.x + raw.args[0] : raw.args[0];
        const ey = relative ? cur.y + raw.args[1] : raw.args[1];
        end = { x: cleanZero(ex), y: cleanZero(ey) };
        absArgs = [end.x, end.y];
        relArgs = [cleanZero(end.x - start.x), cleanZero(end.y - start.y)];
        controlPoints = [q1];
        handles = [
          { anchor: start, control: q1 },
          { anchor: end, control: q1 },
        ];
        cur = end;
        lastQuadCtrl = q1;
        lastCubicCtrl = null;
        hasCurves = true;
        break;
      }
      case 'A': {
        const rx = raw.args[0];
        const ry = raw.args[1];
        const rot = raw.args[2];
        const largeArc: 0 | 1 = raw.args[3] ? 1 : 0;
        const sweep: 0 | 1 = raw.args[4] ? 1 : 0;
        const ex = relative ? cur.x + raw.args[5] : raw.args[5];
        const ey = relative ? cur.y + raw.args[6] : raw.args[6];
        end = { x: cleanZero(ex), y: cleanZero(ey) };
        absArgs = [Math.abs(rx), Math.abs(ry), rot, largeArc, sweep, end.x, end.y];
        relArgs = [
          Math.abs(rx),
          Math.abs(ry),
          rot,
          largeArc,
          sweep,
          cleanZero(end.x - start.x),
          cleanZero(end.y - start.y),
        ];
        arcInfo = computeArcGeometry(start, rx, ry, rot, largeArc, sweep, end);
        cur = end;
        lastCubicCtrl = null;
        lastQuadCtrl = null;
        hasArcs = true;
        break;
      }
      case 'Z': {
        end = { x: subpathStart.x, y: subpathStart.y };
        absArgs = [];
        relArgs = [];
        cur = end;
        closedCount += 1;
        lastCubicCtrl = null;
        lastQuadCtrl = null;
        break;
      }
    }

    const cmd: PathCommand = {
      index: i,
      code: raw.code,
      type,
      relative,
      args: raw.args.slice(),
      absArgs,
      relArgs,
      start,
      end,
      controlPoints,
      handles,
      arcInfo,
    };
    lengthApprox += sampleSegmentLength(cmd);
    commands.push(cmd);
    prevType = type;
  }

  return {
    commands,
    subpathCount,
    closedCount,
    bbox: computeBBox(commands),
    counts,
    lengthApprox: cleanZero(lengthApprox),
    hasArcs,
    hasCurves,
    polylineVertexCount,
  };
}

export function parsePath(input: string): ParseResult {
  const trimmed = input.trim();
  if (!trimmed) {
    return { ok: false, error: { code: 'EMPTY_INPUT', position: 0 } };
  }
  if (trimmed.length > MAX_PATH_LENGTH) {
    return { ok: false, error: { code: 'TOO_LONG', position: MAX_PATH_LENGTH } };
  }

  const rawCommands: RawTokenCommand[] = [];
  let i = 0;
  const len = trimmed.length;
  let currentCmd: RawCommandLetter | null = null;

  while (i < len) {
    i = skipWs(trimmed, i);
    if (i >= len) break;

    const ch = trimmed[i];

    if ((ch >= 'A' && ch <= 'Z') || (ch >= 'a' && ch <= 'z')) {
      if (!VALID_COMMAND_CHARS.has(ch)) {
        return { ok: false, error: { code: 'INVALID_COMMAND', position: i, token: ch } };
      }
      currentCmd = ch as RawCommandLetter;
      if (rawCommands.length === 0 && currentCmd !== 'M' && currentCmd !== 'm') {
        return { ok: false, error: { code: 'MISSING_FIRST_MOVETO', position: i, token: ch } };
      }
      i++;

      const type = currentCmd.toUpperCase() as CommandLetter;
      if (type === 'Z') {
        rawCommands.push({ code: currentCmd, args: [] });
        if (rawCommands.length > MAX_COMMANDS) {
          return { ok: false, error: { code: 'TOO_MANY_COMMANDS', position: i } };
        }
        currentCmd = null;
        continue;
      }

      i = skipWs(trimmed, i);
      if (i >= len || !canStartNumber(trimmed, i)) {
        return { ok: false, error: { code: 'MISSING_ARGUMENTS', position: i, token: currentCmd } };
      }
    } else if (currentCmd === null) {
      if (rawCommands.length === 0) {
        return { ok: false, error: { code: 'MISSING_FIRST_MOVETO', position: i, token: ch } };
      }
      return { ok: false, error: { code: 'TRAILING_TOKENS', position: i, token: trimmed.slice(i, i + 12) } };
    }

    const type = currentCmd.toUpperCase() as CommandLetter;
    const arity = COMMAND_ARITY[type];
    const args: number[] = [];

    for (let a = 0; a < arity; a++) {
      if (a > 0) {
        i = skipWsAndOptionalComma(trimmed, i);
      } else {
        i = skipWs(trimmed, i);
      }

      if (type === 'A' && (a === 3 || a === 4)) {
        const flagRes = readArcFlag(trimmed, i);
        if (!flagRes.ok) return flagRes;
        args.push(flagRes.value);
        i = flagRes.next;
      } else {
        const numRes = readNumber(trimmed, i);
        if (!numRes.ok) return numRes;
        args.push(numRes.value);
        i = numRes.next;
      }
    }

    rawCommands.push({ code: currentCmd, args });
    if (rawCommands.length > MAX_COMMANDS) {
      return { ok: false, error: { code: 'TOO_MANY_COMMANDS', position: i } };
    }

    // Per SVG specification, implicit repeated coordinate pairs after M/m become L/l.
    if (currentCmd === 'M') currentCmd = 'L';
    else if (currentCmd === 'm') currentCmd = 'l';

    const afterPair = skipWs(trimmed, i);
    if (afterPair < len && trimmed[afterPair] === ',') {
      const afterComma = skipWs(trimmed, afterPair + 1);
      if (afterComma < len && canStartNumber(trimmed, afterComma)) {
        i = afterComma;
        continue;
      }
      return { ok: false, error: { code: 'TRAILING_TOKENS', position: afterPair, token: ',' } };
    }
    i = afterPair;
  }

  if (rawCommands.length === 0) {
    return { ok: false, error: { code: 'EMPTY_INPUT', position: 0 } };
  }

  return { ok: true, value: buildParsedPath(rawCommands) };
}

export function formatCoord(n: number, precision: number | null, compact: boolean): string {
  const val = precision === null ? cleanZero(n) : roundValue(n, precision);
  let s =
    precision === null
      ? Number.isInteger(val)
        ? String(val)
        : String(Number(val.toPrecision(12)))
      : val.toFixed(precision).replace(/\.?0+$/, '');

  if (s === '-0' || s === '') s = '0';

  if (compact) {
    if (s.startsWith('0.')) s = s.slice(1);
    else if (s.startsWith('-0.')) s = '-' + s.slice(2);
  }

  return s;
}

function needsSeparator(prevToken: string, nextToken: string): boolean {
  if (!prevToken) return false;
  if (nextToken.startsWith('-')) return false;
  if (nextToken.startsWith('.') && prevToken.includes('.')) return false;
  return true;
}

function joinArgs(tokens: readonly string[], isArc: boolean, compact: boolean): string {
  if (tokens.length === 0) return '';
  if (!compact) return tokens.join(' ');

  let out = '';
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (i === 0) {
      out = tok;
      continue;
    }
    // Compact SVG arc flags: emit 0/1 directly with no delimiter after arg index 3 (flag1) or arg index 4 (flag2).
    if (isArc && (i === 4 || i === 5)) {
      out += tok;
      continue;
    }
    out += (needsSeparator(tokens[i - 1], tok) ? ' ' : '') + tok;
  }
  return out;
}

export function serializeCommands(
  commands: readonly PathCommand[],
  options: {
    mode: 'original' | 'absolute' | 'relative';
    precision: number | null;
    compact: boolean;
  },
): string {
  const { mode, precision, compact } = options;
  const parts: string[] = [];
  let prevEmitCode: RawCommandLetter | null = null;

  for (let i = 0; i < commands.length; i++) {
    const cmd = commands[i];
    let useRel: boolean;
    if (i === 0 && cmd.type === 'M') {
      useRel = false;
    } else if (mode === 'original') {
      useRel = cmd.relative;
    } else {
      useRel = mode === 'relative';
    }

    const emitCode: RawCommandLetter =
      cmd.type === 'Z'
        ? (mode === 'original' ? cmd.code : useRel ? 'z' : 'Z')
        : ((useRel ? cmd.type.toLowerCase() : cmd.type) as RawCommandLetter);

    const nums = useRel ? cmd.relArgs : cmd.absArgs;
    const isArc = cmd.type === 'A';
    const tokens = nums.map((n, argIdx) => {
      if (isArc && (argIdx === 3 || argIdx === 4)) {
        return n ? '1' : '0';
      }
      return formatCoord(n, precision, compact);
    });

    const argsText = joinArgs(tokens, isArc, compact);

    // Implicit repeated command letter elision in compact mode (after M/m, repeated L/l can omit letter).
    const canOmitLetter =
      compact &&
      emitCode !== 'Z' &&
      emitCode !== 'z' &&
      emitCode !== 'M' &&
      emitCode !== 'm' &&
      ((prevEmitCode === emitCode) ||
        (prevEmitCode === 'M' && emitCode === 'L') ||
        (prevEmitCode === 'm' && emitCode === 'l'));

    if (canOmitLetter && parts.length > 0) {
      const prevChunk = parts[parts.length - 1];
      const prevNumMatch = prevChunk.match(/(-?(?:\d*\.\d+|\d+)(?:[eE][+-]?\d+)?)$/);
      const prevLastToken = prevNumMatch ? prevNumMatch[1] : '';
      const sep = tokens.length > 0 && needsSeparator(prevLastToken, tokens[0]) ? ' ' : '';
      parts[parts.length - 1] = prevChunk + sep + argsText;
    } else if (compact) {
      parts.push(emitCode + argsText);
    } else {
      parts.push(argsText ? `${emitCode} ${argsText}` : emitCode);
    }

    prevEmitCode = emitCode;
  }

  return compact ? parts.join('') : parts.join(' ');
}

function scaleEllipse(
  rx: number,
  ry: number,
  rotDeg: number,
  sx: number,
  sy: number,
): { rx: number; ry: number; rotDeg: number } {
  const rxAbs = Math.abs(rx);
  const ryAbs = Math.abs(ry);
  if (rxAbs === 0 || ryAbs === 0) {
    return { rx: rxAbs * Math.abs(sx), ry: ryAbs * Math.abs(sy), rotDeg };
  }
  if (Math.abs(sx - sy) < 1e-12) {
    return { rx: cleanZero(rxAbs * Math.abs(sx)), ry: cleanZero(ryAbs * Math.abs(sy)), rotDeg: cleanZero(rotDeg) };
  }

  const phi = (rotDeg * Math.PI) / 180;
  const c = Math.cos(phi);
  const s = Math.sin(phi);

  // Transform ellipse semi-axis vectors by diag(sx, sy), then recover principal axes via Gram matrix.
  const u1x = rxAbs * c * sx;
  const u1y = rxAbs * s * sy;
  const u2x = -ryAbs * s * sx;
  const u2y = ryAbs * c * sy;

  const a = u1x * u1x + u2x * u2x;
  const b = u1x * u1y + u2x * u2y;
  const d = u1y * u1y + u2y * u2y;

  const trace = a + d;
  const diff = a - d;
  const root = Math.sqrt(diff * diff + 4 * b * b);
  const lam1 = Math.max(0, (trace + root) / 2);
  const lam2 = Math.max(0, (trace - root) / 2);

  const newRotRad = Math.abs(b) < 1e-12 && a >= d ? 0 : 0.5 * Math.atan2(2 * b, diff);
  return {
    rx: cleanZero(Math.sqrt(lam1)),
    ry: cleanZero(Math.sqrt(lam2)),
    rotDeg: cleanZero((newRotRad * 180) / Math.PI),
  };
}

function affineRawCommands(
  commands: readonly PathCommand[],
  sx: number,
  sy: number,
  dx: number,
  dy: number,
): RawTokenCommand[] {
  const tx = (x: number) => cleanZero(x * sx + dx);
  const ty = (y: number) => cleanZero(y * sy + dy);

  const result: RawTokenCommand[] = [];
  for (const cmd of commands) {
    const code = cmd.type;
    switch (cmd.type) {
      case 'M':
      case 'L':
      case 'T':
        result.push({ code, args: [tx(cmd.end.x), ty(cmd.end.y)] });
        break;
      case 'H':
        result.push({ code, args: [tx(cmd.end.x)] });
        break;
      case 'V':
        result.push({ code, args: [ty(cmd.end.y)] });
        break;
      case 'C':
        result.push({
          code,
          args: [
            tx(cmd.absArgs[0]),
            ty(cmd.absArgs[1]),
            tx(cmd.absArgs[2]),
            ty(cmd.absArgs[3]),
            tx(cmd.absArgs[4]),
            ty(cmd.absArgs[5]),
          ],
        });
        break;
      case 'S':
      case 'Q':
        result.push({
          code,
          args: [
            tx(cmd.absArgs[0]),
            ty(cmd.absArgs[1]),
            tx(cmd.absArgs[2]),
            ty(cmd.absArgs[3]),
          ],
        });
        break;
      case 'A': {
        const scaled = scaleEllipse(cmd.absArgs[0], cmd.absArgs[1], cmd.absArgs[2], sx, sy);
        const flip = sx * sy < 0 ? 1 : 0;
        const sweep = flip ? (cmd.absArgs[4] ? 0 : 1) : cmd.absArgs[4];
        result.push({
          code,
          args: [
            scaled.rx,
            scaled.ry,
            scaled.rotDeg,
            cmd.absArgs[3],
            sweep,
            tx(cmd.absArgs[5]),
            ty(cmd.absArgs[6]),
          ],
        });
        break;
      }
      case 'Z':
        result.push({ code: 'Z', args: [] });
        break;
    }
  }
  return result;
}

export function translatePath(commands: readonly PathCommand[], dx: number, dy: number): PathCommand[] {
  return buildParsedPath(affineRawCommands(commands, 1, 1, dx, dy)).commands;
}

export function scalePath(commands: readonly PathCommand[], sx: number, sy: number): PathCommand[] {
  return buildParsedPath(affineRawCommands(commands, sx, sy, 0, 0)).commands;
}

export function normalizePathOrigin(commands: readonly PathCommand[]): PathCommand[] {
  const bbox = computeBBox(commands);
  return translatePath(commands, -bbox.minX, -bbox.minY);
}

function splitIntoSubpaths(commands: readonly PathCommand[]): PathCommand[][] {
  const subpaths: PathCommand[][] = [];
  let current: PathCommand[] = [];
  for (const cmd of commands) {
    if (cmd.type === 'M' && current.length > 0) {
      subpaths.push(current);
      current = [];
    }
    current.push(cmd);
  }
  if (current.length > 0) subpaths.push(current);
  return subpaths;
}

export function reversePath(commands: readonly PathCommand[]): PathCommand[] {
  const subpaths = splitIntoSubpaths(commands);
  const reversedRaw: RawTokenCommand[] = [];

  for (const sub of subpaths) {
    if (sub.length === 0) continue;
    const isClosed = sub[sub.length - 1].type === 'Z';
    const body = isClosed ? sub.slice(0, -1) : sub;

    if (body.length === 0) continue;
    if (body.length === 1) {
      reversedRaw.push({ code: 'M', args: [body[0].end.x, body[0].end.y] });
      if (isClosed) reversedRaw.push({ code: 'Z', args: [] });
      continue;
    }

    const startPoint = isClosed ? body[0].end : body[body.length - 1].end;
    reversedRaw.push({ code: 'M', args: [startPoint.x, startPoint.y] });

    if (isClosed) {
      const closingDist = Math.hypot(
        body[body.length - 1].end.x - body[0].end.x,
        body[body.length - 1].end.y - body[0].end.y,
      );
      if (closingDist > 1e-9) {
        reversedRaw.push({ code: 'L', args: [body[body.length - 1].end.x, body[body.length - 1].end.y] });
      }
    }

    for (let i = body.length - 1; i >= 1; i--) {
      const cmd = body[i];
      const dest = cmd.start;
      switch (cmd.type) {
        case 'L':
          reversedRaw.push({ code: 'L', args: [dest.x, dest.y] });
          break;
        case 'H':
          reversedRaw.push({ code: 'H', args: [dest.x] });
          break;
        case 'V':
          reversedRaw.push({ code: 'V', args: [dest.y] });
          break;
        case 'C':
        case 'S': {
          const [c1, c2] = cmd.controlPoints;
          reversedRaw.push({ code: 'C', args: [c2.x, c2.y, c1.x, c1.y, dest.x, dest.y] });
          break;
        }
        case 'Q':
        case 'T': {
          const [q1] = cmd.controlPoints;
          reversedRaw.push({ code: 'Q', args: [q1.x, q1.y, dest.x, dest.y] });
          break;
        }
        case 'A': {
          const swept = cmd.absArgs[4] ? 0 : 1;
          reversedRaw.push({
            code: 'A',
            args: [cmd.absArgs[0], cmd.absArgs[1], cmd.absArgs[2], cmd.absArgs[3], swept, dest.x, dest.y],
          });
          break;
        }
      }
    }

    if (isClosed) {
      reversedRaw.push({ code: 'Z', args: [] });
    }
  }

  return buildParsedPath(reversedRaw).commands;
}

function perpendicularDistance(pt: Point, lineStart: Point, lineEnd: Point): number {
  const dx = lineEnd.x - lineStart.x;
  const dy = lineEnd.y - lineStart.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(pt.x - lineStart.x, pt.y - lineStart.y);
  const t = Math.max(0, Math.min(1, ((pt.x - lineStart.x) * dx + (pt.y - lineStart.y) * dy) / lenSq));
  const projX = lineStart.x + t * dx;
  const projY = lineStart.y + t * dy;
  return Math.hypot(pt.x - projX, pt.y - projY);
}

export function rdpSimplifyPoints(points: readonly Point[], tolerance: number): Point[] {
  if (points.length <= 2 || tolerance <= 0) {
    return points.slice();
  }

  let maxDist = -1;
  let maxIdx = 0;
  const start = points[0];
  const end = points[points.length - 1];

  for (let i = 1; i < points.length - 1; i++) {
    const d = perpendicularDistance(points[i], start, end);
    if (d > maxDist) {
      maxDist = d;
      maxIdx = i;
    }
  }

  if (maxDist > tolerance) {
    const left = rdpSimplifyPoints(points.slice(0, maxIdx + 1), tolerance);
    const right = rdpSimplifyPoints(points.slice(maxIdx), tolerance);
    return left.slice(0, -1).concat(right);
  }
  return [start, end];
}

export function simplifyPolylineCommands(
  commands: readonly PathCommand[],
  tolerance: number,
): { commands: PathCommand[]; removedVertices: number } {
  if (tolerance <= 0 || commands.length === 0) {
    return { commands: commands.slice(), removedVertices: 0 };
  }

  const out: RawTokenCommand[] = [];
  let removedVertices = 0;

  let i = 0;
  while (i < commands.length) {
    const cmd = commands[i];
    if (cmd.type === 'L' || cmd.type === 'H' || cmd.type === 'V') {
      const run: PathCommand[] = [cmd];
      let j = i + 1;
      while (j < commands.length) {
        const next = commands[j];
        if (next.type === 'L' || next.type === 'H' || next.type === 'V') {
          run.push(next);
          j++;
        } else {
          break;
        }
      }

      if (run.length >= 2) {
        const pts: Point[] = [run[0].start];
        for (const r of run) pts.push(r.end);
        const simplified = rdpSimplifyPoints(pts, tolerance);
        removedVertices += pts.length - simplified.length;
        for (let k = 1; k < simplified.length; k++) {
          out.push({ code: 'L', args: [simplified[k].x, simplified[k].y] });
        }
        i = j;
        continue;
      }
    }

    out.push({ code: cmd.code, args: cmd.args.slice() });
    i++;
  }

  return {
    commands: buildParsedPath(out).commands,
    removedVertices,
  };
}

export function extractCommandSegmentD(cmd: PathCommand): string {
  const sx = formatCoord(cmd.start.x, 4, false);
  const sy = formatCoord(cmd.start.y, 4, false);
  if (cmd.type === 'M') {
    return `M ${sx} ${sy}`;
  }
  const args = cmd.absArgs
    .map((n, idx) => (cmd.type === 'A' && (idx === 3 || idx === 4) ? (n ? '1' : '0') : formatCoord(n, 4, false)))
    .join(' ');
  if (cmd.type === 'Z') {
    const ex = formatCoord(cmd.end.x, 4, false);
    const ey = formatCoord(cmd.end.y, 4, false);
    return `M ${sx} ${sy} L ${ex} ${ey}`;
  }
  return `M ${sx} ${sy} ${cmd.type} ${args}`;
}

export function computePaddedViewBox(bbox: BoundingBox): {
  minX: number;
  minY: number;
  width: number;
  height: number;
  gridStep: number;
  viewBox: string;
} {
  const rawW = bbox.width > 0 ? bbox.width : 10;
  const rawH = bbox.height > 0 ? bbox.height : 10;
  const maxDim = Math.max(rawW, rawH);
  const pad = maxDim * 0.16;

  const minX = bbox.minX - pad;
  const minY = bbox.minY - pad;
  const width = rawW + pad * 2;
  const height = rawH + pad * 2;

  const rawStep = maxDim / 6;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep || 1)));
  const norm = rawStep / magnitude;
  let nice = 1;
  if (norm >= 5) nice = 5;
  else if (norm >= 2) nice = 2;
  const gridStep = Math.max(1e-6, nice * magnitude);

  return {
    minX,
    minY,
    width,
    height,
    gridStep,
    viewBox: `${formatCoord(minX, 3, false)} ${formatCoord(minY, 3, false)} ${formatCoord(width, 3, false)} ${formatCoord(height, 3, false)}`,
  };
}

function validateTransformOptions(options: TransformOptions): PathError | null {
  if (!Number.isInteger(options.precision) || options.precision < MIN_PRECISION || options.precision > MAX_PRECISION) {
    return { code: 'INVALID_PRECISION' };
  }
  if (!Number.isFinite(options.dx) || !Number.isFinite(options.dy) || Math.abs(options.dx) > MAX_TRANSLATE || Math.abs(options.dy) > MAX_TRANSLATE) {
    return { code: 'INVALID_TRANSLATE' };
  }
  if (
    !Number.isFinite(options.sx) ||
    !Number.isFinite(options.sy) ||
    Math.abs(options.sx) < MIN_SCALE ||
    Math.abs(options.sy) < MIN_SCALE ||
    Math.abs(options.sx) > MAX_SCALE ||
    Math.abs(options.sy) > MAX_SCALE
  ) {
    return { code: 'INVALID_SCALE' };
  }
  if (!Number.isFinite(options.rdpTolerance) || options.rdpTolerance < MIN_RDP_TOLERANCE || options.rdpTolerance > MAX_RDP_TOLERANCE) {
    return { code: 'INVALID_TOLERANCE' };
  }
  return null;
}

function utf8Length(text: string): number {
  return new TextEncoder().encode(text).length;
}

export function transformPath(sourceD: string, options: TransformOptions): TransformResult {
  const optErr = validateTransformOptions(options);
  if (optErr) return { ok: false, error: optErr };

  const parsed = parsePath(sourceD);
  if (!parsed.ok) return parsed;

  let working: PathCommand[] = parsed.value.commands;

  if (options.normalizeOrigin) {
    working = normalizePathOrigin(working);
  }
  if (options.sx !== 1 || options.sy !== 1) {
    working = scalePath(working, options.sx, options.sy);
  }
  if (options.dx !== 0 || options.dy !== 0) {
    working = translatePath(working, options.dx, options.dy);
  }
  if (options.reverse) {
    working = reversePath(working);
  }

  let removedVertices = 0;
  if (options.rdpTolerance > 0) {
    const simplified = simplifyPolylineCommands(working, options.rdpTolerance);
    working = simplified.commands;
    removedVertices = simplified.removedVertices;
  }

  const precision = options.roundEnabled ? options.precision : null;
  const absoluteD = serializeCommands(working, {
    mode: 'absolute',
    precision,
    compact: options.compact,
  });
  const relativeD = serializeCommands(working, {
    mode: 'relative',
    precision,
    compact: options.compact,
  });
  const originalModeD = serializeCommands(working, {
    mode: 'original',
    precision,
    compact: options.compact,
  });

  let outputD: string;
  let chosenMode: 'original' | 'absolute' | 'relative';
  if (options.mode === 'absolute') {
    outputD = absoluteD;
    chosenMode = 'absolute';
  } else if (options.mode === 'relative') {
    outputD = relativeD;
    chosenMode = 'relative';
  } else if (options.mode === 'original') {
    outputD = originalModeD;
    chosenMode = 'original';
  } else {
    if (relativeD.length < absoluteD.length) {
      outputD = relativeD;
      chosenMode = 'relative';
    } else {
      outputD = absoluteD;
      chosenMode = 'absolute';
    }
  }

  // Re-parse the serialized output so the inspector, table, and handles reflect the exact emitted path.
  const reparsed = parsePath(outputD);
  const transformed = reparsed.ok
    ? reparsed.value
    : buildParsedPath(working.map((c) => ({ code: c.code, args: c.args })));

  const originalD = sourceD.trim();
  const originalBytes = utf8Length(originalD);
  const outputBytes = utf8Length(outputD);
  const savedBytes = originalBytes - outputBytes;
  const savingsFraction = originalBytes > 0 ? savedBytes / originalBytes : 0;

  const vb = computePaddedViewBox(transformed.bbox);
  const svgSnippet = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.viewBox}"><path d="${outputD}" fill="none" stroke="currentColor" stroke-width="${formatCoord(Math.max(vb.width, vb.height) * 0.025, 2, false)}"/></svg>`;

  return {
    ok: true,
    value: {
      original: parsed.value,
      transformed,
      originalD,
      outputD,
      absoluteD,
      relativeD,
      chosenMode,
      originalBytes,
      outputBytes,
      savedBytes,
      savingsFraction,
      removedVertices,
      svgSnippet,
    },
  };
}

export function getCommandKeys(): readonly CommandLetter[] {
  return COMMAND_KEYS;
}
