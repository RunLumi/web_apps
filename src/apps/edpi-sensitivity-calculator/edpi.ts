export const BUILT_IN_GAME_IDS = [
  'valorant',
  'cs2',
  'apex',
  'overwatch2',
  'r6',
  'fortnite',
  'cod',
  'minecraft',
] as const;

export const GAME_IDS = [...BUILT_IN_GAME_IDS, 'custom'] as const;

export type BuiltInGameId = (typeof BUILT_IN_GAME_IDS)[number];
export type GameId = (typeof GAME_IDS)[number];

/** Standard horizontal yaw degrees per mouse count at in-game sensitivity = 1. */
export const GAME_YAW: Readonly<Record<BuiltInGameId, number>> = {
  valorant: 0.07,
  cs2: 0.022,
  apex: 0.022,
  overwatch2: 0.0066,
  r6: 0.00572957795,
  fortnite: 0.005555,
  cod: 0.0066,
  minecraft: 0.15,
};

export const DPI_PRESETS = [400, 800, 1600, 3200] as const;

export const CM_PER_INCH = 2.54;
export const STANDARD_PAD_CM = 45;
export const MAX_DPI = 100_000;
export const MAX_SENSITIVITY = 1_000;
export const MAX_YAW = 360;

export type SensitivityRange = 'veryLow' | 'low' | 'medium' | 'high' | 'veryHigh';

export type EdpiErrorCode =
  'invalidGame' | 'invalidSourceDpi' | 'invalidTargetDpi' | 'invalidSensitivity' | 'invalidCustomYaw';

export type EdpiInput = {
  game: GameId;
  sourceDpi: number;
  sensitivity: number;
  targetDpi: number;
  customYaw?: number;
};

export type ConversionRow = {
  game: BuiltInGameId;
  yaw: number;
  convertedSensitivity: number;
  targetEdpi: number;
  cmPer360: number;
  isSource: boolean;
};

export type EdpiResult = {
  game: GameId;
  sourceDpi: number;
  targetDpi: number;
  sensitivity: number;
  sourceYaw: number;
  edpi: number;
  targetEdpi: number;
  degPerCount: number;
  countsPer360: number;
  inPer360: number;
  cmPer360: number;
  cmPer180: number;
  padRatio: number;
  range: SensitivityRange;
  conversions: ConversionRow[];
};

export type EdpiCalculation = { ok: true; data: EdpiResult } | { ok: false; error: EdpiErrorCode };

export const DEFAULT_EDPI_INPUT: EdpiInput = {
  game: 'valorant',
  sourceDpi: 800,
  sensitivity: 0.35,
  targetDpi: 800,
  customYaw: 0.022,
};

export type EdpiField = 'game' | 'sourceDpi' | 'sensitivity' | 'targetDpi' | 'customYaw';

/** The form field an error belongs to, so the message can be tied to that control. */
export const ERROR_FIELD: Readonly<Record<EdpiErrorCode, EdpiField>> = {
  invalidGame: 'game',
  invalidSourceDpi: 'sourceDpi',
  invalidTargetDpi: 'targetDpi',
  invalidSensitivity: 'sensitivity',
  invalidCustomYaw: 'customYaw',
};

export function isGameId(value: string): value is GameId {
  return (GAME_IDS as readonly string[]).includes(value);
}

/** Rounds to the two decimals shown on screen, so labels never contradict the displayed distance. */
function toDisplayedCm(cm: number): number {
  return Math.round(cm * 100) / 100;
}

/**
 * Format options for a value shown with at most `maxDigits` decimals. A value too small for that
 * precision keeps two significant digits, so a positive sensitivity or angle never reads as zero.
 */
export function decimalOptions(
  value: number,
  minDigits: number,
  maxDigits: number,
): Intl.NumberFormatOptions {
  if (value > 0 && value < 10 ** (1 - maxDigits)) return { maximumSignificantDigits: 2 };
  return { minimumFractionDigits: minDigits, maximumFractionDigits: maxDigits };
}

export function fitsOnPad(cmPer360: number): boolean {
  return toDisplayedCm(cmPer360) <= STANDARD_PAD_CM;
}

