export type UnitSystem = 'metric' | 'imperial';

export type TireSpec = {
  widthMm: number;
  aspectRatioPct: number;
  rimInches: number;
};

export type TireMetrics = TireSpec & {
  code: string;
  sidewallMm: number;
  sidewallIn: number;
  widthIn: number;
  rimMm: number;
  diameterMm: number;
  diameterIn: number;
  circumferenceMm: number;
  circumferenceIn: number;
  revsPerKm: number;
  revsPerMile: number;
};

export type MetricDelta = {
  mm: number;
  inches: number;
  pct: number;
};

export type SpeedometerRow = {
  indicated: number;
  actual: number;
  diff: number;
};

export type FitmentStatus = 'safe' | 'warning';

export type TireComparison = {
  original: TireMetrics;
  next: TireMetrics;
  diameterDelta: MetricDelta;
  sidewallDelta: MetricDelta;
  widthDelta: MetricDelta;
  rimDelta: MetricDelta;
  circumferenceDelta: MetricDelta;
  groundClearanceDeltaMm: number;
  groundClearanceDeltaIn: number;
  revsPerKmDiff: number;
  revsPerMileDiff: number;
  speedRatio: number;
  speedErrorPct: number;
  actualAt60: number;
  fitmentStatus: FitmentStatus;
  withinSafeLimit: boolean;
  speedometerRows: SpeedometerRow[];
};

export type TireField = 'widthMm' | 'aspectRatioPct' | 'rimInches' | 'code';
export type TireSide = 'original' | 'new';
export type TireErrorCode = 'empty' | 'invalid_format' | 'invalid_number' | 'out_of_range';

export type Result<T> =
  | { ok: true; value: T }
  | { ok: false; error: TireErrorCode; field?: TireField; side?: TireSide };

export type TireInputMode = 'code' | 'fields';
export type TireInputKey = 'code' | 'width' | 'aspect' | 'rim';

export type TirePreset = {
  id: 'sedanPlusOne' | 'economyPlusOne' | 'hatchLowProfile' | 'sportPlusOne' | 'suvOversize';
  original: string;
  next: string;
};

export const MM_PER_INCH = 25.4;
export const MM_PER_KM = 1_000_000;
export const MM_PER_MILE = 1_609_344;
export const SAFE_DIAMETER_PCT = 3;

export const TIRE_BOUNDS = {
  widthMm: { min: 100, max: 500 },
  aspectRatioPct: { min: 20, max: 100 },
  rimInches: { min: 10, max: 30 },
} as const;

export const SPEEDOMETER_POINTS = [20, 30, 40, 50, 60, 65, 70, 80, 100, 120] as const;

export const DEFAULT_ORIGINAL_CODE = '205/55R16';
export const DEFAULT_NEW_CODE = '225/45R17';

export const TIRE_PRESETS: readonly TirePreset[] = [
  { id: 'sedanPlusOne', original: '205/55R16', next: '225/45R17' },
  { id: 'economyPlusOne', original: '195/65R15', next: '205/55R16' },
  { id: 'hatchLowProfile', original: '215/45R17', next: '225/40R18' },
  { id: 'sportPlusOne', original: '225/45R17', next: '245/40R18' },
  { id: 'suvOversize', original: '245/70R16', next: '265/70R17' },
];

// After the size, a sidewall may also print C (commercial), XL and the load index with speed symbol.
const TIRE_CODE_RE =
  /^(?:P|LT|ST|C)?\s*(\d{3}(?:\.\d+)?)\s*\/\s*(\d{2,3}(?:\.\d+)?)\s*(?:Z|V|H|S|T|W|Y)?\s*[RDB-]\s*(\d{2}(?:\.\d+)?)(?:\s*C\b)?(?:\s+XL)?(?:\s+(?:\d{2,3}(?:\/\d{2,3})?\s*[HJ-NP-WY]|\(\d{2,3}(?:\/\d{2,3})?\s*[HJ-NP-WY]\)))?(?:\s+XL)?$/i;

