export const MAX_PDF_BYTES = 100 * 1024 * 1024;
export const LARGE_FILE_THRESHOLD_BYTES = 20 * 1024 * 1024;
export const DEFAULT_DEMO_FILENAME = 'lumi-field-guide-4-pages.pdf';

export type InflateFn = (compressed: Uint8Array) => Promise<Uint8Array>;

export type PdfAdvisory = 'scannedOrEmpty' | 'cidOrComplexFont';

export type PdfParseErrorCode = 'empty' | 'tooLarge' | 'notPdf' | 'encrypted' | 'corrupt';

export class PdfParseError extends Error {
  readonly code: PdfParseErrorCode;

  constructor(code: PdfParseErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'PdfParseError';
    this.code = code;
  }
}

export type OutputFormat = 'txt' | 'md' | 'json' | 'csv';

export type CleanupOptions = {
  includePageSeparators: boolean;
  dehyphenate: boolean;
  unwrapLines: boolean;
  collapseBlankLines: boolean;
  trimTrailingWhitespace: boolean;
};

export const DEFAULT_CLEANUP_OPTIONS: CleanupOptions = {
  includePageSeparators: true,
  dehyphenate: true,
  unwrapLines: true,
  collapseBlankLines: true,
  trimTrailingWhitespace: true,
};

export type ExtractedPage = {
  page: number;
  rawText: string;
  text: string;
  words: number;
  chars: number;
  lines: number;
  isLikelyEmpty: boolean;
};

export type PdfExtractionResult = {
  filename: string;
  pageCount: number;
  pages: ExtractedPage[];
  advisories: PdfAdvisory[];
  hasCompressedStreams: boolean;
  hasCidFonts: boolean;
  skippedStreams: number;
};

export type PageRangeResult = {
  pages: number[];
  invalidTokens: string[];
  outOfRangeTokens: string[];
  error: 'none' | 'invalid' | 'empty';
};

export type CsvHeaders = {
  page: string;
  words: string;
  chars: string;
  lines: string;
  text: string;
};

export type JsonExportPayload = {
  pageCount: number;
  pages: {
    page: number;
    text: string;
    words: number;
    chars: number;
  }[];
};

export type SampleGuideSection = {
  badge: string;
  title: string;
  accent: readonly [number, number, number];
  paragraphs: readonly string[];
  /** Raw multi-line text matching the drawn PDF lines (including intentional hyphenations). */
  rawLines: readonly string[];
};

export const SAMPLE_GUIDE_PAGES: readonly SampleGuideSection[] = [
  {
    badge: 'CHAPTER 01',
    title: 'Local Parsing Pipeline',
    accent: [0.05, 0.52, 0.44],
    paragraphs: [
      'Extracting selectable text directly inside the browser removes any need to upload private contracts, manuals, or research drafts to remote servers.',
      'This tool parses PDF object dictionaries, walks the page tree in true reading order, and inflates FlateDecode streams using native browser APIs with zero external workers.',
    ],
    rawLines: [
      'Local Parsing Pipeline',
      '',
      'Extracting selectable text directly inside the browser removes any',
      'need to upload private contracts, manuals, or research drafts to re-',
      'mote servers.',
      '',
      'This tool parses PDF object dictionaries, walks the page tree in',
      'true reading order, and inflates FlateDecode streams using native',
      'browser APIs with zero external workers.',
    ],
  },
  {
    badge: 'CHAPTER 02',
    title: 'Line Cleanup & Reflow',
    accent: [0.11, 0.42, 0.76],
    paragraphs: [
      'PDF generators break prose into fixed-width visual lines and frequently split long words with trailing hyphens across line endings.',
      'Enable de-hyphenation to rejoin split tokens like docu-ment or informa-tion, unwrap soft-wrapped lines into flowing paragraphs, and collapse stray blank lines cleanly.',
    ],
    rawLines: [
      'Line Cleanup & Reflow',
      '',
      'PDF generators break prose into fixed-width visual lines and fre-',
      'quently split long words with trailing hyphens across line endings.',
      '',
      'Enable de-hyphenation to rejoin split tokens like docu-',
      'ment or informa-',
      'tion, unwrap soft-wrapped lines into flowing paragraphs, and col-',
      'lapse stray blank lines cleanly.',
      '',
      '- Preserve bullet lists during paragraph reflow',
      '- Trim trailing whitespace on every line',
    ],
  },
  {
    badge: 'CHAPTER 03',
    title: 'Structured Export Formats',
    accent: [0.46, 0.28, 0.74],
    paragraphs: [
      'Once your target pages are filtered and cleaned, switch between Plain Text, Clean Markdown, Structured JSON, and RFC 4180 Per-Page CSV without re-parsing the source file.',
      'Spreadsheet exports neutralize leading formula characters automatically so copied PDF cells open safely in Excel and Google Sheets.',
    ],
    rawLines: [
      'Structured Export Formats',
      '',
      'Once your target pages are filtered and cleaned, switch between',
      'Plain Text, Clean Markdown, Structured JSON, and RFC 4180 Per-Page',
      'CSV without re-parsing the source file.',
      '',
      'Spreadsheet exports neutralize leading formula characters automati-',
      'cally so copied PDF cells open safely in Excel and Google Sheets.',
    ],
  },
  {
    badge: 'CHAPTER 04',
    title: 'Privacy & Font Advisories',
    accent: [0.76, 0.41, 0.09],
    paragraphs: [
      'Every byte stays strictly in tab memory and never triggers a network request, analytics call, or persistent browser storage write.',
      'When a file contains image-only scans or complex CID fonts without complete ToUnicode tables, transparent advisory banners highlight what to verify before exporting.',
    ],
    rawLines: [
      'Privacy & Font Advisories',
      '',
      'Every byte stays strictly in tab memory and never triggers a net-',
      'work request, analytics call, or persistent browser storage write.',
      '',
      'When a file contains image-only scans or complex CID fonts without',
      'complete ToUnicode tables, transparent advisory banners highlight',
      'what to verify before exporting.',
    ],
  },
];

export const SAMPLE_GUIDE_RAW_TEXTS: readonly string[] = SAMPLE_GUIDE_PAGES.map((section) =>
  section.rawLines.join('\n'),
);

