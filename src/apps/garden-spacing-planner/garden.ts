import type { CsvLayout } from '../../lib/i18n/format';

export type UnitSystem = 'imperial' | 'metric';
export type PlantingPattern = 'rectangular' | 'triangular';

export type CropId =
  | 'tomatoes'
  | 'peppers'
  | 'lettuce'
  | 'carrots'
  | 'radishes'
  | 'spinach'
  | 'bushBeans'
  | 'basil'
  | 'cucumbers'
  | 'broccoli'
  | 'onions'
  | 'strawberries'
  | 'custom';

export type CropPreset = {
  id: Exclude<CropId, 'custom'>;
  spacingIn: number;
  spacingCm: number;
  sfgPerSqFt: number;
  color: string;
};

export type BedPreset = {
  id: '4x4' | '4x8' | '2x6' | '120x240cm';
  units: UnitSystem;
  width: number;
  length: number;
  depth: number;
};

export type GardenInput = {
  units: UnitSystem;
  width: number;
  length: number;
  depth: number;
  spacing: number;
  crop: CropId;
  pattern: PlantingPattern;
};

export type PlantPoint = {
  xIn: number;
  yIn: number;
  row: number;
  col: number;
};

export type PatternMetrics = {
  pattern: PlantingPattern;
  rows: number;
  cols: number;
  evenRowCols: number;
  oddRowCols: number;
  totalPlants: number;
  plantsPerSqFt: number;
  plantsPerSqM: number;
  orientation: 'horizontal' | 'vertical';
  points: PlantPoint[];
  pointsTruncated: boolean;
};

export type SoilVolume = {
  cuFt: number;
  cuYd: number;
  liters: number;
  usGal: number;
  bags15CuFt: number;
  bags2CuFt: number;
  bags40L: number;
  bags50L: number;
};

export type GardenPlan = {
  units: UnitSystem;
  crop: CropId;
  pattern: PlantingPattern;
  widthIn: number;
  lengthIn: number;
  depthIn: number;
  spacingIn: number;
  areaSqFt: number;
  areaSqM: number;
  active: PatternMetrics;
  rectangular: PatternMetrics;
  triangular: PatternMetrics;
  extraPlantsTriangular: number;
  efficiencyGainPct: number;
  soil: SoilVolume;
};

export type GardenErrorCode =
  | 'invalidBedSize'
  | 'invalidDepth'
  | 'invalidSpacing'
  | 'spacingTooLarge';

export type GardenResult =
  | { ok: true; value: GardenPlan }
  | { ok: false; error: GardenErrorCode };

export const IN_PER_FT = 12;
export const CM_PER_IN = 2.54;
export const M_PER_FT = 0.3048;
export const CM_PER_M = 100;
export const CUFT_PER_CUYD = 27;
export const LITERS_PER_CUFT = 28.316846592;
export const US_GAL_PER_CUFT = 7.4805194805;
export const SQM_PER_SQFT = 0.09290304;

export const BAG_1_5_CUFT = 1.5;
export const BAG_2_CUFT = 2;
export const BAG_40_L = 40;
export const BAG_50_L = 50;

export const MAX_RENDERED_POINTS = 600;

export const LIMITS = {
  minBedFt: 0.5,
  maxBedFt: 100,
  minBedM: 0.15,
  maxBedM: 30,
  minDepthIn: 1,
  maxDepthIn: 60,
  minDepthCm: 2.5,
  maxDepthCm: 150,
  minSpacingIn: 1,
  maxSpacingIn: 72,
  minSpacingCm: 2.5,
  maxSpacingCm: 180,
} as const;

const EPS = 1e-9;

