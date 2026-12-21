export const MAX_INPUT_CODE_UNITS = 8000;

export type InspectorErrorCode = 'input-too-large';

export class InspectorError extends Error {
  readonly code: InspectorErrorCode;

  constructor(code: InspectorErrorCode) {
    super(code);
    this.name = 'InspectorError';
    this.code = code;
  }
}

export type PresetId =
  | 'showcase'
  | 'emoji-flags'
  | 'vn-normalization'
  | 'bidi-trojan'
  | 'homoglyph-spoof';

export type PresetDefinition = {
  id: PresetId;
  text: string;
};

export const SHOWCASE_TEXT = 'Ti\u1EBFng Vi\u1EC7t\u200B \u{1F468}\u200D\u{1F469}\u200D\u{1F467}\u200D\u{1F466} \u{1F680} \u{1F1FB}\u{1F1F3}';

export const PRESETS: readonly PresetDefinition[] = [
  {
    id: 'showcase',
    text: SHOWCASE_TEXT,
  },
  {
    id: 'emoji-flags',
    text: '\u{1F468}\u200D\u{1F4BB} \u{1F469}\u200D\u{1F469}\u200D\u{1F467}\u200D\u{1F466} \u{1F3F3}\uFE0F\u200D\u{1F308} \u{1F1FB}\u{1F1F3} \u{1F1EF}\u{1F1F5} \u{1F44D}\u{1F3FD} \u{1F680}',
  },
  {
    id: 'vn-normalization',
    text: 'Ti\u1EBFng Vi\u1EC7t | ' + 'Ti\u1EBFng Vi\u1EC7t'.normalize('NFD'),
  },
  {
    id: 'bidi-trojan',
    text: 'const role = \u202E"user"\u2066 // check \u2069\u200B"admin";',
  },
  {
    id: 'homoglyph-spoof',
    text: 'p\u0430yp\u0430l.com \u2014 \u0430dmin@runlumi.\u0430\u0440\u0440',
  },
];

export type SecurityKind =
  | 'zwsp'
  | 'zwnj'
  | 'zwj'
  | 'bom'
  | 'shy'
  | 'wj'
  | 'cgj'
  | 'vs'
  | 'tag'
  | 'invisible-math'
  | 'bidi-override'
  | 'exotic-space'
  | 'control'
  | 'lone-surrogate'
  | 'homoglyph'
  | 'combining-mark';

export type SecuritySeverity = 'info' | 'warning' | 'critical';

export type RiskLevel = 'clean' | 'info' | 'warning' | 'critical';

export type CharCategory =
  | 'control'
  | 'format'
  | 'space'
  | 'mark'
  | 'letter'
  | 'number'
  | 'punct'
  | 'symbol'
  | 'emoji'
  | 'surrogate'
  | 'other';

export type ScriptId =
  | 'latin'
  | 'cyrillic'
  | 'greek'
  | 'arabic'
  | 'hebrew'
  | 'han'
  | 'hiragana'
  | 'katakana'
  | 'hangul'
  | 'thai'
  | 'common'
  | 'inherited'
  | 'other';

export type BlockId =
  | 'ascii-control'
  | 'basic-latin'
  | 'latin-1'
  | 'latin-ext-a'
  | 'latin-ext-b'
  | 'latin-ext-add'
  | 'combining'
  | 'greek'
  | 'cyrillic'
  | 'hebrew'
  | 'arabic'
  | 'devanagari'
  | 'thai'
  | 'general-punct'
  | 'currency'
  | 'letterlike'
  | 'arrows'
  | 'math-ops'
  | 'misc-symbols'
  | 'dingbats'
  | 'cjk-punct'
  | 'hiragana'
  | 'katakana'
  | 'cjk-unified'
  | 'hangul'
  | 'variation-selectors'
  | 'bom-specials'
  | 'surrogates'
  | 'private-use'
  | 'regional-indicators'
  | 'emoji-pictographs'
  | 'emoji-emoticons'
  | 'emoji-transport'
  | 'emoji-supplement'
  | 'skin-tones'
  | 'tags'
  | 'other';

export type EscapeSet = {
  js: string;
  python: string;
  css: string;
  htmlHex: string;
  htmlDec: string;
  json: string;
};

export type CodePointInfo = {
  index: number;
  char: string;
  codePoint: number;
  hex: string;
  decimal: number;
  utf8Bytes: number[];
  utf8Hex: string;
  utf16Units: number[];
  utf16Hex: string;
  isSurrogatePair: boolean;
  isLoneSurrogate: boolean;
  block: BlockId;
  category: CharCategory;
  script: ScriptId;
  flags: SecurityKind[];
  badge: string | null;
  lookalikeLatin: string | null;
  isEmojiZwjPart: boolean;
  isInvisible: boolean;
  escapes: {
    js: string;
    python: string;
    css: string;
    htmlHex: string;
    htmlDec: string;
  };
};

export type GraphemeInfo = {
  index: number;
  segment: string;
  codeUnitStart: number;
  codeUnitLength: number;
  codePoints: CodePointInfo[];
  utf8Bytes: number[];
  utf8Hex: string;
  utf16Units: number[];
  utf16Hex: string;
  hasSurrogatePair: boolean;
  hasLoneSurrogate: boolean;
  isZwjSequence: boolean;
  isFlagSequence: boolean;
  isCombiningSequence: boolean;
  hasAnomaly: boolean;
  isInvisibleOnly: boolean;
  isNonAscii: boolean;
  flags: SecurityKind[];
  primaryBlock: BlockId;
  primaryCategory: CharCategory;
  displayBadge: string | null;
  escapes: {
    js: string;
    css: string;
    htmlHex: string;
  };
};

export type SecurityFinding = {
  kind: SecurityKind;
  severity: SecuritySeverity;
  count: number;
  sampleCodePoints: string[];
};

export type NormalizationForm = 'NFC' | 'NFD' | 'NFKC' | 'NFKD';

export type NormalizationRow = {
  form: NormalizationForm;
  text: string;
  graphemes: number;
  codePoints: number;
  utf16Units: number;
  utf8Bytes: number;
  matchesInput: boolean;
  deltaBytes: number;
  deltaCodePoints: number;
};

