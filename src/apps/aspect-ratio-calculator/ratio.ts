export type Orientation = 'landscape' | 'portrait' | 'square';

export type ValidationErrorCode =
  | 'empty'
  | 'invalid_number'
  | 'non_positive'
  | 'too_small'
  | 'too_large'
  | 'too_many_decimals';

export type ValidationField = 'width' | 'height' | 'targetWidth' | 'targetHeight';

export type Result<T> =
  | { ok: true; value: T }
  | { ok: false; error: ValidationErrorCode; field?: ValidationField };

export type PresetId = '16-9' | '4-5' | '1-1' | '9-16' | '21-9' | '4-3' | '3-2' | 'og-191';

export type RatioPreset = {
  id: PresetId;
  labelKey: string;
  width: number;
  height: number;
  displayRatio: string;
};

export type AspectRatioAnalysis = {
  width: number;
  height: number;
  ratioWidth: number;
  ratioHeight: number;
  ratioLabel: string;
  decimalRatio: number;
  decimalRatioLabel: string;
  orientation: Orientation;
  megapixels: number;
  paddingBottomPercent: number;
  cssAspectRatio: string;
  cssPaddingBottom: string;
  cssSnippet: string;
  cssFallbackSnippet: string;
};

export type ScaledDimension = {
  width: number;
  height: number;
  exactValue: number;
  roundedValue: number;
  nearestEvenValue: number;
  isFractional: boolean;
  isOdd: boolean;
  needsEvenWarning: boolean;
  scaleFactor: number;
  megapixels: number;
  axis: 'width' | 'height';
};

export type FitMode = 'exact' | 'wider' | 'taller';
export type FitAxis = 'none' | 'sides' | 'top-bottom';

export type FitComparison = {
  sourceWidth: number;
  sourceHeight: number;
  targetWidth: number;
  targetHeight: number;
  sourceRatio: number;
  targetRatio: number;
  fitMode: FitMode;
  cropPercent: number;
  cropEachSidePercent: number;
  croppedAxis: FitAxis;
  barPercent: number;
  barEachSidePercent: number;
  barAxis: FitAxis;
  containWidth: number;
  containHeight: number;
  coverWidth: number;
  coverHeight: number;
};

export type ResolutionRow = {
  id: '360p' | '480p' | '720p' | '1080p' | '1440p' | '4k';
  widthExact: number;
  widthRounded: number;
  widthEven: number;
  height: number;
  isFractional: boolean;
  isOdd: boolean;
  needsEvenWarning: boolean;
  megapixels: number;
};

export const MIN_DIMENSION = 0.01;
export const MAX_DIMENSION = 100000;
export const MAX_DECIMALS = 4;
const EPSILON = 1e-6;
const FIT_EPSILON = 1e-4;

export const RATIO_PRESETS: readonly RatioPreset[] = [
  { id: '16-9', labelKey: 'preset16x9', width: 1920, height: 1080, displayRatio: '16:9' },
  { id: '4-5', labelKey: 'preset4x5', width: 1080, height: 1350, displayRatio: '4:5' },
  { id: '1-1', labelKey: 'preset1x1', width: 1080, height: 1080, displayRatio: '1:1' },
  { id: '9-16', labelKey: 'preset9x16', width: 1080, height: 1920, displayRatio: '9:16' },
  { id: '21-9', labelKey: 'preset21x9', width: 2560, height: 1080, displayRatio: '21:9' },
  { id: '4-3', labelKey: 'preset4x3', width: 1600, height: 1200, displayRatio: '4:3' },
  { id: '3-2', labelKey: 'preset3x2', width: 1500, height: 1000, displayRatio: '3:2' },
  { id: 'og-191', labelKey: 'presetOg', width: 1200, height: 630, displayRatio: '1.91:1' },
] as const;

export const STANDARD_HEIGHTS: readonly { id: ResolutionRow['id']; height: number }[] = [
  { id: '360p', height: 360 },
  { id: '480p', height: 480 },
  { id: '720p', height: 720 },
  { id: '1080p', height: 1080 },
  { id: '1440p', height: 1440 },
  { id: '4k', height: 2160 },
] as const;

