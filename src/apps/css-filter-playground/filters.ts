export type FilterMode = 'filter' | 'backdrop-filter';

export type OutputTab = 'css' | 'tailwind' | 'html';

export type NumericFilterKey =
  | 'blur'
  | 'brightness'
  | 'contrast'
  | 'grayscale'
  | 'hueRotate'
  | 'invert'
  | 'opacity'
  | 'saturate'
  | 'sepia';

export type FilterKey = NumericFilterKey | 'dropShadow';

export type NumericFilterValue = {
  enabled: boolean;
  value: number;
};

export type DropShadowValue = {
  enabled: boolean;
  offsetX: number;
  offsetY: number;
  blur: number;
  color: string;
};

export type FilterState = {
  blur: NumericFilterValue;
  brightness: NumericFilterValue;
  contrast: NumericFilterValue;
  grayscale: NumericFilterValue;
  hueRotate: NumericFilterValue;
  invert: NumericFilterValue;
  opacity: NumericFilterValue;
  saturate: NumericFilterValue;
  sepia: NumericFilterValue;
  dropShadow: DropShadowValue;
};

export type FilterSpec = {
  key: NumericFilterKey;
  cssName: string;
  labelKey: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  unit: 'px' | '%' | 'deg';
};

export type PresetId =
  | 'original'
  | 'editorial-noir'
  | 'golden-hour'
  | 'kodachrome-warm'
  | 'cyanotype-cool'
  | 'faded-film'
  | 'high-key-dream'
  | 'cyberpunk-neon'
  | 'blueprint-invert'
  | 'frosted-glass';

export type FilterPreset = {
  id: PresetId;
  labelKey: string;
  mode: FilterMode;
  state: FilterState;
};

export type ParseErrorCode =
  | 'empty'
  | 'no-functions'
  | 'unknown-function'
  | 'invalid-value';

export type ParseResult =
  | {
      ok: true;
      value: {
        state: FilterState;
        mode: FilterMode | null;
        parsedCount: number;
      };
    }
  | {
      ok: false;
      error: ParseErrorCode;
    };

export type FilterStats = {
  activeCount: number;
  mode: FilterMode;
  cssValue: string;
  cssBytes: number;
  splitPercent: number;
};

export const FILTER_MODES: readonly FilterMode[] = ['filter', 'backdrop-filter'];

export const OUTPUT_TABS: readonly OutputTab[] = ['css', 'tailwind', 'html'];

export const DROP_SHADOW_BOUNDS = {
  offsetX: { min: -40, max: 40, step: 1, defaultValue: 0 },
  offsetY: { min: -40, max: 40, step: 1, defaultValue: 8 },
  blur: { min: 0, max: 48, step: 1, defaultValue: 16 },
  defaultColor: '#0f172a',
} as const;

export const SPLIT_MIN = 0;
export const SPLIT_MAX = 100;
export const SPLIT_DEFAULT = 50;

