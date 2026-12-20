export type TimeSignatureId =
  | '2/4'
  | '3/4'
  | '4/4'
  | '5/4'
  | '6/8'
  | '7/8'
  | '9/8'
  | '12/8'
  | 'custom';

export type SubdivisionId =
  | 'quarter'
  | 'eighth'
  | 'triplet'
  | 'sixteenth'
  | 'dotted-eighth';

export type AccentLevel = 'accent' | 'normal' | 'soft' | 'mute';

export type TimbreId = 'woodblock' | 'pendulum' | 'beep' | 'rim';

export type TempoMarkingId =
  | 'largo'
  | 'adagio'
  | 'andante'
  | 'moderato'
  | 'allegro'
  | 'presto'
  | 'prestissimo';

export type Result<T> = { ok: true; data: T } | { ok: false; error: string };

export type TimeSignatureSpec = {
  id: TimeSignatureId;
  beatsPerBar: number;
  beatUnit: 4 | 8;
  defaultAccents: readonly AccentLevel[];
  label: string;
};

export type SubdivisionEvent = {
  index: number;
  offsetRatio: number;
  gainScale: number;
  isPrimary: boolean;
};

export type TempoRampConfig = {
  enabled: boolean;
  stepBpm: number;
  everyBars: number;
  targetBpm: number;
};

export type GapTrainerConfig = {
  enabled: boolean;
  playBars: number;
  muteBars: number;
};

export type BarTrainerState = {
  barNumber: number;
  effectiveBpm: number;
  isGapMuted: boolean;
  isRampActive: boolean;
  isRampCapped: boolean;
};

export type TapTempoResult = {
  bpm: number | null;
  tapCount: number;
  validIntervals: number;
  usedIntervals: number;
};

export type ScheduledStep = {
  barIndex: number;
  beatIndex: number;
  subIndex: number;
  bpm: number;
  timeSec: number;
  isPrimary: boolean;
  accent: AccentLevel;
  isGapMuted: boolean;
  gain: number;
};

export type BarScheduleParams = {
  bpm: number;
  timeSig: TimeSignatureId;
  customBeats: number;
  accents: readonly AccentLevel[];
  subdivision: SubdivisionId;
  swingPct: number;
  volumePct: number;
  ramp: TempoRampConfig;
  gap: GapTrainerConfig;
};

export type BarScheduleResult = {
  steps: ScheduledStep[];
  nextBarStartSec: number;
  state: BarTrainerState;
};

export type ClickSoundParams = {
  freqHz: number;
  gain: number;
  durationSec: number;
  q: number;
};

export type SubdivisionBreakdownRow = {
  index: number;
  offsetRatio: number;
  offsetMs: number;
  durationMs: number;
  gainPct: number;
  isPrimary: boolean;
};

export const MIN_BPM = 20;
export const MAX_BPM = 300;
export const DEFAULT_BPM = 120;

export const MIN_CUSTOM_BEATS = 1;
export const MAX_CUSTOM_BEATS = 16;
export const DEFAULT_CUSTOM_BEATS = 4;

export const MIN_SWING_PCT = 50;
export const MAX_SWING_PCT = 75;
export const DEFAULT_SWING_PCT = 50;

export const MIN_VOLUME_PCT = 0;
export const MAX_VOLUME_PCT = 100;
export const DEFAULT_VOLUME_PCT = 70;

export const MIN_RAMP_STEP_BPM = 1;
export const MAX_RAMP_STEP_BPM = 40;
export const DEFAULT_RAMP_STEP_BPM = 5;

export const MIN_RAMP_EVERY_BARS = 1;
export const MAX_RAMP_EVERY_BARS = 32;
export const DEFAULT_RAMP_EVERY_BARS = 4;

export const MIN_GAP_PLAY_BARS = 1;
export const MAX_GAP_PLAY_BARS = 16;
export const DEFAULT_GAP_PLAY_BARS = 3;

export const MIN_GAP_MUTE_BARS = 1;
export const MAX_GAP_MUTE_BARS = 16;
export const DEFAULT_GAP_MUTE_BARS = 1;

export const LOOKAHEAD_SEC = 0.1;
export const SCHEDULER_INTERVAL_MS = 25;

export const TAP_RESET_MS = 2500;
export const TAP_MAX_SAMPLES = 8;