export const CROP_PRESETS: readonly CropPreset[] = [
  { id: 'tomatoes', spacingIn: 24, spacingCm: 60, sfgPerSqFt: 0.25, color: '#dc2626' },
  { id: 'peppers', spacingIn: 18, spacingCm: 45, sfgPerSqFt: 0.44, color: '#ea580c' },
  { id: 'lettuce', spacingIn: 8, spacingCm: 20, sfgPerSqFt: 2.25, color: '#16a34a' },
  { id: 'carrots', spacingIn: 3, spacingCm: 7.5, sfgPerSqFt: 16, color: '#f97316' },
  { id: 'radishes', spacingIn: 2, spacingCm: 5, sfgPerSqFt: 36, color: '#e11d48' },
  { id: 'spinach', spacingIn: 4, spacingCm: 10, sfgPerSqFt: 9, color: '#15803d' },
  { id: 'bushBeans', spacingIn: 4, spacingCm: 10, sfgPerSqFt: 9, color: '#65a30d' },
  { id: 'basil', spacingIn: 8, spacingCm: 20, sfgPerSqFt: 2.25, color: '#0d9488' },
  { id: 'cucumbers', spacingIn: 12, spacingCm: 30, sfgPerSqFt: 1, color: '#059669' },
  { id: 'broccoli', spacingIn: 18, spacingCm: 45, sfgPerSqFt: 0.44, color: '#047857' },
  { id: 'onions', spacingIn: 4, spacingCm: 10, sfgPerSqFt: 9, color: '#9333ea' },
  { id: 'strawberries', spacingIn: 12, spacingCm: 30, sfgPerSqFt: 1, color: '#be123c' },
] as const;

export const BED_PRESETS: readonly BedPreset[] = [
  { id: '4x4', units: 'imperial', width: 4, length: 4, depth: 12 },
  { id: '4x8', units: 'imperial', width: 4, length: 8, depth: 12 },
  { id: '2x6', units: 'imperial', width: 2, length: 6, depth: 12 },
  { id: '120x240cm', units: 'metric', width: 1.2, length: 2.4, depth: 30 },
] as const;

export const DEFAULT_GARDEN_INPUT: GardenInput = {
  units: 'imperial',
  width: 4,
  length: 8,
  depth: 12,
  spacing: 8,
  crop: 'lettuce',
  pattern: 'rectangular',
};

export function getCropPreset(id: CropId): CropPreset | undefined {
  if (id === 'custom') return undefined;
  return CROP_PRESETS.find((c) => c.id === id);
}

export function getCropColor(id: CropId): string {
  return getCropPreset(id)?.color ?? '#0f766e';
}

type FieldKind = 'bed' | 'depth' | 'spacing';

const FIELD_LIMITS: Record<FieldKind, Record<UnitSystem, readonly [number, number]>> = {
  bed: {
    imperial: [LIMITS.minBedFt, LIMITS.maxBedFt],
    metric: [LIMITS.minBedM, LIMITS.maxBedM],
  },
  depth: {
    imperial: [LIMITS.minDepthIn, LIMITS.maxDepthIn],
    metric: [LIMITS.minDepthCm, LIMITS.maxDepthCm],
  },
  spacing: {
    imperial: [LIMITS.minSpacingIn, LIMITS.maxSpacingIn],
    metric: [LIMITS.minSpacingCm, LIMITS.maxSpacingCm],
  },
};

/**
 * Converts a form value to the other unit system. The limits of the two systems are rounded
 * differently (72 in is 182.88 cm, but the metric maximum is 180 cm), so a value that was valid
 * before the switch is kept inside the new limits.
 */
export function convertFieldUnits(raw: string, kind: FieldKind, to: UnitSystem): string {
  const num = raw.trim() === '' ? Number.NaN : Number(raw);
  if (!Number.isFinite(num) || num <= 0) return raw;

  const from: UnitSystem = to === 'metric' ? 'imperial' : 'metric';
  const toMetric = kind === 'bed' ? M_PER_FT : CM_PER_IN;
  // 4 and 2 decimals hold ft to m and in to cm exactly; rounding more loses a row of plants.
  const decimals = kind === 'bed' ? 4 : 2;
  const exact = num * (to === 'metric' ? toMetric : 1 / toMetric);
  const scale = 10 ** decimals;
  // Back to imperial the values are inexact: round the bed up and the spacing down, so a plant that
  // fit before still fits (10 cm is 3.937 in, and 3.94 in would drop a row). The 1 in minimum
  // spacing is the exception: smaller spacings are raised to it.
  const round =
    to === 'metric' || kind === 'depth'
      ? Math.round
      : kind === 'bed'
        ? (v: number) => Math.ceil(v - 1e-6)
        : (v: number) => Math.floor(v + 1e-6);
  const places = to === 'imperial' && kind === 'spacing' ? 10 ** 4 : scale;
  let next = round(exact * places) / places || exact;

  const [fromMin, fromMax] = FIELD_LIMITS[kind][from];
  if (num >= fromMin && num <= fromMax) {
    const [min, max] = FIELD_LIMITS[kind][to];
    next = Math.min(max, Math.max(min, next));
  }
  return String(next);
}

