export const MIN_BPM = 20;
export const MAX_BPM = 300;
export const DEFAULT_BPM = 120;
export const DEFAULT_WINDOW_SIZE = 8;
export const DEFAULT_RESET_GAP_MS = 3200;

// Focused controls that use Space themselves (the site footer has a <summary>).
export const SPACE_KEEPS_NATIVE_SELECTOR =
  'input, textarea, select, button, a, summary, [role="button"], [contenteditable="true"]';

export type TapKeyEvent = {
  key: string;
  code?: string;
  repeat?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
};

export function isSpaceTapKey(e: TapKeyEvent): boolean {
  if (e.code !== 'Space' && e.key !== ' ') return false;
  return !(e.repeat || e.ctrlKey || e.metaKey || e.altKey);
}

// A held Enter clicks a focused button again on every key repeat.
export function isHeldEnterRepeat(e: TapKeyEvent): boolean {
  return e.key === 'Enter' && e.repeat === true;
}

// Chained timers fire a little late each time. Timing every beat from the previous target instead
// of from now keeps the lateness from adding up. After a stall of a whole beat or more, start again
// from now so missed beats do not play in a burst.
export function nextBeatAtMs(previousBeatAtMs: number, nowMs: number, intervalMs: number): number {
  const next = previousBeatAtMs + intervalMs;
  return next > nowMs ? next : nowMs + intervalMs;
}

export type BpmValidationError = 'empty' | 'not_a_number' | 'out_of_range';

export type TempoMarkingKey =
  | 'largo'
  | 'adagio'
  | 'andante'
  | 'moderato'
  | 'allegro'
  | 'vivace'
  | 'presto'
  | 'prestissimo';

export type TempoMarking = {
  key: TempoMarkingKey;
  label: string;
};

export type BpmPresetId = 'hip-hop' | 'standard' | 'house' | 'trap' | 'dnb';

export type BpmPreset = {
  id: BpmPresetId;
  bpm: number;
};

export const BPM_PRESETS: readonly BpmPreset[] = [
  { id: 'hip-hop', bpm: 90 },
  { id: 'standard', bpm: 120 },
  { id: 'house', bpm: 128 },
  { id: 'trap', bpm: 140 },
  { id: 'dnb', bpm: 174 },
];

export type NoteId = '1/1' | '1/2' | '1/4' | '1/8' | '1/16' | '1/32' | '1/64';

type NoteSpec = {
  id: NoteId;
  beats: number;
};

export const NOTE_SPECS: readonly NoteSpec[] = [
  { id: '1/1', beats: 4 },
  { id: '1/2', beats: 2 },
  { id: '1/4', beats: 1 },
  { id: '1/8', beats: 0.5 },
  { id: '1/16', beats: 0.25 },
  { id: '1/32', beats: 0.125 },
  { id: '1/64', beats: 0.0625 },
];

export type SubdivisionTiming = {
  ms: number;
  hz: number;
};

export type NoteDurationRow = {
  id: NoteId;
  beats: number;
  straight: SubdivisionTiming;
  dotted: SubdivisionTiming;
  triplet: SubdivisionTiming;
};

export type ReverbSuggestions = {
  preDelayTightMs: number;
  preDelayShortMs: number;
  preDelayMediumMs: number;
  decayHalfBarMs: number;
  decayOneBarMs: number;
  decayTwoBarsMs: number;
};

export type NoteDurationsResult =
  | {
      ok: true;
      bpm: number;
      quarterMs: number;
      tempoMarking: TempoMarking;
      rows: NoteDurationRow[];
      reverb: ReverbSuggestions;
    }
  | {
      ok: false;
      error: BpmValidationError;
    };

export type TapOptions = {
  windowSize?: number;
  resetGapMs?: number;
  minBpm?: number;
  maxBpm?: number;
};

export type TapResult = {
  tapCount: number;
  windowTapCount: number;
  activeTimestampsMs: number[];
  intervalsMs: number[];
  wasReset: boolean;
  bpmExact: number | null;
  bpmRounded: number | null;
  minIntervalMs: number | null;
  maxIntervalMs: number | null;
  avgIntervalMs: number | null;
  stabilityPct: number | null;
  tempoMarking: TempoMarking | null;
  clamped: boolean;
};

export function getTempoMarking(bpm: number): TempoMarking {
  if (bpm < 60) return { key: 'largo', label: 'Largo' };
  if (bpm < 76) return { key: 'adagio', label: 'Adagio' };
  if (bpm < 108) return { key: 'andante', label: 'Andante' };
  if (bpm < 120) return { key: 'moderato', label: 'Moderato' };
  if (bpm < 156) return { key: 'allegro', label: 'Allegro' };
  if (bpm < 176) return { key: 'vivace', label: 'Vivace' };
  if (bpm < 200) return { key: 'presto', label: 'Presto' };
  return { key: 'prestissimo', label: 'Prestissimo' };
}

