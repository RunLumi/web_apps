export type SubtitleFormat = 'srt' | 'vtt' | 'sbv' | 'ass';

export type OutputMode = 'paragraphs' | 'lines' | 'markdown';

export type TranscriptErrorCode =
  | 'empty_input'
  | 'input_too_large'
  | 'no_valid_cues'
  | 'invalid_pause_threshold';

export type ParseWarningCode =
  | 'missing_timing'
  | 'malformed_timestamp'
  | 'invalid_range'
  | 'empty_cue';

export type TranscriptOptions = {
  stripTags: boolean;
  removeSoundCues: boolean;
  deduplicateRolling: boolean;
  mergeParagraphs: boolean;
  pauseThresholdSec: number;
  breakOnSentenceEnd: boolean;
  keepSpeakers: boolean;
  includeTimestamps: boolean;
  outputMode: OutputMode;
};

export const DEFAULT_OPTIONS: TranscriptOptions = {
  stripTags: true,
  removeSoundCues: true,
  deduplicateRolling: true,
  mergeParagraphs: true,
  pauseThresholdSec: 2.0,
  breakOnSentenceEnd: false,
  keepSpeakers: true,
  includeTimestamps: false,
  outputMode: 'paragraphs',
};

export const MAX_INPUT_BYTES = 2 * 1024 * 1024;
export const MIN_PAUSE_SEC = 0;
export const MAX_PAUSE_SEC = 60;
export const READING_WPM = 200;

export const SAMPLE_SRT = `1
00:00:00,000 --> 00:00:01,500
[Music]

2
00:00:01,500 --> 00:00:03,800
HOST: <i>Welcome back</i> to the audio lab.

3
00:00:03,800 --> 00:00:06,200
<i>Welcome back</i> to the audio lab.
Today we are testing clean captions.

4
00:00:06,200 --> 00:00:08,500
Today we are testing clean captions.
(applause)

5
00:00:11,000 --> 00:00:14,200
>> GUEST: Removing timestamps makes every episode
easier to read and search.

6
00:00:14,200 --> 00:00:15,400
easier to read and search.
♪ outro music ♪

7
00:00:15,500 --> 00:00:17,300
<font color="#ffff00">Thanks for listening!</font>`;

export type RawCue = {
  index: number;
  startMs: number;
  endMs: number;
  rawText: string;
  speakerHint?: string;
};

export type ParseWarning = {
  block: number;
  code: ParseWarningCode;
};

export type TranscriptBlock = {
  startMs: number;
  speaker: string | null;
  text: string;
};

export type TranscriptSummary = {
  detectedFormat: SubtitleFormat;
  cuesParsed: number;
  cuesKept: number;
  cuesRemoved: number;
  duplicateLinesRemoved: number;
  wordCount: number;
  charCount: number;
  paragraphCount: number;
  readingTimeSeconds: number;
  readingTimeMinutes: number;
};

export type TranscriptSuccess = {
  ok: true;
  format: SubtitleFormat;
  output: string;
  blocks: TranscriptBlock[];
  warnings: ParseWarning[];
  summary: TranscriptSummary;
};

export type TranscriptFailure = {
  ok: false;
  error: TranscriptErrorCode;
};

export type TranscriptResult = TranscriptSuccess | TranscriptFailure;