export type InspectionStats = {
  graphemes: number;
  codePoints: number;
  utf16Units: number;
  utf8Bytes: number;
  asciiCount: number;
  nonAsciiCount: number;
  surrogatePairCount: number;
  loneSurrogateCount: number;
  combiningMarkCount: number;
  invisibleCount: number;
  bidiCount: number;
  exoticSpaceCount: number;
  homoglyphCount: number;
  hasMixedScripts: boolean;
  zwjSequenceCount: number;
  flagSequenceCount: number;
  avgBytesPerGrapheme: number;
  lengthMismatch: boolean;
};

export type StripOptions = {
  normalizeExoticSpaces?: boolean;
  replaceHomoglyphs?: boolean;
  stripCombiningMarks?: boolean;
};

export type StripResult = {
  cleaned: string;
  removedCount: number;
  normalizedSpacesCount: number;
  replacedHomoglyphsCount: number;
};

export type InspectionResult = {
  input: string;
  graphemes: GraphemeInfo[];
  codePoints: CodePointInfo[];
  stats: InspectionStats;
  findings: SecurityFinding[];
  riskLevel: RiskLevel;
  normalization: NormalizationRow[];
  escapes: EscapeSet;
  cleanedPreview: StripResult;
};

// Confusable Cyrillic & Greek lookalikes mapped to ASCII Latin characters
const HOMOGLYPH_TO_LATIN: ReadonlyMap<number, string> = new Map<number, string>([
  // Cyrillic uppercase
  [0x0410, 'A'],
  [0x0412, 'B'],
  [0x0421, 'C'],
  [0x0415, 'E'],
  [0x041d, 'H'],
  [0x0406, 'I'],
  [0x0408, 'J'],
  [0x041a, 'K'],
  [0x041c, 'M'],
  [0x041e, 'O'],
  [0x0420, 'P'],
  [0x0405, 'S'],
  [0x0422, 'T'],
  [0x0425, 'X'],
  [0x0423, 'Y'],
  // Cyrillic lowercase
  [0x0430, 'a'],
  [0x0441, 'c'],
  [0x0435, 'e'],
  [0x0456, 'i'],
  [0x0458, 'j'],
  [0x043e, 'o'],
  [0x0440, 'p'],
  [0x0455, 's'],
  [0x0445, 'x'],
  [0x0443, 'y'],
  [0x0433, 'r'],
  [0x043a, 'k'],
  [0x0454, 'e'],
  [0x04bb, 'h'],
  [0x0501, 'd'],
  [0x051b, 'q'],
  [0x051d, 'w'],
  // Greek uppercase
  [0x0391, 'A'],
  [0x0392, 'B'],
  [0x0395, 'E'],
  [0x0396, 'Z'],
  [0x0397, 'H'],
  [0x0399, 'I'],
  [0x039a, 'K'],
  [0x039c, 'M'],
  [0x039d, 'N'],
  [0x039f, 'O'],
  [0x03a1, 'P'],
  [0x03a4, 'T'],
  [0x03a5, 'Y'],
  [0x03a7, 'X'],
  // Greek lowercase
  [0x03b1, 'a'],
  [0x03b9, 'i'],
  [0x03ba, 'k'],
  [0x03bd, 'v'],
  [0x03bf, 'o'],
  [0x03c1, 'p'],
  [0x03c5, 'u'],
]);

const SPECIAL_BADGES: ReadonlyMap<number, string> = new Map<number, string>([
  [0x0000, 'NUL'],
  [0x0007, 'BEL'],
  [0x0008, 'BS'],
  [0x0009, 'TAB'],
  [0x000a, 'LF'],
  [0x000b, 'VT'],
  [0x000c, 'FF'],
  [0x000d, 'CR'],
  [0x001b, 'ESC'],
  [0x0020, 'SP'],
  [0x007f, 'DEL'],
  [0x00a0, 'NBSP'],
  [0x00ad, 'SHY'],
  [0x034f, 'CGJ'],
  [0x061c, 'ALM'],
  [0x1680, 'OSPM'],
  [0x180e, 'MVS'],
  [0x2000, 'NQSP'],
  [0x2001, 'MQSP'],
  [0x2002, 'ENSP'],
  [0x2003, 'EMSP'],
  [0x2004, '3/M'],
  [0x2005, '4/M'],
  [0x2006, '6/M'],
  [0x2007, 'FSP'],
  [0x2008, 'PSP'],
  [0x2009, 'THSP'],
  [0x200a, 'HSP'],
  [0x200b, 'ZWSP'],
  [0x200c, 'ZWNJ'],
  [0x200d, 'ZWJ'],
  [0x200e, 'LRM'],
  [0x200f, 'RLM'],
  [0x2028, 'LSEP'],
  [0x2029, 'PSEP'],
  [0x202a, 'LRE'],
  [0x202b, 'RLE'],
  [0x202c, 'PDF'],
  [0x202d, 'LRO'],
  [0x202e, 'RLO'],
  [0x202f, 'NNBSP'],
  [0x205f, 'MMSP'],
  [0x2060, 'WJ'],
  [0x2061, 'FA'],
  [0x2062, 'IT'],
  [0x2063, 'IS'],
  [0x2064, 'IP'],
  [0x2066, 'LRI'],
  [0x2067, 'RLI'],
  [0x2068, 'FSI'],
  [0x2069, 'PDI'],
  [0x3000, 'IDSP'],
  [0xfeff, 'BOM'],
]);

function formatHexCode(cp: number): string {
  return 'U+' + cp.toString(16).toUpperCase().padStart(4, '0');
}

function formatByteHex(bytes: number[]): string {
  return bytes.map((b) => b.toString(16).toUpperCase().padStart(2, '0')).join(' ');
}

function formatUtf16Hex(units: number[]): string {
  return units.map((u) => u.toString(16).toUpperCase().padStart(4, '0')).join(' ');
}

function isHighSurrogate(unit: number): boolean {
  return unit >= 0xd800 && unit <= 0xdbff;
}

function isLowSurrogate(unit: number): boolean {
  return unit >= 0xdc00 && unit <= 0xdfff;
}

