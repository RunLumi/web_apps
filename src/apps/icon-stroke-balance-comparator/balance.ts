export type DisplaySize = 16 | 20 | 24 | 32 | 48 | 64;
export type ZoomFactor = 4 | 8;
export type LineCap = 'round' | 'butt' | 'square';
export type LineJoin = 'round' | 'miter' | 'bevel';
export type IconShapeKind =
  | 'home'
  | 'bell'
  | 'search'
  | 'circle'
  | 'square'
  | 'arrow-wide'
  | 'phone-tall'
  | 'star'
  | 'custom';

export type ScenarioId =
  | 'mixed-libraries'
  | 'over-bolded-corner'
  | 'aspect-imbalance'
  | 'retina-vs-heavy'
  | 'optical-keyline'
  | 'custom-svg';

export type KeylineKind = 'square' | 'circle' | 'horizontal-rect' | 'vertical-rect';

export type BalanceStatus = 'balanced' | 'minor-drift' | 'needs-fix';

export type WarningCode =
  | 'mixed-viewbox'
  | 'stroke-mismatch'
  | 'target-tolerance'
  | 'mixed-linecap'
  | 'mixed-linejoin'
  | 'non-integer-stroke'
  | 'ink-imbalance'
  | 'aspect-imbalance'
  | 'corner-radius-mismatch'
  | 'optical-center-drift';

export type WarningSeverity = 'error' | 'warning' | 'info';

export type ParseErrorCode = 'empty' | 'too-long' | 'unsafe-content' | 'no-primitives';

export type ValidationErrorCode =
  | 'icon-count'
  | 'invalid-display-size'
  | 'invalid-target-weight'
  | 'invalid-viewbox'
  | 'invalid-stroke'
  | 'invalid-scale'
  | 'invalid-corner-radius';

export type SafePrimitive =
  | {
      tag: 'path';
      d: string;
      fill?: string;
      stroke?: string;
      strokeWidth?: number;
      strokeLinecap?: LineCap;
      strokeLinejoin?: LineJoin;
    }
  | {
      tag: 'circle';
      cx: number;
      cy: number;
      r: number;
      fill?: string;
      stroke?: string;
      strokeWidth?: number;
    }
  | {
      tag: 'ellipse';
      cx: number;
      cy: number;
      rx: number;
      ry: number;
      fill?: string;
      stroke?: string;
      strokeWidth?: number;
    }
  | {
      tag: 'rect';
      x: number;
      y: number;
      width: number;
      height: number;
      rx?: number;
      ry?: number;
      fill?: string;
      stroke?: string;
      strokeWidth?: number;
    }
  | {
      tag: 'line';
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      stroke?: string;
      strokeWidth?: number;
      strokeLinecap?: LineCap;
    }
  | {
      tag: 'polyline' | 'polygon';
      points: string;
      fill?: string;
      stroke?: string;
      strokeWidth?: number;
      strokeLinecap?: LineCap;
      strokeLinejoin?: LineJoin;
    };

export type IconSlot = {
  id: string;
  label: string;
  shape: IconShapeKind;
  viewBoxWidth: number;
  viewBoxHeight: number;
  declaredStroke: number;
  lineCap: LineCap;
  lineJoin: LineJoin;
  scaleFactor: number;
  cornerRadius: number;
  rawSvg: string;
};

export type BoundingBox = {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
};

export type Point2D = {
  x: number;
  y: number;
};

export type ParsedSvgResult = {
  primitives: SafePrimitive[];
  detectedViewBox?: { w: number; h: number };
  detectedStroke?: number;
  detectedCap?: LineCap;
  detectedJoin?: LineJoin;
  strippedCount: number;
  errorCode?: ParseErrorCode;
};

export type IconMetrics = {
  id: string;
  label: string;
  shape: IconShapeKind;
  viewBoxWidth: number;
  viewBoxHeight: number;
  declaredStroke: number;
  lineCap: LineCap;
  lineJoin: LineJoin;
  scaleFactor: number;
  cornerRadius: number;
  cornerRadiusRatio: number;
  primitives: SafePrimitive[];
  parseError?: ParseErrorCode;
  strippedCount: number;
  renderedStrokePx: number;
  unscaledRenderedStrokePx: number;
  strokeDeltaFromTargetPx: number;
  withinTolerance: boolean;
  correctedStroke: number;
  correctedStrokeQuarterSnap: number;
  correctedStrokeHalfSnap: number;
  isIntegerRendered: boolean;
  isHalfStepRendered: boolean;
  bbox: BoundingBox;
  perimeter: number;
  complexityScore: number;
  bboxFillRatio: number;
  inkDensity: number;
  aspectRatio: number;
  opticalCenter: Point2D;
  geometricCenter: Point2D;
  centerOffsetX: number;
  centerOffsetY: number;
  centerOffsetPct: number;
  keylineKind: KeylineKind;
  keylineFitScore: number;
  visualWeightIndex: number;
};

export type BalanceWarning = {
  code: WarningCode;
  severity: WarningSeverity;
  iconIds: string[];
  value?: number;
  secondaryValue?: number;
  detail?: string;
};

export type ComparatorResult = {
  displaySize: DisplaySize;
  targetWeightPx: number;
  toleranceMinPx: number;
  toleranceMaxPx: number;
  toleranceRatio: number;
  icons: IconMetrics[];
  minRenderedStrokePx: number;
  maxRenderedStrokePx: number;
  strokeSpreadPx: number;
  avgRenderedStrokePx: number;
  inkSpreadRatio: number;
  balanceScore: number;
  status: BalanceStatus;
  warnings: BalanceWarning[];
  validationErrors: ValidationErrorCode[];
};

export const DISPLAY_SIZES: readonly DisplaySize[] = [16, 20, 24, 32, 48, 64];
export const ZOOM_FACTORS: readonly ZoomFactor[] = [4, 8];
export const LINE_CAPS: readonly LineCap[] = ['round', 'butt', 'square'];
export const LINE_JOINS: readonly LineJoin[] = ['round', 'miter', 'bevel'];
export const SHAPE_KINDS: readonly IconShapeKind[] = [
  'home',
  'bell',
  'search',
  'circle',
  'square',
  'arrow-wide',
  'phone-tall',
  'star',
  'custom',
];
export const SCENARIO_IDS: readonly ScenarioId[] = [
  'mixed-libraries',
  'over-bolded-corner',
  'aspect-imbalance',
  'retina-vs-heavy',
  'optical-keyline',
  'custom-svg',
];

export const MIN_ICONS = 2;
export const MAX_ICONS = 6;
export const MIN_VIEWBOX = 8;
export const MAX_VIEWBOX = 128;
export const MIN_STROKE = 0.25;
export const MAX_STROKE = 8;
export const MIN_TARGET_WEIGHT = 0.5;
export const MAX_TARGET_WEIGHT = 4;
export const MIN_SCALE = 0.5;
export const MAX_SCALE = 1.5;
export const MIN_CORNER_RADIUS = 0;
export const MAX_CORNER_RADIUS = 12;
export const MAX_RAW_SVG_LENGTH = 8000;
export const STROKE_DELTA_THRESHOLD = 0.15;
export const TOLERANCE_RATIO = 0.1;

export const DEFAULT_CUSTOM_SVG_A = `<svg viewBox="0 0 24 24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <rect x="3" y="4" width="18" height="16" rx="2" />
  <path d="M3 9h18" />
  <circle cx="8" cy="14.5" r="1.5" />
  <line x1="12" y1="14.5" x2="17" y2="14.5" />
</svg>`;

export const DEFAULT_CUSTOM_SVG_B = `<svg viewBox="0 0 20 20" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
  <circle cx="10" cy="10" r="7.5" />
  <path d="M10 6v4l2.75 2" />
</svg>`;

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function isSafeNumber(n: number, min = -1024, max = 1024): boolean {
  return Number.isFinite(n) && n >= min && n <= max;
}

