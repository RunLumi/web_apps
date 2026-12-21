export type CssUnit = 'px' | 'rem' | 'em' | 'vw' | 'vh' | 'pt' | 'cm' | 'mm' | 'in' | 'pct';

export type MatrixUnit = 'px' | 'rem' | 'em' | 'vw' | 'vh' | 'pt' | 'pct';

export type ConversionContext = {
  rootPx: number;
  parentPx: number;
  viewportWidth: number;
  viewportHeight: number;
};

export type UnitMatrix = Record<CssUnit, number>;

export type ValidationErrorCode =
  | 'empty'
  | 'invalid_number'
  | 'out_of_range'
  | 'invalid_viewport_range';

export type ValidationField =
  | 'value'
  | 'rootPx'
  | 'parentPx'
  | 'viewportWidth'
  | 'viewportHeight'
  | 'minSize'
  | 'maxSize'
  | 'minViewport'
  | 'maxViewport';

export type Result<T> =
  | { ok: true; value: T }
  | { ok: false; error: ValidationErrorCode; field: ValidationField };

export type TailwindMatch = {
  token: string;
  px: number;
  rem: number;
  diffPx: number;
  exact: boolean;
};

export type ClampInput = {
  minSizePx: number;
  maxSizePx: number;
  minViewportPx: number;
  maxViewportPx: number;
  rootPx: number;
};

export type ClampWarningCode =
  | 'ratio_over_2_5'
  | 'negative_intercept'
  | 'zoom_500_under_2x'
  | 'vw_dominant';

export type ClampBreakpointPoint = {
  viewportPx: number;
  computedPx: number;
  computedRem: number;
  preferredPx: number;
  clampedState: 'min' | 'fluid' | 'max';
};

export type ClampResult = {
  lowPx: number;
  highPx: number;
  minSizePx: number;
  maxSizePx: number;
  minViewportPx: number;
  maxViewportPx: number;
  rootPx: number;
  slope: number;
  slopeVw: number;
  yInterceptPx: number;
  yInterceptRem: number;
  minRem: number;
  maxRem: number;
  preferredCss: string;
  clampCss: string;
  cssPropertySnippet: string;
  isShrinking: boolean;
  isStatic: boolean;
  ratio: number;
  interceptNonNegative: boolean;
  zoom500At1440: number;
  minBrowserZoomRatio: number;
  textZoom200AtMin: number;
  textZoom200AtMid: number;
  textZoom200AtMax: number;
  passesWcagZoom: boolean;
  warnings: ClampWarningCode[];
  points: ClampBreakpointPoint[];
};

export type BulkConvertOptions = {
  skipOnePx: boolean;
  skipMediaQueries: boolean;
  skipShadows: boolean;
  skipBorderWidth: boolean;
};

export type BulkConvertResult = {
  output: string;
  convertedCount: number;
  skippedCount: number;
  skippedBreakdown: {
    onePx: number;
    media: number;
    shadow: number;
    border: number;
  };
};

export type ScaleRow = {
  px: number;
  rem: number;
  em: number;
  vw: number;
  vh: number;
  pt: number;
  pct: number;
  tailwind: TailwindMatch;
};

export const DEFAULT_CONTEXT: ConversionContext = {
  rootPx: 16,
  parentPx: 16,
  viewportWidth: 1440,
  viewportHeight: 900,
};

export const MATRIX_UNITS: readonly MatrixUnit[] = ['px', 'rem', 'em', 'vw', 'vh', 'pt', 'pct'];

export const UNIT_SUFFIX: Record<CssUnit, string> = {
  px: 'px',
  rem: 'rem',
  em: 'em',
  vw: 'vw',
  vh: 'vh',
  pt: 'pt',
  cm: 'cm',
  mm: 'mm',
  in: 'in',
  pct: '%',
};

export const ROOT_PRESETS: readonly number[] = [10, 14, 15, 16, 18, 20, 24];

