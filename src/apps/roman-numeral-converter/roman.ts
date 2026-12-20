export const STANDARD_MIN = 1;
export const STANDARD_MAX = 3999;
export const VINCULUM_MAX = 3_999_999;
export const OVERLINE_CHAR = '\u0305';

export type RomanMode = 'standard' | 'vinculum';
export type ValidationMode = 'strict' | 'lenient';
export type DateOrder = 'DMY' | 'MDY' | 'YMD';
export type ArithmeticOp = '+' | '-' | '*' | '/';

export type RomanErrorCode =
  | 'empty'
  | 'not-integer'
  | 'zero'
  | 'negative'
  | 'out-of-range-standard'
  | 'out-of-range-vinculum'
  | 'invalid-chars'
  | 'non-canonical'
  | 'invalid-syntax'
  | 'invalid-date'
  | 'division-by-zero'
  | 'arithmetic-out-of-range';

export type NonCanonicalNoteCode =
  | 'clock-four'
  | 'subtractive-shortcut'
  | 'repeated-five'
  | 'excessive-repeat'
  | 'non-standard-order'
  | 'lowercase-input'
  | 'ascii-vinculum';

export type NonCanonicalNote = {
  code: NonCanonicalNoteCode;
  from: string;
  to: string;
};

export type Result<T> =
  | { ok: true; data: T }
  | { ok: false; error: RomanErrorCode; detail?: string };

export type BreakdownStep = {
  symbol: string;
  symbolAscii: string;
  value: number;
  runningTotal: number;
  kind: 'additive' | 'subtractive';
  vinculum: boolean;
};

export type RomanConversion = {
  arabic: number;
  roman: string;
  romanAscii: string;
  hasVinculum: boolean;
  steps: BreakdownStep[];
  notation: RomanMode;
};

export type RomanParseResult = {
  arabic: number;
  inputNormalized: string;
  canonical: string;
  canonicalAscii: string;
  isCanonical: boolean;
  hasVinculum: boolean;
  steps: BreakdownStep[];
  rawSteps: BreakdownStep[];
  notes: NonCanonicalNote[];
};

export type RomanDateResult = {
  year: number;
  month: number;
  day: number;
  formatted: string;
  formattedAscii: string;
  hasVinculum: boolean;
  parts: {
    day: string;
    month: string;
    year: string;
  };
  partsAscii: {
    day: string;
    month: string;
    year: string;
  };
  order: DateOrder;
  separator: string;
};

export type RomanArithmeticResult = {
  op: ArithmeticOp;
  leftArabic: number;
  leftRoman: string;
  rightArabic: number;
  rightRoman: string;
  resultArabic: number;
  resultRoman: string;
  resultAscii: string;
  remainderArabic: number;
  remainderRoman: string | null;
  expressionRoman: string;
  expressionArabic: string;
  isZeroQuotient: boolean;
};

export type ReferenceSymbol = {
  symbol: string;
  value: number;
  kind: 'base' | 'subtractive';
};

export const REFERENCE_SYMBOLS: readonly ReferenceSymbol[] = [
  { symbol: 'I', value: 1, kind: 'base' },
  { symbol: 'IV', value: 4, kind: 'subtractive' },
  { symbol: 'V', value: 5, kind: 'base' },
  { symbol: 'IX', value: 9, kind: 'subtractive' },
  { symbol: 'X', value: 10, kind: 'base' },
  { symbol: 'XL', value: 40, kind: 'subtractive' },
  { symbol: 'L', value: 50, kind: 'base' },
  { symbol: 'XC', value: 90, kind: 'subtractive' },
  { symbol: 'C', value: 100, kind: 'base' },
  { symbol: 'CD', value: 400, kind: 'subtractive' },
  { symbol: 'D', value: 500, kind: 'base' },
  { symbol: 'CM', value: 900, kind: 'subtractive' },
  { symbol: 'M', value: 1000, kind: 'base' },
];

export const DATE_SEPARATORS: readonly string[] = [' · ', '.', '-', '/', ' '];

