export type ToolType =
  | 'select'
  | 'pen'
  | 'rect'
  | 'diamond'
  | 'ellipse'
  | 'line'
  | 'arrow'
  | 'text';

export type ShapeKind = Exclude<ToolType, 'select'>;

export type StrokeStyle = 'solid' | 'dashed' | 'dotted';

export type RoughnessMode = 'rough' | 'crisp';

export type BackdropMode = 'white' | 'paper' | 'blueprint' | 'dot-grid' | 'square-grid';

export type Point = {
  x: number;
  y: number;
};

export type BoardElement = {
  id: string;
  type: ShapeKind;
  x: number;
  y: number;
  w: number;
  h: number;
  points?: Point[];
  text?: string;
  fontSize?: number;
  stroke: string;
  fill: string;
  strokeWidth: number;
  strokeStyle: StrokeStyle;
  opacity: number;
  seed: number;
};

export type BoardScene = {
  version: 1;
  width: number;
  height: number;
  backdrop: BackdropMode;
  roughness: RoughnessMode;
  elements: BoardElement[];
};

export type BBox = {
  x: number;
  y: number;
  w: number;
  h: number;
};

export type ElementPaths = {
  primary: string;
  secondary: string;
  fillPath: string;
};

export type HistoryState<T> = {
  past: T[];
  present: T;
  future: T[];
};

export type SceneErrorCode =
  | 'empty'
  | 'tooLarge'
  | 'invalidJson'
  | 'invalidSchema'
  | 'invalidBackdrop'
  | 'invalidRoughness'
  | 'tooManyElements'
  | 'invalidElement'
  | 'invalidColor'
  | 'invalidText';

export type ValidationResult =
  | { ok: true; scene: BoardScene }
  | { ok: false; code: SceneErrorCode };

export const SCENE_WIDTH = 960;
export const SCENE_HEIGHT = 560;

export const LIMITS = {
  minWidth: 240,
  maxWidth: 2400,
  minHeight: 160,
  maxHeight: 1800,
  minCoord: -1000,
  maxCoord: 5000,
  maxElements: 250,
  maxPointsPerFreehand: 1500,
  maxTextLength: 120,
  minStrokeWidth: 1,
  maxStrokeWidth: 8,
  minOpacity: 20,
  maxOpacity: 100,
  minFontSize: 12,
  maxFontSize: 42,
  maxHistory: 60,
  maxJsonBytes: 512_000,
} as const;

export const TOOL_IDS: readonly ToolType[] = [
  'select',
  'pen',
  'rect',
  'diamond',
  'ellipse',
  'line',
  'arrow',
  'text',
];

export const SHAPE_KINDS: readonly ShapeKind[] = [
  'pen',
  'rect',
  'diamond',
  'ellipse',
  'line',
  'arrow',
  'text',
];

export const STROKE_STYLES: readonly StrokeStyle[] = ['solid', 'dashed', 'dotted'];

export const ROUGHNESS_MODES: readonly RoughnessMode[] = ['rough', 'crisp'];

export const BACKDROP_MODES: readonly BackdropMode[] = [
  'white',
  'paper',
  'blueprint',
  'dot-grid',
  'square-grid',
];

export const STROKE_PALETTE: readonly string[] = [
  '#1e293b',
  '#dc2626',
  '#2563eb',
  '#059669',
  '#d97706',
  '#7c3aed',
  '#0891b2',
  '#f8fafc',
];

export const FILL_PALETTE: readonly string[] = [
  'none',
  '#fef3c7',
  '#dbeafe',
  '#dcfce7',
  '#fce7f3',
  '#ede9fe',
  '#fed7aa',
  '#e2e8f0',
];

export type BackdropConfig = {
  id: BackdropMode;
  bg: string;
  patternColor: string;
  defaultStroke: string;
  selectionColor: string;
  dark: boolean;
};

export const BACKDROP_CONFIGS: Record<BackdropMode, BackdropConfig> = {
  white: {
    id: 'white',
    bg: '#ffffff',
    patternColor: 'none',
    defaultStroke: '#1e293b',
    selectionColor: '#2563eb',
    dark: false,
  },
  paper: {
    id: 'paper',
    bg: '#fbf7ee',
    patternColor: 'none',
    defaultStroke: '#1e293b',
    selectionColor: '#2563eb',
    dark: false,
  },
  blueprint: {
    id: 'blueprint',
    bg: '#0f2544',
    patternColor: '#1e4273',
    defaultStroke: '#f8fafc',
    selectionColor: '#38bdf8',
    dark: true,
  },
  'dot-grid': {
    id: 'dot-grid',
    bg: '#ffffff',
    patternColor: '#cbd5e1',
    defaultStroke: '#1e293b',
    selectionColor: '#2563eb',
    dark: false,
  },
  'square-grid': {
    id: 'square-grid',
    bg: '#fdfdfb',
    patternColor: '#e2e8f0',
    defaultStroke: '#1e293b',
    selectionColor: '#2563eb',
    dark: false,
  },
};

const HEX3_RE = /^#[0-9a-fA-F]{3}$/;
const HEX6_RE = /^#[0-9a-fA-F]{6}$/;

export function isValidHexColor(value: string): boolean {
  return HEX3_RE.test(value) || HEX6_RE.test(value);
}

export function normalizeHexColor(value: string): string | null {
  const trimmed = value.trim();
  if (HEX6_RE.test(trimmed)) return trimmed.toLowerCase();
  if (HEX3_RE.test(trimmed)) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return null;
}

export function isValidFillColor(value: string): boolean {
  return value === 'none' || isValidHexColor(value);
}

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

export function hashSeed(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 1;
}

