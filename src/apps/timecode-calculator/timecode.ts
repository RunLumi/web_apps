import type { CsvLayout } from '../../lib/i18n/format';

export type FrameRateId =
  | '23.976'
  | '24'
  | '25'
  | '29.97-ndf'
  | '29.97-df'
  | '30'
  | '50'
  | '59.94-ndf'
  | '59.94-df'
  | '60'
  | '120';

export type FrameRateSpec = {
  id: FrameRateId;
  rateNum: number;
  rateDen: number;
  nominalFps: number;
  dropFrame: boolean;
  dropFrames: number;
  separator: ':' | ';';
  frameDigits: 2 | 3;
};

export type CalculatorMode = 'calc' | 'convert' | 'sum';
export type BinaryOp = 'add' | 'subtract';
export type ConvertSource = 'timecode' | 'frames' | 'seconds';

export type TimecodeParts = {
  hours: number;
  minutes: number;
  seconds: number;
  frames: number;
};

export type TimecodeErrorCode =
  | 'emptyInput'
  | 'invalidFormat'
  | 'negativeNotAllowed'
  | 'invalidHours'
  | 'invalidMinutes'
  | 'invalidSeconds'
  | 'invalidFrameNumber'
  | 'invalidDropFrame'
  | 'invalidNumber'
  | 'overflow'
  | 'emptyList'
  | 'tooManyClips'
  | 'invalidFrameRate';

export type TimecodeError = {
  code: TimecodeErrorCode;
  rateId?: FrameRateId;
  nominalFps?: number;
  dropFrames?: number;
  line?: number;
  /** Which Add / Subtract field failed. That mode has no lines to number. */
  field?: 'a' | 'b';
  input?: string;
};

export type Result<T> = { ok: true; value: T } | { ok: false; error: TimecodeError };

export type ParsedTimecode = {
  parts: TimecodeParts;
  totalFrames: number;
  canonical: string;
  realSeconds: number;
  wallClock: string;
  nominalSeconds: number;
  driftSeconds: number;
  rate: FrameRateSpec;
};

export type BinaryResult = {
  op: BinaryOp;
  a: ParsedTimecode;
  b: ParsedTimecode;
  signedFrames: number;
  absFrames: number;
  isNegative: boolean;
  resultTimecode: string;
  absTimecode: string;
  realSeconds: number;
  signedRealSeconds: number;
  wallClock: string;
  rate: FrameRateSpec;
};

export type ConversionResult = {
  source: ConvertSource;
  totalFrames: number;
  canonical: string;
  parts: TimecodeParts;
  realSeconds: number;
  wallClock: string;
  nominalSeconds: number;
  driftSeconds: number;
  rate: FrameRateSpec;
};

export type CrossFpsRow = {
  rate: FrameRateSpec;
  sameDurationFrames: number;
  sameDurationTimecode: string;
  sameDurationRealSeconds: number;
  sameFramesTimecode: string;
  sameFramesRealSeconds: number;
  sameFramesDeltaSeconds: number;
};

export type ClipEntry = {
  line: number;
  input: string;
  canonical: string;
  frames: number;
  realSeconds: number;
  wallClock: string;
};

export type SumClipsResult = {
  rate: FrameRateSpec;
  clipCount: number;
  clips: ClipEntry[];
  totalFrames: number;
  totalTimecode: string;
  totalRealSeconds: number;
  totalWallClock: string;
  averageFrames: number;
  averageTimecode: string;
  averageRealSeconds: number;
};

export const MAX_HOURS = 999;
export const MAX_CLIPS = 500;
export const MAX_SECONDS = (MAX_HOURS + 1) * 3600;

export const DEFAULT_RATE_ID: FrameRateId = '24';
export const DEFAULT_TIMECODE = '00:01:30:00';
export const DEFAULT_TC_A = '00:01:30:00';
export const DEFAULT_TC_B = '00:00:15:12';
export const DEFAULT_CLIP_LIST = '00:00:18:12\n00:00:42:06\n00:00:29:06';

