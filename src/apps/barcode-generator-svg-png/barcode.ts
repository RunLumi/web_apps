export type BarcodeSymbology =
  | 'code128'
  | 'ean13'
  | 'ean8'
  | 'upca'
  | 'isbn13'
  | 'code39'
  | 'itf14';

export type BarcodeErrorCode =
  | 'empty-input'
  | 'invalid-symbology'
  | 'code128-invalid-char'
  | 'code128-too-long'
  | 'ean13-length'
  | 'ean13-non-digit'
  | 'ean13-check-digit'
  | 'ean8-length'
  | 'ean8-non-digit'
  | 'ean8-check-digit'
  | 'upca-length'
  | 'upca-non-digit'
  | 'upca-check-digit'
  | 'isbn13-format'
  | 'isbn13-prefix'
  | 'isbn13-check-digit'
  | 'code39-invalid-char'
  | 'code39-too-long'
  | 'itf14-length'
  | 'itf14-non-digit'
  | 'itf14-check-digit'
  | 'batch-empty'
  | 'batch-too-many';

export type BarcodeBar = {
  /** Starting module offset (0 = first bar module inside data region, excluding quiet zone). */
  x: number;
  /** Width in modules. */
  width: number;
  /** Guard bar extension flag (EAN-13 / EAN-8 / UPC-A / ISBN-13). */
  guard: boolean;
};

export type TextSegment = {
  text: string;
  /** Horizontal center offset in modules from start of data region. */
  x: number;
  /** Anchor alignment inside SVG coordinate space. */
  anchor: 'start' | 'middle' | 'end';
  /** Relative font scale (e.g., 0.85 for UPC-A outer digits). */
  scale: number;
};

export type EncodedBarcode = {
  ok: true;
  symbology: BarcodeSymbology;
  /** Normalized raw value without hyphens/spaces if applicable (for ISBN-13, digits only). */
  value: string;
  /** Formatted display value for human-readable caption. */
  displayValue: string;
  /** Check digit computed or validated (null for Code 128/Code 39 without Mod-43). */
  checkDigit: string | null;
  /** Code 128 Mod-103 numeric checksum value (null for other symbologies). */
  checksumValue: number | null;
  /** True when caller provided the data digits only and check digit was auto-appended. */
  checkDigitComputed: boolean;
  /** ISBN-10 equivalent formatted with hyphens (only for 978-prefixed ISBN-13). */
  isbn10: string | null;
  /** Code 128 symbol values including start, data/switch, checksum, and stop. */
  code128Symbols: number[] | null;
  /** Total width of the symbol in modules (excluding quiet zones). */
  totalModules: number;
  /** Recommended minimum left/right quiet zone in modules per GS1/ISO spec. */
  recommendedQuietLeft: number;
  recommendedQuietRight: number;
  /** Encoded bars. */
  bars: BarcodeBar[];
  /** Human-readable text segments positioned relative to the barcode data region. */
  textSegments: TextSegment[];
  /** Whether the symbology renders EAN/UPC-style extended guard bars. */
  hasGuards: boolean;
  /** Whether the symbology renders ITF-14 bearer frame bars. */
  hasBearerBar: boolean;
};

export type BarcodeEncodeError = {
  ok: false;
  code: BarcodeErrorCode;
  expectedCheckDigit?: string;
  actualCheckDigit?: string;
  invalidChar?: string;
};

export type BarcodeEncodeResult = EncodedBarcode | BarcodeEncodeError;

export type EncodeOptions = {
  code39Mod43?: boolean;
};

export type BarcodeRenderOptions = {
  moduleWidth: number;
  barHeight: number;
  quietZone: number;
  foreground: string;
  background: string;
  transparentBg: boolean;
  showText: boolean;
  fontSize: number;
  scale?: number;
  showQuietGuide?: boolean;
  bearerBar?: boolean;
};

export type ContrastStatus = 'pass' | 'borderline' | 'low' | 'inverted';

export type ContrastReport = {
  ok: boolean;
  foreground: string;
  background: string;
  fgLuminance: number;
  bgLuminance: number;
  ratio: number;
  /** Print Contrast Signal: (R_bg - R_fg) / R_bg. GS1 requires >= 0.75. */
  pcs: number;
  inverted: boolean;
  status: ContrastStatus;
};

export type BatchRowResult = {
  lineNumber: number;
  input: string;
  result: BarcodeEncodeResult;
};

export type BatchParseResult = {
  ok: true;
  rows: BatchRowResult[];
  validCount: number;
  errorCount: number;
} | {
  ok: false;
  code: 'batch-empty' | 'batch-too-many';
};

export const MIN_MODULE_WIDTH = 1;
export const MAX_MODULE_WIDTH = 5;
export const MIN_BAR_HEIGHT = 24;
export const MAX_BAR_HEIGHT = 200;
export const MIN_QUIET_ZONE = 0;
export const MAX_QUIET_ZONE = 24;
export const MIN_FONT_SIZE = 10;
export const MAX_FONT_SIZE = 28;
export const MAX_CODE128_LENGTH = 80;
export const MAX_CODE39_LENGTH = 48;
export const MAX_BATCH_LINES = 30;
export const DEFAULT_SCALE_OPTIONS = [1, 2, 4] as const;

export const DEFAULT_RENDER_OPTIONS: BarcodeRenderOptions = {
  moduleWidth: 2,
  barHeight: 80,
  quietZone: 10,
  foreground: '#111827',
  background: '#FFFFFF',
  transparentBg: false,
  showText: true,
  fontSize: 16,
  scale: 1,
  showQuietGuide: false,
  bearerBar: true,
};

export const SYMBOLOGY_SAMPLES: Record<BarcodeSymbology, string> = {
  code128: 'RUNLUMI-20260492',
  ean13: '4006381333931',
  ean8: '96385074',
  upca: '036000291452',
  isbn13: '978-0-306-40615-7',
  code39: 'CODE-39/OK',
  itf14: '10012345678902',
};