export function parseDimension(raw: string, field?: ValidationField): Result<number> {
  const trimmed = raw.trim().replace(',', '.');
  if (!trimmed) {
    return { ok: false, error: 'empty', field };
  }
  if (!/^[+-]?\d+(\.\d+)?$/.test(trimmed)) {
    return { ok: false, error: 'invalid_number', field };
  }
  const value = Number(trimmed);
  if (!Number.isFinite(value)) {
    return { ok: false, error: 'invalid_number', field };
  }
  if (value <= 0) {
    return { ok: false, error: 'non_positive', field };
  }
  if (value < MIN_DIMENSION) {
    return { ok: false, error: 'too_small', field };
  }
  if (value > MAX_DIMENSION) {
    return { ok: false, error: 'too_large', field };
  }
  const parts = trimmed.replace(/^[+-]/, '').split('.');
  if (parts.length === 2 && parts[1].length > MAX_DECIMALS) {
    const trimmedFrac = parts[1].replace(/0+$/, '');
    if (trimmedFrac.length > MAX_DECIMALS) {
      return { ok: false, error: 'too_many_decimals', field };
    }
  }
  return { ok: true, value };
}

export function validateDimension(value: number, field?: ValidationField): Result<number> {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return { ok: false, error: 'invalid_number', field };
  }
  if (value <= 0) {
    return { ok: false, error: 'non_positive', field };
  }
  if (value < MIN_DIMENSION) {
    return { ok: false, error: 'too_small', field };
  }
  if (value > MAX_DIMENSION) {
    return { ok: false, error: 'too_large', field };
  }
  return { ok: true, value };
}

function countDecimals(n: number): number {
  const str = n.toString();
  if (str.includes('e') || str.includes('E')) {
    const fixed = n.toFixed(MAX_DECIMALS).replace(/0+$/, '');
    const idx = fixed.indexOf('.');
    return idx === -1 ? 0 : fixed.length - idx - 1;
  }
  const idx = str.indexOf('.');
  return idx === -1 ? 0 : Math.min(MAX_DECIMALS, str.length - idx - 1);
}

export function gcdBigInt(a: bigint, b: bigint): bigint {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x === 0n ? 1n : x;
}

export function reduceRatio(width: number, height: number): { ratioWidth: number; ratioHeight: number } {
  const decimals = Math.max(countDecimals(width), countDecimals(height));
  const scale = 10 ** decimals;
  const scaledW = BigInt(Math.round(width * scale));
  const scaledH = BigInt(Math.round(height * scale));
  const divisor = gcdBigInt(scaledW, scaledH);
  return {
    ratioWidth: Number(scaledW / divisor),
    ratioHeight: Number(scaledH / divisor),
  };
}

export function formatTrimmed(value: number, decimals = 2): string {
  const fixed = value.toFixed(decimals);
  return fixed.replace(/\.?0+$/, '');
}

/** Two decimals, or two significant digits below 0.01 so a small scale factor never prints as 0. */
export function formatScale(value: number): string {
  if (value >= 0.01) return formatTrimmed(value, 2);
  const decimals = Math.min(20, 1 - Math.floor(Math.log10(value)));
  return formatTrimmed(value, decimals);
}

export function nearestEven(value: number): number {
  const even = Math.round(value / 2) * 2;
  return Math.max(2, even);
}

