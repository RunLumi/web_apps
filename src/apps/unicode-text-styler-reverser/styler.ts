export const MAX_INPUT_LENGTH = 10_000;
export const MAX_ZALGO_INTENSITY = 10;
export const DEFAULT_ZALGO_INTENSITY = 3;
export const DEFAULT_ZALGO_SEED = 2026;
export const DEFAULT_INSPECTOR_LIMIT = 64;

export type StyleCategory = 'reversals' | 'math' | 'sans' | 'decorative';

export type FilterTab = 'all' | StyleCategory;

export type TransformId =
  | 'reverse-chars'
  | 'reverse-words'
  | 'reverse-each-word'
  | 'reverse-lines'
  | 'upside-down-flip'
  | 'upside-down-keep'
  | 'mirror'
  | 'bold'
  | 'italic'
  | 'bold-italic'
  | 'script'
  | 'bold-script'
  | 'fraktur'
  | 'bold-fraktur'
  | 'double-struck'
  | 'sans'
  | 'sans-bold'
  | 'sans-italic'
  | 'sans-bold-italic'
  | 'mono'
  | 'fullwidth'
  | 'circled'
  | 'squared'
  | 'small-caps'
  | 'strikethrough'
  | 'underline'
  | 'double-underline'
  | 'slash-through'
  | 'morse'
  | 'zalgo';

export interface StyleDefinition {
  id: TransformId;
  category: StyleCategory;
  accessibilityWarning: boolean;
  hasBmpExceptions: boolean;
  supportsZalgoControls?: boolean;
}

export interface StyleResult extends StyleDefinition {
  output: string;
}

export interface DestyleResult {
  output: string;
  replacedCount: number;
  removedMarksCount: number;
}

export type AccessibilityRisk = 'none' | 'caution' | 'high';

export interface TextStats {
  graphemes: number;
  codePoints: number;
  utf16Units: number;
  utf8Bytes: number;
  nonWhitespaceCodePoints: number;
  styledMathCount: number;
  combiningOverlayCount: number;
  accessibilityFraction: number;
  accessibilityRisk: AccessibilityRisk;
}

export type CodePointKind =
  | 'ascii'
  | 'styled-math'
  | 'bmp-exception'
  | 'combining'
  | 'other';

export interface CodePointEntry {
  char: string;
  displayChar: string;
  hex: string;
  decimal: number;
  isBmp: boolean;
  kind: CodePointKind;
}

export interface TransformOptions {
  zalgoIntensity?: number;
  zalgoSeed?: number;
}

