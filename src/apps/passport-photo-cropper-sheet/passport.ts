export const MM_PER_INCH = 25.4;

export const ACCEPTED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const MAX_FILE_BYTES = 20 * 1024 * 1024;
export const MAX_IMAGE_PIXELS = 24_000_000;

export const DPI_OPTIONS = [300, 600] as const;
export type DpiOption = (typeof DPI_OPTIONS)[number];

export const EXPORT_FORMATS = ['jpeg', 'png'] as const;
export type ExportFormat = (typeof EXPORT_FORMATS)[number];

export const CUSTOM_UNITS = ['mm', 'px'] as const;
export type CustomUnit = (typeof CUSTOM_UNITS)[number];

export const MIN_CUSTOM_MM = 15;
export const MAX_CUSTOM_MM = 150;
export const MIN_CUSTOM_PX = 150;
export const MAX_CUSTOM_PX = 3000;

export const MIN_ZOOM = 0.5;
export const MAX_ZOOM = 4;
export const MIN_ROTATION = -15;
export const MAX_ROTATION = 15;
export const MIN_BRIGHTNESS = 50;
export const MAX_BRIGHTNESS = 150;
export const MIN_CONTRAST = 50;
export const MAX_CONTRAST = 150;
export const MIN_GAP_MM = 0;
export const MAX_GAP_MM = 10;
export const MIN_MARGIN_MM = 0;
export const MAX_MARGIN_MM = 15;
export const HEADER_BAND_MM = 5;

export type PresetId =
  | 'us-passport'
  | 'schengen-eu'
  | 'vietnam-passport'
  | 'india-passport'
  | 'canada-passport'
  | 'china-visa'
  | 'japan-visa'
  | 'japan-passport'
  | 'south-korea-visa'
  | 'dv-lottery'
  | 'custom';

export type PresetSpec = {
  id: PresetId;
  labelKey: string;
  backgroundKey: string;
  widthMm: number;
  heightMm: number;
  displayUnit: 'in' | 'mm' | 'px';
  fixedPx?: { width: number; height: number };
  headHeightMinPct: number;
  headHeightMaxPct: number;
  eyeFromBottomMinPct: number;
  eyeFromBottomMaxPct: number;
  topMarginMinPct: number;
  topMarginMaxPct: number;
  backgroundHex: string;
  digitalOnly?: boolean;
};