function isCombiningCodePoint(cp: number): boolean {
  return (
    (cp >= 0x0300 && cp <= 0x036f) ||
    (cp >= 0x1ab0 && cp <= 0x1aff) ||
    (cp >= 0x1dc0 && cp <= 0x1dff) ||
    (cp >= 0x20d0 && cp <= 0x20ff) ||
    (cp >= 0xfe20 && cp <= 0xfe2f)
  );
}

function isVariationSelector(cp: number): boolean {
  return (cp >= 0xfe00 && cp <= 0xfe0f) || (cp >= 0xe0100 && cp <= 0xe01ef);
}

function isRegionalIndicator(cp: number): boolean {
  return cp >= 0x1f1e6 && cp <= 0x1f1ff;
}

function isSkinToneModifier(cp: number): boolean {
  return cp >= 0x1f3fb && cp <= 0x1f3ff;
}

function isBidiControl(cp: number): boolean {
  return (
    cp === 0x061c ||
    cp === 0x200e ||
    cp === 0x200f ||
    (cp >= 0x202a && cp <= 0x202e) ||
    (cp >= 0x2066 && cp <= 0x2069)
  );
}

function isExoticSpace(cp: number): boolean {
  return (
    cp === 0x00a0 ||
    cp === 0x1680 ||
    (cp >= 0x2000 && cp <= 0x200a) ||
    cp === 0x2028 ||
    cp === 0x2029 ||
    cp === 0x202f ||
    cp === 0x205f ||
    cp === 0x3000
  );
}

function isC0OrC1Control(cp: number): boolean {
  return (
    (cp >= 0x0000 && cp <= 0x0008) ||
    cp === 0x000b ||
    cp === 0x000c ||
    (cp >= 0x000e && cp <= 0x001f) ||
    (cp >= 0x007f && cp <= 0x009f)
  );
}

function isTagChar(cp: number): boolean {
  return cp >= 0xe0000 && cp <= 0xe007f;
}

function isEmojiLike(cp: number): boolean {
  return (
    (cp >= 0x2600 && cp <= 0x27bf) ||
    (cp >= 0x1f000 && cp <= 0x1f02f) ||
    (cp >= 0x1f1e6 && cp <= 0x1f1ff) ||
    (cp >= 0x1f300 && cp <= 0x1f5ff) ||
    (cp >= 0x1f600 && cp <= 0x1f64f) ||
    (cp >= 0x1f680 && cp <= 0x1f6ff) ||
    (cp >= 0x1f700 && cp <= 0x1f77f) ||
    (cp >= 0x1f900 && cp <= 0x1f9ff) ||
    (cp >= 0x1fa70 && cp <= 0x1faff) ||
    cp === 0x2764 ||
    cp === 0x2b50 ||
    cp === 0x23f0 ||
    cp === 0x23f3
  );
}

/**
 * Pure JS UTF-8 encoder for a single Unicode scalar value (or lone surrogate -> U+FFFD).
 */
export function encodeCodePointUtf8(cp: number): number[] {
  if (cp >= 0xd800 && cp <= 0xdfff) {
    // Lone surrogates are invalid in UTF-8 and replaced with U+FFFD (EF BF BD)
    return [0xef, 0xbf, 0xbd];
  }
  if (cp <= 0x7f) {
    return [cp];
  }
  if (cp <= 0x7ff) {
    return [0xc0 | (cp >> 6), 0x80 | (cp & 0x3f)];
  }
  if (cp <= 0xffff) {
    return [0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f)];
  }
  if (cp <= 0x10ffff) {
    return [
      0xf0 | (cp >> 18),
      0x80 | ((cp >> 12) & 0x3f),
      0x80 | ((cp >> 6) & 0x3f),
      0x80 | (cp & 0x3f),
    ];
  }
  return [0xef, 0xbf, 0xbd];
}

export function encodeUtf8Bytes(text: string): number[] {
  const bytes: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const unit = text.charCodeAt(i);
    if (isHighSurrogate(unit) && i + 1 < text.length) {
      const next = text.charCodeAt(i + 1);
      if (isLowSurrogate(next)) {
        const cp = ((unit - 0xd800) << 10) + (next - 0xdc00) + 0x10000;
        bytes.push(...encodeCodePointUtf8(cp));
        i++;
        continue;
      }
    }
    bytes.push(...encodeCodePointUtf8(unit));
  }
  return bytes;
}

export function utf8ByteLength(text: string): number {
  let len = 0;
  for (let i = 0; i < text.length; i++) {
    const unit = text.charCodeAt(i);
    if (isHighSurrogate(unit) && i + 1 < text.length) {
      const next = text.charCodeAt(i + 1);
      if (isLowSurrogate(next)) {
        len += 4;
        i++;
        continue;
      }
    }
    if (unit >= 0xd800 && unit <= 0xdfff) {
      len += 3;
    } else if (unit <= 0x7f) {
      len += 1;
    } else if (unit <= 0x7ff) {
      len += 2;
    } else {
      len += 3;
    }
  }
  return len;
}

/**
 * Segments text into extended grapheme clusters using Intl.Segmenter,
 * with a deterministic pure-JS fallback when Intl.Segmenter is unavailable.
 */
export function segmentGraphemes(text: string): string[] {
  if (!text) return [];
  const intlAny = Intl as unknown as {
    Segmenter?: new (
      locales?: string | string[],
      options?: { granularity: 'grapheme' },
    ) => { segment: (input: string) => Iterable<{ segment: string }> };
  };
  if (typeof intlAny.Segmenter === 'function') {
    const segmenter = new intlAny.Segmenter(undefined, { granularity: 'grapheme' });
    const out: string[] = [];
    for (const part of segmenter.segment(text)) {
      out.push(part.segment);
    }
    return out;
  }
  // Fallback clustering for environments without Intl.Segmenter
  const chars = Array.from(text);
  const clusters: string[] = [];
  let i = 0;
  while (i < chars.length) {
    let cluster = chars[i];
    const firstCp = chars[i].codePointAt(0) ?? 0;
    i++;
    while (i < chars.length) {
      const nextCp = chars[i].codePointAt(0) ?? 0;
      const prevCp = Array.from(cluster).at(-1)?.codePointAt(0) ?? 0;
      if (
        isCombiningCodePoint(nextCp) ||
        isVariationSelector(nextCp) ||
        isSkinToneModifier(nextCp) ||
        nextCp === 0x200d ||
        prevCp === 0x200d ||
        (isRegionalIndicator(firstCp) && isRegionalIndicator(nextCp) && Array.from(cluster).length === 1)
      ) {
        cluster += chars[i];
        i++;
      } else {
        break;
      }
    }
    clusters.push(cluster);
  }
  return clusters;
}