export const STYLE_DEFINITIONS: readonly StyleDefinition[] = [
  // Reversals & Flips
  { id: 'reverse-chars', category: 'reversals', accessibilityWarning: false, hasBmpExceptions: false },
  { id: 'reverse-words', category: 'reversals', accessibilityWarning: false, hasBmpExceptions: false },
  { id: 'reverse-each-word', category: 'reversals', accessibilityWarning: false, hasBmpExceptions: false },
  { id: 'reverse-lines', category: 'reversals', accessibilityWarning: false, hasBmpExceptions: false },
  { id: 'upside-down-flip', category: 'reversals', accessibilityWarning: true, hasBmpExceptions: false },
  { id: 'upside-down-keep', category: 'reversals', accessibilityWarning: true, hasBmpExceptions: false },
  { id: 'mirror', category: 'reversals', accessibilityWarning: true, hasBmpExceptions: false },
  // Math & Serif
  { id: 'bold', category: 'math', accessibilityWarning: true, hasBmpExceptions: false },
  { id: 'italic', category: 'math', accessibilityWarning: true, hasBmpExceptions: true },
  { id: 'bold-italic', category: 'math', accessibilityWarning: true, hasBmpExceptions: false },
  { id: 'script', category: 'math', accessibilityWarning: true, hasBmpExceptions: true },
  { id: 'bold-script', category: 'math', accessibilityWarning: true, hasBmpExceptions: false },
  { id: 'fraktur', category: 'math', accessibilityWarning: true, hasBmpExceptions: true },
  { id: 'bold-fraktur', category: 'math', accessibilityWarning: true, hasBmpExceptions: false },
  { id: 'double-struck', category: 'math', accessibilityWarning: true, hasBmpExceptions: true },
  // Sans & Mono
  { id: 'sans', category: 'sans', accessibilityWarning: true, hasBmpExceptions: false },
  { id: 'sans-bold', category: 'sans', accessibilityWarning: true, hasBmpExceptions: false },
  { id: 'sans-italic', category: 'sans', accessibilityWarning: true, hasBmpExceptions: false },
  { id: 'sans-bold-italic', category: 'sans', accessibilityWarning: true, hasBmpExceptions: false },
  { id: 'mono', category: 'sans', accessibilityWarning: true, hasBmpExceptions: false },
  { id: 'fullwidth', category: 'sans', accessibilityWarning: true, hasBmpExceptions: false },
  // Decorative & Glitch
  { id: 'circled', category: 'decorative', accessibilityWarning: true, hasBmpExceptions: false },
  { id: 'squared', category: 'decorative', accessibilityWarning: true, hasBmpExceptions: false },
  { id: 'small-caps', category: 'decorative', accessibilityWarning: true, hasBmpExceptions: false },
  { id: 'strikethrough', category: 'decorative', accessibilityWarning: true, hasBmpExceptions: false },
  { id: 'underline', category: 'decorative', accessibilityWarning: true, hasBmpExceptions: false },
  { id: 'double-underline', category: 'decorative', accessibilityWarning: true, hasBmpExceptions: false },
  { id: 'slash-through', category: 'decorative', accessibilityWarning: true, hasBmpExceptions: false },
  { id: 'morse', category: 'decorative', accessibilityWarning: false, hasBmpExceptions: false },
  {
    id: 'zalgo',
    category: 'decorative',
    accessibilityWarning: true,
    hasBmpExceptions: false,
    supportsZalgoControls: true,
  },
];

interface OffsetFontSpec {
  upperBase: number;
  lowerBase: number;
  digitBase?: number;
  exceptions?: Readonly<Record<string, number>>;
}

// Verified against Unicode Mathematical Alphanumeric Symbols (U+1D400–U+1D7FF)
// and Letterlike Symbols (U+2100–U+214F) BMP exceptions.
const OFFSET_FONTS: Readonly<Record<string, OffsetFontSpec>> = {
  bold: {
    upperBase: 0x1d400,
    lowerBase: 0x1d41a,
    digitBase: 0x1d7ce,
  },
  italic: {
    upperBase: 0x1d434,
    lowerBase: 0x1d44e,
    exceptions: {
      h: 0x210e, // PLANCK CONSTANT (ℎ)
    },
  },
  'bold-italic': {
    upperBase: 0x1d468,
    lowerBase: 0x1d482,
  },
  script: {
    upperBase: 0x1d49c,
    lowerBase: 0x1d4b6,
    exceptions: {
      B: 0x212c, // ℬ
      E: 0x2130, // ℰ
      F: 0x2131, // ℱ
      H: 0x210b, // ℋ
      I: 0x2110, // ℐ
      L: 0x2112, // ℒ
      M: 0x2133, // ℳ
      R: 0x211b, // ℛ
      e: 0x212f, // ℯ
      g: 0x210a, // ℊ
      o: 0x2134, // ℴ
    },
  },
  'bold-script': {
    upperBase: 0x1d4d0,
    lowerBase: 0x1d4ea,
  },
  fraktur: {
    upperBase: 0x1d504,
    lowerBase: 0x1d51e,
    exceptions: {
      C: 0x212d, // ℭ
      H: 0x210c, // ℌ
      I: 0x2111, // ℑ
      R: 0x211c, // ℜ
      Z: 0x2128, // ℨ
    },
  },
  'bold-fraktur': {
    upperBase: 0x1d56c,
    lowerBase: 0x1d586,
  },
  'double-struck': {
    upperBase: 0x1d538,
    lowerBase: 0x1d552,
    digitBase: 0x1d7d8,
    exceptions: {
      C: 0x2102, // ℂ
      H: 0x210d, // ℍ
      N: 0x2115, // ℕ
      P: 0x2119, // ℙ
      Q: 0x211a, // ℚ
      R: 0x211d, // ℝ
      Z: 0x2124, // ℤ
    },
  },
  sans: {
    upperBase: 0x1d5a0,
    lowerBase: 0x1d5ba,
    digitBase: 0x1d7e2,
  },
  'sans-bold': {
    upperBase: 0x1d5d4,
    lowerBase: 0x1d5ee,
    digitBase: 0x1d7ec,
  },
  'sans-italic': {
    upperBase: 0x1d608,
    lowerBase: 0x1d622,
  },
  'sans-bold-italic': {
    upperBase: 0x1d63c,
    lowerBase: 0x1d656,
  },
  mono: {
    upperBase: 0x1d670,
    lowerBase: 0x1d68a,
    digitBase: 0x1d7f6,
  },
};

