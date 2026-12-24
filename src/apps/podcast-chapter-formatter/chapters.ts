export type ExportFormat = 'youtube' | 'json' | 'podlove' | 'markdown';

export type ParsedChapter = {
  lineNumber: number;
  raw: string;
  originalSeconds: number;
  startTime: number;
  title: string;
  duration: number | null;
  timestamp: string;
};

export type ParseIssue = {
  lineNumber: number;
  raw: string;
  reason: 'unparseable' | 'missing-title';
};

export type ValidationWarningCode =
  | 'missing-start'
  | 'too-few-chapters'
  | 'short-chapter'
  | 'duplicate-timestamp'
  | 'out-of-order'
  | 'clamped-negative'
  | 'after-duration';

export type ValidationWarning = {
  code: ValidationWarningCode;
  chapterIndex?: number;
  lineNumber?: number;
  timestamp?: string;
  title?: string;
  duration?: number;
  startTime?: number;
  count?: number;
};

export type FormatOptions = {
  offsetSeconds?: number;
  autoSort?: boolean;
  dedupeTimestamps?: boolean;
  forceHours?: boolean;
  episodeDuration?: string | number | null;
};

export type ChapterResult = {
  chapters: ParsedChapter[];
  parseIssues: ParseIssue[];
  warnings: ValidationWarning[];
  dedupedCount: number;
  clampedCount: number;
  episodeDurationSeconds: number | null;
  maxTimestampSeconds: number;
  useHours: boolean;
  outputs: Record<ExportFormat, string>;
};

export const MAX_INPUT_CHARS = 100_000;
export const MAX_INPUT_LINES = 2_000;
export const MAX_OFFSET_SECONDS = 86_400;
export const MIN_YOUTUBE_CHAPTERS = 3;
export const MIN_CHAPTER_DURATION_SECONDS = 10;

export const SAMPLE_CHAPTERS = [
  '[00:00] Welcome & episode overview',
  '02:15 - Why local-first tools matter',
  '(08:40) Building reliable audio workflows',
  'Live Q&A with listeners - 17:30',
  '26:05\tTools, tips & resources',
  '34:20 Closing thoughts & next episode',
].join('\n');

// Chinese and Japanese keyboards type full-width colons and brackets, often with no space after them.
const TS_PATTERN = '(?:\\d{1,3}[:：])?\\d{1,3}[:：][0-5]\\d(?:\\.\\d{1,3})?';
const BRACKETED_TS = `[\\[(（【]\\s*(${TS_PATTERN})\\s*[\\])）】]`;
const AFTER_TS = '\\s*[-–—|]\\s*|\\s*[:：](?!\\d)\\s*';

const LEADING_TS_RE = new RegExp(
  `^\\s*(?:[-*•]\\s+)?(?:${BRACKETED_TS}(?:${AFTER_TS}|\\s*)|(${TS_PATTERN})(?:${AFTER_TS}|\\s+|$))(.*)$`,
);

const TRAILING_BRACKET_TS_RE = new RegExp(`^\\s*(.+?)\\s*(?:[-–—:：|]\\s*)?${BRACKETED_TS}\\s*$`);

const TRAILING_BARE_TS_RE = new RegExp(
  `^\\s*(.+?)\\s*(?:[-–—|]\\s*|：\\s*|:(?!\\d)\\s+|\\s+)(${TS_PATTERN})\\s*$`,
);

function roundMs(seconds: number): number {
  return Math.round(seconds * 1000) / 1000;
}

export function parseTimestampToken(token: string): number | null {
  const trimmed = token.trim().replaceAll('：', ':');
  const match = trimmed.match(/^(\d{1,3}):(\d{1,3})(?::(\d{1,2}))?(?:\.(\d{1,3}))?$/);
  if (!match) return null;

  const hasHours = match[3] !== undefined;
  const hours = hasHours ? Number(match[1]) : 0;
  const minutes = hasHours ? Number(match[2]) : Number(match[1]);
  const seconds = hasHours ? Number(match[3]) : Number(match[2]);
  const millis = match[4] ? Number(match[4].padEnd(3, '0')) : 0;

  if (!Number.isFinite(hours) || !Number.isFinite(minutes) || !Number.isFinite(seconds)) {
    return null;
  }
  if (seconds >= 60) return null;
  if (hasHours && minutes >= 60) return null;
  if (match[2].length === 3 && hasHours) return null;

  return roundMs(hours * 3600 + minutes * 60 + seconds + millis / 1000);
}