// Windows-1252 printable 0x80..0x9F characters common in PDF standard encodings
const WIN1252_EXTRA: Readonly<Record<number, string>> = {
  0x80: '\u20AC', 0x82: '\u201A', 0x83: '\u0192', 0x84: '\u201E', 0x85: '\u2026',
  0x86: '\u2020', 0x87: '\u2021', 0x88: '\u02C6', 0x89: '\u2030', 0x8A: '\u0160',
  0x8B: '\u2039', 0x8C: '\u0152', 0x8E: '\u017D', 0x91: '\u2018', 0x92: '\u2019',
  0x93: '\u201C', 0x94: '\u201D', 0x95: '\u2022', 0x96: '\u2013', 0x97: '\u2014',
  0x98: '\u02DC', 0x99: '\u2122', 0x9A: '\u0161', 0x9B: '\u203A', 0x9C: '\u0153',
  0x9E: '\u017E', 0x9F: '\u0178',
};

function bytesToLatin1(bytes: Uint8Array): string {
  const CHUNK = 0x8000;
  let out = '';
  for (let i = 0; i < bytes.length; i += CHUNK) {
    const end = Math.min(bytes.length, i + CHUNK);
    let part = '';
    for (let j = i; j < end; j += 1) {
      part += String.fromCharCode(bytes[j]);
    }
    out += part;
  }
  return out;
}

function decodeByteArrayToText(rawBytes: readonly number[]): string {
  if (rawBytes.length >= 2 && rawBytes[0] === 0xfe && rawBytes[1] === 0xff) {
    let out = '';
    for (let i = 2; i + 1 < rawBytes.length; i += 2) {
      out += String.fromCharCode((rawBytes[i] << 8) | rawBytes[i + 1]);
    }
    return out;
  }
  if (rawBytes.length >= 3 && rawBytes[0] === 0xef && rawBytes[1] === 0xbb && rawBytes[2] === 0xbf) {
    try {
      return new TextDecoder('utf-8').decode(new Uint8Array(rawBytes.slice(3)));
    } catch {
      // Fall back to Windows-1252 single-byte mapping below
    }
  }
  let out = '';
  for (let i = 0; i < rawBytes.length; i += 1) {
    const b = rawBytes[i] & 0xff;
    out += WIN1252_EXTRA[b] ?? String.fromCharCode(b);
  }
  return out;
}

function isPdfWhitespace(code: number): boolean {
  return (
    code === 0x00 ||
    code === 0x09 ||
    code === 0x0a ||
    code === 0x0c ||
    code === 0x0d ||
    code === 0x20
  );
}

function isPdfDelimiter(code: number): boolean {
  return (
    code === 0x28 || // (
    code === 0x29 || // )
    code === 0x3c || // <
    code === 0x3e || // >
    code === 0x5b || // [
    code === 0x5d || // ]
    code === 0x7b || // {
    code === 0x7d || // }
    code === 0x2f || // /
    code === 0x25 // %
  );
}

function hexVal(code: number): number {
  if (code >= 0x30 && code <= 0x39) return code - 0x30;
  if (code >= 0x41 && code <= 0x46) return code - 0x41 + 10;
  if (code >= 0x61 && code <= 0x66) return code - 0x61 + 10;
  return -1;
}

export function decodePdfLiteralString(
  source: string,
  openParenIndex: number,
): { value: string; rawBytes: number[]; nextIndex: number } {
  const bytes: number[] = [];
  let i = openParenIndex + 1;
  let depth = 1;

  while (i < source.length && depth > 0) {
    const ch = source.charCodeAt(i);
    if (ch === 0x5c) {
      i += 1;
      if (i >= source.length) break;
      const esc = source.charCodeAt(i);
      if (esc === 0x6e) {
        bytes.push(0x0a);
        i += 1;
      } else if (esc === 0x72) {
        bytes.push(0x0d);
        i += 1;
      } else if (esc === 0x74) {
        bytes.push(0x09);
        i += 1;
      } else if (esc === 0x62) {
        bytes.push(0x08);
        i += 1;
      } else if (esc === 0x66) {
        bytes.push(0x0c);
        i += 1;
      } else if (esc === 0x0d) {
        i += 1;
        if (i < source.length && source.charCodeAt(i) === 0x0a) i += 1;
      } else if (esc === 0x0a) {
        i += 1;
      } else if (esc >= 0x30 && esc <= 0x37) {
        let octal = esc - 0x30;
        let digits = 1;
        i += 1;
        while (digits < 3 && i < source.length) {
          const next = source.charCodeAt(i);
          if (next >= 0x30 && next <= 0x37) {
            octal = (octal << 3) + (next - 0x30);
            digits += 1;
            i += 1;
          } else {
            break;
          }
        }
        bytes.push(octal & 0xff);
      } else {
        bytes.push(esc & 0xff);
        i += 1;
      }
      continue;
    }

    if (ch === 0x28) {
      depth += 1;
      bytes.push(0x28);
      i += 1;
      continue;
    }

    if (ch === 0x29) {
      depth -= 1;
      i += 1;
      if (depth > 0) bytes.push(0x29);
      continue;
    }

    if (ch === 0x0d) {
      bytes.push(0x0a);
      i += 1;
      if (i < source.length && source.charCodeAt(i) === 0x0a) i += 1;
      continue;
    }

    bytes.push(ch & 0xff);
    i += 1;
  }

  return { value: decodeByteArrayToText(bytes), rawBytes: bytes, nextIndex: i };
}

export function decodePdfHexString(
  source: string,
  openAngleIndex: number,
): { value: string; rawBytes: number[]; nextIndex: number } {
  const nibbles: number[] = [];
  let i = openAngleIndex + 1;

  while (i < source.length) {
    const ch = source.charCodeAt(i);
    if (ch === 0x3e) {
      i += 1;
      break;
    }
    const v = hexVal(ch);
    if (v >= 0) {
      nibbles.push(v);
    }
    i += 1;
  }

  if (nibbles.length % 2 === 1) {
    nibbles.push(0);
  }

  const bytes: number[] = [];
  for (let j = 0; j < nibbles.length; j += 2) {
    bytes.push((nibbles[j] << 4) | nibbles[j + 1]);
  }

  return { value: decodeByteArrayToText(bytes), rawBytes: bytes, nextIndex: i };
}

