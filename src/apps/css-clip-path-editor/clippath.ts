export type ShapeMode = 'polygon' | 'circle' | 'ellipse' | 'inset';

export type SnapStep = 0 | 1 | 2 | 5 | 10;

export type OutputTab = 'css' | 'tailwind' | 'svg';

export type SurfaceMode = 'gradient' | 'pattern' | 'solid';

export type PresetId =
  | 'hexagon'
  | 'rhombus'
  | 'ticket-notch'
  | 'chamfer-card'
  | 'bevel-frame'
  | 'message-bubble'
  | 'right-arrow'
  | 'chevron'
  | 'star-5'
  | 'burst-12'
  | 'trapezoid'
  | 'parallelogram'
  | 'organic-shield'
  | 'diagonal-slash';

export type Point = {
  x: number;
  y: number;
};

export type CircleConfig = {
  radius: number;
  cx: number;
  cy: number;
};

export type EllipseConfig = {
  rx: number;
  ry: number;
  cx: number;
  cy: number;
};

export type InsetConfig = {
  top: number;
  right: number;
  bottom: number;
  left: number;
  round: number;
};

export type ClipState = {
  mode: ShapeMode;
  points: Point[];
  circle: CircleConfig;
  ellipse: EllipseConfig;
  inset: InsetConfig;
  presetId: PresetId | null;
};

export type ClipPreset = {
  id: PresetId;
  points: readonly Point[];
};

export type BoundingBox = {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
};

export type ClipErrorCode =
  | 'INVALID_NUMBER'
  | 'MIN_VERTICES'
  | 'MAX_VERTICES'
  | 'INVALID_INDEX'
  | 'OUT_OF_RANGE'
  | 'EMPTY_POINTS'
  | 'INSET_COLLAPSED';

export type Result<T, E = ClipErrorCode> =
  | { ok: true; value: T }
  | { ok: false; error: E };

export const MIN_POLYGON_VERTICES = 3;
export const MAX_POLYGON_VERTICES = 48;
export const DEFAULT_PRESET_ID: PresetId = 'hexagon';
export const DEFAULT_SURFACE_COLOR = '#2563eb';
export const SNAP_OPTIONS: readonly SnapStep[] = [0, 1, 2, 5, 10];
export const SHAPE_MODES: readonly ShapeMode[] = ['polygon', 'circle', 'ellipse', 'inset'];

export const DEFAULT_CIRCLE: CircleConfig = {
  radius: 42,
  cx: 50,
  cy: 50,
};

export const DEFAULT_ELLIPSE: EllipseConfig = {
  rx: 46,
  ry: 32,
  cx: 50,
  cy: 50,
};

