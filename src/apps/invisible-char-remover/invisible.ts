export const MAX_INPUT_BYTES = 500_000;

export const DEFAULT_SAMPLE = '\uFEFFHello\u200B \u00A0World\u00AD!\u200E';

export type HiddenCategory =
  | 'zero-width'
  | 'bidi'
  | 'invisible-format'
  | 'special-space'
  | 'control'
  | 'variation-selector';

export type HiddenAction = 'removed' | 'replaced' | 'kept' | 'mixed';

export type CleanupOptions = {
  removeZeroWidth: boolean;
  preserveEmojiZwj: boolean;
  removeBidiControls: boolean;
  removeSoftHyphens: boolean;
  removeControlChars: boolean;
  replaceSpecialSpaces: boolean;
  replaceTabsWithSpaces: boolean;
};

export const DEFAULT_OPTIONS: CleanupOptions = {
  removeZeroWidth: true,
  preserveEmojiZwj: true,
  removeBidiControls: true,
  removeSoftHyphens: true,
  removeControlChars: true,
  replaceSpecialSpaces: true,
  replaceTabsWithSpaces: false,
};

export type CharDescriptor = {
  codePoint: number;
  hex: string;
  tag: string;
  name: string;
  category: HiddenCategory;
};

export type HiddenSummaryRow = CharDescriptor & {
  count: number;
  removedCount: number;
  replacedCount: number;
  keptCount: number;
  action: HiddenAction;
};

export type AnalyzeData = {
  cleaned: string;
  revealed: string;
  summary: HiddenSummaryRow[];
  totalDetected: number;
  totalRemoved: number;
  totalReplaced: number;
  totalChanged: number;
  totalKept: number;
  bidiCount: number;
  trojanSourceCount: number;
  hasBidiWarning: boolean;
  hasTrojanSourceWarning: boolean;
  bytesBefore: number;
  bytesAfter: number;
  bytesSaved: number;
};

export type AnalyzeError = 'input_too_large';

export type AnalyzeResult =
  | { ok: true; data: AnalyzeData }
  | { ok: false; error: AnalyzeError; bytes: number; maxBytes: number };

const ASCII_CONTROL_NAMES: Readonly<Record<number, readonly [string, string]>> = {
  0x00: ['NUL', 'Null'],
  0x01: ['SOH', 'Start of Heading'],
  0x02: ['STX', 'Start of Text'],
  0x03: ['ETX', 'End of Text'],
  0x04: ['EOT', 'End of Transmission'],
  0x05: ['ENQ', 'Enquiry'],
  0x06: ['ACK', 'Acknowledge'],
  0x07: ['BEL', 'Bell'],
  0x08: ['BS', 'Backspace'],
  0x09: ['TAB', 'Character Tabulation'],
  0x0b: ['VT', 'Line Tabulation'],
  0x0c: ['FF', 'Form Feed'],
  0x0e: ['SO', 'Shift Out'],
  0x0f: ['SI', 'Shift In'],
  0x10: ['DLE', 'Data Link Escape'],
  0x11: ['DC1', 'Device Control One'],
  0x12: ['DC2', 'Device Control Two'],
  0x13: ['DC3', 'Device Control Three'],
  0x14: ['DC4', 'Device Control Four'],
  0x15: ['NAK', 'Negative Acknowledge'],
  0x16: ['SYN', 'Synchronous Idle'],
  0x17: ['ETB', 'End of Transmission Block'],
  0x18: ['CAN', 'Cancel'],
  0x19: ['EM', 'End of Medium'],
  0x1a: ['SUB', 'Substitute'],
  0x1b: ['ESC', 'Escape'],
  0x1c: ['FS', 'Information Separator Four'],
  0x1d: ['GS', 'Information Separator Three'],
  0x1e: ['RS', 'Information Separator Two'],
  0x1f: ['US', 'Information Separator One'],
  0x7f: ['DEL', 'Delete'],
};

