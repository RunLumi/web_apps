export type ColorId =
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

export type BandCount = 4 | 5 | 6;
export type DecoderMode = 'bands' | 'encode' | 'smd';
export type ESeriesId = 'E12' | 'E24' | 'E96';
export type SmdFormat = '3-digit' | '4-digit' | 'r-notation' | 'eia-96' | 'jumper';

export type ColorDef = {
  id: ColorId;
  digit: number | null;
  multiplier: number | null;
  multiplierExp: number | null;
  tolerancePct: number | null;
  tcrPpm: number | null;
  hex: string;
  hexLight: string;
  darkText: boolean;
  iecLetter: string;
};

export const COLOR_ORDER: readonly ColorId[] = [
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
  'gold',
  'silver',
];

export const COLOR_DEFS: Readonly<Record<ColorId, ColorDef>> = {
  black: {
    id: 'black',
    digit: 0,
    multiplier: 1,
    multiplierExp: 0,
    tolerancePct: null,
    tcrPpm: 250,
    hex: '#1f2428',
    hexLight: '#49525a',
    darkText: false,
    iecLetter: 'U',
  },
  brown: {
    id: 'brown',
    digit: 1,
    multiplier: 10,
    multiplierExp: 1,
    tolerancePct: 1,
    tcrPpm: 100,
    hex: '#784212',
    hexLight: '#b36b2c',
    darkText: false,
    iecLetter: 'F / S',
  },
  red: {
    id: 'red',
    digit: 2,
    multiplier: 100,
    multiplierExp: 2,
    tolerancePct: 2,
    tcrPpm: 50,
    hex: '#c62828',
    hexLight: '#ef5350',
    darkText: false,
    iecLetter: 'G / R',
  },
  orange: {
    id: 'orange',
    digit: 3,
    multiplier: 1_000,
    multiplierExp: 3,
    tolerancePct: null,
    tcrPpm: 15,
    hex: '#ef6c00',
    hexLight: '#ff9e40',
    darkText: false,
    iecLetter: 'P',
  },
  yellow: {
    id: 'yellow',
    digit: 4,
    multiplier: 10_000,
    multiplierExp: 4,
    tolerancePct: null,
    tcrPpm: 25,
    hex: '#eab308',
    hexLight: '#fde047',
    darkText: true,
    iecLetter: 'Q',
  },
  green: {
    id: 'green',
    digit: 5,
    multiplier: 100_000,
    multiplierExp: 5,
    tolerancePct: 0.5,
    tcrPpm: 20,
    hex: '#2e7d32',
    hexLight: '#66bb6a',
    darkText: false,
    iecLetter: 'D / Z',
  },
  blue: {
    id: 'blue',
    digit: 6,
    multiplier: 1_000_000,
    multiplierExp: 6,
    tolerancePct: 0.25,
    tcrPpm: 10,
    hex: '#1565c0',
    hexLight: '#42a5f5',
    darkText: false,
    iecLetter: 'C / Z',
  },
  violet: {
    id: 'violet',
    digit: 7,
    multiplier: 10_000_000,
    multiplierExp: 7,
    tolerancePct: 0.1,
    tcrPpm: 5,
    hex: '#6a1b9a',
    hexLight: '#ab47bc',
    darkText: false,
    iecLetter: 'B / M',
  },
  grey: {
    id: 'grey',
    digit: 8,
    multiplier: 100_000_000,
    multiplierExp: 8,
    tolerancePct: 0.05,
    tcrPpm: 1,
    hex: '#6e7681',
    hexLight: '#9ca3af',
    darkText: false,
    iecLetter: 'K',
  },
  white: {
    id: 'white',
    digit: 9,
    multiplier: 1_000_000_000,
    multiplierExp: 9,
    tolerancePct: null,
    tcrPpm: null,
    hex: '#f3f4f6',
    hexLight: '#ffffff',
    darkText: true,
    iecLetter: '',
  },
  gold: {
    id: 'gold',
    digit: null,
    multiplier: 0.1,
    multiplierExp: -1,
    tolerancePct: 5,
    tcrPpm: null,
    hex: '#c59b27',
    hexLight: '#e6c65e',
    darkText: true,
    iecLetter: 'J',
  },
  silver: {
    id: 'silver',
    digit: null,
    multiplier: 0.01,
    multiplierExp: -2,
    tolerancePct: 10,
    tcrPpm: null,
    hex: '#9aa5b1',
    hexLight: '#cbd2d9',
    darkText: true,
    iecLetter: 'K',
  },
};

