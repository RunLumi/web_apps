export type LanguageMode = 'auto' | 'en' | 'vi';
export type ResolvedLanguage = 'en' | 'vi';
export type FormId = 'haiku' | 'tanka' | 'senryu' | 'limerick' | 'cinquain' | 'lucbat';
export type LineStatus = 'exact' | 'close' | 'mismatch' | 'extra' | 'missing';
export type VietnameseTone = 'ngang' | 'huyen' | 'sac' | 'hoi' | 'nga' | 'nang';
export type ReadabilityBand =
  | 'veryEasy'
  | 'easy'
  | 'fairlyEasy'
  | 'standard'
  | 'fairlyDifficult'
  | 'difficult'
  | 'veryConfusing';

export interface FormSpec {
  id: FormId;
  pattern: readonly number[];
  tolerance: number;
  repeating: boolean;
  minLines: number;
}

export interface WordBreakdown {
  token: string;
  normalized: string;
  syllables: number;
  baseSyllables: number;
  overridden: boolean;
  source: 'exception' | 'heuristic' | 'vietnamese' | 'override';
  tone?: VietnameseTone;
  isBang?: boolean;
}

export interface LineAnalysis {
  index: number;
  text: string;
  words: WordBreakdown[];
  syllables: number;
  target: number | null;
  diff: number | null;
  status: LineStatus;
  withinTolerance: boolean;
}

export interface ReadabilityStats {
  sentences: number;
  words: number;
  syllables: number;
  polysyllabicWords: number;
  avgSyllablesPerWord: number;
  avgWordsPerSentence: number;
  fleschReadingEase: number;
  fleschKincaidGrade: number;
  band: ReadabilityBand;
}

export interface PoemAnalysis {
  detectedLanguage: ResolvedLanguage;
  form: FormSpec;
  lines: LineAnalysis[];
  nonEmptyLineCount: number;
  totalWords: number;
  totalSyllables: number;
  isValid: boolean;
  oddLineCountError: boolean;
  readability: ReadabilityStats | null;
}

export interface PoemPreset {
  id: 'haiku' | 'tanka' | 'senryu' | 'limerick' | 'cinquain' | 'lucbat';
  form: FormId;
  language: LanguageMode;
  text: string;
}

export const MAX_INPUT_CHARS = 50_000;
export const MIN_OVERRIDE_SYLLABLES = 1;
export const MAX_OVERRIDE_SYLLABLES = 15;

export const FORM_SPECS: Readonly<Record<FormId, FormSpec>> = {
  haiku: { id: 'haiku', pattern: [5, 7, 5], tolerance: 0, repeating: false, minLines: 3 },
  tanka: { id: 'tanka', pattern: [5, 7, 5, 7, 7], tolerance: 0, repeating: false, minLines: 5 },
  senryu: { id: 'senryu', pattern: [5, 7, 5], tolerance: 0, repeating: false, minLines: 3 },
  limerick: { id: 'limerick', pattern: [8, 8, 5, 5, 8], tolerance: 1, repeating: false, minLines: 5 },
  cinquain: { id: 'cinquain', pattern: [2, 4, 6, 8, 2], tolerance: 0, repeating: false, minLines: 5 },
  lucbat: { id: 'lucbat', pattern: [6, 8], tolerance: 0, repeating: true, minLines: 2 },
};

export const FORM_IDS: readonly FormId[] = [
  'haiku',
  'tanka',
  'senryu',
  'limerick',
  'cinquain',
  'lucbat',
];

