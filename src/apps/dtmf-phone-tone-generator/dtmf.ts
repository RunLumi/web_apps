// Pure TypeScript DTMF (ITU-T Q.23) engine, call-progress tone generator,
// 16-bit PCM WAV codec, and Goertzel dual-tone decoder.
// Zero React, DOM, Web Audio, fetch, or storage dependencies.

export const LOW_FREQS = [697, 770, 852, 941] as const;
export const HIGH_FREQS = [1209, 1336, 1477, 1633] as const;

export type LowFreq = (typeof LOW_FREQS)[number];
export type HighFreq = (typeof HIGH_FREQS)[number];

export type DtmfKey =
  | '1'
  | '2'
  | '3'
  | 'A'
  | '4'
  | '5'
  | '6'
  | 'B'
  | '7'
  | '8'
  | '9'
  | 'C'
  | '*'
  | '0'
  | '#'
  | 'D';

export type DtmfKeySpec = {
  key: DtmfKey;
  lowHz: LowFreq;
  highHz: HighFreq;
  row: 0 | 1 | 2 | 3;
  col: 0 | 1 | 2 | 3;
  letters: string;
  extended: boolean;
  priorityKey: string | null;
};

export const DTMF_KEYS: readonly DtmfKeySpec[] = [
  { key: '1', lowHz: 697, highHz: 1209, row: 0, col: 0, letters: '', extended: false, priorityKey: null },
  { key: '2', lowHz: 697, highHz: 1336, row: 0, col: 1, letters: 'ABC', extended: false, priorityKey: null },
  { key: '3', lowHz: 697, highHz: 1477, row: 0, col: 2, letters: 'DEF', extended: false, priorityKey: null },
  { key: 'A', lowHz: 697, highHz: 1633, row: 0, col: 3, letters: '', extended: true, priorityKey: 'priorityFlashOverride' },
  { key: '4', lowHz: 770, highHz: 1209, row: 1, col: 0, letters: 'GHI', extended: false, priorityKey: null },
  { key: '5', lowHz: 770, highHz: 1336, row: 1, col: 1, letters: 'JKL', extended: false, priorityKey: null },
  { key: '6', lowHz: 770, highHz: 1477, row: 1, col: 2, letters: 'MNO', extended: false, priorityKey: null },
  { key: 'B', lowHz: 770, highHz: 1633, row: 1, col: 3, letters: '', extended: true, priorityKey: 'priorityFlash' },
  { key: '7', lowHz: 852, highHz: 1209, row: 2, col: 0, letters: 'PQRS', extended: false, priorityKey: null },
  { key: '8', lowHz: 852, highHz: 1336, row: 2, col: 1, letters: 'TUV', extended: false, priorityKey: null },
  { key: '9', lowHz: 852, highHz: 1477, row: 2, col: 2, letters: 'WXYZ', extended: false, priorityKey: null },
  { key: 'C', lowHz: 852, highHz: 1633, row: 2, col: 3, letters: '', extended: true, priorityKey: 'priorityImmediate' },
  { key: '*', lowHz: 941, highHz: 1209, row: 3, col: 0, letters: '', extended: false, priorityKey: null },
  { key: '0', lowHz: 941, highHz: 1336, row: 3, col: 1, letters: '+', extended: false, priorityKey: null },
  { key: '#', lowHz: 941, highHz: 1477, row: 3, col: 2, letters: '', extended: false, priorityKey: null },
  { key: 'D', lowHz: 941, highHz: 1633, row: 3, col: 3, letters: '', extended: true, priorityKey: 'priorityPriority' },
] as const;

export const KEY_MAP: ReadonlyMap<DtmfKey, DtmfKeySpec> = new Map(
  DTMF_KEYS.map((spec) => [spec.key, spec]),
);

export const STANDARD_DTMF_KEYS: readonly DtmfKeySpec[] = DTMF_KEYS.filter((k) => !k.extended);

export const MIN_TONE_MS = 40;
export const MAX_TONE_MS = 500;
export const DEFAULT_TONE_MS = 120;

export const MIN_GAP_MS = 40;
export const MAX_GAP_MS = 500;
export const DEFAULT_GAP_MS = 80;

