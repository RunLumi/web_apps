export type MorseMode = 'encode' | 'decode';

export type MorseCharGroup = 'letter' | 'digit' | 'punctuation';

export type MorseEntry = {
  char: string;
  code: string;
  group: MorseCharGroup;
};

export type MorseToken = {
  char: string;
  code: string;
  wordIndex: number;
  charIndex: number;
  tokenIndex: number;
  unknown: boolean;
};

export type MorseError =
  | 'input_too_long'
  | 'invalid_morse_chars'
  | 'invalid_wpm'
  | 'invalid_farnsworth_wpm'
  | 'invalid_frequency'
  | 'invalid_volume'
  | 'invalid_sample_rate'
  | 'empty_schedule'
  | 'wav_too_long';

export type EncodeResult =
  | {
      ok: true;
      morse: string;
      tokens: MorseToken[];
      unsupported: string[];
      charCount: number;
      wordCount: number;
      ditCount: number;
      dahCount: number;
      symbolCount: number;
    }
  | { ok: false; error: MorseError };

export type DecodeResult =
  | {
      ok: true;
      text: string;
      tokens: MorseToken[];
      unknownCodes: string[];
      charCount: number;
      wordCount: number;
      ditCount: number;
      dahCount: number;
      symbolCount: number;
    }
  | { ok: false; error: MorseError };

export type TimingEventSymbol = '.' | '-' | 'intra' | 'char' | 'word';

export type TimingEvent = {
  kind: 'tone' | 'gap';
  symbol: TimingEventSymbol;
  on: boolean;
  startMs: number;
  endMs: number;
  durationMs: number;
  tokenIndex: number;
  symbolIndex: number;
};

export type TimingParams = {
  charWpm: number;
  effectiveWpm: number;
  ditMs: number;
  dahMs: number;
  intraGapMs: number;
  charGapMs: number;
  wordGapMs: number;
  farnsworthUnitMs: number;
};

export type TimingSchedule = {
  params: TimingParams;
  events: TimingEvent[];
  totalDurationMs: number;
  ditCount: number;
  dahCount: number;
  symbolCount: number;
};

export type ScheduleResult =
  | { ok: true; schedule: TimingSchedule }
  | { ok: false; error: MorseError };

export type WavResult =
  | {
      ok: true;
      bytes: Uint8Array;
      sampleCount: number;
      byteLength: number;
      durationSec: number;
    }
  | { ok: false; error: MorseError };

export type PresetId = 'sos' | 'cq' | 'hello' | 'regards';

export type MorsePreset = {
  id: PresetId;
  text: string;
};

export const DEFAULT_TEXT = 'SOS RUNLUMI';
export const DEFAULT_WPM = 20;
export const MIN_WPM = 5;
export const MAX_WPM = 40;
export const DEFAULT_FARNSWORTH_WPM = 20;
export const MIN_FARNSWORTH_WPM = 5;
export const DEFAULT_FREQUENCY_HZ = 600;
export const MIN_FREQUENCY_HZ = 400;
export const MAX_FREQUENCY_HZ = 1000;
export const DEFAULT_VOLUME_PCT = 50;
export const MIN_VOLUME_PCT = 0;
export const MAX_VOLUME_PCT = 100;
export const DEFAULT_SAMPLE_RATE = 44100;
export const DEFAULT_RAMP_MS = 5;
export const MAX_TEXT_LENGTH = 500;
// Fits a MAX_TEXT_LENGTH message whose characters each give at most 7 symbols plus a space.
// Uppercasing can expand a ligature such as ﬃ, and such a message can exceed this limit.
export const MAX_MORSE_LENGTH = 4000;
export const MAX_WAV_DURATION_SEC = 180;

export const MORSE_PRESETS: readonly MorsePreset[] = [
  { id: 'sos', text: 'SOS' },
  { id: 'cq', text: 'CQ DE LUMI' },
  { id: 'hello', text: 'HELLO WORLD' },
  { id: 'regards', text: '73' },
];

/**
 * International Morse Code table per ITU-R M.1677-1.
 */