export const TIME_SIGNATURE_IDS: readonly TimeSignatureId[] = [
  '2/4',
  '3/4',
  '4/4',
  '5/4',
  '6/8',
  '7/8',
  '9/8',
  '12/8',
  'custom',
];

export const SUBDIVISION_IDS: readonly SubdivisionId[] = [
  'quarter',
  'eighth',
  'triplet',
  'sixteenth',
  'dotted-eighth',
];

export const ACCENT_ORDER: readonly AccentLevel[] = ['accent', 'normal', 'soft', 'mute'];

export const TIMBRE_IDS: readonly TimbreId[] = ['woodblock', 'pendulum', 'beep', 'rim'];

const ACCENT_GAINS: Record<AccentLevel, number> = {
  accent: 1.0,
  normal: 0.65,
  soft: 0.32,
  mute: 0,
};

const TIME_SIGNATURE_MAP: Record<Exclude<TimeSignatureId, 'custom'>, TimeSignatureSpec> = {
  '2/4': {
    id: '2/4',
    beatsPerBar: 2,
    beatUnit: 4,
    defaultAccents: ['accent', 'normal'],
    label: '2/4',
  },
  '3/4': {
    id: '3/4',
    beatsPerBar: 3,
    beatUnit: 4,
    defaultAccents: ['accent', 'normal', 'normal'],
    label: '3/4',
  },
  '4/4': {
    id: '4/4',
    beatsPerBar: 4,
    beatUnit: 4,
    defaultAccents: ['accent', 'normal', 'soft', 'normal'],
    label: '4/4',
  },
  '5/4': {
    id: '5/4',
    beatsPerBar: 5,
    beatUnit: 4,
    defaultAccents: ['accent', 'normal', 'normal', 'soft', 'normal'],
    label: '5/4',
  },
  '6/8': {
    id: '6/8',
    beatsPerBar: 6,
    beatUnit: 8,
    defaultAccents: ['accent', 'soft', 'soft', 'normal', 'soft', 'soft'],
    label: '6/8',
  },
  '7/8': {
    id: '7/8',
    beatsPerBar: 7,
    beatUnit: 8,
    defaultAccents: ['accent', 'soft', 'normal', 'soft', 'normal', 'soft', 'soft'],
    label: '7/8',
  },
  '9/8': {
    id: '9/8',
    beatsPerBar: 9,
    beatUnit: 8,
    defaultAccents: ['accent', 'soft', 'soft', 'normal', 'soft', 'soft', 'normal', 'soft', 'soft'],
    label: '9/8',
  },
  '12/8': {
    id: '12/8',
    beatsPerBar: 12,
    beatUnit: 8,
    defaultAccents: [
      'accent',
      'soft',
      'soft',
      'normal',
      'soft',
      'soft',
      'normal',
      'soft',
      'soft',
      'normal',
      'soft',
      'soft',
    ],
    label: '12/8',
  },
};

export const TEMPO_MARKING_RANGES: readonly { id: TempoMarkingId; minBpm: number; maxBpm: number }[] = [
  { id: 'largo', minBpm: 20, maxBpm: 60 },
  { id: 'adagio', minBpm: 61, maxBpm: 76 },
  { id: 'andante', minBpm: 77, maxBpm: 108 },
  { id: 'moderato', minBpm: 109, maxBpm: 120 },
  { id: 'allegro', minBpm: 121, maxBpm: 156 },
  { id: 'presto', minBpm: 157, maxBpm: 199 },
  { id: 'prestissimo', minBpm: 200, maxBpm: 300 },
];

export function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

export function clampBpm(bpm: number): number {
  return clampInt(bpm, MIN_BPM, MAX_BPM);
}

export function clampCustomBeats(beats: number): number {
  return clampInt(beats, MIN_CUSTOM_BEATS, MAX_CUSTOM_BEATS);
}

export function clampSwingPct(swingPct: number): number {
  return clampInt(swingPct, MIN_SWING_PCT, MAX_SWING_PCT);
}

export function clampVolumePct(volumePct: number): number {
  return clampInt(volumePct, MIN_VOLUME_PCT, MAX_VOLUME_PCT);
}

