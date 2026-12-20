export type SubtitleFormat = 'vtt' | 'srt';
export type DirectionMode = 'auto' | 'vtt-to-srt' | 'srt-to-vtt';
export type VoiceTagMode = 'prefix' | 'keep' | 'strip';

export type ConvertOptions = {
  direction: DirectionMode;
  voiceTagMode: VoiceTagMode;
  stripCueSettings: boolean;
  stripInlineTags: boolean;
  shiftMs: number;
  includeBom: boolean;
  mergeDuplicates: boolean;
  reIndex: boolean;
};

export type ConvertedCue = {
  index: number;
  originalId?: string;
  startMs: number;
  endMs: number;
  durationMs: number;
  startFormatted: string;
  endFormatted: string;
  text: string;
  settings?: string;
};

export type DiagnosticKind =
  | 'style_block_stripped'
  | 'note_block_stripped'
  | 'region_block_stripped'
  | 'cue_settings_stripped'
  | 'inline_tags_stripped'
  | 'karaoke_tags_stripped'
  | 'voice_tags_converted'
  | 'voice_tags_stripped'
  | 'short_timestamps_normalized'
  | 'empty_cue_dropped'
  | 'duplicate_cue_merged'
  | 'timestamp_clamped_zero'
  | 'malformed_block_skipped'
  | 'invalid_range_skipped';

export type DiagnosticEntry = {
  line: number;
  kind: DiagnosticKind;
  detail?: string;
};

export type ConvertStats = {
  sourceFormat: SubtitleFormat;
  targetFormat: SubtitleFormat;
  cuesIn: number;
  cuesOut: number;
  headerBlocksStripped: number;
  styleBlocksStripped: number;
  noteBlocksStripped: number;
  regionBlocksStripped: number;
  cueSettingsStripped: number;
  inlineTagsStripped: number;
  karaokeTagsStripped: number;
  voiceTagsHandled: number;
  shortTimestampsNormalized: number;
  emptyCuesDropped: number;
  duplicateCuesMerged: number;
  clampedToZero: number;
  skippedBlocks: number;
  totalCleaned: number;
  totalDurationMs: number;
};

export type ConvertErrorCode =
  | 'empty_input'
  | 'input_too_large'
  | 'invalid_shift'
  | 'no_valid_cues';

export type ConvertOk = {
  ok: true;
  output: string;
  outputNoBom: string;
  cues: ConvertedCue[];
  previewCues: ConvertedCue[];
  diagnostics: DiagnosticEntry[];
  stats: ConvertStats;
  fileExtension: SubtitleFormat;
  mimeType: string;
};

export type ConvertErr = {
  ok: false;
  error: ConvertErrorCode;
};

export type ConvertResult = ConvertOk | ConvertErr;

export const MAX_INPUT_BYTES = 2 * 1024 * 1024;
export const MIN_SHIFT_MS = -86_400_000;
export const MAX_SHIFT_MS = 86_400_000;
export const MAX_PREVIEW_CUES = 25;
export const UTF8_BOM = '\uFEFF';

export const DEFAULT_OPTIONS: ConvertOptions = {
  direction: 'auto',
  voiceTagMode: 'prefix',
  stripCueSettings: true,
  stripInlineTags: true,
  shiftMs: 0,
  includeBom: false,
  mergeDuplicates: true,
  reIndex: true,
};

export const SAMPLE_VTT = `WEBVTT - Podcast Episode 12

STYLE
::cue(.yellow) {
  color: #ffd54f;
}

NOTE Intro sequence exported from browser editor

REGION
id:lower
width:80%
lines:2

00:00.500 --> 00:03.200 align:start position:10%
<v Host>Welcome back to <c.yellow>Signal Lab</c>.</v>

NOTE Auto-caption duplicate cue below

00:03.200 --> 00:04.000 align:start position:10%
<v Host>Welcome back to <c.yellow>Signal Lab</c>.</v>

00:04.500 --> 00:08.000 line:85%
<v Guest>Today we <00:05.100>test <i>clean</i> subtitle conversion.</v>

00:08.200 --> 00:12.000
<v Host>Every timestamp shifts smoothly and keeps audio synced.</v>`;