/** Deterministic Mulberry32 PRNG for reproducible hand-drawn jitter. */
export function createRng(seed: number): () => number {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function jitter(rng: () => number, amplitude: number): number {
  return (rng() * 2 - 1) * amplitude;
}

function sketchLineSegment(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  rng: () => number,
  rough: boolean,
  overshoot = 0,
): string {
  if (!rough) {
    return `M ${round1(x1)} ${round1(y1)} L ${round1(x2)} ${round1(y2)}`;
  }
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 0.5) {
    return `M ${round1(x1)} ${round1(y1)} L ${round1(x2)} ${round1(y2)}`;
  }
  const nx = -dy / len;
  const ny = dx / len;
  const ux = dx / len;
  const uy = dy / len;

  const amp = clamp(len * 0.016, 0.8, 3.2);
  const endJitter = clamp(amp * 0.45, 0.4, 1.4);

  const sx = x1 - ux * overshoot + jitter(rng, endJitter);
  const sy = y1 - uy * overshoot + jitter(rng, endJitter);
  const ex = x2 + ux * overshoot + jitter(rng, endJitter);
  const ey = y2 + uy * overshoot + jitter(rng, endJitter);

  const t1 = 0.25 + (rng() - 0.5) * 0.1;
  const t2 = 0.72 + (rng() - 0.5) * 0.1;
  const c1x = sx + (ex - sx) * t1 + nx * jitter(rng, amp);
  const c1y = sy + (ey - sy) * t1 + ny * jitter(rng, amp);
  const c2x = sx + (ex - sx) * t2 + nx * jitter(rng, amp);
  const c2y = sy + (ey - sy) * t2 + ny * jitter(rng, amp);

  return `M ${round1(sx)} ${round1(sy)} C ${round1(c1x)} ${round1(c1y)} ${round1(c2x)} ${round1(c2y)} ${round1(ex)} ${round1(ey)}`;
}

function buildPolygonPath(
  vertices: readonly Point[],
  seed: number,
  roughness: RoughnessMode,
): ElementPaths {
  const closed = vertices.map((p) => `${round1(p.x)} ${round1(p.y)}`);
  const fillPath = closed.length > 0 ? `M ${closed[0]} L ${closed.slice(1).join(' L ')} Z` : '';

  if (roughness === 'crisp') {
    return { primary: fillPath, secondary: '', fillPath };
  }

  const rng1 = createRng(seed);
  const rng2 = createRng((seed ^ 0x9e3779b9) >>> 0);
  const primaryParts: string[] = [];
  const secondaryParts: string[] = [];

  for (let i = 0; i < vertices.length; i++) {
    const a = vertices[i];
    const b = vertices[(i + 1) % vertices.length];
    primaryParts.push(sketchLineSegment(a.x, a.y, b.x, b.y, rng1, true, 1.8));
    secondaryParts.push(sketchLineSegment(a.x, a.y, b.x, b.y, rng2, true, 1.0));
  }

  return {
    primary: primaryParts.join(' '),
    secondary: secondaryParts.join(' '),
    fillPath,
  };
}

function buildEllipseStroke(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  seed: number,
  rough: boolean,
): string {
  const arx = Math.max(1, Math.abs(rx));
  const ary = Math.max(1, Math.abs(ry));
  if (!rough) {
    return `M ${round1(cx - arx)} ${round1(cy)} A ${round1(arx)} ${round1(ary)} 0 1 0 ${round1(cx + arx)} ${round1(cy)} A ${round1(arx)} ${round1(ary)} 0 1 0 ${round1(cx - arx)} ${round1(cy)} Z`;
  }
  const rng = createRng(seed);
  const steps = clamp(Math.round((arx + ary) / 7), 14, 28);
  const startAngle = (rng() - 0.5) * 0.4;
  const rxWobble = 1 + jitter(rng, 0.03);
  const ryWobble = 1 + jitter(rng, 0.03);
  const pts: Point[] = [];

  for (let i = 0; i <= steps; i++) {
    const t = startAngle + (i / steps) * Math.PI * 2;
    const radialScale = 1 + jitter(rng, 0.032);
    const px = cx + Math.cos(t) * arx * rxWobble * radialScale + jitter(rng, 0.8);
    const py = cy + Math.sin(t) * ary * ryWobble * radialScale + jitter(rng, 0.8);
    pts.push({ x: px, y: py });
  }

  if (pts.length < 3) return '';
  const parts: string[] = [`M ${round1(pts[0].x)} ${round1(pts[0].y)}`];
  for (let i = 1; i < pts.length - 1; i++) {
    const midX = (pts[i].x + pts[i + 1].x) / 2;
    const midY = (pts[i].y + pts[i + 1].y) / 2;
    parts.push(`Q ${round1(pts[i].x)} ${round1(pts[i].y)} ${round1(midX)} ${round1(midY)}`);
  }
  const last = pts[pts.length - 1];
  parts.push(`Q ${round1(last.x)} ${round1(last.y)} ${round1(pts[0].x)} ${round1(pts[0].y)}`);
  return parts.join(' ');
}

function buildFreehandPath(points: readonly Point[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) {
    const p = points[0];
    return `M ${round1(p.x)} ${round1(p.y)} L ${round1(p.x + 0.5)} ${round1(p.y + 0.5)}`;
  }
  if (points.length === 2) {
    return `M ${round1(points[0].x)} ${round1(points[0].y)} L ${round1(points[1].x)} ${round1(points[1].y)}`;
  }
  const parts: string[] = [`M ${round1(points[0].x)} ${round1(points[0].y)}`];
  for (let i = 1; i < points.length - 1; i++) {
    const midX = (points[i].x + points[i + 1].x) / 2;
    const midY = (points[i].y + points[i + 1].y) / 2;
    parts.push(`Q ${round1(points[i].x)} ${round1(points[i].y)} ${round1(midX)} ${round1(midY)}`);
  }
  const last = points[points.length - 1];
  parts.push(`L ${round1(last.x)} ${round1(last.y)}`);
  return parts.join(' ');
}

