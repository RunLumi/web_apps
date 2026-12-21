export const MIN_DBFS = -96;
export const MAX_DBFS = 0;
export const CLIP_THRESHOLD_DBFS = -0.5;
export const VOICE_MIN_DBFS = -18;
export const VOICE_MAX_DBFS = -6;
export const NO_SIGNAL_THRESHOLD_DBFS = -72;
export const QUIET_FLOOR_MAX_DBFS = -48;

export const MIN_CALIBRATION_OFFSET_DB = 60;
export const MAX_CALIBRATION_OFFSET_DB = 115;
export const DEFAULT_CALIBRATION_OFFSET_DB = 94;

export const HISTORY_CAPACITY = 90;
export const DEMO_SPECTRUM_BINS = 32;
export const DEMO_WAVEFORM_SAMPLES = 256;

export const DEMO_SCENARIO_IDS = ['voice-check', 'quiet-room', 'hot-clip'] as const;

export type DemoScenarioId = (typeof DEMO_SCENARIO_IDS)[number];

export type SignalHealthId = 'no-signal' | 'quiet' | 'ideal-voice' | 'hot' | 'clipping';

export type MeterZone = 'safe' | 'moderate' | 'caution' | 'danger';

export type ReferenceLevelRow = {
  id: 'whisper' | 'library' | 'conversation' | 'vacuum' | 'traffic' | 'concert';
  splDb: number;
  typicalDbfs: number;
  zone: MeterZone;
};

export const REFERENCE_LEVELS: readonly ReferenceLevelRow[] = [
  { id: 'whisper', splDb: 30, typicalDbfs: -64, zone: 'safe' },
  { id: 'library', splDb: 40, typicalDbfs: -54, zone: 'safe' },
  { id: 'conversation', splDb: 60, typicalDbfs: -34, zone: 'safe' },
  { id: 'vacuum', splDb: 75, typicalDbfs: -19, zone: 'moderate' },
  { id: 'traffic', splDb: 85, typicalDbfs: -9, zone: 'caution' },
  { id: 'concert', splDb: 105, typicalDbfs: -0.5, zone: 'danger' },
];

export type FrameMetrics = {
  rms: number;
  rmsDbfs: number;
  peak: number;
  peakDbfs: number;
  crestFactorDb: number;
  clippedSamples: number;
  isFrameClipping: boolean;
};

export type SessionStats = {
  samplesCount: number;
  minDbfs: number;
  maxDbfs: number;
  sumPower: number;
  avgDbfs: number;
  peakHoldDbfs: number;
  noiseFloorDbfs: number;
  clipEvents: number;
  clippedSamplesTotal: number;
  recentRmsDbfs: number[];
};

export type HistoryEntry = {
  index: number;
  timestampMs: number;
  rmsDbfs: number;
  peakDbfs: number;
  splDb: number;
  health: SignalHealthId;
  clipped: boolean;
};

export type DemoFrame = {
  rmsDbfs: number;
  peakDbfs: number;
  crestFactorDb: number;
  clippedSamples: number;
  isFrameClipping: boolean;
  spectrumBins: number[];
  waveform: number[];
};

export type DiagnosticId =
  | 'permission'
  | 'sample-rate'
  | 'channels'
  | 'signal'
  | 'noise-floor'
  | 'clipping';

export type DiagnosticStatus = 'pass' | 'warn' | 'fail' | 'pending';

export type DiagnosticCheck = {
  id: DiagnosticId;
  status: DiagnosticStatus;
};

export type DiagnosticInput = {
  hasMicPermission: boolean;
  isDemoMode: boolean;
  sampleRateHz: number | null;
  channelCount: number | null;
  stats: SessionStats;
  latestRmsDbfs: number;
};

export type CalibrationValidation =
  | { ok: true; calibrationOffsetDb: number }
  | { ok: false; error: 'invalid_calibration' };

export type ReportLabels = {
  title: string;
  mode: string;
  rms: string;
  peakHold: string;
  min: string;
  max: string;
  avg: string;
  noiseFloor: string;
  crestFactor: string;
  clips: string;
  estSpl: string;
  calibration: string;
  health: string;
  sampleRate: string;
  channels: string;
  notAvailable: string;
  note: string;
};

