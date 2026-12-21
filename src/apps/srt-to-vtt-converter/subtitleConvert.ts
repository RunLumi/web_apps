export const MAX_INPUT_BYTES = 2 * 1024 * 1024;
export const MIN_SHIFT_MS = -3_600_000;
export const MAX_SHIFT_MS = 3_600_000;
export const FAST_CPS_THRESHOLD = 20;
export const MAX_PREVIEW_CUES = 100;

export type OutputFormat = 'vtt' | 'plain' | 'timestamped' | 'csv' | 'json';
export type VttAlign = 'none' | 'start' | 'center' | 'end';
export type PlainMode = 'paragraphs' | 'lines';
export type TsBracketStyle = 'square' | 'paren' | 'bare' | 'dash';

export type ConvertOptions = {
  stripTags: boolean;
  shiftMs: number;
  renumber: boolean;
  mergeAdjacentDuplicates: boolean;
  dropEmpty: boolean;
  collapseMultiline: boolean;
  // WebVTT options
  vttIncludeCueIds: boolean;
  vttNoteHeader: string;
  vttAlign: VttAlign;
  vttLinePos: string;
  // Plain TXT options
  plainMode: PlainMode;
  plainSpeakerBreaks: boolean;
  // Timestamped TXT options
  tsBracketStyle: TsBracketStyle;
  tsShowMillis: boolean;
};

export const DEFAULT_OPTIONS: ConvertOptions = {
  stripTags: true,
  shiftMs: 0,
  renumber: true,
  mergeAdjacentDuplicates: false,
  dropEmpty: true,
  collapseMultiline: false,
  vttIncludeCueIds: true,
  vttNoteHeader: '',
  vttAlign: 'none',
  vttLinePos: '',
  plainMode: 'paragraphs',
  plainSpeakerBreaks: true,
  tsBracketStyle: 'square',
  tsShowMillis: false,
};

export type ConvertErrorCode =
  | 'empty_input'
  | 'input_too_large'
  | 'invalid_shift'
  | 'invalid_vtt_line'
  | 'no_valid_cues';

export type WarningKind =
  | 'malformed_block'
  | 'invalid_timestamp'
  | 'invalid_range'
  | 'missing_text'
  | 'timestamp_clamped'
  | 'overlap'
  | 'fast_reading';

export type CueWarning = {
  line: number;
  kind: WarningKind;
  detail?: string;
};

export type SubtitleCue = {
  index: number;
  originalId: string | null;
  sourceLine: number;
  startMs: number;
  endMs: number;
  durationMs: number;
  text: string;
  chars: number;
  words: number;
  cps: number;
  isFast: boolean;
  isOverlapping: boolean;
};

export type QaMetrics = {
  inputCues: number;
  totalCues: number;
  totalDurationMs: number;
  words: number;
  chars: number;
  avgCps: number;
  fastCueCount: number;
  overlapCount: number;
  malformedCount: number;
  clampedCount: number;
  emptyDroppedCount: number;
  mergedCount: number;
  tagsStrippedCount: number;
};

export type ConversionOutputs = {
  vtt: string;
  plain: string;
  timestamped: string;
  csv: string;
  json: string;
};

export type ConversionSuccess = {
  ok: true;
  cues: SubtitleCue[];
  outputs: ConversionOutputs;
  metrics: QaMetrics;
  warnings: CueWarning[];
  hadBom: boolean;
};

export type ConversionFailure = {
  ok: false;
  error: ConvertErrorCode;
  warnings: CueWarning[];
};

export type ConversionResult = ConversionSuccess | ConversionFailure;

export const SAMPLE_SRT = [
  '1',
  '00:00:00,500 --> 00:00:04,500',
  '{\\an8}Maya: Welcome back to <i>Field Notes</i>.',
  'Today we tour the rooftop solar grid.',
  '',
  '2',
  '00:00:04,800 --> 00:00:09,000',
  'David: Each panel converts sunlight cleanly',
  'and stores reserve power below.',
  '',
  '3',
  '00:00:08,800 --> 00:00:10,600',
  'Maya: That quick burst handles cloud cover during peak evening demand seamlessly.',
  '',
  '4',
  '00:00:11,000 --> 00:00:15,000',
  'David: <b>Battery health</b> stays steady around ninety percent year round.',
  '',
  '5',
  '00:00:15,400 --> 00:00:19,200',
  'David: <b>Battery health</b> stays steady around ninety percent year round.',
  '',
  '6',
  '00:00:19,500 --> 00:00:24,000',
  "Maya: Subscribe for next week's breakdown of urban microgrids.",
].join('\n');

