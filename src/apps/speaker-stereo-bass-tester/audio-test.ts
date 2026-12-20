export type ChannelMode = 'left' | 'right' | 'center' | 'pingpong';
export type ActiveChannel = 'left' | 'right' | 'center';
export type SignalType = 'chime' | 'pink';
export type PhaseMode = 'in_phase' | 'out_of_phase';
export type SweepDurationSec = 3 | 6 | 10;
export type BassZone = 'sub' | 'midbass' | 'upperbass';

export type AudioTestError =
  | 'invalid_frequency'
  | 'invalid_volume'
  | 'invalid_pan'
  | 'invalid_duration'
  | 'invalid_sample_rate'
  | 'invalid_signal'
  | 'invalid_phase';

export type StereoGains = {
  left: number;
  right: number;
};

export type AcousticsSummary = {
  hz: number;
  periodMs: number;
  wavelengthMeters: number;
  wavelengthFeet: number;
  halfWaveMeters: number;
  halfWaveFeet: number;
  zone: BassZone;
};

export type AcousticsResult =
  | { ok: true; data: AcousticsSummary }
  | { ok: false; error: 'invalid_frequency' };

export type SweepFrequencyResult =
  | { ok: true; hz: number }
  | { ok: false; error: 'invalid_frequency' | 'invalid_duration' };

export type WavExportOptions = {
  sampleRate?: number;
  volumePct?: number;
  phase?: PhaseMode;
  signal?: SignalType;
  segmentSec?: number;
  gapSec?: number;
};

export type WavExportResult =
  | {
      ok: true;
      bytes: Uint8Array;
      sampleCount: number;
      durationSec: number;
      byteLength: number;
    }
  | { ok: false; error: AudioTestError };

export const SPEED_OF_SOUND_M_S = 343;
export const METERS_TO_FEET = 3.28084;

export const MIN_VOLUME_PCT = 0;
export const MAX_VOLUME_PCT = 100;
export const DEFAULT_VOLUME_PCT = 25;
export const HIGH_VOLUME_WARNING_PCT = 60;

export const MIN_BASS_HZ = 20;
export const MAX_BASS_HZ = 250;
export const DEFAULT_BASS_HZ = 60;
export const BASS_PRESET_FREQS: readonly number[] = [20, 30, 40, 50, 60, 80, 100, 120];

export const SWEEP_START_HZ = 20;
export const SWEEP_END_HZ = 200;
export const SWEEP_DURATIONS_SEC: readonly SweepDurationSec[] = [3, 6, 10];
export const DEFAULT_SWEEP_DURATION_SEC: SweepDurationSec = 6;

export const PING_PONG_INTERVAL_SEC = 1.1;
export const DEFAULT_SAMPLE_RATE = 44100;
export const MIN_SAMPLE_RATE = 8000;
export const MAX_SAMPLE_RATE = 96000;
export const FADE_DURATION_SEC = 0.025;

export const CHIME_FREQ_LEFT_HZ = 440;
export const CHIME_FREQ_RIGHT_HZ = 523.25;
export const CHIME_FREQ_CENTER_HZ = 480;
export const WAV_BASS_FREQ_HZ = 60;
export const WAV_SEGMENT_SEC = 1.5;
export const WAV_GAP_SEC = 0.3;
export const MIN_WAV_SEGMENT_SEC = 0.2;
export const MAX_WAV_SEGMENT_SEC = 5;

export const CHANNEL_MODES: readonly ChannelMode[] = ['left', 'right', 'center', 'pingpong'];
export const SIGNAL_TYPES: readonly SignalType[] = ['chime', 'pink'];
export const PHASE_MODES: readonly PhaseMode[] = ['in_phase', 'out_of_phase'];

export function isSignalType(value: string): value is SignalType {
  return value === 'chime' || value === 'pink';
}

export function isPhaseMode(value: string): value is PhaseMode {
  return value === 'in_phase' || value === 'out_of_phase';
}

export function isValidFrequency(hz: number): boolean {
  return Number.isFinite(hz) && hz >= MIN_BASS_HZ && hz <= 20000;
}

export function clampVolumePct(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_VOLUME_PCT;
  return Math.max(MIN_VOLUME_PCT, Math.min(MAX_VOLUME_PCT, Math.round(value)));
}

export function clampBassHz(hz: number): number {
  if (!Number.isFinite(hz)) return DEFAULT_BASS_HZ;
  const clamped = Math.max(MIN_BASS_HZ, Math.min(MAX_BASS_HZ, hz));
  return Math.round(clamped * 10) / 10;
}

