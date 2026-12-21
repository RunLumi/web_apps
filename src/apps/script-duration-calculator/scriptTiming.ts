/**
 * Pure podcast & video script timing engine.
 * Zero React, DOM, fetch, or storage imports so Node 24 tests run directly.
 */

export const WPM_MIN = 80;
export const WPM_MAX = 260;
export const DEFAULT_WPM = 150;
export const MAX_SCRIPT_CHARS = 250_000;
export const MAX_TARGET_SECONDS = 10_800; // 3 hours
export const MIN_TARGET_SECONDS = 10;
export const MAX_SINGLE_PAUSE_SECONDS = 600;
export const DEFAULT_PAUSE_SECONDS = 1.5;
export const DEFAULT_SFX_SECONDS = 2.0;
export const LONG_SENTENCE_WORDS = 28;

export type PacePresetId = 'slow' | 'conversational' | 'standard' | 'youtube' | 'highEnergy';

export type PacePreset = {
  id: PacePresetId;
  wpm: number;
};

export const PACE_PRESETS: readonly PacePreset[] = [
  { id: 'slow', wpm: 110 },
  { id: 'conversational', wpm: 135 },
  { id: 'standard', wpm: 150 },
  { id: 'youtube', wpm: 165 },
  { id: 'highEnergy', wpm: 185 },
];

export const TARGET_PRESETS: readonly { label: string; seconds: number }[] = [
  { label: '01:00', seconds: 60 },
  { label: '03:00', seconds: 180 },
  { label: '05:00', seconds: 300 },
  { label: '10:00', seconds: 600 },
  { label: '15:00', seconds: 900 },
  { label: '30:00', seconds: 1800 },
];

export const SECTION_COLORS: readonly string[] = [
  '#2563eb',
  '#16a34a',
  '#d97706',
  '#9333ea',
  '#0891b2',
  '#dc2626',
  '#4f46e5',
  '#0d9488',
];

export const DEFAULT_FILLER_PHRASES: readonly string[] = [
  'you know',
  'sort of',
  'kind of',
  'basically',
  'actually',
  'literally',
  'like',
  'um',
  'uh',
];

export const VI_FILLER_PHRASES: readonly string[] = [
  'nói chung là',
  'về cơ bản',
  'kiểu như',
  'thực ra',
  'biết không',
  'à thì',
  'ừm',
  'kiểu là',
];

export type ScriptSegment =
  | {
      type: 'text';
      text: string;
    }
  | {
      type: 'pause';
      raw: string;
      kind: 'pause' | 'beat' | 'sfx' | 'music' | 'silence';
      seconds: number;
    };

export type SectionAnalysis = {
  index: number;
  id: string;
  label: string;
  isDefaultLabel: boolean;
  words: number;
  speakingSeconds: number;
  pauseSeconds: number;
  totalSeconds: number;
  pauseCount: number;
  startSeconds: number;
  endSeconds: number;
  share: number;
  color: string;
  spokenText: string;
  segments: ScriptSegment[];
};

export type FillerHit = {
  phrase: string;
  count: number;
};

export type LongSentenceWarning = {
  sectionIndex: number;
  sectionLabel: string;
  isDefaultLabel: boolean;
  text: string;
  wordCount: number;
};

export type TargetSolverResult = {
  targetSeconds: number;
  deltaSeconds: number;
  roundedDeltaSeconds: number;
  status: 'over' | 'under' | 'exact';
  availableSpeakingSeconds: number;
  pauseExceedsTarget: boolean;
  targetWords: number;
  wordsToAdjust: number; // positive = cut words, negative = add words
  neededWpm: number | null;
  neededWpmStatus: 'comfortable' | 'slow' | 'fast' | 'extreme' | 'impossible';
};

export type SpeedComparisonItem = {
  presetId: PacePresetId;
  wpm: number;
  speakingSeconds: number;
  totalSeconds: number;
  formatted: string;
  deltaFromTargetSeconds: number | null;
};

