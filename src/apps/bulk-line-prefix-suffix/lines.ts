export const MAX_INPUT_BYTES = 2_000_000;
export const MAX_LINES = 50_000;
export const MAX_PREVIEW_ROWS = 40;
export const MAX_REGEX_LENGTH = 200;

export type QuoteMode = 'none' | 'single' | 'double' | 'backtick' | 'sql';
export type SortMode = 'keep' | 'asc' | 'desc' | 'length-asc' | 'length-desc';
export type JoinPreset = 'newline' | 'comma' | 'semicolon' | 'pipe' | 'custom';
export type LineEnding = 'crlf' | 'lf' | 'cr' | 'mixed' | 'none';
export type RegexMode = 'keep' | 'exclude';
export type ExportExt = 'txt' | 'sql' | 'csv';
export type PresetId =
  | 'sql-in'
  | 'js-array'
  | 'md-checklist'
  | 'numbered-list'
  | 'md-bullet'
  | 'csv-quote'
  | 'env-export'
  | 'html-li';

export type LineErrorCode = 'too-large' | 'too-many-lines' | 'invalid-regex' | 'regex-too-long';

export class LineProcessError extends Error {
  readonly code: LineErrorCode;

  constructor(code: LineErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'LineProcessError';
    this.code = code;
  }
}

export type ProcessOptions = {
  prefix: string;
  suffix: string;
  outerPrefix: string;
  outerSuffix: string;
  quoteMode: QuoteMode;
  suppressLastComma: boolean;
  trimLines: boolean;
  skipBlank: boolean;
  dedupe: boolean;
  caseSensitiveDedupe: boolean;
  skipHashComments: boolean;
  skipSlashComments: boolean;
  regexFilter: string;
  regexMode: RegexMode;
  regexCaseInsensitive: boolean;
  sort: SortMode;
  joinPreset: JoinPreset;
  customJoiner: string;
  preserveLineEnding: boolean;
  startIndex: number;
  locale?: string;
};

export type PreviewRow = {
  index: number;
  before: string;
  after: string;
};

export type LineProcessResult = {
  output: string;
  previewRows: PreviewRow[];
  totalPreviewAvailable: number;
  lineEnding: LineEnding;
  inputLines: number;
  outputLines: number;
  removedBlank: number;
  removedComments: number;
  removedRegex: number;
  removedDuplicates: number;
  inputBytes: number;
  outputBytes: number;
  byteDelta: number;
  byteDeltaRatio: number;
  inputChars: number;
  outputChars: number;
};

export type PresetConfig = {
  id: PresetId;
  exportExt: ExportExt;
  options: Partial<ProcessOptions>;
};

export const DEFAULT_OPTIONS: ProcessOptions = {
  prefix: '  ',
  suffix: ',',
  outerPrefix: 'IN (\n',
  outerSuffix: '\n);',
  quoteMode: 'sql',
  suppressLastComma: true,
  trimLines: true,
  skipBlank: true,
  dedupe: false,
  caseSensitiveDedupe: false,
  skipHashComments: false,
  skipSlashComments: false,
  regexFilter: '',
  regexMode: 'keep',
  regexCaseInsensitive: true,
  sort: 'keep',
  joinPreset: 'newline',
  customJoiner: ', ',
  preserveLineEnding: false,
  startIndex: 1,
  locale: 'en',
};