export type ReportPayload = {
  modeLabel: string;
  rmsDbfs: number;
  peakHoldDbfs: number;
  minDbfs: number;
  maxDbfs: number;
  avgDbfs: number;
  noiseFloorDbfs: number;
  crestFactorDb: number;
  clipEvents: number;
  estimatedSplDb: number;
  calibrationOffsetDb: number;
  healthLabel: string;
  sampleRateHz: number | null;
  channelCount: number | null;
};

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export function validateCalibrationOffset(offsetDb: number): CalibrationValidation {
  if (
    !Number.isFinite(offsetDb) ||
    offsetDb < MIN_CALIBRATION_OFFSET_DB ||
    offsetDb > MAX_CALIBRATION_OFFSET_DB
  ) {
    return { ok: false, error: 'invalid_calibration' };
  }
  return { ok: true, calibrationOffsetDb: Math.round(offsetDb * 2) / 2 };
}

export function linearToDbfs(linear: number, floorDbfs = MIN_DBFS): number {
  if (!Number.isFinite(linear) || linear <= 0) return floorDbfs;
  const db = 20 * Math.log10(linear);
  return clamp(db, floorDbfs, MAX_DBFS);
}

export function dbfsToLinear(dbfs: number): number {
  if (!Number.isFinite(dbfs) || dbfs <= MIN_DBFS) return 0;
  return Math.pow(10, Math.min(dbfs, MAX_DBFS) / 20);
}

export function dbfsToEstimatedSpl(dbfs: number, calibrationOffsetDb: number): number {
  const safeOffset = clamp(calibrationOffsetDb, MIN_CALIBRATION_OFFSET_DB, MAX_CALIBRATION_OFFSET_DB);
  return clamp(dbfs + safeOffset, 0, 140);
}

export function dbfsToPercent(dbfs: number, minDbfs = MIN_DBFS, maxDbfs = MAX_DBFS): number {
  if (maxDbfs <= minDbfs) return 0;
  return clamp(((dbfs - minDbfs) / (maxDbfs - minDbfs)) * 100, 0, 100);
}

export function computeCrestFactorDb(peakDbfs: number, rmsDbfs: number): number {
  if (!Number.isFinite(peakDbfs) || !Number.isFinite(rmsDbfs) || peakDbfs <= MIN_DBFS) {
    return 0;
  }
  return Math.max(0, peakDbfs - rmsDbfs);
}

export function analyzeTimeDomainBuffer(
  samples: Float32Array | readonly number[],
  clipThresholdDbfs = CLIP_THRESHOLD_DBFS,
): FrameMetrics {
  const length = samples.length;
  if (length === 0) {
    return {
      rms: 0,
      rmsDbfs: MIN_DBFS,
      peak: 0,
      peakDbfs: MIN_DBFS,
      crestFactorDb: 0,
      clippedSamples: 0,
      isFrameClipping: false,
    };
  }

  const clipThresholdLinear = dbfsToLinear(clipThresholdDbfs);
  let sumSq = 0;
  let peak = 0;
  let clippedSamples = 0;

  for (let i = 0; i < length; i++) {
    const raw = samples[i];
    const sample = Number.isFinite(raw) ? raw : 0;
    const abs = Math.abs(sample);
    sumSq += sample * sample;
    if (abs > peak) peak = abs;
    if (abs >= clipThresholdLinear) clippedSamples += 1;
  }

  const rms = Math.sqrt(sumSq / length);
  const rmsDbfs = linearToDbfs(rms, MIN_DBFS);
  const peakDbfs = linearToDbfs(peak, MIN_DBFS);
  const crestFactorDb = computeCrestFactorDb(peakDbfs, rmsDbfs);

  return {
    rms,
    rmsDbfs,
    peak,
    peakDbfs,
    crestFactorDb,
    clippedSamples,
    isFrameClipping: clippedSamples > 0 || peakDbfs >= clipThresholdDbfs,
  };
}

export function classifySignalHealth(
  rmsDbfs: number,
  peakDbfs: number,
  isClipping = false,
): SignalHealthId {
  if (isClipping || peakDbfs >= CLIP_THRESHOLD_DBFS) return 'clipping';
  if (!Number.isFinite(rmsDbfs) || rmsDbfs < NO_SIGNAL_THRESHOLD_DBFS) return 'no-signal';
  if (rmsDbfs > VOICE_MAX_DBFS) return 'hot';
  if (rmsDbfs >= VOICE_MIN_DBFS) return 'ideal-voice';
  return 'quiet';
}

