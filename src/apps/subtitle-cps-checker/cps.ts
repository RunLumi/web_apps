import type { CsvLayout } from '../../lib/i18n/format';

export type SubtitleFormat = 'srt' | 'vtt';

export type PresetId = 'netflix' | 'bbc' | 'youtube' | 'custom';

export type IssueCode =
  | 'too_fast'
  | 'line_too_long'
  | 'too_many_lines'
  | 'too_short'
  | 'too_long'
  | 'overlap'
  | 'gap_too_small';

export type ParseWarningCode =
  | 'missing_timing'
  | 'malformed_timestamp'
  | 'invalid_range'
  | 'empty_cue';

export type CpsErrorCode =
  | 'empty_input'
  | 'input_too_large'
  | 'no_valid_cues'
  | 'invalid_max_chars'
  | 'invalid_max_lines'
  | 'invalid_max_cps'
  | 'invalid_min_duration'
  | 'invalid_max_duration'
  | 'invalid_duration_order'
  | 'invalid_min_gap';

export type Thresholds = {
  maxCharsPerLine: number;
  maxLines: number;
  maxCps: number;
  minDurationMs: number;
  maxDurationMs: number;
  minGapMs: number;
};

export type PresetDefinition = Thresholds & {
  id: Exclude<PresetId, 'custom'>;
  /** Optional upper tolerance reference (e.g. Netflix 17 adult / 20 max). */
  absoluteMaxCps?: number;
};

export const MAX_INPUT_BYTES = 2 * 1024 * 1024;
export const MAX_CHARS_PER_LINE_LIMIT = 200;
export const MAX_LINES_LIMIT = 10;
export const MAX_CPS_LIMIT = 100;
export const MAX_DURATION_LIMIT_MS = 60000;
export const MAX_GAP_LIMIT_MS = 10000;

export const PRESETS: Record<Exclude<PresetId, 'custom'>, PresetDefinition> = {
  netflix: {
    id: 'netflix',
    maxCharsPerLine: 42,
    maxLines: 2,
    maxCps: 17,
    absoluteMaxCps: 20,
    minDurationMs: 833,
    maxDurationMs: 7000,
    minGapMs: 83,
  },
  bbc: {
    id: 'bbc',
    maxCharsPerLine: 37,
    maxLines: 2,
    maxCps: 17,
    minDurationMs: 1000,
    maxDurationMs: 6000,
    minGapMs: 80,
  },
  youtube: {
    id: 'youtube',
    maxCharsPerLine: 42,
    maxLines: 2,
    maxCps: 20,
    minDurationMs: 700,
    maxDurationMs: 7000,
    minGapMs: 0,
  },
};

export const SAMPLE_SRT = `1
00:00:01,000 --> 00:00:03,500
Welcome back to the studio.

2
00:00:04,000 --> 00:00:05,800
<i>We need to launch the satellite right now!</i>

3
00:00:06,200 --> 00:00:09,700
Copy that. Systems look good
on every ground station.

4
00:00:10,200 --> 00:00:14,700
Check the backup solar array alignment before we start the transfer.

5
00:00:15,200 --> 00:00:17,700
Solar arrays are locked. Ready.`;

export type ParsedCue = {
  index: number;
  startMs: number;
  endMs: number;
  rawText: string;
  cleanLines: string[];
};

export type ParseWarning = {
  block: number;
  code: ParseWarningCode;
};

export type CueIssue = {
  code: IssueCode;
  actual: number;
  limit: number;
  lineNumber?: number;
};

export type AnalyzedCue = ParsedCue & {
  durationMs: number;
  lineCount: number;
  lineLengths: number[];
  longestLine: number;
  charCount: number;
  cps: number;
  gapNextMs: number | null;
  issues: CueIssue[];
  ok: boolean;
};

export type CpsSummary = {
  totalCues: number;
  passingCues: number;
  failingCues: number;
  maxCps: number;
  avgCps: number;
  longestLine: number;
  complianceScore: number;
  issueCounts: Record<IssueCode, number>;
};