export const PRESETS: readonly PresetConfig[] = [
  {
    id: 'sql-in',
    exportExt: 'sql',
    options: {
      prefix: '  ',
      suffix: ',',
      outerPrefix: 'IN (\n',
      outerSuffix: '\n);',
      quoteMode: 'sql',
      suppressLastComma: true,
      trimLines: true,
      skipBlank: true,
      skipHashComments: false,
      skipSlashComments: false,
      joinPreset: 'newline',
    },
  },
  {
    id: 'js-array',
    exportExt: 'txt',
    options: {
      prefix: '  ',
      suffix: ',',
      outerPrefix: '[\n',
      outerSuffix: '\n]',
      quoteMode: 'single',
      suppressLastComma: true,
      trimLines: true,
      skipBlank: true,
      skipHashComments: false,
      skipSlashComments: false,
      joinPreset: 'newline',
    },
  },
  {
    id: 'md-checklist',
    exportExt: 'txt',
    options: {
      prefix: '- [ ] ',
      suffix: '',
      outerPrefix: '',
      outerSuffix: '',
      quoteMode: 'none',
      suppressLastComma: false,
      trimLines: true,
      skipBlank: true,
      joinPreset: 'newline',
    },
  },
  {
    id: 'numbered-list',
    exportExt: 'txt',
    options: {
      prefix: '{n:02}. ',
      suffix: '',
      outerPrefix: '',
      outerSuffix: '',
      quoteMode: 'none',
      suppressLastComma: false,
      trimLines: true,
      skipBlank: true,
      joinPreset: 'newline',
      startIndex: 1,
    },
  },
  {
    id: 'md-bullet',
    exportExt: 'txt',
    options: {
      prefix: '- ',
      suffix: '',
      outerPrefix: '',
      outerSuffix: '',
      quoteMode: 'none',
      suppressLastComma: false,
      trimLines: true,
      skipBlank: true,
      joinPreset: 'newline',
    },
  },
  {
    id: 'csv-quote',
    exportExt: 'csv',
    options: {
      prefix: '',
      suffix: '',
      outerPrefix: '',
      outerSuffix: '',
      quoteMode: 'double',
      suppressLastComma: false,
      trimLines: true,
      skipBlank: true,
      joinPreset: 'comma',
    },
  },
  {
    id: 'env-export',
    exportExt: 'txt',
    options: {
      prefix: 'export ',
      suffix: '=',
      outerPrefix: '',
      outerSuffix: '',
      quoteMode: 'none',
      suppressLastComma: false,
      trimLines: true,
      skipBlank: true,
      skipHashComments: true,
      joinPreset: 'newline',
    },
  },
  {
    id: 'html-li',
    exportExt: 'txt',
    options: {
      prefix: '  <li>',
      suffix: '</li>',
      outerPrefix: '<ul>\n',
      outerSuffix: '\n</ul>',
      quoteMode: 'none',
      suppressLastComma: false,
      trimLines: true,
      skipBlank: true,
      joinPreset: 'newline',
    },
  },
];

const utf8Encoder = new TextEncoder();

export function countUtf8Bytes(text: string): number {
  return utf8Encoder.encode(text).byteLength;
}

export function detectLineEnding(text: string): LineEnding {
  let hasCrlf = false;
  let hasLf = false;
  let hasCr = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    if (ch === 13) {
      if (i + 1 < text.length && text.charCodeAt(i + 1) === 10) {
        hasCrlf = true;
        i++;
      } else {
        hasCr = true;
      }
    } else if (ch === 10) {
      hasLf = true;
    }
  }

  const kinds = (hasCrlf ? 1 : 0) + (hasLf ? 1 : 0) + (hasCr ? 1 : 0);
  if (kinds === 0) return 'none';
  if (kinds > 1) return 'mixed';
  if (hasCrlf) return 'crlf';
  if (hasCr) return 'cr';
  return 'lf';
}

export function toSlug(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function applyQuoteMode(line: string, mode: QuoteMode): string {
  switch (mode) {
    case 'single':
      return `'${line.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
    case 'double':
      return `"${line.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
    case 'backtick':
      return `\`${line.replace(/\\/g, '\\\\').replace(/`/g, '\\`')}\``;
    case 'sql':
      return `'${line.replace(/'/g, "''")}'`;
    case 'none':
    default:
      return line;
  }
}

