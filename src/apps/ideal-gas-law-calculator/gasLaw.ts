/**
 * Pure TypeScript Ideal Gas Law (PV = nRT), Van der Waals real-gas, and Combined Gas Law solver.
 * Zero React, DOM, fetch, or storage imports so Node 24 can execute unit tests directly.
 */

export const R_SI = 8.31446261815324; // Exact J / (mol·K) per 2019 SI redefinition

export const PRESSURE_UNITS = ['atm', 'kPa', 'bar', 'Pa', 'mmHg', 'psi'] as const;
export type PressureUnit = (typeof PRESSURE_UNITS)[number];

export const VOLUME_UNITS = ['L', 'mL', 'm3', 'ft3', 'gal'] as const;
export type VolumeUnit = (typeof VOLUME_UNITS)[number];

export const TEMPERATURE_UNITS = ['K', 'C', 'F'] as const;
export type TemperatureUnit = (typeof TEMPERATURE_UNITS)[number];

export const PRESSURE_SYMBOLS: Record<PressureUnit, string> = {
  atm: 'atm',
  kPa: 'kPa',
  bar: 'bar',
  Pa: 'Pa',
  mmHg: 'mmHg',
  psi: 'psi',
};

export const VOLUME_SYMBOLS: Record<VolumeUnit, string> = {
  L: 'L',
  mL: 'mL',
  m3: 'm³',
  ft3: 'ft³',
  gal: 'gal',
};

export const TEMPERATURE_SYMBOLS: Record<TemperatureUnit, string> = {
  K: 'K',
  C: '°C',
  F: '°F',
};

/** Exact conversion factors to Pascals (Pa) */
export const PA_PER_UNIT: Record<PressureUnit, number> = {
  Pa: 1,
  kPa: 1_000,
  bar: 100_000,
  atm: 101_325,
  mmHg: 101_325 / 760,
  psi: 6_894.757293168361, // 0.45359237 * 9.80665 / 0.0254^2
};

/** Exact conversion factors to cubic meters (m³) */
export const M3_PER_UNIT: Record<VolumeUnit, number> = {
  m3: 1,
  L: 0.001,
  mL: 0.000001,
  ft3: 0.028316846592, // 0.3048^3
  gal: 0.003785411784, // US liquid gallon: 231 * 0.0254^3
};

export const GAS_IDS = ['N2', 'O2', 'CO2', 'He', 'H2', 'CH4', 'Ar', 'air'] as const;
export type GasId = (typeof GAS_IDS)[number];

export interface GasSpec {
  id: GasId;
  formula: string;
  molarMassGPerMol: number; // g/mol (IUPAC)
  vdwA_L2Bar: number; // L²·bar/mol² (CRC Handbook)
  vdwB_L: number; // L/mol (CRC Handbook)
  vdwA_SI: number; // Pa·m⁶/mol² = L²·bar/mol² * 0.1
  vdwB_SI: number; // m³/mol = L/mol * 0.001
  criticalTempK: number; // K (pseudo-critical for dry air)
}

function makeGas(
  id: GasId,
  formula: string,
  molarMassGPerMol: number,
  vdwA_L2Bar: number,
  vdwB_L: number,
  criticalTempK: number,
): GasSpec {
  return {
    id,
    formula,
    molarMassGPerMol,
    vdwA_L2Bar,
    vdwB_L,
    vdwA_SI: vdwA_L2Bar * 0.1,
    vdwB_SI: vdwB_L * 0.001,
    criticalTempK,
  };
}

export const GASES: readonly GasSpec[] = [
  makeGas('N2', 'N₂', 28.0134, 1.37, 0.0387, 126.19),
  makeGas('O2', 'O₂', 31.9988, 1.382, 0.03186, 154.58),
  makeGas('CO2', 'CO₂', 44.0095, 3.658, 0.04286, 304.13),
  makeGas('He', 'He', 4.002602, 0.0346, 0.0238, 5.195),
  makeGas('H2', 'H₂', 2.01588, 0.2453, 0.02651, 33.15),
  makeGas('CH4', 'CH₄', 16.0425, 2.303, 0.04301, 190.56),
  makeGas('Ar', 'Ar', 39.948, 1.355, 0.03201, 150.86),
  makeGas('air', 'Air', 28.9654, 1.358, 0.0364, 132.53),
];