const TIMING_ARROW = '-->';
const SRT_VTT_TIMESTAMP_RE = /^(?:(\d{1,3}):)?([0-5]\d):([0-5]\d)[,.](\d{1,3})$/;
const SBV_RANGE_RE = /^(\d{1,3}:[0-5]\d:[0-5]\d\.\d{1,3})\s*,\s*(\d{1,3}:[0-5]\d:[0-5]\d\.\d{1,3})$/;
const ASS_TIMESTAMP_RE = /^(\d{1,3}):([0-5]\d):([0-5]\d)[.,](\d{1,3})$/;
const WEBVTT_HEADER_RE = /^WEBVTT(?:[\t ]|$)/i;
const WEBVTT_META_BLOCK_RE = /^(?:NOTE(?:[\t \n]|$)|STYLE\b|REGION\b)/i;
const ASS_SECTION_RE = /^\[(?:Script Info|V4\+? Styles|Events)\]/im;
const ASS_EVENTS_HEADER_RE = /^\[Events\]\s*$/im;
const ASS_OVERRIDE_RE = /\{\\[^}]*\}/g;
const VTT_VOICE_OPEN_RE = /<v(?:\.[^>\s]+)*\s+([^>]+)>/i;
const HTML_TAG_RE = /<[^>]*>/g;
const SOUND_BRACKET_RE = /\[[^\]\n]{1,60}\]/g;
const SOUND_PAREN_RE = /\([^)\n]{1,60}\)/g;
const SOUND_ASTERISK_RE = /\*[^*\n]{1,40}\*/g;
const SOUND_MUSIC_SPAN_RE = /[♪♫][^♪♫\n]*[♪♫]/g;
const SOUND_MUSIC_CHAR_RE = /[♪♫]+/g;
const SPEAKER_PREFIX_RE = /^(?:>>+\s*)?([\p{L}][\p{L}\p{N}._' -]{0,28}):\s+(.*)$/u;
const CHEVRON_PREFIX_RE = /^(>>+)\s*(.*)$/;
const SENTENCE_END_RE = /[.!?…]["')\]»”’]*$/u;
const WORD_TOKEN_RE = /[\p{L}\p{N}]/u;

const textEncoder = new TextEncoder();

export function utf8ByteLength(text: string): number {
  return textEncoder.encode(text).length;
}

export function normalizeNewlines(input: string): string {
  const withoutBom = input.startsWith('\uFEFF') ? input.slice(1) : input;
  return withoutBom.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
}

export function formatMarkerTimestamp(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) {
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function parseTimestampMs(raw: string): number | null {
  const token = raw.trim().split(/[\t ]+/)[0];
  if (!token) return null;
  const match = SRT_VTT_TIMESTAMP_RE.exec(token);
  if (!match) return null;

  const hours = match[1] ? Number(match[1]) : 0;
  const minutes = Number(match[2]);
  const seconds = Number(match[3]);
  const ms = Number(match[4].padEnd(3, '0'));
  if (!Number.isFinite(hours) || !Number.isFinite(minutes) || !Number.isFinite(seconds) || !Number.isFinite(ms)) {
    return null;
  }
  return ((hours * 60 + minutes) * 60 + seconds) * 1000 + ms;
}

function parseAssTimestampMs(raw: string): number | null {
  const match = ASS_TIMESTAMP_RE.exec(raw.trim());
  if (!match) return null;

  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  const seconds = Number(match[3]);
  const fracRaw = match[4];
  const ms = fracRaw.length === 2 ? Number(fracRaw) * 10 : Number(fracRaw.padEnd(3, '0'));
  if (!Number.isFinite(hours) || !Number.isFinite(minutes) || !Number.isFinite(seconds) || !Number.isFinite(ms)) {
    return null;
  }
  return ((hours * 60 + minutes) * 60 + seconds) * 1000 + ms;
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&amp;/gi, '&');
}

export function detectFormat(rawInput: string): SubtitleFormat {
  const normalized = normalizeNewlines(rawInput);
  const trimmed = normalized.trim();
  if (!trimmed) return 'srt';

  const firstLine = trimmed.split('\n', 1)[0].trim();
  if (WEBVTT_HEADER_RE.test(firstLine)) {
    return 'vtt';
  }

  if (ASS_SECTION_RE.test(trimmed) || /^Dialogue\s*:/im.test(trimmed)) {
    return 'ass';
  }

  const lines = trimmed.split('\n').map((line) => line.trim());
  const hasArrow = lines.some((line) => line.includes(TIMING_ARROW));
  if (!hasArrow && lines.some((line) => SBV_RANGE_RE.test(line))) {
    return 'sbv';
  }

  return 'srt';
}

function parseSrtOrVtt(normalized: string, isVtt: boolean): { cues: RawCue[]; warnings: ParseWarning[] } {
  const blocks = normalized
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter((block) => block.length > 0);

  const cues: RawCue[] = [];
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

    const rawText = lines.slice(arrowLineIndex + 1).join('\n').trim();
    if (!rawText) {
      warnings.push({ block: blockNumber, code: 'empty_cue' });
      continue;
    }

    cues.push({
      index: cues.length + 1,
      startMs,
      endMs,
      rawText,
    });
  }

  return { cues, warnings };
}

function parseSbv(normalized: string): { cues: RawCue[]; warnings: ParseWarning[] } {
  const blocks = normalized
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter((block) => block.length > 0);

  const cues: RawCue[] = [];
  const warnings: ParseWarning[] = [];

  for (let i = 0; i < blocks.length; i++) {
    const lines = blocks[i].split('\n');
    const blockNumber = i + 1;
    const timingMatch = SBV_RANGE_RE.exec(lines[0].trim());
    if (!timingMatch) {
      warnings.push({ block: blockNumber, code: 'missing_timing' });
      continue;
    }

    const startMs = parseTimestampMs(timingMatch[1]);
    const endMs = parseTimestampMs(timingMatch[2]);
    if (startMs === null || endMs === null) {
      warnings.push({ block: blockNumber, code: 'malformed_timestamp' });
      continue;
    }
    if (endMs <= startMs) {
      warnings.push({ block: blockNumber, code: 'invalid_range' });
      continue;
    }

    const rawText = lines.slice(1).join('\n').trim();
    if (!rawText) {
      warnings.push({ block: blockNumber, code: 'empty_cue' });
      continue;
    }

    cues.push({
      index: cues.length + 1,
      startMs,
      endMs,
      rawText,
    });
  }

  return { cues, warnings };
}

function splitAssFields(payload: string, expectedCount: number): string[] {
  if (expectedCount <= 1) return [payload.trim()];
  const result: string[] = [];
  let cursor = 0;
  for (let i = 0; i < expectedCount - 1; i++) {
    const commaPos = payload.indexOf(',', cursor);
    if (commaPos === -1) {
      result.push(payload.slice(cursor).trim());
      cursor = payload.length;
      break;
    }
    result.push(payload.slice(cursor, commaPos).trim());
    cursor = commaPos + 1;
  }
  if (result.length === expectedCount - 1) {
    result.push(payload.slice(cursor).trim());
  }
  return result;
}

function parseAss(normalized: string): { cues: RawCue[]; warnings: ParseWarning[] } {
  const lines = normalized.split('\n');
  const cues: RawCue[] = [];
  const warnings: ParseWarning[] = [];

  const hasEventsHeader = ASS_EVENTS_HEADER_RE.test(normalized);
  let inEvents = !hasEventsHeader;
  let formatColumns: string[] = [
    'layer',
    'start',
    'end',
    'style',
    'name',
    'marginl',
    'marginr',
    'marginv',
    'effect',
    'text',
  ];

  let dialogueBlock = 0;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith(';')) continue;

    if (line.startsWith('[') && line.endsWith(']')) {
      inEvents = /^\[Events\]$/i.test(line);
      continue;
    }
    if (!inEvents) continue;

    if (/^Format\s*:/i.test(line)) {
      const spec = line.slice(line.indexOf(':') + 1);
      const parsedCols = spec
        .split(',')
        .map((col) => col.trim().toLowerCase())
        .filter((col) => col.length > 0);
      if (parsedCols.length >= 3 && parsedCols.includes('text')) {
        formatColumns = parsedCols;
      }
      continue;
    }

    if (!/^Dialogue\s*:/i.test(line)) continue;
    dialogueBlock += 1;

    const payload = line.slice(line.indexOf(':') + 1).trim();
    const fields = splitAssFields(payload, formatColumns.length);
    const startIdx = formatColumns.indexOf('start');
    const endIdx = formatColumns.indexOf('end');
    const nameIdx = formatColumns.indexOf('name');
    const textIdx = formatColumns.indexOf('text');

    if (startIdx < 0 || endIdx < 0 || textIdx < 0 || fields.length <= Math.max(startIdx, endIdx, textIdx)) {
      warnings.push({ block: dialogueBlock, code: 'missing_timing' });
      continue;
    }

    const startMs = parseAssTimestampMs(fields[startIdx]);
    const endMs = parseAssTimestampMs(fields[endIdx]);
    if (startMs === null || endMs === null) {
      warnings.push({ block: dialogueBlock, code: 'malformed_timestamp' });
      continue;
    }
    if (endMs <= startMs) {
      warnings.push({ block: dialogueBlock, code: 'invalid_range' });
      continue;
    }

    const rawText = fields[textIdx].replace(/\\[Nn]/g, '\n').replace(/\\h/g, ' ').trim();
    if (!rawText) {
      warnings.push({ block: dialogueBlock, code: 'empty_cue' });
      continue;
    }

    const speakerHint = nameIdx >= 0 && nameIdx < fields.length ? fields[nameIdx].trim() : '';

    cues.push({
      index: cues.length + 1,
      startMs,
      endMs,
      rawText,
      ...(speakerHint ? { speakerHint } : {}),
    });
  }

  return { cues, warnings };
}