const DESCENDING_TABLE: readonly { symbol: string; value: number; kind: 'additive' | 'subtractive' }[] = [
  { symbol: 'M', value: 1000, kind: 'additive' },
  { symbol: 'CM', value: 900, kind: 'subtractive' },
  { symbol: 'D', value: 500, kind: 'additive' },
  { symbol: 'CD', value: 400, kind: 'subtractive' },
  { symbol: 'C', value: 100, kind: 'additive' },
  { symbol: 'XC', value: 90, kind: 'subtractive' },
  { symbol: 'L', value: 50, kind: 'additive' },
  { symbol: 'XL', value: 40, kind: 'subtractive' },
  { symbol: 'X', value: 10, kind: 'additive' },
  { symbol: 'IX', value: 9, kind: 'subtractive' },
  { symbol: 'V', value: 5, kind: 'additive' },
  { symbol: 'IV', value: 4, kind: 'subtractive' },
  { symbol: 'I', value: 1, kind: 'additive' },
];

const LETTER_VALUE: Readonly<Record<string, number>> = {
  I: 1,
  V: 5,
  X: 10,
  L: 50,
  C: 100,
  D: 500,
  M: 1000,
};

const CANONICAL_STANDARD_RE = /^M{0,3}(CM|CD|D?C{0,3})(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$/;

const ARABIC_INPUT_RE = /^[+-]?\d+(?:\.\d+)?$/;

function applyOverline(segment: string): string {
  return segment
    .split('')
    .map((ch) => ch + OVERLINE_CHAR)
    .join('');
}

function encodeStandard(value: number, vinculum: boolean, startingTotal: number): {
  roman: string;
  romanAscii: string;
  steps: BreakdownStep[];
} {
  let remaining = value;
  let running = startingTotal;
  let raw = '';
  const steps: BreakdownStep[] = [];

  for (const entry of DESCENDING_TABLE) {
    while (remaining >= entry.value) {
      remaining -= entry.value;
      const stepValue = vinculum ? entry.value * 1000 : entry.value;
      running += stepValue;
      raw += entry.symbol;
      steps.push({
        symbol: vinculum ? applyOverline(entry.symbol) : entry.symbol,
        symbolAscii: vinculum ? `(${entry.symbol})` : entry.symbol,
        value: stepValue,
        runningTotal: running,
        kind: entry.kind,
        vinculum,
      });
    }
  }

  return {
    roman: vinculum ? applyOverline(raw) : raw,
    romanAscii: vinculum ? `(${raw})` : raw,
    steps,
  };
}

export function maxForMode(mode: RomanMode): number {
  return mode === 'vinculum' ? VINCULUM_MAX : STANDARD_MAX;
}

export function arabicToRoman(value: number, mode: RomanMode = 'standard'): Result<RomanConversion> {
  if (!Number.isFinite(value) || !Number.isInteger(value)) {
    return { ok: false, error: 'not-integer' };
  }
  if (value === 0) {
    return { ok: false, error: 'zero' };
  }
  if (value < 0) {
    return { ok: false, error: 'negative' };
  }
  if (value > VINCULUM_MAX) {
    return { ok: false, error: 'out-of-range-vinculum' };
  }
  if (mode === 'standard' && value > STANDARD_MAX) {
    return { ok: false, error: 'out-of-range-standard' };
  }

  if (value <= STANDARD_MAX) {
    const encoded = encodeStandard(value, false, 0);
    return {
      ok: true,
      data: {
        arabic: value,
        roman: encoded.roman,
        romanAscii: encoded.romanAscii,
        hasVinculum: false,
        steps: encoded.steps,
        notation: 'standard',
      },
    };
  }

  const thousands = Math.floor(value / 1000);
  const remainder = value % 1000;
  const high = encodeStandard(thousands, true, 0);
  const low = remainder > 0 ? encodeStandard(remainder, false, thousands * 1000) : { roman: '', romanAscii: '', steps: [] };

  return {
    ok: true,
    data: {
      arabic: value,
      roman: high.roman + low.roman,
      romanAscii: high.romanAscii + low.romanAscii,
      hasVinculum: true,
      steps: [...high.steps, ...low.steps],
      notation: 'vinculum',
    },
  };
}

export function parseArabicInput(raw: string, mode: RomanMode = 'standard'): Result<RomanConversion> {
  const cleaned = raw.trim().replaceAll(',', '').replaceAll('_', '').replaceAll(' ', '');
  if (!cleaned) {
    return { ok: false, error: 'empty' };
  }
  if (!ARABIC_INPUT_RE.test(cleaned)) {
    return { ok: false, error: 'not-integer' };
  }
  if (cleaned.includes('.')) {
    return { ok: false, error: 'not-integer' };
  }
  const value = Number(cleaned);
  if (!Number.isSafeInteger(value)) {
    return { ok: false, error: 'out-of-range-vinculum' };
  }
  return arabicToRoman(value, mode);
}

type RawToken = {
  letter: string;
  vinculum: boolean;
};

function tokenizeRoman(input: string): Result<{
  tokens: RawToken[];
  hadLowercase: boolean;
  hadAsciiVinculum: boolean;
  normalized: string;
}> {
  const trimmed = input.trim().replaceAll(/\s+/g, '');
  if (!trimmed) {
    return { ok: false, error: 'empty' };
  }

  const tokens: RawToken[] = [];
  let inParens = false;
  let hadLowercase = false;
  let hadAsciiVinculum = false;
  const invalidChars: string[] = [];

  for (let i = 0; i < trimmed.length; i += 1) {
    const ch = trimmed[i];
    if (ch === '(') {
      if (inParens) {
        return { ok: false, error: 'invalid-syntax' };
      }
      inParens = true;
      hadAsciiVinculum = true;
      continue;
    }
    if (ch === ')') {
      if (!inParens) {
        return { ok: false, error: 'invalid-syntax' };
      }
      inParens = false;
      continue;
    }

    const upper = ch.toUpperCase();
    if (!(upper in LETTER_VALUE)) {
      if (ch === '\u0305' || ch === '\u0304') {
        return { ok: false, error: 'invalid-syntax' };
      }
      invalidChars.push(ch);
      continue;
    }

    if (ch !== upper) {
      hadLowercase = true;
    }

    let isVinculum = inParens;
    while (i + 1 < trimmed.length && (trimmed[i + 1] === '\u0305' || trimmed[i + 1] === '\u0304')) {
      isVinculum = true;
      i += 1;
    }

    tokens.push({ letter: upper, vinculum: isVinculum });
  }

  if (inParens) {
    return { ok: false, error: 'invalid-syntax' };
  }
  if (invalidChars.length > 0) {
    return { ok: false, error: 'invalid-chars', detail: Array.from(new Set(invalidChars)).join('') };
  }
  if (tokens.length === 0) {
    return { ok: false, error: 'invalid-syntax' };
  }

  // Group contiguous ASCII vinculum runs for normalized display
  let normalized = '';
  for (let i = 0; i < tokens.length; i += 1) {
    const t = tokens[i];
    normalized += t.vinculum ? t.letter + OVERLINE_CHAR : t.letter;
  }

  return {
    ok: true,
    data: {
      tokens,
      hadLowercase,
      hadAsciiVinculum,
      normalized,
    },
  };
}

function tokenValue(t: RawToken): number {
  return t.vinculum ? LETTER_VALUE[t.letter] * 1000 : LETTER_VALUE[t.letter];
}

function evaluateSegment(tokens: RawToken[]): { total: number; steps: BreakdownStep[] } {
  let total = 0;
  const steps: BreakdownStep[] = [];
  let i = 0;

  while (i < tokens.length) {
    const curr = tokens[i];
    const currVal = tokenValue(curr);
    const next = i + 1 < tokens.length ? tokens[i + 1] : undefined;
    const nextVal = next ? tokenValue(next) : 0;

    if (next && currVal < nextVal) {
      const diff = nextVal - currVal;
      total += diff;
      const symbol =
        (curr.vinculum ? curr.letter + OVERLINE_CHAR : curr.letter) +
        (next.vinculum ? next.letter + OVERLINE_CHAR : next.letter);
      const symbolAscii =
        (curr.vinculum ? `(${curr.letter})` : curr.letter) +
        (next.vinculum ? `(${next.letter})` : next.letter);
      steps.push({
        symbol,
        symbolAscii,
        value: diff,
        runningTotal: total,
        kind: 'subtractive',
        vinculum: curr.vinculum || next.vinculum,
      });
      i += 2;
    } else {
      total += currVal;
      steps.push({
        symbol: curr.vinculum ? curr.letter + OVERLINE_CHAR : curr.letter,
        symbolAscii: curr.vinculum ? `(${curr.letter})` : curr.letter,
        value: currVal,
        runningTotal: total,
        kind: 'additive',
        vinculum: curr.vinculum,
      });
      i += 1;
    }
  }

  return { total, steps };
}

function isValidSubtractivePair(a: string, b: string): boolean {
  return (
    (a === 'I' && (b === 'V' || b === 'X')) ||
    (a === 'X' && (b === 'L' || b === 'C')) ||
    (a === 'C' && (b === 'D' || b === 'M'))
  );
}

function analyzeNonCanonical(
  tokens: RawToken[],
  canonical: string,
  normalized: string,
  hadLowercase: boolean,
  hadAsciiVinculum: boolean,
): NonCanonicalNote[] {
  const notes: NonCanonicalNote[] = [];

  if (hadLowercase) {
    notes.push({ code: 'lowercase-input', from: normalized, to: canonical });
  }
  if (hadAsciiVinculum) {
    notes.push({ code: 'ascii-vinculum', from: normalized, to: canonical });
  }

  if (normalized === canonical) {
    return notes;
  }

  // Detect specific non-canonical patterns per contiguous vinculum/standard run
  let runStart = 0;
  while (runStart < tokens.length) {
    const isVinc = tokens[runStart].vinculum;
    let runEnd = runStart;
    while (runEnd < tokens.length && tokens[runEnd].vinculum === isVinc) {
      runEnd += 1;
    }
    const letters = tokens
      .slice(runStart, runEnd)
      .map((t) => t.letter)
      .join('');

    if (/IIII/.test(letters)) {
      notes.push({
        code: 'clock-four',
        from: isVinc ? applyOverline('IIII') : 'IIII',
        to: isVinc ? applyOverline('IV') : 'IV',
      });
    }
    if (/VV|LL|DD/.test(letters)) {
      const m = letters.match(/VV|LL|DD/)!;
      const mapped = m[0] === 'VV' ? 'X' : m[0] === 'LL' ? 'C' : 'M';
      notes.push({
        code: 'repeated-five',
        from: isVinc ? applyOverline(m[0]) : m[0],
        to: isVinc ? applyOverline(mapped) : mapped,
      });
    }
    if (/(I{4,}|X{4,}|C{4,}|M{4,})/.test(letters)) {
      const m = letters.match(/(I{4,}|X{4,}|C{4,}|M{4,})/)!;
      if (m[0] !== 'IIII') {
        notes.push({
          code: 'excessive-repeat',
          from: isVinc ? applyOverline(m[0]) : m[0],
          to: canonical,
        });
      }
    }

    for (let i = 0; i + 1 < letters.length; i += 1) {
      const a = letters[i];
      const b = letters[i + 1];
      if (LETTER_VALUE[a] < LETTER_VALUE[b] && !isValidSubtractivePair(a, b)) {
        const pair = a + b;
        notes.push({
          code: 'subtractive-shortcut',
          from: isVinc ? applyOverline(pair) : pair,
          to: canonical,
        });
        break;
      }
    }

    runStart = runEnd;
  }

  const hasStructuralNote = notes.some(
    (n) => n.code !== 'lowercase-input' && n.code !== 'ascii-vinculum',
  );
  if (!hasStructuralNote) {
    notes.push({ code: 'non-standard-order', from: normalized, to: canonical });
  }

  return notes;
}

export function isCanonicalRoman(input: string, mode: RomanMode = 'standard'): boolean {
  const tokenized = tokenizeRoman(input);
  if (!tokenized.ok) return false;

  const { tokens } = tokenized.data;
  const hasVinculum = tokens.some((t) => t.vinculum);
  if (mode === 'standard' && hasVinculum) return false;

  const evalRes = evaluateSegment(tokens);
  if (evalRes.total <= 0) return false;
  if (evalRes.total > maxForMode(mode)) return false;

  if (!hasVinculum) {
    const plain = tokens.map((t) => t.letter).join('');
    return CANONICAL_STANDARD_RE.test(plain) && plain.length > 0;
  }

  // Canonical vinculum form: all vinculum tokens first, then all standard tokens
  const expected = arabicToRoman(evalRes.total, 'vinculum');
  return expected.ok && expected.data.roman === tokenized.data.normalized;
}

export function parseRoman(
  raw: string,
  validation: ValidationMode = 'strict',
  mode: RomanMode = 'standard',
): Result<RomanParseResult> {
  const tokenized = tokenizeRoman(raw);
  if (!tokenized.ok) return tokenized;

  const { tokens, hadLowercase, hadAsciiVinculum, normalized } = tokenized.data;
  const evalRes = evaluateSegment(tokens);

  if (evalRes.total <= 0) {
    return { ok: false, error: 'invalid-syntax' };
  }
  if (evalRes.total > VINCULUM_MAX) {
    return { ok: false, error: 'out-of-range-vinculum' };
  }
  if (mode === 'standard' && evalRes.total > STANDARD_MAX) {
    return { ok: false, error: 'out-of-range-standard' };
  }

  const canonicalRes = arabicToRoman(evalRes.total, mode);
  if (!canonicalRes.ok) {
    return canonicalRes;
  }

  const canonical = canonicalRes.data.roman;
  const isCanonical = normalized === canonical;

  if (validation === 'strict' && !isCanonical) {
    return { ok: false, error: 'non-canonical', detail: canonical };
  }

  const notes = analyzeNonCanonical(tokens, canonical, normalized, hadLowercase, hadAsciiVinculum);

  return {
    ok: true,
    data: {
      arabic: evalRes.total,
      inputNormalized: normalized,
      canonical,
      canonicalAscii: canonicalRes.data.romanAscii,
      isCanonical,
      hasVinculum: canonicalRes.data.hasVinculum,
      steps: canonicalRes.data.steps,
      rawSteps: evalRes.steps,
      notes,
    },
  };
}

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function daysInMonth(year: number, month: number): number {
  switch (month) {
    case 2:
      return isLeapYear(year) ? 29 : 28;
    case 4:
    case 6:
    case 9:
    case 11:
      return 30;
    default:
      return 31;
  }
}

export function formatRomanDate(
  isoDate: string,
  order: DateOrder = 'DMY',
  separator = ' · ',
  mode: RomanMode = 'standard',
): Result<RomanDateResult> {
  const trimmed = isoDate.trim();
  const match = /^(\d{1,7})-(\d{1,2})-(\d{1,2})$/.exec(trimmed);
  if (!match) {
    return { ok: false, error: 'invalid-date' };
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (year < 1) return { ok: false, error: 'invalid-date' };
  if (month < 1 || month > 12) return { ok: false, error: 'invalid-date' };
  if (day < 1 || day > daysInMonth(year, month)) return { ok: false, error: 'invalid-date' };
  if (year > maxForMode(mode)) {
    return {
      ok: false,
      error: mode === 'standard' ? 'out-of-range-standard' : 'out-of-range-vinculum',
    };
  }

  const yRes = arabicToRoman(year, mode);
  const mRes = arabicToRoman(month, 'standard');
  const dRes = arabicToRoman(day, 'standard');

  if (!yRes.ok) return yRes;
  if (!mRes.ok) return mRes;
  if (!dRes.ok) return dRes;

  const ordered =
    order === 'DMY'
      ? [dRes.data.roman, mRes.data.roman, yRes.data.roman]
      : order === 'MDY'
        ? [mRes.data.roman, dRes.data.roman, yRes.data.roman]
        : [yRes.data.roman, mRes.data.roman, dRes.data.roman];

  const orderedAscii =
    order === 'DMY'
      ? [dRes.data.romanAscii, mRes.data.romanAscii, yRes.data.romanAscii]
      : order === 'MDY'
        ? [mRes.data.romanAscii, dRes.data.romanAscii, yRes.data.romanAscii]
        : [yRes.data.romanAscii, mRes.data.romanAscii, dRes.data.romanAscii];

  return {
    ok: true,
    data: {
      year,
      month,
      day,
      formatted: ordered.join(separator),
      formattedAscii: orderedAscii.join(separator),
      hasVinculum: yRes.data.hasVinculum,
      parts: {
        day: dRes.data.roman,
        month: mRes.data.roman,
        year: yRes.data.roman,
      },
      partsAscii: {
        day: dRes.data.romanAscii,
        month: mRes.data.romanAscii,
        year: yRes.data.romanAscii,
      },
      order,
      separator,
    },
  };
}

function parseOperand(
  raw: string,
  validation: ValidationMode,
  mode: RomanMode,
): Result<{ arabic: number; roman: string; romanAscii: string }> {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, error: 'empty' };

  const numericCheck = trimmed.replaceAll(',', '').replaceAll(' ', '');
  if (/^[+-]?\d+(?:\.\d+)?$/.test(numericCheck)) {
    const res = parseArabicInput(trimmed, mode);
    if (!res.ok) return res;
    return {
      ok: true,
      data: {
        arabic: res.data.arabic,
        roman: res.data.roman,
        romanAscii: res.data.romanAscii,
      },
    };
  }

  const res = parseRoman(trimmed, validation, mode);
  if (!res.ok) return res;
  return {
    ok: true,
    data: {
      arabic: res.data.arabic,
      roman: res.data.canonical,
      romanAscii: res.data.canonicalAscii,
    },
  };
}

export function operatorSymbol(op: ArithmeticOp): string {
  switch (op) {
    case '+':
      return '+';
    case '-':
      return '−';
    case '*':
      return '×';
    case '/':
      return '÷';
  }
}

export function calculateRoman(
  leftRaw: string,
  op: ArithmeticOp,
  rightRaw: string,
  mode: RomanMode = 'standard',
  validation: ValidationMode = 'strict',
): Result<RomanArithmeticResult> {
  const left = parseOperand(leftRaw, validation, mode);
  if (!left.ok) return left;

  const right = parseOperand(rightRaw, validation, mode);
  if (!right.ok) return right;

  const a = left.data.arabic;
  const b = right.data.arabic;
  const sym = operatorSymbol(op);

  let quotient = 0;
  let remainder = 0;

  switch (op) {
    case '+':
      quotient = a + b;
      break;
    case '-':
      quotient = a - b;
      if (quotient === 0) return { ok: false, error: 'zero' };
      if (quotient < 0) return { ok: false, error: 'negative' };
      break;
    case '*':
      quotient = a * b;
      break;
    case '/':
      if (b === 0) return { ok: false, error: 'division-by-zero' };
      quotient = Math.floor(a / b);
      remainder = a % b;
      break;
  }

  if (op === '/' && quotient === 0) {
    const remRes = arabicToRoman(remainder, mode);
    if (!remRes.ok) return remRes;
    return {
      ok: true,
      data: {
        op,
        leftArabic: a,
        leftRoman: left.data.roman,
        rightArabic: b,
        rightRoman: right.data.roman,
        resultArabic: 0,
        resultRoman: '',
        resultAscii: '',
        remainderArabic: remainder,
        remainderRoman: remRes.data.roman,
        expressionRoman: `${left.data.roman} ${sym} ${right.data.roman} = 0 (R ${remRes.data.roman})`,
        expressionArabic: `${a} ${sym} ${b} = 0 (R ${remainder})`,
        isZeroQuotient: true,
      },
    };
  }

  const max = maxForMode(mode);
  if (quotient > max) {
    return {
      ok: false,
      error: mode === 'standard' ? 'out-of-range-standard' : 'out-of-range-vinculum',
    };
  }

  const resultRes = arabicToRoman(quotient, mode);
  if (!resultRes.ok) return resultRes;

  let remainderRoman: string | null = null;
  if (op === '/' && remainder > 0) {
    const remRes = arabicToRoman(remainder, mode);
    if (!remRes.ok) return remRes;
    remainderRoman = remRes.data.roman;
  }

  const expressionRoman =
    remainderRoman !== null
      ? `${left.data.roman} ${sym} ${right.data.roman} = ${resultRes.data.roman} (R ${remainderRoman})`
      : `${left.data.roman} ${sym} ${right.data.roman} = ${resultRes.data.roman}`;

  const expressionArabic =
    op === '/' && remainder > 0
      ? `${a} ${sym} ${b} = ${quotient} (R ${remainder})`
      : `${a} ${sym} ${b} = ${quotient}`;

  return {
    ok: true,
    data: {
      op,
      leftArabic: a,
      leftRoman: left.data.roman,
      rightArabic: b,
      rightRoman: right.data.roman,
      resultArabic: quotient,
      resultRoman: resultRes.data.roman,
      resultAscii: resultRes.data.romanAscii,
      remainderArabic: remainder,
      remainderRoman,
      expressionRoman,
      expressionArabic,
      isZeroQuotient: false,
    },
  };
}