export const SAMPLE_SRT = `1
00:00:00,500 --> 00:00:03,400
Welcome back to <i>Signal Lab</i>.

2
00:00:03,800 --> 00:00:07,200
Today we convert SRT captions into clean WebVTT.

3
00:00:07,500 --> 00:00:11,000
All timing shifts run privately in your browser.`;

type LineEntry = {
  lineNumber: number;
  text: string;
};

type RawBlock = {
  startLine: number;
  lines: LineEntry[];
};

const FULL_TS_PATTERN = /^(\d{1,}):([0-5]\d):([0-5]\d)([.,])(\d{3})$/;
const SHORT_TS_PATTERN = /^([0-5]?\d):([0-5]\d)([.,])(\d{3})$/;
const TIMING_LINE_PATTERN = /^(\S+)\s*-->\s*(\S+)(?:\s+(.*))?$/;
const VTT_SETTING_PATTERN = /(?:^|\s)(?:align|line|position|size|vertical|region):\S+/;
const KARAOKE_TAG_PATTERN = /<(?:\d{1,}:)?[0-5]\d:[0-5]\d\.\d{3}>/g;
const VOICE_OPEN_TAG_PATTERN = /<v(?:\.[^>\s]+)*\s+([^>]+)>/gi;
const VOICE_CLOSE_TAG_PATTERN = /<\/v>/gi;
const VOICE_TAG_ANY_PATTERN = /<\/?v(?:\.[^>\s]+)*(?:\s+[^>]+)?>/gi;
const INLINE_TAG_PATTERN = /<\/?[a-zA-Z][a-zA-Z0-9._-]*(?:\s+[^<>]*)?>/g;
const NUMERIC_ID_PATTERN = /^\d+$/;
const WEBVTT_HEADER_PATTERN = /^WEBVTT(?:\s|$)/;
const STYLE_HEADER_PATTERN = /^STYLE(?:\s|$)/;
const REGION_HEADER_PATTERN = /^REGION(?:\s|$)/;
const NOTE_HEADER_PATTERN = /^NOTE(?:\s|$)/;

function byteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

function normalizeNewlines(raw: string): string {
  const stripped = raw.startsWith(UTF8_BOM) ? raw.slice(1) : raw;
  return stripped.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
}

function pad2(n: number): string {
  return String(Math.floor(n)).padStart(2, '0');
}

function pad3(n: number): string {
  return String(Math.floor(n)).padStart(3, '0');
}

export function formatTimestamp(ms: number, separator: ',' | '.' = ','): string {
  const clamped = Math.max(0, Math.round(ms));
  const hours = Math.floor(clamped / 3_600_000);
  const minutes = Math.floor((clamped % 3_600_000) / 60_000);
  const seconds = Math.floor((clamped % 60_000) / 1000);
  const millis = clamped % 1000;
  return `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}${separator}${pad3(millis)}`;
}

export function parseTimestamp(
  raw: string,
): { ms: number; isShort: boolean; separator: ',' | '.' } | null {
  const trimmed = raw.trim();
  const fullMatch = FULL_TS_PATTERN.exec(trimmed);
  if (fullMatch) {
    const hours = Number(fullMatch[1]);
    const minutes = Number(fullMatch[2]);
    const seconds = Number(fullMatch[3]);
    const separator = fullMatch[4] as ',' | '.';
    const millis = Number(fullMatch[5]);
    return {
      ms: ((hours * 60 + minutes) * 60 + seconds) * 1000 + millis,
      isShort: false,
      separator,
    };
  }
  const shortMatch = SHORT_TS_PATTERN.exec(trimmed);
  if (shortMatch) {
    const minutes = Number(shortMatch[1]);
    const seconds = Number(shortMatch[2]);
    const separator = shortMatch[3] as ',' | '.';
    const millis = Number(shortMatch[4]);
    return {
      ms: (minutes * 60 + seconds) * 1000 + millis,
      isShort: true,
      separator,
    };
  }
  return null;
}

