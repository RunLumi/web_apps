export type UnitSystem = 'in' | 'cm';

export type PanShape =
  | 'round'
  | 'springform'
  | 'square'
  | 'rectangular'
  | 'loaf'
  | 'bundt'
  | 'tart'
  | 'muffin';

export type ScaleMode = 'keep-recipe' | 'match-area' | 'match-volume';

export type FillStatus =
  | 'rim-overflow'
  | 'overflow'
  | 'slightly-high'
  | 'optimal'
  | 'too-thin';

export type GuidanceKey =
  | 'muffin-shorter'
  | 'much-deeper'
  | 'slightly-deeper'
  | 'similar'
  | 'slightly-thinner'
  | 'much-thinner';

export type PanSpec = {
  shape: PanShape;
  /** Diameter for round/springform/bundt/tart/muffin well; ignored for square/rect/loaf. Stored in inches. */
  diameter: number;
  /** Inner hole diameter for bundt/tube pans. Stored in inches. */
  innerDiameter: number;
  /** Length (or side for square) in inches. */
  length: number;
  /** Width in inches (rectangular/loaf). */
  width: number;
  /** Wall depth (or well depth for muffin) in inches. */
  depth: number;
  /** Number of wells per muffin tin. */
  wells: number;
  /** Number of identical pans. */
  quantity: number;
};

export type PanPresetId =
  | 'round-6'
  | 'round-8'
  | 'round-9'
  | 'round-10'
  | 'round-8-x2'
  | 'round-9-x2'
  | 'square-8'
  | 'square-9'
  | 'square-10'
  | 'rect-9x13'
  | 'rect-11x7'
  | 'rect-10x15'
  | 'rect-13x18'
  | 'loaf-85x45'
  | 'loaf-9x5'
  | 'bundt-9'
  | 'bundt-10'
  | 'springform-8'
  | 'springform-9'
  | 'tart-9'
  | 'muffin-6'
  | 'muffin-12'
  | 'muffin-24';

export type PanPreset = {
  id: PanPresetId;
  labelKey: string;
  spec: PanSpec;
};

export type SubstitutionPresetId =
  | 'two-8-to-9x13'
  | '8sq-to-9round'
  | '9x13-to-12muffin'
  | 'two-9-to-bundt10';

export type SubstitutionPreset = {
  id: SubstitutionPresetId;
  labelKey: string;
  source: PanSpec;
  target: PanSpec;
  mode: ScaleMode;
};

export type RecipePresetId = 'vanilla-sponge' | 'fudge-brownie';

export type PanGeometry = {
  singleAreaIn2: number;
  totalAreaIn2: number;
  holeAreaIn2: number;
  singleVolumeIn3: number;
  totalVolumeIn3: number;
  totalVolumeMl: number;
  totalVolumeCups: number;
};

export type BakingGuidance = {
  key: GuidanceKey;
  tempDeltaF: number;
  tempDeltaC: number;
  suggestedTempF: number;
  suggestedTempC: number;
  minTimeMin: number;
  maxTimeMin: number;
  isBundtBonus: boolean;
};

export type PanComparison = {
  source: PanGeometry;
  target: PanGeometry;
  areaRatio: number;
  volumeRatio: number;
  activeFactor: number;
  sourceFillRatio: number;
  sourceBatterDepthIn: number;
  sourceBatterVolumeIn3: number;
  targetBatterVolumeIn3: number;
  targetBatterVolumeMl: number;
  targetBatterVolumeCups: number;
  targetBatterDepthIn: number;
  targetFillRatio: number;
  depthRatio: number;
  fillStatus: FillStatus;
  guidance: BakingGuidance;
};

export type EggAdvice = {
  exact: number;
  wholeDown: number;
  wholeUp: number;
  extraPercent: number;
  extraGrams: number;
  preferRoundUp: boolean;
};

export type ScaledIngredientLine = {
  raw: string;
  scaledText: string;
  originalQtyText: string;
  scaledQtyText: string;
  isHeader: boolean;
  isEgg: boolean;
  eggAdvice: EggAdvice | null;
};

export const CM_PER_INCH = 2.54;
export const ML_PER_CU_IN = 16.387064;
export const ML_PER_US_CUP = 236.5882365;
export const CU_IN_PER_US_CUP = ML_PER_US_CUP / ML_PER_CU_IN; // ~14.4375
export const IN2_PER_CM2 = 1 / (CM_PER_INCH * CM_PER_INCH);
export const CM2_PER_IN2 = CM_PER_INCH * CM_PER_INCH;
export const GRAMS_PER_LARGE_EGG = 50;