export function analyzeAspectRatio(width: number, height: number): Result<AspectRatioAnalysis> {
  const wRes = validateDimension(width, 'width');
  if (!wRes.ok) return wRes;
  const hRes = validateDimension(height, 'height');
  if (!hRes.ok) return hRes;

  const w = wRes.value;
  const h = hRes.value;
  const { ratioWidth, ratioHeight } = reduceRatio(w, h);
  const decimalRatio = w / h;
  const orientation: Orientation =
    ratioWidth === ratioHeight ? 'square' : ratioWidth > ratioHeight ? 'landscape' : 'portrait';
  const megapixels = (w * h) / 1_000_000;
  const paddingBottomPercent = (h / w) * 100;
  const formattedPadding = formatTrimmed(paddingBottomPercent, 4);
  const cssAspectRatio = `aspect-ratio: ${ratioWidth} / ${ratioHeight};`;
  const cssPaddingBottom = `padding-bottom: ${formattedPadding}%;`;
  const cssSnippet = `.ratio-box {\n  ${cssAspectRatio}\n  width: 100%;\n}`;
  const cssFallbackSnippet = `.ratio-box-fallback {\n  position: relative;\n  width: 100%;\n  height: 0;\n  ${cssPaddingBottom}\n}`;

  return {
    ok: true,
    value: {
      width: w,
      height: h,
      ratioWidth,
      ratioHeight,
      ratioLabel: `${ratioWidth}:${ratioHeight}`,
      decimalRatio,
      decimalRatioLabel: `${decimalRatio.toFixed(3)}:1`,
      orientation,
      megapixels,
      paddingBottomPercent,
      cssAspectRatio,
      cssPaddingBottom,
      cssSnippet,
      cssFallbackSnippet,
    },
  };
}

export function scaleFromWidth(
  baseWidth: number,
  baseHeight: number,
  targetWidth: number,
): Result<ScaledDimension> {
  const bw = validateDimension(baseWidth, 'width');
  if (!bw.ok) return bw;
  const bh = validateDimension(baseHeight, 'height');
  if (!bh.ok) return bh;
  const tw = validateDimension(targetWidth, 'targetWidth');
  if (!tw.ok) return tw;

  const exactHeight = (tw.value * bh.value) / bw.value;
  const roundedHeight = Math.max(1, Math.round(exactHeight));
  const isFractional = Math.abs(exactHeight - Math.round(exactHeight)) > EPSILON;
  const isOdd = roundedHeight % 2 !== 0;
  const nearestEvenValue = nearestEven(exactHeight);

  return {
    ok: true,
    value: {
      width: tw.value,
      height: roundedHeight,
      exactValue: exactHeight,
      roundedValue: roundedHeight,
      nearestEvenValue,
      isFractional,
      isOdd,
      needsEvenWarning: isFractional || isOdd,
      scaleFactor: tw.value / bw.value,
      megapixels: (tw.value * roundedHeight) / 1_000_000,
      axis: 'height',
    },
  };
}

export function scaleFromHeight(
  baseWidth: number,
  baseHeight: number,
  targetHeight: number,
): Result<ScaledDimension> {
  const bw = validateDimension(baseWidth, 'width');
  if (!bw.ok) return bw;
  const bh = validateDimension(baseHeight, 'height');
  if (!bh.ok) return bh;
  const th = validateDimension(targetHeight, 'targetHeight');
  if (!th.ok) return th;

  const exactWidth = (th.value * bw.value) / bh.value;
  const roundedWidth = Math.max(1, Math.round(exactWidth));
  const isFractional = Math.abs(exactWidth - Math.round(exactWidth)) > EPSILON;
  const isOdd = roundedWidth % 2 !== 0;
  const nearestEvenValue = nearestEven(exactWidth);

  return {
    ok: true,
    value: {
      width: roundedWidth,
      height: th.value,
      exactValue: exactWidth,
      roundedValue: roundedWidth,
      nearestEvenValue,
      isFractional,
      isOdd,
      needsEvenWarning: isFractional || isOdd,
      scaleFactor: th.value / bh.value,
      megapixels: (roundedWidth * th.value) / 1_000_000,
      axis: 'width',
    },
  };
}

/**
 * Size that "Use as current size" applies. The computed side keeps the even value
 * when its input field shows it (after "Apply even size"); otherwise the rounded value.
 */
export function resizedSize(
  scaled: ScaledDimension,
  computedInput: string,
): { width: number; height: number } {
  const value =
    computedInput.trim() === String(scaled.nearestEvenValue)
      ? scaled.nearestEvenValue
      : scaled.roundedValue;
  return scaled.axis === 'height'
    ? { width: scaled.width, height: value }
    : { width: value, height: scaled.height };
}