const SPECIAL_CHARS: Readonly<Record<number, readonly [string, string, HiddenCategory]>> = {
  // Zero-width characters
  0x200b: ['ZWSP', 'Zero-Width Space', 'zero-width'],
  0x200c: ['ZWNJ', 'Zero-Width Non-Joiner', 'zero-width'],
  0x200d: ['ZWJ', 'Zero-Width Joiner', 'zero-width'],
  0x2060: ['WJ', 'Word Joiner', 'zero-width'],
  0xfeff: ['BOM', 'Byte Order Mark / ZWNBSP', 'zero-width'],

  // Bidirectional / Trojan Source controls
  0x061c: ['ALM', 'Arabic Letter Mark', 'bidi'],
  0x200e: ['LRM', 'Left-to-Right Mark', 'bidi'],
  0x200f: ['RLM', 'Right-to-Left Mark', 'bidi'],
  0x202a: ['LRE', 'Left-to-Right Embedding', 'bidi'],
  0x202b: ['RLE', 'Right-to-Left Embedding', 'bidi'],
  0x202c: ['PDF', 'Pop Directional Formatting', 'bidi'],
  0x202d: ['LRO', 'Left-to-Right Override', 'bidi'],
  0x202e: ['RLO', 'Right-to-Left Override', 'bidi'],
  0x2066: ['LRI', 'Left-to-Right Isolate', 'bidi'],
  0x2067: ['RLI', 'Right-to-Left Isolate', 'bidi'],
  0x2068: ['FSI', 'First Strong Isolate', 'bidi'],
  0x2069: ['PDI', 'Pop Directional Isolate', 'bidi'],

  // Invisible formatting & filler characters
  0x00ad: ['SHY', 'Soft Hyphen', 'invisible-format'],
  0x034f: ['CGJ', 'Combining Grapheme Joiner', 'invisible-format'],
  0x180e: ['MVS', 'Mongolian Vowel Separator', 'invisible-format'],
  0x2800: ['BRAILLE-BLANK', 'Braille Pattern Blank', 'invisible-format'],
  0x3164: ['HANGUL-FILLER', 'Hangul Filler', 'invisible-format'],
  0x115f: ['HCF', 'Hangul Choseong Filler', 'invisible-format'],
  0x1160: ['HJF', 'Hangul Jungseong Filler', 'invisible-format'],
  0x2061: ['FUNC-APP', 'Function Application', 'invisible-format'],
  0x2062: ['INV-TIMES', 'Invisible Times', 'invisible-format'],
  0x2063: ['INV-SEP', 'Invisible Separator', 'invisible-format'],
  0x2064: ['INV-PLUS', 'Invisible Plus', 'invisible-format'],
  0x206a: ['ISS', 'Inhibit Symmetric Swapping', 'invisible-format'],
  0x206b: ['ASS', 'Activate Symmetric Swapping', 'invisible-format'],
  0x206c: ['IAFS', 'Inhibit Arabic Form Shaping', 'invisible-format'],
  0x206d: ['AAFS', 'Activate Arabic Form Shaping', 'invisible-format'],
  0x206e: ['NADS', 'National Digit Shapes', 'invisible-format'],
  0x206f: ['NODS', 'Nominal Digit Shapes', 'invisible-format'],
  0xffa0: ['HW-HANGUL-FILLER', 'Halfwidth Hangul Filler', 'invisible-format'],
  0xfff9: ['IAA', 'Interlinear Annotation Anchor', 'invisible-format'],
  0xfffa: ['IAS', 'Interlinear Annotation Separator', 'invisible-format'],
  0xfffb: ['IAT', 'Interlinear Annotation Terminator', 'invisible-format'],
  0xe0001: ['LANG-TAG', 'Language Tag', 'invisible-format'],
  0xe007f: ['CANCEL-TAG', 'Cancel Tag', 'invisible-format'],

  // Non-standard Unicode spaces
  0x00a0: ['NBSP', 'No-Break Space', 'special-space'],
  0x2000: ['EN-QUAD', 'En Quad', 'special-space'],
  0x2001: ['EM-QUAD', 'Em Quad', 'special-space'],
  0x2002: ['EN-SP', 'En Space', 'special-space'],
  0x2003: ['EM-SP', 'Em Space', 'special-space'],
  0x2004: ['3/EM-SP', 'Three-Per-Em Space', 'special-space'],
  0x2005: ['4/EM-SP', 'Four-Per-Em Space', 'special-space'],
  0x2006: ['6/EM-SP', 'Six-Per-Em Space', 'special-space'],
  0x2007: ['FIG-SP', 'Figure Space', 'special-space'],
  0x2008: ['PUNCT-SP', 'Punctuation Space', 'special-space'],
  0x2009: ['THIN-SP', 'Thin Space', 'special-space'],
  0x200a: ['HAIR-SP', 'Hair Space', 'special-space'],
  0x202f: ['NNBSP', 'Narrow No-Break Space', 'special-space'],
  0x205f: ['MMSP', 'Medium Mathematical Space', 'special-space'],
  0x3000: ['IDEO-SP', 'Ideographic Space', 'special-space'],
};

