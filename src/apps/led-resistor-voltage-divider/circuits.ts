export type ResistorSeriesName = 'E12' | 'E24';
export type LedTopology = 'single' | 'series' | 'parallel';
export type ParallelWiring = 'perString' | 'shared';
export type SiPrefix = '' | 'k' | 'M';
export type TolerancePercent = 1 | 5 | 10;

export type LedPresetId =
  | 'red'
  | 'amber'
  | 'yellowGreen'
  | 'pureGreen'
  | 'blue'
  | 'white'
  | 'warmWhite'
  | 'uv'
  | 'ir';

export type LedPreset = {
  id: LedPresetId;
  labelKey: string;
  vf: number;
  colorHex: string;
  glowHex: string;
};

export type CircuitErrorCode =
  | 'invalidNumber'
  | 'nonPositive'
  | 'outOfBounds'
  | 'insufficientSupply'
  | 'invalidLedCount'
  | 'invalidStringCount'
  | 'voutOutOfRange'
  | 'invalidLoadResistance';

export type ColorBandId =
  | 'black'
  | 'brown'
  | 'red'
  | 'orange'
  | 'yellow'
  | 'green'
  | 'blue'
  | 'violet'
  | 'grey'
  | 'white'
  | 'gold'
  | 'silver';

export type ColorBandInfo = {
  id: ColorBandId;
  hex: string;
  strokeHex: string;
  textHex: string;
  valueLabel: string;
};

export type ResistorColorCode = {
  ohms: number;
  roundedOhms: number;
  tolerancePercent: TolerancePercent;
  digit1: ColorBandInfo;
  digit2: ColorBandInfo;
  multiplier: ColorBandInfo;
  tolerance: ColorBandInfo;
  bands: readonly [ColorBandInfo, ColorBandInfo, ColorBandInfo, ColorBandInfo];
};

export type StandardResistorMatch = {
  series: ResistorSeriesName;
  exactOhms: number;
  safeOhms: number;
  nearestOhms: number;
  safeDeltaRatio: number;
  nearestDeltaRatio: number;
};

export type LedResistorOption = {
  key: 'e12Safe' | 'e24Safe' | 'e12Nearest' | 'e24Nearest';
  series: ResistorSeriesName;
  isSafe: boolean;
  resistanceOhms: number;
  deltaRatio: number;
  resistorCurrentMa: number;
  ledCurrentMa: number;
  totalCurrentMa: number;
  resistorVoltageV: number;
  resistorPowerMw: number;
  totalResistorPowerMw: number;
  totalLedPowerMw: number;
  totalSourcePowerMw: number;
  efficiencyRatio: number;
  deratedPowerW: number;
  recommendedWattageW: number;
  exceedsStandardRating: boolean;
  colorCode: ResistorColorCode | null;
};

export type LedSolution = {
  topology: LedTopology;
  wiring: ParallelWiring;
  supplyVoltageV: number;
  forwardVoltageV: number;
  targetCurrentMa: number;
  ledsPerString: number;
  parallelStrings: number;
  totalLeds: number;
  resistorCount: number;
  stringForwardVoltageV: number;
  resistorVoltageV: number;
  exactResistanceOhms: number;
  idealTotalCurrentMa: number;
  idealResistorPowerMw: number;
  idealEfficiencyRatio: number;
  maxLedsInSeries: number;
  sharedResistorWarning: boolean;
  e12Safe: LedResistorOption;
  e24Safe: LedResistorOption;
  e12Nearest: LedResistorOption;
  e24Nearest: LedResistorOption;
};

export type LedResult =
  | { ok: true; solution: LedSolution }
  | { ok: false; error: CircuitErrorCode };

export type DividerLoadedAnalysis = {
  loadOhms: number;
  effectiveR2Ohms: number;
  loadedVoutV: number;
  sagVolts: number;
  sagErrorRatio: number;
  sagMagnitudeRatio: number;
  loadCurrentMa: number;
  r1CurrentMa: number;
  r2CurrentMa: number;
  stiffnessRatio: number;
};