export const PAUSE_COMMA_MS = 500;
export const PAUSE_WAIT_MS = 1000;

export const SAMPLE_RATES = [8000, 16000, 44100] as const;
export type SampleRate = (typeof SAMPLE_RATES)[number];
export const DEFAULT_SAMPLE_RATE: SampleRate = 8000;

export const MAX_SEQUENCE_CHARS = 160;
export const MAX_ACTIVE_KEYS = 64;
export const MAX_WAV_BYTES = 25 * 1024 * 1024;
export const DEFAULT_GAIN = 0.7;
export const FADE_MS = 5;

export const DEFAULT_SEQUENCE = '555-0199,,1234#';

export type SequenceToken =
  | {
      kind: 'key';
      index: number;
      key: DtmfKey;
      lowHz: LowFreq;
      highHz: HighFreq;
      startMs: number;
      durationMs: number;
      gapAfterMs: number;
    }
  | {
      kind: 'pause';
      index: number;
      symbol: ',' | 'W';
      startMs: number;
      durationMs: number;
    };

export type ParseErrorCode =
  | 'empty'
  | 'too_long'
  | 'too_many_keys'
  | 'invalid_chars'
  | 'invalid_duration'
  | 'invalid_sample_rate';

export type ParsedSequence = {
  ok: true;
  raw: string;
  normalized: string;
  digitsOnly: string;
  tokens: SequenceToken[];
  keyCount: number;
  pauseCount: number;
  toneMs: number;
  gapMs: number;
  totalDurationMs: number;
};

export type ParseSequenceResult =
  | ParsedSequence
  | {
      ok: false;
      code: ParseErrorCode;
      invalidChars?: string[];
    };

export function isDtmfKey(value: string): value is DtmfKey {
  return KEY_MAP.has(value.toUpperCase() as DtmfKey);
}

export function getDtmfSpec(key: DtmfKey): DtmfKeySpec {
  const spec = KEY_MAP.get(key);
  if (!spec) {
    throw new Error(`Unknown DTMF key: ${key}`);
  }
  return spec;
}

export function isSupportedSampleRate(rate: number): rate is SampleRate {
  return (SAMPLE_RATES as readonly number[]).includes(rate);
}

export function parseDialSequence(
  raw: string,
  toneMs: number = DEFAULT_TONE_MS,
  gapMs: number = DEFAULT_GAP_MS,
): ParseSequenceResult {
  if (
    !Number.isFinite(toneMs) ||
    !Number.isFinite(gapMs) ||
    toneMs < MIN_TONE_MS ||
    toneMs > MAX_TONE_MS ||
    gapMs < MIN_GAP_MS ||
    gapMs > MAX_GAP_MS
  ) {
    return { ok: false, code: 'invalid_duration' };
  }

  if (raw.length > MAX_SEQUENCE_CHARS) {
    return { ok: false, code: 'too_long' };
  }

  const roundedToneMs = Math.round(toneMs);
  const roundedGapMs = Math.round(gapMs);

  const items: Array<{ kind: 'key'; key: DtmfKey } | { kind: 'pause'; symbol: ',' | 'W' }> = [];
  const invalidSet = new Set<string>();

  for (const ch of raw) {
    if (ch === ' ' || ch === '\t' || ch === '-' || ch === '(' || ch === ')' || ch === '.' || ch === '/' || ch === '_') {
      continue;
    }
    const upper = ch.toUpperCase();
    if (KEY_MAP.has(upper as DtmfKey)) {
      items.push({ kind: 'key', key: upper as DtmfKey });
    } else if (ch === ',') {
      items.push({ kind: 'pause', symbol: ',' });
    } else if (upper === 'W') {
      items.push({ kind: 'pause', symbol: 'W' });
    } else {
      invalidSet.add(ch);
    }
  }

  if (invalidSet.size > 0) {
    return {
      ok: false,
      code: 'invalid_chars',
      invalidChars: Array.from(invalidSet),
    };
  }

  if (items.length === 0) {
    return { ok: false, code: 'empty' };
  }

  let keyCount = 0;
  let pauseCount = 0;
  for (const item of items) {
    if (item.kind === 'key') keyCount += 1;
    else pauseCount += 1;
  }

  if (keyCount > MAX_ACTIVE_KEYS) {
    return { ok: false, code: 'too_many_keys' };
  }

  const tokens: SequenceToken[] = [];
  let cursorMs = 0;
  let normalized = '';
  let digitsOnly = '';

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const nextItem = items[i + 1];

    if (item.kind === 'key') {
      const spec = getDtmfSpec(item.key);
      const gapAfterMs = nextItem && nextItem.kind === 'key' ? roundedGapMs : 0;
      tokens.push({
        kind: 'key',
        index: i,
        key: spec.key,
        lowHz: spec.lowHz,
        highHz: spec.highHz,
        startMs: cursorMs,
        durationMs: roundedToneMs,
        gapAfterMs,
      });
      cursorMs += roundedToneMs + gapAfterMs;
      normalized += spec.key;
      digitsOnly += spec.key;
    } else {
      const pauseDurationMs = item.symbol === 'W' ? PAUSE_WAIT_MS : PAUSE_COMMA_MS;
      tokens.push({
        kind: 'pause',
        index: i,
        symbol: item.symbol,
        startMs: cursorMs,
        durationMs: pauseDurationMs,
      });
      cursorMs += pauseDurationMs;
      normalized += item.symbol;
    }
  }

  return {
    ok: true,
    raw,
    normalized,
    digitsOnly,
    tokens,
    keyCount,
    pauseCount,
    toneMs: roundedToneMs,
    gapMs: roundedGapMs,
    totalDurationMs: cursorMs,
  };
}