export function formatTireCode(spec: TireSpec): string {
  const width = formatNumber(spec.widthMm, 1);
  const aspect = formatNumber(spec.aspectRatioPct, 1);
  const rim = formatNumber(spec.rimInches, 1);
  return `${width}/${aspect}R${rim}`;
}

export function formatNumber(value: number, maxDecimals = 1): string {
  if (!Number.isFinite(value)) return '—';
  const rounded = Number(value.toFixed(maxDecimals));
  return Object.is(rounded, -0) ? '0' : String(rounded);
}

export function formatSigned(value: number, decimals = 1): string {
  if (!Number.isFinite(value)) return '—';
  const rounded = Number(value.toFixed(decimals));
  const clean = Object.is(rounded, -0) ? 0 : rounded;
  const text = clean.toFixed(decimals);
  return clean > 0 ? `+${text}` : text;
}

export function validateTireSpec(spec: TireSpec, side?: TireSide): Result<TireSpec> {
  if (!Number.isFinite(spec.widthMm)) {
    return { ok: false, error: 'invalid_number', field: 'widthMm', side };
  }
  if (spec.widthMm < TIRE_BOUNDS.widthMm.min || spec.widthMm > TIRE_BOUNDS.widthMm.max) {
    return { ok: false, error: 'out_of_range', field: 'widthMm', side };
  }

  if (!Number.isFinite(spec.aspectRatioPct)) {
    return { ok: false, error: 'invalid_number', field: 'aspectRatioPct', side };
  }
  if (
    spec.aspectRatioPct < TIRE_BOUNDS.aspectRatioPct.min ||
    spec.aspectRatioPct > TIRE_BOUNDS.aspectRatioPct.max
  ) {
    return { ok: false, error: 'out_of_range', field: 'aspectRatioPct', side };
  }

  if (!Number.isFinite(spec.rimInches)) {
    return { ok: false, error: 'invalid_number', field: 'rimInches', side };
  }
  if (spec.rimInches < TIRE_BOUNDS.rimInches.min || spec.rimInches > TIRE_BOUNDS.rimInches.max) {
    return { ok: false, error: 'out_of_range', field: 'rimInches', side };
  }

  return {
    ok: true,
    value: {
      widthMm: spec.widthMm,
      aspectRatioPct: spec.aspectRatioPct,
      rimInches: spec.rimInches,
    },
  };
}

export function parseTireField(
  raw: string,
  field: 'widthMm' | 'aspectRatioPct' | 'rimInches',
  side?: TireSide,
): Result<number> {
  const trimmed = raw.trim().replace(',', '.');
  if (!trimmed) {
    return { ok: false, error: 'empty', field, side };
  }
  if (!/^-?\d+(?:\.\d+)?$/.test(trimmed)) {
    return { ok: false, error: 'invalid_number', field, side };
  }
  const value = Number(trimmed);
  if (!Number.isFinite(value)) {
    return { ok: false, error: 'invalid_number', field, side };
  }
  const bounds = TIRE_BOUNDS[field];
  if (value < bounds.min || value > bounds.max) {
    return { ok: false, error: 'out_of_range', field, side };
  }
  return { ok: true, value };
}

// Which input the user has to correct. A size typed as a code is corrected in the code input,
// even when the error names one of its dimensions.
export function invalidInput(result: Result<unknown>, mode: TireInputMode): TireInputKey | undefined {
  if (result.ok) return undefined;
  if (mode === 'code') return 'code';
  if (result.field === 'widthMm') return 'width';
  if (result.field === 'aspectRatioPct') return 'aspect';
  if (result.field === 'rimInches') return 'rim';
  return 'code';
}

export function parseTireString(raw: string, side?: TireSide): Result<TireSpec> {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: 'empty', field: 'code', side };
  }

  const match = trimmed.match(TIRE_CODE_RE);
  if (!match) {
    return { ok: false, error: 'invalid_format', field: 'code', side };
  }

  const spec: TireSpec = {
    widthMm: Number(match[1]),
    aspectRatioPct: Number(match[2]),
    rimInches: Number(match[3]),
  };
  return validateTireSpec(spec, side);
}

