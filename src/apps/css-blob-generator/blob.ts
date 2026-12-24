export type RadiusKey = 'hTL' | 'hTR' | 'hBR' | 'hBL' | 'vTL' | 'vTR' | 'vBR' | 'vBL';

export type SymmetricEdge = 'top' | 'right' | 'bottom' | 'left';

export type BlobMode = 'symmetric' | 'full';

export type FillMode = 'solid' | 'gradient';

export type OutputFormat = 'rule' | 'snippet';

export type BlobRadii = Record<RadiusKey, number>;

export type SymmetricEdges = Record<SymmetricEdge, number>;

export type BlobFill = {
  mode: FillMode;
  color: string;
  colorEnd: string;
  angle: number;
};

export type BlobConfig = {
  radii: BlobRadii;
  width: number;
  height: number;
  fill: BlobFill;
  selector: string;
};

export type PresetId = 'liquidDrop' | 'pebble' | 'squircle' | 'egg' | 'leaf' | 'cloud';

export type BlobPreset = {
  id: PresetId;
  radii: BlobRadii;
  width: number;
  height: number;
  mode: BlobMode;
};

export type ValidationErrorCode =
  | 'not_finite'
  | 'out_of_range'
  | 'invalid_hex'
  | 'invalid_dimension'
  | 'invalid_angle'
  | 'invalid_selector';

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: ValidationErrorCode; field?: string };

export const RADIUS_MIN = 0;
export const RADIUS_MAX = 100;
export const SIZE_MIN = 80;
export const SIZE_MAX = 420;
export const ANGLE_MIN = 0;
export const ANGLE_MAX = 360;

export const HORIZONTAL_KEYS: readonly RadiusKey[] = ['hTL', 'hTR', 'hBR', 'hBL'];
export const VERTICAL_KEYS: readonly RadiusKey[] = ['vTL', 'vTR', 'vBR', 'vBL'];
export const ALL_RADIUS_KEYS: readonly RadiusKey[] = [...HORIZONTAL_KEYS, ...VERTICAL_KEYS];
export const SYMMETRIC_EDGES: readonly SymmetricEdge[] = ['top', 'right', 'bottom', 'left'];

export const DEFAULT_SELECTOR = '.blob';

export const DEFAULT_FILL: BlobFill = {
  mode: 'gradient',
  color: '#2563eb',
  colorEnd: '#7c3aed',
  angle: 135,
};

export const DEFAULT_PRESET_ID: PresetId = 'liquidDrop';

export const PRESETS: readonly BlobPreset[] = [
  {
    id: 'liquidDrop',
    radii: { hTL: 30, hTR: 70, hBR: 70, hBL: 30, vTL: 30, vTR: 30, vBR: 70, vBL: 70 },
    width: 240,
    height: 240,
    mode: 'symmetric',
  },
  {
    id: 'pebble',
    radii: { hTL: 62, hTR: 38, hBR: 46, hBL: 54, vTL: 60, vTR: 63, vBR: 37, vBL: 40 },
    width: 260,
    height: 220,
    mode: 'symmetric',
  },
  {
    id: 'squircle',
    radii: { hTL: 28, hTR: 28, hBR: 28, hBL: 28, vTL: 28, vTR: 28, vBR: 28, vBL: 28 },
    width: 220,
    height: 220,
    mode: 'full',
  },
  {
    id: 'egg',
    radii: { hTL: 50, hTR: 50, hBR: 50, hBL: 50, vTL: 62, vTR: 62, vBR: 38, vBL: 38 },
    width: 200,
    height: 250,
    mode: 'symmetric',
  },
  {
    id: 'leaf',
    radii: { hTL: 12, hTR: 88, hBR: 12, hBL: 88, vTL: 12, vTR: 88, vBR: 12, vBL: 88 },
    width: 230,
    height: 230,
    mode: 'symmetric',
  },
  {
    id: 'cloud',
    radii: { hTL: 35, hTR: 65, hBR: 58, hBL: 42, vTL: 60, vTR: 45, vBR: 55, vBL: 40 },
    width: 280,
    height: 200,
    mode: 'symmetric',
  },
];

export const DEFAULT_PRESET: BlobPreset = PRESETS[0];

export function getPresetById(id: PresetId): BlobPreset {
  return PRESETS.find((preset) => preset.id === id) ?? DEFAULT_PRESET;
}

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function clampRadius(value: number): number {
  if (!Number.isFinite(value)) return RADIUS_MIN;
  return Math.round(clamp(value, RADIUS_MIN, RADIUS_MAX));
}

export function clampRadii(radii: BlobRadii): BlobRadii {
  return {
    hTL: clampRadius(radii.hTL),
    hTR: clampRadius(radii.hTR),
    hBR: clampRadius(radii.hBR),
    hBL: clampRadius(radii.hBL),
    vTL: clampRadius(radii.vTL),
    vTR: clampRadius(radii.vTR),
    vBR: clampRadius(radii.vBR),
    vBL: clampRadius(radii.vBL),
  };
}