export type DividerSolution = {
  vinV: number;
  r1Ohms: number;
  r2Ohms: number;
  ratio: number;
  unloadedVoutV: number;
  theveninOhms: number;
  quiescentCurrentMa: number;
  r1PowerMw: number;
  r2PowerMw: number;
  totalPowerMw: number;
  r1RecommendedWattageW: number;
  r2RecommendedWattageW: number;
  r1ExceedsStandard: boolean;
  r2ExceedsStandard: boolean;
  r1ColorCode: ResistorColorCode | null;
  r2ColorCode: ResistorColorCode | null;
  loaded: DividerLoadedAnalysis | null;
};

export type DividerResult =
  | { ok: true; solution: DividerSolution }
  | { ok: false; error: CircuitErrorCode };

export type DecadeRangeId = 'low' | 'mid' | 'high';

export type DividerPairCandidate = {
  r1Ohms: number;
  r2Ohms: number;
  actualVoutV: number;
  errorVolts: number;
  errorRatio: number;
  absErrorRatio: number;
  quiescentCurrentMa: number;
  theveninOhms: number;
  totalPowerMw: number;
};

export type DividerSolverResult =
  | {
      ok: true;
      vinV: number;
      targetVoutV: number;
      targetRatio: number;
      rangeId: DecadeRangeId;
      candidates: readonly DividerPairCandidate[];
    }
  | { ok: false; error: CircuitErrorCode };

export const E12_VALUES: readonly number[] = [
  1.0, 1.2, 1.5, 1.8, 2.2, 2.7, 3.3, 3.9, 4.7, 5.6, 6.8, 8.2,
];

export const E24_VALUES: readonly number[] = [
  1.0, 1.1, 1.2, 1.3, 1.5, 1.6, 1.8, 2.0, 2.2, 2.4, 2.7, 3.0, 3.3, 3.6, 3.9, 4.3, 4.7, 5.1, 5.6,
  6.2, 6.8, 7.5, 8.2, 9.1,
];

export const STANDARD_WATTAGES_W: readonly number[] = [0.125, 0.25, 0.5, 1, 2, 5];

export const DERATING_FACTOR = 2;
export const MAX_SUPPLY_VOLTAGE_V = 1000;
export const MAX_LED_CURRENT_MA = 10000;
export const MAX_LEDS_PER_STRING = 50;
export const MAX_PARALLEL_STRINGS = 20;
export const MAX_RESISTANCE_OHMS = 100_000_000;
export const MIN_RESISTANCE_OHMS = 0.1;

export const SUPPLY_PRESETS_V: readonly number[] = [3.3, 5, 9, 12, 24];

export const SI_PREFIXES: readonly SiPrefix[] = ['', 'k', 'M'];

export const SI_MULTIPLIER: Record<SiPrefix, number> = {
  '': 1,
  k: 1_000,
  M: 1_000_000,
};

export const LED_PRESETS: readonly LedPreset[] = [
  { id: 'red', labelKey: 'ledRed', vf: 1.8, colorHex: '#dc2626', glowHex: '#f87171' },
  { id: 'amber', labelKey: 'ledAmber', vf: 2.0, colorHex: '#d97706', glowHex: '#fbbf24' },
  { id: 'yellowGreen', labelKey: 'ledYellowGreen', vf: 2.1, colorHex: '#65a30d', glowHex: '#a3e635' },
  { id: 'pureGreen', labelKey: 'ledPureGreen', vf: 3.0, colorHex: '#059669', glowHex: '#34d399' },
  { id: 'blue', labelKey: 'ledBlue', vf: 3.2, colorHex: '#2563eb', glowHex: '#60a5fa' },
  { id: 'white', labelKey: 'ledWhite', vf: 3.2, colorHex: '#64748b', glowHex: '#cbd5e1' },
  { id: 'warmWhite', labelKey: 'ledWarmWhite', vf: 3.0, colorHex: '#ca8a04', glowHex: '#fde047' },
  { id: 'uv', labelKey: 'ledUv', vf: 3.4, colorHex: '#7c3aed', glowHex: '#a78bfa' },
  { id: 'ir', labelKey: 'ledIr', vf: 1.3, colorHex: '#9f1239', glowHex: '#fb7185' },
];

export const BAND_COLOR_META: Record<
  ColorBandId,
  { hex: string; strokeHex: string; textHex: string }
