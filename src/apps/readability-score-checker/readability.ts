export type ReadabilityErrorCode = 'INPUT_TOO_LONG';

export type ReadabilityResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: ReadabilityErrorCode };

export type PresetId = 'mixed' | 'guide' | 'legal' | 'science' | 'marketing';

export type SentenceDifficulty = 'normal' | 'hard' | 'veryHard';

export type EaseBandId =
  | 'veryEasy'
  | 'easy'
  | 'fairlyEasy'
  | 'standard'
  | 'fairlyDifficult'
  | 'difficult'
  | 'veryDifficult';

export type AudienceId = 'elementary' | 'general' | 'highSchool' | 'college' | 'academic';

export type HighlightKind = 'passive' | 'filler' | 'adverb' | 'complex';

export type HighlightFlags = {
  hard: boolean;
  veryHard: boolean;
  complex: boolean;
  adverb: boolean;
  filler: boolean;
  passive: boolean;
};

export type TextSpan = {
  start: number;
  end: number;
  text: string;
};

export type WordToken = TextSpan & {
  normalized: string;
  syllables: number;
  letters: number;
  alnum: number;
  isComplex: boolean;
  isFogComplex: boolean;
  isAdverb: boolean;
  sentenceIndex: number;
};

export type SwapMatch = TextSpan & {
  phrase: string;
  replacement: string;
  category: 'filler' | 'wordy';
  sentenceIndex: number;
};

export type PassiveMatch = TextSpan & {
  sentenceIndex: number;
};

export type SentenceAnalysis = TextSpan & {
  index: number;
  wordCount: number;
  syllableCount: number;
  polysyllableCount: number;
  fogComplexCount: number;
  adverbCount: number;
  fillerCount: number;
  passiveCount: number;
  difficulty: SentenceDifficulty;
  words: WordToken[];
  swaps: SwapMatch[];
  passives: PassiveMatch[];
};

export type ReadabilityScores = {
  fleschEase: number;
  fleschEaseRaw: number;
  fleschEaseBand: EaseBandId;
  fleschKincaidGrade: number;
  gunningFog: number;
  smog: number;
  smogLowSample: boolean;
  colemanLiau: number;
  ari: number;
  consensusGrade: number;
  audience: AudienceId;
};

export type GroupedSwap = {
  phrase: string;
  replacement: string;
  category: 'filler' | 'wordy';
  count: number;
};

export type GroupedWord = {
  word: string;
  syllables: number;
  count: number;
};

export type ReadabilityAnalysis = {
  isEmpty: boolean;
  text: string;
  characterCount: number;
  characterCountNoSpaces: number;
  letterCount: number;
  alnumCount: number;
  wordCount: number;
  sentenceCount: number;
  paragraphCount: number;
  syllableCount: number;
  polysyllableCount: number;
  fogComplexCount: number;
  avgWordsPerSentence: number;
  avgSyllablesPerWord: number;
  avgLettersPer100Words: number;
  avgSentencesPer100Words: number;
  avgCharsPerWord: number;
  readingTimeSeconds: number;
  speakingTimeSeconds: number;
  hardSentenceCount: number;
  veryHardSentenceCount: number;
  adverbCount: number;
  fillerCount: number;
  passiveCount: number;
  scores: ReadabilityScores | null;
  sentences: SentenceAnalysis[];
  words: WordToken[];
  swaps: SwapMatch[];
  passives: PassiveMatch[];
  groupedSwaps: GroupedSwap[];
  groupedAdverbs: GroupedWord[];
  groupedComplexWords: GroupedWord[];
};

export type HighlightSegment = {
  start: number;
  end: number;
  text: string;
  kind: HighlightKind | null;
  replacement?: string;
  syllables?: number;
};

export type SamplePreset = {
  id: PresetId;
  text: string;
};

export type ReportLabels = {
  title: string;
  consensusGrade: string;
  audience: string;
  audienceLabel: string;
  fleschEase: string;
  easeBandLabel: string;
  fkgl: string;
  gunningFog: string;
  smog: string;
  colemanLiau: string;
  ari: string;
  words: string;
  sentences: string;
  syllables: string;
  avgWordsPerSentence: string;
  avgSyllablesPerWord: string;
  polysyllables: string;
  readingTime: string;
  hardSentences: string;
  veryHardSentences: string;
  passiveVoice: string;
  adverbs: string;
  fillerWords: string;
  topSwaps: string;
  minutesUnit: string;
  secondsUnit: string;
};

export const MAX_TEXT_LENGTH = 50_000;
export const HARD_SENTENCE_MIN = 15;
export const VERY_HARD_SENTENCE_MIN = 25;
export const READING_WPM = 238;
export const SPEAKING_WPM = 150;

export const DEFAULT_HIGHLIGHTS: HighlightFlags = {
  hard: true,
  veryHard: true,
  complex: false,
  adverb: true,
  filler: true,
  passive: true,
};

export const SAMPLE_PRESETS: readonly SamplePreset[] = [
  {
    id: 'mixed',
    text:
      'Clear writing respects your reader. Short sentences land fast and keep attention steady.\n\n' +
      'However, many teams actually utilize unnecessarily complicated language in order to sound authoritative, even though simple explanations usually work much better.\n\n' +
      'When your product documentation was carefully reviewed by Dr. Patel last Tuesday, approximately 34% of readers said they just skipped the dense paragraphs, and every single one of those paragraphs could be rewritten with clearer verbs, shorter clauses, and direct examples.\n\n' +
      'Good editing is really simple. Trim weak words, cut long detours, and show the point early.',
  },
  {
    id: 'guide',
    text:
      'Open your project settings first. Click the Backup tab on the left side.\n\n' +
      'Choose a local folder on your laptop for daily saves. Turn on auto backup so new work stays safe. You can also export an archive before big updates.\n\n' +
      'To restore old files, pick a date and press Restore. Check the summary note before you replace your draft.',
  },
  {
    id: 'legal',
    text:
      'Notwithstanding any provisions herein, the Licensee agrees to indemnify and hold harmless the Licensor and its authorized affiliates from claims, damages, or expenses resulting from unauthorized use or distribution of the licensed software.\n\n' +
      'In the event that any clause in this agreement is held unenforceable by a court of proper jurisdiction, the remaining terms shall remain in effect without reducing any prior obligations. Payment duties accrued before termination survive this contract and remain due from the responsible party.',
  },
  {
    id: 'science',
    text:
      'Urban heat islands alter nocturnal temperatures across densely built city districts. In this field investigation, Dr. Lin and colleagues deployed 48 calibrated wireless sensors across homes, shops, and shaded parks from May to Aug. 2025.\n\n' +
      'Measurements recorded at 2.5 m elevation demonstrated a 3.4°C average difference between paved intersections and canopy parks (e.g., Fig. 2 shows 94.2% sensor uptime). Regression analysis indicated that impervious asphalt cover, traffic emissions, and low tree shade explained approximately 78% of observed variance.\n\n' +
      'These empirical findings suggest targeted urban forestry can meaningfully reduce peak night heat.',
  },
  {
    id: 'marketing',
    text:
      'Write clearer drafts in half the time. Long emails lose busy readers, and cluttered pages hide your best offer.\n\n' +
      'Paste your copy to spot dense lines and weak verbs in one quick glance. Trim extra words and break up heavy clauses before you hit send.\n\n' +
      'Simple writing builds trust and keeps people reading to the very last line.',
  },
];

export const DEFAULT_PRESET_ID: PresetId = 'mixed';

