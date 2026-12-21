export const MAX_INPUT_CHARS = 500_000;

export type LineEndingMode = 'keep' | 'lf' | 'crlf';
export type TabMode = 'keep' | 'tabsToSpaces' | 'spacesToTabs';
export type TabWidth = 2 | 4 | 8;
export type BlankLineMode = 'keep' | 'collapse' | 'remove';
export type PresetId = 'pdf' | 'trailing' | 'flatten' | 'markdown' | 'purge';

export type CleanerOptions = {
  stripInvisible: boolean;
  normalizeUnicodeSpaces: boolean;
  stripControlChars: boolean;
  lineEndingMode: LineEndingMode;
  tabMode: TabMode;
  tabWidth: TabWidth;
  trimLeading: boolean;
  trimTrailing: boolean;
  collapseSpaces: boolean;
  preserveIndent: boolean;
  blankLineMode: BlankLineMode;
  unwrapParagraphs: boolean;
  trimOuter: boolean;
  ensureTrailingNewline: boolean;
};

export type PipelineStepId =
  | 'stripInvisible'
  | 'normalizeUnicodeSpaces'
  | 'stripControlChars'
  | 'lineEndings'
  | 'tabs'
  | 'trimLeading'
  | 'trimTrailing'
  | 'collapseSpaces'
  | 'blankLines'
  | 'unwrapParagraphs'
  | 'trimOuter'
  | 'trailingNewline';

export type PipelineStepReport = {
  id: PipelineStepId;
  enabled: boolean;
  changedCount: number;
};

export type InvisibleKind =
  | 'bom'
  | 'zwsp'
  | 'zwnj'
  | 'zwj'
  | 'wordJoiner'
  | 'softHyphen'
  | 'nbsp'
  | 'ideographicSpace'
  | 'otherUnicodeSpace'
  | 'tab'
  | 'cr'
  | 'lf'
  | 'control';

export type InvisibleCounts = Record<InvisibleKind, number>;

export type CleanerStats = {
  inputChars: number;
  outputChars: number;
  charsRemoved: number;
  charsAdded: number;
  charDelta: number;
  inputBytes: number;
  outputBytes: number;
  bytesSaved: number;
  inputLines: number;
  outputLines: number;
  lineDelta: number;
  invisibleRemoved: number;
  unicodeSpacesReplaced: number;
  controlCharsRemoved: number;
  lineEndingsNormalized: number;
  tabsConverted: number;
  leadingSpacesRemoved: number;
  trailingSpacesRemoved: number;
  spacesCollapsed: number;
  blankLinesRemoved: number;
  linesUnwrapped: number;
  reductionFraction: number;
  inputInvisible: InvisibleCounts;
  outputInvisible: InvisibleCounts;
};

export type ValidationError = {
  code: 'tooLong';
  length: number;
  max: number;
};

export type CleanerResult = {
  ok: true;
  output: string;
  stats: CleanerStats;
  steps: PipelineStepReport[];
};

export type CleanerFailure = {
  ok: false;
  error: ValidationError;
};

export const PRESET_ORDER: readonly PresetId[] = [
  'pdf',
  'trailing',
  'flatten',
  'markdown',
  'purge',
];

