export const READING_WPM = 238;
export const SPEAKING_WPM = 150;
export const TOP_KEYWORDS_LIMIT = 20;
export const MAX_PDF_BYTES = 100 * 1024 * 1024;
export const LARGE_FILE_THRESHOLD_BYTES = 20 * 1024 * 1024;
export const DEFAULT_DEMO_FILENAME = 'lumi-sample-report-4-pages.pdf';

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

export type PageTextResult = {
  pageNumber: number;
  text: string;
  words: number;
  charsWithSpaces: number;
  charsNoSpaces: number;
  sentences: number;
  paragraphs: number;
  isLikelyEmpty: boolean;
};

export type KeywordEntry = {
  word: string;
  count: number;
  share: number;
};

export type TextMetrics = {
  words: number;
  charsWithSpaces: number;
  charsNoSpaces: number;
  uniqueWords: number;
  sentences: number;
  paragraphs: number;
  avgWordLength: number;
  readingMinutes: number;
  speakingMinutes: number;
};

export type PdfWordCountReport = {
  filename: string;
  pageCount: number;
  metrics: TextMetrics;
  avgWordsPerPage: number;
  pages: PageTextResult[];
  keywords: KeywordEntry[];
  fullText: string;
  advisories: PdfAdvisory[];
  hasCompressedStreams: boolean;
  hasCidFonts: boolean;
  skippedStreams: number;
};

export type SummaryLabels = {
  title: string;
  file: string;
  pages: string;
  words: string;
  charsWithSpaces: string;
  charsNoSpaces: string;
  uniqueWords: string;
  sentences: string;
  paragraphs: string;
  avgWordsPerPage: string;
  avgWordLength: string;
  readingTime: string;
  speakingTime: string;
  readingDuration: string;
  speakingDuration: string;
};

export type CsvHeaders = {
  page: string;
  words: string;
  charsWithSpaces: string;
  charsNoSpaces: string;
  sentences: string;
  paragraphs: string;
};

export type SamplePageSection = {
  badge: string;
  title: string;
  paragraphs: readonly string[];
  accent: readonly [number, number, number];
};

export const SAMPLE_REPORT_PAGES: readonly SamplePageSection[] = [
  {
    badge: 'SECTION 01',
    title: 'Executive Overview',
    accent: [0.05, 0.52, 0.44],
    paragraphs: [
      'Quarterly operations across the browser toolkit showed steady organic growth and faster document processing times. Teams relied on private client-side utilities to inspect contracts, research summaries, and technical briefs without sending sensitive files to external servers.',
      'This sample four-page report demonstrates local PDF text extraction, character counting, keyword frequency analysis, and reading time estimation. Each section contains a distinct word density so the per-page distribution chart illustrates real document variation.',
      'Leaders prioritized clarity, accessibility, and predictable offline reliability for every workflow released during the quarter.',
    ],
  },
  {
    badge: 'SECTION 02',
    title: 'Performance Benchmarks',
    accent: [0.11, 0.42, 0.76],
    paragraphs: [
      'Local parsing benchmarks measured median analysis latency across reports ranging from two pages to eighty pages. Lightweight content-stream extraction completed in under forty milliseconds for typical business documents containing standard Helvetica and Times fonts.',
      'Compressed FlateDecode streams inflated smoothly using native browser decompression APIs without loading external worker bundles or third-party scripts. Memory usage stayed flat because raw page streams were discarded immediately after tokenizing words and character spans.',
      'Editors reviewing long manuscripts reported higher confidence when pairing total word counts with per-page density bars, sentence totals, and unique vocabulary counts. Balanced pacing keeps technical manuals readable for busy engineering and legal reviewers.',
    ],
  },
  {
    badge: 'SECTION 03',
    title: 'Privacy Architecture',
    accent: [0.46, 0.28, 0.74],
    paragraphs: [
      'Zero-upload processing remains the foundational guarantee of the entire PDF workspace. When a user selects or drops a document, all bytes remain strictly inside tab memory and never touch a remote server, storage bucket, or telemetry endpoint.',
      'Because analysis avoids network round trips, researchers handling confidential manuscripts, medical notes, or financial disclosures can audit word limits safely while offline. Exporting plain text or per-page CSV summaries generates temporary local blobs that are revoked cleanly after download.',
      'Transparent advisory banners alert readers whenever a file appears to be scanned image artwork or uses complex CID font encodings that require optical character recognition.',
    ],
  },
  {
    badge: 'SECTION 04',
    title: 'Roadmap & Next Steps',
    accent: [0.76, 0.41, 0.09],
    paragraphs: [
      'Upcoming milestones focus on deeper readability diagnostics, richer Unicode CMap handling, and faster keyword filtering for multilingual reports. Writers asked for quick exports that drop straight into spreadsheets, editorial calendars, and translation quoting tools.',
      'Before publishing final reports, review top keywords with stopwords filtered out to verify topical focus and consistent terminology across chapters. Consistent pacing helps readers retain key findings across executive briefs, whitepapers, and customer documentation.',
      'Thank you for reviewing this generated sample document. Upload your own PDF anytime to inspect exact page metrics locally.',
    ],
  },
];