export function validateBpm(
  value: number,
): { ok: true; bpm: number } | { ok: false; error: BpmValidationError } {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return { ok: false, error: 'not_a_number' };
  }
  if (value < MIN_BPM || value > MAX_BPM) {
    return { ok: false, error: 'out_of_range' };
  }
  return { ok: true, bpm: value };
}

export function parseBpmInput(
  raw: string,
): { ok: true; bpm: number } | { ok: false; error: BpmValidationError } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: 'empty' };
  }
  const normalized =
    trimmed.includes(',') && !trimmed.includes('.')
      ? trimmed.replace(',', '.')
      : trimmed;
  if (!/^[+-]?\d+(?:\.\d+)?$/.test(normalized)) {
    return { ok: false, error: 'not_a_number' };
  }
  return validateBpm(Number(normalized));
}

export function scaleBpm(
  bpm: number,
  factor: 0.5 | 2,
): { ok: true; bpm: number } | { ok: false; error: BpmValidationError } {
  const baseCheck = validateBpm(bpm);
  if (!baseCheck.ok) return baseCheck;
  const scaled = Math.round(baseCheck.bpm * factor * 100) / 100;
  return validateBpm(scaled);
}

export function computeBpmFromTaps(
  timestampsMs: readonly number[],
  opts: TapOptions = {},
): TapResult {
  const windowSize = Math.max(2, Math.floor(opts.windowSize ?? DEFAULT_WINDOW_SIZE));
  const resetGapMs = opts.resetGapMs ?? DEFAULT_RESET_GAP_MS;
  const minBpm = opts.minBpm ?? MIN_BPM;
  const maxBpm = opts.maxBpm ?? MAX_BPM;

  const validTimestamps = timestampsMs.filter((t) => typeof t === 'number' && Number.isFinite(t));

  if (validTimestamps.length === 0) {
    return {
      tapCount: 0,
      windowTapCount: 0,
      activeTimestampsMs: [],
      intervalsMs: [],
      wasReset: false,
      bpmExact: null,
      bpmRounded: null,
      minIntervalMs: null,
      maxIntervalMs: null,
      avgIntervalMs: null,
      stabilityPct: null,
      tempoMarking: null,
      clamped: false,
    };
  }

  let run: number[] = [validTimestamps[0]];
  let wasReset = false;

  for (let i = 1; i < validTimestamps.length; i += 1) {
    const prev = run[run.length - 1];
    const curr = validTimestamps[i];
    const gap = curr - prev;

    if (gap <= 0) {
      continue;
    }
    if (gap > resetGapMs) {
      run = [curr];
      wasReset = true;
    } else {
      run.push(curr);
    }
  }

  const tapCount = run.length;
  const activeTimestampsMs = run.length > windowSize ? run.slice(run.length - windowSize) : run;
  const windowTapCount = activeTimestampsMs.length;

  if (windowTapCount < 2) {
    return {
      tapCount,
      windowTapCount,
      activeTimestampsMs,
      intervalsMs: [],
      wasReset,
      bpmExact: null,
      bpmRounded: null,
      minIntervalMs: null,
      maxIntervalMs: null,
      avgIntervalMs: null,
      stabilityPct: null,
      tempoMarking: null,
      clamped: false,
    };
  }

  const intervalsMs: number[] = [];
  for (let i = 1; i < activeTimestampsMs.length; i += 1) {
    intervalsMs.push(activeTimestampsMs[i] - activeTimestampsMs[i - 1]);
  }

  let sum = 0;
  let minIntervalMs = intervalsMs[0];
  let maxIntervalMs = intervalsMs[0];

  for (const interval of intervalsMs) {
    sum += interval;
    if (interval < minIntervalMs) minIntervalMs = interval;
    if (interval > maxIntervalMs) maxIntervalMs = interval;
  }

  const avgIntervalMs = sum / intervalsMs.length;
  const rawBpm = 60000 / avgIntervalMs;
  const clamped = rawBpm < minBpm || rawBpm > maxBpm;
  const bpmExact = Math.min(maxBpm, Math.max(minBpm, rawBpm));
  const bpmRounded = Math.round(bpmExact);

  let varianceSum = 0;
  for (const interval of intervalsMs) {
    const diff = interval - avgIntervalMs;
    varianceSum += diff * diff;
  }
  const stdDev = Math.sqrt(varianceSum / intervalsMs.length);
  const stabilityRaw = avgIntervalMs > 0 ? (1 - stdDev / avgIntervalMs) * 100 : 100;
  const stabilityPct = Math.round(Math.max(0, Math.min(100, stabilityRaw)) * 10) / 10;

  return {
    tapCount,
    windowTapCount,
    activeTimestampsMs,
    intervalsMs,
    wasReset,
    bpmExact,
    bpmRounded,
    minIntervalMs,
    maxIntervalMs,
    avgIntervalMs,
    stabilityPct,
    tempoMarking: getTempoMarking(bpmExact),
    clamped,
  };
}