export function getPresetText(id: PresetId): string {
  return SAMPLE_PRESETS.find((p) => p.id === id)?.text ?? SAMPLE_PRESETS[0].text;
}

const SYLLABLE_EXCEPTIONS: Readonly<Record<string, number>> = {
  // High-frequency irregulars and hiatus words
  a: 1,
  i: 1,
  the: 1,
  area: 3,
  areas: 3,
  idea: 3,
  ideas: 3,
  real: 1,
  really: 2,
  ideal: 2,
  deal: 1,
  create: 2,
  creates: 2,
  created: 3,
  creating: 3,
  creative: 3,
  creation: 3,
  science: 2,
  scientific: 4,
  quiet: 2,
  quietly: 3,
  diet: 2,
  giant: 2,
  trial: 2,
  dial: 2,
  dual: 2,
  fuel: 2,
  cruel: 2,
  fluid: 2,
  ruin: 2,
  poem: 2,
  poems: 2,
  poet: 2,
  poetry: 3,
  lion: 2,
  chaos: 2,
  chaotic: 3,
  via: 2,
  bias: 2,
  trio: 2,
  neon: 2,
  duo: 2,
  audio: 3,
  video: 3,
  radio: 3,
  studio: 3,
  patio: 3,
  ratio: 3,
  portfolio: 4,
  media: 3,
  diary: 3,
  fairy: 2,
  library: 3,
  february: 4,
  wednesday: 2,
  queue: 1,
  queues: 1,
  people: 2,
  business: 2,
  businesses: 3,
  different: 3,
  difference: 3,
  every: 2,
  everyone: 3,
  everything: 3,
  evening: 2,
  family: 3,
  families: 3,
  favorite: 3,
  chocolate: 3,
  recipe: 3,
  simile: 3,
  catastrophe: 4,
  epitome: 4,
  hyperbole: 4,
  maybe: 2,
  cafe: 2,
  resume: 2,
  naive: 2,
  interesting: 3,
  interested: 3,
  comfortable: 3,
  vegetable: 3,
  vegetables: 3,
  average: 3,
  camera: 3,
  temperature: 3,
  literature: 4,
  separate: 3,
  several: 3,
  generally: 4,
  usually: 4,
  actually: 4,
  especially: 4,
  approximately: 5,
  algorithm: 4,
  algorithms: 4,
  rhythm: 2,
  rhythms: 2,
  subtle: 2,
  through: 1,
  though: 1,
  thought: 1,
  thoughts: 1,
  cough: 1,
  enough: 2,
  hour: 1,
  hours: 1,
  our: 1,
  fire: 1,
  tired: 1,
  wire: 1,
  hire: 1,
  higher: 2,
  layer: 2,
  player: 2,
  prayer: 1,
  being: 2,
  doing: 2,
  going: 2,
  seeing: 2,
  trying: 2,
  flying: 2,
  dying: 2,
  lying: 2,
  variable: 4,
  variables: 4,
  reliable: 4,
  valuable: 3,
  available: 4,
  possible: 3,
  impossible: 4,
  incredible: 4,
  cooperate: 4,
  coordinate: 4,
  react: 2,
  recreate: 3,
  medicine: 3,
  definite: 3,
  definitely: 4,
  minute: 2,
  minutes: 2,
  vehicle: 3,
  bicycle: 3,
  article: 3,
  articles: 3,
  miracle: 3,
  bureau: 2,
  plateau: 2,
  beauty: 2,
  beautiful: 3,
  molecule: 3,
  clause: 1,
  clauses: 2,
  because: 2,
  pause: 1,
  cause: 1,
  causes: 2,
  therefore: 2,
  moreover: 3,
  furthermore: 3,
  nevertheless: 4,
  nonetheless: 3,
  meanwhile: 2,
  someone: 2,
  anyone: 3,
  something: 2,
  anything: 3,
  nothing: 2,
  sometimes: 2,
  eye: 1,
  eyes: 1,
  one: 1,
  once: 1,
  two: 1,
  are: 1,
  were: 1,
  have: 1,
  give: 1,
  live: 1,
  alive: 2,
  love: 1,
  move: 1,
  prove: 1,
  above: 2,
  glove: 1,
  done: 1,
  gone: 1,
  none: 1,
  some: 1,
  come: 1,
  home: 1,
  same: 1,
  name: 1,
  make: 1,
  makes: 1,
  take: 1,
  takes: 1,
  like: 1,
  likes: 1,
  line: 1,
  lines: 1,
  time: 1,
  times: 1,
  write: 1,
  writes: 1,
  guide: 1,
  guides: 1,
  file: 1,
  files: 1,
  save: 1,
  saves: 1,
  rule: 1,
  rules: 1,
  note: 1,
  notes: 1,
  page: 1,
  pages: 2,
  stage: 1,
  stages: 2,
  change: 1,
  changes: 2,
  force: 1,
  source: 1,
  course: 1,
  house: 1,
  houses: 2,
  close: 1,
  closes: 2,
  lose: 1,
  loses: 2,
  use: 1,
  uses: 2,
  used: 1,
  using: 2,
  case: 1,
  cases: 2,
  base: 1,
  bases: 2,
  place: 1,
  places: 2,
  space: 1,
  spaces: 2,
  sentence: 2,
  sentences: 3,
  example: 3,
  examples: 3,
  simple: 2,
  table: 2,
  apple: 2,
  circle: 2,
  single: 2,
  little: 2,
  middle: 2,
  bottle: 2,
  trouble: 2,
  double: 2,
  couple: 2,
  sample: 2,
  muscle: 2,
  notice: 2,
  office: 2,
  service: 2,
  services: 3,
  justice: 2,
  practice: 2,
  purpose: 2,
  promise: 2,
  machine: 2,
  magazine: 3,
  engine: 2,
  determine: 3,
  determined: 3,
  imagine: 3,
  examine: 3,
  software: 2,
  hardware: 2,
  website: 2,
  online: 2,
  offline: 2,
  timeline: 2,
  deadline: 2,
  pipeline: 2,
  baseline: 2,
  framework: 2,
  workflow: 2,
  colonel: 2,
  yacht: 1,
  aisle: 1,
  university: 5,
  authority: 4,
  authoritative: 5,
  automatically: 5,
  documentation: 5,
  complicated: 4,
  unnecessarily: 6,
  necessarily: 5,
  abbreviation: 5,
  abbreviated: 5,
  utilization: 5,
  utilize: 3,
  utilized: 3,
  utilizing: 4,
  notwithstanding: 4,
  aforementioned: 4,
  enforceable: 4,
  unenforceable: 5,
  enforceability: 6,
  indemnify: 4,
  subsidiaries: 5,
  affiliates: 4,
  representatives: 5,
  jurisdiction: 4,
  reimbursement: 4,
  observational: 5,
  investigation: 5,
  microclimates: 4,
  metropolitan: 5,
  residential: 4,
  commercial: 3,
  vegetated: 4,
  calibrated: 4,
  evaporative: 5,
  multivariate: 5,
  anthropogenic: 5,
  impervious: 4,
  colleagues: 2,
  elevated: 4,
  elevation: 4,
  differential: 4,
  intersections: 4,
  nocturnal: 3,
  empirical: 4,
  interventions: 4,
  substantially: 4,
  collectively: 4,
  significantly: 5,
  particularly: 5,
  previously: 4,
  preceding: 3,
  proprietary: 5,
  instrument: 3,
  obligation: 4,
  obligations: 4,
  liability: 5,
  liabilities: 5,
  distribution: 4,
  stipulation: 4,
  stipulations: 4,
  diminishing: 4,
  extinguish: 3,
  contracting: 3,
  terminology: 5,
  methodology: 5,
  functionality: 5,
  consequently: 4,
  specifically: 5,
  immediately: 5,
  increasingly: 4,
  simultaneously: 6,
  extraordinary: 5,
  communication: 5,
  implementation: 5,
  configuration: 5,
  compatibility: 6,
  responsibility: 6,
  responsibilities: 6,
  opportunity: 5,
  opportunities: 5,
  accessibility: 6,
  readability: 5,
  understandable: 5,
  environmental: 5,
  international: 5,
  organizations: 5,
  individual: 5,
  individuals: 5,
  everywhere: 3,
  somewhere: 2,
  anywhere: 3,
  nowhere: 2,
  otherwise: 3,
  likewise: 2,
  exercise: 3,
  recognize: 3,
  emphasize: 3,
  analyze: 3,
  analyses: 4,
  organize: 3,
  realize: 3,
  summarize: 3,
  believe: 2,
  achieve: 2,
  receive: 2,
  release: 2,
  increase: 2,
  decrease: 2,
  disease: 2,
  please: 1,
  response: 2,
  responses: 3,
  expense: 2,
  expenses: 3,
  license: 2,
  licensee: 3,
  licensor: 3,
  defense: 2,
  offense: 2,
  agreement: 3,
  decision: 3,
  decisions: 3,
  attention: 3,
  confident: 3,
  confidence: 3,
  paragraph: 3,
  paragraphs: 3,
  reviewed: 2,
  designed: 2,
  skipped: 1,
  worked: 1,
  walked: 1,
  jumped: 1,
  played: 1,
  called: 1,
  opened: 2,
  closed: 1,
  turned: 1,
  saved: 1,
  clicked: 1,
  checked: 1,
  stopped: 1,
  started: 2,
  wanted: 2,
  needed: 2,
  added: 2,
  ended: 2,
  listed: 2,
  posted: 2,
  tested: 2,
  printed: 2,
  sorted: 2,
  pointed: 2,
  counted: 2,
  decided: 3,
  provided: 3,
  included: 3,
  divided: 3,
  guided: 2,
  intended: 3,
  extended: 3,
  selected: 3,
  collected: 3,
  connected: 3,
  corrected: 3,
  detected: 3,
  directed: 3,
  affected: 3,
  expected: 3,
  accepted: 3,
  completed: 3,
  repeated: 3,
  located: 3,
  updated: 3,
  deleted: 3,
  related: 3,
  recorded: 3,
  suggested: 3,
  requested: 3,
  protected: 3,
  projected: 3,
  submitted: 3,
  committed: 3,
  permitted: 3,
  admitted: 3,
  edited: 3,
  audited: 3,
  visited: 3,
  limited: 3,
  united: 3,
  excited: 3,
  invited: 3,
  cited: 2,
  noted: 2,
  voted: 2,
  quoted: 2,
  rated: 2,
  dated: 2,
  stated: 2,
  studies: 2,
  stories: 2,
  copies: 2,
  series: 2,
  species: 2,
  movies: 2,
  cookies: 2,
  cities: 2,
  parties: 2,
  duties: 2,
  bodies: 2,
  varies: 2,
  carries: 2,
  worries: 2,
  hurries: 2,
};