export const FRAME_RATES: readonly FrameRateSpec[] = [
  {
    id: '23.976',
    rateNum: 24000,
    rateDen: 1001,
    nominalFps: 24,
    dropFrame: false,
    dropFrames: 0,
    separator: ':',
    frameDigits: 2,
  },
  {
    id: '24',
    rateNum: 24,
    rateDen: 1,
    nominalFps: 24,
    dropFrame: false,
    dropFrames: 0,
    separator: ':',
    frameDigits: 2,
  },
  {
    id: '25',
    rateNum: 25,
    rateDen: 1,
    nominalFps: 25,
    dropFrame: false,
    dropFrames: 0,
    separator: ':',
    frameDigits: 2,
  },
  {
    id: '29.97-ndf',
    rateNum: 30000,
    rateDen: 1001,
    nominalFps: 30,
    dropFrame: false,
    dropFrames: 0,
    separator: ':',
    frameDigits: 2,
  },
  {
    id: '29.97-df',
    rateNum: 30000,
    rateDen: 1001,
    nominalFps: 30,
    dropFrame: true,
    dropFrames: 2,
    separator: ';',
    frameDigits: 2,
  },
  {
    id: '30',
    rateNum: 30,
    rateDen: 1,
    nominalFps: 30,
    dropFrame: false,
    dropFrames: 0,
    separator: ':',
    frameDigits: 2,
  },
  {
    id: '50',
    rateNum: 50,
    rateDen: 1,
    nominalFps: 50,
    dropFrame: false,
    dropFrames: 0,
    separator: ':',
    frameDigits: 2,
  },
  {
    id: '59.94-ndf',
    rateNum: 60000,
    rateDen: 1001,
    nominalFps: 60,
    dropFrame: false,
    dropFrames: 0,
    separator: ':',
    frameDigits: 2,
  },
  {
    id: '59.94-df',
    rateNum: 60000,
    rateDen: 1001,
    nominalFps: 60,
    dropFrame: true,
    dropFrames: 4,
    separator: ';',
    frameDigits: 2,
  },
  {
    id: '60',
    rateNum: 60,
    rateDen: 1,
    nominalFps: 60,
    dropFrame: false,
    dropFrames: 0,
    separator: ':',
    frameDigits: 2,
  },
  {
    id: '120',
    rateNum: 120,
    rateDen: 1,
    nominalFps: 120,
    dropFrame: false,
    dropFrames: 0,
    separator: ':',
    frameDigits: 3,
  },
];

const RATE_MAP: ReadonlyMap<FrameRateId, FrameRateSpec> = new Map(
  FRAME_RATES.map((rate) => [rate.id, rate]),
);

export function getFrameRate(id: FrameRateId): FrameRateSpec | undefined {
  return RATE_MAP.get(id);
}

export function getExactFps(rate: FrameRateSpec): number {
  return rate.rateNum / rate.rateDen;
}

export function getMaxFrames(rate: FrameRateSpec): number {
  const maxParts: TimecodeParts = {
    hours: MAX_HOURS,
    minutes: 59,
    seconds: 59,
    frames: rate.nominalFps - 1,
  };
  return partsToFramesUnchecked(maxParts, rate);
}

function pad2(n: number): string {
  return String(Math.floor(n)).padStart(2, '0');
}

function padFrames(n: number, digits: 2 | 3): string {
  return String(Math.floor(n)).padStart(digits, '0');
}

function partsToFramesUnchecked(parts: TimecodeParts, rate: FrameRateSpec): number {
  const { hours, minutes, seconds, frames } = parts;
  const totalNominal =
    hours * 3600 * rate.nominalFps +
    minutes * 60 * rate.nominalFps +
    seconds * rate.nominalFps +
    frames;
  if (!rate.dropFrame) {
    return totalNominal;
  }
  const totalMinutes = hours * 60 + minutes;
  const dropped = rate.dropFrames * (totalMinutes - Math.floor(totalMinutes / 10));
  return totalNominal - dropped;
}