export const DOCUMENT_PRESETS: readonly PresetSpec[] = [
  {
    id: 'us-passport',
    labelKey: 'presetUsPassport',
    backgroundKey: 'bgWhiteOffWhite',
    widthMm: 50.8,
    heightMm: 50.8,
    displayUnit: 'in',
    headHeightMinPct: 50,
    headHeightMaxPct: 69,
    eyeFromBottomMinPct: 56,
    eyeFromBottomMaxPct: 69,
    topMarginMinPct: 5,
    topMarginMaxPct: 16,
    backgroundHex: '#FFFFFF',
  },
  {
    id: 'schengen-eu',
    labelKey: 'presetSchengenEu',
    backgroundKey: 'bgLightGray',
    widthMm: 35,
    heightMm: 45,
    displayUnit: 'mm',
    headHeightMinPct: 70,
    headHeightMaxPct: 80,
    eyeFromBottomMinPct: 53,
    eyeFromBottomMaxPct: 68,
    topMarginMinPct: 5,
    topMarginMaxPct: 13,
    backgroundHex: '#F1F3F5',
  },
  {
    id: 'vietnam-passport',
    labelKey: 'presetVietnamPassport',
    backgroundKey: 'bgWhitePlain',
    widthMm: 40,
    heightMm: 60,
    displayUnit: 'mm',
    headHeightMinPct: 55,
    headHeightMaxPct: 70,
    eyeFromBottomMinPct: 54,
    eyeFromBottomMaxPct: 68,
    topMarginMinPct: 6,
    topMarginMaxPct: 15,
    backgroundHex: '#FFFFFF',
  },
  {
    id: 'india-passport',
    labelKey: 'presetIndiaPassport',
    backgroundKey: 'bgWhitePlain',
    widthMm: 50.8,
    heightMm: 50.8,
    displayUnit: 'in',
    headHeightMinPct: 50,
    headHeightMaxPct: 69,
    eyeFromBottomMinPct: 56,
    eyeFromBottomMaxPct: 69,
    topMarginMinPct: 5,
    topMarginMaxPct: 16,
    backgroundHex: '#FFFFFF',
  },
  {
    id: 'canada-passport',
    labelKey: 'presetCanadaPassport',
    backgroundKey: 'bgWhiteLight',
    widthMm: 50,
    heightMm: 70,
    displayUnit: 'mm',
    headHeightMinPct: 44,
    headHeightMaxPct: 52,
    eyeFromBottomMinPct: 54,
    eyeFromBottomMaxPct: 66,
    topMarginMinPct: 8,
    topMarginMaxPct: 18,
    backgroundHex: '#FFFFFF',
  },
  {
    id: 'china-visa',
    labelKey: 'presetChinaVisa',
    backgroundKey: 'bgWhitePlain',
    widthMm: 33,
    heightMm: 48,
    displayUnit: 'mm',
    headHeightMinPct: 58,
    headHeightMaxPct: 69,
    eyeFromBottomMinPct: 56,
    eyeFromBottomMaxPct: 68,
    topMarginMinPct: 6,
    topMarginMaxPct: 12,
    backgroundHex: '#FFFFFF',
  },
  {
    id: 'japan-visa',
    labelKey: 'presetJapanVisa',
    backgroundKey: 'bgWhitePlain',
    widthMm: 45,
    heightMm: 45,
    displayUnit: 'mm',
    headHeightMinPct: 65,
    headHeightMaxPct: 78,
    eyeFromBottomMinPct: 52,
    eyeFromBottomMaxPct: 66,
    topMarginMinPct: 4,
    topMarginMaxPct: 12,
    backgroundHex: '#FFFFFF',
  },
  {
    id: 'japan-passport',
    labelKey: 'presetJapanPassport',
    backgroundKey: 'bgWhitePlain',
    widthMm: 35,
    heightMm: 45,
    displayUnit: 'mm',
    headHeightMinPct: 71,
    headHeightMaxPct: 80,
    eyeFromBottomMinPct: 52,
    eyeFromBottomMaxPct: 66,
    topMarginMinPct: 4,
    topMarginMaxPct: 13,
    backgroundHex: '#FFFFFF',
  },
  {
    id: 'south-korea-visa',
    labelKey: 'presetSouthKoreaVisa',
    backgroundKey: 'bgWhitePlain',
    widthMm: 35,
    heightMm: 45,
    displayUnit: 'mm',
    headHeightMinPct: 71,
    headHeightMaxPct: 80,
    eyeFromBottomMinPct: 54,
    eyeFromBottomMaxPct: 67,
    topMarginMinPct: 5,
    topMarginMaxPct: 13,
    backgroundHex: '#FFFFFF',
  },
  {
    id: 'dv-lottery',
    labelKey: 'presetDvLottery',
    backgroundKey: 'bgWhiteOffWhite',
    widthMm: 50.8,
    heightMm: 50.8,
    displayUnit: 'px',
    fixedPx: { width: 600, height: 600 },
    headHeightMinPct: 50,
    headHeightMaxPct: 69,
    eyeFromBottomMinPct: 56,
    eyeFromBottomMaxPct: 69,
    topMarginMinPct: 5,
    topMarginMaxPct: 16,
    backgroundHex: '#FFFFFF',
    digitalOnly: true,
  },
  {
    id: 'custom',
    labelKey: 'presetCustom',
    backgroundKey: 'bgWhitePlain',
    widthMm: 35,
    heightMm: 45,
    displayUnit: 'mm',
    headHeightMinPct: 55,
    headHeightMaxPct: 75,
    eyeFromBottomMinPct: 52,
    eyeFromBottomMaxPct: 68,
    topMarginMinPct: 5,
    topMarginMaxPct: 16,
    backgroundHex: '#FFFFFF',
  },
] as const;