export function parseSubtitles(rawInput: string): {
  format: SubtitleFormat;
  cues: RawCue[];
  warnings: ParseWarning[];
} {
  const normalized = normalizeNewlines(rawInput);
  if (!normalized.trim()) {
    return { format: 'srt', cues: [], warnings: [] };
  }

  const format = detectFormat(normalized);
  if (format === 'vtt') {
    const parsed = parseSrtOrVtt(normalized, true);
    return { format, ...parsed };
  }
  if (format === 'sbv') {
    const parsed = parseSbv(normalized);
    return { format, ...parsed };
  }
  if (format === 'ass') {
    const parsed = parseAss(normalized);
    return { format, ...parsed };
  }
  const parsed = parseSrtOrVtt(normalized, false);
  return { format, ...parsed };
}

function collapseSpaces(line: string): string {
  return line.replace(/[\t \u00A0]+/g, ' ').trim();
}

function normalizeForComparison(text: string): string {
  return collapseSpaces(text).toLowerCase();
}

function stripSpeakerPrefix(line: string): { speaker: string | null; hasChevron: boolean; body: string } {
  const trimmed = line.trim();
  const speakerMatch = SPEAKER_PREFIX_RE.exec(trimmed);
  if (speakerMatch) {
    const label = speakerMatch[1].trim();
    const rest = speakerMatch[2].trim();
    return { speaker: label, hasChevron: /^>>+/.test(trimmed), body: rest };
  }
  const chevronMatch = CHEVRON_PREFIX_RE.exec(trimmed);
  if (chevronMatch) {
    return { speaker: null, hasChevron: true, body: chevronMatch[2].trim() };
  }
  return { speaker: null, hasChevron: false, body: trimmed };
}

