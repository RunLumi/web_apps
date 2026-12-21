export const MAX_INPUT_LENGTH = 10_000;
export const BRAILLE_BLANK = '\u2800';

export const LINKEDIN_MOBILE_FOLD = 140;
export const LINKEDIN_DESKTOP_FOLD = 210;
export const LINKEDIN_CHAR_LIMIT = 3_000;

export const INSTAGRAM_FOLD = 125;
export const INSTAGRAM_BIO_LIMIT = 150;
export const INSTAGRAM_CAPTION_LIMIT = 2_200;
export const INSTAGRAM_HASHTAG_LIMIT = 30;

export const X_WEIGHTED_LIMIT = 280;
export const X_URL_WEIGHT = 23;

export const DIVIDER_HAIRLINE = '──────────';
export const DIVIDER_THICK = '━━━━━━━━━━';
export const DIVIDER_DOTTED = '· · · · · ·';

export const NUMBER_EMOJIS = [
  '1️⃣',
  '2️⃣',
  '3️⃣',
  '4️⃣',
  '5️⃣',
  '6️⃣',
  '7️⃣',
  '8️⃣',
  '9️⃣',
  '🔟',
] as const;

export type SocialStyleId =
  | 'bold-sans'
  | 'bold-serif'
  | 'italic-sans'
  | 'italic-serif'
  | 'bold-italic'
  | 'monospace'
  | 'script'
  | 'plain';

export type BulletId = 'arrow' | 'check' | 'dot' | 'diamond' | 'sparkle';

export type DividerId = 'hairline' | 'thick' | 'dotted';

export const BULLET_CHARS: Readonly<Record<BulletId, string>> = {
  arrow: '→',
  check: '✓',
  dot: '•',
  diamond: '▸',
  sparkle: '✦',
};

export const DIVIDER_STRINGS: Readonly<Record<DividerId, string>> = {
  hairline: DIVIDER_HAIRLINE,
  thick: DIVIDER_THICK,
  dotted: DIVIDER_DOTTED,
};

export type StyleTransformResult = {
  text: string;
  selectionStart: number;
  selectionEnd: number;
  changedCount: number;
};

export type FoldSlice = {
  before: string;
  after: string;
  isTruncated: boolean;
  cutoffIndex: number;
  charCount: number;
};

export type LinkedInPreview = {
  mobile: FoldSlice;
  desktop: FoldSlice;
  charCount: number;
  utf16Count: number;
  limit: number;
  remaining: number;
  overLimit: boolean;
  lineCount: number;
  hookLineCount: number;
  hookFitsMobile: boolean;
  hookFitsDesktop: boolean;
};

export type InstagramPreview = {
  fold: FoldSlice;
  charCount: number;
  utf16Count: number;
  captionLimit: number;
  captionRemaining: number;
  captionOverLimit: boolean;
  bioLimit: number;
  bioRemaining: number;
  bioOverLimit: boolean;
  hashtagCount: number;
  uniqueHashtagCount: number;
  hashtagLimit: number;
  hashtagOverLimit: boolean;
  hashtags: string[];
  blankLinesCount: number;
  brailleLinesCount: number;
};

export type XPreview = {
  weightedChars: number;
  limit: number;
  remaining: number;
  overLimit: boolean;
  urlCount: number;
  doubleWeightCount: number;
  threadCount: number;
};

export type AccessibilityMetrics = {
  styledMathCount: number;
  bmpExceptionCount: number;
  brailleSpacerCount: number;
  asciiLetterCount: number;
  totalCodePoints: number;
  styledFraction: number;
  risk: 'none' | 'low' | 'high';
};

type StyleTableSpec = {
  upperStart?: number;
  lowerStart?: number;
  digitStart?: number;
  upperExceptions?: Readonly<Record<string, number>>;
  lowerExceptions?: Readonly<Record<string, number>>;
};

const ACTIVE_STYLE_SPECS: Readonly<
  Record<Exclude<SocialStyleId, 'plain'>, StyleTableSpec>