export const SAMPLE_REPORT_TEXTS: readonly string[] = SAMPLE_REPORT_PAGES.map((section) =>
  [section.title, ...section.paragraphs].join('\n\n'),
);

const STOPWORDS: ReadonlySet<string> = new Set([
  // Common English stopwords
  'a', 'about', 'above', 'across', 'after', 'again', 'against', 'all', 'also', 'am', 'an', 'and', 'any',
  'are', 'as', 'at', 'be', 'because', 'been', 'before', 'being', 'below', 'between', 'both',
  'but', 'by', 'can', 'could', 'did', 'do', 'does', 'doing', 'down', 'during', 'each', 'even',
  'few', 'for', 'from', 'further', 'get', 'go', 'had', 'has', 'have', 'having', 'he', 'her',
  'here', 'hers', 'herself', 'him', 'himself', 'his', 'how', 'i', 'if', 'in', 'into', 'is',
  'it', 'its', 'itself', 'just', 'know', 'like', 'make', 'many', 'may', 'me', 'might', 'more',
  'most', 'must', 'my', 'myself', 'new', 'no', 'nor', 'not', 'now', 'of', 'off', 'on', 'once',
  'only', 'or', 'other', 'our', 'ours', 'ourselves', 'out', 'over', 'own', 'per', 'same',
  'see', 'shall', 'she', 'should', 'so', 'some', 'such', 'take', 'than', 'that', 'the',
  'their', 'theirs', 'them', 'themselves', 'then', 'there', 'these', 'they', 'this', 'those',
  'through', 'to', 'too', 'under', 'until', 'up', 'us', 'use', 'very', 'want', 'was', 'way',
  'we', 'well', 'were', 'what', 'when', 'where', 'which', 'while', 'who', 'whom', 'why',
  'will', 'with', 'would', 'you', 'your', 'yours', 'yourself', 'yourselves',
  // Common Vietnamese single-token function words
  'và', 'của', 'là', 'các', 'có', 'được', 'cho', 'với', 'trong', 'không', 'này', 'một',
  'những', 'khi', 'từ', 'đến', 'về', 'để', 'như', 'theo', 'tại', 'đã', 'sẽ', 'đang', 'cũng',
  'rất', 'nhưng', 'hoặc', 'nếu', 'thì', 'mà', 'bị', 'bởi', 'tôi', 'bạn', 'họ', 'đó', 'đây',
  'ra', 'vào', 'lên', 'xuống', 'lại', 'hơn', 'nhất', 'nên', 'vì', 'do', 'hay', 'nào', 'rằng',
]);

const ABBREVIATIONS = new Set([
  'mr', 'mrs', 'ms', 'dr', 'prof', 'sr', 'jr', 'st', 'vs', 'etc', 'fig', 'no', 'vol', 'ed',
  'inc', 'ltd', 'co', 'corp', 'jan', 'feb', 'mar', 'apr', 'jun', 'jul', 'aug', 'sep', 'sept',
  'oct', 'nov', 'dec', 'e.g', 'i.e', 'u.s', 'u.k',
]);

