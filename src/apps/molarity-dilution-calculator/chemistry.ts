export type CalcMode = 'molarity' | 'dilution' | 'serial' | 'stock';

export type MolarityUnit = 'M' | 'mM' | 'uM' | 'nM' | 'pM';
export type VolumeUnit = 'L' | 'mL' | 'uL';
export type MassUnit = 'kg' | 'g' | 'mg' | 'ug';

export type MolaritySolveFor = 'mass' | 'molarity' | 'volume' | 'mw';
export type DilutionSolveFor = 'c1' | 'v1' | 'c2' | 'v2';
export type ConcentrationInputKind = 'molarity' | 'pctWV' | 'pctVV' | 'ppm' | 'gPerL';

export type ReagentCategory =
  | 'salt'
  | 'buffer'
  | 'acid'
  | 'base'
  | 'sugar'
  | 'solvent'
  | 'detergent'
  | 'other';

export interface Reagent {
  id: string;
  formula: string;
  name: string;
  mw: number;
  category: ReagentCategory;
  isConcentratedAcid?: boolean;
  densityGml?: number;
  purityPct?: number;
}

export const MOLARITY_TO_M: Record<MolarityUnit, number> = {
  M: 1,
  mM: 1e-3,
  uM: 1e-6,
  nM: 1e-9,
  pM: 1e-12,
};

export const VOLUME_TO_L: Record<VolumeUnit, number> = {
  L: 1,
  mL: 1e-3,
  uL: 1e-6,
};

export const MASS_TO_G: Record<MassUnit, number> = {
  kg: 1e3,
  g: 1,
  mg: 1e-3,
  ug: 1e-6,
};

export const MOLARITY_UNITS: readonly MolarityUnit[] = ['M', 'mM', 'uM', 'nM', 'pM'];
export const VOLUME_UNITS: readonly VolumeUnit[] = ['L', 'mL', 'uL'];
export const MASS_UNITS: readonly MassUnit[] = ['kg', 'g', 'mg', 'ug'];

export const UNIT_SYMBOL_MOLARITY: Record<MolarityUnit, string> = {
  M: 'M',
  mM: 'mM',
  uM: 'µM',
  nM: 'nM',
  pM: 'pM',
};

export const UNIT_SYMBOL_VOLUME: Record<VolumeUnit, string> = {
  L: 'L',
  mL: 'mL',
  uL: 'µL',
};

export const UNIT_SYMBOL_MASS: Record<MassUnit, string> = {
  kg: 'kg',
  g: 'g',
  mg: 'mg',
  ug: 'µg',
};

export const MAX_MOLARITY_M = 1_000;
export const MAX_VOLUME_L = 1_000_000;
export const MAX_MASS_G = 1_000_000_000;
export const MAX_MW = 10_000_000;
export const MAX_SERIAL_TUBES = 12;
export const MIN_SERIAL_TUBES = 2;
export const MAX_SERIAL_FACTOR = 10_000;
export const MAX_DENSITY_GML = 25;