export type AnalyzeSuccess = {
  ok: true;
  format: SubtitleFormat;
  thresholds: Thresholds;
  cues: AnalyzedCue[];
  warnings: ParseWarning[];
  summary: CpsSummary;
  csv: string;
};

export type AnalyzeFailure = {
  ok: false;
  error: CpsErrorCode;
};

export type AnalyzeResult = AnalyzeSuccess | AnalyzeFailure;

const FLOAT_EPSILON = 1e-9;

const TIMING_ARROW = '-->';
const TIMESTAMP_RE = /^(?:(\d{1,3}):)?([0-5]\d):([0-5]\d)[,.](\d{1,3})$/;
// Markup tags and WebVTT inline timestamps only, so a literal "<3" stays counted.
const HTML_TAG_RE = /<(?:\/?[a-z][^<>]*|\/|(?:\d+:)?\d{2}:\d{2}\.\d{3})>/gi;
const ASS_TAG_RE = /\{\\[^}]*\}/g;
// Blocks end at an empty line. A run of lines that hold only spaces or tabs also ends a block when a
// cue follows it. BLANK_RUN_RE finds each run in one linear pass and CUE_AHEAD_RE checks the cue after
// it. A single regex with a lookahead backtracked quadratically on a long run of blank lines.
const BLANK_RUN_RE = /\n(?:[\t ]*\n)+/g;
const CUE_AHEAD_RE = /(?:[^\n]*\n)?[^\n]*-->/y;
const WEBVTT_HEADER_RE = /^WEBVTT(?:[\t ]|$)/i;
const WEBVTT_META_BLOCK_RE = /^(?:NOTE(?:[\t \n]|$)|STYLE\b|REGION\b)/i;

const textEncoder = new TextEncoder();

// Splits the text into blocks. A run that holds an empty line is always a break. A run of spaces or
// tabs is a break only when a cue follows it, the same rule the single regex applied before.
function splitCueBlocks(text: string): string[] {
  const separated = text.replace(BLANK_RUN_RE, (run: string, offset: number) => {
    if (run.includes('\n\n')) return '\n\n';
    CUE_AHEAD_RE.lastIndex = offset + run.length;
    return CUE_AHEAD_RE.test(text) ? '\n\n' : run;
  });
  return separated.split(/\n{2,}/);
}

export function utf8ByteLength(text: string): number {
  return textEncoder.encode(text).length;
}

export function normalizeNewlines(input: string): string {
  const withoutBom = input.startsWith('\uFEFF') ? input.slice(1) : input;
  return withoutBom.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
}

export function parseTimestampMs(raw: string): number | null {
  const token = raw.trim().split(/[\t ]+/)[0];
  if (!token) return null;
  const match = TIMESTAMP_RE.exec(token);
  if (!match) return null;

  const hours = match[1] ? Number(match[1]) : 0;
  const minutes = Number(match[2]);
  const seconds = Number(match[3]);
  const msText = match[4].padEnd(3, '0');
  const ms = Number(msText);

  if (
    !Number.isFinite(hours) ||
    !Number.isFinite(minutes) ||
    !Number.isFinite(seconds) ||
    !Number.isFinite(ms)
  ) {
    return null;
  }

  return ((hours * 60 + minutes) * 60 + seconds) * 1000 + ms;
}

export function formatTimestamp(ms: number, format: SubtitleFormat = 'srt'): string {
  const safeMs = Math.max(0, Math.round(ms));
  const hours = Math.floor(safeMs / 3_600_000);
  const minutes = Math.floor((safeMs % 3_600_000) / 60_000);
  const seconds = Math.floor((safeMs % 60_000) / 1000);
  const millis = safeMs % 1000;
  const sep = format === 'vtt' ? '.' : ',';
  return (
    String(hours).padStart(2, '0') +
    ':' +
    String(minutes).padStart(2, '0') +
    ':' +
    String(seconds).padStart(2, '0') +
    sep +
    String(millis).padStart(3, '0')
  );
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&(?:lrm|rlm);/gi, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&amp;/gi, '&');
}