export const MIN_DIM_IN = 1;
export const MAX_DIM_IN = 36;
export const MIN_DEPTH_IN = 0.5;
export const MAX_DEPTH_IN = 12;
export const MIN_QTY = 1;
export const MAX_QTY = 12;
export const MIN_WELLS = 1;
export const MAX_WELLS = 48;
export const MIN_FILL_RATIO = 0.15;
export const MAX_FILL_RATIO = 0.95;
export const MIN_TEMP_F = 200;
export const MAX_TEMP_F = 500;
export const MIN_TIME_MIN = 5;
export const MAX_TIME_MIN = 180;
export const MAX_RECIPE_CHARS = 4000;

export const DEFAULT_FILL_RATIO = 0.65;
export const DEFAULT_TEMP_F = 350;
export const DEFAULT_TIME_MIN = 30;

export const DEFAULT_VANILLA_SPONGE_RECIPE = [
  '2 cups all-purpose flour (240 g)',
  '1 1/2 cups granulated sugar (300 g)',
  '3/4 cup unsalted butter, softened (170 g)',
  '3 large eggs',
  '1 cup whole milk (240 ml)',
  '2 tsp baking powder',
  '2 tsp vanilla extract',
  '1/2 tsp fine sea salt',
].join('\n');

export const DEFAULT_FUDGE_BROWNIE_RECIPE = [
  '1/2 cup unsalted butter (115 g)',
  '1 cup granulated sugar (200 g)',
  '2 large eggs',
  '1 tsp vanilla extract',
  '1/2 cup unsweetened cocoa powder (45 g)',
  '1/2 cup all-purpose flour (60 g)',
  '1/4 tsp baking powder',
  '1/4 tsp fine salt',
  '3/4 cup chocolate chips (130 g)',
].join('\n');

export const PAN_SHAPES: readonly PanShape[] = [
  'round',
  'square',
  'rectangular',
  'loaf',
  'bundt',
  'springform',
  'tart',
  'muffin',
] as const;

function makeSpec(partial: Partial<PanSpec> & { shape: PanShape }): PanSpec {
  return {
    diameter: 8,
    innerDiameter: 3.5,
    length: 9,
    width: 5,
    depth: 2,
    wells: 12,
    quantity: 1,
    ...partial,
  };
}

export const PAN_PRESETS: readonly PanPreset[] = [
  { id: 'round-6', labelKey: 'presetRound6', spec: makeSpec({ shape: 'round', diameter: 6, depth: 2 }) },
  { id: 'round-8', labelKey: 'presetRound8', spec: makeSpec({ shape: 'round', diameter: 8, depth: 2 }) },
  { id: 'round-9', labelKey: 'presetRound9', spec: makeSpec({ shape: 'round', diameter: 9, depth: 2 }) },
  { id: 'round-10', labelKey: 'presetRound10', spec: makeSpec({ shape: 'round', diameter: 10, depth: 2 }) },
  { id: 'round-8-x2', labelKey: 'presetRound8x2', spec: makeSpec({ shape: 'round', diameter: 8, depth: 2, quantity: 2 }) },
  { id: 'round-9-x2', labelKey: 'presetRound9x2', spec: makeSpec({ shape: 'round', diameter: 9, depth: 2, quantity: 2 }) },
  { id: 'square-8', labelKey: 'presetSquare8', spec: makeSpec({ shape: 'square', length: 8, width: 8, depth: 2 }) },
  { id: 'square-9', labelKey: 'presetSquare9', spec: makeSpec({ shape: 'square', length: 9, width: 9, depth: 2 }) },
  { id: 'square-10', labelKey: 'presetSquare10', spec: makeSpec({ shape: 'square', length: 10, width: 10, depth: 2 }) },
  { id: 'rect-9x13', labelKey: 'presetRect9x13', spec: makeSpec({ shape: 'rectangular', length: 13, width: 9, depth: 2 }) },
  { id: 'rect-11x7', labelKey: 'presetRect11x7', spec: makeSpec({ shape: 'rectangular', length: 11, width: 7, depth: 2 }) },
  { id: 'rect-10x15', labelKey: 'presetRect10x15', spec: makeSpec({ shape: 'rectangular', length: 15, width: 10, depth: 1 }) },
  { id: 'rect-13x18', labelKey: 'presetRect13x18', spec: makeSpec({ shape: 'rectangular', length: 18, width: 13, depth: 1 }) },
  { id: 'loaf-85x45', labelKey: 'presetLoaf85x45', spec: makeSpec({ shape: 'loaf', length: 8.5, width: 4.5, depth: 2.75 }) },
  { id: 'loaf-9x5', labelKey: 'presetLoaf9x5', spec: makeSpec({ shape: 'loaf', length: 9, width: 5, depth: 3 }) },
  { id: 'bundt-9', labelKey: 'presetBundt9', spec: makeSpec({ shape: 'bundt', diameter: 9, innerDiameter: 3, depth: 3.5 }) },
  { id: 'bundt-10', labelKey: 'presetBundt10', spec: makeSpec({ shape: 'bundt', diameter: 10, innerDiameter: 3.5, depth: 4 }) },
  { id: 'springform-8', labelKey: 'presetSpringform8', spec: makeSpec({ shape: 'springform', diameter: 8, depth: 2.75 }) },
  { id: 'springform-9', labelKey: 'presetSpringform9', spec: makeSpec({ shape: 'springform', diameter: 9, depth: 2.75 }) },
  { id: 'tart-9', labelKey: 'presetTart9', spec: makeSpec({ shape: 'tart', diameter: 9, depth: 1.1 }) },
  { id: 'muffin-6', labelKey: 'presetMuffin6', spec: makeSpec({ shape: 'muffin', diameter: 3.5, depth: 1.75, wells: 6 }) },
  { id: 'muffin-12', labelKey: 'presetMuffin12', spec: makeSpec({ shape: 'muffin', diameter: 2.5, depth: 1.4, wells: 12 }) },
  { id: 'muffin-24', labelKey: 'presetMuffin24', spec: makeSpec({ shape: 'muffin', diameter: 1.65, depth: 1.0, wells: 24 }) },
] as const;

