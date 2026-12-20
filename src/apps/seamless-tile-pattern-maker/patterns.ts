export type PatternId =
  | 'polka-dots'
  | 'isometric-cubes'
  | 'hexagon-honeycomb'
  | 'herringbone-chevron'
  | 'seigaiha-waves'
  | 'diamond-argyle'
  | 'bauhaus-arcs'
  | 'graph-grid'
  | 'crosshatch-stripes'
  | 'moroccan-cross';

export type RotationAngle = 0 | 15 | 30 | 45 | 90;
export type PngScale = 1 | 2 | 4;
export type ExportTab = 'css' | 'svg';

export type PalettePresetId =
  | 'blueprint'
  | 'terracotta'
  | 'nordic-sage'
  | 'midnight-gold'
  | 'paper-ink'
  | 'retro-pastel';

export type PaletteColors = {
  foreground: string;
  accent: string;
  background: string;
};

export type PalettePreset = PaletteColors & {
  id: PalettePresetId;
};

export type TileElement =
  | {
      kind: 'circle';
      cx: number;
      cy: number;
      r: number;
      fill: string;
      fillOpacity?: number;
      stroke?: string;
      strokeWidth?: number;
      strokeOpacity?: number;
    }
  | {
      kind: 'polygon';
      points: string;
      fill: string;
      fillOpacity?: number;
      stroke?: string;
      strokeWidth?: number;
      strokeOpacity?: number;
      strokeLinejoin?: 'round' | 'miter' | 'bevel';
    }
  | {
      kind: 'path';
      d: string;
      fill: string;
      fillOpacity?: number;
      stroke?: string;
      strokeWidth?: number;
      strokeOpacity?: number;
      strokeLinecap?: 'butt' | 'round' | 'square';
      strokeLinejoin?: 'round' | 'miter' | 'bevel';
      strokeDasharray?: string;
    };

export const PATTERN_IDS: readonly PatternId[] = [
  'polka-dots',
  'isometric-cubes',
  'hexagon-honeycomb',
  'herringbone-chevron',
  'seigaiha-waves',
  'diamond-argyle',
  'bauhaus-arcs',
  'graph-grid',
  'crosshatch-stripes',
  'moroccan-cross',
];

export const ROTATION_OPTIONS: readonly RotationAngle[] = [0, 15, 30, 45, 90];
export const PNG_SCALES: readonly PngScale[] = [1, 2, 4];

export const PALETTE_PRESETS: readonly PalettePreset[] = [
  { id: 'blueprint', background: '#0b2545', foreground: '#60a5fa', accent: '#e0f2fe' },
  { id: 'terracotta', background: '#fdf2e9', foreground: '#c2593f', accent: '#e6a15c' },
  { id: 'nordic-sage', background: '#eef3ee', foreground: '#3f6a58', accent: '#9ab5a3' },
  { id: 'midnight-gold', background: '#111827', foreground: '#eab308', accent: '#f8fafc' },
  { id: 'paper-ink', background: '#faf8f5', foreground: '#1f2937', accent: '#9ca3af' },
  { id: 'retro-pastel', background: '#fff5f7', foreground: '#ec4899', accent: '#38bdf8' },
];

export const SCALE_MIN = 16;
export const SCALE_MAX = 160;
export const STROKE_MIN = 0.5;
export const STROKE_MAX = 12;
export const OPACITY_MIN = 0.1;
export const OPACITY_MAX = 1;

export type TileConfig = {
  pattern: PatternId;
  scale: number;
  strokeWidth: number;
  rotation: RotationAngle;
  foreground: string;
  accent: string;
  background: string;
  opacity: number;
};

export const DEFAULT_CONFIG: TileConfig = {
  pattern: 'isometric-cubes',
  scale: 64,
  strokeWidth: 1.5,
  rotation: 0,
  foreground: '#60a5fa',
  accent: '#e0f2fe',
  background: '#0b2545',
  opacity: 0.95,
};

export type PatternErrorCode =
  | 'INVALID_PATTERN'
  | 'INVALID_SCALE'
  | 'INVALID_STROKE'
  | 'INVALID_ROTATION'
  | 'INVALID_OPACITY'
  | 'INVALID_COLOR';

export type Result<T> = { ok: true; value: T } | { ok: false; error: PatternErrorCode };

export type GeneratedPattern = {
  pattern: PatternId;
  tileWidth: number;
  tileHeight: number;
  outputWidth: number;
  outputHeight: number;
  viewBox: string;
  tileViewBox: string;
  rotation: RotationAngle;
  usesPatternTransform: boolean;
  foreground: string;
  accent: string;
  background: string;
  opacity: number;
  strokeWidth: number;
  elements: TileElement[];
  innerMarkup: string;
  tileSvg: string;
  standaloneSvg: string;
  tileDataUri: string;
  cssDataUri: string;
  cssSnippet: string;
  svgBytes: number;
  cssBytes: number;
  downloadSvgName: string;
  downloadPngBaseName: string;
};

