export const PT_PER_INCH = 72;
export const MM_PER_INCH = 25.4;
export const PT_PER_MM = PT_PER_INCH / MM_PER_INCH;

export const LARGE_PDF_BYTES = 50 * 1024 * 1024;
export const MIN_CUSTOM_PT = 36; // 0.5 in
export const MAX_CUSTOM_PT = 14400; // PDF max user unit (200 in)
export const MIN_DRAWABLE_PT = 10;
export const EPS = 0.01;

/** Formats a size or margin the way the inputs read it back: a dot decimal in every locale. */
export function formatInputNumber(value: number, fractionDigits = 1): string {
  return String(Number(value.toFixed(fractionDigits)));
}

export const UNIT_IDS = ['mm', 'in', 'pt'] as const;
export type SizeUnit = (typeof UNIT_IDS)[number];

export const PAPER_PRESET_IDS = [
  'a4',
  'letter',
  'legal',
  'a3',
  'a5',
  'tabloid',
  'b5',
  'custom',
] as const;
export type PaperPresetId = (typeof PAPER_PRESET_IDS)[number];

export interface PaperPresetDefinition {
  id: Exclude<PaperPresetId, 'custom'>;
  width: number;
  height: number;
  unit: 'mm' | 'in';
  widthPt: number;
  heightPt: number;
  label: string;
}

export const ORIENTATION_MODES = ['auto', 'portrait', 'landscape'] as const;
export type OrientationMode = (typeof ORIENTATION_MODES)[number];

export const FIT_MODES = ['contain', 'cover', 'stretch', 'center'] as const;
export type FitMode = (typeof FIT_MODES)[number];

export const ALIGNMENT_MODES = ['center', 'top-left'] as const;
export type AlignmentMode = (typeof ALIGNMENT_MODES)[number];

export interface PageSize {
  width: number;
  height: number;
}

export interface ResizeOptions {
  preset: PaperPresetId;
  customWidth: number;
  customHeight: number;
  customUnit: SizeUnit;
  orientation: OrientationMode;
  fitMode: FitMode;
  marginValue: number;
  marginUnit: SizeUnit;
  alignment: AlignmentMode;
  whiteBackground: boolean;
}

export type ResizeErrorCode =
  | 'invalidPageCount'
  | 'invalidPageDimensions'
  | 'invalidPreset'
  | 'invalidUnit'
  | 'invalidOrientation'
  | 'invalidFitMode'
  | 'invalidAlignment'
  | 'invalidCustomSize'
  | 'invalidMargin'
  | 'marginTooLarge';

export interface ResizeError {
  code: ResizeErrorCode;
  min?: number;
  max?: number;
}

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: ResizeError };

export interface PageResizePlan {
  pageIndex: number;
  pageNumber: number;
  sourceWidthPt: number;
  sourceHeightPt: number;
  sourceOrientation: 'portrait' | 'landscape' | 'square';
  targetWidthPt: number;
  targetHeightPt: number;
  targetOrientation: 'portrait' | 'landscape' | 'square';
  areaX: number;
  areaY: number;
  areaWidthPt: number;
  areaHeightPt: number;
  scaleX: number;
  scaleY: number;
  drawWidthPt: number;
  drawHeightPt: number;
  x: number;
  y: number;
  clipped: boolean;
  clippedPageEdge: boolean;
  padded: boolean;
  aspectDistorted: boolean;
  cropHorizontalPt: number;
  cropVerticalPt: number;
  padHorizontalPt: number;
  padVerticalPt: number;
}

export interface DocumentResizePlan {
  options: ResizeOptions;
  baseTargetWidthPt: number;
  baseTargetHeightPt: number;
  marginPt: number;
  totalPages: number;
  clippedCount: number;
  paddedCount: number;
  distortedCount: number;
  pages: PageResizePlan[];
}

export const DEFAULT_OPTIONS: ResizeOptions = {
  preset: 'a4',
  customWidth: 210,
  customHeight: 297,
  customUnit: 'mm',
  orientation: 'auto',
  fitMode: 'contain',
  marginValue: 0,
  marginUnit: 'mm',
  alignment: 'center',
  whiteBackground: true,
};

export function toPoints(value: number, unit: SizeUnit): number {
  switch (unit) {
    case 'pt':
      return value;
    case 'in':
      return value * PT_PER_INCH;
    case 'mm':
      return value * PT_PER_MM;
  }
}

export function fromPoints(pt: number, unit: SizeUnit): number {
  switch (unit) {
    case 'pt':
      return pt;
    case 'in':
      return pt / PT_PER_INCH;
    case 'mm':
      return pt / PT_PER_MM;
  }
}