export function countCodePoints(text: string): number {
  let count = 0;
  for (let i = 0; i < text.length; i++) {
    const unit = text.charCodeAt(i);
    if (isHighSurrogate(unit) && i + 1 < text.length && isLowSurrogate(text.charCodeAt(i + 1))) {
      i++;
    }
    count++;
  }
  return count;
}

export function detectBlock(cp: number): BlockId {
  if (cp >= 0xd800 && cp <= 0xdfff) return 'surrogates';
  if (cp <= 0x001f || cp === 0x007f) return 'ascii-control';
  if (cp <= 0x007f) return 'basic-latin';
  if (cp <= 0x00ff) return 'latin-1';
  if (cp <= 0x017f) return 'latin-ext-a';
  if (cp <= 0x024f) return 'latin-ext-b';
  if (
    (cp >= 0x0300 && cp <= 0x036f) ||
    (cp >= 0x1ab0 && cp <= 0x1aff) ||
    (cp >= 0x1dc0 && cp <= 0x1dff) ||
    (cp >= 0x20d0 && cp <= 0x20ff) ||
    (cp >= 0xfe20 && cp <= 0xfe2f)
  ) {
    return 'combining';
  }
  if (cp >= 0x0370 && cp <= 0x03ff) return 'greek';
  if (cp >= 0x0400 && cp <= 0x052f) return 'cyrillic';
  if (cp >= 0x0590 && cp <= 0x05ff) return 'hebrew';
  if (cp >= 0x0600 && cp <= 0x06ff) return 'arabic';
  if (cp >= 0x0900 && cp <= 0x097f) return 'devanagari';
  if (cp >= 0x0e00 && cp <= 0x0e7f) return 'thai';
  if (cp >= 0x1e00 && cp <= 0x1eff) return 'latin-ext-add';
  if (cp >= 0x2000 && cp <= 0x206f) return 'general-punct';
  if (cp >= 0x20a0 && cp <= 0x20cf) return 'currency';
  if (cp >= 0x2100 && cp <= 0x214f) return 'letterlike';
  if (cp >= 0x2190 && cp <= 0x21ff) return 'arrows';
  if (cp >= 0x2200 && cp <= 0x22ff) return 'math-ops';
  if (cp >= 0x2600 && cp <= 0x26ff) return 'misc-symbols';
  if (cp >= 0x2700 && cp <= 0x27bf) return 'dingbats';
  if (cp >= 0x3000 && cp <= 0x303f) return 'cjk-punct';
  if (cp >= 0x3040 && cp <= 0x309f) return 'hiragana';
  if (cp >= 0x30a0 && cp <= 0x30ff) return 'katakana';
  if (cp >= 0x4e00 && cp <= 0x9fff) return 'cjk-unified';
  if (cp >= 0xac00 && cp <= 0xd7af) return 'hangul';
  if ((cp >= 0xe000 && cp <= 0xf8ff) || (cp >= 0xf0000 && cp <= 0x10ffff)) return 'private-use';
  if (isVariationSelector(cp)) return 'variation-selectors';
  if (cp === 0xfeff || cp >= 0xfff0 && cp <= 0xffff) return 'bom-specials';
  if (isRegionalIndicator(cp)) return 'regional-indicators';
  if (isSkinToneModifier(cp)) return 'skin-tones';
  if (cp >= 0x1f300 && cp <= 0x1f5ff) return 'emoji-pictographs';
  if (cp >= 0x1f600 && cp <= 0x1f64f) return 'emoji-emoticons';
  if (cp >= 0x1f680 && cp <= 0x1f6ff) return 'emoji-transport';
  if ((cp >= 0x1f900 && cp <= 0x1f9ff) || (cp >= 0x1fa70 && cp <= 0x1faff)) return 'emoji-supplement';
  if (isTagChar(cp)) return 'tags';
  return 'other';
}

export function detectScript(cp: number): ScriptId {
  if (
    (cp >= 0x0041 && cp <= 0x005a) ||
    (cp >= 0x0061 && cp <= 0x007a) ||
    (cp >= 0x00c0 && cp <= 0x00d6) ||
    (cp >= 0x00d8 && cp <= 0x00f6) ||
    (cp >= 0x00f8 && cp <= 0x024f) ||
    (cp >= 0x1e00 && cp <= 0x1eff)
  ) {
    return 'latin';
  }
  if (cp >= 0x0400 && cp <= 0x052f) return 'cyrillic';
  if (cp >= 0x0370 && cp <= 0x03ff) return 'greek';
  if (cp >= 0x0600 && cp <= 0x06ff) return 'arabic';
  if (cp >= 0x0590 && cp <= 0x05ff) return 'hebrew';
  if (cp >= 0x4e00 && cp <= 0x9fff) return 'han';
  if (cp >= 0x3040 && cp <= 0x309f) return 'hiragana';
  if (cp >= 0x30a0 && cp <= 0x30ff) return 'katakana';
  if (cp >= 0xac00 && cp <= 0xd7af) return 'hangul';
  if (cp >= 0x0e00 && cp <= 0x0e7f) return 'thai';
  if (isCombiningCodePoint(cp) || isVariationSelector(cp) || cp === 0x200d) return 'inherited';
  if (cp <= 0x007f || (cp >= 0x2000 && cp <= 0x206f) || isEmojiLike(cp) || cp === 0xfeff) {
    return 'common';
  }
  return 'other';
}