function round2(n: number): number {
  const r = Math.round(n * 100) / 100;
  return Object.is(r, -0) ? 0 : r;
}

function fmt(n: number): string {
  const r = round2(n);
  return Number.isInteger(r) ? String(r) : r.toFixed(2).replace(/\.?0+$/, '');
}

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function clampScale(value: number): number {
  return round2(clampNumber(value, SCALE_MIN, SCALE_MAX));
}

export function clampStroke(value: number): number {
  return round2(clampNumber(value, STROKE_MIN, STROKE_MAX));
}

export function clampOpacity(value: number): number {
  return round2(clampNumber(value, OPACITY_MIN, OPACITY_MAX));
}

export function normalizeHexColor(raw: string): string | null {
  const trimmed = raw.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(trimmed)) return trimmed;
  if (/^#[0-9a-f]{3}$/.test(trimmed)) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return null;
}

export function isLightColor(hex: string): boolean {
  const normalized = normalizeHexColor(hex);
  if (!normalized) return false;
  const r = parseInt(normalized.slice(1, 3), 16) / 255;
  const g = parseInt(normalized.slice(3, 5), 16) / 255;
  const b = parseInt(normalized.slice(5, 7), 16) / 255;
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.56;
}

export function hslToHex(h: number, s: number, l: number): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = clampNumber(s, 0, 100) / 100;
  const lig = clampNumber(l, 0, 100) / 100;
  const c = (1 - Math.abs(2 * lig - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = lig - c / 2;
  let rPrime = 0;
  let gPrime = 0;
  let bPrime = 0;
  if (hue < 60) {
    rPrime = c;
    gPrime = x;
  } else if (hue < 120) {
    rPrime = x;
    gPrime = c;
  } else if (hue < 180) {
    gPrime = c;
    bPrime = x;
  } else if (hue < 240) {
    gPrime = x;
    bPrime = c;
  } else if (hue < 300) {
    rPrime = x;
    bPrime = c;
  } else {
    rPrime = c;
    bPrime = x;
  }
  const toHex = (v: number): string =>
    Math.round(clampNumber((v + m) * 255, 0, 255))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(rPrime)}${toHex(gPrime)}${toHex(bPrime)}`;
}

/** Deterministic harmonious palette generator driven by golden-angle hue shifts. */
export function generateHarmonyPalette(step: number): PaletteColors {
  const safeStep = Number.isFinite(step) ? Math.abs(Math.floor(step)) : 1;
  const baseHue = (safeStep * 137.508 + 210) % 360;
  const scheme = safeStep % 3;
  const darkMode = safeStep % 2 === 0;
  const accentOffset = scheme === 0 ? 36 : scheme === 1 ? 150 : 210;
  const accentHue = (baseHue + accentOffset) % 360;

  if (darkMode) {
    return {
      background: hslToHex(baseHue, 34, 13),
      foreground: hslToHex(baseHue, 74, 62),
      accent: hslToHex(accentHue, 78, 82),
    };
  }
  return {
    background: hslToHex(baseHue, 32, 95),
    foreground: hslToHex(baseHue, 58, 36),
    accent: hslToHex(accentHue, 62, 58),
  };
}

export function swapPaletteColors(config: TileConfig): TileConfig {
  return {
    ...config,
    foreground: config.background,
    background: config.foreground,
  };
}

export function encodeSvgDataUri(svg: string): string {
  const withSingleQuotes = svg.replaceAll('"', "'");
  const encoded = withSingleQuotes
    .replaceAll('%', '%25')
    .replaceAll('#', '%23')
    .replaceAll('<', '%3C')
    .replaceAll('>', '%3E')
    .replaceAll('{', '%7B')
    .replaceAll('}', '%7D');
  return `url("data:image/svg+xml,${encoded}")`;
}

export function computePngDimensions(
  tileWidth: number,
  tileHeight: number,
  scaleFactor: PngScale,
): { width: number; height: number } {
  const factor = PNG_SCALES.includes(scaleFactor) ? scaleFactor : 1;
  return {
    width: Math.max(1, Math.round(tileWidth * factor)),
    height: Math.max(1, Math.round(tileHeight * factor)),
  };
}

function utf8ByteLength(text: string): number {
  let bytes = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code < 0x80) bytes += 1;
    else if (code < 0x800) bytes += 2;
    else if (code >= 0xd800 && code <= 0xdbff) {
      bytes += 4;
      i += 1;
    } else bytes += 3;
  }
  return bytes;
}

type TileGeometry = {
  width: number;
  height: number;
  elements: TileElement[];
};

function buildPolkaDots(s: number, sw: number, fg: string, accent: string, op: number): TileGeometry {
  const r = round2(clampNumber(s * 0.1 + sw * 0.45, 1.5, s * 0.24));
  const h = s / 2;
  const fillOpacity = op < 1 ? op : undefined;
  const elements: TileElement[] = [
    { kind: 'circle', cx: 0, cy: 0, r, fill: accent, fillOpacity },
    { kind: 'circle', cx: s, cy: 0, r, fill: accent, fillOpacity },
    { kind: 'circle', cx: 0, cy: s, r, fill: accent, fillOpacity },
    { kind: 'circle', cx: s, cy: s, r, fill: accent, fillOpacity },
    { kind: 'circle', cx: h, cy: h, r, fill: fg, fillOpacity },
  ];
  return { width: s, height: s, elements };
}

function buildIsometricCubes(
  s: number,
  sw: number,
  fg: string,
  accent: string,
  bg: string,
  op: number,
): TileGeometry {
  const w = s;
  const h = round2(s * Math.sqrt(3));
  const dx = w / 2;
  const r = h / 3;
  const dy = r / 2;
  const edgeW = round2(Math.min(sw, r * 0.16));
  const fillOpacity = op < 1 ? op : undefined;
  const shadeOpacity = round2(op * 0.55);
  const centers: readonly [number, number][] = [
    [0, -0.5 * r],
    [w, -0.5 * r],
    [dx, r],
    [0, 2.5 * r],
    [w, 2.5 * r],
  ];

  const elements: TileElement[] = [];
  for (const [cx, cy] of centers) {
    const top = `${fmt(cx)},${fmt(cy)} ${fmt(cx - dx)},${fmt(cy - dy)} ${fmt(cx)},${fmt(cy - r)} ${fmt(cx + dx)},${fmt(cy - dy)}`;
    const left = `${fmt(cx)},${fmt(cy)} ${fmt(cx - dx)},${fmt(cy - dy)} ${fmt(cx - dx)},${fmt(cy + dy)} ${fmt(cx)},${fmt(cy + r)}`;
    const right = `${fmt(cx)},${fmt(cy)} ${fmt(cx + dx)},${fmt(cy - dy)} ${fmt(cx + dx)},${fmt(cy + dy)} ${fmt(cx)},${fmt(cy + r)}`;

    elements.push({
      kind: 'polygon',
      points: top,
      fill: accent,
      fillOpacity,
      stroke: bg,
      strokeWidth: edgeW,
      strokeLinejoin: 'round',
    });
    elements.push({
      kind: 'polygon',
      points: left,
      fill: fg,
      fillOpacity,
      stroke: bg,
      strokeWidth: edgeW,
      strokeLinejoin: 'round',
    });
    elements.push({
      kind: 'polygon',
      points: right,
      fill: fg,
      fillOpacity: shadeOpacity < 1 ? shadeOpacity : undefined,
      stroke: bg,
      strokeWidth: edgeW,
      strokeLinejoin: 'round',
    });
  }

  return { width: w, height: h, elements };
}

function buildHexagonHoneycomb(s: number, sw: number, fg: string, accent: string, op: number): TileGeometry {
  const w = s;
  const h = round2(s * Math.sqrt(3));
  const dx = w / 2;
  const r = h / 3;
  const innerR = r * 0.56;
  const innerDx = innerR * (Math.sqrt(3) / 2);
  const strokeMain = round2(clampNumber(sw, 0.5, r * 0.3));
  const strokeSub = round2(clampNumber(sw * 0.55, 0.5, r * 0.2));
  const opMain = op < 1 ? op : undefined;
  const opSub = round2(op * 0.55);

  const elements: TileElement[] = [];
  const innerCenters: readonly [number, number][] = [
    [dx, r],
    [0, 2.5 * r],
    [w, 2.5 * r],
    [0, -0.5 * r],
    [w, -0.5 * r],
  ];

  for (const [cx, cy] of innerCenters) {
    const pts = [
      `${fmt(cx)},${fmt(cy - innerR)}`,
      `${fmt(cx + innerDx)},${fmt(cy - innerR / 2)}`,
      `${fmt(cx + innerDx)},${fmt(cy + innerR / 2)}`,
      `${fmt(cx)},${fmt(cy + innerR)}`,
      `${fmt(cx - innerDx)},${fmt(cy + innerR / 2)}`,
      `${fmt(cx - innerDx)},${fmt(cy - innerR / 2)}`,
    ].join(' ');
    elements.push({
      kind: 'polygon',
      points: pts,
      fill: 'none',
      stroke: accent,
      strokeWidth: strokeSub,
      strokeOpacity: opSub < 1 ? opSub : undefined,
      strokeLinejoin: 'round',
    });
  }

  // Exact non-duplicated honeycomb lattice edges (zero double-alpha artifacts).
  const latticePath = [
    `M0 ${fmt(0.5 * r)}L${fmt(dx)} 0L${fmt(w)} ${fmt(0.5 * r)}`,
    `M0 ${fmt(0.5 * r)}L0 ${fmt(1.5 * r)}`,
    `M0 ${fmt(1.5 * r)}L${fmt(dx)} ${fmt(2 * r)}L${fmt(w)} ${fmt(1.5 * r)}`,
    `M${fmt(dx)} ${fmt(2 * r)}L${fmt(dx)} ${fmt(h)}`,
  ].join('');

  elements.push({
    kind: 'path',
    d: latticePath,
    fill: 'none',
    stroke: fg,
    strokeWidth: strokeMain,
    strokeOpacity: opMain,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  });

  return { width: w, height: h, elements };
}

function buildHerringboneChevron(s: number, sw: number, fg: string, accent: string, op: number): TileGeometry {
  const strokeMain = round2(clampNumber(sw * 1.4, 0.75, s * 0.22));
  const strokeOpacity = op < 1 ? op : undefined;
  const amp = s * 0.28;
  const row = (baseY: number): string =>
    `M${fmt(-0.5 * s)} ${fmt(baseY - amp * 0.5)}L0 ${fmt(baseY + amp * 0.5)}L${fmt(0.5 * s)} ${fmt(baseY - amp * 0.5)}L${fmt(s)} ${fmt(baseY + amp * 0.5)}L${fmt(1.5 * s)} ${fmt(baseY - amp * 0.5)}`;

  const elements: TileElement[] = [
    { kind: 'path', d: row(-0.25 * s), fill: 'none', stroke: accent, strokeWidth: strokeMain, strokeOpacity, strokeLinecap: 'square', strokeLinejoin: 'miter' },
    { kind: 'path', d: row(0.25 * s), fill: 'none', stroke: fg, strokeWidth: strokeMain, strokeOpacity, strokeLinecap: 'square', strokeLinejoin: 'miter' },
    { kind: 'path', d: row(0.75 * s), fill: 'none', stroke: accent, strokeWidth: strokeMain, strokeOpacity, strokeLinecap: 'square', strokeLinejoin: 'miter' },
    { kind: 'path', d: row(1.25 * s), fill: 'none', stroke: fg, strokeWidth: strokeMain, strokeOpacity, strokeLinecap: 'square', strokeLinejoin: 'miter' },
  ];

  return { width: s, height: s, elements };
}

function buildSeigaihaWaves(
  s: number,
  sw: number,
  fg: string,
  accent: string,
  bg: string,
  op: number,
): TileGeometry {
  const w = s;
  const h = round2(s * 0.5);
  const r = s / 2;
  const line = round2(clampNumber(sw * 0.9, 0.5, r * 0.14));
  const strokeOpacity = op < 1 ? op : undefined;

  // Painter's algorithm sorted by ascending cy for exact seamless occlusion at y=0 and y=h.
  const fans: readonly [number, number][] = [
    [r, 0],
    [0, h * 0.5],
    [w, h * 0.5],
    [r, h],
    [0, h * 1.5],
    [w, h * 1.5],
    [r, h * 2],
  ];

  const rings: readonly { f: number; stroke: string; fill: string }[] = [
    { f: 1, stroke: fg, fill: bg },
    { f: 0.75, stroke: accent, fill: 'none' },
    { f: 0.5, stroke: fg, fill: 'none' },
    { f: 0.25, stroke: accent, fill: 'none' },
  ];

  const elements: TileElement[] = [];
  for (const [cx, cy] of fans) {
    for (const ring of rings) {
      elements.push({
        kind: 'circle',
        cx: round2(cx),
        cy: round2(cy),
        r: round2(r * ring.f),
        fill: ring.fill,
        stroke: ring.stroke,
        strokeWidth: line,
        strokeOpacity,
      });
    }
  }

  return { width: w, height: h, elements };
}

function buildDiamondArgyle(s: number, sw: number, fg: string, accent: string, op: number): TileGeometry {
  const w = s;
  const h = round2(s * 1.25);
  const diagLen = Math.hypot(w, h);
  const dashLen = round2(diagLen / 16);
  const lineW = round2(clampNumber(sw * 0.85, 0.5, s * 0.08));
  const fillOpacity = round2(op * 0.42);
  const strokeOpacity = op < 1 ? op : undefined;
  const borderOpacity = round2(op * 0.65);
  const diamondPts = `${fmt(w / 2)},0 ${fmt(w)},${fmt(h / 2)} ${fmt(w / 2)},${fmt(h)} 0,${fmt(h / 2)}`;

  const elements: TileElement[] = [
    { kind: 'polygon', points: diamondPts, fill: accent, fillOpacity: fillOpacity < 1 ? fillOpacity : undefined },
    {
      kind: 'path',
      d: `M0 0L${fmt(w)} ${fmt(h)}M${fmt(w)} 0L0 ${fmt(h)}`,
      fill: 'none',
      stroke: fg,
      strokeWidth: lineW,
      strokeOpacity,
      strokeDasharray: `${fmt(dashLen)} ${fmt(dashLen)}`,
      strokeLinecap: 'butt',
    },
    {
      kind: 'polygon',
      points: diamondPts,
      fill: 'none',
      stroke: fg,
      strokeWidth: round2(clampNumber(sw * 0.55, 0.5, s * 0.06)),
      strokeOpacity: borderOpacity < 1 ? borderOpacity : undefined,
    },
  ];

  return { width: w, height: h, elements };
}

function buildBauhausArcs(s: number, sw: number, fg: string, accent: string, op: number): TileGeometry {
  const q = s / 2;
  const innerR = round2(q * 0.52);
  const arcW = round2(clampNumber(sw * 1.5, 1, q * 0.34));
  const opMain = op < 1 ? op : undefined;
  const opSub = round2(op * 0.8);

  const elements: TileElement[] = [
    { kind: 'path', d: `M0 0L${fmt(innerR)} 0A${fmt(innerR)} ${fmt(innerR)} 0 0 1 0 ${fmt(innerR)}Z`, fill: fg, fillOpacity: opMain },
    { kind: 'path', d: `M${fmt(s)} 0L${fmt(s)} ${fmt(innerR)}A${fmt(innerR)} ${fmt(innerR)} 0 0 1 ${fmt(s - innerR)} 0Z`, fill: accent, fillOpacity: opMain },
    { kind: 'path', d: `M${fmt(s)} ${fmt(s)}L${fmt(s - innerR)} ${fmt(s)}A${fmt(innerR)} ${fmt(innerR)} 0 0 1 ${fmt(s)} ${fmt(s - innerR)}Z`, fill: fg, fillOpacity: opMain },
    { kind: 'path', d: `M0 ${fmt(s)}L0 ${fmt(s - innerR)}A${fmt(innerR)} ${fmt(innerR)} 0 0 1 ${fmt(innerR)} ${fmt(s)}Z`, fill: accent, fillOpacity: opMain },
    // C¹ tangent-continuous Truchet arcs meeting every edge midpoint orthogonally.
    { kind: 'path', d: `M0 ${fmt(q)}A${fmt(q)} ${fmt(q)} 0 0 0 ${fmt(q)} 0`, fill: 'none', stroke: fg, strokeWidth: arcW, strokeOpacity: opMain, strokeLinecap: 'butt' },
    { kind: 'path', d: `M${fmt(q)} ${fmt(s)}A${fmt(q)} ${fmt(q)} 0 0 0 ${fmt(s)} ${fmt(q)}`, fill: 'none', stroke: fg, strokeWidth: arcW, strokeOpacity: opMain, strokeLinecap: 'butt' },
    { kind: 'path', d: `M${fmt(q)} 0A${fmt(q)} ${fmt(q)} 0 0 0 ${fmt(s)} ${fmt(q)}`, fill: 'none', stroke: accent, strokeWidth: arcW, strokeOpacity: opSub < 1 ? opSub : undefined, strokeLinecap: 'butt' },
    { kind: 'path', d: `M0 ${fmt(q)}A${fmt(q)} ${fmt(q)} 0 0 1 ${fmt(q)} ${fmt(s)}`, fill: 'none', stroke: accent, strokeWidth: arcW, strokeOpacity: opSub < 1 ? opSub : undefined, strokeLinecap: 'butt' },
  ];

  return { width: s, height: s, elements };
}

function buildGraphGrid(s: number, sw: number, fg: string, accent: string, op: number): TileGeometry {
  const minorW = round2(clampNumber(sw * 0.45, 0.5, s * 0.03));
  const majorW = round2(clampNumber(sw, 0.5, s * 0.08));
  const tickW = round2(clampNumber(sw * 1.4, 1, s * 0.1));
  const tick = round2(s * 0.08);
  const subOp = round2(op * 0.35);
  const opMain = op < 1 ? op : undefined;
  const subPath = [s * 0.25, s * 0.5, s * 0.75]
    .map((p) => `M${fmt(p)} 0V${fmt(s)}M0 ${fmt(p)}H${fmt(s)}`)
    .join('');

  const crosshairs = [
    `M0 0H${fmt(tick)}M0 0V${fmt(tick)}`,
    `M${fmt(s)} 0H${fmt(s - tick)}M${fmt(s)} 0V${fmt(tick)}`,
    `M0 ${fmt(s)}H${fmt(tick)}M0 ${fmt(s)}V${fmt(s - tick)}`,
    `M${fmt(s)} ${fmt(s)}H${fmt(s - tick)}M${fmt(s)} ${fmt(s)}V${fmt(s - tick)}`,
  ].join('');

  const elements: TileElement[] = [
    { kind: 'path', d: subPath, fill: 'none', stroke: accent, strokeWidth: minorW, strokeOpacity: subOp < 1 ? subOp : undefined },
    // Major border drawn strictly at x=0 and y=0 so tiled edges never double-draw.
    { kind: 'path', d: `M0 0H${fmt(s)}M0 0V${fmt(s)}`, fill: 'none', stroke: fg, strokeWidth: majorW, strokeOpacity: opMain },
    { kind: 'path', d: crosshairs, fill: 'none', stroke: fg, strokeWidth: tickW, strokeOpacity: opMain, strokeLinecap: 'square' },
  ];

  return { width: s, height: s, elements };
}

function buildCrosshatchStripes(s: number, sw: number, fg: string, accent: string, op: number): TileGeometry {
  const lineW = round2(clampNumber(sw, 0.5, s * 0.14));
  const pad = s * 0.25;
  const opMain = op < 1 ? op : undefined;
  const opSub = round2(op * 0.68);

  const fwd = [
    `M${fmt(-pad)} ${fmt(0.5 * s + pad)}L${fmt(0.5 * s + pad)} ${fmt(-pad)}`,
    `M${fmt(-pad)} ${fmt(s + pad)}L${fmt(s + pad)} ${fmt(-pad)}`,
    `M${fmt(0.5 * s - pad)} ${fmt(s + pad)}L${fmt(s + pad)} ${fmt(0.5 * s - pad)}`,
  ].join('');

  const bwd = [
    `M${fmt(-pad)} ${fmt(0.5 * s - pad)}L${fmt(0.5 * s + pad)} ${fmt(s + pad)}`,
    `M${fmt(-pad)} ${fmt(-pad)}L${fmt(s + pad)} ${fmt(s + pad)}`,
    `M${fmt(0.5 * s - pad)} ${fmt(-pad)}L${fmt(s + pad)} ${fmt(0.5 * s + pad)}`,
  ].join('');

  const elements: TileElement[] = [
    { kind: 'path', d: bwd, fill: 'none', stroke: accent, strokeWidth: lineW, strokeOpacity: opSub < 1 ? opSub : undefined, strokeLinecap: 'square' },
    { kind: 'path', d: fwd, fill: 'none', stroke: fg, strokeWidth: lineW, strokeOpacity: opMain, strokeLinecap: 'square' },
  ];

  return { width: s, height: s, elements };
}

function buildMoroccanCross(s: number, sw: number, fg: string, accent: string, op: number): TileGeometry {
  const h = s / 2;
  const arm = round2(s * 0.27);
  const wArm = round2(clampNumber(s * 0.08 + sw * 0.9, s * 0.06, s * 0.16));
  const d = round2(s * 0.15);
  const strokeW = round2(clampNumber(sw * 0.7, 0.5, s * 0.06));
  const opMain = op < 1 ? op : undefined;
  const opSub = round2(op * 0.65);

  const crossPath = [
    `M${fmt(h - wArm)} ${fmt(h - arm)}`,
    `L${fmt(h + wArm)} ${fmt(h - arm)}`,
    `L${fmt(h + wArm)} ${fmt(h - wArm)}`,
    `L${fmt(h + arm)} ${fmt(h - wArm)}`,
    `L${fmt(h + arm)} ${fmt(h + wArm)}`,
    `L${fmt(h + wArm)} ${fmt(h + wArm)}`,
    `L${fmt(h + wArm)} ${fmt(h + arm)}`,
    `L${fmt(h - wArm)} ${fmt(h + arm)}`,
    `L${fmt(h - wArm)} ${fmt(h + wArm)}`,
    `L${fmt(h - arm)} ${fmt(h + wArm)}`,
    `L${fmt(h - arm)} ${fmt(h - wArm)}`,
    `L${fmt(h - wArm)} ${fmt(h - wArm)}Z`,
  ].join('');

  const connectors =
    `M${fmt(h)} 0V${fmt(h - arm)}M${fmt(h)} ${fmt(h + arm)}V${fmt(s)}` +
    `M0 ${fmt(h)}H${fmt(h - arm)}M${fmt(h + arm)} ${fmt(h)}H${fmt(s)}`;

  const cornerPts = (cx: number, cy: number): string =>
    `${fmt(cx)},${fmt(cy - d)} ${fmt(cx + d)},${fmt(cy)} ${fmt(cx)},${fmt(cy + d)} ${fmt(cx - d)},${fmt(cy)}`;

  const elements: TileElement[] = [
    { kind: 'path', d: connectors, fill: 'none', stroke: accent, strokeWidth: strokeW, strokeOpacity: opSub < 1 ? opSub : undefined },
    { kind: 'polygon', points: cornerPts(0, 0), fill: accent, fillOpacity: opMain },
    { kind: 'polygon', points: cornerPts(s, 0), fill: accent, fillOpacity: opMain },
    { kind: 'polygon', points: cornerPts(0, s), fill: accent, fillOpacity: opMain },
    { kind: 'polygon', points: cornerPts(s, s), fill: accent, fillOpacity: opMain },
    { kind: 'path', d: crossPath, fill: fg, fillOpacity: opMain },
  ];

  return { width: s, height: s, elements };
}

function serializeElement(el: TileElement): string {
  if (el.kind === 'circle') {
    const attrs: string[] = [
      `cx="${fmt(el.cx)}"`,
      `cy="${fmt(el.cy)}"`,
      `r="${fmt(el.r)}"`,
      `fill="${el.fill}"`,
    ];
    if (el.fillOpacity !== undefined && el.fillOpacity < 1) {
      attrs.push(`fill-opacity="${fmt(el.fillOpacity)}"`);
    }
    if (el.stroke) attrs.push(`stroke="${el.stroke}"`);
    if (el.strokeWidth !== undefined) attrs.push(`stroke-width="${fmt(el.strokeWidth)}"`);
    if (el.strokeOpacity !== undefined && el.strokeOpacity < 1) {
      attrs.push(`stroke-opacity="${fmt(el.strokeOpacity)}"`);
    }
    return `<circle ${attrs.join(' ')}/>`;
  }
  if (el.kind === 'polygon') {
    const attrs: string[] = [`points="${el.points}"`, `fill="${el.fill}"`];
    if (el.fillOpacity !== undefined && el.fillOpacity < 1) {
      attrs.push(`fill-opacity="${fmt(el.fillOpacity)}"`);
    }
    if (el.stroke) attrs.push(`stroke="${el.stroke}"`);
    if (el.strokeWidth !== undefined) attrs.push(`stroke-width="${fmt(el.strokeWidth)}"`);
    if (el.strokeOpacity !== undefined && el.strokeOpacity < 1) {
      attrs.push(`stroke-opacity="${fmt(el.strokeOpacity)}"`);
    }
    if (el.strokeLinejoin) attrs.push(`stroke-linejoin="${el.strokeLinejoin}"`);
    return `<polygon ${attrs.join(' ')}/>`;
  }
  const attrs: string[] = [`d="${el.d}"`, `fill="${el.fill}"`];
  if (el.fillOpacity !== undefined && el.fillOpacity < 1) {
    attrs.push(`fill-opacity="${fmt(el.fillOpacity)}"`);
  }
  if (el.stroke) attrs.push(`stroke="${el.stroke}"`);
  if (el.strokeWidth !== undefined) attrs.push(`stroke-width="${fmt(el.strokeWidth)}"`);
  if (el.strokeOpacity !== undefined && el.strokeOpacity < 1) {
    attrs.push(`stroke-opacity="${fmt(el.strokeOpacity)}"`);
  }
  if (el.strokeLinecap) attrs.push(`stroke-linecap="${el.strokeLinecap}"`);
  if (el.strokeLinejoin) attrs.push(`stroke-linejoin="${el.strokeLinejoin}"`);
  if (el.strokeDasharray) attrs.push(`stroke-dasharray="${el.strokeDasharray}"`);
  return `<path ${attrs.join(' ')}/>`;
}

function buildPatternGeometry(
  pattern: PatternId,
  scale: number,
  strokeWidth: number,
  fg: string,
  accent: string,
  bg: string,
  opacity: number,
): TileGeometry {
  switch (pattern) {
    case 'polka-dots':
      return buildPolkaDots(scale, strokeWidth, fg, accent, opacity);
    case 'isometric-cubes':
      return buildIsometricCubes(scale, strokeWidth, fg, accent, bg, opacity);
    case 'hexagon-honeycomb':
      return buildHexagonHoneycomb(scale, strokeWidth, fg, accent, opacity);
    case 'herringbone-chevron':
      return buildHerringboneChevron(scale, strokeWidth, fg, accent, opacity);
    case 'seigaiha-waves':
      return buildSeigaihaWaves(scale, strokeWidth, fg, accent, bg, opacity);
    case 'diamond-argyle':
      return buildDiamondArgyle(scale, strokeWidth, fg, accent, opacity);
    case 'bauhaus-arcs':
      return buildBauhausArcs(scale, strokeWidth, fg, accent, opacity);
    case 'graph-grid':
      return buildGraphGrid(scale, strokeWidth, fg, accent, opacity);
    case 'crosshatch-stripes':
      return buildCrosshatchStripes(scale, strokeWidth, fg, accent, opacity);
    case 'moroccan-cross':
      return buildMoroccanCross(scale, strokeWidth, fg, accent, opacity);
  }
}

export function generateTilePattern(config: TileConfig): Result<GeneratedPattern> {
  if (!PATTERN_IDS.includes(config.pattern)) {
    return { ok: false, error: 'INVALID_PATTERN' };
  }
  if (!Number.isFinite(config.scale) || config.scale < SCALE_MIN || config.scale > SCALE_MAX) {
    return { ok: false, error: 'INVALID_SCALE' };
  }
  if (
    !Number.isFinite(config.strokeWidth) ||
    config.strokeWidth < STROKE_MIN ||
    config.strokeWidth > STROKE_MAX
  ) {
    return { ok: false, error: 'INVALID_STROKE' };
  }
  if (!ROTATION_OPTIONS.includes(config.rotation)) {
    return { ok: false, error: 'INVALID_ROTATION' };
  }
  if (
    !Number.isFinite(config.opacity) ||
    config.opacity < OPACITY_MIN ||
    config.opacity > OPACITY_MAX
  ) {
    return { ok: false, error: 'INVALID_OPACITY' };
  }

  const fg = normalizeHexColor(config.foreground);
  const accent = normalizeHexColor(config.accent);
  const bg = normalizeHexColor(config.background);
  if (!fg || !accent || !bg) {
    return { ok: false, error: 'INVALID_COLOR' };
  }

  const scale = round2(config.scale);
  const strokeWidth = round2(config.strokeWidth);
  const opacity = round2(config.opacity);
  const rotation = config.rotation;

  const geom = buildPatternGeometry(config.pattern, scale, strokeWidth, fg, accent, bg, opacity);
  const tileWidth = round2(geom.width);
  const tileHeight = round2(geom.height);
  const tileViewBox = `0 0 ${fmt(tileWidth)} ${fmt(tileHeight)}`;
  const innerMarkup = geom.elements.map(serializeElement).join('');

  const bgRect = `<rect width="${fmt(tileWidth)}" height="${fmt(tileHeight)}" fill="${bg}"/>`;
  const tileSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${fmt(tileWidth)}" height="${fmt(tileHeight)}" viewBox="${tileViewBox}">${bgRect}${innerMarkup}</svg>`;

  const usesPatternTransform = rotation === 15 || rotation === 30 || rotation === 45;
  let outputWidth = tileWidth;
  let outputHeight = tileHeight;
  let viewBox = tileViewBox;
  let standaloneSvg = tileSvg;

  if (rotation === 90) {
    outputWidth = tileHeight;
    outputHeight = tileWidth;
    viewBox = `0 0 ${fmt(outputWidth)} ${fmt(outputHeight)}`;
    standaloneSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${fmt(outputWidth)}" height="${fmt(outputHeight)}" viewBox="${viewBox}"><rect width="${fmt(outputWidth)}" height="${fmt(outputHeight)}" fill="${bg}"/><g transform="translate(${fmt(outputWidth)} 0) rotate(90)">${innerMarkup}</g></svg>`;
  } else if (usesPatternTransform) {
    outputWidth = round2(Math.max(tileWidth, tileHeight) * 4);
    outputHeight = outputWidth;
    viewBox = `0 0 ${fmt(outputWidth)} ${fmt(outputHeight)}`;
    standaloneSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${fmt(outputWidth)}" height="${fmt(outputHeight)}" viewBox="${viewBox}"><defs><pattern id="tile-pattern" width="${fmt(tileWidth)}" height="${fmt(tileHeight)}" patternUnits="userSpaceOnUse" patternTransform="rotate(${rotation})">${bgRect}${innerMarkup}</pattern></defs><rect width="100%" height="100%" fill="url(#tile-pattern)"/></svg>`;
  }

  const tileDataUri = encodeSvgDataUri(tileSvg);
  const cssDataUri = encodeSvgDataUri(standaloneSvg);
  const cssBgSize = `${fmt(outputWidth)}px ${fmt(outputHeight)}px`;

  const cssSnippet = [
    '.tile-pattern {',
    `  background-color: ${bg};`,
    `  background-image: ${cssDataUri};`,
    '  background-repeat: repeat;',
    `  background-size: ${cssBgSize};`,
    '}',
  ].join('\n');

  const baseName = `tile-${config.pattern}-${fmt(scale)}px-${rotation}deg`;

  return {
    ok: true,
    value: {
      pattern: config.pattern,
      tileWidth,
      tileHeight,
      outputWidth,
      outputHeight,
      viewBox,
      tileViewBox,
      rotation,
      usesPatternTransform,
      foreground: fg,
      accent,
      background: bg,
      opacity,
      strokeWidth,
      elements: geom.elements,
      innerMarkup,
      tileSvg,
      standaloneSvg,
      tileDataUri,
      cssDataUri,
      cssSnippet,
      svgBytes: utf8ByteLength(standaloneSvg),
      cssBytes: utf8ByteLength(cssSnippet),
      downloadSvgName: `${baseName}.svg`,
      downloadPngBaseName: baseName,
    },
  };
}