/** Curated IUPAC molar masses and standard commercial reagent properties. */
export const LAB_REAGENTS: readonly Reagent[] = [
  { id: 'nacl', formula: 'NaCl', name: 'Sodium chloride', mw: 58.44, category: 'salt' },
  { id: 'kcl', formula: 'KCl', name: 'Potassium chloride', mw: 74.55, category: 'salt' },
  { id: 'tris', formula: 'Tris', name: 'Tris base (C₄H₁₁NO₃)', mw: 121.14, category: 'buffer' },
  { id: 'hepes', formula: 'HEPES', name: 'HEPES buffer', mw: 238.30, category: 'buffer' },
  { id: 'edta', formula: 'EDTA', name: 'EDTA (free acid)', mw: 292.24, category: 'buffer' },
  { id: 'edta-na2', formula: 'EDTA·2Na·2H₂O', name: 'EDTA disodium dihydrate', mw: 372.24, category: 'buffer' },
  { id: 'naoh', formula: 'NaOH', name: 'Sodium hydroxide', mw: 40.00, category: 'base' },
  { id: 'koh', formula: 'KOH', name: 'Potassium hydroxide', mw: 56.11, category: 'base' },
  {
    id: 'hcl-37',
    formula: 'HCl 37%',
    name: 'Hydrochloric acid (conc.)',
    mw: 36.46,
    category: 'acid',
    isConcentratedAcid: true,
    densityGml: 1.19,
    purityPct: 37,
  },
  {
    id: 'h2so4-98',
    formula: 'H₂SO₄ 98%',
    name: 'Sulfuric acid (conc.)',
    mw: 98.08,
    category: 'acid',
    isConcentratedAcid: true,
    densityGml: 1.84,
    purityPct: 98,
  },
  {
    id: 'hno3-70',
    formula: 'HNO₃ 70%',
    name: 'Nitric acid (conc.)',
    mw: 63.01,
    category: 'acid',
    isConcentratedAcid: true,
    densityGml: 1.413,
    purityPct: 70,
  },
  {
    id: 'h3po4-85',
    formula: 'H₃PO₄ 85%',
    name: 'Phosphoric acid (conc.)',
    mw: 98.00,
    category: 'acid',
    isConcentratedAcid: true,
    densityGml: 1.685,
    purityPct: 85,
  },
  {
    id: 'ch3cooh-99',
    formula: 'CH₃COOH',
    name: 'Acetic acid (glacial)',
    mw: 60.05,
    category: 'acid',
    isConcentratedAcid: true,
    densityGml: 1.049,
    purityPct: 99.7,
  },
  {
    id: 'nh3-28',
    formula: 'NH₃ 28%',
    name: 'Ammonium hydroxide (28% NH₃)',
    mw: 17.03,
    category: 'base',
    densityGml: 0.90,
    purityPct: 28,
  },
  { id: 'glucose', formula: 'D-Glucose', name: 'D-Glucose (C₆H₁₂O₆)', mw: 180.16, category: 'sugar' },
  { id: 'sucrose', formula: 'Sucrose', name: 'Sucrose (C₁₂H₂₂O₁₁)', mw: 342.30, category: 'sugar' },
  {
    id: 'ethanol',
    formula: 'EtOH',
    name: 'Ethanol (C₂H₅OH)',
    mw: 46.07,
    category: 'solvent',
    densityGml: 0.789,
    purityPct: 99.9,
  },
  {
    id: 'methanol',
    formula: 'MeOH',
    name: 'Methanol (CH₃OH)',
    mw: 32.04,
    category: 'solvent',
    densityGml: 0.792,
    purityPct: 99.8,
  },
  { id: 'sds', formula: 'SDS', name: 'Sodium dodecyl sulfate', mw: 288.38, category: 'detergent' },
  { id: 'urea', formula: 'Urea', name: 'Urea (CH₄N₂O)', mw: 60.06, category: 'other' },
  { id: 'cacl2', formula: 'CaCl₂', name: 'Calcium chloride (anhyd.)', mw: 110.98, category: 'salt' },
  { id: 'mgcl2', formula: 'MgCl₂', name: 'Magnesium chloride (anhyd.)', mw: 95.21, category: 'salt' },
  { id: 'mgcl2-6h2o', formula: 'MgCl₂·6H₂O', name: 'Magnesium chloride hexahydrate', mw: 203.30, category: 'salt' },
  { id: 'nahco3', formula: 'NaHCO₃', name: 'Sodium bicarbonate', mw: 84.01, category: 'buffer' },
  { id: 'kh2po4', formula: 'KH₂PO₄', name: 'Potassium phosphate monobasic', mw: 136.09, category: 'buffer' },
  { id: 'na2hpo4', formula: 'Na₂HPO₄', name: 'Sodium phosphate dibasic', mw: 141.96, category: 'buffer' },
  { id: 'dtt', formula: 'DTT', name: 'Dithiothreitol', mw: 154.25, category: 'other' },
  {
    id: 'glycerol',
    formula: 'Glycerol',
    name: 'Glycerol (C₃H₈O₃)',
    mw: 92.09,
    category: 'solvent',
    densityGml: 1.261,
    purityPct: 99.5,
  },
];

export function findReagent(id: string): Reagent | undefined {
  return LAB_REAGENTS.find((r) => r.id === id);
}

export function isValidPositive(value: number, max = Number.POSITIVE_INFINITY): boolean {
  return Number.isFinite(value) && value > 0 && value <= max;
}

export function convertMolarity(value: number, from: MolarityUnit, to: MolarityUnit): number {
  return (value * MOLARITY_TO_M[from]) / MOLARITY_TO_M[to];
}