const BMP_EXCEPTION_SET: ReadonlySet<number> = new Set([
  0x210e, // ℎ
  0x212c, // ℬ
  0x2130, // ℰ
  0x2131, // ℱ
  0x210b, // ℋ
  0x2110, // ℐ
  0x2112, // ℒ
  0x2133, // ℳ
  0x211b, // ℛ
  0x212f, // ℯ
  0x210a, // ℊ
  0x2134, // ℴ
  0x212d, // ℭ
  0x210c, // ℌ
  0x2111, // ℑ
  0x211c, // ℜ
  0x2128, // ℨ
  0x2102, // ℂ
  0x210d, // ℍ
  0x2115, // ℕ
  0x2119, // ℙ
  0x211a, // ℚ
  0x211d, // ℝ
  0x2124, // ℤ
]);

const UPSIDE_DOWN_MAP: Readonly<Record<string, string>> = {
  a: 'ɐ',
  b: 'q',
  c: 'ɔ',
  d: 'p',
  e: 'ǝ',
  f: 'ɟ',
  g: 'ƃ',
  h: 'ɥ',
  i: 'ᴉ',
  j: 'ɾ',
  k: 'ʞ',
  l: 'l',
  m: 'ɯ',
  n: 'u',
  o: 'o',
  p: 'd',
  q: 'b',
  r: 'ɹ',
  s: 's',
  t: 'ʇ',
  u: 'n',
  v: 'ʌ',
  w: 'ʍ',
  x: 'x',
  y: 'ʎ',
  z: 'z',
  A: '∀',
  B: 'ᗺ',
  C: 'Ɔ',
  D: 'ᗡ',
  E: 'Ǝ',
  F: 'Ⅎ',
  G: '⅁',
  H: 'H',
  I: 'I',
  J: 'ſ',
  K: '⋊',
  L: '˥',
  M: 'W',
  N: 'N',
  O: 'O',
  P: 'Ԁ',
  Q: 'Ό',
  R: 'ᴚ',
  S: 'S',
  T: '⊥',
  U: '∩',
  V: 'Λ',
  W: 'M',
  X: 'X',
  Y: '⅄',
  Z: 'Z',
  '0': '0',
  '1': 'Ɩ',
  '2': 'Ƨ',
  '3': 'Ɛ',
  '4': 'ᔭ',
  '5': 'ϛ',
  '6': '9',
  '7': 'ㄥ',
  '8': '8',
  '9': '6',
  '.': '˙',
  ',': "'",
  "'": ',',
  '"': '„',
  '`': ',',
  '?': '¿',
  '!': '¡',
  '(': ')',
  ')': '(',
  '[': ']',
  ']': '[',
  '{': '}',
  '}': '{',
  '<': '>',
  '>': '<',
  '&': '⅋',
  '_': '‾',
  ';': '⁏',
  '∴': '∵',
  '∵': '∴',
  '‿': '⁀',
  '⁀': '‿',
};

