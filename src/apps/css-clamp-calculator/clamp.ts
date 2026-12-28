export type SizeUnit = 'px' | 'rem';

export type CssProperty = 'font-size' | 'padding' | 'gap' | 'margin' | 'width' | 'value';

export type ClampInput = {
  minSize: number;
  maxSize: number;
  minViewport: number;
  maxViewport: number;
  rootFontSize: number;
  unit: SizeUnit;
  property: CssProperty;
};

export type ValidationErrorCode =
  | 'empty'
  | 'invalid_number'
  | 'negative_size'
  | 'size_too_large'
  | 'viewport_non_positive'
  | 'viewport_too_large'
  | 'viewport_order'
  | 'root_non_positive'
  | 'root_too_large';

export type ValidationField =
  | 'minSize'
  | 'maxSize'
  | 'minViewport'
  | 'maxViewport'
  | 'rootFontSize';

export type Result<T> =
  | { ok: true; value: T }
  | { ok: false; error: ValidationErrorCode; field: ValidationField };

export type ClampZone = 'min' | 'fluid' | 'max';

export type ViewportRow = {
  viewport: number;
  rawPx: number;
  valuePx: number;
  valueRem: number;
  zone: ClampZone;
  percentOfRange: number;
};

export type ClampOutput = {
  minSizePx: number;
  maxSizePx: number;
  lowerPx: number;
  upperPx: number;
  minSizeRem: number;
  maxSizeRem: number;
  lowerRem: number;
  upperRem: number;
  minViewport: number;
  maxViewport: number;
  rootFontSize: number;
  property: CssProperty;
  unit: SizeUnit;
  slope: number;
  slopeVw: number;
  interceptPx: number;
  interceptRem: number;
  preferred: string;
  clampValue: string;
  cssRule: string;
  fallbackRule: string;
  isInverted: boolean;
  isFlat: boolean;
  wcagRatio: number;
  wcagPass: boolean;
  rows: ViewportRow[];
};

export type PresetId = 'hero' | 'h2' | 'body' | 'section-padding';

export type ClampPreset = {
  id: PresetId;
  labelKey: 'presetHero' | 'presetH2' | 'presetBody' | 'presetPadding';
  property: CssProperty;
  minSizePx: number;
  maxSizePx: number;
  minViewport: number;
  maxViewport: number;
};

export type TypeScaleStep = {
  token: string;
  step: number;
  minPx: number;
  maxPx: number;
  clampValue: string;
  cssVar: string;
};

export type TypeScaleInput = {
  minViewport: number;
  maxViewport: number;
  rootFontSize: number;
  baseMinPx: number;
  baseMaxPx: number;
  minRatio: number;
  maxRatio: number;
};

export type TypeScaleOutput = {
  steps: TypeScaleStep[];
  snippet: string;
};

export const BREAKPOINTS: readonly number[] = [320, 375, 480, 640, 768, 1024, 1280, 1440, 1920];

export const CSS_PROPERTIES: readonly CssProperty[] = [
  'font-size',
  'padding',
  'gap',
  'margin',
  'width',
  'value',
];

export const CLAMP_PRESETS: readonly ClampPreset[] = [
  {
    id: 'hero',
    labelKey: 'presetHero',
    property: 'font-size',
    minSizePx: 32,
    maxSizePx: 64,
    minViewport: 320,
    maxViewport: 1280,
  },
  {
    id: 'h2',
    labelKey: 'presetH2',
    property: 'font-size',
    minSizePx: 24,
    maxSizePx: 40,
    minViewport: 320,
    maxViewport: 1280,
  },
  {
    id: 'body',
    labelKey: 'presetBody',
    property: 'font-size',
    minSizePx: 16,
    maxSizePx: 18,
    minViewport: 320,
    maxViewport: 1280,
  },
  {
    id: 'section-padding',
    labelKey: 'presetPadding',
    property: 'padding',
    minSizePx: 32,
    maxSizePx: 96,
    minViewport: 320,
    maxViewport: 1440,
  },
];