export const GAS_BY_ID: Record<GasId, GasSpec> = {
  N2: GASES[0],
  O2: GASES[1],
  CO2: GASES[2],
  He: GASES[3],
  H2: GASES[4],
  CH4: GASES[5],
  Ar: GASES[6],
  air: GASES[7],
};

export type CalcMode = 'ideal' | 'vdw' | 'combined';
export type IdealSolveFor = 'P' | 'V' | 'n' | 'T';
export type CombinedSolveFor = 'P1' | 'V1' | 'T1' | 'P2' | 'V2' | 'T2';

export type ReferenceStateId = 'stp_atm' | 'stp_bar' | 'ntp' | 'satp';

export interface ReferenceState {
  id: ReferenceStateId;
  pressure: number;
  pressureUnit: PressureUnit;
  temperature: number;
  temperatureUnit: TemperatureUnit;
  molarVolumeL: number;
}

export const REFERENCE_STATES: readonly ReferenceState[] = [
  { id: 'stp_atm', pressure: 1, pressureUnit: 'atm', temperature: 0, temperatureUnit: 'C', molarVolumeL: 22.4139695 },
  { id: 'stp_bar', pressure: 1, pressureUnit: 'bar', temperature: 0, temperatureUnit: 'C', molarVolumeL: 22.7109546 },
  { id: 'ntp', pressure: 1, pressureUnit: 'atm', temperature: 20, temperatureUnit: 'C', molarVolumeL: 24.05509 },
  { id: 'satp', pressure: 1, pressureUnit: 'bar', temperature: 25, temperatureUnit: 'C', molarVolumeL: 24.78957 },
];

export type LabPresetId = 'stp1mol' | 'scuba200' | 'co2Cylinder' | 'weatherBalloon';

export interface IdealGasInput {
  solveFor: IdealSolveFor;
  pressure: number;
  pressureUnit: PressureUnit;
  volume: number;
  volumeUnit: VolumeUnit;
  moles: number;
  temperature: number;
  temperatureUnit: TemperatureUnit;
  gasId: GasId;
}

export interface CombinedGasInput {
  solveFor: CombinedSolveFor;
  p1: number;
  v1: number;
  t1: number;
  p2: number;
  v2: number;
  t2: number;
  pressureUnit: PressureUnit;
  volumeUnit: VolumeUnit;
  temperatureUnit: TemperatureUnit;
  gasId: GasId;
}

export interface LabPreset {
  id: LabPresetId;
  mode: CalcMode;
  ideal?: Partial<IdealGasInput>;
  combined?: Partial<CombinedGasInput>;
}

export const LAB_PRESETS: readonly LabPreset[] = [
  {
    id: 'stp1mol',
    mode: 'ideal',
    ideal: {
      solveFor: 'V',
      pressure: 1,
      pressureUnit: 'atm',
      volume: 22.414,
      volumeUnit: 'L',
      moles: 1,
      temperature: 273.15,
      temperatureUnit: 'K',
      gasId: 'N2',
    },
  },
  {
    id: 'scuba200',
    mode: 'ideal',
    ideal: {
      solveFor: 'n',
      pressure: 200,
      pressureUnit: 'bar',
      volume: 11.1,
      volumeUnit: 'L',
      moles: 91.08,
      temperature: 20,
      temperatureUnit: 'C',
      gasId: 'air',
    },
  },
  {
    id: 'co2Cylinder',
    mode: 'vdw',
    ideal: {
      solveFor: 'P',
      pressure: 123.95,
      pressureUnit: 'bar',
      volume: 20,
      volumeUnit: 'L',
      moles: 100,
      temperature: 25,
      temperatureUnit: 'C',
      gasId: 'CO2',
    },
  },
  {
    id: 'weatherBalloon',
    mode: 'combined',
    combined: {
      solveFor: 'V2',
      p1: 1,
      v1: 5,
      t1: 20,
      p2: 0.05,
      v2: 76.12,
      t2: -50,
      pressureUnit: 'atm',
      volumeUnit: 'L',
      temperatureUnit: 'C',
      gasId: 'He',
    },
  },
];