export function estimateNoiseFloor(readings: readonly number[], percentile = 0.15): number {
  const valid = readings.filter((v) => Number.isFinite(v));
  if (valid.length === 0) return MIN_DBFS;
  const sorted = [...valid].sort((a, b) => a - b);
  const p = clamp(percentile, 0, 1);
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor(p * (sorted.length - 1))));
  return sorted[idx];
}

export function createEmptySessionStats(): SessionStats {
  return {
    samplesCount: 0,
    minDbfs: MIN_DBFS,
    maxDbfs: MIN_DBFS,
    sumPower: 0,
    avgDbfs: MIN_DBFS,
    peakHoldDbfs: MIN_DBFS,
    noiseFloorDbfs: MIN_DBFS,
    clipEvents: 0,
    clippedSamplesTotal: 0,
    recentRmsDbfs: [],
  };
}

export function updateSessionStats(
  prev: SessionStats,
  frame: FrameMetrics,
  maxWindow = HISTORY_CAPACITY,
): SessionStats {
  const count = prev.samplesCount + 1;
  const power = frame.rms * frame.rms;
  const sumPower = prev.sumPower + power;
  const avgRms = Math.sqrt(sumPower / count);
  const avgDbfs = linearToDbfs(avgRms, MIN_DBFS);

  const minDbfs = prev.samplesCount === 0 ? frame.rmsDbfs : Math.min(prev.minDbfs, frame.rmsDbfs);
  const maxDbfs = prev.samplesCount === 0 ? frame.rmsDbfs : Math.max(prev.maxDbfs, frame.rmsDbfs);
  const peakHoldDbfs =
    prev.samplesCount === 0 ? frame.peakDbfs : Math.max(prev.peakHoldDbfs, frame.peakDbfs);

  const cap = Math.max(1, Math.floor(maxWindow));
  const nextWindow = [...prev.recentRmsDbfs, frame.rmsDbfs];
  const recentRmsDbfs = nextWindow.length > cap ? nextWindow.slice(nextWindow.length - cap) : nextWindow;
  const noiseFloorDbfs = estimateNoiseFloor(recentRmsDbfs, 0.15);

  return {
    samplesCount: count,
    minDbfs,
    maxDbfs,
    sumPower,
    avgDbfs,
    peakHoldDbfs,
    noiseFloorDbfs,
    clipEvents: prev.clipEvents + (frame.isFrameClipping ? 1 : 0),
    clippedSamplesTotal: prev.clippedSamplesTotal + frame.clippedSamples,
    recentRmsDbfs,
  };
}

export function resetPeakHold(stats: SessionStats): SessionStats {
  return {
    ...stats,
    peakHoldDbfs: stats.recentRmsDbfs.length > 0 ? stats.recentRmsDbfs[stats.recentRmsDbfs.length - 1] : MIN_DBFS,
  };
}

export function appendHistoryEntry(
  history: readonly HistoryEntry[],
  entry: HistoryEntry,
  maxEntries = HISTORY_CAPACITY,
): HistoryEntry[] {
  const cap = Math.max(1, Math.floor(maxEntries));
  const next = [...history, entry];
  return next.length > cap ? next.slice(next.length - cap) : next;
}

export function generateDemoWaveform(
  scenario: DemoScenarioId,
  phaseSec: number,
  sampleCount = DEMO_WAVEFORM_SAMPLES,
): Float32Array {
  const count = Math.max(16, Math.floor(sampleCount));
  const out = new Float32Array(count);
  const t0 = Number.isFinite(phaseSec) ? phaseSec : 0;

  for (let i = 0; i < count; i++) {
    const u = i / count;
    const t = t0 + u * 0.04;

    if (scenario === 'quiet-room') {
      const hum = Math.sin(2 * Math.PI * 60 * t) * 0.0012;
      const air = Math.sin(2 * Math.PI * 410 * t + 0.7) * 0.0009;
      const hiss = Math.sin(2 * Math.PI * 1930 * t + 1.9) * 0.0005;
      const mod = 0.8 + 0.2 * Math.sin(2 * Math.PI * 0.45 * t0);
      out[i] = (hum + air + hiss) * mod;
      continue;
    }

    if (scenario === 'hot-clip') {
      const env = 0.72 + 0.36 * Math.pow(Math.max(0, Math.sin(2 * Math.PI * 1.15 * t0 + 0.3)), 0.7);
      const raw =
        Math.sin(2 * Math.PI * 195 * t) * 0.82 +
        Math.sin(2 * Math.PI * 390 * t + 0.4) * 0.38 +
        Math.sin(2 * Math.PI * 780 * t + 1.1) * 0.19;
      out[i] = clamp(raw * env, -1, 1);
      continue;
    }

    // voice-check: natural speech envelope centered around -15 to -11 dBFS RMS
    const syllable = 0.55 + 0.45 * Math.sin(2 * Math.PI * 2.2 * t0 + 0.5);
    const cadence = 0.78 + 0.22 * Math.cos(2 * Math.PI * 0.65 * t0);
    const env = 0.21 * syllable * cadence;
    const f1 = Math.sin(2 * Math.PI * 180 * t) * 0.62;
    const f2 = Math.sin(2 * Math.PI * 360 * t + 0.3) * 0.26;
    const f3 = Math.sin(2 * Math.PI * 720 * t + 1.2) * 0.14;
    const f4 = Math.sin(2 * Math.PI * 1440 * t + 2.1) * 0.06;
    out[i] = clamp((f1 + f2 + f3 + f4) * env, -0.88, 0.88);
  }

  return out;
}