export const DEFAULT_INPUT: ClampInput = {
  minSize: 16,
  maxSize: 32,
  minViewport: 320,
  maxViewport: 1280,
  rootFontSize: 16,
  unit: 'px',
  property: 'font-size',
};

export const MAX_SIZE_PX = 10000;
export const MAX_VIEWPORT_PX = 10000;
export const MAX_ROOT_PX = 200;
export const WCAG_MAX_RATIO = 2.5;
const EPS = 1e-9;

export function roundTo(value: number, decimals = 4): number {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** decimals;
  const rounded = Math.round((value + Number.EPSILON) * factor) / factor;
  return Math.abs(rounded) < EPS ? 0 : rounded;
}

export function formatNum(value: number, decimals = 4): string {
  const rounded = roundTo(value, decimals);
  if (rounded === 0) return '0';
  return rounded.toFixed(decimals).replace(/\.?0+$/, '');
}

export function parseNumericField(raw: string, field: ValidationField): Result<number> {
  const trimmed = raw.trim().replaceAll(',', '.');
  if (!trimmed) {
    return { ok: false, error: 'empty', field };
  }
  if (!/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(trimmed)) {
    return { ok: false, error: 'invalid_number', field };
  }
  const num = Number(trimmed);
  if (!Number.isFinite(num)) {
    return { ok: false, error: 'invalid_number', field };
  }
  return { ok: true, value: num };
}

export function convertSizeValue(value: number, from: SizeUnit, to: SizeUnit, rootFontSize: number): number {
  if (from === to) return value;
  const px = from === 'rem' ? value * rootFontSize : value;
  return to === 'rem' ? px / rootFontSize : px;
}

export function formatPreferred(interceptRem: number, slopeVw: number): string {
  const i = roundTo(interceptRem, 4);
  const s = roundTo(slopeVw, 4);

  if (Math.abs(s) < EPS) {
    return `${formatNum(i, 4)}rem`;
  }
  if (Math.abs(i) < EPS) {
    return `${formatNum(s, 4)}vw`;
  }
  const sign = s < 0 ? '-' : '+';
  return `${formatNum(i, 4)}rem ${sign} ${formatNum(Math.abs(s), 4)}vw`;
}

export function evaluateAtViewport(calc: ClampOutput, viewport: number): ViewportRow {
  const rawPx = calc.interceptPx + calc.slope * viewport;
  const clampedPx = Math.min(calc.upperPx, Math.max(calc.lowerPx, rawPx));
  const valueRem = clampedPx / calc.rootFontSize;

  let zone: ClampZone = 'fluid';
  if (rawPx <= calc.lowerPx + EPS) {
    zone = 'min';
  } else if (rawPx >= calc.upperPx - EPS) {
    zone = 'max';
  }

  const span = calc.upperPx - calc.lowerPx;
  const percentOfRange = span > EPS ? ((clampedPx - calc.lowerPx) / span) * 100 : 50;

  return {
    viewport,
    rawPx,
    valuePx: clampedPx,
    valueRem,
    zone,
    percentOfRange,
  };
}

