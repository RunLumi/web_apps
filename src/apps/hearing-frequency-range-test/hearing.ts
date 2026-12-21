export const MIN_FREQ_HZ = 20;
export const MAX_FREQ_HZ = 20000;
export const DEFAULT_VOLUME_PCT = 20;
export const MIN_VOLUME_PCT = 1;
export const MAX_SAFE_VOLUME_PCT = 50;
export const DEFAULT_SWEEP_DURATION_SEC = 30;
export const MIN_SWEEP_DURATION_SEC = 10;
export const MAX_SWEEP_DURATION_SEC = 90;
export const MOSQUITO_FREQ_HZ = 17400;
export const SPEECH_MIN_HZ = 300;
export const SPEECH_MAX_HZ = 3400;
export const MUSIC_MIN_HZ = 80;
export const MUSIC_MAX_HZ = 8000;

export const LOG_MIN_FREQ = Math.log10(MIN_FREQ_HZ);
export const LOG_MAX_FREQ = Math.log10(MAX_FREQ_HZ);
export const LOG_SPAN = LOG_MAX_FREQ - LOG_MIN_FREQ; // exactly 3 (log10(1000))

export type ChannelMode = 'both' | 'left' | 'right';
export type SweepDirection = 'up' | 'down';
export type TestMode = 'sweep' | 'manual';
export type BoundType = 'low' | 'high';
export type BandStatus = 'untested' | 'heard' | 'not-heard';
export type AgeBandId = 'under20' | '20s' | '30s' | '40s' | '50s' | '60plus';
export type VolumeSafetyLevel = 'safe' | 'moderate' | 'caution';
export type ComparisonStatus = 'above' | 'within' | 'below' | 'unknown';
export type ValidationErrorCode = 'invalid_volume' | 'invalid_duration' | 'invalid_frequency';

export type EarThreshold = {
  lowHz: number | null;
  highHz: number | null;
};

export type ResultsByChannel = Record<ChannelMode, EarThreshold>;

export type ManualChannelMap = Record<number, BandStatus>;
export type ManualBandMap = Record<ChannelMode, ManualChannelMap>;

export type AgeBenchmark = {
  id: AgeBandId;
  bandLabel: string;
  minAge: number;
  maxAge: number | null;
  rangeLowHz: number;
  typicalHighHz: number;
  rangeHighHz: number;
};

export type SpectrumZone = {
  id: 'subBass' | 'bass' | 'midrange' | 'presence' | 'brilliance' | 'ultra';
  fromHz: number;
  toHz: number;
  fill: string;
};

export type SpectrumAxisTick = {
  freqHz: number;
  label: string;
  major: boolean;
};

export const CHANNELS: readonly ChannelMode[] = ['both', 'left', 'right'];

export const MANUAL_FREQUENCIES_HZ: readonly number[] = [
  20, 60, 125, 250, 500, 1000, 2000, 4000, 8000, 10000, 12000, 14000, 15000, 16000, 17000, 18000,
  19000, 20000,
];

/**
 * Educational upper-frequency population reference bands aligned with typical
 * age-related high-frequency decline trends (ISO 7029-style educational guide,
 * NOT a diagnostic medical standard or audiogram threshold).
 */
export const AGE_BENCHMARKS: readonly AgeBenchmark[] = [
  {
    id: 'under20',
    bandLabel: '<20',
    minAge: 0,
    maxAge: 19,
    rangeLowHz: 17000,
    typicalHighHz: 18500,
    rangeHighHz: 20000,
  },
  {
    id: '20s',
    bandLabel: '20–29',
    minAge: 20,
    maxAge: 29,
    rangeLowHz: 15500,
    typicalHighHz: 17000,
    rangeHighHz: 18500,
  },
  {
    id: '30s',
    bandLabel: '30–39',
    minAge: 30,
    maxAge: 39,
    rangeLowHz: 14000,
    typicalHighHz: 15500,
    rangeHighHz: 17000,
  },
  {
    id: '40s',
    bandLabel: '40–49',
    minAge: 40,
    maxAge: 49,
    rangeLowHz: 12000,
    typicalHighHz: 14000,
    rangeHighHz: 15500,
  },
  {
    id: '50s',
    bandLabel: '50–59',
    minAge: 50,
    maxAge: 59,
    rangeLowHz: 10000,
    typicalHighHz: 12000,
    rangeHighHz: 14000,
  },
  {
    id: '60plus',
    bandLabel: '60+',
    minAge: 60,
    maxAge: null,
    rangeLowHz: 8000,
    typicalHighHz: 10000,
    rangeHighHz: 12000,
  },
];