export type ScriptAnalysis = {
  wpm: number;
  totalWords: number;
  totalChars: number;
  totalSpeakingSeconds: number;
  totalPauseSeconds: number;
  totalSeconds: number;
  totalPauseCount: number;
  pauseShare: number;
  sentenceCount: number;
  avgWordsPerSentence: number;
  longestSentenceWords: number;
  sections: SectionAnalysis[];
  fillers: FillerHit[];
  totalFillerCount: number;
  fillerRatePer100Words: number;
  longSentences: LongSentenceWarning[];
  speedComparison: SpeedComparisonItem[];
  target: TargetSolverResult | null;
  warnings: {
    scriptTruncated: boolean;
    clampedPauseCount: number;
  };
};

export type CueSheetLabels = {
  defaultSectionName: string;
  colSection: string;
  colStart: string;
  colEnd: string;
  colDuration: string;
  colWords: string;
  colPause: string;
  colShare: string;
  totalLabel: string;
  summaryHeader: string;
  wpmLabel: string;
  wordsLabel: string;
  pauseLabel: string;
  runtimeLabel: string;
  targetLabel: string;
  secondsUnit: string;
};

export type TargetParseResult =
  | { ok: true; seconds: number }
  | { ok: false; error: 'empty' | 'format' | 'range' };

/**
 * Clamp WPM strictly into supported range.
 */
export function clampWpm(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_WPM;
  return Math.max(WPM_MIN, Math.min(WPM_MAX, Math.round(value)));
}

/**
 * Format seconds as MM:SS, or H:MM:SS when >= 3600 seconds.
 */
export function formatClock(seconds: number): string {
  const safe = Math.max(0, Math.round(Number.isFinite(seconds) ? seconds : 0));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hours > 0) {
    return `${hours}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}

/**
 * Format signed duration delta as +MM:SS, -MM:SS, or 00:00.
 */
export function formatSignedDelta(seconds: number): string {
  const rounded = Math.round(Number.isFinite(seconds) ? seconds : 0);
  if (rounded === 0) return '00:00';
  const sign = rounded > 0 ? '+' : '-';
  return `${sign}${formatClock(Math.abs(rounded))}`;
}

/**
 * Parse a target time string in MM:SS or H:MM:SS format.
 */
export function parseTargetTime(raw: string): TargetParseResult {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, error: 'empty' };

  const parts = trimmed.split(':');
  if (parts.length !== 2 && parts.length !== 3) {
    return { ok: false, error: 'format' };
  }

  const nums: number[] = [];
  for (const p of parts) {
    if (!/^\d{1,2}$/.test(p)) {
      return { ok: false, error: 'format' };
    }
    nums.push(Number(p));
  }

  let totalSeconds = 0;
  if (nums.length === 2) {
    const [m, s] = nums;
    if (s >= 60) return { ok: false, error: 'format' };
    totalSeconds = m * 60 + s;
  } else {
    const [h, m, s] = nums;
    if (m >= 60 || s >= 60) return { ok: false, error: 'format' };
    totalSeconds = h * 3600 + m * 60 + s;
  }

  if (totalSeconds < MIN_TARGET_SECONDS || totalSeconds > MAX_TARGET_SECONDS) {
    return { ok: false, error: 'range' };
  }

  return { ok: true, seconds: totalSeconds };
}

const PAUSE_KEYWORD_RE = /^(PAUSE|BEAT|SFX|MUSIC|STING|SILENCE)(?:[\s:=-]+(\d+(?:\.\d+)?)\s*(ms|s|sec|secs|second|seconds|m|min|mins|minute|minutes)?)?$/i;

function parsePauseBracket(inner: string): {
  kind: 'pause' | 'beat' | 'sfx' | 'music' | 'silence';
  seconds: number;
  clamped: boolean;
} | null {
  const match = inner.trim().match(PAUSE_KEYWORD_RE);
  if (!match) return null;

  const rawKind = match[1].toLowerCase();
  const kind: 'pause' | 'beat' | 'sfx' | 'music' | 'silence' =
    rawKind === 'beat'
      ? 'beat'
      : rawKind === 'sfx'
        ? 'sfx'
        : rawKind === 'music' || rawKind === 'sting'
          ? 'music'
          : rawKind === 'silence'
            ? 'silence'
            : 'pause';

  if (match[2] === undefined) {
    const defaultSec =
      kind === 'sfx' || kind === 'music' ? DEFAULT_SFX_SECONDS : DEFAULT_PAUSE_SECONDS;
    return { kind, seconds: defaultSec, clamped: false };
  }

  const value = Number(match[2]);
  if (!Number.isFinite(value) || value < 0) return null;

  const unit = (match[3] ?? 's').toLowerCase();
  let seconds = value;
  if (unit === 'ms') {
    seconds = value / 1000;
  } else if (unit === 'm' || unit === 'min' || unit === 'mins' || unit === 'minute' || unit === 'minutes') {
    seconds = value * 60;
  }

  if (seconds > MAX_SINGLE_PAUSE_SECONDS) {
    return { kind, seconds: MAX_SINGLE_PAUSE_SECONDS, clamped: true };
  }

  return { kind, seconds, clamped: false };
}

const HEADING_RE = /^#{1,4}\s+(.+?)\s*#*$/;
const STANDALONE_TAG_RE = /^\[([^\[\]\r\n]{1,42})\]\s*:?\s*$/;
const INLINE_TAG_RE = /\[([^\[\]\r\n]{1,42})\]/g;
const WORD_CHAR_RE = /[\p{L}\p{N}]/u;

function cleanSpokenMarkup(text: string): string {
  return text
    .replace(/\*\*|__|`/g, '')
    .replace(/(^|\s)\*(?=\S)/g, '$1')
    .replace(/(\S)\*(?=\s|$|[.,!?;:])/g, '$1');
}