export const SUBSTITUTION_PRESETS: readonly SubstitutionPreset[] = [
  {
    id: 'two-8-to-9x13',
    labelKey: 'subTwo8To9x13',
    source: makeSpec({ shape: 'round', diameter: 8, depth: 2, quantity: 2 }),
    target: makeSpec({ shape: 'rectangular', length: 13, width: 9, depth: 2 }),
    mode: 'keep-recipe',
  },
  {
    id: '8sq-to-9round',
    labelKey: 'sub8SqTo9Round',
    source: makeSpec({ shape: 'square', length: 8, width: 8, depth: 2 }),
    target: makeSpec({ shape: 'round', diameter: 9, depth: 2 }),
    mode: 'keep-recipe',
  },
  {
    id: '9x13-to-12muffin',
    labelKey: 'sub9x13To12Muffin',
    source: makeSpec({ shape: 'rectangular', length: 13, width: 9, depth: 2 }),
    target: makeSpec({ shape: 'muffin', diameter: 2.5, depth: 1.4, wells: 12 }),
    mode: 'match-volume',
  },
  {
    id: 'two-9-to-bundt10',
    labelKey: 'subTwo9ToBundt10',
    source: makeSpec({ shape: 'round', diameter: 9, depth: 2, quantity: 2 }),
    target: makeSpec({ shape: 'bundt', diameter: 10, innerDiameter: 3.5, depth: 4 }),
    mode: 'keep-recipe',
  },
] as const;

export function findPreset(id: PanPresetId): PanPreset {
  return PAN_PRESETS.find((p) => p.id === id) ?? PAN_PRESETS[1];
}

export function matchPresetId(spec: PanSpec): PanPresetId | '' {
  const eps = 0.05;
  for (const preset of PAN_PRESETS) {
    const p = preset.spec;
    if (p.shape !== spec.shape || p.quantity !== spec.quantity) continue;
    if (Math.abs(p.depth - spec.depth) > eps) continue;
    switch (spec.shape) {
      case 'round':
      case 'springform':
      case 'tart':
        if (Math.abs(p.diameter - spec.diameter) <= eps) return preset.id;
        break;
      case 'square':
        if (Math.abs(p.length - spec.length) <= eps) return preset.id;
        break;
      case 'rectangular':
      case 'loaf':
        if (Math.abs(p.length - spec.length) <= eps && Math.abs(p.width - spec.width) <= eps) {
          return preset.id;
        }
        break;
      case 'bundt':
        if (
          Math.abs(p.diameter - spec.diameter) <= eps &&
          Math.abs(p.innerDiameter - spec.innerDiameter) <= eps
        ) {
          return preset.id;
        }
        break;
      case 'muffin':
        if (Math.abs(p.diameter - spec.diameter) <= eps && p.wells === spec.wells) {
          return preset.id;
        }
        break;
    }
  }
  return '';
}

export function inToCm(inches: number): number {
  return inches * CM_PER_INCH;
}

export function cmToIn(cm: number): number {
  return cm / CM_PER_INCH;
}

