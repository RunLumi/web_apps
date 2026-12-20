export type QuantityKey = 'V' | 'I' | 'R' | 'P';
export type SiPrefix = 'u' | 'm' | '' | 'k' | 'M';
export type ResistorSeries = 'E12' | 'E24';
export type SafetyLevel = 'safe' | 'cautionAc' | 'dangerDc';

export type OhmsFormulaId =
  | 'V_IR'
  | 'V_PI'
  | 'V_PR'
  | 'I_VR'
  | 'I_PV'
  | 'I_PR'
  | 'R_VI'
  | 'R_VP'
  | 'R_PI'
  | 'P_VI'
  | 'P_VR'
  | 'P_IR';

export type OhmsErrorCode =
  | 'invalidNumber'
  | 'nonPositive'
  | 'outOfBounds'
  | 'sameQuantity'
  | 'insufficientSupply'
  | 'invalidLedCount'
  | 'emptyNetwork'
  | 'tooManyResistors'
  | 'invalidResistorValue';

export type WheelWedgeDef = {
  id: OhmsFormulaId;
  target: QuantityKey;
  label: string;
  expression: string;
  /** Start angle in degrees (0 = 3 o'clock, -90 = 12 o'clock) */
  startDeg: number;
  endDeg: number;
};

export const SI_PREFIXES: readonly SiPrefix[] = ['u', 'm', '', 'k', 'M'];

export const SI_MULTIPLIER: Record<SiPrefix, number> = {
  u: 1e-6,
  m: 1e-3,
  '': 1,
  k: 1e3,
  M: 1e6,
};

export const SI_SYMBOL: Record<SiPrefix, string> = {
  u: 'µ',
  m: 'm',
  '': '',
  k: 'k',
  M: 'M',
};

export const UNIT_SYMBOL: Record<QuantityKey, string> = {
  V: 'V',
  I: 'A',
  R: 'Ω',
  P: 'W',
};

export const MIN_BASE_VALUE = 1e-12;
export const MAX_BASE_VALUE = 1e12;
export const POWER_DERATING_FACTOR = 1.6;
export const MAX_NETWORK_RESISTORS = 20;
export const MAX_LED_COUNT = 100;

export const STANDARD_WATTAGE_RATINGS: readonly number[] = [
  0.125, 0.25, 0.5, 1, 2, 3, 5, 10, 25, 50, 100,
];

export const E12_VALUES: readonly number[] = [
  1.0, 1.2, 1.5, 1.8, 2.2, 2.7, 3.3, 3.9, 4.7, 5.6, 6.8, 8.2,
];

export const E24_VALUES: readonly number[] = [
  1.0, 1.1, 1.2, 1.3, 1.5, 1.6, 1.8, 2.0, 2.2, 2.4, 2.7, 3.0, 3.3, 3.6, 3.9, 4.3,
  4.7, 5.1, 5.6, 6.2, 6.8, 7.5, 8.2, 9.1,
];

/**
 * 12-formula Ohm's Law wheel definition:
 * - Top-Right (-90°..0°): V (Voltage)
 * - Bottom-Right (0°..90°): I (Current)
 * - Bottom-Left (90°..180°): R (Resistance)
 * - Top-Left (180°..270°): P (Power)
 */
