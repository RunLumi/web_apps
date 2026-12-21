export type DictationLangCode =
  | 'en-US'
  | 'en-GB'
  | 'vi-VN'
  | 'es-ES'
  | 'es-MX'
  | 'fr-FR'
  | 'de-DE'
  | 'ja-JP'
  | 'ko-KR'
  | 'zh-CN'
  | 'zh-TW'
  | 'pt-BR'
  | 'it-IT'
  | 'nl-NL'
  | 'th-TH'
  | 'id-ID';

export type DictationLanguage = {
  code: DictationLangCode;
  nativeLabel: string;
  englishLabel: string;
  viLabel: string;
  noWordSpaces: boolean;
  commandLang: 'en' | 'vi';
};

export type CommandMode = 'both' | 'en' | 'vi';

export type ExportFormat = 'txt' | 'md' | 'notes' | 'srt';

export type VoiceCommandCategory = 'punctuation' | 'structure' | 'quote';

export type VoiceCommandSpacing =
  | 'attach-left'
  | 'attach-right'
  | 'spaced'
  | 'newline'
  | 'paragraph';

export type VoiceCommandSpec = {
  id: string;
  symbol: string;
  tokenDisplay: string;
  enPhrases: readonly string[];
  viPhrases: readonly string[];
  category: VoiceCommandCategory;
  spacing: VoiceCommandSpacing;
};

export type DictationSegment = {
  id: string;
  index: number;
  timestampMs: number;
  durationMs: number;
  text: string;
  rawText: string;
  confidence: number | null;
};

export type ProcessOptions = {
  smartPunctuation: boolean;
  autoCapitalize: boolean;
  commandMode: CommandMode;
  previousEndedSentence?: boolean;
  noWordSpaces?: boolean;
};

export type ProcessResult = {
  text: string;
  commandsApplied: number;
};

export type AppendResult = {
  ok: boolean;
  text: string;
  segments: DictationSegment[];
  commandsApplied: number;
  segment: DictationSegment | null;
  errorCode: 'EMPTY_PHRASE' | 'PHRASE_TOO_LONG' | 'TRANSCRIPT_TOO_LONG' | 'MAX_SEGMENTS' | null;
};

export type TranscriptStats = {
  words: number;
  characters: number;
  charactersNoSpaces: number;
  sentences: number;
  paragraphs: number;
  estimatedDurationSeconds: number;
  recordingSeconds: number;
  liveWpm: number;
  avgConfidence: number | null;
  segmentCount: number;
};

export type MarkdownExportLabels = {
  headingLanguage?: string;
  headingTranscript?: string;
  headingLog?: string;
  headingSummary?: string;
  colTime?: string;
  colConfidence?: string;
  colText?: string;
  wordsLabel?: string;
  durationLabel?: string;
  naLabel?: string;
};

export const BOUNDS = {
  maxTranscriptChars: 200_000,
  maxSegments: 2_000,
  maxPhraseChars: 10_000,
  defaultSpeakingWpm: 140,
  minSpeakingWpm: 60,
  maxSpeakingWpm: 260,
} as const;