export const SPECTRUM_ZONES: readonly SpectrumZone[] = [
  { id: 'subBass', fromHz: 20, toHz: 60, fill: 'rgba(99, 102, 241, 0.16)' },
  { id: 'bass', fromHz: 60, toHz: 250, fill: 'rgba(59, 130, 246, 0.16)' },
  { id: 'midrange', fromHz: 250, toHz: 4000, fill: 'rgba(16, 185, 129, 0.14)' },
  { id: 'presence', fromHz: 4000, toHz: 10000, fill: 'rgba(245, 158, 11, 0.16)' },
  { id: 'brilliance', fromHz: 10000, toHz: 16000, fill: 'rgba(249, 115, 22, 0.16)' },
  { id: 'ultra', fromHz: 16000, toHz: 20000, fill: 'rgba(239, 68, 68, 0.18)' },
];

export const SPECTRUM_AXIS_TICKS: readonly SpectrumAxisTick[] = [
  { freqHz: 20, label: '20', major: true },
  { freqHz: 50, label: '50', major: false },
  { freqHz: 100, label: '100', major: true },
  { freqHz: 200, label: '200', major: false },
  { freqHz: 500, label: '500', major: true },
  { freqHz: 1000, label: '1k', major: true },
  { freqHz: 2000, label: '2k', major: true },
  { freqHz: 4000, label: '4k', major: true },
  { freqHz: 8000, label: '8k', major: true },
  { freqHz: 10000, label: '10k', major: true },
  { freqHz: 15000, label: '15k', major: false },
  { freqHz: 20000, label: '20k', major: true },
];

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function clampFrequency(freqHz: number): number {
  return clamp(freqHz, MIN_FREQ_HZ, MAX_FREQ_HZ);
}

export function clampVolumePct(volumePct: number): number {
  return Math.round(clamp(volumePct, MIN_VOLUME_PCT, MAX_SAFE_VOLUME_PCT));
}

export function clampSweepDuration(seconds: number): number {
  return Math.round(clamp(seconds, MIN_SWEEP_DURATION_SEC, MAX_SWEEP_DURATION_SEC));
}

export function isValidFrequency(freqHz: number): boolean {
  return Number.isFinite(freqHz) && freqHz >= MIN_FREQ_HZ && freqHz <= MAX_FREQ_HZ;
}

export function validateSettings(params: {
  volumePct: number;
  sweepDurationSec: number;
  customFreqHz?: number;
}): { ok: true } | { ok: false; code: ValidationErrorCode } {
  if (
    !Number.isFinite(params.volumePct) ||
    params.volumePct < MIN_VOLUME_PCT ||
    params.volumePct > MAX_SAFE_VOLUME_PCT
  ) {
    return { ok: false, code: 'invalid_volume' };
  }
  if (
    !Number.isFinite(params.sweepDurationSec) ||
    params.sweepDurationSec < MIN_SWEEP_DURATION_SEC ||
    params.sweepDurationSec > MAX_SWEEP_DURATION_SEC
  ) {
    return { ok: false, code: 'invalid_duration' };
  }
  if (params.customFreqHz !== undefined && !isValidFrequency(params.customFreqHz)) {
    return { ok: false, code: 'invalid_frequency' };
  }
  return { ok: true };
}

/**
 * Converts a 1–50% UI volume setting to a gentle Web Audio gain value.
 * Caps maximum linear gain at 0.25 to reduce risk of startling headphone bursts.
 */
export function volumePctToSafeGain(volumePct: number): number {
  const safePct = clamp(volumePct, 0, MAX_SAFE_VOLUME_PCT);
  if (safePct === 0) return 0;
  const normalized = safePct / MAX_SAFE_VOLUME_PCT;
  return Number((Math.pow(normalized, 1.5) * 0.25).toFixed(5));
}

export function getVolumeSafetyLevel(volumePct: number): VolumeSafetyLevel {
  if (volumePct <= 25) return 'safe';
  if (volumePct <= 35) return 'moderate';
  return 'caution';
}

export function getChannelPan(channel: ChannelMode): number {
  if (channel === 'left') return -1;
  if (channel === 'right') return 1;
  return 0;
}

