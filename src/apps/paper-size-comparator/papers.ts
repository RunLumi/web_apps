export type PaperSeriesId = 'iso-a' | 'iso-b' | 'iso-c' | 'us-ansi' | 'arch' | 'photo';

export type PaperUnit = 'mm' | 'cm' | 'in' | 'pt';

export type Orientation = 'portrait' | 'landscape';

export type AlignmentMode = 'corner' | 'center' | 'sideBySide';

export type PaperSide = 'primary' | 'secondary';

export type DpiOption = 72 | 96 | 150 | 300 | 600;

export type GsmOption = 80 | 90 | 100 | 120 | 160 | 250 | 300;

export type PresetId =
  | 'a4VsLetter'
  | 'a3VsTabloid'
  | 'a5VsHalfLetter'
  | 'a0VsArchE'
  | 'photo4x6Vs5x7';

export type PaperDefinition = {
  id: string;
  label: string;
  series: PaperSeriesId;
  widthMm: number;
  heightMm: number;
};

export type PaperPreset = {
  id: PresetId;
  primaryId: string;
  secondaryId: string;
};

export type CustomDimensionErrorCode =
  | 'empty'
  | 'invalid_number'
  | 'non_positive'
  | 'too_small'
  | 'too_large';

export type CustomDimensionField = 'width' | 'height';

export type ParseResult<T> =
  | { ok: true; value: T }
  | {
      ok: false;
      error: CustomDimensionErrorCode;
      field: CustomDimensionField;
      side: PaperSide;
    };

export type SheetDimensions = {
  id: string;
  label: string;
  series: PaperSeriesId | 'custom';
  orientation: Orientation;
  widthMm: number;
  heightMm: number;
  diagonalMm: number;
  areaMm2: number;
  areaCm2: number;
  areaM2: number;
  areaIn2: number;
  aspectRatio: number;
  longToShortRatio: number;
};

export type PixelDimensions = {
  dpi: number;
  widthPx: number;
  heightPx: number;
  megapixels: number;
};

export type WeightEstimate = {
  gsm: number;
  sheetGrams: number;
  reamGrams: number;
  reamKg: number;
  reamLb: number;
};

export type PaperComparison = {
  primary: SheetDimensions;
  secondary: SheetDimensions;
  primaryPixels: PixelDimensions;
  secondaryPixels: PixelDimensions;
  primaryWeight: WeightEstimate;
  secondaryWeight: WeightEstimate;
  widthDiffMm: number;
  heightDiffMm: number;
  diagonalDiffMm: number;
  areaDiffMm2: number;
  widthRatio: number;
  heightRatio: number;
  areaRatio: number;
  overlapWidthMm: number;
  overlapHeightMm: number;
  overlapAreaMm2: number;
  overlapOfPrimaryRatio: number;
  overlapOfSecondaryRatio: number;
  fitScalePrimaryIntoSecondary: number;
  fitScaleSecondaryIntoPrimary: number;
  sameExactSize: boolean;
};

export type ReferenceRow = {
  paper: PaperDefinition;
  areaCm2: number;
  longToShortRatio: number;
  pixels: PixelDimensions;
  weight: WeightEstimate;
};

export const MM_PER_INCH = 25.4;
export const MM_PER_CM = 10;
export const POINTS_PER_INCH = 72;
export const GRAMS_PER_LB = 453.59237;
export const REAM_SHEETS = 500;

export const MIN_CUSTOM_MM = 1;
export const MAX_CUSTOM_MM = 5000;

export const DEFAULT_PRIMARY_ID = 'a4';
export const DEFAULT_SECONDARY_ID = 'letter';
export const DEFAULT_DPI: DpiOption = 300;
export const DEFAULT_GSM: GsmOption = 80;

export const UNIT_OPTIONS: readonly PaperUnit[] = ['mm', 'cm', 'in', 'pt'];
export const DPI_OPTIONS: readonly DpiOption[] = [72, 96, 150, 300, 600];
export const GSM_OPTIONS: readonly GsmOption[] = [80, 90, 100, 120, 160, 250, 300];
export const SERIES_ORDER: readonly PaperSeriesId[] = [
  'iso-a',
  'iso-b',
  'iso-c',
  'us-ansi',
  'arch',
  'photo',
];