> = {
  black: { hex: '#18181b', strokeHex: '#09090b', textHex: '#fafafa' },
  brown: { hex: '#78350f', strokeHex: '#451a03', textHex: '#fef3c7' },
  red: { hex: '#dc2626', strokeHex: '#991b1b', textHex: '#ffffff' },
  orange: { hex: '#ea580c', strokeHex: '#9a3412', textHex: '#ffffff' },
  yellow: { hex: '#eab308', strokeHex: '#a16207', textHex: '#1c1917' },
  green: { hex: '#16a34a', strokeHex: '#166534', textHex: '#ffffff' },
  blue: { hex: '#2563eb', strokeHex: '#1e40af', textHex: '#ffffff' },
  violet: { hex: '#7c3aed', strokeHex: '#5b21b6', textHex: '#ffffff' },
  grey: { hex: '#6b7280', strokeHex: '#374151', textHex: '#ffffff' },
  white: { hex: '#f4f4f5', strokeHex: '#a1a1aa', textHex: '#18181b' },
  gold: { hex: '#d4a017', strokeHex: '#854d0e', textHex: '#1c1917' },
  silver: { hex: '#a1a1aa', strokeHex: '#52525b', textHex: '#18181b' },
};

const DIGIT_BAND_IDS: readonly ColorBandId[] = [
  'black',
  'brown',
  'red',
  'orange',
  'yellow',
  'green',
  'blue',
  'violet',
  'grey',
  'white',
];

const MULTIPLIER_BAND_TABLE: Record<number, { id: ColorBandId; label: string }> = {
  [-2]: { id: 'silver', label: '×0.01' },
  [-1]: { id: 'gold', label: '×0.1' },
  0: { id: 'black', label: '×1' },
  1: { id: 'brown', label: '×10' },
  2: { id: 'red', label: '×100' },
  3: { id: 'orange', label: '×1k' },
  4: { id: 'yellow', label: '×10k' },
  5: { id: 'green', label: '×100k' },
  6: { id: 'blue', label: '×1M' },
  7: { id: 'violet', label: '×10M' },
  8: { id: 'grey', label: '×100M' },
  9: { id: 'white', label: '×1G' },
};

const TOLERANCE_BAND_TABLE: Record<TolerancePercent, { id: ColorBandId; label: string }> = {
  1: { id: 'brown', label: '±1%' },
  5: { id: 'gold', label: '±5%' },
  10: { id: 'silver', label: '±10%' },
};

export function parseNumericInput(raw: string): number | null {
  const trimmed = raw.trim().replace(/,/g, '.');
  if (trimmed === '' || trimmed === '.' || trimmed === '-' || trimmed === '+') return null;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) return null;
  return parsed;
}

export function scaleResistance(value: number, prefix: SiPrefix): number {
  return value * SI_MULTIPLIER[prefix];
}

export function formatCleanNumber(value: number, maxDecimals = 2): string {
  if (!Number.isFinite(value)) return '—';
  const abs = Math.abs(value);
  if (abs === 0) return '0';
  if (abs >= 1000 && maxDecimals > 1) {
    return value.toFixed(1).replace(/\.0$/, '');
  }
  const fixed = value.toFixed(maxDecimals);
  return fixed.includes('.') ? fixed.replace(/\.?0+$/, '') : fixed;
}

export function formatResistance(ohms: number): string {
  if (!Number.isFinite(ohms) || ohms <= 0) return '—';
  if (ohms >= 1_000_000) {
    return `${formatCleanNumber(ohms / 1_000_000, 2)} MΩ`;
  }
  if (ohms >= 1_000) {
    return `${formatCleanNumber(ohms / 1_000, 2)} kΩ`;
  }
  return `${formatCleanNumber(ohms, ohms < 10 ? 2 : 1)} Ω`;
}

export function formatCurrentMa(ma: number): string {
  if (!Number.isFinite(ma)) return '—';
  if (Math.abs(ma) < 1 && Math.abs(ma) > 0) {
    return `${formatCleanNumber(ma * 1000, 1)} µA`;
  }
  return `${formatCleanNumber(ma, 2)} mA`;
}

export function formatPowerMw(mw: number): string {
  if (!Number.isFinite(mw)) return '—';
  if (Math.abs(mw) >= 1000) {
    return `${formatCleanNumber(mw / 1000, 2)} W`;
  }
  return `${formatCleanNumber(mw, mw < 10 ? 2 : 1)} mW`;
}