export const PRESETS: Record<PresetId, CleanerOptions> = {
  pdf: {
    stripInvisible: true,
    normalizeUnicodeSpaces: true,
    stripControlChars: true,
    lineEndingMode: 'lf',
    tabMode: 'tabsToSpaces',
    tabWidth: 4,
    trimLeading: false,
    trimTrailing: true,
    collapseSpaces: true,
    preserveIndent: true,
    blankLineMode: 'collapse',
    unwrapParagraphs: true,
    trimOuter: true,
    ensureTrailingNewline: false,
  },
  trailing: {
    stripInvisible: false,
    normalizeUnicodeSpaces: false,
    stripControlChars: false,
    lineEndingMode: 'keep',
    tabMode: 'keep',
    tabWidth: 4,
    trimLeading: false,
    trimTrailing: true,
    collapseSpaces: false,
    preserveIndent: true,
    blankLineMode: 'keep',
    unwrapParagraphs: false,
    trimOuter: false,
    ensureTrailingNewline: false,
  },
  flatten: {
    stripInvisible: true,
    normalizeUnicodeSpaces: true,
    stripControlChars: true,
    lineEndingMode: 'lf',
    tabMode: 'tabsToSpaces',
    tabWidth: 4,
    trimLeading: true,
    trimTrailing: true,
    collapseSpaces: true,
    preserveIndent: false,
    blankLineMode: 'remove',
    unwrapParagraphs: true,
    trimOuter: true,
    ensureTrailingNewline: false,
  },
  markdown: {
    stripInvisible: true,
    normalizeUnicodeSpaces: true,
    stripControlChars: true,
    lineEndingMode: 'lf',
    tabMode: 'tabsToSpaces',
    tabWidth: 2,
    trimLeading: false,
    trimTrailing: true,
    collapseSpaces: false,
    preserveIndent: true,
    blankLineMode: 'collapse',
    unwrapParagraphs: false,
    trimOuter: true,
    ensureTrailingNewline: true,
  },
  purge: {
    stripInvisible: true,
    normalizeUnicodeSpaces: true,
    stripControlChars: true,
    lineEndingMode: 'lf',
    tabMode: 'tabsToSpaces',
    tabWidth: 4,
    trimLeading: true,
    trimTrailing: true,
    collapseSpaces: true,
    preserveIndent: false,
    blankLineMode: 'collapse',
    unwrapParagraphs: false,
    trimOuter: true,
    ensureTrailingNewline: false,
  },
};

export const DEFAULT_PRESET: PresetId = 'pdf';
export const DEFAULT_OPTIONS: CleanerOptions = { ...PRESETS[DEFAULT_PRESET] };

export const INVISIBLE_KINDS: readonly InvisibleKind[] = [
  'bom',
  'zwsp',
  'zwnj',
  'zwj',
  'wordJoiner',
  'softHyphen',
  'nbsp',
  'ideographicSpace',
  'otherUnicodeSpace',
  'tab',
  'cr',
  'lf',
  'control',
];

export const DEFAULT_SAMPLE_TEXT = [
  '\uFEFFQuarterly\u00A0\u00A0Product   Summary   ',
  'Prepared\u200B for\u200C the   design\u2009team\t  ',
  'with\u00AD copied\u3000notes from PDF.   ',
  '',
  '   ',
  '',
  '  Indented\tsection:\t\tKey   takeaways  ',
  'Customer\u00A0retention   improved across   ',
  'all\u2060 active   regions\u0007 this quarter.  ',
  '\t',
  'Action   items:   verify   links,   trim   ',
  'exports,\u200D and publish   clean copy.   ',
  '',
].join('\r\n');

const INVISIBLE_RE = /[\uFEFF\u200B\u200C\u200D\u2060\u00AD]/g;
const UNICODE_SPACE_RE = /[\u00A0\u1680\u2000-\u200A\u202F\u205F\u3000]/g;
// eslint-disable-next-line no-control-regex
const CONTROL_CHAR_RE = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g;

export function utf8ByteLength(text: string): number {
  let bytes = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code <= 0x7f) {
      bytes += 1;
    } else if (code <= 0x7ff) {
      bytes += 2;
    } else if (code >= 0xd800 && code <= 0xdbff) {
      const next = i + 1 < text.length ? text.charCodeAt(i + 1) : 0;
      if (next >= 0xdc00 && next <= 0xdfff) {
        bytes += 4;
        i += 1;
      } else {
        bytes += 3;
      }
    } else {
      bytes += 3;
    }
  }
  return bytes;
}

export function createEmptyInvisibleCounts(): InvisibleCounts {
  return {
    bom: 0,
    zwsp: 0,
    zwnj: 0,
    zwj: 0,
    wordJoiner: 0,
    softHyphen: 0,
    nbsp: 0,
    ideographicSpace: 0,
    otherUnicodeSpace: 0,
    tab: 0,
    cr: 0,
    lf: 0,
    control: 0,
  };
}