export const DEFAULT_INSET: InsetConfig = {
  top: 10,
  right: 12,
  bottom: 10,
  left: 12,
  round: 14,
};

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export function roundNum(value: number, decimals = 1): number {
  const factor = 10 ** decimals;
  const rounded = Math.round(value * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function snapValue(value: number, step: SnapStep): number {
  const clamped = clamp(value, 0, 100);
  if (step <= 0) return roundNum(clamped, 1);
  return roundNum(clamp(Math.round(clamped / step) * step, 0, 100), 1);
}

export function snapPoint(point: Point, step: SnapStep): Point {
  return {
    x: snapValue(point.x, step),
    y: snapValue(point.y, step),
  };
}

export function formatNum(value: number, decimals = 2): string {
  const rounded = roundNum(value, decimals);
  if (Number.isInteger(rounded)) return String(rounded);
  return rounded.toFixed(decimals).replace(/\.?0+$/, '');
}

function buildRadialPolygon(
  spikes: number,
  outerRadius: number,
  innerRadius: number,
  startDeg = -90,
): Point[] {
  const count = spikes * 2;
  const result: Point[] = [];
  for (let i = 0; i < count; i += 1) {
    const angle = ((startDeg + (i * 360) / count) * Math.PI) / 180;
    const radius = i % 2 === 0 ? outerRadius : innerRadius;
    result.push({
      x: roundNum(clamp(50 + radius * Math.cos(angle), 0, 100), 1),
      y: roundNum(clamp(50 + radius * Math.sin(angle), 0, 100), 1),
    });
  }
  return result;
}

export const POLYGON_PRESETS: readonly ClipPreset[] = [
  {
    id: 'hexagon',
    points: [
      { x: 50, y: 0 },
      { x: 93, y: 25 },
      { x: 93, y: 75 },
      { x: 50, y: 100 },
      { x: 7, y: 75 },
      { x: 7, y: 25 },
    ],
  },
  {
    id: 'rhombus',
    points: [
      { x: 50, y: 0 },
      { x: 100, y: 50 },
      { x: 50, y: 100 },
      { x: 0, y: 50 },
    ],
  },
  {
    id: 'ticket-notch',
    points: [
      { x: 0, y: 10 },
      { x: 100, y: 10 },
      { x: 100, y: 38 },
      { x: 92, y: 44 },
      { x: 90, y: 50 },
      { x: 92, y: 56 },
      { x: 100, y: 62 },
      { x: 100, y: 90 },
      { x: 0, y: 90 },
      { x: 0, y: 62 },
      { x: 8, y: 56 },
      { x: 10, y: 50 },
      { x: 8, y: 44 },
      { x: 0, y: 38 },
    ],
  },
  {
    id: 'chamfer-card',
    points: [
      { x: 12, y: 0 },
      { x: 88, y: 0 },
      { x: 100, y: 12 },
      { x: 100, y: 88 },
      { x: 88, y: 100 },
      { x: 12, y: 100 },
      { x: 0, y: 88 },
      { x: 0, y: 12 },
    ],
  },
  {
    id: 'bevel-frame',
    points: [
      { x: 20, y: 0 },
      { x: 80, y: 0 },
      { x: 100, y: 20 },
      { x: 100, y: 80 },
      { x: 80, y: 100 },
      { x: 20, y: 100 },
      { x: 0, y: 80 },
      { x: 0, y: 20 },
    ],
  },
  {
    id: 'message-bubble',
    points: [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 72 },
      { x: 62, y: 72 },
      { x: 48, y: 100 },
      { x: 42, y: 72 },
      { x: 0, y: 72 },
    ],
  },
  {
    id: 'right-arrow',
    points: [
      { x: 0, y: 24 },
      { x: 62, y: 24 },
      { x: 62, y: 4 },
      { x: 100, y: 50 },
      { x: 62, y: 96 },
      { x: 62, y: 76 },
      { x: 0, y: 76 },
    ],
  },
  {
    id: 'chevron',
    points: [
      { x: 70, y: 0 },
      { x: 100, y: 50 },
      { x: 70, y: 100 },
      { x: 0, y: 100 },
      { x: 30, y: 50 },
      { x: 0, y: 0 },
    ],
  },
  {
    id: 'star-5',
    points: buildRadialPolygon(5, 49, 20, -90),
  },
  {
    id: 'burst-12',
    points: buildRadialPolygon(12, 49, 37, -90),
  },
  {
    id: 'trapezoid',
    points: [
      { x: 18, y: 8 },
      { x: 82, y: 8 },
      { x: 100, y: 92 },
      { x: 0, y: 92 },
    ],
  },
  {
    id: 'parallelogram',
    points: [
      { x: 22, y: 8 },
      { x: 100, y: 8 },
      { x: 78, y: 92 },
      { x: 0, y: 92 },
    ],
  },
  {
    id: 'organic-shield',
    points: [
      { x: 50, y: 2 },
      { x: 90, y: 14 },
      { x: 94, y: 48 },
      { x: 82, y: 76 },
      { x: 50, y: 98 },
      { x: 18, y: 76 },
      { x: 6, y: 48 },
      { x: 10, y: 14 },
    ],
  },
  {
    id: 'diagonal-slash',
    points: [
      { x: 0, y: 14 },
      { x: 100, y: 0 },
      { x: 100, y: 86 },
      { x: 0, y: 100 },
    ],
  },
];

export function clonePoints(points: readonly Point[]): Point[] {
  return points.map((p) => ({ x: p.x, y: p.y }));
}

export function getPresetById(id: PresetId): ClipPreset | undefined {
  return POLYGON_PRESETS.find((preset) => preset.id === id);
}

export function createDefaultState(): ClipState {
  const defaultPreset = getPresetById(DEFAULT_PRESET_ID);
  const points = defaultPreset
    ? clonePoints(defaultPreset.points)
    : [
        { x: 50, y: 0 },
        { x: 100, y: 100 },
        { x: 0, y: 100 },
      ];
  return {
    mode: 'polygon',
    points,
    circle: { ...DEFAULT_CIRCLE },
    ellipse: { ...DEFAULT_ELLIPSE },
    inset: { ...DEFAULT_INSET },
    presetId: DEFAULT_PRESET_ID,
  };
}

export function applyPreset(state: ClipState, id: PresetId): ClipState {
  const preset = getPresetById(id);
  if (!preset) return state;
  return {
    ...state,
    mode: 'polygon',
    points: clonePoints(preset.points),
    presetId: id,
  };
}

export function validatePolygonPoints(points: readonly Point[]): Result<Point[]> {
  if (points.length === 0) return { ok: false, error: 'EMPTY_POINTS' };
  if (points.length < MIN_POLYGON_VERTICES) return { ok: false, error: 'MIN_VERTICES' };
  if (points.length > MAX_POLYGON_VERTICES) return { ok: false, error: 'MAX_VERTICES' };
  for (const pt of points) {
    if (!Number.isFinite(pt.x) || !Number.isFinite(pt.y)) {
      return { ok: false, error: 'INVALID_NUMBER' };
    }
    if (pt.x < 0 || pt.x > 100 || pt.y < 0 || pt.y > 100) {
      return { ok: false, error: 'OUT_OF_RANGE' };
    }
  }
  return { ok: true, value: clonePoints(points) };
}

export function validateCircle(circle: CircleConfig): Result<CircleConfig> {
  if (!Number.isFinite(circle.radius) || !Number.isFinite(circle.cx) || !Number.isFinite(circle.cy)) {
    return { ok: false, error: 'INVALID_NUMBER' };
  }
  if (
    circle.radius < 1 ||
    circle.radius > 100 ||
    circle.cx < 0 ||
    circle.cx > 100 ||
    circle.cy < 0 ||
    circle.cy > 100
  ) {
    return { ok: false, error: 'OUT_OF_RANGE' };
  }
  return { ok: true, value: { ...circle } };
}

export function validateEllipse(ellipse: EllipseConfig): Result<EllipseConfig> {
  if (
    !Number.isFinite(ellipse.rx) ||
    !Number.isFinite(ellipse.ry) ||
    !Number.isFinite(ellipse.cx) ||
    !Number.isFinite(ellipse.cy)
  ) {
    return { ok: false, error: 'INVALID_NUMBER' };
  }
  if (
    ellipse.rx < 1 ||
    ellipse.rx > 100 ||
    ellipse.ry < 1 ||
    ellipse.ry > 100 ||
    ellipse.cx < 0 ||
    ellipse.cx > 100 ||
    ellipse.cy < 0 ||
    ellipse.cy > 100
  ) {
    return { ok: false, error: 'OUT_OF_RANGE' };
  }
  return { ok: true, value: { ...ellipse } };
}

export function validateInset(inset: InsetConfig): Result<InsetConfig> {
  if (
    !Number.isFinite(inset.top) ||
    !Number.isFinite(inset.right) ||
    !Number.isFinite(inset.bottom) ||
    !Number.isFinite(inset.left) ||
    !Number.isFinite(inset.round)
  ) {
    return { ok: false, error: 'INVALID_NUMBER' };
  }
  if (
    inset.top < 0 ||
    inset.top > 95 ||
    inset.right < 0 ||
    inset.right > 95 ||
    inset.bottom < 0 ||
    inset.bottom > 95 ||
    inset.left < 0 ||
    inset.left > 95 ||
    inset.round < 0 ||
    inset.round > 50
  ) {
    return { ok: false, error: 'OUT_OF_RANGE' };
  }
  if (inset.top + inset.bottom >= 100 || inset.left + inset.right >= 100) {
    return { ok: false, error: 'INSET_COLLAPSED' };
  }
  return { ok: true, value: { ...inset } };
}

export function validateClipState(state: ClipState): Result<ClipState> {
  switch (state.mode) {
    case 'polygon': {
      const checked = validatePolygonPoints(state.points);
      if (!checked.ok) return checked;
      return { ok: true, value: state };
    }
    case 'circle': {
      const checked = validateCircle(state.circle);
      if (!checked.ok) return checked;
      return { ok: true, value: state };
    }
    case 'ellipse': {
      const checked = validateEllipse(state.ellipse);
      if (!checked.ok) return checked;
      return { ok: true, value: state };
    }
    case 'inset': {
      const checked = validateInset(state.inset);
      if (!checked.ok) return checked;
      return { ok: true, value: state };
    }
  }
}

export function updateVertex(
  points: readonly Point[],
  index: number,
  next: Point,
  snap: SnapStep,
): Result<Point[]> {
  if (!Number.isInteger(index) || index < 0 || index >= points.length) {
    return { ok: false, error: 'INVALID_INDEX' };
  }
  if (!Number.isFinite(next.x) || !Number.isFinite(next.y)) {
    return { ok: false, error: 'INVALID_NUMBER' };
  }
  const snapped = snapPoint(next, snap);
  const copy = clonePoints(points);
  copy[index] = snapped;
  return { ok: true, value: copy };
}

export function insertVertexMidpoint(
  points: readonly Point[],
  edgeIndex: number,
  snap: SnapStep,
): Result<{ points: Point[]; insertedIndex: number }> {
  if (points.length >= MAX_POLYGON_VERTICES) {
    return { ok: false, error: 'MAX_VERTICES' };
  }
  if (!Number.isInteger(edgeIndex) || edgeIndex < 0 || edgeIndex >= points.length) {
    return { ok: false, error: 'INVALID_INDEX' };
  }
  const a = points[edgeIndex];
  const b = points[(edgeIndex + 1) % points.length];
  const mid = snapPoint({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, snap);
  const copy = clonePoints(points);
  const insertedIndex = edgeIndex + 1;
  copy.splice(insertedIndex, 0, mid);
  return { ok: true, value: { points: copy, insertedIndex } };
}

export function insertVertexAt(
  points: readonly Point[],
  edgeIndex: number,
  target: Point,
  snap: SnapStep,
): Result<{ points: Point[]; insertedIndex: number }> {
  if (points.length >= MAX_POLYGON_VERTICES) {
    return { ok: false, error: 'MAX_VERTICES' };
  }
  if (!Number.isInteger(edgeIndex) || edgeIndex < 0 || edgeIndex >= points.length) {
    return { ok: false, error: 'INVALID_INDEX' };
  }
  if (!Number.isFinite(target.x) || !Number.isFinite(target.y)) {
    return { ok: false, error: 'INVALID_NUMBER' };
  }
  const snapped = snapPoint(target, snap);
  const copy = clonePoints(points);
  const insertedIndex = edgeIndex + 1;
  copy.splice(insertedIndex, 0, snapped);
  return { ok: true, value: { points: copy, insertedIndex } };
}

export function findNearestEdge(
  points: readonly Point[],
  target: Point,
): { edgeIndex: number; distance: number; closest: Point } {
  if (points.length === 0) {
    return { edgeIndex: 0, distance: 0, closest: { x: 50, y: 50 } };
  }
  let bestIndex = 0;
  let bestDistSq = Number.POSITIVE_INFINITY;
  let bestClosest: Point = { x: points[0].x, y: points[0].y };

  for (let i = 0; i < points.length; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const abx = b.x - a.x;
    const aby = b.y - a.y;
    const lenSq = abx * abx + aby * aby;
    const t =
      lenSq > 0 ? clamp(((target.x - a.x) * abx + (target.y - a.y) * aby) / lenSq, 0, 1) : 0;
    const cx = a.x + t * abx;
    const cy = a.y + t * aby;
    const dx = target.x - cx;
    const dy = target.y - cy;
    const distSq = dx * dx + dy * dy;
    if (distSq < bestDistSq) {
      bestDistSq = distSq;
      bestIndex = i;
      bestClosest = { x: roundNum(cx, 1), y: roundNum(cy, 1) };
    }
  }

  return {
    edgeIndex: bestIndex,
    distance: Math.sqrt(bestDistSq),
    closest: bestClosest,
  };
}

export function deleteVertex(points: readonly Point[], index: number): Result<Point[]> {
  if (points.length <= MIN_POLYGON_VERTICES) {
    return { ok: false, error: 'MIN_VERTICES' };
  }
  if (!Number.isInteger(index) || index < 0 || index >= points.length) {
    return { ok: false, error: 'INVALID_INDEX' };
  }
  const copy = clonePoints(points);
  copy.splice(index, 1);
  return { ok: true, value: copy };
}

export function mirrorHorizontal(points: readonly Point[]): Point[] {
  return points.map((p) => ({ x: roundNum(100 - p.x, 1), y: p.y }));
}

export function mirrorVertical(points: readonly Point[]): Point[] {
  return points.map((p) => ({ x: p.x, y: roundNum(100 - p.y, 1) }));
}

export function rotate90CW(points: readonly Point[]): Point[] {
  return points.map((p) => ({ x: roundNum(100 - p.y, 1), y: roundNum(p.x, 1) }));
}

/**
 * Computes polygon visible area percentage (0..100) using the exact Shoelace formula.
 */
export function shoelaceAreaPercent(points: readonly Point[]): number {
  if (points.length < MIN_POLYGON_VERTICES) return 0;
  let sum = 0;
  for (let i = 0; i < points.length; i += 1) {
    const curr = points[i];
    const next = points[(i + 1) % points.length];
    sum += curr.x * next.y - next.x * curr.y;
  }
  const area = Math.abs(sum) / 2;
  return roundNum(clamp(area / 100, 0, 100), 2);
}

/**
 * Computes visible area percentage (0..100) for a circle inside the [0, 100] square.
 * Uses exact geometry when fully contained, deterministic midpoint sampling when clipped.
 */
export function circleAreaPercent(circle: CircleConfig): number {
  if (circle.radius <= 0) return 0;
  const insideBox =
    circle.cx - circle.radius >= 0 &&
    circle.cx + circle.radius <= 100 &&
    circle.cy - circle.radius >= 0 &&
    circle.cy + circle.radius <= 100;
  if (insideBox) {
    return roundNum(clamp((Math.PI * circle.radius * circle.radius) / 100, 0, 100), 2);
  }
  const grid = 100;
  const rSq = circle.radius * circle.radius;
  let inside = 0;
  for (let row = 0; row < grid; row += 1) {
    const py = row + 0.5;
    const dy = py - circle.cy;
    const dySq = dy * dy;
    for (let col = 0; col < grid; col += 1) {
      const px = col + 0.5;
      const dx = px - circle.cx;
      if (dx * dx + dySq <= rSq) inside += 1;
    }
  }
  return roundNum((inside / (grid * grid)) * 100, 2);
}

/**
 * Computes visible area percentage (0..100) for an ellipse inside the [0, 100] square.
 */
export function ellipseAreaPercent(ellipse: EllipseConfig): number {
  if (ellipse.rx <= 0 || ellipse.ry <= 0) return 0;
  const insideBox =
    ellipse.cx - ellipse.rx >= 0 &&
    ellipse.cx + ellipse.rx <= 100 &&
    ellipse.cy - ellipse.ry >= 0 &&
    ellipse.cy + ellipse.ry <= 100;
  if (insideBox) {
    return roundNum(clamp((Math.PI * ellipse.rx * ellipse.ry) / 100, 0, 100), 2);
  }
  const grid = 100;
  const invRxSq = 1 / (ellipse.rx * ellipse.rx);
  const invRySq = 1 / (ellipse.ry * ellipse.ry);
  let inside = 0;
  for (let row = 0; row < grid; row += 1) {
    const dy = row + 0.5 - ellipse.cy;
    const termY = dy * dy * invRySq;
    for (let col = 0; col < grid; col += 1) {
      const dx = col + 0.5 - ellipse.cx;
      if (dx * dx * invRxSq + termY <= 1) inside += 1;
    }
  }
  return roundNum((inside / (grid * grid)) * 100, 2);
}

/**
 * Computes visible area percentage (0..100) for an inset rounded rectangle.
 */
export function insetAreaPercent(inset: InsetConfig): number {
  const width = Math.max(0, 100 - inset.left - inset.right);
  const height = Math.max(0, 100 - inset.top - inset.bottom);
  if (width <= 0 || height <= 0) return 0;
  const r = Math.min(Math.max(0, inset.round), width / 2, height / 2);
  const area = width * height - (4 - Math.PI) * r * r;
  return roundNum(clamp(area / 100, 0, 100), 2);
}

export function computeVisibleAreaRatio(state: ClipState): number {
  switch (state.mode) {
    case 'polygon':
      return shoelaceAreaPercent(state.points) / 100;
    case 'circle':
      return circleAreaPercent(state.circle) / 100;
    case 'ellipse':
      return ellipseAreaPercent(state.ellipse) / 100;
    case 'inset':
      return insetAreaPercent(state.inset) / 100;
  }
}

export function computeBoundingBox(state: ClipState): BoundingBox {
  let minX = 0;
  let minY = 0;
  let maxX = 0;
  let maxY = 0;

  switch (state.mode) {
    case 'polygon': {
      if (state.points.length === 0) {
        return { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, height: 0 };
      }
      minX = 100;
      minY = 100;
      maxX = 0;
      maxY = 0;
      for (const pt of state.points) {
        if (pt.x < minX) minX = pt.x;
        if (pt.y < minY) minY = pt.y;
        if (pt.x > maxX) maxX = pt.x;
        if (pt.y > maxY) maxY = pt.y;
      }
      break;
    }
    case 'circle': {
      minX = clamp(state.circle.cx - state.circle.radius, 0, 100);
      maxX = clamp(state.circle.cx + state.circle.radius, 0, 100);
      minY = clamp(state.circle.cy - state.circle.radius, 0, 100);
      maxY = clamp(state.circle.cy + state.circle.radius, 0, 100);
      break;
    }
    case 'ellipse': {
      minX = clamp(state.ellipse.cx - state.ellipse.rx, 0, 100);
      maxX = clamp(state.ellipse.cx + state.ellipse.rx, 0, 100);
      minY = clamp(state.ellipse.cy - state.ellipse.ry, 0, 100);
      maxY = clamp(state.ellipse.cy + state.ellipse.ry, 0, 100);
      break;
    }
    case 'inset': {
      minX = clamp(state.inset.left, 0, 100);
      maxX = clamp(100 - state.inset.right, minX, 100);
      minY = clamp(state.inset.top, 0, 100);
      maxY = clamp(100 - state.inset.bottom, minY, 100);
      break;
    }
  }

  return {
    minX: roundNum(minX, 1),
    minY: roundNum(minY, 1),
    maxX: roundNum(maxX, 1),
    maxY: roundNum(maxY, 1),
    width: roundNum(Math.max(0, maxX - minX), 1),
    height: roundNum(Math.max(0, maxY - minY), 1),
  };
}

export function getControlCount(state: ClipState): number {
  switch (state.mode) {
    case 'polygon':
      return state.points.length;
    case 'circle':
      return 3;
    case 'ellipse':
      return 4;
    case 'inset':
      return 5;
  }
}

export function formatClipPathValue(state: ClipState): string {
  switch (state.mode) {
    case 'polygon': {
      const coords = state.points
        .map((p) => `${formatNum(p.x, 1)}% ${formatNum(p.y, 1)}%`)
        .join(', ');
      return `polygon(${coords})`;
    }
    case 'circle': {
      return `circle(${formatNum(state.circle.radius, 1)}% at ${formatNum(state.circle.cx, 1)}% ${formatNum(state.circle.cy, 1)}%)`;
    }
    case 'ellipse': {
      return `ellipse(${formatNum(state.ellipse.rx, 1)}% ${formatNum(state.ellipse.ry, 1)}% at ${formatNum(state.ellipse.cx, 1)}% ${formatNum(state.ellipse.cy, 1)}%)`;
    }
    case 'inset': {
      const base = `${formatNum(state.inset.top, 1)}% ${formatNum(state.inset.right, 1)}% ${formatNum(state.inset.bottom, 1)}% ${formatNum(state.inset.left, 1)}%`;
      if (state.inset.round > 0) {
        return `inset(${base} round ${formatNum(state.inset.round, 1)}%)`;
      }
      return `inset(${base})`;
    }
  }
}

export function formatCssOutput(
  state: ClipState,
  includeWebkit: boolean,
  selector = '.clipped-element',
): string {
  const value = formatClipPathValue(state);
  const lines: string[] = [`${selector} {`];
  if (includeWebkit) {
    lines.push(`  -webkit-clip-path: ${value};`);
  }
  lines.push(`  clip-path: ${value};`);
  lines.push('}');
  return lines.join('\n');
}

export function formatTailwindOutput(state: ClipState): string {
  const value = formatClipPathValue(state);
  const escaped = value.replace(/,\s+/g, ',').replace(/\s+/g, '_');
  return `[clip-path:${escaped}]`;
}

export function formatSvgClipPathOutput(state: ClipState, clipId = 'custom-clip'): string {
  const lines: string[] = [
    '<svg width="0" height="0" aria-hidden="true">',
    '  <defs>',
    `    <clipPath id="${clipId}" clipPathUnits="objectBoundingBox">`,
  ];

  switch (state.mode) {
    case 'polygon': {
      const pts = state.points
        .map((p) => `${formatNum(p.x / 100, 3)},${formatNum(p.y / 100, 3)}`)
        .join(' ');
      lines.push(`      <polygon points="${pts}" />`);
      break;
    }
    case 'circle': {
      lines.push(
        `      <circle cx="${formatNum(state.circle.cx / 100, 3)}" cy="${formatNum(state.circle.cy / 100, 3)}" r="${formatNum(state.circle.radius / 100, 3)}" />`,
      );
      break;
    }
    case 'ellipse': {
      lines.push(
        `      <ellipse cx="${formatNum(state.ellipse.cx / 100, 3)}" cy="${formatNum(state.ellipse.cy / 100, 3)}" rx="${formatNum(state.ellipse.rx / 100, 3)}" ry="${formatNum(state.ellipse.ry / 100, 3)}" />`,
      );
      break;
    }
    case 'inset': {
      const x = state.inset.left / 100;
      const y = state.inset.top / 100;
      const w = Math.max(0, (100 - state.inset.left - state.inset.right) / 100);
      const h = Math.max(0, (100 - state.inset.top - state.inset.bottom) / 100);
      const r = Math.min(state.inset.round / 100, w / 2, h / 2);
      const radiusAttrs =
        r > 0 ? ` rx="${formatNum(r, 3)}" ry="${formatNum(r, 3)}"` : '';
      lines.push(
        `      <rect x="${formatNum(x, 3)}" y="${formatNum(y, 3)}" width="${formatNum(w, 3)}" height="${formatNum(h, 3)}"${radiusAttrs} />`,
      );
      break;
    }
  }

  lines.push('    </clipPath>');
  lines.push('  </defs>');
  lines.push('</svg>');
  lines.push(`/* CSS usage: clip-path: url(#${clipId}); */`);
  return lines.join('\n');
}

export function formatOutput(
  state: ClipState,
  tab: OutputTab,
  includeWebkit: boolean,
): string {
  switch (tab) {
    case 'css':
      return formatCssOutput(state, includeWebkit);
    case 'tailwind':
      return formatTailwindOutput(state);
    case 'svg':
      return formatSvgClipPathOutput(state);
  }
}

export function buildDownloadCss(
  state: ClipState,
  includeWebkit: boolean,
  commentHeader: string,
): string {
  const safeHeader = commentHeader.replace(/\*\//g, '').trim();
  const css = formatCssOutput(state, includeWebkit);
  return `/* ${safeHeader} */\n${css}\n`;
}

export function matchPolygonPreset(points: readonly Point[]): PresetId | null {
  for (const preset of POLYGON_PRESETS) {
    if (preset.points.length !== points.length) continue;
    let same = true;
    for (let i = 0; i < preset.points.length; i += 1) {
      if (
        Math.abs(preset.points[i].x - points[i].x) > 0.05 ||
        Math.abs(preset.points[i].y - points[i].y) > 0.05
      ) {
        same = false;
        break;
      }
    }
    if (same) return preset.id;
  }
  return null;
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    return `rgba(37, 99, 235, ${clamp(alpha, 0, 1)})`;
  }
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${clamp(alpha, 0, 1)})`;
}