function heuristicSyllables(word: string): number {
  const len = word.length;
  if (len === 0) return 0;
  if (len <= 3) return 1;

  // Handle common trailing -le preceded by consonant (table, simple, candle)
  let addForLe = 0;
  let w = word;
  if (/[^aeiouy]le$/.test(w)) {
    addForLe = 1;
    w = w.slice(0, -2);
  } else if (/[^aeiouy]les$/.test(w)) {
    addForLe = 1;
    w = w.slice(0, -3);
  }

  // Strip silent trailing -ed / -es / -e safely
  if (w.endsWith('ed') && w.length > 3) {
    if (!/[td]ed$/.test(w)) {
      w = w.slice(0, -2);
    }
  } else if (w.endsWith('es') && w.length > 3) {
    if (/(?:ss|sh|ch|x|z|ce|ge|se|ze|dge)s?$/.test(w) || /(?:s|x|z|sh|ch|dg)es$/.test(w)) {
      // Keep the syllable for sibilant plurals/verbs (boxes, dishes, cases)
    } else if (/ies$/.test(w)) {
      // studies / copies: count 'ie' as 1 vowel group
    } else {
      w = w.slice(0, -2);
    }
  } else if (w.endsWith('e') && !/(?:ee|oe|ye|ae)$/.test(w)) {
    w = w.slice(0, -1);
  }

  // Count vowel clusters
  const groups = w.match(/[aeiouy]+/g);
  let count = groups ? groups.length : 0;

  // Add for hiatus vowel sequences that typically split into two syllables
  const hiatusMatches = w.match(/(?:ia|io|iu|eo|ua|uo|ii|ao|ea(?=[lt]$))/g);
  if (hiatusMatches) {
    for (const pair of hiatusMatches) {
      // Exclude common single-syllable digraphs in suffixes like -tion, -sion, -cion, -ious, -cial, -tial
      const idx = w.indexOf(pair);
      const prev = idx > 0 ? w[idx - 1] : '';
      const next = idx + 2 < w.length ? w[idx + 2] : '';
      if (pair === 'io' && (prev === 't' || prev === 's' || prev === 'c' || prev === 'x')) {
        continue;
      }
      if (pair === 'ia' && (prev === 'c' || prev === 't' || prev === 's') && (next === 'l' || next === 'n' || next === 'r')) {
        continue;
      }
      if (pair === 'uo' || pair === 'ua') {
        if (prev === 'q' || prev === 'g') continue;
      }
      if (pair === 'io' && prev === 'g' && next === 'n') {
        continue;
      }
      if (pair === 'ia' && prev === 't' && next === '') {
        continue;
      }
      count += 1;
    }
  }

  // Handle prefixes/compounds with silent 'e' inside? Keep rule-based count clean.
  if (/-?ism$/.test(word) && word.length > 4) {
    count += 1;
  }

  return Math.max(1, count + addForLe);
}

/**
 * Counts English syllables using an exception dictionary + CMU-inspired vowel-cluster rules.
 */
export function countSyllables(rawWord: string): number {
  const cleaned = rawWord.toLowerCase().replace(/[^a-z]/g, '');
  if (!cleaned) return 0;
  const direct = SYLLABLE_EXCEPTIONS[cleaned];
  if (direct !== undefined) return direct;
  return heuristicSyllables(cleaned);
}

/**
 * Checks whether a word counts as "complex" under Gunning Fog rules:
 * 3+ syllables, excluding common inflectional endings (-es, -ed, -ing) that only
 * lift a 2-syllable base word to 3 syllables.
 */
export function isFogComplexWord(rawWord: string, syllables: number): boolean {
  if (syllables < 3) return false;
  const cleaned = rawWord.toLowerCase().replace(/[^a-z]/g, '');
  if (syllables === 3) {
    if (cleaned.endsWith('ing') && cleaned.length > 5) {
      if (countSyllables(cleaned.slice(0, -3)) < 3) return false;
    } else if (cleaned.endsWith('ed') && cleaned.length > 4) {
      if (countSyllables(cleaned.slice(0, -2)) < 3) return false;
    } else if (cleaned.endsWith('es') && cleaned.length > 4) {
      if (countSyllables(cleaned.slice(0, -2)) < 3) return false;
    }
  }
  return true;
}