export function getKeylineRects(
  viewBoxWidth: number,
  viewBoxHeight: number,
): Record<KeylineKind, { x: number; y: number; width: number; height: number; r?: number; rx?: number }> {
  const base = Math.min(viewBoxWidth, viewBoxHeight);
  const offsetX = (viewBoxWidth - base) / 2;
  const offsetY = (viewBoxHeight - base) / 2;

  const sqSize = base * (18 / 24);
  const circleDiameter = base * (20 / 24);
  const wideW = base * (20 / 24);
  const wideH = base * (16 / 24);

  return {
    square: {
      x: roundTo(offsetX + (base - sqSize) / 2, 2),
      y: roundTo(offsetY + (base - sqSize) / 2, 2),
      width: roundTo(sqSize, 2),
      height: roundTo(sqSize, 2),
      rx: roundTo(base * (2 / 24), 2),
    },
    circle: {
      x: roundTo(offsetX + (base - circleDiameter) / 2, 2),
      y: roundTo(offsetY + (base - circleDiameter) / 2, 2),
      width: roundTo(circleDiameter, 2),
      height: roundTo(circleDiameter, 2),
      r: roundTo(circleDiameter / 2, 2),
    },
    'horizontal-rect': {
      x: roundTo(offsetX + (base - wideW) / 2, 2),
      y: roundTo(offsetY + (base - wideH) / 2, 2),
      width: roundTo(wideW, 2),
      height: roundTo(wideH, 2),
      rx: roundTo(base * (2 / 24), 2),
    },
    'vertical-rect': {
      x: roundTo(offsetX + (base - wideH) / 2, 2),
      y: roundTo(offsetY + (base - wideW) / 2, 2),
      width: roundTo(wideH, 2),
      height: roundTo(wideW, 2),
      rx: roundTo(base * (2 / 24), 2),
    },
  };
}

export function buildPresetPrimitives(
  shape: IconShapeKind,
  viewBoxWidth: number,
  viewBoxHeight: number,
  cornerRadius: number,
): SafePrimitive[] {
  const sx = viewBoxWidth / 24;
  const sy = viewBoxHeight / 24;
  const s = Math.min(sx, sy);
  const ox = (viewBoxWidth - 24 * s) / 2;
  const oy = (viewBoxHeight - 24 * s) / 2;

  const px = (x: number) => roundTo(ox + x * s, 2);
  const py = (y: number) => roundTo(oy + y * s, 2);
  const ps = (v: number) => roundTo(v * s, 2);
  const cr = roundTo(clamp(cornerRadius, 0, 8) * s, 2);

  switch (shape) {
    case 'home':
      return [
        {
          tag: 'path',
          d: `M${px(3)} ${py(10.5)} L${px(12)} ${py(3)} L${px(21)} ${py(10.5)} V${py(19.5)} A${cr || 0.01} ${cr || 0.01} 0 0 1 ${px(19.5)} ${py(21)} H${px(4.5)} A${cr || 0.01} ${cr || 0.01} 0 0 1 ${px(3)} ${py(19.5)} Z`,
        },
        {
          tag: 'path',
          d: `M${px(9.5)} ${py(21)} V${py(14)} H${px(14.5)} V${py(21)}`,
        },
      ];
    case 'bell':
      return [
        {
          tag: 'path',
          d: `M${px(18)} ${py(8.5)} C${px(18)} ${py(5.19)} ${px(15.31)} ${py(2.5)} ${px(12)} ${py(2.5)} C${px(8.69)} ${py(2.5)} ${px(6)} ${py(5.19)} ${px(6)} ${py(8.5)} C${px(6)} ${py(14.5)} ${px(3.5)} ${py(16.5)} ${px(3.5)} ${py(16.5)} H${px(20.5)} C${px(20.5)} ${py(16.5)} ${px(18)} ${py(14.5)} ${px(18)} ${py(8.5)} Z`,
        },
        {
          tag: 'path',
          d: `M${px(9.75)} ${py(19.5)} C${px(10.15)} ${py(20.55)} ${px(11)} ${py(21.25)} ${px(12)} ${py(21.25)} C${px(13)} ${py(21.25)} ${px(13.85)} ${py(20.55)} ${px(14.25)} ${py(19.5)}`,
        },
      ];
    case 'search':
      return [
        { tag: 'circle', cx: px(11), cy: py(11), r: ps(7) },
        { tag: 'line', x1: px(20.5), y1: py(20.5), x2: px(16), y2: py(16) },
      ];
    case 'circle':
      return [
        { tag: 'circle', cx: px(12), cy: py(12), r: ps(10) },
        { tag: 'circle', cx: px(12), cy: py(12), r: ps(3.5) },
      ];
    case 'square':
      return [
        {
          tag: 'rect',
          x: px(3),
          y: py(3),
          width: ps(18),
          height: ps(18),
          rx: cr,
          ry: cr,
        },
        { tag: 'line', x1: px(8), y1: py(12), x2: px(16), y2: py(12) },
      ];
    case 'arrow-wide':
      return [
        { tag: 'line', x1: px(2), y1: py(12), x2: px(22), y2: py(12) },
        { tag: 'path', d: `M${px(15)} ${py(6)} L${px(22)} ${py(12)} L${px(15)} ${py(18)}` },
      ];
    case 'phone-tall':
      return [
        {
          tag: 'rect',
          x: px(6),
          y: py(2),
          width: ps(12),
          height: ps(20),
          rx: cr || ps(2),
          ry: cr || ps(2),
        },
        { tag: 'line', x1: px(10), y1: py(18.5), x2: px(14), y2: py(18.5) },
      ];
    case 'star':
      return [
        {
          tag: 'polygon',
          points: [
            [12, 2.5],
            [14.95, 8.48],
            [21.55, 9.44],
            [16.78, 14.09],
            [17.9, 20.66],
            [12, 17.56],
            [6.1, 20.66],
            [7.22, 14.09],
            [2.45, 9.44],
            [9.05, 8.48],
          ]
            .map(([x, y]) => `${px(x)},${py(y)}`)
            .join(' '),
        },
      ];
    case 'custom':
    default:
      return [];
  }
}

function parseAttributes(raw: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRegex = /([a-zA-Z_:][a-zA-Z0-9_.:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;
  let match: RegExpExecArray | null;
  while ((match = attrRegex.exec(raw)) !== null) {
    const key = match[1].toLowerCase();
    const val = match[2] ?? match[3] ?? match[4] ?? '';
    attrs[key] = val.trim();
  }
  return attrs;
}

function parseSafeColor(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const v = value.trim().toLowerCase();
  if (v === 'none' || v === 'currentcolor' || v === 'transparent') return v === 'currentcolor' ? 'currentColor' : v;
  if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v)) return v;
  return undefined;
}

function parseLineCap(value: string | undefined): LineCap | undefined {
  if (!value) return undefined;
  const v = value.trim().toLowerCase();
  return v === 'round' || v === 'butt' || v === 'square' ? v : undefined;
}

function parseLineJoin(value: string | undefined): LineJoin | undefined {
  if (!value) return undefined;
  const v = value.trim().toLowerCase();
  return v === 'round' || v === 'miter' || v === 'bevel' ? v : undefined;
}

const PATH_SAFE_REGEX = /^[MmLlHhVvCcSsQqTtAaZz0-9eE.,\s+-]+$/;
const POINTS_SAFE_REGEX = /^[0-9eE.,\s+-]+$/;
const UNSAFE_TAG_REGEX = /<(script|style|foreignobject|iframe|object|embed|image|feimage|use|a)\b/gi;
const UNSAFE_ATTR_REGEX = /\b(on[a-z]+|href|xlink:href)\s*=|javascript:|data:/gi;