export const FILTER_SPECS: readonly FilterSpec[] = [
  {
    key: 'blur',
    cssName: 'blur',
    labelKey: 'filterBlur',
    min: 0,
    max: 24,
    step: 0.5,
    defaultValue: 0,
    unit: 'px',
  },
  {
    key: 'brightness',
    cssName: 'brightness',
    labelKey: 'filterBrightness',
    min: 0,
    max: 250,
    step: 1,
    defaultValue: 100,
    unit: '%',
  },
  {
    key: 'contrast',
    cssName: 'contrast',
    labelKey: 'filterContrast',
    min: 0,
    max: 250,
    step: 1,
    defaultValue: 100,
    unit: '%',
  },
  {
    key: 'grayscale',
    cssName: 'grayscale',
    labelKey: 'filterGrayscale',
    min: 0,
    max: 100,
    step: 1,
    defaultValue: 0,
    unit: '%',
  },
  {
    key: 'hueRotate',
    cssName: 'hue-rotate',
    labelKey: 'filterHueRotate',
    min: -180,
    max: 180,
    step: 1,
    defaultValue: 0,
    unit: 'deg',
  },
  {
    key: 'invert',
    cssName: 'invert',
    labelKey: 'filterInvert',
    min: 0,
    max: 100,
    step: 1,
    defaultValue: 0,
    unit: '%',
  },
  {
    key: 'opacity',
    cssName: 'opacity',
    labelKey: 'filterOpacity',
    min: 0,
    max: 100,
    step: 1,
    defaultValue: 100,
    unit: '%',
  },
  {
    key: 'saturate',
    cssName: 'saturate',
    labelKey: 'filterSaturate',
    min: 0,
    max: 250,
    step: 1,
    defaultValue: 100,
    unit: '%',
  },
  {
    key: 'sepia',
    cssName: 'sepia',
    labelKey: 'filterSepia',
    min: 0,
    max: 100,
    step: 1,
    defaultValue: 0,
    unit: '%',
  },
];

const SPEC_BY_CSS_NAME: ReadonlyMap<string, FilterSpec> = new Map(
  FILTER_SPECS.map((spec) => [spec.cssName, spec]),
);

const HEX_COLOR_RE = /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const RGB_COLOR_RE = /^rgba?\(\s*[\d.\s,%/-]+\)$/i;
const HSL_COLOR_RE = /^hsla?\(\s*[\d.\s,%/-]+(?:deg|rad|grad|turn)?[\d.\s,%/-]*\)$/i;
const NAMED_COLOR_RE = /^[a-z]{3,20}$/i;

export function createNeutralState(): FilterState {
  return {
    blur: { enabled: true, value: 0 },
    brightness: { enabled: true, value: 100 },
    contrast: { enabled: true, value: 100 },
    grayscale: { enabled: true, value: 0 },
    hueRotate: { enabled: true, value: 0 },
    invert: { enabled: true, value: 0 },
    opacity: { enabled: true, value: 100 },
    saturate: { enabled: true, value: 100 },
    sepia: { enabled: true, value: 0 },
    dropShadow: {
      enabled: false,
      offsetX: DROP_SHADOW_BOUNDS.offsetX.defaultValue,
      offsetY: DROP_SHADOW_BOUNDS.offsetY.defaultValue,
      blur: DROP_SHADOW_BOUNDS.blur.defaultValue,
      color: DROP_SHADOW_BOUNDS.defaultColor,
    },
  };
}

export function cloneFilterState(state: FilterState): FilterState {
  return {
    blur: { ...state.blur },
    brightness: { ...state.brightness },
    contrast: { ...state.contrast },
    grayscale: { ...state.grayscale },
    hueRotate: { ...state.hueRotate },
    invert: { ...state.invert },
    opacity: { ...state.opacity },
    saturate: { ...state.saturate },
    sepia: { ...state.sepia },
    dropShadow: { ...state.dropShadow },
  };
}

function withOverrides(
  overrides: Partial<{
    [K in NumericFilterKey]: number;
  }>,
  dropShadow?: Partial<DropShadowValue>,
): FilterState {
  const base = createNeutralState();
  for (const spec of FILTER_SPECS) {
    const val = overrides[spec.key];
    if (val !== undefined) {
      base[spec.key] = { enabled: true, value: val };
    }
  }
  if (dropShadow) {
    base.dropShadow = {
      ...base.dropShadow,
      ...dropShadow,
      enabled: dropShadow.enabled ?? true,
    };
  }
  return base;
}

