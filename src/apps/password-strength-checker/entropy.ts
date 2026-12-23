export const MAX_PASSWORD_LENGTH = 256;

export type StrengthTier = 'very-weak' | 'weak' | 'fair' | 'strong' | 'very-strong';

export type PenaltyCode =
  | 'common-password'
  | 'common-base-word'
  | 'repeated-chars'
  | 'repeated-pattern'
  | 'sequence'
  | 'year'
  | 'leet-substitution'
  | 'short-length';

export type PatternPenalty = {
  code: PenaltyCode;
  bitsLost: number;
  detail?: string;
};

export type ScenarioId =
  | 'online-throttled'
  | 'online-unthrottled'
  | 'offline-slow'
  | 'offline-fast';

export type CrackTimeScenario = {
  id: ScenarioId;
  guessesPerSecond: number;
  seconds: number;
  isInfinite: boolean;
};

export type PasswordChecklist = {
  minLength12: boolean;
  hasLower: boolean;
  hasUpper: boolean;
  hasDigit: boolean;
  hasSymbol: boolean;
  noCommonPattern: boolean;
};

export type CharacterPoolBreakdown = {
  hasLower: boolean;
  hasUpper: boolean;
  hasDigit: boolean;
  hasSymbol: boolean;
  hasUnicode: boolean;
  poolSize: number;
};

export type PasswordAnalysis = {
  empty: boolean;
  length: number;
  poolSize: number;
  pool: CharacterPoolBreakdown;
  rawEntropyBits: number;
  effectiveEntropyBits: number;
  tier: StrengthTier;
  scorePercent: number;
  checklist: PasswordChecklist;
  penalties: PatternPenalty[];
  scenarios: CrackTimeScenario[];
  dicewareEquivalentWords: number;
};

export type DurationUnit =
  | 'instant'
  | 'seconds'
  | 'minutes'
  | 'hours'
  | 'days'
  | 'years'
  | 'centuries'
  | 'millionYears'
  | 'billionYears'
  | 'trillionYears'
  | 'beyondTrillion';

export type DurationParts = {
  unit: DurationUnit;
  value: number;
};

export type DurationLabels = {
  instant: string;
  seconds: string;
  minutes: string;
  hours: string;
  days: string;
  years: string;
  centuries: string;
  millionYears: string;
  billionYears: string;
  trillionYears: string;
  beyondTrillion: string;
};

export const DEFAULT_DURATION_LABELS: DurationLabels = {
  instant: '< 1 second',
  seconds: '{n} seconds',
  minutes: '{n} minutes',
  hours: '{n} hours',
  days: '{n} days',
  years: '{n} years',
  centuries: '{n} centuries',
  millionYears: '{n} million years',
  billionYears: '{n} billion years',
  trillionYears: '{n} trillion years',
  beyondTrillion: '> 1 trillion years',
};

export const ATTACK_SCENARIOS: ReadonlyArray<{ id: ScenarioId; guessesPerSecond: number }> = [
  { id: 'online-throttled', guessesPerSecond: 10 },
  { id: 'online-unthrottled', guessesPerSecond: 1_000 },
  { id: 'offline-slow', guessesPerSecond: 10_000 },
  { id: 'offline-fast', guessesPerSecond: 100_000_000_000 },
];

const SECONDS_PER_MINUTE = 60;
const SECONDS_PER_HOUR = 3_600;
const SECONDS_PER_DAY = 86_400;
const SECONDS_PER_YEAR = 31_557_600; // 365.25 days

const ASCII_SYMBOL_RE = /[\x20-\x2F\x3A-\x40\x5B-\x60\x7B-\x7E]/;
const UNICODE_NON_ASCII_RE = /[^\x00-\x7F]/;
const YEAR_RE = /(?:199\d|20[0-2]\d|2030)/;
const LEET_SYMBOL_RE = /[@430$!1785]/;