function computeRectangular(
  widthIn: number,
  lengthIn: number,
  spacingIn: number,
  areaSqFt: number,
  areaSqM: number,
): PatternMetrics {
  const rows = Math.floor(widthIn / spacingIn + EPS);
  const cols = Math.floor(lengthIn / spacingIn + EPS);
  const totalPlants = rows * cols;
  const pointsTruncated = totalPlants > MAX_RENDERED_POINTS;
  const points: PlantPoint[] = [];

  if (rows > 0 && cols > 0 && !pointsTruncated) {
    const xOffset = (lengthIn - (cols - 1) * spacingIn) / 2;
    const yOffset = (widthIn - (rows - 1) * spacingIn) / 2;
    for (let r = 0; r < rows; r++) {
      const yIn = yOffset + r * spacingIn;
      for (let c = 0; c < cols; c++) {
        points.push({
          xIn: xOffset + c * spacingIn,
          yIn,
          row: r,
          col: c,
        });
      }
    }
  }

  return {
    pattern: 'rectangular',
    rows,
    cols,
    evenRowCols: cols,
    oddRowCols: cols,
    totalPlants,
    plantsPerSqFt: areaSqFt > 0 ? totalPlants / areaSqFt : 0,
    plantsPerSqM: areaSqM > 0 ? totalPlants / areaSqM : 0,
    orientation: 'horizontal',
    points,
    pointsTruncated,
  };
}

function evaluateTriangularOrientation(
  primarySpanIn: number,
  secondarySpanIn: number,
  spacingIn: number,
) {
  const rowPitch = (spacingIn * Math.sqrt(3)) / 2;
  const edgeClearance = spacingIn * 0.25;

  const usableSecondary = secondarySpanIn - 2 * edgeClearance;
  const usablePrimary = primarySpanIn - 2 * edgeClearance;

  if (usableSecondary < -EPS || usablePrimary < -EPS) {
    return { rows: 0, evenCols: 0, oddCols: 0, totalPlants: 0, rowPitch };
  }

  const rows = Math.floor(Math.max(0, usableSecondary) / rowPitch + EPS) + 1;
  const evenCols = Math.floor(Math.max(0, usablePrimary) / spacingIn + EPS) + 1;
  const oddUsable = usablePrimary - spacingIn / 2;
  const oddCols = oddUsable >= -EPS ? Math.floor(Math.max(0, oddUsable) / spacingIn + EPS) + 1 : 0;

  const evenRows = Math.ceil(rows / 2);
  const oddRows = Math.floor(rows / 2);
  const totalPlants = evenRows * evenCols + oddRows * oddCols;

  return { rows, evenCols, oddCols, totalPlants, rowPitch };
}

function computeTriangular(
  widthIn: number,
  lengthIn: number,
  spacingIn: number,
  areaSqFt: number,
  areaSqM: number,
): PatternMetrics {
  const horiz = evaluateTriangularOrientation(lengthIn, widthIn, spacingIn);
  const vert = evaluateTriangularOrientation(widthIn, lengthIn, spacingIn);
  const orientation: 'horizontal' | 'vertical' =
    vert.totalPlants > horiz.totalPlants ? 'vertical' : 'horizontal';
  const best = orientation === 'horizontal' ? horiz : vert;

  const pointsTruncated = best.totalPlants > MAX_RENDERED_POINTS;
  const points: PlantPoint[] = [];

  if (best.totalPlants > 0 && !pointsTruncated) {
    const primarySpan = orientation === 'horizontal' ? lengthIn : widthIn;
    const secondarySpan = orientation === 'horizontal' ? widthIn : lengthIn;

    const evenSpan = best.evenCols > 0 ? (best.evenCols - 1) * spacingIn : 0;
    const oddSpan = best.oddCols > 0 ? (best.oddCols - 1) * spacingIn + spacingIn / 2 : 0;
    const usedPrimary = best.rows > 1 ? Math.max(evenSpan, oddSpan) : evenSpan;
    const usedSecondary = (best.rows - 1) * best.rowPitch;

    const pOffset = (primarySpan - usedPrimary) / 2;
    const sOffset = (secondarySpan - usedSecondary) / 2;

    for (let r = 0; r < best.rows; r++) {
      const isOdd = r % 2 === 1;
      const count = isOdd ? best.oddCols : best.evenCols;
      const sCoord = sOffset + r * best.rowPitch;
      const rowShift = isOdd ? spacingIn / 2 : 0;
      for (let c = 0; c < count; c++) {
        const pCoord = pOffset + rowShift + c * spacingIn;
        points.push({
          xIn: orientation === 'horizontal' ? pCoord : sCoord,
          yIn: orientation === 'horizontal' ? sCoord : pCoord,
          row: r,
          col: c,
        });
      }
    }
  }

  return {
    pattern: 'triangular',
    rows: best.rows,
    cols: Math.max(best.evenCols, best.oddCols),
    evenRowCols: best.evenCols,
    oddRowCols: best.oddCols,
    totalPlants: best.totalPlants,
    plantsPerSqFt: areaSqFt > 0 ? best.totalPlants / areaSqFt : 0,
    plantsPerSqM: areaSqM > 0 ? best.totalPlants / areaSqM : 0,
    orientation,
    points,
    pointsTruncated,
  };
}