function makeTiming(ms: number): SubdivisionTiming {
  return { ms, hz: 1000 / ms };
}

export function computeNoteDurations(bpm: number): NoteDurationsResult {
  const check = validateBpm(bpm);
  if (!check.ok) return check;

  const quarterMs = 60000 / check.bpm;
  const rows: NoteDurationRow[] = NOTE_SPECS.map(({ id, beats }) => {
    const straightMs = quarterMs * beats;
    return {
      id,
      beats,
      straight: makeTiming(straightMs),
      dotted: makeTiming(straightMs * 1.5),
      triplet: makeTiming(straightMs * (2 / 3)),
    };
  });

  const reverb: ReverbSuggestions = {
    preDelayTightMs: quarterMs * 0.0625,
    preDelayShortMs: quarterMs * 0.125,
    preDelayMediumMs: quarterMs * 0.25,
    decayHalfBarMs: quarterMs * 2,
    decayOneBarMs: quarterMs * 4,
    decayTwoBarsMs: quarterMs * 8,
  };

  return {
    ok: true,
    bpm: check.bpm,
    quarterMs,
    tempoMarking: getTempoMarking(check.bpm),
    rows,
    reverb,
  };
}

export type DelayTableLabels = {
  header: string;
  noteCol: string;
  straightCol: string;
  dottedCol: string;
  tripletCol: string;
  reverbHeader: string;
  noteNames: Record<NoteId, string>;
  reverbItems: {
    tight: string;
    short: string;
    medium: string;
    halfBar: string;
    oneBar: string;
    twoBars: string;
  };
};

/** Number formatters for the copied chart, so it can match the figures on screen. */
export type DelayTableFormats = {
  bpm: (value: number) => string;
  ms: (value: number) => string;
  reverbMs: (value: number) => string;
  hz: (value: number) => string;
};

const PLAIN_FORMATS: DelayTableFormats = {
  bpm: (n) => String(Number(n.toFixed(2))),
  ms: (n) => n.toFixed(1),
  // One or two decimals: a 1/64 pre-delay at 120 BPM is 31.25 ms, not 31.3 ms.
  reverbMs: (n) => n.toFixed(2).replace(/0$/, ''),
  hz: (n) => n.toFixed(2),
};

export function formatDelayTableText(
  result: Extract<NoteDurationsResult, { ok: true }>,
  labels: DelayTableLabels,
  formats: DelayTableFormats = PLAIN_FORMATS,
): string {
  const fmtMs = (n: number) => `${formats.ms(n)} ms`;
  const fmtReverbMs = (n: number) => `${formats.reverbMs(n)} ms`;
  const fmtHz = (n: number) => `${formats.hz(n)} Hz`;

  const lines: string[] = [
    `${labels.header}: ${formats.bpm(result.bpm)} BPM (${result.tempoMarking.label})`,
    `${labels.noteCol} | ${labels.straightCol} | ${labels.dottedCol} | ${labels.tripletCol}`,
  ];

  for (const row of result.rows) {
    lines.push(
      [
        labels.noteNames[row.id],
        `${fmtMs(row.straight.ms)} (${fmtHz(row.straight.hz)})`,
        `${fmtMs(row.dotted.ms)} (${fmtHz(row.dotted.hz)})`,
        `${fmtMs(row.triplet.ms)} (${fmtHz(row.triplet.hz)})`,
      ].join(' | '),
    );
  }

  lines.push('');
  lines.push(labels.reverbHeader);
  lines.push(`${labels.reverbItems.tight}: ${fmtReverbMs(result.reverb.preDelayTightMs)}`);
  lines.push(`${labels.reverbItems.short}: ${fmtReverbMs(result.reverb.preDelayShortMs)}`);
  lines.push(`${labels.reverbItems.medium}: ${fmtReverbMs(result.reverb.preDelayMediumMs)}`);
  lines.push(`${labels.reverbItems.halfBar}: ${fmtReverbMs(result.reverb.decayHalfBarMs)}`);
  lines.push(`${labels.reverbItems.oneBar}: ${fmtReverbMs(result.reverb.decayOneBarMs)}`);
  lines.push(`${labels.reverbItems.twoBars}: ${fmtReverbMs(result.reverb.decayTwoBarsMs)}`);

  return lines.join('\n');
}