const ABBREVIATIONS: ReadonlySet<string> = new Set([
  'mr',
  'mrs',
  'ms',
  'dr',
  'prof',
  'sr',
  'jr',
  'vs',
  'etc',
  'eg',
  'e.g',
  'ie',
  'i.e',
  'no',
  'vol',
  'fig',
  'eq',
  'ref',
  'approx',
  'est',
  'dept',
  'inc',
  'ltd',
  'corp',
  'co',
  'st',
  'ave',
  'blvd',
  'rd',
  'jan',
  'feb',
  'mar',
  'apr',
  'jun',
  'jul',
  'aug',
  'sep',
  'sept',
  'oct',
  'nov',
  'dec',
  'mon',
  'tue',
  'wed',
  'thu',
  'fri',
  'sat',
  'sun',
  'a.m',
  'p.m',
  'am',
  'pm',
  'u.s',
  'u.k',
  'u.n',
  'p',
  'pp',
  'cf',
  'al',
  'ph.d',
  'b.a',
  'm.a',
  'm.s',
  'b.s',
]);

function isAbbreviationBeforeDot(text: string, dotIndex: number): boolean {
  let start = dotIndex - 1;
  while (start >= 0 && /[A-Za-z.]/.test(text[start])) {
    start -= 1;
  }
  const token = text.slice(start + 1, dotIndex).toLowerCase();
  if (!token) return false;
  if (ABBREVIATIONS.has(token)) return true;
  // Single uppercase initial (e.g. "J. K. Rowling" or "F. Scott")
  if (token.length === 1 && /[A-Z]/.test(text[dotIndex - 1])) return true;
  // Multi-dotted initialism (e.g. "U.S.", "e.g.", "Ph.D.")
  if (/^(?:[a-z]+\.)+[a-z]+$/.test(token) && token.length <= 7) return true;
  return false;
}

/**
 * Splits text into sentence spans preserving exact [start, end] offsets in the original text.
 * Handles common abbreviations (Dr., e.g., U.S., Fig., Aug.), initials, decimals, ellipses,
 * and blank-line paragraph boundaries.
 */