export function calculateGardenPlan(input: GardenInput): GardenResult {
  const { units, width, length, depth, spacing, crop, pattern } = input;

  if (!Number.isFinite(width) || !Number.isFinite(length) || width <= 0 || length <= 0) {
    return { ok: false, error: 'invalidBedSize' };
  }

  const minBed = units === 'imperial' ? LIMITS.minBedFt : LIMITS.minBedM;
  const maxBed = units === 'imperial' ? LIMITS.maxBedFt : LIMITS.maxBedM;
  if (width < minBed || width > maxBed || length < minBed || length > maxBed) {
    return { ok: false, error: 'invalidBedSize' };
  }

  if (!Number.isFinite(depth) || depth <= 0) {
    return { ok: false, error: 'invalidDepth' };
  }
  const minDepth = units === 'imperial' ? LIMITS.minDepthIn : LIMITS.minDepthCm;
  const maxDepth = units === 'imperial' ? LIMITS.maxDepthIn : LIMITS.maxDepthCm;
  if (depth < minDepth || depth > maxDepth) {
    return { ok: false, error: 'invalidDepth' };
  }

  if (!Number.isFinite(spacing) || spacing <= 0) {
    return { ok: false, error: 'invalidSpacing' };
  }
  const minSpacing = units === 'imperial' ? LIMITS.minSpacingIn : LIMITS.minSpacingCm;
  const maxSpacing = units === 'imperial' ? LIMITS.maxSpacingIn : LIMITS.maxSpacingCm;
  if (spacing < minSpacing || spacing > maxSpacing) {
    return { ok: false, error: 'invalidSpacing' };
  }

  const widthIn = units === 'imperial' ? width * IN_PER_FT : (width * CM_PER_M) / CM_PER_IN;
  const lengthIn = units === 'imperial' ? length * IN_PER_FT : (length * CM_PER_M) / CM_PER_IN;
  const depthIn = units === 'imperial' ? depth : depth / CM_PER_IN;
  const spacingIn = units === 'imperial' ? spacing : spacing / CM_PER_IN;

  if (spacingIn > Math.min(widthIn, lengthIn) + EPS) {
    return { ok: false, error: 'spacingTooLarge' };
  }

  const widthFt = widthIn / IN_PER_FT;
  const lengthFt = lengthIn / IN_PER_FT;
  const depthFt = depthIn / IN_PER_FT;
  const areaSqFt = widthFt * lengthFt;
  const areaSqM = areaSqFt * SQM_PER_SQFT;

  const rectangular = computeRectangular(widthIn, lengthIn, spacingIn, areaSqFt, areaSqM);
  const triangularRaw = computeTriangular(widthIn, lengthIn, spacingIn, areaSqFt, areaSqM);

  // Guard: guarantee triangular staggered never reports fewer plants than rectangular
  const triangular =
    triangularRaw.totalPlants >= rectangular.totalPlants
      ? triangularRaw
      : {
          ...rectangular,
          pattern: 'triangular' as const,
        };

  const active = pattern === 'triangular' ? triangular : rectangular;
  const extraPlantsTriangular = Math.max(0, triangular.totalPlants - rectangular.totalPlants);
  const efficiencyGainPct =
    rectangular.totalPlants > 0 ? (extraPlantsTriangular / rectangular.totalPlants) * 100 : 0;

  const cuFt = areaSqFt * depthFt;
  const cuYd = cuFt / CUFT_PER_CUYD;
  const liters = cuFt * LITERS_PER_CUFT;
  const usGal = cuFt * US_GAL_PER_CUFT;

  const soil: SoilVolume = {
    cuFt,
    cuYd,
    liters,
    usGal,
    bags15CuFt: Math.ceil(cuFt / BAG_1_5_CUFT - EPS),
    bags2CuFt: Math.ceil(cuFt / BAG_2_CUFT - EPS),
    bags40L: Math.ceil(liters / BAG_40_L - EPS),
    bags50L: Math.ceil(liters / BAG_50_L - EPS),
  };

  return {
    ok: true,
    value: {
      units,
      crop,
      pattern,
      widthIn,
      lengthIn,
      depthIn,
      spacingIn,
      areaSqFt,
      areaSqM,
      active,
      rectangular,
      triangular,
      extraPlantsTriangular,
      efficiencyGainPct,
      soil,
    },
  };
}