function cleanCueLine(rawLine: string, options: TranscriptOptions): {
  text: string;
  vttSpeaker: string | null;
} {
  let line = rawLine;
  let vttSpeaker: string | null = null;

  if (options.stripTags) {
    const voiceMatch = VTT_VOICE_OPEN_RE.exec(line);
    if (voiceMatch && voiceMatch[1].trim()) {
      vttSpeaker = voiceMatch[1].trim();
    }
    line = line.replace(ASS_OVERRIDE_RE, '').replace(HTML_TAG_RE, '');
    line = decodeHtmlEntities(line);
  }

  if (options.removeSoundCues) {
    line = line
      .replace(SOUND_MUSIC_SPAN_RE, ' ')
      .replace(SOUND_MUSIC_CHAR_RE, ' ')
      .replace(SOUND_BRACKET_RE, ' ')
      .replace(SOUND_PAREN_RE, ' ')
      .replace(SOUND_ASTERISK_RE, ' ');
  }

  return { text: collapseSpaces(line), vttSpeaker };
}

function removeWordOverlap(previousText: string, currentText: string, overlapTime: boolean): string {
  const prevWords = previousText.split(/\s+/).filter((w) => w.length > 0);
  const currWords = currentText.split(/\s+/).filter((w) => w.length > 0);
  const minOverlap = overlapTime ? 2 : 3;
  const maxCheck = Math.min(prevWords.length, currWords.length);

  for (let len = maxCheck; len >= minOverlap; len--) {
    let matches = true;
    for (let i = 0; i < len; i++) {
      const a = prevWords[prevWords.length - len + i].toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
      const b = currWords[i].toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
      if (!a || a !== b) {
        matches = false;
        break;
      }
    }
    if (matches) {
      return currWords.slice(len).join(' ');
    }
  }
  return currentText;
}

function countWords(text: string): number {
  const tokens = text.trim().split(/\s+/).filter((t) => WORD_TOKEN_RE.test(t));
  return tokens.length;
}