// Compact set of widely known weak/breached passwords (normalized lowercase).
const COMMON_PASSWORDS: ReadonlySet<string> = new Set([
  'password',
  'passw0rd',
  'password1',
  'password123',
  'password1234',
  'pass',
  'pass123',
  '123456',
  '123456789',
  '12345678',
  '12345',
  '1234567',
  '1234567890',
  '1234',
  '123',
  '123123',
  '123321',
  '654321',
  '111111',
  '000000',
  '222222',
  '333333',
  '444444',
  '555555',
  '666666',
  '7777777',
  '88888888',
  '999999',
  '112233',
  '121212',
  'qwerty',
  'qwerty1',
  'qwerty123',
  'qwertyuiop',
  'asdfgh',
  'asdfghjkl',
  'zxcvbn',
  'zxcvbnm',
  'qazwsx',
  'qweasd',
  'zaq12wsx',
  'abc123',
  'abcdef',
  'letmein',
  'welcome',
  'welcome1',
  'admin',
  'admin123',
  'administrator',
  'root',
  'guest',
  'test',
  'user',
  'login',
  'changeme',
  'default',
  'secret',
  'iloveyou',
  'monkey',
  'dragon',
  'master',
  'shadow',
  'sunshine',
  'princess',
  'football',
  'baseball',
  'basketball',
  'soccer',
  'hockey',
  'superman',
  'batman',
  'starwars',
  'pokemon',
  'matrix',
  'freedom',
  'trustno1',
  'lovely',
  'flower',
  'cookie',
  'coffee',
  'pepper',
  'ginger',
  'summer',
  'winter',
  'spring',
  'autumn',
  'access',
  'service',
  'system',
  'server',
  'client',
  'office',
  'company',
  'temp123',
  'hello',
  'hello123',
  'michael',
  'daniel',
  'jessica',
  'ashley',
  'matthew',
  'andrew',
  'thomas',
  'charlie',
  'jordan',
  'hunter',
  'buster',
  'snoopy',
  'tigger',
  'purple',
  'orange',
  'yellow',
  'golden',
  'silver',
  'diamond',
  'computer',
  'internet',
  'security',
  'network',
  'database',
  'support',
  'manager',
  'finance',
  'project',
  'holiday',
  'weekend',
  'morning',
  'evening',
  'birthday',
  'forever',
  'whatever',
  'nothing',
  'something',
  'anything',
  'unknown',
  'none',
]);

const KEYBOARD_WALKS: ReadonlyArray<string> = [
  'qwertyuiop',
  'asdfghjkl',
  'zxcvbnm',
  '1qaz2wsx',
  'qazwsxed',
  'qweasdzxc',
  'poiuytrewq',
  'lkjhgfdsa',
  'mnbvcxz',
  '1234567890',
];

export function normalizeLeet(input: string, oneAs: 'i' | 'l' = 'i'): string {
  const lower = input.toLowerCase();
  let out = '';
  for (const ch of lower) {
    switch (ch) {
      case '@':
      case '4':
        out += 'a';
        break;
      case '8':
        out += 'b';
        break;
      case '(':
        out += 'c';
        break;
      case '3':
        out += 'e';
        break;
      case '6':
      case '9':
        out += 'g';
        break;
      case '!':
      case '|':
        out += oneAs;
        break;
      case '1':
        out += oneAs;
        break;
      case '0':
        out += 'o';
        break;
      case '5':
      case '$':
        out += 's';
        break;
      case '7':
      case '+':
        out += 't';
        break;
      case '2':
        out += 'z';
        break;
      default:
        out += ch;
        break;
    }
  }
  return out;
}

function getLeetVariants(input: string): string[] {
  const lower = input.toLowerCase();
  const leetI = normalizeLeet(input, 'i');
  const leetL = normalizeLeet(input, 'l');
  const strippedLeetI = leetI.replace(/[^a-z0-9]/g, '');
  const strippedLeetL = leetL.replace(/[^a-z0-9]/g, '');
  return Array.from(new Set([lower, leetI, leetL, strippedLeetI, strippedLeetL]));
}

