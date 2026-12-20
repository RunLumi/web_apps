export type ShapeId =
  | 'cylinder'
  | 'cone'
  | 'sphere'
  | 'box'
  | 'frustum'
  | 'torus'
  | 'hollow-cylinder';

export type LengthUnit = 'mm' | 'cm' | 'm' | 'in' | 'ft';

export type MaterialPreset =
  | 'water'
  | 'concrete'
  | 'steel'
  | 'aluminum'
  | 'oak'
  | 'custom';

export type SolveMode = 'dimensions' | 'reverse';

export type GeometryErrorCode =
  | 'invalidNumber'
  | 'mustBePositive'
  | 'dimensionOutOfRange'
  | 'volumeOutOfRange'
  | 'densityOutOfRange'
  | 'torusMinorTooLarge'
  | 'innerRadiusTooLarge'
  | 'overflow';

export type Result<T> =
  | { ok: true; value: T }
  | { ok: false; error: GeometryErrorCode };

export const SHAPE_ORDER: readonly ShapeId[] = [
  'cylinder',
  'cone',
  'sphere',
  'box',
  'frustum',
  'torus',
  'hollow-cylinder',
];

export const UNIT_ORDER: readonly LengthUnit[] = ['mm', 'cm', 'm', 'in', 'ft'];

export const MATERIAL_ORDER: readonly MaterialPreset[] = [
  'water',
  'concrete',
  'steel',
  'aluminum',
  'oak',
  'custom',
];

export const UNIT_TO_METERS: Readonly<Record<LengthUnit, number>> = {
  mm: 0.001,
  cm: 0.01,
  m: 1,
  in: 0.0254,
  ft: 0.3048,
};

export const MATERIAL_DENSITY_KG_M3: Readonly<
  Record<Exclude<MaterialPreset, 'custom'>, number>
> = {
  water: 1000,
  concrete: 2400,
  steel: 7850,
  aluminum: 2700,
  oak: 750,
};

export const US_GALLON_IN_LITERS = 3.785411784;
export const POUND_IN_KG = 0.45359237;

export const MAX_DIMENSION = 1_000_000;
export const MAX_TARGET_VOLUME = 1e18;
export const MAX_DENSITY = 25_000;

export type DimensionKey = 'r' | 'R' | 'h' | 'l' | 'w';

export type ReverseTargetMap = Readonly<Record<ShapeId, readonly DimensionKey[]>>;

export const REVERSE_TARGETS: ReverseTargetMap = {
  cylinder: ['h', 'r'],
  cone: ['h', 'r'],
  sphere: ['r'],
  box: ['h', 'l', 'w'],
  frustum: ['h'],
  torus: ['r', 'R'],
  'hollow-cylinder': ['h'],
};

export interface ShapeDimensions {
  r: number;
  R: number;
  h: number;
  l: number;
  w: number;
}

export const DEFAULT_DIMENSIONS: Readonly<Record<ShapeId, ShapeDimensions>> = {
  cylinder: { r: 5, R: 8, h: 10, l: 10, w: 6 },
  cone: { r: 5, R: 8, h: 12, l: 10, w: 6 },
  sphere: { r: 5, R: 8, h: 10, l: 10, w: 6 },
  box: { r: 5, R: 8, h: 6, l: 10, w: 8 },
  frustum: { r: 4, R: 8, h: 10, l: 10, w: 6 },
  torus: { r: 3, R: 8, h: 10, l: 10, w: 6 },
  'hollow-cylinder': { r: 3, R: 5, h: 10, l: 10, w: 6 },
};

export interface GeometryCalculation {
  shape: ShapeId;
  mode: SolveMode;
  unit: LengthUnit;
  solvedKey: DimensionKey | null;
  dims: ShapeDimensions;
  volume: number;
  totalSurfaceArea: number;
  lateralSurfaceArea: number;
  baseArea: number | null;
  topBaseArea: number | null;
  crossSectionArea: number | null;
  slantHeight: number | null;
  spaceDiagonal: number | null;
  innerCavityVolume: number | null;
  wallThickness: number | null;
  diameter: number | null;
  circumference: number | null;
  volumeM3: number;
  liters: number;
  usGallons: number;
  densityKgM3: number;
  weightKg: number;
  weightLb: number;
  formulas: string[];
}