function buildArrowHeadPoints(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  strokeWidth: number,
): { left: Point; right: Point } {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const headLen = clamp(12 + strokeWidth * 1.9, 13, 24);
  const spread = 0.48;
  return {
    left: {
      x: x2 - headLen * Math.cos(angle - spread),
      y: y2 - headLen * Math.sin(angle - spread),
    },
    right: {
      x: x2 - headLen * Math.cos(angle + spread),
      y: y2 - headLen * Math.sin(angle + spread),
    },
  };
}

/** Generate crisp or deterministic hand-drawn SVG paths for any board element. */
export function buildElementPaths(el: BoardElement, roughness: RoughnessMode): ElementPaths {
  const box = normalizeBox(el.x, el.y, el.w, el.h);

  switch (el.type) {
    case 'rect': {
      const verts: Point[] = [
        { x: box.x, y: box.y },
        { x: box.x + box.w, y: box.y },
        { x: box.x + box.w, y: box.y + box.h },
        { x: box.x, y: box.y + box.h },
      ];
      return buildPolygonPath(verts, el.seed, roughness);
    }
    case 'diamond': {
      const cx = box.x + box.w / 2;
      const cy = box.y + box.h / 2;
      const verts: Point[] = [
        { x: cx, y: box.y },
        { x: box.x + box.w, y: cy },
        { x: cx, y: box.y + box.h },
        { x: box.x, y: cy },
      ];
      return buildPolygonPath(verts, el.seed, roughness);
    }
    case 'ellipse': {
      const cx = box.x + box.w / 2;
      const cy = box.y + box.h / 2;
      const rx = Math.max(1, box.w / 2);
      const ry = Math.max(1, box.h / 2);
      const fillPath = buildEllipseStroke(cx, cy, rx, ry, el.seed, false);
      if (roughness === 'crisp') {
        return { primary: fillPath, secondary: '', fillPath };
      }
      return {
        primary: buildEllipseStroke(cx, cy, rx, ry, el.seed, true),
        secondary: buildEllipseStroke(cx, cy, rx, ry, (el.seed ^ 0x5f356495) >>> 0, true),
        fillPath,
      };
    }
    case 'line': {
      const x1 = el.x;
      const y1 = el.y;
      const x2 = el.x + el.w;
      const y2 = el.y + el.h;
      const rough = roughness === 'rough';
      return {
        primary: sketchLineSegment(x1, y1, x2, y2, createRng(el.seed), rough, 0),
        secondary: rough
          ? sketchLineSegment(x1, y1, x2, y2, createRng((el.seed ^ 0x7f4a7c15) >>> 0), true, 0)
          : '',
        fillPath: '',
      };
    }
    case 'arrow': {
      const x1 = el.x;
      const y1 = el.y;
      const x2 = el.x + el.w;
      const y2 = el.y + el.h;
      const rough = roughness === 'rough';
      const head = buildArrowHeadPoints(x1, y1, x2, y2, el.strokeWidth);
      const rng1 = createRng(el.seed);
      const primary = [
        sketchLineSegment(x1, y1, x2, y2, rng1, rough, 0),
        sketchLineSegment(x2, y2, head.left.x, head.left.y, rng1, rough, 0),
        sketchLineSegment(x2, y2, head.right.x, head.right.y, rng1, rough, 0),
      ].join(' ');
      const secondary = rough
        ? sketchLineSegment(x1, y1, x2, y2, createRng((el.seed ^ 0x3c6ef372) >>> 0), true, 0)
        : '';
      return { primary, secondary, fillPath: '' };
    }
    case 'pen': {
      const pts = el.points ?? [];
      return { primary: buildFreehandPath(pts), secondary: '', fillPath: '' };
    }
    case 'text': {
      return { primary: '', secondary: '', fillPath: '' };
    }
  }
}

export function getStrokeDasharray(style: StrokeStyle, strokeWidth: number): string | undefined {
  if (style === 'solid') return undefined;
  if (style === 'dashed') {
    return `${round1(strokeWidth * 3.2)} ${round1(strokeWidth * 2.1)}`;
  }
  return `0.5 ${round1(Math.max(5, strokeWidth * 2.2))}`;
}

export function normalizeBox(x: number, y: number, w: number, h: number): BBox {
  return {
    x: w >= 0 ? x : x + w,
    y: h >= 0 ? y : y + h,
    w: Math.abs(w),
    h: Math.abs(h),
  };
}