function makePreset(
  id: Exclude<PaperPresetId, 'custom'>,
  width: number,
  height: number,
  unit: 'mm' | 'in',
  label: string,
): PaperPresetDefinition {
  return {
    id,
    width,
    height,
    unit,
    widthPt: toPoints(width, unit),
    heightPt: toPoints(height, unit),
    label,
  };
}

export const PAPER_PRESETS: Readonly<Record<Exclude<PaperPresetId, 'custom'>, PaperPresetDefinition>> = {
  a4: makePreset('a4', 210, 297, 'mm', 'A4 (210 × 297 mm)'),
  letter: makePreset('letter', 8.5, 11, 'in', 'US Letter (8.5 × 11 in)'),
  legal: makePreset('legal', 8.5, 14, 'in', 'Legal (8.5 × 14 in)'),
  a3: makePreset('a3', 297, 420, 'mm', 'A3 (297 × 420 mm)'),
  a5: makePreset('a5', 148, 210, 'mm', 'A5 (148 × 210 mm)'),
  tabloid: makePreset('tabloid', 11, 17, 'in', 'Tabloid (11 × 17 in)'),
  b5: makePreset('b5', 176, 250, 'mm', 'B5 (176 × 250 mm)'),
};

export const SAMPLE_MULTI_SIZE_PAGES: readonly PageSize[] = [
  { width: 612, height: 792 }, // US Letter portrait
  { width: 841.8897637795277, height: 595.2755905511812 }, // A4 landscape
  { width: 360, height: 504 }, // 5 × 7 in portrait card
  { width: 792, height: 1224 }, // Tabloid portrait
];

export function isLargePdfFile(sizeBytes: number): boolean {
  return Number.isFinite(sizeBytes) && sizeBytes > LARGE_PDF_BYTES;
}

export function isValidPreset(value: string): value is PaperPresetId {
  return (PAPER_PRESET_IDS as readonly string[]).includes(value);
}

export function isValidUnit(value: string): value is SizeUnit {
  return (UNIT_IDS as readonly string[]).includes(value);
}

export function isValidOrientation(value: string): value is OrientationMode {
  return (ORIENTATION_MODES as readonly string[]).includes(value);
}

export function isValidFitMode(value: string): value is FitMode {
  return (FIT_MODES as readonly string[]).includes(value);
}

export function isValidAlignment(value: string): value is AlignmentMode {
  return (ALIGNMENT_MODES as readonly string[]).includes(value);
}

export function classifyOrientation(width: number, height: number): 'portrait' | 'landscape' | 'square' {
  if (Math.abs(width - height) <= EPS) return 'square';
  return width > height ? 'landscape' : 'portrait';
}

function clampToCustomRange(pt: number): number {
  return Math.min(MAX_CUSTOM_PT, Math.max(MIN_CUSTOM_PT, pt));
}

export function resolveBaseTargetSize(options: Pick<
  ResizeOptions,
  'preset' | 'customWidth' | 'customHeight' | 'customUnit'
>): ValidationResult<PageSize> {
  if (!isValidPreset(options.preset)) {
    return { ok: false, error: { code: 'invalidPreset' } };
  }

  if (options.preset !== 'custom') {
    const preset = PAPER_PRESETS[options.preset];
    return {
      ok: true,
      value: { width: preset.widthPt, height: preset.heightPt },
    };
  }

  if (!isValidUnit(options.customUnit)) {
    return { ok: false, error: { code: 'invalidUnit' } };
  }

  if (
    !Number.isFinite(options.customWidth) ||
    !Number.isFinite(options.customHeight) ||
    options.customWidth <= 0 ||
    options.customHeight <= 0
  ) {
    return {
      ok: false,
      error: {
        code: 'invalidCustomSize',
        min: MIN_CUSTOM_PT,
        max: MAX_CUSTOM_PT,
      },
    };
  }

  const widthPt = toPoints(options.customWidth, options.customUnit);
  const heightPt = toPoints(options.customHeight, options.customUnit);

  // Tolerate float noise at the limits: 5080 mm * (72 / 25.4) is 14400.000000000002 (200 in).
  if (
    widthPt < MIN_CUSTOM_PT - EPS ||
    widthPt > MAX_CUSTOM_PT + EPS ||
    heightPt < MIN_CUSTOM_PT - EPS ||
    heightPt > MAX_CUSTOM_PT + EPS
  ) {
    return {
      ok: false,
      error: {
        code: 'invalidCustomSize',
        min: MIN_CUSTOM_PT,
        max: MAX_CUSTOM_PT,
      },
    };
  }

  return {
    ok: true,
    value: {
      width: clampToCustomRange(widthPt),
      height: clampToCustomRange(heightPt),
    },
  };
}