export interface SpecSheetLabels {
  shapeName: string;
  modeLabel: string;
  solvedLabel: string;
  volumeLabel: string;
  totalAreaLabel: string;
  lateralAreaLabel: string;
  baseAreaLabel: string;
  topBaseAreaLabel: string;
  crossSectionLabel: string;
  slantHeightLabel: string;
  spaceDiagonalLabel: string;
  innerVolumeLabel: string;
  wallThicknessLabel: string;
  diameterLabel: string;
  circumferenceLabel: string;
  litersLabel: string;
  gallonsLabel: string;
  densityLabel: string;
  weightLabel: string;
  materialName: string;
  formulasHeading: string;
  unitLiters: string;
  unitGallons: string;
  unitKg: string;
  unitLb: string;
  unitDensity: string;
}

export function fmtCalcNum(value: number, maxDecimals = 4): string {
  if (!Number.isFinite(value)) return '0';
  const rounded = Number(value.toFixed(maxDecimals));
  return rounded === 0 ? '0' : String(rounded);
}

export function convertLength(
  value: number,
  fromUnit: LengthUnit,
  toUnit: LengthUnit,
): number {
  if (fromUnit === toUnit) return value;
  const factor = UNIT_TO_METERS[fromUnit] / UNIT_TO_METERS[toUnit];
  return value * factor;
}

export function convertVolume(
  value: number,
  fromUnit: LengthUnit,
  toUnit: LengthUnit,
): number {
  if (fromUnit === toUnit) return value;
  const linearFactor = UNIT_TO_METERS[fromUnit] / UNIT_TO_METERS[toUnit];
  return value * linearFactor * linearFactor * linearFactor;
}

export function getActiveDimensionKeys(shape: ShapeId): readonly DimensionKey[] {
  if (shape === 'cylinder' || shape === 'cone') return ['r', 'h'];
  if (shape === 'sphere') return ['r'];
  if (shape === 'box') return ['l', 'w', 'h'];
  if (shape === 'frustum') return ['R', 'r', 'h'];
  if (shape === 'torus') return ['R', 'r'];
  return ['R', 'r', 'h'];
}

export function resolveDensity(
  material: MaterialPreset,
  customDensity: number,
): Result<number> {
  if (material !== 'custom') {
    return { ok: true, value: MATERIAL_DENSITY_KG_M3[material] };
  }
  if (!Number.isFinite(customDensity)) {
    return { ok: false, error: 'invalidNumber' };
  }
  if (customDensity <= 0) {
    return { ok: false, error: 'mustBePositive' };
  }
  if (customDensity > MAX_DENSITY) {
    return { ok: false, error: 'densityOutOfRange' };
  }
  return { ok: true, value: customDensity };
}

function validatePositiveDim(value: number): GeometryErrorCode | null {
  if (!Number.isFinite(value)) return 'invalidNumber';
  if (value <= 0) return 'mustBePositive';
  if (value > MAX_DIMENSION) return 'dimensionOutOfRange';
  return null;
}

function validatePositiveVolume(value: number): GeometryErrorCode | null {
  if (!Number.isFinite(value)) return 'invalidNumber';
  if (value <= 0) return 'mustBePositive';
  if (value > MAX_TARGET_VOLUME) return 'volumeOutOfRange';
  return null;
}

function checkFiniteAll(values: readonly (number | null)[]): boolean {
  for (const val of values) {
    if (val !== null && !Number.isFinite(val)) return false;
  }
  return true;
}