const inToMm = (inches: number): number => Math.round(inches * MM_PER_INCH * 100) / 100;

export const PAPER_CATALOG: readonly PaperDefinition[] = [
  // ISO 216 A-Series
  { id: 'a0', label: 'A0', series: 'iso-a', widthMm: 841, heightMm: 1189 },
  { id: 'a1', label: 'A1', series: 'iso-a', widthMm: 594, heightMm: 841 },
  { id: 'a2', label: 'A2', series: 'iso-a', widthMm: 420, heightMm: 594 },
  { id: 'a3', label: 'A3', series: 'iso-a', widthMm: 297, heightMm: 420 },
  { id: 'a4', label: 'A4', series: 'iso-a', widthMm: 210, heightMm: 297 },
  { id: 'a5', label: 'A5', series: 'iso-a', widthMm: 148, heightMm: 210 },
  { id: 'a6', label: 'A6', series: 'iso-a', widthMm: 105, heightMm: 148 },
  { id: 'a7', label: 'A7', series: 'iso-a', widthMm: 74, heightMm: 105 },
  { id: 'a8', label: 'A8', series: 'iso-a', widthMm: 52, heightMm: 74 },

  // ISO 216 B-Series
  { id: 'b0', label: 'B0', series: 'iso-b', widthMm: 1000, heightMm: 1414 },
  { id: 'b1', label: 'B1', series: 'iso-b', widthMm: 707, heightMm: 1000 },
  { id: 'b2', label: 'B2', series: 'iso-b', widthMm: 500, heightMm: 707 },
  { id: 'b3', label: 'B3', series: 'iso-b', widthMm: 353, heightMm: 500 },
  { id: 'b4', label: 'B4', series: 'iso-b', widthMm: 250, heightMm: 353 },
  { id: 'b5', label: 'B5', series: 'iso-b', widthMm: 176, heightMm: 250 },
  { id: 'b6', label: 'B6', series: 'iso-b', widthMm: 125, heightMm: 176 },
  { id: 'b7', label: 'B7', series: 'iso-b', widthMm: 88, heightMm: 125 },
  { id: 'b8', label: 'B8', series: 'iso-b', widthMm: 62, heightMm: 88 },

  // ISO 269 C-Series (Envelopes)
  { id: 'c3', label: 'C3', series: 'iso-c', widthMm: 324, heightMm: 458 },
  { id: 'c4', label: 'C4', series: 'iso-c', widthMm: 229, heightMm: 324 },
  { id: 'c5', label: 'C5', series: 'iso-c', widthMm: 162, heightMm: 229 },
  { id: 'c6', label: 'C6', series: 'iso-c', widthMm: 114, heightMm: 162 },
  { id: 'dl', label: 'DL', series: 'iso-c', widthMm: 110, heightMm: 220 },

  // US Standard / ANSI
  { id: 'half-letter', label: 'Half Letter', series: 'us-ansi', widthMm: inToMm(5.5), heightMm: inToMm(8.5) },
  { id: 'letter', label: 'Letter (ANSI A)', series: 'us-ansi', widthMm: inToMm(8.5), heightMm: inToMm(11) },
  { id: 'legal', label: 'Legal', series: 'us-ansi', widthMm: inToMm(8.5), heightMm: inToMm(14) },
  { id: 'tabloid', label: 'Tabloid / Ledger (ANSI B)', series: 'us-ansi', widthMm: inToMm(11), heightMm: inToMm(17) },
  { id: 'ansi-c', label: 'ANSI C', series: 'us-ansi', widthMm: inToMm(17), heightMm: inToMm(22) },
  { id: 'ansi-d', label: 'ANSI D', series: 'us-ansi', widthMm: inToMm(22), heightMm: inToMm(34) },
  { id: 'ansi-e', label: 'ANSI E', series: 'us-ansi', widthMm: inToMm(34), heightMm: inToMm(44) },

  // Architectural (Arch A–E)
  { id: 'arch-a', label: 'Arch A', series: 'arch', widthMm: inToMm(9), heightMm: inToMm(12) },
  { id: 'arch-b', label: 'Arch B', series: 'arch', widthMm: inToMm(12), heightMm: inToMm(18) },
  { id: 'arch-c', label: 'Arch C', series: 'arch', widthMm: inToMm(18), heightMm: inToMm(24) },
  { id: 'arch-d', label: 'Arch D', series: 'arch', widthMm: inToMm(24), heightMm: inToMm(36) },
  { id: 'arch-e', label: 'Arch E', series: 'arch', widthMm: inToMm(36), heightMm: inToMm(48) },

  // Common Photo
  { id: 'photo-4x6', label: '4×6 in', series: 'photo', widthMm: inToMm(4), heightMm: inToMm(6) },
  { id: 'photo-5x7', label: '5×7 in', series: 'photo', widthMm: inToMm(5), heightMm: inToMm(7) },
  { id: 'photo-8x10', label: '8×10 in', series: 'photo', widthMm: inToMm(8), heightMm: inToMm(10) },
];

