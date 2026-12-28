export type Player = 'white' | 'black';

export type TimeControlMode = 'fischer' | 'bronstein' | 'simple-delay';

export type ClockConfig = {
  baseMinutes: number;
  incrementSeconds: number;
  mode: TimeControlMode;
};

export type ClockPreset = {
  id: string;
  labelKey:
    | 'presetBullet10'
    | 'presetBlitz32'
    | 'presetBlitz50'
    | 'presetRapid100'
    | 'presetRapid1510'
    | 'presetClassical300';
  baseMinutes: number;
  incrementSeconds: number;
  mode: TimeControlMode;
};

export type ClockValidationError = 'baseMinutes' | 'incrementSeconds' | 'mode';

export type ClockValidationResult =
  | { valid: true }
  | { valid: false; error: ClockValidationError };

export type ClockState = {
  config: ClockConfig;
  remainingMs: Record<Player, number>;
  moves: Record<Player, number>;
  activePlayer: Player | null;
  flaggedPlayer: Player | null;
  paused: boolean;
  delayRemainingMs: number;
  turnElapsedMs: number;
  turnStartRemainingMs: Record<Player, number>;
  lastMoveDeltaMs: Record<Player, number | null>;
};

export const MIN_BASE_MINUTES = 0.5;
export const MAX_BASE_MINUTES = 180;
export const MIN_INCREMENT_SECONDS = 0;
export const MAX_INCREMENT_SECONDS = 300;
export const TENTHS_THRESHOLD_MS = 20_000;

export const TIME_CONTROL_MODES: readonly TimeControlMode[] = [
  'fischer',
  'bronstein',
  'simple-delay',
];

export const CLOCK_PRESETS: readonly ClockPreset[] = [
  { id: 'bullet-1-0', labelKey: 'presetBullet10', baseMinutes: 1, incrementSeconds: 0, mode: 'fischer' },
  { id: 'blitz-3-2', labelKey: 'presetBlitz32', baseMinutes: 3, incrementSeconds: 2, mode: 'fischer' },
  { id: 'blitz-5-0', labelKey: 'presetBlitz50', baseMinutes: 5, incrementSeconds: 0, mode: 'fischer' },
  { id: 'rapid-10-0', labelKey: 'presetRapid100', baseMinutes: 10, incrementSeconds: 0, mode: 'fischer' },
  { id: 'rapid-15-10', labelKey: 'presetRapid1510', baseMinutes: 15, incrementSeconds: 10, mode: 'fischer' },
  { id: 'classical-30-0', labelKey: 'presetClassical300', baseMinutes: 30, incrementSeconds: 0, mode: 'fischer' },
];

export function opponent(player: Player): Player {
  return player === 'white' ? 'black' : 'white';
}

export function validateClockConfig(config: ClockConfig): ClockValidationResult {
  if (
    typeof config.baseMinutes !== 'number' ||
    !Number.isFinite(config.baseMinutes) ||
    config.baseMinutes < MIN_BASE_MINUTES ||
    config.baseMinutes > MAX_BASE_MINUTES
  ) {
    return { valid: false, error: 'baseMinutes' };
  }
  if (
    typeof config.incrementSeconds !== 'number' ||
    !Number.isFinite(config.incrementSeconds) ||
    config.incrementSeconds < MIN_INCREMENT_SECONDS ||
    config.incrementSeconds > MAX_INCREMENT_SECONDS
  ) {
    return { valid: false, error: 'incrementSeconds' };
  }
  if (!TIME_CONTROL_MODES.includes(config.mode)) {
    return { valid: false, error: 'mode' };
  }
  return { valid: true };
}

export function createInitialClock(config: ClockConfig): ClockState {
  const validation = validateClockConfig(config);
  if (!validation.valid) {
    throw new RangeError(`Invalid clock config: ${validation.error}`);
  }
  const normalizedConfig: ClockConfig = {
    baseMinutes: config.baseMinutes,
    incrementSeconds: config.incrementSeconds,
    mode: config.mode,
  };
  const baseMs = Math.round(normalizedConfig.baseMinutes * 60_000);
  return {
    config: normalizedConfig,
    remainingMs: { white: baseMs, black: baseMs },
    moves: { white: 0, black: 0 },
    activePlayer: null,
    flaggedPlayer: null,
    paused: false,
    delayRemainingMs: 0,
    turnElapsedMs: 0,
    turnStartRemainingMs: { white: baseMs, black: baseMs },
    lastMoveDeltaMs: { white: null, black: null },
  };
}

export function tickClock(state: ClockState, elapsedMs: number): ClockState {
  if (!Number.isFinite(elapsedMs) || elapsedMs <= 0) return state;
  if (state.activePlayer === null || state.paused || state.flaggedPlayer !== null) return state;

  const player = state.activePlayer;
  let newDelay = state.delayRemainingMs;
  let mainElapsed = elapsedMs;

  if (state.config.mode === 'simple-delay' && state.delayRemainingMs > 0) {
    const consumedDelay = Math.min(state.delayRemainingMs, elapsedMs);
    newDelay = state.delayRemainingMs - consumedDelay;
    mainElapsed = elapsedMs - consumedDelay;
  }

  const nextRemaining = Math.max(0, state.remainingMs[player] - mainElapsed);
  const flaggedPlayer: Player | null = nextRemaining === 0 ? player : null;

  return {
    ...state,
    remainingMs: {
      ...state.remainingMs,
      [player]: nextRemaining,
    },
    delayRemainingMs: newDelay,
    turnElapsedMs: state.turnElapsedMs + elapsedMs,
    flaggedPlayer,
  };
}