export function getPointsBounds(points: readonly Point[]): BBox {
  if (points.length === 0) return { x: 0, y: 0, w: 0, h: 0 };
  let minX = points[0].x;
  let maxX = points[0].x;
  let minY = points[0].y;
  let maxY = points[0].y;
  for (let i = 1; i < points.length; i++) {
    const p = points[i];
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  return {
    x: round1(minX),
    y: round1(minY),
    w: round1(maxX - minX),
    h: round1(maxY - minY),
  };
}

export function getElementBounds(el: BoardElement): BBox {
  if (el.type === 'pen' && el.points && el.points.length > 0) {
    return getPointsBounds(el.points);
  }
  if (el.type === 'text') {
    const text = el.text ?? '';
    const fontSize = el.fontSize ?? 20;
    const lines = text.split('\n');
    const maxChars = lines.reduce((m, line) => Math.max(m, line.length), 1);
    const estW = Math.max(28, round1(maxChars * fontSize * 0.58 + 8));
    const estH = Math.max(fontSize, round1(lines.length * fontSize * 1.28 + 4));
    return { x: el.x, y: el.y - fontSize, w: estW, h: estH };
  }
  return normalizeBox(el.x, el.y, el.w, el.h);
}

export function normalizeElementGeometry(el: BoardElement): BoardElement {
  if (el.type === 'line' || el.type === 'arrow' || el.type === 'text') {
    return { ...el, x: round1(el.x), y: round1(el.y), w: round1(el.w), h: round1(el.h) };
  }
  if (el.type === 'pen') {
    const pts = (el.points ?? []).map((p) => ({ x: round1(p.x), y: round1(p.y) }));
    const box = getPointsBounds(pts);
    return { ...el, points: pts, x: box.x, y: box.y, w: box.w, h: box.h };
  }
  const box = normalizeBox(el.x, el.y, el.w, el.h);
  return {
    ...el,
    x: round1(box.x),
    y: round1(box.y),
    w: round1(box.w),
    h: round1(box.h),
  };
}

export function pointToSegmentDistance(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

export function hitTestElement(el: BoardElement, x: number, y: number, tolerance = 8): boolean {
  const pad = tolerance + el.strokeWidth / 2;
  if (el.type === 'line' || el.type === 'arrow') {
    return pointToSegmentDistance(x, y, el.x, el.y, el.x + el.w, el.y + el.h) <= pad;
  }
  if (el.type === 'pen') {
    const pts = el.points ?? [];
    if (pts.length === 0) return false;
    if (pts.length === 1) return Math.hypot(x - pts[0].x, y - pts[0].y) <= pad;
    for (let i = 0; i < pts.length - 1; i++) {
      if (pointToSegmentDistance(x, y, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y) <= pad) {
        return true;
      }
    }
    return false;
  }
  const box = getElementBounds(el);
  if (el.type === 'text') {
    return (
      x >= box.x - tolerance &&
      x <= box.x + box.w + tolerance &&
      y >= box.y - tolerance &&
      y <= box.y + box.h + tolerance
    );
  }
  if (el.type === 'diamond') {
    const rx = Math.max(4, box.w / 2);
    const ry = Math.max(4, box.h / 2);
    const cx = box.x + box.w / 2;
    const cy = box.y + box.h / 2;
    const norm = Math.abs(x - cx) / (rx + pad) + Math.abs(y - cy) / (ry + pad);
    if (el.fill !== 'none') return norm <= 1.05;
    return norm >= 0.72 && norm <= 1.1;
  }
  if (el.type === 'ellipse') {
    const rx = Math.max(4, box.w / 2);
    const ry = Math.max(4, box.h / 2);
    const cx = box.x + box.w / 2;
    const cy = box.y + box.h / 2;
    const nx = (x - cx) / (rx + pad);
    const ny = (y - cy) / (ry + pad);
    const d = Math.hypot(nx, ny);
    if (el.fill !== 'none') return d <= 1.04;
    return d >= 0.74 && d <= 1.1;
  }
  // rect
  const inside =
    x >= box.x - pad && x <= box.x + box.w + pad && y >= box.y - pad && y <= box.y + box.h + pad;
  if (!inside) return false;
  if (el.fill !== 'none') return true;
  const nearLeft = Math.abs(x - box.x) <= pad;
  const nearRight = Math.abs(x - (box.x + box.w)) <= pad;
  const nearTop = Math.abs(y - box.y) <= pad;
  const nearBottom = Math.abs(y - (box.y + box.h)) <= pad;
  return nearLeft || nearRight || nearTop || nearBottom;
}

export function findTopElementAt(
  elements: readonly BoardElement[],
  x: number,
  y: number,
  tolerance = 8,
): BoardElement | null {
  for (let i = elements.length - 1; i >= 0; i--) {
    if (hitTestElement(elements[i], x, y, tolerance)) {
      return elements[i];
    }
  }
  return null;
}

export function moveElement(el: BoardElement, dx: number, dy: number): BoardElement {
  const nextX = clamp(round1(el.x + dx), LIMITS.minCoord, LIMITS.maxCoord);
  const nextY = clamp(round1(el.y + dy), LIMITS.minCoord, LIMITS.maxCoord);
  const appliedDx = nextX - el.x;
  const appliedDy = nextY - el.y;
  if (el.type === 'pen' && el.points) {
    return {
      ...el,
      x: nextX,
      y: nextY,
      points: el.points.map((p) => ({
        x: round1(p.x + appliedDx),
        y: round1(p.y + appliedDy),
      })),
    };
  }
  return { ...el, x: nextX, y: nextY };
}

export function duplicateElement(el: BoardElement, newId: string, offset = 22): BoardElement {
  const moved = moveElement(el, offset, offset);
  return {
    ...moved,
    id: newId,
    seed: ((el.seed + 7919) >>> 0) || 1,
    points: moved.points ? moved.points.map((p) => ({ ...p })) : undefined,
  };
}

export function bringForward(elements: readonly BoardElement[], id: string): BoardElement[] {
  const idx = elements.findIndex((el) => el.id === id);
  if (idx < 0 || idx === elements.length - 1) return [...elements];
  const copy = [...elements];
  const temp = copy[idx];
  copy[idx] = copy[idx + 1];
  copy[idx + 1] = temp;
  return copy;
}

export function sendBackward(elements: readonly BoardElement[], id: string): BoardElement[] {
  const idx = elements.findIndex((el) => el.id === id);
  if (idx <= 0) return [...elements];
  const copy = [...elements];
  const temp = copy[idx];
  copy[idx] = copy[idx - 1];
  copy[idx - 1] = temp;
  return copy;
}

export function deleteElement(elements: readonly BoardElement[], id: string): BoardElement[] {
  return elements.filter((el) => el.id !== id);
}

export function updateElement(
  elements: readonly BoardElement[],
  id: string,
  patch: Partial<Omit<BoardElement, 'id' | 'type'>>,
): BoardElement[] {
  return elements.map((el) => (el.id === id ? { ...el, ...patch } : el));
}

export function createHistory<T>(initial: T): HistoryState<T> {
  return { past: [], present: initial, future: [] };
}

export function pushHistory<T>(
  history: HistoryState<T>,
  next: T,
  limit: number = LIMITS.maxHistory,
): HistoryState<T> {
  const past = [...history.past, history.present];
  const trimmed = past.length > limit ? past.slice(past.length - limit) : past;
  return { past: trimmed, present: next, future: [] };
}

export function undoHistory<T>(history: HistoryState<T>): HistoryState<T> {
  if (history.past.length === 0) return history;
  const previous = history.past[history.past.length - 1];
  return {
    past: history.past.slice(0, -1),
    present: previous,
    future: [history.present, ...history.future],
  };
}

export function redoHistory<T>(history: HistoryState<T>): HistoryState<T> {
  if (history.future.length === 0) return history;
  const next = history.future[0];
  return {
    past: [...history.past, history.present],
    present: next,
    future: history.future.slice(1),
  };
}

export function canUndo<T>(history: HistoryState<T>): boolean {
  return history.past.length > 0;
}

export function canRedo<T>(history: HistoryState<T>): boolean {
  return history.future.length > 0;
}

/** Pre-loaded charming 4-box architecture flow diagram with rough arrows and sticky note. */
export function createSampleScene(): BoardScene {
  const elements: BoardElement[] = [
    {
      id: 'demo-title',
      type: 'text',
      x: 56,
      y: 62,
      w: 280,
      h: 32,
      text: 'System Flow Sketch',
      fontSize: 26,
      stroke: '#1e293b',
      fill: 'none',
      strokeWidth: 2,
      strokeStyle: 'solid',
      opacity: 100,
      seed: 101,
    },
    {
      id: 'demo-underline',
      type: 'line',
      x: 56,
      y: 74,
      w: 222,
      h: 2,
      stroke: '#d97706',
      fill: 'none',
      strokeWidth: 3,
      strokeStyle: 'solid',
      opacity: 85,
      seed: 102,
    },
    {
      id: 'demo-client-box',
      type: 'rect',
      x: 56,
      y: 162,
      w: 176,
      h: 92,
      stroke: '#1e293b',
      fill: '#dbeafe',
      strokeWidth: 2,
      strokeStyle: 'solid',
      opacity: 100,
      seed: 201,
    },
    {
      id: 'demo-client-label',
      type: 'text',
      x: 82,
      y: 204,
      w: 132,
      h: 24,
      text: 'Browser App',
      fontSize: 19,
      stroke: '#1e293b',
      fill: 'none',
      strokeWidth: 2,
      strokeStyle: 'solid',
      opacity: 100,
      seed: 202,
    },
    {
      id: 'demo-client-sub',
      type: 'text',
      x: 92,
      y: 229,
      w: 112,
      h: 18,
      text: 'Offline UI',
      fontSize: 14,
      stroke: '#2563eb',
      fill: 'none',
      strokeWidth: 2,
      strokeStyle: 'solid',
      opacity: 90,
      seed: 203,
    },
    {
      id: 'demo-arrow-1',
      type: 'arrow',
      x: 240,
      y: 208,
      w: 64,
      h: 0,
      stroke: '#2563eb',
      fill: 'none',
      strokeWidth: 2,
      strokeStyle: 'solid',
      opacity: 100,
      seed: 204,
    },
    {
      id: 'demo-gate-diamond',
      type: 'diamond',
      x: 312,
      y: 138,
      w: 168,
      h: 140,
      stroke: '#d97706',
      fill: '#fef3c7',
      strokeWidth: 2,
      strokeStyle: 'solid',
      opacity: 100,
      seed: 301,
    },
    {
      id: 'demo-gate-label',
      type: 'text',
      x: 356,
      y: 214,
      w: 92,
      h: 24,
      text: 'Router',
      fontSize: 19,
      stroke: '#1e293b',
      fill: 'none',
      strokeWidth: 2,
      strokeStyle: 'solid',
      opacity: 100,
      seed: 302,
    },
    {
      id: 'demo-arrow-2',
      type: 'arrow',
      x: 484,
      y: 188,
      w: 78,
      h: -48,
      stroke: '#059669',
      fill: 'none',
      strokeWidth: 2,
      strokeStyle: 'solid',
      opacity: 100,
      seed: 303,
    },
    {
      id: 'demo-api-box',
      type: 'rect',
      x: 572,
      y: 88,
      w: 182,
      h: 88,
      stroke: '#059669',
      fill: '#dcfce7',
      strokeWidth: 2,
      strokeStyle: 'solid',
      opacity: 100,
      seed: 401,
    },
    {
      id: 'demo-api-label',
      type: 'text',
      x: 616,
      y: 138,
      w: 104,
      h: 24,
      text: 'Edge API',
      fontSize: 19,
      stroke: '#1e293b',
      fill: 'none',
      strokeWidth: 2,
      strokeStyle: 'solid',
      opacity: 100,
      seed: 402,
    },
    {
      id: 'demo-arrow-3',
      type: 'arrow',
      x: 484,
      y: 228,
      w: 78,
      h: 56,
      stroke: '#7c3aed',
      fill: 'none',
      strokeWidth: 2,
      strokeStyle: 'solid',
      opacity: 100,
      seed: 403,
    },
    {
      id: 'demo-cache-box',
      type: 'rect',
      x: 572,
      y: 246,
      w: 182,
      h: 88,
      stroke: '#7c3aed',
      fill: '#ede9fe',
      strokeWidth: 2,
      strokeStyle: 'solid',
      opacity: 100,
      seed: 501,
    },
    {
      id: 'demo-cache-label',
      type: 'text',
      x: 604,
      y: 296,
      w: 124,
      h: 24,
      text: 'Local Cache',
      fontSize: 19,
      stroke: '#1e293b',
      fill: 'none',
      strokeWidth: 2,
      strokeStyle: 'solid',
      opacity: 100,
      seed: 502,
    },
    {
      id: 'demo-arrow-sync',
      type: 'arrow',
      x: 663,
      y: 184,
      w: 0,
      h: 54,
      stroke: '#1e293b',
      fill: 'none',
      strokeWidth: 2,
      strokeStyle: 'dashed',
      opacity: 85,
      seed: 503,
    },
    {
      id: 'demo-arrow-db',
      type: 'arrow',
      x: 762,
      y: 132,
      w: 44,
      h: 0,
      stroke: '#0891b2',
      fill: 'none',
      strokeWidth: 2,
      strokeStyle: 'solid',
      opacity: 100,
      seed: 601,
    },
    {
      id: 'demo-db-ellipse',
      type: 'ellipse',
      x: 814,
      y: 92,
      w: 96,
      h: 80,
      stroke: '#d97706',
      fill: '#fed7aa',
      strokeWidth: 2,
      strokeStyle: 'solid',
      opacity: 100,
      seed: 602,
    },
    {
      id: 'demo-db-label',
      type: 'text',
      x: 846,
      y: 138,
      w: 44,
      h: 24,
      text: 'DB',
      fontSize: 19,
      stroke: '#1e293b',
      fill: 'none',
      strokeWidth: 2,
      strokeStyle: 'solid',
      opacity: 100,
      seed: 603,
    },
    {
      id: 'demo-sticky-box',
      type: 'rect',
      x: 82,
      y: 378,
      w: 318,
      h: 112,
      stroke: '#d97706',
      fill: '#fef3c7',
      strokeWidth: 2,
      strokeStyle: 'dashed',
      opacity: 95,
      seed: 701,
    },
    {
      id: 'demo-sticky-text-1',
      type: 'text',
      x: 108,
      y: 422,
      w: 256,
      h: 22,
      text: 'Tip: Double-click or pick Text',
      fontSize: 16,
      stroke: '#1e293b',
      fill: 'none',
      strokeWidth: 2,
      strokeStyle: 'solid',
      opacity: 100,
      seed: 702,
    },
    {
      id: 'demo-sticky-text-2',
      type: 'text',
      x: 108,
      y: 454,
      w: 256,
      h: 22,
      text: 'Export crisp SVG, PNG, or JSON',
      fontSize: 15,
      stroke: '#d97706',
      fill: 'none',
      strokeWidth: 2,
      strokeStyle: 'solid',
      opacity: 100,
      seed: 703,
    },
    {
      id: 'demo-note-arrow',
      type: 'arrow',
      x: 408,
      y: 424,
      w: 156,
      h: -100,
      stroke: '#7c3aed',
      fill: 'none',
      strokeWidth: 2,
      strokeStyle: 'dotted',
      opacity: 85,
      seed: 704,
    },
    {
      id: 'demo-spark-doodle',
      type: 'pen',
      x: 750,
      y: 392,
      w: 120,
      h: 58,
      points: [
        { x: 752, y: 432 },
        { x: 774, y: 416 },
        { x: 794, y: 438 },
        { x: 822, y: 404 },
        { x: 848, y: 424 },
        { x: 874, y: 394 },
      ],
      stroke: '#059669',
      fill: 'none',
      strokeWidth: 3,
      strokeStyle: 'solid',
      opacity: 85,
      seed: 705,
    },
  ];

  return {
    version: 1,
    width: SCENE_WIDTH,
    height: SCENE_HEIGHT,
    backdrop: 'paper',
    roughness: 'rough',
    elements,
  };
}

export function createEmptyScene(
  backdrop: BackdropMode = 'paper',
  roughness: RoughnessMode = 'rough',
): BoardScene {
  return {
    version: 1,
    width: SCENE_WIDTH,
    height: SCENE_HEIGHT,
    backdrop,
    roughness,
    elements: [],
  };
}

export function getFontFamily(roughness: RoughnessMode): string {
  return roughness === 'rough'
    ? '"Segoe Print", "Bradley Hand", "Chalkboard SE", "Comic Sans MS", cursive, sans-serif'
    : 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
}

export function exportSceneSvg(
  scene: BoardScene,
  options?: { transparent?: boolean },
): string {
  const bg = BACKDROP_CONFIGS[scene.backdrop];
  const transparent = Boolean(options?.transparent);
  const w = Math.round(scene.width);
  const h = Math.round(scene.height);
  const fontFamily = getFontFamily(scene.roughness);

  const lines: string[] = [];
  lines.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">`,
  );

  if (!transparent && (scene.backdrop === 'dot-grid' || scene.backdrop === 'square-grid' || scene.backdrop === 'blueprint')) {
    lines.push('  <defs>');
    if (scene.backdrop === 'dot-grid') {
      lines.push(
        `    <pattern id="board-grid" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="12" cy="12" r="1.35" fill="${escapeXml(bg.patternColor)}"/></pattern>`,
      );
    } else {
      const strokeOpacity = scene.backdrop === 'blueprint' ? '0.65' : '0.9';
      lines.push(
        `    <pattern id="board-grid" width="32" height="32" patternUnits="userSpaceOnUse"><path d="M 32 0 L 0 0 0 32" fill="none" stroke="${escapeXml(bg.patternColor)}" stroke-width="1" stroke-opacity="${strokeOpacity}"/></pattern>`,
      );
    }
    lines.push('  </defs>');
  }

  if (!transparent) {
    lines.push(`  <rect x="0" y="0" width="${w}" height="${h}" fill="${escapeXml(bg.bg)}"/>`);
    if (scene.backdrop === 'dot-grid' || scene.backdrop === 'square-grid' || scene.backdrop === 'blueprint') {
      lines.push(`  <rect x="0" y="0" width="${w}" height="${h}" fill="url(#board-grid)"/>`);
    }
  }

  for (const el of scene.elements) {
    const opacityAttr = el.opacity < 100 ? ` opacity="${round1(el.opacity / 100)}"` : '';
    const dash = getStrokeDasharray(el.strokeStyle, el.strokeWidth);
    const dashAttr = dash ? ` stroke-dasharray="${dash}"` : '';

    if (el.type === 'text') {
      const fontSize = clamp(el.fontSize ?? 20, LIMITS.minFontSize, LIMITS.maxFontSize);
      const textLines = (el.text ?? '').split('\n');
      const tx = round1(el.x);
      const ty = round1(el.y);
      if (textLines.length === 1) {
        lines.push(
          `  <text x="${tx}" y="${ty}" fill="${escapeXml(el.stroke)}" font-family="${escapeXml(fontFamily)}" font-size="${fontSize}" font-weight="600"${opacityAttr}>${escapeXml(textLines[0])}</text>`,
        );
      } else {
        const spans = textLines
          .map(
            (ln, idx) =>
              `<tspan x="${tx}" dy="${idx === 0 ? 0 : round1(fontSize * 1.28)}">${escapeXml(ln)}</tspan>`,
          )
          .join('');
        lines.push(
          `  <text x="${tx}" y="${ty}" fill="${escapeXml(el.stroke)}" font-family="${escapeXml(fontFamily)}" font-size="${fontSize}" font-weight="600"${opacityAttr}>${spans}</text>`,
        );
      }
      continue;
    }

    const paths = buildElementPaths(el, scene.roughness);
    const hasFill = el.fill !== 'none' && paths.fillPath.length > 0;
    const strokeAttrs = `fill="none" stroke="${escapeXml(el.stroke)}" stroke-width="${round1(el.strokeWidth)}" stroke-linecap="round" stroke-linejoin="round"${dashAttr}`;

    if (hasFill || paths.secondary) {
      lines.push(`  <g${opacityAttr}>`);
      if (hasFill) {
        lines.push(`    <path d="${paths.fillPath}" fill="${escapeXml(el.fill)}" stroke="none"/>`);
      }
      if (paths.primary) {
        lines.push(`    <path d="${paths.primary}" ${strokeAttrs}/>`);
      }
      if (paths.secondary) {
        lines.push(
          `    <path d="${paths.secondary}" fill="none" stroke="${escapeXml(el.stroke)}" stroke-width="${round1(Math.max(1, el.strokeWidth * 0.6))}" stroke-linecap="round" stroke-linejoin="round" opacity="0.45"${dashAttr}/>`,
        );
      }
      lines.push('  </g>');
    } else if (paths.primary) {
      lines.push(`  <path d="${paths.primary}" ${strokeAttrs}${opacityAttr}/>`);
    }
  }

  lines.push('</svg>');
  return lines.join('\n');
}

export function serializeScene(scene: BoardScene): string {
  return JSON.stringify(scene, null, 2);
}

function isFiniteInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}