export function getTimeSignatureSpec(
  id: TimeSignatureId,
  customBeats: number = DEFAULT_CUSTOM_BEATS,
): TimeSignatureSpec {
  if (id === 'custom') {
    const beats = clampCustomBeats(customBeats);
    const defaultAccents: AccentLevel[] = Array.from({ length: beats }, (_, i) =>
      i === 0 ? 'accent' : 'normal',
    );
    return {
      id: 'custom',
      beatsPerBar: beats,
      beatUnit: 4,
      defaultAccents,
      label: `${beats}/4`,
    };
  }
  return TIME_SIGNATURE_MAP[id];
}

export function getDefaultAccents(
  id: TimeSignatureId,
  customBeats: number = DEFAULT_CUSTOM_BEATS,
): AccentLevel[] {
  return [...getTimeSignatureSpec(id, customBeats).defaultAccents];
}

export function resizeAccents(
  current: readonly AccentLevel[],
  nextBeats: number,
  fallbackPattern?: readonly AccentLevel[],
): AccentLevel[] {
  const count = clampCustomBeats(nextBeats);
  return Array.from({ length: count }, (_, i) => {
    if (i < current.length) return current[i];
    if (fallbackPattern && i < fallbackPattern.length) return fallbackPattern[i];
    return i === 0 ? 'accent' : 'normal';
  });
}

export function cycleAccent(level: AccentLevel): AccentLevel {
  const idx = ACCENT_ORDER.indexOf(level);
  if (idx === -1) return 'accent';
  return ACCENT_ORDER[(idx + 1) % ACCENT_ORDER.length];
}

export function getAccentGain(level: AccentLevel): number {
  return ACCENT_GAINS[level];
}

export function getAccentCode(level: AccentLevel): string {
  switch (level) {
    case 'accent':
      return 'A';
    case 'normal':
      return 'N';
    case 'soft':
      return 'S';
    case 'mute':
      return 'M';
  }
}

export function getBeatDurationSec(bpm: number): number {
  const safeBpm = clampBpm(bpm);
  return 60 / safeBpm;
}

export function getBarDurationSec(bpm: number, beatsPerBar: number): number {
  const safeBeats = clampCustomBeats(beatsPerBar);
  return getBeatDurationSec(bpm) * safeBeats;
}

export function getSubdivisionEvents(
  subdivision: SubdivisionId,
  swingPct: number = DEFAULT_SWING_PCT,
): SubdivisionEvent[] {
  const swingRatio = clampSwingPct(swingPct) / 100;
  switch (subdivision) {
    case 'quarter':
      return [{ index: 0, offsetRatio: 0, gainScale: 1, isPrimary: true }];
    case 'eighth':
      return [
        { index: 0, offsetRatio: 0, gainScale: 1, isPrimary: true },
        { index: 1, offsetRatio: swingRatio, gainScale: 0.72, isPrimary: false },
      ];
    case 'triplet':
      return [
        { index: 0, offsetRatio: 0, gainScale: 1, isPrimary: true },
        { index: 1, offsetRatio: 1 / 3, gainScale: 0.62, isPrimary: false },
        { index: 2, offsetRatio: 2 / 3, gainScale: 0.58, isPrimary: false },
      ];
    case 'sixteenth':
      return [
        { index: 0, offsetRatio: 0, gainScale: 1, isPrimary: true },
        { index: 1, offsetRatio: 0.25, gainScale: 0.52, isPrimary: false },
        { index: 2, offsetRatio: 0.5, gainScale: 0.7, isPrimary: false },
        { index: 3, offsetRatio: 0.75, gainScale: 0.52, isPrimary: false },
      ];
    case 'dotted-eighth':
      return [
        { index: 0, offsetRatio: 0, gainScale: 1, isPrimary: true },
        { index: 1, offsetRatio: 0.75, gainScale: 0.68, isPrimary: false },
      ];
  }
}

export function getSubdivisionDurationsSec(
  bpm: number,
  subdivision: SubdivisionId,
  swingPct: number = DEFAULT_SWING_PCT,
): number[] {
  const beatDur = getBeatDurationSec(bpm);
  const events = getSubdivisionEvents(subdivision, swingPct);
  const durations: number[] = [];
  for (let i = 0; i < events.length; i += 1) {
    const startRatio = events[i].offsetRatio;
    const endRatio = i + 1 < events.length ? events[i + 1].offsetRatio : 1;
    durations.push((endRatio - startRatio) * beatDur);
  }
  return durations;
}