export function calculateGeometry(
  shape: ShapeId,
  rawDims: ShapeDimensions,
  unit: LengthUnit,
  densityKgM3: number,
  mode: SolveMode = 'dimensions',
  solvedKey: DimensionKey | null = null,
): Result<GeometryCalculation> {
  const densityCheck = resolveDensity('custom', densityKgM3);
  if (!densityCheck.ok) {
    return densityCheck;
  }

  const activeKeys = getActiveDimensionKeys(shape);
  for (const key of activeKeys) {
    const err = validatePositiveDim(rawDims[key]);
    if (err !== null) {
      return { ok: false, error: err };
    }
  }

  const dims: ShapeDimensions = {
    r: rawDims.r,
    R: rawDims.R,
    h: rawDims.h,
    l: rawDims.l,
    w: rawDims.w,
  };

  if (shape === 'torus' && dims.r >= dims.R) {
    return { ok: false, error: 'torusMinorTooLarge' };
  }
  if (shape === 'hollow-cylinder' && dims.r >= dims.R) {
    return { ok: false, error: 'innerRadiusTooLarge' };
  }

  const u = unit;
  const u2 = `${unit}²`;
  const u3 = `${unit}³`;

  let volume = 0;
  let totalSurfaceArea = 0;
  let lateralSurfaceArea = 0;
  let baseArea: number | null = null;
  let topBaseArea: number | null = null;
  let crossSectionArea: number | null = null;
  let slantHeight: number | null = null;
  let spaceDiagonal: number | null = null;
  let innerCavityVolume: number | null = null;
  let wallThickness: number | null = null;
  let diameter: number | null = null;
  let circumference: number | null = null;
  const formulas: string[] = [];

  if (shape === 'cylinder') {
    const { r, h } = dims;
    baseArea = Math.PI * r * r;
    lateralSurfaceArea = 2 * Math.PI * r * h;
    totalSurfaceArea = 2 * baseArea + lateralSurfaceArea;
    volume = baseArea * h;
    diameter = 2 * r;
    circumference = 2 * Math.PI * r;

    formulas.push(
      `V = π × r² × h = π × ${fmtCalcNum(r)}² × ${fmtCalcNum(h)} = ${fmtCalcNum(volume)} ${u3}`,
      `A_base = π × r² = π × ${fmtCalcNum(r)}² = ${fmtCalcNum(baseArea)} ${u2}`,
      `A_lateral = 2 × π × r × h = 2 × π × ${fmtCalcNum(r)} × ${fmtCalcNum(h)} = ${fmtCalcNum(lateralSurfaceArea)} ${u2}`,
      `A_total = 2 × A_base + A_lateral = 2 × ${fmtCalcNum(baseArea)} + ${fmtCalcNum(lateralSurfaceArea)} = ${fmtCalcNum(totalSurfaceArea)} ${u2}`,
    );
  } else if (shape === 'cone') {
    const { r, h } = dims;
    slantHeight = Math.hypot(r, h);
    baseArea = Math.PI * r * r;
    lateralSurfaceArea = Math.PI * r * slantHeight;
    totalSurfaceArea = baseArea + lateralSurfaceArea;
    volume = (1 / 3) * baseArea * h;
    diameter = 2 * r;
    circumference = 2 * Math.PI * r;

    formulas.push(
      `s = √(r² + h²) = √(${fmtCalcNum(r)}² + ${fmtCalcNum(h)}²) = ${fmtCalcNum(slantHeight)} ${u}`,
      `V = (1/3) × π × r² × h = (1/3) × π × ${fmtCalcNum(r)}² × ${fmtCalcNum(h)} = ${fmtCalcNum(volume)} ${u3}`,
      `A_base = π × r² = π × ${fmtCalcNum(r)}² = ${fmtCalcNum(baseArea)} ${u2}`,
      `A_lateral = π × r × s = π × ${fmtCalcNum(r)} × ${fmtCalcNum(slantHeight)} = ${fmtCalcNum(lateralSurfaceArea)} ${u2}`,
      `A_total = A_base + A_lateral = ${fmtCalcNum(baseArea)} + ${fmtCalcNum(lateralSurfaceArea)} = ${fmtCalcNum(totalSurfaceArea)} ${u2}`,
    );
  } else if (shape === 'sphere') {
    const { r } = dims;
    volume = (4 / 3) * Math.PI * r * r * r;
    totalSurfaceArea = 4 * Math.PI * r * r;
    lateralSurfaceArea = totalSurfaceArea;
    crossSectionArea = Math.PI * r * r;
    diameter = 2 * r;
    circumference = 2 * Math.PI * r;

    formulas.push(
      `V = (4/3) × π × r³ = (4/3) × π × ${fmtCalcNum(r)}³ = ${fmtCalcNum(volume)} ${u3}`,
      `A_total = 4 × π × r² = 4 × π × ${fmtCalcNum(r)}² = ${fmtCalcNum(totalSurfaceArea)} ${u2}`,
      `A_circle = π × r² = π × ${fmtCalcNum(r)}² = ${fmtCalcNum(crossSectionArea)} ${u2}`,
      `d = 2 × r = ${fmtCalcNum(diameter)} ${u}`,
    );
  } else if (shape === 'box') {
    const { l, w, h } = dims;
    baseArea = l * w;
    lateralSurfaceArea = 2 * h * (l + w);
    totalSurfaceArea = 2 * (l * w + l * h + w * h);
    volume = l * w * h;
    spaceDiagonal = Math.hypot(l, w, h);

    formulas.push(
      `V = l × w × h = ${fmtCalcNum(l)} × ${fmtCalcNum(w)} × ${fmtCalcNum(h)} = ${fmtCalcNum(volume)} ${u3}`,
      `A_base = l × w = ${fmtCalcNum(l)} × ${fmtCalcNum(w)} = ${fmtCalcNum(baseArea)} ${u2}`,
      `A_lateral = 2 × h × (l + w) = 2 × ${fmtCalcNum(h)} × (${fmtCalcNum(l)} + ${fmtCalcNum(w)}) = ${fmtCalcNum(lateralSurfaceArea)} ${u2}`,
      `A_total = 2 × (lw + lh + wh) = 2 × (${fmtCalcNum(l * w)} + ${fmtCalcNum(l * h)} + ${fmtCalcNum(w * h)}) = ${fmtCalcNum(totalSurfaceArea)} ${u2}`,
      `d = √(l² + w² + h²) = √(${fmtCalcNum(l)}² + ${fmtCalcNum(w)}² + ${fmtCalcNum(h)}²) = ${fmtCalcNum(spaceDiagonal)} ${u}`,
    );
  } else if (shape === 'frustum') {
    const { R, r, h } = dims;
    slantHeight = Math.hypot(R - r, h);
    baseArea = Math.PI * R * R;
    topBaseArea = Math.PI * r * r;
    lateralSurfaceArea = Math.PI * (R + r) * slantHeight;
    totalSurfaceArea = lateralSurfaceArea + baseArea + topBaseArea;
    volume = (1 / 3) * Math.PI * h * (R * R + R * r + r * r);

    formulas.push(
      `s = √((R − r)² + h²) = √((${fmtCalcNum(R)} − ${fmtCalcNum(r)})² + ${fmtCalcNum(h)}²) = ${fmtCalcNum(slantHeight)} ${u}`,
      `V = (1/3) × π × h × (R² + Rr + r²) = (1/3) × π × ${fmtCalcNum(h)} × (${fmtCalcNum(R * R)} + ${fmtCalcNum(R * r)} + ${fmtCalcNum(r * r)}) = ${fmtCalcNum(volume)} ${u3}`,
      `A_lateral = π × (R + r) × s = π × (${fmtCalcNum(R)} + ${fmtCalcNum(r)}) × ${fmtCalcNum(slantHeight)} = ${fmtCalcNum(lateralSurfaceArea)} ${u2}`,
      `A_total = A_lateral + πR² + πr² = ${fmtCalcNum(lateralSurfaceArea)} + ${fmtCalcNum(baseArea)} + ${fmtCalcNum(topBaseArea)} = ${fmtCalcNum(totalSurfaceArea)} ${u2}`,
    );
  } else if (shape === 'torus') {
    const { R, r } = dims;
    volume = 2 * Math.PI * Math.PI * R * r * r;
    totalSurfaceArea = 4 * Math.PI * Math.PI * R * r;
    lateralSurfaceArea = totalSurfaceArea;
    crossSectionArea = Math.PI * r * r;

    formulas.push(
      `V = 2 × π² × R × r² = 2 × π² × ${fmtCalcNum(R)} × ${fmtCalcNum(r)}² = ${fmtCalcNum(volume)} ${u3}`,
      `A_total = 4 × π² × R × r = 4 × π² × ${fmtCalcNum(R)} × ${fmtCalcNum(r)} = ${fmtCalcNum(totalSurfaceArea)} ${u2}`,
      `A_tube = π × r² = π × ${fmtCalcNum(r)}² = ${fmtCalcNum(crossSectionArea)} ${u2}`,
    );
  } else {
    const { R, r, h } = dims;
    wallThickness = R - r;
    const outerVol = Math.PI * R * R * h;
    innerCavityVolume = Math.PI * r * r * h;
    volume = Math.PI * (R * R - r * r) * h;
    baseArea = Math.PI * (R * R - r * r);
    topBaseArea = baseArea;
    lateralSurfaceArea = 2 * Math.PI * (R + r) * h;
    totalSurfaceArea = lateralSurfaceArea + 2 * baseArea;

    formulas.push(
      `t = R − r = ${fmtCalcNum(R)} − ${fmtCalcNum(r)} = ${fmtCalcNum(wallThickness)} ${u}`,
      `V = π × (R² − r²) × h = π × (${fmtCalcNum(R)}² − ${fmtCalcNum(r)}²) × ${fmtCalcNum(h)} = ${fmtCalcNum(volume)} ${u3}`,
      `V_inner = π × r² × h = π × ${fmtCalcNum(r)}² × ${fmtCalcNum(h)} = ${fmtCalcNum(innerCavityVolume)} ${u3}`,
      `A_end = π × (R² − r²) = ${fmtCalcNum(baseArea)} ${u2}`,
      `A_lateral = 2 × π × (R + r) × h = 2 × π × (${fmtCalcNum(R)} + ${fmtCalcNum(r)}) × ${fmtCalcNum(h)} = ${fmtCalcNum(lateralSurfaceArea)} ${u2}`,
      `A_total = A_lateral + 2 × A_end = ${fmtCalcNum(lateralSurfaceArea)} + 2 × ${fmtCalcNum(baseArea)} = ${fmtCalcNum(totalSurfaceArea)} ${u2}`,
    );
    if (!Number.isFinite(outerVol)) {
      return { ok: false, error: 'overflow' };
    }
  }

  const linearToMeters = UNIT_TO_METERS[unit];
  const volumeM3 = volume * linearToMeters * linearToMeters * linearToMeters;
  const liters = volumeM3 * 1000;
  const usGallons = liters / US_GALLON_IN_LITERS;
  const weightKg = volumeM3 * densityKgM3;
  const weightLb = weightKg / POUND_IN_KG;

  if (
    !checkFiniteAll([
      volume,
      totalSurfaceArea,
      lateralSurfaceArea,
      baseArea,
      topBaseArea,
      crossSectionArea,
      slantHeight,
      spaceDiagonal,
      innerCavityVolume,
      wallThickness,
      diameter,
      circumference,
      volumeM3,
      liters,
      usGallons,
      weightKg,
      weightLb,
    ])
  ) {
    return { ok: false, error: 'overflow' };
  }

  return {
    ok: true,
    value: {
      shape,
      mode,
      unit,
      solvedKey,
      dims,
      volume,
      totalSurfaceArea,
      lateralSurfaceArea,
      baseArea,
      topBaseArea,
      crossSectionArea,
      slantHeight,
      spaceDiagonal,
      innerCavityVolume,
      wallThickness,
      diameter,
      circumference,
      volumeM3,
      liters,
      usGallons,
      densityKgM3,
      weightKg,
      weightLb,
      formulas,
    },
  };
}