function formatLineOutput(
  speaker: string | null,
  hasChevron: boolean,
  body: string,
  options: TranscriptOptions,
): string {
  if (!options.keepSpeakers) {
    return body;
  }
  if (speaker) {
    if (options.outputMode === 'markdown') {
      return `**${speaker}:** ${body}`;
    }
    return `${speaker}: ${body}`;
  }
  if (hasChevron) {
    return `>> ${body}`;
  }
  return body;
}

export function buildTranscript(rawInput: string, options: TranscriptOptions = DEFAULT_OPTIONS): TranscriptResult {
  if (
    !Number.isFinite(options.pauseThresholdSec) ||
    options.pauseThresholdSec < MIN_PAUSE_SEC ||
    options.pauseThresholdSec > MAX_PAUSE_SEC
  ) {
    return { ok: false, error: 'invalid_pause_threshold' };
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

  type ProcessedSegment = {
    startMs: number;
    endMs: number;
    speaker: string | null;
    hasChevron: boolean;
    body: string;
    cueId: number;
  };

  const segments: ProcessedSegment[] = [];
  const recentBodyNorms: string[] = [];
  let lastRawBody = '';
  let duplicateLinesRemoved = 0;
  let cuesKept = 0;
  let prevCueEndMs = -1;

  for (const cue of parsed.cues) {
    const rawLines = cue.rawText.split('\n');
    let cueHasKeptLine = false;
    let cueSpeaker = cue.speakerHint ?? null;
    const isOverlappingOrClose = prevCueEndMs >= 0 && cue.startMs <= prevCueEndMs + 250;

    for (let lineIdx = 0; lineIdx < rawLines.length; lineIdx++) {
      const cleaned = cleanCueLine(rawLines[lineIdx], options);
      if (!cleaned.text) continue;

      const parsedLine = stripSpeakerPrefix(cleaned.text);
      let lineSpeaker = parsedLine.speaker ?? (lineIdx === 0 ? cleaned.vttSpeaker : null);
      if (!lineSpeaker && lineIdx === 0 && cueSpeaker) {
        lineSpeaker = cueSpeaker;
        cueSpeaker = null;
      }
      const lineHasChevron = parsedLine.hasChevron;
      let body = parsedLine.body;
      if (!body) continue;
      const originalBody = body;

      if (options.deduplicateRolling) {
        const bodyNorm = normalizeForComparison(body);
        const lastRawNorm = lastRawBody ? normalizeForComparison(lastRawBody) : '';
        const lastNorm = recentBodyNorms.length > 0 ? recentBodyNorms[recentBodyNorms.length - 1] : '';
        const prevNorm = recentBodyNorms.length > 1 ? recentBodyNorms[recentBodyNorms.length - 2] : '';

        if (
          bodyNorm === lastRawNorm ||
          bodyNorm === lastNorm ||
          (isOverlappingOrClose && prevNorm && bodyNorm === prevNorm)
        ) {
          duplicateLinesRemoved += 1;
          continue;
        }

        if (lastRawNorm && bodyNorm.startsWith(lastRawNorm + ' ')) {
          const trimmedSuffix = body.slice(lastRawNorm.length).trim();
          if (trimmedSuffix) {
            body = trimmedSuffix;
            duplicateLinesRemoved += 1;
          } else {
            duplicateLinesRemoved += 1;
            continue;
          }
        } else if (lastNorm && bodyNorm.startsWith(lastNorm + ' ')) {
          const trimmedSuffix = body.slice(lastNorm.length).trim();
          if (trimmedSuffix) {
            body = trimmedSuffix;
            duplicateLinesRemoved += 1;
          } else {
            duplicateLinesRemoved += 1;
            continue;
          }
        } else if (lastRawBody) {
          const overlappedTrim = removeWordOverlap(lastRawBody, body, isOverlappingOrClose);
          if (overlappedTrim !== body) {
            duplicateLinesRemoved += 1;
            body = overlappedTrim.trim();
            if (!body) continue;
          }
        }

        lastRawBody = originalBody;
        recentBodyNorms.push(normalizeForComparison(originalBody));
        if (recentBodyNorms.length > 4) {
          recentBodyNorms.shift();
        }
      }

      segments.push({
        startMs: cue.startMs,
        endMs: cue.endMs,
        speaker: lineSpeaker,
        hasChevron: lineHasChevron,
        body,
        cueId: cue.index,
      });
      cueHasKeptLine = true;
    }

    if (cueHasKeptLine) {
      cuesKept += 1;
      prevCueEndMs = cue.endMs;
    }
  }

  const pauseThresholdMs = options.pauseThresholdSec * 1000;
  const blocks: TranscriptBlock[] = [];
  const plainBodyParts: string[] = [];
  const outputParts: string[] = [];

  if (options.outputMode === 'lines' || !options.mergeParagraphs) {
    for (const seg of segments) {
      const rendered = formatLineOutput(seg.speaker, seg.hasChevron, seg.body, options);
      const marker = options.includeTimestamps
        ? options.outputMode === 'markdown'
          ? `**[${formatMarkerTimestamp(seg.startMs)}]** `
          : `[${formatMarkerTimestamp(seg.startMs)}] `
        : '';
      blocks.push({ startMs: seg.startMs, speaker: options.keepSpeakers ? seg.speaker : null, text: seg.body });
      plainBodyParts.push(
        options.keepSpeakers && seg.speaker ? `${seg.speaker}: ${seg.body}` : seg.body,
      );
      outputParts.push(`${marker}${rendered}`);
    }
  } else {
    type ParagraphBuilder = {
      startMs: number;
      endMs: number;
      speaker: string | null;
      hasChevron: boolean;
      lines: string[];
    };

    let current: ParagraphBuilder | null = null;

    const flushCurrent = () => {
      if (!current) return;
      const joinedBody = collapseSpaces(current.lines.join(' '));
      const rendered = formatLineOutput(current.speaker, current.hasChevron, joinedBody, options);
      const marker = options.includeTimestamps
        ? options.outputMode === 'markdown'
          ? `**[${formatMarkerTimestamp(current.startMs)}]** `
          : `[${formatMarkerTimestamp(current.startMs)}] `
        : '';
      blocks.push({
        startMs: current.startMs,
        speaker: options.keepSpeakers ? current.speaker : null,
        text: joinedBody,
      });
      plainBodyParts.push(
        options.keepSpeakers && current.speaker ? `${current.speaker}: ${joinedBody}` : joinedBody,
      );
      outputParts.push(`${marker}${rendered}`);
      current = null;
    };

    for (const seg of segments) {
      if (!current) {
        current = {
          startMs: seg.startMs,
          endMs: seg.endMs,
          speaker: seg.speaker,
          hasChevron: seg.hasChevron,
          lines: [seg.body],
        };
        continue;
      }

      const gapMs = seg.startMs - current.endMs;
      const speakerChanged =
        options.keepSpeakers &&
        ((seg.speaker !== null && seg.speaker !== current.speaker) ||
          (seg.hasChevron && !seg.speaker && seg.cueId > 0));
      const pauseBreak = gapMs > pauseThresholdMs;
      const prevLine = current.lines[current.lines.length - 1];
      const sentenceBreak = options.breakOnSentenceEnd && SENTENCE_END_RE.test(prevLine);

      if (speakerChanged || pauseBreak || sentenceBreak) {
        flushCurrent();
        current = {
          startMs: seg.startMs,
          endMs: seg.endMs,
          speaker: seg.speaker,
          hasChevron: seg.hasChevron,
          lines: [seg.body],
        };
      } else {
        current.lines.push(seg.body);
        if (seg.endMs > current.endMs) {
          current.endMs = seg.endMs;
        }
      }
    }
    flushCurrent();
  }

  const separator = options.outputMode === 'lines' || !options.mergeParagraphs ? '\n' : '\n\n';
  const output = outputParts.join(separator);
  const wordCount = countWords(plainBodyParts.join(' '));
  const charCount = Array.from(output).length;
  const readingTimeSeconds = wordCount === 0 ? 0 : Math.round((wordCount / READING_WPM) * 60);
  const readingTimeMinutes = wordCount === 0 ? 0 : Math.ceil(wordCount / READING_WPM);

  return {
    ok: true,
    format: parsed.format,
    output,
    blocks,
    warnings: parsed.warnings,
    summary: {
      detectedFormat: parsed.format,
      cuesParsed: parsed.cues.length,
      cuesKept,
      cuesRemoved: parsed.cues.length - cuesKept,
      duplicateLinesRemoved,
      wordCount,
      charCount,
      paragraphCount: blocks.length,
      readingTimeSeconds,
      readingTimeMinutes,
    },
  };
}