export const OHMS_WHEEL_WEDGES: readonly WheelWedgeDef[] = [
  // V quadrant (top-right)
  { id: 'V_IR', target: 'V', label: 'I × R', expression: 'V = I × R', startDeg: -90, endDeg: -60 },
  { id: 'V_PI', target: 'V', label: 'P / I', expression: 'V = P / I', startDeg: -60, endDeg: -30 },
  { id: 'V_PR', target: 'V', label: '√(P·R)', expression: 'V = √(P × R)', startDeg: -30, endDeg: 0 },
  // I quadrant (bottom-right)
  { id: 'I_VR', target: 'I', label: 'V / R', expression: 'I = V / R', startDeg: 0, endDeg: 30 },
  { id: 'I_PV', target: 'I', label: 'P / V', expression: 'I = P / V', startDeg: 30, endDeg: 60 },
  { id: 'I_PR', target: 'I', label: '√(P/R)', expression: 'I = √(P / R)', startDeg: 60, endDeg: 90 },
  // R quadrant (bottom-left)
  { id: 'R_VI', target: 'R', label: 'V / I', expression: 'R = V / I', startDeg: 90, endDeg: 120 },
  { id: 'R_VP', target: 'R', label: 'V² / P', expression: 'R = V² / P', startDeg: 120, endDeg: 150 },
  { id: 'R_PI', target: 'R', label: 'P / I²', expression: 'R = P / I²', startDeg: 150, endDeg: 180 },
  // P quadrant (top-left)
  { id: 'P_VI', target: 'P', label: 'V × I', expression: 'P = V × I', startDeg: 180, endDeg: 210 },
  { id: 'P_VR', target: 'P', label: 'V² / R', expression: 'P = V² / R', startDeg: 210, endDeg: 240 },
  { id: 'P_IR', target: 'P', label: 'I² × R', expression: 'P = I² × R', startDeg: 240, endDeg: 270 },
];

export type FormattedQuantity = {
  scaled: number;
  prefix: SiPrefix;
  prefixSymbol: string;
  unit: string;
  valueText: string;
  display: string;
};

export type FormulaStep = {
  id: OhmsFormulaId;
  target: QuantityKey;
  role: 'primary' | 'check';
  symbolic: string;
  substituted: string;
  resultText: string;
};

export type OhmsSolution = {
  voltage: number;
  current: number;
  resistance: number;
  power: number;
  conductance: number;
  knownPair: readonly [QuantityKey, QuantityKey];
  primaryFormulas: readonly [OhmsFormulaId, OhmsFormulaId];
  checkFormulas: readonly [OhmsFormulaId, OhmsFormulaId];
  steps: readonly FormulaStep[];
  deratedPower: number;
  recommendedWattage: number;
  wattageExceedsStandard: boolean;
  safetyLevel: SafetyLevel;
  highPowerWarning: boolean;
};

export type OhmsResult =
  | { ok: true; solution: OhmsSolution }
  | { ok: false; error: OhmsErrorCode };

export type StandardMatch = {
  series: ResistorSeries;
  nearest: number;
  nearestErrorRatio: number;
  nextHigher: number;
  nextLower: number;
};

export type LedRecommendation = {
  series: ResistorSeries;
  resistanceOhms: number;
  actualCurrentMa: number;
  actualPowerW: number;
  deratedPowerW: number;
  recommendedWattage: number;
  wattageExceedsStandard: boolean;
  errorFromExactRatio: number;
};

export type LedSolution = {
  supplyVoltage: number;
  forwardVoltage: number;
  targetCurrentMa: number;
  ledCount: number;
  totalVf: number;
  resistorVoltage: number;
  exactResistanceOhms: number;
  exactPowerW: number;
  totalPowerW: number;
  efficiencyRatio: number;
  maxLedsInSeries: number;
  e12Safe: LedRecommendation;
  e24Safe: LedRecommendation;
  e12Nearest: LedRecommendation;
  e24Nearest: LedRecommendation;
  safetyLevel: SafetyLevel;
};

export type LedResult =
  | { ok: true; solution: LedSolution }
  | { ok: false; error: OhmsErrorCode };

export type NetworkBranch = {
  index: number;
  rawToken: string;
  ohms: number;
  seriesVoltageShare: number;
  parallelCurrentShare: number;
};

export type NetworkSolution = {
  resistors: readonly NetworkBranch[];
  seriesOhms: number;
  parallelOhms: number;
  seriesConductanceS: number;
  parallelConductanceS: number;
  seriesE12: StandardMatch;
  seriesE24: StandardMatch;
  parallelE12: StandardMatch;
  parallelE24: StandardMatch;
};

export type NetworkResult =
  | { ok: true; solution: NetworkSolution }
  | { ok: false; error: OhmsErrorCode };

export function scaleToBase(value: number, prefix: SiPrefix): number {
  return value * SI_MULTIPLIER[prefix];
}

export function scaleFromBase(baseValue: number, prefix: SiPrefix): number {
  return baseValue / SI_MULTIPLIER[prefix];
}