export const VIEWPORT_PRESETS: readonly { id: string; width: number; height: number }[] = [
  { id: 'mobile', width: 375, height: 812 },
  { id: 'tablet', width: 768, height: 1024 },
  { id: 'laptop', width: 1280, height: 720 },
  { id: 'desktop', width: 1440, height: 900 },
  { id: 'wide', width: 1920, height: 1080 },
];

export const CLAMP_BREAKPOINTS: readonly number[] = [320, 375, 768, 1024, 1280, 1440, 1920];

export const REFERENCE_PX_VALUES: readonly number[] = [
  4, 6, 8, 10, 12, 14, 15, 16, 18, 20, 22, 24, 28, 30, 32, 36, 40, 44, 48, 56, 60, 64, 72, 80, 96,
];

export const TAILWIND_SPACING_SCALE: readonly { token: string; px: number; rem: number }[] = [
  { token: '0', px: 0, rem: 0 },
  { token: 'px', px: 1, rem: 0.0625 },
  { token: '0.5', px: 2, rem: 0.125 },
  { token: '1', px: 4, rem: 0.25 },
  { token: '1.5', px: 6, rem: 0.375 },
  { token: '2', px: 8, rem: 0.5 },
  { token: '2.5', px: 10, rem: 0.625 },
  { token: '3', px: 12, rem: 0.75 },
  { token: '3.5', px: 14, rem: 0.875 },
  { token: '4', px: 16, rem: 1 },
  { token: '5', px: 20, rem: 1.25 },
  { token: '6', px: 24, rem: 1.5 },
  { token: '7', px: 28, rem: 1.75 },
  { token: '8', px: 32, rem: 2 },
  { token: '9', px: 36, rem: 2.25 },
  { token: '10', px: 40, rem: 2.5 },
  { token: '11', px: 44, rem: 2.75 },
  { token: '12', px: 48, rem: 3 },
  { token: '14', px: 56, rem: 3.5 },
  { token: '16', px: 64, rem: 4 },
  { token: '20', px: 80, rem: 5 },
  { token: '24', px: 96, rem: 6 },
  { token: '28', px: 112, rem: 7 },
  { token: '32', px: 128, rem: 8 },
  { token: '36', px: 144, rem: 9 },
  { token: '40', px: 160, rem: 10 },
  { token: '44', px: 176, rem: 11 },
  { token: '48', px: 192, rem: 12 },
  { token: '52', px: 208, rem: 13 },
  { token: '56', px: 224, rem: 14 },
  { token: '60', px: 240, rem: 15 },
  { token: '64', px: 256, rem: 16 },
  { token: '72', px: 288, rem: 18 },
  { token: '80', px: 320, rem: 20 },
  { token: '96', px: 384, rem: 24 },
];

export const DEFAULT_SAMPLE_CSS = `/* Card component sample */
.card {
  max-width: 480px;
  padding: 24px 32px;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  box-shadow: 0 4px 12px rgba(15, 23, 42, 0.08);
  font-size: 16px;
  line-height: 24px;
  margin-bottom: 16px;
}

.card-title {
  font-size: 24px;
  letter-spacing: -0.5px;
  margin: 0px 0px 8px;
}

@media (min-width: 768px) {
  .card {
    padding: 32px 40px;
  }
}`;

export const BOUNDS = {
  valueMin: -100000,
  valueMax: 100000,
  rootMin: 1,
  rootMax: 200,
  parentMin: 1,
  parentMax: 1000,
  viewportMin: 100,
  viewportMax: 10000,
  clampSizeMin: 0,
  clampSizeMax: 2000,
  clampViewportMin: 100,
  clampViewportMax: 10000,
} as const;

const PX_PER_IN = 96;
const PT_PER_IN = 72;
const CM_PER_IN = 2.54;
const MM_PER_IN = 25.4;