export const DICTATION_LANGUAGES: readonly DictationLanguage[] = [
  { code: 'en-US', nativeLabel: 'English (US)', englishLabel: 'English (US)', viLabel: 'Tiếng Anh (Mỹ)', noWordSpaces: false, commandLang: 'en' },
  { code: 'en-GB', nativeLabel: 'English (UK)', englishLabel: 'English (UK)', viLabel: 'Tiếng Anh (Anh)', noWordSpaces: false, commandLang: 'en' },
  { code: 'vi-VN', nativeLabel: 'Tiếng Việt', englishLabel: 'Vietnamese', viLabel: 'Tiếng Việt', noWordSpaces: false, commandLang: 'vi' },
  { code: 'es-ES', nativeLabel: 'Español (España)', englishLabel: 'Spanish (Spain)', viLabel: 'Tiếng Tây Ban Nha', noWordSpaces: false, commandLang: 'en' },
  { code: 'es-MX', nativeLabel: 'Español (México)', englishLabel: 'Spanish (Mexico)', viLabel: 'Tiếng Tây Ban Nha (Mexico)', noWordSpaces: false, commandLang: 'en' },
  { code: 'fr-FR', nativeLabel: 'Français', englishLabel: 'French', viLabel: 'Tiếng Pháp', noWordSpaces: false, commandLang: 'en' },
  { code: 'de-DE', nativeLabel: 'Deutsch', englishLabel: 'German', viLabel: 'Tiếng Đức', noWordSpaces: false, commandLang: 'en' },
  { code: 'ja-JP', nativeLabel: '日本語', englishLabel: 'Japanese', viLabel: 'Tiếng Nhật', noWordSpaces: true, commandLang: 'en' },
  { code: 'ko-KR', nativeLabel: '한국어', englishLabel: 'Korean', viLabel: 'Tiếng Hàn', noWordSpaces: false, commandLang: 'en' },
  { code: 'zh-CN', nativeLabel: '中文（简体）', englishLabel: 'Chinese (Simplified)', viLabel: 'Tiếng Trung (Giản thể)', noWordSpaces: true, commandLang: 'en' },
  { code: 'zh-TW', nativeLabel: '中文（繁體）', englishLabel: 'Chinese (Traditional)', viLabel: 'Tiếng Trung (Phồn thể)', noWordSpaces: true, commandLang: 'en' },
  { code: 'pt-BR', nativeLabel: 'Português (Brasil)', englishLabel: 'Portuguese (Brazil)', viLabel: 'Tiếng Bồ Đào Nha (Brazil)', noWordSpaces: false, commandLang: 'en' },
  { code: 'it-IT', nativeLabel: 'Italiano', englishLabel: 'Italian', viLabel: 'Tiếng Ý', noWordSpaces: false, commandLang: 'en' },
  { code: 'nl-NL', nativeLabel: 'Nederlands', englishLabel: 'Dutch', viLabel: 'Tiếng Hà Lan', noWordSpaces: false, commandLang: 'en' },
  { code: 'th-TH', nativeLabel: 'ไทย', englishLabel: 'Thai', viLabel: 'Tiếng Thái', noWordSpaces: true, commandLang: 'en' },
  { code: 'id-ID', nativeLabel: 'Bahasa Indonesia', englishLabel: 'Indonesian', viLabel: 'Tiếng Indonesia', noWordSpaces: false, commandLang: 'en' },
] as const;