export function convertVolume(value: number, from: VolumeUnit, to: VolumeUnit): number {
  return (value * VOLUME_TO_L[from]) / VOLUME_TO_L[to];
}

export function convertMass(value: number, from: MassUnit, to: MassUnit): number {
  return (value * MASS_TO_G[from]) / MASS_TO_G[to];
}

export interface AutoScaledValue<U extends string> {
  value: number;
  unit: U;
}

export function autoScaleMolarity(molarM: number): AutoScaledValue<MolarityUnit> {
  const abs = Math.abs(molarM);
  if (abs === 0) return { value: 0, unit: 'M' };
  if (abs >= 1) return { value: molarM, unit: 'M' };
  if (abs >= 1e-3) return { value: molarM * 1e3, unit: 'mM' };
  if (abs >= 1e-6) return { value: molarM * 1e6, unit: 'uM' };
  if (abs >= 1e-9) return { value: molarM * 1e9, unit: 'nM' };
  return { value: molarM * 1e12, unit: 'pM' };
}

export function autoScaleVolume(volumeL: number): AutoScaledValue<VolumeUnit> {
  const abs = Math.abs(volumeL);
  if (abs === 0) return { value: 0, unit: 'mL' };
  if (abs >= 1) return { value: volumeL, unit: 'L' };
  if (abs >= 1e-3) return { value: volumeL * 1e3, unit: 'mL' };
  return { value: volumeL * 1e6, unit: 'uL' };
}

export function autoScaleMass(massG: number): AutoScaledValue<MassUnit> {
  const abs = Math.abs(massG);
  if (abs === 0) return { value: 0, unit: 'g' };
  if (abs >= 1000) return { value: massG / 1000, unit: 'kg' };
  if (abs >= 1) return { value: massG, unit: 'g' };
  if (abs >= 1e-3) return { value: massG * 1e3, unit: 'mg' };
  return { value: massG * 1e6, unit: 'ug' };
}

// ---------------------------------------------------------------------------
// Mode 1: Molarity from Mass (m = C * V * MW)
// ---------------------------------------------------------------------------

export interface MolarityInput {
  solveFor: MolaritySolveFor;
  mass: number;
  massUnit: MassUnit;
  molarity: number;
  molarityUnit: MolarityUnit;
  volume: number;
  volumeUnit: VolumeUnit;
  mw: number;
}

export type MolarityError = 'invalidInput' | 'outOfBounds';

export interface MolarityResult {
  ok: true;
  solveFor: MolaritySolveFor;
  massG: number;
  molarityM: number;
  volumeL: number;
  mw: number;
  moles: number;
  massInUnit: number;
  molarityInUnit: number;
  volumeInUnit: number;
  massUnit: MassUnit;
  molarityUnit: MolarityUnit;
  volumeUnit: VolumeUnit;
  gPerL: number;
  pctWV: number;
  ppm: number;
  initialDissolveVolL: number;
}