export const PAPER_PRESETS: readonly PaperPreset[] = [
  { id: 'a4VsLetter', primaryId: 'a4', secondaryId: 'letter' },
  { id: 'a3VsTabloid', primaryId: 'a3', secondaryId: 'tabloid' },
  { id: 'a5VsHalfLetter', primaryId: 'a5', secondaryId: 'half-letter' },
  { id: 'a0VsArchE', primaryId: 'a0', secondaryId: 'arch-e' },
  { id: 'photo4x6Vs5x7', primaryId: 'photo-4x6', secondaryId: 'photo-5x7' },
];

export function getPaperById(id: string): PaperDefinition | undefined {
  return PAPER_CATALOG.find((paper) => paper.id === id);
}

export function getPapersBySeries(series: PaperSeriesId | 'all'): PaperDefinition[] {
  if (series === 'all') {
    return [...PAPER_CATALOG];
  }
  return PAPER_CATALOG.filter((paper) => paper.series === series);
}

export function mmToUnit(mm: number, unit: PaperUnit): number {
  switch (unit) {
    case 'mm':
      return mm;
    case 'cm':
      return mm / MM_PER_CM;
    case 'in':
      return mm / MM_PER_INCH;
    case 'pt':
      return (mm / MM_PER_INCH) * POINTS_PER_INCH;
  }
}

export function unitToMm(value: number, unit: PaperUnit): number {
  switch (unit) {
    case 'mm':
      return value;
    case 'cm':
      return value * MM_PER_CM;
    case 'in':
      return value * MM_PER_INCH;
    case 'pt':
      return (value / POINTS_PER_INCH) * MM_PER_INCH;
  }
}

export function unitDecimals(unit: PaperUnit): number {
  switch (unit) {
    case 'mm':
      return 1;
    case 'cm':
      return 2;
    case 'in':
      return 2;
    case 'pt':
      return 1;
  }
}

export function parseCustomDimension(
  raw: string,
  unit: PaperUnit,
  field: CustomDimensionField,
  side: PaperSide,
): ParseResult<number> {
  const trimmed = raw.trim().replace(',', '.');
  if (!trimmed) {
    return { ok: false, error: 'empty', field, side };
  }
  if (!/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(trimmed)) {
    return { ok: false, error: 'invalid_number', field, side };
  }
  const value = Number(trimmed);
  if (!Number.isFinite(value)) {
    return { ok: false, error: 'invalid_number', field, side };
  }
  if (value <= 0) {
    return { ok: false, error: 'non_positive', field, side };
  }
  const mm = unitToMm(value, unit);
  if (mm < MIN_CUSTOM_MM) {
    return { ok: false, error: 'too_small', field, side };
  }
  if (mm > MAX_CUSTOM_MM) {
    return { ok: false, error: 'too_large', field, side };
  }
  return { ok: true, value: mm };
}