export function parseSafeSvgPrimitives(rawSvg: string): ParsedSvgResult {
  const trimmed = rawSvg.trim();
  if (!trimmed) {
    return { primitives: [], strippedCount: 0, errorCode: 'empty' };
  }
  if (trimmed.length > MAX_RAW_SVG_LENGTH) {
    return { primitives: [], strippedCount: 0, errorCode: 'too-long' };
  }

  let strippedCount = 0;
  const unsafeTags = trimmed.match(UNSAFE_TAG_REGEX);
  const unsafeAttrs = trimmed.match(UNSAFE_ATTR_REGEX);
  if (unsafeTags) strippedCount += unsafeTags.length;
  if (unsafeAttrs) strippedCount += unsafeAttrs.length;

  let detectedViewBox: { w: number; h: number } | undefined;
  let detectedStroke: number | undefined;
  let detectedCap: LineCap | undefined;
  let detectedJoin: LineJoin | undefined;

  const svgOpenMatch = /<svg\b([^>]*)>/i.exec(trimmed);
  if (svgOpenMatch) {
    const svgAttrs = parseAttributes(svgOpenMatch[1]);
    if (svgAttrs.viewbox) {
      const nums = svgAttrs.viewbox.split(/[\s,]+/).map(Number);
      if (
        nums.length === 4 &&
        nums.every((n) => Number.isFinite(n)) &&
        nums[2] >= MIN_VIEWBOX &&
        nums[2] <= MAX_VIEWBOX &&
        nums[3] >= MIN_VIEWBOX &&
        nums[3] <= MAX_VIEWBOX
      ) {
        detectedViewBox = { w: nums[2], h: nums[3] };
      }
    }
    if (svgAttrs['stroke-width']) {
      const sw = Number(svgAttrs['stroke-width']);
      if (isSafeNumber(sw, MIN_STROKE, MAX_STROKE)) detectedStroke = sw;
    }
    detectedCap = parseLineCap(svgAttrs['stroke-linecap']);
    detectedJoin = parseLineJoin(svgAttrs['stroke-linejoin']);
  }

  // Strip script/style/foreignObject blocks entirely before scanning geometric primitives
  const cleaned = trimmed
    .replace(/<(script|style|foreignobject)\b[\s\S]*?<\/\1>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '');

  const primitives: SafePrimitive[] = [];
  const tagRegex = /<(path|circle|ellipse|rect|line|polyline|polygon)\b([^>]*?)\/?\s*>/gi;
  let match: RegExpExecArray | null;

  while ((match = tagRegex.exec(cleaned)) !== null && primitives.length < 64) {
    const tag = match[1].toLowerCase();
    const attrs = parseAttributes(match[2]);
    const fill = parseSafeColor(attrs.fill);
    const stroke = parseSafeColor(attrs.stroke);
    const swRaw = attrs['stroke-width'] !== undefined ? Number(attrs['stroke-width']) : undefined;
    const strokeWidth = swRaw !== undefined && isSafeNumber(swRaw, 0, MAX_STROKE) ? swRaw : undefined;
    const strokeLinecap = parseLineCap(attrs['stroke-linecap']);
    const strokeLinejoin = parseLineJoin(attrs['stroke-linejoin']);

    if (tag === 'path') {
      const d = attrs.d ?? '';
      if (d && d.length <= 2000 && PATH_SAFE_REGEX.test(d)) {
        primitives.push({ tag: 'path', d, fill, stroke, strokeWidth, strokeLinecap, strokeLinejoin });
      } else if (d) {
        strippedCount += 1;
      }
    } else if (tag === 'circle') {
      const cx = Number(attrs.cx ?? 0);
      const cy = Number(attrs.cy ?? 0);
      const r = Number(attrs.r);
      if (isSafeNumber(cx) && isSafeNumber(cy) && isSafeNumber(r, 0, 512)) {
        primitives.push({ tag: 'circle', cx, cy, r, fill, stroke, strokeWidth });
      } else {
        strippedCount += 1;
      }
    } else if (tag === 'ellipse') {
      const cx = Number(attrs.cx ?? 0);
      const cy = Number(attrs.cy ?? 0);
      const rx = Number(attrs.rx);
      const ry = Number(attrs.ry);
      if (isSafeNumber(cx) && isSafeNumber(cy) && isSafeNumber(rx, 0, 512) && isSafeNumber(ry, 0, 512)) {
        primitives.push({ tag: 'ellipse', cx, cy, rx, ry, fill, stroke, strokeWidth });
      } else {
        strippedCount += 1;
      }
    } else if (tag === 'rect') {
      const x = Number(attrs.x ?? 0);
      const y = Number(attrs.y ?? 0);
      const width = Number(attrs.width);
      const height = Number(attrs.height);
      const rx = attrs.rx !== undefined ? Number(attrs.rx) : undefined;
      const ry = attrs.ry !== undefined ? Number(attrs.ry) : undefined;
      if (
        isSafeNumber(x) &&
        isSafeNumber(y) &&
        isSafeNumber(width, 0, 512) &&
        isSafeNumber(height, 0, 512) &&
        (rx === undefined || isSafeNumber(rx, 0, 256)) &&
        (ry === undefined || isSafeNumber(ry, 0, 256))
      ) {
        primitives.push({ tag: 'rect', x, y, width, height, rx, ry, fill, stroke, strokeWidth });
      } else {
        strippedCount += 1;
      }
    } else if (tag === 'line') {
      const x1 = Number(attrs.x1 ?? 0);
      const y1 = Number(attrs.y1 ?? 0);
      const x2 = Number(attrs.x2 ?? 0);
      const y2 = Number(attrs.y2 ?? 0);
      if (isSafeNumber(x1) && isSafeNumber(y1) && isSafeNumber(x2) && isSafeNumber(y2)) {
        primitives.push({ tag: 'line', x1, y1, x2, y2, stroke, strokeWidth, strokeLinecap });
      } else {
        strippedCount += 1;
      }
    } else if (tag === 'polyline' || tag === 'polygon') {
      const points = attrs.points ?? '';
      if (points && points.length <= 2000 && POINTS_SAFE_REGEX.test(points)) {
        primitives.push({
          tag,
          points,
          fill,
          stroke,
          strokeWidth,
          strokeLinecap,
          strokeLinejoin,
        });
      } else if (points) {
        strippedCount += 1;
      }
    }
  }

  if (primitives.length === 0) {
    return {
      primitives: [],
      detectedViewBox,
      detectedStroke,
      detectedCap,
      detectedJoin,
      strippedCount,
      errorCode: strippedCount > 0 ? 'unsafe-content' : 'no-primitives',
    };
  }

  return {
    primitives,
    detectedViewBox,
    detectedStroke,
    detectedCap,
    detectedJoin,
    strippedCount,
  };
}

type Segment = { x1: number; y1: number; x2: number; y2: number };

function sampleCubicBezier(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  x3: number,
  y3: number,
  steps = 8,
): Segment[] {
  const segs: Segment[] = [];
  let px = x0;
  let py = y0;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const mt = 1 - t;
    const nx = mt * mt * mt * x0 + 3 * mt * mt * t * x1 + 3 * mt * t * t * x2 + t * t * t * x3;
    const ny = mt * mt * mt * y0 + 3 * mt * mt * t * y1 + 3 * mt * t * t * y2 + t * t * t * y3;
    segs.push({ x1: px, y1: py, x2: nx, y2: ny });
    px = nx;
    py = ny;
  }
  return segs;
}

function sampleQuadBezier(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  steps = 6,
): Segment[] {
  const segs: Segment[] = [];
  let px = x0;
  let py = y0;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const mt = 1 - t;
    const nx = mt * mt * x0 + 2 * mt * t * x1 + t * t * x2;
    const ny = mt * mt * y0 + 2 * mt * t * y1 + t * t * y2;
    segs.push({ x1: px, y1: py, x2: nx, y2: ny });
    px = nx;
    py = ny;
  }
  return segs;
}

function sampleEllipsePoints(cx: number, cy: number, rx: number, ry: number, steps = 24): Segment[] {
  const segs: Segment[] = [];
  let px = cx + rx;
  let py = cy;
  for (let i = 1; i <= steps; i++) {
    const angle = (i / steps) * Math.PI * 2;
    const nx = cx + rx * Math.cos(angle);
    const ny = cy + ry * Math.sin(angle);
    segs.push({ x1: px, y1: py, x2: nx, y2: ny });
    px = nx;
    py = ny;
  }
  return segs;
}