export function stripSubtitleTags(text: string): string {
  const stripped = text.replace(ASS_TAG_RE, '').replace(HTML_TAG_RE, '');
  return decodeHtmlEntities(stripped);
}

// A reader sees a base letter with its combining accent, or an emoji with its skin-tone modifier,
// as one character. Count grapheme clusters where Intl.Segmenter exists, and code points otherwise.
const graphemeSegmenter =
  typeof Intl !== 'undefined' && 'Segmenter' in Intl
    ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    : null;

export function countDisplayedChars(text: string): number {
  return graphemeSegmenter
    ? Array.from(graphemeSegmenter.segment(text)).length
    : Array.from(text).length;
}

export function validateThresholds(thresholds: Thresholds): CpsErrorCode | null {
  if (
    !Number.isInteger(thresholds.maxCharsPerLine) ||
    thresholds.maxCharsPerLine < 1 ||
    thresholds.maxCharsPerLine > MAX_CHARS_PER_LINE_LIMIT
  ) {
    return 'invalid_max_chars';
  }
  if (
    !Number.isInteger(thresholds.maxLines) ||
    thresholds.maxLines < 1 ||
    thresholds.maxLines > MAX_LINES_LIMIT
  ) {
    return 'invalid_max_lines';
  }
  if (
    !Number.isFinite(thresholds.maxCps) ||
    thresholds.maxCps <= 0 ||
    thresholds.maxCps > MAX_CPS_LIMIT
  ) {
    return 'invalid_max_cps';
  }
  if (
    !Number.isFinite(thresholds.minDurationMs) ||
    thresholds.minDurationMs < 0 ||
    thresholds.minDurationMs > MAX_DURATION_LIMIT_MS
  ) {
    return 'invalid_min_duration';
  }
  if (
    !Number.isFinite(thresholds.maxDurationMs) ||
    thresholds.maxDurationMs <= 0 ||
    thresholds.maxDurationMs > MAX_DURATION_LIMIT_MS
  ) {
    return 'invalid_max_duration';
  }
  if (thresholds.maxDurationMs < thresholds.minDurationMs) {
    return 'invalid_duration_order';
  }
  if (
    !Number.isFinite(thresholds.minGapMs) ||
    thresholds.minGapMs < 0 ||
    thresholds.minGapMs > MAX_GAP_LIMIT_MS
  ) {
    return 'invalid_min_gap';
  }
  return null;
}