export function formatEditableValue(mm: number, unit: PaperUnit): string {
  const converted = mmToUnit(mm, unit);
  const decimals = unit === 'pt' ? 1 : 2;
  const rounded = Number(converted.toFixed(decimals));
  return String(rounded);
}

export function applyOrientation(
  widthMm: number,
  heightMm: number,
  orientation: Orientation,
): { widthMm: number; heightMm: number } {
  const shortSide = Math.min(widthMm, heightMm);
  const longSide = Math.max(widthMm, heightMm);
  if (orientation === 'landscape') {
    return { widthMm: longSide, heightMm: shortSide };
  }
  return { widthMm: shortSide, heightMm: longSide };
}

export function buildSheetDimensions(
  id: string,
  label: string,
  series: PaperSeriesId | 'custom',
  rawWidthMm: number,
  rawHeightMm: number,
  orientation: Orientation,
): SheetDimensions {
  const oriented =
    series === 'custom'
      ? { widthMm: rawWidthMm, heightMm: rawHeightMm }
      : applyOrientation(rawWidthMm, rawHeightMm, orientation);

  const widthMm = oriented.widthMm;
  const heightMm = oriented.heightMm;
  const diagonalMm = Math.hypot(widthMm, heightMm);
  const areaMm2 = widthMm * heightMm;
  const areaCm2 = areaMm2 / 100;
  const areaM2 = areaMm2 / 1_000_000;
  const areaIn2 = areaMm2 / (MM_PER_INCH * MM_PER_INCH);
  const shortSide = Math.min(widthMm, heightMm);
  const longSide = Math.max(widthMm, heightMm);
  const actualOrientation: Orientation = widthMm > heightMm ? 'landscape' : 'portrait';

  return {
    id,
    label,
    series,
    orientation: actualOrientation,
    widthMm,
    heightMm,
    diagonalMm,
    areaMm2,
    areaCm2,
    areaM2,
    areaIn2,
    aspectRatio: heightMm > 0 ? widthMm / heightMm : 0,
    longToShortRatio: shortSide > 0 ? longSide / shortSide : 0,
  };
}

export function calculatePixels(widthMm: number, heightMm: number, dpi: number): PixelDimensions {
  const widthPx = Math.round((widthMm / MM_PER_INCH) * dpi);
  const heightPx = Math.round((heightMm / MM_PER_INCH) * dpi);
  const megapixels = (widthPx * heightPx) / 1_000_000;
  return { dpi, widthPx, heightPx, megapixels };
}

export function calculateWeight(widthMm: number, heightMm: number, gsm: number): WeightEstimate {
  const areaM2 = (widthMm * heightMm) / 1_000_000;
  const sheetGrams = areaM2 * gsm;
  const reamGrams = sheetGrams * REAM_SHEETS;
  const reamKg = reamGrams / 1000;
  const reamLb = reamGrams / GRAMS_PER_LB;
  return { gsm, sheetGrams, reamGrams, reamKg, reamLb };
}