const MIRROR_MAP: Readonly<Record<string, string>> = {
  a: 'ɒ',
  b: 'd',
  c: 'ɔ',
  d: 'b',
  e: 'ɘ',
  g: 'ǫ',
  h: 'ʜ',
  p: 'q',
  q: 'p',
  r: 'ɿ',
  s: 'ƨ',
  t: 'ƚ',
  z: 'ƹ',
  C: 'Ɔ',
  D: 'ᗡ',
  E: 'Ǝ',
  K: '⋊',
  L: '⅃',
  N: 'И',
  P: 'Ԁ',
  Q: 'Ϙ',
  R: 'Я',
  S: 'Ƨ',
  Z: 'Ƹ',
  '(': ')',
  ')': '(',
  '[': ']',
  ']': '[',
  '{': '}',
  '}': '{',
  '<': '>',
  '>': '<',
  '?': '⸮',
};

const SMALL_CAPS_MAP: Readonly<Record<string, string>> = {
  a: 'ᴀ',
  b: 'ʙ',
  c: 'ᴄ',
  d: 'ᴅ',
  e: 'ᴇ',
  f: 'ꜰ',
  g: 'ɢ',
  h: 'ʜ',
  i: 'ɪ',
  j: 'ᴊ',
  k: 'ᴋ',
  l: 'ʟ',
  m: 'ᴍ',
  n: 'ɴ',
  o: 'ᴏ',
  p: 'ᴘ',
  q: 'ǫ',
  r: 'ʀ',
  s: 'ꜱ',
  t: 'ᴛ',
  u: 'ᴜ',
  v: 'ᴠ',
  w: 'ᴡ',
  x: 'x',
  y: 'ʏ',
  z: 'ᴢ',
};

const MORSE_MAP: Readonly<Record<string, string>> = {
  A: '.-',
  B: '-...',
  C: '-.-.',
  D: '-..',
  E: '.',
  F: '..-.',
  G: '--.',
  H: '....',
  I: '..',
  J: '.---',
  K: '-.-',
  L: '.-..',
  M: '--',
  N: '-.',
  O: '---',
  P: '.--.',
  Q: '--.-',
  R: '.-.',
  S: '...',
  T: '-',
  U: '..-',
  V: '...-',
  W: '.--',
  X: '-..-',
  Y: '-.--',
  Z: '--..',
  '0': '-----',
  '1': '.----',
  '2': '..---',
  '3': '...--',
  '4': '....-',
  '5': '.....',
  '6': '-....',
  '7': '--...',
  '8': '---..',
  '9': '----.',
  '.': '.-.-.-',
  ',': '--..--',
  '?': '..--..',
  "'": '.----.',
  '!': '-.-.--',
  '/': '-..-.',
  '(': '-.--.',
  ')': '-.--.-',
  '&': '.-...',
  ':': '---...',
  ';': '-.-.-.',
  '=': '-...-',
  '+': '.-.-.',
  '-': '-....-',
  '_': '..--.-',
  '"': '.-..-.',
  '$': '...-..-',
  '@': '.--.-.',
};

const ZALGO_UP: readonly string[] = [
  '\u0300', '\u0301', '\u0302', '\u0303', '\u0304', '\u0305', '\u0306', '\u0307',
  '\u0308', '\u0309', '\u030a', '\u030b', '\u030c', '\u030d', '\u030e', '\u030f',
  '\u0310', '\u0311', '\u0312', '\u0313', '\u0314', '\u033d', '\u033e', '\u033f',
  '\u0346', '\u034a', '\u034b', '\u034c', '\u0350', '\u0351', '\u0352', '\u0357',
  '\u035b',
];

const ZALGO_MID: readonly string[] = [
  '\u0334', '\u0335', '\u0336', '\u0337', '\u0338',
];

const ZALGO_DOWN: readonly string[] = [
  '\u0316', '\u0317', '\u0318', '\u0319', '\u031c', '\u031d', '\u031e', '\u031f',
  '\u0320', '\u0323', '\u0324', '\u0325', '\u0326', '\u0327', '\u0328', '\u0329',
  '\u032a', '\u032b', '\u032c', '\u032d', '\u032e', '\u032f', '\u0330', '\u0331',
  '\u0332', '\u0333', '\u0339', '\u033a', '\u033b', '\u033c', '\u0345', '\u0347',
  '\u0348', '\u0349', '\u034d', '\u034e', '\u0353', '\u0354', '\u0355', '\u0356',
];