export const DEFAULT_IDEAL_INPUT: IdealGasInput = {
  solveFor: 'V',
  pressure: 1,
  pressureUnit: 'atm',
  volume: 22.414,
  volumeUnit: 'L',
  moles: 1,
  temperature: 273.15,
  temperatureUnit: 'K',
  gasId: 'N2',
};

export const DEFAULT_COMBINED_INPUT: CombinedGasInput = {
  solveFor: 'V2',
  p1: 1,
  v1: 5,
  t1: 20,
  p2: 0.05,
  v2: 76.14,
  t2: -50,
  pressureUnit: 'atm',
  volumeUnit: 'L',
  temperatureUnit: 'C',
  gasId: 'He',
};

// Bounds to guard against absurd floating point overflow or NaN
export const MAX_PRESSURE_PA = 1e12; // 10 million bar
export const MAX_VOLUME_M3 = 1e9;
export const MAX_MOLES = 1e12;
export const MAX_TEMP_K = 1e7;

export function toPascals(value: number, unit: PressureUnit): number {
  return value * PA_PER_UNIT[unit];
}

export function fromPascals(pa: number, unit: PressureUnit): number {
  return pa / PA_PER_UNIT[unit];
}

export function toCubicMeters(value: number, unit: VolumeUnit): number {
  return value * M3_PER_UNIT[unit];
}

export function fromCubicMeters(m3: number, unit: VolumeUnit): number {
  return m3 / M3_PER_UNIT[unit];
}

export function toKelvin(value: number, unit: TemperatureUnit): number {
  if (unit === 'K') return value;
  if (unit === 'C') return value + 273.15;
  return (value - 32) * (5 / 9) + 273.15;
}

export function fromKelvin(k: number, unit: TemperatureUnit): number {
  if (unit === 'K') return k;
  if (unit === 'C') return k - 273.15;
  return (k - 273.15) * (9 / 5) + 32;
}

/** Exact gas constant R expressed in chosen (pressureUnit · volumeUnit) / (mol · K) */
export function gasConstantInUnits(pressureUnit: PressureUnit, volumeUnit: VolumeUnit): number {
  return R_SI / (PA_PER_UNIT[pressureUnit] * M3_PER_UNIT[volumeUnit]);
}

export type GasLawErrorCode =
  | 'invalidNumber'
  | 'nonPositivePressure'
  | 'nonPositiveVolume'
  | 'nonPositiveMoles'
  | 'belowAbsoluteZero'
  | 'outOfRange'
  | 'excludedVolume';

export type CalcResult<T> = { ok: true; data: T } | { ok: false; error: GasLawErrorCode; field?: string };

export interface AllPressureUnits {
  atm: number;
  kPa: number;
  bar: number;
  Pa: number;
  mmHg: number;
  psi: number;
}

export interface AllVolumeUnits {
  L: number;
  mL: number;
  m3: number;
  ft3: number;
  gal: number;
}

export interface AllTemperatureUnits {
  K: number;
  C: number;
  F: number;
}

export function convertAllPressures(pa: number): AllPressureUnits {
  return {
    atm: fromPascals(pa, 'atm'),
    kPa: fromPascals(pa, 'kPa'),
    bar: fromPascals(pa, 'bar'),
    Pa: pa,
    mmHg: fromPascals(pa, 'mmHg'),
    psi: fromPascals(pa, 'psi'),
  };
}

export function convertAllVolumes(m3: number): AllVolumeUnits {
  return {
    L: fromCubicMeters(m3, 'L'),
    mL: fromCubicMeters(m3, 'mL'),
    m3,
    ft3: fromCubicMeters(m3, 'ft3'),
    gal: fromCubicMeters(m3, 'gal'),
  };
}