export const ITU_MORSE_ENTRIES: readonly MorseEntry[] = [
  // Letters A-Z
  { char: 'A', code: '.-', group: 'letter' },
  { char: 'B', code: '-...', group: 'letter' },
  { char: 'C', code: '-.-.', group: 'letter' },
  { char: 'D', code: '-..', group: 'letter' },
  { char: 'E', code: '.', group: 'letter' },
  { char: 'F', code: '..-.', group: 'letter' },
  { char: 'G', code: '--.', group: 'letter' },
  { char: 'H', code: '....', group: 'letter' },
  { char: 'I', code: '..', group: 'letter' },
  { char: 'J', code: '.---', group: 'letter' },
  { char: 'K', code: '-.-', group: 'letter' },
  { char: 'L', code: '.-..', group: 'letter' },
  { char: 'M', code: '--', group: 'letter' },
  { char: 'N', code: '-.', group: 'letter' },
  { char: 'O', code: '---', group: 'letter' },
  { char: 'P', code: '.--.', group: 'letter' },
  { char: 'Q', code: '--.-', group: 'letter' },
  { char: 'R', code: '.-.', group: 'letter' },
  { char: 'S', code: '...', group: 'letter' },
  { char: 'T', code: '-', group: 'letter' },
  { char: 'U', code: '..-', group: 'letter' },
  { char: 'V', code: '...-', group: 'letter' },
  { char: 'W', code: '.--', group: 'letter' },
  { char: 'X', code: '-..-', group: 'letter' },
  { char: 'Y', code: '-.--', group: 'letter' },
  { char: 'Z', code: '--..', group: 'letter' },
  // Digits 0-9
  { char: '0', code: '-----', group: 'digit' },
  { char: '1', code: '.----', group: 'digit' },
  { char: '2', code: '..---', group: 'digit' },
  { char: '3', code: '...--', group: 'digit' },
  { char: '4', code: '....-', group: 'digit' },
  { char: '5', code: '.....', group: 'digit' },
  { char: '6', code: '-....', group: 'digit' },
  { char: '7', code: '--...', group: 'digit' },
  { char: '8', code: '---..', group: 'digit' },
  { char: '9', code: '----.', group: 'digit' },
  // Punctuation
  { char: '.', code: '.-.-.-', group: 'punctuation' },
  { char: ',', code: '--..--', group: 'punctuation' },
  { char: '?', code: '..--..', group: 'punctuation' },
  { char: "'", code: '.----.', group: 'punctuation' },
  { char: '!', code: '-.-.--', group: 'punctuation' },
  { char: '/', code: '-..-.', group: 'punctuation' },
  { char: '(', code: '-.--.', group: 'punctuation' },
  { char: ')', code: '-.--.-', group: 'punctuation' },
  { char: '&', code: '.-...', group: 'punctuation' },
  { char: ':', code: '---...', group: 'punctuation' },
  { char: ';', code: '-.-.-.', group: 'punctuation' },
  { char: '=', code: '-...-', group: 'punctuation' },
  { char: '+', code: '.-.-.', group: 'punctuation' },
  { char: '-', code: '-....-', group: 'punctuation' },
  { char: '_', code: '..--.-', group: 'punctuation' },
  { char: '"', code: '.-..-.', group: 'punctuation' },
  { char: '$', code: '...-..-', group: 'punctuation' },
  { char: '@', code: '.--.-.', group: 'punctuation' },
];

export const CHAR_TO_MORSE: Readonly<Record<string, string>> = Object.fromEntries(
  ITU_MORSE_ENTRIES.map((entry) => [entry.char, entry.code]),
);

export const MORSE_TO_CHAR: Readonly<Record<string, string>> = Object.fromEntries(
  ITU_MORSE_ENTRIES.map((entry) => [entry.code, entry.char]),
);

/**
 * Strips combining diacritical marks and transliterates Vietnamese đ/Đ
 * plus common typographic punctuation to clean ASCII equivalents for CW.
 */
export function stripVietnameseDiacritics(input: string): string {
  return input
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-');
}

function countSymbols(code: string): { dits: number; dahs: number } {
  let dits = 0;
  let dahs = 0;
  for (let i = 0; i < code.length; i++) {
    const ch = code[i];
    if (ch === '.') dits++;
    else if (ch === '-') dahs++;
  }
  return { dits, dahs };
}

/**
 * Encodes plain text into ITU-R M.1677 Morse code separated by single spaces
 * between characters and ` / ` between words.
 */