export function fToC(f: number): number {
  return ((f - 32) * 5) / 9;
}

export function cToF(c: number): number {
  return (c * 9) / 5 + 32;
}

export function roundTempC(c: number): number {
  return Math.round(c / 5) * 5;
}

export function roundTempF(f: number): number {
  return Math.round(f / 5) * 5;
}

export function displayLengthFromIn(inches: number, unit: UnitSystem): string {
  const val = unit === 'cm' ? inToCm(inches) : inches;
  const rounded = unit === 'cm' ? Math.round(val * 10) / 10 : Math.round(val * 100) / 100;
  return String(rounded);
}

export type PanValidationError =
  | 'invalid-diameter'
  | 'invalid-inner-diameter'
  | 'invalid-length'
  | 'invalid-width'
  | 'invalid-depth'
  | 'invalid-wells'
  | 'invalid-quantity';

export function validatePan(spec: PanSpec): PanValidationError | null {
  if (!Number.isInteger(spec.quantity) || spec.quantity < MIN_QTY || spec.quantity > MAX_QTY) {
    return 'invalid-quantity';
  }
  if (!Number.isFinite(spec.depth) || spec.depth < MIN_DEPTH_IN || spec.depth > MAX_DEPTH_IN) {
    return 'invalid-depth';
  }

  switch (spec.shape) {
    case 'round':
    case 'springform':
    case 'tart':
      if (!Number.isFinite(spec.diameter) || spec.diameter < MIN_DIM_IN || spec.diameter > MAX_DIM_IN) {
        return 'invalid-diameter';
      }
      break;
    case 'bundt':
      if (!Number.isFinite(spec.diameter) || spec.diameter < MIN_DIM_IN || spec.diameter > MAX_DIM_IN) {
        return 'invalid-diameter';
      }
      if (
        !Number.isFinite(spec.innerDiameter) ||
        spec.innerDiameter < 0.5 ||
        spec.innerDiameter >= spec.diameter - 0.5
      ) {
        return 'invalid-inner-diameter';
      }
      break;
    case 'square':
      if (!Number.isFinite(spec.length) || spec.length < MIN_DIM_IN || spec.length > MAX_DIM_IN) {
        return 'invalid-length';
      }
      break;
    case 'rectangular':
    case 'loaf':
      if (!Number.isFinite(spec.length) || spec.length < MIN_DIM_IN || spec.length > MAX_DIM_IN) {
        return 'invalid-length';
      }
      if (!Number.isFinite(spec.width) || spec.width < MIN_DIM_IN || spec.width > MAX_DIM_IN) {
        return 'invalid-width';
      }
      break;
    case 'muffin':
      if (!Number.isFinite(spec.diameter) || spec.diameter < 0.75 || spec.diameter > 6) {
        return 'invalid-diameter';
      }
      if (!Number.isInteger(spec.wells) || spec.wells < MIN_WELLS || spec.wells > MAX_WELLS) {
        return 'invalid-wells';
      }
      break;
  }

  return null;
}

export function computePanGeometry(spec: PanSpec): PanGeometry {
  let singleAreaIn2 = 0;
  let holeAreaIn2 = 0;

  switch (spec.shape) {
    case 'round':
    case 'springform':
    case 'tart': {
      const r = spec.diameter / 2;
      singleAreaIn2 = Math.PI * r * r;
      break;
    }
    case 'bundt': {
      const rOuter = spec.diameter / 2;
      const rInner = spec.innerDiameter / 2;
      holeAreaIn2 = Math.PI * rInner * rInner;
      singleAreaIn2 = Math.max(0, Math.PI * rOuter * rOuter - holeAreaIn2);
      break;
    }
    case 'square': {
      singleAreaIn2 = spec.length * spec.length;
      break;
    }
    case 'rectangular':
    case 'loaf': {
      singleAreaIn2 = spec.length * spec.width;
      break;
    }
    case 'muffin': {
      const rWell = spec.diameter / 2;
      singleAreaIn2 = Math.PI * rWell * rWell * spec.wells;
      break;
    }
  }

  const singleVolumeIn3 = singleAreaIn2 * spec.depth;
  const totalAreaIn2 = singleAreaIn2 * spec.quantity;
  const totalVolumeIn3 = singleVolumeIn3 * spec.quantity;
  const totalVolumeMl = totalVolumeIn3 * ML_PER_CU_IN;
  const totalVolumeCups = totalVolumeMl / ML_PER_US_CUP;

  return {
    singleAreaIn2,
    totalAreaIn2,
    holeAreaIn2,
    singleVolumeIn3,
    totalVolumeIn3,
    totalVolumeMl,
    totalVolumeCups,
  };
}