export function formatWattageLabel(watts: number): string {
  if (watts === 0.125) return '1/8 W';
  if (watts === 0.25) return '1/4 W';
  if (watts === 0.5) return '1/2 W';
  return `${formatCleanNumber(watts, 1)} W`;
}

export function recommendWattage(
  powerW: number,
  deratingFactor: number = DERATING_FACTOR,
): { deratedPowerW: number; recommendedWattageW: number; exceedsStandardRating: boolean } {
  const deratedPowerW = Math.max(0, powerW) * deratingFactor;
  for (const rating of STANDARD_WATTAGES_W) {
    if (rating + 1e-12 >= deratedPowerW) {
      return {
        deratedPowerW,
        recommendedWattageW: rating,
        exceedsStandardRating: false,
      };
    }
  }
  return {
    deratedPowerW,
    recommendedWattageW: STANDARD_WATTAGES_W[STANDARD_WATTAGES_W.length - 1],
    exceedsStandardRating: true,
  };
}

function getSeriesValues(series: ResistorSeriesName): readonly number[] {
  return series === 'E12' ? E12_VALUES : E24_VALUES;
}

function roundSigOhm(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return value;
  const exp = Math.floor(Math.log10(value));
  const scale = Math.pow(10, Math.max(0, 2 - exp));
  return Math.round(value * scale) / scale;
}

export function matchStandardResistor(
  exactOhms: number,
  series: ResistorSeriesName,
): StandardResistorMatch {
  const values = getSeriesValues(series);
  const exp = Math.floor(Math.log10(exactOhms));
  const candidates: number[] = [];

  for (let d = exp - 1; d <= exp + 1; d += 1) {
    const decade = Math.pow(10, d);
    for (const mant of values) {
      const candidate = Number((mant * decade).toPrecision(6));
      if (candidate > 0) candidates.push(candidate);
    }
  }
  candidates.sort((a, b) => a - b);

  // Next-higher safe value (>= exactOhms with tiny floating tolerance)
  let safeOhms = candidates[candidates.length - 1];
  for (const candidate of candidates) {
    if (candidate >= exactOhms * (1 - 1e-9)) {
      safeOhms = candidate;
      break;
    }
  }

  // Geometrically closest overall (minimizes |log(candidate / exactOhms)|)
  let nearestOhms = candidates[0];
  let bestLogDist = Math.abs(Math.log(nearestOhms / exactOhms));
  for (const candidate of candidates) {
    const dist = Math.abs(Math.log(candidate / exactOhms));
    if (dist < bestLogDist) {
      bestLogDist = dist;
      nearestOhms = candidate;
    }
  }

  return {
    series,
    exactOhms,
    safeOhms: roundSigOhm(safeOhms),
    nearestOhms: roundSigOhm(nearestOhms),
    safeDeltaRatio: (safeOhms - exactOhms) / exactOhms,
    nearestDeltaRatio: (nearestOhms - exactOhms) / exactOhms,
  };
}

export function encode4BandColorCode(
  ohms: number,
  tolerancePercent: TolerancePercent = 5,
): ResistorColorCode | null {
  if (!Number.isFinite(ohms) || ohms <= 0) return null;

  const exp = Math.floor(Math.log10(ohms));
  let multExp = exp - 1;
  let mantissa = Math.round(ohms / Math.pow(10, multExp));

  if (mantissa >= 100) {
    mantissa = 10;
    multExp += 1;
  } else if (mantissa < 10) {
    mantissa = Math.round(ohms / Math.pow(10, multExp - 1));
    multExp -= 1;
  }

  const multMeta = MULTIPLIER_BAND_TABLE[multExp];
  if (!multMeta) return null;

  const d1 = Math.floor(mantissa / 10);
  const d2 = mantissa % 10;
  const d1Id = DIGIT_BAND_IDS[d1];
  const d2Id = DIGIT_BAND_IDS[d2];
  if (!d1Id || !d2Id) return null;

  const tolMeta = TOLERANCE_BAND_TABLE[tolerancePercent];

  const makeBand = (id: ColorBandId, valueLabel: string): ColorBandInfo => ({
    id,
    ...BAND_COLOR_META[id],
    valueLabel,
  });

  const digit1 = makeBand(d1Id, String(d1));
  const digit2 = makeBand(d2Id, String(d2));
  const multiplier = makeBand(multMeta.id, multMeta.label);
  const tolerance = makeBand(tolMeta.id, tolMeta.label);
  const roundedOhms = Number((mantissa * Math.pow(10, multExp)).toPrecision(6));

  return {
    ohms,
    roundedOhms,
    tolerancePercent,
    digit1,
    digit2,
    multiplier,
    tolerance,
    bands: [digit1, digit2, multiplier, tolerance],
  };
}