export function clampPan(pan: number): number {
  if (!Number.isFinite(pan)) return 0;
  return Math.max(-1, Math.min(1, pan));
}

export function computeBassZone(hz: number): BassZone {
  if (!Number.isFinite(hz) || hz < 60) return 'sub';
  if (hz < 120) return 'midbass';
  return 'upperbass';
}

/**
 * Equal-power stereo pan law with optional 180-degree right-channel phase inversion.
 * - pan = -1 => L: 1.0, R: 0.0
 * - pan =  0 => L: ~0.7071, R: ~0.7071 (or -0.7071 when out_of_phase)
 * - pan = +1 => L: 0.0, R: 1.0 (or -1.0 when out_of_phase)
 */
export function computeStereoPanGains(
  pan: number,
  phase: PhaseMode = 'in_phase',
): StereoGains {
  const clamped = clampPan(pan);
  const angle = ((clamped + 1) / 2) * (Math.PI / 2);
  const rawLeft = Math.cos(angle);
  const rawRight = Math.sin(angle);
  const left = Math.abs(rawLeft) < 1e-12 ? 0 : rawLeft;
  const rightMag = Math.abs(rawRight) < 1e-12 ? 0 : rawRight;
  const right = phase === 'out_of_phase' && rightMag > 0 ? -rightMag : rightMag;
  return { left, right };
}

export function getPingPongSide(
  elapsedSec: number,
  intervalSec: number = PING_PONG_INTERVAL_SEC,
): 'left' | 'right' {
  if (!Number.isFinite(elapsedSec) || elapsedSec < 0) return 'left';
  const safeInterval = Number.isFinite(intervalSec) && intervalSec > 0 ? intervalSec : PING_PONG_INTERVAL_SEC;
  const step = Math.floor(elapsedSec / safeInterval);
  return step % 2 === 0 ? 'left' : 'right';
}

export function channelModeToPan(
  mode: ChannelMode,
  pingPongSide: 'left' | 'right' = 'left',
): number {
  if (mode === 'left') return -1;
  if (mode === 'right') return 1;
  if (mode === 'pingpong') return pingPongSide === 'left' ? -1 : 1;
  return 0;
}

export function channelModeToActiveChannel(
  mode: ChannelMode,
  pingPongSide: 'left' | 'right' = 'left',
): ActiveChannel {
  if (mode === 'left') return 'left';
  if (mode === 'right') return 'right';
  if (mode === 'pingpong') return pingPongSide;
  return 'center';
}

export function getChimeFrequency(channel: ActiveChannel): number {
  if (channel === 'left') return CHIME_FREQ_LEFT_HZ;
  if (channel === 'right') return CHIME_FREQ_RIGHT_HZ;
  return CHIME_FREQ_CENTER_HZ;
}

export function computeLogSweepProgress(elapsedSec: number, durationSec: number): number {
  if (!Number.isFinite(elapsedSec) || !Number.isFinite(durationSec) || durationSec <= 0) {
    return 0;
  }
  return Math.max(0, Math.min(1, elapsedSec / durationSec));
}

/**
 * Computes instantaneous frequency along a smooth logarithmic sweep:
 * f(t) = startHz * (endHz / startHz)^(t / durationSec)
 */
export function computeLogSweepFrequency(
  elapsedSec: number,
  durationSec: number,
  startHz: number = SWEEP_START_HZ,
  endHz: number = SWEEP_END_HZ,
): SweepFrequencyResult {
  if (!Number.isFinite(durationSec) || durationSec <= 0) {
    return { ok: false, error: 'invalid_duration' };
  }
  if (!Number.isFinite(startHz) || !Number.isFinite(endHz) || startHz <= 0 || endHz <= 0) {
    return { ok: false, error: 'invalid_frequency' };
  }
  const progress = computeLogSweepProgress(elapsedSec, durationSec);
  const hz = startHz * Math.pow(endHz / startHz, progress);
  return { ok: true, hz };
}

/**
 * Computes acoustic period, wavelength (λ = 343 / f), and half-wavelength
 * standing-wave room dimension (λ / 2) in 20°C dry air.
 */
export function computeWavelength(hz: number): AcousticsResult {
  if (!isValidFrequency(hz)) {
    return { ok: false, error: 'invalid_frequency' };
  }
  const periodMs = 1000 / hz;
  const wavelengthMeters = SPEED_OF_SOUND_M_S / hz;
  const wavelengthFeet = wavelengthMeters * METERS_TO_FEET;
  const halfWaveMeters = wavelengthMeters / 2;
  const halfWaveFeet = wavelengthFeet / 2;
  return {
    ok: true,
    data: {
      hz,
      periodMs,
      wavelengthMeters,
      wavelengthFeet,
      halfWaveMeters,
      halfWaveFeet,
      zone: computeBassZone(hz),
    },
  };
}