function findCommonMatch(password: string): { kind: 'exact' | 'base' | 'none'; match?: string } {
  const variants = getLeetVariants(password);
  for (const v of variants) {
    if (COMMON_PASSWORDS.has(v)) {
      return { kind: 'exact', match: v };
    }
  }

  // Strip leading/trailing digits and symbols to catch patterns like "password123", "admin2025!", "P@ssw0rd!"
  const rawTrimmed = password.toLowerCase().replace(/^[^a-z]+|[^a-z]+$/g, '');
  const candidates = new Set<string>([rawTrimmed]);
  // Also strip trailing digits/symbols after leet decoding
  const leetTrimmedI = password.toLowerCase().replace(/^[^a-z@48(369!|105$7+2]+|[\d!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?~`\s]+$/g, '');
  candidates.add(normalizeLeet(leetTrimmedI, 'i').replace(/[^a-z]/g, ''));
  candidates.add(normalizeLeet(leetTrimmedI, 'l').replace(/[^a-z]/g, ''));

  for (const c of candidates) {
    if (c.length >= 4 && COMMON_PASSWORDS.has(c)) {
      return { kind: 'base', match: c };
    }
  }

  return { kind: 'none' };
}

function countRepeatedCharRuns(password: string): number {
  // Compare whole characters: two UTF-16 halves of one emoji are never equal to each other.
  const chars = Array.from(password);
  let excess = 0;
  let run = 1;
  for (let i = 1; i < chars.length; i++) {
    if (chars[i] === chars[i - 1]) {
      run++;
    } else {
      if (run >= 3) excess += run - 1;
      run = 1;
    }
  }
  if (run >= 3) excess += run - 1;
  return excess;
}

function findRepeatedSubstring(password: string): string | null {
  // Work on whole characters so a reported chunk never starts or ends inside an emoji.
  const chars = Array.from(password.toLowerCase());
  const maxChunk = Math.floor(chars.length / 2);
  for (let size = 2; size <= Math.min(maxChunk, 12); size++) {
    for (let i = 0; i <= chars.length - size * 2; i++) {
      const chunk = chars.slice(i, i + size);
      // Skip pure single-char runs; handled by repeated-chars
      if (chunk.every((ch) => ch === chunk[0])) continue;
      if (chars.slice(i + size, i + size * 2).join('') === chunk.join('')) {
        return chunk.join('');
      }
    }
  }
  return null;
}

function findStraightSequence(password: string): string | null {
  const lower = password.toLowerCase();
  if (lower.length < 3) return null;

  // Check keyboard walks (forward and reverse, minimum length 4)
  for (const walk of KEYBOARD_WALKS) {
    for (let i = 0; i <= walk.length - 4; i++) {
      const sub = walk.slice(i, i + 4);
      if (lower.includes(sub)) return sub;
    }
  }

  // Check ASCII alphabetical or numeric straight sequences of length >= 4 (or >= 3 if short)
  let best = '';
  let current = lower[0];
  let step = 0;

  for (let i = 1; i < lower.length; i++) {
    const prev = lower.charCodeAt(i - 1);
    const curr = lower.charCodeAt(i);
    const diff = curr - prev;
    const isAlnumPair =
      ((prev >= 97 && prev <= 122 && curr >= 97 && curr <= 122) ||
        (prev >= 48 && prev <= 57 && curr >= 48 && curr <= 57));

    if (isAlnumPair && (diff === 1 || diff === -1) && (step === 0 || diff === step)) {
      step = diff;
      current += lower[i];
    } else {
      if (current.length > best.length) best = current;
      current = lower[i];
      step = 0;
    }
  }
  if (current.length > best.length) best = current;

  const threshold = lower.length <= 6 ? 3 : 4;
  return best.length >= threshold ? best : null;
}

export function getCharacterPool(password: string): CharacterPoolBreakdown {
  let hasLower = false;
  let hasUpper = false;
  let hasDigit = false;
  let hasSymbol = false;
  let hasUnicode = false;

  for (const ch of password) {
    if (ch >= 'a' && ch <= 'z') hasLower = true;
    else if (ch >= 'A' && ch <= 'Z') hasUpper = true;
    else if (ch >= '0' && ch <= '9') hasDigit = true;
    else if (ASCII_SYMBOL_RE.test(ch)) hasSymbol = true;
    else if (UNICODE_NON_ASCII_RE.test(ch)) hasUnicode = true;
  }

  let poolSize = 0;
  if (hasLower) poolSize += 26;
  if (hasUpper) poolSize += 26;
  if (hasDigit) poolSize += 10;
  if (hasSymbol) poolSize += 32; // 26 + 26 + 10 + 32 === 94 printable ASCII
  if (hasUnicode) poolSize += 64; // conservative boost for non-ASCII characters

  return { hasLower, hasUpper, hasDigit, hasSymbol, hasUnicode, poolSize };
}

export function computeTier(effectiveEntropyBits: number, empty = false): StrengthTier {
  if (empty || effectiveEntropyBits < 28) return 'very-weak';
  if (effectiveEntropyBits < 36) return 'weak';
  if (effectiveEntropyBits < 60) return 'fair';
  if (effectiveEntropyBits < 80) return 'strong';
  return 'very-strong';
}

export function estimateCrackSeconds(effectiveEntropyBits: number, guessesPerSecond: number): {
  seconds: number;
  isInfinite: boolean;
} {
  if (effectiveEntropyBits <= 0 || guessesPerSecond <= 0) {
    return { seconds: 0, isInfinite: false };
  }
  // Average search takes half the keyspace: 2^(H - 1) / rate
  const log2Seconds = effectiveEntropyBits - 1 - Math.log2(guessesPerSecond);
  if (log2Seconds <= -50) {
    return { seconds: 0, isInfinite: false };
  }
  if (log2Seconds > 1000) {
    return { seconds: Number.POSITIVE_INFINITY, isInfinite: true };
  }
  return { seconds: Math.pow(2, log2Seconds), isInfinite: false };
}

export function getDurationParts(seconds: number, isInfinite = false): DurationParts {
  if (isInfinite || !Number.isFinite(seconds)) {
    return { unit: 'beyondTrillion', value: 0 };
  }
  if (seconds < 1) {
    return { unit: 'instant', value: 0 };
  }
  if (seconds < SECONDS_PER_MINUTE) {
    return { unit: 'seconds', value: seconds };
  }
  if (seconds < SECONDS_PER_HOUR) {
    return { unit: 'minutes', value: seconds / SECONDS_PER_MINUTE };
  }
  if (seconds < SECONDS_PER_DAY) {
    return { unit: 'hours', value: seconds / SECONDS_PER_HOUR };
  }
  if (seconds < SECONDS_PER_YEAR) {
    return { unit: 'days', value: seconds / SECONDS_PER_DAY };
  }

  const years = seconds / SECONDS_PER_YEAR;
  if (years < 100) {
    return { unit: 'years', value: years };
  }
  if (years < 1_000_000) {
    return { unit: 'centuries', value: years / 100 };
  }
  if (years < 1_000_000_000) {
    return { unit: 'millionYears', value: years / 1_000_000 };
  }
  if (years < 1_000_000_000_000) {
    return { unit: 'billionYears', value: years / 1_000_000_000 };
  }
  if (years < 1_000_000_000_000_000) {
    return { unit: 'trillionYears', value: years / 1_000_000_000_000 };
  }
  return { unit: 'beyondTrillion', value: 0 };
}

export function formatDuration(
  seconds: number,
  labels: DurationLabels = DEFAULT_DURATION_LABELS,
  formatNum: (value: number, maxDigits: number) => string = (v, d) =>
    v >= 100 ? Math.round(v).toLocaleString('en-US') : Number(v.toFixed(d)).toLocaleString('en-US'),
  isInfinite = false,
): string {
  const parts = getDurationParts(seconds, isInfinite);
  if (parts.unit === 'instant') return labels.instant;
  if (parts.unit === 'beyondTrillion') return labels.beyondTrillion;
  const maxDigits = parts.value < 10 ? 1 : 0;
  return labels[parts.unit].replace('{n}', formatNum(parts.value, maxDigits));
}

export function analyzePassword(password: string): PasswordAnalysis {
  if (password.length > MAX_PASSWORD_LENGTH) {
    throw new RangeError('max-length');
  }

  // Count characters, not UTF-16 units: an emoji is one character but two units, so measuring
  // units would double its entropy and skip the short-length penalty.
  const length = Array.from(password).length;
  if (length === 0) {
    return {
      empty: true,
      length: 0,
      poolSize: 0,
      pool: {
        hasLower: false,
        hasUpper: false,
        hasDigit: false,
        hasSymbol: false,
        hasUnicode: false,
        poolSize: 0,
      },
      rawEntropyBits: 0,
      effectiveEntropyBits: 0,
      tier: 'very-weak',
      scorePercent: 0,
      checklist: {
        minLength12: false,
        hasLower: false,
        hasUpper: false,
        hasDigit: false,
        hasSymbol: false,
        noCommonPattern: true,
      },
      penalties: [],
      scenarios: ATTACK_SCENARIOS.map((s) => ({
        id: s.id,
        guessesPerSecond: s.guessesPerSecond,
        seconds: 0,
        isInfinite: false,
      })),
      dicewareEquivalentWords: 0,
    };
  }

  const pool = getCharacterPool(password);
  const rawEntropyBits = pool.poolSize > 0 ? length * Math.log2(pool.poolSize) : 0;
  let effective = rawEntropyBits;
  const penalties: PatternPenalty[] = [];

  // 1. Common breached password check (case-insensitive & leet-normalized)
  const commonMatch = findCommonMatch(password);
  if (commonMatch.kind === 'exact') {
    const cap = Math.min(10, effective);
    const lost = Math.max(0, effective - cap);
    effective = cap;
    penalties.push({ code: 'common-password', bitsLost: lost, detail: commonMatch.match });
  } else if (commonMatch.kind === 'base' && commonMatch.match) {
    // Allow modest extra credit for non-base characters, still strongly capped
    const extraChars = Math.max(0, length - commonMatch.match.length);
    const cap = Math.min(effective, 10 + extraChars * 2.5);
    const lost = Math.max(0, effective - cap);
    effective = cap;
    penalties.push({ code: 'common-base-word', bitsLost: lost, detail: commonMatch.match });
  }

  // 2. Repeated characters (e.g. "aaaa")
  const repeatExcess = countRepeatedCharRuns(password);
  if (repeatExcess > 0) {
    const lost = Math.min(effective, repeatExcess * 4.5);
    effective -= lost;
    penalties.push({ code: 'repeated-chars', bitsLost: lost });
  }

  // 3. Repeated substrings (e.g. "abcabc")
  const repeatedChunk = findRepeatedSubstring(password);
  if (repeatedChunk) {
    const lost = Math.min(effective, Math.max(10, repeatedChunk.length * 3.5));
    effective -= lost;
    penalties.push({ code: 'repeated-pattern', bitsLost: lost, detail: repeatedChunk });
  }

  // 4. Straight sequences & keyboard walks (e.g. "12345", "abcdef", "qwerty")
  const sequence = findStraightSequence(password);
  if (sequence) {
    const lost = Math.min(effective, Math.max(12, sequence.length * 3.2));
    effective -= lost;
    penalties.push({ code: 'sequence', bitsLost: lost, detail: sequence });
  }

  // 5. Year pattern (1990–2030)
  const yearMatch = password.match(YEAR_RE);
  if (yearMatch) {
    const lost = Math.min(effective, 10);
    effective -= lost;
    penalties.push({ code: 'year', bitsLost: lost, detail: yearMatch[0] });
  }

  // 6. Common leet substitution on a word-like structure (when not already flagged as common password)
  const upperCount = (password.match(/[A-Z]/g) ?? []).length;
  const nonLeetSymbols = Array.from(password).filter((ch) => !/^[a-zA-Z0-9@$!]$/.test(ch)).length;
  if (
    commonMatch.kind === 'none' &&
    length <= 16 &&
    LEET_SYMBOL_RE.test(password) &&
    /[a-zA-Z]{3,}/.test(password) &&
    upperCount <= 2 &&
    nonLeetSymbols <= 1 &&
    !/[-_\s]/.test(password)
  ) {
    const decoded = normalizeLeet(password, 'i').replace(/[^a-z]/g, '');
    const letterRatio = decoded.length / length;
    if (letterRatio >= 0.7 && /[034@$!7]/.test(password)) {
      const lost = Math.min(effective, 12);
      effective -= lost;
      penalties.push({ code: 'leet-substitution', bitsLost: lost });
    }
  }

  // 7. Short length penalty (< 8 strong, < 12 mild)
  if (length < 8) {
    const lost = Math.min(effective, 16);
    effective -= lost;
    penalties.push({ code: 'short-length', bitsLost: lost });
  } else if (length < 12) {
    const lost = Math.min(effective, 6);
    effective -= lost;
    penalties.push({ code: 'short-length', bitsLost: lost });
  }

  effective = Math.max(0, Math.min(rawEntropyBits, effective));

  // Cap tier ceiling for exact common passwords regardless of length
  if (commonMatch.kind === 'exact') {
    effective = Math.min(effective, 12);
  }

  const tier = computeTier(effective, false);
  const scorePercent = Math.min(100, Math.max(2, Math.round(effective)));

  const hasPatternPenalty = penalties.some(
    (p) =>
      p.code === 'common-password' ||
      p.code === 'common-base-word' ||
      p.code === 'repeated-chars' ||
      p.code === 'repeated-pattern' ||
      p.code === 'sequence',
  );

  const checklist: PasswordChecklist = {
    minLength12: length >= 12,
    hasLower: pool.hasLower,
    hasUpper: pool.hasUpper,
    hasDigit: pool.hasDigit,
    hasSymbol: pool.hasSymbol || pool.hasUnicode,
    noCommonPattern: !hasPatternPenalty,
  };

  const scenarios: CrackTimeScenario[] = ATTACK_SCENARIOS.map((s) => {
    const { seconds, isInfinite } = estimateCrackSeconds(effective, s.guessesPerSecond);
    return {
      id: s.id,
      guessesPerSecond: s.guessesPerSecond,
      seconds,
      isInfinite,
    };
  });

  // 1 Diceware word (7,776-word list) = log2(7776) ≈ 12.9248 bits
  const dicewareEquivalentWords = effective / Math.log2(7776);

  return {
    empty: false,
    length,
    poolSize: pool.poolSize,
    pool,
    rawEntropyBits,
    effectiveEntropyBits: effective,
    tier,
    scorePercent,
    checklist,
    penalties,
    scenarios,
    dicewareEquivalentWords,
  };
}