// ISO/IEC 15417 Code 128 bar/space width patterns (indices 0..106).
// Each of 0..105 has 6 digits summing to 11; 106 (Stop) has 7 digits summing to 13.
export const CODE128_PATTERNS: readonly string[] = [
  '212222', // 0
  '222122', // 1
  '222221', // 2
  '121223', // 3
  '121322', // 4
  '131222', // 5
  '122213', // 6
  '122312', // 7
  '132212', // 8
  '221213', // 9
  '221312', // 10
  '231212', // 11
  '112232', // 12
  '122132', // 13
  '122231', // 14
  '113222', // 15
  '123122', // 16
  '123221', // 17
  '223211', // 18
  '221132', // 19
  '221231', // 20
  '213212', // 21
  '223112', // 22
  '312131', // 23
  '311222', // 24
  '321122', // 25
  '321221', // 26
  '312212', // 27
  '322112', // 28
  '322211', // 29
  '212123', // 30
  '212321', // 31
  '232121', // 32
  '111323', // 33
  '131123', // 34
  '131321', // 35
  '112313', // 36
  '132113', // 37
  '132311', // 38
  '211313', // 39
  '231113', // 40
  '231311', // 41
  '112133', // 42
  '112331', // 43
  '132131', // 44
  '113123', // 45
  '113321', // 46
  '133121', // 47
  '313121', // 48
  '211331', // 49
  '231131', // 50
  '213113', // 51
  '213311', // 52
  '213131', // 53
  '311123', // 54
  '311321', // 55
  '331121', // 56
  '312113', // 57
  '312311', // 58
  '332111', // 59
  '314111', // 60
  '221411', // 61
  '431111', // 62
  '111224', // 63
  '111422', // 64
  '121124', // 65
  '121421', // 66
  '141122', // 67
  '141221', // 68
  '112214', // 69
  '112412', // 70
  '122114', // 71
  '122411', // 72
  '142112', // 73
  '142211', // 74
  '241211', // 75
  '221114', // 76
  '413111', // 77
  '241112', // 78
  '134111', // 79
  '111242', // 80
  '121142', // 81
  '121241', // 82
  '114212', // 83
  '124112', // 84
  '124211', // 85
  '411212', // 86
  '421112', // 87
  '421211', // 88
  '212141', // 89
  '214121', // 90
  '412121', // 91
  '111143', // 92
  '111341', // 93
  '131141', // 94
  '114113', // 95
  '114311', // 96
  '411113', // 97
  '411311', // 98
  '113141', // 99 (CODE C)
  '114131', // 100 (CODE B)
  '311141', // 101 (CODE A)
  '411131', // 102 (FNC1)
  '211412', // 103 (START A)
  '211214', // 104 (START B)
  '211232', // 105 (START C)
  '2331112', // 106 (STOP)
];

const CODE128_CODE_C = 99;
const CODE128_CODE_B = 100;
const CODE128_START_B = 104;
const CODE128_START_C = 105;
const CODE128_STOP = 106;

// ISO/IEC 15420 EAN / UPC bit patterns
const EAN_L: readonly string[] = [
  '0001101', // 0
  '0011001', // 1
  '0010011', // 2
  '0111101', // 3
  '0100011', // 4
  '0110001', // 5
  '0101111', // 6
  '0111011', // 7
  '0110111', // 8
  '0001011', // 9
];

const EAN_G: readonly string[] = [
  '0100111', // 0
  '0110011', // 1
  '0011011', // 2
  '0100001', // 3
  '0011101', // 4
  '0111001', // 5
  '0000101', // 6
  '0010001', // 7
  '0001001', // 8
  '0010111', // 9
];

const EAN_R: readonly string[] = [
  '1110010', // 0
  '1100110', // 1
  '1101100', // 2
  '1000010', // 3
  '1011100', // 4
  '1001110', // 5
  '1010000', // 6
  '1000100', // 7
  '1001000', // 8
  '1110100', // 9
];

const EAN13_PARITY: readonly string[] = [
  'LLLLLL', // 0
  'LLGLGG', // 1
  'LLGGLG', // 2
  'LLGGGL', // 3
  'LGLLGG', // 4
  'LGGLLG', // 5
  'LGGGLL', // 6
  'LGLGLG', // 7
  'LGLGGL', // 8
  'LGGLGL', // 9
];

// ISO/IEC 16388 Code 39 patterns: 9 elements (bar, space, bar, space, bar, space, bar, space, bar)
// 'n' = narrow (1 module), 'w' = wide (3 modules)
const CODE39_ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-. $/+%';
const CODE39_PATTERNS: Record<string, string> = {
  '0': 'nnnwwnwnn',
  '1': 'wnnwnnnnw',
  '2': 'nnwwnnnnw',
  '3': 'wnwwnnnnn',
  '4': 'nnnwwnnnw',
  '5': 'wnnwwnnnn',
  '6': 'nnwwwnnnn',
  '7': 'nnnwnnwnw',
  '8': 'wnnwnnwnn',
  '9': 'nnwwnnwnn',
  A: 'wnnnnwnnw',
  B: 'nnwnnwnnw',
  C: 'wnwnnwnnn',
  D: 'nnnnwwnnw',
  E: 'wnnnwwnnn',
  F: 'nnwnwwnnn',
  G: 'nnnnnwwnw',
  H: 'wnnnnwwnn',
  I: 'nnwnnwwnn',
  J: 'nnnnwwwnn',
  K: 'wnnnnnnww',
  L: 'nnwnnnnww',
  M: 'wnwnnnnwn',
  N: 'nnnnwnnww',
  O: 'wnnnwnnwn',
  P: 'nnwnwnnwn',
  Q: 'nnnnnnwww',
  R: 'wnnnnnwwn',
  S: 'nnwnnnwwn',
  T: 'nnnnwnwwn',
  U: 'wwnnnnnnw',
  V: 'nwwnnnnnw',
  W: 'wwwnnnnnn',
  X: 'nwnnwnnnw',
  Y: 'wwnnwnnnn',
  Z: 'nwwnwnnnn',
  '-': 'nwnnnnwnw',
  '.': 'wwnnnnwnn',
  ' ': 'nwwnnnwnn',
  '$': 'nwnwnwnnn',
  '/': 'nwnwnnnwn',
  '+': 'nwnnnwnwn',
  '%': 'nnnwnwnwn',
  '*': 'nwnnwnwnn',
};

