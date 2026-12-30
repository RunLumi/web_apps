import { formatNumber, formatPercent } from '../../lib/i18n/format.ts';
import type { LocaleId } from '../../lib/i18n/locales.ts';

export type Waveform = 'sine' | 'square' | 'sawtooth' | 'triangle';

export type PresetId =
  | 'sub'
  | 'c4_sci'
  | 'hz432'
  | 'a4'
  | 'hz528'
  | 'test'
  | 'hz4000'
  | 'hz8000';

export type FrequencyValidationError = 'empty' | 'not_a_number' | 'out_of_range';

export type ToneError =
  | FrequencyValidationError
  | 'invalid_waveform'
  | 'invalid_duration'
  | 'invalid_volume'
  | 'invalid_pan'
  | 'invalid_sample_rate';

export type FrequencyValidationResult =
  | { ok: true; hz: number }
  | { ok: false; error: FrequencyValidationError };

export type NoteInfo = {
  note: string;
  octave: number;
  name: string;
  midi: number;
  targetHz: number;
  cents: number;
};

export type AcousticsInfo = {
  hz: number;
  periodMs: number;
  wavelengthMeters: number;
  wavelengthFeet: number;
  note: NoteInfo;
};

export type AcousticsResult =
  | { ok: true; data: AcousticsInfo }
  | { ok: false; error: 'not_a_number' | 'out_of_range' };

export type WaveformPoint = {
  x: number;
  y: number;
};

export type WavBuildResult =
  | { ok: true; bytes: Uint8Array; sampleCount: number; byteLength: number }
  | { ok: false; error: ToneError };

export type FrequencyPreset = {
  id: PresetId;
  hz: number;
};

export const MIN_FREQUENCY = 20;
export const MAX_FREQUENCY = 20000;
export const DEFAULT_FREQUENCY = 440;
export const DEFAULT_WAVEFORM: Waveform = 'sine';
export const DEFAULT_VOLUME_PCT = 25;
export const MIN_VOLUME_PCT = 0;
export const MAX_VOLUME_PCT = 100;
export const MIN_PAN = -1;
export const MAX_PAN = 1;
export const DEFAULT_PAN = 0;
export const DEFAULT_WAV_DURATION_SEC = 3;
export const MIN_WAV_DURATION_SEC = 1;
export const MAX_WAV_DURATION_SEC = 10;
export const DEFAULT_SAMPLE_RATE = 44100;
export const FADE_DURATION_SEC = 0.02;
export const SPEED_OF_SOUND_M_S = 343;
export const METERS_TO_FEET = 3.28084;
export const A4_FREQUENCY = 440;
export const A4_MIDI = 69;
/** Readout format: keeps the two decimals that the generator plays, also below 100 Hz. */
export const HZ_FORMAT: Intl.NumberFormatOptions = { maximumFractionDigits: 2 };

export const WAVEFORMS: readonly Waveform[] = ['sine', 'square', 'sawtooth', 'triangle'];

export const FREQUENCY_PRESETS: readonly FrequencyPreset[] = [
  { id: 'sub', hz: 100 },
  { id: 'c4_sci', hz: 256 },
  { id: 'hz432', hz: 432 },
  { id: 'a4', hz: 440 },
  { id: 'hz528', hz: 528 },
  { id: 'test', hz: 1000 },
  { id: 'hz4000', hz: 4000 },
  { id: 'hz8000', hz: 8000 },
];

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;
const LOG_MIN_FREQ = Math.log(MIN_FREQUENCY);
const LOG_MAX_FREQ = Math.log(MAX_FREQUENCY);

export function isWaveform(value: string): value is Waveform {
  return (WAVEFORMS as readonly string[]).includes(value);
}

export function validateFrequency(hz: number): FrequencyValidationResult {
  if (!Number.isFinite(hz)) {
    return { ok: false, error: 'not_a_number' };
  }
  if (hz < MIN_FREQUENCY || hz > MAX_FREQUENCY) {
    return { ok: false, error: 'out_of_range' };
  }
  return { ok: true, hz };
}

/**
 * `decimalMark` is the locale's decimal mark. With ',', a dot groups thousands (20.000 is 20000 Hz)
 * and a comma is always the decimal mark.
 */