export function compareFit(
  sourceWidth: number,
  sourceHeight: number,
  targetWidth: number,
  targetHeight: number,
): Result<FitComparison> {
  const sw = validateDimension(sourceWidth, 'width');
  if (!sw.ok) return sw;
  const sh = validateDimension(sourceHeight, 'height');
  if (!sh.ok) return sh;
  const tw = validateDimension(targetWidth, 'targetWidth');
  if (!tw.ok) return tw;
  const th = validateDimension(targetHeight, 'targetHeight');
  if (!th.ok) return th;

  const sourceRatio = sw.value / sh.value;
  const targetRatio = tw.value / th.value;

  if (Math.abs(sourceRatio - targetRatio) <= FIT_EPSILON) {
    return {
      ok: true,
      value: {
        sourceWidth: sw.value,
        sourceHeight: sh.value,
        targetWidth: tw.value,
        targetHeight: th.value,
        sourceRatio,
        targetRatio,
        fitMode: 'exact',
        cropPercent: 0,
        cropEachSidePercent: 0,
        croppedAxis: 'none',
        barPercent: 0,
        barEachSidePercent: 0,
        barAxis: 'none',
        containWidth: tw.value,
        containHeight: th.value,
        coverWidth: tw.value,
        coverHeight: th.value,
      },
    };
  }

  if (sourceRatio > targetRatio) {
    const loss = (1 - targetRatio / sourceRatio) * 100;
    return {
      ok: true,
      value: {
        sourceWidth: sw.value,
        sourceHeight: sh.value,
        targetWidth: tw.value,
        targetHeight: th.value,
        sourceRatio,
        targetRatio,
        fitMode: 'wider',
        cropPercent: loss,
        cropEachSidePercent: loss / 2,
        croppedAxis: 'sides',
        barPercent: loss,
        barEachSidePercent: loss / 2,
        barAxis: 'top-bottom',
        containWidth: tw.value,
        containHeight: tw.value / sourceRatio,
        coverWidth: th.value * sourceRatio,
        coverHeight: th.value,
      },
    };
  }

  const loss = (1 - sourceRatio / targetRatio) * 100;
  return {
    ok: true,
    value: {
      sourceWidth: sw.value,
      sourceHeight: sh.value,
      targetWidth: tw.value,
      targetHeight: th.value,
      sourceRatio,
      targetRatio,
      fitMode: 'taller',
      cropPercent: loss,
      cropEachSidePercent: loss / 2,
      croppedAxis: 'top-bottom',
      barPercent: loss,
      barEachSidePercent: loss / 2,
      barAxis: 'sides',
      containWidth: th.value * sourceRatio,
      containHeight: th.value,
      coverWidth: tw.value,
      coverHeight: tw.value / sourceRatio,
    },
  };
}

export function buildResolutionTable(baseWidth: number, baseHeight: number): Result<ResolutionRow[]> {
  const bw = validateDimension(baseWidth, 'width');
  if (!bw.ok) return bw;
  const bh = validateDimension(baseHeight, 'height');
  if (!bh.ok) return bh;

  const rows: ResolutionRow[] = STANDARD_HEIGHTS.map(({ id, height }) => {
    const widthExact = (height * bw.value) / bh.value;
    const widthRounded = Math.max(1, Math.round(widthExact));
    const isFractional = Math.abs(widthExact - Math.round(widthExact)) > EPSILON;
    const isOdd = widthRounded % 2 !== 0;
    return {
      id,
      widthExact,
      widthRounded,
      widthEven: nearestEven(widthExact),
      height,
      isFractional,
      isOdd,
      needsEvenWarning: isFractional || isOdd,
      megapixels: (widthRounded * height) / 1_000_000,
    };
  });

  return { ok: true, value: rows };
}

export function getPresetById(id: PresetId): RatioPreset | undefined {
  return RATIO_PRESETS.find((p) => p.id === id);
}