export function solveDimensionFromVolume(
  shape: ShapeId,
  targetVolume: number,
  solveFor: DimensionKey,
  knownDims: ShapeDimensions,
  unit: LengthUnit,
  densityKgM3: number,
): Result<GeometryCalculation> {
  const volErr = validatePositiveVolume(targetVolume);
  if (volErr !== null) {
    return { ok: false, error: volErr };
  }

  const activeKeys = getActiveDimensionKeys(shape);
  for (const key of activeKeys) {
    if (key === solveFor) continue;
    const err = validatePositiveDim(knownDims[key]);
    if (err !== null) {
      return { ok: false, error: err };
    }
  }

  const dims: ShapeDimensions = {
    r: knownDims.r,
    R: knownDims.R,
    h: knownDims.h,
    l: knownDims.l,
    w: knownDims.w,
  };

  let solveFormula = '';
  const u = unit;
  const u3 = `${unit}³`;

  if (shape === 'cylinder') {
    if (solveFor === 'h') {
      const val = targetVolume / (Math.PI * dims.r * dims.r);
      dims.h = val;
      solveFormula = `h = V ÷ (π × r²) = ${fmtCalcNum(targetVolume)} ÷ (π × ${fmtCalcNum(dims.r)}²) = ${fmtCalcNum(val)} ${u}`;
    } else {
      const val = Math.sqrt(targetVolume / (Math.PI * dims.h));
      dims.r = val;
      solveFormula = `r = √(V ÷ (π × h)) = √(${fmtCalcNum(targetVolume)} ÷ (π × ${fmtCalcNum(dims.h)})) = ${fmtCalcNum(val)} ${u}`;
    }
  } else if (shape === 'cone') {
    if (solveFor === 'h') {
      const val = (3 * targetVolume) / (Math.PI * dims.r * dims.r);
      dims.h = val;
      solveFormula = `h = 3V ÷ (π × r²) = (3 × ${fmtCalcNum(targetVolume)}) ÷ (π × ${fmtCalcNum(dims.r)}²) = ${fmtCalcNum(val)} ${u}`;
    } else {
      const val = Math.sqrt((3 * targetVolume) / (Math.PI * dims.h));
      dims.r = val;
      solveFormula = `r = √(3V ÷ (π × h)) = √((3 × ${fmtCalcNum(targetVolume)}) ÷ (π × ${fmtCalcNum(dims.h)})) = ${fmtCalcNum(val)} ${u}`;
    }
  } else if (shape === 'sphere') {
    const val = Math.cbrt((3 * targetVolume) / (4 * Math.PI));
    dims.r = val;
    solveFormula = `r = ∛(3V ÷ (4π)) = ∛((3 × ${fmtCalcNum(targetVolume)} ${u3}) ÷ (4π)) = ${fmtCalcNum(val)} ${u}`;
  } else if (shape === 'box') {
    if (solveFor === 'h') {
      const val = targetVolume / (dims.l * dims.w);
      dims.h = val;
      solveFormula = `h = V ÷ (l × w) = ${fmtCalcNum(targetVolume)} ÷ (${fmtCalcNum(dims.l)} × ${fmtCalcNum(dims.w)}) = ${fmtCalcNum(val)} ${u}`;
    } else if (solveFor === 'l') {
      const val = targetVolume / (dims.w * dims.h);
      dims.l = val;
      solveFormula = `l = V ÷ (w × h) = ${fmtCalcNum(targetVolume)} ÷ (${fmtCalcNum(dims.w)} × ${fmtCalcNum(dims.h)}) = ${fmtCalcNum(val)} ${u}`;
    } else {
      const val = targetVolume / (dims.l * dims.h);
      dims.w = val;
      solveFormula = `w = V ÷ (l × h) = ${fmtCalcNum(targetVolume)} ÷ (${fmtCalcNum(dims.l)} × ${fmtCalcNum(dims.h)}) = ${fmtCalcNum(val)} ${u}`;
    }
  } else if (shape === 'frustum') {
    const denom = Math.PI * (dims.R * dims.R + dims.R * dims.r + dims.r * dims.r);
    const val = (3 * targetVolume) / denom;
    dims.h = val;
    solveFormula = `h = 3V ÷ (π × (R² + Rr + r²)) = (3 × ${fmtCalcNum(targetVolume)}) ÷ ${fmtCalcNum(denom)} = ${fmtCalcNum(val)} ${u}`;
  } else if (shape === 'torus') {
    if (solveFor === 'r') {
      const val = Math.sqrt(targetVolume / (2 * Math.PI * Math.PI * dims.R));
      dims.r = val;
      if (!Number.isFinite(val)) return { ok: false, error: 'overflow' };
      if (val >= dims.R) return { ok: false, error: 'torusMinorTooLarge' };
      solveFormula = `r = √(V ÷ (2 × π² × R)) = √(${fmtCalcNum(targetVolume)} ÷ (2 × π² × ${fmtCalcNum(dims.R)})) = ${fmtCalcNum(val)} ${u}`;
    } else {
      const val = targetVolume / (2 * Math.PI * Math.PI * dims.r * dims.r);
      dims.R = val;
      if (!Number.isFinite(val)) return { ok: false, error: 'overflow' };
      if (dims.r >= val) return { ok: false, error: 'torusMinorTooLarge' };
      solveFormula = `R = V ÷ (2 × π² × r²) = ${fmtCalcNum(targetVolume)} ÷ (2 × π² × ${fmtCalcNum(dims.r)}²) = ${fmtCalcNum(val)} ${u}`;
    }
  } else {
    if (dims.r >= dims.R) {
      return { ok: false, error: 'innerRadiusTooLarge' };
    }
    const ringArea = Math.PI * (dims.R * dims.R - dims.r * dims.r);
    const val = targetVolume / ringArea;
    dims.h = val;
    solveFormula = `h = V ÷ (π × (R² − r²)) = ${fmtCalcNum(targetVolume)} ÷ ${fmtCalcNum(ringArea)} = ${fmtCalcNum(val)} ${u}`;
  }

  const solvedErr = validatePositiveDim(dims[solveFor]);
  if (solvedErr !== null) {
    return { ok: false, error: solvedErr };
  }

  const computed = calculateGeometry(shape, dims, unit, densityKgM3, 'reverse', solveFor);
  if (!computed.ok) {
    return computed;
  }

  return {
    ok: true,
    value: {
      ...computed.value,
      formulas: [solveFormula, ...computed.value.formulas],
    },
  };
}