export const PRESETS: readonly FilterPreset[] = [
  {
    id: 'original',
    labelKey: 'presetOriginal',
    mode: 'filter',
    state: createNeutralState(),
  },
  {
    id: 'editorial-noir',
    labelKey: 'presetEditorialNoir',
    mode: 'filter',
    state: withOverrides({
      brightness: 96,
      contrast: 128,
      grayscale: 100,
    }),
  },
  {
    id: 'golden-hour',
    labelKey: 'presetGoldenHour',
    mode: 'filter',
    state: withOverrides({
      brightness: 106,
      contrast: 108,
      hueRotate: -8,
      saturate: 132,
      sepia: 28,
    }),
  },
  {
    id: 'kodachrome-warm',
    labelKey: 'presetKodachromeWarm',
    mode: 'filter',
    state: withOverrides({
      brightness: 102,
      contrast: 122,
      hueRotate: -6,
      saturate: 138,
      sepia: 18,
    }),
  },
  {
    id: 'cyanotype-cool',
    labelKey: 'presetCyanotypeCool',
    mode: 'filter',
    state: withOverrides({
      brightness: 98,
      contrast: 118,
      grayscale: 60,
      hueRotate: 165,
      saturate: 140,
      sepia: 35,
    }),
  },
  {
    id: 'faded-film',
    labelKey: 'presetFadedFilm',
    mode: 'filter',
    state: withOverrides({
      brightness: 112,
      contrast: 84,
      saturate: 76,
      sepia: 20,
    }),
  },
  {
    id: 'high-key-dream',
    labelKey: 'presetHighKeyDream',
    mode: 'filter',
    state: withOverrides({
      blur: 1.5,
      brightness: 124,
      contrast: 92,
      opacity: 95,
      saturate: 88,
    }),
  },
  {
    id: 'cyberpunk-neon',
    labelKey: 'presetCyberpunkNeon',
    mode: 'filter',
    state: withOverrides(
      {
        brightness: 108,
        contrast: 132,
        hueRotate: -28,
        saturate: 190,
      },
      {
        enabled: true,
        offsetX: 0,
        offsetY: 8,
        blur: 24,
        color: '#ec4899',
      },
    ),
  },
  {
    id: 'blueprint-invert',
    labelKey: 'presetBlueprintInvert',
    mode: 'filter',
    state: withOverrides({
      contrast: 116,
      hueRotate: 180,
      invert: 100,
      saturate: 120,
    }),
  },
  {
    id: 'frosted-glass',
    labelKey: 'presetFrostedGlass',
    mode: 'backdrop-filter',
    state: withOverrides({
      blur: 12,
      brightness: 108,
      contrast: 105,
      saturate: 160,
    }),
  },
];

export function createDefaultPreset(): FilterPreset {
  return PRESETS[2]; // Golden Hour showcases live color grading immediately
}

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export function roundTo(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function formatNumberCompact(value: number): string {
  const rounded = roundTo(value, 2);
  if (Object.is(rounded, -0)) return '0';
  return String(rounded);
}

export function isValidColorString(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (HEX_COLOR_RE.test(trimmed)) return true;
  if (RGB_COLOR_RE.test(trimmed)) return true;
  if (HSL_COLOR_RE.test(trimmed)) return true;
  if (NAMED_COLOR_RE.test(trimmed)) return true;
  return false;
}

export function normalizeHex6(
  raw: string,
  fallback: string = DROP_SHADOW_BOUNDS.defaultColor,
): string {
  const trimmed = raw.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(trimmed)) return trimmed;
  if (/^#[0-9a-f]{3}$/.test(trimmed)) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  if (/^#[0-9a-f]{4}$/.test(trimmed)) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  if (/^#[0-9a-f]{8}$/.test(trimmed)) {
    return trimmed.slice(0, 7);
  }
  const rgbMatch = /^rgba?\(\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})/.exec(trimmed);
  if (rgbMatch) {
    const toHex = (n: string) =>
      Math.max(0, Math.min(255, Number(n))).toString(16).padStart(2, '0');
    return `#${toHex(rgbMatch[1])}${toHex(rgbMatch[2])}${toHex(rgbMatch[3])}`;
  }
  return fallback;
}