export function detectCategory(cp: number, isLoneSurrogate: boolean): CharCategory {
  if (isLoneSurrogate || (cp >= 0xd800 && cp <= 0xdfff)) return 'surrogate';
  if (isBidiControl(cp) || cp === 0x200b || cp === 0x200c || cp === 0x200d || cp === 0xfeff || cp === 0x00ad || cp === 0x2060 || cp === 0x034f || cp === 0x180e || (cp >= 0x2061 && cp <= 0x2064) || isTagChar(cp)) {
    return 'format';
  }
  if (isC0OrC1Control(cp) || cp === 0x0009 || cp === 0x000a || cp === 0x000d) return 'control';
  if (cp === 0x0020 || isExoticSpace(cp)) return 'space';
  if (isCombiningCodePoint(cp) || isVariationSelector(cp)) return 'mark';
  if (isEmojiLike(cp) || isSkinToneModifier(cp)) return 'emoji';
  if (cp >= 0x0030 && cp <= 0x0039) return 'number';
  const script = detectScript(cp);
  if (script === 'latin' || script === 'cyrillic' || script === 'greek' || script === 'arabic' || script === 'hebrew' || script === 'han' || script === 'hiragana' || script === 'katakana' || script === 'hangul' || script === 'thai') {
    return 'letter';
  }
  if (
    (cp >= 0x0021 && cp <= 0x002f) ||
    (cp >= 0x003a && cp <= 0x0040) ||
    (cp >= 0x005b && cp <= 0x0060) ||
    (cp >= 0x007b && cp <= 0x007e) ||
    (cp >= 0x2010 && cp <= 0x2027) ||
    (cp >= 0x2030 && cp <= 0x205e) ||
    (cp >= 0x3001 && cp <= 0x3003)
  ) {
    return 'punct';
  }
  if (cp >= 0x00a1 && cp <= 0x00bf) return 'punct';
  if (cp >= 0x20a0 && cp <= 0x25ff) return 'symbol';
  return 'other';
}

function escapeCharJs(cp: number, units: number[]): string {
  if (cp === 0x0008) return '\\b';
  if (cp === 0x0009) return '\\t';
  if (cp === 0x000a) return '\\n';
  if (cp === 0x000c) return '\\f';
  if (cp === 0x000d) return '\\r';
  if (cp === 0x0022) return '\\"';
  if (cp === 0x005c) return '\\\\';
  if (cp >= 0x20 && cp <= 0x7e) return String.fromCharCode(cp);
  if (cp <= 0xffff) {
    return '\\u' + cp.toString(16).toUpperCase().padStart(4, '0');
  }
  // ES6 code-point escape for clarity in inspector
  if (units.length === 2) {
    return '\\u{' + cp.toString(16).toUpperCase() + '}';
  }
  return '\\u' + cp.toString(16).toUpperCase().padStart(4, '0');
}

function escapeCharPython(cp: number): string {
  if (cp === 0x0009) return '\\t';
  if (cp === 0x000a) return '\\n';
  if (cp === 0x000d) return '\\r';
  if (cp === 0x0022) return '\\"';
  if (cp === 0x005c) return '\\\\';
  if (cp >= 0x20 && cp <= 0x7e) return String.fromCharCode(cp);
  if (cp <= 0xffff) {
    return '\\u' + cp.toString(16).toUpperCase().padStart(4, '0');
  }
  return '\\U' + cp.toString(16).toUpperCase().padStart(8, '0');
}

function escapeCharCss(cp: number): string {
  if (cp >= 0x20 && cp <= 0x7e && cp !== 0x005c && cp !== 0x0022 && cp !== 0x0027) {
    return String.fromCharCode(cp);
  }
  return '\\' + cp.toString(16).toUpperCase() + ' ';
}

function escapeCharHtmlHex(cp: number): string {
  if (cp === 0x0026) return '&amp;';
  if (cp === 0x003c) return '&lt;';
  if (cp === 0x003e) return '&gt;';
  if (cp === 0x0022) return '&quot;';
  if (cp >= 0x20 && cp <= 0x7e) return String.fromCharCode(cp);
  return '&#x' + cp.toString(16).toUpperCase() + ';';
}

function escapeCharHtmlDec(cp: number): string {
  if (cp === 0x0026) return '&amp;';
  if (cp === 0x003c) return '&lt;';
  if (cp === 0x003e) return '&gt;';
  if (cp === 0x0022) return '&quot;';
  if (cp >= 0x20 && cp <= 0x7e) return String.fromCharCode(cp);
  return '&#' + cp.toString(10) + ';';
}

function escapeCharJson(cp: number, units: number[]): string {
  if (cp === 0x0008) return '\\b';
  if (cp === 0x0009) return '\\t';
  if (cp === 0x000a) return '\\n';
  if (cp === 0x000c) return '\\f';
  if (cp === 0x000d) return '\\r';
  if (cp === 0x0022) return '\\"';
  if (cp === 0x005c) return '\\\\';
  if (cp >= 0x20 && cp <= 0x7e) return String.fromCharCode(cp);
  return units.map((u) => '\\u' + u.toString(16).toUpperCase().padStart(4, '0')).join('');
}

function formatSingleEscapeJs(cp: number): string {
  if (cp <= 0xffff) return '\\u' + cp.toString(16).toUpperCase().padStart(4, '0');
  return '\\u{' + cp.toString(16).toUpperCase() + '}';
}

function formatSingleEscapePython(cp: number): string {
  if (cp <= 0xffff) return '\\u' + cp.toString(16).toUpperCase().padStart(4, '0');
  return '\\U' + cp.toString(16).toUpperCase().padStart(8, '0');
}

function formatSingleEscapeCss(cp: number): string {
  return '\\' + cp.toString(16).toUpperCase();
}

function formatSingleEscapeHtmlHex(cp: number): string {
  return '&#x' + cp.toString(16).toUpperCase() + ';';
}

function formatSingleEscapeHtmlDec(cp: number): string {
  return '&#' + cp.toString(10) + ';';
}