function decodeUtf16BeHex(hex: string): string {
  const clean = hex.replace(/\s+/g, '');
  const padded = clean.length % 2 === 1 ? clean + '0' : clean;
  if (padded.length === 4 || (padded.length >= 4 && padded.length % 4 === 0)) {
    let out = '';
    for (let i = 0; i < padded.length; i += 4) {
      const code = Number.parseInt(padded.slice(i, i + 4), 16);
      if (Number.isFinite(code)) out += String.fromCharCode(code);
    }
    return out;
  }
  let out = '';
  for (let i = 0; i < padded.length; i += 2) {
    const code = Number.parseInt(padded.slice(i, i + 2), 16);
    if (Number.isFinite(code)) out += String.fromCharCode(code);
  }
  return out;
}

export function parseToUnicodeCMap(cmapText: string): Map<string, string> {
  const map = new Map<string, string>();
  if (!cmapText.includes('beginbfchar') && !cmapText.includes('beginbfrange')) {
    return map;
  }

  const bfcharRegex = /beginbfchar([\s\S]*?)endbfchar/g;
  let blockMatch: RegExpExecArray | null = bfcharRegex.exec(cmapText);
  while (blockMatch) {
    const pairRegex = /<([0-9A-Fa-f\s]+)>\s*<([0-9A-Fa-f\s]+)>/g;
    let pairMatch: RegExpExecArray | null = pairRegex.exec(blockMatch[1]);
    while (pairMatch) {
      const src = pairMatch[1].replace(/\s+/g, '').toUpperCase();
      const dst = decodeUtf16BeHex(pairMatch[2]);
      if (src.length > 0 && dst.length > 0 && map.size < 8000) {
        map.set(src, dst);
      }
      pairMatch = pairRegex.exec(blockMatch[1]);
    }
    blockMatch = bfcharRegex.exec(cmapText);
  }

  const bfrangeRegex = /beginbfrange([\s\S]*?)endbfrange/g;
  let rangeBlock: RegExpExecArray | null = bfrangeRegex.exec(cmapText);
  while (rangeBlock) {
    const lineRegex = /<([0-9A-Fa-f\s]+)>\s*<([0-9A-Fa-f\s]+)>\s*(<([0-9A-Fa-f\s]+)>|\[([\s\S]*?)\])/g;
    let lineMatch: RegExpExecArray | null = lineRegex.exec(rangeBlock[1]);
    while (lineMatch) {
      const startHex = lineMatch[1].replace(/\s+/g, '').toUpperCase();
      const endHex = lineMatch[2].replace(/\s+/g, '').toUpperCase();
      const startNum = Number.parseInt(startHex, 16);
      const endNum = Number.parseInt(endHex, 16);
      const width = startHex.length;
      if (
        Number.isFinite(startNum) &&
        Number.isFinite(endNum) &&
        endNum >= startNum &&
        endNum - startNum <= 512
      ) {
        if (lineMatch[4] !== undefined) {
          const dstStart = Number.parseInt(lineMatch[4].replace(/\s+/g, ''), 16);
          if (Number.isFinite(dstStart)) {
            for (let k = 0; k <= endNum - startNum && map.size < 8000; k += 1) {
              const srcKey = (startNum + k).toString(16).toUpperCase().padStart(width, '0');
              map.set(srcKey, String.fromCharCode(dstStart + k));
            }
          }
        } else if (lineMatch[5] !== undefined) {
          const items = lineMatch[5].match(/<[0-9A-Fa-f\s]+>/g) ?? [];
          for (let k = 0; k < items.length && startNum + k <= endNum && map.size < 8000; k += 1) {
            const srcKey = (startNum + k).toString(16).toUpperCase().padStart(width, '0');
            const dstVal = decodeUtf16BeHex(items[k].slice(1, -1));
            if (dstVal.length > 0) map.set(srcKey, dstVal);
          }
        }
      }
      lineMatch = lineRegex.exec(rangeBlock[1]);
    }
    rangeBlock = bfrangeRegex.exec(cmapText);
  }

  return map;
}

function decodeBytesWithCMap(
  rawBytes: readonly number[],
  cmap: ReadonlyMap<string, string>,
): string | null {
  if (cmap.size === 0 || rawBytes.length === 0) return null;
  let out = '';
  let matched = 0;
  let i = 0;
  while (i < rawBytes.length) {
    if (i + 1 < rawBytes.length) {
      const hex2 =
        rawBytes[i].toString(16).toUpperCase().padStart(2, '0') +
        rawBytes[i + 1].toString(16).toUpperCase().padStart(2, '0');
      const mapped2 = cmap.get(hex2);
      if (mapped2 !== undefined) {
        out += mapped2;
        matched += 1;
        i += 2;
        continue;
      }
    }
    const hex1 = rawBytes[i].toString(16).toUpperCase().padStart(2, '0');
    const mapped1 = cmap.get(hex1);
    if (mapped1 !== undefined) {
      out += mapped1;
      matched += 1;
      i += 1;
      continue;
    }
    const b = rawBytes[i];
    if (b >= 0x20 && b <= 0x7e) {
      out += String.fromCharCode(b);
    }
    i += 1;
  }
  return matched > 0 ? out : null;
}

type StreamOperand =
  | { kind: 'string'; value: string; rawBytes: number[] }
  | { kind: 'number'; value: number }
  | { kind: 'array'; items: StreamOperand[] }
  | { kind: 'name'; value: string };

function decodeOperandString(
  op: { value: string; rawBytes: number[] },
  cmap?: ReadonlyMap<string, string>,
): string {
  if (cmap && cmap.size > 0) {
    const mapped = decodeBytesWithCMap(op.rawBytes, cmap);
    if (mapped !== null) return mapped;
  }
  return op.value;
}

function appendSmartSpace(chunks: string[]): void {
  if (chunks.length === 0) return;
  const last = chunks[chunks.length - 1];
  if (last.length === 0) return;
  const tail = last[last.length - 1];
  if (tail !== ' ' && tail !== '\n' && tail !== '\t') {
    chunks.push(' ');
  }
}