export const VOICE_COMMANDS: readonly VoiceCommandSpec[] = [
  {
    id: 'new-paragraph',
    symbol: '\n\n',
    tokenDisplay: '¶',
    enPhrases: ['new paragraph', 'next paragraph'],
    viPhrases: ['đoạn mới', 'xuống đoạn'],
    category: 'structure',
    spacing: 'paragraph',
  },
  {
    id: 'new-line',
    symbol: '\n',
    tokenDisplay: '↵',
    enPhrases: ['new line', 'next line', 'line break'],
    viPhrases: ['xuống dòng', 'dòng mới'],
    category: 'structure',
    spacing: 'newline',
  },
  {
    id: 'question-mark',
    symbol: '?',
    tokenDisplay: '?',
    enPhrases: ['question mark'],
    viPhrases: ['dấu chấm hỏi', 'dấu hỏi'],
    category: 'punctuation',
    spacing: 'attach-left',
  },
  {
    id: 'exclamation-mark',
    symbol: '!',
    tokenDisplay: '!',
    enPhrases: ['exclamation mark', 'exclamation point'],
    viPhrases: ['dấu chấm than'],
    category: 'punctuation',
    spacing: 'attach-left',
  },
  {
    id: 'semicolon',
    symbol: ';',
    tokenDisplay: ';',
    enPhrases: ['semicolon', 'semi colon'],
    viPhrases: ['dấu chấm phẩy'],
    category: 'punctuation',
    spacing: 'attach-left',
  },
  {
    id: 'colon',
    symbol: ':',
    tokenDisplay: ':',
    enPhrases: ['colon'],
    viPhrases: ['dấu hai chấm'],
    category: 'punctuation',
    spacing: 'attach-left',
  },
  {
    id: 'ellipsis',
    symbol: '...',
    tokenDisplay: '…',
    enPhrases: ['ellipsis', 'dot dot dot'],
    viPhrases: ['dấu ba chấm'],
    category: 'punctuation',
    spacing: 'attach-left',
  },
  {
    id: 'period',
    symbol: '.',
    tokenDisplay: '.',
    enPhrases: ['period', 'full stop'],
    viPhrases: ['dấu chấm', 'chấm câu'],
    category: 'punctuation',
    spacing: 'attach-left',
  },
  {
    id: 'comma',
    symbol: ',',
    tokenDisplay: ',',
    enPhrases: ['comma'],
    viPhrases: ['dấu phẩy'],
    category: 'punctuation',
    spacing: 'attach-left',
  },
  {
    id: 'open-quote',
    symbol: '"',
    tokenDisplay: '“',
    enPhrases: ['open quote', 'open quotes', 'begin quote'],
    viPhrases: ['mở ngoặc kép'],
    category: 'quote',
    spacing: 'attach-right',
  },
  {
    id: 'close-quote',
    symbol: '"',
    tokenDisplay: '”',
    enPhrases: ['close quote', 'close quotes', 'end quote'],
    viPhrases: ['đóng ngoặc kép'],
    category: 'quote',
    spacing: 'attach-left',
  },
  {
    id: 'open-paren',
    symbol: '(',
    tokenDisplay: '(',
    enPhrases: ['open paren', 'open parenthesis'],
    viPhrases: ['mở ngoặc đơn'],
    category: 'quote',
    spacing: 'attach-right',
  },
  {
    id: 'close-paren',
    symbol: ')',
    tokenDisplay: ')',
    enPhrases: ['close paren', 'close parenthesis'],
    viPhrases: ['đóng ngoặc đơn'],
    category: 'quote',
    spacing: 'attach-left',
  },
  {
    id: 'dash',
    symbol: '—',
    tokenDisplay: '—',
    enPhrases: ['em dash', 'long dash'],
    viPhrases: ['gạch ngang dài'],
    category: 'punctuation',
    spacing: 'spaced',
  },
] as const;

type CompiledPhrase = {
  phrase: string;
  spec: VoiceCommandSpec;
};

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function getCompiledPhrases(commandMode: CommandMode): CompiledPhrase[] {
  const collected: CompiledPhrase[] = [];
  for (const spec of VOICE_COMMANDS) {
    if (commandMode === 'both' || commandMode === 'en') {
      for (const phrase of spec.enPhrases) {
        collected.push({ phrase, spec });
      }
    }
    if (commandMode === 'both' || commandMode === 'vi') {
      for (const phrase of spec.viPhrases) {
        collected.push({ phrase, spec });
      }
    }
  }
  return collected.sort((a, b) => b.phrase.length - a.phrase.length);
}

export function getDictationLanguage(code: string): DictationLanguage {
  return DICTATION_LANGUAGES.find((item) => item.code === code) ?? DICTATION_LANGUAGES[0];
}