export function classifyFillStatus(fillRatio: number): FillStatus {
  if (fillRatio > 1.0 + 1e-6) return 'rim-overflow';
  if (fillRatio > 0.75 + 1e-6) return 'overflow';
  if (fillRatio > 2 / 3 + 1e-6) return 'slightly-high';
  if (fillRatio >= 0.5 - 1e-6) return 'optimal';
  return 'too-thin';
}

export function computeBakingGuidance(
  source: PanSpec,
  target: PanSpec,
  depthRatio: number,
  baseTempF: number,
  baseTimeMin: number,
): BakingGuidance {
  const safeBaseTempF = Math.min(MAX_TEMP_F, Math.max(MIN_TEMP_F, baseTempF));
  const safeBaseTime = Math.min(MAX_TIME_MIN, Math.max(MIN_TIME_MIN, baseTimeMin));
  const isBundtBonus = target.shape === 'bundt' && source.shape !== 'bundt';

  let key: GuidanceKey = 'similar';
  let tempDeltaF = 0;
  let tempDeltaC = 0;
  let minTime = safeBaseTime - 3;
  let maxTime = safeBaseTime + 3;

  if (target.shape === 'muffin' && source.shape !== 'muffin') {
    key = 'muffin-shorter';
    tempDeltaF = 0;
    tempDeltaC = 0;
    minTime = Math.round(safeBaseTime * 0.45);
    maxTime = Math.round(safeBaseTime * 0.62);
  } else if (depthRatio >= 1.25) {
    key = 'much-deeper';
    tempDeltaF = -25;
    tempDeltaC = -15;
    const est = safeBaseTime * Math.min(1.85, Math.pow(depthRatio, 0.7));
    minTime = Math.max(safeBaseTime + 10, Math.round(est - 4));
    maxTime = Math.max(minTime + 5, Math.round(est + 4));
  } else if (depthRatio >= 1.1) {
    key = 'slightly-deeper';
    tempDeltaF = isBundtBonus ? -15 : 0;
    tempDeltaC = isBundtBonus ? -10 : 0;
    minTime = Math.round(safeBaseTime + 5);
    maxTime = Math.round(safeBaseTime + 10);
  } else if (depthRatio <= 0.75) {
    key = 'much-thinner';
    tempDeltaF = 0;
    tempDeltaC = 0;
    const est = safeBaseTime * Math.max(0.45, Math.pow(depthRatio, 0.75));
    minTime = Math.round(est - 3);
    maxTime = Math.round(est + 2);
  } else if (depthRatio <= 0.9) {
    key = 'slightly-thinner';
    tempDeltaF = 0;
    tempDeltaC = 0;
    minTime = Math.round(safeBaseTime - 8);
    maxTime = Math.round(safeBaseTime - 4);
  } else {
    key = 'similar';
    tempDeltaF = isBundtBonus ? -10 : 0;
    tempDeltaC = isBundtBonus ? -5 : 0;
    minTime = Math.round(safeBaseTime - 3);
    maxTime = Math.round(safeBaseTime + 3);
  }

  minTime = Math.max(5, minTime);
  maxTime = Math.max(minTime + 2, maxTime);

  const suggestedTempF = Math.min(MAX_TEMP_F, Math.max(MIN_TEMP_F, safeBaseTempF + tempDeltaF));
  const suggestedTempC = roundTempC(fToC(suggestedTempF));

  return {
    key,
    tempDeltaF,
    tempDeltaC,
    suggestedTempF,
    suggestedTempC,
    minTimeMin: minTime,
    maxTimeMin: maxTime,
    isBundtBonus,
  };
}