export function detectFormat(raw: string): SubtitleFormat {
  const normalized = normalizeNewlines(raw);
  const lines = normalized.split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (WEBVTT_HEADER_PATTERN.test(trimmed)) return 'vtt';
    break;
  }

  let dotTimingCount = 0;
  let commaTimingCount = 0;
  let hasVttDirective = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (
      STYLE_HEADER_PATTERN.test(trimmed) ||
      REGION_HEADER_PATTERN.test(trimmed) ||
      NOTE_HEADER_PATTERN.test(trimmed)
    ) {
      hasVttDirective = true;
    }
    const match = TIMING_LINE_PATTERN.exec(trimmed);
    if (!match) continue;
    const start = parseTimestamp(match[1]);
    const end = parseTimestamp(match[2]);
    if (!start || !end) continue;
    if (start.separator === '.' || end.separator === '.' || start.isShort || end.isShort) {
      dotTimingCount += 1;
    } else {
      commaTimingCount += 1;
    }
  }

  if (hasVttDirective && dotTimingCount >= commaTimingCount) return 'vtt';
  if (dotTimingCount > commaTimingCount) return 'vtt';
  return 'srt';
}

function splitBlocks(normalized: string): RawBlock[] {
  const lines = normalized.split('\n');
  const blocks: RawBlock[] = [];
  let current: LineEntry[] = [];

  for (let i = 0; i < lines.length; i += 1) {
    const text = lines[i];
    if (text.trim() === '') {
      if (current.length > 0) {
        blocks.push({ startLine: current[0].lineNumber, lines: current });
        current = [];
      }
      continue;
    }
    current.push({ lineNumber: i + 1, text });
  }

  if (current.length > 0) {
    blocks.push({ startLine: current[0].lineNumber, lines: current });
  }

  return blocks;
}

function decodeBasicEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&amp;/gi, '&');
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

type CleanTextStats = {
  text: string;
  voiceTagsConverted: number;
  voiceTagsStripped: number;
  karaokeTagsStripped: number;
  inlineTagsStripped: number;
};

function cleanCueText(rawText: string, options: ConvertOptions): CleanTextStats {
  let voiceTagsConverted = 0;
  let voiceTagsStripped = 0;
  let karaokeTagsStripped = 0;
  let inlineTagsStripped = 0;

  const lines = rawText.split('\n');
  const cleanedLines: string[] = [];

  for (const rawLine of lines) {
    let line = rawLine;
    const savedVoiceTokens: string[] = [];

    if (options.voiceTagMode === 'prefix') {
      line = line.replace(
        VOICE_OPEN_TAG_PATTERN,
        (_match: string, speakerRaw: string, offset: number): string => {
          voiceTagsConverted += 1;
          const speaker = speakerRaw.trim();
          if (!speaker) return '';
          const prefixCheck = new RegExp(`^\\s*${escapeRegExp(speaker)}\\s*:`, 'i');
          const remainderAfterOpen = line.slice(offset + _match.length);
          if (prefixCheck.test(remainderAfterOpen)) {
            return '';
          }
          return `${speaker}: `;
        },
      );
      line = line.replace(VOICE_CLOSE_TAG_PATTERN, '');
    } else if (options.voiceTagMode === 'strip') {
      line = line.replace(VOICE_OPEN_TAG_PATTERN, (): string => {
        voiceTagsStripped += 1;
        return '';
      });
      line = line.replace(VOICE_CLOSE_TAG_PATTERN, '');
    } else {
      // Protect <v ...> and </v> tags when inline tag stripping is enabled
      line = line.replace(VOICE_TAG_ANY_PATTERN, (match: string): string => {
        const token = `\u0000VTAG_${savedVoiceTokens.length}\u0000`;
        savedVoiceTokens.push(match);
        return token;
      });
    }

    if (options.stripInlineTags) {
      line = line.replace(KARAOKE_TAG_PATTERN, (): string => {
        karaokeTagsStripped += 1;
        return '';
      });
      line = line.replace(INLINE_TAG_PATTERN, (): string => {
        inlineTagsStripped += 1;
        return '';
      });
      line = decodeBasicEntities(line);
      line = line.replace(/[ \t]{2,}/g, ' ').trim();
    } else {
      line = line.trim();
    }

    if (savedVoiceTokens.length > 0) {
      line = line.replace(/\u0000VTAG_(\d+)\u0000/g, (_match: string, idxStr: string): string => {
        const idx = Number(idxStr);
        return savedVoiceTokens[idx] ?? '';
      });
    }

    if (line.length > 0) {
      cleanedLines.push(line);
    }
  }

  return {
    text: cleanedLines.join('\n').trim(),
    voiceTagsConverted,
    voiceTagsStripped,
    karaokeTagsStripped,
    inlineTagsStripped,
  };
}