export function inspectInvisibleChars(text: string): InvisibleCounts {
  const counts = createEmptyInvisibleCounts();
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code === 0xfeff) {
      counts.bom += 1;
    } else if (code === 0x200b) {
      counts.zwsp += 1;
    } else if (code === 0x200c) {
      counts.zwnj += 1;
    } else if (code === 0x200d) {
      counts.zwj += 1;
    } else if (code === 0x2060) {
      counts.wordJoiner += 1;
    } else if (code === 0x00ad) {
      counts.softHyphen += 1;
    } else if (code === 0x00a0) {
      counts.nbsp += 1;
    } else if (code === 0x3000) {
      counts.ideographicSpace += 1;
    } else if (
      code === 0x1680 ||
      (code >= 0x2000 && code <= 0x200a) ||
      code === 0x202f ||
      code === 0x205f
    ) {
      counts.otherUnicodeSpace += 1;
    } else if (code === 0x09) {
      counts.tab += 1;
    } else if (code === 0x0d) {
      counts.cr += 1;
    } else if (code === 0x0a) {
      counts.lf += 1;
    } else if (
      (code >= 0x00 && code <= 0x08) ||
      code === 0x0b ||
      code === 0x0c ||
      (code >= 0x0e && code <= 0x1f) ||
      code === 0x7f
    ) {
      counts.control += 1;
    }
  }
  return counts;
}

export function countLines(text: string): number {
  if (text.length === 0) return 0;
  let lines = 1;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code === 0x0d) {
      lines += 1;
      if (i + 1 < text.length && text.charCodeAt(i + 1) === 0x0a) {
        i += 1;
      }
    } else if (code === 0x0a) {
      lines += 1;
    }
  }
  return lines;
}

type LineToken = {
  text: string;
  eol: string;
};

function splitLinesWithEol(text: string): LineToken[] {
  const result: LineToken[] = [];
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code === 0x0d) {
      const hasLf = i + 1 < text.length && text.charCodeAt(i + 1) === 0x0a;
      const eol = hasLf ? '\r\n' : '\r';
      result.push({ text: text.slice(start, i), eol });
      if (hasLf) i += 1;
      start = i + 1;
    } else if (code === 0x0a) {
      result.push({ text: text.slice(start, i), eol: '\n' });
      start = i + 1;
    }
  }
  result.push({ text: text.slice(start), eol: '' });
  return result;
}

function joinLinesWithEol(tokens: LineToken[]): string {
  let out = '';
  for (let i = 0; i < tokens.length; i++) {
    out += tokens[i].text + tokens[i].eol;
  }
  return out;
}

function isBlankLineContent(lineText: string): boolean {
  return /^[ \t]*$/.test(lineText);
}

export function validateInput(input: string): ValidationError | null {
  if (input.length > MAX_INPUT_CHARS) {
    return { code: 'tooLong', length: input.length, max: MAX_INPUT_CHARS };
  }
  return null;
}

export function matchesPreset(options: CleanerOptions, presetId: PresetId): boolean {
  const target = PRESETS[presetId];
  return (
    options.stripInvisible === target.stripInvisible &&
    options.normalizeUnicodeSpaces === target.normalizeUnicodeSpaces &&
    options.stripControlChars === target.stripControlChars &&
    options.lineEndingMode === target.lineEndingMode &&
    options.tabMode === target.tabMode &&
    options.tabWidth === target.tabWidth &&
    options.trimLeading === target.trimLeading &&
    options.trimTrailing === target.trimTrailing &&
    options.collapseSpaces === target.collapseSpaces &&
    options.preserveIndent === target.preserveIndent &&
    options.blankLineMode === target.blankLineMode &&
    options.unwrapParagraphs === target.unwrapParagraphs &&
    options.trimOuter === target.trimOuter &&
    options.ensureTrailingNewline === target.ensureTrailingNewline
  );
}

export function detectActivePreset(options: CleanerOptions): PresetId | null {
  for (const id of PRESET_ORDER) {
    if (matchesPreset(options, id)) return id;
  }
  return null;
}