export function encodeTextToMorse(
  input: string,
  options: { stripDiacritics?: boolean } = {},
): EncodeResult {
  if (input.length > MAX_TEXT_LENGTH) {
    return { ok: false, error: 'input_too_long' };
  }

  const normalized = (options.stripDiacritics ? stripVietnameseDiacritics(input) : input)
    .toUpperCase()
    .trim();

  if (!normalized) {
    return {
      ok: true,
      morse: '',
      tokens: [],
      unsupported: [],
      charCount: 0,
      wordCount: 0,
      ditCount: 0,
      dahCount: 0,
      symbolCount: 0,
    };
  }

  const rawWords = normalized.split(/\s+/);
  const tokens: MorseToken[] = [];
  const unsupportedSet = new Set<string>();
  const wordCodes: string[] = [];
  let ditCount = 0;
  let dahCount = 0;
  let activeWordCount = 0;

  for (const rawWord of rawWords) {
    const codesInWord: string[] = [];
    let charIndex = 0;

    for (const ch of rawWord) {
      const code = CHAR_TO_MORSE[ch];
      if (!code) {
        unsupportedSet.add(ch);
        continue;
      }
      const counts = countSymbols(code);
      ditCount += counts.dits;
      dahCount += counts.dahs;
      tokens.push({
        char: ch,
        code,
        wordIndex: activeWordCount,
        charIndex,
        tokenIndex: tokens.length,
        unknown: false,
      });
      codesInWord.push(code);
      charIndex++;
    }

    if (codesInWord.length > 0) {
      wordCodes.push(codesInWord.join(' '));
      activeWordCount++;
    }
  }

  return {
    ok: true,
    morse: wordCodes.join(' / '),
    tokens,
    unsupported: Array.from(unsupportedSet),
    charCount: tokens.length,
    wordCount: activeWordCount,
    ditCount,
    dahCount,
    symbolCount: ditCount + dahCount,
  };
}

/**
 * Normalizes common dot/dash glyphs pasted from documentation into ASCII `.` and `-`.
 */
export function normalizeMorseInput(input: string): string {
  return input.replace(/[·•⋅]/g, '.').replace(/…/g, '...').replace(/[−–—]/g, '-');
}

/**
 * Decodes ITU-R M.1677 Morse code into plain uppercase text.
 * Supports `/`, `|`, newlines, or 3+ spaces as word separators.
 */
export function decodeMorseToText(input: string): DecodeResult {
  if (input.length > MAX_MORSE_LENGTH) {
    return { ok: false, error: 'input_too_long' };
  }

  const normalized = normalizeMorseInput(input).trim();
  if (!normalized) {
    return {
      ok: true,
      text: '',
      tokens: [],
      unknownCodes: [],
      charCount: 0,
      wordCount: 0,
      ditCount: 0,
      dahCount: 0,
      symbolCount: 0,
    };
  }

  if (/[^.\-/|\s]/.test(normalized)) {
    return { ok: false, error: 'invalid_morse_chars' };
  }

  const wordChunks = normalized
    .split(/\s*\/\s*|\s*\|\s*|\r?\n+|\s{3,}/)
    .map((chunk) => chunk.trim())
    .filter((chunk) => chunk.length > 0);

  const tokens: MorseToken[] = [];
  const unknownSet = new Set<string>();
  const decodedWords: string[] = [];
  let ditCount = 0;
  let dahCount = 0;

  for (let w = 0; w < wordChunks.length; w++) {
    const codes = wordChunks[w].split(/\s+/).filter((c) => c.length > 0);
    const chars: string[] = [];

    for (let c = 0; c < codes.length; c++) {
      const code = codes[c];
      const mapped = MORSE_TO_CHAR[code];
      const counts = countSymbols(code);
      ditCount += counts.dits;
      dahCount += counts.dahs;

      if (mapped) {
        tokens.push({
          char: mapped,
          code,
          wordIndex: w,
          charIndex: c,
          tokenIndex: tokens.length,
          unknown: false,
        });
        chars.push(mapped);
      } else {
        unknownSet.add(code);
        tokens.push({
          char: '?',
          code,
          wordIndex: w,
          charIndex: c,
          tokenIndex: tokens.length,
          unknown: true,
        });
        chars.push('?');
      }
    }

    if (chars.length > 0) {
      decodedWords.push(chars.join(''));
    }
  }

  return {
    ok: true,
    text: decodedWords.join(' '),
    tokens,
    unknownCodes: Array.from(unknownSet),
    charCount: tokens.length,
    wordCount: decodedWords.length,
    ditCount,
    dahCount,
    symbolCount: ditCount + dahCount,
  };
}