export type CallProgressToneId =
  | 'us-dial'
  | 'uk-dial'
  | 'eu-dial'
  | 'us-ringback'
  | 'us-busy'
  | 'eu-busy'
  | 'us-reorder';

export type CallProgressToneSpec = {
  id: CallProgressToneId;
  labelKey: string;
  regionKey: string;
  freqs: readonly number[];
  onMs: number;
  offMs: number;
  repeats: number;
  cadenceLabelKey: string;
};

export const CALL_PROGRESS_TONES: readonly CallProgressToneSpec[] = [
  {
    id: 'us-dial',
    labelKey: 'toneUsDial',
    regionKey: 'regionUs',
    freqs: [350, 440],
    onMs: 2000,
    offMs: 0,
    repeats: 1,
    cadenceLabelKey: 'cadenceContinuous',
  },
  {
    id: 'uk-dial',
    labelKey: 'toneUkDial',
    regionKey: 'regionUk',
    freqs: [350, 440],
    onMs: 2000,
    offMs: 0,
    repeats: 1,
    cadenceLabelKey: 'cadenceContinuous',
  },
  {
    id: 'eu-dial',
    labelKey: 'toneEuDial',
    regionKey: 'regionEu',
    freqs: [425],
    onMs: 2000,
    offMs: 0,
    repeats: 1,
    cadenceLabelKey: 'cadenceContinuous',
  },
  {
    id: 'us-ringback',
    labelKey: 'toneUsRingback',
    regionKey: 'regionUs',
    freqs: [440, 480],
    onMs: 2000,
    offMs: 4000,
    repeats: 1,
    cadenceLabelKey: 'cadenceUsRing',
  },
  {
    id: 'us-busy',
    labelKey: 'toneUsBusy',
    regionKey: 'regionUs',
    freqs: [480, 620],
    onMs: 500,
    offMs: 500,
    repeats: 3,
    cadenceLabelKey: 'cadenceUsBusy',
  },
  {
    id: 'eu-busy',
    labelKey: 'toneEuBusy',
    regionKey: 'regionEu',
    freqs: [425],
    onMs: 500,
    offMs: 500,
    repeats: 3,
    cadenceLabelKey: 'cadenceEuBusy',
  },
  {
    id: 'us-reorder',
    labelKey: 'toneUsReorder',
    regionKey: 'regionUs',
    freqs: [480, 620],
    onMs: 250,
    offMs: 250,
    repeats: 4,
    cadenceLabelKey: 'cadenceUsReorder',
  },
] as const;