export function calculateMolarity(
  input: MolarityInput,
): MolarityResult | { ok: false; error: MolarityError } {
  const { solveFor, mass, massUnit, molarity, molarityUnit, volume, volumeUnit, mw } = input;

  let massG = mass * MASS_TO_G[massUnit];
  let molarityM = molarity * MOLARITY_TO_M[molarityUnit];
  let volumeL = volume * VOLUME_TO_L[volumeUnit];
  let mwVal = mw;

  if (solveFor !== 'mass' && !Number.isFinite(massG)) return { ok: false, error: 'invalidInput' };
  if (solveFor !== 'molarity' && !Number.isFinite(molarityM)) return { ok: false, error: 'invalidInput' };
  if (solveFor !== 'volume' && !Number.isFinite(volumeL)) return { ok: false, error: 'invalidInput' };
  if (solveFor !== 'mw' && !Number.isFinite(mwVal)) return { ok: false, error: 'invalidInput' };

  if (solveFor !== 'mass' && massG <= 0) return { ok: false, error: 'invalidInput' };
  if (solveFor !== 'molarity' && molarityM <= 0) return { ok: false, error: 'invalidInput' };
  if (solveFor !== 'volume' && volumeL <= 0) return { ok: false, error: 'invalidInput' };
  if (solveFor !== 'mw' && mwVal <= 0) return { ok: false, error: 'invalidInput' };

  if (solveFor === 'mass') {
    massG = molarityM * volumeL * mwVal;
  } else if (solveFor === 'molarity') {
    molarityM = massG / (mwVal * volumeL);
  } else if (solveFor === 'volume') {
    volumeL = massG / (mwVal * molarityM);
  } else {
    mwVal = massG / (molarityM * volumeL);
  }

  if (
    !isValidPositive(massG, MAX_MASS_G) ||
    !isValidPositive(molarityM, MAX_MOLARITY_M) ||
    !isValidPositive(volumeL, MAX_VOLUME_L) ||
    !isValidPositive(mwVal, MAX_MW)
  ) {
    return { ok: false, error: 'outOfBounds' };
  }

  const moles = massG / mwVal;
  const gPerL = massG / volumeL;
  const pctWV = gPerL / 10;
  const ppm = gPerL * 1000;

  return {
    ok: true,
    solveFor,
    massG,
    molarityM,
    volumeL,
    mw: mwVal,
    moles,
    massInUnit: massG / MASS_TO_G[massUnit],
    molarityInUnit: molarityM / MOLARITY_TO_M[molarityUnit],
    volumeInUnit: volumeL / VOLUME_TO_L[volumeUnit],
    massUnit,
    molarityUnit,
    volumeUnit,
    gPerL,
    pctWV,
    ppm,
    initialDissolveVolL: volumeL * 0.8,
  };
}

// ---------------------------------------------------------------------------
// Mode 2: Dilution (C1 * V1 = C2 * V2)
// ---------------------------------------------------------------------------

export interface DilutionInput {
  solveFor: DilutionSolveFor;
  c1: number;
  c1Unit: MolarityUnit;
  v1: number;
  v1Unit: VolumeUnit;
  c2: number;
  c2Unit: MolarityUnit;
  v2: number;
  v2Unit: VolumeUnit;
  isAcid?: boolean;
}

export type DilutionError = 'invalidInput' | 'outOfBounds' | 'impossibleDilution';

export interface DilutionResult {
  ok: true;
  solveFor: DilutionSolveFor;
  c1M: number;
  v1L: number;
  c2M: number;
  v2L: number;
  diluentL: number;
  dilutionFactor: number;
  stockFraction: number;
  diluentFraction: number;
  c1InUnit: number;
  v1InUnit: number;
  c2InUnit: number;
  v2InUnit: number;
  c1Unit: MolarityUnit;
  v1Unit: VolumeUnit;
  c2Unit: MolarityUnit;
  v2Unit: VolumeUnit;
  acidWarning: boolean;
}

export function calculateDilution(
  input: DilutionInput,
): DilutionResult | { ok: false; error: DilutionError } {
  const { solveFor, c1, c1Unit, v1, v1Unit, c2, c2Unit, v2, v2Unit, isAcid = false } = input;

  let c1M = c1 * MOLARITY_TO_M[c1Unit];
  let v1L = v1 * VOLUME_TO_L[v1Unit];
  let c2M = c2 * MOLARITY_TO_M[c2Unit];
  let v2L = v2 * VOLUME_TO_L[v2Unit];

  if (solveFor !== 'c1' && (!Number.isFinite(c1M) || c1M <= 0)) {
    return { ok: false, error: 'invalidInput' };
  }
  if (solveFor !== 'v1' && (!Number.isFinite(v1L) || v1L <= 0)) {
    return { ok: false, error: 'invalidInput' };
  }
  if (solveFor !== 'c2' && (!Number.isFinite(c2M) || c2M <= 0)) {
    return { ok: false, error: 'invalidInput' };
  }
  if (solveFor !== 'v2' && (!Number.isFinite(v2L) || v2L <= 0)) {
    return { ok: false, error: 'invalidInput' };
  }

  if (solveFor === 'c1') {
    c1M = (c2M * v2L) / v1L;
  } else if (solveFor === 'v1') {
    v1L = (c2M * v2L) / c1M;
  } else if (solveFor === 'c2') {
    c2M = (c1M * v1L) / v2L;
  } else {
    v2L = (c1M * v1L) / c2M;
  }

  if (
    !isValidPositive(c1M, MAX_MOLARITY_M) ||
    !isValidPositive(c2M, MAX_MOLARITY_M) ||
    !isValidPositive(v1L, MAX_VOLUME_L) ||
    !isValidPositive(v2L, MAX_VOLUME_L)
  ) {
    return { ok: false, error: 'outOfBounds' };
  }

  // Allow tiny floating-point equality tolerance (e.g. C1 == C2).
  if (c2M > c1M * (1 + 1e-12) || v1L > v2L * (1 + 1e-12)) {
    return { ok: false, error: 'impossibleDilution' };
  }

  const diluentL = Math.max(0, v2L - v1L);
  const dilutionFactor = c1M / c2M;
  const stockFraction = Math.min(1, Math.max(0, v1L / v2L));
  const diluentFraction = Math.max(0, 1 - stockFraction);
  const acidWarning = Boolean(isAcid) && c1M >= 1;

  return {
    ok: true,
    solveFor,
    c1M,
    v1L,
    c2M,
    v2L,
    diluentL,
    dilutionFactor,
    stockFraction,
    diluentFraction,
    c1InUnit: c1M / MOLARITY_TO_M[c1Unit],
    v1InUnit: v1L / VOLUME_TO_L[v1Unit],
    c2InUnit: c2M / MOLARITY_TO_M[c2Unit],
    v2InUnit: v2L / VOLUME_TO_L[v2Unit],
    c1Unit,
    v1Unit,
    c2Unit,
    v2Unit,
    acidWarning,
  };
}