export function compareSheets(
  primary: SheetDimensions,
  secondary: SheetDimensions,
  dpi: number,
  gsm: number,
): PaperComparison {
  const primaryPixels = calculatePixels(primary.widthMm, primary.heightMm, dpi);
  const secondaryPixels = calculatePixels(secondary.widthMm, secondary.heightMm, dpi);
  const primaryWeight = calculateWeight(primary.widthMm, primary.heightMm, gsm);
  const secondaryWeight = calculateWeight(secondary.widthMm, secondary.heightMm, gsm);

  const widthDiffMm = secondary.widthMm - primary.widthMm;
  const heightDiffMm = secondary.heightMm - primary.heightMm;
  const diagonalDiffMm = secondary.diagonalMm - primary.diagonalMm;
  const areaDiffMm2 = secondary.areaMm2 - primary.areaMm2;

  const widthRatio = primary.widthMm > 0 ? secondary.widthMm / primary.widthMm : 0;
  const heightRatio = primary.heightMm > 0 ? secondary.heightMm / primary.heightMm : 0;
  const areaRatio = primary.areaMm2 > 0 ? secondary.areaMm2 / primary.areaMm2 : 0;

  const overlapWidthMm = Math.min(primary.widthMm, secondary.widthMm);
  const overlapHeightMm = Math.min(primary.heightMm, secondary.heightMm);
  const overlapAreaMm2 = overlapWidthMm * overlapHeightMm;
  const overlapOfPrimaryRatio = primary.areaMm2 > 0 ? overlapAreaMm2 / primary.areaMm2 : 0;
  const overlapOfSecondaryRatio = secondary.areaMm2 > 0 ? overlapAreaMm2 / secondary.areaMm2 : 0;

  const fitScalePrimaryIntoSecondary =
    primary.widthMm > 0 && primary.heightMm > 0
      ? Math.min(secondary.widthMm / primary.widthMm, secondary.heightMm / primary.heightMm)
      : 0;
  const fitScaleSecondaryIntoPrimary =
    secondary.widthMm > 0 && secondary.heightMm > 0
      ? Math.min(primary.widthMm / secondary.widthMm, primary.heightMm / secondary.heightMm)
      : 0;

  const sameExactSize = Math.abs(widthDiffMm) < 0.05 && Math.abs(heightDiffMm) < 0.05;

  return {
    primary,
    secondary,
    primaryPixels,
    secondaryPixels,
    primaryWeight,
    secondaryWeight,
    widthDiffMm,
    heightDiffMm,
    diagonalDiffMm,
    areaDiffMm2,
    widthRatio,
    heightRatio,
    areaRatio,
    overlapWidthMm,
    overlapHeightMm,
    overlapAreaMm2,
    overlapOfPrimaryRatio,
    overlapOfSecondaryRatio,
    fitScalePrimaryIntoSecondary,
    fitScaleSecondaryIntoPrimary,
    sameExactSize,
  };
}

export function buildReferenceRows(
  series: PaperSeriesId | 'all',
  dpi: number,
  gsm: number,
): ReferenceRow[] {
  return getPapersBySeries(series).map((paper) => ({
    paper,
    areaCm2: (paper.widthMm * paper.heightMm) / 100,
    longToShortRatio: Math.max(paper.widthMm, paper.heightMm) / Math.min(paper.widthMm, paper.heightMm),
    pixels: calculatePixels(paper.widthMm, paper.heightMm, dpi),
    weight: calculateWeight(paper.widthMm, paper.heightMm, gsm),
  }));
}

function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildReferenceCsv(
  rows: readonly ReferenceRow[],
  headers: readonly string[],
  seriesNames: Record<PaperSeriesId, string>,
  dpi: number,
  gsm: number,
): string {
  const headerLine = headers.map(escapeCsvCell).join(',');
  const lines = rows.map((row) => {
    const { paper, areaCm2, longToShortRatio, pixels, weight } = row;
    const widthIn = mmToUnit(paper.widthMm, 'in').toFixed(2);
    const heightIn = mmToUnit(paper.heightMm, 'in').toFixed(2);
    const widthPt = mmToUnit(paper.widthMm, 'pt').toFixed(1);
    const heightPt = mmToUnit(paper.heightMm, 'pt').toFixed(1);
    const cells = [
      paper.label,
      seriesNames[paper.series],
      paper.widthMm.toFixed(1),
      paper.heightMm.toFixed(1),
      widthIn,
      heightIn,
      widthPt,
      heightPt,
      areaCm2.toFixed(1),
      `1:${longToShortRatio.toFixed(3)}`,
      `${pixels.widthPx} x ${pixels.heightPx} (${dpi} DPI)`,
      `${weight.sheetGrams.toFixed(2)} g (${gsm} GSM)`,
      `${weight.reamKg.toFixed(3)} kg`,
    ];
    return cells.map(escapeCsvCell).join(',');
  });
  return [headerLine, ...lines].join('\r\n');
}