> = {
  'bold-sans': {
    upperStart: 0x1d5d4,
    lowerStart: 0x1d5ee,
    digitStart: 0x1d7ec,
  },
  'bold-serif': {
    upperStart: 0x1d400,
    lowerStart: 0x1d41a,
    digitStart: 0x1d7ce,
  },
  'italic-sans': {
    upperStart: 0x1d608,
    lowerStart: 0x1d622,
  },
  'italic-serif': {
    upperStart: 0x1d434,
    lowerStart: 0x1d44e,
    lowerExceptions: {
      h: 0x210e, // Planck constant (reserved slot at U+1D455)
    },
  },
  'bold-italic': {
    upperStart: 0x1d468,
    lowerStart: 0x1d482,
  },
  monospace: {
    upperStart: 0x1d670,
    lowerStart: 0x1d68a,
    digitStart: 0x1d7f6,
  },
  script: {
    upperStart: 0x1d49c,
    lowerStart: 0x1d4b6,
    upperExceptions: {
      B: 0x212c,
      E: 0x2130,
      F: 0x2131,
      H: 0x210b,
      I: 0x2110,
      L: 0x2112,
      M: 0x2133,
      R: 0x211b,
    },
    lowerExceptions: {
      e: 0x212f,
      g: 0x210a,
      o: 0x2134,
    },
  },
};

// Extra Mathematical Alphanumeric blocks recognized when stripping back to plain ASCII.
const EXTRA_STRIP_SPECS: readonly StyleTableSpec[] = [
  // Sans-serif regular
  { upperStart: 0x1d5a0, lowerStart: 0x1d5ba, digitStart: 0x1d7e2 },
  // Sans-serif bold italic
  { upperStart: 0x1d63c, lowerStart: 0x1d656 },
  // Bold script
  { upperStart: 0x1d4d0, lowerStart: 0x1d4ea },
  // Fraktur
  {
    upperStart: 0x1d504,
    lowerStart: 0x1d51e,
    upperExceptions: {
      C: 0x212d,
      H: 0x210c,
      I: 0x2111,
      R: 0x211c,
      Z: 0x2128,
    },
  },
  // Bold fraktur
  { upperStart: 0x1d56c, lowerStart: 0x1d586 },
  // Double-struck
  {
    upperStart: 0x1d538,
    lowerStart: 0x1d552,
    digitStart: 0x1d7d8,
    upperExceptions: {
      C: 0x2102,
      H: 0x210d,
      N: 0x2115,
      P: 0x2119,
      Q: 0x211a,
      R: 0x211d,
      Z: 0x2124,
    },
  },
];

// Build exact forward maps and reverse lookup maps at module init.
const REVERSE_PLAIN_MAP = new Map<number, string>();
const BMP_EXCEPTION_SET = new Set<number>();
const STYLED_MATH_SET = new Set<number>();

function registerSpecForReverse(spec: StyleTableSpec): void {
  if (spec.upperStart !== undefined) {
    for (let i = 0; i < 26; i += 1) {
      const ascii = String.fromCharCode(65 + i);
      const exception = spec.upperExceptions?.[ascii];
      const cp = exception ?? spec.upperStart + i;
      REVERSE_PLAIN_MAP.set(cp, ascii);
      STYLED_MATH_SET.add(cp);
      if (exception !== undefined) {
        BMP_EXCEPTION_SET.add(cp);
      }
    }
  }
  if (spec.lowerStart !== undefined) {
    for (let i = 0; i < 26; i += 1) {
      const ascii = String.fromCharCode(97 + i);
      const exception = spec.lowerExceptions?.[ascii];
      const cp = exception ?? spec.lowerStart + i;
      REVERSE_PLAIN_MAP.set(cp, ascii);
      STYLED_MATH_SET.add(cp);
      if (exception !== undefined) {
        BMP_EXCEPTION_SET.add(cp);
      }
    }
  }
  if (spec.digitStart !== undefined) {
    for (let i = 0; i < 10; i += 1) {
      const ascii = String.fromCharCode(48 + i);
      const cp = spec.digitStart + i;
      REVERSE_PLAIN_MAP.set(cp, ascii);
      STYLED_MATH_SET.add(cp);
    }
  }
}