export function parseNumericInput(raw: string): number | null {
  const cleaned = raw.trim().replace(/\s+/g, '').replace(/−/g, '-');
  if (!cleaned) return null;
  // Reject non-numeric characters (allow digits, dot, comma, sign, exponent)
  if (!/^[+-]?[\d.,]+(?:[eE][+-]?\d+)?$/.test(cleaned)) return null;

  let normalized = cleaned;
  const hasDot = cleaned.includes('.');
  const hasComma = cleaned.includes(',');
  if (hasComma && !hasDot) {
    // Single comma with 1-2 or 4+ trailing digits treats comma as decimal mark;
    // e.g. "12,5" -> "12.5", "1,000" -> "1000"
    const commaParts = cleaned.split(',');
    if (commaParts.length === 2 && commaParts[1].length !== 3) {
      normalized = cleaned.replace(',', '.');
    } else if (commaParts.length >= 2 && commaParts.slice(1).every((p) => p.length === 3)) {
      normalized = cleaned.replace(/,/g, '');
    } else {
      return null;
    }
  } else if (hasComma && hasDot) {
    if (cleaned.lastIndexOf(',') < cleaned.lastIndexOf('.')) {
      normalized = cleaned.replace(/,/g, '');
    } else {
      return null;
    }
  }

  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) return null;
  return parsed;
}

export function formatCleanNumber(value: number, maxDecimals = 4): string {
  if (!Number.isFinite(value)) return '—';
  const abs = Math.abs(value);
  if (abs === 0) return '0';
  if (abs >= 1e9 || abs < 1e-6) {
    return value.toExponential(3).replace(/\.?0+e/, 'e');
  }
  const factor = Math.pow(10, maxDecimals);
  const rounded = Math.round((value + Number.EPSILON * Math.sign(value)) * factor) / factor;
  if (Math.abs(rounded) === 0) return '0';
  const fixed = rounded.toFixed(maxDecimals);
  return fixed.replace(/\.?0+$/, '');
}

export function chooseSiPrefix(baseValue: number): SiPrefix {
  const abs = Math.abs(baseValue);
  if (abs === 0 || !Number.isFinite(abs)) return '';
  if (abs >= 1e6) return 'M';
  if (abs >= 1e3) return 'k';
  if (abs >= 1) return '';
  if (abs >= 1e-3) return 'm';
  return 'u';
}

export function formatQuantity(
  baseValue: number,
  unitSymbol: string,
  maxDecimals = 3,
): FormattedQuantity {
  const prefix = chooseSiPrefix(baseValue);
  const scaled = scaleFromBase(baseValue, prefix);
  const prefixSymbol = SI_SYMBOL[prefix];
  const valueText = formatCleanNumber(scaled, maxDecimals);
  return {
    scaled,
    prefix,
    prefixSymbol,
    unit: unitSymbol,
    valueText,
    display: `${valueText} ${prefixSymbol}${unitSymbol}`,
  };
}

export function recommendWattageRating(powerW: number): {
  deratedPower: number;
  recommendedWattage: number;
  wattageExceedsStandard: boolean;
} {
  const deratedPower = powerW * POWER_DERATING_FACTOR;
  for (const rating of STANDARD_WATTAGE_RATINGS) {
    if (rating + 1e-12 >= deratedPower) {
      return {
        deratedPower,
        recommendedWattage: rating,
        wattageExceedsStandard: false,
      };
    }
  }
  const last = STANDARD_WATTAGE_RATINGS[STANDARD_WATTAGE_RATINGS.length - 1];
  return {
    deratedPower,
    recommendedWattage: last,
    wattageExceedsStandard: true,
  };
}

export function formatWattageLabel(watts: number): string {
  if (Math.abs(watts - 0.125) < 1e-6) return '1/8 W (0.125 W)';
  if (Math.abs(watts - 0.25) < 1e-6) return '1/4 W (0.25 W)';
  if (Math.abs(watts - 0.5) < 1e-6) return '1/2 W (0.5 W)';
  return `${formatCleanNumber(watts, 2)} W`;
}

export function classifyVoltageSafety(voltageV: number): SafetyLevel {
  const absV = Math.abs(voltageV);
  if (absV > 120) return 'dangerDc';
  if (absV > 50) return 'cautionAc';
  return 'safe';
}