const STRICT_NUMBER_RE = /^[+-]?(?:\d+\.?\d*|\.\d+)$/;

export function parseBoundedNumber(
  raw: string,
  field: ValidationField,
  min: number,
  max: number,
): Result<number> {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: 'empty', field };
  }
  const normalized = trimmed.replaceAll(',', '.');
  if (trimmed.includes(',') && trimmed.includes('.')) {
    return { ok: false, error: 'invalid_number', field };
  }
  if (!STRICT_NUMBER_RE.test(normalized)) {
    return { ok: false, error: 'invalid_number', field };
  }
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) {
    return { ok: false, error: 'invalid_number', field };
  }
  if (parsed < min || parsed > max) {
    return { ok: false, error: 'out_of_range', field };
  }
  return { ok: true, value: parsed };
}

export function formatCssNumber(value: number, maxDecimals = 4): string {
  if (!Number.isFinite(value)) return '0';
  const cleaned = Math.abs(value) < 1e-10 ? 0 : value;
  const fixed = cleaned.toFixed(maxDecimals);
  if (!fixed.includes('.')) return fixed;
  const trimmed = fixed.replace(/\.?0+$/, '');
  return trimmed === '-0' ? '0' : trimmed;
}

export function formatWithUnit(value: number, unit: CssUnit, maxDecimals = 4): string {
  return `${formatCssNumber(value, maxDecimals)}${UNIT_SUFFIX[unit]}`;
}

export function validateContext(ctx: ConversionContext): boolean {
  return (
    Number.isFinite(ctx.rootPx) &&
    ctx.rootPx > 0 &&
    Number.isFinite(ctx.parentPx) &&
    ctx.parentPx > 0 &&
    Number.isFinite(ctx.viewportWidth) &&
    ctx.viewportWidth > 0 &&
    Number.isFinite(ctx.viewportHeight) &&
    ctx.viewportHeight > 0
  );
}

export function toPx(value: number, unit: CssUnit, ctx: ConversionContext): number {
  switch (unit) {
    case 'px':
      return value;
    case 'rem':
      return value * ctx.rootPx;
    case 'em':
      return value * ctx.parentPx;
    case 'vw':
      return (value / 100) * ctx.viewportWidth;
    case 'vh':
      return (value / 100) * ctx.viewportHeight;
    case 'pt':
      return (value * PX_PER_IN) / PT_PER_IN;
    case 'cm':
      return (value * PX_PER_IN) / CM_PER_IN;
    case 'mm':
      return (value * PX_PER_IN) / MM_PER_IN;
    case 'in':
      return value * PX_PER_IN;
    case 'pct':
      return (value / 100) * ctx.parentPx;
  }
}

export function fromPx(px: number, unit: CssUnit, ctx: ConversionContext): number {
  switch (unit) {
    case 'px':
      return px;
    case 'rem':
      return px / ctx.rootPx;
    case 'em':
      return px / ctx.parentPx;
    case 'vw':
      return (px / ctx.viewportWidth) * 100;
    case 'vh':
      return (px / ctx.viewportHeight) * 100;
    case 'pt':
      return (px * PT_PER_IN) / PX_PER_IN;
    case 'cm':
      return (px * CM_PER_IN) / PX_PER_IN;
    case 'mm':
      return (px * MM_PER_IN) / PX_PER_IN;
    case 'in':
      return px / PX_PER_IN;
    case 'pct':
      return (px / ctx.parentPx) * 100;
  }
}

export function convertAllUnits(
  value: number,
  unit: CssUnit,
  ctx: ConversionContext = DEFAULT_CONTEXT,
): UnitMatrix {
  const px = toPx(value, unit, ctx);
  return {
    px,
    rem: fromPx(px, 'rem', ctx),
    em: fromPx(px, 'em', ctx),
    vw: fromPx(px, 'vw', ctx),
    vh: fromPx(px, 'vh', ctx),
    pt: fromPx(px, 'pt', ctx),
    cm: fromPx(px, 'cm', ctx),
    mm: fromPx(px, 'mm', ctx),
    in: fromPx(px, 'in', ctx),
    pct: fromPx(px, 'pct', ctx),
  };
}