function buildLedOption(
  key: LedResistorOption['key'],
  series: ResistorSeriesName,
  isSafe: boolean,
  resistanceOhms: number,
  exactOhms: number,
  vs: number,
  stringVf: number,
  parallelStrings: number,
  wiring: ParallelWiring,
): LedResistorOption {
  const resistorVoltageV = vs - stringVf;
  const resistorCurrentA = resistorVoltageV / resistanceOhms;
  const resistorCurrentMa = resistorCurrentA * 1000;

  const resistorCount = wiring === 'shared' ? 1 : parallelStrings;
  const ledCurrentMa = wiring === 'shared' ? resistorCurrentMa / parallelStrings : resistorCurrentMa;
  const totalCurrentMa = ledCurrentMa * parallelStrings;

  const resistorPowerMw = resistorVoltageV * resistorCurrentMa;
  const totalResistorPowerMw = resistorPowerMw * resistorCount;
  const totalLedPowerMw = stringVf * totalCurrentMa;
  const totalSourcePowerMw = vs * totalCurrentMa;
  const efficiencyRatio = totalSourcePowerMw > 0 ? totalLedPowerMw / totalSourcePowerMw : 0;

  const watt = recommendWattage(resistorPowerMw / 1000, DERATING_FACTOR);
  const tol: TolerancePercent = series === 'E12' ? 10 : 5;

  return {
    key,
    series,
    isSafe,
    resistanceOhms,
    deltaRatio: (resistanceOhms - exactOhms) / exactOhms,
    resistorCurrentMa,
    ledCurrentMa,
    totalCurrentMa,
    resistorVoltageV,
    resistorPowerMw,
    totalResistorPowerMw,
    totalLedPowerMw,
    totalSourcePowerMw,
    efficiencyRatio,
    deratedPowerW: watt.deratedPowerW,
    recommendedWattageW: watt.recommendedWattageW,
    exceedsStandardRating: watt.exceedsStandardRating,
    colorCode: encode4BandColorCode(resistanceOhms, tol),
  };
}