function getSecurityFlagsForCodePoint(
  cp: number,
  isLoneSurrogate: boolean,
  hasLatinInInput: boolean,
  isEmojiZwjPart: boolean,
): SecurityKind[] {
  const flags: SecurityKind[] = [];
  if (isLoneSurrogate) {
    flags.push('lone-surrogate');
    return flags;
  }
  if (cp === 0x200b) flags.push('zwsp');
  else if (cp === 0x200c) flags.push('zwnj');
  else if (cp === 0x200d && !isEmojiZwjPart) flags.push('zwj');
  else if (cp === 0xfeff) flags.push('bom');
  else if (cp === 0x00ad) flags.push('shy');
  else if (cp === 0x2060) flags.push('wj');
  else if (cp === 0x034f) flags.push('cgj');
  else if (cp === 0x180e) flags.push('zwsp');
  else if (cp >= 0x2061 && cp <= 0x2064) flags.push('invisible-math');
  else if (isTagChar(cp)) flags.push('tag');
  else if (isBidiControl(cp)) flags.push('bidi-override');
  else if (isExoticSpace(cp)) flags.push('exotic-space');
  else if (isC0OrC1Control(cp)) flags.push('control');
  else if (isVariationSelector(cp) && !isEmojiZwjPart) flags.push('vs');
  else if (isCombiningCodePoint(cp)) flags.push('combining-mark');

  if (hasLatinInInput && HOMOGLYPH_TO_LATIN.has(cp)) {
    flags.push('homoglyph');
  }
  return flags;
}

function getSeverityForKind(kind: SecurityKind): SecuritySeverity {
  switch (kind) {
    case 'bidi-override':
    case 'lone-surrogate':
    case 'tag':
      return 'critical';
    case 'zwsp':
    case 'zwnj':
    case 'zwj':
    case 'bom':
    case 'shy':
    case 'wj':
    case 'cgj':
    case 'invisible-math':
    case 'control':
    case 'homoglyph':
      return 'warning';
    case 'exotic-space':
    case 'vs':
    case 'combining-mark':
      return 'info';
  }
}

function isInvisibleCodePoint(cp: number): boolean {
  return (
    cp === 0x200b ||
    cp === 0x200c ||
    cp === 0x200d ||
    cp === 0xfeff ||
    cp === 0x00ad ||
    cp === 0x2060 ||
    cp === 0x034f ||
    cp === 0x180e ||
    (cp >= 0x2061 && cp <= 0x2064) ||
    isBidiControl(cp) ||
    isTagChar(cp) ||
    isVariationSelector(cp) ||
    isC0OrC1Control(cp)
  );
}

function isStrippableHidden(cp: number): boolean {
  return (
    cp === 0x200b ||
    cp === 0x200c ||
    cp === 0xfeff ||
    cp === 0x00ad ||
    cp === 0x2060 ||
    cp === 0x034f ||
    cp === 0x180e ||
    (cp >= 0x2061 && cp <= 0x2064) ||
    isBidiControl(cp) ||
    isTagChar(cp) ||
    isC0OrC1Control(cp)
  );
}

function extractRawCodePoints(text: string): Array<{
  char: string;
  cp: number;
  units: number[];
  isSurrogatePair: boolean;
  isLoneSurrogate: boolean;
}> {
  const result: Array<{
    char: string;
    cp: number;
    units: number[];
    isSurrogatePair: boolean;
    isLoneSurrogate: boolean;
  }> = [];
  for (let i = 0; i < text.length; i++) {
    const unit = text.charCodeAt(i);
    if (isHighSurrogate(unit) && i + 1 < text.length) {
      const next = text.charCodeAt(i + 1);
      if (isLowSurrogate(next)) {
        const cp = ((unit - 0xd800) << 10) + (next - 0xdc00) + 0x10000;
        result.push({
          char: text.slice(i, i + 2),
          cp,
          units: [unit, next],
          isSurrogatePair: true,
          isLoneSurrogate: false,
        });
        i++;
        continue;
      }
    }
    const lone = unit >= 0xd800 && unit <= 0xdfff;
    result.push({
      char: text.charAt(i),
      cp: unit,
      units: [unit],
      isSurrogatePair: false,
      isLoneSurrogate: lone,
    });
  }
  return result;
}

/**
 * Strips hidden/invisible format, bidi override, and control characters.
 * Preserves ZWJ inside genuine emoji sequences (e.g. family/profession emoji).
 */
export function stripHiddenCharacters(text: string, options: StripOptions = {}): StripResult {
  const clusters = segmentGraphemes(text);
  let removedCount = 0;
  let normalizedSpacesCount = 0;
  let replacedHomoglyphsCount = 0;

  let hasLatin = false;
  for (const r of extractRawCodePoints(text)) {
    if (detectScript(r.cp) === 'latin') {
      hasLatin = true;
      break;
    }
  }

  const out: string[] = [];

  for (const segment of clusters) {
    const raws = extractRawCodePoints(segment);
    const hasEmoji = raws.some((r) => isEmojiLike(r.cp));
    const isEmojiZwj = hasEmoji && raws.some((r) => r.cp === 0x200d);

    for (const r of raws) {
      if (r.isLoneSurrogate) {
        removedCount++;
        continue;
      }
      if (r.cp === 0x200d) {
        if (isEmojiZwj) {
          out.push(r.char);
        } else {
          removedCount++;
        }
        continue;
      }
      if (isStrippableHidden(r.cp)) {
        removedCount++;
        continue;
      }
      if (options.stripCombiningMarks && isCombiningCodePoint(r.cp)) {
        removedCount++;
        continue;
      }
      if (options.normalizeExoticSpaces && isExoticSpace(r.cp)) {
        out.push(' ');
        normalizedSpacesCount++;
        continue;
      }
      if (options.replaceHomoglyphs && hasLatin) {
        const latin = HOMOGLYPH_TO_LATIN.get(r.cp);
        if (latin) {
          out.push(latin);
          replacedHomoglyphsCount++;
          continue;
        }
      }
      out.push(r.char);
    }
  }

  return {
    cleaned: out.join(''),
    removedCount,
    normalizedSpacesCount,
    replacedHomoglyphsCount,
  };
}