export function buildSubdivisionBreakdown(
  bpm: number,
  subdivision: SubdivisionId,
  swingPct: number = DEFAULT_SWING_PCT,
): SubdivisionBreakdownRow[] {
  const beatMs = getBeatDurationSec(bpm) * 1000;
  const events = getSubdivisionEvents(subdivision, swingPct);
  const durations = getSubdivisionDurationsSec(bpm, subdivision, swingPct);
  return events.map((ev, i) => ({
    index: ev.index,
    offsetRatio: ev.offsetRatio,
    offsetMs: ev.offsetRatio * beatMs,
    durationMs: durations[i] * 1000,
    gainPct: Math.round(ev.gainScale * 100),
    isPrimary: ev.isPrimary,
  }));
}

export function getTempoMarking(bpm: number): TempoMarkingId {
  const safeBpm = clampBpm(bpm);
  if (safeBpm <= 60) return 'largo';
  if (safeBpm <= 76) return 'adagio';
  if (safeBpm <= 108) return 'andante';
  if (safeBpm <= 120) return 'moderato';
  if (safeBpm <= 156) return 'allegro';
  if (safeBpm <= 199) return 'presto';
  return 'prestissimo';
}

export function computeBarTrainerState(
  barIndex: number,
  baseBpm: number,
  ramp: TempoRampConfig,
  gap: GapTrainerConfig,
): BarTrainerState {
  const safeBarIndex = Math.max(0, Math.floor(Number.isFinite(barIndex) ? barIndex : 0));
  const safeBaseBpm = clampBpm(baseBpm);

  let effectiveBpm = safeBaseBpm;
  let isRampActive = false;
  let isRampCapped = false;

  if (ramp.enabled) {
    const stepBpm = clampInt(ramp.stepBpm, MIN_RAMP_STEP_BPM, MAX_RAMP_STEP_BPM);
    const everyBars = clampInt(ramp.everyBars, MIN_RAMP_EVERY_BARS, MAX_RAMP_EVERY_BARS);
    const targetBpm = clampBpm(ramp.targetBpm);

    if (targetBpm !== safeBaseBpm) {
      isRampActive = true;
      const steps = Math.floor(safeBarIndex / everyBars);
      if (targetBpm > safeBaseBpm) {
        effectiveBpm = Math.min(targetBpm, safeBaseBpm + steps * stepBpm);
      } else {
        effectiveBpm = Math.max(targetBpm, safeBaseBpm - steps * stepBpm);
      }
      isRampCapped = effectiveBpm === targetBpm && steps > 0;
    }
  }

  let isGapMuted = false;
  if (gap.enabled) {
    const playBars = clampInt(gap.playBars, MIN_GAP_PLAY_BARS, MAX_GAP_PLAY_BARS);
    const muteBars = clampInt(gap.muteBars, MIN_GAP_MUTE_BARS, MAX_GAP_MUTE_BARS);
    const cycleLen = playBars + muteBars;
    const posInCycle = safeBarIndex % cycleLen;
    isGapMuted = posInCycle >= playBars;
  }

  return {
    barNumber: safeBarIndex + 1,
    effectiveBpm,
    isGapMuted,
    isRampActive,
    isRampCapped,
  };
}

export function validateRampSettings(ramp: TempoRampConfig): Result<TempoRampConfig> {
  if (!ramp.enabled) {
    return { ok: true, data: ramp };
  }
  if (
    !Number.isFinite(ramp.stepBpm) ||
    ramp.stepBpm < MIN_RAMP_STEP_BPM ||
    ramp.stepBpm > MAX_RAMP_STEP_BPM
  ) {
    return { ok: false, error: 'rampStepRange' };
  }
  if (
    !Number.isFinite(ramp.everyBars) ||
    ramp.everyBars < MIN_RAMP_EVERY_BARS ||
    ramp.everyBars > MAX_RAMP_EVERY_BARS
  ) {
    return { ok: false, error: 'rampBarsRange' };
  }
  if (!Number.isFinite(ramp.targetBpm) || ramp.targetBpm < MIN_BPM || ramp.targetBpm > MAX_BPM) {
    return { ok: false, error: 'rampTargetRange' };
  }
  return {
    ok: true,
    data: {
      enabled: true,
      stepBpm: Math.round(ramp.stepBpm),
      everyBars: Math.round(ramp.everyBars),
      targetBpm: Math.round(ramp.targetBpm),
    },
  };
}