export function buildSpecSheet(
  calc: GeometryCalculation,
  labels: SpecSheetLabels,
): string {
  const u = calc.unit;
  const u2 = `${calc.unit}²`;
  const u3 = `${calc.unit}³`;
  const lines: string[] = [
    `${labels.shapeName} (${labels.modeLabel})`,
    '—',
  ];

  const activeKeys = getActiveDimensionKeys(calc.shape);
  const dimSummary = activeKeys
    .map((key) => `${key} = ${fmtCalcNum(calc.dims[key], 4)} ${u}`)
    .join(', ');
  lines.push(dimSummary);

  if (calc.solvedKey !== null) {
    lines.push(
      `${labels.solvedLabel}: ${calc.solvedKey} = ${fmtCalcNum(calc.dims[calc.solvedKey], 4)} ${u}`,
    );
  }

  lines.push(
    `${labels.volumeLabel}: ${fmtCalcNum(calc.volume, 4)} ${u3}`,
    `${labels.totalAreaLabel}: ${fmtCalcNum(calc.totalSurfaceArea, 4)} ${u2}`,
    `${labels.lateralAreaLabel}: ${fmtCalcNum(calc.lateralSurfaceArea, 4)} ${u2}`,
  );

  if (calc.baseArea !== null) {
    lines.push(`${labels.baseAreaLabel}: ${fmtCalcNum(calc.baseArea, 4)} ${u2}`);
  }
  if (calc.topBaseArea !== null && calc.shape === 'frustum') {
    lines.push(`${labels.topBaseAreaLabel}: ${fmtCalcNum(calc.topBaseArea, 4)} ${u2}`);
  }
  if (calc.crossSectionArea !== null) {
    lines.push(`${labels.crossSectionLabel}: ${fmtCalcNum(calc.crossSectionArea, 4)} ${u2}`);
  }
  if (calc.slantHeight !== null) {
    lines.push(`${labels.slantHeightLabel}: ${fmtCalcNum(calc.slantHeight, 4)} ${u}`);
  }
  if (calc.spaceDiagonal !== null) {
    lines.push(`${labels.spaceDiagonalLabel}: ${fmtCalcNum(calc.spaceDiagonal, 4)} ${u}`);
  }
  if (calc.innerCavityVolume !== null) {
    lines.push(`${labels.innerVolumeLabel}: ${fmtCalcNum(calc.innerCavityVolume, 4)} ${u3}`);
  }
  if (calc.wallThickness !== null) {
    lines.push(`${labels.wallThicknessLabel}: ${fmtCalcNum(calc.wallThickness, 4)} ${u}`);
  }
  if (calc.diameter !== null) {
    lines.push(`${labels.diameterLabel}: ${fmtCalcNum(calc.diameter, 4)} ${u}`);
  }
  if (calc.circumference !== null) {
    lines.push(`${labels.circumferenceLabel}: ${fmtCalcNum(calc.circumference, 4)} ${u}`);
  }

  lines.push(
    `${labels.litersLabel}: ${fmtCalcNum(calc.liters, 4)} ${labels.unitLiters}`,
    `${labels.gallonsLabel}: ${fmtCalcNum(calc.usGallons, 4)} ${labels.unitGallons}`,
    `${labels.densityLabel} (${labels.materialName}): ${fmtCalcNum(calc.densityKgM3, 2)} ${labels.unitDensity}`,
    `${labels.weightLabel}: ${fmtCalcNum(calc.weightKg, 4)} ${labels.unitKg} / ${fmtCalcNum(calc.weightLb, 4)} ${labels.unitLb}`,
    '',
    labels.formulasHeading,
    ...calc.formulas,
  );

  return lines.join('\n');
}