export const POEM_PRESETS: readonly PoemPreset[] = [
  {
    id: 'haiku',
    form: 'haiku',
    language: 'en',
    text: 'An old silent pond\nA frog jumps into the pond—\nSplash! Silence again.',
  },
  {
    id: 'tanka',
    form: 'tanka',
    language: 'en',
    text: 'Soft rain taps the glass\nLanterns glow along the street\nShadows drift away\nFootsteps echo through the night\nUntil morning paints the sky',
  },
  {
    id: 'senryu',
    form: 'senryu',
    language: 'en',
    text: 'Monday morning comes\nCoffee disappears too fast\nWhere did weekend go?',
  },
  {
    id: 'limerick',
    form: 'limerick',
    language: 'en',
    text: 'There once was a coder named Kay\nWho typed through the night and the day\nShe found one small bug\nAnd gave it a shrug\nThen shipped it and went out to play',
  },
  {
    id: 'cinquain',
    form: 'cinquain',
    language: 'en',
    text: 'Morning\nCrisp, golden light\nWaking the sleepy hills\nBirds sing softly across the pines\nSunrise',
  },
  {
    id: 'lucbat',
    form: 'lucbat',
    language: 'vi',
    text: 'Công cha như núi Thái Sơn,\nNghĩa mẹ như nước trong nguồn chảy ra.\nMột lòng thờ mẹ kính cha,\nCho tròn chữ hiếu mới là đạo con.',
  },
];

/**
 * Curated English syllable exception dictionary covering vowel hiatuses,
 * silent letters, loanwords, and poetic/everyday words that trip naive regexes.
 */
export const ENGLISH_EXCEPTIONS: Readonly<Record<string, number>> = {
  // Core tricky words
  fire: 1,
  hour: 1,
  quiet: 2,
  poem: 2,
  every: 2,
  beautiful: 3,
  queue: 1,
  area: 3,
  idea: 3,
  recipe: 3,
  smile: 1,
  rhythm: 2,
  people: 2,
  chocolate: 2,
  business: 2,

  // Vowel hiatus & diphthongs
  poet: 2,
  poetry: 3,
  quietly: 3,
  science: 2,
  client: 2,
  diet: 2,
  violet: 3,
  piano: 3,
  radio: 3,
  video: 3,
  studio: 3,
  audio: 3,
  lion: 2,
  giant: 2,
  chaos: 2,
  oasis: 3,
  fluid: 2,
  ruin: 2,
  cruel: 2,
  fuel: 2,
  duel: 2,
  trial: 2,
  dial: 2,
  real: 1,
  create: 2,
  creative: 3,
  creature: 2,
  ideaful: 4,
  theater: 3,
  theatre: 3,
  cereal: 3,
  aerial: 3,
  material: 4,
  imperial: 4,
  naive: 2,
  cafe: 2,
  cliche: 2,
  fiance: 3,
  resume: 2,
  cooperate: 4,
  coordinate: 4,
  naiveity: 4,

  // Silent vowels & syncopation
  evening: 2,
  interesting: 3,
  different: 3,
  favorite: 3,
  favourite: 3,
  vegetable: 3,
  comfortable: 3,
  temperature: 3,
  camera: 2,
  family: 3,
  library: 3,
  actually: 4,
  several: 3,
  generally: 4,
  literally: 4,
  naturally: 4,
  basically: 3,
  probably: 3,
  separate: 3,
  wednesday: 2,
  february: 4,
  ancient: 2,
  orange: 2,
  diamond: 3,
  island: 2,
  aisle: 1,
  choir: 1,
  our: 1,
  ours: 1,
  your: 1,
  flour: 1,
  sour: 1,
  wire: 1,
  tire: 1,
  hire: 1,
  desire: 2,
  entire: 2,
  empire: 2,
  inspire: 2,
  awesome: 2,
  someone: 2,
  everyone: 3,
  maybe: 2,
  before: 2,
  therefore: 2,
  wherefore: 2,
  otherwise: 3,
  somewhere: 2,
  anywhere: 3,
  everywhere: 3,
  nowhere: 2,
  again: 2,
  against: 2,
  friend: 1,
  friends: 1,
  view: 1,
  through: 1,
  though: 1,
  thought: 1,
  bought: 1,
  caught: 1,
  taught: 1,
  brought: 1,
  fought: 1,
  laugh: 1,
  cough: 1,
  tough: 1,
  rough: 1,
  enough: 2,
  tongue: 1,
  vague: 1,
  plague: 1,
  league: 1,
  fatigue: 2,
  unique: 2,
  antique: 2,
  technique: 2,
  critique: 2,
  boutique: 2,
  mosque: 1,
  ache: 1,
  shoes: 1,
  shoe: 1,
  does: 1,
  goes: 1,
  toes: 1,
  foes: 1,
  woes: 1,
  canoe: 2,
  aloes: 2,
  comes: 1,
  homes: 1,
  times: 1,
  lines: 1,
  pines: 1,
  ones: 1,
  gone: 1,
  done: 1,
  none: 1,
  one: 1,
  once: 1,
  twice: 1,
  thrice: 1,
  voice: 1,
  choice: 1,
  noise: 1,
  house: 1,
  mouse: 1,
  goose: 1,
  loose: 1,
  choose: 1,
  lose: 1,
  whose: 1,
  those: 1,
  rose: 1,
  nose: 1,
  pose: 1,
  close: 1,
  love: 1,
  dove: 1,
  glove: 1,
  above: 2,
  move: 1,
  prove: 1,
  have: 1,
  give: 1,
  live: 1,
  true: 1,
  blue: 1,
  clue: 1,
  glue: 1,
  due: 1,
  hue: 1,
  sue: 1,
  value: 2,
  continue: 3,
  avenue: 3,
  argue: 2,
  rescue: 2,
  statue: 2,
  tissue: 2,
  issue: 2,
  virtue: 2,
  venue: 2,
  menu: 2,
  continueing: 4,

  // Classical / literary / Greek endings (-e pronounced)
  catastrophe: 4,
  apostrophe: 4,
  hyperbole: 4,
  epitome: 4,
  simile: 3,
  finale: 3,
  karate: 3,
  guacamole: 4,
  sesame: 3,
  adobe: 3,
  acne: 2,
  maybees: 2,
  coyote: 3,
  vigilante: 4,
  syncope: 3,
  nike: 2,
  haiku: 2,
  tanka: 2,
  senryu: 2,
  cinquain: 2,
  limerick: 3,
  sonnet: 2,
  syllable: 3,
  syllables: 3,
  sunrise: 2,
  morning: 2,
  silence: 2,
  silent: 2,
  coffee: 2,
  weekend: 2,
  disappears: 3,
  into: 2,
  until: 2,
  across: 2,
  along: 2,
  away: 2,
  echo: 2,
  lanterns: 2,
  shadows: 2,
  sleepy: 2,
  golden: 2,
  waking: 2,
  softly: 2,
  footsteps: 2,
  coder: 2,

  // Contractions
  "aren't": 1,
  "can't": 1,
  "couldn't": 2,
  "didn't": 2,
  "doesn't": 2,
  "don't": 1,
  "hadn't": 2,
  "hasn't": 2,
  "haven't": 2,
  "he's": 1,
  "i'd": 1,
  "i'll": 1,
  "i'm": 1,
  "i've": 1,
  "isn't": 2,
  "it's": 1,
  "let's": 1,
  "she's": 1,
  "shouldn't": 2,
  "that's": 1,
  "there's": 1,
  "they're": 1,
  "wasn't": 2,
  "we're": 1,
  "weren't": 1,
  "won't": 1,
  "wouldn't": 2,
  "you'd": 1,
  "you'll": 1,
  "you're": 1,
  "you've": 1,
};