export function formatClock(ms: number): string {
  const safeMs = Number.isFinite(ms) && ms > 0 ? Math.floor(ms) : 0;
  const totalSeconds = Math.floor(safeMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad2 = (n: number) => String(n).padStart(2, '0');
  if (hours > 0) {
    return `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`;
  }
  return `${pad2(minutes)}:${pad2(seconds)}`;
}

export function formatSrtTimestamp(ms: number): string {
  const safeMs = Number.isFinite(ms) && ms > 0 ? Math.floor(ms) : 0;
  const hours = Math.floor(safeMs / 3_600_000);
  const minutes = Math.floor((safeMs % 3_600_000) / 60_000);
  const seconds = Math.floor((safeMs % 60_000) / 1000);
  const millis = safeMs % 1000;
  const pad2 = (n: number) => String(n).padStart(2, '0');
  const pad3 = (n: number) => String(n).padStart(3, '0');
  return `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)},${pad3(millis)}`;
}

export function endsWithSentenceBoundary(text: string): boolean {
  const trimmed = text.replace(/[ \t]+$/g, '');
  if (!trimmed) return true;
  if (trimmed.endsWith('\n')) return true;
  return /[.!?。！？]["')\]”’]*$/.test(trimmed);
}

function endsWithOpenDelimiter(text: string): boolean {
  const trimmed = text.replace(/[ \t]+$/g, '');
  if (!trimmed) return false;
  if (trimmed.endsWith('(') || trimmed.endsWith('[') || trimmed.endsWith('“') || trimmed.endsWith('\u0001')) {
    return true;
  }
  // Track straight double quote parity on the last line
  const lastNewline = trimmed.lastIndexOf('\n');
  const currentLine = lastNewline >= 0 ? trimmed.slice(lastNewline + 1) : trimmed;
  if (currentLine.endsWith('"')) {
    const quoteCount = (currentLine.match(/"/g) ?? []).length;
    return quoteCount % 2 === 1;
  }
  return false;
}

const OPEN_QUOTE_SENTINEL = '\u0001';
const CLOSE_QUOTE_SENTINEL = '\u0002';

export function normalizeSpacing(text: string): string {
  let out = text
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[ \t]+/g, ' ');

  // Collapse spaces around newlines
  out = out.replace(/[ \t]*\n[ \t]*/g, '\n');
  out = out.replace(/\n{3,}/g, '\n\n');

  // Remove space before closing punctuation and closing delimiters
  out = out.replace(/[ \t]+([,.?!:;)\]]|\.{3})/g, '$1');
  out = out.replace(/[ \t]+\u0002/g, CLOSE_QUOTE_SENTINEL);

  // Remove space after opening delimiters
  out = out.replace(/([(\[])[ \t]+/g, '$1');
  out = out.replace(/\u0001[ \t]+/g, OPEN_QUOTE_SENTINEL);

  // Ensure a single space after comma/semicolon/colon/period/question/exclamation before a letter, digit, or open quote/paren
  out = out.replace(/([,;:?!])(?=[\p{L}\p{N}(\[\u0001])/gu, '$1 ');
  out = out.replace(/(\.{3})(?=[\p{L}\p{N}(\[\u0001])/gu, '$1 ');
  // Period followed by letter/open delimiter (avoid breaking decimals like 3.14 or ellipsis ...)
  out = out.replace(/(?<!\.)(?<!\d)\.(?=[\p{L}(\[\u0001])/gu, '. ');
  // After closing quote/paren followed by word without punctuation
  out = out.replace(/\u0002(?=[\p{L}\p{N}])/gu, '\u0002 ');
  // Space before opening quote/paren when preceded by word or terminal punctuation
  out = out.replace(/([\p{L}\p{N}.?!,;:])(?=\u0001|\()/gu, '$1 ');

  // Em dash spacing
  out = out.replace(/[ \t]*—[ \t]*/g, ' — ');
  out = out.replace(/\n — /g, '\n— ');
  out = out.replace(/ — \n/g, ' —\n');

  // Replace internal quote sentinels with clean straight quotes
  out = out.replaceAll(OPEN_QUOTE_SENTINEL, '"').replaceAll(CLOSE_QUOTE_SENTINEL, '"');

  return out.replace(/[ \t]{2,}/g, ' ').replace(/^[ \t]+|[ \t]+$/g, '');
}

export function applyAutoCapitalization(text: string, previousEndedSentence = true): string {
  if (!text) return text;
  let shouldCap = previousEndedSentence;
  let result = '';
  let i = 0;

  while (i < text.length) {
    const ch = text[i];
    if (ch === '\n') {
      result += ch;
      shouldCap = true;
      i += 1;
      continue;
    }

    if (ch === '.' || ch === '!' || ch === '?' || ch === '。' || ch === '！' || ch === '？') {
      result += ch;
      // Avoid capitalizing inside decimals like 3.14
      const prevChar = i > 0 ? text[i - 1] : '';
      const nextChar = i + 1 < text.length ? text[i + 1] : '';
      const isDecimal = ch === '.' && /\d/.test(prevChar) && /\d/.test(nextChar);
      if (!isDecimal) {
        shouldCap = true;
      }
      i += 1;
      continue;
    }

    if (shouldCap && /\p{L}/u.test(ch)) {
      result += ch.toUpperCase();
      shouldCap = false;
      i += 1;
      continue;
    }

    if (shouldCap && /\p{N}/u.test(ch)) {
      shouldCap = false;
    }

    result += ch;
    i += 1;
  }

  return result;
}

export function processSpokenText(raw: string, options: ProcessOptions): ProcessResult {
  const cleanedRaw = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!cleanedRaw) {
    return { text: '', commandsApplied: 0 };
  }

  let working = cleanedRaw;
  let commandsApplied = 0;

  if (options.smartPunctuation) {
    const phrases = getCompiledPhrases(options.commandMode);
    for (const { phrase, spec } of phrases) {
      const pattern = new RegExp(
        `(?<![\\p{L}\\p{N}])${escapeRegex(phrase)}(?![\\p{L}\\p{N}])`,
        'giu',
      );
      let replacement = spec.symbol;
      if (spec.id === 'open-quote') replacement = OPEN_QUOTE_SENTINEL;
      if (spec.id === 'close-quote') replacement = CLOSE_QUOTE_SENTINEL;
      working = working.replace(pattern, () => {
        commandsApplied += 1;
        return replacement;
      });
    }
    working = normalizeSpacing(working);
  } else {
    working = working.replace(/[ \t]+/g, ' ').trim();
  }

  if (options.autoCapitalize) {
    working = applyAutoCapitalization(
      working,
      options.previousEndedSentence ?? true,
    );
  }

  return { text: working, commandsApplied };
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;

  // Count CJK/Thai/Lao/Khmer/Myanmar characters individually, then space-delimited words for the rest
  const noSpaceScriptRegex =
    /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/gu;
  const scriptMatches = trimmed.match(noSpaceScriptRegex);
  const scriptCharCount = scriptMatches ? scriptMatches.length : 0;

  const remainder = trimmed.replace(noSpaceScriptRegex, ' ');
  const wordTokens = remainder
    .split(/\s+/)
    .map((token) => token.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''))
    .filter((token) => /[\p{L}\p{N}]/u.test(token));

  return scriptCharCount + wordTokens.length;
}

export function countSentences(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;

  const lines = trimmed
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);

  let total = 0;
  for (const line of lines) {
    const matches = line.match(/(?<!\d)[.!?。！？]+(?!\d)/g);
    const terminalCount = matches ? matches.length : 0;
    const hasTrailingUnpunctuated =
      terminalCount === 0 || !/[.!?。！？]["')\]”’]*$/.test(line);
    total += terminalCount + (hasTrailingUnpunctuated ? 1 : 0);
  }
  return total;
}

export function countParagraphs(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  const blocks = trimmed
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);
  return blocks.length;
}

export function estimatePhraseDurationMs(text: string, wpm = BOUNDS.defaultSpeakingWpm): number {
  const words = countWords(text);
  const safeWpm = Math.min(BOUNDS.maxSpeakingWpm, Math.max(BOUNDS.minSpeakingWpm, wpm));
  if (words === 0) return 1200;
  const rawMs = Math.round((words / safeWpm) * 60_000);
  return Math.min(15_000, Math.max(1200, rawMs));
}

export function joinTranscriptChunks(
  existingText: string,
  newChunk: string,
  noWordSpaces = false,
): string {
  if (!newChunk) return existingText;
  if (!existingText) {
    return newChunk.replace(/^[ \t]+/, '');
  }

  const startsWithNewline = newChunk.startsWith('\n');
  const startsWithAttachPunct = /^(?:[,.?!:;)\]]|\.{3})/.test(newChunk);
  const endsWithNewline = existingText.endsWith('\n');

  if (startsWithNewline) {
    const trimmedLeft = existingText.replace(/[ \t]+$/, '');
    if (newChunk.startsWith('\n\n')) {
      return `${trimmedLeft.replace(/\n+$/, '')}${newChunk}`;
    }
    return `${trimmedLeft}${newChunk}`;
  }

  if (startsWithAttachPunct) {
    return `${existingText.replace(/[ \t]+$/, '')}${newChunk}`;
  }

  if (endsWithNewline || endsWithOpenDelimiter(existingText)) {
    return `${existingText}${newChunk}`;
  }

  if (noWordSpaces) {
    const lastChar = existingText.slice(-1);
    const firstChar = newChunk.slice(0, 1);
    const bothAsciiWord = /[A-Za-z0-9]/.test(lastChar) && /[A-Za-z0-9]/.test(firstChar);
    return bothAsciiWord ? `${existingText} ${newChunk}` : `${existingText}${newChunk}`;
  }

  return `${existingText.replace(/[ \t]+$/, '')} ${newChunk}`;
}

export function appendTranscriptSegment(
  existingText: string,
  existingSegments: readonly DictationSegment[],
  rawPhrase: string,
  meta: {
    timestampMs: number;
    confidence?: number | null;
    durationMs?: number;
    segmentId?: string;
  },
  options: ProcessOptions,
): AppendResult {
  const cleaned = rawPhrase.trim();
  if (!cleaned) {
    return {
      ok: false,
      text: existingText,
      segments: [...existingSegments],
      commandsApplied: 0,
      segment: null,
      errorCode: 'EMPTY_PHRASE',
    };
  }

  if (cleaned.length > BOUNDS.maxPhraseChars) {
    return {
      ok: false,
      text: existingText,
      segments: [...existingSegments],
      commandsApplied: 0,
      segment: null,
      errorCode: 'PHRASE_TOO_LONG',
    };
  }

  if (existingSegments.length >= BOUNDS.maxSegments) {
    return {
      ok: false,
      text: existingText,
      segments: [...existingSegments],
      commandsApplied: 0,
      segment: null,
      errorCode: 'MAX_SEGMENTS',
    };
  }

  const processed = processSpokenText(cleaned, {
    ...options,
    previousEndedSentence: endsWithSentenceBoundary(existingText),
  });

  if (!processed.text) {
    return {
      ok: false,
      text: existingText,
      segments: [...existingSegments],
      commandsApplied: processed.commandsApplied,
      segment: null,
      errorCode: 'EMPTY_PHRASE',
    };
  }

  const merged = joinTranscriptChunks(
    existingText,
    processed.text,
    Boolean(options.noWordSpaces),
  );

  if (merged.length > BOUNDS.maxTranscriptChars) {
    return {
      ok: false,
      text: existingText,
      segments: [...existingSegments],
      commandsApplied: processed.commandsApplied,
      segment: null,
      errorCode: 'TRANSCRIPT_TOO_LONG',
    };
  }

  const confidenceValue =
    typeof meta.confidence === 'number' && Number.isFinite(meta.confidence)
      ? Math.min(1, Math.max(0, meta.confidence))
      : null;

  const index = existingSegments.length + 1;
  const timestampMs = Number.isFinite(meta.timestampMs) && meta.timestampMs >= 0
    ? Math.floor(meta.timestampMs)
    : 0;
  const durationMs =
    typeof meta.durationMs === 'number' && Number.isFinite(meta.durationMs) && meta.durationMs > 0
      ? Math.floor(meta.durationMs)
      : estimatePhraseDurationMs(processed.text);

  const segment: DictationSegment = {
    id: meta.segmentId ?? `seg-${index}-${timestampMs}`,
    index,
    timestampMs,
    durationMs,
    text: processed.text,
    rawText: cleaned,
    confidence: confidenceValue,
  };

  return {
    ok: true,
    text: merged,
    segments: [...existingSegments, segment],
    commandsApplied: processed.commandsApplied,
    segment,
    errorCode: null,
  };
}

export function computeTranscriptStats(
  text: string,
  segments: readonly DictationSegment[],
  elapsedMs: number,
  targetWpm = BOUNDS.defaultSpeakingWpm,
): TranscriptStats {
  const words = countWords(text);
  const characters = text.length;
  const charactersNoSpaces = text.replace(/\s+/g, '').length;
  const sentences = countSentences(text);
  const paragraphs = countParagraphs(text);
  const safeWpm = Math.min(BOUNDS.maxSpeakingWpm, Math.max(BOUNDS.minSpeakingWpm, targetWpm));
  const estimatedDurationSeconds =
    words === 0 ? 0 : Math.max(1, Math.round((words / safeWpm) * 60));
  const safeElapsedMs = Number.isFinite(elapsedMs) && elapsedMs > 0 ? elapsedMs : 0;
  const recordingSeconds = Math.floor(safeElapsedMs / 1000);
  const liveWpm =
    safeElapsedMs >= 2000 && words > 0 ? Math.round(words / (safeElapsedMs / 60_000)) : 0;

  const confidences: number[] = segments
    .map((s) => s.confidence)
    .filter((value): value is number => value !== null && Number.isFinite(value));
  const avgConfidence =
    confidences.length > 0
      ? confidences.reduce((sum, value) => sum + value, 0) / confidences.length
      : null;

  return {
    words,
    characters,
    charactersNoSpaces,
    sentences,
    paragraphs,
    estimatedDurationSeconds,
    recordingSeconds,
    liveWpm,
    avgConfidence,
    segmentCount: segments.length,
  };
}

export function exportPlainText(text: string): string {
  return text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
}

export function exportTimestampedNotes(
  segments: readonly DictationSegment[],
  fallbackText = '',
): string {
  const nonEmpty: DictationSegment[] = segments.filter((s) => s.text.trim().length > 0);
  if (nonEmpty.length === 0) {
    const clean = exportPlainText(fallbackText);
    if (!clean) return '';
    return clean
      .split(/\n+/)
      .map((line, i) => `[${formatClock(i * 4000)}] ${line.trim()}`)
      .join('\n');
  }

  return nonEmpty
    .map((seg) => `[${formatClock(seg.timestampMs)}] ${seg.text.replace(/\n+/g, ' ').trim()}`)
    .join('\n');
}

export function exportMarkdown(
  title: string,
  text: string,
  segments: readonly DictationSegment[],
  options: {
    languageCode?: string;
    includeLog?: boolean;
    labels?: MarkdownExportLabels;
  } = {},
): string {
  const cleanText = exportPlainText(text);
  const nonEmpty: DictationSegment[] = segments.filter((s) => s.text.trim().length > 0);
  if (!cleanText && nonEmpty.length === 0) return '';

  const labels = options.labels ?? {};
  const stats = computeTranscriptStats(cleanText, nonEmpty, 0);
  const lines: string[] = [`# ${title.trim() || 'Dictation Transcript'}`, ''];

  const metaParts: string[] = [];
  if (options.languageCode) {
    metaParts.push(`${labels.headingLanguage ?? 'Language'}: \`${options.languageCode}\``);
  }
  metaParts.push(`${labels.wordsLabel ?? 'Words'}: ${stats.words}`);
  metaParts.push(
    `${labels.durationLabel ?? 'Est. duration'}: ${formatClock(stats.estimatedDurationSeconds * 1000)}`,
  );
  lines.push(`> ${metaParts.join(' · ')}`, '');

  if (cleanText) {
    lines.push(`## ${labels.headingTranscript ?? 'Transcript'}`, '', cleanText, '');
  }

  if ((options.includeLog ?? true) && nonEmpty.length > 0) {
    lines.push(`## ${labels.headingLog ?? 'Timestamped Log'}`, '');
    lines.push(
      `| ${labels.colTime ?? 'Time'} | ${labels.colConfidence ?? 'Confidence'} | ${labels.colText ?? 'Phrase'} |`,
    );
    lines.push('| --- | --- | --- |');
    for (const seg of nonEmpty) {
      const conf =
        seg.confidence !== null ? `${Math.round(seg.confidence * 100)}%` : (labels.naLabel ?? '—');
      const safePhrase = seg.text.replace(/\n+/g, ' ').replaceAll('|', '\\|').trim();
      lines.push(`| ${formatClock(seg.timestampMs)} | ${conf} | ${safePhrase} |`);
    }
    lines.push('');
  }

  return lines.join('\n').trim();
}

export function exportSrt(
  segments: readonly DictationSegment[],
  fallbackText = '',
): string {
  const nonEmpty: DictationSegment[] = segments.filter((s) => s.text.trim().length > 0);

  let cues: Array<{ startMs: number; endMs: number; text: string }> = [];

  if (nonEmpty.length > 0) {
    cues = nonEmpty.map((seg, idx) => {
      const startMs = Math.max(0, Math.floor(seg.timestampMs));
      const baseEnd = startMs + Math.max(800, Math.floor(seg.durationMs));
      const next = nonEmpty[idx + 1];
      const clampedEnd = next
        ? Math.max(startMs + 500, Math.min(baseEnd, Math.floor(next.timestampMs) - 50))
        : baseEnd;
      const cueText = seg.text
        .replace(/\n{2,}/g, '\n')
        .replace(/^\s+|\s+$/g, '');
      return { startMs, endMs: clampedEnd, text: cueText };
    });
  } else {
    const clean = exportPlainText(fallbackText);
    if (!clean) return '';
    const pieces = clean
      .split(/(?<=[.!?。！？])\s+|\n+/)
      .map((part) => part.trim())
      .filter(Boolean);
    let cursorMs = 0;
    for (const piece of pieces) {
      const dur = estimatePhraseDurationMs(piece);
      cues.push({
        startMs: cursorMs,
        endMs: cursorMs + dur,
        text: piece,
      });
      cursorMs += dur + 150;
    }
  }

  return cues
    .map(
      (cue, idx) =>
        `${idx + 1}\n${formatSrtTimestamp(cue.startMs)} --> ${formatSrtTimestamp(cue.endMs)}\n${cue.text}`,
    )
    .join('\n\n');
}

export function buildExportOutput(
  format: ExportFormat,
  args: {
    title: string;
    text: string;
    segments: readonly DictationSegment[];
    languageCode?: string;
    includeLog?: boolean;
    labels?: MarkdownExportLabels;
  },
): string {
  switch (format) {
    case 'txt':
      return exportPlainText(args.text);
    case 'md':
      return exportMarkdown(args.title, args.text, args.segments, {
        languageCode: args.languageCode,
        includeLog: args.includeLog,
        labels: args.labels,
      });
    case 'notes':
      return exportTimestampedNotes(args.segments, args.text);
    case 'srt':
      return exportSrt(args.segments, args.text);
  }
}

export function getExportMeta(format: ExportFormat): { extension: string; mimeType: string } {
  switch (format) {
    case 'txt':
      return { extension: 'txt', mimeType: 'text/plain' };
    case 'md':
      return { extension: 'md', mimeType: 'text/markdown' };
    case 'notes':
      return { extension: 'txt', mimeType: 'text/plain' };
    case 'srt':
      return { extension: 'srt', mimeType: 'application/x-subrip' };
  }
}

export const SAMPLE_SIMULATIONS: readonly {
  id: string;
  lang: 'en' | 'vi';
  rawPhrase: string;
  confidence: number;
}[] = [
  {
    id: 'en-meeting',
    lang: 'en',
    rawPhrase: 'meeting summary colon launch checklist is ready period new line first comma finalize translations question mark',
    confidence: 0.96,
  },
  {
    id: 'en-quote',
    lang: 'en',
    rawPhrase: 'maya said comma open quote ship it calmly close quote exclamation mark new paragraph next step colon share notes period',
    confidence: 0.93,
  },
  {
    id: 'vi-note',
    lang: 'vi',
    rawPhrase: 'ghi chú cuộc họp dấu hai chấm hoàn thiện bản dịch trước thứ sáu dấu chấm xuống dòng bạn đã kiểm tra chưa dấu chấm hỏi',
    confidence: 0.95,
  },
] as const;