function resolveDirection(
  raw: string,
  mode: DirectionMode,
): { sourceFormat: SubtitleFormat; targetFormat: SubtitleFormat } {
  if (mode === 'vtt-to-srt') {
    return { sourceFormat: 'vtt', targetFormat: 'srt' };
  }
  if (mode === 'srt-to-vtt') {
    return { sourceFormat: 'srt', targetFormat: 'vtt' };
  }
  const detected = detectFormat(raw);
  return {
    sourceFormat: detected,
    targetFormat: detected === 'vtt' ? 'srt' : 'vtt',
  };
}

function formatCueOutput(
  cues: ConvertedCue[],
  targetFormat: SubtitleFormat,
  reIndex: boolean,
): string {
  const blocks: string[] = [];

  for (let i = 0; i < cues.length; i += 1) {
    const cue = cues[i];
    const headerLines: string[] = [];

    if (targetFormat === 'srt') {
      const id =
        !reIndex && cue.originalId && NUMERIC_ID_PATTERN.test(cue.originalId)
          ? cue.originalId
          : String(cue.index);
      headerLines.push(id);
    } else if (reIndex) {
      headerLines.push(String(cue.index));
    } else if (cue.originalId) {
      headerLines.push(cue.originalId);
    }

    const timingSuffix =
      targetFormat === 'vtt' && cue.settings && cue.settings.trim().length > 0
        ? ` ${cue.settings.trim()}`
        : '';
    headerLines.push(`${cue.startFormatted} --> ${cue.endFormatted}${timingSuffix}`);
    headerLines.push(cue.text);

    blocks.push(headerLines.join('\n'));
  }

  if (targetFormat === 'vtt') {
    return `WEBVTT\n\n${blocks.join('\n\n')}`;
  }
  return blocks.join('\n\n');
}