const VIETNAMESE_CHAR_RE =
  /[ăâđêôơưàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/iu;

const WORD_TOKEN_RE = /[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu;
const HAS_WORD_RE = /[\p{L}\p{N}]/u;
const STRIP_ACCENTS_RE = /\p{M}/gu;

function stripDiacritics(input: string): string {
  return input
    .normalize('NFD')
    .replace(STRIP_ACCENTS_RE, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

export function normalizeWordKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replaceAll('’', "'")
    .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
}

export function detectVietnameseTone(word: string): VietnameseTone {
  const nfd = word.toLowerCase().normalize('NFD');
  if (nfd.includes('\u0323')) return 'nang';
  if (nfd.includes('\u0303')) return 'nga';
  if (nfd.includes('\u0309')) return 'hoi';
  if (nfd.includes('\u0301')) return 'sac';
  if (nfd.includes('\u0300')) return 'huyen';
  return 'ngang';
}

export function isBangTone(tone: VietnameseTone): boolean {
  return tone === 'ngang' || tone === 'huyen';
}

export function detectLanguage(text: string): ResolvedLanguage {
  const tokens = text.match(WORD_TOKEN_RE) ?? [];
  if (tokens.length === 0) return 'en';
  let viCount = 0;
  for (const token of tokens) {
    if (VIETNAMESE_CHAR_RE.test(token)) {
      viCount += 1;
    }
  }
  return viCount >= 2 || viCount / tokens.length >= 0.15 ? 'vi' : 'en';
}

function countSingleEnglishWord(raw: string): {
  syllables: number;
  source: 'exception' | 'heuristic';
} {
  const normalized = normalizeWordKey(raw);
  if (!normalized) return { syllables: 0, source: 'heuristic' };

  const direct = ENGLISH_EXCEPTIONS[normalized];
  if (direct !== undefined) {
    return { syllables: direct, source: 'exception' };
  }

  // Handle possessive "'s" by evaluating the base stem
  let word = normalized;
  if (word.endsWith("'s") && word.length > 2) {
    const stem = word.slice(0, -2);
    const stemHit = ENGLISH_EXCEPTIONS[stem];
    if (stemHit !== undefined) {
      const addSibilant = /(?:s|x|z|ch|sh|ce|ge)$/.test(stem) ? 1 : 0;
      return { syllables: stemHit + addSibilant, source: 'exception' };
    }
    word = stem;
  }

  // Strip accents for heuristic matching on loanwords (e.g., café, naïve)
  const ascii = stripDiacritics(word).replace(/[^a-z']/g, '');
  const plain = ascii.replaceAll("'", '');

  if (!plain) {
    // Numeric token like "2026"
    return { syllables: 1, source: 'heuristic' };
  }

  const plainException = ENGLISH_EXCEPTIONS[plain];
  if (plainException !== undefined) {
    return { syllables: plainException, source: 'exception' };
  }

  if (plain.length <= 3) {
    return { syllables: 1, source: 'heuristic' };
  }

  // Handle common plural/3rd-person forms of exception words
  if (plain.endsWith('s') && plain.length > 3) {
    const base = plain.slice(0, -1);
    const baseExc = ENGLISH_EXCEPTIONS[base];
    if (baseExc !== undefined && !/(?:s|x|z|ch|sh|ce|ge)$/.test(base)) {
      return { syllables: baseExc, source: 'exception' };
    }
  }

  // Count contiguous vowel groups [aeiouy]+
  const groups = plain.match(/[aeiouy]+/g);
  let count = groups ? groups.length : 1;

  // Subtract silent trailing -e (keep consonant + le like "table", "apple", "purple")
  if (plain.endsWith('e')) {
    const keepsSyllable =
      /[^aeiouy]le$/.test(plain) ||
      /(?:ee|oe|ye|ie)$/.test(plain);
    if (!keepsSyllable) {
      count -= 1;
    } else if (/ie$/.test(plain) && plain.length > 3 && !/(?:c|d|l|p|t)ie$/.test(plain)) {
      // Words like "movie", "cookie", "selfie" have 2 syllables; "die"/"tie"/"pie"/"lie" have <=3 chars
      count -= 0;
    }
  }

  // Subtract silent -es (except sibilant endings and consonant+les)
  if (plain.endsWith('es') && plain.length > 3) {
    const stem = plain.slice(0, -2);
    const pronounced =
      /(?:s|x|z|ch|sh|c|g)$/.test(stem) ||
      /[^aeiouy]l$/.test(stem) ||
      /(?:i)$/.test(stem);
    if (!pronounced) {
      count -= 1;
    }
  }

  // Subtract silent -ed (except after t or d, e.g., "wanted", "needed", "coded")
  if (plain.endsWith('ed') && plain.length > 3) {
    const stem = plain.slice(0, -2);
    if (!/[td]$/.test(stem) && !/[^aeiouy]l$/.test(stem)) {
      count -= 1;
    }
  }

  // Silent medial -e- in adverbs ending in -ely (e.g., "lovely", "safely", "completely")
  if (/[^aeiouy]ely$/.test(plain) && plain.length > 4) {
    count -= 1;
  }

  // Add syllable for vowel hiatuses normally split across two syllables
  const hiatusMatches = plain.match(
    /(?<![ctgsx])io|(?<![ctg])ia|(?<![ctg])iu|(?<![qg])ua|(?<![qg])uo|ii/g,
  );
  if (hiatusMatches) {
    count += hiatusMatches.length;
  }

  // Handle "eo" hiatus (excluding "people" which is in exceptions)
  if (/[^p]eo|peo(?!ple)/.test(plain) && !/eon$/.test(plain)) {
    count += 1;
  }

  // Handle -ism ending (e.g., "prism", "realism")
  if (plain.endsWith('ism')) {
    count += 1;
  }

  // Handle -ia / -io at end after l/n/r/v/d already handled above; ensure minimum of 1
  return { syllables: Math.max(1, count), source: 'heuristic' };
}

export function countEnglishSyllables(word: string): {
  syllables: number;
  source: 'exception' | 'heuristic';
} {
  const normalized = normalizeWordKey(word);
  if (!normalized) return { syllables: 0, source: 'heuristic' };

  const direct = ENGLISH_EXCEPTIONS[normalized];
  if (direct !== undefined) {
    return { syllables: direct, source: 'exception' };
  }

  if (normalized.includes('-')) {
    const parts = normalized.split('-').filter(Boolean);
    if (parts.length > 1) {
      let total = 0;
      let anyException = false;
      for (const part of parts) {
        const res = countSingleEnglishWord(part);
        total += res.syllables;
        if (res.source === 'exception') anyException = true;
      }
      return {
        syllables: Math.max(1, total),
        source: anyException ? 'exception' : 'heuristic',
      };
    }
  }

  return countSingleEnglishWord(normalized);
}

export function countVietnameseWordSyllables(word: string): number {
  const normalized = normalizeWordKey(word);
  if (!normalized) return 0;
  const parts = normalized.split('-').filter(Boolean);
  return Math.max(1, parts.length);
}

export function getExpectedSyllables(form: FormSpec, lineIndex: number): number | null {
  if (form.repeating) {
    return form.pattern[lineIndex % form.pattern.length] ?? null;
  }
  return lineIndex < form.pattern.length ? (form.pattern[lineIndex] ?? null) : null;
}

export function classifyReadabilityBand(score: number): ReadabilityBand {
  if (score >= 90) return 'veryEasy';
  if (score >= 80) return 'easy';
  if (score >= 70) return 'fairlyEasy';
  if (score >= 60) return 'standard';
  if (score >= 50) return 'fairlyDifficult';
  if (score >= 30) return 'difficult';
  return 'veryConfusing';
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function computeReadability(
  text: string,
  totalWords: number,
  totalSyllables: number,
  polysyllabicWords: number,
  nonEmptyLineCount: number,
): ReadabilityStats | null {
  if (totalWords === 0) return null;

  const punctuated = text
    .split(/[.!?…]+/g)
    .map((segment) => segment.trim())
    .filter((segment) => HAS_WORD_RE.test(segment));

  const sentences = Math.max(1, punctuated.length > 0 ? punctuated.length : nonEmptyLineCount);
  const wordsPerSentence = totalWords / sentences;
  const syllablesPerWord = totalSyllables / totalWords;

  const fre = 206.835 - 1.015 * wordsPerSentence - 84.6 * syllablesPerWord;
  const fkg = 0.39 * wordsPerSentence + 11.8 * syllablesPerWord - 15.59;

  return {
    sentences,
    words: totalWords,
    syllables: totalSyllables,
    polysyllabicWords,
    avgSyllablesPerWord: round1(syllablesPerWord),
    avgWordsPerSentence: round1(wordsPerSentence),
    fleschReadingEase: round1(fre),
    fleschKincaidGrade: Math.max(0, round1(fkg)),
    band: classifyReadabilityBand(fre),
  };
}

export function analyzePoem(
  text: string,
  options: {
    formId?: FormId;
    language?: LanguageMode;
    overrides?: Readonly<Record<string, number>>;
  } = {},
): PoemAnalysis {
  if (text.length > MAX_INPUT_CHARS) {
    throw new Error('Input exceeds maximum length');
  }

  const formId: FormId = options.formId ?? 'haiku';
  const form: FormSpec = FORM_SPECS[formId];
  const requestedLang: LanguageMode = options.language ?? 'auto';
  const resolvedLang: ResolvedLanguage =
    requestedLang === 'auto' ? detectLanguage(text) : requestedLang;
  const overrides = options.overrides ?? {};

  const rawLines = text
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  let totalWords = 0;
  let totalSyllables = 0;
  let polysyllabicWords = 0;

  const lines: LineAnalysis[] = rawLines.map((lineText, idx) => {
    const tokens = lineText.match(WORD_TOKEN_RE) ?? [];
    WORD_TOKEN_RE.lastIndex = 0;

    const words: WordBreakdown[] = tokens.map((token) => {
      const normalized = normalizeWordKey(token);
      let baseSyllables = 0;
      let baseSource: 'exception' | 'heuristic' | 'vietnamese' = 'heuristic';
      let tone: VietnameseTone | undefined;
      let bang: boolean | undefined;

      if (resolvedLang === 'vi') {
        baseSyllables = countVietnameseWordSyllables(token);
        baseSource = 'vietnamese';
        const lastPart = token.split('-').filter(Boolean).pop() ?? token;
        tone = detectVietnameseTone(lastPart);
        bang = isBangTone(tone);
      } else {
        const res = countEnglishSyllables(token);
        baseSyllables = res.syllables;
        baseSource = res.source;
      }

      const rawOverride = overrides[normalized];
      const hasValidOverride =
        typeof rawOverride === 'number' &&
        Number.isInteger(rawOverride) &&
        rawOverride >= MIN_OVERRIDE_SYLLABLES &&
        rawOverride <= MAX_OVERRIDE_SYLLABLES;

      const finalSyllables = hasValidOverride ? rawOverride : baseSyllables;

      totalWords += 1;
      totalSyllables += finalSyllables;
      if (finalSyllables >= 3) polysyllabicWords += 1;

      return {
        token,
        normalized,
        syllables: finalSyllables,
        baseSyllables,
        overridden: hasValidOverride,
        source: hasValidOverride ? 'override' : baseSource,
        tone,
        isBang: bang,
      };
    });

    const lineSyllables = words.reduce((sum, w) => sum + w.syllables, 0);
    const target = getExpectedSyllables(form, idx);

    let diff: number | null = null;
    let status: LineStatus = 'extra';
    let withinTolerance = false;

    if (target !== null) {
      diff = lineSyllables - target;
      const absDiff = Math.abs(diff);
      withinTolerance = absDiff <= form.tolerance;
      if (absDiff === 0) {
        status = 'exact';
      } else if (absDiff === 1) {
        status = 'close';
      } else {
        status = 'mismatch';
      }
    }

    return {
      index: idx,
      text: lineText,
      words,
      syllables: lineSyllables,
      target,
      diff,
      status,
      withinTolerance,
    };
  });

  // Pad missing lines so fixed forms show remaining expected targets
  const targetLineCount = form.repeating ? 0 : form.pattern.length;
  if (!form.repeating && lines.length < targetLineCount) {
    for (let i = lines.length; i < targetLineCount; i += 1) {
      lines.push({
        index: i,
        text: '',
        words: [],
        syllables: 0,
        target: form.pattern[i] ?? null,
        diff: null,
        status: 'missing',
        withinTolerance: false,
      });
    }
  }

  const oddLineCountError = form.repeating && rawLines.length > 0 && rawLines.length % 2 !== 0;

  const isValid =
    rawLines.length >= form.minLines &&
    !oddLineCountError &&
    (form.repeating || rawLines.length === form.pattern.length) &&
    lines.every((line) => line.status !== 'missing' && line.status !== 'extra' && line.withinTolerance);

  const readability = computeReadability(
    rawLines.join('\n'),
    totalWords,
    totalSyllables,
    polysyllabicWords,
    rawLines.length,
  );

  return {
    detectedLanguage: resolvedLang,
    form,
    lines,
    nonEmptyLineCount: rawLines.length,
    totalWords,
    totalSyllables,
    isValid,
    oddLineCountError,
    readability,
  };
}