export function isDropShadowActive(shadow: DropShadowValue): boolean {
  if (!shadow.enabled) return false;
  return shadow.offsetX !== 0 || shadow.offsetY !== 0 || shadow.blur > 0;
}

export function countActiveFilters(state: FilterState): number {
  let count = 0;
  for (const spec of FILTER_SPECS) {
    const entry = state[spec.key];
    if (entry.enabled && entry.value !== spec.defaultValue) {
      count += 1;
    }
  }
  if (isDropShadowActive(state.dropShadow)) {
    count += 1;
  }
  return count;
}

export function getDropShadowPadding(shadow: DropShadowValue): number {
  if (!isDropShadowActive(shadow)) return 0;
  const maxOffset = Math.max(Math.abs(shadow.offsetX), Math.abs(shadow.offsetY));
  return Math.min(64, Math.ceil(maxOffset + shadow.blur * 0.75 + 8));
}

export function buildFilterValue(
  state: FilterState,
  options: { verbose?: boolean } = {},
): string {
  const verbose = Boolean(options.verbose);
  const parts: string[] = [];

  for (const spec of FILTER_SPECS) {
    const entry = state[spec.key];
    if (!entry.enabled) continue;
    if (!verbose && entry.value === spec.defaultValue) continue;
    const clamped = clampNumber(entry.value, spec.min, spec.max);
    parts.push(`${spec.cssName}(${formatNumberCompact(clamped)}${spec.unit})`);
  }

  if (state.dropShadow.enabled && (verbose || isDropShadowActive(state.dropShadow))) {
    const ox = formatNumberCompact(
      clampNumber(
        state.dropShadow.offsetX,
        DROP_SHADOW_BOUNDS.offsetX.min,
        DROP_SHADOW_BOUNDS.offsetX.max,
      ),
    );
    const oy = formatNumberCompact(
      clampNumber(
        state.dropShadow.offsetY,
        DROP_SHADOW_BOUNDS.offsetY.min,
        DROP_SHADOW_BOUNDS.offsetY.max,
      ),
    );
    const b = formatNumberCompact(
      clampNumber(
        state.dropShadow.blur,
        DROP_SHADOW_BOUNDS.blur.min,
        DROP_SHADOW_BOUNDS.blur.max,
      ),
    );
    const color = isValidColorString(state.dropShadow.color)
      ? state.dropShadow.color.trim()
      : DROP_SHADOW_BOUNDS.defaultColor;
    parts.push(`drop-shadow(${ox}px ${oy}px ${b}px ${color})`);
  }

  return parts.length > 0 ? parts.join(' ') : 'none';
}

export function buildCssDeclaration(
  state: FilterState,
  mode: FilterMode,
  options: { verbose?: boolean } = {},
): string {
  const value = buildFilterValue(state, options);
  if (mode === 'backdrop-filter') {
    return [
      '.frosted-card {',
      '  background-color: rgba(255, 255, 255, 0.16);',
      `  -webkit-backdrop-filter: ${value};`,
      `  backdrop-filter: ${value};`,
      '}',
    ].join('\n');
  }
  return ['.filtered-element {', `  filter: ${value};`, '}'].join('\n');
}