export function validateGapSettings(gap: GapTrainerConfig): Result<GapTrainerConfig> {
  if (!gap.enabled) {
    return { ok: true, data: gap };
  }
  if (
    !Number.isFinite(gap.playBars) ||
    gap.playBars < MIN_GAP_PLAY_BARS ||
    gap.playBars > MAX_GAP_PLAY_BARS
  ) {
    return { ok: false, error: 'gapPlayRange' };
  }
  if (
    !Number.isFinite(gap.muteBars) ||
    gap.muteBars < MIN_GAP_MUTE_BARS ||
    gap.muteBars > MAX_GAP_MUTE_BARS
  ) {
    return { ok: false, error: 'gapMuteRange' };
  }
  return {
    ok: true,
    data: {
      enabled: true,
      playBars: Math.round(gap.playBars),
      muteBars: Math.round(gap.muteBars),
    },
  };
}

export function computeTapTempo(
  timestampsMs: readonly number[],
  resetGapMs: number = TAP_RESET_MS,
): TapTempoResult {
  const finite = timestampsMs.filter((t) => Number.isFinite(t));
  if (finite.length === 0) {
    return { bpm: null, tapCount: 0, validIntervals: 0, usedIntervals: 0 };
  }

  // Keep only the most recent contiguous burst separated by <= resetGapMs.
  const burst: number[] = [finite[finite.length - 1]];
  for (let i = finite.length - 2; i >= 0; i -= 1) {
    const gap = burst[0] - finite[i];
    if (gap <= 0 || gap > resetGapMs) break;
    burst.unshift(finite[i]);
    if (burst.length >= TAP_MAX_SAMPLES) break;
  }

  if (burst.length < 2) {
    return { bpm: null, tapCount: burst.length, validIntervals: 0, usedIntervals: 0 };
  }

  const minIntervalMs = 60000 / MAX_BPM;
  const maxIntervalMs = 60000 / MIN_BPM;

  const intervals: number[] = [];
  for (let i = 1; i < burst.length; i += 1) {
    const dt = burst[i] - burst[i - 1];
    if (dt >= minIntervalMs && dt <= maxIntervalMs) {
      intervals.push(dt);
    }
  }

  if (intervals.length === 0) {
    return { bpm: null, tapCount: burst.length, validIntervals: 0, usedIntervals: 0 };
  }

  const sorted = [...intervals].sort((a, b) => a - b);
  let trimmed: number[] = sorted;
  if (sorted.length >= 3) {
    // Drop single min and single max outlier (yields median when length === 3).
    trimmed = sorted.slice(1, sorted.length - 1);
  }

  const sum = trimmed.reduce((acc, v) => acc + v, 0);
  const avgMs = sum / trimmed.length;
  const bpm = clampBpm(60000 / avgMs);

  return {
    bpm,
    tapCount: burst.length,
    validIntervals: intervals.length,
    usedIntervals: trimmed.length,
  };
}

export function buildBarSchedule(
  barIndex: number,
  startTimeSec: number,
  params: BarScheduleParams,
): BarScheduleResult {
  const safeBarIndex = Math.max(0, Math.floor(Number.isFinite(barIndex) ? barIndex : 0));
  const spec = getTimeSignatureSpec(params.timeSig, params.customBeats);
  const state = computeBarTrainerState(safeBarIndex, params.bpm, params.ramp, params.gap);
  const beatDurSec = getBeatDurationSec(state.effectiveBpm);
  const subEvents = getSubdivisionEvents(params.subdivision, params.swingPct);
  const masterGain = clampVolumePct(params.volumePct) / 100;

  const steps: ScheduledStep[] = [];
  for (let beatIdx = 0; beatIdx < spec.beatsPerBar; beatIdx += 1) {
    const accent: AccentLevel =
      beatIdx < params.accents.length
        ? params.accents[beatIdx]
        : beatIdx === 0
          ? 'accent'
          : 'normal';
    const baseAccentGain = getAccentGain(accent);

    for (const sub of subEvents) {
      const timeSec = startTimeSec + (beatIdx + sub.offsetRatio) * beatDurSec;
      const gain = state.isGapMuted ? 0 : masterGain * baseAccentGain * sub.gainScale;
      steps.push({
        barIndex: safeBarIndex,
        beatIndex: beatIdx,
        subIndex: sub.index,
        bpm: state.effectiveBpm,
        timeSec,
        isPrimary: sub.isPrimary,
        accent,
        isGapMuted: state.isGapMuted,
        gain,
      });
    }
  }

  return {
    steps,
    nextBarStartSec: startTimeSec + spec.beatsPerBar * beatDurSec,
    state,
  };
}