export function fromSymmetric(edges: SymmetricEdges): BlobRadii {
  const top = clampRadius(edges.top);
  const right = clampRadius(edges.right);
  const bottom = clampRadius(edges.bottom);
  const left = clampRadius(edges.left);

  return {
    hTL: top,
    hTR: 100 - top,
    hBR: 100 - bottom,
    hBL: bottom,
    vTL: left,
    vTR: right,
    vBR: 100 - right,
    vBL: 100 - left,
  };
}

export function toSymmetric(radii: BlobRadii): SymmetricEdges {
  return {
    top: clampRadius(radii.hTL),
    right: clampRadius(radii.vTR),
    bottom: clampRadius(radii.hBL),
    left: clampRadius(radii.vTL),
  };
}

export function isSymmetric(radii: BlobRadii): boolean {
  return (
    radii.hTL + radii.hTR === 100 &&
    radii.hBL + radii.hBR === 100 &&
    radii.vTL + radii.vBL === 100 &&
    radii.vTR + radii.vBR === 100
  );
}

export function setSymmetricEdge(radii: BlobRadii, edge: SymmetricEdge, value: number): BlobRadii {
  const next = toSymmetric(radii);
  next[edge] = clampRadius(value);
  return fromSymmetric(next);
}

export function setRadius(radii: BlobRadii, key: RadiusKey, value: number): BlobRadii {
  return {
    ...clampRadii(radii),
    [key]: clampRadius(value),
  };
}

export function validateRadiusValue(value: number, field?: string): ValidationResult<number> {
  if (!Number.isFinite(value)) {
    return { ok: false, error: 'not_finite', field };
  }
  if (value < RADIUS_MIN || value > RADIUS_MAX) {
    return { ok: false, error: 'out_of_range', field };
  }
  return { ok: true, value: Math.round(value) };
}

export function validateBlobRadii(radii: BlobRadii): ValidationResult<BlobRadii> {
  const normalized = {} as BlobRadii;
  for (const key of ALL_RADIUS_KEYS) {
    const res = validateRadiusValue(radii[key], key);
    if (!res.ok) return res;
    normalized[key] = res.value;
  }
  return { ok: true, value: normalized };
}

export function validateDimensions(
  width: number,
  height: number,
): ValidationResult<{ width: number; height: number }> {
  if (!Number.isFinite(width)) return { ok: false, error: 'not_finite', field: 'width' };
  if (!Number.isFinite(height)) return { ok: false, error: 'not_finite', field: 'height' };
  if (width < SIZE_MIN || width > SIZE_MAX) {
    return { ok: false, error: 'invalid_dimension', field: 'width' };
  }
  if (height < SIZE_MIN || height > SIZE_MAX) {
    return { ok: false, error: 'invalid_dimension', field: 'height' };
  }
  return { ok: true, value: { width: Math.round(width), height: Math.round(height) } };
}

export function validateAngle(angle: number): ValidationResult<number> {
  if (!Number.isFinite(angle)) return { ok: false, error: 'not_finite', field: 'angle' };
  if (angle < ANGLE_MIN || angle > ANGLE_MAX) {
    return { ok: false, error: 'invalid_angle', field: 'angle' };
  }
  return { ok: true, value: Math.round(angle) };
}

const HEX_COLOR_RE = /^#[0-9a-f]{6}$/i;

export function validateHexColor(hex: string, field = 'color'): ValidationResult<string> {
  const trimmed = hex.trim();
  if (!HEX_COLOR_RE.test(trimmed)) {
    return { ok: false, error: 'invalid_hex', field };
  }
  return { ok: true, value: trimmed.toLowerCase() };
}

// A CSS identifier cannot be a lone hyphen or start with a hyphen and a digit.
// Non-ASCII letters are valid in CSS names. Punctuation and spaces stay out.
const IDENT = '(?:--|-?[a-zA-Z_\\p{L}])[a-zA-Z0-9_\\p{L}\\p{M}\\p{N}-]*';
// An element with optional classes and ids, or classes and ids alone, plus state pseudo-classes.
// Only known pseudo names pass: a browser drops the whole rule for an unknown one.
const COMPOUND = `(?:${IDENT}(?:[.#]${IDENT})*|(?:[.#]${IDENT})+)(?::(?:hover|focus-visible|focus|active))*`;
// CSS whitespace is only space, tab, line feed, carriage return and form feed. JavaScript's \s also
// matches NBSP, the BOM and other Unicode spaces, which a browser reads as part of a name.
const CSS_WS = '[ \\t\\n\\r\\f]';
const COMPLEX = `${COMPOUND}(?:(?:${CSS_WS}*[>+~]${CSS_WS}*|${CSS_WS}+)${COMPOUND})*(?:::(?:before|after))?`;
const SELECTOR_RE = new RegExp(`^${COMPLEX}(?:${CSS_WS}*,${CSS_WS}*${COMPLEX})*$`, 'u');

export function validateSelector(selector: string): ValidationResult<string> {
  const trimmed = selector.trim();
  if (!trimmed || !SELECTOR_RE.test(trimmed)) {
    return { ok: false, error: 'invalid_selector', field: 'selector' };
  }
  return { ok: true, value: trimmed };
}