export function decodeJoinerEscapes(raw: string): string {
  return raw
    .replace(/\\r\\n/g, '\r\n')
    .replace(/\\n/g, '\n')
    .replace(/\\t/g, '\t')
    .replace(/\\r/g, '\r')
    .replace(/\\\\/g, '\\');
}

function resolveJoiner(options: ProcessOptions, detectedEnding: LineEnding): string {
  switch (options.joinPreset) {
    case 'comma':
      return ', ';
    case 'semicolon':
      return '; ';
    case 'pipe':
      return ' | ';
    case 'custom':
      return decodeJoinerEscapes(options.customJoiner);
    case 'newline':
    default:
      if (options.preserveLineEnding) {
        if (detectedEnding === 'crlf') return '\r\n';
        if (detectedEnding === 'cr') return '\r';
      }
      return '\n';
  }
}

function padNumber(num: number, width: number): string {
  const safeWidth = Math.max(1, Math.min(12, width));
  if (num < 0) {
    return '-' + String(Math.abs(num)).padStart(safeWidth, '0');
  }
  return String(num).padStart(safeWidth, '0');
}

const CLOSED_TOKEN_PATTERN = /\{(?:([nNiI])(?::0?(\d{1,2}))?|(line|upper|lower|slug|len))\}/g;

export function renderTokens(
  template: string,
  line: string,
  zeroBasedIndex: number,
  startIndex: number,
): string {
  if (!template.includes('{')) return template;
  const nVal = startIndex + zeroBasedIndex;
  const iVal = zeroBasedIndex;

  return template.replace(
    CLOSED_TOKEN_PATTERN,
    (match, counter?: string, widthStr?: string, named?: string) => {
      if (counter) {
        const value = counter === 'i' || counter === 'I' ? iVal : nVal;
        if (widthStr) {
          const width = Number.parseInt(widthStr, 10);
          return Number.isFinite(width) && width > 0 ? padNumber(value, width) : String(value);
        }
        return String(value);
      }
      if (named) {
        switch (named.toLowerCase()) {
          case 'line':
            return line;
          case 'upper':
            return line.toUpperCase();
          case 'lower':
            return line.toLowerCase();
          case 'slug':
            return toSlug(line);
          case 'len':
            return String([...line].length);
          default:
            return match;
        }
      }
      return match;
    },
  );
}

function suppressTrailingComma(text: string): string {
  return text.replace(/,([ \t]*)$/, '$1');
}