export function computeClickParams(
  timbre: TimbreId,
  accent: AccentLevel,
  isPrimary: boolean,
  volumePct: number,
  subGainScale: number,
): ClickSoundParams {
  const master = clampVolumePct(volumePct) / 100;
  const gain = master * getAccentGain(accent) * subGainScale;

  const tier: 'accent' | 'normal' | 'soft' | 'sub' = !isPrimary
    ? 'sub'
    : accent === 'accent'
      ? 'accent'
      : accent === 'soft'
        ? 'soft'
        : 'normal';

  switch (timbre) {
    case 'woodblock': {
      const freqMap = { accent: 1480, normal: 1020, soft: 860, sub: 1240 };
      const durMap = { accent: 0.055, normal: 0.048, soft: 0.042, sub: 0.032 };
      return { freqHz: freqMap[tier], gain, durationSec: durMap[tier], q: 9 };
    }
    case 'pendulum': {
      const freqMap = { accent: 1920, normal: 1320, soft: 1080, sub: 1620 };
      const durMap = { accent: 0.03, normal: 0.024, soft: 0.02, sub: 0.016 };
      return { freqHz: freqMap[tier], gain, durationSec: durMap[tier], q: 4 };
    }
    case 'beep': {
      const freqMap = { accent: 1046.5, normal: 784, soft: 659.25, sub: 932.33 };
      const durMap = { accent: 0.065, normal: 0.05, soft: 0.045, sub: 0.03 };
      return { freqHz: freqMap[tier], gain, durationSec: durMap[tier], q: 1 };
    }
    case 'rim': {
      const freqMap = { accent: 2650, normal: 1850, soft: 1450, sub: 2200 };
      const durMap = { accent: 0.028, normal: 0.022, soft: 0.018, sub: 0.014 };
      return { freqHz: freqMap[tier], gain, durationSec: durMap[tier], q: 6 };
    }
  }
}

export function computeGapCycleSlots(gap: GapTrainerConfig): boolean[] {
  const playBars = clampInt(gap.playBars, MIN_GAP_PLAY_BARS, MAX_GAP_PLAY_BARS);
  const muteBars = clampInt(gap.muteBars, MIN_GAP_MUTE_BARS, MAX_GAP_MUTE_BARS);
  const slots: boolean[] = [];
  for (let i = 0; i < playBars; i += 1) slots.push(true);
  for (let i = 0; i < muteBars; i += 1) slots.push(false);
  return slots;
}

export function formatMetronomeRecipe(params: {
  bpm: number;
  timeSigLabel: string;
  subdivision: SubdivisionId;
  swingPct: number;
  timbre: TimbreId;
  accents: readonly AccentLevel[];
  ramp: TempoRampConfig;
  gap: GapTrainerConfig;
}): string {
  const subCode =
    params.subdivision === 'eighth' && params.swingPct > 50
      ? `eighth (${params.swingPct}% swing)`
      : params.subdivision;
  const pattern = params.accents.map(getAccentCode).join('-');
  const parts: string[] = [
    `${clampBpm(params.bpm)} BPM`,
    params.timeSigLabel,
    subCode,
    params.timbre,
    `[${pattern}]`,
  ];
  if (params.ramp.enabled) {
    parts.push(`ramp +${params.ramp.stepBpm}/${params.ramp.everyBars}b -> ${params.ramp.targetBpm}`);
  }
  if (params.gap.enabled) {
    parts.push(`gap ${params.gap.playBars}/${params.gap.muteBars}b`);
  }
  return parts.join(' | ');
}

export function advanceBeatPosition(
  barIndex: number,
  beatIndex: number,
  beatsPerBar: number,
): { barIndex: number; beatIndex: number } {
  const safeBeats = clampCustomBeats(beatsPerBar);
  if (beatIndex + 1 < safeBeats) {
    return { barIndex, beatIndex: beatIndex + 1 };
  }
  return { barIndex: barIndex + 1, beatIndex: 0 };
}