export function validateBlobConfig(config: BlobConfig): ValidationResult<BlobConfig> {
  const radiiRes = validateBlobRadii(config.radii);
  if (!radiiRes.ok) return radiiRes;

  const sizeRes = validateDimensions(config.width, config.height);
  if (!sizeRes.ok) return sizeRes;

  const colorRes = validateHexColor(config.fill.color, 'color');
  if (!colorRes.ok) return colorRes;

  const colorEndRes = validateHexColor(config.fill.colorEnd, 'colorEnd');
  if (!colorEndRes.ok) return colorEndRes;

  const angleRes = validateAngle(config.fill.angle);
  if (!angleRes.ok) return angleRes;

  const selectorRes = validateSelector(config.selector);
  if (!selectorRes.ok) return selectorRes;

  return {
    ok: true,
    value: {
      radii: radiiRes.value,
      width: sizeRes.value.width,
      height: sizeRes.value.height,
      fill: {
        mode: config.fill.mode,
        color: colorRes.value,
        colorEnd: colorEndRes.value,
        angle: angleRes.value,
      },
      selector: selectorRes.value,
    },
  };
}

export function formatBorderRadiusValue(radii: BlobRadii): string {
  const r = clampRadii(radii);
  return `${r.hTL}% ${r.hTR}% ${r.hBR}% ${r.hBL}% / ${r.vTL}% ${r.vTR}% ${r.vBR}% ${r.vBL}%`;
}

export function formatBorderRadiusRule(radii: BlobRadii): string {
  return `border-radius: ${formatBorderRadiusValue(radii)};`;
}

export function formatBackgroundValue(fill: BlobFill): string {
  const start = HEX_COLOR_RE.test(fill.color.trim()) ? fill.color.trim().toLowerCase() : DEFAULT_FILL.color;
  if (fill.mode === 'solid') return start;
  const end = HEX_COLOR_RE.test(fill.colorEnd.trim())
    ? fill.colorEnd.trim().toLowerCase()
    : DEFAULT_FILL.colorEnd;
  const angle = Math.round(clamp(fill.angle, ANGLE_MIN, ANGLE_MAX));
  return `linear-gradient(${angle}deg, ${start} 0%, ${end} 100%)`;
}

export function formatBlobSnippet(config: BlobConfig): string {
  const selector = SELECTOR_RE.test(config.selector.trim()) ? config.selector.trim() : DEFAULT_SELECTOR;
  const width = Math.round(clamp(config.width, SIZE_MIN, SIZE_MAX));
  const height = Math.round(clamp(config.height, SIZE_MIN, SIZE_MAX));
  const radiusValue = formatBorderRadiusValue(config.radii);
  const background = formatBackgroundValue(config.fill);

  return [
    `${selector} {`,
    `  width: ${width}px;`,
    `  height: ${height}px;`,
    `  border-radius: ${radiusValue};`,
    `  background: ${background};`,
    `}`,
  ].join('\n');
}

function createMulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomInt(rand: () => number, min: number, max: number): number {
  return min + Math.floor(rand() * (max - min + 1));
}

export function randomizeBlob(
  seed?: number,
  mode: BlobMode = 'symmetric',
  min = 15,
  max = 85,
): BlobRadii {
  const lo = clampRadius(Math.min(min, max));
  const hi = clampRadius(Math.max(min, max));
  const resolvedSeed =
    seed !== undefined && Number.isFinite(seed)
      ? Math.floor(seed)
      : Math.floor(Math.random() * 0xffffffff);
  const rand = createMulberry32(resolvedSeed);

  if (mode === 'symmetric') {
    return fromSymmetric({
      top: randomInt(rand, lo, hi),
      right: randomInt(rand, lo, hi),
      bottom: randomInt(rand, lo, hi),
      left: randomInt(rand, lo, hi),
    });
  }

  return {
    hTL: randomInt(rand, lo, hi),
    hTR: randomInt(rand, lo, hi),
    hBR: randomInt(rand, lo, hi),
    hBL: randomInt(rand, lo, hi),
    vTL: randomInt(rand, lo, hi),
    vTR: randomInt(rand, lo, hi),
    vBR: randomInt(rand, lo, hi),
    vBL: randomInt(rand, lo, hi),
  };
}

// The explicit column lets the shape's max-width shrink it on narrow screens.
// An auto grid column grows to the shape's pixel width and clips it.
export const PREVIEW_FRAME_STYLE = {
  minHeight: 320,
  padding: 20,
  display: 'grid',
  gridTemplateColumns: 'minmax(0, 1fr)',
  placeItems: 'center',
  overflow: 'hidden',
} as const;

export function createDefaultConfig(): BlobConfig {
  return {
    radii: { ...DEFAULT_PRESET.radii },
    width: DEFAULT_PRESET.width,
    height: DEFAULT_PRESET.height,
    fill: { ...DEFAULT_FILL },
    selector: DEFAULT_SELECTOR,
  };
}