function getFormulaDef(id: OhmsFormulaId): WheelWedgeDef {
  for (const def of OHMS_WHEEL_WEDGES) {
    if (def.id === id) return def;
  }
  return OHMS_WHEEL_WEDGES[0];
}

function buildStep(
  id: OhmsFormulaId,
  role: 'primary' | 'check',
  V: number,
  I: number,
  R: number,
  P: number,
): FormulaStep {
  const def = getFormulaDef(id);
  const vF = formatQuantity(V, 'V', 4).display;
  const iF = formatQuantity(I, 'A', 4).display;
  const rF = formatQuantity(R, 'Ω', 4).display;
  const pF = formatQuantity(P, 'W', 4).display;

  switch (id) {
    case 'V_IR':
      return { id, target: def.target, role, symbolic: def.expression, substituted: `${iF} × ${rF}`, resultText: vF };
    case 'V_PI':
      return { id, target: def.target, role, symbolic: def.expression, substituted: `${pF} / ${iF}`, resultText: vF };
    case 'V_PR':
      return { id, target: def.target, role, symbolic: def.expression, substituted: `√(${pF} × ${rF})`, resultText: vF };
    case 'I_VR':
      return { id, target: def.target, role, symbolic: def.expression, substituted: `${vF} / ${rF}`, resultText: iF };
    case 'I_PV':
      return { id, target: def.target, role, symbolic: def.expression, substituted: `${pF} / ${vF}`, resultText: iF };
    case 'I_PR':
      return { id, target: def.target, role, symbolic: def.expression, substituted: `√(${pF} / ${rF})`, resultText: iF };
    case 'R_VI':
      return { id, target: def.target, role, symbolic: def.expression, substituted: `${vF} / ${iF}`, resultText: rF };
    case 'R_VP':
      return { id, target: def.target, role, symbolic: def.expression, substituted: `(${vF})² / ${pF}`, resultText: rF };
    case 'R_PI':
      return { id, target: def.target, role, symbolic: def.expression, substituted: `${pF} / (${iF})²`, resultText: rF };
    case 'P_VI':
      return { id, target: def.target, role, symbolic: def.expression, substituted: `${vF} × ${iF}`, resultText: pF };
    case 'P_VR':
      return { id, target: def.target, role, symbolic: def.expression, substituted: `(${vF})² / ${rF}`, resultText: pF };
    case 'P_IR':
      return { id, target: def.target, role, symbolic: def.expression, substituted: `(${iF})² × ${rF}`, resultText: pF };
  }
}

