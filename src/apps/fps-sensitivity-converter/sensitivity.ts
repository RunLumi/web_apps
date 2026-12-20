export const CM_PER_INCH = 2.54;
export const MIN_DPI = 1;
export const MAX_DPI = 100_000;
export const MIN_SENSITIVITY = 0.0001;
export const MAX_SENSITIVITY = 1_000;
export const MIN_PAD_WIDTH_CM = 10;
export const MAX_PAD_WIDTH_CM = 200;
export const MIN_FOV = 20;
export const MAX_FOV = 160;

export const GAME_IDS = [
  'valorant',
  'cs2',
  'apex',
  'overwatch2',
  'cod',
  'r6',
  'fortnite',
  'quake',
  'destiny2',
  'halo',
  'tf2',
  'rust',
] as const;

export type GameId = (typeof GAME_IDS)[number];

export type GameDefinition = {
  id: GameId;
  /** Horizontal degrees rotated per 1 mouse count at in-game sensitivity = 1. */
  yaw: number;
  /** Standard 16:9 horizontal FOV in degrees used as the default for Monitor Distance matching. */
  defaultHfov: number;
  /** Short technical identifier for the engine/multiplier assumption (language-neutral). */
  engineKey: string;
};

export const GAMES: readonly GameDefinition[] = [
  { id: 'valorant', yaw: 0.07, defaultHfov: 103, engineKey: 'riotUe' },
  { id: 'cs2', yaw: 0.022, defaultHfov: 106.26, engineKey: 'source2' },
  { id: 'apex', yaw: 0.022, defaultHfov: 104, engineKey: 'sourceFork' },
  { id: 'overwatch2', yaw: 0.0066, defaultHfov: 103, engineKey: 'owEngine' },
  { id: 'cod', yaw: 0.0066, defaultHfov: 106.26, engineKey: 'iwEngine' },
  { id: 'r6', yaw: 0.00572957795, defaultHfov: 90, engineKey: 'anvilMult' },
  { id: 'fortnite', yaw: 0.005555, defaultHfov: 80, engineKey: 'uePercent' },
  { id: 'quake', yaw: 0.022, defaultHfov: 106.26, engineKey: 'idTech' },
  { id: 'destiny2', yaw: 0.0066, defaultHfov: 105, engineKey: 'tiger' },
  { id: 'halo', yaw: 0.022, defaultHfov: 95, engineKey: 'slipspace' },
  { id: 'tf2', yaw: 0.022, defaultHfov: 106.26, engineKey: 'source' },
  { id: 'rust', yaw: 0.1125, defaultHfov: 90, engineKey: 'unity' },
] as const;

const GAME_MAP: ReadonlyMap<GameId, GameDefinition> = new Map(
  GAMES.map((game): [GameId, GameDefinition] => [game.id, game]),
);

export const DPI_PRESETS: readonly number[] = [400, 800, 1200, 1600, 3200];

export const PAD_PRESET_IDS = ['small', 'medium', 'large', 'xl', 'deskmat', 'custom'] as const;
export type PadPresetId = (typeof PAD_PRESET_IDS)[number];

export type PadPreset = {
  id: Exclude<PadPresetId, 'custom'>;
  widthCm: number;
};

export const PAD_PRESETS: readonly PadPreset[] = [
  { id: 'small', widthCm: 25 },
  { id: 'medium', widthCm: 32 },
  { id: 'large', widthCm: 45 },
  { id: 'xl', widthCm: 49 },
  { id: 'deskmat', widthCm: 90 },
] as const;

export const PLAYSTYLE_PRESET_IDS = [
  'tacticalLow',
  'balanced',
  'fastArena',
  'highSens',
] as const;
export type PlaystylePresetId = (typeof PLAYSTYLE_PRESET_IDS)[number];

export type PlaystylePreset = {
  id: PlaystylePresetId;
  cmPer360: number;
};

export const PLAYSTYLE_PRESETS: readonly PlaystylePreset[] = [
  { id: 'tacticalLow', cmPer360: 52 },
  { id: 'balanced', cmPer360: 40 },
  { id: 'fastArena', cmPer360: 28 },
  { id: 'highSens', cmPer360: 18 },
] as const;

export type FitStatus = 'full360' | 'half180' | 'tight180';

export type ConverterInput = {
  sourceGame: GameId;
  targetGame: GameId;
  sourceSensitivity: number;
  sourceDpi: number;
  targetDpi: number;
  padWidthCm: number;
  sourceHfov?: number;
  targetHfov?: number;
};