export function getCallProgressTone(id: CallProgressToneId): CallProgressToneSpec {
  const tone = CALL_PROGRESS_TONES.find((t) => t.id === id);
  if (!tone) {
    throw new Error(`Unknown call-progress tone: ${id}`);
  }
  return tone;
}

export function getCallProgressDurationMs(tone: CallProgressToneSpec): number {
  if (tone.repeats <= 0) return 0;
  return tone.repeats * tone.onMs + Math.max(0, tone.repeats - 1) * tone.offMs;
}

function writeMultiToneSegment(
  buffer: Float32Array,
  sampleRate: number,
  startSample: number,
  durationSamples: number,
  freqs: readonly number[],
  gain: number,
): void {
  if (freqs.length === 0 || durationSamples <= 0) return;
  const maxSamples = Math.min(durationSamples, buffer.length - startSample);
  if (maxSamples <= 0) return;

  const fadeSamples = Math.min(
    Math.floor((sampleRate * FADE_MS) / 1000),
    Math.floor(maxSamples / 4),
  );
  const scale = gain / freqs.length;
  const twoPiOverRate = (2 * Math.PI) / sampleRate;

  for (let i = 0; i < maxSamples; i++) {
    let sum = 0;
    for (let f = 0; f < freqs.length; f++) {
      sum += Math.sin(twoPiOverRate * freqs[f] * i);
    }

    let env = 1;
    if (fadeSamples > 0) {
      if (i < fadeSamples) {
        env = 0.5 * (1 - Math.cos((Math.PI * i) / fadeSamples));
      } else if (i >= maxSamples - fadeSamples) {
        const tail = maxSamples - 1 - i;
        env = 0.5 * (1 - Math.cos((Math.PI * tail) / fadeSamples));
      }
    }

    buffer[startSample + i] = sum * scale * env;
  }
}

export function synthesizeSequenceSamples(
  parsed: ParsedSequence,
  sampleRate: SampleRate = DEFAULT_SAMPLE_RATE,
  gain: number = DEFAULT_GAIN,
): Float32Array {
  const safeGain = Math.max(0.05, Math.min(0.98, gain));
  const totalSamples = Math.max(1, Math.round((parsed.totalDurationMs / 1000) * sampleRate));
  const samples = new Float32Array(totalSamples);

  for (const token of parsed.tokens) {
    if (token.kind !== 'key') continue;
    const startSample = Math.round((token.startMs / 1000) * sampleRate);
    const durSamples = Math.round((token.durationMs / 1000) * sampleRate);
    writeMultiToneSegment(
      samples,
      sampleRate,
      startSample,
      durSamples,
      [token.lowHz, token.highHz],
      safeGain,
    );
  }

  return samples;
}

export function synthesizeKeySamples(
  key: DtmfKey,
  durationMs: number = DEFAULT_TONE_MS,
  sampleRate: SampleRate = DEFAULT_SAMPLE_RATE,
  gain: number = DEFAULT_GAIN,
): Float32Array {
  const spec = getDtmfSpec(key);
  const safeGain = Math.max(0.05, Math.min(0.98, gain));
  const totalSamples = Math.max(1, Math.round((durationMs / 1000) * sampleRate));
  const samples = new Float32Array(totalSamples);
  writeMultiToneSegment(samples, sampleRate, 0, totalSamples, [spec.lowHz, spec.highHz], safeGain);
  return samples;
}

export function synthesizeCallProgressSamples(
  tone: CallProgressToneSpec,
  sampleRate: SampleRate = DEFAULT_SAMPLE_RATE,
  gain: number = DEFAULT_GAIN,
): Float32Array {
  const safeGain = Math.max(0.05, Math.min(0.98, gain));
  const totalMs = getCallProgressDurationMs(tone);
  const totalSamples = Math.max(1, Math.round((totalMs / 1000) * sampleRate));
  const samples = new Float32Array(totalSamples);

  let cursorMs = 0;
  for (let i = 0; i < tone.repeats; i++) {
    const startSample = Math.round((cursorMs / 1000) * sampleRate);
    const durSamples = Math.round((tone.onMs / 1000) * sampleRate);
    writeMultiToneSegment(samples, sampleRate, startSample, durSamples, tone.freqs, safeGain);
    cursorMs += tone.onMs + tone.offMs;
  }

  return samples;
}