export function findNearestTailwind(px: number): TailwindMatch {
  const target = Math.abs(px);
  let best = TAILWIND_SPACING_SCALE[0];
  let bestDiff = Math.abs(target - best.px);

  for (let i = 1; i < TAILWIND_SPACING_SCALE.length; i++) {
    const candidate = TAILWIND_SPACING_SCALE[i];
    const diff = Math.abs(target - candidate.px);
    if (diff < bestDiff) {
      best = candidate;
      bestDiff = diff;
    }
  }

  const signedDiff = target - best.px;
  const exact = Math.abs(signedDiff) < 0.005;

  return {
    token: best.token,
    px: best.px,
    rem: best.rem,
    diffPx: Math.abs(signedDiff) < 0.0001 ? 0 : signedDiff,
    exact,
  };
}

export function computeClampAtViewport(
  viewportPx: number,
  lowPx: number,
  highPx: number,
  yInterceptPx: number,
  slope: number,
  zoomFactor = 1,
): { computedPx: number; preferredPx: number; clampedState: 'min' | 'fluid' | 'max' } {
  const scaledLow = lowPx * zoomFactor;
  const scaledHigh = highPx * zoomFactor;
  const preferredPx = yInterceptPx * zoomFactor + slope * viewportPx;

  if (preferredPx <= scaledLow + 1e-9) {
    return { computedPx: scaledLow, preferredPx, clampedState: 'min' };
  }
  if (preferredPx >= scaledHigh - 1e-9) {
    return { computedPx: scaledHigh, preferredPx, clampedState: 'max' };
  }
  return { computedPx: preferredPx, preferredPx, clampedState: 'fluid' };
}