export type SheetId = '4x6' | '5x7' | 'a4' | 'a5';

export type SheetSpec = {
  id: SheetId;
  labelKey: string;
  widthMm: number;
  heightMm: number;
  shortTag: string;
};

export const SHEET_PRESETS: readonly SheetSpec[] = [
  { id: '4x6', labelKey: 'sheet4x6', widthMm: 152.4, heightMm: 101.6, shortTag: '4×6 in' },
  { id: '5x7', labelKey: 'sheet5x7', widthMm: 177.8, heightMm: 127.0, shortTag: '5×7 in' },
  { id: 'a4', labelKey: 'sheetA4', widthMm: 210, heightMm: 297, shortTag: 'A4' },
  { id: 'a5', labelKey: 'sheetA5', widthMm: 148, heightMm: 210, shortTag: 'A5' },
] as const;

export type CropTransform = {
  zoom: number;
  panX: number;
  panY: number;
  rotationDeg: number;
  flipX: boolean;
  brightness: number;
  contrast: number;
};

export const DEFAULT_TRANSFORM: CropTransform = {
  zoom: 1,
  panX: 0,
  panY: 0,
  rotationDeg: 0,
  flipX: false,
  brightness: 100,
  contrast: 100,
};

export type HeadGuide = {
  crownY: number;
  chinY: number;
};

export const DEFAULT_HEAD_GUIDE: HeadGuide = {
  crownY: 0.14,
  chinY: 0.74,
};

export type CustomDimensions = {
  unit: CustomUnit;
  width: number;
  height: number;
};

export const DEFAULT_CUSTOM_DIMENSIONS: CustomDimensions = {
  unit: 'mm',
  width: 35,
  height: 45,
};

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: string };

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function mmToPx(mm: number, dpi: DpiOption): number {
  return Math.round((mm / MM_PER_INCH) * dpi);
}

export function pxToMm(px: number, dpi: DpiOption): number {
  return (px / dpi) * MM_PER_INCH;
}

export function inchesToMm(inches: number): number {
  return inches * MM_PER_INCH;
}

export function getPresetById(id: PresetId): PresetSpec {
  return DOCUMENT_PRESETS.find((p) => p.id === id) ?? DOCUMENT_PRESETS[0];
}

export function getSheetById(id: SheetId): SheetSpec {
  return SHEET_PRESETS.find((s) => s.id === id) ?? SHEET_PRESETS[0];
}

export function validateCustomDimensions(
  custom: CustomDimensions,
  dpi: DpiOption,
): ValidationResult<{ widthMm: number; heightMm: number; widthPx: number; heightPx: number }> {
  const { unit, width, height } = custom;
  if (!Number.isFinite(width) || !Number.isFinite(height)) {
    return { ok: false, error: 'invalid_number' };
  }
  if (unit === 'mm') {
    if (width < MIN_CUSTOM_MM || width > MAX_CUSTOM_MM || height < MIN_CUSTOM_MM || height > MAX_CUSTOM_MM) {
      return { ok: false, error: 'custom_mm_range' };
    }
    return {
      ok: true,
      value: {
        widthMm: width,
        heightMm: height,
        widthPx: mmToPx(width, dpi),
        heightPx: mmToPx(height, dpi),
      },
    };
  }
  if (width < MIN_CUSTOM_PX || width > MAX_CUSTOM_PX || height < MIN_CUSTOM_PX || height > MAX_CUSTOM_PX) {
    return { ok: false, error: 'custom_px_range' };
  }
  const roundedW = Math.round(width);
  const roundedH = Math.round(height);
  return {
    ok: true,
    value: {
      widthMm: Number(pxToMm(roundedW, dpi).toFixed(2)),
      heightMm: Number(pxToMm(roundedH, dpi).toFixed(2)),
      widthPx: roundedW,
      heightPx: roundedH,
    },
  };
}