/**
 * Count spoken words in plain text (excludes bare punctuation like dashes or ellipses).
 */
export function countWords(text: string): number {
  const cleaned = cleanSpokenMarkup(text);
  const tokens = cleaned.split(/\s+/);
  let count = 0;
  for (const token of tokens) {
    if (token && WORD_CHAR_RE.test(token)) {
      count += 1;
    }
  }
  return count;
}

function splitSentences(text: string): string[] {
  const normalized = cleanSpokenMarkup(text).replace(/\r\n/g, '\n');
  const lines = normalized.split('\n');
  const sentences: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    // Split on sentence-ending punctuation followed by whitespace or end-of-line.
    // Avoid splitting inside decimal numbers like 3.5 or ellipsis fragments.
    const parts = trimmed.split(/(?<=[.!?…]+["')”’]?)\s+(?=\S)/u);
    for (const part of parts) {
      const s = part.trim();
      if (s && countWords(s) > 0) {
        sentences.push(s);
      }
    }
  }
  return sentences;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Detect filler words/phrases with non-overlapping Unicode word-boundary matching.
 */
export function detectFillers(
  text: string,
  phrases: readonly string[] = DEFAULT_FILLER_PHRASES,
): FillerHit[] {
  if (!text.trim() || phrases.length === 0) return [];

  // Sort longest first so multi-word phrases like "you know" win over shorter substrings.
  const ordered = [...phrases].sort((a, b) => b.length - a.length);
  const escaped = ordered.map((p) => escapeRegExp(p.trim())).filter(Boolean);
  if (escaped.length === 0) return [];

  const canonical = new Map<string, string>();
  for (const p of ordered) {
    canonical.set(p.trim().toLowerCase(), p.trim());
  }

  const pattern = new RegExp(
    `(?<![\\p{L}\\p{N}])(${escaped.join('|')})(?![\\p{L}\\p{N}])`,
    'giu',
  );

  const counts = new Map<string, number>();
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    const key = match[1].toLowerCase();
    const label = canonical.get(key) ?? key;
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }

  const hits: FillerHit[] = [];
  for (const [phrase, count] of counts.entries()) {
    hits.push({ phrase, count });
  }
  hits.sort((a, b) => b.count - a.count || a.phrase.localeCompare(b.phrase));
  return hits;
}

/**
 * Solve time budget delta, word adjustments, and required WPM.
 */
export function solveTimeBudget(
  totalWords: number,
  totalPauseSeconds: number,
  wpm: number,
  targetSeconds: number,
): TargetSolverResult {
  const safeWpm = clampWpm(wpm);
  const speakingSeconds = (totalWords / safeWpm) * 60;
  const totalSeconds = speakingSeconds + totalPauseSeconds;
  const deltaSeconds = totalSeconds - targetSeconds;
  const roundedDeltaSeconds = Math.round(totalSeconds) - Math.round(targetSeconds);

  const status: 'over' | 'under' | 'exact' =
    roundedDeltaSeconds > 0 ? 'over' : roundedDeltaSeconds < 0 ? 'under' : 'exact';

  const availableSpeakingSeconds = targetSeconds - totalPauseSeconds;
  const pauseExceedsTarget = availableSpeakingSeconds <= 0;
  const targetWords = pauseExceedsTarget
    ? 0
    : Math.max(0, Math.round((availableSpeakingSeconds / 60) * safeWpm));
  const wordsToAdjust = totalWords - targetWords;

  let neededWpm: number | null = null;
  let neededWpmStatus: TargetSolverResult['neededWpmStatus'] = 'impossible';

  if (totalWords === 0) {
    neededWpm = 0;
    neededWpmStatus = pauseExceedsTarget ? 'impossible' : 'comfortable';
  } else if (pauseExceedsTarget) {
    neededWpm = null;
    neededWpmStatus = 'impossible';
  } else {
    neededWpm = Math.round((totalWords / (availableSpeakingSeconds / 60)) * 10) / 10;
    if (neededWpm > 220) {
      neededWpmStatus = 'extreme';
    } else if (neededWpm > 185) {
      neededWpmStatus = 'fast';
    } else if (neededWpm < 95) {
      neededWpmStatus = 'slow';
    } else {
      neededWpmStatus = 'comfortable';
    }
  }

  return {
    targetSeconds,
    deltaSeconds,
    roundedDeltaSeconds,
    status,
    availableSpeakingSeconds,
    pauseExceedsTarget,
    targetWords,
    wordsToAdjust,
    neededWpm,
    neededWpmStatus,
  };
}

type RawSection = {
  label: string;
  isDefaultLabel: boolean;
  lines: string[];
};

function parseRawSections(script: string): {
  rawSections: RawSection[];
  clampedPauseCount: number;
} {
  const lines = script.replace(/\r\n/g, '\n').split('\n');
  const rawSections: RawSection[] = [];
  let current: RawSection | null = null;

  const ensureCurrent = (): RawSection => {
    if (!current) {
      current = { label: '', isDefaultLabel: true, lines: [] };
      rawSections.push(current);
    }
    return current;
  };

  for (const line of lines) {
    const trimmed = line.trim();

    // Check Markdown heading first
    const headingMatch = trimmed.match(HEADING_RE);
    if (headingMatch) {
      const label = headingMatch[1].trim();
      if (label) {
        current = { label, isDefaultLabel: false, lines: [] };
        rawSections.push(current);
        continue;
      }
    }

    // Check standalone bracket tag: either a pause cue or a section header
    const standaloneMatch = trimmed.match(STANDALONE_TAG_RE);
    if (standaloneMatch) {
      const inner = standaloneMatch[1].trim();
      const pauseCue = parsePauseBracket(inner);
      if (pauseCue) {
        ensureCurrent().lines.push(trimmed);
      } else if (WORD_CHAR_RE.test(inner)) {
        current = { label: inner, isDefaultLabel: false, lines: [] };
        rawSections.push(current);
      }
      continue;
    }

    // Check inline leading section tag like "[INTRO] Welcome back!"
    const leadingTagMatch = trimmed.match(/^\[([^\[\]\r\n]{1,42})\]\s*[:\-–—]?\s+(\S.*)$/);
    if (leadingTagMatch) {
      const inner = leadingTagMatch[1].trim();
      const pauseCue = parsePauseBracket(inner);
      if (!pauseCue && WORD_CHAR_RE.test(inner)) {
        current = { label: inner, isDefaultLabel: false, lines: [leadingTagMatch[2]] };
        rawSections.push(current);
        continue;
      }
    }

    if (trimmed) {
      ensureCurrent().lines.push(trimmed);
    } else if (current && current.lines.length > 0 && current.lines[current.lines.length - 1] !== '') {
      // Preserve paragraph separation inside a section for clean teleprompter reading
      current.lines.push('');
    }
  }

  return { rawSections, clampedPauseCount: 0 };
}

function parseLineSegments(line: string): {
  segments: ScriptSegment[];
  pauseSeconds: number;
  pauseCount: number;
  clampedCount: number;
} {
  const segments: ScriptSegment[] = [];
  let pauseSeconds = 0;
  let pauseCount = 0;
  let clampedCount = 0;

  let lastIndex = 0;
  INLINE_TAG_RE.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = INLINE_TAG_RE.exec(line)) !== null) {
    const inner = match[1];
    const cue = parsePauseBracket(inner);
    if (!cue) continue;

    if (match.index > lastIndex) {
      const before = line.slice(lastIndex, match.index).trim();
      if (before) {
        segments.push({ type: 'text', text: before });
      }
    }

    segments.push({
      type: 'pause',
      raw: match[0],
      kind: cue.kind,
      seconds: cue.seconds,
    });
    pauseSeconds += cue.seconds;
    pauseCount += 1;
    if (cue.clamped) clampedCount += 1;
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < line.length) {
    const after = line.slice(lastIndex).trim();
    if (after) {
      segments.push({ type: 'text', text: after });
    }
  }

  return { segments, pauseSeconds, pauseCount, clampedCount };
}

