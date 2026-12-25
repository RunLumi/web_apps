export const MAX_INPUT_BYTES = 2 * 1024 * 1024;
export const MAX_OFFSET_MS = 3_600_000;
export const MAX_OVERLAP_THRESHOLD_MS = 60_000;
export const DEFAULT_SECONDARY_COLOR = '#ffd166';

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const TIMING_RE =
  /^(\d{1,3}:)?(\d{2}):(\d{2})[,.](\d{1,3})\s*-->\s*(\d{1,3}:)?(\d{2}):(\d{2})[,.](\d{1,3})(?:\s+.*)?$/;

const textEncoder = new TextEncoder();

/**
 * Decodes a subtitle file as strict UTF-8. Blob.text() replaces invalid bytes with U+FFFD and
 * reports no error, so a Latin-1 or Windows-1252 file would be merged with broken letters.
 */
export function decodeSubtitleBytes(bytes: ArrayBuffer | Uint8Array): string {
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

export type SubtitleCue = {
  index: number;
  startMs: number;
  endMs: number;
  text: string;
};

export type ParseWarningCode =
  | 'missing_timing'
  | 'malformed_timestamp'
  | 'invalid_range'
  | 'empty_cue';

export type ParseWarning = {
  block: number;
  code: ParseWarningCode;
  detail: string;
};

export type ParseResult = {
  cues: SubtitleCue[];
  warnings: ParseWarning[];
  byteLength: number;
};

export type MergeStrategy = 'overlap' | 'timeline';
export type TrackOrder = 'primary-top' | 'secondary-top';
export type ExportFormat = 'srt' | 'vtt';
export type LineSeparator = 'newline' | 'blank-line';

export type MergeOptions = {
  strategy: MergeStrategy;
  minOverlapMs: number;
  keepUnmatched: boolean;
  secondaryOffsetMs: number;
  trackOrder: TrackOrder;
  secondaryItalic: boolean;
  secondaryColorEnabled: boolean;
  secondaryColor: string;
  separator: LineSeparator;
  format: ExportFormat;
};

export type MergedCue = {
  index: number;
  startMs: number;
  endMs: number;
  primaryText: string;
  secondaryText: string;
  mergedText: string;
  source: 'both' | 'primary' | 'secondary';
};

export type MergeStats = {
  primaryCount: number;
  secondaryCount: number;
  mergedCount: number;
  pairedCount: number;
  unmatchedPrimaryCount: number;
  unmatchedSecondaryCount: number;
};

export type MergeResult = {
  cues: MergedCue[];
  output: string;
  stats: MergeStats;
  primaryWarnings: ParseWarning[];
  secondaryWarnings: ParseWarning[];
};

export type MergeErrorCode =
  | 'input_too_large'
  | 'invalid_color'
  | 'invalid_offset'
  | 'invalid_overlap';

export class MergeError extends Error {
  readonly code: MergeErrorCode;
  readonly side?: 'primary' | 'secondary';

  constructor(code: MergeErrorCode, message: string, side?: 'primary' | 'secondary') {
    super(message);
    this.name = 'MergeError';
    this.code = code;
    this.side = side;
  }
}

export const DEFAULT_MERGE_OPTIONS: MergeOptions = {
  strategy: 'overlap',
  minOverlapMs: 150,
  keepUnmatched: true,
  secondaryOffsetMs: 0,
  trackOrder: 'primary-top',
  secondaryItalic: false,
  secondaryColorEnabled: false,
  secondaryColor: DEFAULT_SECONDARY_COLOR,
  separator: 'newline',
  format: 'srt',
};

export const SAMPLE_PRIMARY_SRT = [
  '1',
  '00:00:01,000 --> 00:00:03,400',
  'Welcome aboard the late-night train.',
  '',
  '2',
  '00:00:03,800 --> 00:00:06,600',
  'Please keep your ticket ready',
  'for the conductor.',
  '',
  '3',
  '00:00:07,200 --> 00:00:10,000',
  'The dining car closes in ten minutes.',
  '',
  '4',
  '00:00:10,600 --> 00:00:13,200',
  'Thank you for traveling with us tonight.',
].join('\n');

export const SAMPLE_SECONDARY_SRT = [
  '1',
  '00:00:01,150 --> 00:00:03,550',
  'Chào mừng quý khách lên chuyến tàu đêm.',
  '',
  '2',
  '00:00:04,100 --> 00:00:07,350',
  'Vui lòng giữ sẵn vé',
  'để nhân viên soát vé kiểm tra.',
  '',
  '3',
  '00:00:07,450 --> 00:00:10,150',
  'Toa ăn sẽ đóng cửa sau mười phút nữa.',
  '',
  '4',
  '00:00:10,800 --> 00:00:13,500',
  'Cảm ơn quý khách đã đồng hành tối nay.',
].join('\n');

function toMs(hoursPart: string | undefined, minStr: string, secStr: string, msStr: string): number | null {
  const hours = hoursPart ? Number(hoursPart.slice(0, -1)) : 0;
  const minutes = Number(minStr);
  const seconds = Number(secStr);
  const millis = Number(msStr.padEnd(3, '0'));
  if (
    !Number.isFinite(hours) ||
    !Number.isFinite(minutes) ||
    !Number.isFinite(seconds) ||
    !Number.isFinite(millis) ||
    minutes >= 60 ||
    seconds >= 60
  ) {
    return null;
  }
  return ((hours * 60 + minutes) * 60 + seconds) * 1000 + millis;
}

export function formatTimestamp(ms: number, format: ExportFormat): string {
  const clamped = Math.max(0, Math.round(ms));
  const hours = Math.floor(clamped / 3_600_000);
  const remAfterHours = clamped % 3_600_000;
  const minutes = Math.floor(remAfterHours / 60_000);
  const remAfterMinutes = remAfterHours % 60_000;
  const seconds = Math.floor(remAfterMinutes / 1000);
  const millis = remAfterMinutes % 1000;

  const sep = format === 'vtt' ? '.' : ',';
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}${sep}${String(millis).padStart(3, '0')}`;
}

const WEBVTT_HEADER_RE = /^WEBVTT(?:\s|$)/i;

/**
 * Splits a block that holds more than one cue because a blank line is missing, so that the next
 * cue's number and timing are not read as dialogue. A WebVTT comment (NOTE) is left whole.
 */
function splitRunOnBlock(block: string): string[] {
  const lines = block.replace(/^\s*\n/, '').split('\n');
  if (/^NOTE(?:\s|$)/i.test(lines[0].trim())) return [block];
  const hasHeader = WEBVTT_HEADER_RE.test(lines[0].trim());

  const parts: string[] = [];
  let from = 0;
  let seenTiming = false;
  for (let i = 0; i < lines.length; i++) {
    if (!TIMING_RE.test(lines[i].trim())) continue;
    // A first timing line on line 1 or 2 is the normal cue shape, unless line 1 is the header.
    if (seenTiming || i > 1 || (i === 1 && hasHeader)) {
      const hasNumber = i - 1 > from && /^\d+$/.test(lines[i - 1].trim());
      const cut = hasNumber ? i - 1 : i;
      parts.push(lines.slice(from, cut).join('\n'));
      from = cut;
    }
    seenTiming = true;
  }
  parts.push(lines.slice(from).join('\n'));
  return parts;
}

const WEBVTT_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  nbsp: '\u00a0',
  lrm: '\u200e',
  rlm: '\u200f',
};

/** SRT players print WebVTT-only tags and character references as they are written. */
function webVttTextToSrt(text: string): string {
  return text
    .replace(/<\/?(?:c|v|lang|ruby|rt)(?:[.\s][^<>]*)?>|<(?:\d+:)?\d{2}:\d{2}\.\d{3}>/g, '')
    .replace(/<(\/?[ibu])\.[^<>]*>/g, '<$1>')
    .replace(/&(amp|lt|gt|nbsp|lrm|rlm);/g, (_, name: string) => WEBVTT_ENTITIES[name])
    .trim();
}

function toExportCues(raw: string, cues: SubtitleCue[], format: ExportFormat): SubtitleCue[] {
  if (format !== 'srt' || !WEBVTT_HEADER_RE.test(raw.trim())) return cues;
  return cues
    .map((cue) => ({ ...cue, text: webVttTextToSrt(cue.text) }))
    .filter((cue) => cue.text !== '');
}

export function parseSrt(
  raw: string,
  maxBytes = MAX_INPUT_BYTES,
  side?: 'primary' | 'secondary',
): ParseResult {
  const byteLength = textEncoder.encode(raw).byteLength;
  if (byteLength > maxBytes) {
    throw new MergeError(
      'input_too_large',
      `Subtitle input exceeds ${maxBytes} bytes.`,
      side,
    );
  }

  const normalized = raw.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim();
  if (!normalized) {
    return { cues: [], warnings: [], byteLength };
  }

  const blocks = normalized.split(/\n[ \t]*\n+/).flatMap(splitRunOnBlock);
  const isWebVtt = WEBVTT_HEADER_RE.test(normalized);
  const cues: SubtitleCue[] = [];
  const warnings: ParseWarning[] = [];

  for (let i = 0; i < blocks.length; i++) {
    const blockNum = i + 1;
    const rawLines = blocks[i].split('\n').map((line) => line.replace(/[ \t]+$/, ''));
    while (rawLines.length > 0 && rawLines[0].trim() === '') rawLines.shift();
    while (rawLines.length > 0 && rawLines[rawLines.length - 1].trim() === '') rawLines.pop();
    if (rawLines.length === 0) continue;

    // Gracefully skip WebVTT header, NOTE, STYLE and REGION blocks when loading .vtt files.
    const firstTrimmed = rawLines[0].trim();
    if (i === 0 && WEBVTT_HEADER_RE.test(firstTrimmed)) continue;
    if (/^NOTE(?:\s|$)/i.test(firstTrimmed)) continue;
    // A cue may use "STYLE" or "REGION" as its identifier, so only skip blocks without a timing line.
    if (
      isWebVtt &&
      /^(?:STYLE|REGION)$/.test(firstTrimmed) &&
      !rawLines.some((l) => l.includes('-->'))
    ) {
      continue;
    }

    let timingLineIndex = -1;
    if (rawLines[0].includes('-->')) {
      timingLineIndex = 0;
    } else if (rawLines.length >= 2 && rawLines[1].includes('-->')) {
      timingLineIndex = 1;
    }

    if (timingLineIndex === -1) {
      warnings.push({
        block: blockNum,
        code: 'missing_timing',
        detail: firstTrimmed.slice(0, 60),
      });
      continue;
    }

    const timingLine = rawLines[timingLineIndex].trim();
    const match = TIMING_RE.exec(timingLine);
    if (!match) {
      warnings.push({
        block: blockNum,
        code: 'malformed_timestamp',
        detail: timingLine.slice(0, 60),
      });
      continue;
    }

    const startMs = toMs(match[1], match[2], match[3], match[4]);
    const endMs = toMs(match[5], match[6], match[7], match[8]);
    if (startMs === null || endMs === null) {
      warnings.push({
        block: blockNum,
        code: 'malformed_timestamp',
        detail: timingLine.slice(0, 60),
      });
      continue;
    }

    if (endMs <= startMs) {
      warnings.push({
        block: blockNum,
        code: 'invalid_range',
        detail: timingLine.slice(0, 60),
      });
      continue;
    }

    const text = rawLines.slice(timingLineIndex + 1).join('\n').trim();
    if (!text) {
      warnings.push({
        block: blockNum,
        code: 'empty_cue',
        detail: timingLine.slice(0, 60),
      });
      continue;
    }

    cues.push({
      index: cues.length + 1,
      startMs,
      endMs,
      text,
    });
  }

  cues.sort((a, b) => a.startMs - b.startMs || a.endMs - b.endMs || a.index - b.index);
  for (let i = 0; i < cues.length; i++) {
    cues[i].index = i + 1;
  }

  return { cues, warnings, byteLength };
}

export function applyOffset(cues: readonly SubtitleCue[], offsetMs: number): SubtitleCue[] {
  if (offsetMs === 0) return cues.map((cue) => ({ ...cue }));
  const shifted: SubtitleCue[] = [];
  for (const cue of cues) {
    const startMs = cue.startMs + offsetMs;
    const endMs = cue.endMs + offsetMs;
    if (endMs <= 0) continue;
    shifted.push({
      index: shifted.length + 1,
      startMs: Math.max(0, startMs),
      endMs,
      text: cue.text,
    });
  }
  return shifted;
}

function formatSecondaryText(text: string, options: MergeOptions): string {
  if (!text) return '';
  let result = options.secondaryItalic ? `<i>${text}</i>` : text;
  if (options.secondaryColorEnabled) {
    result = `<font color="${options.secondaryColor.toLowerCase()}">${result}</font>`;
  }
  return result;
}

function combineCueTexts(
  primaryText: string,
  secondaryText: string,
  options: MergeOptions,
): string {
  const styledSecondary = formatSecondaryText(secondaryText, options);
  if (primaryText && styledSecondary) {
    const sep = options.separator === 'blank-line' ? '\n\n' : '\n';
    return options.trackOrder === 'primary-top'
      ? `${primaryText}${sep}${styledSecondary}`
      : `${styledSecondary}${sep}${primaryText}`;
  }
  return primaryText || styledSecondary;
}

function mergeByOverlap(
  primary: readonly SubtitleCue[],
  secondary: readonly SubtitleCue[],
  options: MergeOptions,
): { cues: MergedCue[]; stats: MergeStats } {
  const minOverlap = Math.max(0, Math.round(options.minOverlapMs));
  const assignedToPrimary: SubtitleCue[][] = Array.from({ length: primary.length }, () => []);
  const unmatchedSecondary: SubtitleCue[] = [];

  for (const sec of secondary) {
    let bestPrimaryIdx = -1;
    let bestOverlap = 0;
    let bestRatio = 0;

    for (let pIdx = 0; pIdx < primary.length; pIdx++) {
      const pri = primary[pIdx];
      if (pri.startMs >= sec.endMs) break;
      if (pri.endMs <= sec.startMs) continue;

      const overlap = Math.min(pri.endMs, sec.endMs) - Math.max(pri.startMs, sec.startMs);
      if (overlap <= 0) continue;
      if (minOverlap > 0 && overlap < minOverlap) continue;

      const priDuration = pri.endMs - pri.startMs;
      const ratio = priDuration > 0 ? overlap / priDuration : 0;

      if (
        overlap > bestOverlap ||
        (overlap === bestOverlap && ratio > bestRatio)
      ) {
        bestOverlap = overlap;
        bestRatio = ratio;
        bestPrimaryIdx = pIdx;
      }
    }

    if (bestPrimaryIdx >= 0) {
      assignedToPrimary[bestPrimaryIdx].push(sec);
    } else {
      unmatchedSecondary.push(sec);
    }
  }

  const merged: MergedCue[] = [];
  let pairedCount = 0;
  let unmatchedPrimaryCount = 0;

  for (let pIdx = 0; pIdx < primary.length; pIdx++) {
    const pri = primary[pIdx];
    const matches = assignedToPrimary[pIdx];
    matches.sort((a, b) => a.startMs - b.startMs || a.endMs - b.endMs);
    const secondaryText = matches.map((cue) => cue.text).join('\n');

    if (matches.length > 0) {
      pairedCount++;
    } else {
      unmatchedPrimaryCount++;
    }

    merged.push({
      index: 0,
      startMs: pri.startMs,
      endMs: pri.endMs,
      primaryText: pri.text,
      secondaryText,
      mergedText: combineCueTexts(pri.text, secondaryText, options),
      source: matches.length > 0 ? 'both' : 'primary',
    });
  }

  if (options.keepUnmatched) {
    for (const sec of unmatchedSecondary) {
      merged.push({
        index: 0,
        startMs: sec.startMs,
        endMs: sec.endMs,
        primaryText: '',
        secondaryText: sec.text,
        mergedText: combineCueTexts('', sec.text, options),
        source: 'secondary',
      });
    }
  }

  merged.sort((a, b) => a.startMs - b.startMs || a.endMs - b.endMs);
  for (let i = 0; i < merged.length; i++) {
    merged[i].index = i + 1;
  }

  return {
    cues: merged,
    stats: {
      primaryCount: primary.length,
      secondaryCount: secondary.length,
      mergedCount: merged.length,
      pairedCount,
      unmatchedPrimaryCount,
      unmatchedSecondaryCount: unmatchedSecondary.length,
    },
  };
}

function mergeByTimeline(
  primary: readonly SubtitleCue[],
  secondary: readonly SubtitleCue[],
  options: MergeOptions,
): { cues: MergedCue[]; stats: MergeStats } {
  const boundaries = new Set<number>();
  for (const cue of primary) {
    boundaries.add(cue.startMs);
    boundaries.add(cue.endMs);
  }
  for (const cue of secondary) {
    boundaries.add(cue.startMs);
    boundaries.add(cue.endMs);
  }

  const points = Array.from(boundaries).sort((a, b) => a - b);
  const rawMerged: MergedCue[] = [];

  // Sweep the sorted boundaries and keep only the cues on screen, so large files stay responsive.
  let activePrimary: SubtitleCue[] = [];
  let activeSecondary: SubtitleCue[] = [];
  let nextPrimary = 0;
  let nextSecondary = 0;
  const matchedPrimary = new Set<SubtitleCue>();
  const matchedSecondary = new Set<SubtitleCue>();

  for (let i = 0; i < points.length - 1; i++) {
    const startMs = points[i];
    const endMs = points[i + 1];
    if (endMs <= startMs) continue;

    while (nextPrimary < primary.length && primary[nextPrimary].startMs <= startMs) {
      activePrimary.push(primary[nextPrimary++]);
    }
    while (nextSecondary < secondary.length && secondary[nextSecondary].startMs <= startMs) {
      activeSecondary.push(secondary[nextSecondary++]);
    }
    activePrimary = activePrimary.filter((cue) => cue.endMs >= endMs);
    activeSecondary = activeSecondary.filter((cue) => cue.endMs >= endMs);
    if (activePrimary.length > 0 && activeSecondary.length > 0) {
      for (const cue of activePrimary) matchedPrimary.add(cue);
      for (const cue of activeSecondary) matchedSecondary.add(cue);
    }

    if (activePrimary.length === 0 && activeSecondary.length === 0) continue;
    if (!options.keepUnmatched && activePrimary.length === 0) continue;

    const primaryText = activePrimary.map((cue) => cue.text).join('\n');
    const secondaryText = activeSecondary.map((cue) => cue.text).join('\n');
    const source: MergedCue['source'] =
      activePrimary.length > 0 && activeSecondary.length > 0
        ? 'both'
        : activePrimary.length > 0
          ? 'primary'
          : 'secondary';

    const prev = rawMerged[rawMerged.length - 1];
    if (
      prev &&
      prev.endMs === startMs &&
      prev.primaryText === primaryText &&
      prev.secondaryText === secondaryText
    ) {
      prev.endMs = endMs;
      continue;
    }

    rawMerged.push({
      index: 0,
      startMs,
      endMs,
      primaryText,
      secondaryText,
      mergedText: combineCueTexts(primaryText, secondaryText, options),
      source,
    });
  }

  for (let i = 0; i < rawMerged.length; i++) {
    rawMerged[i].index = i + 1;
  }

  return {
    cues: rawMerged,
    stats: {
      primaryCount: primary.length,
      secondaryCount: secondary.length,
      mergedCount: rawMerged.length,
      pairedCount: rawMerged.filter((cue) => cue.source === 'both').length,
      unmatchedPrimaryCount: primary.length - matchedPrimary.size,
      unmatchedSecondaryCount: secondary.length - matchedSecondary.size,
    },
  };
}

export function formatSubtitles(cues: readonly MergedCue[], format: ExportFormat): string {
  if (cues.length === 0) return '';
  const body = cues
    .map(
      (cue, idx) =>
        `${idx + 1}\n${formatTimestamp(cue.startMs, format)} --> ${formatTimestamp(cue.endMs, format)}\n${cue.mergedText}`,
    )
    .join('\n\n');
  return format === 'vtt' ? `WEBVTT\n\n${body}\n` : `${body}\n`;
}

export function mergeSubtitles(
  primaryRaw: string,
  secondaryRaw: string,
  partialOptions: Partial<MergeOptions> = {},
): MergeResult {
  const options: MergeOptions = { ...DEFAULT_MERGE_OPTIONS, ...partialOptions };

  if (
    !Number.isFinite(options.secondaryOffsetMs) ||
    Math.abs(options.secondaryOffsetMs) > MAX_OFFSET_MS
  ) {
    throw new MergeError(
      'invalid_offset',
      `Secondary offset must be between -${MAX_OFFSET_MS} and ${MAX_OFFSET_MS} ms.`,
    );
  }

  // Timeline union ignores the threshold, and the UI hides the field there.
  if (
    options.strategy === 'overlap' &&
    (!Number.isFinite(options.minOverlapMs) ||
      options.minOverlapMs < 0 ||
      options.minOverlapMs > MAX_OVERLAP_THRESHOLD_MS)
  ) {
    throw new MergeError(
      'invalid_overlap',
      `Minimum overlap must be between 0 and ${MAX_OVERLAP_THRESHOLD_MS} ms.`,
    );
  }

  if (options.secondaryColorEnabled && !HEX_COLOR_RE.test(options.secondaryColor)) {
    throw new MergeError('invalid_color', 'Secondary color must be a 6-digit hex code.');
  }

  const primaryParsed = parseSrt(primaryRaw, MAX_INPUT_BYTES, 'primary');
  const secondaryParsed = parseSrt(secondaryRaw, MAX_INPUT_BYTES, 'secondary');
  const primaryCues = toExportCues(primaryRaw, primaryParsed.cues, options.format);
  const shiftedSecondary = applyOffset(
    toExportCues(secondaryRaw, secondaryParsed.cues, options.format),
    Math.round(options.secondaryOffsetMs),
  );

  const merged =
    options.strategy === 'timeline'
      ? mergeByTimeline(primaryCues, shiftedSecondary, options)
      : mergeByOverlap(primaryCues, shiftedSecondary, options);

  return {
    cues: merged.cues,
    output: formatSubtitles(merged.cues, options.format),
    stats: merged.stats,
    primaryWarnings: primaryParsed.warnings,
    secondaryWarnings: secondaryParsed.warnings,
  };
}