const OVERLAY_MARKS: ReadonlySet<string> = new Set([
  '\u0332', // combining low line
  '\u0333', // combining double low line
  '\u0334', // combining tilde overlay
  '\u0335', // combining short stroke overlay
  '\u0336', // combining long stroke overlay
  '\u0337', // combining short solidus overlay
  '\u0338', // combining long solidus overlay
]);

const ALL_ZALGO_MARKS: ReadonlySet<string> = new Set([
  ...ZALGO_UP,
  ...ZALGO_MID,
  ...ZALGO_DOWN,
]);

function mapOffsetChar(ch: string, spec: OffsetFontSpec): string {
  const exc = spec.exceptions?.[ch];
  if (exc !== undefined) {
    return String.fromCodePoint(exc);
  }
  const code = ch.charCodeAt(0);
  if (code >= 0x41 && code <= 0x5a) {
    return String.fromCodePoint(spec.upperBase + (code - 0x41));
  }
  if (code >= 0x61 && code <= 0x7a) {
    return String.fromCodePoint(spec.lowerBase + (code - 0x61));
  }
  if (spec.digitBase !== undefined && code >= 0x30 && code <= 0x39) {
    return String.fromCodePoint(spec.digitBase + (code - 0x30));
  }
  return ch;
}

function applyOffsetFont(text: string, spec: OffsetFontSpec): string {
  let out = '';
  for (const ch of text) {
    out += mapOffsetChar(ch, spec);
  }
  return out;
}

function applyFullwidth(text: string): string {
  let out = '';
  for (const ch of text) {
    const code = ch.codePointAt(0)!;
    if (code === 0x20) {
      out += '\u3000';
    } else if (code >= 0x21 && code <= 0x7e) {
      out += String.fromCodePoint(code + 0xfee0);
    } else {
      out += ch;
    }
  }
  return out;
}

function applyCircled(text: string): string {
  let out = '';
  for (const ch of text) {
    const code = ch.codePointAt(0)!;
    if (code >= 0x41 && code <= 0x5a) {
      out += String.fromCodePoint(0x24b6 + (code - 0x41));
    } else if (code >= 0x61 && code <= 0x7a) {
      out += String.fromCodePoint(0x24d0 + (code - 0x61));
    } else if (code === 0x30) {
      out += '\u24ea'; // ⓪
    } else if (code >= 0x31 && code <= 0x39) {
      out += String.fromCodePoint(0x2460 + (code - 0x31));
    } else {
      out += ch;
    }
  }
  return out;
}

function applySquared(text: string): string {
  let out = '';
  for (const ch of text) {
    const code = ch.codePointAt(0)!;
    if (code >= 0x41 && code <= 0x5a) {
      out += String.fromCodePoint(0x1f130 + (code - 0x41));
    } else if (code >= 0x61 && code <= 0x7a) {
      out += String.fromCodePoint(0x1f130 + (code - 0x61));
    } else {
      out += ch;
    }
  }
  return out;
}

function applySmallCaps(text: string): string {
  let out = '';
  for (const ch of text) {
    out += SMALL_CAPS_MAP[ch] ?? ch;
  }
  return out;
}

function applyCombiningOverlay(text: string, mark: string): string {
  const graphemes = splitGraphemes(text);
  let out = '';
  for (const g of graphemes) {
    if (/^\s+$/u.test(g)) {
      out += g;
    } else {
      out += g + mark;
    }
  }
  return out;
}

function applyMorse(text: string): string {
  return text
    .split(/\r?\n/)
    .map((line) =>
      line
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .map((word) => {
          const letters: string[] = [];
          for (const ch of word.toUpperCase()) {
            const code = MORSE_MAP[ch];
            letters.push(code ?? ch);
          }
          return letters.join(' ');
        })
        .join(' / '),
    )
    .join('\n');
}

function createMulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clampZalgoIntensity(intensity: number): number {
  if (!Number.isFinite(intensity)) return DEFAULT_ZALGO_INTENSITY;
  return Math.max(0, Math.min(MAX_ZALGO_INTENSITY, Math.round(intensity)));
}