function appendNewline(chunks: string[], count = 1): void {
  if (chunks.length === 0) return;
  const joinedTail = chunks.slice(-3).join('');
  let existing = 0;
  for (let i = joinedTail.length - 1; i >= 0; i -= 1) {
    if (joinedTail[i] === '\n') existing += 1;
    else if (joinedTail[i] === ' ' || joinedTail[i] === '\t') continue;
    else break;
  }
  const needed = count - existing;
  if (needed > 0) {
    chunks.push('\n'.repeat(needed));
  }
}

function normalizeRawLineBreaks(raw: string): string {
  return raw.replace(/\u0000/g, '').replace(/\r\n?/g, '\n');
}

/**
 * Pure PDF content-stream text extractor supporting BT/ET, Tf (per-font CMap),
 * Tj, TJ (with kerning), ', ", Td, TD, Tm, T*, literal/hex strings, and
 * optional ToUnicode CMap lookup.
 */
export function extractTextFromContentStream(
  streamText: string,
  cmap?: ReadonlyMap<string, string>,
  fontCMaps?: ReadonlyMap<string, ReadonlyMap<string, string>>,
): string {
  const chunks: string[] = [];
  const operands: StreamOperand[] = [];
  const arrayStack: StreamOperand[][] = [];

  let i = 0;
  let inTextObject = false;
  let lastTmY: number | null = null;
  let lastTmX: number | null = null;
  let activeFontName: string | null = null;

  const currentCMap = (): ReadonlyMap<string, string> | undefined => {
    if (activeFontName && fontCMaps) {
      const scoped = fontCMaps.get(activeFontName);
      if (scoped && scoped.size > 0) return scoped;
    }
    return cmap;
  };

  const pushOperand = (op: StreamOperand): void => {
    if (arrayStack.length > 0) {
      arrayStack[arrayStack.length - 1].push(op);
    } else {
      operands.push(op);
      if (operands.length > 24) operands.shift();
    }
  };

  const renderTJArray = (items: readonly StreamOperand[]): void => {
    const activeMap = currentCMap();
    for (const item of items) {
      if (item.kind === 'string') {
        chunks.push(decodeOperandString(item, activeMap));
      } else if (item.kind === 'number' && item.value <= -120) {
        appendSmartSpace(chunks);
      }
    }
  };

  while (i < streamText.length) {
    const ch = streamText.charCodeAt(i);

    if (isPdfWhitespace(ch)) {
      i += 1;
      continue;
    }

    if (ch === 0x25) {
      while (
        i < streamText.length &&
        streamText.charCodeAt(i) !== 0x0a &&
        streamText.charCodeAt(i) !== 0x0d
      ) {
        i += 1;
      }
      continue;
    }

    if (ch === 0x28) {
      const decoded = decodePdfLiteralString(streamText, i);
      pushOperand({ kind: 'string', value: decoded.value, rawBytes: decoded.rawBytes });
      i = decoded.nextIndex;
      continue;
    }

    if (ch === 0x3c && i + 1 < streamText.length && streamText.charCodeAt(i + 1) === 0x3c) {
      i += 2;
      let dictDepth = 1;
      while (i < streamText.length && dictDepth > 0) {
        const c = streamText.charCodeAt(i);
        if (c === 0x3c && i + 1 < streamText.length && streamText.charCodeAt(i + 1) === 0x3c) {
          dictDepth += 1;
          i += 2;
        } else if (
          c === 0x3e &&
          i + 1 < streamText.length &&
          streamText.charCodeAt(i + 1) === 0x3e
        ) {
          dictDepth -= 1;
          i += 2;
        } else {
          i += 1;
        }
      }
      continue;
    }

    if (ch === 0x3c) {
      const decoded = decodePdfHexString(streamText, i);
      pushOperand({ kind: 'string', value: decoded.value, rawBytes: decoded.rawBytes });
      i = decoded.nextIndex;
      continue;
    }

    if (ch === 0x5b) {
      arrayStack.push([]);
      i += 1;
      continue;
    }

    if (ch === 0x5d) {
      const arr = arrayStack.pop();
      if (arr) {
        pushOperand({ kind: 'array', items: arr });
      }
      i += 1;
      continue;
    }

    if (ch === 0x2f) {
      const start = i + 1;
      i += 1;
      while (
        i < streamText.length &&
        !isPdfWhitespace(streamText.charCodeAt(i)) &&
        !isPdfDelimiter(streamText.charCodeAt(i))
      ) {
        i += 1;
      }
      pushOperand({ kind: 'name', value: streamText.slice(start, i) });
      continue;
    }

    if (ch === 0x27 || ch === 0x22) {
      i += 1;
      if (inTextObject) {
        appendNewline(chunks, 1);
        const lastStr = operands.length > 0 ? operands[operands.length - 1] : undefined;
        if (lastStr && lastStr.kind === 'string') {
          chunks.push(decodeOperandString(lastStr, currentCMap()));
        }
      }
      operands.length = 0;
      continue;
    }

    const start = i;
    while (
      i < streamText.length &&
      !isPdfWhitespace(streamText.charCodeAt(i)) &&
      !isPdfDelimiter(streamText.charCodeAt(i))
    ) {
      i += 1;
    }
    const token = streamText.slice(start, i);
    if (token.length === 0) {
      i += 1;
      continue;
    }

    if (/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(token)) {
      pushOperand({ kind: 'number', value: Number(token) });
      continue;
    }

    if (token === 'BT') {
      inTextObject = true;
      lastTmY = null;
      lastTmX = null;
      operands.length = 0;
      continue;
    }

    if (token === 'ET') {
      if (inTextObject && chunks.length > 0) {
        appendSmartSpace(chunks);
      }
      inTextObject = false;
      lastTmY = null;
      lastTmX = null;
      operands.length = 0;
      continue;
    }

    if (token === 'Tf') {
      const nameOp = operands.length >= 2 ? operands[operands.length - 2] : undefined;
      if (nameOp && nameOp.kind === 'name') {
        activeFontName = nameOp.value;
      }
      operands.length = 0;
      continue;
    }

    if (inTextObject) {
      if (token === 'Tj') {
        const last = operands[operands.length - 1];
        if (last && last.kind === 'string') {
          chunks.push(decodeOperandString(last, currentCMap()));
        }
      } else if (token === 'TJ') {
        const last = operands[operands.length - 1];
        if (last && last.kind === 'array') {
          renderTJArray(last.items);
        }
      } else if (token === 'T*') {
        appendNewline(chunks, 1);
      } else if (token === 'Td' || token === 'TD') {
        if (operands.length >= 2) {
          const txOp = operands[operands.length - 2];
          const tyOp = operands[operands.length - 1];
          const tx = txOp.kind === 'number' ? txOp.value : 0;
          const ty = tyOp.kind === 'number' ? tyOp.value : 0;
          if (ty <= -24) {
            appendNewline(chunks, 2);
          } else if (Math.abs(ty) > 1.5) {
            appendNewline(chunks, 1);
          } else if (tx > 2) {
            appendSmartSpace(chunks);
          }
        }
      } else if (token === 'Tm') {
        if (operands.length >= 6) {
          const xOp = operands[operands.length - 2];
          const yOp = operands[operands.length - 1];
          const x = xOp.kind === 'number' ? xOp.value : 0;
          const y = yOp.kind === 'number' ? yOp.value : 0;
          if (lastTmY !== null) {
            const dy = Math.abs(y - lastTmY);
            if (dy >= 24) {
              appendNewline(chunks, 2);
            } else if (dy >= 2) {
              appendNewline(chunks, 1);
            } else if (lastTmX !== null && Math.abs(x - lastTmX) > 2) {
              appendSmartSpace(chunks);
            }
          }
          lastTmX = x;
          lastTmY = y;
        }
      }
    }

    operands.length = 0;
  }

  return normalizeRawLineBreaks(chunks.join('')).trim();
}