export function solveOhmsLaw(
  q1: QuantityKey,
  v1Base: number,
  q2: QuantityKey,
  v2Base: number,
): OhmsResult {
  if (q1 === q2) {
    return { ok: false, error: 'sameQuantity' };
  }
  if (!Number.isFinite(v1Base) || !Number.isFinite(v2Base)) {
    return { ok: false, error: 'invalidNumber' };
  }
  if (v1Base <= 0 || v2Base <= 0) {
    return { ok: false, error: 'nonPositive' };
  }
  if (
    v1Base < MIN_BASE_VALUE ||
    v1Base > MAX_BASE_VALUE ||
    v2Base < MIN_BASE_VALUE ||
    v2Base > MAX_BASE_VALUE
  ) {
    return { ok: false, error: 'outOfBounds' };
  }

  const values: Partial<Record<QuantityKey, number>> = {
    [q1]: v1Base,
    [q2]: v2Base,
  };
  const hasV = values.V !== undefined;
  const hasI = values.I !== undefined;
  const hasR = values.R !== undefined;
  const hasP = values.P !== undefined;

  let V = 0;
  let I = 0;
  let R = 0;
  let P = 0;
  let primaryFormulas: readonly [OhmsFormulaId, OhmsFormulaId] = ['I_VR', 'P_VR'];
  let checkFormulas: readonly [OhmsFormulaId, OhmsFormulaId] = ['V_IR', 'R_VI'];

  if (hasV && hasI) {
    V = values.V as number;
    I = values.I as number;
    R = V / I;
    P = V * I;
    primaryFormulas = ['R_VI', 'P_VI'];
    checkFormulas = ['V_IR', 'I_VR'];
  } else if (hasV && hasR) {
    V = values.V as number;
    R = values.R as number;
    I = V / R;
    P = (V * V) / R;
    primaryFormulas = ['I_VR', 'P_VR'];
    checkFormulas = ['V_IR', 'R_VI'];
  } else if (hasV && hasP) {
    V = values.V as number;
    P = values.P as number;
    I = P / V;
    R = (V * V) / P;
    primaryFormulas = ['I_PV', 'R_VP'];
    checkFormulas = ['V_PR', 'P_VR'];
  } else if (hasI && hasR) {
    I = values.I as number;
    R = values.R as number;
    V = I * R;
    P = I * I * R;
    primaryFormulas = ['V_IR', 'P_IR'];
    checkFormulas = ['I_VR', 'R_VI'];
  } else if (hasI && hasP) {
    I = values.I as number;
    P = values.P as number;
    V = P / I;
    R = P / (I * I);
    primaryFormulas = ['V_PI', 'R_PI'];
    checkFormulas = ['I_PV', 'P_VI'];
  } else if (hasR && hasP) {
    R = values.R as number;
    P = values.P as number;
    V = Math.sqrt(P * R);
    I = Math.sqrt(P / R);
    primaryFormulas = ['V_PR', 'I_PR'];
    checkFormulas = ['R_VP', 'P_VR'];
  } else {
    return { ok: false, error: 'invalidNumber' };
  }

  if (
    !Number.isFinite(V) ||
    !Number.isFinite(I) ||
    !Number.isFinite(R) ||
    !Number.isFinite(P) ||
    V <= 0 ||
    I <= 0 ||
    R <= 0 ||
    P <= 0
  ) {
    return { ok: false, error: 'outOfBounds' };
  }

  const conductance = 1 / R;
  const { deratedPower, recommendedWattage, wattageExceedsStandard } = recommendWattageRating(P);
  const steps: FormulaStep[] = [
    buildStep(primaryFormulas[0], 'primary', V, I, R, P),
    buildStep(primaryFormulas[1], 'primary', V, I, R, P),
    buildStep(checkFormulas[0], 'check', V, I, R, P),
    buildStep(checkFormulas[1], 'check', V, I, R, P),
  ];

  return {
    ok: true,
    solution: {
      voltage: V,
      current: I,
      resistance: R,
      power: P,
      conductance,
      knownPair: [q1, q2],
      primaryFormulas,
      checkFormulas,
      steps,
      deratedPower,
      recommendedWattage,
      wattageExceedsStandard,
      safetyLevel: classifyVoltageSafety(V),
      highPowerWarning: P > 5,
    },
  };
}

function roundStandard(value: number): number {
  if (!Number.isFinite(value) || value === 0) return value;
  const exp = Math.floor(Math.log10(Math.abs(value)));
  const factor = Math.pow(10, Math.max(0, 2 - exp));
  return Math.round(value * factor) / factor;
}

export function findStandardResistor(targetOhms: number, series: ResistorSeries): StandardMatch {
  const table = series === 'E12' ? E12_VALUES : E24_VALUES;
  const safeTarget = Math.max(1e-6, targetOhms);
  const exp = Math.floor(Math.log10(safeTarget));

  const candidates: number[] = [];
  for (let d = exp - 1; d <= exp + 1; d += 1) {
    const scale = Math.pow(10, d);
    for (const mantissa of table) {
      candidates.push(roundStandard(mantissa * scale));
    }
  }
  candidates.sort((a, b) => a - b);

  let nearest = candidates[0];
  let bestLogDist = Math.abs(Math.log(candidates[0] / safeTarget));
  for (const c of candidates) {
    const logDist = Math.abs(Math.log(c / safeTarget));
    if (logDist < bestLogDist) {
      bestLogDist = logDist;
      nearest = c;
    }
  }

  // Allow tiny tolerance so exact standard values like 160 Ω don't bump up to 180 Ω
  let nextHigher = candidates[candidates.length - 1];
  for (const c of candidates) {
    if (c >= safeTarget * (1 - 1e-6)) {
      nextHigher = c;
      break;
    }
  }

  let nextLower = candidates[0];
  for (let i = candidates.length - 1; i >= 0; i -= 1) {
    if (candidates[i] <= safeTarget * (1 + 1e-6)) {
      nextLower = candidates[i];
      break;
    }
  }

  return {
    series,
    nearest,
    nearestErrorRatio: (nearest - safeTarget) / safeTarget,
    nextHigher,
    nextLower,
  };
}