/**
 * Computes exact PARIS / ARRL Farnsworth timing parameters in milliseconds.
 * When `effectiveWpm === charWpm`, spacing follows the strict 1:3:7 ratio.
 */
export function computeTimingParams(
  charWpm: number,
  effectiveWpm: number,
): { ok: true; params: TimingParams } | { ok: false; error: MorseError } {
  if (!Number.isFinite(charWpm) || charWpm < MIN_WPM || charWpm > MAX_WPM) {
    return { ok: false, error: 'invalid_wpm' };
  }
  if (
    !Number.isFinite(effectiveWpm) ||
    effectiveWpm < MIN_FARNSWORTH_WPM ||
    effectiveWpm > charWpm
  ) {
    return { ok: false, error: 'invalid_farnsworth_wpm' };
  }

  const ditMs = 1200 / charWpm;
  const dahMs = ditMs * 3;
  const intraGapMs = ditMs;

  // ARRL Farnsworth formula: 31 intra-character units at charWpm + 19 spacing units at t_a = 60 / effectiveWpm
  const farnsworthUnitSec =
    effectiveWpm === charWpm
      ? 1.2 / charWpm
      : (60 * charWpm - 37.2 * effectiveWpm) / (19 * charWpm * effectiveWpm);
  const farnsworthUnitMs = farnsworthUnitSec * 1000;

  return {
    ok: true,
    params: {
      charWpm,
      effectiveWpm,
      ditMs,
      dahMs,
      intraGapMs,
      charGapMs: farnsworthUnitMs * 3,
      wordGapMs: farnsworthUnitMs * 7,
      farnsworthUnitMs,
    },
  };
}

/**
 * Builds a complete tone/gap timeline from Morse tokens using Farnsworth timing.
 * Unknown decoded tokens are skipped in audio playback while preserving spacing order.
 */
export function buildTimingSchedule(
  tokens: readonly MorseToken[],
  charWpm: number,
  effectiveWpm: number,
): ScheduleResult {
  const paramResult = computeTimingParams(charWpm, effectiveWpm);
  if (!paramResult.ok) {
    return paramResult;
  }

  const { params } = paramResult;
  const playable = tokens.filter((t) => !t.unknown && t.code.length > 0 && /^[.-]+$/.test(t.code));
  const events: TimingEvent[] = [];
  let cursorMs = 0;
  let ditCount = 0;
  let dahCount = 0;

  for (let i = 0; i < playable.length; i++) {
    const token = playable[i];
    if (i > 0) {
      const prev = playable[i - 1];
      const isNewWord = token.wordIndex !== prev.wordIndex;
      const gapMs = isNewWord ? params.wordGapMs : params.charGapMs;
      events.push({
        kind: 'gap',
        symbol: isNewWord ? 'word' : 'char',
        on: false,
        startMs: cursorMs,
        endMs: cursorMs + gapMs,
        durationMs: gapMs,
        tokenIndex: -1,
        symbolIndex: -1,
      });
      cursorMs += gapMs;
    }

    for (let s = 0; s < token.code.length; s++) {
      if (s > 0) {
        events.push({
          kind: 'gap',
          symbol: 'intra',
          on: false,
          startMs: cursorMs,
          endMs: cursorMs + params.intraGapMs,
          durationMs: params.intraGapMs,
          tokenIndex: token.tokenIndex,
          symbolIndex: -1,
        });
        cursorMs += params.intraGapMs;
      }

      const sym = token.code[s] === '-' ? '-' : '.';
      if (sym === '.') ditCount++;
      else dahCount++;

      const durationMs = sym === '-' ? params.dahMs : params.ditMs;
      events.push({
        kind: 'tone',
        symbol: sym,
        on: true,
        startMs: cursorMs,
        endMs: cursorMs + durationMs,
        durationMs,
        tokenIndex: token.tokenIndex,
        symbolIndex: s,
      });
      cursorMs += durationMs;
    }
  }

  return {
    ok: true,
    schedule: {
      params,
      events,
      totalDurationMs: cursorMs,
      ditCount,
      dahCount,
      symbolCount: ditCount + dahCount,
    },
  };
}

/**
 * Finds the active timeline event at `elapsedMs` using binary search.
 * Returns null when `elapsedMs` is outside `[0, totalDurationMs)`.
 */