// Interleaved 2 of 5 (ITF-14) digit patterns: 5 elements each ('1' = narrow, '3' = wide)
const ITF_PATTERNS: readonly string[] = [
  '11331', // 0: NNWWN
  '31113', // 1: WNNNW
  '13113', // 2: NWNNW
  '33111', // 3: WWNNN
  '11313', // 4: NNWNW
  '31311', // 5: WNWNN
  '13311', // 6: NWWNN
  '11133', // 7: NNNWW
  '31131', // 8: WNNWN
  '13131', // 9: NWNWN
];

function isDigitsOnly(s: string): boolean {
  return /^\d+$/.test(s);
}

/**
 * GS1 Modulo-10 check digit calculation for GTIN-8, GTIN-12 (UPC-A), GTIN-13 (EAN/ISBN), GTIN-14 (ITF-14).
 * Weights alternate 3, 1, 3, 1, ... starting from the rightmost data digit.
 */
export function computeGs1CheckDigit(dataDigits: string): string {
  if (!isDigitsOnly(dataDigits) || dataDigits.length === 0) {
    throw new Error('GS1 check digit input must be a non-empty string of digits.');
  }
  let sum = 0;
  for (let i = 0; i < dataDigits.length; i++) {
    const posFromRight = dataDigits.length - i;
    const weight = posFromRight % 2 === 1 ? 3 : 1;
    sum += (dataDigits.charCodeAt(i) - 48) * weight;
  }
  const check = (10 - (sum % 10)) % 10;
  return String(check);
}

/**
 * Computes the ISBN-10 equivalent for a 13-digit 978-prefixed ISBN-13.
 * Returns null for 979-prefixed ISBN-13 (which have no ISBN-10 equivalent).
 */
export function isbn13ToIsbn10(isbn13Digits: string): string | null {
  if (isbn13Digits.length !== 13 || !isbn13Digits.startsWith('978') || !isDigitsOnly(isbn13Digits)) {
    return null;
  }
  const body = isbn13Digits.slice(3, 12);
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += (body.charCodeAt(i) - 48) * (10 - i);
  }
  const rem = sum % 11;
  const checkVal = (11 - rem) % 11;
  const checkChar = checkVal === 10 ? 'X' : String(checkVal);
  return body + checkChar;
}

/**
 * Computes Code 39 Modulo-43 check character.
 */
export function computeCode39Mod43(normalizedData: string): string {
  let sum = 0;
  for (let i = 0; i < normalizedData.length; i++) {
    const idx = CODE39_ALPHABET.indexOf(normalizedData[i]);
    if (idx === -1) {
      throw new Error(`Invalid Code 39 character: ${normalizedData[i]}`);
    }
    sum += idx;
  }
  return CODE39_ALPHABET[sum % 43];
}

/**
 * Dynamic-programming optimal Code 128 B/C symbol encoder for printable ASCII 32..126.
 * Minimizes total symbol count (including Start B/C and Mode Switch codewords).
 */
export function buildCode128Symbols(text: string): {
  symbols: number[];
  checksum: number;
} {
  const n = text.length;
  // Mode 0 = B, Mode 1 = C
  const INF = 1e9;
  const dp: [number, number][] = Array.from({ length: n + 1 }, () => [INF, INF]);
  const prev: [{ pos: number; mode: 0 | 1; emitted: number[] } | null, { pos: number; mode: 0 | 1; emitted: number[] } | null][] =
    Array.from({ length: n + 1 }, () => [null, null]);

  dp[0][0] = 1; // Start B
  dp[0][1] = 1; // Start C
  prev[0][0] = { pos: -1, mode: 0, emitted: [CODE128_START_B] };
  prev[0][1] = { pos: -1, mode: 1, emitted: [CODE128_START_C] };

  const isDigitAt = (idx: number): boolean => {
    if (idx >= n) return false;
    const code = text.charCodeAt(idx);
    return code >= 48 && code <= 57;
  };

  for (let i = 0; i < n; i++) {
    const bVal = text.charCodeAt(i) - 32;
    const canPair = isDigitAt(i) && isDigitAt(i + 1);
    const pairVal = canPair
      ? (text.charCodeAt(i) - 48) * 10 + (text.charCodeAt(i + 1) - 48)
      : -1;

    // From state (i, B):
    if (dp[i][0] < INF) {
      // Stay in B
      if (dp[i][0] + 1 < dp[i + 1][0]) {
        dp[i + 1][0] = dp[i][0] + 1;
        prev[i + 1][0] = { pos: i, mode: 0, emitted: [bVal] };
      }
      // Switch B -> C and encode pair
      if (canPair && dp[i][0] + 2 < dp[i + 2][1]) {
        dp[i + 2][1] = dp[i][0] + 2;
        prev[i + 2][1] = { pos: i, mode: 0, emitted: [CODE128_CODE_C, pairVal] };
      }
    }

    // From state (i, C):
    if (dp[i][1] < INF) {
      // Stay in C with pair
      if (canPair && dp[i][1] + 1 < dp[i + 2][1]) {
        dp[i + 2][1] = dp[i][1] + 1;
        prev[i + 2][1] = { pos: i, mode: 1, emitted: [pairVal] };
      }
      // Switch C -> B and encode single char
      if (dp[i][1] + 2 < dp[i + 1][0]) {
        dp[i + 1][0] = dp[i][1] + 2;
        prev[i + 1][0] = { pos: i, mode: 1, emitted: [CODE128_CODE_B, bVal] };
      }
    }
  }

  // Prefer B on exact tie for readability, except at position 0..2 digits where C is strictly shorter anyway
  let curMode: 0 | 1 = dp[n][1] < dp[n][0] ? 1 : 0;
  let curPos = n;
  const chunks: number[][] = [];

  while (curPos >= 0) {
    const step = prev[curPos][curMode];
    if (!step) break;
    chunks.push(step.emitted);
    curPos = step.pos;
    curMode = step.mode;
  }

  chunks.reverse();
  const dataAndStart = chunks.flat();

  let weightedSum = dataAndStart[0];
  for (let i = 1; i < dataAndStart.length; i++) {
    weightedSum += i * dataAndStart[i];
  }
  const checksum = weightedSum % 103;
  const symbols = [...dataAndStart, checksum, CODE128_STOP];
  return { symbols, checksum };
}