function parsePathSegments(d: string): { segments: Segment[]; commandCount: number } {
  const tokens = d.match(/[MmLlHhVvCcSsQqTtAaZz]|-?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/g) ?? [];
  const segments: Segment[] = [];
  let i = 0;
  let cmd = '';
  let cx = 0;
  let cy = 0;
  let startX = 0;
  let startY = 0;
  let prevCtrlX = 0;
  let prevCtrlY = 0;
  let prevCmd = '';
  let commandCount = 0;

  const isCmd = (tok: string) => /^[A-Za-z]$/.test(tok);
  const nextNum = (): number => {
    const v = Number(tokens[i]);
    i += 1;
    return Number.isFinite(v) ? v : 0;
  };

  while (i < tokens.length) {
    if (isCmd(tokens[i])) {
      cmd = tokens[i];
      i += 1;
    }
    if (!cmd) break;

    if (cmd === 'Z' || cmd === 'z') {
      commandCount += 1;
      if (Math.hypot(startX - cx, startY - cy) > 0.001) {
        segments.push({ x1: cx, y1: cy, x2: startX, y2: startY });
      }
      cx = startX;
      cy = startY;
      prevCmd = cmd;
      cmd = '';
      continue;
    }

    if (cmd === 'M' || cmd === 'm') {
      if (i + 1 >= tokens.length) break;
      const x = nextNum();
      const y = nextNum();
      cx = cmd === 'm' ? cx + x : x;
      cy = cmd === 'm' ? cy + y : y;
      startX = cx;
      startY = cy;
      commandCount += 1;
      prevCmd = cmd;
      // Subsequent coordinate pairs are treated as implicit L / l
      cmd = cmd === 'm' ? 'l' : 'L';
    } else if (cmd === 'L' || cmd === 'l') {
      if (i + 1 >= tokens.length) break;
      const x = nextNum();
      const y = nextNum();
      const nx = cmd === 'l' ? cx + x : x;
      const ny = cmd === 'l' ? cy + y : y;
      segments.push({ x1: cx, y1: cy, x2: nx, y2: ny });
      cx = nx;
      cy = ny;
      commandCount += 1;
      prevCmd = cmd;
    } else if (cmd === 'H' || cmd === 'h') {
      if (i >= tokens.length) break;
      const x = nextNum();
      const nx = cmd === 'h' ? cx + x : x;
      segments.push({ x1: cx, y1: cy, x2: nx, y2: cy });
      cx = nx;
      commandCount += 1;
      prevCmd = cmd;
    } else if (cmd === 'V' || cmd === 'v') {
      if (i >= tokens.length) break;
      const y = nextNum();
      const ny = cmd === 'v' ? cy + y : y;
      segments.push({ x1: cx, y1: cy, x2: cx, y2: ny });
      cy = ny;
      commandCount += 1;
      prevCmd = cmd;
    } else if (cmd === 'C' || cmd === 'c') {
      if (i + 5 >= tokens.length) break;
      const x1 = (cmd === 'c' ? cx : 0) + nextNum();
      const y1 = (cmd === 'c' ? cy : 0) + nextNum();
      const x2 = (cmd === 'c' ? cx : 0) + nextNum();
      const y2 = (cmd === 'c' ? cy : 0) + nextNum();
      const x3 = (cmd === 'c' ? cx : 0) + nextNum();
      const y3 = (cmd === 'c' ? cy : 0) + nextNum();
      segments.push(...sampleCubicBezier(cx, cy, x1, y1, x2, y2, x3, y3));
      prevCtrlX = x2;
      prevCtrlY = y2;
      cx = x3;
      cy = y3;
      commandCount += 1;
      prevCmd = cmd;
    } else if (cmd === 'S' || cmd === 's') {
      if (i + 3 >= tokens.length) break;
      const x1 = prevCmd === 'C' || prevCmd === 'c' || prevCmd === 'S' || prevCmd === 's' ? 2 * cx - prevCtrlX : cx;
      const y1 = prevCmd === 'C' || prevCmd === 'c' || prevCmd === 'S' || prevCmd === 's' ? 2 * cy - prevCtrlY : cy;
      const x2 = (cmd === 's' ? cx : 0) + nextNum();
      const y2 = (cmd === 's' ? cy : 0) + nextNum();
      const x3 = (cmd === 's' ? cx : 0) + nextNum();
      const y3 = (cmd === 's' ? cy : 0) + nextNum();
      segments.push(...sampleCubicBezier(cx, cy, x1, y1, x2, y2, x3, y3));
      prevCtrlX = x2;
      prevCtrlY = y2;
      cx = x3;
      cy = y3;
      commandCount += 1;
      prevCmd = cmd;
    } else if (cmd === 'Q' || cmd === 'q') {
      if (i + 3 >= tokens.length) break;
      const x1 = (cmd === 'q' ? cx : 0) + nextNum();
      const y1 = (cmd === 'q' ? cy : 0) + nextNum();
      const x2 = (cmd === 'q' ? cx : 0) + nextNum();
      const y2 = (cmd === 'q' ? cy : 0) + nextNum();
      segments.push(...sampleQuadBezier(cx, cy, x1, y1, x2, y2));
      prevCtrlX = x1;
      prevCtrlY = y1;
      cx = x2;
      cy = y2;
      commandCount += 1;
      prevCmd = cmd;
    } else if (cmd === 'T' || cmd === 't') {
      if (i + 1 >= tokens.length) break;
      const x1 = prevCmd === 'Q' || prevCmd === 'q' || prevCmd === 'T' || prevCmd === 't' ? 2 * cx - prevCtrlX : cx;
      const y1 = prevCmd === 'Q' || prevCmd === 'q' || prevCmd === 'T' || prevCmd === 't' ? 2 * cy - prevCtrlY : cy;
      const x2 = (cmd === 't' ? cx : 0) + nextNum();
      const y2 = (cmd === 't' ? cy : 0) + nextNum();
      segments.push(...sampleQuadBezier(cx, cy, x1, y1, x2, y2));
      prevCtrlX = x1;
      prevCtrlY = y1;
      cx = x2;
      cy = y2;
      commandCount += 1;
      prevCmd = cmd;
    } else if (cmd === 'A' || cmd === 'a') {
      if (i + 6 >= tokens.length) break;
      const rx = Math.abs(nextNum());
      const ry = Math.abs(nextNum());
      nextNum(); // rotation
      nextNum(); // large-arc-flag
      nextNum(); // sweep-flag
      const nx = (cmd === 'a' ? cx : 0) + nextNum();
      const ny = (cmd === 'a' ? cy : 0) + nextNum();
      // Approximate arc curve midpoint bulge proportional to min(r, chord/2) for bbox/perimeter accuracy
      const mx = (cx + nx) / 2;
      const my = (cy + ny) / 2;
      const chord = Math.hypot(nx - cx, ny - cy);
      if (rx > 0 && ry > 0 && chord > 0.001) {
        const bulge = Math.min(Math.max(rx, ry) * 0.4, chord * 0.25);
        const dx = (ny - cy) / chord;
        const dy = (cx - nx) / chord;
        segments.push(...sampleQuadBezier(cx, cy, mx + dx * bulge * 0.5, my + dy * bulge * 0.5, nx, ny, 4));
      } else {
        segments.push({ x1: cx, y1: cy, x2: nx, y2: ny });
      }
      cx = nx;
      cy = ny;
      commandCount += 1;
      prevCmd = cmd;
    } else {
      i += 1;
    }
  }

  return { segments, commandCount };
}

function parsePointsSegments(points: string, close: boolean): Segment[] {
  const nums = points.match(/-?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/g)?.map(Number) ?? [];
  const segs: Segment[] = [];
  if (nums.length < 4) return segs;
  for (let i = 2; i + 1 < nums.length; i += 2) {
    segs.push({ x1: nums[i - 2], y1: nums[i - 1], x2: nums[i], y2: nums[i + 1] });
  }
  if (close && nums.length >= 4) {
    const lastIdx = nums.length - (nums.length % 2 === 0 ? 2 : 3);
    segs.push({ x1: nums[lastIdx], y1: nums[lastIdx + 1], x2: nums[0], y2: nums[1] });
  }
  return segs;
}