for (const spec of Object.values(ACTIVE_STYLE_SPECS)) {
  registerSpecForReverse(spec);
}
for (const spec of EXTRA_STRIP_SPECS) {
  registerSpecForReverse(spec);
}

// Also recognize fullwidth ASCII (U+FF01..U+FF5E) and ideographic space (U+3000) when stripping.
REVERSE_PLAIN_MAP.set(0x3000, ' ');
for (let cp = 0xff01; cp <= 0xff5e; cp += 1) {
  REVERSE_PLAIN_MAP.set(cp, String.fromCharCode(cp - 0xfee0));
}

export function assertMaxLength(text: string): void {
  if (text.length > MAX_INPUT_LENGTH) {
    throw new RangeError(
      `Input exceeds maximum length of ${MAX_INPUT_LENGTH} UTF-16 code units.`,
    );
  }
}

function clampIndex(value: number, max: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(max, Math.trunc(value)));
}

export function stripCharToPlain(ch: string): {
  char: string;
  wasStyled: boolean;
  wasBmpException: boolean;
} {
  const cp = ch.codePointAt(0);
  if (cp === undefined) {
    return { char: ch, wasStyled: false, wasBmpException: false };
  }
  const plain = REVERSE_PLAIN_MAP.get(cp);
  if (plain !== undefined) {
    return {
      char: plain,
      wasStyled: true,
      wasBmpException: BMP_EXCEPTION_SET.has(cp),
    };
  }
  return { char: ch, wasStyled: false, wasBmpException: false };
}

export function styleChar(
  ch: string,
  style: Exclude<SocialStyleId, 'plain'>,
): string {
  const normalized = stripCharToPlain(ch).char;
  const code = normalized.codePointAt(0);
  if (code === undefined) return ch;
  const spec = ACTIVE_STYLE_SPECS[style];

  if (code >= 65 && code <= 90 && spec.upperStart !== undefined) {
    const exception = spec.upperExceptions?.[normalized];
    return String.fromCodePoint(exception ?? spec.upperStart + (code - 65));
  }
  if (code >= 97 && code <= 122 && spec.lowerStart !== undefined) {
    const exception = spec.lowerExceptions?.[normalized];
    return String.fromCodePoint(exception ?? spec.lowerStart + (code - 97));
  }
  if (code >= 48 && code <= 57 && spec.digitStart !== undefined) {
    return String.fromCodePoint(spec.digitStart + (code - 48));
  }
  return ch;
}

export function stripToPlain(
  text: string,
  options?: { removeBrailleSpacers?: boolean },
): { text: string; replacedCount: number; removedSpacers: number } {
  assertMaxLength(text);
  const removeSpacers = options?.removeBrailleSpacers ?? true;
  let replacedCount = 0;
  let removedSpacers = 0;
  let output = '';

  for (const ch of text) {
    if (removeSpacers && ch === BRAILLE_BLANK) {
      removedSpacers += 1;
      continue;
    }
    const stripped = stripCharToPlain(ch);
    if (stripped.wasStyled) {
      replacedCount += 1;
    }
    output += stripped.char;
  }

  return { text: output, replacedCount, removedSpacers };
}

export function transformText(
  text: string,
  style: SocialStyleId,
): { text: string; changedCount: number } {
  assertMaxLength(text);
  if (style === 'plain') {
    const res = stripToPlain(text, { removeBrailleSpacers: false });
    return { text: res.text, changedCount: res.replacedCount };
  }
  let changedCount = 0;
  let output = '';
  for (const ch of text) {
    const next = styleChar(ch, style);
    if (next !== ch) {
      changedCount += 1;
    }
    output += next;
  }
  return { text: output, changedCount };
}