export function convertAllTemperatures(k: number): AllTemperatureUnits {
  return {
    K: k,
    C: fromKelvin(k, 'C'),
    F: fromKelvin(k, 'F'),
  };
}

export interface IdealGasOutput {
  solveFor: IdealSolveFor;
  pressurePa: number;
  volumeM3: number;
  moles: number;
  temperatureK: number;
  pressureInUnit: number;
  volumeInUnit: number;
  temperatureInUnit: number;
  rInUnits: number;
  pressures: AllPressureUnits;
  volumes: AllVolumeUnits;
  temperatures: AllTemperatureUnits;
  gas: GasSpec;
  massG: number;
  massKg: number;
  densityGPerL: number;
  densityKgPerM3: number;
  molarVolumeLPerMol: number;
  rmsSpeedMs: number; // sqrt(3RT/M)
}

function validatePositive(value: number, max: number, field: string, errCode: GasLawErrorCode): CalcResult<number> {
  if (!Number.isFinite(value)) return { ok: false, error: 'invalidNumber', field };
  if (value <= 0) return { ok: false, error: errCode, field };
  if (value > max) return { ok: false, error: 'outOfRange', field };
  return { ok: true, data: value };
}

export function solveIdealGas(input: IdealGasInput): CalcResult<IdealGasOutput> {
  const { solveFor, pressureUnit, volumeUnit, temperatureUnit, gasId } = input;
  const gas = GAS_BY_ID[gasId];

  let pPa = 0;
  let vM3 = 0;
  let n = 0;
  let tK = 0;

  if (solveFor !== 'P') {
    const rawPa = toPascals(input.pressure, pressureUnit);
    const check = validatePositive(rawPa, MAX_PRESSURE_PA, 'P', 'nonPositivePressure');
    if (!check.ok) return check;
    pPa = check.data;
  }

  if (solveFor !== 'V') {
    const rawM3 = toCubicMeters(input.volume, volumeUnit);
    const check = validatePositive(rawM3, MAX_VOLUME_M3, 'V', 'nonPositiveVolume');
    if (!check.ok) return check;
    vM3 = check.data;
  }

  if (solveFor !== 'n') {
    const check = validatePositive(input.moles, MAX_MOLES, 'n', 'nonPositiveMoles');
    if (!check.ok) return check;
    n = check.data;
  }

  if (solveFor !== 'T') {
    const rawK = toKelvin(input.temperature, temperatureUnit);
    const check = validatePositive(rawK, MAX_TEMP_K, 'T', 'belowAbsoluteZero');
    if (!check.ok) return check;
    tK = check.data;
  }

  switch (solveFor) {
    case 'P':
      pPa = (n * R_SI * tK) / vM3;
      break;
    case 'V':
      vM3 = (n * R_SI * tK) / pPa;
      break;
    case 'n':
      n = (pPa * vM3) / (R_SI * tK);
      break;
    case 'T':
      tK = (pPa * vM3) / (n * R_SI);
      break;
  }

  if (!Number.isFinite(pPa) || !Number.isFinite(vM3) || !Number.isFinite(n) || !Number.isFinite(tK)) {
    return { ok: false, error: 'outOfRange', field: solveFor };
  }
  if (pPa <= 0 || vM3 <= 0 || n <= 0 || tK <= 0) {
    return { ok: false, error: 'outOfRange', field: solveFor };
  }

  const massG = n * gas.molarMassGPerMol;
  const massKg = massG / 1000;
  const volumeL = fromCubicMeters(vM3, 'L');
  const densityGPerL = massG / volumeL;
  const densityKgPerM3 = massKg / vM3;
  const molarVolumeLPerMol = volumeL / n;
  const molarMassKgPerMol = gas.molarMassGPerMol / 1000;
  const rmsSpeedMs = Math.sqrt((3 * R_SI * tK) / molarMassKgPerMol);

  return {
    ok: true,
    data: {
      solveFor,
      pressurePa: pPa,
      volumeM3: vM3,
      moles: n,
      temperatureK: tK,
      pressureInUnit: fromPascals(pPa, pressureUnit),
      volumeInUnit: fromCubicMeters(vM3, volumeUnit),
      temperatureInUnit: fromKelvin(tK, temperatureUnit),
      rInUnits: gasConstantInUnits(pressureUnit, volumeUnit),
      pressures: convertAllPressures(pPa),
      volumes: convertAllVolumes(vM3),
      temperatures: convertAllTemperatures(tK),
      gas,
      massG,
      massKg,
      densityGPerL,
      densityKgPerM3,
      molarVolumeLPerMol,
      rmsSpeedMs,
    },
  };
}