export function formatTimecodeParts(parts: TimecodeParts, rate: FrameRateSpec): string {
  const hh = pad2(parts.hours);
  const mm = pad2(parts.minutes);
  const ss = pad2(parts.seconds);
  const ff = padFrames(parts.frames, rate.frameDigits);
  return `${hh}:${mm}:${ss}${rate.separator}${ff}`;
}

export function framesToParts(totalFrames: number, rate: FrameRateSpec): TimecodeParts {
  const f = Math.max(0, Math.round(totalFrames));
  let adjusted = f;

  if (rate.dropFrame) {
    const framesPer10Min = rate.nominalFps * 600 - rate.dropFrames * 9;
    const framesPerMin = rate.nominalFps * 60 - rate.dropFrames;
    const d = Math.floor(f / framesPer10Min);
    const m = f % framesPer10Min;
    if (m < rate.dropFrames) {
      adjusted = f + rate.dropFrames * 9 * d;
    } else {
      adjusted =
        f +
        rate.dropFrames * 9 * d +
        rate.dropFrames * Math.floor((m - rate.dropFrames) / framesPerMin);
    }
  }

  const frames = adjusted % rate.nominalFps;
  const totalSeconds = Math.floor(adjusted / rate.nominalFps);
  const seconds = totalSeconds % 60;
  const totalMinutes = Math.floor(totalSeconds / 60);
  const minutes = totalMinutes % 60;
  const hours = Math.floor(totalMinutes / 60);

  return { hours, minutes, seconds, frames };
}

export function framesToTimecode(totalFrames: number, rate: FrameRateSpec): string {
  return formatTimecodeParts(framesToParts(totalFrames, rate), rate);
}

export function framesToRealSeconds(totalFrames: number, rate: FrameRateSpec): number {
  return (totalFrames * rate.rateDen) / rate.rateNum;
}

export function realSecondsToFrames(realSeconds: number, rate: FrameRateSpec): number {
  return Math.round((realSeconds * rate.rateNum) / rate.rateDen);
}

export function partsToNominalSeconds(parts: TimecodeParts, rate: FrameRateSpec): number {
  return parts.hours * 3600 + parts.minutes * 60 + parts.seconds + parts.frames / rate.nominalFps;
}

export function formatWallClock(seconds: number): string {
  const negative = seconds < 0;
  const totalMs = Math.round(Math.abs(seconds) * 1000);
  const ms = totalMs % 1000;
  const totalSec = Math.floor(totalMs / 1000);
  const ss = totalSec % 60;
  const totalMin = Math.floor(totalSec / 60);
  const mm = totalMin % 60;
  const hh = Math.floor(totalMin / 60);
  const prefix = negative ? '-' : '';
  return `${prefix}${pad2(hh)}:${pad2(mm)}:${pad2(ss)}.${String(ms).padStart(3, '0')}`;
}

export function validateParts(parts: TimecodeParts, rate: FrameRateSpec): TimecodeError | null {
  if (
    !Number.isInteger(parts.hours) ||
    !Number.isInteger(parts.minutes) ||
    !Number.isInteger(parts.seconds) ||
    !Number.isInteger(parts.frames)
  ) {
    return { code: 'invalidFormat', rateId: rate.id };
  }
  if (parts.hours < 0 || parts.hours > MAX_HOURS) {
    return { code: 'invalidHours', rateId: rate.id };
  }
  if (parts.minutes < 0 || parts.minutes > 59) {
    return { code: 'invalidMinutes', rateId: rate.id };
  }
  if (parts.seconds < 0 || parts.seconds > 59) {
    return { code: 'invalidSeconds', rateId: rate.id };
  }
  if (parts.frames < 0 || parts.frames >= rate.nominalFps) {
    return {
      code: 'invalidFrameNumber',
      rateId: rate.id,
      nominalFps: rate.nominalFps,
    };
  }
  if (
    rate.dropFrame &&
    parts.seconds === 0 &&
    parts.minutes % 10 !== 0 &&
    parts.frames < rate.dropFrames
  ) {
    return {
      code: 'invalidDropFrame',
      rateId: rate.id,
      nominalFps: rate.nominalFps,
      dropFrames: rate.dropFrames,
    };
  }
  return null;
}