export type AnalyzeOptions = {
  wpm?: number;
  targetSeconds?: number | null;
  fillerPhrases?: readonly string[];
  longSentenceThreshold?: number;
};

/**
 * Full script analysis returning section breakdown, cue timestamps,
 * target solver, filler hits, long-sentence warnings, and speed presets.
 */
export function analyzeScript(rawScript: string, options: AnalyzeOptions = {}): ScriptAnalysis {
  const wpm = clampWpm(options.wpm ?? DEFAULT_WPM);
  const threshold = options.longSentenceThreshold ?? LONG_SENTENCE_WORDS;
  const scriptTruncated = rawScript.length > MAX_SCRIPT_CHARS;
  const script = scriptTruncated ? rawScript.slice(0, MAX_SCRIPT_CHARS) : rawScript;

  const { rawSections } = parseRawSections(script);
  let clampedPauseCount = 0;

  const sections: SectionAnalysis[] = [];
  let cursor = 0;
  let totalWords = 0;
  let totalPauseSeconds = 0;
  let totalPauseCount = 0;
  let sentenceCount = 0;
  let longestSentenceWords = 0;
  const allSpokenParts: string[] = [];
  const longSentences: LongSentenceWarning[] = [];

  for (const rawSection of rawSections) {
    const segments: ScriptSegment[] = [];
    const spokenLines: string[] = [];
    let sectionPauseSeconds = 0;
    let sectionPauseCount = 0;

    for (const line of rawSection.lines) {
      if (line === '') {
        if (spokenLines.length > 0 && spokenLines[spokenLines.length - 1] !== '') {
          spokenLines.push('');
        }
        continue;
      }
      const parsed = parseLineSegments(line);
      clampedPauseCount += parsed.clampedCount;
      sectionPauseSeconds += parsed.pauseSeconds;
      sectionPauseCount += parsed.pauseCount;

      const lineSpokenParts: string[] = [];
      for (const seg of parsed.segments) {
        segments.push(seg);
        if (seg.type === 'text') {
          lineSpokenParts.push(seg.text);
        }
      }
      const joinedLine = lineSpokenParts.join(' ').trim();
      if (joinedLine) {
        spokenLines.push(joinedLine);
      }
    }

    const spokenText = spokenLines.join('\n').trim();
    const words = countWords(spokenText);

    // Skip completely empty section headers only if there are neither words nor pauses
    if (words === 0 && sectionPauseCount === 0 && rawSection.isDefaultLabel) {
      continue;
    }

    const speakingSeconds = (words / wpm) * 60;
    const sectionTotalSeconds = speakingSeconds + sectionPauseSeconds;
    const startSeconds = cursor;
    const endSeconds = cursor + sectionTotalSeconds;
    cursor = endSeconds;

    totalWords += words;
    totalPauseSeconds += sectionPauseSeconds;
    totalPauseCount += sectionPauseCount;

    if (spokenText) {
      allSpokenParts.push(spokenText);
      const sentences = splitSentences(spokenText);
      sentenceCount += sentences.length;
      for (const sentence of sentences) {
        const sWords = countWords(sentence);
        if (sWords > longestSentenceWords) {
          longestSentenceWords = sWords;
        }
        if (sWords > threshold) {
          longSentences.push({
            sectionIndex: sections.length,
            sectionLabel: rawSection.label,
            isDefaultLabel: rawSection.isDefaultLabel,
            text: sentence,
            wordCount: sWords,
          });
        }
      }
    }

    const idx = sections.length;
    sections.push({
      index: idx,
      id: `section-${idx}`,
      label: rawSection.label,
      isDefaultLabel: rawSection.isDefaultLabel,
      words,
      speakingSeconds,
      pauseSeconds: sectionPauseSeconds,
      totalSeconds: sectionTotalSeconds,
      pauseCount: sectionPauseCount,
      startSeconds,
      endSeconds,
      share: 0, // populated after totalSeconds known
      color: SECTION_COLORS[idx % SECTION_COLORS.length],
      spokenText,
      segments,
    });
  }

  const totalSpeakingSeconds = (totalWords / wpm) * 60;
  const totalSeconds = totalSpeakingSeconds + totalPauseSeconds;

  for (const section of sections) {
    section.share = totalSeconds > 0 ? section.totalSeconds / totalSeconds : 0;
  }

  const combinedSpoken = allSpokenParts.join('\n');
  const fillers = detectFillers(combinedSpoken, options.fillerPhrases ?? DEFAULT_FILLER_PHRASES);
  const fillerCounts: number[] = fillers.map((f) => f.count);
  const totalFillerCount = fillerCounts.reduce((acc, n) => acc + n, 0);
  const fillerRatePer100Words = totalWords > 0 ? (totalFillerCount / totalWords) * 100 : 0;

  const avgWordsPerSentence = sentenceCount > 0 ? totalWords / sentenceCount : 0;
  const pauseShare = totalSeconds > 0 ? totalPauseSeconds / totalSeconds : 0;

  const targetSeconds =
    typeof options.targetSeconds === 'number' &&
    Number.isFinite(options.targetSeconds) &&
    options.targetSeconds > 0
      ? options.targetSeconds
      : null;

  const target =
    targetSeconds !== null
      ? solveTimeBudget(totalWords, totalPauseSeconds, wpm, targetSeconds)
      : null;

  const speedComparison: SpeedComparisonItem[] = PACE_PRESETS.map((preset) => {
    const presetSpeak = (totalWords / preset.wpm) * 60;
    const presetTotal = presetSpeak + totalPauseSeconds;
    return {
      presetId: preset.id,
      wpm: preset.wpm,
      speakingSeconds: presetSpeak,
      totalSeconds: presetTotal,
      formatted: formatClock(presetTotal),
      deltaFromTargetSeconds: targetSeconds !== null ? Math.round(presetTotal) - Math.round(targetSeconds) : null,
    };
  });

  return {
    wpm,
    totalWords,
    totalChars: script.length,
    totalSpeakingSeconds,
    totalPauseSeconds,
    totalSeconds,
    totalPauseCount,
    pauseShare,
    sentenceCount,
    avgWordsPerSentence,
    longestSentenceWords,
    sections,
    fillers,
    totalFillerCount,
    fillerRatePer100Words,
    longSentences,
    speedComparison,
    target,
    warnings: {
      scriptTruncated,
      clampedPauseCount,
    },
  };
}