export function freqToLogRatio(freqHz: number): number {
  const clamped = clampFrequency(freqHz);
  return clamp((Math.log10(clamped) - LOG_MIN_FREQ) / LOG_SPAN, 0, 1);
}

export function logRatioToFreq(ratio: number): number {
  const clamped = clamp(ratio, 0, 1);
  return MIN_FREQ_HZ * Math.pow(10, clamped * LOG_SPAN);
}

export function roundDisplayFreq(freqHz: number): number {
  const clamped = clampFrequency(freqHz);
  if (clamped < 100) return Math.round(clamped * 10) / 10;
  if (clamped < 1000) return Math.round(clamped);
  return Math.round(clamped / 10) * 10;
}

export function sweepProgressToFreq(progress: number, direction: SweepDirection): number {
  const p = clamp(progress, 0, 1);
  const ratio = direction === 'up' ? p : 1 - p;
  return logRatioToFreq(ratio);
}

export function freqToSweepProgress(freqHz: number, direction: SweepDirection): number {
  const ratio = freqToLogRatio(freqHz);
  return direction === 'up' ? ratio : 1 - ratio;
}

export function formatShortFreq(freqHz: number): string {
  const clamped = clampFrequency(freqHz);
  if (clamped >= 1000) {
    const khz = clamped / 1000;
    return Number.isInteger(khz) ? `${khz}k` : `${khz.toFixed(1).replace(/\.0$/, '')}k`;
  }
  return String(Math.round(clamped));
}

export function formatFreqWithUnit(freqHz: number): string {
  const clamped = clampFrequency(freqHz);
  if (clamped >= 1000) {
    const khz = clamped / 1000;
    const formatted = Number.isInteger(khz)
      ? khz.toString()
      : khz.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
    return `${formatted} kHz`;
  }
  if (clamped < 100 && !Number.isInteger(clamped)) {
    return `${clamped.toFixed(1)} Hz`;
  }
  return `${Math.round(clamped)} Hz`;
}

export function octaveSpan(lowHz: number, highHz: number): number {
  if (!isValidFrequency(lowHz) || !isValidFrequency(highHz) || highHz < lowHz) return 0;
  return Math.log2(highHz / lowHz);
}

export function frequencyRatio(lowHz: number, highHz: number): number {
  if (!isValidFrequency(lowHz) || !isValidFrequency(highHz) || highHz < lowHz) return 0;
  return highHz / lowHz;
}

export function getAgeBenchmarkById(id: AgeBandId): AgeBenchmark {
  const found = AGE_BENCHMARKS.find((item) => item.id === id);
  return found ?? AGE_BENCHMARKS[1];
}

export function estimateAgeBand(highHz: number | null): AgeBenchmark | null {
  if (highHz === null || !isValidFrequency(highHz)) return null;
  let best = AGE_BENCHMARKS[0];
  let bestDiff = Math.abs(highHz - best.typicalHighHz);
  for (const band of AGE_BENCHMARKS) {
    const diff = Math.abs(highHz - band.typicalHighHz);
    if (diff < bestDiff) {
      best = band;
      bestDiff = diff;
    }
  }
  return best;
}

export function compareToAgeBenchmark(
  highHz: number | null,
  ageBandId: AgeBandId,
): { benchmark: AgeBenchmark; deltaHz: number; status: ComparisonStatus } {
  const benchmark = getAgeBenchmarkById(ageBandId);
  if (highHz === null || !isValidFrequency(highHz)) {
    return { benchmark, deltaHz: 0, status: 'unknown' };
  }
  const deltaHz = Math.round(highHz - benchmark.typicalHighHz);
  if (highHz > benchmark.rangeHighHz) {
    return { benchmark, deltaHz, status: 'above' };
  }
  if (highHz < benchmark.rangeLowHz) {
    return { benchmark, deltaHz, status: 'below' };
  }
  return { benchmark, deltaHz, status: 'within' };
}

export function createInitialThresholds(): ResultsByChannel {
  return {
    both: { lowHz: null, highHz: null },
    left: { lowHz: null, highHz: null },
    right: { lowHz: null, highHz: null },
  };
}

export function createInitialManualMap(): ManualBandMap {
  const empty = (): ManualChannelMap => {
    const map: ManualChannelMap = {};
    for (const freq of MANUAL_FREQUENCIES_HZ) {
      map[freq] = 'untested';
    }
    return map;
  };
  return {
    both: empty(),
    left: empty(),
    right: empty(),
  };
}