function buildLedRec(
  series: ResistorSeries,
  resistanceOhms: number,
  resistorVoltage: number,
  exactResistanceOhms: number,
): LedRecommendation {
  const actualCurrentMa = (resistorVoltage / resistanceOhms) * 1000;
  const actualPowerW = (resistorVoltage * resistorVoltage) / resistanceOhms;
  const { deratedPower, recommendedWattage, wattageExceedsStandard } =
    recommendWattageRating(actualPowerW);
  return {
    series,
    resistanceOhms,
    actualCurrentMa,
    actualPowerW,
    deratedPowerW: deratedPower,
    recommendedWattage,
    wattageExceedsStandard,
    errorFromExactRatio: (resistanceOhms - exactResistanceOhms) / exactResistanceOhms,
  };
}

export function solveLedResistor(
  supplyVoltage: number,
  forwardVoltage: number,
  targetCurrentMa: number,
  ledCount: number,
): LedResult {
  if (
    !Number.isFinite(supplyVoltage) ||
    !Number.isFinite(forwardVoltage) ||
    !Number.isFinite(targetCurrentMa) ||
    !Number.isFinite(ledCount)
  ) {
    return { ok: false, error: 'invalidNumber' };
  }
  if (!Number.isInteger(ledCount) || ledCount < 1 || ledCount > MAX_LED_COUNT) {
    return { ok: false, error: 'invalidLedCount' };
  }
  if (supplyVoltage <= 0 || forwardVoltage <= 0 || targetCurrentMa <= 0) {
    return { ok: false, error: 'nonPositive' };
  }
  if (supplyVoltage > 1000 || forwardVoltage > 200 || targetCurrentMa > 10000) {
    return { ok: false, error: 'outOfBounds' };
  }

  const totalVf = forwardVoltage * ledCount;
  if (totalVf >= supplyVoltage - 1e-9) {
    return { ok: false, error: 'insufficientSupply' };
  }

  const resistorVoltage = supplyVoltage - totalVf;
  const currentA = targetCurrentMa / 1000;
  const exactResistanceOhms = resistorVoltage / currentA;
  const exactPowerW = resistorVoltage * currentA;
  const totalPowerW = supplyVoltage * currentA;
  const efficiencyRatio = totalVf / supplyVoltage;
  const maxLedsInSeries = Math.max(1, Math.floor((supplyVoltage - 1e-6) / forwardVoltage));

  const e12Match = findStandardResistor(exactResistanceOhms, 'E12');
  const e24Match = findStandardResistor(exactResistanceOhms, 'E24');

  return {
    ok: true,
    solution: {
      supplyVoltage,
      forwardVoltage,
      targetCurrentMa,
      ledCount,
      totalVf,
      resistorVoltage,
      exactResistanceOhms,
      exactPowerW,
      totalPowerW,
      efficiencyRatio,
      maxLedsInSeries,
      e12Safe: buildLedRec('E12', e12Match.nextHigher, resistorVoltage, exactResistanceOhms),
      e24Safe: buildLedRec('E24', e24Match.nextHigher, resistorVoltage, exactResistanceOhms),
      e12Nearest: buildLedRec('E12', e12Match.nearest, resistorVoltage, exactResistanceOhms),
      e24Nearest: buildLedRec('E24', e24Match.nearest, resistorVoltage, exactResistanceOhms),
      safetyLevel: classifyVoltageSafety(supplyVoltage),
    },
  };
}

/**
 * Parses a resistor token such as "100", "4.7k", "2.2 kΩ", "1M", "470m", "100ohm".
 */