export function buildBassReferenceTable(): readonly AcousticsSummary[] {
  const rows: AcousticsSummary[] = [];
  for (const hz of BASS_PRESET_FREQS) {
    const res = computeWavelength(hz);
    if (res.ok) {
      rows.push(res.data);
    }
  }
  return rows;
}

function createMulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates deterministic pink noise (-3 dB/octave) using Paul Kellet's
 * refined 7-state filter, normalized to keep peak amplitude <= 0.9.
 */
export function generatePinkNoiseBuffer(sampleCount: number, seed: number = 134): Float32Array {
  const count = Math.max(0, Math.floor(Number.isFinite(sampleCount) ? sampleCount : 0));
  const out = new Float32Array(count);
  if (count === 0) return out;

  const rand = createMulberry32(seed);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;
  let maxAbs = 0;

  for (let i = 0; i < count; i++) {
    const white = rand() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.96900 * b2 + white * 0.1538520;
    b3 = 0.86650 * b3 + white * 0.3104856;
    b4 = 0.55000 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.0168980;
    const sample = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
    b6 = white * 0.115926;
    out[i] = sample;
    const abs = Math.abs(sample);
    if (abs > maxAbs) maxAbs = abs;
  }

  if (maxAbs > 0) {
    const norm = 0.9 / maxAbs;
    for (let i = 0; i < count; i++) {
      out[i] = out[i] * norm;
    }
  }

  return out;
}

/**
 * Builds an SVG path string representing a sine wave for phase comparison.
 */
export function buildSineWavePath(
  width: number,
  height: number,
  amplitudeRatio: number,
  cycles: number = 2,
  phaseOffsetRad: number = 0,
  inverted: boolean = false,
  samples: number = 120,
): string {
  const safeWidth = Math.max(1, width);
  const safeHeight = Math.max(1, height);
  const midY = safeHeight / 2;
  const clampedAmp = Math.max(0, Math.min(1, Number.isFinite(amplitudeRatio) ? amplitudeRatio : 0));
  const maxAmpPx = Math.max(1, midY - 6);
  const sign = inverted ? -1 : 1;
  const parts: string[] = [];
  const stepCount = Math.max(8, Math.floor(samples));

  for (let i = 0; i <= stepCount; i++) {
    const t = i / stepCount;
    const x = Math.round(t * safeWidth * 100) / 100;
    const angle = 2 * Math.PI * cycles * t + phaseOffsetRad;
    const val = Math.sin(angle) * sign * clampedAmp;
    const y = Math.round((midY - val * maxAmpPx) * 100) / 100;
    parts.push(`${i === 0 ? 'M' : 'L'}${x},${y}`);
  }

  return parts.join(' ');
}

function writeAscii(view: DataView, offset: number, text: string): void {
  for (let i = 0; i < text.length; i++) {
    view.setUint8(offset + i, text.charCodeAt(i));
  }
}

export function computeStereoWavByteLength(
  sampleRate: number = DEFAULT_SAMPLE_RATE,
  segmentSec: number = WAV_SEGMENT_SEC,
  gapSec: number = WAV_GAP_SEC,
): number {
  const segSamples = Math.round(segmentSec * sampleRate);
  const gapSamples = Math.round(gapSec * sampleRate);
  const totalFrames = segSamples * 4 + gapSamples * 3;
  return 44 + totalFrames * 2 * 2;
}

export function formatDiagnosticWavFilename(signal: SignalType, phase: PhaseMode): string {
  const phaseTag = phase === 'out_of_phase' ? 'out-of-phase' : 'in-phase';
  return `speaker-test-stereo-${signal}-${phaseTag}.wav`;
}

/**
 * Generates an uncompressed 16-bit stereo (2-channel interleaved) PCM RIFF/WAVE file
 * containing 4 diagnostic segments separated by silence:
 * 1. Left channel only
 * 2. Right channel only
 * 3. Center (dual mono, honoring phase polarity)
 * 4. 60 Hz bass reference check (honoring phase polarity)
 */