export function applyThresholdMark(
  prev: ResultsByChannel,
  channel: ChannelMode,
  freqHz: number,
  boundType: BoundType,
): ResultsByChannel {
  const rounded = roundDisplayFreq(freqHz);
  const current = prev[channel];
  let nextLow = current.lowHz;
  let nextHigh = current.highHz;

  if (boundType === 'low') {
    nextLow = rounded;
    if (nextHigh !== null && rounded > nextHigh) {
      nextHigh = rounded;
    }
  } else {
    nextHigh = rounded;
    if (nextLow !== null && rounded < nextLow) {
      nextLow = rounded;
    }
  }

  return {
    ...prev,
    [channel]: { lowHz: nextLow, highHz: nextHigh },
  };
}

export function applyManualBandStatus(
  prev: ManualBandMap,
  channel: ChannelMode,
  freqHz: number,
  status: BandStatus,
): ManualBandMap {
  return {
    ...prev,
    [channel]: {
      ...prev[channel],
      [freqHz]: status,
    },
  };
}

export function deriveBoundsFromManual(channelMap: ManualChannelMap): EarThreshold {
  const heard: number[] = [];
  for (const freq of MANUAL_FREQUENCIES_HZ) {
    if (channelMap[freq] === 'heard') {
      heard.push(freq);
    }
  }
  if (heard.length === 0) {
    return { lowHz: null, highHz: null };
  }
  return {
    lowHz: heard[0],
    highHz: heard[heard.length - 1],
  };
}

export function getEffectiveThresholds(
  thresholds: ResultsByChannel,
  manualMap: ManualBandMap,
): ResultsByChannel {
  const out = createInitialThresholds();
  for (const channel of CHANNELS) {
    const manualBounds = deriveBoundsFromManual(manualMap[channel]);
    const sweepBounds = thresholds[channel];
    out[channel] = {
      lowHz:
        sweepBounds.lowHz !== null && manualBounds.lowHz !== null
          ? Math.min(sweepBounds.lowHz, manualBounds.lowHz)
          : (sweepBounds.lowHz ?? manualBounds.lowHz),
      highHz:
        sweepBounds.highHz !== null && manualBounds.highHz !== null
          ? Math.max(sweepBounds.highHz, manualBounds.highHz)
          : (sweepBounds.highHz ?? manualBounds.highHz),
    };
  }
  return out;
}

export function getBestUpperLimit(effective: ResultsByChannel): number | null {
  const candidates: number[] = [];
  for (const channel of CHANNELS) {
    const high = effective[channel].highHz;
    if (high !== null) candidates.push(high);
  }
  if (candidates.length === 0) return null;
  return Math.max(...candidates);
}

export function getBestLowerLimit(effective: ResultsByChannel): number | null {
  const candidates: number[] = [];
  for (const channel of CHANNELS) {
    const low = effective[channel].lowHz;
    if (low !== null) candidates.push(low);
  }
  if (candidates.length === 0) return null;
  return Math.min(...candidates);
}

export function getEarAsymmetryHz(effective: ResultsByChannel): number | null {
  const left = effective.left.highHz;
  const right = effective.right.highHz;
  if (left === null || right === null) return null;
  return Math.round(left - right);
}

export function countManualBands(channelMap: ManualChannelMap): {
  heard: number;
  notHeard: number;
  untested: number;
  total: number;
} {
  let heard = 0;
  let notHeard = 0;
  let untested = 0;
  for (const freq of MANUAL_FREQUENCIES_HZ) {
    const status = channelMap[freq] ?? 'untested';
    if (status === 'heard') heard += 1;
    else if (status === 'not-heard') notHeard += 1;
    else untested += 1;
  }
  return { heard, notHeard, untested, total: MANUAL_FREQUENCIES_HZ.length };
}