export function parseSubtitles(rawInput: string): {
  format: SubtitleFormat;
  cues: ParsedCue[];
  warnings: ParseWarning[];
} {
  const normalized = normalizeNewlines(rawInput);
  const trimmed = normalized.trim();
  if (!trimmed) {
    return { format: 'srt', cues: [], warnings: [] };
  }

  const firstLine = trimmed.split('\n', 1)[0].trim();
  const isVtt = WEBVTT_HEADER_RE.test(firstLine);
  const format: SubtitleFormat = isVtt ? 'vtt' : 'srt';

  const blocks = splitCueBlocks(normalized)
    .map((block) => block.trim())
    .filter((block) => block.length > 0);

  const cues: ParsedCue[] = [];
  const warnings: ParseWarning[] = [];

  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];
    const blockNumber = i + 1;

    if (isVtt && i === 0 && WEBVTT_HEADER_RE.test(block.split('\n', 1)[0].trim())) {
      continue;
    }

    if (isVtt && WEBVTT_META_BLOCK_RE.test(block)) {
      continue;
    }

    const lines = block.split('\n');
    const arrowLineIndex = lines.findIndex((line) => line.includes(TIMING_ARROW));
    if (arrowLineIndex === -1) {
      warnings.push({ block: blockNumber, code: 'missing_timing' });
      continue;
    }

    const timingLine = lines[arrowLineIndex];
    const arrowPos = timingLine.indexOf(TIMING_ARROW);
    const startRaw = timingLine.slice(0, arrowPos).trim();
    const endRaw = timingLine.slice(arrowPos + TIMING_ARROW.length).trim();

    const startMs = parseTimestampMs(startRaw);
    const endMs = parseTimestampMs(endRaw);

    if (startMs === null || endMs === null) {
      warnings.push({ block: blockNumber, code: 'malformed_timestamp' });
      continue;
    }

    if (endMs <= startMs) {
      warnings.push({ block: blockNumber, code: 'invalid_range' });
      continue;
    }

    const rawLines = lines.slice(arrowLineIndex + 1);
    const rawText = rawLines.join('\n').trim();
    const cleanLines = rawLines
      .map((line) => stripSubtitleTags(line).trim())
      .filter((line) => line.length > 0);

    if (!rawText || cleanLines.length === 0) {
      warnings.push({ block: blockNumber, code: 'empty_cue' });
      continue;
    }

    cues.push({
      index: cues.length + 1,
      startMs,
      endMs,
      rawText,
      cleanLines,
    });
  }

  return { format, cues, warnings };
}

function emptyIssueCounts(): Record<IssueCode, number> {
  return {
    too_fast: 0,
    line_too_long: 0,
    too_many_lines: 0,
    too_short: 0,
    too_long: 0,
    overlap: 0,
    gap_too_small: 0,
  };
}

const DEFAULT_CSV_LAYOUT: CsvLayout = { delimiter: ',', decimal: '.' };