export function buildTailwindClasses(
  state: FilterState,
  mode: FilterMode,
): string {
  const prefix = mode === 'backdrop-filter' ? 'backdrop-' : '';
  const classes: string[] = [];

  for (const spec of FILTER_SPECS) {
    const entry = state[spec.key];
    if (!entry.enabled || entry.value === spec.defaultValue) continue;
    const clamped = clampNumber(entry.value, spec.min, spec.max);
    switch (spec.key) {
      case 'blur':
        classes.push(`${prefix}blur-[${formatNumberCompact(clamped)}px]`);
        break;
      case 'brightness':
        classes.push(`${prefix}brightness-[${formatNumberCompact(clamped / 100)}]`);
        break;
      case 'contrast':
        classes.push(`${prefix}contrast-[${formatNumberCompact(clamped / 100)}]`);
        break;
      case 'grayscale':
        classes.push(
          clamped === 100
            ? `${prefix}grayscale`
            : `${prefix}grayscale-[${formatNumberCompact(clamped / 100)}]`,
        );
        break;
      case 'hueRotate':
        classes.push(`${prefix}hue-rotate-[${formatNumberCompact(clamped)}deg]`);
        break;
      case 'invert':
        classes.push(
          clamped === 100
            ? `${prefix}invert`
            : `${prefix}invert-[${formatNumberCompact(clamped / 100)}]`,
        );
        break;
      case 'opacity':
        if (mode === 'backdrop-filter') {
          classes.push(`backdrop-opacity-[${formatNumberCompact(clamped / 100)}]`);
        } else {
          classes.push(`opacity-[${formatNumberCompact(clamped / 100)}]`);
        }
        break;
      case 'saturate':
        classes.push(`${prefix}saturate-[${formatNumberCompact(clamped / 100)}]`);
        break;
      case 'sepia':
        classes.push(
          clamped === 100
            ? `${prefix}sepia`
            : `${prefix}sepia-[${formatNumberCompact(clamped / 100)}]`,
        );
        break;
      default:
        break;
    }
  }

  if (mode === 'filter' && isDropShadowActive(state.dropShadow)) {
    const ox = formatNumberCompact(
      clampNumber(
        state.dropShadow.offsetX,
        DROP_SHADOW_BOUNDS.offsetX.min,
        DROP_SHADOW_BOUNDS.offsetX.max,
      ),
    );
    const oy = formatNumberCompact(
      clampNumber(
        state.dropShadow.offsetY,
        DROP_SHADOW_BOUNDS.offsetY.min,
        DROP_SHADOW_BOUNDS.offsetY.max,
      ),
    );
    const b = formatNumberCompact(
      clampNumber(
        state.dropShadow.blur,
        DROP_SHADOW_BOUNDS.blur.min,
        DROP_SHADOW_BOUNDS.blur.max,
      ),
    );
    const color = (
      isValidColorString(state.dropShadow.color)
        ? state.dropShadow.color.trim()
        : DROP_SHADOW_BOUNDS.defaultColor
    ).replaceAll(/\s+/g, '_');
    classes.push(`drop-shadow-[${ox}px_${oy}px_${b}px_${color}]`);
  }

  if (classes.length === 0) {
    return mode === 'backdrop-filter' ? 'backdrop-filter-none' : 'filter-none';
  }
  return classes.join(' ');
}

export function buildHtmlSnippet(
  state: FilterState,
  mode: FilterMode,
  options: { verbose?: boolean } = {},
): string {
  const value = buildFilterValue(state, options);
  if (mode === 'backdrop-filter') {
    return [
      '<div',
      '  class="frosted-card"',
      `  style="background: rgba(255, 255, 255, 0.16); -webkit-backdrop-filter: ${value}; backdrop-filter: ${value};"`,
      '>',
      '  <p>Frosted overlay content</p>',
      '</div>',
    ].join('\n');
  }
  return [
    '<figure class="photo-grade">',
    '  <img',
    '    src="photo.jpg"',
    '    alt="Graded photograph"',
    `    style="filter: ${value};"`,
    '  />',
    '</figure>',
  ].join('\n');
}

export function buildOutputForTab(
  state: FilterState,
  mode: FilterMode,
  tab: OutputTab,
  options: { verbose?: boolean } = {},
): string {
  switch (tab) {
    case 'css':
      return buildCssDeclaration(state, mode, options);
    case 'tailwind':
      return buildTailwindClasses(state, mode);
    case 'html':
      return buildHtmlSnippet(state, mode, options);
    default:
      return buildCssDeclaration(state, mode, options);
  }
}

export function utf8ByteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