export type DeviationRegime = 'ideal' | 'attraction' | 'repulsion' | 'subcritical';

export interface VanDerWaalsOutput {
  gas: GasSpec;
  moles: number;
  volumeM3: number;
  volumeL: number;
  temperatureK: number;
  idealPressurePa: number;
  realPressurePa: number;
  repulsiveTermPa: number; // nRT / (V - nb)
  attractiveTermPa: number; // a(n/V)²
  excludedVolumeL: number; // nb
  freeVolumeL: number; // V - nb
  deltaPa: number; // P_vdw - P_ideal
  percentDeviation: number; // ((P_vdw - P_ideal) / P_ideal) * 100
  compressibilityZ: number; // P_vdw / P_ideal
  regime: DeviationRegime;
  idealPressures: AllPressureUnits;
  realPressures: AllPressureUnits;
}

export function calculateVanDerWaals(params: {
  moles: number;
  volume: number;
  volumeUnit: VolumeUnit;
  temperature: number;
  temperatureUnit: TemperatureUnit;
  gasId: GasId;
}): CalcResult<VanDerWaalsOutput> {
  const { volumeUnit, temperatureUnit, gasId } = params;
  const gas = GAS_BY_ID[gasId];

  const nCheck = validatePositive(params.moles, MAX_MOLES, 'n', 'nonPositiveMoles');
  if (!nCheck.ok) return nCheck;
  const vCheck = validatePositive(toCubicMeters(params.volume, volumeUnit), MAX_VOLUME_M3, 'V', 'nonPositiveVolume');
  if (!vCheck.ok) return vCheck;
  const tCheck = validatePositive(toKelvin(params.temperature, temperatureUnit), MAX_TEMP_K, 'T', 'belowAbsoluteZero');
  if (!tCheck.ok) return tCheck;

  const n = nCheck.data;
  const vM3 = vCheck.data;
  const tK = tCheck.data;

  const nbM3 = n * gas.vdwB_SI;
  if (vM3 <= nbM3) {
    return { ok: false, error: 'excludedVolume', field: 'V' };
  }

  const idealPressurePa = (n * R_SI * tK) / vM3;
  const repulsiveTermPa = (n * R_SI * tK) / (vM3 - nbM3);
  const densityMolM3 = n / vM3;
  const attractiveTermPa = gas.vdwA_SI * densityMolM3 * densityMolM3;
  const realPressurePa = repulsiveTermPa - attractiveTermPa;

  if (!Number.isFinite(realPressurePa) || !Number.isFinite(idealPressurePa)) {
    return { ok: false, error: 'outOfRange' };
  }

  const deltaPa = realPressurePa - idealPressurePa;
  const percentDeviation = (deltaPa / idealPressurePa) * 100;
  const compressibilityZ = realPressurePa / idealPressurePa;

  let regime: DeviationRegime = 'ideal';
  if (realPressurePa <= 0) {
    regime = 'subcritical';
  } else if (Math.abs(percentDeviation) >= 1) {
    regime = compressibilityZ < 1 ? 'attraction' : 'repulsion';
  }

  return {
    ok: true,
    data: {
      gas,
      moles: n,
      volumeM3: vM3,
      volumeL: fromCubicMeters(vM3, 'L'),
      temperatureK: tK,
      idealPressurePa,
      realPressurePa,
      repulsiveTermPa,
      attractiveTermPa,
      excludedVolumeL: fromCubicMeters(nbM3, 'L'),
      freeVolumeL: fromCubicMeters(vM3 - nbM3, 'L'),
      deltaPa,
      percentDeviation,
      compressibilityZ,
      regime,
      idealPressures: convertAllPressures(idealPressurePa),
      realPressures: convertAllPressures(realPressurePa),
    },
  };
}

