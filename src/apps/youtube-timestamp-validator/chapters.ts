export type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };

export type OutputFormat = 'plain' | 'dash' | 'pipe' | 'bracket';

export type DiagnosticSeverity = 'error' | 'warning';

export type DiagnosticCode =
  | 'noTimestampsFound'
  | 'firstNotZero'
  | 'tooFewChapters'
  | 'outOfOrder'
  | 'duplicateTimestamp'
  | 'chapterTooShort'
  | 'lastChapterTooShort'
  | 'exceedsDuration'
  | 'invalidTimestampValue'
  | 'missingTitle'
  | 'titleTooLong'
  | 'mixedHourFormat';

export type ChapterInputError =
  | { code: 'inputTooLarge'; maxChars: number }
  | { code: 'tooManyChapters'; maxChapters: number }
  | { code: 'invalidDurationFormat' }
  | { code: 'durationOutOfRange'; maxSeconds: number };

export interface ChapterDiagnostic {
  severity: DiagnosticSeverity;
  code: DiagnosticCode;
  line: number | null;
  chapterIndex: number | null;
  timestamp?: string;
  seconds?: number;
  previousSeconds?: number;
  durationSeconds?: number;
  titleLength?: number;
  count?: number;
}

export interface ParsedChapter {
  lineIndex: number;
  lineNumber: number;
  rawLine: string;
  rawTimestamp: string;
  seconds: number;
  title: string;
  hasHours: boolean;
  durationSeconds: number | null;
  isLast: boolean;
  hasError: boolean;
  hasWarning: boolean;
  errorCodes: DiagnosticCode[];
  warningCodes: DiagnosticCode[];
}

export interface ValidationResult {
  chapters: ParsedChapter[];
  diagnostics: ChapterDiagnostic[];
  errorCount: number;
  warningCount: number;
  isValid: boolean;
  totalDurationSeconds: number | null;
  totalSpanSeconds: number;
  shortestChapter: { index: number; title: string; durationSeconds: number } | null;
  hasMixedHourFormat: boolean;
  requiresHours: boolean;
}

export interface CsvHeaders {
  index: string;
  timestamp: string;
  seconds: string;
  title: string;
  duration: string;
  status: string;
  statusValid: string;
  statusWarning: string;
  statusError: string;
}

export const MAX_INPUT_LENGTH = 50_000;
export const MAX_CHAPTERS = 200;
export const MAX_VIDEO_SECONDS = 359_999; // 99:59:59
export const MIN_CHAPTERS = 3;
export const MIN_CHAPTER_DURATION = 10;
export const MAX_TITLE_LENGTH = 100;
export const MIN_SHIFT_SECONDS = -3600;
export const MAX_SHIFT_SECONDS = 3600;

export const DEFAULT_DURATION = '12:30';

export const DEFAULT_DESCRIPTION = [
  'Learn how to set up studio lighting on a budget in 5 practical steps.',
  '',
  '0:00 Intro & lighting kit',
  '1:15 Key light placement',
  '4:05 Fill light and bounce',
  '7:20 Hair light separation',
  '10:00 Final look comparison',
  '',
  'Gear links and diagrams are listed in the pinned comment.',
].join('\n');

export const SAMPLE_WITH_ISSUES = [
  'Quick walkthrough of our mobile camera rig.',
  '',
  '0:25 Camera setup',
  '0:32 Lens check',
  '0:32 Duplicate timestamp',
  '1:10 Lighting test',
  '0:55 Out-of-order segment',
  '1:20',
  '00:02:00 Final thoughts',
].join('\n');

// Matches leading YouTube timestamp lines with optional bullet, brackets, and separator.
// A dot after a space that touches the next word belongs to the title (".NET setup").
const TIMESTAMP_LINE_RE =
  /^\s*(?:[-*•]\s+)?(?:([\[(\u3010])\s*)?(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\s*[\])\u3011])?(?:\s*[-–—|:\/]+(?:\s*\.+(?=\s))?\s*|\.+\s*|\s+\.+(?=\s|$)\s*|\s+|$)(.*)$/u;