export function formatEscapes(text: string): EscapeSet {
  const raws = extractRawCodePoints(text);
  const jsParts: string[] = [];
  const pyParts: string[] = [];
  const cssParts: string[] = [];
  const htmlHexParts: string[] = [];
  const htmlDecParts: string[] = [];
  const jsonParts: string[] = [];

  for (const r of raws) {
    jsParts.push(escapeCharJs(r.cp, r.units));
    pyParts.push(escapeCharPython(r.cp));
    cssParts.push(escapeCharCss(r.cp));
    htmlHexParts.push(escapeCharHtmlHex(r.cp));
    htmlDecParts.push(escapeCharHtmlDec(r.cp));
    jsonParts.push(escapeCharJson(r.cp, r.units));
  }

  return {
    js: jsParts.join(''),
    python: pyParts.join(''),
    css: cssParts.join(''),
    htmlHex: htmlHexParts.join(''),
    htmlDec: htmlDecParts.join(''),
    json: '"' + jsonParts.join('') + '"',
  };
}

function buildNormalizationRows(
  input: string,
  baseBytes: number,
  baseCodePoints: number,
): NormalizationRow[] {
  const forms: NormalizationForm[] = ['NFC', 'NFD', 'NFKC', 'NFKD'];
  return forms.map((form) => {
    const normalized = input.normalize(form);
    const graphemes = segmentGraphemes(normalized).length;
    const codePoints = countCodePoints(normalized);
    const utf16Units = normalized.length;
    const utf8Bytes = utf8ByteLength(normalized);
    return {
      form,
      text: normalized,
      graphemes,
      codePoints,
      utf16Units,
      utf8Bytes,
      matchesInput: normalized === input,
      deltaBytes: utf8Bytes - baseBytes,
      deltaCodePoints: codePoints - baseCodePoints,
    };
  });
}