export const FIRST_DIGIT_COLORS: readonly ColorId[] = [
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

export const DIGIT_COLORS: readonly ColorId[] = [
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

export const MULTIPLIER_COLORS: readonly ColorId[] = [
  'silver',
  'gold',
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

export const TOLERANCE_COLORS: readonly ColorId[] = [
  'grey',
  'violet',
  'blue',
  'green',
  'brown',
  'red',
  'gold',
  'silver',
];

export const TCR_COLORS: readonly ColorId[] = [
  'black',
  'brown',
  'red',
  'orange',
  'yellow',
  'green',
  'blue',
  'violet',
  'grey',
];

/** IEC 60063 E12 standard series base values */
export const E12_VALUES: readonly number[] = [10, 12, 15, 18, 22, 27, 33, 39, 47, 56, 68, 82];

/** IEC 60063 E24 standard series base values */
export const E24_VALUES: readonly number[] = [
  10, 11, 12, 13, 15, 16, 18, 20, 22, 24, 27, 30, 33, 36, 39, 43, 47, 51, 56, 62, 68, 75, 82, 91,
];

/** IEC 60063 E96 / EIA-96 standard 96 base values (codes 01..96) */
export const E96_VALUES: readonly number[] = [
  100, 102, 105, 107, 110, 113, 115, 118,
  121, 124, 127, 130, 133, 137, 140, 143,
  147, 150, 154, 158, 162, 165, 169, 174,
  178, 182, 187, 191, 196, 200, 205, 210,
  215, 221, 226, 232, 237, 243, 249, 255,
  261, 267, 274, 280, 287, 294, 301, 309,
  316, 324, 332, 340, 348, 357, 365, 374,
  383, 392, 402, 412, 422, 432, 442, 453,
  464, 475, 487, 499, 511, 523, 536, 549,
  562, 576, 590, 604, 619, 634, 649, 665,
  681, 698, 715, 732, 750, 768, 787, 806,
  825, 845, 866, 887, 909, 931, 953, 976,
];

/** EIA-96 multiplier code lookup */
export const EIA96_MULTIPLIERS: Readonly<Record<string, number>> = {
  Z: 0.001,
  Y: 0.01,
  R: 0.01,
  X: 0.1,
  S: 0.1,
  A: 1,
  B: 10,
  H: 10,
  C: 100,
  D: 1_000,
  E: 10_000,
  F: 100_000,
};

export type BenchPreset = {
  id: string;
  ohms: number;
  label: string;
  bands4: [ColorId, ColorId, ColorId, ColorId];
};

export const BENCH_PRESETS: readonly BenchPreset[] = [
  { id: '220', ohms: 220, label: '220 Ω', bands4: ['red', 'red', 'brown', 'gold'] },
  { id: '330', ohms: 330, label: '330 Ω', bands4: ['orange', 'orange', 'brown', 'gold'] },
  { id: '1k', ohms: 1_000, label: '1 kΩ', bands4: ['brown', 'black', 'red', 'gold'] },
  { id: '4k7', ohms: 4_700, label: '4.7 kΩ', bands4: ['yellow', 'violet', 'red', 'gold'] },
  { id: '10k', ohms: 10_000, label: '10 kΩ', bands4: ['brown', 'black', 'orange', 'gold'] },
  { id: '47k', ohms: 47_000, label: '47 kΩ', bands4: ['yellow', 'violet', 'orange', 'gold'] },
  { id: '100k', ohms: 100_000, label: '100 kΩ', bands4: ['brown', 'black', 'yellow', 'gold'] },
  { id: '1M', ohms: 1_000_000, label: '1 MΩ', bands4: ['brown', 'black', 'green', 'gold'] },
];

export type ResistorErrorCode =
  | 'invalidBandCount'
  | 'invalidFirstBand'
  | 'invalidDigitBand'
  | 'invalidMultiplierBand'
  | 'invalidToleranceBand'
  | 'invalidTcrBand'
  | 'emptyValue'
  | 'invalidValue'
  | 'outOfRange'
  | 'emptySmd'
  | 'invalidSmd'
  | 'invalidEia96Index';

export type NearestStandard = {
  series: ESeriesId;
  value: number;
  formatted: string;
  euroFormatted: string;
  errorPct: number;
  isExact: boolean;
};

export type DecodedResistor = {
  bandCount: BandCount;
  bands: ColorId[];
  ohms: number;
  minOhms: number;
  maxOhms: number;
  tolerancePct: number;
  tcrPpm: number | null;
  bodyStyle: 'carbon' | 'metal';
  formatted: string;
  euroFormatted: string;
  minFormatted: string;
  maxFormatted: string;
  nearest: Record<ESeriesId, NearestStandard>;
};

export type EncodedResistor = DecodedResistor & {
  targetOhms: number;
  encodingErrorPct: number;
  exactMatch: boolean;
};

export type SmdDecoded = {
  code: string;
  format: SmdFormat;
  ohms: number;
  formatted: string;
  euroFormatted: string;
  tolerancePct: number | null;
  toleranceIsTypical: boolean;
  minOhms: number | null;
  maxOhms: number | null;
  minFormatted: string | null;
  maxFormatted: string | null;
  significand: number;
  multiplier: number;
  eia96Index: number | null;
  eia96Letter: string | null;
  nearest: Record<ESeriesId, NearestStandard> | null;
};

export type Result<T> =
  | { ok: true; value: T }
  | { ok: false; error: ResistorErrorCode };

export const MIN_RESISTANCE_OHMS = 0.01;
export const MAX_RESISTANCE_OHMS = 999_000_000_000;

/** Clean binary floating-point artifacts like 4.700000000000001 -> 4.7 */
export function cleanFloat(n: number): number {
  if (!Number.isFinite(n) || n === 0) return 0;
  return Number(n.toPrecision(12));
}

function trimTrailingZeros(s: string): string {
  if (!s.includes('.')) return s;
  return s.replace(/\.?0+$/, '');
}

/** Format resistance in IEC SI units (Ω, kΩ, MΩ, GΩ) */
export function formatOhms(ohms: number): string {
  const clean = cleanFloat(ohms);
  if (clean === 0) return '0 Ω';
  const abs = Math.abs(clean);
  if (abs >= 1e9) return `${trimTrailingZeros((clean / 1e9).toPrecision(6))} GΩ`;
  if (abs >= 1e6) return `${trimTrailingZeros((clean / 1e6).toPrecision(6))} MΩ`;
  if (abs >= 1e3) return `${trimTrailingZeros((clean / 1e3).toPrecision(6))} kΩ`;
  if (abs >= 1) return `${trimTrailingZeros(clean.toPrecision(6))} Ω`;
  if (abs >= 0.001) return `${trimTrailingZeros(clean.toFixed(6))} Ω`;
  return `${trimTrailingZeros(clean.toPrecision(4))} Ω`;
}

/** Format resistance in compact multiplier-replaced European/IEC 60062 notation (e.g., 4k7, 4R7, R22) */
export function formatEuroNotation(ohms: number): string {
  const clean = cleanFloat(ohms);
  if (clean === 0) return '0R';
  const abs = Math.abs(clean);

  const toRkm = (scaled: number, suffix: string): string => {
    const str = trimTrailingZeros(scaled.toPrecision(6));
    if (str.includes('.')) {
      const [intPart, fracPart] = str.split('.');
      if (intPart === '0' && suffix === 'R') {
        return `R${fracPart}`;
      }
      return `${intPart}${suffix}${fracPart}`;
    }
    return `${str}${suffix}`;
  };

  if (abs >= 1e9) return toRkm(clean / 1e9, 'G');
  if (abs >= 1e6) return toRkm(clean / 1e6, 'M');
  if (abs >= 1e3) return toRkm(clean / 1e3, 'k');
  return toRkm(clean, 'R');
}

/** Format a signed percentage error like "+0.43%" or "0.00%" */
export function formatSignedError(pct: number): string {
  const clean = Math.abs(pct) < 0.0005 ? 0 : pct;
  const sign = clean > 0 ? '+' : '';
  return `${sign}${clean.toFixed(2)}%`;
}

/** Format tolerance value cleanly (e.g. 0.05 -> "±0.05%", 5 -> "±5%") */
export function formatTolerance(pct: number): string {
  return `±${trimTrailingZeros(pct.toFixed(2))}%`;
}

/** Format multiplier cleanly (e.g. 0.01 -> "×0.01", 1000 -> "×1 k", 1000000 -> "×1 M") */
export function formatMultiplier(mult: number): string {
  if (mult >= 1e9) return `×${trimTrailingZeros((mult / 1e9).toFixed(2))} G`;
  if (mult >= 1e6) return `×${trimTrailingZeros((mult / 1e6).toFixed(2))} M`;
  if (mult >= 1e3) return `×${trimTrailingZeros((mult / 1e3).toFixed(2))} k`;
  return `×${trimTrailingZeros(mult.toFixed(4))}`;
}

/** Find the nearest preferred standard value in E12, E24, or E96 using log-space distance */
export function findNearestESeries(ohms: number, series: ESeriesId): NearestStandard {
  const table = series === 'E12' ? E12_VALUES : series === 'E24' ? E24_VALUES : E96_VALUES;
  const baseScale = series === 'E96' ? 100 : 10;

  if (ohms <= 0 || !Number.isFinite(ohms)) {
    return {
      series,
      value: 0,
      formatted: formatOhms(0),
      euroFormatted: formatEuroNotation(0),
      errorPct: 0,
      isExact: true,
    };
  }

  const baseExp = Math.floor(Math.log10(ohms));
  let bestVal = ohms;
  let bestLogDist = Infinity;

  for (let exp = baseExp - 1; exp <= baseExp + 1; exp++) {
    const decade = Math.pow(10, exp);
    for (const entry of table) {
      const candidate = cleanFloat((entry / baseScale) * decade);
      const dist = Math.abs(Math.log10(candidate / ohms));
      if (dist < bestLogDist) {
        bestLogDist = dist;
        bestVal = candidate;
      }
    }
  }

  const errorPct = cleanFloat(((bestVal - ohms) / ohms) * 100);
  return {
    series,
    value: bestVal,
    formatted: formatOhms(bestVal),
    euroFormatted: formatEuroNotation(bestVal),
    errorPct,
    isExact: Math.abs(errorPct) < 0.001,
  };
}

export function findAllNearestSeries(ohms: number): Record<ESeriesId, NearestStandard> {
  return {
    E12: findNearestESeries(ohms, 'E12'),
    E24: findNearestESeries(ohms, 'E24'),
    E96: findNearestESeries(ohms, 'E96'),
  };
}

function buildDecoded(
  bandCount: BandCount,
  bands: ColorId[],
  ohms: number,
  tolerancePct: number,
  tcrPpm: number | null,
): DecodedResistor {
  const cleanOhms = cleanFloat(ohms);
  const minOhms = cleanFloat(cleanOhms * (1 - tolerancePct / 100));
  const maxOhms = cleanFloat(cleanOhms * (1 + tolerancePct / 100));

  return {
    bandCount,
    bands,
    ohms: cleanOhms,
    minOhms,
    maxOhms,
    tolerancePct,
    tcrPpm,
    bodyStyle: tolerancePct >= 5 ? 'carbon' : 'metal',
    formatted: formatOhms(cleanOhms),
    euroFormatted: formatEuroNotation(cleanOhms),
    minFormatted: formatOhms(minOhms),
    maxFormatted: formatOhms(maxOhms),
    nearest: findAllNearestSeries(cleanOhms),
  };
}

/** Decode IEC 60062 4-band, 5-band, or 6-band color rings */
export function decodeColorBands(bandCount: BandCount, bands: readonly ColorId[]): Result<DecodedResistor> {
  if (bandCount !== 4 && bandCount !== 5 && bandCount !== 6) {
    return { ok: false, error: 'invalidBandCount' };
  }
  if (bands.length !== bandCount) {
    return { ok: false, error: 'invalidBandCount' };
  }

  const b0 = COLOR_DEFS[bands[0]];
  if (!b0 || b0.digit === null || b0.digit < 1) {
    return { ok: false, error: 'invalidFirstBand' };
  }

  const digitCount = bandCount === 4 ? 2 : 3;
  let significand = b0.digit;
  for (let i = 1; i < digitCount; i++) {
    const def = COLOR_DEFS[bands[i]];
    if (!def || def.digit === null) {
      return { ok: false, error: 'invalidDigitBand' };
    }
    significand = significand * 10 + def.digit;
  }

  const multDef = COLOR_DEFS[bands[digitCount]];
  if (!multDef || multDef.multiplier === null) {
    return { ok: false, error: 'invalidMultiplierBand' };
  }

  const tolDef = COLOR_DEFS[bands[digitCount + 1]];
  if (!tolDef || tolDef.tolerancePct === null) {
    return { ok: false, error: 'invalidToleranceBand' };
  }

  let tcrPpm: number | null = null;
  if (bandCount === 6) {
    const tcrDef = COLOR_DEFS[bands[5]];
    if (!tcrDef || tcrDef.tcrPpm === null) {
      return { ok: false, error: 'invalidTcrBand' };
    }
    tcrPpm = tcrDef.tcrPpm;
  }

  const ohms = cleanFloat(significand * multDef.multiplier);
  return {
    ok: true,
    value: buildDecoded(bandCount, [...bands], ohms, tolDef.tolerancePct, tcrPpm),
  };
}

const SUFFIX_MULTIPLIERS: Readonly<Record<string, number>> = {
  '': 1,
  r: 1,
  R: 1,
  ohm: 1,
  ohms: 1,
  'Ω': 1,
  'ω': 1,
  m: 0.001,
  'mΩ': 0.001,
  k: 1_000,
  K: 1_000,
  'kΩ': 1_000,
  'KΩ': 1_000,
  kohm: 1_000,
  kohms: 1_000,
  M: 1_000_000,
  'MΩ': 1_000_000,
  Mohm: 1_000_000,
  Mohms: 1_000_000,
  mohm: 1_000_000,
  mohms: 1_000_000,
  G: 1_000_000_000,
  'GΩ': 1_000_000_000,
  Gohm: 1_000_000_000,
  Gohms: 1_000_000_000,
  gohm: 1_000_000_000,
  gohms: 1_000_000_000,
};

/**
 * Parse flexible resistance input:
 * - Plain numbers: "4700", "4,700", "0.22", "1e6"
 * - SI suffix: "4.7k", "4.7 kΩ", "10M", "470R", "1.2G", "100m"
 * - European RKM: "4k7", "4R7", "0R22", "R22", "2M2", "1k5"
 */
export function parseResistanceInput(raw: string): Result<number> {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: 'emptyValue' };
  }

  // Strip spaces & commas used as thousands separators (keep dot decimals)
  const compact = trimmed.replaceAll(',', '').replace(/\s+/g, '');

  // European RKM notation: 4k7, 4R7, R22, 0R22, 2M2, 1G5
  const rkmMatch = /^(\d*)([rRkKMG])(\d+)$/.exec(compact);
  if (rkmMatch) {
    const intPart = rkmMatch[1] || '0';
    const letter = rkmMatch[2];
    const fracPart = rkmMatch[3];
    const num = Number(`${intPart}.${fracPart}`);
    const mult = letter === 'r' || letter === 'R'
      ? 1
      : letter === 'k' || letter === 'K'
        ? 1_000
        : letter === 'M'
          ? 1_000_000
          : 1_000_000_000;
    const value = cleanFloat(num * mult);
    if (!Number.isFinite(value) || value < 0) {
      return { ok: false, error: 'invalidValue' };
    }
    return { ok: true, value };
  }

  // Standard number + optional suffix: "4.7k", "470Ω", "100M", "1e3"
  const numSuffixMatch = /^(\d+(?:\.\d+)?|\.\d+)(?:[eE]([+-]?\d+))?([a-zA-ZΩω]*)$/.exec(compact);
  if (!numSuffixMatch) {
    return { ok: false, error: 'invalidValue' };
  }

  const baseNum = Number(numSuffixMatch[1] + (numSuffixMatch[2] ? `e${numSuffixMatch[2]}` : ''));
  const suffixRaw = numSuffixMatch[3];
  const mult = SUFFIX_MULTIPLIERS[suffixRaw] ?? SUFFIX_MULTIPLIERS[suffixRaw.toLowerCase()];

  // Guard case-sensitive 'm' vs 'M' when suffix is exactly 'm' or 'M'
  let resolvedMult = mult;
  if (suffixRaw === 'm' || suffixRaw === 'mΩ') resolvedMult = 0.001;
  else if (suffixRaw === 'M' || suffixRaw === 'MΩ') resolvedMult = 1_000_000;

  if (!Number.isFinite(baseNum) || resolvedMult === undefined) {
    return { ok: false, error: 'invalidValue' };
  }

  const value = cleanFloat(baseNum * resolvedMult);
  if (!Number.isFinite(value) || value < 0) {
    return { ok: false, error: 'invalidValue' };
  }
  return { ok: true, value };
}

function digitToColor(d: number): ColorId {
  return DIGIT_COLORS[d];
}

function expToMultiplierColor(exp: number): ColorId | null {
  for (const id of MULTIPLIER_COLORS) {
    if (COLOR_DEFS[id].multiplierExp === exp) return id;
  }
  return null;
}

/** Reverse encode a resistance value (Ω) into 4-band, 5-band, or 6-band color rings */
export function encodeResistance(
  ohms: number,
  bandCount: BandCount,
  toleranceColor: ColorId,
  tcrColor: ColorId = 'brown',
): Result<EncodedResistor> {
  if (!Number.isFinite(ohms) || ohms < MIN_RESISTANCE_OHMS || ohms > MAX_RESISTANCE_OHMS) {
    return { ok: false, error: 'outOfRange' };
  }

  const tolDef = COLOR_DEFS[toleranceColor];
  if (!tolDef || tolDef.tolerancePct === null) {
    return { ok: false, error: 'invalidToleranceBand' };
  }

  let tcrPpm: number | null = null;
  if (bandCount === 6) {
    const tcrDef = COLOR_DEFS[tcrColor];
    if (!tcrDef || tcrDef.tcrPpm === null) {
      return { ok: false, error: 'invalidTcrBand' };
    }
    tcrPpm = tcrDef.tcrPpm;
  }

  const digitCount = bandCount === 4 ? 2 : 3;
  const minSig = Math.pow(10, digitCount - 1);
  const maxSig = Math.pow(10, digitCount) - 1;

  // Choose initial exponent such that significand is in [minSig, maxSig]
  let exp = Math.floor(Math.log10(ohms)) - (digitCount - 1);
  let sig = Math.round(ohms / Math.pow(10, exp));

  if (sig > maxSig) {
    sig = Math.round(sig / 10);
    exp += 1;
  } else if (sig < minSig) {
    sig = Math.round(ohms / Math.pow(10, exp - 1));
    exp -= 1;
  }

  // Clamp exponent to available multiplier bands [-2, 9]
  if (exp < -2) {
    exp = -2;
    sig = Math.round(ohms / Math.pow(10, -2));
    if (sig < minSig) {
      return { ok: false, error: 'outOfRange' };
    }
  }
  if (exp > 9) {
    return { ok: false, error: 'outOfRange' };
  }

  const multColor = expToMultiplierColor(exp);
  if (!multColor || sig < minSig || sig > maxSig) {
    return { ok: false, error: 'outOfRange' };
  }

  const digits = String(sig).split('').map((ch) => Number(ch));
  const bands: ColorId[] = [
    ...digits.map((d) => digitToColor(d)),
    multColor,
    toleranceColor,
  ];
  if (bandCount === 6) {
    bands.push(tcrColor);
  }

  const encodedOhms = cleanFloat(sig * Math.pow(10, exp));
  const errorPct = cleanFloat(((encodedOhms - ohms) / ohms) * 100);
  const decoded = buildDecoded(bandCount, bands, encodedOhms, tolDef.tolerancePct, tcrPpm);

  return {
    ok: true,
    value: {
      ...decoded,
      targetOhms: cleanFloat(ohms),
      encodingErrorPct: errorPct,
      exactMatch: Math.abs(errorPct) < 0.001,
    },
  };
}

/** Decode SMD resistor markings: 3-digit, 4-digit, R-notation, EIA-96, and 0-ohm jumpers */
export function decodeSmdCode(raw: string): Result<SmdDecoded> {
  const code = raw.trim().toUpperCase().replace(/\s+/g, '');
  if (!code) {
    return { ok: false, error: 'emptySmd' };
  }

  // Zero-ohm jumper markings
  if (/^0{1,4}$/.test(code)) {
    return {
      ok: true,
      value: {
        code,
        format: 'jumper',
        ohms: 0,
        formatted: formatOhms(0),
        euroFormatted: '0R',
        tolerancePct: null,
        toleranceIsTypical: false,
        minOhms: null,
        maxOhms: null,
        minFormatted: null,
        maxFormatted: null,
        significand: 0,
        multiplier: 1,
        eia96Index: null,
        eia96Letter: null,
        nearest: null,
      },
    };
  }

  // EIA-96: 2 digits (01..96) + multiplier letter (A-F, H, R, S, X, Y, Z)
  const eiaMatch = /^(\d{2})([A-FHRSXYZ])$/.exec(code);
  if (eiaMatch) {
    const idx = Number(eiaMatch[1]);
    const letter = eiaMatch[2];
    if (idx < 1 || idx > 96) {
      return { ok: false, error: 'invalidEia96Index' };
    }
    const significand = E96_VALUES[idx - 1];
    const multiplier = EIA96_MULTIPLIERS[letter];
    const ohms = cleanFloat(significand * multiplier);
    const tol = 1;
    const minOhms = cleanFloat(ohms * (1 - tol / 100));
    const maxOhms = cleanFloat(ohms * (1 + tol / 100));
    return {
      ok: true,
      value: {
        code,
        format: 'eia-96',
        ohms,
        formatted: formatOhms(ohms),
        euroFormatted: formatEuroNotation(ohms),
        tolerancePct: tol,
        toleranceIsTypical: false,
        minOhms,
        maxOhms,
        minFormatted: formatOhms(minOhms),
        maxFormatted: formatOhms(maxOhms),
        significand,
        multiplier,
        eia96Index: idx,
        eia96Letter: letter,
        nearest: findAllNearestSeries(ohms),
      },
    };
  }

  // R-notation: e.g., 4R7, 0R22, R22, 10R5, 4R70
  if (/^(?:\d*R\d+|\d+R\d*)$/.test(code) && code !== 'R') {
    const numStr = code.replace('R', '.');
    const ohms = cleanFloat(Number(numStr));
    if (!Number.isFinite(ohms) || ohms < 0) {
      return { ok: false, error: 'invalidSmd' };
    }
    return {
      ok: true,
      value: {
        code,
        format: 'r-notation',
        ohms,
        formatted: formatOhms(ohms),
        euroFormatted: formatEuroNotation(ohms),
        tolerancePct: null,
        toleranceIsTypical: false,
        minOhms: null,
        maxOhms: null,
        minFormatted: null,
        maxFormatted: null,
        significand: ohms,
        multiplier: 1,
        eia96Index: null,
        eia96Letter: null,
        nearest: ohms > 0 ? findAllNearestSeries(ohms) : null,
      },
    };
  }

  // 3-digit standard SMD: e.g., 472 = 47 × 10² = 4.7 kΩ (±5% typical)
  if (/^\d{3}$/.test(code)) {
    const significand = Number(code.slice(0, 2));
    const exp = Number(code[2]);
    const multiplier = Math.pow(10, exp);
    const ohms = cleanFloat(significand * multiplier);
    const tol = 5;
    const minOhms = cleanFloat(ohms * (1 - tol / 100));
    const maxOhms = cleanFloat(ohms * (1 + tol / 100));
    return {
      ok: true,
      value: {
        code,
        format: '3-digit',
        ohms,
        formatted: formatOhms(ohms),
        euroFormatted: formatEuroNotation(ohms),
        tolerancePct: tol,
        toleranceIsTypical: true,
        minOhms,
        maxOhms,
        minFormatted: formatOhms(minOhms),
        maxFormatted: formatOhms(maxOhms),
        significand,
        multiplier,
        eia96Index: null,
        eia96Letter: null,
        nearest: ohms > 0 ? findAllNearestSeries(ohms) : null,
      },
    };
  }

  // 4-digit precision SMD: e.g., 1002 = 100 × 10² = 10 kΩ (±1% typical)
  if (/^\d{4}$/.test(code)) {
    const significand = Number(code.slice(0, 3));
    const exp = Number(code[3]);
    const multiplier = Math.pow(10, exp);
    const ohms = cleanFloat(significand * multiplier);
    const tol = 1;
    const minOhms = cleanFloat(ohms * (1 - tol / 100));
    const maxOhms = cleanFloat(ohms * (1 + tol / 100));
    return {
      ok: true,
      value: {
        code,
        format: '4-digit',
        ohms,
        formatted: formatOhms(ohms),
        euroFormatted: formatEuroNotation(ohms),
        tolerancePct: tol,
        toleranceIsTypical: true,
        minOhms,
        maxOhms,
        minFormatted: formatOhms(minOhms),
        maxFormatted: formatOhms(maxOhms),
        significand,
        multiplier,
        eia96Index: null,
        eia96Letter: null,
        nearest: ohms > 0 ? findAllNearestSeries(ohms) : null,
      },
    };
  }

  return { ok: false, error: 'invalidSmd' };
}

/** Switch bands cleanly when changing between 4, 5, and 6 bands while preserving nominal resistance */
export function convertBandCount(
  current: DecodedResistor,
  nextCount: BandCount,
): ColorId[] {
  const tolColor = current.bands[current.bandCount === 4 ? 3 : 4];
  const tcrColor = current.bandCount === 6 ? current.bands[5] : 'brown';
  const encoded = encodeResistance(current.ohms, nextCount, tolColor, tcrColor);
  if (encoded.ok) {
    return encoded.value.bands;
  }
  if (nextCount === 4) return ['yellow', 'violet', 'red', 'gold'];
  if (nextCount === 5) return ['yellow', 'violet', 'black', 'brown', 'brown'];
  return ['yellow', 'violet', 'black', 'brown', 'brown', 'brown'];
}