// ---------------------------------------------------------------------------
// Mode 3: Serial Dilution Builder
// ---------------------------------------------------------------------------

export interface SerialDilutionInput {
  stockConc: number;
  stockUnit: MolarityUnit;
  dilutionFactor: number;
  tubeVolume: number;
  tubeVolumeUnit: VolumeUnit;
  numTubes: number;
}

export type SerialError = 'invalidInput' | 'outOfBounds';

export interface SerialTubeStep {
  tube: number;
  sourceTube: number | null; // null = Stock C0
  transferVolL: number;
  diluentVolL: number;
  prepVolL: number;
  finalVolL: number;
  concentrationM: number;
  cumulativeFold: number;
}

export interface SerialDilutionResult {
  ok: true;
  stockConcM: number;
  stockUnit: MolarityUnit;
  dilutionFactor: number;
  tubeVolumeL: number;
  tubeVolumeUnit: VolumeUnit;
  numTubes: number;
  transferVolL: number;
  diluentVolL: number;
  prepVolL: number;
  totalStockNeededL: number;
  totalDiluentNeededL: number;
  steps: SerialTubeStep[];
}

export function calculateSerialDilution(
  input: SerialDilutionInput,
): SerialDilutionResult | { ok: false; error: SerialError } {
  const { stockConc, stockUnit, dilutionFactor, tubeVolume, tubeVolumeUnit, numTubes } = input;

  const stockConcM = stockConc * MOLARITY_TO_M[stockUnit];
  const tubeVolumeL = tubeVolume * VOLUME_TO_L[tubeVolumeUnit];

  if (
    !Number.isFinite(stockConcM) ||
    stockConcM <= 0 ||
    !Number.isFinite(dilutionFactor) ||
    dilutionFactor <= 1 ||
    !Number.isFinite(tubeVolumeL) ||
    tubeVolumeL <= 0 ||
    !Number.isInteger(numTubes) ||
    numTubes < MIN_SERIAL_TUBES
  ) {
    return { ok: false, error: 'invalidInput' };
  }

  if (
    stockConcM > MAX_MOLARITY_M ||
    dilutionFactor > MAX_SERIAL_FACTOR ||
    tubeVolumeL > MAX_VOLUME_L ||
    numTubes > MAX_SERIAL_TUBES
  ) {
    return { ok: false, error: 'outOfBounds' };
  }

  // Standard serial dilution: pre-fill each tube with tubeVolumeL of diluent,
  // transfer tubeVolumeL / (DF - 1) sequentially, leaving exactly tubeVolumeL per tube.
  const transferVolL = tubeVolumeL / (dilutionFactor - 1);
  const diluentVolL = tubeVolumeL;
  const prepVolL = diluentVolL + transferVolL;

  const steps: SerialTubeStep[] = [];
  for (let i = 1; i <= numTubes; i += 1) {
    const cumulativeFold = Math.pow(dilutionFactor, i);
    const concentrationM = stockConcM / cumulativeFold;
    steps.push({
      tube: i,
      sourceTube: i === 1 ? null : i - 1,
      transferVolL,
      diluentVolL,
      prepVolL,
      finalVolL: tubeVolumeL,
      concentrationM,
      cumulativeFold,
    });
  }

  return {
    ok: true,
    stockConcM,
    stockUnit,
    dilutionFactor,
    tubeVolumeL,
    tubeVolumeUnit,
    numTubes,
    transferVolL,
    diluentVolL,
    prepVolL,
    totalStockNeededL: transferVolL,
    totalDiluentNeededL: diluentVolL * numTubes,
    steps,
  };
}

function escapeCsvCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

export function buildSerialDilutionCsv(
  headers: readonly string[],
  rows: readonly (readonly string[])[],
): string {
  const lines = [headers, ...rows].map((row) => row.map(escapeCsvCell).join(','));
  return lines.join('\r\n') + '\r\n';
}

// ---------------------------------------------------------------------------
// Mode 4: Concentrated Stock (Density * % w/w) & % / ppm <-> Molarity
// ---------------------------------------------------------------------------

export interface StockAcidInput {
  densityGml: number;
  purityPct: number;
  mw: number;
  targetMolarity?: number;
  targetMolarityUnit?: MolarityUnit;
  targetVolume?: number;
  targetVolumeUnit?: VolumeUnit;
}

export type StockError = 'invalidInput' | 'outOfBounds';

export interface StockAcidResult {
  ok: true;
  molarityM: number;
  gPerL: number;
  pctWV: number;
  ppm: number;
  molPerKgSolution: number;
  mlPer1LOf1M: number;
  targetStockVolMl: number | null;
  targetDiluentVolMl: number | null;
  impossibleTarget: boolean;
}

export function calculateStockAcid(
  input: StockAcidInput,
): StockAcidResult | { ok: false; error: StockError } {
  const { densityGml, purityPct, mw } = input;

  if (
    !Number.isFinite(densityGml) ||
    densityGml <= 0 ||
    !Number.isFinite(purityPct) ||
    purityPct <= 0 ||
    purityPct > 100 ||
    !Number.isFinite(mw) ||
    mw <= 0
  ) {
    return { ok: false, error: 'invalidInput' };
  }

  if (densityGml > MAX_DENSITY_GML || mw > MAX_MW) {
    return { ok: false, error: 'outOfBounds' };
  }

  // Mass of solute in 1 L (1000 mL) = density * 1000 * (purity / 100) = density * 10 * purity
  const gPerL = densityGml * 10 * purityPct;
  const molarityM = gPerL / mw;
  const pctWV = gPerL / 10;
  const ppm = gPerL * 1000;
  const molPerKgSolution = (purityPct * 10) / mw;
  const mlPer1LOf1M = 1000 / molarityM;

  let targetStockVolMl: number | null = null;
  let targetDiluentVolMl: number | null = null;
  let impossibleTarget = false;

  if (
    input.targetMolarity !== undefined &&
    input.targetVolume !== undefined &&
    input.targetMolarityUnit !== undefined &&
    input.targetVolumeUnit !== undefined &&
    Number.isFinite(input.targetMolarity) &&
    Number.isFinite(input.targetVolume) &&
    input.targetMolarity > 0 &&
    input.targetVolume > 0
  ) {
    const targetM = input.targetMolarity * MOLARITY_TO_M[input.targetMolarityUnit];
    const targetL = input.targetVolume * VOLUME_TO_L[input.targetVolumeUnit];
    if (targetM > molarityM * (1 + 1e-12)) {
      impossibleTarget = true;
    } else {
      const stockL = (targetM * targetL) / molarityM;
      targetStockVolMl = stockL * 1000;
      targetDiluentVolMl = Math.max(0, (targetL - stockL) * 1000);
    }
  }

  return {
    ok: true,
    molarityM,
    gPerL,
    pctWV,
    ppm,
    molPerKgSolution,
    mlPer1LOf1M,
    targetStockVolMl,
    targetDiluentVolMl,
    impossibleTarget,
  };
}

export interface ConcentrationConvertInput {
  kind: ConcentrationInputKind;
  value: number;
  molarityUnit?: MolarityUnit;
  mw: number;
  densityGml?: number;
}