export function comparePans(
  source: PanSpec,
  target: PanSpec,
  options: {
    mode?: ScaleMode;
    sourceFillRatio?: number;
    baseTempF?: number;
    baseTimeMin?: number;
  } = {},
): PanComparison | null {
  if (validatePan(source) || validatePan(target)) return null;

  const mode = options.mode ?? 'keep-recipe';
  const sourceFillRatio = Math.min(
    MAX_FILL_RATIO,
    Math.max(MIN_FILL_RATIO, options.sourceFillRatio ?? DEFAULT_FILL_RATIO),
  );
  const baseTempF = options.baseTempF ?? DEFAULT_TEMP_F;
  const baseTimeMin = options.baseTimeMin ?? DEFAULT_TIME_MIN;

  const sourceGeo = computePanGeometry(source);
  const targetGeo = computePanGeometry(target);

  const areaRatio = targetGeo.totalAreaIn2 / sourceGeo.totalAreaIn2;
  const volumeRatio = targetGeo.totalVolumeIn3 / sourceGeo.totalVolumeIn3;

  const activeFactor =
    mode === 'match-area' ? areaRatio : mode === 'match-volume' ? volumeRatio : 1;

  const sourceBatterDepthIn = source.depth * sourceFillRatio;
  const sourceBatterVolumeIn3 = sourceGeo.totalVolumeIn3 * sourceFillRatio;
  const targetBatterVolumeIn3 = sourceBatterVolumeIn3 * activeFactor;
  const targetBatterVolumeMl = targetBatterVolumeIn3 * ML_PER_CU_IN;
  const targetBatterVolumeCups = targetBatterVolumeMl / ML_PER_US_CUP;
  const targetBatterDepthIn = targetBatterVolumeIn3 / targetGeo.totalAreaIn2;
  const targetFillRatio = targetBatterDepthIn / target.depth;
  const depthRatio = targetBatterDepthIn / sourceBatterDepthIn;

  return {
    source: sourceGeo,
    target: targetGeo,
    areaRatio,
    volumeRatio,
    activeFactor,
    sourceFillRatio,
    sourceBatterDepthIn,
    sourceBatterVolumeIn3,
    targetBatterVolumeIn3,
    targetBatterVolumeMl,
    targetBatterVolumeCups,
    targetBatterDepthIn,
    targetFillRatio,
    depthRatio,
    fillStatus: classifyFillStatus(targetFillRatio),
    guidance: computeBakingGuidance(source, target, depthRatio, baseTempF, baseTimeMin),
  };
}

// --- Kitchen Fraction Formatting & Live Ingredient Scaling ---

const UNICODE_FRACTIONS: Record<string, string> = {
  '½': '1/2',
  '⅓': '1/3',
  '⅔': '2/3',
  '¼': '1/4',
  '¾': '3/4',
  '⅛': '1/8',
  '⅜': '3/8',
  '⅝': '5/8',
  '⅞': '7/8',
  '⅕': '1/5',
  '⅖': '2/5',
  '⅗': '3/5',
  '⅘': '4/5',
  '⅙': '1/6',
  '⅚': '5/6',
};

const KITCHEN_FRACTIONS: readonly { value: number; text: string }[] = [
  { value: 0, text: '' },
  { value: 1 / 8, text: '1/8' },
  { value: 1 / 4, text: '1/4' },
  { value: 1 / 3, text: '1/3' },
  { value: 3 / 8, text: '3/8' },
  { value: 1 / 2, text: '1/2' },
  { value: 5 / 8, text: '5/8' },
  { value: 2 / 3, text: '2/3' },
  { value: 3 / 4, text: '3/4' },
  { value: 7 / 8, text: '7/8' },
  { value: 1, text: '1' },
];

export function normalizeUnicodeFractions(text: string): string {
  let out = text;
  for (const [glyph, ascii] of Object.entries(UNICODE_FRACTIONS)) {
    // Handle adjacent whole number like "1½" -> "1 1/2"
    out = out.replace(new RegExp(`(\\d)${glyph}`, 'g'), `$1 ${ascii}`);
    out = out.replaceAll(glyph, ascii);
  }
  return out;
}

export function parseQuantityToken(token: string): number | null {
  const clean = normalizeUnicodeFractions(token.trim());
  if (!clean) return null;

  // Mixed number: "1 1/2"
  const mixed = clean.match(/^(\d+)\s+(\d+)\s*\/\s*(\d+)$/);
  if (mixed) {
    const whole = Number(mixed[1]);
    const num = Number(mixed[2]);
    const den = Number(mixed[3]);
    if (den === 0) return null;
    return whole + num / den;
  }

  // Simple fraction: "3/4"
  const frac = clean.match(/^(\d+)\s*\/\s*(\d+)$/);
  if (frac) {
    const num = Number(frac[1]);
    const den = Number(frac[2]);
    if (den === 0) return null;
    return num / den;
  }

  // Decimal or integer
  const dec = Number(clean);
  return Number.isFinite(dec) && dec >= 0 ? dec : null;
}

export function formatKitchenFraction(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0';
  if (value < 0.09) {
    return String(Math.round(value * 100) / 100);
  }

  let whole = Math.floor(value);
  const frac = value - whole;

  let best = KITCHEN_FRACTIONS[0];
  let bestDist = Infinity;
  for (const candidate of KITCHEN_FRACTIONS) {
    const dist = Math.abs(frac - candidate.value);
    if (dist < bestDist) {
      bestDist = dist;
      best = candidate;
    }
  }

  if (best.value === 1) {
    whole += 1;
    return String(whole);
  }
  if (best.value === 0) {
    return String(Math.max(0, whole));
  }
  return whole > 0 ? `${whole} ${best.text}` : best.text;
}