export function generateDemoSpectrum(
  scenario: DemoScenarioId,
  phaseSec: number,
  bins = DEMO_SPECTRUM_BINS,
): number[] {
  const count = Math.max(8, Math.floor(bins));
  const t = Number.isFinite(phaseSec) ? phaseSec : 0;
  const out: number[] = [];

  for (let i = 0; i < count; i++) {
    const pos = i / (count - 1);
    const ripple = 0.88 + 0.12 * Math.sin(t * 4.2 + i * 0.7);

    if (scenario === 'quiet-room') {
      const humBump = Math.exp(-Math.pow((pos - 0.08) / 0.08, 2)) * 0.12;
      const floor = 0.04 + 0.03 * (1 - pos);
      out.push(clamp((floor + humBump) * ripple, 0.02, 0.22));
      continue;
    }

    if (scenario === 'hot-clip') {
      const body = Math.exp(-Math.pow((pos - 0.28) / 0.38, 2)) * 0.92;
      const fizz = 0.32 * (1 - 0.35 * pos);
      const pulse = 0.82 + 0.18 * Math.sin(t * 6.5 + i * 0.25);
      out.push(clamp((body + fizz) * pulse, 0.18, 1));
      continue;
    }

    // voice-check formant shape (fundamental + mid clarity)
    const f1 = Math.exp(-Math.pow((pos - 0.14) / 0.12, 2)) * 0.76;
    const f2 = Math.exp(-Math.pow((pos - 0.34) / 0.16, 2)) * 0.56;
    const f3 = Math.exp(-Math.pow((pos - 0.62) / 0.15, 2)) * 0.28;
    const syllable = 0.65 + 0.35 * Math.sin(2 * Math.PI * 2.2 * t + 0.5);
    out.push(clamp((0.05 + f1 + f2 + f3) * syllable * ripple, 0.03, 0.92));
  }

  return out;
}

export function evaluateDemoFrame(
  scenario: DemoScenarioId,
  phaseSec: number,
  sampleCount = DEMO_WAVEFORM_SAMPLES,
): DemoFrame {
  const waveformSamples = generateDemoWaveform(scenario, phaseSec, sampleCount);
  const metrics = analyzeTimeDomainBuffer(waveformSamples);
  const spectrumBins = generateDemoSpectrum(scenario, phaseSec, DEMO_SPECTRUM_BINS);
  return {
    rmsDbfs: metrics.rmsDbfs,
    peakDbfs: metrics.peakDbfs,
    crestFactorDb: metrics.crestFactorDb,
    clippedSamples: metrics.clippedSamples,
    isFrameClipping: metrics.isFrameClipping,
    spectrumBins,
    waveform: Array.from(waveformSamples),
  };
}