/**
 * Helper to collapse a contiguous binary bitstring ('1' = bar, '0' = space) into merged BarcodeBar[].
 */
function bitsToBars(bits: string, startOffset: number, guard: boolean): BarcodeBar[] {
  const bars: BarcodeBar[] = [];
  let i = 0;
  while (i < bits.length) {
    if (bits[i] === '1') {
      const start = i;
      while (i < bits.length && bits[i] === '1') i++;
      bars.push({ x: startOffset + start, width: i - start, guard });
    } else {
      i++;
    }
  }
  return bars;
}

function encodeCode128(rawInput: string): BarcodeEncodeResult {
  if (rawInput.length === 0) {
    return { ok: false, code: 'empty-input' };
  }
  if (rawInput.length > MAX_CODE128_LENGTH) {
    return { ok: false, code: 'code128-too-long' };
  }
  for (let i = 0; i < rawInput.length; i++) {
    const code = rawInput.charCodeAt(i);
    if (code < 32 || code > 126) {
      return {
        ok: false,
        code: 'code128-invalid-char',
        invalidChar: rawInput[i],
      };
    }
  }

  const { symbols, checksum } = buildCode128Symbols(rawInput);
  const bars: BarcodeBar[] = [];
  let x = 0;
  for (const sym of symbols) {
    const pattern = CODE128_PATTERNS[sym];
    for (let j = 0; j < pattern.length; j++) {
      const width = pattern.charCodeAt(j) - 48;
      if (j % 2 === 0) {
        bars.push({ x, width, guard: false });
      }
      x += width;
    }
  }

  return {
    ok: true,
    symbology: 'code128',
    value: rawInput,
    displayValue: rawInput,
    checkDigit: null,
    checksumValue: checksum,
    checkDigitComputed: true,
    isbn10: null,
    code128Symbols: symbols,
    totalModules: x,
    recommendedQuietLeft: 10,
    recommendedQuietRight: 10,
    bars,
    textSegments: [
      { text: rawInput, x: x / 2, anchor: 'middle', scale: 1 },
    ],
    hasGuards: false,
    hasBearerBar: false,
  };
}

function encodeEan13Like(
  digits: string,
  symbology: 'ean13' | 'isbn13',
  displayValue: string,
  checkDigitComputed: boolean,
): EncodedBarcode {
  const firstDigit = digits.charCodeAt(0) - 48;
  const parity = EAN13_PARITY[firstDigit];
  const bars: BarcodeBar[] = [];
  let offset = 0;

  // Start guard: 101 (3 modules)
  bars.push(...bitsToBars('101', offset, true));
  offset += 3;

  // Left 6 digits (indices 1..6)
  for (let i = 0; i < 6; i++) {
    const d = digits.charCodeAt(1 + i) - 48;
    const pat = parity[i] === 'L' ? EAN_L[d] : EAN_G[d];
    bars.push(...bitsToBars(pat, offset, false));
    offset += 7;
  }

  // Center guard: 01010 (5 modules)
  bars.push(...bitsToBars('01010', offset, true));
  offset += 5;

  // Right 6 digits (indices 7..12)
  for (let i = 0; i < 6; i++) {
    const d = digits.charCodeAt(7 + i) - 48;
    bars.push(...bitsToBars(EAN_R[d], offset, false));
    offset += 7;
  }

  // End guard: 101 (3 modules)
  bars.push(...bitsToBars('101', offset, true));
  offset += 3;

  const textSegments: TextSegment[] = [
    { text: digits[0], x: -2.2, anchor: 'end', scale: 1 },
    { text: digits.slice(1, 7), x: 3 + 21, anchor: 'middle', scale: 1 },
    { text: digits.slice(7, 13), x: 3 + 42 + 5 + 21, anchor: 'middle', scale: 1 },
  ];

  return {
    ok: true,
    symbology,
    value: digits,
    displayValue,
    checkDigit: digits[12],
    checksumValue: null,
    checkDigitComputed,
    isbn10: symbology === 'isbn13' ? isbn13ToIsbn10(digits) : null,
    code128Symbols: null,
    totalModules: offset,
    recommendedQuietLeft: 11,
    recommendedQuietRight: 7,
    bars,
    textSegments,
    hasGuards: true,
    hasBearerBar: false,
  };
}

function encodeEan13(rawInput: string): BarcodeEncodeResult {
  const cleaned = rawInput.trim().replace(/\s+/g, '');
  if (!cleaned) return { ok: false, code: 'empty-input' };
  if (!isDigitsOnly(cleaned)) return { ok: false, code: 'ean13-non-digit' };
  if (cleaned.length !== 12 && cleaned.length !== 13) {
    return { ok: false, code: 'ean13-length' };
  }
  const data = cleaned.slice(0, 12);
  const expected = computeGs1CheckDigit(data);
  if (cleaned.length === 13 && cleaned[12] !== expected) {
    return {
      ok: false,
      code: 'ean13-check-digit',
      expectedCheckDigit: expected,
      actualCheckDigit: cleaned[12],
    };
  }
  const full = data + expected;
  const formatted = `${full[0]} ${full.slice(1, 7)} ${full.slice(7, 13)}`;
  return encodeEan13Like(full, 'ean13', formatted, cleaned.length === 12);
}