export interface GasComparisonRow {
  gas: GasSpec;
  ok: boolean;
  realPressurePa: number;
  percentDeviation: number;
  compressibilityZ: number;
  regime: DeviationRegime;
}

export function compareAllGasesVdw(params: {
  moles: number;
  volume: number;
  volumeUnit: VolumeUnit;
  temperature: number;
  temperatureUnit: TemperatureUnit;
}): GasComparisonRow[] {
  return GASES.map((gas) => {
    const res = calculateVanDerWaals({ ...params, gasId: gas.id });
    if (!res.ok) {
      return {
        gas,
        ok: false,
        realPressurePa: Number.NaN,
        percentDeviation: Number.NaN,
        compressibilityZ: Number.NaN,
        regime: 'subcritical',
      };
    }
    return {
      gas,
      ok: true,
      realPressurePa: res.data.realPressurePa,
      percentDeviation: res.data.percentDeviation,
      compressibilityZ: res.data.compressibilityZ,
      regime: res.data.regime,
    };
  });
}

export type NamedGasLaw = 'combined' | 'boyle' | 'charles' | 'gayLussac';

export interface CombinedGasOutput {
  solveFor: CombinedSolveFor;
  p1Pa: number;
  v1M3: number;
  t1K: number;
  p2Pa: number;
  v2M3: number;
  t2K: number;
  p1InUnit: number;
  v1InUnit: number;
  t1InUnit: number;
  p2InUnit: number;
  v2InUnit: number;
  t2InUnit: number;
  moles: number;
  massG: number;
  gas: GasSpec;
  pressureRatio: number; // P2 / P1
  volumeRatio: number; // V2 / V1
  tempRatio: number; // T2 / T1
  namedLaw: NamedGasLaw;
  solvedPressures?: AllPressureUnits;
  solvedVolumes?: AllVolumeUnits;
  solvedTemperatures?: AllTemperatureUnits;
}