export function findActiveEvent(
  schedule: TimingSchedule,
  elapsedMs: number,
): TimingEvent | null {
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0 || elapsedMs >= schedule.totalDurationMs) {
    return null;
  }

  const { events } = schedule;
  let low = 0;
  let high = events.length - 1;

  while (low <= high) {
    const mid = (low + high) >> 1;
    const ev = events[mid];
    if (elapsedMs < ev.startMs) {
      high = mid - 1;
    } else if (elapsedMs >= ev.endMs) {
      low = mid + 1;
    } else {
      return ev;
    }
  }

  return null;
}

function writeAscii(view: DataView, offset: number, text: string): void {
  for (let i = 0; i < text.length; i++) {
    view.setUint8(offset + i, text.charCodeAt(i));
  }
}

/**
 * Generates a 16-bit mono PCM WAV file from a Morse timing schedule with
 * raised-cosine attack/release ramps on each tone element to prevent key clicks.
 * `volume` is a normalized linear amplitude in `[0, 1]`.
 */
export function generateMorseWav(
  schedule: TimingSchedule,
  frequencyHz: number,
  volume: number,
  sampleRate = DEFAULT_SAMPLE_RATE,
  rampMs = DEFAULT_RAMP_MS,
): WavResult {
  if (!Number.isFinite(frequencyHz) || frequencyHz < MIN_FREQUENCY_HZ || frequencyHz > MAX_FREQUENCY_HZ) {
    return { ok: false, error: 'invalid_frequency' };
  }
  if (!Number.isFinite(volume) || volume < 0 || volume > 1) {
    return { ok: false, error: 'invalid_volume' };
  }
  if (!Number.isInteger(sampleRate) || sampleRate < 8000 || sampleRate > 96000) {
    return { ok: false, error: 'invalid_sample_rate' };
  }
  if (schedule.events.length === 0 || schedule.totalDurationMs <= 0) {
    return { ok: false, error: 'empty_schedule' };
  }

  const durationSec = schedule.totalDurationMs / 1000;
  if (durationSec > MAX_WAV_DURATION_SEC) {
    return { ok: false, error: 'wav_too_long' };
  }

  const numChannels = 1;
  const bitsPerSample = 16;
  const bytesPerSample = bitsPerSample / 8;
  const sampleCount = Math.max(1, Math.round(durationSec * sampleRate));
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

  const safeRampMs = Number.isFinite(rampMs) && rampMs > 0 ? rampMs : DEFAULT_RAMP_MS;
  const angularFreq = (2 * Math.PI * frequencyHz) / sampleRate;

  for (const ev of schedule.events) {
    if (!ev.on) continue;

    const startSample = Math.max(0, Math.round((ev.startMs / 1000) * sampleRate));
    const endSample = Math.min(sampleCount, Math.round((ev.endMs / 1000) * sampleRate));
    const toneLen = endSample - startSample;
    if (toneLen <= 0) continue;

    const rampSamples = Math.min(
      Math.floor(toneLen / 2),
      Math.max(1, Math.round((safeRampMs / 1000) * sampleRate)),
    );

    for (let k = 0; k < toneLen; k++) {
      let env = 1;
      if (toneLen === 1) {
        env = 0;
      } else if (k < rampSamples) {
        env = 0.5 * (1 - Math.cos((Math.PI * k) / rampSamples));
      } else if (k >= toneLen - rampSamples) {
        const tailIdx = toneLen - 1 - k;
        env = 0.5 * (1 - Math.cos((Math.PI * tailIdx) / rampSamples));
      }

      const raw = Math.sin(angularFreq * k) * volume * env;
      const clamped = Math.max(-1, Math.min(1, raw));
      const int16 = Math.max(
        -32768,
        Math.min(32767, Math.round(clamped < 0 ? clamped * 32768 : clamped * 32767)),
      );
      view.setInt16(44 + (startSample + k) * 2, int16, true);
    }
  }

  return {
    ok: true,
    bytes: new Uint8Array(buffer),
    sampleCount,
    byteLength,
    durationSec,
  };
}

/**
 * Formats a concise human-readable filename for downloaded Morse WAV files.
 */
export function formatMorseWavFilename(charWpm: number, frequencyHz: number): string {
  const wpm = Math.round(charWpm);
  const hz = Math.round(frequencyHz);
  return `morse-code-${wpm}wpm-${hz}hz.wav`;
}