function utf8ByteLength(text: string): number {
  let bytes = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code <= 0x7f) bytes += 1;
    else if (code <= 0x7ff) bytes += 2;
    else if (code >= 0xd800 && code <= 0xdbff) {
      bytes += 4;
      i += 1;
    } else bytes += 3;
  }
  return bytes;
}

export function parseAndValidateScene(raw: string): ValidationResult {
  if (typeof raw !== 'string') {
    return { ok: false, code: 'empty' };
  }
  if (raw.length > LIMITS.maxJsonBytes || utf8ByteLength(raw) > LIMITS.maxJsonBytes) {
    return { ok: false, code: 'tooLarge' };
  }
  if (raw.trim().length === 0) {
    return { ok: false, code: 'empty' };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, code: 'invalidJson' };
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, code: 'invalidSchema' };
  }
  const obj = parsed as Record<string, unknown>;
  if (obj.version !== 1) return { ok: false, code: 'invalidSchema' };
  if (
    !isFiniteInRange(obj.width, LIMITS.minWidth, LIMITS.maxWidth) ||
    !isFiniteInRange(obj.height, LIMITS.minHeight, LIMITS.maxHeight)
  ) {
    return { ok: false, code: 'invalidSchema' };
  }
  if (typeof obj.backdrop !== 'string' || !BACKDROP_MODES.includes(obj.backdrop as BackdropMode)) {
    return { ok: false, code: 'invalidBackdrop' };
  }
  if (
    typeof obj.roughness !== 'string' ||
    !ROUGHNESS_MODES.includes(obj.roughness as RoughnessMode)
  ) {
    return { ok: false, code: 'invalidRoughness' };
  }
  if (!Array.isArray(obj.elements)) {
    return { ok: false, code: 'invalidSchema' };
  }
  if (obj.elements.length > LIMITS.maxElements) {
    return { ok: false, code: 'tooManyElements' };
  }

  const elements: BoardElement[] = [];
  const seenIds = new Set<string>();

  for (const item of obj.elements) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      return { ok: false, code: 'invalidElement' };
    }
    const el = item as Record<string, unknown>;
    if (typeof el.id !== 'string' || el.id.trim().length === 0 || el.id.length > 64) {
      return { ok: false, code: 'invalidElement' };
    }
    if (seenIds.has(el.id)) {
      return { ok: false, code: 'invalidElement' };
    }
    seenIds.add(el.id);

    if (typeof el.type !== 'string' || !SHAPE_KINDS.includes(el.type as ShapeKind)) {
      return { ok: false, code: 'invalidElement' };
    }
    if (
      !isFiniteInRange(el.x, LIMITS.minCoord, LIMITS.maxCoord) ||
      !isFiniteInRange(el.y, LIMITS.minCoord, LIMITS.maxCoord) ||
      !isFiniteInRange(el.w, -LIMITS.maxCoord, LIMITS.maxCoord) ||
      !isFiniteInRange(el.h, -LIMITS.maxCoord, LIMITS.maxCoord)
    ) {
      return { ok: false, code: 'invalidElement' };
    }
    if (typeof el.stroke !== 'string' || !isValidHexColor(el.stroke)) {
      return { ok: false, code: 'invalidColor' };
    }
    if (typeof el.fill !== 'string' || !isValidFillColor(el.fill)) {
      return { ok: false, code: 'invalidColor' };
    }
    if (!isFiniteInRange(el.strokeWidth, LIMITS.minStrokeWidth, LIMITS.maxStrokeWidth)) {
      return { ok: false, code: 'invalidElement' };
    }
    if (
      typeof el.strokeStyle !== 'string' ||
      !STROKE_STYLES.includes(el.strokeStyle as StrokeStyle)
    ) {
      return { ok: false, code: 'invalidElement' };
    }
    if (!isFiniteInRange(el.opacity, LIMITS.minOpacity, LIMITS.maxOpacity)) {
      return { ok: false, code: 'invalidElement' };
    }
    if (typeof el.seed !== 'number' || !Number.isFinite(el.seed) || el.seed < 0) {
      return { ok: false, code: 'invalidElement' };
    }

    const normalizedStroke = normalizeHexColor(el.stroke);
    if (!normalizedStroke) return { ok: false, code: 'invalidColor' };
    const normalizedFill = el.fill === 'none' ? 'none' : normalizeHexColor(el.fill);
    if (!normalizedFill) return { ok: false, code: 'invalidColor' };

    const validEl: BoardElement = {
      id: el.id,
      type: el.type as ShapeKind,
      x: round1(el.x),
      y: round1(el.y),
      w: round1(el.w),
      h: round1(el.h),
      stroke: normalizedStroke,
      fill: normalizedFill,
      strokeWidth: round1(el.strokeWidth),
      strokeStyle: el.strokeStyle as StrokeStyle,
      opacity: Math.round(el.opacity),
      seed: Math.floor(el.seed) >>> 0,
    };

    if (validEl.type === 'pen') {
      if (!Array.isArray(el.points) || el.points.length === 0 || el.points.length > LIMITS.maxPointsPerFreehand) {
        return { ok: false, code: 'invalidElement' };
      }
      const pts: Point[] = [];
      for (const p of el.points) {
        if (!p || typeof p !== 'object' || Array.isArray(p)) {
          return { ok: false, code: 'invalidElement' };
        }
        const pt = p as Record<string, unknown>;
        if (
          !isFiniteInRange(pt.x, LIMITS.minCoord, LIMITS.maxCoord) ||
          !isFiniteInRange(pt.y, LIMITS.minCoord, LIMITS.maxCoord)
        ) {
          return { ok: false, code: 'invalidElement' };
        }
        pts.push({ x: round1(pt.x), y: round1(pt.y) });
      }
      validEl.points = pts;
    }

    if (validEl.type === 'text') {
      if (typeof el.text !== 'string' || el.text.length > LIMITS.maxTextLength) {
        return { ok: false, code: 'invalidText' };
      }
      validEl.text = el.text;
      if (el.fontSize !== undefined) {
        if (!isFiniteInRange(el.fontSize, LIMITS.minFontSize, LIMITS.maxFontSize)) {
          return { ok: false, code: 'invalidElement' };
        }
        validEl.fontSize = Math.round(el.fontSize);
      } else {
        validEl.fontSize = 20;
      }
    }

    elements.push(validEl);
  }

  return {
    ok: true,
    scene: {
      version: 1,
      width: Math.round(obj.width),
      height: Math.round(obj.height),
      backdrop: obj.backdrop as BackdropMode,
      roughness: obj.roughness as RoughnessMode,
      elements,
    },
  };
}

export type SceneStats = {
  elementCount: number;
  byType: Record<ShapeKind, number>;
  svgBytes: number;
  jsonBytes: number;
};

export function getSceneStats(scene: BoardScene): SceneStats {
  const byType: Record<ShapeKind, number> = {
    pen: 0,
    rect: 0,
    diamond: 0,
    ellipse: 0,
    line: 0,
    arrow: 0,
    text: 0,
  };
  for (const el of scene.elements) {
    byType[el.type] += 1;
  }
  const svg = exportSceneSvg(scene);
  const json = serializeScene(scene);
  return {
    elementCount: scene.elements.length,
    byType,
    svgBytes: utf8ByteLength(svg),
    jsonBytes: utf8ByteLength(json),
  };
}