export function applyZalgo(
  text: string,
  intensity = DEFAULT_ZALGO_INTENSITY,
  seed = DEFAULT_ZALGO_SEED,
): string {
  const bounded = clampZalgoIntensity(intensity);
  if (bounded === 0 || !text) return text;
  const rng = createMulberry32(seed);
  const midMax = Math.min(2, Math.floor(bounded / 3));
  const graphemes = splitGraphemes(text);
  let out = '';

  for (const g of graphemes) {
    out += g;
    if (/^\s+$/u.test(g)) continue;

    const upCount = 1 + Math.floor(rng() * bounded);
    const downCount = 1 + Math.floor(rng() * bounded);
    const midCount = midMax > 0 ? Math.floor(rng() * (midMax + 1)) : 0;

    for (let i = 0; i < upCount; i++) {
      out += ZALGO_UP[Math.floor(rng() * ZALGO_UP.length)];
    }
    for (let i = 0; i < midCount; i++) {
      out += ZALGO_MID[Math.floor(rng() * ZALGO_MID.length)];
    }
    for (let i = 0; i < downCount; i++) {
      out += ZALGO_DOWN[Math.floor(rng() * ZALGO_DOWN.length)];
    }
  }
  return out;
}

export function splitGraphemes(text: string): string[] {
  if (!text) return [];
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
    return Array.from(segmenter.segment(text), (part) => part.segment);
  }
  return Array.from(text);
}

function mapGraphemes(text: string, table: Readonly<Record<string, string>>): string[] {
  return splitGraphemes(text).map((g) => table[g] ?? g);
}

export function assertWithinLimit(text: string): void {
  if (text.length > MAX_INPUT_LENGTH) {
    throw new RangeError(`Input exceeds maximum length of ${MAX_INPUT_LENGTH} UTF-16 code units.`);
  }
}

export function transformText(
  text: string,
  id: TransformId,
  options: TransformOptions = {},
): string {
  assertWithinLimit(text);
  if (!text) return '';

  switch (id) {
    case 'reverse-chars':
      return splitGraphemes(text).reverse().join('');
    case 'reverse-words':
      return text
        .split(/(\r\n|\r|\n)/)
        .map((segment) => {
          if (segment === '\r\n' || segment === '\r' || segment === '\n') return segment;
          const match = segment.match(/^(\s*)([\s\S]*?)(\s*)$/);
          if (!match || !match[2]) return segment;
          const [, lead, body, trail] = match;
          const parts = body.split(/(\s+)/);
          const words = parts.filter((_, idx) => idx % 2 === 0).reverse();
          let wi = 0;
          const rebuilt = parts
            .map((part, idx) => (idx % 2 === 0 ? words[wi++] : part))
            .join('');
          return lead + rebuilt + trail;
        })
        .join('');
    case 'reverse-each-word':
      return text.replace(/\S+/gu, (word) => splitGraphemes(word).reverse().join(''));
    case 'reverse-lines':
      return text.split(/\r?\n/).reverse().join('\n');
    case 'upside-down-flip':
      return mapGraphemes(text, UPSIDE_DOWN_MAP).reverse().join('');
    case 'upside-down-keep':
      return mapGraphemes(text, UPSIDE_DOWN_MAP).join('');
    case 'mirror':
      return mapGraphemes(text, MIRROR_MAP).reverse().join('');
    case 'bold':
    case 'italic':
    case 'bold-italic':
    case 'script':
    case 'bold-script':
    case 'fraktur':
    case 'bold-fraktur':
    case 'double-struck':
    case 'sans':
    case 'sans-bold':
    case 'sans-italic':
    case 'sans-bold-italic':
    case 'mono':
      return applyOffsetFont(text, OFFSET_FONTS[id]);
    case 'fullwidth':
      return applyFullwidth(text);
    case 'circled':
      return applyCircled(text);
    case 'squared':
      return applySquared(text);
    case 'small-caps':
      return applySmallCaps(text);
    case 'strikethrough':
      return applyCombiningOverlay(text, '\u0336');
    case 'underline':
      return applyCombiningOverlay(text, '\u0332');
    case 'double-underline':
      return applyCombiningOverlay(text, '\u0333');
    case 'slash-through':
      return applyCombiningOverlay(text, '\u0338');
    case 'morse':
      return applyMorse(text);
    case 'zalgo':
      return applyZalgo(
        text,
        options.zalgoIntensity ?? DEFAULT_ZALGO_INTENSITY,
        options.zalgoSeed ?? DEFAULT_ZALGO_SEED,
      );
  }
}