type ParsedPdfObject = {
  objNum: number;
  dict: string;
  streamRaw: Uint8Array | null;
};

function findMatchingDictEnd(latin: string, startIndex: number): number {
  let depth = 0;
  let i = startIndex;
  while (i < latin.length) {
    const ch = latin.charCodeAt(i);
    if (ch === 0x28) {
      const lit = decodePdfLiteralString(latin, i);
      i = lit.nextIndex;
      continue;
    }
    if (ch === 0x3c && i + 1 < latin.length && latin.charCodeAt(i + 1) === 0x3c) {
      depth += 1;
      i += 2;
      continue;
    }
    if (ch === 0x3e && i + 1 < latin.length && latin.charCodeAt(i + 1) === 0x3e) {
      depth -= 1;
      i += 2;
      if (depth === 0) return i;
      continue;
    }
    i += 1;
  }
  return -1;
}

function parsePdfObjects(bytes: Uint8Array): {
  objects: Map<number, ParsedPdfObject>;
  latin: string;
  isEncrypted: boolean;
} {
  const latin = bytesToLatin1(bytes);
  const objects = new Map<number, ParsedPdfObject>();
  const isEncrypted = /\/Encrypt\s+\d+\s+\d+\s+R\b|\/Encrypt\s*<</.test(latin);

  const objHeaderRegex = /(?:^|[\r\n\s])(\d+)\s+\d+\s+obj\b/g;
  let match: RegExpExecArray | null = objHeaderRegex.exec(latin);

  while (match) {
    const objNum = Number.parseInt(match[1], 10);
    let cursor = match.index + match[0].length;
    while (cursor < latin.length && isPdfWhitespace(latin.charCodeAt(cursor))) {
      cursor += 1;
    }

    let dict = '';
    if (latin[cursor] === '<' && latin[cursor + 1] === '<') {
      const dictEnd = findMatchingDictEnd(latin, cursor);
      if (dictEnd > cursor) {
        dict = latin.slice(cursor, dictEnd);
        cursor = dictEnd;
      }
    }

    while (cursor < latin.length && isPdfWhitespace(latin.charCodeAt(cursor))) {
      cursor += 1;
    }

    let streamRaw: Uint8Array | null = null;
    if (latin.slice(cursor, cursor + 6) === 'stream') {
      let dataStart = cursor + 6;
      if (latin[dataStart] === '\r' && latin[dataStart + 1] === '\n') {
        dataStart += 2;
      } else if (latin[dataStart] === '\n' || latin[dataStart] === '\r') {
        dataStart += 1;
      }

      const lenMatch = dict.match(/\/Length\s+(\d+)\b(?!\s+\d+\s+R)/);
      let dataEnd = -1;
      if (lenMatch) {
        const declared = Number.parseInt(lenMatch[1], 10);
        if (Number.isFinite(declared) && declared >= 0 && dataStart + declared <= bytes.length) {
          const after = latin.slice(dataStart + declared, dataStart + declared + 16);
          if (/^\s*endstream/.test(after)) {
            dataEnd = dataStart + declared;
          }
        }
      }

      if (dataEnd < 0) {
        const endStreamPos = latin.indexOf('endstream', dataStart);
        if (endStreamPos >= dataStart) {
          dataEnd = endStreamPos;
          if (dataEnd >= 2 && bytes[dataEnd - 2] === 0x0d && bytes[dataEnd - 1] === 0x0a) {
            dataEnd -= 2;
          } else if (dataEnd >= 1 && (bytes[dataEnd - 1] === 0x0a || bytes[dataEnd - 1] === 0x0d)) {
            dataEnd -= 1;
          }
        }
      }

      if (dataEnd >= dataStart) {
        streamRaw = bytes.subarray(dataStart, dataEnd);
        objHeaderRegex.lastIndex = Math.min(latin.length, dataEnd + 9);
      }
    }

    if (Number.isFinite(objNum)) {
      objects.set(objNum, { objNum, dict, streamRaw });
    }

    match = objHeaderRegex.exec(latin);
  }

  return { objects, latin, isEncrypted };
}

function isFlateStream(dict: string): boolean {
  return (
    /\/Filter\s*\/FlateDecode\b/.test(dict) ||
    /\/Filter\s*\[[^\]]*\/FlateDecode\b/.test(dict)
  );
}