export function escapeCsvField(value: string | number, delimiter: CsvLayout['delimiter'] = ','): string {
  const str = String(value);
  if (str.includes('"') || str.includes(delimiter) || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsvReport(
  cues: AnalyzedCue[],
  format: SubtitleFormat,
  { delimiter, decimal }: CsvLayout = DEFAULT_CSV_LAYOUT,
): string {
  const encodeRow = (row: (string | number)[]) =>
    row.map((value) => escapeCsvField(value, delimiter)).join(delimiter);
  const header = [
    'Cue',
    'Start',
    'End',
    'Duration (ms)',
    'Lines',
    'Chars',
    'Longest Line',
    'CPS',
    'Gap Next (ms)',
    'Status',
    'Issues',
    'Text',
  ];

  const rows: string[] = [encodeRow(header)];

  for (const cue of cues) {
    const issueSummary = cue.issues.map((issue) => issue.code).join('; ');
    const row = [
      cue.index,
      formatTimestamp(cue.startMs, format),
      formatTimestamp(cue.endMs, format),
      cue.durationMs,
      cue.lineCount,
      cue.charCount,
      cue.longestLine,
      cue.cps.toFixed(1).replace('.', decimal),
      cue.gapNextMs === null ? '' : cue.gapNextMs,
      cue.ok ? 'PASS' : 'ISSUE',
      issueSummary,
      cue.cleanLines.join(' / '),
    ];
    rows.push(encodeRow(row));
  }

  return rows.join('\r\n');
}

export function analyzeSubtitles(
  rawInput: string,
  thresholds: Thresholds,
  csvLayout?: CsvLayout,
): AnalyzeResult {
  const thresholdError = validateThresholds(thresholds);
  if (thresholdError) {
    return { ok: false, error: thresholdError };
  }

  if (utf8ByteLength(rawInput) > MAX_INPUT_BYTES) {
    return { ok: false, error: 'input_too_large' };
  }

  if (!rawInput.trim()) {
    return { ok: false, error: 'empty_input' };
  }

  const parsed = parseSubtitles(rawInput);
  if (parsed.cues.length === 0) {
    return { ok: false, error: 'no_valid_cues' };
  }

  const issueCounts = emptyIssueCounts();
  let passingCues = 0;
  let maxCps = 0;
  let sumCps = 0;
  let longestLineOverall = 0;

  // Gaps follow the timeline, so a file with cues out of order gets no false overlap.
  const timeline = [...parsed.cues].sort((a, b) => a.startMs - b.startMs);
  const nextByStart = new Map(timeline.map((cue, i) => [cue, timeline[i + 1] ?? null]));

  const analyzedCues: AnalyzedCue[] = parsed.cues.map((cue) => {
    const durationMs = cue.endMs - cue.startMs;
    const lineLengths = cue.cleanLines.map((line) => countDisplayedChars(line));
    const longestLine = lineLengths.reduce((max, len) => (len > max ? len : max), 0);
    const charCount = lineLengths.reduce((sum, len) => sum + len, 0);
    const cps = charCount / (durationMs / 1000);
    const nextCue = nextByStart.get(cue) ?? null;
    const gapNextMs = nextCue ? nextCue.startMs - cue.endMs : null;

    const issues: CueIssue[] = [];

    if (cps > thresholds.maxCps + FLOAT_EPSILON) {
      issues.push({ code: 'too_fast', actual: cps, limit: thresholds.maxCps });
      issueCounts.too_fast += 1;
    }

    for (let lineIdx = 0; lineIdx < lineLengths.length; lineIdx++) {
      const len = lineLengths[lineIdx];
      if (len > thresholds.maxCharsPerLine) {
        issues.push({
          code: 'line_too_long',
          actual: len,
          limit: thresholds.maxCharsPerLine,
          lineNumber: lineIdx + 1,
        });
        issueCounts.line_too_long += 1;
      }
    }

    if (cue.cleanLines.length > thresholds.maxLines) {
      issues.push({
        code: 'too_many_lines',
        actual: cue.cleanLines.length,
        limit: thresholds.maxLines,
      });
      issueCounts.too_many_lines += 1;
    }

    if (durationMs < thresholds.minDurationMs) {
      issues.push({
        code: 'too_short',
        actual: durationMs,
        limit: thresholds.minDurationMs,
      });
      issueCounts.too_short += 1;
    }

    if (durationMs > thresholds.maxDurationMs) {
      issues.push({
        code: 'too_long',
        actual: durationMs,
        limit: thresholds.maxDurationMs,
      });
      issueCounts.too_long += 1;
    }

    if (gapNextMs !== null) {
      if (gapNextMs < 0) {
        issues.push({ code: 'overlap', actual: gapNextMs, limit: 0 });
        issueCounts.overlap += 1;
      } else if (gapNextMs < thresholds.minGapMs) {
        issues.push({
          code: 'gap_too_small',
          actual: gapNextMs,
          limit: thresholds.minGapMs,
        });
        issueCounts.gap_too_small += 1;
      }
    }

    const ok = issues.length === 0;
    if (ok) passingCues += 1;
    if (cps > maxCps) maxCps = cps;
    sumCps += cps;
    if (longestLine > longestLineOverall) longestLineOverall = longestLine;

    return {
      ...cue,
      durationMs,
      lineCount: cue.cleanLines.length,
      lineLengths,
      longestLine,
      charCount,
      cps,
      gapNextMs,
      issues,
      ok,
    };
  });

  const totalCues = analyzedCues.length;
  const failingCues = totalCues - passingCues;
  const avgCps = sumCps / totalCues;
  const complianceScore = (passingCues / totalCues) * 100;

  return {
    ok: true,
    format: parsed.format,
    thresholds: { ...thresholds },
    cues: analyzedCues,
    warnings: parsed.warnings,
    summary: {
      totalCues,
      passingCues,
      failingCues,
      maxCps,
      avgCps,
      longestLine: longestLineOverall,
      complianceScore,
      issueCounts,
    },
    csv: buildCsvReport(analyzedCues, parsed.format, csvLayout),
  };
}