export const DEFAULT_INPUT: ConverterInput = {
  sourceGame: 'valorant',
  targetGame: 'cs2',
  sourceSensitivity: 0.35,
  sourceDpi: 800,
  targetDpi: 800,
  padWidthCm: 45,
};

export type ConverterErrorCode =
  | 'invalidSourceGame'
  | 'invalidTargetGame'
  | 'invalidSensitivity'
  | 'invalidSourceDpi'
  | 'invalidTargetDpi'
  | 'invalidPadWidth'
  | 'invalidSourceFov'
  | 'invalidTargetFov';

export type GameConversionRow = {
  game: GameId;
  yaw: number;
  engineKey: string;
  convertedSensitivity: number;
  targetEdpi: number;
  cmPer360: number;
  inPer360: number;
  cmPer180: number;
  degPerCount: number;
  isSource: boolean;
  isTarget: boolean;
};

export type FovMatchResult = {
  sourceHfov: number;
  targetHfov: number;
  ratio0Pct: number;
  sensitivity0Pct: number;
  ratio100Pct: number;
  sensitivity100Pct: number;
};

export type ConverterData = {
  sourceGame: GameId;
  targetGame: GameId;
  sourceYaw: number;
  targetYaw: number;
  sourceSensitivity: number;
  targetSensitivity: number;
  sourceDpi: number;
  targetDpi: number;
  sourceEdpi: number;
  targetEdpi: number;
  degPerCount: number;
  countsPer360: number;
  inPer360: number;
  cmPer360: number;
  cmPer180: number;
  inPer180: number;
  padWidthCm: number;
  padRatio180: number;
  padRatio360: number;
  fitStatus: FitStatus;
  fovMatch: FovMatchResult;
  conversions: GameConversionRow[];
};

export type ConverterResult =
  | { ok: true; data: ConverterData }
  | { ok: false; error: ConverterErrorCode };

export function getGame(id: GameId): GameDefinition | undefined {
  return GAME_MAP.get(id);
}

export function isGameId(value: string): value is GameId {
  return GAME_MAP.has(value as GameId);
}

function isFiniteInRange(value: number, min: number, max: number): boolean {
  return Number.isFinite(value) && value >= min && value <= max;
}

function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Computes the exact in-game sensitivity required for a given physical cm/360° turn.
 */
export function sensitivityForCm360(
  gameId: GameId,
  dpi: number,
  cmPer360: number,
): number | null {
  const game = GAME_MAP.get(gameId);
  if (!game) return null;
  if (!isFiniteInRange(dpi, MIN_DPI, MAX_DPI)) return null;
  if (!Number.isFinite(cmPer360) || cmPer360 <= 0) return null;

  const inPer360 = cmPer360 / CM_PER_INCH;
  const countsPer360 = inPer360 * dpi;
  const degPerCount = 360 / countsPer360;
  const sensitivity = degPerCount / game.yaw;
  if (!isFiniteInRange(sensitivity, MIN_SENSITIVITY, MAX_SENSITIVITY)) return null;
  return sensitivity;
}