export type ResolvedPhotoSize = {
  widthMm: number;
  heightMm: number;
  widthPx: number;
  heightPx: number;
  aspectRatio: number;
};

export function resolvePhotoSize(
  preset: PresetSpec,
  dpi: DpiOption,
  custom: CustomDimensions,
): ResolvedPhotoSize {
  if (preset.id === 'custom') {
    const check = validateCustomDimensions(custom, dpi);
    const dims = check.ok
      ? check.value
      : {
          widthMm: 35,
          heightMm: 45,
          widthPx: mmToPx(35, dpi),
          heightPx: mmToPx(45, dpi),
        };
    return {
      ...dims,
      aspectRatio: dims.widthMm / dims.heightMm,
    };
  }
  if (preset.fixedPx) {
    return {
      widthMm: preset.widthMm,
      heightMm: preset.heightMm,
      widthPx: preset.fixedPx.width,
      heightPx: preset.fixedPx.height,
      aspectRatio: preset.fixedPx.width / preset.fixedPx.height,
    };
  }
  const widthPx = mmToPx(preset.widthMm, dpi);
  const heightPx = mmToPx(preset.heightMm, dpi);
  return {
    widthMm: preset.widthMm,
    heightMm: preset.heightMm,
    widthPx,
    heightPx,
    aspectRatio: preset.widthMm / preset.heightMm,
  };
}

export function validateImageFileMeta(
  mimeType: string,
  sizeBytes: number,
): ValidationResult<{ mimeType: string; sizeBytes: number }> {
  const normalized = mimeType.toLowerCase();
  if (!(ACCEPTED_MIME_TYPES as readonly string[]).includes(normalized)) {
    return { ok: false, error: 'invalid_type' };
  }
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0 || sizeBytes > MAX_FILE_BYTES) {
    return { ok: false, error: 'invalid_size' };
  }
  return { ok: true, value: { mimeType: normalized, sizeBytes } };
}

export function validateImageDimensions(
  width: number,
  height: number,
): ValidationResult<{ width: number; height: number }> {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return { ok: false, error: 'invalid_dimensions' };
  }
  if (width * height > MAX_IMAGE_PIXELS) {
    return { ok: false, error: 'too_many_pixels' };
  }
  return { ok: true, value: { width: Math.round(width), height: Math.round(height) } };
}

export type SheetCell = {
  index: number;
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
  xPx: number;
  yPx: number;
  widthPx: number;
  heightPx: number;
};

export type SheetLayout = {
  sheetId: SheetId;
  sheetWidthMm: number;
  sheetHeightMm: number;
  sheetWidthPx: number;
  sheetHeightPx: number;
  photoWidthMm: number;
  photoHeightMm: number;
  cellWidthMm: number;
  cellHeightMm: number;
  rotated: boolean;
  cols: number;
  rows: number;
  count: number;
  gapMm: number;
  marginMm: number;
  headerReservedMm: number;
  usedWidthMm: number;
  usedHeightMm: number;
  offsetXMm: number;
  offsetYMm: number;
  cells: SheetCell[];
  fitsAtLeastOne: boolean;
};

function computeAxisCount(usableMm: number, itemMm: number, gapMm: number): number {
  if (usableMm + 1e-6 < itemMm || itemMm <= 0) return 0;
  return Math.max(0, Math.floor((usableMm + gapMm + 1e-6) / (itemMm + gapMm)));
}