export function extractPrimitiveGeometry(primitives: SafePrimitive[]): {
  segments: Segment[];
  commandCount: number;
} {
  const segments: Segment[] = [];
  let commandCount = 0;

  for (const p of primitives) {
    if (p.tag === 'path') {
      const parsed = parsePathSegments(p.d);
      segments.push(...parsed.segments);
      commandCount += Math.max(1, parsed.commandCount);
    } else if (p.tag === 'circle') {
      segments.push(...sampleEllipsePoints(p.cx, p.cy, p.r, p.r, 24));
      commandCount += 1;
    } else if (p.tag === 'ellipse') {
      segments.push(...sampleEllipsePoints(p.cx, p.cy, p.rx, p.ry, 24));
      commandCount += 1;
    } else if (p.tag === 'rect') {
      const { x, y, width, height } = p;
      const rx = Math.min(p.rx ?? 0, width / 2);
      const ry = Math.min(p.ry ?? rx, height / 2);
      if (rx > 0 && ry > 0) {
        // Slightly inset straight edges to reflect rounded corners
        segments.push(
          { x1: x + rx, y1: y, x2: x + width - rx, y2: y },
          { x1: x + width - rx, y1: y, x2: x + width, y2: y + ry },
          { x1: x + width, y1: y + ry, x2: x + width, y2: y + height - ry },
          { x1: x + width, y1: y + height - ry, x2: x + width - rx, y2: y + height },
          { x1: x + width - rx, y1: y + height, x2: x + rx, y2: y + height },
          { x1: x + rx, y1: y + height, x2: x, y2: y + height - ry },
          { x1: x, y1: y + height - ry, x2: x, y2: y + ry },
          { x1: x, y1: y + ry, x2: x + rx, y2: y },
        );
      } else {
        segments.push(
          { x1: x, y1: y, x2: x + width, y2: y },
          { x1: x + width, y1: y, x2: x + width, y2: y + height },
          { x1: x + width, y1: y + height, x2: x, y2: y + height },
          { x1: x, y1: y + height, x2: x, y2: y },
        );
      }
      commandCount += 1;
    } else if (p.tag === 'line') {
      segments.push({ x1: p.x1, y1: p.y1, x2: p.x2, y2: p.y2 });
      commandCount += 1;
    } else if (p.tag === 'polyline' || p.tag === 'polygon') {
      segments.push(...parsePointsSegments(p.points, p.tag === 'polygon'));
      commandCount += 1;
    }
  }

  return { segments, commandCount };
}

export function calculateRenderedStrokePx(
  declaredStroke: number,
  displaySize: number,
  viewBoxWidth: number,
  scaleFactor = 1,
): number {
  if (viewBoxWidth <= 0) return 0;
  return roundTo((declaredStroke * scaleFactor * displaySize) / viewBoxWidth, 3);
}

export function calculateCorrectedStroke(
  targetWeightPx: number,
  displaySize: number,
  viewBoxWidth: number,
  scaleFactor = 1,
): number {
  const denom = displaySize * scaleFactor;
  if (denom <= 0) return 0;
  return roundTo((targetWeightPx * viewBoxWidth) / denom, 2);
}

function classifyKeyline(aspectRatio: number, shape: IconShapeKind): KeylineKind {
  if (shape === 'circle') return 'circle';
  if (shape === 'arrow-wide' || aspectRatio > 1.2) return 'horizontal-rect';
  if (shape === 'phone-tall' || aspectRatio < 0.83) return 'vertical-rect';
  return 'square';
}

export function validateComparatorInput(
  icons: IconSlot[],
  displaySize: DisplaySize,
  targetWeightPx: number,
): ValidationErrorCode[] {
  const errors = new Set<ValidationErrorCode>();
  if (icons.length < MIN_ICONS || icons.length > MAX_ICONS) {
    errors.add('icon-count');
  }
  if (!DISPLAY_SIZES.includes(displaySize)) {
    errors.add('invalid-display-size');
  }
  if (!Number.isFinite(targetWeightPx) || targetWeightPx < MIN_TARGET_WEIGHT || targetWeightPx > MAX_TARGET_WEIGHT) {
    errors.add('invalid-target-weight');
  }
  for (const icon of icons) {
    if (
      !Number.isFinite(icon.viewBoxWidth) ||
      !Number.isFinite(icon.viewBoxHeight) ||
      icon.viewBoxWidth < MIN_VIEWBOX ||
      icon.viewBoxWidth > MAX_VIEWBOX ||
      icon.viewBoxHeight < MIN_VIEWBOX ||
      icon.viewBoxHeight > MAX_VIEWBOX
    ) {
      errors.add('invalid-viewbox');
    }
    if (!Number.isFinite(icon.declaredStroke) || icon.declaredStroke < MIN_STROKE || icon.declaredStroke > MAX_STROKE) {
      errors.add('invalid-stroke');
    }
    if (!Number.isFinite(icon.scaleFactor) || icon.scaleFactor < MIN_SCALE || icon.scaleFactor > MAX_SCALE) {
      errors.add('invalid-scale');
    }
    if (
      !Number.isFinite(icon.cornerRadius) ||
      icon.cornerRadius < MIN_CORNER_RADIUS ||
      icon.cornerRadius > MAX_CORNER_RADIUS
    ) {
      errors.add('invalid-corner-radius');
    }
  }
  return Array.from(errors);
}