export function formatMetricNumber(value: number, unit: string): string {
  const lower = unit.toLowerCase();
  if (lower === 'kg' || lower === 'l' || lower === 'lb' || lower === 'lbs') {
    return String(Math.round(value * 100) / 100);
  }
  if (lower === 'oz') {
    return String(Math.round(value * 10) / 10);
  }
  if (value >= 10) return String(Math.round(value));
  return String(Math.round(value * 10) / 10);
}

const METRIC_UNIT_RE = /^(g|gram|grams|kg|ml|l|oz|lb|lbs)\b/i;
const LEADING_QTY_RE = /^(\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?)\s*(.*)$/;
const PAREN_QTY_RE = /\((\d+(?:\.\d+)?)\s*(g|gram|grams|kg|ml|l|oz|lb|lbs)\)/gi;
const EGG_RE = /\b(eggs?|trứng)\b/i;

export function buildEggAdvice(exactEggs: number): EggAdvice | null {
  if (!Number.isFinite(exactEggs) || exactEggs <= 0) return null;
  const wholeDown = Math.floor(exactEggs);
  const frac = exactEggs - wholeDown;
  if (frac < 0.08 || frac > 0.92) return null;
  const wholeUp = Math.ceil(exactEggs);
  const extraPercent = Math.round(frac * 100);
  const extraGrams = Math.round((frac * GRAMS_PER_LARGE_EGG) / 5) * 5;
  return {
    exact: exactEggs,
    wholeDown,
    wholeUp,
    extraPercent,
    extraGrams: Math.max(5, extraGrams),
    preferRoundUp: frac >= 0.65,
  };
}

export function scaleIngredients(
  recipeText: string,
  factor: number,
): { lines: ScaledIngredientLine[]; eggAdvices: EggAdvice[]; outputText: string } {
  const safeText = recipeText.slice(0, MAX_RECIPE_CHARS);
  if (!safeText.trim() || !Number.isFinite(factor) || factor <= 0) {
    return { lines: [], eggAdvices: [], outputText: '' };
  }

  const rawLines = safeText.split(/\r?\n/);
  const lines: ScaledIngredientLine[] = [];
  const eggAdvices: EggAdvice[] = [];

  for (const rawLine of rawLines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    // Section header like "Frosting:"
    if (trimmed.endsWith(':') && !/^\d/.test(trimmed)) {
      lines.push({
        raw: trimmed,
        scaledText: trimmed,
        originalQtyText: '',
        scaledQtyText: '',
        isHeader: true,
        isEgg: false,
        eggAdvice: null,
      });
      continue;
    }

    const normalized = normalizeUnicodeFractions(trimmed);
    const match = normalized.match(LEADING_QTY_RE);
    if (!match) {
      lines.push({
        raw: trimmed,
        scaledText: trimmed,
        originalQtyText: '',
        scaledQtyText: '',
        isHeader: false,
        isEgg: false,
        eggAdvice: null,
      });
      continue;
    }

    const qtyToken = match[1];
    let rest = match[2];
    const parsedQty = parseQuantityToken(qtyToken);

    if (parsedQty === null) {
      lines.push({
        raw: trimmed,
        scaledText: trimmed,
        originalQtyText: '',
        scaledQtyText: '',
        isHeader: false,
        isEgg: false,
        eggAdvice: null,
      });
      continue;
    }

    const scaledQty = parsedQty * factor;
    const isMetricLeading = METRIC_UNIT_RE.test(rest.trim());
    const leadingUnitMatch = rest.trim().match(METRIC_UNIT_RE);
    const scaledQtyText =
      isMetricLeading && leadingUnitMatch
        ? formatMetricNumber(scaledQty, leadingUnitMatch[1])
        : formatKitchenFraction(scaledQty);

    // Also scale parenthetical weights/volumes like "(240 g)" or "(240 ml)"
    rest = rest.replace(PAREN_QTY_RE, (_full, numStr: string, unit: string) => {
      const val = Number(numStr);
      if (!Number.isFinite(val)) return _full;
      return `(${formatMetricNumber(val * factor, unit)} ${unit})`;
    });

    const isEgg = EGG_RE.test(rest);
    const eggAdvice = isEgg ? buildEggAdvice(scaledQty) : null;
    if (eggAdvice) {
      eggAdvices.push(eggAdvice);
    }

    const scaledText = `${scaledQtyText} ${rest}`.trim();
    lines.push({
      raw: trimmed,
      scaledText,
      originalQtyText: qtyToken,
      scaledQtyText,
      isHeader: false,
      isEgg,
      eggAdvice,
    });
  }

  return {
    lines,
    eggAdvices,
    outputText: lines.map((l) => l.scaledText).join('\n'),
  };
}