export function computePrintSheetLayout(params: {
  sheet: SheetSpec;
  photoWidthMm: number;
  photoHeightMm: number;
  dpi: DpiOption;
  gapMm: number;
  marginMm: number;
  showHeader: boolean;
}): SheetLayout {
  const { sheet, photoWidthMm, photoHeightMm, dpi, showHeader } = params;
  const gapMm = clamp(params.gapMm, MIN_GAP_MM, MAX_GAP_MM);
  const marginMm = clamp(params.marginMm, MIN_MARGIN_MM, MAX_MARGIN_MM);
  const headerReservedMm = showHeader ? HEADER_BAND_MM : 0;

  const sheetWidthPx = mmToPx(sheet.widthMm, dpi);
  const sheetHeightPx = mmToPx(sheet.heightMm, dpi);

  const usableW = Math.max(0, sheet.widthMm - marginMm * 2);
  const usableH = Math.max(0, sheet.heightMm - marginMm * 2 - headerReservedMm);

  const uprightCols = computeAxisCount(usableW, photoWidthMm, gapMm);
  const uprightRows = computeAxisCount(usableH, photoHeightMm, gapMm);
  const uprightCount = uprightCols * uprightRows;

  const rotCols = computeAxisCount(usableW, photoHeightMm, gapMm);
  const rotRows = computeAxisCount(usableH, photoWidthMm, gapMm);
  const rotCount = rotCols * rotRows;

  const rotated = rotCount > uprightCount;
  const cols = rotated ? rotCols : uprightCols;
  const rows = rotated ? rotRows : uprightRows;
  const count = rotated ? rotCount : uprightCount;
  const cellWidthMm = rotated ? photoHeightMm : photoWidthMm;
  const cellHeightMm = rotated ? photoWidthMm : photoHeightMm;

  const usedWidthMm = cols > 0 ? cols * cellWidthMm + (cols - 1) * gapMm : 0;
  const usedHeightMm = rows > 0 ? rows * cellHeightMm + (rows - 1) * gapMm : 0;

  const offsetXMm = cols > 0 ? marginMm + (usableW - usedWidthMm) / 2 : marginMm;
  const offsetYMm = rows > 0 ? marginMm + headerReservedMm + (usableH - usedHeightMm) / 2 : marginMm + headerReservedMm;

  const cells: SheetCell[] = [];
  const scaleX = sheetWidthPx / sheet.widthMm;
  const scaleY = sheetHeightPx / sheet.heightMm;

  let index = 0;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const xMm = offsetXMm + c * (cellWidthMm + gapMm);
      const yMm = offsetYMm + r * (cellHeightMm + gapMm);
      const xPx = Math.round(xMm * scaleX);
      const yPx = Math.round(yMm * scaleY);
      const rightPx = Math.round((xMm + cellWidthMm) * scaleX);
      const bottomPx = Math.round((yMm + cellHeightMm) * scaleY);
      cells.push({
        index,
        xMm,
        yMm,
        widthMm: cellWidthMm,
        heightMm: cellHeightMm,
        xPx,
        yPx,
        widthPx: Math.max(1, rightPx - xPx),
        heightPx: Math.max(1, bottomPx - yPx),
      });
      index += 1;
    }
  }

  return {
    sheetId: sheet.id,
    sheetWidthMm: sheet.widthMm,
    sheetHeightMm: sheet.heightMm,
    sheetWidthPx,
    sheetHeightPx,
    photoWidthMm,
    photoHeightMm,
    cellWidthMm,
    cellHeightMm,
    rotated,
    cols,
    rows,
    count,
    gapMm,
    marginMm,
    headerReservedMm,
    usedWidthMm,
    usedHeightMm,
    offsetXMm,
    offsetYMm,
    cells,
    fitsAtLeastOne: count > 0,
  };
}

export type DrawTransform = {
  baseScale: number;
  effectiveScale: number;
  drawWidth: number;
  drawHeight: number;
  centerX: number;
  centerY: number;
  offsetX: number;
  offsetY: number;
  rotationRad: number;
  scaleX: number;
  scaleY: number;
  cssFilter: string;
};