export function cleanText(input: string, options: CleanerOptions): CleanerResult | CleanerFailure {
  const validationError = validateInput(input);
  if (validationError) {
    return { ok: false, error: validationError };
  }

  const inputInvisible = inspectInvisibleChars(input);
  const inputChars = input.length;
  const inputBytes = utf8ByteLength(input);
  const inputLines = countLines(input);

  let working = input;
  let invisibleRemoved = 0;
  let unicodeSpacesReplaced = 0;
  let controlCharsRemoved = 0;
  let lineEndingsNormalized = 0;
  let tabsConverted = 0;
  let leadingSpacesRemoved = 0;
  let trailingSpacesRemoved = 0;
  let spacesCollapsed = 0;
  let blankLinesRemoved = 0;
  let linesUnwrapped = 0;
  let trimOuterChanges = 0;
  let trailingNewlineChanges = 0;

  // 1. Strip BOM & invisible zero-width characters
  if (options.stripInvisible) {
    working = working.replace(INVISIBLE_RE, () => {
      invisibleRemoved += 1;
      return '';
    });
  }

  // 2. Convert NBSP & special Unicode spaces -> ASCII space
  if (options.normalizeUnicodeSpaces) {
    working = working.replace(UNICODE_SPACE_RE, () => {
      unicodeSpacesReplaced += 1;
      return ' ';
    });
  }

  // 3. Strip ASCII control characters (keeping \n, \r, \t)
  if (options.stripControlChars) {
    working = working.replace(CONTROL_CHAR_RE, () => {
      controlCharsRemoved += 1;
      return '';
    });
  }

  // 4. Normalize line endings
  if (options.lineEndingMode === 'lf') {
    working = working.replace(/\r\n|\r/g, () => {
      lineEndingsNormalized += 1;
      return '\n';
    });
  } else if (options.lineEndingMode === 'crlf') {
    working = working.replace(/\r\n|\r|\n/g, (match) => {
      if (match !== '\r\n') lineEndingsNormalized += 1;
      return '\r\n';
    });
  }

  // 5. Tabs <-> Spaces conversion
  const spacesPerTab = ' '.repeat(options.tabWidth);
  if (options.tabMode === 'tabsToSpaces') {
    working = working.replace(/\t/g, () => {
      tabsConverted += 1;
      return spacesPerTab;
    });
  } else if (options.tabMode === 'spacesToTabs') {
    const spacesRe = new RegExp(` {${options.tabWidth}}`, 'g');
    working = working.replace(spacesRe, () => {
      tabsConverted += 1;
      return '\t';
    });
  }

  // Line-based operations (steps 6–10)
  let tokens = splitLinesWithEol(working);

  // 6. Trim leading whitespace per line
  if (options.trimLeading) {
    for (let i = 0; i < tokens.length; i++) {
      const orig = tokens[i].text;
      const next = orig.replace(/^[ \t]+/, '');
      if (next.length !== orig.length) {
        leadingSpacesRemoved += orig.length - next.length;
        tokens[i] = { text: next, eol: tokens[i].eol };
      }
    }
  }

  // 7. Trim trailing whitespace per line
  if (options.trimTrailing) {
    for (let i = 0; i < tokens.length; i++) {
      const orig = tokens[i].text;
      const next = orig.replace(/[ \t]+$/, '');
      if (next.length !== orig.length) {
        trailingSpacesRemoved += orig.length - next.length;
        tokens[i] = { text: next, eol: tokens[i].eol };
      }
    }
  }

  // 8. Collapse multiple consecutive spaces inside lines
  if (options.collapseSpaces) {
    for (let i = 0; i < tokens.length; i++) {
      const orig = tokens[i].text;
      if (options.preserveIndent && !options.trimLeading) {
        const match = /^([ \t]*)(.*)$/.exec(orig);
        if (match) {
          const indent = match[1];
          const body = match[2];
          if (body.length > 0) {
            const nextBody = body.replace(/ {2,}/g, (run) => {
              spacesCollapsed += run.length - 1;
              return ' ';
            });
            if (nextBody !== body) {
              tokens[i] = { text: indent + nextBody, eol: tokens[i].eol };
            }
          }
        }
      } else {
        const next = orig.replace(/ {2,}/g, (run) => {
          spacesCollapsed += run.length - 1;
          return ' ';
        });
        if (next !== orig) {
          tokens[i] = { text: next, eol: tokens[i].eol };
        }
      }
    }
  }

  // 9. Blank lines mode (runs before unwrap so 'remove' enables true single-line flatten)
  if (options.blankLineMode === 'collapse') {
    const kept: LineToken[] = [];
    let prevBlank = false;
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      const blank = isBlankLineContent(tok.text);
      if (blank) {
        if (prevBlank) {
          blankLinesRemoved += 1;
          // If the removed blank line was the final token (no EOL), transfer empty EOL to previous kept line
          if (tok.eol === '' && kept.length > 0) {
            kept[kept.length - 1] = { text: kept[kept.length - 1].text, eol: '' };
          }
          continue;
        }
        prevBlank = true;
        kept.push({ text: '', eol: tok.eol });
      } else {
        prevBlank = false;
        kept.push(tok);
      }
    }
    tokens = kept;
  } else if (options.blankLineMode === 'remove') {
    const kept: LineToken[] = [];
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      if (isBlankLineContent(tok.text)) {
        // Avoid counting a solitary trailing empty slot caused by a final newline
        const isTrailingEmptyAfterNewline = i === tokens.length - 1 && tokens.length > 1 && tok.text === '';
        if (!isTrailingEmptyAfterNewline) {
          blankLinesRemoved += 1;
        }
        if (tok.eol === '' && kept.length > 0) {
          kept[kept.length - 1] = { text: kept[kept.length - 1].text, eol: '' };
        }
        continue;
      }
      kept.push(tok);
    }
    tokens = kept;
  }

  // 10. Unwrap hard-wrapped paragraphs (join single newlines inside paragraphs)
  if (options.unwrapParagraphs && tokens.length > 1) {
    const merged: LineToken[] = [];
    for (let i = 0; i < tokens.length; i++) {
      const current = tokens[i];
      const currentBlank = isBlankLineContent(current.text);
      if (
        !currentBlank &&
        merged.length > 0 &&
        !isBlankLineContent(merged[merged.length - 1].text)
      ) {
        const prev = merged[merged.length - 1];
        const prevText = prev.text.replace(/[ \t]+$/, '');
        const currText = current.text.replace(/^[ \t]+/, '');
        merged[merged.length - 1] = {
          text: `${prevText} ${currText}`,
          eol: current.eol,
        };
        linesUnwrapped += 1;
      } else {
        merged.push(current);
      }
    }
    tokens = merged;
  }

  working = joinLinesWithEol(tokens);

  // 11. Trim outer whitespace
  if (options.trimOuter) {
    const before = working;
    const after = before.trim();
    if (after !== before) {
      trimOuterChanges = before.length - after.length;
      working = after;
    }
  }

  // 12. Ensure single trailing newline
  if (options.ensureTrailingNewline && working.length > 0) {
    const preferredEol = options.lineEndingMode === 'crlf' ? '\r\n' : '\n';
    const stripped = working.replace(/(?:\r\n|\r|\n)+$/, '');
    const next = stripped.length > 0 ? stripped + preferredEol : '';
    if (next !== working) {
      trailingNewlineChanges = Math.abs(next.length - working.length) || 1;
      working = next;
    }
  }

  const output = working;
  const outputInvisible = inspectInvisibleChars(output);
  const outputChars = output.length;
  const outputBytes = utf8ByteLength(output);
  const outputLines = countLines(output);
  const charDelta = outputChars - inputChars;
  const charsRemoved = Math.max(0, inputChars - outputChars);
  const charsAdded = Math.max(0, outputChars - inputChars);
  const bytesSaved = inputBytes - outputBytes;
  const lineDelta = outputLines - inputLines;
  const reductionFraction = inputChars > 0 ? Math.max(0, (inputChars - outputChars) / inputChars) : 0;

  const steps: PipelineStepReport[] = [
    { id: 'stripInvisible', enabled: options.stripInvisible, changedCount: invisibleRemoved },
    {
      id: 'normalizeUnicodeSpaces',
      enabled: options.normalizeUnicodeSpaces,
      changedCount: unicodeSpacesReplaced,
    },
    { id: 'stripControlChars', enabled: options.stripControlChars, changedCount: controlCharsRemoved },
    {
      id: 'lineEndings',
      enabled: options.lineEndingMode !== 'keep',
      changedCount: lineEndingsNormalized,
    },
    { id: 'tabs', enabled: options.tabMode !== 'keep', changedCount: tabsConverted },
    { id: 'trimLeading', enabled: options.trimLeading, changedCount: leadingSpacesRemoved },
    { id: 'trimTrailing', enabled: options.trimTrailing, changedCount: trailingSpacesRemoved },
    { id: 'collapseSpaces', enabled: options.collapseSpaces, changedCount: spacesCollapsed },
    {
      id: 'blankLines',
      enabled: options.blankLineMode !== 'keep',
      changedCount: blankLinesRemoved,
    },
    { id: 'unwrapParagraphs', enabled: options.unwrapParagraphs, changedCount: linesUnwrapped },
    { id: 'trimOuter', enabled: options.trimOuter, changedCount: trimOuterChanges },
    {
      id: 'trailingNewline',
      enabled: options.ensureTrailingNewline,
      changedCount: trailingNewlineChanges,
    },
  ];

  return {
    ok: true,
    output,
    stats: {
      inputChars,
      outputChars,
      charsRemoved,
      charsAdded,
      charDelta,
      inputBytes,
      outputBytes,
      bytesSaved,
      inputLines,
      outputLines,
      lineDelta,
      invisibleRemoved,
      unicodeSpacesReplaced,
      controlCharsRemoved,
      lineEndingsNormalized,
      tabsConverted,
      leadingSpacesRemoved,
      trailingSpacesRemoved,
      spacesCollapsed,
      blankLinesRemoved,
      linesUnwrapped,
      reductionFraction,
      inputInvisible,
      outputInvisible,
    },
    steps,
  };
}

