export type TimingMode = 'text' | 'words';
export type TimingKind = 'reading' | 'speaking';

export type ReadingPresetId = 'slow' | 'average' | 'fast' | 'skimming';
export type SpeakingPresetId = 'deliberate' | 'presentation' | 'conversational' | 'fast';

export type SpeedPreset<Id extends string = string> = {
  id: Id;
  wpm: number;
};

export type DurationLabels = {
  hourCompact: string;
  minCompact: string;
  secCompact: string;
  min: string;
  sec: string;
};

export type TimingErrorCode =
  | 'TEXT_TOO_LONG'
  | 'INVALID_WORDS'
  | 'INVALID_WPM'
  | 'INVALID_TARGET_MINUTES';

export class TimingError extends Error {
  readonly code: TimingErrorCode;

  constructor(code: TimingErrorCode) {
    super(code);
    this.name = 'TimingError';
    this.code = code;
  }
}

export const MAX_TEXT_LENGTH = 500_000;
export const MAX_WORDS = 10_000_000;
export const MIN_WPM = 50;
export const MAX_WPM = 1000;
export const MAX_TARGET_MINUTES = 1440;

export const DEFAULT_READING_WPM = 238;
export const DEFAULT_SPEAKING_WPM = 130;
export const DEFAULT_WORDS_INPUT = 1500;
export const DEFAULT_TARGET_MINUTES = 2;

export const READING_PRESETS: readonly SpeedPreset<ReadingPresetId>[] = [
  { id: 'slow', wpm: 150 },
  { id: 'average', wpm: 238 },
  { id: 'fast', wpm: 300 },
  { id: 'skimming', wpm: 450 },
] as const;

export const SPEAKING_PRESETS: readonly SpeedPreset<SpeakingPresetId>[] = [
  { id: 'deliberate', wpm: 110 },
  { id: 'presentation', wpm: 130 },
  { id: 'conversational', wpm: 150 },
  { id: 'fast', wpm: 180 },
] as const;

export const DEFAULT_DURATION_LABELS: DurationLabels = {
  hourCompact: 'h',
  minCompact: 'm',
  secCompact: 's',
  min: 'min',
  sec: 'sec',
};

export const DEFAULT_SAMPLE_TEXT = [
  "Good writing respects the listener's clock. When you draft an essay, podcast script, or keynote talk, the same paragraph feels completely different on the page than it does aloud. Silent readers scan familiar phrases quickly and glance back whenever an idea surprises them. Listeners cannot rewind a live room, so every sentence has to land cleanly on the first pass.",
  'Before you step onto a stage or press record, read your draft at a calm speaking pace and notice where your breath catches. Long sentences packed with extra clauses sound heavier when spoken than they look in print. Trimming filler phrases frees up time for deliberate pauses after key points, giving the audience a moment to absorb what you just shared.',
  'A simple word count keeps your schedule honest. If you have twenty minutes on the agenda, leave breathing room for introductions, transitions, and questions instead of filling every single second with slides. Tightening a script by ten percent almost always makes it sharper, warmer, and easier to remember. Practice once out loud with a steady timer, trust your natural breathing rhythm, pause briefly with confidence, smile between key ideas, and end cleanly while your audience is still leaning forward.',
].join('\n\n');