export function inspectText(input: string, stripOptions: StripOptions = {}): InspectionResult {
  if (input.length > MAX_INPUT_CODE_UNITS) {
    throw new InspectorError('input-too-large');
  }

  const allRaw = extractRawCodePoints(input);
  let hasLatin = false;
  const distinctScripts = new Set<ScriptId>();
  for (const r of allRaw) {
    const sc = detectScript(r.cp);
    if (sc === 'latin') hasLatin = true;
    if (sc !== 'common' && sc !== 'inherited' && sc !== 'other') {
      distinctScripts.add(sc);
    }
  }
  const hasMixedScripts = distinctScripts.size >= 2;

  const segments = segmentGraphemes(input);
  const graphemes: GraphemeInfo[] = [];
  const codePoints: CodePointInfo[] = [];
  const findingBuckets = new Map<SecurityKind, { count: number; samples: Set<string> }>();

  let unitOffset = 0;
  let cpGlobalIndex = 0;
  let asciiCount = 0;
  let nonAsciiCount = 0;
  let surrogatePairCount = 0;
  let loneSurrogateCount = 0;
  let combiningMarkCount = 0;
  let invisibleCount = 0;
  let bidiCount = 0;
  let exoticSpaceCount = 0;
  let homoglyphCount = 0;
  let zwjSequenceCount = 0;
  let flagSequenceCount = 0;

  for (let gIdx = 0; gIdx < segments.length; gIdx++) {
    const segment = segments[gIdx];
    const raws = extractRawCodePoints(segment);
    const hasEmoji = raws.some((r) => isEmojiLike(r.cp));
    const isZwjSequence = hasEmoji && raws.some((r) => r.cp === 0x200d);
    const isFlagSequence =
      raws.length === 2 && isRegionalIndicator(raws[0].cp) && isRegionalIndicator(raws[1].cp);
    const isCombiningSequence = raws.length > 1 && raws.some((r) => isCombiningCodePoint(r.cp));

    if (isZwjSequence) zwjSequenceCount++;
    if (isFlagSequence) flagSequenceCount++;

    const cpInfos: CodePointInfo[] = [];
    const gUtf8Bytes: number[] = [];
    const gUtf16Units: number[] = [];
    const gFlagSet = new Set<SecurityKind>();

    for (const r of raws) {
      const utf8Bytes = encodeCodePointUtf8(r.cp);
      const block = detectBlock(r.cp);
      const category = detectCategory(r.cp, r.isLoneSurrogate);
      const script = detectScript(r.cp);
      const flags = getSecurityFlagsForCodePoint(r.cp, r.isLoneSurrogate, hasLatin, isZwjSequence);
      const badge = SPECIAL_BADGES.get(r.cp) ?? (r.isLoneSurrogate ? 'SURR' : isVariationSelector(r.cp) ? 'VS' : null);
      const lookalikeLatin = hasLatin ? (HOMOGLYPH_TO_LATIN.get(r.cp) ?? null) : null;
      const isInvisible = isInvisibleCodePoint(r.cp) && !(isZwjSequence && (r.cp === 0x200d || isVariationSelector(r.cp)));

      if (r.cp <= 0x7f) asciiCount++;
      else nonAsciiCount++;

      if (r.isSurrogatePair) surrogatePairCount++;
      if (r.isLoneSurrogate) loneSurrogateCount++;
      if (isCombiningCodePoint(r.cp)) combiningMarkCount++;
      if (isBidiControl(r.cp)) bidiCount++;
      if (isExoticSpace(r.cp)) exoticSpaceCount++;
      if (flags.includes('homoglyph')) homoglyphCount++;
      if (
        isStrippableHidden(r.cp) ||
        (r.cp === 0x200d && !isZwjSequence) ||
        r.isLoneSurrogate
      ) {
        invisibleCount++;
      }

      for (const flag of flags) {
        gFlagSet.add(flag);
        const existing = findingBuckets.get(flag);
        const hex = formatHexCode(r.cp);
        if (existing) {
          existing.count++;
          if (existing.samples.size < 4) existing.samples.add(hex);
        } else {
          findingBuckets.set(flag, { count: 1, samples: new Set([hex]) });
        }
      }

      const info: CodePointInfo = {
        index: cpGlobalIndex++,
        char: r.char,
        codePoint: r.cp,
        hex: formatHexCode(r.cp),
        decimal: r.cp,
        utf8Bytes,
        utf8Hex: formatByteHex(utf8Bytes),
        utf16Units: r.units,
        utf16Hex: formatUtf16Hex(r.units),
        isSurrogatePair: r.isSurrogatePair,
        isLoneSurrogate: r.isLoneSurrogate,
        block,
        category,
        script,
        flags,
        badge,
        lookalikeLatin,
        isEmojiZwjPart: isZwjSequence,
        isInvisible,
        escapes: {
          js: formatSingleEscapeJs(r.cp),
          python: formatSingleEscapePython(r.cp),
          css: formatSingleEscapeCss(r.cp),
          htmlHex: formatSingleEscapeHtmlHex(r.cp),
          htmlDec: formatSingleEscapeHtmlDec(r.cp),
        },
      };

      cpInfos.push(info);
      codePoints.push(info);
      gUtf8Bytes.push(...utf8Bytes);
      gUtf16Units.push(...r.units);
    }

    const gFlags: SecurityKind[] = Array.from(gFlagSet);
    const hasSurrogatePair = cpInfos.some((c) => c.isSurrogatePair);
    const hasLoneSurrogate = cpInfos.some((c) => c.isLoneSurrogate);
    const isInvisibleOnly = cpInfos.every((c) => c.isInvisible || c.category === 'space') && cpInfos.some((c) => c.isInvisible);
    const isNonAscii = cpInfos.some((c) => c.codePoint > 0x7f);
    const hasAnomaly = gFlags.length > 0;
    const primary = cpInfos[0];
    const displayBadge =
      cpInfos.length === 1
        ? primary.badge
        : isInvisibleOnly
          ? primary.badge
          : null;

    graphemes.push({
      index: gIdx,
      segment,
      codeUnitStart: unitOffset,
      codeUnitLength: segment.length,
      codePoints: cpInfos,
      utf8Bytes: gUtf8Bytes,
      utf8Hex: formatByteHex(gUtf8Bytes),
      utf16Units: gUtf16Units,
      utf16Hex: formatUtf16Hex(gUtf16Units),
      hasSurrogatePair,
      hasLoneSurrogate,
      isZwjSequence,
      isFlagSequence,
      isCombiningSequence,
      hasAnomaly,
      isInvisibleOnly,
      isNonAscii,
      flags: gFlags,
      primaryBlock: primary?.block ?? 'other',
      primaryCategory: primary?.category ?? 'other',
      displayBadge,
      escapes: {
        js: cpInfos.map((c) => c.escapes.js).join(''),
        css: cpInfos.map((c) => c.escapes.css).join(' '),
        htmlHex: cpInfos.map((c) => c.escapes.htmlHex).join(''),
      },
    });

    unitOffset += segment.length;
  }

  const severityOrder: Record<SecuritySeverity, number> = {
    critical: 0,
    warning: 1,
    info: 2,
  };

  const findings: SecurityFinding[] = Array.from(findingBuckets.entries())
    .map(([kind, bucket]) => ({
      kind,
      severity: getSeverityForKind(kind),
      count: bucket.count,
      sampleCodePoints: Array.from(bucket.samples),
    }))
    .sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity] || b.count - a.count);

  const riskLevel: RiskLevel = findings.some((f) => f.severity === 'critical')
    ? 'critical'
    : findings.some((f) => f.severity === 'warning')
      ? 'warning'
      : findings.length > 0
        ? 'info'
        : 'clean';

  const totalUtf8Bytes = encodeUtf8Bytes(input).length;
  const totalCodePoints = codePoints.length;
  const totalGraphemes = graphemes.length;
  const totalUtf16Units = input.length;

  const stats: InspectionStats = {
    graphemes: totalGraphemes,
    codePoints: totalCodePoints,
    utf16Units: totalUtf16Units,
    utf8Bytes: totalUtf8Bytes,
    asciiCount,
    nonAsciiCount,
    surrogatePairCount,
    loneSurrogateCount,
    combiningMarkCount,
    invisibleCount,
    bidiCount,
    exoticSpaceCount,
    homoglyphCount,
    hasMixedScripts,
    zwjSequenceCount,
    flagSequenceCount,
    avgBytesPerGrapheme: totalGraphemes > 0 ? totalUtf8Bytes / totalGraphemes : 0,
    lengthMismatch:
      totalGraphemes !== totalCodePoints ||
      totalCodePoints !== totalUtf16Units ||
      totalUtf16Units !== totalUtf8Bytes,
  };

  const normalization = buildNormalizationRows(input, totalUtf8Bytes, totalCodePoints);
  const escapes = formatEscapes(input);
  const cleanedPreview = stripHiddenCharacters(input, stripOptions);

  return {
    input,
    graphemes,
    codePoints,
    stats,
    findings,
    riskLevel,
    normalization,
    escapes,
    cleanedPreview,
  };
}

export function buildJsonReport(result: InspectionResult): string {
  const payload = {
    summary: {
      graphemes: result.stats.graphemes,
      codePoints: result.stats.codePoints,
      utf16CodeUnits: result.stats.utf16Units,
      utf8Bytes: result.stats.utf8Bytes,
      surrogatePairs: result.stats.surrogatePairCount,
      invisibleCharacters: result.stats.invisibleCount,
      bidiOverrides: result.stats.bidiCount,
      homoglyphs: result.stats.homoglyphCount,
      riskLevel: result.riskLevel,
    },
    securityFindings: result.findings,
    normalization: result.normalization.map((row) => ({
      form: row.form,
      graphemes: row.graphemes,
      codePoints: row.codePoints,
      utf16CodeUnits: row.utf16Units,
      utf8Bytes: row.utf8Bytes,
      matchesInput: row.matchesInput,
      deltaBytes: row.deltaBytes,
    })),
    escapes: result.escapes,
    graphemes: result.graphemes.map((g) => ({
      index: g.index,
      segment: g.segment,
      codePoints: g.codePoints.map((c) => c.hex),
      utf8Hex: g.utf8Hex,
      utf16Hex: g.utf16Hex,
      block: g.primaryBlock,
      category: g.primaryCategory,
      flags: g.flags,
      jsEscape: g.escapes.js,
    })),
  };
  return JSON.stringify(payload, null, 2);
}