/**
 * Formula-injection safe CSV field encoder.
 */
export function csvEscape(value: string | number): string {
  const str = String(value);
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replaceAll('"', '""')}"`;
  }
  return safe;
}

/**
 * Build formula-safe CSV cue sheet.
 */
export function buildCueSheetCsv(analysis: ScriptAnalysis, labels: CueSheetLabels): string {
  const header = [
    labels.colSection,
    labels.colStart,
    labels.colEnd,
    labels.colDuration,
    labels.colWords,
    labels.colPause,
    labels.colShare,
  ]
    .map(csvEscape)
    .join(',');

  const rows = analysis.sections.map((section) => {
    const name = section.isDefaultLabel ? labels.defaultSectionName : section.label;
    return [
      name,
      formatClock(section.startSeconds),
      formatClock(section.endSeconds),
      formatClock(section.totalSeconds),
      section.words,
      section.pauseSeconds.toFixed(1),
      `${(section.share * 100).toFixed(1)}%`,
    ]
      .map(csvEscape)
      .join(',');
  });

  const totalRow = [
    labels.totalLabel,
    '00:00',
    formatClock(analysis.totalSeconds),
    formatClock(analysis.totalSeconds),
    analysis.totalWords,
    analysis.totalPauseSeconds.toFixed(1),
    analysis.totalSeconds > 0 ? '100.0%' : '0.0%',
  ]
    .map(csvEscape)
    .join(',');

  return [header, ...rows, totalRow].join('\r\n');
}