export function parseResistorToken(token: string): number | null {
  const trimmed = token
    .trim()
    .replace(/−/g, '-')
    .replace(/\s+/g, '')
    .replace(/(?:ohms?|Ω|ω)$/i, '');
  if (!trimmed) return null;

  const match = /^([+-]?\d+(?:\.\d+)?|\.[0-9]+)(u|µ|μ|m|k|K|M|G)?$/.exec(trimmed);
  if (!match) return null;
  const num = Number(match[1]);
  if (!Number.isFinite(num)) return null;

  const suffix = match[2] ?? '';
  let mult = 1;
  if (suffix === 'u' || suffix === 'µ' || suffix === 'μ') mult = 1e-6;
  else if (suffix === 'm') mult = 1e-3;
  else if (suffix === 'k' || suffix === 'K') mult = 1e3;
  else if (suffix === 'M') mult = 1e6;
  else if (suffix === 'G') mult = 1e9;

  return num * mult;
}

export function solveResistorNetwork(rawList: string): NetworkResult {
  const tokens = rawList
    .split(/[,;\n\r]+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 0);

  if (tokens.length === 0) {
    return { ok: false, error: 'emptyNetwork' };
  }
  if (tokens.length > MAX_NETWORK_RESISTORS) {
    return { ok: false, error: 'tooManyResistors' };
  }

  const parsedValues: { rawToken: string; ohms: number }[] = [];
  for (const token of tokens) {
    const val = parseResistorToken(token);
    if (val === null || !Number.isFinite(val)) {
      return { ok: false, error: 'invalidResistorValue' };
    }
    if (val <= 0) {
      return { ok: false, error: 'nonPositive' };
    }
    if (val < 1e-6 || val > MAX_BASE_VALUE) {
      return { ok: false, error: 'outOfBounds' };
    }
    parsedValues.push({ rawToken: token, ohms: val });
  }

  let seriesOhms = 0;
  let parallelConductanceS = 0;
  for (const item of parsedValues) {
    seriesOhms += item.ohms;
    parallelConductanceS += 1 / item.ohms;
  }

  const parallelOhms = 1 / parallelConductanceS;
  const seriesConductanceS = 1 / seriesOhms;

  const resistors: NetworkBranch[] = parsedValues.map((item, idx) => ({
    index: idx + 1,
    rawToken: item.rawToken,
    ohms: item.ohms,
    seriesVoltageShare: item.ohms / seriesOhms,
    parallelCurrentShare: (1 / item.ohms) / parallelConductanceS,
  }));

  return {
    ok: true,
    solution: {
      resistors,
      seriesOhms,
      parallelOhms,
      seriesConductanceS,
      parallelConductanceS,
      seriesE12: findStandardResistor(seriesOhms, 'E12'),
      seriesE24: findStandardResistor(seriesOhms, 'E24'),
      parallelE12: findStandardResistor(parallelOhms, 'E12'),
      parallelE24: findStandardResistor(parallelOhms, 'E24'),
    },
  };
}

/**
 * Helper to compute SVG arc annular sector path for the 12-formula Ohm's Law wheel.
 */
export function buildWheelWedgePath(
  cx: number,
  cy: number,
  rInner: number,
  rOuter: number,
  startDeg: number,
  endDeg: number,
): string {
  const rad1 = (startDeg * Math.PI) / 180;
  const rad2 = (endDeg * Math.PI) / 180;
  const x1 = cx + rOuter * Math.cos(rad1);
  const y1 = cy + rOuter * Math.sin(rad1);
  const x2 = cx + rOuter * Math.cos(rad2);
  const y2 = cy + rOuter * Math.sin(rad2);
  const x3 = cx + rInner * Math.cos(rad2);
  const y3 = cy + rInner * Math.sin(rad2);
  const x4 = cx + rInner * Math.cos(rad1);
  const y4 = cy + rInner * Math.sin(rad1);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;
  const fmt = (n: number) => n.toFixed(2);
  return `M ${fmt(x1)} ${fmt(y1)} A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${fmt(x2)} ${fmt(y2)} L ${fmt(x3)} ${fmt(y3)} A ${rInner} ${rInner} 0 ${largeArc} 0 ${fmt(x4)} ${fmt(y4)} Z`;
}

export function polarPoint(
  cx: number,
  cy: number,
  radius: number,
  angleDeg: number,
): { x: number; y: number } {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}