function extractRefNumbers(fragment: string): number[] {
  const refs: number[] = [];
  const regex = /(\d+)\s+\d+\s+R\b/g;
  let m: RegExpExecArray | null = regex.exec(fragment);
  while (m) {
    refs.push(Number.parseInt(m[1], 10));
    m = regex.exec(fragment);
  }
  return refs;
}

function collectOrderedPageObjectIds(
  objects: ReadonlyMap<number, ParsedPdfObject>,
  latin: string,
): number[] {
  const rootMatch = latin.match(/\/Root\s+(\d+)\s+\d+\s+R\b/);
  let pagesRootId: number | null = null;
  if (rootMatch) {
    const catalog = objects.get(Number.parseInt(rootMatch[1], 10));
    const pagesMatch = catalog?.dict.match(/\/Pages\s+(\d+)\s+\d+\s+R\b/);
    if (pagesMatch) {
      pagesRootId = Number.parseInt(pagesMatch[1], 10);
    }
  }

  const ordered: number[] = [];
  const visited = new Set<number>();

  const walk = (id: number): void => {
    if (visited.has(id) || visited.size > 5000) return;
    visited.add(id);
    const obj = objects.get(id);
    if (!obj) return;
    if (/\/Type\s*\/Page\b(?!s)/.test(obj.dict)) {
      ordered.push(id);
      return;
    }
    const kidsMatch = obj.dict.match(/\/Kids\s*\[([\s\S]*?)\]/);
    if (kidsMatch) {
      for (const kidId of extractRefNumbers(kidsMatch[1])) {
        walk(kidId);
      }
    }
  };

  if (pagesRootId !== null) {
    walk(pagesRootId);
  }

  if (ordered.length > 0) return ordered;

  const fallback: number[] = [];
  for (const [id, obj] of objects.entries()) {
    if (/\/Type\s*\/Page\b(?!s)/.test(obj.dict)) {
      fallback.push(id);
    }
  }
  return fallback;
}

function getPageContentIds(pageObj: ParsedPdfObject): number[] {
  const arrMatch = pageObj.dict.match(/\/Contents\s*\[([\s\S]*?)\]/);
  if (arrMatch) return extractRefNumbers(arrMatch[1]);
  const singleMatch = pageObj.dict.match(/\/Contents\s+(\d+)\s+\d+\s+R\b/);
  if (singleMatch) return [Number.parseInt(singleMatch[1], 10)];
  return [];
}

function extractPageFontCMaps(
  pageObj: ParsedPdfObject,
  objects: ReadonlyMap<number, ParsedPdfObject>,
  cmapByObjId: ReadonlyMap<number, ReadonlyMap<string, string>>,
): Map<string, ReadonlyMap<string, string>> {
  const result = new Map<string, ReadonlyMap<string, string>>();
  let resourceDict = '';

  const inlineResIdx = pageObj.dict.indexOf('/Resources');
  if (inlineResIdx >= 0) {
    const after = pageObj.dict.slice(inlineResIdx + '/Resources'.length).trimStart();
    if (after.startsWith('<<')) {
      const end = findMatchingDictEnd(after, 0);
      if (end > 0) resourceDict = after.slice(0, end);
    } else {
      const refMatch = after.match(/^(\d+)\s+\d+\s+R\b/);
      if (refMatch) {
        resourceDict = objects.get(Number.parseInt(refMatch[1], 10))?.dict ?? '';
      }
    }
  }

  if (!resourceDict) return result;
  const fontIdx = resourceDict.indexOf('/Font');
  if (fontIdx < 0) return result;

  let fontDict = '';
  const afterFont = resourceDict.slice(fontIdx + '/Font'.length).trimStart();
  if (afterFont.startsWith('<<')) {
    const end = findMatchingDictEnd(afterFont, 0);
    if (end > 0) fontDict = afterFont.slice(0, end);
  } else {
    const refMatch = afterFont.match(/^(\d+)\s+\d+\s+R\b/);
    if (refMatch) {
      fontDict = objects.get(Number.parseInt(refMatch[1], 10))?.dict ?? '';
    }
  }

  const pairRegex = /\/([^\s/<>\[\]()]+)\s+(\d+)\s+\d+\s+R\b/g;
  let pair: RegExpExecArray | null = pairRegex.exec(fontDict);
  while (pair) {
    const fontName = pair[1];
    const fontObjId = Number.parseInt(pair[2], 10);
    const cmap = cmapByObjId.get(fontObjId);
    if (cmap && cmap.size > 0) {
      result.set(fontName, cmap);
    }
    pair = pairRegex.exec(fontDict);
  }

  return result;
}

async function decodeStreamText(
  obj: ParsedPdfObject,
  inflate?: InflateFn,
): Promise<{ text: string | null; compressed: boolean; skipped: boolean }> {
  if (!obj.streamRaw) return { text: null, compressed: false, skipped: false };
  const flate = isFlateStream(obj.dict);
  if (!flate) {
    if (
      /\/Filter\s*\/(DCTDecode|JPXDecode|JBIG2Decode|CCITTFaxDecode|LZWDecode|ASCII85Decode|ASCIIHexDecode)\b/.test(
        obj.dict,
      )
    ) {
      return { text: null, compressed: true, skipped: true };
    }
    return { text: bytesToLatin1(obj.streamRaw), compressed: false, skipped: false };
  }

  if (!inflate) {
    return { text: null, compressed: true, skipped: true };
  }

  try {
    const inflated = await inflate(obj.streamRaw);
    return { text: bytesToLatin1(inflated), compressed: true, skipped: false };
  } catch {
    return { text: null, compressed: true, skipped: true };
  }
}

export function countWords(text: string): number {
  if (!text) return 0;
  const matches = text.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu);
  return matches ? matches.length : 0;
}

export function countLines(text: string): number {
  if (!text) return 0;
  return text.split('\n').length;
}

function isListLine(line: string): boolean {
  return /^(?:[-*•]\s+|\d+[.)]\s+|[a-zA-Z]\)\s+)/.test(line.trim());
}

/**
 * Applies the configurable line-cleanup pipeline to raw extracted page text.
 */