// Latin-1 to Unicode mapping for Windows-1252 printable 0x80..0x9F characters common in PDFs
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
      // Fallback to single-byte mapping below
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
    code === 0x25    // %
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
      // Backslash escape
      i += 1;
      if (i >= source.length) break;
      const esc = source.charCodeAt(i);
      if (esc === 0x6e) {
        bytes.push(0x0a); // \n
        i += 1;
      } else if (esc === 0x72) {
        bytes.push(0x0d); // \r
        i += 1;
      } else if (esc === 0x74) {
        bytes.push(0x09); // \t
        i += 1;
      } else if (esc === 0x62) {
        bytes.push(0x08); // \b
        i += 1;
      } else if (esc === 0x66) {
        bytes.push(0x0c); // \f
        i += 1;
      } else if (esc === 0x0d) {
        // Line continuation \r or \r\n
        i += 1;
        if (i < source.length && source.charCodeAt(i) === 0x0a) i += 1;
      } else if (esc === 0x0a) {
        i += 1;
      } else if (esc >= 0x30 && esc <= 0x37) {
        // Octal escape (1 to 3 digits)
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

function decodeBytesWithCMap(rawBytes: readonly number[], cmap: ReadonlyMap<string, string>): string | null {
  if (cmap.size === 0 || rawBytes.length === 0) return null;
  let out = '';
  let matched = 0;
  let i = 0;
  while (i < rawBytes.length) {
    // Try 2-byte code first, then 1-byte code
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
    // Unmapped single byte fallback
    const b = rawBytes[i];
    if (b >= 0x20 && b <= 0x7e) {
      out += String.fromCharCode(b);
    }
    i += 1;
  }
  return matched > 0 ? out : null;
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

function normalizeExtractedText(raw: string): string {
  return raw
    .replace(/\u0000/g, '')
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t\f\v]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Pure PDF content-stream text extractor supporting BT/ET, Tj, TJ (with kerning),
 * ', ", Td, TD, Tm, T*, literal strings, hex strings, octal/escape decoding,
 * and optional ToUnicode CMap lookup.
 */
export function extractTextFromContentStream(
  streamText: string,
  cmap?: ReadonlyMap<string, string>,
): string {
  const chunks: string[] = [];
  const operands: StreamOperand[] = [];
  const arrayStack: StreamOperand[][] = [];

  let i = 0;
  let inTextObject = false;
  let lastTmY: number | null = null;
  let lastTmX: number | null = null;

  const pushOperand = (op: StreamOperand): void => {
    if (arrayStack.length > 0) {
      arrayStack[arrayStack.length - 1].push(op);
    } else {
      operands.push(op);
      if (operands.length > 24) operands.shift();
    }
  };

  const renderTJArray = (items: readonly StreamOperand[]): void => {
    for (const item of items) {
      if (item.kind === 'string') {
        chunks.push(decodeOperandString(item, cmap));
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

    // Comment
    if (ch === 0x25) {
      while (i < streamText.length && streamText.charCodeAt(i) !== 0x0a && streamText.charCodeAt(i) !== 0x0d) {
        i += 1;
      }
      continue;
    }

    // Literal string (...)
    if (ch === 0x28) {
      const decoded = decodePdfLiteralString(streamText, i);
      pushOperand({ kind: 'string', value: decoded.value, rawBytes: decoded.rawBytes });
      i = decoded.nextIndex;
      continue;
    }

    // Dictionary << ... >> — skip cleanly without confusing with hex strings
    if (ch === 0x3c && i + 1 < streamText.length && streamText.charCodeAt(i + 1) === 0x3c) {
      i += 2;
      let dictDepth = 1;
      while (i < streamText.length && dictDepth > 0) {
        const c = streamText.charCodeAt(i);
        if (c === 0x3c && i + 1 < streamText.length && streamText.charCodeAt(i + 1) === 0x3c) {
          dictDepth += 1;
          i += 2;
        } else if (c === 0x3e && i + 1 < streamText.length && streamText.charCodeAt(i + 1) === 0x3e) {
          dictDepth -= 1;
          i += 2;
        } else {
          i += 1;
        }
      }
      continue;
    }

    // Hex string <...>
    if (ch === 0x3c) {
      const decoded = decodePdfHexString(streamText, i);
      pushOperand({ kind: 'string', value: decoded.value, rawBytes: decoded.rawBytes });
      i = decoded.nextIndex;
      continue;
    }

    // Array start [
    if (ch === 0x5b) {
      arrayStack.push([]);
      i += 1;
      continue;
    }

    // Array end ]
    if (ch === 0x5d) {
      const arr = arrayStack.pop();
      if (arr) {
        pushOperand({ kind: 'array', items: arr });
      }
      i += 1;
      continue;
    }

    // Name /Foo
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

    // Single-quote / double-quote text operators
    if (ch === 0x27 || ch === 0x22) {
      i += 1;
      if (inTextObject) {
        appendNewline(chunks, 1);
        const lastStr = operands.length > 0 ? operands[operands.length - 1] : undefined;
        if (lastStr && lastStr.kind === 'string') {
          chunks.push(decodeOperandString(lastStr, cmap));
        }
      }
      operands.length = 0;
      continue;
    }

    // Number or operator token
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

    // Handle PDF text operators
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

    if (inTextObject) {
      if (token === 'Tj') {
        const last = operands[operands.length - 1];
        if (last && last.kind === 'string') {
          chunks.push(decodeOperandString(last, cmap));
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
          if (ty <= -22) {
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
            if (dy >= 22) {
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

    // Clear operand stack on any operator
    operands.length = 0;
  }

  return normalizeExtractedText(chunks.join(''));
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

      // Use declared /Length when valid, otherwise search for endstream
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
  return /\/Filter\s*\/FlateDecode\b/.test(dict) || /\/Filter\s*\[[^\]]*\/FlateDecode\b/.test(dict);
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
  // Try walking Catalog -> Pages -> Kids tree for true document reading order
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

  // Fallback: collect all /Type /Page objects in object order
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

async function decodeStreamText(
  obj: ParsedPdfObject,
  inflate?: InflateFn,
): Promise<{ text: string | null; compressed: boolean; skipped: boolean }> {
  if (!obj.streamRaw) return { text: null, compressed: false, skipped: false };
  const flate = isFlateStream(obj.dict);
  if (!flate) {
    // Reject streams using unsupported filters like DCTDecode (JPEG), CCITTFaxDecode, etc.
    if (/\/Filter\s*\/(DCTDecode|JPXDecode|JBIG2Decode|CCITTFaxDecode|LZWDecode|ASCII85Decode|ASCIIHexDecode)\b/.test(obj.dict)) {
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

export function tokenizeWords(text: string): string[] {
  if (!text) return [];
  const matches = text.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu);
  return matches ?? [];
}

export function countParagraphs(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  const blocks: string[] = trimmed
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter((block) => block.length > 0);
  return blocks.length;
}

export function countSentences(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  const words = tokenizeWords(trimmed);
  if (words.length === 0) return 0;

  let count = 0;
  const enderRegex = /([.!?…]+)(?=\s|$)/g;
  let match: RegExpExecArray | null = enderRegex.exec(trimmed);
  while (match) {
    const idx = match.index;
    const before = trimmed.slice(Math.max(0, idx - 12), idx);
    // Skip decimal numbers like "3.14" or list numbers like "1."
    const prevWordMatch = before.match(/([\p{L}\p{N}.]+)$/u);
    const prevToken = prevWordMatch ? prevWordMatch[1].toLowerCase() : '';
    const isSingleLetterInitial = match[1] === '.' && prevToken.length === 1 && /\p{L}/u.test(prevToken);
    const isAbbrev = match[1] === '.' && ABBREVIATIONS.has(prevToken);
    const isNumericDot = match[1] === '.' && /^\d+$/.test(prevToken) && idx + 1 < trimmed.length && /\d/.test(trimmed[idx + 1]);
    if (!isSingleLetterInitial && !isAbbrev && !isNumericDot) {
      count += 1;
    }
    match = enderRegex.exec(trimmed);
  }

  return Math.max(1, count);
}

export function computeTextMetrics(text: string): TextMetrics {
  const normalized = text.replace(/\r\n?/g, '\n').trim();
  const tokens = tokenizeWords(normalized);
  const words = tokens.length;
  const charsWithSpaces = normalized.length;
  const charsNoSpaces = normalized.replace(/\s+/g, '').length;

  const uniqueSet = new Set<string>();
  let totalWordChars = 0;
  for (const token of tokens) {
    uniqueSet.add(token.toLowerCase());
    totalWordChars += token.length;
  }

  const avgWordLength = words > 0 ? totalWordChars / words : 0;
  const sentences = countSentences(normalized);
  const paragraphs = countParagraphs(normalized);

  return {
    words,
    charsWithSpaces,
    charsNoSpaces,
    uniqueWords: uniqueSet.size,
    sentences,
    paragraphs,
    avgWordLength,
    readingMinutes: words / READING_WPM,
    speakingMinutes: words / SPEAKING_WPM,
  };
}

export function computeTopKeywords(
  text: string,
  options?: { filterStopwords?: boolean; limit?: number },
): KeywordEntry[] {
  const filterStopwords = options?.filterStopwords ?? true;
  const limit = Math.max(1, Math.min(100, options?.limit ?? TOP_KEYWORDS_LIMIT));
  const tokens = tokenizeWords(text);
  const counts = new Map<string, number>();
  let totalEligible = 0;

  for (const raw of tokens) {
    const word = raw.toLowerCase();
    // Skip pure numbers from keyword rankings
    if (/^\d+$/.test(word)) continue;
    if (filterStopwords && (STOPWORDS.has(word) || word.length < 2)) continue;
    totalEligible += 1;
    counts.set(word, (counts.get(word) ?? 0) + 1);
  }

  if (totalEligible === 0) return [];

  const entries: KeywordEntry[] = [...counts.entries()]
    .map(([word, count]) => ({
      word,
      count,
      share: count / totalEligible,
    }))
    .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word));

  return entries.slice(0, limit);
}

export function splitDuration(minutes: number): { minutes: number; seconds: number; totalSeconds: number } {
  if (!Number.isFinite(minutes) || minutes <= 0) {
    return { minutes: 0, seconds: 0, totalSeconds: 0 };
  }
  const totalSeconds = Math.max(1, Math.round(minutes * 60));
  return {
    minutes: Math.floor(totalSeconds / 60),
    seconds: totalSeconds % 60,
    totalSeconds,
  };
}

export function analyzePageTexts(
  filename: string,
  pageTexts: readonly string[],
  options?: {
    filterStopwords?: boolean;
    advisories?: readonly PdfAdvisory[];
    hasCompressedStreams?: boolean;
    hasCidFonts?: boolean;
    skippedStreams?: number;
  },
): PdfWordCountReport {
  const pages: PageTextResult[] = pageTexts.map((raw, idx) => {
    const text = normalizeExtractedText(raw);
    const words = tokenizeWords(text).length;
    const charsWithSpaces = text.length;
    const charsNoSpaces = text.replace(/\s+/g, '').length;
    return {
      pageNumber: idx + 1,
      text,
      words,
      charsWithSpaces,
      charsNoSpaces,
      sentences: countSentences(text),
      paragraphs: countParagraphs(text),
      isLikelyEmpty: words === 0,
    };
  });

  const nonEmptyTexts: string[] = pages.map((p) => p.text).filter((t) => t.length > 0);
  const fullText = nonEmptyTexts.join('\n\n');
  const metrics = computeTextMetrics(fullText);
  const pageCount = pages.length;
  const avgWordsPerPage = pageCount > 0 ? metrics.words / pageCount : 0;
  const keywords = computeTopKeywords(fullText, {
    filterStopwords: options?.filterStopwords ?? true,
    limit: TOP_KEYWORDS_LIMIT,
  });

  const advisorySet = new Set<PdfAdvisory>(options?.advisories ?? []);
  const hasCidFonts = options?.hasCidFonts ?? false;
  if (pageCount > 0 && metrics.words === 0) {
    advisorySet.add('scannedOrEmpty');
  }
  if (hasCidFonts) {
    advisorySet.add('cidOrComplexFont');
  }

  return {
    filename,
    pageCount,
    metrics,
    avgWordsPerPage,
    pages,
    keywords,
    fullText,
    advisories: [...advisorySet],
    hasCompressedStreams: options?.hasCompressedStreams ?? false,
    hasCidFonts,
    skippedStreams: options?.skippedStreams ?? 0,
  };
}

/**
 * Pure TypeScript PDF word & character counter with optional injected FlateDecode inflater.
 * Zero React, DOM, pdf-lib, or network dependencies.
 */
export async function analyzePdfBytes(
  bytes: Uint8Array,
  filename: string,
  options?: {
    inflate?: InflateFn;
    filterStopwords?: boolean;
  },
): Promise<PdfWordCountReport> {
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

  // Build merged ToUnicode CMap if any ToUnicode streams can be decoded cleanly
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
      for (const [k, v] of cmap.entries()) {
        if (!mergedCMap.has(k)) mergedCMap.set(k, v);
      }
    }
  }

  const pageIds = collectOrderedPageObjectIds(objects, latin);
  if (pageIds.length === 0) {
    throw new PdfParseError('corrupt', 'No readable page objects were found in this PDF.');
  }

  const pageTexts: string[] = [];
  for (const pageId of pageIds) {
    const pageObj = objects.get(pageId);
    if (!pageObj) {
      pageTexts.push('');
      continue;
    }
    const contentIds = getPageContentIds(pageObj);
    if (contentIds.length === 0) {
      pageTexts.push('');
      continue;
    }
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
        );
        if (extracted.length > 0) parts.push(extracted);
      }
    }
    pageTexts.push(parts.join('\n\n'));
  }

  return analyzePageTexts(filename, pageTexts, {
    filterStopwords: options?.filterStopwords ?? true,
    hasCompressedStreams,
    hasCidFonts,
    skippedStreams,
  });
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildPerPageCsv(report: PdfWordCountReport, headers: CsvHeaders): string {
  const lines: string[] = [
    [
      escapeCsvCell(headers.page),
      escapeCsvCell(headers.words),
      escapeCsvCell(headers.charsWithSpaces),
      escapeCsvCell(headers.charsNoSpaces),
      escapeCsvCell(headers.sentences),
      escapeCsvCell(headers.paragraphs),
    ].join(','),
  ];

  for (const page of report.pages) {
    lines.push(
      [
        escapeCsvCell(page.pageNumber),
        escapeCsvCell(page.words),
        escapeCsvCell(page.charsWithSpaces),
        escapeCsvCell(page.charsNoSpaces),
        escapeCsvCell(page.sentences),
        escapeCsvCell(page.paragraphs),
      ].join(','),
    );
  }

  return lines.join('\r\n');
}

export function buildExtractedTxt(
  report: PdfWordCountReport,
  pageHeaderTemplate: string,
): string {
  return report.pages
    .map((page) => {
      const header = pageHeaderTemplate.replace('{page}', String(page.pageNumber));
      return `=== ${header} ===\n${page.text}`;
    })
    .join('\n\n');
}

export function buildStatsSummaryText(
  report: PdfWordCountReport,
  labels: SummaryLabels,
): string {
  const fmtInt = (n: number) => String(Math.round(n));
  const fmtOne = (n: number) => n.toFixed(1);
  return [
    labels.title,
    `${labels.file}: ${report.filename}`,
    `${labels.pages}: ${fmtInt(report.pageCount)}`,
    `${labels.words}: ${fmtInt(report.metrics.words)}`,
    `${labels.charsWithSpaces}: ${fmtInt(report.metrics.charsWithSpaces)}`,
    `${labels.charsNoSpaces}: ${fmtInt(report.metrics.charsNoSpaces)}`,
    `${labels.uniqueWords}: ${fmtInt(report.metrics.uniqueWords)}`,
    `${labels.sentences}: ${fmtInt(report.metrics.sentences)}`,
    `${labels.paragraphs}: ${fmtInt(report.metrics.paragraphs)}`,
    `${labels.avgWordsPerPage}: ${fmtOne(report.avgWordsPerPage)}`,
    `${labels.avgWordLength}: ${fmtOne(report.metrics.avgWordLength)}`,
    `${labels.readingTime}: ${labels.readingDuration}`,
    `${labels.speakingTime}: ${labels.speakingDuration}`,
  ].join('\n');
}

export function sanitizeBaseFilename(filename: string): string {
  const stripped = filename.replace(/\.pdf$/i, '').trim();
  const safe = stripped.replace(/[<>:"/\\|?*\u0000-\u001f]+/g, '-').replace(/\s+/g, '-');
  return safe || 'document';
}