export function computeCropDrawParams(params: {
  srcWidth: number;
  srcHeight: number;
  dstWidth: number;
  dstHeight: number;
  transform: CropTransform;
}): DrawTransform {
  const { srcWidth, srcHeight, dstWidth, dstHeight, transform } = params;
  const safeSrcW = Math.max(1, srcWidth);
  const safeSrcH = Math.max(1, srcHeight);
  const safeDstW = Math.max(1, dstWidth);
  const safeDstH = Math.max(1, dstHeight);

  const zoom = clamp(transform.zoom, MIN_ZOOM, MAX_ZOOM);
  const rotationDeg = clamp(transform.rotationDeg, MIN_ROTATION, MAX_ROTATION);
  const brightness = clamp(transform.brightness, MIN_BRIGHTNESS, MAX_BRIGHTNESS);
  const contrast = clamp(transform.contrast, MIN_CONTRAST, MAX_CONTRAST);
  const panX = clamp(transform.panX, -1.5, 1.5);
  const panY = clamp(transform.panY, -1.5, 1.5);

  const baseScale = Math.max(safeDstW / safeSrcW, safeDstH / safeSrcH);
  const effectiveScale = baseScale * zoom;
  const drawWidth = safeSrcW * effectiveScale;
  const drawHeight = safeSrcH * effectiveScale;

  return {
    baseScale,
    effectiveScale,
    drawWidth,
    drawHeight,
    centerX: safeDstW / 2,
    centerY: safeDstH / 2,
    offsetX: panX * safeDstW,
    offsetY: panY * safeDstH,
    rotationRad: (rotationDeg * Math.PI) / 180,
    scaleX: transform.flipX ? -1 : 1,
    scaleY: 1,
    cssFilter: `brightness(${brightness}%) contrast(${contrast}%)`,
  };
}

export function idealHeadGuideForPreset(preset: PresetSpec): HeadGuide {
  const targetHeadPct = (preset.headHeightMinPct + preset.headHeightMaxPct) / 2;
  const targetTopPct = (preset.topMarginMinPct + preset.topMarginMaxPct) / 2;
  const crownY = clamp(targetTopPct / 100, 0.04, 0.35);
  const chinY = clamp(crownY + targetHeadPct / 100, crownY + 0.25, 0.92);
  return {
    crownY: Number(crownY.toFixed(3)),
    chinY: Number(chinY.toFixed(3)),
  };
}

export type ComplianceStatus = 'pass' | 'warn' | 'fail';
export type RangeCheckStatus = 'pass' | 'too_low' | 'too_high';

export type ComplianceReport = {
  headHeightPct: number;
  headHeightMm: number;
  topMarginPct: number;
  eyeLineFromBottomPct: number;
  eyeLineFromTopPct: number;
  headHeightStatus: RangeCheckStatus;
  eyeLineStatus: RangeCheckStatus;
  topMarginStatus: RangeCheckStatus;
  effectiveSourceWidthPx: number;
  effectiveSourceHeightPx: number;
  resolutionOk: boolean;
  rotationOk: boolean;
  overallStatus: ComplianceStatus;
};