export function calculateFluidClamp(input: ClampInput): Result<ClampResult> {
  const { minSizePx, maxSizePx, minViewportPx, maxViewportPx, rootPx } = input;

  if (!Number.isFinite(rootPx) || rootPx < BOUNDS.rootMin || rootPx > BOUNDS.rootMax) {
    return { ok: false, error: 'out_of_range', field: 'rootPx' };
  }
  if (
    !Number.isFinite(minSizePx) ||
    minSizePx < BOUNDS.clampSizeMin ||
    minSizePx > BOUNDS.clampSizeMax
  ) {
    return { ok: false, error: 'out_of_range', field: 'minSize' };
  }
  if (
    !Number.isFinite(maxSizePx) ||
    maxSizePx < BOUNDS.clampSizeMin ||
    maxSizePx > BOUNDS.clampSizeMax
  ) {
    return { ok: false, error: 'out_of_range', field: 'maxSize' };
  }
  if (
    !Number.isFinite(minViewportPx) ||
    minViewportPx < BOUNDS.clampViewportMin ||
    minViewportPx > BOUNDS.clampViewportMax
  ) {
    return { ok: false, error: 'out_of_range', field: 'minViewport' };
  }
  if (
    !Number.isFinite(maxViewportPx) ||
    maxViewportPx < BOUNDS.clampViewportMin ||
    maxViewportPx > BOUNDS.clampViewportMax
  ) {
    return { ok: false, error: 'out_of_range', field: 'maxViewport' };
  }
  if (maxViewportPx <= minViewportPx) {
    return { ok: false, error: 'invalid_viewport_range', field: 'maxViewport' };
  }

  const lowPx = Math.min(minSizePx, maxSizePx);
  const highPx = Math.max(minSizePx, maxSizePx);
  const isShrinking = maxSizePx < minSizePx;
  const isStatic = Math.abs(maxSizePx - minSizePx) < 1e-9;

  const slope = (maxSizePx - minSizePx) / (maxViewportPx - minViewportPx);
  const slopeVw = slope * 100;
  const yInterceptPx = minSizePx - slope * minViewportPx;
  const yInterceptRem = yInterceptPx / rootPx;
  const minRem = lowPx / rootPx;
  const maxRem = highPx / rootPx;

  const interceptAbs = Math.abs(yInterceptRem);
  const slopeAbs = Math.abs(slopeVw);
  let preferredCss: string;

  if (isStatic) {
    preferredCss = `${formatCssNumber(minRem, 4)}rem`;
  } else if (interceptAbs < 0.00005) {
    preferredCss = `${formatCssNumber(slopeVw, 4)}vw`;
  } else if (slopeVw >= 0) {
    preferredCss = `${formatCssNumber(yInterceptRem, 4)}rem + ${formatCssNumber(slopeAbs, 4)}vw`;
  } else {
    preferredCss = `${formatCssNumber(yInterceptRem, 4)}rem - ${formatCssNumber(slopeAbs, 4)}vw`;
  }

  const clampCss = isStatic
    ? `${formatCssNumber(minRem, 4)}rem`
    : `clamp(${formatCssNumber(minRem, 4)}rem, ${preferredCss}, ${formatCssNumber(maxRem, 4)}rem)`;

  const cssPropertySnippet = `font-size: ${clampCss};`;

  const ratio = lowPx > 0 ? highPx / lowPx : highPx === 0 ? 1 : Number.POSITIVE_INFINITY;
  const interceptNonNegative = yInterceptPx >= -0.001;

  const checkZoom500Ratio = (vp: number): number => {
    const base = computeClampAtViewport(vp, lowPx, highPx, yInterceptPx, slope, 1).computedPx;
    if (base <= 0) return 2;
    const zoomed = computeClampAtViewport(vp / 5, lowPx, highPx, yInterceptPx, slope, 1).computedPx;
    return (zoomed * 5) / base;
  };

  const checkTextZoom200Ratio = (vp: number): number => {
    const base = computeClampAtViewport(vp, lowPx, highPx, yInterceptPx, slope, 1).computedPx;
    if (base <= 0) return 2;
    const zoomed = computeClampAtViewport(vp, lowPx, highPx, yInterceptPx, slope, 2).computedPx;
    return zoomed / base;
  };

  const zoom500At1440 = checkZoom500Ratio(1440);
  const minBrowserZoomRatio = Math.min(
    checkZoom500Ratio(1280),
    zoom500At1440,
    checkZoom500Ratio(1920),
  );

  const midVp = (minViewportPx + maxViewportPx) / 2;
  const textZoom200AtMin = checkTextZoom200Ratio(minViewportPx);
  const textZoom200AtMid = checkTextZoom200Ratio(midVp);
  const textZoom200AtMax = checkTextZoom200Ratio(maxViewportPx);

  const warnings: ClampWarningCode[] = [];
  if (!isStatic) {
    if (ratio > 2.5 + 1e-6) {
      warnings.push('ratio_over_2_5');
    }
    if (!interceptNonNegative) {
      warnings.push('negative_intercept');
    }
    if (minBrowserZoomRatio < 2 - 1e-6) {
      warnings.push('zoom_500_under_2x');
    }
    // Warn if the rem portion is less than 25% of the low value (vw-dominant scales poorly on text-only zoom)
    if (lowPx > 0 && interceptNonNegative && yInterceptPx < lowPx * 0.25) {
      warnings.push('vw_dominant');
    }
  }

  const passesWcagZoom = warnings.length === 0;

  const points: ClampBreakpointPoint[] = CLAMP_BREAKPOINTS.map((vp) => {
    const state = computeClampAtViewport(vp, lowPx, highPx, yInterceptPx, slope, 1);
    return {
      viewportPx: vp,
      computedPx: state.computedPx,
      computedRem: state.computedPx / rootPx,
      preferredPx: state.preferredPx,
      clampedState: state.clampedState,
    };
  });

  return {
    ok: true,
    value: {
      lowPx,
      highPx,
      minSizePx,
      maxSizePx,
      minViewportPx,
      maxViewportPx,
      rootPx,
      slope,
      slopeVw,
      yInterceptPx,
      yInterceptRem,
      minRem,
      maxRem,
      preferredCss,
      clampCss,
      cssPropertySnippet,
      isShrinking,
      isStatic,
      ratio,
      interceptNonNegative,
      zoom500At1440,
      minBrowserZoomRatio,
      textZoom200AtMin,
      textZoom200AtMid,
      textZoom200AtMax,
      passesWcagZoom,
      warnings,
      points,
    },
  };
}