export function getFilterStats(
  state: FilterState,
  mode: FilterMode,
  splitPercent: number,
  options: { verbose?: boolean } = {},
): FilterStats {
  const cssValue = buildFilterValue(state, options);
  const cssDeclaration = buildCssDeclaration(state, mode, options);
  return {
    activeCount: countActiveFilters(state),
    mode,
    cssValue,
    cssBytes: utf8ByteLength(cssDeclaration),
    splitPercent: Math.round(clampNumber(splitPercent, SPLIT_MIN, SPLIT_MAX)),
  };
}

function parseLengthPx(token: string): number | null {
  const match = /^([+-]?(?:\d+\.?\d*|\.\d+))(px|rem|em)?$/i.exec(token.trim());
  if (!match) return null;
  const num = Number(match[1]);
  if (!Number.isFinite(num)) return null;
  const unit = (match[2] ?? 'px').toLowerCase();
  if (unit === 'rem' || unit === 'em') {
    return num * 16;
  }
  if (unit === 'px') {
    return num;
  }
  return null;
}

function parseAngleDeg(token: string): number | null {
  const match = /^([+-]?(?:\d+\.?\d*|\.\d+))(deg|turn|rad|grad)?$/i.exec(token.trim());
  if (!match) return null;
  const num = Number(match[1]);
  if (!Number.isFinite(num)) return null;
  const unit = (match[2] ?? 'deg').toLowerCase();
  let deg = num;
  if (unit === 'turn') deg = num * 360;
  else if (unit === 'rad') deg = (num * 180) / Math.PI;
  else if (unit === 'grad') deg = num * 0.9;
  // Normalize into -180..180 range cleanly
  let wrapped = ((deg + 180) % 360 + 360) % 360 - 180;
  if (wrapped === -180 && deg > 0) wrapped = 180;
  return roundTo(wrapped, 0);
}

function parsePercentValue(token: string): number | null {
  const match = /^([+-]?(?:\d+\.?\d*|\.\d+))(%?)$/.exec(token.trim());
  if (!match) return null;
  const num = Number(match[1]);
  if (!Number.isFinite(num)) return null;
  const isPercent = match[2] === '%';
  return roundTo(isPercent ? num : num * 100, 1);
}

function splitShadowArgs(rawArgs: string): string[] {
  const tokens: string[] = [];
  let current = '';
  let depth = 0;
  for (let i = 0; i < rawArgs.length; i += 1) {
    const ch = rawArgs[i];
    if (ch === '(') {
      depth += 1;
      current += ch;
    } else if (ch === ')') {
      depth = Math.max(0, depth - 1);
      current += ch;
    } else if (/\s/.test(ch) && depth === 0) {
      if (current.trim()) {
        tokens.push(current.trim());
        current = '';
      }
    } else {
      current += ch;
    }
  }
  if (current.trim()) {
    tokens.push(current.trim());
  }
  return tokens;
}

function tokenizeFilterFunctions(
  input: string,
): { ok: true; tokens: { name: string; args: string }[] } | { ok: false; error: ParseErrorCode } {
  const tokens: { name: string; args: string }[] = [];
  let i = 0;
  const len = input.length;

  while (i < len) {
    while (i < len && /[\s,;]/u.test(input[i])) i += 1;
    if (i >= len) break;

    const nameStart = i;
    while (i < len && /[a-z-]/i.test(input[i])) i += 1;
    const name = input.slice(nameStart, i).toLowerCase();
    if (!name) return { ok: false, error: 'no-functions' };

    while (i < len && /\s/.test(input[i])) i += 1;
    if (i >= len || input[i] !== '(') return { ok: false, error: 'no-functions' };

    i += 1; // skip '('
    let depth = 1;
    const argStart = i;
    while (i < len && depth > 0) {
      if (input[i] === '(') depth += 1;
      else if (input[i] === ')') depth -= 1;
      i += 1;
    }
    if (depth !== 0) return { ok: false, error: 'invalid-value' };
    const args = input.slice(argStart, i - 1).trim();
    tokens.push({ name, args });
  }

  return { ok: true, tokens };
}