export function analyzeIconSet(
  icons: IconSlot[],
  displaySize: DisplaySize,
  targetWeightPx: number,
): ComparatorResult {
  const validationErrors = validateComparatorInput(icons, displaySize, targetWeightPx);
  const safeDisplaySize = DISPLAY_SIZES.includes(displaySize) ? displaySize : 24;
  const safeTargetWeight = clamp(
    Number.isFinite(targetWeightPx) ? targetWeightPx : 1.5,
    MIN_TARGET_WEIGHT,
    MAX_TARGET_WEIGHT,
  );
  const toleranceMinPx = roundTo(safeTargetWeight * (1 - TOLERANCE_RATIO), 3);
  const toleranceMaxPx = roundTo(safeTargetWeight * (1 + TOLERANCE_RATIO), 3);

  const metrics: IconMetrics[] = icons.map((icon) => {
    const vbW = clamp(Number.isFinite(icon.viewBoxWidth) ? icon.viewBoxWidth : 24, MIN_VIEWBOX, MAX_VIEWBOX);
    const vbH = clamp(Number.isFinite(icon.viewBoxHeight) ? icon.viewBoxHeight : 24, MIN_VIEWBOX, MAX_VIEWBOX);
    const declaredStroke = clamp(
      Number.isFinite(icon.declaredStroke) ? icon.declaredStroke : 1.5,
      MIN_STROKE,
      MAX_STROKE,
    );
    const scaleFactor = clamp(Number.isFinite(icon.scaleFactor) ? icon.scaleFactor : 1, MIN_SCALE, MAX_SCALE);
    const cornerRadius = clamp(
      Number.isFinite(icon.cornerRadius) ? icon.cornerRadius : 0,
      MIN_CORNER_RADIUS,
      MAX_CORNER_RADIUS,
    );

    let primitives: SafePrimitive[];
    let parseError: ParseErrorCode | undefined;
    let strippedCount = 0;

    if (icon.shape === 'custom') {
      const parsed = parseSafeSvgPrimitives(icon.rawSvg);
      primitives = parsed.primitives;
      parseError = parsed.errorCode;
      strippedCount = parsed.strippedCount;
    } else {
      primitives = buildPresetPrimitives(icon.shape, vbW, vbH, cornerRadius);
    }

    const unscaledRenderedStrokePx = calculateRenderedStrokePx(declaredStroke, safeDisplaySize, vbW, 1);
    const renderedStrokePx = calculateRenderedStrokePx(declaredStroke, safeDisplaySize, vbW, scaleFactor);
    const strokeDeltaFromTargetPx = roundTo(renderedStrokePx - safeTargetWeight, 3);
    const withinTolerance = renderedStrokePx >= toleranceMinPx - 0.001 && renderedStrokePx <= toleranceMaxPx + 0.001;

    const correctedStroke = calculateCorrectedStroke(safeTargetWeight, safeDisplaySize, vbW, scaleFactor);
    const correctedStrokeQuarterSnap = roundTo(Math.round(correctedStroke * 4) / 4, 2);
    const correctedStrokeHalfSnap = roundTo(Math.round(correctedStroke * 2) / 2, 1);

    const isIntegerRendered = Math.abs(renderedStrokePx - Math.round(renderedStrokePx)) <= 0.02;
    const isHalfStepRendered = Math.abs(renderedStrokePx * 2 - Math.round(renderedStrokePx * 2)) <= 0.04;

    const { segments, commandCount } = extractPrimitiveGeometry(primitives);
    const geometricCenter: Point2D = { x: roundTo(vbW / 2, 2), y: roundTo(vbH / 2, 2) };

    let minX = vbW;
    let minY = vbH;
    let maxX = 0;
    let maxY = 0;
    let perimeter = 0;
    let weightedX = 0;
    let weightedY = 0;

    if (segments.length === 0) {
      minX = 0;
      minY = 0;
      maxX = 0;
      maxY = 0;
    } else {
      for (const seg of segments) {
        minX = Math.min(minX, seg.x1, seg.x2);
        minY = Math.min(minY, seg.y1, seg.y2);
        maxX = Math.max(maxX, seg.x1, seg.x2);
        maxY = Math.max(maxY, seg.y1, seg.y2);
        const len = Math.hypot(seg.x2 - seg.x1, seg.y2 - seg.y1);
        perimeter += len;
        weightedX += ((seg.x1 + seg.x2) / 2) * len;
        weightedY += ((seg.y1 + seg.y2) / 2) * len;
      }
    }

    const halfStroke = (declaredStroke * scaleFactor) / 2;
    const bboxWidth = segments.length > 0 ? Math.max(0, maxX - minX + halfStroke * 2) : 0;
    const bboxHeight = segments.length > 0 ? Math.max(0, maxY - minY + halfStroke * 2) : 0;
    const bbox: BoundingBox = {
      minX: segments.length > 0 ? roundTo(Math.max(0, minX - halfStroke), 2) : 0,
      minY: segments.length > 0 ? roundTo(Math.max(0, minY - halfStroke), 2) : 0,
      maxX: segments.length > 0 ? roundTo(Math.min(vbW, maxX + halfStroke), 2) : 0,
      maxY: segments.length > 0 ? roundTo(Math.min(vbH, maxY + halfStroke), 2) : 0,
      width: roundTo(Math.min(vbW, bboxWidth), 2),
      height: roundTo(Math.min(vbH, bboxHeight), 2),
    };

    const opticalCenter: Point2D =
      perimeter > 0
        ? { x: roundTo(weightedX / perimeter, 2), y: roundTo(weightedY / perimeter, 2) }
        : geometricCenter;

    const centerOffsetX = roundTo(opticalCenter.x - geometricCenter.x, 2);
    const centerOffsetY = roundTo(opticalCenter.y - geometricCenter.y, 2);
    const centerOffsetPct = roundTo((Math.hypot(centerOffsetX, centerOffsetY) / Math.max(vbW, vbH)) * 100, 1);

    const viewBoxArea = Math.max(1, vbW * vbH);
    const bboxArea = Math.max(1, bbox.width * bbox.height);
    const bboxFillRatio = roundTo(clamp(bboxArea / viewBoxArea, 0, 1), 3);

    // Ink density estimates painted stroke area relative to full icon viewBox square
    const paintedStrokeArea = perimeter * declaredStroke * scaleFactor;
    const inkDensity = roundTo(clamp(paintedStrokeArea / viewBoxArea, 0, 1), 3);

    const aspectRatio = bbox.height > 0 ? roundTo(bbox.width / bbox.height, 2) : 1;
    const keylineKind = classifyKeyline(aspectRatio, icon.shape);
    const keylineTarget = getKeylineRects(vbW, vbH)[keylineKind];
    const widthDiff = Math.abs(bbox.width - keylineTarget.width) / Math.max(1, keylineTarget.width);
    const heightDiff = Math.abs(bbox.height - keylineTarget.height) / Math.max(1, keylineTarget.height);
    const keylineFitScore = Math.round(clamp(100 - (widthDiff + heightDiff) * 100, 0, 100));

    // Combined visual weight index (0..100 scale centered near typical 24px UI icons)
    const visualWeightIndex = Math.round(clamp(inkDensity * 170 + renderedStrokePx * 18, 0, 100));

    return {
      id: icon.id,
      label: icon.label,
      shape: icon.shape,
      viewBoxWidth: vbW,
      viewBoxHeight: vbH,
      declaredStroke,
      lineCap: icon.lineCap,
      lineJoin: icon.lineJoin,
      scaleFactor,
      cornerRadius,
      cornerRadiusRatio: roundTo(cornerRadius / Math.min(vbW, vbH), 3),
      primitives,
      parseError,
      strippedCount,
      renderedStrokePx,
      unscaledRenderedStrokePx,
      strokeDeltaFromTargetPx,
      withinTolerance,
      correctedStroke,
      correctedStrokeQuarterSnap,
      correctedStrokeHalfSnap,
      isIntegerRendered,
      isHalfStepRendered,
      bbox,
      perimeter: roundTo(perimeter, 1),
      complexityScore: commandCount,
      bboxFillRatio,
      inkDensity,
      aspectRatio,
      opticalCenter,
      geometricCenter,
      centerOffsetX,
      centerOffsetY,
      centerOffsetPct,
      keylineKind,
      keylineFitScore,
      visualWeightIndex,
    };
  });

  const strokes = metrics.map((m) => m.renderedStrokePx);
  const minRenderedStrokePx = strokes.length > 0 ? roundTo(Math.min(...strokes), 3) : 0;
  const maxRenderedStrokePx = strokes.length > 0 ? roundTo(Math.max(...strokes), 3) : 0;
  const strokeSpreadPx = roundTo(maxRenderedStrokePx - minRenderedStrokePx, 3);
  const avgRenderedStrokePx =
    strokes.length > 0 ? roundTo(strokes.reduce((sum, v) => sum + v, 0) / strokes.length, 3) : 0;

  const inks = metrics.map((m) => m.inkDensity).filter((v) => v > 0);
  const inkSpreadRatio =
    inks.length >= 2 ? roundTo(Math.max(...inks) / Math.max(0.01, Math.min(...inks)), 2) : 1;

  const warnings: BalanceWarning[] = [];
  let score = 100;

  // 1. Mixed viewBox check
  const viewBoxSet = new Set(metrics.map((m) => `${m.viewBoxWidth}x${m.viewBoxHeight}`));
  if (viewBoxSet.size > 1) {
    warnings.push({
      code: 'mixed-viewbox',
      severity: 'warning',
      iconIds: metrics.map((m) => m.id),
      detail: Array.from(viewBoxSet).join(', '),
    });
    score -= 15;
  }

  // 2. Rendered stroke delta > 0.15 px
  if (strokeSpreadPx > STROKE_DELTA_THRESHOLD) {
    const heaviest = metrics.reduce((a, b) => (b.renderedStrokePx > a.renderedStrokePx ? b : a));
    const lightest = metrics.reduce((a, b) => (b.renderedStrokePx < a.renderedStrokePx ? b : a));
    warnings.push({
      code: 'stroke-mismatch',
      severity: 'error',
      iconIds: [lightest.id, heaviest.id],
      value: strokeSpreadPx,
      secondaryValue: STROKE_DELTA_THRESHOLD,
    });
    score -= Math.min(35, Math.round(strokeSpreadPx * 30));
  }

  // 3. Target tolerance (±10%)
  const outOfTolerance = metrics.filter((m) => !m.withinTolerance);
  if (outOfTolerance.length > 0) {
    warnings.push({
      code: 'target-tolerance',
      severity: 'warning',
      iconIds: outOfTolerance.map((m) => m.id),
      value: outOfTolerance.length,
      secondaryValue: safeTargetWeight,
    });
    if (strokeSpreadPx <= STROKE_DELTA_THRESHOLD) {
      score -= Math.min(20, outOfTolerance.length * 6);
    }
  }

  // 4. Mismatched linecap
  const capSet = new Set(metrics.map((m) => m.lineCap));
  if (capSet.size > 1) {
    warnings.push({
      code: 'mixed-linecap',
      severity: 'warning',
      iconIds: metrics.map((m) => m.id),
      detail: Array.from(capSet).join(', '),
    });
    score -= 10;
  }

  // 5. Mismatched linejoin
  const joinSet = new Set(metrics.map((m) => m.lineJoin));
  if (joinSet.size > 1) {
    warnings.push({
      code: 'mixed-linejoin',
      severity: 'warning',
      iconIds: metrics.map((m) => m.id),
      detail: Array.from(joinSet).join(', '),
    });
    score -= 10;
  }

  // 6. Non-integer rendered stroke at display size
  const nonIntegerIcons = metrics.filter((m) => !m.isIntegerRendered);
  if (nonIntegerIcons.length > 0) {
    const nonHalfIcons = metrics.filter((m) => !m.isHalfStepRendered);
    warnings.push({
      code: 'non-integer-stroke',
      severity: nonHalfIcons.length > 0 ? 'warning' : 'info',
      iconIds: nonIntegerIcons.map((m) => m.id),
      value: nonIntegerIcons.length,
    });
    score -= nonHalfIcons.length > 0 ? 8 : 3;
  }

  // 7. Ink density imbalance
  if (inkSpreadRatio > 2.0) {
    const densest = metrics.reduce((a, b) => (b.inkDensity > a.inkDensity ? b : a));
    const sparsest = metrics.reduce((a, b) => (b.inkDensity < a.inkDensity ? b : a));
    warnings.push({
      code: 'ink-imbalance',
      severity: 'warning',
      iconIds: [sparsest.id, densest.id],
      value: inkSpreadRatio,
    });
    score -= 10;
  }

  // 8. Aspect ratio imbalance
  const aspects = metrics.map((m) => m.aspectRatio).filter((v) => v > 0);
  if (aspects.length >= 2) {
    const aspectSpread = roundTo(Math.max(...aspects) / Math.min(...aspects), 2);
    if (aspectSpread > 2.2) {
      warnings.push({
        code: 'aspect-imbalance',
        severity: 'info',
        iconIds: metrics.map((m) => m.id),
        value: aspectSpread,
      });
      score -= 5;
    }
  }

  // 9. Corner radius consistency among corner-supporting icons
  const cornerIcons = metrics.filter((m) => m.shape === 'square' || m.shape === 'home' || m.shape === 'phone-tall');
  if (cornerIcons.length >= 2) {
    const ratios = cornerIcons.map((m) => m.cornerRadiusRatio);
    const radiusSpread = Math.max(...ratios) - Math.min(...ratios);
    if (radiusSpread > 0.04) {
      warnings.push({
        code: 'corner-radius-mismatch',
        severity: 'info',
        iconIds: cornerIcons.map((m) => m.id),
        value: roundTo(radiusSpread * 24, 2),
      });
      score -= 5;
    }
  }

  // 10. Optical center drift (> 8% of viewBox)
  const driftedIcons = metrics.filter((m) => m.centerOffsetPct > 8);
  if (driftedIcons.length > 0) {
    warnings.push({
      code: 'optical-center-drift',
      severity: 'info',
      iconIds: driftedIcons.map((m) => m.id),
      value: Math.max(...driftedIcons.map((m) => m.centerOffsetPct)),
    });
    score -= 5;
  }

  const balanceScore = Math.round(clamp(score, 0, 100));
  const status: BalanceStatus =
    balanceScore >= 85 ? 'balanced' : balanceScore >= 65 ? 'minor-drift' : 'needs-fix';

  return {
    displaySize: safeDisplaySize,
    targetWeightPx: safeTargetWeight,
    toleranceMinPx,
    toleranceMaxPx,
    toleranceRatio: TOLERANCE_RATIO,
    icons: metrics,
    minRenderedStrokePx,
    maxRenderedStrokePx,
    strokeSpreadPx,
    avgRenderedStrokePx,
    inkSpreadRatio,
    balanceScore,
    status,
    warnings,
    validationErrors,
  };
}