export function parseDurationInput(value: string): number | null | 'invalid' {
  const trimmed = value.trim();
  if (!trimmed) return null;

  if (/^\d+(?:\.\d{1,3})?$/.test(trimmed)) {
    const secs = Number(trimmed);
    if (!Number.isFinite(secs) || secs < 0 || secs > 864_000) return 'invalid';
    return roundMs(secs);
  }

  const parsed = parseTimestampToken(trimmed);
  if (parsed === null || parsed > 864_000) return 'invalid';
  return parsed;
}

export function formatTimestamp(seconds: number, forceHours = false): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;

  const mm = String(minutes).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  if (forceHours || hours > 0) {
    return `${String(hours).padStart(2, '0')}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

export function formatPodloveTimestamp(seconds: number): string {
  const clamped = Math.max(0, seconds);
  const totalMs = Math.round(clamped * 1000);
  const wholeSeconds = Math.floor(totalMs / 1000);
  const ms = totalMs % 1000;
  const base = formatTimestamp(wholeSeconds, true);
  if (ms === 0) return base;
  return `${base}.${String(ms).padStart(3, '0')}`;
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function escapeXml(value: string): string {
  // XML 1.0 forbids these characters even as entities; one would make the whole file unreadable.
  return value
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function cleanTitle(raw: string): string {
  return raw.replace(/^[-–—:：|•\s]+/, '').replace(/\s+/g, ' ').trim();
}

export function parseChapterLine(
  line: string,
  lineNumber: number,
):
  | { kind: 'empty' }
  | { kind: 'chapter'; lineNumber: number; raw: string; seconds: number; title: string }
  | { kind: 'issue'; issue: ParseIssue } {
  if (!line.trim()) return { kind: 'empty' };

  const leading = line.match(LEADING_TS_RE);
  if (leading) {
    const token = leading[1] ?? leading[2];
    const seconds = parseTimestampToken(token);
    if (seconds !== null) {
      const title = cleanTitle(leading[3] ?? '');
      if (!title) {
        return { kind: 'issue', issue: { lineNumber, raw: line.trim(), reason: 'missing-title' } };
      }
      return { kind: 'chapter', lineNumber, raw: line.trim(), seconds, title };
    }
  }

  const trailingBracket = line.match(TRAILING_BRACKET_TS_RE);
  if (trailingBracket) {
    const seconds = parseTimestampToken(trailingBracket[2]);
    if (seconds !== null) {
      const title = cleanTitle(trailingBracket[1]);
      if (!title) {
        return { kind: 'issue', issue: { lineNumber, raw: line.trim(), reason: 'missing-title' } };
      }
      return { kind: 'chapter', lineNumber, raw: line.trim(), seconds, title };
    }
  }

  const trailingBare = line.match(TRAILING_BARE_TS_RE);
  if (trailingBare) {
    const seconds = parseTimestampToken(trailingBare[2]);
    if (seconds !== null) {
      const title = cleanTitle(trailingBare[1]);
      if (!title) {
        return { kind: 'issue', issue: { lineNumber, raw: line.trim(), reason: 'missing-title' } };
      }
      return { kind: 'chapter', lineNumber, raw: line.trim(), seconds, title };
    }
  }

  return { kind: 'issue', issue: { lineNumber, raw: line.trim(), reason: 'unparseable' } };
}

export function formatYouTubeChapters(chapters: ParsedChapter[], useHours: boolean): string {
  return chapters
    .map((chapter) => `${formatTimestamp(chapter.startTime, useHours)} ${chapter.title}`)
    .join('\n');
}

export function formatJsonChapters(chapters: ParsedChapter[]): string {
  if (chapters.length === 0) return '';
  const payload = {
    version: '1.2.0',
    chapters: chapters.map((chapter) => ({
      startTime: roundMs(chapter.startTime),
      title: chapter.title,
    })),
  };
  return JSON.stringify(payload, null, 2);
}

export function formatPodloveChapters(chapters: ParsedChapter[]): string {
  if (chapters.length === 0) return '';
  const lines = chapters.map(
    (chapter) =>
      `  <psc:chapter start="${formatPodloveTimestamp(chapter.startTime)}" title="${escapeXml(chapter.title)}" />`,
  );
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<psc:chapters version="1.2" xmlns:psc="http://podlove.org/simple-chapters">',
    ...lines,
    '</psc:chapters>',
  ].join('\n');
}

export function formatMarkdownChapters(chapters: ParsedChapter[], useHours: boolean): string {
  return chapters
    .map((chapter) => `- **${formatTimestamp(chapter.startTime, useHours)}** — ${chapter.title}`)
    .join('\n');
}

export function prependZeroChapter(input: string, title: string): string {
  const clean = title.trim() || 'Intro';
  const body = input.trim();
  return body ? `00:00 ${clean}\n${body}` : `00:00 ${clean}`;
}

/**
 * Writes the offset into the chapter lines themselves, so the offset can go back to 0. Line order,
 * milliseconds and lines that are not chapters are kept.
 */
export function shiftChapterLines(input: string, offsetSeconds: number, useHours = false): string {
  return input
    .split(/\r?\n/)
    .map((line, index) => {
      const parsed = parseChapterLine(line, index + 1);
      if (parsed.kind !== 'chapter') return line;
      const totalMs = Math.max(0, Math.round((parsed.seconds + offsetSeconds) * 1000));
      const ms = totalMs % 1000;
      const fraction = ms === 0 ? '' : `.${String(ms).padStart(3, '0')}`;
      return `${formatTimestamp(totalMs / 1000, useHours)}${fraction} ${parsed.title}`;
    })
    .join('\n');
}

export function processChapters(input: string, options: FormatOptions = {}): ChapterResult {
  if (input.length > MAX_INPUT_CHARS) {
    throw new Error('Input exceeds maximum character limit.');
  }

  const lines = input.split(/\r?\n/);
  if (lines.length > MAX_INPUT_LINES) {
    throw new Error('Input exceeds maximum line limit.');
  }

  const offsetSeconds = options.offsetSeconds ?? 0;
  if (
    !Number.isFinite(offsetSeconds) ||
    offsetSeconds < -MAX_OFFSET_SECONDS ||
    offsetSeconds > MAX_OFFSET_SECONDS
  ) {
    throw new Error('Offset seconds out of valid range.');
  }

  let episodeDurationSeconds: number | null = null;
  if (typeof options.episodeDuration === 'number') {
    if (!Number.isFinite(options.episodeDuration) || options.episodeDuration < 0) {
      throw new Error('Episode duration must be a non-negative number.');
    }
    episodeDurationSeconds = roundMs(options.episodeDuration);
  } else if (typeof options.episodeDuration === 'string') {
    const parsedDuration = parseDurationInput(options.episodeDuration);
    if (parsedDuration === 'invalid') {
      throw new Error('Invalid episode duration format.');
    }
    episodeDurationSeconds = parsedDuration;
  }

  const autoSort = options.autoSort ?? true;
  const dedupeTimestamps = options.dedupeTimestamps ?? false;
  const forceHours = options.forceHours ?? false;

  const parseIssues: ParseIssue[] = [];
  const rawEntries: Array<{
    lineNumber: number;
    raw: string;
    originalSeconds: number;
    startTime: number;
    title: string;
    wasClamped: boolean;
  }> = [];

  let clampedCount = 0;

  for (let i = 0; i < lines.length; i += 1) {
    const parsed = parseChapterLine(lines[i], i + 1);
    if (parsed.kind === 'empty') continue;
    if (parsed.kind === 'issue') {
      parseIssues.push(parsed.issue);
      continue;
    }

    const shifted = roundMs(parsed.seconds + offsetSeconds);
    const wasClamped = shifted < 0;
    const startTime = wasClamped ? 0 : shifted;
    if (wasClamped) clampedCount += 1;

    rawEntries.push({
      lineNumber: parsed.lineNumber,
      raw: parsed.raw,
      originalSeconds: parsed.seconds,
      startTime,
      title: parsed.title,
      wasClamped,
    });
  }

  if (autoSort) {
    // Chapters clamped to 00:00 tie on startTime; keep them in their original time order.
    rawEntries.sort(
      (a, b) =>
        a.startTime - b.startTime ||
        a.originalSeconds - b.originalSeconds ||
        a.lineNumber - b.lineNumber,
    );
  }

  const seenTimestamps = new Set<number>();
  const keptEntries: typeof rawEntries = [];
  let dedupedCount = 0;
  const duplicateLineNumbers = new Set<number>();

  for (const entry of rawEntries) {
    const key = Math.round(entry.startTime * 1000);
    if (seenTimestamps.has(key)) {
      if (dedupeTimestamps) {
        dedupedCount += 1;
        continue;
      }
      duplicateLineNumbers.add(entry.lineNumber);
    } else {
      seenTimestamps.add(key);
    }
    keptEntries.push(entry);
  }

  const maxTimestampSeconds = keptEntries.reduce((max, entry) => Math.max(max, entry.startTime), 0);
  const useHours = forceHours || maxTimestampSeconds >= 3600;

  const chapters: ParsedChapter[] = keptEntries.map((entry, idx) => {
    const next = keptEntries[idx + 1];
    let duration: number | null = null;
    if (next) {
      duration = next.startTime >= entry.startTime ? roundMs(next.startTime - entry.startTime) : null;
    } else if (episodeDurationSeconds !== null && episodeDurationSeconds >= entry.startTime) {
      duration = roundMs(episodeDurationSeconds - entry.startTime);
    }
    return {
      lineNumber: entry.lineNumber,
      raw: entry.raw,
      originalSeconds: entry.originalSeconds,
      startTime: entry.startTime,
      title: entry.title,
      duration,
      timestamp: formatTimestamp(entry.startTime, useHours),
    };
  });

  const warnings: ValidationWarning[] = [];

  // YouTube text drops milliseconds, so any start within the first second is written as 00:00.
  if (chapters.length > 0 && Math.floor(chapters[0].startTime) !== 0) {
    warnings.push({
      code: 'missing-start',
      startTime: chapters[0].startTime,
      timestamp: chapters[0].timestamp,
    });
  }

  if (chapters.length > 0 && chapters.length < MIN_YOUTUBE_CHAPTERS) {
    warnings.push({
      code: 'too-few-chapters',
      count: chapters.length,
    });
  }

  keptEntries.forEach((entry, idx) => {
    const chapter = chapters[idx];
    if (entry.wasClamped) {
      warnings.push({
        code: 'clamped-negative',
        chapterIndex: idx,
        lineNumber: entry.lineNumber,
        timestamp: chapter.timestamp,
        title: chapter.title,
      });
    }
    if (duplicateLineNumbers.has(entry.lineNumber)) {
      warnings.push({
        code: 'duplicate-timestamp',
        chapterIndex: idx,
        lineNumber: entry.lineNumber,
        timestamp: chapter.timestamp,
        title: chapter.title,
      });
    }
    // Only reachable with sorting off; YouTube requires ascending timestamps.
    if (idx > 0 && chapter.startTime < chapters[idx - 1].startTime) {
      warnings.push({
        code: 'out-of-order',
        chapterIndex: idx,
        lineNumber: entry.lineNumber,
        timestamp: chapter.timestamp,
        title: chapter.title,
      });
    }
    if (episodeDurationSeconds !== null && chapter.startTime > episodeDurationSeconds) {
      warnings.push({
        code: 'after-duration',
        chapterIndex: idx,
        lineNumber: entry.lineNumber,
        timestamp: chapter.timestamp,
        title: chapter.title,
      });
    } else if (chapter.duration !== null && chapter.duration < MIN_CHAPTER_DURATION_SECONDS) {
      warnings.push({
        code: 'short-chapter',
        chapterIndex: idx,
        lineNumber: entry.lineNumber,
        timestamp: chapter.timestamp,
        title: chapter.title,
        duration: chapter.duration,
      });
    }
  });

  return {
    chapters,
    parseIssues,
    warnings,
    dedupedCount,
    clampedCount,
    episodeDurationSeconds,
    maxTimestampSeconds,
    useHours,
    outputs: {
      youtube: formatYouTubeChapters(chapters, useHours),
      json: formatJsonChapters(chapters),
      podlove: formatPodloveChapters(chapters),
      markdown: formatMarkdownChapters(chapters, useHours),
    },
  };
}