const WORD_TOKEN_RE = /[\p{L}\p{M}\p{N}]+(?:['’\-][\p{L}\p{M}\p{N}]+|[.,][\p{N}]+)*/gu;
const HAS_WORD_CHAR_RE = /[\p{L}\p{M}\p{N}]/u;

export type TextStats = {
  words: number;
  characters: number;
  charactersNoSpaces: number;
  paragraphs: number;
  sentences: number;
};

export type PaceComparisonRow = {
  id: string;
  kind: TimingKind;
  presetId: ReadingPresetId | SpeakingPresetId;
  wpm: number;
  seconds: number;
  clock: string;
};

export type TargetBudget = {
  targetMinutes: number;
  wpm: number;
  basis: TimingKind;
  targetWords: number;
  currentWords: number;
  deltaWords: number;
  percentOfTarget: number;
  status: 'exact' | 'under' | 'over';
};

export type TimingInput = {
  mode: TimingMode;
  text: string;
  wordCount: number;
  readingWpm: number;
  speakingWpm: number;
  targetMinutes: number | null;
  targetBasis: TimingKind;
};

export type TimingEstimate = {
  mode: TimingMode;
  stats: TextStats;
  readingWpm: number;
  speakingWpm: number;
  readingSeconds: number;
  speakingSeconds: number;
  readingClock: string;
  speakingClock: string;
  readingPaceRows: PaceComparisonRow[];
  speakingPaceRows: PaceComparisonRow[];
  targetBudget: TargetBudget | null;
};

export function assertValidWpm(wpm: number): void {
  if (!Number.isFinite(wpm) || wpm < MIN_WPM || wpm > MAX_WPM) {
    throw new TimingError('INVALID_WPM');
  }
}

export function assertValidWordCount(words: number): void {
  if (!Number.isFinite(words) || words < 0 || words > MAX_WORDS) {
    throw new TimingError('INVALID_WORDS');
  }
}

export function assertValidTargetMinutes(minutes: number): void {
  if (!Number.isFinite(minutes) || minutes <= 0 || minutes > MAX_TARGET_MINUTES) {
    throw new TimingError('INVALID_TARGET_MINUTES');
  }
}

/**
 * Reads the optional target field. An unusable value is reported on its own, so a typo there never
 * hides the reading and speaking estimates.
 */
export function parseTargetMinutes(raw: string): { minutes: number | null; invalid: boolean } {
  const trimmed = raw.trim();
  if (!trimmed) return { minutes: null, invalid: false };
  const minutes = Number(trimmed);
  try {
    assertValidTargetMinutes(minutes);
  } catch {
    return { minutes: null, invalid: true };
  }
  return { minutes, invalid: false };
}

export function countWords(text: string): number {
  if (!text) return 0;
  const normalized = text.normalize('NFC');
  const matches = normalized.match(WORD_TOKEN_RE);
  return matches ? matches.length : 0;
}

export function analyzeText(text: string): TextStats {
  if (text.length > MAX_TEXT_LENGTH) {
    throw new TimingError('TEXT_TOO_LONG');
  }
  const normalized = text.replace(/\r\n?/g, '\n');
  const words = countWords(normalized);
  const characters = normalized.length;
  const charactersNoSpaces = normalized.replace(/\s+/gu, '').length;

  const paragraphs = normalized
    .split(/\n\s*\n+/u)
    .filter((chunk) => chunk.trim().length > 0).length;

  const sentences =
    words === 0
      ? 0
      : normalized
          .split(/[.!?…]+(?:\s+|$)|[。！？｡]+/u)
          .filter((chunk) => HAS_WORD_CHAR_RE.test(chunk)).length || 1;

  return {
    words,
    characters,
    charactersNoSpaces,
    paragraphs,
    sentences,
  };
}

export function estimateSeconds(words: number, wpm: number): number {
  assertValidWordCount(words);
  assertValidWpm(wpm);
  if (words === 0) return 0;
  return (words / wpm) * 60;
}

export function splitDuration(totalSeconds: number): {
  hours: number;
  minutes: number;
  seconds: number;
  roundedTotalSeconds: number;
} {
  const safe = Number.isFinite(totalSeconds) ? Math.max(0, Math.round(totalSeconds)) : 0;
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  return { hours, minutes, seconds, roundedTotalSeconds: safe };
}

export function formatClock(totalSeconds: number): string {
  const { hours, minutes, seconds } = splitDuration(totalSeconds);
  const ss = String(seconds).padStart(2, '0');
  if (hours > 0) {
    const mm = String(minutes).padStart(2, '0');
    return `${hours}:${mm}:${ss}`;
  }
  return `${minutes}:${ss}`;
}

export function formatDuration(
  totalSeconds: number,
  labels: DurationLabels = DEFAULT_DURATION_LABELS,
): string {
  const { hours, minutes, seconds, roundedTotalSeconds } = splitDuration(totalSeconds);
  if (roundedTotalSeconds === 0) {
    return `0 ${labels.sec}`;
  }
  if (hours > 0) {
    const mm = String(minutes).padStart(2, '0');
    const ss = String(seconds).padStart(2, '0');
    return `${hours}${labels.hourCompact} ${mm}${labels.minCompact} ${ss}${labels.secCompact}`;
  }
  if (minutes > 0 && seconds > 0) {
    return `${minutes} ${labels.min} ${seconds} ${labels.sec}`;
  }
  if (minutes > 0) {
    return `${minutes} ${labels.min}`;
  }
  return `${seconds} ${labels.sec}`;
}

export function buildPaceComparison(words: number): {
  reading: PaceComparisonRow[];
  speaking: PaceComparisonRow[];
} {
  assertValidWordCount(words);

  const reading: PaceComparisonRow[] = READING_PRESETS.map((preset) => {
    const seconds = estimateSeconds(words, preset.wpm);
    return {
      id: `reading-${preset.id}`,
      kind: 'reading',
      presetId: preset.id,
      wpm: preset.wpm,
      seconds,
      clock: formatClock(seconds),
    };
  });

  const speaking: PaceComparisonRow[] = SPEAKING_PRESETS.map((preset) => {
    const seconds = estimateSeconds(words, preset.wpm);
    return {
      id: `speaking-${preset.id}`,
      kind: 'speaking',
      presetId: preset.id,
      wpm: preset.wpm,
      seconds,
      clock: formatClock(seconds),
    };
  });

  return { reading, speaking };
}

export function calculateTargetBudget(
  currentWords: number,
  targetMinutes: number,
  wpm: number,
  basis: TimingKind,
): TargetBudget {
  assertValidWordCount(currentWords);
  assertValidTargetMinutes(targetMinutes);
  assertValidWpm(wpm);

  // A target shorter than one word still budgets one, never "200 / 0 words (0%)".
  const targetWords = Math.max(1, Math.round(targetMinutes * wpm));
  const deltaWords = targetWords - currentWords;
  const status: TargetBudget['status'] =
    deltaWords === 0 ? 'exact' : deltaWords > 0 ? 'under' : 'over';
  const percentOfTarget = Math.round((currentWords / targetWords) * 100);

  return {
    targetMinutes,
    wpm,
    basis,
    targetWords,
    currentWords,
    deltaWords,
    percentOfTarget,
    status,
  };
}

export function calculateTiming(input: TimingInput): TimingEstimate {
  assertValidWpm(input.readingWpm);
  assertValidWpm(input.speakingWpm);

  const stats: TextStats =
    input.mode === 'text'
      ? analyzeText(input.text)
      : (() => {
          assertValidWordCount(input.wordCount);
          const roundedWords = Math.round(input.wordCount);
          return {
            words: roundedWords,
            characters: 0,
            charactersNoSpaces: 0,
            paragraphs: 0,
            sentences: 0,
          };
        })();

  const readingSeconds = estimateSeconds(stats.words, input.readingWpm);
  const speakingSeconds = estimateSeconds(stats.words, input.speakingWpm);
  const comparison = buildPaceComparison(stats.words);

  const targetBudget =
    input.targetMinutes === null
      ? null
      : calculateTargetBudget(
          stats.words,
          input.targetMinutes,
          input.targetBasis === 'reading' ? input.readingWpm : input.speakingWpm,
          input.targetBasis,
        );

  return {
    mode: input.mode,
    stats,
    readingWpm: input.readingWpm,
    speakingWpm: input.speakingWpm,
    readingSeconds,
    speakingSeconds,
    readingClock: formatClock(readingSeconds),
    speakingClock: formatClock(speakingSeconds),
    readingPaceRows: comparison.reading,
    speakingPaceRows: comparison.speaking,
    targetBudget,
  };
}