export function cleanExtractedText(rawText: string, options: CleanupOptions): string {
  let text = normalizeRawLineBreaks(rawText);

  if (options.dehyphenate) {
    // Rejoin words broken with a hyphen across a single newline (e.g. "docu-\nment" -> "document")
    text = text.replace(/(\p{L})-[ \t]*\n[ \t]*(\p{Ll})/gu, '$1$2');
  }

  if (options.unwrapLines) {
    const blocks = text.split(/\n{2,}/);
    const unwrappedBlocks: string[] = [];
    for (const block of blocks) {
      const lines = block.split('\n');
      const outputLines: string[] = [];
      for (const rawLine of lines) {
        const line = options.trimTrailingWhitespace ? rawLine.replace(/[ \t]+$/g, '') : rawLine;
        const trimmed = line.trim();
        if (trimmed.length === 0) {
          outputLines.push('');
          continue;
        }
        if (outputLines.length === 0) {
          outputLines.push(trimmed);
          continue;
        }
        const prev = outputLines[outputLines.length - 1];
        if (prev.length === 0 || isListLine(trimmed)) {
          outputLines.push(trimmed);
        } else {
          outputLines[outputLines.length - 1] = `${prev.replace(/[ \t]+$/g, '')} ${trimmed}`;
        }
      }
      unwrappedBlocks.push(outputLines.join('\n'));
    }
    text = unwrappedBlocks.join('\n\n');
  }

  if (options.trimTrailingWhitespace) {
    text = text
      .split('\n')
      .map((line) => line.replace(/[ \t]+$/g, ''))
      .join('\n');
  }

  if (options.collapseBlankLines) {
    text = text.replace(/\n{3,}/g, '\n\n');
  }

  return text.replace(/^\n+|\n+$/g, '');
}

/**
 * Parses a page-range expression like "1-2, 4" against totalPages.
 * Empty input selects all pages in ascending order.
 */
export function parsePageRange(input: string, totalPages: number): PageRangeResult {
  if (totalPages <= 0) {
    return { pages: [], invalidTokens: [], outOfRangeTokens: [], error: 'empty' };
  }

  const trimmed = input.trim();
  if (trimmed.length === 0) {
    return {
      pages: Array.from({ length: totalPages }, (_, idx) => idx + 1),
      invalidTokens: [],
      outOfRangeTokens: [],
      error: 'none',
    };
  }

  const tokens: string[] = trimmed
    .split(/[,;]+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);

  if (tokens.length === 0) {
    return {
      pages: Array.from({ length: totalPages }, (_, idx) => idx + 1),
      invalidTokens: [],
      outOfRangeTokens: [],
      error: 'none',
    };
  }

  const selected = new Set<number>();
  const invalidTokens: string[] = [];
  const outOfRangeTokens: string[] = [];

  for (const token of tokens) {
    const singleMatch = token.match(/^(\d+)$/);
    if (singleMatch) {
      const pageNum = Number.parseInt(singleMatch[1], 10);
      if (pageNum < 1 || pageNum > totalPages) {
        outOfRangeTokens.push(token);
      } else {
        selected.add(pageNum);
      }
      continue;
    }

    const rangeMatch = token.match(/^(\d+)\s*-\s*(\d+)$/);
    if (rangeMatch) {
      const start = Number.parseInt(rangeMatch[1], 10);
      const end = Number.parseInt(rangeMatch[2], 10);
      if (start > end) {
        invalidTokens.push(token);
      } else if (start < 1 || end > totalPages) {
        outOfRangeTokens.push(token);
      } else {
        for (let p = start; p <= end; p += 1) {
          selected.add(p);
        }
      }
      continue;
    }

    invalidTokens.push(token);
  }

  const sorted = [...selected].sort((a, b) => a - b);
  if (invalidTokens.length > 0 || outOfRangeTokens.length > 0) {
    return { pages: sorted, invalidTokens, outOfRangeTokens, error: 'invalid' };
  }
  if (sorted.length === 0) {
    return { pages: [], invalidTokens, outOfRangeTokens, error: 'empty' };
  }
  return { pages: sorted, invalidTokens, outOfRangeTokens, error: 'none' };
}

export function buildPageRecords(
  rawPages: readonly string[],
  cleanup: CleanupOptions,
): ExtractedPage[] {
  return rawPages.map((raw, idx) => {
    const text = cleanExtractedText(raw, cleanup);
    const words = countWords(text);
    return {
      page: idx + 1,
      rawText: raw,
      text,
      words,
      chars: text.length,
      lines: countLines(text),
      isLikelyEmpty: words === 0,
    };
  });
}

export function buildExtractionFromRawPages(
  filename: string,
  rawPages: readonly string[],
  cleanup: CleanupOptions,
  meta?: {
    advisories?: readonly PdfAdvisory[];
    hasCompressedStreams?: boolean;
    hasCidFonts?: boolean;
    skippedStreams?: number;
  },
): PdfExtractionResult {
  const pages = buildPageRecords(rawPages, cleanup);
  const wordCounts: number[] = pages.map((p) => p.words);
  const totalWords = wordCounts.reduce((acc, n) => acc + n, 0);

  const advisorySet = new Set<PdfAdvisory>(meta?.advisories ?? []);
  const hasCidFonts = meta?.hasCidFonts ?? false;
  if (pages.length > 0 && totalWords === 0) {
    advisorySet.add('scannedOrEmpty');
  }
  if (hasCidFonts) {
    advisorySet.add('cidOrComplexFont');
  }

  return {
    filename,
    pageCount: pages.length,
    pages,
    advisories: [...advisorySet],
    hasCompressedStreams: meta?.hasCompressedStreams ?? false,
    hasCidFonts,
    skippedStreams: meta?.skippedStreams ?? 0,
  };
}

/**
 * Pure TypeScript PDF text extractor with optional injected FlateDecode inflater.
 * Zero React, DOM, pdf-lib, or network dependencies.
 */