export function parseFilterCss(raw: string): ParseResult {
  const cleaned = raw.replace(/\/\*[\s\S]*?\*\//g, '').trim();
  if (!cleaned) {
    return { ok: false, error: 'empty' };
  }

  let detectedMode: FilterMode | null = null;
  let valueStr = cleaned;

  const declMatch =
    /(?:^|[\s;{])(-webkit-backdrop-filter|backdrop-filter|filter)\s*:\s*([^;}]+)/i.exec(cleaned);
  if (declMatch) {
    const prop = declMatch[1].toLowerCase();
    detectedMode = prop.includes('backdrop-filter') ? 'backdrop-filter' : 'filter';
    valueStr = declMatch[2].trim();
  } else {
    valueStr = valueStr.replace(/[;}]+$/g, '').trim();
  }

  if (valueStr.toLowerCase() === 'none') {
    return {
      ok: true,
      value: {
        state: createNeutralState(),
        mode: detectedMode,
        parsedCount: 0,
      },
    };
  }

  const tokenized = tokenizeFilterFunctions(valueStr);
  if (!tokenized.ok) {
    return { ok: false, error: tokenized.error };
  }
  if (tokenized.tokens.length === 0) {
    return { ok: false, error: 'no-functions' };
  }

  const nextState = createNeutralState();
  let parsedCount = 0;

  for (const fn of tokenized.tokens) {
    if (fn.name === 'drop-shadow') {
      const parts = splitShadowArgs(fn.args);
      if (parts.length < 2 || parts.length > 4) {
        return { ok: false, error: 'invalid-value' };
      }
      const lengths: number[] = [];
      let color: string = DROP_SHADOW_BOUNDS.defaultColor;
      let colorFound = false;

      for (const part of parts) {
        const len = parseLengthPx(part);
        if (len !== null && lengths.length < 3) {
          lengths.push(len);
        } else if (!colorFound && isValidColorString(part)) {
          color = part;
          colorFound = true;
        } else {
          return { ok: false, error: 'invalid-value' };
        }
      }

      if (lengths.length < 2) {
        return { ok: false, error: 'invalid-value' };
      }

      nextState.dropShadow = {
        enabled: true,
        offsetX: clampNumber(
          roundTo(lengths[0], 0),
          DROP_SHADOW_BOUNDS.offsetX.min,
          DROP_SHADOW_BOUNDS.offsetX.max,
        ),
        offsetY: clampNumber(
          roundTo(lengths[1], 0),
          DROP_SHADOW_BOUNDS.offsetY.min,
          DROP_SHADOW_BOUNDS.offsetY.max,
        ),
        blur: clampNumber(
          roundTo(lengths[2] ?? 0, 0),
          DROP_SHADOW_BOUNDS.blur.min,
          DROP_SHADOW_BOUNDS.blur.max,
        ),
        color,
      };
      parsedCount += 1;
      continue;
    }

    const spec = SPEC_BY_CSS_NAME.get(fn.name);
    if (!spec) {
      return { ok: false, error: 'unknown-function' };
    }

    let parsed: number | null = null;
    if (spec.unit === 'px') {
      parsed = parseLengthPx(fn.args);
    } else if (spec.unit === 'deg') {
      parsed = parseAngleDeg(fn.args);
    } else {
      parsed = parsePercentValue(fn.args);
    }

    if (parsed === null) {
      return { ok: false, error: 'invalid-value' };
    }

    const clamped = clampNumber(
      spec.key === 'blur' ? roundTo(parsed, 1) : roundTo(parsed, 0),
      spec.min,
      spec.max,
    );
    nextState[spec.key] = { enabled: true, value: clamped };
    parsedCount += 1;
  }

  return {
    ok: true,
    value: {
      state: nextState,
      mode: detectedMode,
      parsedCount,
    },
  };
}