const EXTENDED_PICTOGRAPHIC_RE = /\p{Extended_Pictographic}/u;
const textEncoder = new TextEncoder();

export function formatCodePointHex(codePoint: number): string {
  return `U+${codePoint.toString(16).toUpperCase().padStart(4, '0')}`;
}

export function utf8ByteLength(text: string): number {
  return textEncoder.encode(text).byteLength;
}

export function isTrojanSourceCodePoint(codePoint: number): boolean {
  return (
    (codePoint >= 0x202a && codePoint <= 0x202e) ||
    (codePoint >= 0x2066 && codePoint <= 0x2069)
  );
}

export function isEmojiBase(codePoint: number): boolean {
  if (codePoint >= 0x1f1e6 && codePoint <= 0x1f1ff) return true;
  if (codePoint === 0x20e3) return true;
  return EXTENDED_PICTOGRAPHIC_RE.test(String.fromCodePoint(codePoint));
}

function isEmojiModifierOrSelector(codePoint: number): boolean {
  return (
    codePoint === 0xfe0f ||
    codePoint === 0xfe0e ||
    codePoint === 0x20e3 ||
    (codePoint >= 0x1f3fb && codePoint <= 0x1f3ff)
  );
}

function isEmojiZwjAt(codePoints: readonly number[], index: number): boolean {
  let left = index - 1;
  while (left >= 0 && isEmojiModifierOrSelector(codePoints[left])) {
    left--;
  }
  if (left < 0 || !isEmojiBase(codePoints[left])) {
    return false;
  }

  const right = index + 1;
  if (right >= codePoints.length) {
    return false;
  }
  return isEmojiBase(codePoints[right]);
}

// Scripts whose spelling relies on ZWNJ or ZWJ between or after letters.
const JOINER_LETTER_RE = new RegExp(
  `(?=[\\p{L}\\p{M}])[${[
    'Arabic',
    'Syriac',
    'Nko',
    'Devanagari',
    'Bengali',
    'Gurmukhi',
    'Gujarati',
    'Oriya',
    'Tamil',
    'Telugu',
    'Kannada',
    'Malayalam',
    'Sinhala',
  ]
    .map((script) => `\\p{Script_Extensions=${script}}`)
    .join('')}]`,
  'u',
);

// Indic viramas: a ZWJ after one asks for a half or chillu form, even at the end of a word.
const INDIC_VIRAMAS = new Set([
  0x094d, 0x09cd, 0x0a4d, 0x0acd, 0x0b4d, 0x0bcd, 0x0c4d, 0x0ccd, 0x0d4d, 0x0dca,
]);

function isScriptJoinerAt(codePoints: readonly number[], index: number): boolean {
  const left = codePoints[index - 1];
  if (left === undefined) return false;
  if (codePoints[index] === 0x200d && INDIC_VIRAMAS.has(left)) return true;
  const right = codePoints[index + 1];
  return (
    right !== undefined &&
    JOINER_LETTER_RE.test(String.fromCodePoint(left)) &&
    JOINER_LETTER_RE.test(String.fromCodePoint(right))
  );
}