export function createScenario(id: ScenarioId): {
  displaySize: DisplaySize;
  targetWeightPx: number;
  icons: IconSlot[];
} {
  switch (id) {
    case 'mixed-libraries':
      return {
        displaySize: 24,
        targetWeightPx: 1.5,
        icons: [
          {
            id: 'icon-1',
            label: 'Home (24px)',
            shape: 'home',
            viewBoxWidth: 24,
            viewBoxHeight: 24,
            declaredStroke: 2,
            lineCap: 'round',
            lineJoin: 'round',
            scaleFactor: 1,
            cornerRadius: 2,
            rawSvg: '',
          },
          {
            id: 'icon-2',
            label: 'Bell (20px)',
            shape: 'bell',
            viewBoxWidth: 20,
            viewBoxHeight: 20,
            declaredStroke: 1.5,
            lineCap: 'round',
            lineJoin: 'round',
            scaleFactor: 1,
            cornerRadius: 2,
            rawSvg: '',
          },
          {
            id: 'icon-3',
            label: 'Search (32px)',
            shape: 'search',
            viewBoxWidth: 32,
            viewBoxHeight: 32,
            declaredStroke: 2,
            lineCap: 'round',
            lineJoin: 'round',
            scaleFactor: 1,
            cornerRadius: 2,
            rawSvg: '',
          },
        ],
      };

    case 'over-bolded-corner':
      return {
        displaySize: 24,
        targetWeightPx: 1.5,
        icons: [
          {
            id: 'icon-1',
            label: 'Home',
            shape: 'home',
            viewBoxWidth: 24,
            viewBoxHeight: 24,
            declaredStroke: 1.5,
            lineCap: 'round',
            lineJoin: 'round',
            scaleFactor: 1,
            cornerRadius: 2,
            rawSvg: '',
          },
          {
            id: 'icon-2',
            label: 'Bell',
            shape: 'bell',
            viewBoxWidth: 24,
            viewBoxHeight: 24,
            declaredStroke: 1.5,
            lineCap: 'round',
            lineJoin: 'round',
            scaleFactor: 1,
            cornerRadius: 2,
            rawSvg: '',
          },
          {
            id: 'icon-3',
            label: 'Search',
            shape: 'search',
            viewBoxWidth: 24,
            viewBoxHeight: 24,
            declaredStroke: 1.5,
            lineCap: 'round',
            lineJoin: 'round',
            scaleFactor: 1,
            cornerRadius: 2,
            rawSvg: '',
          },
          {
            id: 'icon-4',
            label: 'Box (Bold)',
            shape: 'square',
            viewBoxWidth: 24,
            viewBoxHeight: 24,
            declaredStroke: 2.75,
            lineCap: 'square',
            lineJoin: 'miter',
            scaleFactor: 1,
            cornerRadius: 0,
            rawSvg: '',
          },
        ],
      };

    case 'aspect-imbalance':
      return {
        displaySize: 24,
        targetWeightPx: 1.75,
        icons: [
          {
            id: 'icon-1',
            label: 'Wide Arrow',
            shape: 'arrow-wide',
            viewBoxWidth: 24,
            viewBoxHeight: 24,
            declaredStroke: 1.75,
            lineCap: 'round',
            lineJoin: 'round',
            scaleFactor: 1,
            cornerRadius: 2,
            rawSvg: '',
          },
          {
            id: 'icon-2',
            label: 'Tall Phone',
            shape: 'phone-tall',
            viewBoxWidth: 24,
            viewBoxHeight: 24,
            declaredStroke: 1.75,
            lineCap: 'round',
            lineJoin: 'round',
            scaleFactor: 1,
            cornerRadius: 2,
            rawSvg: '',
          },
          {
            id: 'icon-3',
            label: 'Square Frame',
            shape: 'square',
            viewBoxWidth: 24,
            viewBoxHeight: 24,
            declaredStroke: 1.75,
            lineCap: 'round',
            lineJoin: 'round',
            scaleFactor: 1,
            cornerRadius: 2,
            rawSvg: '',
          },
          {
            id: 'icon-4',
            label: 'Star Badge',
            shape: 'star',
            viewBoxWidth: 24,
            viewBoxHeight: 24,
            declaredStroke: 1.75,
            lineCap: 'round',
            lineJoin: 'round',
            scaleFactor: 1,
            cornerRadius: 2,
            rawSvg: '',
          },
        ],
      };

    case 'retina-vs-heavy':
      return {
        displaySize: 24,
        targetWeightPx: 1.5,
        icons: [
          {
            id: 'icon-1',
            label: 'Retina 32px',
            shape: 'bell',
            viewBoxWidth: 32,
            viewBoxHeight: 32,
            declaredStroke: 1,
            lineCap: 'round',
            lineJoin: 'round',
            scaleFactor: 1,
            cornerRadius: 2,
            rawSvg: '',
          },
          {
            id: 'icon-2',
            label: 'Heavy 24px',
            shape: 'home',
            viewBoxWidth: 24,
            viewBoxHeight: 24,
            declaredStroke: 2,
            lineCap: 'round',
            lineJoin: 'round',
            scaleFactor: 1,
            cornerRadius: 2,
            rawSvg: '',
          },
          {
            id: 'icon-3',
            label: 'Dense 16px',
            shape: 'search',
            viewBoxWidth: 16,
            viewBoxHeight: 16,
            declaredStroke: 1.5,
            lineCap: 'butt',
            lineJoin: 'round',
            scaleFactor: 1,
            cornerRadius: 1,
            rawSvg: '',
          },
        ],
      };

    case 'optical-keyline':
      return {
        displaySize: 32,
        targetWeightPx: 2,
        icons: [
          {
            id: 'icon-1',
            label: 'Circle',
            shape: 'circle',
            viewBoxWidth: 24,
            viewBoxHeight: 24,
            declaredStroke: 1.5,
            lineCap: 'round',
            lineJoin: 'round',
            scaleFactor: 1,
            cornerRadius: 2,
            rawSvg: '',
          },
          {
            id: 'icon-2',
            label: 'Square',
            shape: 'square',
            viewBoxWidth: 24,
            viewBoxHeight: 24,
            declaredStroke: 1.5,
            lineCap: 'round',
            lineJoin: 'round',
            scaleFactor: 1,
            cornerRadius: 2,
            rawSvg: '',
          },
          {
            id: 'icon-3',
            label: 'Horizontal',
            shape: 'arrow-wide',
            viewBoxWidth: 24,
            viewBoxHeight: 24,
            declaredStroke: 1.5,
            lineCap: 'round',
            lineJoin: 'round',
            scaleFactor: 1,
            cornerRadius: 2,
            rawSvg: '',
          },
          {
            id: 'icon-4',
            label: 'Vertical',
            shape: 'phone-tall',
            viewBoxWidth: 24,
            viewBoxHeight: 24,
            declaredStroke: 1.5,
            lineCap: 'round',
            lineJoin: 'round',
            scaleFactor: 1,
            cornerRadius: 2,
            rawSvg: '',
          },
        ],
      };

    case 'custom-svg':
    default:
      return {
        displaySize: 24,
        targetWeightPx: 1.75,
        icons: [
          {
            id: 'icon-1',
            label: 'Custom Card',
            shape: 'custom',
            viewBoxWidth: 24,
            viewBoxHeight: 24,
            declaredStroke: 2,
            lineCap: 'round',
            lineJoin: 'round',
            scaleFactor: 1,
            cornerRadius: 2,
            rawSvg: DEFAULT_CUSTOM_SVG_A,
          },
          {
            id: 'icon-2',
            label: 'Custom Clock',
            shape: 'custom',
            viewBoxWidth: 20,
            viewBoxHeight: 20,
            declaredStroke: 1.5,
            lineCap: 'round',
            lineJoin: 'round',
            scaleFactor: 1,
            cornerRadius: 2,
            rawSvg: DEFAULT_CUSTOM_SVG_B,
          },
        ],
      };
  }
}