const FULL_TC_REGEX = /^\d{1,3}[:;]\d{1,2}[:;]\d{1,2}[:;]\d{1,3}$/;
const SHORT_TC_REGEX = /^\d{1,2}[:;]\d{1,2}[:;]\d{1,3}$/;

export function parseTimecode(input: string, rateId: FrameRateId): Result<ParsedTimecode> {
  const rate = getFrameRate(rateId);
  if (!rate) {
    return { ok: false, error: { code: 'invalidFrameRate' } };
  }

  const trimmed = input.trim();
  if (!trimmed) {
    return { ok: false, error: { code: 'emptyInput', rateId } };
  }

  if (trimmed.startsWith('-') || trimmed.startsWith('\u2212')) {
    return { ok: false, error: { code: 'negativeNotAllowed', rateId, input: trimmed } };
  }

  let parts: TimecodeParts;
  if (FULL_TC_REGEX.test(trimmed)) {
    const tokens = trimmed.split(/[:;]/).map(Number);
    parts = {
      hours: tokens[0],
      minutes: tokens[1],
      seconds: tokens[2],
      frames: tokens[3],
    };
  } else if (SHORT_TC_REGEX.test(trimmed)) {
    const tokens = trimmed.split(/[:;]/).map(Number);
    parts = {
      hours: 0,
      minutes: tokens[0],
      seconds: tokens[1],
      frames: tokens[2],
    };
  } else {
    return { ok: false, error: { code: 'invalidFormat', rateId, input: trimmed } };
  }

  const validationError = validateParts(parts, rate);
  if (validationError) {
    return { ok: false, error: { ...validationError, input: trimmed } };
  }

  const totalFrames = partsToFramesUnchecked(parts, rate);
  const realSeconds = framesToRealSeconds(totalFrames, rate);
  const nominalSeconds = partsToNominalSeconds(parts, rate);

  return {
    ok: true,
    value: {
      parts,
      totalFrames,
      canonical: formatTimecodeParts(parts, rate),
      realSeconds,
      wallClock: formatWallClock(realSeconds),
      nominalSeconds,
      driftSeconds: realSeconds - nominalSeconds,
      rate,
    },
  };
}

export function convertFromTimecode(input: string, rateId: FrameRateId): Result<ConversionResult> {
  const parsed = parseTimecode(input, rateId);
  if (!parsed.ok) {
    return parsed;
  }
  const v = parsed.value;
  return {
    ok: true,
    value: {
      source: 'timecode',
      totalFrames: v.totalFrames,
      canonical: v.canonical,
      parts: v.parts,
      realSeconds: v.realSeconds,
      wallClock: v.wallClock,
      nominalSeconds: v.nominalSeconds,
      driftSeconds: v.driftSeconds,
      rate: v.rate,
    },
  };
}

export function convertFromFrames(rawFrames: number, rateId: FrameRateId): Result<ConversionResult> {
  const rate = getFrameRate(rateId);
  if (!rate) {
    return { ok: false, error: { code: 'invalidFrameRate' } };
  }
  if (!Number.isFinite(rawFrames) || !Number.isInteger(rawFrames)) {
    return { ok: false, error: { code: 'invalidNumber', rateId } };
  }
  if (rawFrames < 0) {
    return { ok: false, error: { code: 'negativeNotAllowed', rateId } };
  }
  if (rawFrames > getMaxFrames(rate)) {
    return { ok: false, error: { code: 'overflow', rateId } };
  }

  const parts = framesToParts(rawFrames, rate);
  const realSeconds = framesToRealSeconds(rawFrames, rate);
  const nominalSeconds = partsToNominalSeconds(parts, rate);

  return {
    ok: true,
    value: {
      source: 'frames',
      totalFrames: rawFrames,
      canonical: formatTimecodeParts(parts, rate),
      parts,
      realSeconds,
      wallClock: formatWallClock(realSeconds),
      nominalSeconds,
      driftSeconds: realSeconds - nominalSeconds,
      rate,
    },
  };
}