const SHADOW_PROPS = new Set(['box-shadow', 'text-shadow']);
const BORDER_WIDTH_PROPS = new Set([
  'border',
  'border-top',
  'border-right',
  'border-bottom',
  'border-left',
  'border-width',
  'border-top-width',
  'border-right-width',
  'border-bottom-width',
  'border-left-width',
  'border-block',
  'border-block-start',
  'border-block-end',
  'border-block-width',
  'border-inline',
  'border-inline-start',
  'border-inline-end',
  'border-inline-width',
  'outline',
  'outline-width',
]);

const AT_QUERY_HEADER_RE = /^@(media|container|supports)\b/i;
const PX_TOKEN_RE = /(?<![a-zA-Z0-9_-])([+-]?(?:\d+\.?\d*|\.\d+))px(?![a-zA-Z0-9_-])/gi;

export function convertCssBulk(
  css: string,
  targetUnit: 'rem' | 'em',
  basePx: number,
  options: BulkConvertOptions,
): BulkConvertResult {
  const safeBase = Number.isFinite(basePx) && basePx > 0 ? basePx : 16;
  const skippedBreakdown = { onePx: 0, media: 0, shadow: 0, border: 0 };
  let convertedCount = 0;

  // Mask comments, strings, and url(...) so we never mutate them
  const preserved: string[] = [];
  const maskToken = (match: string): string => {
    const idx = preserved.length;
    preserved.push(match);
    return `\u0000PRESERVED_${idx}\u0000`;
  };

  const masked = css.replace(
    /\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|url\(\s*[^)]*\s*\)/gi,
    maskToken,
  );

  // Split by structural delimiters while keeping delimiters intact
  const segments = masked.split(/([;{}])/);
  let insideAtHeader = false;

  const convertedSegments = segments.map((seg) => {
    if (seg === '{') {
      insideAtHeader = false;
      return seg;
    }
    if (seg === '}' || seg === ';') {
      return seg;
    }

    const trimmed = seg.replace(/\u0000PRESERVED_\d+\u0000/g, '').trim();
    if (!trimmed) return seg;

    // Check if this segment is a selector / at-rule header (e.g., "@media (min-width: 768px)")
    if (AT_QUERY_HEADER_RE.test(trimmed)) {
      insideAtHeader = true;
      if (options.skipMediaQueries) {
        return seg.replace(PX_TOKEN_RE, (full) => {
          skippedBreakdown.media += 1;
          return full;
        });
      }
      return seg.replace(PX_TOKEN_RE, (full, numStr: string) => {
        const val = Number(numStr);
        if (!Number.isFinite(val) || Math.abs(val) === 0) return full;
        if (options.skipOnePx && Math.abs(val) === 1) {
          skippedBreakdown.onePx += 1;
          return full;
        }
        convertedCount += 1;
        return `${formatCssNumber(val / safeBase, 4)}${targetUnit}`;
      });
    }

    if (insideAtHeader) return seg;

    // Check if this segment is a CSS declaration "property: value"
    const colonIdx = seg.indexOf(':');
    if (colonIdx === -1) return seg;

    const rawProp = seg.slice(0, colonIdx).replace(/\u0000PRESERVED_\d+\u0000/g, '').trim().toLowerCase();
    const valuePart = seg.slice(colonIdx + 1);

    // Avoid converting pseudo-selectors (like `a:hover`) that contain no property space
    if (!/^[a-z-]+$/.test(rawProp) && !rawProp.startsWith('--')) {
      return seg;
    }

    const isShadow = options.skipShadows && SHADOW_PROPS.has(rawProp);
    const isBorder = options.skipBorderWidth && BORDER_WIDTH_PROPS.has(rawProp);

    if (isShadow) {
      return (
        seg.slice(0, colonIdx + 1) +
        valuePart.replace(PX_TOKEN_RE, (full) => {
          skippedBreakdown.shadow += 1;
          return full;
        })
      );
    }

    if (isBorder) {
      return (
        seg.slice(0, colonIdx + 1) +
        valuePart.replace(PX_TOKEN_RE, (full) => {
          skippedBreakdown.border += 1;
          return full;
        })
      );
    }

    const updatedValue = valuePart.replace(PX_TOKEN_RE, (full, numStr: string) => {
      const val = Number(numStr);
      if (!Number.isFinite(val) || Math.abs(val) === 0) return full;
      if (options.skipOnePx && Math.abs(val) === 1) {
        skippedBreakdown.onePx += 1;
        return full;
      }
      convertedCount += 1;
      return `${formatCssNumber(val / safeBase, 4)}${targetUnit}`;
    });

    return seg.slice(0, colonIdx + 1) + updatedValue;
  });

  const restored = convertedSegments
    .join('')
    .replace(/\u0000PRESERVED_(\d+)\u0000/g, (_, idxStr: string) => preserved[Number(idxStr)] ?? '');

  const skippedCount =
    skippedBreakdown.onePx +
    skippedBreakdown.media +
    skippedBreakdown.shadow +
    skippedBreakdown.border;

  return {
    output: restored,
    convertedCount,
    skippedCount,
    skippedBreakdown,
  };
}