export function generateAllStyles(
  text: string,
  options: TransformOptions = {},
): StyleResult[] {
  assertWithinLimit(text);
  return STYLE_DEFINITIONS.map((def) => ({
    ...def,
    output: text ? transformText(text, def.id, options) : '',
  }));
}

// Build exact reverse lookup table for Unicode-to-ASCII de-styling.
const DESTYLE_MAP: ReadonlyMap<string, string> = (() => {
  const map = new Map<string, string>();
  const setIfAbsent = (styled: string, plain: string) => {
    if (styled !== plain && !map.has(styled)) {
      map.set(styled, plain);
    }
  };

  // Mathematical alphanumeric & BMP Letterlike exceptions (highest priority).
  for (const spec of Object.values(OFFSET_FONTS)) {
    for (let i = 0; i < 26; i++) {
      const upper = String.fromCharCode(0x41 + i);
      const lower = String.fromCharCode(0x61 + i);
      setIfAbsent(mapOffsetChar(upper, spec), upper);
      setIfAbsent(mapOffsetChar(lower, spec), lower);
    }
    if (spec.digitBase !== undefined) {
      for (let d = 0; d < 10; d++) {
        const digit = String.fromCharCode(0x30 + d);
        setIfAbsent(mapOffsetChar(digit, spec), digit);
      }
    }
  }

  // Fullwidth ASCII + ideographic space.
  setIfAbsent('\u3000', ' ');
  for (let code = 0x21; code <= 0x7e; code++) {
    setIfAbsent(String.fromCodePoint(code + 0xfee0), String.fromCharCode(code));
  }

  // Circled (Bubble) letters and digits.
  for (let i = 0; i < 26; i++) {
    setIfAbsent(String.fromCodePoint(0x24b6 + i), String.fromCharCode(0x41 + i));
    setIfAbsent(String.fromCodePoint(0x24d0 + i), String.fromCharCode(0x61 + i));
  }
  setIfAbsent('\u24ea', '0');
  for (let d = 1; d <= 9; d++) {
    setIfAbsent(String.fromCodePoint(0x2460 + (d - 1)), String(d));
  }

  // Squared uppercase letters.
  for (let i = 0; i < 26; i++) {
    setIfAbsent(String.fromCodePoint(0x1f130 + i), String.fromCharCode(0x41 + i));
  }

  // Small caps.
  for (const [plain, styled] of Object.entries(SMALL_CAPS_MAP)) {
    setIfAbsent(styled, plain);
  }

  return map;
})();

function isCombiningMark(ch: string): boolean {
  const code = ch.codePointAt(0)!;
  return (code >= 0x0300 && code <= 0x036f) || /\p{M}/u.test(ch);
}

export function destyleText(text: string): DestyleResult {
  assertWithinLimit(text);
  if (!text) return { output: '', replacedCount: 0, removedMarksCount: 0 };

  let replacedCount = 0;
  let removedMarksCount = 0;
  const graphemes = splitGraphemes(text);
  let output = '';

  for (const g of graphemes) {
    const cps = Array.from(g);
    let zalgoMarkCount = 0;
    let totalMarkCount = 0;

    for (const ch of cps) {
      if (isCombiningMark(ch)) {
        totalMarkCount++;
        if (ALL_ZALGO_MARKS.has(ch)) zalgoMarkCount++;
      }
    }

    // Preserve Vietnamese diacritics (at most 2 combining marks per grapheme),
    // while cleanly removing decorative overlays and zalgo clusters (>= 3 marks).
    const stripZalgoCluster = totalMarkCount >= 3 && zalgoMarkCount >= 2;

    for (const ch of cps) {
      if (OVERLAY_MARKS.has(ch)) {
        removedMarksCount++;
        continue;
      }
      if (stripZalgoCluster && ALL_ZALGO_MARKS.has(ch)) {
        removedMarksCount++;
        continue;
      }

      const mapped = DESTYLE_MAP.get(ch);
      if (mapped !== undefined) {
        output += mapped;
        replacedCount++;
        continue;
      }

      // Secondary NFKC fallback strictly limited to Unicode math/letterlike/fullwidth blocks.
      const code = ch.codePointAt(0)!;
      if (
        (code >= 0x1d400 && code <= 0x1d7ff) ||
        (code >= 0x2100 && code <= 0x214f) ||
        (code >= 0xff00 && code <= 0xffef)
      ) {
        const norm = ch.normalize('NFKC');
        if (norm !== ch && /^[\x20-\x7e]+$/.test(norm)) {
          output += norm;
          replacedCount++;
          continue;
        }
      }

      output += ch;
    }
  }

  return { output, replacedCount, removedMarksCount };
}