function csvCell(value: string | number | null): string {
  if (value === null) return '';
  let s = String(value);
  // Neutralize spreadsheet formula injection for untrusted strings
  if (/^[=+\-@\t\r]/.test(s) && typeof value === 'string') {
    s = "'" + s;
  }
  if (/[",\n\r]/.test(s)) {
    return `"${s.replaceAll('"', '""')}"`;
  }
  return s;
}

export function buildCsvReport(params: {
  thresholds: ResultsByChannel;
  manualMap: ManualBandMap;
  selectedAgeBand: AgeBandId;
  volumePct: number;
}): string {
  const effective = getEffectiveThresholds(params.thresholds, params.manualMap);
  const benchmark = getAgeBenchmarkById(params.selectedAgeBand);
  const lines: string[] = [
    [
      'record_type',
      'channel',
      'frequency_hz',
      'low_hz',
      'high_hz',
      'octave_span',
      'status',
      'age_band',
      'age_typical_high_hz',
      'volume_pct',
    ].join(','),
  ];

  for (const channel of CHANNELS) {
    const bounds = effective[channel];
    const span =
      bounds.lowHz !== null && bounds.highHz !== null
        ? octaveSpan(bounds.lowHz, bounds.highHz).toFixed(2)
        : '';
    const comparison = compareToAgeBenchmark(bounds.highHz, params.selectedAgeBand);
    lines.push(
      [
        'threshold',
        channel,
        '',
        bounds.lowHz,
        bounds.highHz,
        span,
        comparison.status,
        benchmark.bandLabel,
        benchmark.typicalHighHz,
        params.volumePct,
      ]
        .map(csvCell)
        .join(','),
    );
  }

  for (const channel of CHANNELS) {
    for (const freq of MANUAL_FREQUENCIES_HZ) {
      const status = params.manualMap[channel][freq] ?? 'untested';
      lines.push(
        [
          'band_check',
          channel,
          freq,
          '',
          '',
          '',
          status,
          benchmark.bandLabel,
          benchmark.typicalHighHz,
          params.volumePct,
        ]
          .map(csvCell)
          .join(','),
      );
    }
  }

  return lines.join('\n');
}

export type SummaryLabels = {
  title: string;
  disclaimer: string;
  volumeLabel: string;
  ageBandLabel: string;
  typicalLabel: string;
  channelLabels: Record<ChannelMode, string>;
  notRecorded: string;
  octavesUnit: string;
  asymmetryLabel: string;
  estimatedBandLabel: string;
  statusLabels: Record<ComparisonStatus, string>;
};

export function buildSummaryReport(params: {
  thresholds: ResultsByChannel;
  manualMap: ManualBandMap;
  selectedAgeBand: AgeBandId;
  volumePct: number;
  labels: SummaryLabels;
}): string {
  const { labels } = params;
  const effective = getEffectiveThresholds(params.thresholds, params.manualMap);
  const benchmark = getAgeBenchmarkById(params.selectedAgeBand);
  const bestHigh = getBestUpperLimit(effective);
  const estimated = estimateAgeBand(bestHigh);
  const asymmetry = getEarAsymmetryHz(effective);

  const lines: string[] = [
    labels.title,
    labels.disclaimer,
    '',
    `${labels.volumeLabel}: ${params.volumePct}%`,
    `${labels.ageBandLabel}: ${benchmark.bandLabel} (${labels.typicalLabel}: ${formatFreqWithUnit(benchmark.typicalHighHz)})`,
    '',
  ];

  for (const channel of CHANNELS) {
    const bounds = effective[channel];
    const chName = labels.channelLabels[channel];
    if (bounds.lowHz === null && bounds.highHz === null) {
      lines.push(`${chName}: ${labels.notRecorded}`);
      continue;
    }
    const lowStr = bounds.lowHz !== null ? formatFreqWithUnit(bounds.lowHz) : '—';
    const highStr = bounds.highHz !== null ? formatFreqWithUnit(bounds.highHz) : '—';
    const spanStr =
      bounds.lowHz !== null && bounds.highHz !== null
        ? ` (${octaveSpan(bounds.lowHz, bounds.highHz).toFixed(2)} ${labels.octavesUnit})`
        : '';
    const cmp = compareToAgeBenchmark(bounds.highHz, params.selectedAgeBand);
    const cmpStr = cmp.status !== 'unknown' ? ` [${labels.statusLabels[cmp.status]}]` : '';
    lines.push(`${chName}: ${lowStr} – ${highStr}${spanStr}${cmpStr}`);
  }

  if (estimated !== null) {
    lines.push('');
    lines.push(`${labels.estimatedBandLabel}: ${estimated.bandLabel}`);
  }

  if (asymmetry !== null) {
    const sign = asymmetry > 0 ? '+' : '';
    lines.push(`${labels.asymmetryLabel}: ${sign}${asymmetry} Hz (L − R)`);
  }

  return lines.join('\n');
}