export function evaluateCompliance(params: {
  preset: PresetSpec;
  photoHeightMm: number;
  targetWidthPx: number;
  targetHeightPx: number;
  srcWidth: number;
  srcHeight: number;
  zoom: number;
  rotationDeg: number;
  guide: HeadGuide;
}): ComplianceReport {
  const {
    preset,
    photoHeightMm,
    targetWidthPx,
    targetHeightPx,
    srcWidth,
    srcHeight,
    zoom,
    rotationDeg,
    guide,
  } = params;

  const crownY = clamp(Math.min(guide.crownY, guide.chinY - 0.1), 0.01, 0.85);
  const chinY = clamp(Math.max(guide.chinY, crownY + 0.1), 0.12, 0.99);

  const headFraction = chinY - crownY;
  const headHeightPct = Number((headFraction * 100).toFixed(1));
  const headHeightMm = Number((headFraction * photoHeightMm).toFixed(1));
  const topMarginPct = Number((crownY * 100).toFixed(1));

  // Biometric average: eye line sits ~45% below the crown toward the chin
  const eyeFromTopFraction = crownY + headFraction * 0.45;
  const eyeLineFromTopPct = Number((eyeFromTopFraction * 100).toFixed(1));
  const eyeLineFromBottomPct = Number(((1 - eyeFromTopFraction) * 100).toFixed(1));

  const headHeightStatus: RangeCheckStatus =
    headHeightPct < preset.headHeightMinPct
      ? 'too_low'
      : headHeightPct > preset.headHeightMaxPct
        ? 'too_high'
        : 'pass';

  const eyeLineStatus: RangeCheckStatus =
    eyeLineFromBottomPct < preset.eyeFromBottomMinPct
      ? 'too_low'
      : eyeLineFromBottomPct > preset.eyeFromBottomMaxPct
        ? 'too_high'
        : 'pass';

  const topMarginStatus: RangeCheckStatus =
    topMarginPct < preset.topMarginMinPct
      ? 'too_low'
      : topMarginPct > preset.topMarginMaxPct
        ? 'too_high'
        : 'pass';

  const safeZoom = clamp(zoom, MIN_ZOOM, MAX_ZOOM);
  const baseScale = Math.max(targetWidthPx / Math.max(1, srcWidth), targetHeightPx / Math.max(1, srcHeight));
  const effectiveScale = baseScale * safeZoom;
  const effectiveSourceWidthPx = Math.round(targetWidthPx / effectiveScale);
  const effectiveSourceHeightPx = Math.round(targetHeightPx / effectiveScale);

  const resolutionOk =
    effectiveSourceWidthPx >= Math.round(targetWidthPx * 0.85) &&
    effectiveSourceHeightPx >= Math.round(targetHeightPx * 0.85);

  const rotationOk = Math.abs(rotationDeg) <= 5;

  let overallStatus: ComplianceStatus = 'pass';
  if (headHeightStatus !== 'pass') {
    overallStatus = 'fail';
  } else if (eyeLineStatus !== 'pass' || topMarginStatus !== 'pass' || !resolutionOk || !rotationOk) {
    overallStatus = 'warn';
  }

  return {
    headHeightPct,
    headHeightMm,
    topMarginPct,
    eyeLineFromBottomPct,
    eyeLineFromTopPct,
    headHeightStatus,
    eyeLineStatus,
    topMarginStatus,
    effectiveSourceWidthPx,
    effectiveSourceHeightPx,
    resolutionOk,
    rotationOk,
    overallStatus,
  };
}

export function formatByteSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function formatDimensionPair(widthMm: number, heightMm: number, unit: 'in' | 'mm' | 'px', fixedPx?: { width: number; height: number }): string {
  if (unit === 'px' && fixedPx) {
    return `${fixedPx.width} × ${fixedPx.height} px`;
  }
  if (unit === 'in') {
    const wi = Number((widthMm / MM_PER_INCH).toFixed(2));
    const hi = Number((heightMm / MM_PER_INCH).toFixed(2));
    return `${wi} × ${hi} in`;
  }
  return `${Number(widthMm.toFixed(1))} × ${Number(heightMm.toFixed(1))} mm`;
}

export function getCanvasMimeType(format: ExportFormat): 'image/jpeg' | 'image/png' {
  return format === 'png' ? 'image/png' : 'image/jpeg';
}

export function buildSingleFilename(presetId: PresetId, widthPx: number, heightPx: number, format: ExportFormat): string {
  const ext = format === 'png' ? 'png' : 'jpg';
  return `${presetId}-${widthPx}x${heightPx}.${ext}`;
}

export function buildSheetFilename(
  presetId: PresetId,
  sheetId: SheetId,
  count: number,
  dpi: DpiOption,
  format: ExportFormat,
): string {
  const ext = format === 'png' ? 'png' : 'jpg';
  return `${presetId}-sheet-${sheetId}-${count}up-${dpi}dpi.${ext}`;
}

export function formatPct(value: number): string {
  return `${value.toFixed(1)}%`;
}

export function interpolateTemplate(
  template: string,
  vars: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) =>
    key in vars ? String(vars[key]) : '',
  );
}