export function isStyledMathCodePoint(code: number): boolean {
  return (code >= 0x1d400 && code <= 0x1d7ff) || BMP_EXCEPTION_SET.has(code);
}

export function getUtf8ByteLength(text: string): number {
  if (!text) return 0;
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(text).byteLength;
  }
  let bytes = 0;
  for (const ch of text) {
    const code = ch.codePointAt(0)!;
    if (code <= 0x7f) bytes += 1;
    else if (code <= 0x7ff) bytes += 2;
    else if (code <= 0xffff) bytes += 3;
    else bytes += 4;
  }
  return bytes;
}

export function getTextStats(text: string): TextStats {
  const graphemes = splitGraphemes(text).length;
  const codePointsArr = Array.from(text);
  const codePoints = codePointsArr.length;
  const utf16Units = text.length;
  const utf8Bytes = getUtf8ByteLength(text);

  let nonWhitespaceCodePoints = 0;
  let styledMathCount = 0;
  let combiningOverlayCount = 0;

  for (const ch of codePointsArr) {
    const code = ch.codePointAt(0)!;
    if (/\s/u.test(ch)) continue;
    nonWhitespaceCodePoints++;
    if (isStyledMathCodePoint(code)) styledMathCount++;
    if (OVERLAY_MARKS.has(ch)) combiningOverlayCount++;
  }

  const flagged = styledMathCount + combiningOverlayCount;
  const accessibilityFraction =
    nonWhitespaceCodePoints > 0 ? Math.min(1, flagged / nonWhitespaceCodePoints) : 0;

  let accessibilityRisk: AccessibilityRisk = 'none';
  if (flagged > 0) {
    accessibilityRisk = accessibilityFraction >= 0.2 || flagged >= 6 ? 'high' : 'caution';
  }

  return {
    graphemes,
    codePoints,
    utf16Units,
    utf8Bytes,
    nonWhitespaceCodePoints,
    styledMathCount,
    combiningOverlayCount,
    accessibilityFraction,
    accessibilityRisk,
  };
}

export function formatCodePointHex(code: number): string {
  return 'U+' + code.toString(16).toUpperCase().padStart(4, '0');
}

export function inspectCodePoints(
  text: string,
  limit = DEFAULT_INSPECTOR_LIMIT,
): CodePointEntry[] {
  const result: CodePointEntry[] = [];
  const boundedLimit = Math.max(1, Math.min(256, Math.round(limit)));
  let count = 0;

  for (const ch of text) {
    if (count >= boundedLimit) break;
    const code = ch.codePointAt(0)!;
    let kind: CodePointKind = 'other';
    if (BMP_EXCEPTION_SET.has(code)) {
      kind = 'bmp-exception';
    } else if (code >= 0x1d400 && code <= 0x1d7ff) {
      kind = 'styled-math';
    } else if (isCombiningMark(ch)) {
      kind = 'combining';
    } else if (code <= 0x7f) {
      kind = 'ascii';
    }

    const displayChar =
      code === 0x20
        ? '␣'
        : code === 0x0a
          ? '↵'
          : code === 0x09
            ? '⇥'
            : kind === 'combining'
              ? '◌' + ch
              : ch;

    result.push({
      char: ch,
      displayChar,
      hex: formatCodePointHex(code),
      decimal: code,
      isBmp: code <= 0xffff,
      kind,
    });
    count++;
  }

  return result;
}