const TIMING_ARROW_RE = /^(.+?)\s*-->\s*(.+?)(?:\s+.*)?$/;
const FULL_TS_RE = /^(\d{1,3}):([0-5]\d):([0-5]\d)(?:[,.](\d{1,3}))?$/;
const SHORT_TS_RE = /^([0-5]?\d):([0-5]\d)(?:[,.](\d{1,3}))?$/;
const INDEX_LINE_RE = /^\d+$/;
const SSA_TAG_RE = /\{\\[^}]*\}/g;
const HTML_TAG_RE = /<\/?(?:[a-zA-Z][a-zA-Z0-9:-]*)(?:\s[^>]*)?\/?>/g;
const SPEAKER_LINE_RE = /^(?:[A-Z\p{L}][\p{L}\p{N} .'-]{0,28}:|>>\s*|-\s+)/u;
const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

export function parseTimestampMs(raw: string): number | null {
  const token = raw.trim();
  const fullMatch = FULL_TS_RE.exec(token);
  if (fullMatch) {
    const hours = Number(fullMatch[1]);
    const mins = Number(fullMatch[2]);
    const secs = Number(fullMatch[3]);
    const msRaw = fullMatch[4] ?? '0';
    const ms = Number(msRaw.padEnd(3, '0'));
    return ((hours * 60 + mins) * 60 + secs) * 1000 + ms;
  }

  const shortMatch = SHORT_TS_RE.exec(token);
  if (shortMatch) {
    const mins = Number(shortMatch[1]);
    const secs = Number(shortMatch[2]);
    const msRaw = shortMatch[3] ?? '0';
    const ms = Number(msRaw.padEnd(3, '0'));
    return (mins * 60 + secs) * 1000 + ms;
  }

  return null;
}

export function formatTimestamp(ms: number, separator: '.' | ',' = '.'): string {
  const safe = Math.max(0, Math.round(ms));
  const hours = Math.floor(safe / 3_600_000);
  const mins = Math.floor((safe % 3_600_000) / 60_000);
  const secs = Math.floor((safe % 60_000) / 1000);
  const millis = safe % 1000;
  return (
    `${String(hours).padStart(2, '0')}:` +
    `${String(mins).padStart(2, '0')}:` +
    `${String(secs).padStart(2, '0')}` +
    `${separator}${String(millis).padStart(3, '0')}`
  );
}

export function formatShortClock(ms: number, showMillis = false): string {
  const safe = Math.max(0, Math.round(ms));
  const hours = Math.floor(safe / 3_600_000);
  const mins = Math.floor((safe % 3_600_000) / 60_000);
  const secs = Math.floor((safe % 60_000) / 1000);
  const millis = safe % 1000;
  const base =
    `${String(hours).padStart(2, '0')}:` +
    `${String(mins).padStart(2, '0')}:` +
    `${String(secs).padStart(2, '0')}`;
  return showMillis ? `${base}.${String(millis).padStart(3, '0')}` : base;
}

function measureTextChars(text: string): number {
  return text.replace(/\n/g, '').length;
}

function measureWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  const parts: string[] = trimmed.split(/\s+/).filter((p) => p.length > 0);
  return parts.length;
}

function roundOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

function computeCps(chars: number, durationMs: number): number {
  if (durationMs <= 0) return chars > 0 ? 99.9 : 0;
  return roundOneDecimal(chars / (durationMs / 1000));
}

function stripStylingTags(text: string): { text: string; stripped: number } {
  let stripped = 0;
  let cleaned = text.replace(SSA_TAG_RE, () => {
    stripped += 1;
    return '';
  });
  cleaned = cleaned.replace(HTML_TAG_RE, () => {
    stripped += 1;
    return '';
  });
  cleaned = cleaned
    .split('\n')
    .map((line) => line.replace(/[ \t]{2,}/g, ' ').trim())
    .join('\n')
    .trim();
  return { text: cleaned, stripped };
}

function collapseLines(text: string): string {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .join(' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function normalizeTextForComparison(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

function utf8ByteLength(text: string): number {
  return new TextEncoder().encode(text).byteLength;
}

export function validateVttLinePos(raw: string): string | null | 'invalid' {
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  const normalized = trimmed.endsWith('%') ? trimmed.slice(0, -1).trim() : trimmed;
  if (!/^\d+(?:\.\d+)?$/.test(normalized)) return 'invalid';
  const numeric = Number(normalized);
  if (!Number.isFinite(numeric) || numeric < 0 || numeric > 100) return 'invalid';
  return `${numeric}%`;
}

function escapeCsvCell(raw: string, neutralizeFormula: boolean): string {
  let value = raw;
  if (neutralizeFormula && FORMULA_PREFIX_RE.test(value)) {
    value = `'${value}`;
  }
  const needsQuotes = /[",\r\n]/.test(value);
  if (!needsQuotes) return value;
  return `"${value.replace(/"/g, '""')}"`;
}

function buildCsv(cues: readonly SubtitleCue[]): string {
  const header = 'Index,Start,End,Duration_s,Chars,CPS,Text';
  const rows: string[] = [header];
  for (const cue of cues) {
    const durationSec = (cue.durationMs / 1000).toFixed(3);
    const singleLineText = cue.text.replace(/\r?\n/g, ' ');
    rows.push(
      [
        String(cue.index),
        escapeCsvCell(formatTimestamp(cue.startMs, ','), false),
        escapeCsvCell(formatTimestamp(cue.endMs, ','), false),
        durationSec,
        String(cue.chars),
        cue.cps.toFixed(1),
        escapeCsvCell(singleLineText, true),
      ].join(','),
    );
  }
  return rows.join('\n');
}

function buildVtt(
  cues: readonly SubtitleCue[],
  options: ConvertOptions,
  validatedLinePos: string | null,
): string {
  const lines: string[] = ['WEBVTT'];

  const cleanNote = options.vttNoteHeader
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.replace(/-->/g, '->').trimEnd())
    .filter((line) => line.trim().length > 0);

  if (cleanNote.length > 0) {
    lines.push('');
    lines.push('NOTE');
    for (const noteLine of cleanNote) {
      lines.push(noteLine);
    }
  }

  const settingsParts: string[] = [];
  if (options.vttAlign !== 'none') {
    settingsParts.push(`align:${options.vttAlign}`);
  }
  if (validatedLinePos !== null) {
    settingsParts.push(`line:${validatedLinePos}`);
  }
  const settingsSuffix = settingsParts.length > 0 ? ` ${settingsParts.join(' ')}` : '';

  for (const cue of cues) {
    lines.push('');
    if (options.vttIncludeCueIds) {
      lines.push(String(cue.index));
    }
    lines.push(
      `${formatTimestamp(cue.startMs, '.')} --> ${formatTimestamp(cue.endMs, '.')}${settingsSuffix}`,
    );
    if (cue.text.length > 0) {
      lines.push(cue.text);
    }
  }

  return lines.join('\n');
}

function startsWithSpeaker(text: string): boolean {
  const firstLine = text.split('\n')[0]?.trim() ?? '';
  return SPEAKER_LINE_RE.test(firstLine);
}

function buildPlainText(cues: readonly SubtitleCue[], options: ConvertOptions): string {
  if (cues.length === 0) return '';

  const nonEmpty: SubtitleCue[] = cues.filter((c) => c.text.trim().length > 0);
  if (nonEmpty.length === 0) return '';

  if (options.plainMode === 'lines') {
    return nonEmpty.map((c) => collapseLines(c.text)).join('\n');
  }

  // Flowing paragraphs with optional speaker-change breaks
  const paragraphs: string[] = [];
  let current: string[] = [];

  for (const cue of nonEmpty) {
    const flat = collapseLines(cue.text);
    if (!flat) continue;

    if (
      current.length > 0 &&
      options.plainSpeakerBreaks &&
      startsWithSpeaker(cue.text)
    ) {
      paragraphs.push(current.join(' '));
      current = [flat];
    } else {
      current.push(flat);
    }
  }

  if (current.length > 0) {
    paragraphs.push(current.join(' '));
  }

  return paragraphs.join('\n\n');
}

function formatBracketedTimestamp(
  ms: number,
  style: TsBracketStyle,
  showMillis: boolean,
): string {
  const clock = formatShortClock(ms, showMillis);
  switch (style) {
    case 'square':
      return `[${clock}] `;
    case 'paren':
      return `(${clock}) `;
    case 'bare':
      return `${clock} `;
    case 'dash':
      return `${clock} - `;
  }
}

function buildTimestampedText(cues: readonly SubtitleCue[], options: ConvertOptions): string {
  const lines: string[] = [];
  for (const cue of cues) {
    const flat = collapseLines(cue.text);
    if (!flat) continue;
    const prefix = formatBracketedTimestamp(cue.startMs, options.tsBracketStyle, options.tsShowMillis);
    lines.push(`${prefix}${flat}`);
  }
  return lines.join('\n');
}

function buildJson(cues: readonly SubtitleCue[]): string {
  const payload = cues.map((cue) => ({
    index: cue.index,
    startMs: cue.startMs,
    endMs: cue.endMs,
    durationMs: cue.durationMs,
    text: cue.text,
    cps: cue.cps,
  }));
  return JSON.stringify(payload, null, 2);
}

type RawCue = {
  originalId: string | null;
  sourceLine: number;
  startMs: number;
  endMs: number;
  text: string;
};

/**
 * Tolerant line-based SRT parser that handles missing blank lines between cues,
 * UTF-8 BOM, CRLF/CR/LF, comma/dot milliseconds, and collects line-numbered warnings.
 */
function parseSrtBlocks(normalizedInput: string): {
  rawCues: RawCue[];
  warnings: CueWarning[];
  malformedCount: number;
} {
  const lines = normalizedInput.split('\n');
  const rawCues: RawCue[] = [];
  const warnings: CueWarning[] = [];
  let malformedCount = 0;

  let i = 0;
  // Skip optional WEBVTT header if someone pastes one accidentally
  while (i < lines.length && lines[i].trim() === '') i += 1;

  while (i < lines.length) {
    const trimmed = lines[i].trim();
    if (trimmed === '') {
      i += 1;
      continue;
    }

    let originalId: string | null = null;
    let timingLineIndex = i;
    let startLineNumber = i + 1;

    // Look for timing arrow on this line OR the very next line (when preceded by an index/ID)
    if (TIMING_ARROW_RE.test(trimmed)) {
      timingLineIndex = i;
      startLineNumber = i + 1;
    } else if (i + 1 < lines.length && TIMING_ARROW_RE.test(lines[i + 1].trim())) {
      originalId = trimmed;
      timingLineIndex = i + 1;
      startLineNumber = i + 1;
    } else {
      // Stray text block without a timing line — consume until blank line or next cue header
      const orphanLine = i + 1;
      const snippet = trimmed.slice(0, 60);
      warnings.push({
        line: orphanLine,
        kind: 'malformed_block',
        detail: snippet,
      });
      malformedCount += 1;
      i += 1;
      while (i < lines.length && lines[i].trim() !== '') {
        const nextTrimmed = lines[i].trim();
        if (
          TIMING_ARROW_RE.test(nextTrimmed) ||
          (INDEX_LINE_RE.test(nextTrimmed) &&
            i + 1 < lines.length &&
            TIMING_ARROW_RE.test(lines[i + 1].trim()))
        ) {
          break;
        }
        i += 1;
      }
      continue;
    }

    const timingMatch = TIMING_ARROW_RE.exec(lines[timingLineIndex].trim());
    const timingLineNumber = timingLineIndex + 1;
    const rawStart = timingMatch?.[1] ?? '';
    const rawEnd = timingMatch?.[2] ?? '';
    const startMs = parseTimestampMs(rawStart);
    const endMs = parseTimestampMs(rawEnd);

    // Move past timing line and collect cue text lines tolerating missing blank lines
    i = timingLineIndex + 1;
    const textLines: string[] = [];

    while (i < lines.length) {
      const currentRaw = lines[i];
      const currentTrimmed = currentRaw.trim();
      if (currentTrimmed === '') {
        i += 1;
        break;
      }

      // Missing blank line detection: if current line is a numeric cue ID
      // immediately followed by a valid timing arrow line, stop this cue here.
      if (
        textLines.length > 0 &&
        INDEX_LINE_RE.test(currentTrimmed) &&
        i + 1 < lines.length &&
        TIMING_ARROW_RE.test(lines[i + 1].trim())
      ) {
        break;
      }

      // Missing blank line detection: direct timing line without numeric ID
      if (textLines.length > 0 && TIMING_ARROW_RE.test(currentTrimmed)) {
        break;
      }

      textLines.push(currentRaw.replace(/\s+$/, ''));
      i += 1;
    }

    if (startMs === null || endMs === null) {
      warnings.push({
        line: timingLineNumber,
        kind: 'invalid_timestamp',
        detail: lines[timingLineIndex].trim().slice(0, 60),
      });
      malformedCount += 1;
      continue;
    }

    if (endMs <= startMs) {
      warnings.push({
        line: timingLineNumber,
        kind: 'invalid_range',
        detail: `${rawStart.trim()} --> ${rawEnd.trim()}`,
      });
      malformedCount += 1;
      continue;
    }

    const cueText = textLines.join('\n').trim();
    rawCues.push({
      originalId,
      sourceLine: startLineNumber,
      startMs,
      endMs,
      text: cueText,
    });
  }

  return { rawCues, warnings, malformedCount };
}

export function convertSrt(
  rawInput: string,
  partialOptions?: Partial<ConvertOptions>,
): ConversionResult {
  const options: ConvertOptions = { ...DEFAULT_OPTIONS, ...partialOptions };

  if (utf8ByteLength(rawInput) > MAX_INPUT_BYTES) {
    return { ok: false, error: 'input_too_large', warnings: [] };
  }

  const hadBom = rawInput.startsWith('\uFEFF');
  const withoutBom = hadBom ? rawInput.slice(1) : rawInput;
  const normalized = withoutBom.replace(/\r\n?/g, '\n');

  if (normalized.trim().length === 0) {
    return { ok: false, error: 'empty_input', warnings: [] };
  }

  if (
    !Number.isFinite(options.shiftMs) ||
    options.shiftMs < MIN_SHIFT_MS ||
    options.shiftMs > MAX_SHIFT_MS
  ) {
    return { ok: false, error: 'invalid_shift', warnings: [] };
  }

  const validatedLinePos = validateVttLinePos(options.vttLinePos);
  if (validatedLinePos === 'invalid') {
    return { ok: false, error: 'invalid_vtt_line', warnings: [] };
  }

  const { rawCues, warnings, malformedCount } = parseSrtBlocks(normalized);
  if (rawCues.length === 0) {
    return { ok: false, error: 'no_valid_cues', warnings };
  }

  const shiftDelta = Math.round(options.shiftMs);
  let clampedCount = 0;
  let emptyDroppedCount = 0;
  let mergedCount = 0;
  let tagsStrippedCount = 0;

  const processed: RawCue[] = [];

  for (const cue of rawCues) {
    let text = cue.text;
    if (options.stripTags) {
      const strippedResult = stripStylingTags(text);
      text = strippedResult.text;
      tagsStrippedCount += strippedResult.stripped;
    }

    if (options.collapseMultiline) {
      text = collapseLines(text);
    }

    if (text.trim().length === 0) {
      if (options.dropEmpty) {
        emptyDroppedCount += 1;
        warnings.push({
          line: cue.sourceLine,
          kind: 'missing_text',
          detail: cue.originalId ?? formatTimestamp(cue.startMs, ','),
        });
        continue;
      }
      warnings.push({
        line: cue.sourceLine,
        kind: 'missing_text',
        detail: cue.originalId ?? formatTimestamp(cue.startMs, ','),
      });
    }

    let startMs = cue.startMs + shiftDelta;
    let endMs = cue.endMs + shiftDelta;

    if (startMs < 0) {
      startMs = 0;
      clampedCount += 1;
      warnings.push({
        line: cue.sourceLine,
        kind: 'timestamp_clamped',
        detail: formatTimestamp(cue.startMs, ','),
      });
    }
    if (endMs <= startMs) {
      endMs = startMs + Math.max(1, cue.endMs - cue.startMs);
    }

    if (options.mergeAdjacentDuplicates && processed.length > 0) {
      const prev = processed[processed.length - 1];
      const prevNorm = normalizeTextForComparison(prev.text);
      const currNorm = normalizeTextForComparison(text);
      if (prevNorm.length > 0 && prevNorm === currNorm) {
        prev.endMs = Math.max(prev.endMs, endMs);
        mergedCount += 1;
        continue;
      }
    }

    processed.push({
      originalId: cue.originalId,
      sourceLine: cue.sourceLine,
      startMs,
      endMs,
      text,
    });
  }

  if (processed.length === 0) {
    return { ok: false, error: 'no_valid_cues', warnings };
  }

  const finalCues: SubtitleCue[] = [];
  let overlapCount = 0;
  let fastCueCount = 0;
  let totalWords = 0;
  let totalChars = 0;
  let totalActiveDurationMs = 0;
  let maxEndMs = 0;

  for (let idx = 0; idx < processed.length; idx += 1) {
    const item = processed[idx];
    const parsedNum =
      item.originalId && INDEX_LINE_RE.test(item.originalId) ? Number(item.originalId) : idx + 1;
    const index = options.renumber ? idx + 1 : parsedNum;
    const durationMs = Math.max(0, item.endMs - item.startMs);
    const chars = measureTextChars(item.text);
    const words = measureWords(item.text);
    const cps = computeCps(chars, durationMs);
    const isFast = cps > FAST_CPS_THRESHOLD;
    const prev = idx > 0 ? processed[idx - 1] : null;
    const isOverlapping = prev !== null && item.startMs < prev.endMs;

    if (isOverlapping) {
      overlapCount += 1;
      warnings.push({
        line: item.sourceLine,
        kind: 'overlap',
        detail: `${formatTimestamp(item.startMs, ',')} < ${formatTimestamp(prev.endMs, ',')}`,
      });
    }

    if (isFast) {
      fastCueCount += 1;
      warnings.push({
        line: item.sourceLine,
        kind: 'fast_reading',
        detail: `${cps.toFixed(1)} CPS`,
      });
    }

    totalWords += words;
    totalChars += chars;
    totalActiveDurationMs += durationMs;
    if (item.endMs > maxEndMs) maxEndMs = item.endMs;

    finalCues.push({
      index,
      originalId: item.originalId,
      sourceLine: item.sourceLine,
      startMs: item.startMs,
      endMs: item.endMs,
      durationMs,
      text: item.text,
      chars,
      words,
      cps,
      isFast,
      isOverlapping,
    });
  }

  const avgCps =
    totalActiveDurationMs > 0
      ? roundOneDecimal(totalChars / (totalActiveDurationMs / 1000))
      : 0;

  const outputs: ConversionOutputs = {
    vtt: buildVtt(finalCues, options, validatedLinePos),
    plain: buildPlainText(finalCues, options),
    timestamped: buildTimestampedText(finalCues, options),
    csv: buildCsv(finalCues),
    json: buildJson(finalCues),
  };

  return {
    ok: true,
    cues: finalCues,
    outputs,
    metrics: {
      inputCues: rawCues.length,
      totalCues: finalCues.length,
      totalDurationMs: maxEndMs,
      words: totalWords,
      chars: totalChars,
      avgCps,
      fastCueCount,
      overlapCount,
      malformedCount,
      clampedCount,
      emptyDroppedCount,
      mergedCount,
      tagsStrippedCount,
    },
    warnings,
    hadBom,
  };
}

export function getFormatMeta(format: OutputFormat): { ext: string; mime: string } {
  switch (format) {
    case 'vtt':
      return { ext: 'vtt', mime: 'text/vtt' };
    case 'plain':
      return { ext: 'txt', mime: 'text/plain' };
    case 'timestamped':
      return { ext: 'txt', mime: 'text/plain' };
    case 'csv':
      return { ext: 'csv', mime: 'text/csv' };
    case 'json':
      return { ext: 'json', mime: 'application/json' };
  }
}