export function estimateWavBytes(durationMs: number, sampleRate: SampleRate): number {
  const sampleCount = Math.max(1, Math.round((durationMs / 1000) * sampleRate));
  return 44 + sampleCount * 2;
}

function writeAscii(view: DataView, offset: number, text: string): void {
  for (let i = 0; i < text.length; i++) {
    view.setUint8(offset + i, text.charCodeAt(i));
  }
}

function readAscii(view: DataView, offset: number, length: number): string {
  let out = '';
  for (let i = 0; i < length; i++) {
    out += String.fromCharCode(view.getUint8(offset + i));
  }
  return out;
}

export function encodeWavPcm16(samples: Float32Array, sampleRate: number): Uint8Array {
  const channels = 1;
  const bitsPerSample = 16;
  const blockAlign = channels * (bitsPerSample / 8);
  const byteRate = sampleRate * blockAlign;
  const dataBytes = samples.length * blockAlign;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);

  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeAscii(view, 8, 'WAVE');

  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // AudioFormat = 1 (PCM)
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);

  writeAscii(view, 36, 'data');
  view.setUint32(40, dataBytes, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    const int16 = clamped < 0 ? Math.round(clamped * 32768) : Math.round(clamped * 32767);
    view.setInt16(offset, int16, true);
    offset += 2;
  }

  return new Uint8Array(buffer);
}

export type WavDecodeErrorCode =
  | 'too_large'
  | 'invalid_header'
  | 'unsupported_format'
  | 'unsupported_sample_rate'
  | 'missing_data'
  | 'empty_audio';

export type DecodedWav = {
  ok: true;
  sampleRate: number;
  channels: number;
  bitsPerSample: number;
  audioFormat: number;
  samples: Float32Array;
  durationMs: number;
};

export type DecodeWavResult =
  | DecodedWav
  | {
      ok: false;
      code: WavDecodeErrorCode;
    };