export type GlyphTokenKind = 'text' | 'space' | 'nbsp' | 'tab' | 'cr' | 'lf' | 'zw' | 'control';

export type GlyphToken = {
  kind: GlyphTokenKind;
  value: string;
  breakAfter?: boolean;
};

export function tokenizeWhitespaceGlyphs(text: string): GlyphToken[] {
  const tokens: GlyphToken[] = [];
  let textBuffer = '';

  const flushText = () => {
    if (textBuffer.length > 0) {
      tokens.push({ kind: 'text', value: textBuffer });
      textBuffer = '';
    }
  };

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const code = text.charCodeAt(i);
    if (code === 0x20) {
      flushText();
      tokens.push({ kind: 'space', value: '·' });
    } else if (
      code === 0x00a0 ||
      code === 0x3000 ||
      code === 0x1680 ||
      (code >= 0x2000 && code <= 0x200a) ||
      code === 0x202f ||
      code === 0x205f
    ) {
      flushText();
      tokens.push({ kind: 'nbsp', value: '⍽' });
    } else if (code === 0x09) {
      flushText();
      tokens.push({ kind: 'tab', value: '→' });
    } else if (code === 0x0d) {
      flushText();
      const hasLf = i + 1 < text.length && text.charCodeAt(i + 1) === 0x0a;
      if (hasLf) {
        tokens.push({ kind: 'cr', value: '␍' });
        tokens.push({ kind: 'lf', value: '↵', breakAfter: true });
        i += 1;
      } else {
        tokens.push({ kind: 'cr', value: '␍', breakAfter: true });
      }
    } else if (code === 0x0a) {
      flushText();
      tokens.push({ kind: 'lf', value: '↵', breakAfter: true });
    } else if (
      code === 0xfeff ||
      code === 0x200b ||
      code === 0x200c ||
      code === 0x200d ||
      code === 0x2060 ||
      code === 0x00ad
    ) {
      flushText();
      tokens.push({ kind: 'zw', value: '⊘' });
    } else if (
      (code >= 0x00 && code <= 0x08) ||
      code === 0x0b ||
      code === 0x0c ||
      (code >= 0x0e && code <= 0x1f) ||
      code === 0x7f
    ) {
      flushText();
      tokens.push({ kind: 'control', value: '␦' });
    } else {
      textBuffer += ch;
    }
  }

  flushText();
  return tokens;
}

export function renderWhitespaceGlyphs(text: string): string {
  const tokens = tokenizeWhitespaceGlyphs(text);
  let out = '';
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    out += tok.value + (tok.breakAfter ? '\n' : '');
  }
  return out;
}

export function sumZeroWidthAndNbsp(counts: InvisibleCounts): number {
  return (
    counts.bom +
    counts.zwsp +
    counts.zwnj +
    counts.zwj +
    counts.wordJoiner +
    counts.softHyphen +
    counts.nbsp +
    counts.ideographicSpace +
    counts.otherUnicodeSpace
  );
}