export function solveLedCircuit(params: {
  topology: LedTopology;
  wiring: ParallelWiring;
  supplyVoltageV: number;
  forwardVoltageV: number;
  targetCurrentMa: number;
  ledsPerString: number;
  parallelStrings: number;
}): LedResult {
  const {
    topology,
    wiring,
    supplyVoltageV,
    forwardVoltageV,
    targetCurrentMa,
  } = params;

  if (
    !Number.isFinite(supplyVoltageV) ||
    !Number.isFinite(forwardVoltageV) ||
    !Number.isFinite(targetCurrentMa) ||
    !Number.isFinite(params.ledsPerString) ||
    !Number.isFinite(params.parallelStrings)
  ) {
    return { ok: false, error: 'invalidNumber' };
  }

  if (supplyVoltageV <= 0 || forwardVoltageV <= 0 || targetCurrentMa <= 0) {
    return { ok: false, error: 'nonPositive' };
  }

  if (supplyVoltageV > MAX_SUPPLY_VOLTAGE_V || targetCurrentMa > MAX_LED_CURRENT_MA) {
    return { ok: false, error: 'outOfBounds' };
  }

  const ledsPerString = topology === 'single' ? 1 : params.ledsPerString;
  const parallelStrings = topology === 'parallel' ? params.parallelStrings : 1;
  const effectiveWiring: ParallelWiring = topology === 'parallel' ? wiring : 'perString';

  if (
    !Number.isInteger(ledsPerString) ||
    ledsPerString < 1 ||
    ledsPerString > MAX_LEDS_PER_STRING
  ) {
    return { ok: false, error: 'invalidLedCount' };
  }

  if (
    !Number.isInteger(parallelStrings) ||
    parallelStrings < 1 ||
    parallelStrings > MAX_PARALLEL_STRINGS
  ) {
    return { ok: false, error: 'invalidStringCount' };
  }

  const stringForwardVoltageV = forwardVoltageV * ledsPerString;
  if (supplyVoltageV <= stringForwardVoltageV + 1e-9) {
    return { ok: false, error: 'insufficientSupply' };
  }

  const resistorVoltageV = supplyVoltageV - stringForwardVoltageV;
  const resistorCount = effectiveWiring === 'shared' ? 1 : parallelStrings;
  const idealTotalCurrentMa = targetCurrentMa * parallelStrings;
  const idealResistorCurrentA =
    (effectiveWiring === 'shared' ? idealTotalCurrentMa : targetCurrentMa) / 1000;
  const exactResistanceOhms = resistorVoltageV / idealResistorCurrentA;
  const idealResistorPowerMw = resistorVoltageV * (idealResistorCurrentA * 1000);
  const idealEfficiencyRatio = stringForwardVoltageV / supplyVoltageV;

  const maxLedsInSeries = Math.max(
    0,
    Math.floor((supplyVoltageV - 1e-9) / forwardVoltageV),
  );

  const e12Match = matchStandardResistor(exactResistanceOhms, 'E12');
  const e24Match = matchStandardResistor(exactResistanceOhms, 'E24');

  const e12Safe = buildLedOption(
    'e12Safe',
    'E12',
    true,
    e12Match.safeOhms,
    exactResistanceOhms,
    supplyVoltageV,
    stringForwardVoltageV,
    parallelStrings,
    effectiveWiring,
  );
  const e24Safe = buildLedOption(
    'e24Safe',
    'E24',
    true,
    e24Match.safeOhms,
    exactResistanceOhms,
    supplyVoltageV,
    stringForwardVoltageV,
    parallelStrings,
    effectiveWiring,
  );
  const e12Nearest = buildLedOption(
    'e12Nearest',
    'E12',
    false,
    e12Match.nearestOhms,
    exactResistanceOhms,
    supplyVoltageV,
    stringForwardVoltageV,
    parallelStrings,
    effectiveWiring,
  );
  const e24Nearest = buildLedOption(
    'e24Nearest',
    'E24',
    false,
    e24Match.nearestOhms,
    exactResistanceOhms,
    supplyVoltageV,
    stringForwardVoltageV,
    parallelStrings,
    effectiveWiring,
  );

  return {
    ok: true,
    solution: {
      topology,
      wiring: effectiveWiring,
      supplyVoltageV,
      forwardVoltageV,
      targetCurrentMa,
      ledsPerString,
      parallelStrings,
      totalLeds: ledsPerString * parallelStrings,
      resistorCount,
      stringForwardVoltageV,
      resistorVoltageV,
      exactResistanceOhms,
      idealTotalCurrentMa,
      idealResistorPowerMw,
      idealEfficiencyRatio,
      maxLedsInSeries,
      sharedResistorWarning: topology === 'parallel' && effectiveWiring === 'shared' && parallelStrings > 1,
      e12Safe,
      e24Safe,
      e12Nearest,
      e24Nearest,
    },
  };
}