function encodeIsbn13(rawInput: string): BarcodeEncodeResult {
  const trimmed = rawInput.trim();
  if (!trimmed) return { ok: false, code: 'empty-input' };
  // Allow optional hyphens and spaces (and optional "ISBN" prefix)
  const stripped = trimmed.replace(/^ISBN(?:-13)?[:\s]*/i, '').replace(/[-\s]/g, '');
  if (!isDigitsOnly(stripped) || (stripped.length !== 12 && stripped.length !== 13)) {
    return { ok: false, code: 'isbn13-format' };
  }
  if (!stripped.startsWith('978') && !stripped.startsWith('979')) {
    return { ok: false, code: 'isbn13-prefix' };
  }
  const data = stripped.slice(0, 12);
  const expected = computeGs1CheckDigit(data);
  if (stripped.length === 13 && stripped[12] !== expected) {
    return {
      ok: false,
      code: 'isbn13-check-digit',
      expectedCheckDigit: expected,
      actualCheckDigit: stripped[12],
    };
  }
  const full = data + expected;
  const formatted = `${full[0]} ${full.slice(1, 7)} ${full.slice(7, 13)}`;
  return encodeEan13Like(full, 'isbn13', formatted, stripped.length === 12);
}

function encodeEan8(rawInput: string): BarcodeEncodeResult {
  const cleaned = rawInput.trim().replace(/\s+/g, '');
  if (!cleaned) return { ok: false, code: 'empty-input' };
  if (!isDigitsOnly(cleaned)) return { ok: false, code: 'ean8-non-digit' };
  if (cleaned.length !== 7 && cleaned.length !== 8) {
    return { ok: false, code: 'ean8-length' };
  }
  const data = cleaned.slice(0, 7);
  const expected = computeGs1CheckDigit(data);
  if (cleaned.length === 8 && cleaned[7] !== expected) {
    return {
      ok: false,
      code: 'ean8-check-digit',
      expectedCheckDigit: expected,
      actualCheckDigit: cleaned[7],
    };
  }
  const full = data + expected;
  const bars: BarcodeBar[] = [];
  let offset = 0;

  bars.push(...bitsToBars('101', offset, true));
  offset += 3;

  for (let i = 0; i < 4; i++) {
    bars.push(...bitsToBars(EAN_L[full.charCodeAt(i) - 48], offset, false));
    offset += 7;
  }

  bars.push(...bitsToBars('01010', offset, true));
  offset += 5;

  for (let i = 0; i < 4; i++) {
    bars.push(...bitsToBars(EAN_R[full.charCodeAt(4 + i) - 48], offset, false));
    offset += 7;
  }

  bars.push(...bitsToBars('101', offset, true));
  offset += 3;

  return {
    ok: true,
    symbology: 'ean8',
    value: full,
    displayValue: `${full.slice(0, 4)} ${full.slice(4, 8)}`,
    checkDigit: full[7],
    checksumValue: null,
    checkDigitComputed: cleaned.length === 7,
    isbn10: null,
    code128Symbols: null,
    totalModules: offset,
    recommendedQuietLeft: 7,
    recommendedQuietRight: 7,
    bars,
    textSegments: [
      { text: full.slice(0, 4), x: 3 + 14, anchor: 'middle', scale: 1 },
      { text: full.slice(4, 8), x: 3 + 28 + 5 + 14, anchor: 'middle', scale: 1 },
    ],
    hasGuards: true,
    hasBearerBar: false,
  };
}

function encodeUpcA(rawInput: string): BarcodeEncodeResult {
  const cleaned = rawInput.trim().replace(/\s+/g, '');
  if (!cleaned) return { ok: false, code: 'empty-input' };
  if (!isDigitsOnly(cleaned)) return { ok: false, code: 'upca-non-digit' };
  if (cleaned.length !== 11 && cleaned.length !== 12) {
    return { ok: false, code: 'upca-length' };
  }
  const data = cleaned.slice(0, 11);
  const expected = computeGs1CheckDigit(data);
  if (cleaned.length === 12 && cleaned[11] !== expected) {
    return {
      ok: false,
      code: 'upca-check-digit',
      expectedCheckDigit: expected,
      actualCheckDigit: cleaned[11],
    };
  }
  const full = data + expected;
  const bars: BarcodeBar[] = [];
  let offset = 0;

  // Start guard
  bars.push(...bitsToBars('101', offset, true));
  offset += 3;

  // Left 6 digits (all L-code; first digit is extended downward as guard per GS1 UPC-A spec)
  for (let i = 0; i < 6; i++) {
    const d = full.charCodeAt(i) - 48;
    bars.push(...bitsToBars(EAN_L[d], offset, i === 0));
    offset += 7;
  }

  // Center guard
  bars.push(...bitsToBars('01010', offset, true));
  offset += 5;

  // Right 6 digits (all R-code; last check digit is extended downward as guard per GS1 UPC-A spec)
  for (let i = 0; i < 6; i++) {
    const d = full.charCodeAt(6 + i) - 48;
    bars.push(...bitsToBars(EAN_R[d], offset, i === 5));
    offset += 7;
  }

  // End guard
  bars.push(...bitsToBars('101', offset, true));
  offset += 3;

  const textSegments: TextSegment[] = [
    { text: full[0], x: -2.0, anchor: 'end', scale: 0.85 },
    { text: full.slice(1, 6), x: 3 + 7 + 17.5, anchor: 'middle', scale: 1 },
    { text: full.slice(6, 11), x: 3 + 42 + 5 + 17.5, anchor: 'middle', scale: 1 },
    { text: full[11], x: offset + 2.0, anchor: 'start', scale: 0.85 },
  ];

  return {
    ok: true,
    symbology: 'upca',
    value: full,
    displayValue: `${full[0]} ${full.slice(1, 6)} ${full.slice(6, 11)} ${full[11]}`,
    checkDigit: full[11],
    checksumValue: null,
    checkDigitComputed: cleaned.length === 11,
    isbn10: null,
    code128Symbols: null,
    totalModules: offset,
    recommendedQuietLeft: 9,
    recommendedQuietRight: 9,
    bars,
    textSegments,
    hasGuards: true,
    hasBearerBar: false,
  };
}