export function decodeWavPcm(bytes: Uint8Array): DecodeWavResult {
  if (bytes.byteLength > MAX_WAV_BYTES) {
    return { ok: false, code: 'too_large' };
  }
  if (bytes.byteLength < 44) {
    return { ok: false, code: 'invalid_header' };
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (readAscii(view, 0, 4) !== 'RIFF' || readAscii(view, 8, 4) !== 'WAVE') {
    return { ok: false, code: 'invalid_header' };
  }

  let offset = 12;
  let audioFormat = 0;
  let channels = 0;
  let sampleRate = 0;
  let bitsPerSample = 0;
  let hasFmt = false;
  let dataOffset = -1;
  let dataSize = 0;

  while (offset + 8 <= bytes.byteLength) {
    const chunkId = readAscii(view, offset, 4);
    const chunkSize = view.getUint32(offset + 4, true);
    const bodyStart = offset + 8;

    if (bodyStart + chunkSize > bytes.byteLength) {
      // Allow truncated trailing data chunk only if we already know fmt; otherwise fail header check
      if (chunkId === 'data' && hasFmt) {
        dataOffset = bodyStart;
        dataSize = Math.max(0, bytes.byteLength - bodyStart);
        break;
      }
      return { ok: false, code: 'invalid_header' };
    }

    if (chunkId === 'fmt ') {
      if (chunkSize < 16) {
        return { ok: false, code: 'invalid_header' };
      }
      audioFormat = view.getUint16(bodyStart, true);
      channels = view.getUint16(bodyStart + 2, true);
      sampleRate = view.getUint32(bodyStart + 4, true);
      bitsPerSample = view.getUint16(bodyStart + 14, true);
      hasFmt = true;
    } else if (chunkId === 'data') {
      dataOffset = bodyStart;
      dataSize = chunkSize;
    }

    // RIFF chunks are padded to an even byte boundary
    offset = bodyStart + chunkSize + (chunkSize % 2);
  }

  if (!hasFmt || dataOffset < 0) {
    return { ok: false, code: 'missing_data' };
  }

  if (sampleRate < 2000 || sampleRate > 192000) {
    return { ok: false, code: 'unsupported_sample_rate' };
  }

  if (channels < 1 || channels > 8) {
    return { ok: false, code: 'unsupported_format' };
  }

  const isSupportedPcm =
    audioFormat === 1 &&
    (bitsPerSample === 8 || bitsPerSample === 16 || bitsPerSample === 24 || bitsPerSample === 32);
  const isSupportedFloat = audioFormat === 3 && bitsPerSample === 32;

  if (!isSupportedPcm && !isSupportedFloat) {
    return { ok: false, code: 'unsupported_format' };
  }

  const bytesPerSample = bitsPerSample / 8;
  const frameSize = channels * bytesPerSample;
  const frameCount = Math.floor(dataSize / frameSize);
  if (frameCount <= 0) {
    return { ok: false, code: 'empty_audio' };
  }

  const samples = new Float32Array(frameCount);
  for (let i = 0; i < frameCount; i++) {
    let mono = 0;
    for (let ch = 0; ch < channels; ch++) {
      const p = dataOffset + i * frameSize + ch * bytesPerSample;
      let val = 0;
      if (audioFormat === 3) {
        val = view.getFloat32(p, true);
      } else if (bitsPerSample === 8) {
        val = (view.getUint8(p) - 128) / 128;
      } else if (bitsPerSample === 16) {
        val = view.getInt16(p, true) / 32768;
      } else if (bitsPerSample === 24) {
        const b0 = view.getUint8(p);
        const b1 = view.getUint8(p + 1);
        const b2 = view.getUint8(p + 2);
        let raw = b0 | (b1 << 8) | (b2 << 16);
        if (raw & 0x800000) raw |= ~0xffffff;
        val = raw / 8388608;
      } else {
        val = view.getInt32(p, true) / 2147483648;
      }
      if (Number.isFinite(val)) {
        mono += val;
      }
    }
    samples[i] = Math.max(-1, Math.min(1, mono / channels));
  }

  return {
    ok: true,
    sampleRate,
    channels,
    bitsPerSample,
    audioFormat,
    samples,
    durationMs: (frameCount / sampleRate) * 1000,
  };
}

export function goertzelPower(
  samples: Float32Array,
  start: number,
  length: number,
  targetFreq: number,
  sampleRate: number,
): number {
  if (length <= 0 || sampleRate <= 0) return 0;
  const omega = (2 * Math.PI * targetFreq) / sampleRate;
  const coeff = 2 * Math.cos(omega);
  let sPrev = 0;
  let sPrev2 = 0;

  const end = Math.min(samples.length, start + length);
  for (let i = start; i < end; i++) {
    // Light Hann window reduces spectral leakage for arbitrary tone boundaries
    const n = i - start;
    const w = 0.5 * (1 - Math.cos((2 * Math.PI * n) / Math.max(1, length - 1)));
    const s = samples[i] * w + coeff * sPrev - sPrev2;
    sPrev2 = sPrev;
    sPrev = s;
  }

  const power = sPrev2 * sPrev2 + sPrev * sPrev - coeff * sPrev * sPrev2;
  return power > 0 ? power : 0;
}

export type DecodedToneSegment = {
  key: DtmfKey;
  lowHz: LowFreq;
  highHz: HighFreq;
  startMs: number;
  endMs: number;
  durationMs: number;
  gapBeforeMs: number;
  confidence: number;
};

export type DtmfDecodeResult = {
  digits: string;
  sequenceWithPauses: string;
  segments: DecodedToneSegment[];
  sampleRate: number;
  durationMs: number;
  windowMs: number;
  hopMs: number;
  windowsAnalyzed: number;
};

const MATRIX_LOOKUP: readonly (readonly DtmfKey[])[] = [
  ['1', '2', '3', 'A'],
  ['4', '5', '6', 'B'],
  ['7', '8', '9', 'C'],
  ['*', '0', '#', 'D'],
] as const;

type FrameDetection = {
  key: DtmfKey;
  lowHz: LowFreq;
  highHz: HighFreq;
  confidence: number;
};

function detectWindowDtmf(
  samples: Float32Array,
  start: number,
  windowLen: number,
  sampleRate: number,
): FrameDetection | null {
  let windowEnergy = 0;
  let sumW = 0;
  let sumWSq = 0;
  const denom = Math.max(1, windowLen - 1);
  for (let i = 0; i < windowLen; i++) {
    const w = 0.5 * (1 - Math.cos((2 * Math.PI * i) / denom));
    sumW += w;
    sumWSq += w * w;
    const x = samples[start + i] * w;
    windowEnergy += x * x;
  }

  // Silence floor check (equivalent to roughly -42 dBFS RMS)
  const rms = sumWSq > 0 ? Math.sqrt(windowEnergy / sumWSq) : 0;
  if (rms < 0.008) return null;

  let bestLowIdx = 0;
  let bestLowPow = -1;
  let secondLowPow = 0;
  let sumLowPow = 0;

  for (let i = 0; i < LOW_FREQS.length; i++) {
    const p = goertzelPower(samples, start, windowLen, LOW_FREQS[i], sampleRate);
    sumLowPow += p;
    if (p > bestLowPow) {
      secondLowPow = bestLowPow;
      bestLowPow = p;
      bestLowIdx = i;
    } else if (p > secondLowPow) {
      secondLowPow = p;
    }
  }

  let bestHighIdx = 0;
  let bestHighPow = -1;
  let secondHighPow = 0;
  let sumHighPow = 0;

  for (let i = 0; i < HIGH_FREQS.length; i++) {
    const p = goertzelPower(samples, start, windowLen, HIGH_FREQS[i], sampleRate);
    sumHighPow += p;
    if (p > bestHighPow) {
      secondHighPow = bestHighPow;
      bestHighPow = p;
      bestHighIdx = i;
    } else if (p > secondHighPow) {
      secondHighPow = p;
    }
  }

  if (bestLowPow <= 0 || bestHighPow <= 0) return null;

  // Peak-to-second-peak dominance inside each bank (rejects broadband noise & speech)
  if (secondLowPow > 0 && bestLowPow / secondLowPow < 4.5) return null;
  if (secondHighPow > 0 && bestHighPow / secondHighPow < 4.5) return null;

  // ITU-T Q.24-inspired twist check: high/low power within ~11 dB
  const twistRatio = bestHighPow / bestLowPow;
  if (twistRatio < 0.08 || twistRatio > 12.5) return null;

  // Exact Hann-compensated Parseval ratio: dual tones carry ~100% of clean window energy
  const scaledDualPower = sumW > 0 ? (2 * (bestLowPow + bestHighPow) * sumWSq) / (sumW * sumW) : 0;
  const inBandRatio = windowEnergy > 0 ? scaledDualPower / windowEnergy : 0;
  if (inBandRatio < 0.55) return null;

  const totalBankPow = sumLowPow + sumHighPow;
  const purity = totalBankPow > 0 ? (bestLowPow + bestHighPow) / totalBankPow : 0;
  if (purity < 0.72) return null;

  const confidence = Math.max(0, Math.min(1, purity * Math.min(1, inBandRatio / 0.92)));

  return {
    key: MATRIX_LOOKUP[bestLowIdx][bestHighIdx],
    lowHz: LOW_FREQS[bestLowIdx],
    highHz: HIGH_FREQS[bestHighIdx],
    confidence,
  };
}

export function decodeDtmfSamples(
  samples: Float32Array,
  sampleRate: number,
  windowMs = 28,
  hopMs = 8,
): DtmfDecodeResult {
  const safeWindowMs = Math.max(12, Math.min(60, windowMs));
  const safeHopMs = Math.max(4, Math.min(safeWindowMs, hopMs));
  const windowLen = Math.max(32, Math.round((safeWindowMs / 1000) * sampleRate));
  const hopLen = Math.max(16, Math.round((safeHopMs / 1000) * sampleRate));

  const segments: DecodedToneSegment[] = [];
  let windowsAnalyzed = 0;

  let runKey: DtmfKey | null = null;
  let runLowHz: LowFreq = 697;
  let runHighHz: HighFreq = 1209;
  let runStartSample = 0;
  let runLastSample = 0;
  let runFrames = 0;
  let runConfSum = 0;

  const minConfirmFrames = 2;

  const flushRun = () => {
    if (runKey !== null && runFrames >= minConfirmFrames) {
      const startMs = (runStartSample / sampleRate) * 1000;
      const endMs = ((runLastSample + windowLen) / sampleRate) * 1000;
      const clampedEnd = Math.min(endMs, (samples.length / sampleRate) * 1000);
      const prev = segments[segments.length - 1];
      const gapBeforeMs = prev ? Math.max(0, startMs - prev.endMs) : 0;
      segments.push({
        key: runKey,
        lowHz: runLowHz,
        highHz: runHighHz,
        startMs,
        endMs: clampedEnd,
        durationMs: Math.max(0, clampedEnd - startMs),
        gapBeforeMs,
        confidence: runConfSum / runFrames,
      });
    }
    runKey = null;
    runFrames = 0;
    runConfSum = 0;
  };

  for (let start = 0; start + windowLen <= samples.length; start += hopLen) {
    windowsAnalyzed += 1;
    const hit = detectWindowDtmf(samples, start, windowLen, sampleRate);

    if (!hit) {
      flushRun();
      continue;
    }

    if (hit.key === runKey) {
      runLastSample = start;
      runFrames += 1;
      runConfSum += hit.confidence;
    } else {
      flushRun();
      runKey = hit.key;
      runLowHz = hit.lowHz;
      runHighHz = hit.highHz;
      runStartSample = start;
      runLastSample = start;
      runFrames = 1;
      runConfSum = hit.confidence;
    }
  }
  flushRun();

  const digits = segments.map((s) => s.key).join('');
  let sequenceWithPauses = '';
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (i > 0 && seg.gapBeforeMs >= 350) {
      const commaCount = Math.max(1, Math.min(6, Math.round(seg.gapBeforeMs / PAUSE_COMMA_MS)));
      sequenceWithPauses += ','.repeat(commaCount);
    }
    sequenceWithPauses += seg.key;
  }

  return {
    digits,
    sequenceWithPauses,
    segments,
    sampleRate,
    durationMs: (samples.length / sampleRate) * 1000,
    windowMs: safeWindowMs,
    hopMs: safeHopMs,
    windowsAnalyzed,
  };
}