export function convertSubtitles(
  rawInput: string,
  partialOptions?: Partial<ConvertOptions>,
): ConvertResult {
  const options: ConvertOptions = {
    ...DEFAULT_OPTIONS,
    ...partialOptions,
  };

  if (byteLength(rawInput) > MAX_INPUT_BYTES) {
    return { ok: false, error: 'input_too_large' };
  }

  const normalized = normalizeNewlines(rawInput);
  if (normalized.trim().length === 0) {
    return { ok: false, error: 'empty_input' };
  }

  if (
    !Number.isFinite(options.shiftMs) ||
    options.shiftMs < MIN_SHIFT_MS ||
    options.shiftMs > MAX_SHIFT_MS
  ) {
    return { ok: false, error: 'invalid_shift' };
  }

  const { sourceFormat, targetFormat } = resolveDirection(normalized, options.direction);
  const separator: ',' | '.' = targetFormat === 'srt' ? ',' : '.';
  const blocks = splitBlocks(normalized);

  const diagnostics: DiagnosticEntry[] = [];
  const cues: ConvertedCue[] = [];

  let cuesIn = 0;
  let styleBlocksStripped = 0;
  let noteBlocksStripped = 0;
  let regionBlocksStripped = 0;
  let cueSettingsStripped = 0;
  let inlineTagsStripped = 0;
  let karaokeTagsStripped = 0;
  let voiceTagsHandled = 0;
  let shortTimestampsNormalized = 0;
  let emptyCuesDropped = 0;
  let duplicateCuesMerged = 0;
  let clampedToZero = 0;
  let skippedBlocks = 0;

  for (let b = 0; b < blocks.length; b += 1) {
    const block = blocks[b];
    const firstLineTrimmed = block.lines[0].text.trim();

    if (b === 0 && WEBVTT_HEADER_PATTERN.test(firstLineTrimmed)) {
      continue;
    }

    if (STYLE_HEADER_PATTERN.test(firstLineTrimmed)) {
      styleBlocksStripped += 1;
      diagnostics.push({ line: block.startLine, kind: 'style_block_stripped' });
      continue;
    }

    if (NOTE_HEADER_PATTERN.test(firstLineTrimmed)) {
      noteBlocksStripped += 1;
      diagnostics.push({ line: block.startLine, kind: 'note_block_stripped' });
      continue;
    }

    if (REGION_HEADER_PATTERN.test(firstLineTrimmed)) {
      regionBlocksStripped += 1;
      diagnostics.push({ line: block.startLine, kind: 'region_block_stripped' });
      continue;
    }

    let timingIndex = -1;
    let timingMatch: RegExpExecArray | null = null;
    for (let i = 0; i < Math.min(block.lines.length, 2); i += 1) {
      const candidate = TIMING_LINE_PATTERN.exec(block.lines[i].text.trim());
      if (candidate) {
        timingIndex = i;
        timingMatch = candidate;
        break;
      }
    }

    if (timingIndex === -1 || !timingMatch) {
      skippedBlocks += 1;
      diagnostics.push({
        line: block.startLine,
        kind: 'malformed_block_skipped',
        detail: firstLineTrimmed.slice(0, 60),
      });
      continue;
    }

    const timingLineNumber = block.lines[timingIndex].lineNumber;
    const parsedStart = parseTimestamp(timingMatch[1]);
    const parsedEnd = parseTimestamp(timingMatch[2]);

    if (!parsedStart || !parsedEnd) {
      skippedBlocks += 1;
      diagnostics.push({
        line: timingLineNumber,
        kind: 'malformed_block_skipped',
        detail: block.lines[timingIndex].text.trim().slice(0, 60),
      });
      continue;
    }

    cuesIn += 1;

    let shortInCue = 0;
    if (parsedStart.isShort) shortInCue += 1;
    if (parsedEnd.isShort) shortInCue += 1;
    if (shortInCue > 0) {
      shortTimestampsNormalized += shortInCue;
      diagnostics.push({
        line: timingLineNumber,
        kind: 'short_timestamps_normalized',
        detail: String(shortInCue),
      });
    }

    const rawSettings = (timingMatch[3] ?? '').trim();
    const hasSettings = rawSettings.length > 0 && VTT_SETTING_PATTERN.test(rawSettings);
    let preservedSettings: string | undefined;

    if (rawSettings.length > 0) {
      if (options.stripCueSettings || targetFormat === 'srt') {
        if (hasSettings || targetFormat === 'srt') {
          cueSettingsStripped += 1;
          diagnostics.push({
            line: timingLineNumber,
            kind: 'cue_settings_stripped',
            detail: rawSettings,
          });
        }
      } else {
        preservedSettings = rawSettings;
      }
    }

    let startMs = Math.round(parsedStart.ms + options.shiftMs);
    const endMs = Math.round(parsedEnd.ms + options.shiftMs);

    if (endMs <= 0 || parsedEnd.ms <= parsedStart.ms) {
      skippedBlocks += 1;
      diagnostics.push({
        line: timingLineNumber,
        kind: 'invalid_range_skipped',
      });
      continue;
    }

    if (startMs < 0) {
      startMs = 0;
      clampedToZero += 1;
      diagnostics.push({
        line: timingLineNumber,
        kind: 'timestamp_clamped_zero',
      });
    }

    if (endMs <= startMs) {
      skippedBlocks += 1;
      diagnostics.push({
        line: timingLineNumber,
        kind: 'invalid_range_skipped',
      });
      continue;
    }

    const originalId = timingIndex > 0 ? block.lines[0].text.trim() : undefined;
    const rawCueText = block.lines
      .slice(timingIndex + 1)
      .map((entry) => entry.text)
      .join('\n');

    const cleaned = cleanCueText(rawCueText, options);

    if (cleaned.voiceTagsConverted > 0) {
      voiceTagsHandled += cleaned.voiceTagsConverted;
      diagnostics.push({
        line: timingLineNumber,
        kind: 'voice_tags_converted',
        detail: String(cleaned.voiceTagsConverted),
      });
    }

    if (cleaned.voiceTagsStripped > 0) {
      voiceTagsHandled += cleaned.voiceTagsStripped;
      diagnostics.push({
        line: timingLineNumber,
        kind: 'voice_tags_stripped',
        detail: String(cleaned.voiceTagsStripped),
      });
    }

    if (cleaned.karaokeTagsStripped > 0) {
      karaokeTagsStripped += cleaned.karaokeTagsStripped;
      diagnostics.push({
        line: timingLineNumber,
        kind: 'karaoke_tags_stripped',
        detail: String(cleaned.karaokeTagsStripped),
      });
    }

    if (cleaned.inlineTagsStripped > 0) {
      inlineTagsStripped += cleaned.inlineTagsStripped;
      diagnostics.push({
        line: timingLineNumber,
        kind: 'inline_tags_stripped',
        detail: String(cleaned.inlineTagsStripped),
      });
    }

    if (cleaned.text.length === 0) {
      emptyCuesDropped += 1;
      diagnostics.push({
        line: timingLineNumber,
        kind: 'empty_cue_dropped',
      });
      continue;
    }

    if (options.mergeDuplicates && cues.length > 0) {
      const prev = cues[cues.length - 1];
      if (prev.text === cleaned.text) {
        prev.endMs = Math.max(prev.endMs, endMs);
        prev.durationMs = prev.endMs - prev.startMs;
        prev.endFormatted = formatTimestamp(prev.endMs, separator);
        duplicateCuesMerged += 1;
        diagnostics.push({
          line: timingLineNumber,
          kind: 'duplicate_cue_merged',
        });
        continue;
      }
    }

    cues.push({
      index: cues.length + 1,
      originalId,
      startMs,
      endMs,
      durationMs: endMs - startMs,
      startFormatted: formatTimestamp(startMs, separator),
      endFormatted: formatTimestamp(endMs, separator),
      text: cleaned.text,
      settings: preservedSettings,
    });
  }

  if (cues.length === 0) {
    return { ok: false, error: 'no_valid_cues' };
  }

  const headerBlocksStripped = styleBlocksStripped + noteBlocksStripped + regionBlocksStripped;
  const totalCleaned =
    headerBlocksStripped +
    cueSettingsStripped +
    inlineTagsStripped +
    karaokeTagsStripped +
    voiceTagsHandled;

  let totalDurationMs = 0;
  for (const cue of cues) {
    if (cue.endMs > totalDurationMs) {
      totalDurationMs = cue.endMs;
    }
  }

  const outputNoBom = formatCueOutput(cues, targetFormat, options.reIndex);
  const output = options.includeBom ? UTF8_BOM + outputNoBom : outputNoBom;

  return {
    ok: true,
    output,
    outputNoBom,
    cues,
    previewCues: cues.slice(0, MAX_PREVIEW_CUES),
    diagnostics,
    stats: {
      sourceFormat,
      targetFormat,
      cuesIn,
      cuesOut: cues.length,
      headerBlocksStripped,
      styleBlocksStripped,
      noteBlocksStripped,
      regionBlocksStripped,
      cueSettingsStripped,
      inlineTagsStripped,
      karaokeTagsStripped,
      voiceTagsHandled,
      shortTimestampsNormalized,
      emptyCuesDropped,
      duplicateCuesMerged,
      clampedToZero,
      skippedBlocks,
      totalCleaned,
      totalDurationMs,
    },
    fileExtension: targetFormat,
    mimeType: targetFormat === 'vtt' ? 'text/vtt' : 'application/x-subrip',
  };
}