export function buildDiagnostics(input: DiagnosticInput): DiagnosticCheck[] {
  const { hasMicPermission, isDemoMode, sampleRateHz, channelCount, stats, latestRmsDbfs } = input;
  const hasSamples = stats.samplesCount > 0;

  const permissionStatus: DiagnosticStatus = hasMicPermission
    ? 'pass'
    : isDemoMode
      ? 'warn'
      : 'pending';

  const sampleRateStatus: DiagnosticStatus =
    sampleRateHz === null ? 'pending' : sampleRateHz >= 44100 ? 'pass' : 'warn';

  const channelStatus: DiagnosticStatus =
    channelCount === null ? 'pending' : channelCount >= 1 ? 'pass' : 'fail';

  const signalStatus: DiagnosticStatus = !hasSamples
    ? 'pending'
    : latestRmsDbfs >= NO_SIGNAL_THRESHOLD_DBFS
      ? 'pass'
      : 'warn';

  const noiseFloorStatus: DiagnosticStatus = !hasSamples
    ? 'pending'
    : stats.noiseFloorDbfs <= QUIET_FLOOR_MAX_DBFS
      ? 'pass'
      : stats.noiseFloorDbfs <= -30
        ? 'warn'
        : 'fail';

  const clippingStatus: DiagnosticStatus = !hasSamples
    ? 'pending'
    : stats.clipEvents === 0
      ? 'pass'
      : 'fail';

  return [
    { id: 'permission', status: permissionStatus },
    { id: 'sample-rate', status: sampleRateStatus },
    { id: 'channels', status: channelStatus },
    { id: 'signal', status: signalStatus },
    { id: 'noise-floor', status: noiseFloorStatus },
    { id: 'clipping', status: clippingStatus },
  ];
}

export function csvEscape(value: string | number | boolean): string {
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsvLog(
  history: readonly HistoryEntry[],
  calibrationOffsetDb: number,
): string {
  const header = [
    'index',
    'timestamp_ms',
    'rms_dbfs',
    'peak_dbfs',
    'estimated_spl_db',
    'calibration_offset_db',
    'signal_health',
    'clipped',
  ].join(',');

  const rows = history.map((entry) =>
    [
      csvEscape(entry.index),
      csvEscape(Math.round(entry.timestampMs)),
      csvEscape(entry.rmsDbfs.toFixed(2)),
      csvEscape(entry.peakDbfs.toFixed(2)),
      csvEscape(entry.splDb.toFixed(2)),
      csvEscape(calibrationOffsetDb.toFixed(1)),
      csvEscape(entry.health),
      csvEscape(entry.clipped ? 'yes' : 'no'),
    ].join(','),
  );

  return [header, ...rows].join('\n');
}

export function buildHistoryPolylinePoints(
  values: readonly number[],
  width: number,
  height: number,
  padding = 8,
  minDbfs = MIN_DBFS,
  maxDbfs = MAX_DBFS,
): string {
  if (values.length === 0) return '';
  const innerW = Math.max(1, width - padding * 2);
  const innerH = Math.max(1, height - padding * 2);

  if (values.length === 1) {
    const pct = dbfsToPercent(values[0], minDbfs, maxDbfs) / 100;
    const y = padding + (1 - pct) * innerH;
    return `${padding.toFixed(1)},${y.toFixed(1)} ${(padding + innerW).toFixed(1)},${y.toFixed(1)}`;
  }

  return values
    .map((val, idx) => {
      const x = padding + (idx / (values.length - 1)) * innerW;
      const pct = dbfsToPercent(val, minDbfs, maxDbfs) / 100;
      const y = padding + (1 - pct) * innerH;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

export function buildDiagnosticReportText(labels: ReportLabels, payload: ReportPayload): string {
  const fmt = (n: number) => `${n >= 0 ? '+' : ''}${n.toFixed(1)}`;
  const lines = [
    labels.title,
    `${labels.mode}: ${payload.modeLabel}`,
    `${labels.health}: ${payload.healthLabel}`,
    `${labels.rms}: ${fmt(payload.rmsDbfs)} dBFS`,
    `${labels.peakHold}: ${fmt(payload.peakHoldDbfs)} dBFS`,
    `${labels.min} / ${labels.max} / ${labels.avg}: ${fmt(payload.minDbfs)} / ${fmt(payload.maxDbfs)} / ${fmt(payload.avgDbfs)} dBFS`,
    `${labels.noiseFloor}: ${fmt(payload.noiseFloorDbfs)} dBFS`,
    `${labels.crestFactor}: ${payload.crestFactorDb.toFixed(1)} dB`,
    `${labels.clips}: ${payload.clipEvents}`,
    `${labels.estSpl}: ${payload.estimatedSplDb.toFixed(1)} dB SPL (${labels.calibration}: +${payload.calibrationOffsetDb.toFixed(1)} dB)`,
    `${labels.sampleRate}: ${payload.sampleRateHz !== null ? `${payload.sampleRateHz} Hz` : labels.notAvailable}`,
    `${labels.channels}: ${payload.channelCount !== null ? String(payload.channelCount) : labels.notAvailable}`,
    '',
    labels.note,
  ];
  return lines.join('\n');
}