export function analyzeVoltageDivider(params: {
  vinV: number;
  r1Ohms: number;
  r2Ohms: number;
  loadOhms: number | null;
}): DividerResult {
  const { vinV, r1Ohms, r2Ohms, loadOhms } = params;

  if (!Number.isFinite(vinV) || !Number.isFinite(r1Ohms) || !Number.isFinite(r2Ohms)) {
    return { ok: false, error: 'invalidNumber' };
  }

  if (vinV <= 0 || r1Ohms <= 0 || r2Ohms <= 0) {
    return { ok: false, error: 'nonPositive' };
  }

  if (
    vinV > MAX_SUPPLY_VOLTAGE_V ||
    r1Ohms < MIN_RESISTANCE_OHMS ||
    r1Ohms > MAX_RESISTANCE_OHMS ||
    r2Ohms < MIN_RESISTANCE_OHMS ||
    r2Ohms > MAX_RESISTANCE_OHMS
  ) {
    return { ok: false, error: 'outOfBounds' };
  }

  if (loadOhms !== null) {
    if (!Number.isFinite(loadOhms) || loadOhms <= 0) {
      return { ok: false, error: 'invalidLoadResistance' };
    }
    if (loadOhms < MIN_RESISTANCE_OHMS || loadOhms > MAX_RESISTANCE_OHMS * 10) {
      return { ok: false, error: 'outOfBounds' };
    }
  }

  const totalR = r1Ohms + r2Ohms;
  const ratio = r2Ohms / totalR;
  const unloadedVoutV = vinV * ratio;
  const theveninOhms = (r1Ohms * r2Ohms) / totalR;
  const quiescentCurrentMa = (vinV / totalR) * 1000;

  const v1 = vinV - unloadedVoutV;
  const r1PowerMw = ((v1 * v1) / r1Ohms) * 1000;
  const r2PowerMw = ((unloadedVoutV * unloadedVoutV) / r2Ohms) * 1000;
  const totalPowerMw = r1PowerMw + r2PowerMw;

  const r1Watt = recommendWattage(r1PowerMw / 1000, DERATING_FACTOR);
  const r2Watt = recommendWattage(r2PowerMw / 1000, DERATING_FACTOR);

  let loaded: DividerLoadedAnalysis | null = null;
  if (loadOhms !== null) {
    const effectiveR2Ohms = (r2Ohms * loadOhms) / (r2Ohms + loadOhms);
    const loadedVoutV = vinV * (effectiveR2Ohms / (r1Ohms + effectiveR2Ohms));
    const sagVolts = unloadedVoutV - loadedVoutV;
    const sagErrorRatio = unloadedVoutV > 0 ? (loadedVoutV - unloadedVoutV) / unloadedVoutV : 0;
    const sagMagnitudeRatio = Math.abs(sagErrorRatio);
    const loadCurrentMa = (loadedVoutV / loadOhms) * 1000;
    const r1CurrentMa = ((vinV - loadedVoutV) / r1Ohms) * 1000;
    const r2CurrentMa = (loadedVoutV / r2Ohms) * 1000;
    const stiffnessRatio = loadOhms / theveninOhms;

    loaded = {
      loadOhms,
      effectiveR2Ohms,
      loadedVoutV,
      sagVolts,
      sagErrorRatio,
      sagMagnitudeRatio,
      loadCurrentMa,
      r1CurrentMa,
      r2CurrentMa,
      stiffnessRatio,
    };
  }

  return {
    ok: true,
    solution: {
      vinV,
      r1Ohms,
      r2Ohms,
      ratio,
      unloadedVoutV,
      theveninOhms,
      quiescentCurrentMa,
      r1PowerMw,
      r2PowerMw,
      totalPowerMw,
      r1RecommendedWattageW: r1Watt.recommendedWattageW,
      r2RecommendedWattageW: r2Watt.recommendedWattageW,
      r1ExceedsStandard: r1Watt.exceedsStandardRating,
      r2ExceedsStandard: r2Watt.exceedsStandardRating,
      r1ColorCode: encode4BandColorCode(r1Ohms, 5),
      r2ColorCode: encode4BandColorCode(r2Ohms, 5),
      loaded,
    },
  };
}

const DECADE_RANGE_CONFIG: Record<
  DecadeRangeId,
  { minExp: number; maxExp: number; preferredLogCenter: number }
> = {
  low: { minExp: 2, maxExp: 4, preferredLogCenter: 3.3 }, // ~100Ω to 91kΩ (sweet spot ~2kΩ)
  mid: { minExp: 3, maxExp: 5, preferredLogCenter: 4.0 }, // ~1kΩ to 910kΩ (sweet spot ~10kΩ)
  high: { minExp: 4, maxExp: 6, preferredLogCenter: 5.0 }, // ~10kΩ to 9.1MΩ (sweet spot ~100kΩ)
};