function getLineBoundsForRange(
  text: string,
  start: number,
  end: number,
): { lineStart: number; lineEnd: number } {
  const safeStart = clampIndex(Math.min(start, end), text.length);
  const safeEnd = clampIndex(Math.max(start, end), text.length);

  const prevNl = text.lastIndexOf('\n', Math.max(0, safeStart - 1));
  const lineStart = safeStart === 0 ? 0 : prevNl === -1 ? 0 : prevNl + 1;

  // If selection ends exactly on a newline boundary and spans > 0 chars, exclude that trailing line.
  const searchFrom =
    safeEnd > safeStart && text[safeEnd - 1] === '\n' ? safeEnd - 1 : safeEnd;
  const nextNl = text.indexOf('\n', searchFrom);
  const lineEnd = nextNl === -1 ? text.length : nextNl;

  return { lineStart, lineEnd };
}

export function applyStyleToRange(
  text: string,
  start: number,
  end: number,
  style: SocialStyleId,
): StyleTransformResult {
  assertMaxLength(text);
  const safeStart = clampIndex(Math.min(start, end), text.length);
  const safeEnd = clampIndex(Math.max(start, end), text.length);

  const isCollapsed = safeStart === safeEnd;
  const range = isCollapsed
    ? getLineBoundsForRange(text, safeStart, safeEnd)
    : { lineStart: safeStart, lineEnd: safeEnd };

  const targetSlice = text.slice(range.lineStart, range.lineEnd);
  const transformed = transformText(targetSlice, style);
  const nextText =
    text.slice(0, range.lineStart) +
    transformed.text +
    text.slice(range.lineEnd);

  return {
    text: nextText,
    selectionStart: range.lineStart,
    selectionEnd: range.lineStart + transformed.text.length,
    changedCount: transformed.changedCount,
  };
}

const KNOWN_BULLET_PREFIXES: readonly string[] = [
  ...Object.values(BULLET_CHARS),
  ...NUMBER_EMOJIS,
];

function stripLeadingMarker(line: string): {
  leadingSpace: string;
  marker: string | null;
  rest: string;
} {
  const spaceMatch = /^([ \t]*)/.exec(line);
  const leadingSpace = spaceMatch ? spaceMatch[1] : '';
  const afterSpace = line.slice(leadingSpace.length);

  for (const prefix of KNOWN_BULLET_PREFIXES) {
    if (afterSpace.startsWith(prefix + ' ')) {
      return {
        leadingSpace,
        marker: prefix,
        rest: afterSpace.slice(prefix.length + 1),
      };
    }
    if (afterSpace === prefix) {
      return {
        leadingSpace,
        marker: prefix,
        rest: '',
      };
    }
  }

  return { leadingSpace, marker: null, rest: afterSpace };
}

function isBlankOrSpacerLine(line: string): boolean {
  return line.replaceAll(BRAILLE_BLANK, '').trim().length === 0;
}

export function toggleBulletOnRange(
  text: string,
  start: number,
  end: number,
  bulletId: BulletId,
): StyleTransformResult {
  assertMaxLength(text);
  const bullet = BULLET_CHARS[bulletId];
  const { lineStart, lineEnd } = getLineBoundsForRange(text, start, end);
  const block = text.slice(lineStart, lineEnd);
  const lines = block.split('\n');

  const nonEmptyIndices: number[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    if (!isBlankOrSpacerLine(lines[i])) {
      nonEmptyIndices.push(i);
    }
  }

  // If the cursor is on a single empty line, insert the bullet directly there.
  if (nonEmptyIndices.length === 0) {
    const updatedBlock = `${bullet} `;
    return {
      text: text.slice(0, lineStart) + updatedBlock + text.slice(lineEnd),
      selectionStart: lineStart + updatedBlock.length,
      selectionEnd: lineStart + updatedBlock.length,
      changedCount: 1,
    };
  }

  const allAlreadyBullet = nonEmptyIndices.every(
    (idx) => stripLeadingMarker(lines[idx]).marker === bullet,
  );

  let changedCount = 0;
  const nextLines = lines.map((line, idx) => {
    if (!nonEmptyIndices.includes(idx)) return line;
    const parsed = stripLeadingMarker(line);
    changedCount += 1;
    if (allAlreadyBullet) {
      return parsed.leadingSpace + parsed.rest;
    }
    return `${parsed.leadingSpace}${bullet} ${parsed.rest}`;
  });

  const nextBlock = nextLines.join('\n');
  return {
    text: text.slice(0, lineStart) + nextBlock + text.slice(lineEnd),
    selectionStart: lineStart,
    selectionEnd: lineStart + nextBlock.length,
    changedCount,
  };
}