export function computeTireMetrics(input: TireSpec | string, side?: TireSide): Result<TireMetrics> {
  const parsed = typeof input === 'string' ? parseTireString(input, side) : validateTireSpec(input, side);
  if (!parsed.ok) return parsed;

  const { widthMm, aspectRatioPct, rimInches } = parsed.value;
  const sidewallMm = widthMm * (aspectRatioPct / 100);
  const rimMm = rimInches * MM_PER_INCH;
  const diameterMm = rimMm + 2 * sidewallMm;
  const circumferenceMm = Math.PI * diameterMm;
  const revsPerKm = MM_PER_KM / circumferenceMm;
  const revsPerMile = MM_PER_MILE / circumferenceMm;

  return {
    ok: true,
    value: {
      widthMm,
      aspectRatioPct,
      rimInches,
      code: formatTireCode(parsed.value),
      sidewallMm,
      sidewallIn: sidewallMm / MM_PER_INCH,
      widthIn: widthMm / MM_PER_INCH,
      rimMm,
      diameterMm,
      diameterIn: diameterMm / MM_PER_INCH,
      circumferenceMm,
      circumferenceIn: circumferenceMm / MM_PER_INCH,
      revsPerKm,
      revsPerMile,
    },
  };
}

function makeDelta(originalMm: number, nextMm: number): MetricDelta {
  const mm = nextMm - originalMm;
  return {
    mm,
    inches: mm / MM_PER_INCH,
    pct: (mm / originalMm) * 100,
  };
}

export function buildSpeedometerTable(
  originalDiameterMm: number,
  nextDiameterMm: number,
  points: readonly number[] = SPEEDOMETER_POINTS,
): SpeedometerRow[] {
  const ratio = nextDiameterMm / originalDiameterMm;
  return points.map((indicated) => {
    const actual = indicated * ratio;
    return {
      indicated,
      actual,
      diff: actual - indicated,
    };
  });
}

export function compareTires(
  originalInput: TireSpec | string,
  nextInput: TireSpec | string,
): Result<TireComparison> {
  const originalRes = computeTireMetrics(originalInput, 'original');
  if (!originalRes.ok) return originalRes;

  const nextRes = computeTireMetrics(nextInput, 'new');
  if (!nextRes.ok) return nextRes;

  const original = originalRes.value;
  const next = nextRes.value;

  const diameterDelta = makeDelta(original.diameterMm, next.diameterMm);
  const sidewallDelta = makeDelta(original.sidewallMm, next.sidewallMm);
  const widthDelta = makeDelta(original.widthMm, next.widthMm);
  const rimDelta = makeDelta(original.rimMm, next.rimMm);
  const circumferenceDelta = makeDelta(original.circumferenceMm, next.circumferenceMm);
  const groundClearanceDeltaMm = diameterDelta.mm / 2;
  const groundClearanceDeltaIn = groundClearanceDeltaMm / MM_PER_INCH;
  const revsPerKmDiff = next.revsPerKm - original.revsPerKm;
  const revsPerMileDiff = next.revsPerMile - original.revsPerMile;

  const speedRatio = next.diameterMm / original.diameterMm;
  const speedErrorPct = (speedRatio - 1) * 100;
  const actualAt60 = 60 * speedRatio;
  const withinSafeLimit = Math.abs(diameterDelta.pct) <= SAFE_DIAMETER_PCT + 1e-9;

  return {
    ok: true,
    value: {
      original,
      next,
      diameterDelta,
      sidewallDelta,
      widthDelta,
      rimDelta,
      circumferenceDelta,
      groundClearanceDeltaMm,
      groundClearanceDeltaIn,
      revsPerKmDiff,
      revsPerMileDiff,
      speedRatio,
      speedErrorPct,
      actualAt60,
      fitmentStatus: withinSafeLimit ? 'safe' : 'warning',
      withinSafeLimit,
      speedometerRows: buildSpeedometerTable(original.diameterMm, next.diameterMm),
    },
  };
}