function isEmojiVariationSelectorAt(codePoints: readonly number[], index: number): boolean {
  const cp = codePoints[index];
  if (cp !== 0xfe0e && cp !== 0xfe0f) return false;
  // Keycap sequences: digit, # or * + selector + U+20E3.
  if (
    codePoints[index + 1] === 0x20e3 &&
    /[0-9#*]/.test(String.fromCodePoint(codePoints[index - 1] ?? 0))
  ) {
    return true;
  }
  let left = index - 1;
  while (left >= 0 && codePoints[left] >= 0x1f3fb && codePoints[left] <= 0x1f3ff) {
    left--;
  }
  return left >= 0 && isEmojiBase(codePoints[left]);
}

// The only tag sequences recommended as emoji: England, Scotland and Wales flags.
const EMOJI_FLAG_TAGS = ['gbeng', 'gbsct', 'gbwls'].map((region) => [
  0x1f3f4,
  ...Array.from(region, (letter) => 0xe0000 + letter.charCodeAt(0)),
  0xe007f,
]);

function isEmojiFlagTagAt(codePoints: readonly number[], index: number): boolean {
  let start = index;
  // A flag is 7 code points; looking no further keeps long tag runs linear.
  while (
    start > 0 &&
    index - start < 7 &&
    codePoints[start] >= 0xe0020 &&
    codePoints[start] <= 0xe007f
  ) {
    start--;
  }
  return EMOJI_FLAG_TAGS.some(
    (flag) => index - start < flag.length && flag.every((cp, i) => codePoints[start + i] === cp),
  );
}

export function describeHiddenChar(
  codePoint: number,
  includeTabs = false,
): CharDescriptor | null {
  if (codePoint === 0x09) {
    if (!includeTabs) return null;
    return {
      codePoint,
      hex: formatCodePointHex(codePoint),
      tag: 'TAB',
      name: 'Character Tabulation',
      category: 'control',
    };
  }

  const special = SPECIAL_CHARS[codePoint];
  if (special) {
    return {
      codePoint,
      hex: formatCodePointHex(codePoint),
      tag: special[0],
      name: special[1],
      category: special[2],
    };
  }

  if (codePoint >= 0xfe00 && codePoint <= 0xfe0f) {
    const index = codePoint - 0xfe00 + 1;
    return {
      codePoint,
      hex: formatCodePointHex(codePoint),
      tag: `VS${index}`,
      name: `Variation Selector-${index}`,
      category: 'variation-selector',
    };
  }

  // Tag characters mirror printable ASCII and render as nothing outside emoji flags.
  if (codePoint >= 0xe0020 && codePoint <= 0xe007e) {
    const mirrored = codePoint === 0xe0020 ? 'SP' : String.fromCharCode(codePoint - 0xe0000);
    return {
      codePoint,
      hex: formatCodePointHex(codePoint),
      tag: `TAG-${mirrored}`,
      name: `Tag Character (${mirrored})`,
      category: 'invisible-format',
    };
  }

  const ctrl = ASCII_CONTROL_NAMES[codePoint];
  if (ctrl) {
    return {
      codePoint,
      hex: formatCodePointHex(codePoint),
      tag: ctrl[0],
      name: ctrl[1],
      category: 'control',
    };
  }

  return null;
}

export function formatRevealedMarker(descriptor: CharDescriptor): string {
  return `[${descriptor.tag} ${descriptor.hex}]`;
}

function resolveAction(
  removedCount: number,
  replacedCount: number,
  keptCount: number,
): HiddenAction {
  const kinds =
    (removedCount > 0 ? 1 : 0) +
    (replacedCount > 0 ? 1 : 0) +
    (keptCount > 0 ? 1 : 0);
  if (kinds > 1) return 'mixed';
  if (removedCount > 0) return 'removed';
  if (replacedCount > 0) return 'replaced';
  return 'kept';
}

export function analyzeInvisibleChars(
  input: string,
  optionsInput: Partial<CleanupOptions> = {},
): AnalyzeResult {
  const bytesBefore = utf8ByteLength(input);
  if (bytesBefore > MAX_INPUT_BYTES) {
    return {
      ok: false,
      error: 'input_too_large',
      bytes: bytesBefore,
      maxBytes: MAX_INPUT_BYTES,
    };
  }

  const options: CleanupOptions = { ...DEFAULT_OPTIONS, ...optionsInput };

  const codePoints: number[] = [];
  const rawChars: string[] = [];
  for (const ch of input) {
    rawChars.push(ch);
    codePoints.push(ch.codePointAt(0)!);
  }

  const cleanedParts: string[] = [];
  const revealedParts: string[] = [];
  const stats = new Map<number, { descriptor: CharDescriptor; removed: number; replaced: number; kept: number }>();

  let totalDetected = 0;
  let totalRemoved = 0;
  let totalReplaced = 0;
  let totalKept = 0;
  let bidiCount = 0;
  let trojanSourceCount = 0;

  for (let i = 0; i < codePoints.length; i++) {
    const cp = codePoints[i];
    const ch = rawChars[i];
    const descriptor = describeHiddenChar(cp, options.replaceTabsWithSpaces);

    if (!descriptor) {
      cleanedParts.push(ch);
      revealedParts.push(ch);
      continue;
    }

    totalDetected++;
    if (descriptor.category === 'bidi') {
      bidiCount++;
      if (isTrojanSourceCodePoint(cp)) {
        trojanSourceCount++;
      }
    }

    revealedParts.push(formatRevealedMarker(descriptor));

    let entry = stats.get(cp);
    if (!entry) {
      entry = { descriptor, removed: 0, replaced: 0, kept: 0 };
      stats.set(cp, entry);
    }

    let stepAction: 'removed' | 'replaced' | 'kept' = 'kept';

    switch (descriptor.category) {
      case 'zero-width':
        if (options.removeZeroWidth) {
          if (
            options.preserveEmojiZwj &&
            ((cp === 0x200d && isEmojiZwjAt(codePoints, i)) ||
              ((cp === 0x200c || cp === 0x200d) && isScriptJoinerAt(codePoints, i)))
          ) {
            stepAction = 'kept';
          } else {
            stepAction = 'removed';
          }
        }
        break;
      case 'bidi':
        if (options.removeBidiControls) {
          stepAction = 'removed';
        }
        break;
      case 'invisible-format':
        if (options.removeSoftHyphens) {
          stepAction = options.preserveEmojiZwj && isEmojiFlagTagAt(codePoints, i) ? 'kept' : 'removed';
        }
        break;
      case 'variation-selector':
        if (options.removeSoftHyphens) {
          if (options.preserveEmojiZwj && isEmojiVariationSelectorAt(codePoints, i)) {
            stepAction = 'kept';
          } else {
            stepAction = 'removed';
          }
        }
        break;
      case 'special-space':
        if (options.replaceSpecialSpaces) {
          stepAction = 'replaced';
        }
        break;
      case 'control':
        if (cp === 0x09) {
          if (options.replaceTabsWithSpaces) {
            stepAction = 'replaced';
          }
        } else if (options.removeControlChars) {
          stepAction = 'removed';
        }
        break;
    }

    if (stepAction === 'removed') {
      entry.removed++;
      totalRemoved++;
    } else if (stepAction === 'replaced') {
      cleanedParts.push(' ');
      entry.replaced++;
      totalReplaced++;
    } else {
      cleanedParts.push(ch);
      entry.kept++;
      totalKept++;
    }
  }

  const cleaned = cleanedParts.join('');
  const revealed = revealedParts.join('');
  const bytesAfter = utf8ByteLength(cleaned);
  const bytesSaved = Math.max(0, bytesBefore - bytesAfter);

  const summary: HiddenSummaryRow[] = Array.from(stats.values())
    .map((entry) => {
      const count = entry.removed + entry.replaced + entry.kept;
      return {
        ...entry.descriptor,
        count,
        removedCount: entry.removed,
        replacedCount: entry.replaced,
        keptCount: entry.kept,
        action: resolveAction(entry.removed, entry.replaced, entry.kept),
      };
    })
    .sort((a, b) => b.count - a.count || a.codePoint - b.codePoint);

  return {
    ok: true,
    data: {
      cleaned,
      revealed,
      summary,
      totalDetected,
      totalRemoved,
      totalReplaced,
      totalChanged: totalRemoved + totalReplaced,
      totalKept,
      bidiCount,
      trojanSourceCount,
      hasBidiWarning: bidiCount > 0,
      hasTrojanSourceWarning: trojanSourceCount > 0,
      bytesBefore,
      bytesAfter,
      bytesSaved,
    },
  };
}