export function processBulkLines(input: string, partialOptions: Partial<ProcessOptions> = {}): LineProcessResult {
  const options: ProcessOptions = { ...DEFAULT_OPTIONS, ...partialOptions };
  const safeStartIndex = Number.isFinite(options.startIndex) ? Math.trunc(options.startIndex) : 1;
  const inputBytes = countUtf8Bytes(input);

  if (inputBytes > MAX_INPUT_BYTES) {
    throw new LineProcessError('too-large', `Input exceeds ${MAX_INPUT_BYTES} bytes.`);
  }

  const lineEnding = detectLineEnding(input);
  const inputChars = [...input].length;

  if (input.length === 0) {
    return {
      output: '',
      previewRows: [],
      totalPreviewAvailable: 0,
      lineEnding: 'none',
      inputLines: 0,
      outputLines: 0,
      removedBlank: 0,
      removedComments: 0,
      removedRegex: 0,
      removedDuplicates: 0,
      inputBytes: 0,
      outputBytes: 0,
      byteDelta: 0,
      byteDeltaRatio: 0,
      inputChars: 0,
      outputChars: 0,
    };
  }

  const rawLines = input.split(/\r\n|\r|\n/);
  if (rawLines.length > MAX_LINES) {
    throw new LineProcessError('too-many-lines', `Input exceeds ${MAX_LINES} lines.`);
  }

  let compiledRegex: RegExp | null = null;
  const trimmedRegex = options.regexFilter;
  if (trimmedRegex.length > 0) {
    if (trimmedRegex.length > MAX_REGEX_LENGTH) {
      throw new LineProcessError('regex-too-long', `Regex exceeds ${MAX_REGEX_LENGTH} characters.`);
    }
    try {
      compiledRegex = new RegExp(trimmedRegex, options.regexCaseInsensitive ? 'i' : '');
    } catch {
      throw new LineProcessError('invalid-regex', 'Invalid regular expression.');
    }
  }

  let removedBlank = 0;
  let removedComments = 0;
  let removedRegex = 0;
  let removedDuplicates = 0;

  const working: string[] = [];
  const seen = new Set<string>();

  for (const raw of rawLines) {
    const value = options.trimLines ? raw.trim() : raw;

    if (options.skipBlank && value.trim().length === 0) {
      removedBlank++;
      continue;
    }

    const commentCheck = value.trimStart();
    if (
      (options.skipHashComments && commentCheck.startsWith('#')) ||
      (options.skipSlashComments && commentCheck.startsWith('//'))
    ) {
      removedComments++;
      continue;
    }

    if (compiledRegex) {
      const matched = compiledRegex.test(value);
      if ((options.regexMode === 'keep' && !matched) || (options.regexMode === 'exclude' && matched)) {
        removedRegex++;
        continue;
      }
    }

    if (options.dedupe) {
      const key = options.caseSensitiveDedupe ? value : value.toLowerCase();
      if (seen.has(key)) {
        removedDuplicates++;
        continue;
      }
      seen.add(key);
    }

    working.push(value);
  }

  const locale = options.locale || 'en';
  const collator =
    options.sort === 'asc' || options.sort === 'desc'
      ? new Intl.Collator(locale, { numeric: true, sensitivity: 'base' })
      : null;

  if (options.sort === 'asc' && collator) {
    working.sort((a, b) => collator.compare(a, b));
  } else if (options.sort === 'desc' && collator) {
    working.sort((a, b) => collator.compare(b, a));
  } else if (options.sort === 'length-asc') {
    working.sort((a, b) => [...a].length - [...b].length);
  } else if (options.sort === 'length-desc') {
    working.sort((a, b) => [...b].length - [...a].length);
  }

  const transformed: string[] = [];
  const previewRows: PreviewRow[] = [];

  for (let idx = 0; idx < working.length; idx++) {
    const value = working[idx];
    const renderedPrefix = renderTokens(options.prefix, value, idx, safeStartIndex);
    const renderedSuffix = renderTokens(options.suffix, value, idx, safeStartIndex);
    const quoted = applyQuoteMode(value, options.quoteMode);
    let lineOut = `${renderedPrefix}${quoted}${renderedSuffix}`;

    if (options.suppressLastComma && idx === working.length - 1) {
      lineOut = suppressTrailingComma(lineOut);
    }

    transformed.push(lineOut);
    if (previewRows.length < MAX_PREVIEW_ROWS) {
      previewRows.push({
        index: idx + 1,
        before: value,
        after: lineOut,
      });
    }
  }

  const joiner = resolveJoiner(options, lineEnding);
  const body = transformed.join(joiner);
  const output =
    transformed.length > 0 ? `${options.outerPrefix}${body}${options.outerSuffix}` : '';

  const outputBytes = countUtf8Bytes(output);
  const outputChars = [...output].length;
  const byteDelta = outputBytes - inputBytes;
  const byteDeltaRatio = inputBytes > 0 ? byteDelta / inputBytes : 0;

  return {
    output,
    previewRows,
    totalPreviewAvailable: transformed.length,
    lineEnding,
    inputLines: rawLines.length,
    outputLines: transformed.length,
    removedBlank,
    removedComments,
    removedRegex,
    removedDuplicates,
    inputBytes,
    outputBytes,
    byteDelta,
    byteDeltaRatio,
    inputChars,
    outputChars,
  };
}