export async function extractPdfBytes(
  bytes: Uint8Array,
  filename: string,
  options?: {
    inflate?: InflateFn;
    cleanup?: CleanupOptions;
  },
): Promise<PdfExtractionResult> {
  if (bytes.byteLength === 0) {
    throw new PdfParseError('empty', 'PDF file is empty.');
  }
  if (bytes.byteLength > MAX_PDF_BYTES) {
    throw new PdfParseError('tooLarge', 'PDF exceeds the 100 MB local processing limit.');
  }

  const headerSlice = bytesToLatin1(bytes.subarray(0, Math.min(bytes.byteLength, 1024)));
  if (!headerSlice.includes('%PDF-')) {
    throw new PdfParseError('notPdf', 'File does not start with a valid PDF header.');
  }

  const { objects, latin, isEncrypted } = parsePdfObjects(bytes);
  if (isEncrypted) {
    throw new PdfParseError('encrypted', 'PDF is encrypted or password-protected.');
  }

  const hasCidFonts =
    /\/Encoding\s*\/Identity-[HV]\b/.test(latin) ||
    /\/Subtype\s*\/Type0\b/.test(latin) ||
    /\/DescendantFonts\b/.test(latin);

  const cmapByFontObjId = new Map<number, Map<string, string>>();
  const mergedCMap = new Map<string, string>();
  let hasCompressedStreams = false;
  let skippedStreams = 0;

  for (const obj of objects.values()) {
    const tuMatch = obj.dict.match(/\/ToUnicode\s+(\d+)\s+\d+\s+R\b/);
    if (!tuMatch) continue;
    const tuObj = objects.get(Number.parseInt(tuMatch[1], 10));
    if (!tuObj || !tuObj.streamRaw) continue;
    const decoded = await decodeStreamText(tuObj, options?.inflate);
    if (decoded.compressed) hasCompressedStreams = true;
    if (decoded.skipped) {
      skippedStreams += 1;
      continue;
    }
    if (decoded.text) {
      const cmap = parseToUnicodeCMap(decoded.text);
      if (cmap.size > 0) {
        cmapByFontObjId.set(obj.objNum, cmap);
        for (const [k, v] of cmap.entries()) {
          if (!mergedCMap.has(k)) mergedCMap.set(k, v);
        }
      }
    }
  }

  const pageIds = collectOrderedPageObjectIds(objects, latin);
  if (pageIds.length === 0) {
    throw new PdfParseError('corrupt', 'No readable page objects were found in this PDF.');
  }

  const rawPages: string[] = [];
  for (const pageId of pageIds) {
    const pageObj = objects.get(pageId);
    if (!pageObj) {
      rawPages.push('');
      continue;
    }
    const contentIds = getPageContentIds(pageObj);
    if (contentIds.length === 0) {
      rawPages.push('');
      continue;
    }
    const fontCMaps = extractPageFontCMaps(pageObj, objects, cmapByFontObjId);
    const parts: string[] = [];
    for (const contentId of contentIds) {
      const contentObj = objects.get(contentId);
      if (!contentObj || !contentObj.streamRaw) continue;
      const decoded = await decodeStreamText(contentObj, options?.inflate);
      if (decoded.compressed) hasCompressedStreams = true;
      if (decoded.skipped) {
        skippedStreams += 1;
        continue;
      }
      if (decoded.text) {
        const extracted = extractTextFromContentStream(
          decoded.text,
          mergedCMap.size > 0 ? mergedCMap : undefined,
          fontCMaps.size > 0 ? fontCMaps : undefined,
        );
        if (extracted.length > 0) parts.push(extracted);
      }
    }
    rawPages.push(parts.join('\n\n'));
  }

  return buildExtractionFromRawPages(
    filename,
    rawPages,
    options?.cleanup ?? DEFAULT_CLEANUP_OPTIONS,
    {
      hasCompressedStreams,
      hasCidFonts,
      skippedStreams,
    },
  );
}

export function formatPlainTextOutput(
  pages: readonly ExtractedPage[],
  options: { includePageSeparators: boolean; separatorTemplate?: string },
): string {
  const template = options.separatorTemplate ?? '--- Page {page} ---';
  return pages
    .map((p) => {
      if (!options.includePageSeparators) return p.text;
      const header = template.replace('{page}', String(p.page));
      return p.text.length > 0 ? `${header}\n${p.text}` : header;
    })
    .join('\n\n');
}

export function formatMarkdownOutput(
  pages: readonly ExtractedPage[],
  headingTemplate = 'Page {page}',
): string {
  return pages
    .map((p) => {
      const heading = headingTemplate.replace('{page}', String(p.page));
      return p.text.length > 0 ? `## ${heading}\n\n${p.text}` : `## ${heading}`;
    })
    .join('\n\n');
}

export function buildJsonPayload(pages: readonly ExtractedPage[]): JsonExportPayload {
  return {
    pageCount: pages.length,
    pages: pages.map((p) => ({
      page: p.page,
      text: p.text,
      words: p.words,
      chars: p.chars,
    })),
  };
}

export function formatJsonOutput(pages: readonly ExtractedPage[]): string {
  return JSON.stringify(buildJsonPayload(pages), null, 2);
}

/**
 * Neutralizes spreadsheet formula injection (leading =, +, -, @, tab, CR)
 * and applies RFC 4180 CSV quoting.
 */
export function neutralizeCsvFormula(value: string): string {
  if (/^[=+\-@\t\r]/.test(value) || /^\s+[=+\-@]/.test(value)) {
    return `'${value}`;
  }
  return value;
}

export function escapeCsvCell(value: string | number): string {
  const str = typeof value === 'number' ? String(value) : neutralizeCsvFormula(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function formatCsvOutput(pages: readonly ExtractedPage[], headers: CsvHeaders): string {
  const rows: string[] = [
    [
      escapeCsvCell(headers.page),
      escapeCsvCell(headers.words),
      escapeCsvCell(headers.chars),
      escapeCsvCell(headers.lines),
      escapeCsvCell(headers.text),
    ].join(','),
  ];

  for (const p of pages) {
    rows.push(
      [
        escapeCsvCell(p.page),
        escapeCsvCell(p.words),
        escapeCsvCell(p.chars),
        escapeCsvCell(p.lines),
        escapeCsvCell(p.text),
      ].join(','),
    );
  }

  return rows.join('\r\n');
}

export function sanitizeBaseFilename(filename: string): string {
  const stripped = filename.replace(/\.pdf$/i, '').trim();
  const safe = stripped
    .replace(/[<>:"/\\|?*\u0000-\u001f]+/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '');
  return safe || 'document';
}
