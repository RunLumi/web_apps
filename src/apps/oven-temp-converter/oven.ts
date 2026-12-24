export type OvenMode = 'conventional' | 'fan' | 'air-fryer';
export type TempUnit = 'F' | 'C';

export type GasMarkEntry = {
  mark: string;
  c: number;
  f: number;
};

export type ModeOutput = {
  c: number;
  f: number;
  min: number;
};

export type OvenConversionResult = {
  conventional: ModeOutput;
  fan: ModeOutput;
  airFryer: ModeOutput;
  /** NO_GAS_MARK when the temperature is outside the Gas Mark scale. */
  gasMark: string;
  gasMarkEntry: GasMarkEntry | null;
};

export const MIN_TEMP_F = 100;
export const MAX_TEMP_F = 600;
export const MIN_TEMP_C = 40;
export const MAX_TEMP_C = 315;
export const MIN_MINUTES = 0;
export const MAX_MINUTES = 1440;

export const FAN_TEMP_OFFSET_C = 20;
export const FAN_TEMP_OFFSET_F = 25;
export const AIR_FRYER_TIME_FACTOR = 0.8;
export const FAN_SAME_TEMP_TIME_FACTOR = 0.85;

export const QUICK_PRESETS_F = [325, 350, 375, 400, 425] as const;

export const GAS_MARKS: readonly GasMarkEntry[] = [
  { mark: '1/4', c: 110, f: 225 },
  { mark: '1/2', c: 130, f: 250 },
  { mark: '1', c: 140, f: 275 },
  { mark: '2', c: 150, f: 300 },
  { mark: '3', c: 170, f: 325 },
  { mark: '4', c: 180, f: 350 },
  { mark: '5', c: 190, f: 375 },
  { mark: '6', c: 200, f: 400 },
  { mark: '7', c: 220, f: 425 },
  { mark: '8', c: 230, f: 450 },
  { mark: '9', c: 240, f: 475 },
  { mark: '10', c: 260, f: 500 },
];

/** Converts Fahrenheit to exact Celsius. */
export function fToC(f: number): number {
  return ((f - 32) * 5) / 9;
}

/** Converts Celsius to exact Fahrenheit. */
export function cToF(c: number): number {
  return (c * 9) / 5 + 32;
}

/** Checks whether the temperature falls within valid cooking bounds for its unit. */
export function isValidTemp(temp: number, unit: TempUnit): boolean {
  if (!Number.isFinite(temp)) return false;
  if (unit === 'F') return temp >= MIN_TEMP_F && temp <= MAX_TEMP_F;
  if (unit === 'C') return temp >= MIN_TEMP_C && temp <= MAX_TEMP_C;
  return false;
}

/** Checks whether the cooking duration is a finite number between 0 and 1440 minutes. */
export function isValidMinutes(minutes: number): boolean {
  return Number.isFinite(minutes) && minutes >= MIN_MINUTES && minutes <= MAX_MINUTES;
}

/** The values on both sides of the last unit switch, used to undo it without rounding drift. */
export type UnitSwitch = { from: string; to: string };

/**
 * Returns the temperature input text after switching to `nextUnit`. Switching back an untouched
 * value restores the original (350°F → 177 → 350, not 351). A valid value is always converted,
 * even if the result is out of range, so the number never silently changes meaning.
 */
export function switchTempUnit(input: string, nextUnit: TempUnit, last: UnitSwitch | null): string {
  if (last && last.to === input) return last.from;
  const temp = input.trim() === '' ? Number.NaN : Number(input);
  if (!isValidTemp(temp, nextUnit === 'C' ? 'F' : 'C')) return input;
  return String(Math.round(nextUnit === 'C' ? fToC(temp) : cToF(temp)));
}

/** Finds the closest UK Gas Mark entry for a conventional oven temperature. */
export function findClosestGasMark(temp: number, unit: TempUnit): GasMarkEntry {
  let closest = GAS_MARKS[0];
  let bestDiff = Number.POSITIVE_INFINITY;
  for (const entry of GAS_MARKS) {
    const diff = Math.abs(temp - (unit === 'F' ? entry.f : entry.c));
    if (diff < bestDiff) {
      bestDiff = diff;
      closest = entry;
    }
  }
  return closest;
}

export const NO_GAS_MARK = '—';

/**
 * True within half a step of the lowest (1/4) or highest (10) Gas Mark. The rounded conventional
 * Celsius value decides for both units, so 100 °C and 212 °F give the same answer.
 */
function isOnGasMarkScale(conventionalC: number): boolean {
  return conventionalC >= 100 && conventionalC <= 270;
}

/**
 * Converts temperature and cooking time between conventional, convection/fan,
 * and air fryer settings, anchored to the conventional oven equivalent.
 */
export function convertOven(
  temp: number,
  unit: TempUnit,
  minutes: number,
  fromMode: OvenMode,
): OvenConversionResult | null {
  if (!isValidTemp(temp, unit) || !isValidMinutes(minutes)) return null;
  if (fromMode !== 'conventional' && fromMode !== 'fan' && fromMode !== 'air-fryer') {
    return null;
  }

  const isFanMode = fromMode !== 'conventional';
  const value = Math.round(temp);

  // Each unit applies its own usual convection offset (-25°F or -20°C) to the value that was
  // entered, and the other unit is derived from that result, so every row's °C and °F describe
  // the same oven setting (a 325°F convection setting is 163°C).
  let convF: number;
  let convC: number;
  let fanF: number;
  let fanC: number;
  if (unit === 'F') {
    convF = value + (isFanMode ? FAN_TEMP_OFFSET_F : 0);
    convC = Math.round(fToC(convF));
    fanF = convF - FAN_TEMP_OFFSET_F;
    fanC = Math.round(fToC(fanF));
  } else {
    convC = value + (isFanMode ? FAN_TEMP_OFFSET_C : 0);
    convF = Math.round(cToF(convC));
    fanC = convC - FAN_TEMP_OFFSET_C;
    fanF = Math.round(cToF(fanC));
  }

  const convMin =
    fromMode === 'air-fryer' ? Math.round(minutes / AIR_FRYER_TIME_FACTOR) : Math.round(minutes);

  const airFryerMin =
    fromMode === 'air-fryer' ? Math.round(minutes) : Math.round(convMin * AIR_FRYER_TIME_FACTOR);

  const gasMarkEntry = isOnGasMarkScale(convC)
    ? findClosestGasMark(unit === 'F' ? convF : convC, unit)
    : null;

  return {
    conventional: { c: convC, f: convF, min: convMin },
    fan: { c: fanC, f: fanF, min: convMin },
    airFryer: { c: fanC, f: fanF, min: airFryerMin },
    gasMark: gasMarkEntry?.mark ?? NO_GAS_MARK,
    gasMarkEntry,
  };
}