export function parseFrequencyInput(
  raw: string,
  decimalMark: '.' | ',' = '.',
): FrequencyValidationResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: 'empty' };
  }
  // CJK input methods can type full-width digits and separators (U+FF01 to U+FF5E), and the
  // ideographic full stop (U+3002) for a decimal point.
  const cleaned = trimmed
    .replace(/[\uff01-\uff5e]/g, (char) => String.fromCharCode(char.charCodeAt(0) - 0xfee0))
    .replace(/\u3002/g, '.')
    .replace(/\s+/g, '');
  let normalized: string;
  if (decimalMark === ',' && /^[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/.test(cleaned)) {
    normalized = cleaned.replace(/\./g, '').replace(',', '.');
  } else if (decimalMark === '.' && /^\d{1,3}(,\d{3})+(\.\d+)?$/.test(cleaned)) {
    normalized = cleaned.replace(/,/g, '');
  } else {
    normalized = cleaned.replace(',', '.');
  }

  if (!/^[+-]?(\d+(\.\d+)?|\.\d+)$/.test(normalized)) {
    return { ok: false, error: 'not_a_number' };
  }

  return validateFrequency(Number(normalized));
}

export function scaleFrequency(hz: number, factor: 0.5 | 2): FrequencyValidationResult {
  const valid = validateFrequency(hz);
  if (!valid.ok) {
    return valid;
  }
  const scaled = Math.round(hz * factor * 100) / 100;
  return validateFrequency(scaled);
}

export function clampPan(pan: number): number {
  if (!Number.isFinite(pan)) return DEFAULT_PAN;
  return Math.max(MIN_PAN, Math.min(MAX_PAN, pan));
}

/** Text for the frequency field, written with the locale's decimal mark. */
export function formatFrequencyInput(hz: number, decimalMark: '.' | ','): string {
  return String(hz).replace('.', decimalMark);
}

export function decimalMarkFor(lang: LocaleId): '.' | ',' {
  return formatNumber(lang, 1.5).includes(',') ? ',' : '.';
}

export function formatPanText(
  lang: LocaleId,
  pan: number,
  words: { left: string; center: string; right: string },
): string {
  const pct = Math.round(Math.abs(pan) * 100);
  if (pct === 0) return words.center;
  return `${pan < 0 ? words.left : words.right} ${formatPercent(lang, pct / 100)}`;
}

export function hzToSliderPos(hz: number): number {
  const clamped = Number.isFinite(hz)
    ? Math.max(MIN_FREQUENCY, Math.min(MAX_FREQUENCY, hz))
    : DEFAULT_FREQUENCY;
  const ratio = (Math.log(clamped) - LOG_MIN_FREQ) / (LOG_MAX_FREQ - LOG_MIN_FREQ);
  return Math.round(ratio * 1000);
}

export function sliderPosToHz(pos: number): number {
  const clamped = Number.isFinite(pos) ? Math.max(0, Math.min(1000, pos)) : hzToSliderPos(DEFAULT_FREQUENCY);
  const hz = Math.exp(LOG_MIN_FREQ + (clamped / 1000) * (LOG_MAX_FREQ - LOG_MIN_FREQ));
  if (hz >= 100) {
    return Math.round(hz);
  }
  return Math.round(hz * 10) / 10;
}

export function hzToNote(hz: number): NoteInfo {
  if (!Number.isFinite(hz) || hz <= 0) {
    throw new RangeError('Frequency must be a finite positive number.');
  }
  const midiFloat = A4_MIDI + 12 * Math.log2(hz / A4_FREQUENCY);
  const midi = Math.round(midiFloat);
  const targetHz = A4_FREQUENCY * Math.pow(2, (midi - A4_MIDI) / 12);
  const centsRaw = 1200 * Math.log2(hz / targetHz);
  const cents = Math.abs(centsRaw) < 0.05 ? 0 : Math.round(centsRaw * 10) / 10;
  const noteIndex = ((midi % 12) + 12) % 12;
  const octave = Math.floor(midi / 12) - 1;
  const note = NOTE_NAMES[noteIndex];

  return {
    note,
    octave,
    name: `${note}${octave}`,
    midi,
    targetHz: Math.round(targetHz * 100) / 100,
    cents,
  };
}

export function computeAcoustics(hz: number): AcousticsResult {
  const valid = validateFrequency(hz);
  if (!valid.ok) {
    return { ok: false, error: valid.error === 'empty' ? 'not_a_number' : valid.error };
  }
  const periodMs = 1000 / hz;
  const wavelengthMeters = SPEED_OF_SOUND_M_S / hz;
  const wavelengthFeet = wavelengthMeters * METERS_TO_FEET;

  return {
    ok: true,
    data: {
      hz,
      periodMs,
      wavelengthMeters,
      wavelengthFeet,
      note: hzToNote(hz),
    },
  };
}