const DURATION_THREE_PART_RE = /^(\d{1,3}):(\d{2}):(\d{2})$/;
const DURATION_TWO_PART_RE = /^(\d{1,3}):(\d{2})$/;

// "1:02:3" or "2:00:345": without this check the extra digits are read as the chapter title.
const MALFORMED_TIMESTAMP_RE =
  /^\s*(?:[-*•]\s+)?(?:[\[(\u3010]\s*)?(\d{1,2}:\d{2}(?::\d(?!\d)|:\d{3,}|:\d{2}:\d+))/u;

function pad2(n: number): string {
  return String(Math.floor(Math.max(0, n))).padStart(2, '0');
}

function splitLines(text: string): string[] {
  return text.replace(/\r\n?/g, '\n').split('\n');
}

export function formatTimestamp(seconds: number, useHours: boolean, padMinutes = false): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;

  if (useHours || hours > 0) {
    const hStr = padMinutes ? pad2(hours) : String(hours);
    return `${hStr}:${pad2(mins)}:${pad2(secs)}`;
  }

  const mStr = padMinutes ? pad2(mins) : String(mins);
  return `${mStr}:${pad2(secs)}`;
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  return formatTimestamp(safe, safe >= 3600, false);
}

export function formatChapterLine(
  seconds: number,
  title: string,
  format: OutputFormat,
  useHours: boolean,
): string {
  const cleanTitle = title.trim();
  let ts: string;
  switch (format) {
    case 'dash':
      ts = formatTimestamp(seconds, useHours, true);
      return cleanTitle ? `${ts} - ${cleanTitle}` : ts;
    case 'pipe':
      ts = formatTimestamp(seconds, useHours, false);
      return cleanTitle ? `${ts} | ${cleanTitle}` : ts;
    case 'bracket':
      ts = formatTimestamp(seconds, useHours, true);
      return cleanTitle ? `[${ts}] ${cleanTitle}` : `[${ts}]`;
    case 'plain':
    default:
      ts = formatTimestamp(seconds, useHours, false);
      return cleanTitle ? `${ts} ${cleanTitle}` : ts;
  }
}

export function parseDurationInput(raw: string): Result<number | null, ChapterInputError> {
  const trimmed = raw.trim();
  if (trimmed === '') {
    return { ok: true, value: null };
  }

  const three = DURATION_THREE_PART_RE.exec(trimmed);
  if (three) {
    const hours = Number(three[1]);
    const mins = Number(three[2]);
    const secs = Number(three[3]);
    if (mins >= 60 || secs >= 60) {
      return { ok: false, error: { code: 'invalidDurationFormat' } };
    }
    const total = hours * 3600 + mins * 60 + secs;
    if (total > MAX_VIDEO_SECONDS) {
      return { ok: false, error: { code: 'durationOutOfRange', maxSeconds: MAX_VIDEO_SECONDS } };
    }
    return { ok: true, value: total };
  }

  const two = DURATION_TWO_PART_RE.exec(trimmed);
  if (two) {
    const mins = Number(two[1]);
    const secs = Number(two[2]);
    if (secs >= 60) {
      return { ok: false, error: { code: 'invalidDurationFormat' } };
    }
    const total = mins * 60 + secs;
    if (total > MAX_VIDEO_SECONDS) {
      return { ok: false, error: { code: 'durationOutOfRange', maxSeconds: MAX_VIDEO_SECONDS } };
    }
    return { ok: true, value: total };
  }

  return { ok: false, error: { code: 'invalidDurationFormat' } };
}

interface RawLineParse {
  kind: 'chapter' | 'invalidTimestamp' | 'prose';
  rawTimestamp?: string;
  seconds?: number;
  title?: string;
  hasHours?: boolean;
}

function parseTimestampLine(line: string): RawLineParse {
  const trimmed = line.trim();
  if (!trimmed || /^https?:\/\//i.test(trimmed)) {
    return { kind: 'prose' };
  }

  const malformed = MALFORMED_TIMESTAMP_RE.exec(line);
  if (malformed) {
    return { kind: 'invalidTimestamp', rawTimestamp: malformed[1] };
  }

  const match = TIMESTAMP_LINE_RE.exec(line);
  if (!match) {
    return { kind: 'prose' };
  }

  const p1 = Number(match[2]);
  const p2 = Number(match[3]);
  const hasThird = match[4] !== undefined;
  const p3 = hasThird ? Number(match[4]) : 0;
  const rawTimestamp = hasThird ? `${match[2]}:${match[3]}:${match[4]}` : `${match[2]}:${match[3]}`;
  const title = (match[5] ?? '').trim();

  if (hasThird) {
    if (p2 >= 60 || p3 >= 60) {
      return { kind: 'invalidTimestamp', rawTimestamp, title, hasHours: true };
    }
    return {
      kind: 'chapter',
      rawTimestamp,
      seconds: p1 * 3600 + p2 * 60 + p3,
      title,
      hasHours: true,
    };
  }

  if (p2 >= 60) {
    return { kind: 'invalidTimestamp', rawTimestamp, title, hasHours: false };
  }

  return {
    kind: 'chapter',
    rawTimestamp,
    seconds: p1 * 60 + p2,
    title,
    hasHours: false,
  };
}

function pushUniqueCode(list: DiagnosticCode[], code: DiagnosticCode): void {
  if (!list.includes(code)) {
    list.push(code);
  }
}

export function validateDescription(
  rawText: string,
  rawDuration = '',
): Result<ValidationResult, ChapterInputError> {
  if (rawText.length > MAX_INPUT_LENGTH) {
    return { ok: false, error: { code: 'inputTooLarge', maxChars: MAX_INPUT_LENGTH } };
  }

  const durationResult = parseDurationInput(rawDuration);
  if (!durationResult.ok) {
    return durationResult;
  }
  const totalDurationSeconds = durationResult.value;

  const lines = splitLines(rawText);
  const chapters: ParsedChapter[] = [];
  const diagnostics: ChapterDiagnostic[] = [];

  for (let i = 0; i < lines.length; i++) {
    const parsed = parseTimestampLine(lines[i]);
    if (parsed.kind === 'prose') {
      continue;
    }

    if (parsed.kind === 'invalidTimestamp') {
      diagnostics.push({
        severity: 'error',
        code: 'invalidTimestampValue',
        line: i + 1,
        chapterIndex: null,
        timestamp: parsed.rawTimestamp,
      });
      continue;
    }

    if (chapters.length >= MAX_CHAPTERS) {
      return { ok: false, error: { code: 'tooManyChapters', maxChapters: MAX_CHAPTERS } };
    }

    chapters.push({
      lineIndex: i,
      lineNumber: i + 1,
      rawLine: lines[i],
      rawTimestamp: parsed.rawTimestamp ?? '',
      seconds: parsed.seconds ?? 0,
      title: parsed.title ?? '',
      hasHours: Boolean(parsed.hasHours),
      durationSeconds: null,
      isLast: false,
      hasError: false,
      hasWarning: false,
      errorCodes: [],
      warningCodes: [],
    });
  }

  if (chapters.length === 0) {
    if (diagnostics.length === 0) {
      diagnostics.push({
        severity: 'error',
        code: 'noTimestampsFound',
        line: null,
        chapterIndex: null,
      });
    }
    const errorCount = diagnostics.filter((d) => d.severity === 'error').length;
    const warningCount = diagnostics.filter((d) => d.severity === 'warning').length;
    return {
      ok: true,
      value: {
        chapters,
        diagnostics,
        errorCount,
        warningCount,
        isValid: errorCount === 0,
        totalDurationSeconds,
        totalSpanSeconds: totalDurationSeconds ?? 0,
        shortestChapter: null,
        hasMixedHourFormat: false,
        requiresHours: (totalDurationSeconds ?? 0) >= 3600,
      },
    };
  }

  // Rule 1: First chapter must start at 0:00
  if (chapters[0].seconds !== 0) {
    chapters[0].hasError = true;
    pushUniqueCode(chapters[0].errorCodes, 'firstNotZero');
    diagnostics.push({
      severity: 'error',
      code: 'firstNotZero',
      line: chapters[0].lineNumber,
      chapterIndex: 0,
      timestamp: chapters[0].rawTimestamp,
      seconds: chapters[0].seconds,
    });
  }

  // Rule 2: At least 3 chapters required
  if (chapters.length < MIN_CHAPTERS) {
    diagnostics.push({
      severity: 'error',
      code: 'tooFewChapters',
      line: null,
      chapterIndex: null,
      count: chapters.length,
    });
  }

  // Per-chapter order, duplicates, duration gaps, title warnings, video duration bounds
  let anyWithHours = false;
  let anyWithoutHours = false;
  let maxSeconds = 0;

  for (let i = 0; i < chapters.length; i++) {
    const curr = chapters[i];
    curr.isLast = i === chapters.length - 1;
    if (curr.hasHours) anyWithHours = true;
    else anyWithoutHours = true;
    if (curr.seconds > maxSeconds) maxSeconds = curr.seconds;

    if (i > 0) {
      const prev = chapters[i - 1];
      if (curr.seconds === prev.seconds) {
        curr.hasError = true;
        pushUniqueCode(curr.errorCodes, 'duplicateTimestamp');
        diagnostics.push({
          severity: 'error',
          code: 'duplicateTimestamp',
          line: curr.lineNumber,
          chapterIndex: i,
          timestamp: curr.rawTimestamp,
          seconds: curr.seconds,
          previousSeconds: prev.seconds,
        });
      } else if (curr.seconds < prev.seconds) {
        curr.hasError = true;
        pushUniqueCode(curr.errorCodes, 'outOfOrder');
        diagnostics.push({
          severity: 'error',
          code: 'outOfOrder',
          line: curr.lineNumber,
          chapterIndex: i,
          timestamp: curr.rawTimestamp,
          seconds: curr.seconds,
          previousSeconds: prev.seconds,
        });
      }
    }

    if (i < chapters.length - 1) {
      const next = chapters[i + 1];
      // A next timestamp past the video end does not exist in the video: this chapter runs to the end.
      const endsAtVideoEnd =
        totalDurationSeconds !== null &&
        curr.seconds <= totalDurationSeconds &&
        next.seconds > totalDurationSeconds;
      const gap = (endsAtVideoEnd ? totalDurationSeconds : next.seconds) - curr.seconds;
      if (gap >= 0 && next.seconds > curr.seconds) {
        curr.durationSeconds = gap;
        if (gap < MIN_CHAPTER_DURATION) {
          const code = endsAtVideoEnd ? 'lastChapterTooShort' : 'chapterTooShort';
          curr.hasError = true;
          pushUniqueCode(curr.errorCodes, code);
          diagnostics.push({
            severity: 'error',
            code,
            line: curr.lineNumber,
            chapterIndex: i,
            timestamp: curr.rawTimestamp,
            durationSeconds: gap,
          });
        }
      }
    } else if (totalDurationSeconds !== null) {
      if (curr.seconds > totalDurationSeconds) {
        curr.hasWarning = true;
        pushUniqueCode(curr.warningCodes, 'exceedsDuration');
      } else {
        const lastGap = totalDurationSeconds - curr.seconds;
        curr.durationSeconds = lastGap;
        if (lastGap < MIN_CHAPTER_DURATION) {
          curr.hasError = true;
          pushUniqueCode(curr.errorCodes, 'lastChapterTooShort');
          diagnostics.push({
            severity: 'error',
            code: 'lastChapterTooShort',
            line: curr.lineNumber,
            chapterIndex: i,
            timestamp: curr.rawTimestamp,
            durationSeconds: lastGap,
          });
        }
      }
    }

    if (totalDurationSeconds !== null && curr.seconds > totalDurationSeconds) {
      curr.hasWarning = true;
      pushUniqueCode(curr.warningCodes, 'exceedsDuration');
      diagnostics.push({
        severity: 'warning',
        code: 'exceedsDuration',
        line: curr.lineNumber,
        chapterIndex: i,
        timestamp: curr.rawTimestamp,
        seconds: curr.seconds,
      });
    }

    if (curr.title.trim().length === 0) {
      curr.hasWarning = true;
      pushUniqueCode(curr.warningCodes, 'missingTitle');
      diagnostics.push({
        severity: 'warning',
        code: 'missingTitle',
        line: curr.lineNumber,
        chapterIndex: i,
        timestamp: curr.rawTimestamp,
      });
    } else if ([...curr.title].length > MAX_TITLE_LENGTH) {
      curr.hasWarning = true;
      pushUniqueCode(curr.warningCodes, 'titleTooLong');
      diagnostics.push({
        severity: 'warning',
        code: 'titleTooLong',
        line: curr.lineNumber,
        chapterIndex: i,
        timestamp: curr.rawTimestamp,
        titleLength: [...curr.title].length,
      });
    }
  }

  const hasMixedHourFormat = anyWithHours && anyWithoutHours;
  if (hasMixedHourFormat) {
    diagnostics.push({
      severity: 'warning',
      code: 'mixedHourFormat',
      line: null,
      chapterIndex: null,
    });
  }

  let shortestChapter: { index: number; title: string; durationSeconds: number } | null = null;
  for (let i = 0; i < chapters.length; i++) {
    const dur = chapters[i].durationSeconds;
    if (dur === null) continue;
    if (shortestChapter === null || dur < shortestChapter.durationSeconds) {
      shortestChapter = {
        index: i,
        title: chapters[i].title,
        durationSeconds: dur,
      };
    }
  }

  const errorCount = diagnostics.filter((d) => d.severity === 'error').length;
  const warningCount = diagnostics.filter((d) => d.severity === 'warning').length;
  const totalSpanSeconds =
    totalDurationSeconds !== null ? Math.max(totalDurationSeconds, maxSeconds) : maxSeconds;
  const requiresHours = totalSpanSeconds >= 3600 || anyWithHours;

  return {
    ok: true,
    value: {
      chapters,
      diagnostics,
      errorCount,
      warningCount,
      isValid: errorCount === 0,
      totalDurationSeconds,
      totalSpanSeconds,
      shortestChapter,
      hasMixedHourFormat,
      requiresHours,
    },
  };
}

interface EditableChapter {
  seconds: number;
  title: string;
}

function extractChaptersAndProse(rawText: string): {
  beforeLines: string[];
  afterLines: string[];
  chapters: EditableChapter[];
  hadHours: boolean;
} {
  const lines = splitLines(rawText);
  const chapters: EditableChapter[] = [];
  const beforeLines: string[] = [];
  const afterLines: string[] = [];
  let firstChapterIdx = -1;
  let hadHours = false;

  for (let i = 0; i < lines.length; i++) {
    const parsed = parseTimestampLine(lines[i]);
    if (parsed.kind === 'chapter') {
      if (firstChapterIdx === -1) firstChapterIdx = i;
      if (parsed.hasHours) hadHours = true;
      chapters.push({
        seconds: parsed.seconds ?? 0,
        title: parsed.title ?? '',
      });
    } else if (firstChapterIdx === -1) {
      beforeLines.push(lines[i]);
    } else {
      afterLines.push(lines[i]);
    }
  }

  return { beforeLines, afterLines, chapters, hadHours };
}

function assembleDescription(
  beforeLines: string[],
  afterLines: string[],
  chapters: EditableChapter[],
  format: OutputFormat,
  useHours: boolean,
): string {
  const formattedChapters = chapters.map((ch) =>
    formatChapterLine(ch.seconds, ch.title, format, useHours),
  );
  return [...beforeLines, ...formattedChapters, ...afterLines].join('\n');
}

function shouldUseHours(chapters: EditableChapter[], forceHours?: boolean): boolean {
  if (forceHours !== undefined) return forceHours;
  return chapters.some((ch) => ch.seconds >= 3600);
}

export function sortChapters(rawText: string, format: OutputFormat = 'plain'): string {
  const { beforeLines, afterLines, chapters } = extractChaptersAndProse(rawText);
  if (chapters.length === 0) return rawText;
  const sorted = chapters
    .map((ch, idx) => ({ ch, idx }))
    .sort((a, b) => a.ch.seconds - b.ch.seconds || a.idx - b.idx)
    .map((item) => item.ch);
  return assembleDescription(beforeLines, afterLines, sorted, format, shouldUseHours(sorted));
}

export function deduplicateChapters(rawText: string, format: OutputFormat = 'plain'): string {
  const { beforeLines, afterLines, chapters } = extractChaptersAndProse(rawText);
  if (chapters.length === 0) return rawText;
  const seen = new Set<number>();
  const unique: EditableChapter[] = [];
  for (const ch of chapters) {
    if (seen.has(ch.seconds)) continue;
    seen.add(ch.seconds);
    unique.push(ch);
  }
  return assembleDescription(beforeLines, afterLines, unique, format, shouldUseHours(unique));
}

export function prependIntroChapter(
  rawText: string,
  introTitle: string,
  format: OutputFormat = 'plain',
): string {
  const { beforeLines, afterLines, chapters } = extractChaptersAndProse(rawText);
  if (chapters.length > 0 && chapters[0].seconds === 0) {
    return rawText;
  }
  const safeTitle = introTitle.trim() || 'Intro';
  const next = [{ seconds: 0, title: safeTitle }, ...chapters];
  return assembleDescription(beforeLines, afterLines, next, format, shouldUseHours(next));
}

export function normalizeChapters(
  rawText: string,
  format: OutputFormat,
  forceHours?: boolean,
): string {
  const { beforeLines, afterLines, chapters } = extractChaptersAndProse(rawText);
  if (chapters.length === 0) return rawText;
  return assembleDescription(
    beforeLines,
    afterLines,
    chapters,
    format,
    shouldUseHours(chapters, forceHours),
  );
}

export function shiftChapters(
  rawText: string,
  deltaSeconds: number,
  preserveZero: boolean,
  format: OutputFormat = 'plain',
): string {
  if (!Number.isFinite(deltaSeconds) || deltaSeconds === 0) {
    return rawText;
  }
  const clampedDelta = Math.max(MIN_SHIFT_SECONDS, Math.min(MAX_SHIFT_SECONDS, Math.round(deltaSeconds)));
  const { beforeLines, afterLines, chapters } = extractChaptersAndProse(rawText);
  if (chapters.length === 0) return rawText;
  const shifted = chapters.map((ch) => {
    if (preserveZero && ch.seconds === 0) {
      return ch;
    }
    const nextSec = Math.max(0, Math.min(MAX_VIDEO_SECONDS, ch.seconds + clampedDelta));
    return { seconds: nextSec, title: ch.title };
  });
  return assembleDescription(beforeLines, afterLines, shifted, format, shouldUseHours(shifted));
}

export function generateCleanOutput(
  rawText: string,
  format: OutputFormat,
  includeProse: boolean,
): string {
  const { beforeLines, afterLines, chapters } = extractChaptersAndProse(rawText);
  if (chapters.length === 0) {
    return includeProse ? rawText.trim() : '';
  }
  const useHours = shouldUseHours(chapters);
  if (!includeProse) {
    return chapters.map((ch) => formatChapterLine(ch.seconds, ch.title, format, useHours)).join('\n');
  }
  return assembleDescription(beforeLines, afterLines, chapters, format, useHours).trim();
}

function escapeCsvCell(value: string): string {
  const needsFormulaGuard = /^[=+\-@\t\r]/.test(value);
  const safe = needsFormulaGuard ? `'${value}` : value;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function formatCsvRow(cells: string[]): string {
  return cells.map(escapeCsvCell).join(',');
}

export function buildChaptersCsv(
  result: ValidationResult,
  headers: CsvHeaders,
  format: OutputFormat = 'plain',
): string {
  if (result.chapters.length === 0) return '';
  const useHours = result.totalSpanSeconds >= 3600;
  const headerRow = formatCsvRow([
    headers.index,
    headers.timestamp,
    headers.seconds,
    headers.title,
    headers.duration,
    headers.status,
  ]);
  const dataRows = result.chapters.map((ch, idx) => {
    const status = ch.hasError
      ? headers.statusError
      : ch.hasWarning
        ? headers.statusWarning
        : headers.statusValid;
    return formatCsvRow([
      String(idx + 1),
      formatTimestamp(ch.seconds, useHours, format === 'dash' || format === 'bracket'),
      String(ch.seconds),
      ch.title,
      ch.durationSeconds !== null ? String(ch.durationSeconds) : '',
      status,
    ]);
  });
  return [headerRow, ...dataRows].join('\n');
}