export function classifySensitivity(rawCmPer360: number): SensitivityRange {
  const cmPer360 = toDisplayedCm(rawCmPer360);
  if (cmPer360 >= 55) return 'veryLow';
  if (cmPer360 >= 40) return 'low';
  if (cmPer360 >= 28) return 'medium';
  if (cmPer360 >= 18) return 'high';
  return 'veryHigh';
}

export function convertSensitivity(
  sensitivity: number,
  sourceYaw: number,
  sourceDpi: number,
  targetYaw: number,
  targetDpi: number,
): number {
  return (sensitivity * sourceYaw * sourceDpi) / (targetYaw * targetDpi);
}

export function calculateEdpi(input: EdpiInput): EdpiCalculation {
  if (!isGameId(input.game)) {
    return { ok: false, error: 'invalidGame' };
  }

  if (!Number.isFinite(input.sourceDpi) || input.sourceDpi <= 0 || input.sourceDpi > MAX_DPI) {
    return { ok: false, error: 'invalidSourceDpi' };
  }

  if (!Number.isFinite(input.targetDpi) || input.targetDpi <= 0 || input.targetDpi > MAX_DPI) {
    return { ok: false, error: 'invalidTargetDpi' };
  }

  if (
    !Number.isFinite(input.sensitivity) ||
    input.sensitivity <= 0 ||
    input.sensitivity > MAX_SENSITIVITY
  ) {
    return { ok: false, error: 'invalidSensitivity' };
  }

  let sourceYaw: number;
  if (input.game === 'custom') {
    const yaw = input.customYaw;
    if (yaw === undefined || !Number.isFinite(yaw) || yaw <= 0 || yaw > MAX_YAW) {
      return { ok: false, error: 'invalidCustomYaw' };
    }
    sourceYaw = yaw;
  } else {
    sourceYaw = GAME_YAW[input.game];
  }

  const edpi = input.sourceDpi * input.sensitivity;
  const degPerCount = input.sensitivity * sourceYaw;
  const countsPer360 = 360 / degPerCount;
  const inPer360 = countsPer360 / input.sourceDpi;
  const cmPer360 = inPer360 * CM_PER_INCH;
  // Values barely above zero overflow to Infinity; blame the smallest factor.
  if (!Number.isFinite(cmPer360)) {
    const smallest = Math.min(
      input.sensitivity,
      input.sourceDpi,
      input.game === 'custom' ? sourceYaw : Number.POSITIVE_INFINITY,
    );
    if (smallest === input.sensitivity) return { ok: false, error: 'invalidSensitivity' };
    if (smallest === input.sourceDpi) return { ok: false, error: 'invalidSourceDpi' };
    return { ok: false, error: 'invalidCustomYaw' };
  }

  const cmPer180 = cmPer360 / 2;
  const padRatio = cmPer360 / STANDARD_PAD_CM;
  const targetEdpi =
    convertSensitivity(input.sensitivity, sourceYaw, input.sourceDpi, sourceYaw, input.targetDpi) *
    input.targetDpi;

  const conversions: ConversionRow[] = BUILT_IN_GAME_IDS.map((game) => {
    const yaw = GAME_YAW[game];
    const convertedSensitivity = convertSensitivity(
      input.sensitivity,
      sourceYaw,
      input.sourceDpi,
      yaw,
      input.targetDpi,
    );
    return {
      game,
      yaw,
      convertedSensitivity,
      targetEdpi: convertedSensitivity * input.targetDpi,
      cmPer360,
      isSource: input.game === game,
    };
  });

  if (conversions.some((row) => !Number.isFinite(row.convertedSensitivity))) {
    return { ok: false, error: 'invalidTargetDpi' };
  }

  return {
    ok: true,
    data: {
      game: input.game,
      sourceDpi: input.sourceDpi,
      targetDpi: input.targetDpi,
      sensitivity: input.sensitivity,
      sourceYaw,
      edpi,
      targetEdpi,
      degPerCount,
      countsPer360,
      inPer360,
      cmPer360,
      cmPer180,
      padRatio,
      range: classifySensitivity(cmPer360),
      conversions,
    },
  };
}