export function slugifyToken(label: string, fallback: string): string {
  const slug = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || fallback;
}

export function buildCssTokens(result: ComparatorResult): string {
  const caps = Array.from(new Set(result.icons.map((i) => i.lineCap)));
  const joins = Array.from(new Set(result.icons.map((i) => i.lineJoin)));
  const recommendedCap = caps.length === 1 ? caps[0] : 'round';
  const recommendedJoin = joins.length === 1 ? joins[0] : 'round';

  const lines: string[] = [
    ':root {',
    `  --icon-display-size: ${result.displaySize}px;`,
    `  --icon-target-stroke-px: ${result.targetWeightPx}px;`,
    `  --icon-stroke-linecap: ${recommendedCap};`,
    `  --icon-stroke-linejoin: ${recommendedJoin};`,
  ];

  for (const icon of result.icons) {
    const tokenName = slugifyToken(icon.label, icon.id);
    lines.push(
      `  --icon-${tokenName}-stroke-width: ${icon.correctedStroke}; /* viewBox ${icon.viewBoxWidth}x${icon.viewBoxHeight}, was ${icon.declaredStroke} (${icon.renderedStrokePx.toFixed(2)}px) */`,
    );
  }

  lines.push('}');
  lines.push('');
  lines.push('.icon-normalized {');
  lines.push('  width: var(--icon-display-size);');
  lines.push('  height: var(--icon-display-size);');
  lines.push('  fill: none;');
  lines.push('  stroke: currentColor;');
  lines.push('  stroke-linecap: var(--icon-stroke-linecap);');
  lines.push('  stroke-linejoin: var(--icon-stroke-linejoin);');
  lines.push('}');
  return lines.join('\n');
}

export function buildJsonReport(result: ComparatorResult): string {
  const report = {
    displaySizePx: result.displaySize,
    targetWeightPx: result.targetWeightPx,
    toleranceBandPx: [result.toleranceMinPx, result.toleranceMaxPx],
    balanceScore: result.balanceScore,
    status: result.status,
    strokeSpreadPx: result.strokeSpreadPx,
    avgRenderedStrokePx: result.avgRenderedStrokePx,
    inkSpreadRatio: result.inkSpreadRatio,
    warnings: result.warnings,
    icons: result.icons.map((i) => ({
      id: i.id,
      label: i.label,
      shape: i.shape,
      viewBox: `${i.viewBoxWidth}x${i.viewBoxHeight}`,
      declaredStroke: i.declaredStroke,
      scaleFactor: i.scaleFactor,
      lineCap: i.lineCap,
      lineJoin: i.lineJoin,
      renderedStrokePx: i.renderedStrokePx,
      correctedStroke: i.correctedStroke,
      correctedStrokeQuarterSnap: i.correctedStrokeQuarterSnap,
      withinTolerance: i.withinTolerance,
      inkDensity: i.inkDensity,
      bboxFillRatio: i.bboxFillRatio,
      aspectRatio: i.aspectRatio,
      centerOffsetPct: i.centerOffsetPct,
      keylineKind: i.keylineKind,
      keylineFitScore: i.keylineFitScore,
      complexityScore: i.complexityScore,
      visualWeightIndex: i.visualWeightIndex,
    })),
  };
  return JSON.stringify(report, null, 2);
}