function getNumberMarker(indexZeroBased: number): string {
  if (indexZeroBased < NUMBER_EMOJIS.length) {
    return NUMBER_EMOJIS[indexZeroBased];
  }
  return `${indexZeroBased + 1}.`;
}

export function applyNumberedEmojisToRange(
  text: string,
  start: number,
  end: number,
): StyleTransformResult {
  assertMaxLength(text);
  const { lineStart, lineEnd } = getLineBoundsForRange(text, start, end);
  const block = text.slice(lineStart, lineEnd);
  const lines = block.split('\n');

  const nonEmptyIndices: number[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    if (!isBlankOrSpacerLine(lines[i])) {
      nonEmptyIndices.push(i);
    }
  }

  if (nonEmptyIndices.length === 0) {
    const starter = `${NUMBER_EMOJIS[0]} `;
    return {
      text: text.slice(0, lineStart) + starter + text.slice(lineEnd),
      selectionStart: lineStart + starter.length,
      selectionEnd: lineStart + starter.length,
      changedCount: 1,
    };
  }

  const numberEmojiSet = new Set<string>(NUMBER_EMOJIS);
  const allAlreadyNumbered = nonEmptyIndices.every((idx) => {
    const marker = stripLeadingMarker(lines[idx]).marker;
    return marker !== null && numberEmojiSet.has(marker);
  });

  let counter = 0;
  let changedCount = 0;
  const nextLines = lines.map((line, idx) => {
    if (!nonEmptyIndices.includes(idx)) return line;
    const parsed = stripLeadingMarker(line);
    changedCount += 1;
    if (allAlreadyNumbered) {
      return parsed.leadingSpace + parsed.rest;
    }
    const marker = getNumberMarker(counter);
    counter += 1;
    return `${parsed.leadingSpace}${marker} ${parsed.rest}`;
  });

  const nextBlock = nextLines.join('\n');
  return {
    text: text.slice(0, lineStart) + nextBlock + text.slice(lineEnd),
    selectionStart: lineStart,
    selectionEnd: lineStart + nextBlock.length,
    changedCount,
  };
}

export function insertDividerAtRange(
  text: string,
  start: number,
  end: number,
  dividerId: DividerId,
): StyleTransformResult {
  assertMaxLength(text);
  const safeStart = clampIndex(Math.min(start, end), text.length);
  const safeEnd = clampIndex(Math.max(start, end), text.length);
  const divider = DIVIDER_STRINGS[dividerId];

  const before = text.slice(0, safeStart);
  const after = text.slice(safeEnd);

  const prefix = before.length === 0 || before.endsWith('\n') ? '' : '\n';
  const suffix = after.length === 0 || after.startsWith('\n') ? '' : '\n';
  const inserted = `${prefix}${divider}${suffix}`;
  const nextText = before + inserted + after;
  const caret = before.length + inserted.length;

  return {
    text: nextText,
    selectionStart: caret,
    selectionEnd: caret,
    changedCount: 1,
  };
}

export function applyBrailleSpacers(text: string): {
  text: string;
  spacerLines: number;
} {
  assertMaxLength(text);
  const lines = text.split('\n');
  let spacerLines = 0;
  const nextLines = lines.map((line, idx) => {
    const isEdge = idx === 0 || idx === lines.length - 1;
    if (!isEdge && line.trim() === '') {
      spacerLines += 1;
      return BRAILLE_BLANK;
    }
    if (!isEdge && line === BRAILLE_BLANK) {
      spacerLines += 1;
      return BRAILLE_BLANK;
    }
    return line;
  });
  return { text: nextLines.join('\n'), spacerLines };
}