export function buildSubstitutionCheatSheet(): readonly {
  id: string;
  sourceKey: string;
  targetKey: string;
  areaRatio: number;
  volumeRatio: number;
  targetFillAtKeep: number;
}[] {
  const pairs: { id: string; sourceKey: string; targetKey: string; src: PanSpec; dst: PanSpec }[] = [
    {
      id: '8r-to-9r',
      sourceKey: 'presetRound8',
      targetKey: 'presetRound9',
      src: findPreset('round-8').spec,
      dst: findPreset('round-9').spec,
    },
    {
      id: '8sq-to-9r',
      sourceKey: 'presetSquare8',
      targetKey: 'presetRound9',
      src: findPreset('square-8').spec,
      dst: findPreset('round-9').spec,
    },
    {
      id: '2x8r-to-9x13',
      sourceKey: 'presetRound8x2',
      targetKey: 'presetRect9x13',
      src: findPreset('round-8-x2').spec,
      dst: findPreset('rect-9x13').spec,
    },
    {
      id: '9r-to-8sq',
      sourceKey: 'presetRound9',
      targetKey: 'presetSquare8',
      src: findPreset('round-9').spec,
      dst: findPreset('square-8').spec,
    },
    {
      id: '9x13-to-2x9r',
      sourceKey: 'presetRect9x13',
      targetKey: 'presetRound9x2',
      src: findPreset('rect-9x13').spec,
      dst: findPreset('round-9-x2').spec,
    },
    {
      id: '2x9r-to-bundt10',
      sourceKey: 'presetRound9x2',
      targetKey: 'presetBundt10',
      src: findPreset('round-9-x2').spec,
      dst: findPreset('bundt-10').spec,
    },
    {
      id: '9x13-to-12muffin',
      sourceKey: 'presetRect9x13',
      targetKey: 'presetMuffin12',
      src: findPreset('rect-9x13').spec,
      dst: findPreset('muffin-12').spec,
    },
    {
      id: 'loaf85-to-loaf9',
      sourceKey: 'presetLoaf85x45',
      targetKey: 'presetLoaf9x5',
      src: findPreset('loaf-85x45').spec,
      dst: findPreset('loaf-9x5').spec,
    },
  ];

  return pairs.map((pair) => {
    const cmp = comparePans(pair.src, pair.dst, {
      mode: 'keep-recipe',
      sourceFillRatio: DEFAULT_FILL_RATIO,
    })!;
    return {
      id: pair.id,
      sourceKey: pair.sourceKey,
      targetKey: pair.targetKey,
      areaRatio: cmp.areaRatio,
      volumeRatio: cmp.volumeRatio,
      targetFillAtKeep: cmp.targetFillRatio,
    };
  });
}

/**
 * Formats a short numeric dimension label for SVG diagrams / badges.
 */
export function formatDimSummary(spec: PanSpec, unit: UnitSystem): string {
  const fmt = (inches: number) => displayLengthFromIn(inches, unit);
  const qtyPrefix = spec.quantity > 1 ? `${spec.quantity}× ` : '';
  switch (spec.shape) {
    case 'round':
    case 'springform':
    case 'tart':
      return `${qtyPrefix}Ø${fmt(spec.diameter)} × ${fmt(spec.depth)} ${unit}`;
    case 'bundt':
      return `${qtyPrefix}Ø${fmt(spec.diameter)} (${fmt(spec.innerDiameter)}) × ${fmt(spec.depth)} ${unit}`;
    case 'square':
      return `${qtyPrefix}${fmt(spec.length)} × ${fmt(spec.length)} × ${fmt(spec.depth)} ${unit}`;
    case 'rectangular':
    case 'loaf':
      return `${qtyPrefix}${fmt(spec.length)} × ${fmt(spec.width)} × ${fmt(spec.depth)} ${unit}`;
    case 'muffin':
      return `${qtyPrefix}${spec.wells}w × Ø${fmt(spec.diameter)} × ${fmt(spec.depth)} ${unit}`;
  }
}

export function getRecipePreset(id: RecipePresetId): string {
  return id === 'fudge-brownie' ? DEFAULT_FUDGE_BROWNIE_RECIPE : DEFAULT_VANILLA_SPONGE_RECIPE;
}