export function buildScaleTable(ctx: ConversionContext = DEFAULT_CONTEXT): ScaleRow[] {
  return REFERENCE_PX_VALUES.map((px) => ({
    px,
    rem: fromPx(px, 'rem', ctx),
    em: fromPx(px, 'em', ctx),
    vw: fromPx(px, 'vw', ctx),
    vh: fromPx(px, 'vh', ctx),
    pt: fromPx(px, 'pt', ctx),
    pct: fromPx(px, 'pct', ctx),
    tailwind: findNearestTailwind(px),
  }));
}

function csvCell(value: string | number): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

export function buildScaleCsv(rows: readonly ScaleRow[], ctx: ConversionContext): string {
  const header = [
    'px',
    `rem (root ${formatCssNumber(ctx.rootPx, 2)}px)`,
    `em (parent ${formatCssNumber(ctx.parentPx, 2)}px)`,
    `vw (${formatCssNumber(ctx.viewportWidth, 0)}px)`,
    `vh (${formatCssNumber(ctx.viewportHeight, 0)}px)`,
    'pt',
    'percent',
    'tailwind_spacing',
    'tailwind_diff_px',
  ]
    .map(csvCell)
    .join(',');

  const lines = rows.map((row) =>
    [
      formatCssNumber(row.px, 2),
      formatCssNumber(row.rem, 4),
      formatCssNumber(row.em, 4),
      formatCssNumber(row.vw, 4),
      formatCssNumber(row.vh, 4),
      formatCssNumber(row.pt, 4),
      formatCssNumber(row.pct, 2),
      row.tailwind.token,
      row.tailwind.exact ? '0' : formatCssNumber(row.tailwind.diffPx, 2),
    ]
      .map(csvCell)
      .join(','),
  );

  return [header, ...lines].join('\n');
}