function escapeCsvCell(value: string, delimiter: string): string {
  if (/["\r\n]/.test(value) || value.includes(delimiter)) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

export function buildGardenCsv(
  plan: GardenPlan,
  cropLabel: string,
  patternLabel: string,
  labels: Record<string, string>,
  layout: CsvLayout = { delimiter: ',', decimal: '.' },
): string {
  const fixed = (value: number, digits: number) => value.toFixed(digits).replace('.', layout.decimal);
  const { rows: activeRows, cols, evenRowCols, oddRowCols } = plan.active;
  // Staggered rows can differ in length, so "rows x cols" alone would not match the plant count.
  const grid =
    evenRowCols === oddRowCols || activeRows < 2
      ? `${activeRows} x ${cols}`
      : `${activeRows} x ${evenRowCols}/${oddRowCols}`;
  const widthFt = plan.widthIn / IN_PER_FT;
  const lengthFt = plan.lengthIn / IN_PER_FT;
  const widthM = widthFt * M_PER_FT;
  const lengthM = lengthFt * M_PER_FT;
  const depthCm = plan.depthIn * CM_PER_IN;
  const spacingCm = plan.spacingIn * CM_PER_IN;

  const rows: [string, string][] = [
    [labels.csvField, labels.csvValue],
    [labels.cropLabel, cropLabel],
    [labels.patternLabel, patternLabel],
    [
      labels.csvBedDimensions,
      plan.units === 'imperial'
        ? `${fixed(widthFt, 2)} x ${fixed(lengthFt, 2)} ${labels.unitFt}`
        : `${fixed(widthM, 2)} x ${fixed(lengthM, 2)} ${labels.unitM}`,
    ],
    [
      labels.depthLabel,
      plan.units === 'imperial'
        ? `${fixed(plan.depthIn, 2)} ${labels.unitIn}`
        : `${fixed(depthCm, 1)} ${labels.unitCm}`,
    ],
    [
      labels.spacingLabel,
      plan.units === 'imperial'
        ? `${fixed(plan.spacingIn, 2)} ${labels.unitIn}`
        : `${fixed(spacingCm, 1)} ${labels.unitCm}`,
    ],
    [labels.bedAreaLabel, `${fixed(plan.areaSqFt, 2)} ${labels.unitSqFt} / ${fixed(plan.areaSqM, 2)} ${labels.unitSqM}`],
    [labels.csvActiveRowsCols, grid],
    [labels.plantsFitLabel, String(plan.active.totalPlants)],
    [labels.patternRectangular, String(plan.rectangular.totalPlants)],
    [labels.patternTriangular, String(plan.triangular.totalPlants)],
    [labels.extraPlantsLabel, `+${plan.extraPlantsTriangular} (${fixed(plan.efficiencyGainPct, 1)}%)`],
    [labels.csvSoilCuFt, fixed(plan.soil.cuFt, 2)],
    [labels.csvSoilCuYd, fixed(plan.soil.cuYd, 2)],
    [labels.csvSoilLiters, fixed(plan.soil.liters, 1)],
    [labels.csvSoilUsGal, fixed(plan.soil.usGal, 1)],
    [labels.bag15CuFt, String(plan.soil.bags15CuFt)],
    [labels.bag2CuFt, String(plan.soil.bags2CuFt)],
    [labels.bag40L, String(plan.soil.bags40L)],
    [labels.bag50L, String(plan.soil.bags50L)],
  ];

  return rows
    .map((pair) => pair.map((cell) => escapeCsvCell(cell, layout.delimiter)).join(layout.delimiter))
    .join('\n');
}