export function convertFromSeconds(rawSeconds: number, rateId: FrameRateId): Result<ConversionResult> {
  const rate = getFrameRate(rateId);
  if (!rate) {
    return { ok: false, error: { code: 'invalidFrameRate' } };
  }
  if (!Number.isFinite(rawSeconds)) {
    return { ok: false, error: { code: 'invalidNumber', rateId } };
  }
  if (rawSeconds < 0) {
    return { ok: false, error: { code: 'negativeNotAllowed', rateId } };
  }
  if (rawSeconds > MAX_SECONDS) {
    return { ok: false, error: { code: 'overflow', rateId } };
  }

  const totalFrames = realSecondsToFrames(rawSeconds, rate);
  if (totalFrames > getMaxFrames(rate)) {
    return { ok: false, error: { code: 'overflow', rateId } };
  }

  const parts = framesToParts(totalFrames, rate);
  const actualRealSeconds = framesToRealSeconds(totalFrames, rate);
  const nominalSeconds = partsToNominalSeconds(parts, rate);

  return {
    ok: true,
    value: {
      source: 'seconds',
      totalFrames,
      canonical: formatTimecodeParts(parts, rate),
      parts,
      realSeconds: actualRealSeconds,
      wallClock: formatWallClock(actualRealSeconds),
      nominalSeconds,
      driftSeconds: actualRealSeconds - nominalSeconds,
      rate,
    },
  };
}

export function calculateBinary(
  tcA: string,
  tcB: string,
  op: BinaryOp,
  rateId: FrameRateId,
): Result<BinaryResult> {
  const rate = getFrameRate(rateId);
  if (!rate) {
    return { ok: false, error: { code: 'invalidFrameRate' } };
  }

  const parsedA = parseTimecode(tcA, rateId);
  if (!parsedA.ok) {
    return { ok: false, error: { ...parsedA.error, field: 'a' } };
  }

  const parsedB = parseTimecode(tcB, rateId);
  if (!parsedB.ok) {
    return { ok: false, error: { ...parsedB.error, field: 'b' } };
  }

  const maxFrames = getMaxFrames(rate);
  const signedFrames =
    op === 'add'
      ? parsedA.value.totalFrames + parsedB.value.totalFrames
      : parsedA.value.totalFrames - parsedB.value.totalFrames;

  const absFrames = Math.abs(signedFrames);
  if (absFrames > maxFrames) {
    return { ok: false, error: { code: 'overflow', rateId } };
  }

  const isNegative = signedFrames < 0;
  const absTimecode = framesToTimecode(absFrames, rate);
  const resultTimecode = isNegative ? `-${absTimecode}` : absTimecode;
  const absRealSeconds = framesToRealSeconds(absFrames, rate);
  const signedRealSeconds = isNegative ? -absRealSeconds : absRealSeconds;

  return {
    ok: true,
    value: {
      op,
      a: parsedA.value,
      b: parsedB.value,
      signedFrames,
      absFrames,
      isNegative,
      resultTimecode,
      absTimecode,
      realSeconds: absRealSeconds,
      signedRealSeconds,
      wallClock: formatWallClock(signedRealSeconds),
      rate,
    },
  };
}