export function applyOrientation(
  baseTarget: PageSize,
  source: PageSize,
  mode: OrientationMode,
): PageSize {
  const shortSide = Math.min(baseTarget.width, baseTarget.height);
  const longSide = Math.max(baseTarget.width, baseTarget.height);

  if (mode === 'portrait') {
    return { width: shortSide, height: longSide };
  }

  if (mode === 'landscape') {
    return { width: longSide, height: shortSide };
  }

  // auto: match source orientation; keep exact base size if source is square
  const sourceOrientation = classifyOrientation(source.width, source.height);
  if (sourceOrientation === 'landscape') {
    return { width: longSide, height: shortSide };
  }
  if (sourceOrientation === 'portrait') {
    return { width: shortSide, height: longSide };
  }
  return { width: baseTarget.width, height: baseTarget.height };
}

export function validateResizeOptions(
  input: Partial<ResizeOptions>,
  pages: readonly PageSize[],
): ValidationResult<{ options: ResizeOptions; baseTarget: PageSize; marginPt: number }> {
  if (!Array.isArray(pages) || pages.length < 1) {
    return { ok: false, error: { code: 'invalidPageCount', min: 1 } };
  }

  for (const page of pages) {
    if (
      !Number.isFinite(page.width) ||
      !Number.isFinite(page.height) ||
      page.width <= 0 ||
      page.height <= 0
    ) {
      return { ok: false, error: { code: 'invalidPageDimensions' } };
    }
  }

  const preset = input.preset ?? DEFAULT_OPTIONS.preset;
  if (!isValidPreset(preset)) {
    return { ok: false, error: { code: 'invalidPreset' } };
  }

  const customUnit = input.customUnit ?? DEFAULT_OPTIONS.customUnit;
  if (!isValidUnit(customUnit)) {
    return { ok: false, error: { code: 'invalidUnit' } };
  }

  const orientation = input.orientation ?? DEFAULT_OPTIONS.orientation;
  if (!isValidOrientation(orientation)) {
    return { ok: false, error: { code: 'invalidOrientation' } };
  }

  const fitMode = input.fitMode ?? DEFAULT_OPTIONS.fitMode;
  if (!isValidFitMode(fitMode)) {
    return { ok: false, error: { code: 'invalidFitMode' } };
  }

  const marginUnit = input.marginUnit ?? DEFAULT_OPTIONS.marginUnit;
  if (!isValidUnit(marginUnit)) {
    return { ok: false, error: { code: 'invalidUnit' } };
  }

  const alignment = input.alignment ?? DEFAULT_OPTIONS.alignment;
  if (!isValidAlignment(alignment)) {
    return { ok: false, error: { code: 'invalidAlignment' } };
  }

  const customWidth = input.customWidth ?? DEFAULT_OPTIONS.customWidth;
  const customHeight = input.customHeight ?? DEFAULT_OPTIONS.customHeight;
  const baseResult = resolveBaseTargetSize({ preset, customWidth, customHeight, customUnit });
  if (!baseResult.ok) {
    return baseResult;
  }

  const marginValue = input.marginValue ?? DEFAULT_OPTIONS.marginValue;
  if (!Number.isFinite(marginValue) || marginValue < 0) {
    return { ok: false, error: { code: 'invalidMargin', min: 0 } };
  }

  const marginPt = toPoints(marginValue, marginUnit);
  const shortSidePt = Math.min(baseResult.value.width, baseResult.value.height);
  const maxAllowedMarginPt = Math.max(0, (shortSidePt - MIN_DRAWABLE_PT) / 2);

  if (marginPt > maxAllowedMarginPt + EPS) {
    return {
      ok: false,
      error: {
        code: 'marginTooLarge',
        min: 0,
        max: Math.floor(fromPoints(maxAllowedMarginPt, marginUnit) * 10) / 10,
      },
    };
  }

  return {
    ok: true,
    value: {
      options: {
        preset,
        customWidth,
        customHeight,
        customUnit,
        orientation,
        fitMode,
        marginValue,
        marginUnit,
        alignment,
        whiteBackground: input.whiteBackground ?? DEFAULT_OPTIONS.whiteBackground,
      },
      baseTarget: baseResult.value,
      marginPt,
    },
  };
}