export function pressClock(state: ClockState, player: Player): ClockState {
  if (state.flaggedPlayer !== null) return state;

  const incrementMs = Math.round(state.config.incrementSeconds * 1000);

  // First press starts the opponent's clock (like a physical tournament clock).
  if (state.activePlayer === null) {
    const next = opponent(player);
    return {
      ...state,
      activePlayer: next,
      paused: false,
      delayRemainingMs: state.config.mode === 'simple-delay' ? incrementMs : 0,
      turnElapsedMs: 0,
      turnStartRemainingMs: { ...state.remainingMs },
    };
  }

  if (state.paused || state.activePlayer !== player) return state;

  const currentRemaining = state.remainingMs[player];
  let updatedPlayerRemaining = currentRemaining;
  let appliedDeltaMs = 0;

  if (state.config.mode === 'fischer') {
    updatedPlayerRemaining = currentRemaining + incrementMs;
    appliedDeltaMs = incrementMs;
  } else if (state.config.mode === 'bronstein') {
    const refund = Math.min(state.turnElapsedMs, incrementMs);
    updatedPlayerRemaining = Math.min(state.turnStartRemainingMs[player], currentRemaining + refund);
    appliedDeltaMs = updatedPlayerRemaining - currentRemaining;
  } else {
    // simple-delay: no post-move increment/refund
    updatedPlayerRemaining = currentRemaining;
    appliedDeltaMs = 0;
  }

  const next = opponent(player);
  const updatedRemaining: Record<Player, number> = {
    ...state.remainingMs,
    [player]: updatedPlayerRemaining,
  };

  return {
    ...state,
    remainingMs: updatedRemaining,
    moves: {
      ...state.moves,
      [player]: state.moves[player] + 1,
    },
    activePlayer: next,
    delayRemainingMs: state.config.mode === 'simple-delay' ? incrementMs : 0,
    turnElapsedMs: 0,
    turnStartRemainingMs: { ...updatedRemaining },
    lastMoveDeltaMs: {
      ...state.lastMoveDeltaMs,
      [player]: appliedDeltaMs,
    },
  };
}

export function togglePause(state: ClockState): ClockState {
  if (state.activePlayer === null || state.flaggedPlayer !== null) return state;
  return {
    ...state,
    paused: !state.paused,
  };
}

/** Charges the time since the last update first, so a late press cannot escape a flag fall. */
export function pressClockAt(
  state: ClockState,
  player: Player,
  elapsedMs: number,
): { state: ClockState; switched: boolean } {
  const ticked = tickClock(state, elapsedMs);
  const next = pressClock(ticked, player);
  return { state: next, switched: next !== ticked };
}

export function togglePauseAt(state: ClockState, elapsedMs: number): ClockState {
  return togglePause(tickClock(state, elapsedMs));
}

export type ShortcutInput = {
  key: string;
  code?: string;
  repeat?: boolean;
  targetTag?: string;
  editable?: boolean;
};

export type ShortcutResult = { preventDefault: boolean; action: 'press' | 'toggle-pause' | null };

/**
 * A pointer click reports a click count of 1 or more; keyboard activation reports 0. A pointer
 * user's focus is released so that the next Space or Enter switches the turn.
 */
export function releasesFocusAfterClick(clickDetail: number): boolean {
  return clickDetail > 0;
}

/** A held key is swallowed (no page scroll) but acts only once. */
export function shortcutAction(input: ShortcutInput, state: ClockState): ShortcutResult {
  const ignored: ShortcutResult = { preventDefault: false, action: null };
  const tag = input.targetTag;
  if (input.editable || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return ignored;
  if (input.key === 'p' || input.key === 'P') {
    return { preventDefault: true, action: input.repeat ? null : 'toggle-pause' };
  }
  if (input.code !== 'Space' && input.key !== ' ' && input.key !== 'Enter') return ignored;
  if (tag === 'BUTTON' || tag === 'A' || tag === 'SUMMARY') return ignored;
  if (state.flaggedPlayer !== null || state.paused) return ignored;
  return { preventDefault: true, action: input.repeat ? null : 'press' };
}

export function resetClock(state: ClockState, nextConfig?: ClockConfig): ClockState {
  return createInitialClock(nextConfig ?? state.config);
}

export function formatClockTime(ms: number, showTenths?: boolean): string {
  const safeMs = Number.isFinite(ms) ? Math.max(0, ms) : 0;
  const includeTenths = showTenths ?? safeMs < TENTHS_THRESHOLD_MS;

  if (includeTenths) {
    const totalTenths =
      safeMs === 0 ? 0 : safeMs < 100 ? 1 : Math.floor(safeMs / 100);
    const tenths = totalTenths % 10;
    const totalSeconds = Math.floor(totalTenths / 10);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    if (hours > 0) {
      return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${tenths}`;
    }
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${tenths}`;
  }

  const totalSeconds = Math.ceil(safeMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function formatDelaySeconds(ms: number): string {
  const safeMs = Number.isFinite(ms) ? Math.max(0, ms) : 0;
  const tenths = safeMs === 0 ? 0 : Math.ceil(safeMs / 100);
  return (tenths / 10).toFixed(1);
}

export function formatTimeControlSummary(config: ClockConfig): string {
  // At most two decimals: one would show 0.75 minutes as 0.8.
  const label = (value: number) => String(Math.round(value * 100) / 100);
  return `${label(config.baseMinutes)}+${label(config.incrementSeconds)}`;
}