function encodeCode39(rawInput: string, useMod43: boolean): BarcodeEncodeResult {
  if (!rawInput.length) return { ok: false, code: 'empty-input' };
  const normalized = rawInput.toUpperCase();
  if (normalized.length > MAX_CODE39_LENGTH) {
    return { ok: false, code: 'code39-too-long' };
  }
  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    if (!CODE39_ALPHABET.includes(ch)) {
      return { ok: false, code: 'code39-invalid-char', invalidChar: ch };
    }
  }

  const checkChar = useMod43 ? computeCode39Mod43(normalized) : null;
  const fullData = checkChar ? normalized + checkChar : normalized;
  const encodedChars = '*' + fullData + '*';

  const bars: BarcodeBar[] = [];
  let offset = 0;
  for (let c = 0; c < encodedChars.length; c++) {
    const pattern = CODE39_PATTERNS[encodedChars[c]];
    for (let j = 0; j < 9; j++) {
      const width = pattern[j] === 'w' ? 3 : 1;
      if (j % 2 === 0) {
        bars.push({ x: offset, width, guard: false });
      }
      offset += width;
    }
    if (c < encodedChars.length - 1) {
      offset += 1; // inter-character narrow space
    }
  }

  const display = '*' + fullData + '*';
  return {
    ok: true,
    symbology: 'code39',
    value: fullData,
    displayValue: display,
    checkDigit: checkChar,
    checksumValue: null,
    checkDigitComputed: useMod43,
    isbn10: null,
    code128Symbols: null,
    totalModules: offset,
    recommendedQuietLeft: 10,
    recommendedQuietRight: 10,
    bars,
    textSegments: [
      { text: display, x: offset / 2, anchor: 'middle', scale: 1 },
    ],
    hasGuards: false,
    hasBearerBar: false,
  };
}

function encodeItf14(rawInput: string): BarcodeEncodeResult {
  const cleaned = rawInput.trim().replace(/[\s-]+/g, '');
  if (!cleaned) return { ok: false, code: 'empty-input' };
  if (!isDigitsOnly(cleaned)) return { ok: false, code: 'itf14-non-digit' };
  if (cleaned.length !== 13 && cleaned.length !== 14) {
    return { ok: false, code: 'itf14-length' };
  }
  const data = cleaned.slice(0, 13);
  const expected = computeGs1CheckDigit(data);
  if (cleaned.length === 14 && cleaned[13] !== expected) {
    return {
      ok: false,
      code: 'itf14-check-digit',
      expectedCheckDigit: expected,
      actualCheckDigit: cleaned[13],
    };
  }
  const full = data + expected;
  const bars: BarcodeBar[] = [];
  let offset = 0;

  // Start pattern: 1111 (narrow bar, narrow space, narrow bar, narrow space)
  bars.push({ x: offset, width: 1, guard: false });
  offset += 2;
  bars.push({ x: offset, width: 1, guard: false });
  offset += 2;

  // 7 interleaved pairs
  for (let p = 0; p < 14; p += 2) {
    const barPat = ITF_PATTERNS[full.charCodeAt(p) - 48];
    const spacePat = ITF_PATTERNS[full.charCodeAt(p + 1) - 48];
    for (let j = 0; j < 5; j++) {
      const bw = barPat.charCodeAt(j) - 48;
      const sw = spacePat.charCodeAt(j) - 48;
      bars.push({ x: offset, width: bw, guard: false });
      offset += bw + sw;
    }
  }

  // Stop pattern: 311 (wide bar, narrow space, narrow bar)
  bars.push({ x: offset, width: 3, guard: false });
  offset += 4;
  bars.push({ x: offset, width: 1, guard: false });
  offset += 1;

  const formatted = `${full[0]} ${full.slice(1, 3)} ${full.slice(3, 8)} ${full.slice(8, 13)} ${full[13]}`;
  return {
    ok: true,
    symbology: 'itf14',
    value: full,
    displayValue: formatted,
    checkDigit: full[13],
    checksumValue: null,
    checkDigitComputed: cleaned.length === 13,
    isbn10: null,
    code128Symbols: null,
    totalModules: offset,
    recommendedQuietLeft: 10,
    recommendedQuietRight: 10,
    bars,
    textSegments: [
      { text: formatted, x: offset / 2, anchor: 'middle', scale: 1 },
    ],
    hasGuards: false,
    hasBearerBar: true,
  };
}

/**
 * Encodes a barcode value for any of the 7 supported symbologies.
 */
export function encodeBarcode(
  symbology: BarcodeSymbology,
  input: string,
  options: EncodeOptions = {},
): BarcodeEncodeResult {
  switch (symbology) {
    case 'code128':
      return encodeCode128(input);
    case 'ean13':
      return encodeEan13(input);
    case 'ean8':
      return encodeEan8(input);
    case 'upca':
      return encodeUpcA(input);
    case 'isbn13':
      return encodeIsbn13(input);
    case 'code39':
      return encodeCode39(input, Boolean(options.code39Mod43));
    case 'itf14':
      return encodeItf14(input);
    default:
      return { ok: false, code: 'invalid-symbology' };
  }
}

/**
 * Normalizes a 3- or 6-digit hex color string to uppercase '#RRGGBB'.
 * Returns null if invalid.
 */