export function splitSentences(text: string): TextSpan[] {
  const sentences: TextSpan[] = [];
  const len = text.length;
  let segStart = 0;

  const pushSentence = (rawStart: number, rawEnd: number) => {
    let s = rawStart;
    let e = rawEnd;
    while (s < e && /\s/.test(text[s])) s += 1;
    while (e > s && /\s/.test(text[e - 1])) e -= 1;
    if (e <= s) return;
    const slice = text.slice(s, e);
    if (!/[A-Za-z0-9]/.test(slice)) return;
    sentences.push({ start: s, end: e, text: slice });
  };

  let i = 0;
  while (i < len) {
    const ch = text[i];

    // Paragraph break (blank line) always closes current sentence if non-empty
    if (ch === '\n') {
      let j = i + 1;
      while (j < len && (text[j] === ' ' || text[j] === '\t' || text[j] === '\r')) j += 1;
      if (j < len && text[j] === '\n') {
        pushSentence(segStart, i);
        while (j < len && /\s/.test(text[j])) j += 1;
        segStart = j;
        i = j;
        continue;
      }
    }

    if (ch === '.' || ch === '!' || ch === '?' || ch === '…') {
      // Decimal number (e.g. 3.14 or 94.2%)
      if (ch === '.' && i > 0 && /\d/.test(text[i - 1]) && i + 1 < len && /\d/.test(text[i + 1])) {
        i += 1;
        continue;
      }

      // Check ellipsis ("..." or "…")
      if (ch === '.' && text[i + 1] === '.' && text[i + 2] === '.') {
        let j = i + 3;
        while (j < len && text[j] === '.') j += 1;
        let k = j;
        while (k < len && /["'”’)\]]/.test(text[k])) k += 1;
        let after = k;
        while (after < len && /\s/.test(text[after])) after += 1;
        // Split on ellipsis only when followed by end-of-text, blank line, or capital letter
        if (after >= len || text.slice(k, after).includes('\n\n') || /[A-Z“"'(]/.test(text[after])) {
          pushSentence(segStart, k);
          segStart = after;
          i = after;
          continue;
        }
        i = j;
        continue;
      }

      if (ch === '…') {
        let k = i + 1;
        while (k < len && /["'”’)\]]/.test(text[k])) k += 1;
        let after = k;
        while (after < len && /\s/.test(text[after])) after += 1;
        if (after >= len || /[A-Z“"'(]/.test(text[after])) {
          pushSentence(segStart, k);
          segStart = after;
          i = after;
          continue;
        }
        i += 1;
        continue;
      }

      // Abbreviation check on '.'
      if (ch === '.' && isAbbreviationBeforeDot(text, i)) {
        i += 1;
        continue;
      }

      // Collapse repeated terminal punctuation (e.g. "?!" or "!!")
      let k = i + 1;
      while (k < len && (text[k] === '.' || text[k] === '!' || text[k] === '?')) k += 1;
      // Include closing quotes / brackets
      while (k < len && /["'”’)\]]/.test(text[k])) k += 1;

      // Require end-of-text or whitespace before splitting (avoids breaking URLs/domains like example.com)
      if (k >= len || /\s/.test(text[k])) {
        pushSentence(segStart, k);
        let after = k;
        while (after < len && /\s/.test(text[after])) after += 1;
        segStart = after;
        i = after;
        continue;
      }

      i = k;
      continue;
    }

    i += 1;
  }

  pushSentence(segStart, len);
  return sentences;
}

const NON_ADVERB_LY: ReadonlySet<string> = new Set([
  'only',
  'early',
  'family',
  'likely',
  'unlikely',
  'friendly',
  'lovely',
  'daily',
  'weekly',
  'monthly',
  'yearly',
  'hourly',
  'lonely',
  'holy',
  'ugly',
  'silly',
  'belly',
  'jelly',
  'rally',
  'apply',
  'reply',
  'supply',
  'comply',
  'imply',
  'multiply',
  'rely',
  'july',
  'italy',
  'assembly',
  'butterfly',
  'anomaly',
  'monopoly',
  'alley',
  'valley',
  'bully',
  'ally',
  'holly',
  'folly',
  'jolly',
  'costly',
  'deadly',
  'elderly',
  'ghastly',
  'ghostly',
  'heavenly',
  'hilly',
  'lively',
  'manly',
  'orderly',
  'prickly',
  'scholarly',
  'sickly',
  'stately',
  'timely',
  'worldly',
  'curly',
  'chilly',
  'tally',
  'ally',
  'bully',
  'emily',
  'kelly',
  'molly',
  'sally',
  'billy',
  'lily',
  'poly',
  'fly',
]);

function isAdverbWord(normalized: string): boolean {
  if (normalized.length < 4) return false;
  if (!normalized.endsWith('ly')) return false;
  return !NON_ADVERB_LY.has(normalized);
}

type SwapRule = {
  phrase: string;
  replacement: string;
  category: 'filler' | 'wordy';
  regex: RegExp;
};

const RAW_SWAP_RULES: ReadonlyArray<{
  phrase: string;
  replacement: string;
  category: 'filler' | 'wordy';
}> = [
  // Multi-word wordy expressions (ordered longest first)
  { phrase: 'in spite of the fact that', replacement: 'although', category: 'wordy' },
  { phrase: 'it is important to note that', replacement: 'note that', category: 'wordy' },
  { phrase: 'due to the fact that', replacement: 'because', category: 'wordy' },
  { phrase: 'conduct an investigation', replacement: 'investigate', category: 'wordy' },
  { phrase: 'take into consideration', replacement: 'consider', category: 'wordy' },
  { phrase: 'in close proximity to', replacement: 'near', category: 'wordy' },
  { phrase: 'at this point in time', replacement: 'now', category: 'wordy' },
  { phrase: 'at the present time', replacement: 'now', category: 'wordy' },
  { phrase: 'for the purpose of', replacement: 'for / to', category: 'wordy' },
  { phrase: 'has the ability to', replacement: 'can', category: 'wordy' },
  { phrase: 'have the ability to', replacement: 'can', category: 'wordy' },
  { phrase: 'reach a conclusion', replacement: 'conclude', category: 'wordy' },
  { phrase: 'until such time as', replacement: 'until', category: 'wordy' },
  { phrase: 'in accordance with', replacement: 'under / by', category: 'wordy' },
  { phrase: 'in the event that', replacement: 'if', category: 'wordy' },
  { phrase: 'a large number of', replacement: 'many', category: 'wordy' },
  { phrase: 'make a decision', replacement: 'decide', category: 'wordy' },
  { phrase: 'with respect to', replacement: 'about', category: 'wordy' },
  { phrase: 'with regard to', replacement: 'about', category: 'wordy' },
  { phrase: 'in addition to', replacement: 'besides', category: 'wordy' },
  { phrase: 'as a result of', replacement: 'because of', category: 'wordy' },
  { phrase: 'a majority of', replacement: 'most', category: 'wordy' },
  { phrase: 'subsequent to', replacement: 'after', category: 'wordy' },
  { phrase: 'in order to', replacement: 'to', category: 'wordy' },
  { phrase: 'pursuant to', replacement: 'under', category: 'wordy' },
  { phrase: 'is able to', replacement: 'can', category: 'wordy' },
  { phrase: 'are able to', replacement: 'can', category: 'wordy' },
  { phrase: 'prior to', replacement: 'before', category: 'wordy' },
  { phrase: 'a lot of', replacement: 'many / much', category: 'filler' },
  { phrase: 'kind of', replacement: 'somewhat / cut', category: 'filler' },
  { phrase: 'sort of', replacement: 'somewhat / cut', category: 'filler' },
  // Single-word weak/filler qualifiers
  { phrase: 'very', replacement: 'cut or use a stronger word', category: 'filler' },
  { phrase: 'really', replacement: 'cut or be specific', category: 'filler' },
  { phrase: 'just', replacement: 'cut if filler', category: 'filler' },
  { phrase: 'actually', replacement: 'cut or state directly', category: 'filler' },
  { phrase: 'basically', replacement: 'cut', category: 'filler' },
  { phrase: 'literally', replacement: 'cut unless exact', category: 'filler' },
  { phrase: 'simply', replacement: 'cut', category: 'filler' },
  { phrase: 'merely', replacement: 'only / cut', category: 'filler' },
  { phrase: 'rather', replacement: 'quantify or cut', category: 'filler' },
  { phrase: 'quite', replacement: 'quantify or cut', category: 'filler' },
  { phrase: 'somewhat', replacement: 'be specific', category: 'filler' },
  { phrase: 'fairly', replacement: 'be specific', category: 'filler' },
  { phrase: 'virtually', replacement: 'almost / nearly', category: 'filler' },
  { phrase: 'essentially', replacement: 'mostly', category: 'filler' },
  { phrase: 'perhaps', replacement: 'maybe', category: 'filler' },
  { phrase: 'seemingly', replacement: 'appears to', category: 'filler' },
  { phrase: 'totally', replacement: 'cut', category: 'filler' },
  { phrase: 'completely', replacement: 'cut if redundant', category: 'filler' },
  { phrase: 'definitely', replacement: 'cut or prove it', category: 'filler' },
  { phrase: 'obviously', replacement: 'cut', category: 'filler' },
  { phrase: 'clearly', replacement: 'cut', category: 'filler' },
  // Single-word plain-English swaps
  { phrase: 'unnecessarily', replacement: 'needlessly', category: 'wordy' },
  { phrase: 'notwithstanding', replacement: 'despite', category: 'wordy' },
  { phrase: 'aforementioned', replacement: 'named above / this', category: 'wordy' },
  { phrase: 'approximately', replacement: 'about', category: 'wordy' },
  { phrase: 'functionality', replacement: 'feature', category: 'wordy' },
  { phrase: 'consequently', replacement: 'so', category: 'wordy' },
  { phrase: 'subsequently', replacement: 'later / then', category: 'wordy' },
  { phrase: 'methodology', replacement: 'method', category: 'wordy' },
  { phrase: 'nevertheless', replacement: 'still / yet', category: 'wordy' },
  { phrase: 'furthermore', replacement: 'also', category: 'wordy' },
  { phrase: 'demonstrate', replacement: 'show', category: 'wordy' },
  { phrase: 'demonstrated', replacement: 'showed', category: 'wordy' },
  { phrase: 'individuals', replacement: 'people', category: 'wordy' },
  { phrase: 'facilitate', replacement: 'help', category: 'wordy' },
  { phrase: 'frequently', replacement: 'often', category: 'wordy' },
  { phrase: 'sufficient', replacement: 'enough', category: 'wordy' },
  { phrase: 'additional', replacement: 'more / extra', category: 'wordy' },
  { phrase: 'assistance', replacement: 'help', category: 'wordy' },
  { phrase: 'subsequent', replacement: 'next / later', category: 'wordy' },
  { phrase: 'parameters', replacement: 'limits / settings', category: 'wordy' },
  { phrase: 'remainder', replacement: 'rest', category: 'wordy' },
  { phrase: 'ascertain', replacement: 'find out', category: 'wordy' },
  { phrase: 'terminate', replacement: 'end / stop', category: 'wordy' },
  { phrase: 'currently', replacement: 'now', category: 'wordy' },
  { phrase: 'moreover', replacement: 'also', category: 'wordy' },
  { phrase: 'numerous', replacement: 'many', category: 'wordy' },
  { phrase: 'commence', replacement: 'start', category: 'wordy' },
  { phrase: 'endeavor', replacement: 'try', category: 'wordy' },
  { phrase: 'leverage', replacement: 'use', category: 'wordy' },
  { phrase: 'optimize', replacement: 'improve', category: 'wordy' },
  { phrase: 'utilizes', replacement: 'uses', category: 'wordy' },
  { phrase: 'utilized', replacement: 'used', category: 'wordy' },
  { phrase: 'utilizing', replacement: 'using', category: 'wordy' },
  { phrase: 'utilize', replacement: 'use', category: 'wordy' },
  { phrase: 'purchase', replacement: 'buy', category: 'wordy' },
  { phrase: 'however', replacement: 'but', category: 'wordy' },
  { phrase: 'therefore', replacement: 'so', category: 'wordy' },
  { phrase: 'thereof', replacement: 'of it', category: 'wordy' },
  { phrase: 'herein', replacement: 'in this text', category: 'wordy' },
  { phrase: 'obtain', replacement: 'get', category: 'wordy' },
  { phrase: 'modify', replacement: 'change', category: 'wordy' },
  { phrase: 'reside', replacement: 'live', category: 'wordy' },
  { phrase: 'assist', replacement: 'help', category: 'wordy' },
  { phrase: 'require', replacement: 'need', category: 'wordy' },
  { phrase: 'requires', replacement: 'needs', category: 'wordy' },
  { phrase: 'required', replacement: 'needed', category: 'wordy' },
  { phrase: 'synergy', replacement: 'teamwork', category: 'wordy' },
];

const SWAP_RULES: readonly SwapRule[] = RAW_SWAP_RULES.map((rule) => ({
  ...rule,
  regex: new RegExp(`\\b${rule.phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+')}\\b`, 'gi'),
}));

function findSwapsInSentence(sentence: TextSpan, sentenceIndex: number): SwapMatch[] {
  const occupied: Array<{ start: number; end: number }> = [];
  const matches: SwapMatch[] = [];
  const text = sentence.text;

  for (const rule of SWAP_RULES) {
    rule.regex.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = rule.regex.exec(text)) !== null) {
      const relStart = m.index;
      const relEnd = m.index + m[0].length;
      const overlaps = occupied.some((o) => relStart < o.end && relEnd > o.start);
      if (overlaps) continue;
      occupied.push({ start: relStart, end: relEnd });
      matches.push({
        start: sentence.start + relStart,
        end: sentence.start + relEnd,
        text: m[0],
        phrase: rule.phrase,
        replacement: rule.replacement,
        category: rule.category,
        sentenceIndex,
      });
    }
  }

  return matches.sort((a, b) => a.start - b.start);
}

const IRREGULAR_PARTICIPLES: ReadonlySet<string> = new Set([
  'awoken',
  'beaten',
  'been',
  'begun',
  'bent',
  'bitten',
  'bled',
  'blown',
  'born',
  'borne',
  'bought',
  'bound',
  'bred',
  'broken',
  'brought',
  'built',
  'burnt',
  'cast',
  'caught',
  'chosen',
  'cut',
  'dealt',
  'done',
  'drawn',
  'driven',
  'dug',
  'eaten',
  'fallen',
  'fed',
  'felt',
  'fled',
  'flown',
  'forbidden',
  'forgotten',
  'forgiven',
  'fought',
  'found',
  'frozen',
  'given',
  'gone',
  'grown',
  'heard',
  'held',
  'hidden',
  'hit',
  'hung',
  'hurt',
  'kept',
  'known',
  'laid',
  'led',
  'left',
  'lent',
  'lost',
  'made',
  'meant',
  'met',
  'overcome',
  'paid',
  'proven',
  'put',
  'read',
  'rebuilt',
  'rewritten',
  'ridden',
  'risen',
  'run',
  'said',
  'seen',
  'sent',
  'set',
  'shaken',
  'shed',
  'shown',
  'shut',
  'slept',
  'sold',
  'sought',
  'spent',
  'split',
  'spoken',
  'spread',
  'stolen',
  'struck',
  'sung',
  'swept',
  'swung',
  'taken',
  'taught',
  'thrown',
  'told',
  'torn',
  'understood',
  'undergone',
  'wept',
  'withdrawn',
  'worn',
  'wound',
  'written',
]);

const PASSIVE_ED_EXCLUSIONS: ReadonlySet<string> = new Set([
  'bed',
  'bleed',
  'bored',
  'breed',
  'creed',
  'crooked',
  'deed',
  'excited',
  'feed',
  'glad',
  'hundred',
  'indeed',
  'interested',
  'jagged',
  'naked',
  'need',
  'pleased',
  'ragged',
  'red',
  'reed',
  'rugged',
  'sacred',
  'scared',
  'seed',
  'sled',
  'speed',
  'surprised',
  'tired',
  'weed',
  'wicked',
  'worried',
  'wretched',
]);

const PASSIVE_REGEX =
  /\b(?:am|is|are|was|were|be|been|being)(?:\s+(?:not|never|also|already|always|often|still|just|soon|now|only|even|both|[a-z]+ly)){0,2}\s+([a-z]{3,})\b/gi;

function findPassivesInSentence(sentence: TextSpan, sentenceIndex: number): PassiveMatch[] {
  const matches: PassiveMatch[] = [];
  PASSIVE_REGEX.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = PASSIVE_REGEX.exec(sentence.text)) !== null) {
    const candidate = m[1].toLowerCase();
    const isPastParticiple =
      (candidate.endsWith('ed') && candidate.length >= 4 && !PASSIVE_ED_EXCLUSIONS.has(candidate)) ||
      IRREGULAR_PARTICIPLES.has(candidate);
    if (!isPastParticiple) continue;
    matches.push({
      start: sentence.start + m.index,
      end: sentence.start + m.index + m[0].length,
      text: m[0],
      sentenceIndex,
    });
  }
  return matches;
}

const WORD_REGEX = /[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid];
  return (sorted[mid - 1] + sorted[mid]) / 2;
}

export function getEaseBand(score: number): EaseBandId {
  if (score >= 90) return 'veryEasy';
  if (score >= 80) return 'easy';
  if (score >= 70) return 'fairlyEasy';
  if (score >= 60) return 'standard';
  if (score >= 50) return 'fairlyDifficult';
  if (score >= 30) return 'difficult';
  return 'veryDifficult';
}

export function getAudienceForGrade(grade: number): AudienceId {
  if (grade < 6) return 'elementary';
  if (grade < 9) return 'general';
  if (grade < 13) return 'highSchool';
  if (grade < 16) return 'college';
  return 'academic';
}

/**
 * Runs complete offline readability analysis:
 * 6 formulas, syllable stats, sentence difficulty, adverbs, swaps, and passive voice.
 */
export function analyzeReadability(text: string): ReadabilityResult<ReadabilityAnalysis> {
  if (text.length > MAX_TEXT_LENGTH) {
    return { ok: false, error: 'INPUT_TOO_LONG' };
  }

  const trimmed = text.trim();
  const characterCount = text.length;
  const characterCountNoSpaces = text.replace(/\s+/g, '').length;

  if (!trimmed) {
    return {
      ok: true,
      data: {
        isEmpty: true,
        text,
        characterCount,
        characterCountNoSpaces,
        letterCount: 0,
        alnumCount: 0,
        wordCount: 0,
        sentenceCount: 0,
        paragraphCount: 0,
        syllableCount: 0,
        polysyllableCount: 0,
        fogComplexCount: 0,
        avgWordsPerSentence: 0,
        avgSyllablesPerWord: 0,
        avgLettersPer100Words: 0,
        avgSentencesPer100Words: 0,
        avgCharsPerWord: 0,
        readingTimeSeconds: 0,
        speakingTimeSeconds: 0,
        hardSentenceCount: 0,
        veryHardSentenceCount: 0,
        adverbCount: 0,
        fillerCount: 0,
        passiveCount: 0,
        scores: null,
        sentences: [],
        words: [],
        swaps: [],
        passives: [],
        groupedSwaps: [],
        groupedAdverbs: [],
        groupedComplexWords: [],
      },
    };
  }

  const paragraphCount = trimmed.split(/\n\s*\n+/).filter((p) => p.trim().length > 0).length;
  const rawSentences = splitSentences(text);

  const sentences: SentenceAnalysis[] = [];
  const allWords: WordToken[] = [];
  const allSwaps: SwapMatch[] = [];
  const allPassives: PassiveMatch[] = [];

  let totalSyllables = 0;
  let totalPolysyllables = 0;
  let totalFogComplex = 0;
  let totalLetters = 0;
  let totalAlnum = 0;
  let totalAdverbs = 0;
  let hardCount = 0;
  let veryHardCount = 0;

  rawSentences.forEach((sentSpan, sIdx) => {
    const words: WordToken[] = [];
    let sSyllables = 0;
    let sPolysyllables = 0;
    let sFogComplex = 0;
    let sAdverbs = 0;

    WORD_REGEX.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = WORD_REGEX.exec(sentSpan.text)) !== null) {
      const tokenText = m[0];
      const letters = (tokenText.match(/[A-Za-z]/g) ?? []).length;
      const alnum = (tokenText.match(/[A-Za-z0-9]/g) ?? []).length;
      if (alnum === 0) continue;

      const normalized = tokenText.toLowerCase().replace(/[^a-z'-]/g, '');
      const hasAlpha = letters > 0;
      const syllables = hasAlpha
        ? tokenText
            .split(/[-–—]/)
            .reduce((sum, part) => sum + (/[A-Za-z]/.test(part) ? countSyllables(part) : 0), 0)
        : 0;
      const effectiveSyllables = hasAlpha ? Math.max(1, syllables) : 1;
      const isComplex = hasAlpha && effectiveSyllables >= 3;
      const isFogComplex = hasAlpha && isFogComplexWord(tokenText, effectiveSyllables);
      const isAdverb = hasAlpha && isAdverbWord(normalized);

      const wordToken: WordToken = {
        start: sentSpan.start + m.index,
        end: sentSpan.start + m.index + tokenText.length,
        text: tokenText,
        normalized,
        syllables: effectiveSyllables,
        letters,
        alnum,
        isComplex,
        isFogComplex,
        isAdverb,
        sentenceIndex: sIdx,
      };

      words.push(wordToken);
      allWords.push(wordToken);
      totalLetters += letters;
      totalAlnum += alnum;
      sSyllables += effectiveSyllables;
      if (isComplex) sPolysyllables += 1;
      if (isFogComplex) sFogComplex += 1;
      if (isAdverb) sAdverbs += 1;
    }

    if (words.length === 0) return;

    const swaps = findSwapsInSentence(sentSpan, sentences.length);
    const passives = findPassivesInSentence(sentSpan, sentences.length);

    let difficulty: SentenceDifficulty = 'normal';
    if (words.length >= VERY_HARD_SENTENCE_MIN) {
      difficulty = 'veryHard';
      veryHardCount += 1;
    } else if (words.length >= HARD_SENTENCE_MIN) {
      difficulty = 'hard';
      hardCount += 1;
    }

    sentences.push({
      ...sentSpan,
      index: sentences.length,
      wordCount: words.length,
      syllableCount: sSyllables,
      polysyllableCount: sPolysyllables,
      fogComplexCount: sFogComplex,
      adverbCount: sAdverbs,
      fillerCount: swaps.length,
      passiveCount: passives.length,
      difficulty,
      words,
      swaps,
      passives,
    });

    totalSyllables += sSyllables;
    totalPolysyllables += sPolysyllables;
    totalFogComplex += sFogComplex;
    totalAdverbs += sAdverbs;
    allSwaps.push(...swaps);
    allPassives.push(...passives);
  });

  const wordCount = allWords.length;
  const sentenceCount = sentences.length;

  if (wordCount === 0 || sentenceCount === 0) {
    return {
      ok: true,
      data: {
        isEmpty: true,
        text,
        characterCount,
        characterCountNoSpaces,
        letterCount: 0,
        alnumCount: 0,
        wordCount: 0,
        sentenceCount: 0,
        paragraphCount: 0,
        syllableCount: 0,
        polysyllableCount: 0,
        fogComplexCount: 0,
        avgWordsPerSentence: 0,
        avgSyllablesPerWord: 0,
        avgLettersPer100Words: 0,
        avgSentencesPer100Words: 0,
        avgCharsPerWord: 0,
        readingTimeSeconds: 0,
        speakingTimeSeconds: 0,
        hardSentenceCount: 0,
        veryHardSentenceCount: 0,
        adverbCount: 0,
        fillerCount: 0,
        passiveCount: 0,
        scores: null,
        sentences: [],
        words: [],
        swaps: [],
        passives: [],
        groupedSwaps: [],
        groupedAdverbs: [],
        groupedComplexWords: [],
      },
    };
  }

  const avgWordsPerSentence = wordCount / sentenceCount;
  const avgSyllablesPerWord = totalSyllables / wordCount;
  const avgLettersPer100Words = (totalLetters / wordCount) * 100;
  const avgSentencesPer100Words = (sentenceCount / wordCount) * 100;
  const avgCharsPerWord = totalAlnum / wordCount;

  // 1. Flesch Reading Ease
  const fleschEaseRaw =
    206.835 - 1.015 * avgWordsPerSentence - 84.6 * avgSyllablesPerWord;
  const fleschEase = round1(clamp(fleschEaseRaw, 0, 100));

  // 2. Flesch-Kincaid Grade Level
  const fkglRaw = 0.39 * avgWordsPerSentence + 11.8 * avgSyllablesPerWord - 15.59;
  const fleschKincaidGrade = round1(Math.max(0, fkglRaw));

  // 3. Gunning Fog Index
  const fogRaw = 0.4 * (avgWordsPerSentence + 100 * (totalFogComplex / wordCount));
  const gunningFog = round1(Math.max(0, fogRaw));

  // 4. SMOG Index
  const smogRaw = 1.043 * Math.sqrt(totalPolysyllables * (30 / sentenceCount)) + 3.1291;
  const smog = round1(Math.max(0, smogRaw));

  // 5. Coleman-Liau Index
  const cliRaw = 0.0588 * avgLettersPer100Words - 0.296 * avgSentencesPer100Words - 15.8;
  const colemanLiau = round1(Math.max(0, cliRaw));

  // 6. Automated Readability Index (ARI)
  const ariRaw = 4.71 * avgCharsPerWord + 0.5 * avgWordsPerSentence - 21.43;
  const ari = round1(Math.max(0, ariRaw));

  const consensusGrade = round1(
    median([fleschKincaidGrade, gunningFog, smog, colemanLiau, ari]),
  );

  // Group swaps, adverbs, and complex words for editorial tables
  const swapMap = new Map<string, GroupedSwap>();
  for (const sw of allSwaps) {
    const existing = swapMap.get(sw.phrase);
    if (existing) {
      existing.count += 1;
    } else {
      swapMap.set(sw.phrase, {
        phrase: sw.phrase,
        replacement: sw.replacement,
        category: sw.category,
        count: 1,
      });
    }
  }
  const groupedSwaps = [...swapMap.values()].sort(
    (a, b) => b.count - a.count || a.phrase.localeCompare(b.phrase),
  );

  const adverbMap = new Map<string, GroupedWord>();
  const complexMap = new Map<string, GroupedWord>();
  for (const w of allWords) {
    if (w.isAdverb) {
      const existing = adverbMap.get(w.normalized);
      if (existing) existing.count += 1;
      else adverbMap.set(w.normalized, { word: w.normalized, syllables: w.syllables, count: 1 });
    }
    if (w.isComplex) {
      const existing = complexMap.get(w.normalized);
      if (existing) existing.count += 1;
      else complexMap.set(w.normalized, { word: w.normalized, syllables: w.syllables, count: 1 });
    }
  }
  const groupedAdverbs = [...adverbMap.values()].sort(
    (a, b) => b.count - a.count || a.word.localeCompare(b.word),
  );
  const groupedComplexWords = [...complexMap.values()].sort(
    (a, b) => b.syllables - a.syllables || b.count - a.count || a.word.localeCompare(b.word),
  );

  return {
    ok: true,
    data: {
      isEmpty: false,
      text,
      characterCount,
      characterCountNoSpaces,
      letterCount: totalLetters,
      alnumCount: totalAlnum,
      wordCount,
      sentenceCount,
      paragraphCount,
      syllableCount: totalSyllables,
      polysyllableCount: totalPolysyllables,
      fogComplexCount: totalFogComplex,
      avgWordsPerSentence,
      avgSyllablesPerWord,
      avgLettersPer100Words,
      avgSentencesPer100Words,
      avgCharsPerWord,
      readingTimeSeconds: Math.max(1, Math.round((wordCount / READING_WPM) * 60)),
      speakingTimeSeconds: Math.max(1, Math.round((wordCount / SPEAKING_WPM) * 60)),
      hardSentenceCount: hardCount,
      veryHardSentenceCount: veryHardCount,
      adverbCount: totalAdverbs,
      fillerCount: allSwaps.length,
      passiveCount: allPassives.length,
      scores: {
        fleschEase,
        fleschEaseRaw: round1(fleschEaseRaw),
        fleschEaseBand: getEaseBand(fleschEase),
        fleschKincaidGrade,
        gunningFog,
        smog,
        smogLowSample: sentenceCount < 30,
        colemanLiau,
        ari,
        consensusGrade,
        audience: getAudienceForGrade(consensusGrade),
      },
      sentences,
      words: allWords,
      swaps: allSwaps,
      passives: allPassives,
      groupedSwaps,
      groupedAdverbs,
      groupedComplexWords,
    },
  };
}

/**
 * Produces non-overlapping inline segments inside a sentence for safe React JSX highlighting.
 * Priority when annotations overlap: passive > filler/swap > adverb > complex word.
 */
export function buildSentenceSegments(
  sentence: SentenceAnalysis,
  flags: HighlightFlags,
): HighlightSegment[] {
  type Annotation = {
    start: number;
    end: number;
    kind: HighlightKind;
    priority: number;
    replacement?: string;
    syllables?: number;
  };

  const annotations: Annotation[] = [];

  if (flags.passive) {
    for (const p of sentence.passives) {
      annotations.push({ start: p.start, end: p.end, kind: 'passive', priority: 4 });
    }
  }
  if (flags.filler) {
    for (const sw of sentence.swaps) {
      annotations.push({
        start: sw.start,
        end: sw.end,
        kind: 'filler',
        priority: 3,
        replacement: sw.replacement,
      });
    }
  }
  if (flags.adverb) {
    for (const w of sentence.words) {
      if (w.isAdverb) {
        annotations.push({
          start: w.start,
          end: w.end,
          kind: 'adverb',
          priority: 2,
          syllables: w.syllables,
        });
      }
    }
  }
  if (flags.complex) {
    for (const w of sentence.words) {
      if (w.isComplex) {
        annotations.push({
          start: w.start,
          end: w.end,
          kind: 'complex',
          priority: 1,
          syllables: w.syllables,
        });
      }
    }
  }

  // Sort by highest priority first, then earliest start, then longest span
  annotations.sort(
    (a, b) =>
      b.priority - a.priority || a.start - b.start || (b.end - b.start) - (a.end - a.start),
  );

  const chosen: Annotation[] = [];
  for (const ann of annotations) {
    const overlaps = chosen.some((c) => ann.start < c.end && ann.end > c.start);
    if (!overlaps) chosen.push(ann);
  }
  chosen.sort((a, b) => a.start - b.start);

  const segments: HighlightSegment[] = [];
  let cursor = sentence.start;

  for (const ann of chosen) {
    if (ann.start > cursor) {
      segments.push({
        start: cursor,
        end: ann.start,
        text: sentence.text.slice(cursor - sentence.start, ann.start - sentence.start),
        kind: null,
      });
    }
    segments.push({
      start: ann.start,
      end: ann.end,
      text: sentence.text.slice(ann.start - sentence.start, ann.end - sentence.start),
      kind: ann.kind,
      replacement: ann.replacement,
      syllables: ann.syllables,
    });
    cursor = ann.end;
  }

  if (cursor < sentence.end) {
    segments.push({
      start: cursor,
      end: sentence.end,
      text: sentence.text.slice(cursor - sentence.start, sentence.end - sentence.start),
      kind: null,
    });
  }

  return segments;
}

export function formatReadingDuration(
  seconds: number,
  minutesUnit: string,
  secondsUnit: string,
): string {
  if (seconds < 60) {
    return `${seconds} ${secondsUnit}`;
  }
  const mins = Math.floor(seconds / 60);
  const rem = seconds % 60;
  if (rem === 0) {
    return `${mins} ${minutesUnit}`;
  }
  return `${mins} ${minutesUnit} ${rem} ${secondsUnit}`;
}

export function formatAuditReport(
  analysis: ReadabilityAnalysis,
  labels: ReportLabels,
): string {
  if (analysis.isEmpty || !analysis.scores) return '';
  const s = analysis.scores;
  const lines = [
    labels.title,
    '='.repeat(labels.title.length),
    `${labels.consensusGrade}: ${s.consensusGrade.toFixed(1)}`,
    `${labels.audience}: ${labels.audienceLabel}`,
    `${labels.fleschEase}: ${s.fleschEase.toFixed(1)} / 100 (${labels.easeBandLabel})`,
    `${labels.fkgl}: ${s.fleschKincaidGrade.toFixed(1)}`,
    `${labels.gunningFog}: ${s.gunningFog.toFixed(1)}`,
    `${labels.smog}: ${s.smog.toFixed(1)}`,
    `${labels.colemanLiau}: ${s.colemanLiau.toFixed(1)}`,
    `${labels.ari}: ${s.ari.toFixed(1)}`,
    '',
    `${labels.words}: ${analysis.wordCount}`,
    `${labels.sentences}: ${analysis.sentenceCount}`,
    `${labels.syllables}: ${analysis.syllableCount}`,
    `${labels.polysyllables}: ${analysis.polysyllableCount}`,
    `${labels.avgWordsPerSentence}: ${analysis.avgWordsPerSentence.toFixed(1)}`,
    `${labels.avgSyllablesPerWord}: ${analysis.avgSyllablesPerWord.toFixed(2)}`,
    `${labels.readingTime}: ${formatReadingDuration(analysis.readingTimeSeconds, labels.minutesUnit, labels.secondsUnit)}`,
    '',
    `${labels.hardSentences}: ${analysis.hardSentenceCount}`,
    `${labels.veryHardSentences}: ${analysis.veryHardSentenceCount}`,
    `${labels.passiveVoice}: ${analysis.passiveCount}`,
    `${labels.adverbs}: ${analysis.adverbCount}`,
    `${labels.fillerWords}: ${analysis.fillerCount}`,
  ];

  if (analysis.groupedSwaps.length > 0) {
    lines.push('', `${labels.topSwaps}:`);
    for (const item of analysis.groupedSwaps.slice(0, 12)) {
      lines.push(`- "${item.phrase}" -> ${item.replacement} (x${item.count})`);
    }
  }

  return lines.join('\n');
}

function csvEscape(value: string | number): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

export function formatAnalysisCsv(analysis: ReadabilityAnalysis): string {
  if (analysis.isEmpty) return '';
  const header = [
    'sentence',
    'words',
    'syllables',
    'polysyllables',
    'difficulty',
    'passive_count',
    'adverb_count',
    'filler_count',
    'text',
  ];
  const rows = analysis.sentences.map((s) =>
    [
      s.index + 1,
      s.wordCount,
      s.syllableCount,
      s.polysyllableCount,
      s.difficulty,
      s.passiveCount,
      s.adverbCount,
      s.fillerCount,
      s.text.replace(/\s+/g, ' ').trim(),
    ]
      .map(csvEscape)
      .join(','),
  );
  return [header.join(','), ...rows].join('\n');
}