export type DecodeDtmfWavOutcome =
  | ({ ok: true; bitsPerSample: number; channels: number } & DtmfDecodeResult)
  | { ok: false; code: WavDecodeErrorCode };

export function decodeDtmfWav(bytes: Uint8Array): DecodeDtmfWavOutcome {
  const wav = decodeWavPcm(bytes);
  if (!wav.ok) return wav;
  const decoded = decodeDtmfSamples(wav.samples, wav.sampleRate);
  return {
    ok: true,
    bitsPerSample: wav.bitsPerSample,
    channels: wav.channels,
    ...decoded,
  };
}

export type WavePoint = {
  tMs: number;
  low: number;
  high: number;
  combined: number;
};

export function sampleDualSineWave(
  freqs: readonly number[],
  windowMs = 12,
  points = 180,
): WavePoint[] {
  const count = Math.max(16, Math.floor(points));
  const f1 = freqs[0] ?? 0;
  const f2 = freqs[1] ?? 0;
  const hasTwo = freqs.length >= 2;
  const result: WavePoint[] = [];

  for (let i = 0; i < count; i++) {
    const tMs = (i / (count - 1)) * windowMs;
    const tSec = tMs / 1000;
    const low = f1 > 0 ? Math.sin(2 * Math.PI * f1 * tSec) : 0;
    const high = hasTwo && f2 > 0 ? Math.sin(2 * Math.PI * f2 * tSec) : 0;
    const combined = hasTwo ? 0.5 * (low + high) : low;
    result.push({ tMs, low, high, combined });
  }

  return result;
}