export function solveCombinedGas(input: CombinedGasInput): CalcResult<CombinedGasOutput> {
  const { solveFor, pressureUnit, volumeUnit, temperatureUnit, gasId } = input;
  const gas = GAS_BY_ID[gasId];

  let p1Pa = 0;
  let v1M3 = 0;
  let t1K = 0;
  let p2Pa = 0;
  let v2M3 = 0;
  let t2K = 0;

  if (solveFor !== 'P1') {
    const c = validatePositive(toPascals(input.p1, pressureUnit), MAX_PRESSURE_PA, 'P1', 'nonPositivePressure');
    if (!c.ok) return c;
    p1Pa = c.data;
  }
  if (solveFor !== 'V1') {
    const c = validatePositive(toCubicMeters(input.v1, volumeUnit), MAX_VOLUME_M3, 'V1', 'nonPositiveVolume');
    if (!c.ok) return c;
    v1M3 = c.data;
  }
  if (solveFor !== 'T1') {
    const c = validatePositive(toKelvin(input.t1, temperatureUnit), MAX_TEMP_K, 'T1', 'belowAbsoluteZero');
    if (!c.ok) return c;
    t1K = c.data;
  }
  if (solveFor !== 'P2') {
    const c = validatePositive(toPascals(input.p2, pressureUnit), MAX_PRESSURE_PA, 'P2', 'nonPositivePressure');
    if (!c.ok) return c;
    p2Pa = c.data;
  }
  if (solveFor !== 'V2') {
    const c = validatePositive(toCubicMeters(input.v2, volumeUnit), MAX_VOLUME_M3, 'V2', 'nonPositiveVolume');
    if (!c.ok) return c;
    v2M3 = c.data;
  }
  if (solveFor !== 'T2') {
    const c = validatePositive(toKelvin(input.t2, temperatureUnit), MAX_TEMP_K, 'T2', 'belowAbsoluteZero');
    if (!c.ok) return c;
    t2K = c.data;
  }

  switch (solveFor) {
    case 'P1':
      p1Pa = (p2Pa * v2M3 * t1K) / (t2K * v1M3);
      break;
    case 'V1':
      v1M3 = (p2Pa * v2M3 * t1K) / (t2K * p1Pa);
      break;
    case 'T1':
      t1K = (p1Pa * v1M3 * t2K) / (p2Pa * v2M3);
      break;
    case 'P2':
      p2Pa = (p1Pa * v1M3 * t2K) / (t1K * v2M3);
      break;
    case 'V2':
      v2M3 = (p1Pa * v1M3 * t2K) / (t1K * p2Pa);
      break;
    case 'T2':
      t2K = (p2Pa * v2M3 * t1K) / (p1Pa * v1M3);
      break;
  }

  const allVals = [p1Pa, v1M3, t1K, p2Pa, v2M3, t2K];
  if (allVals.some((x) => !Number.isFinite(x) || x <= 0)) {
    return { ok: false, error: 'outOfRange', field: solveFor };
  }

  const moles = (p1Pa * v1M3) / (R_SI * t1K);
  const massG = moles * gas.molarMassGPerMol;
  const pressureRatio = p2Pa / p1Pa;
  const volumeRatio = v2M3 / v1M3;
  const tempRatio = t2K / t1K;

  let namedLaw: NamedGasLaw = 'combined';
  const relDiff = (a: number, b: number) => Math.abs(a - b) / Math.max(a, b);
  if (relDiff(t1K, t2K) < 1e-4 && relDiff(p1Pa, p2Pa) >= 1e-4 && relDiff(v1M3, v2M3) >= 1e-4) {
    namedLaw = 'boyle';
  } else if (relDiff(p1Pa, p2Pa) < 1e-4 && relDiff(v1M3, v2M3) >= 1e-4 && relDiff(t1K, t2K) >= 1e-4) {
    namedLaw = 'charles';
  } else if (relDiff(v1M3, v2M3) < 1e-4 && relDiff(p1Pa, p2Pa) >= 1e-4 && relDiff(t1K, t2K) >= 1e-4) {
    namedLaw = 'gayLussac';
  }

  const out: CombinedGasOutput = {
    solveFor,
    p1Pa,
    v1M3,
    t1K,
    p2Pa,
    v2M3,
    t2K,
    p1InUnit: fromPascals(p1Pa, pressureUnit),
    v1InUnit: fromCubicMeters(v1M3, volumeUnit),
    t1InUnit: fromKelvin(t1K, temperatureUnit),
    p2InUnit: fromPascals(p2Pa, pressureUnit),
    v2InUnit: fromCubicMeters(v2M3, volumeUnit),
    t2InUnit: fromKelvin(t2K, temperatureUnit),
    moles,
    massG,
    gas,
    pressureRatio,
    volumeRatio,
    tempRatio,
    namedLaw,
  };

  if (solveFor === 'P1') out.solvedPressures = convertAllPressures(p1Pa);
  if (solveFor === 'P2') out.solvedPressures = convertAllPressures(p2Pa);
  if (solveFor === 'V1') out.solvedVolumes = convertAllVolumes(v1M3);
  if (solveFor === 'V2') out.solvedVolumes = convertAllVolumes(v2M3);
  if (solveFor === 'T1') out.solvedTemperatures = convertAllTemperatures(t1K);
  if (solveFor === 'T2') out.solvedTemperatures = convertAllTemperatures(t2K);

  return { ok: true, data: out };
}

export interface IsothermPoint {
  vM3: number;
  pPa: number;
}