export function solveDividerE24Pairs(params: {
  vinV: number;
  targetVoutV: number;
  rangeId: DecadeRangeId;
  limit?: number;
}): DividerSolverResult {
  const { vinV, targetVoutV, rangeId, limit = 8 } = params;

  if (!Number.isFinite(vinV) || !Number.isFinite(targetVoutV)) {
    return { ok: false, error: 'invalidNumber' };
  }
  if (vinV <= 0 || targetVoutV <= 0) {
    return { ok: false, error: 'nonPositive' };
  }
  if (vinV > MAX_SUPPLY_VOLTAGE_V) {
    return { ok: false, error: 'outOfBounds' };
  }
  if (targetVoutV >= vinV) {
    return { ok: false, error: 'voutOutOfRange' };
  }

  const config = DECADE_RANGE_CONFIG[rangeId];
  const pool: number[] = [];
  for (let exp = config.minExp; exp <= config.maxExp; exp += 1) {
    const scale = Math.pow(10, exp);
    for (const mant of E24_VALUES) {
      pool.push(roundSigOhm(mant * scale));
    }
  }

  const targetRatio = targetVoutV / vinV;
  const seenKeys = new Set<string>();
  const scored: { candidate: DividerPairCandidate; centerPenalty: number }[] = [];

  for (const r1 of pool) {
    // Ideal R2 = R1 * targetRatio / (1 - targetRatio)
    const idealR2 = (r1 * targetRatio) / (1 - targetRatio);
    if (!Number.isFinite(idealR2) || idealR2 < MIN_RESISTANCE_OHMS || idealR2 > MAX_RESISTANCE_OHMS) {
      continue;
    }
    const r2Match = matchStandardResistor(idealR2, 'E24');
    const r2Idx = pool.findIndex((v) => v >= idealR2 * (1 - 1e-9));
    const r2Options: number[] = [r2Match.nearestOhms, r2Match.safeOhms];
    if (r2Idx >= 0) r2Options.push(pool[r2Idx]);
    if (r2Idx > 0) r2Options.push(pool[r2Idx - 1]);

    for (const r2 of r2Options) {
      if (r2 < pool[0] || r2 > pool[pool.length - 1]) continue;
      const key = `${r1}|${r2}`;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);

      const actualVoutV = vinV * (r2 / (r1 + r2));
      const errorVolts = actualVoutV - targetVoutV;
      const errorRatio = errorVolts / targetVoutV;
      const absErrorRatio = Math.abs(errorRatio);
      const theveninOhms = (r1 * r2) / (r1 + r2);
      const quiescentCurrentMa = (vinV / (r1 + r2)) * 1000;
      const totalPowerMw = ((vinV * vinV) / (r1 + r2)) * 1000;

      const centerPenalty =
        Math.abs(Math.log10(r1) - config.preferredLogCenter) +
        Math.abs(Math.log10(r2) - config.preferredLogCenter);

      scored.push({
        candidate: {
          r1Ohms: r1,
          r2Ohms: r2,
          actualVoutV,
          errorVolts,
          errorRatio,
          absErrorRatio,
          quiescentCurrentMa,
          theveninOhms,
          totalPowerMw,
        },
        centerPenalty,
      });
    }
  }

  // Sort by accuracy first; treat differences within 0.01% as ties preferring nice center values
  scored.sort((a, b) => {
    const errDiff = a.candidate.absErrorRatio - b.candidate.absErrorRatio;
    if (Math.abs(errDiff) > 0.0001) return errDiff;
    return a.centerPenalty - b.centerPenalty;
  });

  // Deduplicate exact same ratios across decades so users see diverse practical pairs
  const distinct: DividerPairCandidate[] = [];
  const usedRatios = new Set<string>();
  for (const item of scored) {
    const ratioSig = item.candidate.actualVoutV.toFixed(5);
    if (usedRatios.has(ratioSig) && distinct.length < limit) {
      // Allow at most one duplicate only if we don't have enough distinct ratios
      continue;
    }
    usedRatios.add(ratioSig);
    distinct.push(item.candidate);
    if (distinct.length >= limit) break;
  }

  if (distinct.length < limit) {
    for (const item of scored) {
      if (distinct.includes(item.candidate)) continue;
      distinct.push(item.candidate);
      if (distinct.length >= limit) break;
    }
  }

  return {
    ok: true,
    vinV,
    targetVoutV,
    targetRatio,
    rangeId,
    candidates: distinct,
  };
}