export function calculateClamp(input: ClampInput): Result<ClampOutput> {
  if (!Number.isFinite(input.rootFontSize) || input.rootFontSize <= 0) {
    return { ok: false, error: 'root_non_positive', field: 'rootFontSize' };
  }
  if (input.rootFontSize > MAX_ROOT_PX) {
    return { ok: false, error: 'root_too_large', field: 'rootFontSize' };
  }

  if (!Number.isFinite(input.minViewport) || input.minViewport <= 0) {
    return { ok: false, error: 'viewport_non_positive', field: 'minViewport' };
  }
  if (input.minViewport > MAX_VIEWPORT_PX) {
    return { ok: false, error: 'viewport_too_large', field: 'minViewport' };
  }

  if (!Number.isFinite(input.maxViewport) || input.maxViewport <= 0) {
    return { ok: false, error: 'viewport_non_positive', field: 'maxViewport' };
  }
  if (input.maxViewport > MAX_VIEWPORT_PX) {
    return { ok: false, error: 'viewport_too_large', field: 'maxViewport' };
  }
  if (input.maxViewport <= input.minViewport) {
    return { ok: false, error: 'viewport_order', field: 'maxViewport' };
  }

  const minSizePx = input.unit === 'rem' ? input.minSize * input.rootFontSize : input.minSize;
  const maxSizePx = input.unit === 'rem' ? input.maxSize * input.rootFontSize : input.maxSize;

  if (!Number.isFinite(minSizePx) || minSizePx < 0) {
    return { ok: false, error: 'negative_size', field: 'minSize' };
  }
  if (minSizePx > MAX_SIZE_PX) {
    return { ok: false, error: 'size_too_large', field: 'minSize' };
  }

  if (!Number.isFinite(maxSizePx) || maxSizePx < 0) {
    return { ok: false, error: 'negative_size', field: 'maxSize' };
  }
  if (maxSizePx > MAX_SIZE_PX) {
    return { ok: false, error: 'size_too_large', field: 'maxSize' };
  }

  const lowerPx = Math.min(minSizePx, maxSizePx);
  const upperPx = Math.max(minSizePx, maxSizePx);
  const minSizeRem = minSizePx / input.rootFontSize;
  const maxSizeRem = maxSizePx / input.rootFontSize;
  const lowerRem = lowerPx / input.rootFontSize;
  const upperRem = upperPx / input.rootFontSize;

  const isInverted = minSizePx > maxSizePx + EPS;
  const isFlat = Math.abs(maxSizePx - minSizePx) <= EPS;

  const slope = (maxSizePx - minSizePx) / (input.maxViewport - input.minViewport);
  const slopeVw = slope * 100;
  const interceptPx = minSizePx - slope * input.minViewport;
  const interceptRem = interceptPx / input.rootFontSize;

  const preferred = formatPreferred(interceptRem, slopeVw);
  const clampValue = `clamp(${formatNum(lowerRem, 4)}rem, ${preferred}, ${formatNum(upperRem, 4)}rem)`;
  const cssRule = input.property === 'value' ? clampValue : `${input.property}: ${clampValue};`;
  const fallbackBaseRem = formatNum(minSizeRem, 4);
  const fallbackRule =
    input.property === 'value'
      ? `${fallbackBaseRem}rem`
      : `${input.property}: ${fallbackBaseRem}rem;`;

  let wcagRatio = 1;
  let wcagPass = true;
  if (upperPx <= EPS) {
    wcagRatio = 1;
    wcagPass = true;
  } else if (lowerPx <= EPS) {
    wcagRatio = Infinity;
    wcagPass = false;
  } else {
    wcagRatio = upperPx / lowerPx;
    wcagPass = wcagRatio <= WCAG_MAX_RATIO + EPS;
  }

  const partial: ClampOutput = {
    minSizePx,
    maxSizePx,
    lowerPx,
    upperPx,
    minSizeRem,
    maxSizeRem,
    lowerRem,
    upperRem,
    minViewport: input.minViewport,
    maxViewport: input.maxViewport,
    rootFontSize: input.rootFontSize,
    property: input.property,
    unit: input.unit,
    slope,
    slopeVw,
    interceptPx,
    interceptRem,
    preferred,
    clampValue,
    cssRule,
    fallbackRule,
    isInverted,
    isFlat,
    wcagRatio,
    wcagPass,
    rows: [],
  };

  partial.rows = BREAKPOINTS.map((vp) => evaluateAtViewport(partial, vp));

  return { ok: true, value: partial };
}