export function removeBrailleSpacers(text: string): {
  text: string;
  removedLines: number;
} {
  assertMaxLength(text);
  const lines = text.split('\n');
  let removedLines = 0;
  const nextLines = lines.map((line) => {
    if (line.includes(BRAILLE_BLANK) && line.replaceAll(BRAILLE_BLANK, '').trim() === '') {
      removedLines += 1;
      return '';
    }
    return line;
  });
  return { text: nextLines.join('\n'), removedLines };
}

export function countCodePoints(text: string): number {
  let count = 0;
  for (const _ch of text) {
    count += 1;
  }
  return count;
}

export function sliceByCodePoints(text: string, limit: number): FoldSlice {
  const safeLimit = Math.max(0, Math.trunc(limit));
  const codePoints = Array.from(text);
  const charCount = codePoints.length;

  if (charCount <= safeLimit) {
    return {
      before: text,
      after: '',
      isTruncated: false,
      cutoffIndex: charCount,
      charCount,
    };
  }

  return {
    before: codePoints.slice(0, safeLimit).join(''),
    after: codePoints.slice(safeLimit).join(''),
    isTruncated: true,
    cutoffIndex: safeLimit,
    charCount,
  };
}

const HASHTAG_RE = /(?:^|[\s\u2800(\[{,;!?])(#[\p{L}\p{N}_]+)/gu;

export function extractHashtags(text: string): string[] {
  const tags: string[] = [];
  for (const match of text.matchAll(HASHTAG_RE)) {
    if (match[1]) {
      tags.push(match[1]);
    }
  }
  return tags;
}

function getLineCount(text: string): number {
  if (!text) return 0;
  return text.split('\n').length;
}

export function computeLinkedInPreview(text: string): LinkedInPreview {
  const charCount = countCodePoints(text);
  const mobile = sliceByCodePoints(text, LINKEDIN_MOBILE_FOLD);
  const desktop = sliceByCodePoints(text, LINKEDIN_DESKTOP_FOLD);
  const lines = text ? text.split('\n') : [];

  const mobileHookLines = mobile.before ? mobile.before.split('\n').length : 0;
  const hasMoreThanThreeLines = lines.length > 3;

  const hookFitsMobile = !mobile.isTruncated && !hasMoreThanThreeLines;
  const hookFitsDesktop = !desktop.isTruncated;

  return {
    mobile,
    desktop,
    charCount,
    utf16Count: text.length,
    limit: LINKEDIN_CHAR_LIMIT,
    remaining: LINKEDIN_CHAR_LIMIT - charCount,
    overLimit: charCount > LINKEDIN_CHAR_LIMIT,
    lineCount: getLineCount(text),
    hookLineCount: mobileHookLines,
    hookFitsMobile,
    hookFitsDesktop,
  };
}

export function computeInstagramPreview(text: string): InstagramPreview {
  const charCount = countCodePoints(text);
  const fold = sliceByCodePoints(text, INSTAGRAM_FOLD);
  const hashtags = extractHashtags(text);
  const uniqueLower = new Set(hashtags.map((tag) => tag.toLowerCase()));
  const lines = text ? text.split('\n') : [];

  let blankLinesCount = 0;
  let brailleLinesCount = 0;
  for (const line of lines) {
    if (line.trim() === '') {
      blankLinesCount += 1;
    } else if (line.replaceAll(BRAILLE_BLANK, '').trim() === '') {
      brailleLinesCount += 1;
    }
  }

  return {
    fold,
    charCount,
    utf16Count: text.length,
    captionLimit: INSTAGRAM_CAPTION_LIMIT,
    captionRemaining: INSTAGRAM_CAPTION_LIMIT - charCount,
    captionOverLimit: charCount > INSTAGRAM_CAPTION_LIMIT,
    bioLimit: INSTAGRAM_BIO_LIMIT,
    bioRemaining: INSTAGRAM_BIO_LIMIT - charCount,
    bioOverLimit: charCount > INSTAGRAM_BIO_LIMIT,
    hashtagCount: hashtags.length,
    uniqueHashtagCount: uniqueLower.size,
    hashtagLimit: INSTAGRAM_HASHTAG_LIMIT,
    hashtagOverLimit: hashtags.length > INSTAGRAM_HASHTAG_LIMIT,
    hashtags,
    blankLinesCount,
    brailleLinesCount,
  };
}

// Per X / twitter-text v3 weighting rules:
// URLs count as 23 weighted chars; U+0000..U+10FF and select punctuation count as 1;
// CJK, emojis, and SMP Mathematical Alphanumeric symbols count as 2.
function getXCodePointWeight(cp: number): 1 | 2 {
  if (
    cp <= 0x10ff ||
    (cp >= 0x2000 && cp <= 0x200d) ||
    (cp >= 0x2010 && cp <= 0x201f) ||
    (cp >= 0x2032 && cp <= 0x2037)
  ) {
    return 1;
  }
  return 2;
}

const URL_RE = /(?:https?:\/\/|www\.)[^\s\u2800<>()]+/gi;

export function computeXPreview(text: string): XPreview {
  let weightedChars = 0;
  let urlCount = 0;
  let doubleWeightCount = 0;
  let cursor = 0;

  for (const match of text.matchAll(URL_RE)) {
    const start = match.index ?? 0;
    const rawUrl = match[0];
    // Trim trailing sentence punctuation commonly outside a URL.
    const trimmedUrl = rawUrl.replace(/[.,;:!?)]+$/, '');
    const beforeSegment = text.slice(cursor, start);
    for (const ch of beforeSegment) {
      const cp = ch.codePointAt(0) ?? 0;
      const w = getXCodePointWeight(cp);
      weightedChars += w;
      if (w === 2) doubleWeightCount += 1;
    }
    weightedChars += X_URL_WEIGHT;
    urlCount += 1;
    cursor = start + trimmedUrl.length;
  }

  const tailSegment = text.slice(cursor);
  for (const ch of tailSegment) {
    const cp = ch.codePointAt(0) ?? 0;
    const w = getXCodePointWeight(cp);
    weightedChars += w;
    if (w === 2) doubleWeightCount += 1;
  }

  const threadCount =
    weightedChars === 0 ? 0 : Math.ceil(weightedChars / X_WEIGHTED_LIMIT);

  return {
    weightedChars,
    limit: X_WEIGHTED_LIMIT,
    remaining: X_WEIGHTED_LIMIT - weightedChars,
    overLimit: weightedChars > X_WEIGHTED_LIMIT,
    urlCount,
    doubleWeightCount,
    threadCount,
  };
}

export function analyzeAccessibility(text: string): AccessibilityMetrics {
  let styledMathCount = 0;
  let bmpExceptionCount = 0;
  let brailleSpacerCount = 0;
  let asciiLetterCount = 0;
  let totalCodePoints = 0;

  for (const ch of text) {
    const cp = ch.codePointAt(0);
    if (cp === undefined) continue;
    totalCodePoints += 1;
    if (ch === BRAILLE_BLANK) {
      brailleSpacerCount += 1;
      continue;
    }
    if (STYLED_MATH_SET.has(cp)) {
      styledMathCount += 1;
      if (BMP_EXCEPTION_SET.has(cp)) {
        bmpExceptionCount += 1;
      }
      continue;
    }
    if ((cp >= 65 && cp <= 90) || (cp >= 97 && cp <= 122)) {
      asciiLetterCount += 1;
    }
  }

  const letterBase = styledMathCount + asciiLetterCount;
  const styledFraction = letterBase === 0 ? 0 : styledMathCount / letterBase;

  let risk: AccessibilityMetrics['risk'] = 'none';
  if (styledMathCount > 0) {
    risk = styledFraction >= 0.35 || styledMathCount >= 40 ? 'high' : 'low';
  }

  return {
    styledMathCount,
    bmpExceptionCount,
    brailleSpacerCount,
    asciiLetterCount,
    totalCodePoints,
    styledFraction,
    risk,
  };
}