export interface ConcentrationConvertResult {
  ok: true;
  molarityM: number;
  gPerL: number;
  mgPerMl: number;
  pctWV: number;
  pctVV: number | null;
  ppm: number;
  ppb: number;
}

export function convertConcentrations(
  input: ConcentrationConvertInput,
): ConcentrationConvertResult | { ok: false; error: StockError } {
  const { kind, value, mw } = input;
  const densityGml = input.densityGml;

  if (!Number.isFinite(value) || value <= 0 || !Number.isFinite(mw) || mw <= 0) {
    return { ok: false, error: 'invalidInput' };
  }
  if (mw > MAX_MW) return { ok: false, error: 'outOfBounds' };

  if (kind === 'pctVV') {
    if (value > 100 || !densityGml || !Number.isFinite(densityGml) || densityGml <= 0 || densityGml > MAX_DENSITY_GML) {
      return { ok: false, error: 'invalidInput' };
    }
  }
  if (kind === 'pctWV' && value > 1000) {
    return { ok: false, error: 'outOfBounds' };
  }

  let gPerL = 0;
  let pctVV: number | null = null;

  if (kind === 'molarity') {
    const unit = input.molarityUnit ?? 'M';
    const molarM = value * MOLARITY_TO_M[unit];
    if (molarM > MAX_MOLARITY_M) return { ok: false, error: 'outOfBounds' };
    gPerL = molarM * mw;
  } else if (kind === 'pctWV') {
    gPerL = value * 10;
  } else if (kind === 'pctVV') {
    pctVV = value;
    gPerL = value * (densityGml as number) * 10;
  } else if (kind === 'ppm') {
    gPerL = value / 1000;
  } else {
    gPerL = value;
  }

  const molarityM = gPerL / mw;
  if (!isValidPositive(molarityM, MAX_MOLARITY_M)) {
    return { ok: false, error: 'outOfBounds' };
  }

  if (pctVV === null && densityGml && Number.isFinite(densityGml) && densityGml > 0) {
    pctVV = gPerL / (densityGml * 10);
  }

  return {
    ok: true,
    molarityM,
    gPerL,
    mgPerMl: gPerL,
    pctWV: gPerL / 10,
    pctVV,
    ppm: gPerL * 1000,
    ppb: gPerL * 1_000_000,
  };
}

/** Formats chemistry numbers cleanly across huge dynamic ranges (pM to 100 M). */
export function formatChemValue(value: number, maxSigFigs = 4): string {
  if (!Number.isFinite(value)) return '—';
  if (value === 0) return '0';
  const abs = Math.abs(value);
  if (abs >= 1e5 || abs < 1e-3) {
    return Number(value.toPrecision(maxSigFigs)).toExponential(Math.max(1, maxSigFigs - 1));
  }
  const decimals = Math.max(0, maxSigFigs - 1 - Math.floor(Math.log10(abs)));
  return Number(value.toFixed(Math.min(6, decimals))).toString();
}

export const DEFAULT_MOLARITY_INPUT: MolarityInput = {
  solveFor: 'mass',
  mass: 58.44,
  massUnit: 'g',
  molarity: 1,
  molarityUnit: 'M',
  volume: 1,
  volumeUnit: 'L',
  mw: 58.44,
};

export const DEFAULT_DILUTION_INPUT: DilutionInput = {
  solveFor: 'v1',
  c1: 10,
  c1Unit: 'M',
  v1: 10,
  v1Unit: 'mL',
  c2: 1,
  c2Unit: 'M',
  v2: 100,
  v2Unit: 'mL',
  isAcid: false,
};

export const DEFAULT_SERIAL_INPUT: SerialDilutionInput = {
  stockConc: 1,
  stockUnit: 'M',
  dilutionFactor: 10,
  tubeVolume: 9,
  tubeVolumeUnit: 'mL',
  numTubes: 6,
};

export const DEFAULT_STOCK_INPUT: StockAcidInput = {
  densityGml: 1.19,
  purityPct: 37,
  mw: 36.46,
  targetMolarity: 1,
  targetMolarityUnit: 'M',
  targetVolume: 1,
  targetVolumeUnit: 'L',
};

export const DEFAULT_CONVERT_INPUT: ConcentrationConvertInput = {
  kind: 'pctWV',
  value: 5.844,
  molarityUnit: 'M',
  mw: 58.44,
  densityGml: 1,
};