/** Generate points along a Boyle's Law P–V isotherm for a given (n, T). */
export function generateIsothermCurve(params: {
  moles: number;
  temperatureK: number;
  vMinM3: number;
  vMaxM3: number;
  steps?: number;
  vdwGas?: GasSpec;
}): IsothermPoint[] {
  const { moles, temperatureK, vMinM3, vMaxM3, steps = 48, vdwGas } = params;
  if (!(moles > 0) || !(temperatureK > 0) || !(vMaxM3 > vMinM3)) return [];
  const points: IsothermPoint[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const vM3 = vMinM3 + (vMaxM3 - vMinM3) * t;
    if (vdwGas) {
      const nb = moles * vdwGas.vdwB_SI;
      if (vM3 <= nb * 1.04) continue;
      const pPa = (moles * R_SI * temperatureK) / (vM3 - nb) - vdwGas.vdwA_SI * (moles / vM3) ** 2;
      if (Number.isFinite(pPa) && pPa > 0) {
        points.push({ vM3, pPa });
      }
    } else {
      const pPa = (moles * R_SI * temperatureK) / vM3;
      if (Number.isFinite(pPa) && pPa > 0) {
        points.push({ vM3, pPa });
      }
    }
  }
  return points;
}

/** Format a number with clean significant figures / scientific notation for extreme magnitudes. */
export function formatGasNumber(value: number, sigFigs = 4): string {
  if (!Number.isFinite(value)) return '—';
  if (value === 0) return '0';
  const abs = Math.abs(value);
  if (abs >= 1e6 || abs < 1e-3) {
    const exp = value.toExponential(Math.max(1, sigFigs - 1));
    return exp.replace('e+', '×10^').replace('e-', '×10^-');
  }
  const decimals = Math.max(0, Math.min(6, sigFigs - 1 - Math.floor(Math.log10(abs))));
  const rounded = Number(value.toFixed(decimals));
  return String(rounded);
}

/** Smooth temperature-to-hex color ramp (cool blue → cyan/teal → warm amber → hot red-orange). */
export function temperatureColorHex(tempK: number): string {
  const stops: readonly { k: number; rgb: readonly [number, number, number] }[] = [
    { k: 100, rgb: [56, 189, 248] }, // sky-400 (cryogenic blue)
    { k: 220, rgb: [14, 165, 233] }, // sky-500 (cold blue)
    { k: 273.15, rgb: [20, 184, 166] }, // teal-500 (freezing/cool)
    { k: 310, rgb: [245, 158, 11] }, // amber-500 (warm)
    { k: 450, rgb: [249, 115, 22] }, // orange-500 (hot)
    { k: 700, rgb: [239, 68, 68] }, // red-500 (very hot)
  ];
  const clamped = Math.max(stops[0].k, Math.min(stops[stops.length - 1].k, tempK));
  let i = 0;
  while (i < stops.length - 2 && clamped > stops[i + 1].k) i++;
  const a = stops[i];
  const b = stops[i + 1];
  const t = (clamped - a.k) / (b.k - a.k);
  const r = Math.round(a.rgb[0] + (b.rgb[0] - a.rgb[0]) * t);
  const g = Math.round(a.rgb[1] + (b.rgb[1] - a.rgb[1]) * t);
  const bl = Math.round(a.rgb[2] + (b.rgb[2] - a.rgb[2]) * t);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${bl.toString(16).padStart(2, '0')}`;
}

/** Deterministic PRNG (Mulberry32) so particle SVG renders identically during SSR and client hydration. */
export function seededPositions(count: number, seed = 4231): readonly { x: number; y: number; vx: number; vy: number }[] {
  let a = seed >>> 0;
  const rand = (): number => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const out: { x: number; y: number; vx: number; vy: number }[] = [];
  for (let i = 0; i < count; i++) {
    const angle = rand() * Math.PI * 2;
    out.push({
      x: 0.08 + rand() * 0.84,
      y: 0.08 + rand() * 0.84,
      vx: Math.cos(angle),
      vy: Math.sin(angle),
    });
  }
  return out;
}