export function computePagePlacement(params: {
  pageIndex: number;
  source: PageSize;
  target: PageSize;
  marginPt: number;
  fitMode: FitMode;
  alignment: AlignmentMode;
}): PageResizePlan {
  const { pageIndex, source, target, marginPt, fitMode, alignment } = params;
  const areaX = marginPt;
  const areaY = marginPt;
  const areaWidthPt = target.width - 2 * marginPt;
  const areaHeightPt = target.height - 2 * marginPt;

  let scaleX = 1;
  let scaleY = 1;

  if (fitMode === 'contain') {
    const s = Math.min(areaWidthPt / source.width, areaHeightPt / source.height);
    scaleX = s;
    scaleY = s;
  } else if (fitMode === 'cover') {
    const s = Math.max(areaWidthPt / source.width, areaHeightPt / source.height);
    scaleX = s;
    scaleY = s;
  } else if (fitMode === 'stretch') {
    scaleX = areaWidthPt / source.width;
    scaleY = areaHeightPt / source.height;
  } else {
    scaleX = 1;
    scaleY = 1;
  }

  const drawWidthPt = source.width * scaleX;
  const drawHeightPt = source.height * scaleY;

  let x = areaX;
  let y = areaY;

  if (alignment === 'center') {
    x = areaX + (areaWidthPt - drawWidthPt) / 2;
    y = areaY + (areaHeightPt - drawHeightPt) / 2;
  } else {
    // top-left in PDF coordinates (origin bottom-left)
    x = areaX;
    y = areaY + areaHeightPt - drawHeightPt;
  }

  const cropHorizontalPt = Math.max(0, drawWidthPt - areaWidthPt);
  const cropVerticalPt = Math.max(0, drawHeightPt - areaHeightPt);

  // Effective visible drawn size inside the target drawable box for padding diagnostics
  const visibleWidthPt = Math.min(drawWidthPt, areaWidthPt);
  const visibleHeightPt = Math.min(drawHeightPt, areaHeightPt);
  const padHorizontalPt = Math.max(0, target.width - visibleWidthPt);
  const padVerticalPt = Math.max(0, target.height - visibleHeightPt);

  const clipped = cropHorizontalPt > EPS || cropVerticalPt > EPS;
  const clippedPageEdge =
    x < -EPS ||
    y < -EPS ||
    x + drawWidthPt > target.width + EPS ||
    y + drawHeightPt > target.height + EPS;
  const padded = padHorizontalPt > EPS || padVerticalPt > EPS;
  const aspectDistorted = Math.abs(scaleX - scaleY) > 0.001 * Math.max(scaleX, scaleY);

  return {
    pageIndex,
    pageNumber: pageIndex + 1,
    sourceWidthPt: source.width,
    sourceHeightPt: source.height,
    sourceOrientation: classifyOrientation(source.width, source.height),
    targetWidthPt: target.width,
    targetHeightPt: target.height,
    targetOrientation: classifyOrientation(target.width, target.height),
    areaX,
    areaY,
    areaWidthPt,
    areaHeightPt,
    scaleX,
    scaleY,
    drawWidthPt,
    drawHeightPt,
    x,
    y,
    clipped,
    clippedPageEdge,
    padded,
    aspectDistorted,
    cropHorizontalPt,
    cropVerticalPt,
    padHorizontalPt,
    padVerticalPt,
  };
}

export function planPdfResize(
  pages: readonly PageSize[],
  input: Partial<ResizeOptions>,
): ValidationResult<DocumentResizePlan> {
  const validated = validateResizeOptions(input, pages);
  if (!validated.ok) {
    return validated;
  }

  const { options, baseTarget, marginPt } = validated.value;
  let clippedCount = 0;
  let paddedCount = 0;
  let distortedCount = 0;

  const pagePlans: PageResizePlan[] = pages.map((source, pageIndex) => {
    const target = applyOrientation(baseTarget, source, options.orientation);
    const plan = computePagePlacement({
      pageIndex,
      source,
      target,
      marginPt,
      fitMode: options.fitMode,
      alignment: options.alignment,
    });
    if (plan.clipped) clippedCount += 1;
    if (plan.padded) paddedCount += 1;
    if (plan.aspectDistorted) distortedCount += 1;
    return plan;
  });

  return {
    ok: true,
    value: {
      options,
      baseTargetWidthPt: baseTarget.width,
      baseTargetHeightPt: baseTarget.height,
      marginPt,
      totalPages: pagePlans.length,
      clippedCount,
      paddedCount,
      distortedCount,
      pages: pagePlans,
    },
  };
}

export function buildResizedPdfFilename(filename: string, preset: PaperPresetId): string {
  const suffix = preset === 'custom' ? 'resized' : preset;
  const trimmed = filename.trim();
  if (!trimmed) {
    return `document-${suffix}.pdf`;
  }

  const leaf = trimmed.split(/[/\\]/).pop() ?? trimmed;
  if (!leaf) {
    return `document-${suffix}.pdf`;
  }

  const safeBase = leaf.replace(/\.pdf$/i, '').trim() || 'document';

  if (safeBase.toLowerCase().endsWith(`-${suffix}`)) {
    return `${safeBase}.pdf`;
  }
  return `${safeBase}-${suffix}.pdf`;
}

export function formatDimensionsPt(
  widthPt: number,
  heightPt: number,
  unit: SizeUnit,
): { width: number; height: number; unit: SizeUnit } {
  return {
    width: fromPoints(widthPt, unit),
    height: fromPoints(heightPt, unit),
    unit,
  };
}