export function buildStereoDiagnosticWav(options: WavExportOptions = {}): WavExportResult {
  const sampleRate = options.sampleRate ?? DEFAULT_SAMPLE_RATE;
  const volumePct = options.volumePct ?? DEFAULT_VOLUME_PCT;
  const phase = options.phase ?? 'in_phase';
  const signal = options.signal ?? 'chime';
  const segmentSec = options.segmentSec ?? WAV_SEGMENT_SEC;
  const gapSec = options.gapSec ?? WAV_GAP_SEC;

  if (!Number.isInteger(sampleRate) || sampleRate < MIN_SAMPLE_RATE || sampleRate > MAX_SAMPLE_RATE) {
    return { ok: false, error: 'invalid_sample_rate' };
  }
  if (!Number.isFinite(volumePct) || volumePct < MIN_VOLUME_PCT || volumePct > MAX_VOLUME_PCT) {
    return { ok: false, error: 'invalid_volume' };
  }
  if (!isPhaseMode(phase)) {
    return { ok: false, error: 'invalid_phase' };
  }
  if (!isSignalType(signal)) {
    return { ok: false, error: 'invalid_signal' };
  }
  if (
    !Number.isFinite(segmentSec) ||
    segmentSec < MIN_WAV_SEGMENT_SEC ||
    segmentSec > MAX_WAV_SEGMENT_SEC ||
    !Number.isFinite(gapSec) ||
    gapSec < 0 ||
    gapSec > 2
  ) {
    return { ok: false, error: 'invalid_duration' };
  }

  const numChannels = 2;
  const bitsPerSample = 16;
  const bytesPerSample = bitsPerSample / 8;
  const segFrames = Math.round(segmentSec * sampleRate);
  const gapFrames = Math.round(gapSec * sampleRate);
  const totalFrames = segFrames * 4 + gapFrames * 3;
  const dataByteLength = totalFrames * numChannels * bytesPerSample;
  const byteLength = 44 + dataByteLength;

  const buffer = new ArrayBuffer(byteLength);
  const view = new DataView(buffer);

  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataByteLength, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * bytesPerSample, true);
  view.setUint16(32, numChannels * bytesPerSample, true);
  view.setUint16(34, bitsPerSample, true);
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataByteLength, true);

  const amplitude = Math.max(0, Math.min(1, volumePct / 100));
  const fadeSamples = Math.min(Math.floor(segFrames / 2), Math.round(FADE_DURATION_SEC * sampleRate));
  const pinkNoise = signal === 'pink' ? generatePinkNoiseBuffer(segFrames, 1340) : null;

  const toInt16 = (sample: number): number => {
    const clamped = Math.max(-1, Math.min(1, sample));
    return Math.max(-32768, Math.min(32767, Math.round(clamped < 0 ? clamped * 32768 : clamped * 32767)));
  };

  const segments: readonly { pan: number; freq: number; forceSine: boolean; applyPhase: boolean }[] = [
    { pan: -1, freq: CHIME_FREQ_LEFT_HZ, forceSine: false, applyPhase: false },
    { pan: 1, freq: CHIME_FREQ_RIGHT_HZ, forceSine: false, applyPhase: false },
    { pan: 0, freq: CHIME_FREQ_CENTER_HZ, forceSine: false, applyPhase: true },
    { pan: 0, freq: WAV_BASS_FREQ_HZ, forceSine: true, applyPhase: true },
  ];

  let frameOffset = 0;

  for (let s = 0; s < segments.length; s++) {
    const seg = segments[s];
    const gains = computeStereoPanGains(seg.pan, seg.applyPhase ? phase : 'in_phase');
    // For center stereo test in dual-mono, match clean peak headroom with equal-power pan law
    for (let i = 0; i < segFrames; i++) {
      let env = 1;
      if (fadeSamples > 0) {
        if (i < fadeSamples) {
          env = i / fadeSamples;
        } else if (i >= segFrames - fadeSamples) {
          env = (segFrames - 1 - i) / fadeSamples;
        }
      }

      const base =
        !seg.forceSine && pinkNoise !== null
          ? pinkNoise[i]
          : Math.sin((2 * Math.PI * i * seg.freq) / sampleRate);

      const leftVal = base * amplitude * env * gains.left;
      const rightVal = base * amplitude * env * gains.right;
      const bytePos = 44 + (frameOffset + i) * 4;
      view.setInt16(bytePos, toInt16(leftVal), true);
      view.setInt16(bytePos + 2, toInt16(rightVal), true);
    }

    frameOffset += segFrames;
    if (s < segments.length - 1) {
      frameOffset += gapFrames;
    }
  }

  return {
    ok: true,
    bytes: new Uint8Array(buffer),
    sampleCount: totalFrames,
    durationSec: totalFrames / sampleRate,
    byteLength,
  };
}