export function convertSensitivity(input: ConverterInput): ConverterResult {
  const sourceGame = GAME_MAP.get(input.sourceGame);
  if (!sourceGame) return { ok: false, error: 'invalidSourceGame' };

  const targetGame = GAME_MAP.get(input.targetGame);
  if (!targetGame) return { ok: false, error: 'invalidTargetGame' };

  if (!isFiniteInRange(input.sourceSensitivity, MIN_SENSITIVITY, MAX_SENSITIVITY)) {
    return { ok: false, error: 'invalidSensitivity' };
  }
  if (!isFiniteInRange(input.sourceDpi, MIN_DPI, MAX_DPI)) {
    return { ok: false, error: 'invalidSourceDpi' };
  }
  if (!isFiniteInRange(input.targetDpi, MIN_DPI, MAX_DPI)) {
    return { ok: false, error: 'invalidTargetDpi' };
  }
  if (!isFiniteInRange(input.padWidthCm, MIN_PAD_WIDTH_CM, MAX_PAD_WIDTH_CM)) {
    return { ok: false, error: 'invalidPadWidth' };
  }

  const sourceHfov = input.sourceHfov ?? sourceGame.defaultHfov;
  const targetHfov = input.targetHfov ?? targetGame.defaultHfov;

  if (!isFiniteInRange(sourceHfov, MIN_FOV, MAX_FOV)) {
    return { ok: false, error: 'invalidSourceFov' };
  }
  if (!isFiniteInRange(targetHfov, MIN_FOV, MAX_FOV)) {
    return { ok: false, error: 'invalidTargetFov' };
  }

  const sourceEdpi = input.sourceDpi * input.sourceSensitivity;
  const degPerCount = input.sourceSensitivity * sourceGame.yaw;
  const countsPer360 = 360 / degPerCount;
  const inPer360 = countsPer360 / input.sourceDpi;
  const cmPer360 = inPer360 * CM_PER_INCH;
  const cmPer180 = cmPer360 / 2;
  const inPer180 = inPer360 / 2;

  const targetSensitivity =
    (sourceEdpi * sourceGame.yaw) / (input.targetDpi * targetGame.yaw);
  const targetEdpi = targetSensitivity * input.targetDpi;

  const padRatio360 = cmPer360 / input.padWidthCm;
  const padRatio180 = cmPer180 / input.padWidthCm;
  const fitStatus: FitStatus =
    cmPer360 <= input.padWidthCm
      ? 'full360'
      : cmPer180 <= input.padWidthCm
        ? 'half180'
        : 'tight180';

  // Monitor Distance Horizontal (MDH) matching relative to 360° distance-matched sensitivity.
  const ratio0Pct = Math.tan(degToRad(targetHfov / 2)) / Math.tan(degToRad(sourceHfov / 2));
  const ratio100Pct = targetHfov / sourceHfov;

  const fovMatch: FovMatchResult = {
    sourceHfov,
    targetHfov,
    ratio0Pct,
    sensitivity0Pct: targetSensitivity * ratio0Pct,
    ratio100Pct,
    sensitivity100Pct: targetSensitivity * ratio100Pct,
  };

  const conversions: GameConversionRow[] = GAMES.map((game): GameConversionRow => {
    const convertedSensitivity =
      (sourceEdpi * sourceGame.yaw) / (input.targetDpi * game.yaw);
    const rowTargetEdpi = convertedSensitivity * input.targetDpi;
    const rowDegPerCount = convertedSensitivity * game.yaw;
    return {
      game: game.id,
      yaw: game.yaw,
      engineKey: game.engineKey,
      convertedSensitivity,
      targetEdpi: rowTargetEdpi,
      cmPer360,
      inPer360,
      cmPer180,
      degPerCount: rowDegPerCount,
      isSource: game.id === sourceGame.id,
      isTarget: game.id === targetGame.id,
    };
  });

  return {
    ok: true,
    data: {
      sourceGame: sourceGame.id,
      targetGame: targetGame.id,
      sourceYaw: sourceGame.yaw,
      targetYaw: targetGame.yaw,
      sourceSensitivity: input.sourceSensitivity,
      targetSensitivity,
      sourceDpi: input.sourceDpi,
      targetDpi: input.targetDpi,
      sourceEdpi,
      targetEdpi,
      degPerCount,
      countsPer360,
      inPer360,
      cmPer360,
      cmPer180,
      inPer180,
      padWidthCm: input.padWidthCm,
      padRatio180,
      padRatio360,
      fitStatus,
      fovMatch,
      conversions,
    },
  };
}

export type CsvLabels = {
  headers: readonly [
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
  ];
  gameName: (id: GameId) => string;
  engineName: (engineKey: string) => string;
};

function csvEscape(cell: string): string {
  if (cell.includes('"') || cell.includes(',') || cell.includes('\n') || cell.includes('\r')) {
    return `"${cell.replaceAll('"', '""')}"`;
  }
  return cell;
}

export function buildCsv(data: ConverterData, labels: CsvLabels): string {
  const lines: string[] = [labels.headers.map(csvEscape).join(',')];
  for (const row of data.conversions) {
    const cells: string[] = [
      labels.gameName(row.game),
      labels.engineName(row.engineKey),
      row.yaw.toString(),
      row.convertedSensitivity.toFixed(4),
      String(data.targetDpi),
      row.targetEdpi.toFixed(1),
      row.cmPer360.toFixed(2),
      row.inPer360.toFixed(2),
      row.cmPer180.toFixed(2),
    ];
    lines.push(cells.map(csvEscape).join(','));
  }
  return lines.join('\n') + '\n';
}