export function buildTypeScale(input: TypeScaleInput): Result<TypeScaleOutput> {
  const definitions: readonly { token: string; step: number }[] = [
    { token: 'small', step: -1 },
    { token: 'body', step: 0 },
    { token: 'h4', step: 1 },
    { token: 'h3', step: 2 },
    { token: 'h2', step: 3 },
    { token: 'h1', step: 4 },
  ];

  const steps: TypeScaleStep[] = [];
  for (const def of definitions) {
    const minPx = input.baseMinPx * input.minRatio ** def.step;
    const maxPx = input.baseMaxPx * input.maxRatio ** def.step;
    const res = calculateClamp({
      minSize: minPx,
      maxSize: maxPx,
      minViewport: input.minViewport,
      maxViewport: input.maxViewport,
      rootFontSize: input.rootFontSize,
      unit: 'px',
      property: 'value',
    });
    if (!res.ok) return res;
    const cssVar = `--text-${def.token}: ${res.value.clampValue};`;
    steps.push({
      token: def.token,
      step: def.step,
      minPx: roundTo(minPx, 2),
      maxPx: roundTo(maxPx, 2),
      clampValue: res.value.clampValue,
      cssVar,
    });
  }

  const snippet = `:root {\n${steps.map((s) => `  ${s.cssVar}`).join('\n')}\n}`;
  return { ok: true, value: { steps, snippet } };
}

export type ScaleLabelKey =
  'scaleBaseMinLabel' | 'scaleBaseMaxLabel' | 'scaleMinRatioLabel' | 'scaleMaxRatioLabel';

export type ScaleFieldsInput = {
  baseMin: string;
  baseMax: string;
  minRatio: string;
  maxRatio: string;
};

export type ScaleFieldsResult =
  | { ok: true; value: TypeScaleOutput }
  | { ok: false; error: ValidationErrorCode; labelKey: ScaleLabelKey };

/** Type scale from the raw text fields; an error names the scale field to fix. */
export function buildTypeScaleFromFields(
  range: Pick<TypeScaleInput, 'minViewport' | 'maxViewport' | 'rootFontSize'>,
  fields: ScaleFieldsInput,
): ScaleFieldsResult {
  const read = (raw: string, labelKey: ScaleLabelKey, isRatio: boolean) => {
    const res = parseNumericField(raw, 'minSize');
    if (!res.ok) return { ok: false as const, error: res.error, labelKey };
    if (isRatio && res.value <= 0) {
      return { ok: false as const, error: 'invalid_number' as const, labelKey };
    }
    return res;
  };

  const baseMin = read(fields.baseMin, 'scaleBaseMinLabel', false);
  if (!baseMin.ok) return baseMin;
  const baseMax = read(fields.baseMax, 'scaleBaseMaxLabel', false);
  if (!baseMax.ok) return baseMax;
  const minRatio = read(fields.minRatio, 'scaleMinRatioLabel', true);
  if (!minRatio.ok) return minRatio;
  const maxRatio = read(fields.maxRatio, 'scaleMaxRatioLabel', true);
  if (!maxRatio.ok) return maxRatio;

  const built = buildTypeScale({
    ...range,
    baseMinPx: baseMin.value,
    baseMaxPx: baseMax.value,
    minRatio: minRatio.value,
    maxRatio: maxRatio.value,
  });
  if (built.ok) return built;
  const labelKey = built.field === 'maxSize' ? 'scaleBaseMaxLabel' : 'scaleBaseMinLabel';
  return { ok: false, error: built.error, labelKey };
}

/** Fills the localized "{label}: {message}" template of a scale field error. */
export function formatFieldError(template: string, label: string, message: string): string {
  return template.replace(/\{(label|message)\}/g, (_, key) => (key === 'label' ? label : message));
}

/** Joins a label that ends in its own colon; a full-width colon takes no space after it. */
export function joinLabelledError(label: string, message: string): string {
  return label.endsWith('：') ? `${label}${message}` : `${label} ${message}`;
}

/** ARIA attributes that tie a rejected input to its error message. */
export function invalidAttrs(invalid: boolean, errorId: string) {
  return invalid ? { 'aria-invalid': true, 'aria-describedby': errorId } : {};
}