export function sumClipList(rawList: string, rateId: FrameRateId): Result<SumClipsResult> {
  const rate = getFrameRate(rateId);
  if (!rate) {
    return { ok: false, error: { code: 'invalidFrameRate' } };
  }

  const rawLines = rawList.split(/\r?\n/);
  const clips: ClipEntry[] = [];
  let totalFrames = 0;
  const maxFrames = getMaxFrames(rate);

  for (let i = 0; i < rawLines.length; i += 1) {
    const trimmed = rawLines[i].trim();
    if (!trimmed) continue;

    if (clips.length >= MAX_CLIPS) {
      return { ok: false, error: { code: 'tooManyClips', rateId } };
    }

    const parsed = parseTimecode(trimmed, rateId);
    if (!parsed.ok) {
      return {
        ok: false,
        error: {
          ...parsed.error,
          line: i + 1,
          input: trimmed,
        },
      };
    }

    totalFrames += parsed.value.totalFrames;
    if (totalFrames > maxFrames) {
      return { ok: false, error: { code: 'overflow', rateId, line: i + 1 } };
    }

    clips.push({
      line: i + 1,
      input: trimmed,
      canonical: parsed.value.canonical,
      frames: parsed.value.totalFrames,
      realSeconds: parsed.value.realSeconds,
      wallClock: parsed.value.wallClock,
    });
  }

  if (clips.length === 0) {
    return { ok: false, error: { code: 'emptyList', rateId } };
  }

  const totalRealSeconds = framesToRealSeconds(totalFrames, rate);
  const averageFrames = Math.round(totalFrames / clips.length);
  const averageRealSeconds = framesToRealSeconds(averageFrames, rate);

  return {
    ok: true,
    value: {
      rate,
      clipCount: clips.length,
      clips,
      totalFrames,
      totalTimecode: framesToTimecode(totalFrames, rate),
      totalRealSeconds,
      totalWallClock: formatWallClock(totalRealSeconds),
      averageFrames,
      averageTimecode: framesToTimecode(averageFrames, rate),
      averageRealSeconds,
    },
  };
}

export function buildCrossFpsTable(frames: number, sourceRateId: FrameRateId): CrossFpsRow[] {
  const sourceRate = getFrameRate(sourceRateId) ?? FRAME_RATES[1];
  const safeFrames = Math.max(0, Math.round(frames));
  const sourceRealSeconds = framesToRealSeconds(safeFrames, sourceRate);

  return FRAME_RATES.map((rate) => {
    const sameDurationFrames = realSecondsToFrames(sourceRealSeconds, rate);
    const sameDurationRealSeconds = framesToRealSeconds(sameDurationFrames, rate);
    const sameFramesRealSeconds = framesToRealSeconds(safeFrames, rate);

    return {
      rate,
      sameDurationFrames,
      sameDurationTimecode: framesToTimecode(sameDurationFrames, rate),
      sameDurationRealSeconds,
      sameFramesTimecode: framesToTimecode(safeFrames, rate),
      sameFramesRealSeconds,
      sameFramesDeltaSeconds: sameFramesRealSeconds - sourceRealSeconds,
    };
  });
}

export function formatCsvRow(
  fields: readonly string[],
  delimiter: CsvLayout['delimiter'] = ',',
): string {
  return fields
    .map((field) => {
      // A drop-frame timecode holds ';', so it needs quotes in a ';' file.
      if (field.includes(delimiter) || /["\n\r]/.test(field)) {
        return `"${field.replaceAll('"', '""')}"`;
      }
      return field;
    })
    .join(delimiter);
}

export function buildCrossFpsCsv(
  rows: readonly CrossFpsRow[],
  header: readonly string[],
  rateLabel: (id: FrameRateId) => string,
  layout: CsvLayout,
): string {
  if (rows.length === 0) return '';
  const lines = rows.map((row) =>
    formatCsvRow(
      [
        rateLabel(row.rate.id),
        row.sameDurationTimecode,
        String(row.sameDurationFrames),
        row.sameFramesTimecode,
        row.sameFramesRealSeconds.toFixed(3).replace('.', layout.decimal),
      ],
      layout.delimiter,
    ),
  );
  return [formatCsvRow(header, layout.delimiter), ...lines].join('\n');
}