export function normalizeHexColor(input: string): string | null {
  const trimmed = input.trim();
  const match3 = /^#?([0-9a-fA-F]{3})$/.exec(trimmed);
  if (match3) {
    const [r, g, b] = match3[1].toUpperCase();
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  const match6 = /^#?([0-9a-fA-F]{6})$/.exec(trimmed);
  if (match6) {
    return `#${match6[1].toUpperCase()}`;
  }
  return null;
}

function srgbToLinear(channel255: number): number {
  const s = channel255 / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

export function relativeLuminance(hex: string): number {
  const norm = normalizeHexColor(hex);
  if (!norm) return 0;
  const r = parseInt(norm.slice(1, 3), 16);
  const g = parseInt(norm.slice(3, 5), 16);
  const b = parseInt(norm.slice(5, 7), 16);
  return 0.2126 * srgbToLinear(r) + 0.7152 * srgbToLinear(g) + 0.0722 * srgbToLinear(b);
}

/**
 * Evaluates foreground vs background scan readability using WCAG luminance contrast
 * and GS1 Print Contrast Signal (PCS = (R_bg - R_fg) / R_bg).
 */
export function analyzeContrast(
  fgHex: string,
  bgHex: string,
): ContrastReport {
  const fg = normalizeHexColor(fgHex) ?? '#000000';
  const bg = normalizeHexColor(bgHex) ?? '#FFFFFF';
  const fgL = relativeLuminance(fg);
  const bgL = relativeLuminance(bg);
  const lighter = Math.max(fgL, bgL);
  const darker = Math.min(fgL, bgL);
  const ratio = (lighter + 0.05) / (darker + 0.05);
  const inverted = fgL > bgL;
  const pcs = bgL > 0 ? (bgL - fgL) / bgL : fgL > 0 ? -1 : 0;

  let status: ContrastStatus;
  if (inverted) {
    status = 'inverted';
  } else if (ratio < 4.5 || pcs < 0.55) {
    status = 'low';
  } else if (ratio < 7 || pcs < 0.75) {
    status = 'borderline';
  } else {
    status = 'pass';
  }

  return {
    ok: status === 'pass',
    foreground: fg,
    background: bg,
    fgLuminance: fgL,
    bgLuminance: bgL,
    ratio,
    pcs,
    inverted,
    status,
  };
}

export type BarcodeLayout = {
  width: number;
  height: number;
  dataX: number;
  dataY: number;
  dataWidth: number;
  barHeight: number;
  guardExtra: number;
  bearerThickness: number;
  textY: number;
  moduleWidth: number;
  quietPx: number;
  fontSize: number;
  bars: { x: number; y: number; width: number; height: number }[];
  texts: { text: string; x: number; y: number; anchor: 'start' | 'middle' | 'end'; fontSize: number }[];
  bearerRects: { x: number; y: number; width: number; height: number }[];
};

/**
 * Computes exact pixel geometry shared identically by the live React SVG preview,
 * downloadable SVG string builder, and Canvas PNG exporter.
 */
export function computeBarcodeLayout(
  encoded: EncodedBarcode,
  options: BarcodeRenderOptions,
): BarcodeLayout {
  const mw = Math.min(MAX_MODULE_WIDTH, Math.max(MIN_MODULE_WIDTH, Math.round(options.moduleWidth)));
  const bh = Math.min(MAX_BAR_HEIGHT, Math.max(MIN_BAR_HEIGHT, Math.round(options.barHeight)));
  const qz = Math.min(MAX_QUIET_ZONE, Math.max(MIN_QUIET_ZONE, Math.round(options.quietZone)));
  const fs = Math.min(MAX_FONT_SIZE, Math.max(MIN_FONT_SIZE, Math.round(options.fontSize)));

  const quietPx = qz * mw;
  const dataWidth = encoded.totalModules * mw;
  const hasBearer = encoded.hasBearerBar && (options.bearerBar !== false);
  const bearerThickness = hasBearer ? Math.max(4, Math.round(mw * 2.5)) : 0;

  const outerPad = hasBearer ? Math.max(4, mw * 2) : 0;

  // EAN/UPC need a slight extra side padding when digits sit outside the start/end guards
  const extraLeft =
    options.showText && (encoded.symbology === 'ean13' || encoded.symbology === 'isbn13' || encoded.symbology === 'upca')
      ? Math.max(0, Math.ceil(fs * 0.9) - quietPx)
      : 0;
  const extraRight =
    options.showText && encoded.symbology === 'upca'
      ? Math.max(0, Math.ceil(fs * 0.9) - quietPx)
      : 0;

  const topPad = Math.max(8, Math.round(mw * 4));
  const dataX = outerPad + bearerThickness + quietPx + extraLeft;
  const dataY = topPad + bearerThickness;

  const guardExtra = encoded.hasGuards ? Math.round(Math.min(12, Math.max(6, bh * 0.14))) : 0;
  const textGap = options.showText ? Math.max(4, Math.round(fs * 0.25)) : 0;
  const textArea = options.showText ? textGap + Math.round(fs * 1.15) : 0;
  const bottomPad = Math.max(8, Math.round(mw * 4));

  const innerBottom = dataY + bh + bearerThickness;
  const height = encoded.hasGuards
    ? dataY + bh + Math.max(guardExtra, textArea) + bottomPad
    : innerBottom + textArea + bottomPad;

  const width = dataX + dataWidth + extraRight + quietPx + bearerThickness + outerPad;

  const bars = encoded.bars.map((bar) => ({
    x: dataX + bar.x * mw,
    y: dataY,
    width: bar.width * mw,
    height: bar.guard ? bh + guardExtra : bh,
  }));

  const textY = encoded.hasGuards
    ? dataY + bh + Math.round(fs * 1.02)
    : innerBottom + textGap + Math.round(fs * 0.88);

  const texts = options.showText
    ? encoded.textSegments.map((seg) => ({
        text: seg.text,
        x: dataX + seg.x * mw,
        y: textY,
        anchor: seg.anchor,
        fontSize: Math.max(9, Math.round(fs * seg.scale)),
      }))
    : [];

  const bearerRects: { x: number; y: number; width: number; height: number }[] = [];
  if (hasBearer) {
    const bx = outerPad;
    const bw = width - 2 * outerPad;
    const frameH = bh + 2 * bearerThickness;
    // Top, bottom, left, right protective frame (GS1 ITF-14 full bearer bar)
    bearerRects.push({ x: bx, y: topPad, width: bw, height: bearerThickness });
    bearerRects.push({ x: bx, y: dataY + bh, width: bw, height: bearerThickness });
    bearerRects.push({ x: bx, y: topPad, width: bearerThickness, height: frameH });
    bearerRects.push({ x: bx + bw - bearerThickness, y: topPad, width: bearerThickness, height: frameH });
  }

  return {
    width,
    height,
    dataX,
    dataY,
    dataWidth,
    barHeight: bh,
    guardExtra,
    bearerThickness,
    textY,
    moduleWidth: mw,
    quietPx,
    fontSize: fs,
    bars,
    texts,
    bearerRects,
  };
}

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

/**
 * Generates a standalone, print-ready SVG string (zero external fonts, zero scripts).
 */
export function buildBarcodeSvg(
  encoded: EncodedBarcode,
  options: BarcodeRenderOptions,
): string {
  const layout = computeBarcodeLayout(encoded, options);
  const scale = options.scale && options.scale > 0 ? options.scale : 1;
  const fg = normalizeHexColor(options.foreground) ?? '#000000';
  const bg = normalizeHexColor(options.background) ?? '#FFFFFF';
  const outW = layout.width * scale;
  const outH = layout.height * scale;

  const lines: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${outW}" height="${outH}" viewBox="0 0 ${layout.width} ${layout.height}" shape-rendering="crispEdges">`,
  ];

  if (!options.transparentBg) {
    lines.push(`  <rect width="${layout.width}" height="${layout.height}" fill="${bg}" />`);
  }

  for (const r of layout.bearerRects) {
    lines.push(`  <rect x="${r.x}" y="${r.y}" width="${r.width}" height="${r.height}" fill="${fg}" />`);
  }

  for (const bar of layout.bars) {
    lines.push(`  <rect x="${bar.x}" y="${bar.y}" width="${bar.width}" height="${bar.height}" fill="${fg}" />`);
  }

  for (const t of layout.texts) {
    lines.push(
      `  <text x="${t.x}" y="${t.y}" fill="${fg}" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="${t.fontSize}" text-anchor="${t.anchor}" font-weight="600">${escapeXml(t.text)}</text>`,
    );
  }

  lines.push('</svg>');
  return lines.join('\n');
}

/**
 * Parses a multi-line batch input (up to 30 non-empty lines) and validates every row.
 */
export function parseBatchInput(
  symbology: BarcodeSymbology,
  rawText: string,
  options: EncodeOptions = {},
): BatchParseResult {
  const lines = rawText
    .split(/\r?\n/)
    .map((line, index) => ({ lineNumber: index + 1, input: line.trim() }))
    .filter((item) => item.input.length > 0);

  if (lines.length === 0) {
    return { ok: false, code: 'batch-empty' };
  }
  if (lines.length > MAX_BATCH_LINES) {
    return { ok: false, code: 'batch-too-many' };
  }

  const rows: BatchRowResult[] = lines.map((item) => ({
    lineNumber: item.lineNumber,
    input: item.input,
    result: encodeBarcode(symbology, item.input, options),
  }));

  let validCount = 0;
  let errorCount = 0;
  for (const row of rows) {
    if (row.result.ok) validCount++;
    else errorCount++;
  }

  return { ok: true, rows, validCount, errorCount };
}

/**
 * Builds a vertically stacked multi-barcode SVG sheet from valid encoded items.
 */
export function buildBatchSvgSheet(
  items: readonly EncodedBarcode[],
  options: BarcodeRenderOptions,
): string {
  if (items.length === 0) return '';
  const scale = options.scale && options.scale > 0 ? options.scale : 1;
  const fg = normalizeHexColor(options.foreground) ?? '#000000';
  const bg = normalizeHexColor(options.background) ?? '#FFFFFF';
  const gap = 16;

  const layouts = items.map((item) => computeBarcodeLayout(item, options));
  const sheetWidth = Math.max(...layouts.map((l) => l.width));
  const sheetHeight =
    layouts.reduce((sum, l) => sum + l.height, 0) + gap * (layouts.length - 1);

  const lines: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${sheetWidth * scale}" height="${sheetHeight * scale}" viewBox="0 0 ${sheetWidth} ${sheetHeight}" shape-rendering="crispEdges">`,
  ];

  if (!options.transparentBg) {
    lines.push(`  <rect width="${sheetWidth}" height="${sheetHeight}" fill="${bg}" />`);
  }

  let yCursor = 0;
  for (const layout of layouts) {
    const xOffset = Math.round((sheetWidth - layout.width) / 2);
    lines.push(`  <g transform="translate(${xOffset}, ${yCursor})">`);
    for (const r of layout.bearerRects) {
      lines.push(`    <rect x="${r.x}" y="${r.y}" width="${r.width}" height="${r.height}" fill="${fg}" />`);
    }
    for (const bar of layout.bars) {
      lines.push(`    <rect x="${bar.x}" y="${bar.y}" width="${bar.width}" height="${bar.height}" fill="${fg}" />`);
    }
    for (const t of layout.texts) {
      lines.push(
        `    <text x="${t.x}" y="${t.y}" fill="${fg}" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="${t.fontSize}" text-anchor="${t.anchor}" font-weight="600">${escapeXml(t.text)}</text>`,
      );
    }
    lines.push('  </g>');
    yCursor += layout.height + gap;
  }

  lines.push('</svg>');
  return lines.join('\n');
}