/**
 * Build plain-text timestamped cue sheet suitable for Notion, Descript, or YouTube chapters.
 */
export function buildCueSheetText(analysis: ScriptAnalysis, labels: CueSheetLabels): string {
  const lines: string[] = [
    labels.summaryHeader,
    `${labels.runtimeLabel}: ${formatClock(analysis.totalSeconds)} | ${labels.wpmLabel}: ${analysis.wpm} | ${labels.wordsLabel}: ${analysis.totalWords} | ${labels.pauseLabel}: ${analysis.totalPauseSeconds.toFixed(1)}${labels.secondsUnit}`,
  ];

  if (analysis.target) {
    lines.push(
      `${labels.targetLabel}: ${formatClock(analysis.target.targetSeconds)} (${formatSignedDelta(analysis.target.roundedDeltaSeconds)})`,
    );
  }

  lines.push('');

  for (const section of analysis.sections) {
    const name = section.isDefaultLabel ? labels.defaultSectionName : section.label;
    const sharePct = Math.round(section.share * 100);
    const pausePart =
      section.pauseSeconds > 0
        ? `, +${section.pauseSeconds.toFixed(1)}${labels.secondsUnit}`
        : '';
    lines.push(
      `${formatClock(section.startSeconds)}–${formatClock(section.endSeconds)}  ${name} (${section.words} ${labels.wordsLabel.toLowerCase()}${pausePart}, ${sharePct}%)`,
    );
  }

  return lines.join('\n');
}