export function sampleWaveform(waveform: Waveform, phase: number): number {
  const p = ((phase % 1) + 1) % 1;
  switch (waveform) {
    case 'sine':
      return Math.sin(2 * Math.PI * p);
    case 'square':
      return p < 0.5 ? 1 : -1;
    case 'sawtooth':
      return 2 * p - 1;
    case 'triangle':
      if (p < 0.25) return 4 * p;
      if (p < 0.75) return 2 - 4 * p;
      return 4 * p - 4;
  }
}

export function buildWaveformPoints(
  waveform: Waveform,
  width: number,
  height: number,
  cycles = 2,
  samples = 240,
  paddingY = 16,
): WaveformPoint[] {
  const midY = height / 2;
  const ampY = Math.max(1, midY - paddingY);
  const points: WaveformPoint[] = [];

  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const x = t * width;
    const value = sampleWaveform(waveform, t * cycles);
    const y = midY - value * ampY;

    if (points.length > 0 && (waveform === 'square' || waveform === 'sawtooth')) {
      const prev = points[points.length - 1];
      if (Math.abs(y - prev.y) > ampY * 1.2) {
        points.push({ x, y: prev.y });
      }
    }
    points.push({ x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 });
  }

  return points;
}

export function buildWaveformPath(
  waveform: Waveform,
  width: number,
  height: number,
  cycles = 2,
  samples = 240,
  paddingY = 16,
): string {
  const points = buildWaveformPoints(waveform, width, height, cycles, samples, paddingY);
  return points
    .map((pt, index) => `${index === 0 ? 'M' : 'L'}${pt.x},${pt.y}`)
    .join(' ');
}

function writeAscii(view: DataView, offset: number, text: string): void {
  for (let i = 0; i < text.length; i++) {
    view.setUint8(offset + i, text.charCodeAt(i));
  }
}

/**
 * Generates a 16-bit mono PCM WAV file containing a pure tone with a 20 ms
 * linear fade-in and fade-out to avoid audible clicks at start and end.
 * `volume` is a normalized linear amplitude in `[0, 1]`.
 */
export function buildToneWavBytes(
  freq: number,
  waveform: Waveform,
  durationSec: number,
  volume: number,
  sampleRate = DEFAULT_SAMPLE_RATE,
): WavBuildResult {
  const freqCheck = validateFrequency(freq);
  if (!freqCheck.ok) {
    return { ok: false, error: freqCheck.error };
  }
  if (!isWaveform(waveform)) {
    return { ok: false, error: 'invalid_waveform' };
  }
  if (
    !Number.isFinite(durationSec) ||
    durationSec < MIN_WAV_DURATION_SEC ||
    durationSec > MAX_WAV_DURATION_SEC
  ) {
    return { ok: false, error: 'invalid_duration' };
  }
  if (!Number.isFinite(volume) || volume < 0 || volume > 1) {
    return { ok: false, error: 'invalid_volume' };
  }
  if (!Number.isInteger(sampleRate) || sampleRate < 8000 || sampleRate > 96000) {
    return { ok: false, error: 'invalid_sample_rate' };
  }

  const numChannels = 1;
  const bitsPerSample = 16;
  const bytesPerSample = bitsPerSample / 8;
  const sampleCount = Math.round(durationSec * sampleRate);
  const dataByteLength = sampleCount * numChannels * bytesPerSample;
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

  const fadeSamples = Math.min(Math.floor(sampleCount / 2), Math.round(FADE_DURATION_SEC * sampleRate));

  for (let i = 0; i < sampleCount; i++) {
    let env = 1;
    if (fadeSamples > 0) {
      if (i < fadeSamples) {
        env = i / fadeSamples;
      } else if (i >= sampleCount - fadeSamples) {
        env = (sampleCount - 1 - i) / fadeSamples;
      }
    }

    const phase = (i * freq) / sampleRate;
    const raw = sampleWaveform(waveform, phase) * volume * env;
    const clamped = Math.max(-1, Math.min(1, raw));
    const int16 = Math.max(-32768, Math.min(32767, Math.round(clamped < 0 ? clamped * 32768 : clamped * 32767)));
    view.setInt16(44 + i * 2, int16, true);
  }

  return {
    ok: true,
    bytes: new Uint8Array(buffer),
    sampleCount,
    byteLength,
  };
}

export function formatWavFilename(freq: number, waveform: Waveform, durationSec: number): string {
  const hzLabel = Number.isInteger(freq) ? String(freq) : String(Math.round(freq * 100) / 100).replace('.', 'p');
  const secLabel = Number.isInteger(durationSec) ? String(durationSec) : String(durationSec).replace('.', 'p');
  return `tone-${hzLabel}hz-${waveform}-${secLabel}s.wav`;
}
