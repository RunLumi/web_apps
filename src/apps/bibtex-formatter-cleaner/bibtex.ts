export const MAX_INPUT_CHARS = 200_000;
export const MAX_ENTRIES = 500;

export type KeyTemplate =
  | 'authYear'
  | 'authYearTitle'
  | 'auth_year_venue'
  | 'firstAuthShortYear'
  | 'authHyphenYearTitle';

export type KeyCase = 'lower' | 'pascal';
export type IndentStyle = '2' | '4' | 'tab';
export type FieldCase = 'lower' | 'preserve';
export type SortBy = 'none' | 'key' | 'yearDesc' | 'yearAsc' | 'author' | 'type';
export type DelimiterStyle = 'braces' | 'quotes';
export type CitationStyle = 'apa7' | 'ieee' | 'mla9';

export interface BibField {
  name: string;
  rawValue: string;
  value: string;
  resolvedValue: string;
  delimiter: 'braces' | 'quotes' | 'bare';
  hasConcat: boolean;
}

export interface BibEntry {
  id: number;
  kind: 'entry';
  entryType: string;
  key: string;
  fields: BibField[];
  line: number;
  col: number;
}

export interface BibMetaItem {
  id: number;
  kind: 'string' | 'preamble' | 'comment';
  raw: string;
  stringName?: string;
  stringValue?: string;
  line: number;
}

export type ParseIssueCode =
  | 'inputTooLarge'
  | 'tooManyEntries'
  | 'missingEntryType'
  | 'missingKey'
  | 'expectedEquals'
  | 'unclosedBrace'
  | 'unclosedQuote';

export interface ParseIssue {
  code: ParseIssueCode;
  line: number;
  col: number;
  detail?: string;
}

export interface ParsedBibtex {
  entries: BibEntry[];
  strings: Record<string, string>;
  meta: BibMetaItem[];
  issues: ParseIssue[];
}

export interface FormatOptions {
  indent: IndentStyle;
  alignEquals: boolean;
  fieldCase: FieldCase;
  canonicalOrder: boolean;
  sortBy: SortBy;
  delimiter: DelimiterStyle;
  trailingComma: boolean;
  stripUnused: boolean;
  normalizeDoi: boolean;
  normalizePages: boolean;
  protectTitleCase: boolean;
  protectProperNouns: boolean;
  regenerateKeys: boolean;
  keyTemplate: KeyTemplate;
  keyCase: KeyCase;
  deduplicate: boolean;
  preserveStrings: boolean;
}

export const DEFAULT_FORMAT_OPTIONS: FormatOptions = {
  indent: '2',
  alignEquals: true,
  fieldCase: 'lower',
  canonicalOrder: true,
  sortBy: 'key',
  delimiter: 'braces',
  trailingComma: false,
  stripUnused: true,
  normalizeDoi: true,
  normalizePages: true,
  protectTitleCase: true,
  protectProperNouns: false,
  regenerateKeys: true,
  keyTemplate: 'authYearTitle',
  keyCase: 'lower',
  deduplicate: false,
  preserveStrings: true,
};

export type LintSeverity = 'error' | 'warning' | 'info';

export type LintCode =
  | 'missingField'
  | 'invalidYear'
  | 'malformedDoi'
  | 'normalizedDoi'
  | 'normalizedPages'
  | 'duplicateKey'
  | 'duplicateDoi'
  | 'fuzzyDuplicateTitle'
  | 'strippedFields'
  | 'protectedTitle';

export interface LintIssue {
  id: string;
  code: LintCode;
  severity: LintSeverity;
  entryKey: string;
  field?: string;
  otherKey?: string;
  detail?: string;
}

export interface KeyDiff {
  oldKey: string;
  newKey: string;
  entryType: string;
  changed: boolean;
}

export interface TypeCount {
  type: string;
  count: number;
}

export interface FormattedCitation {
  key: string;
  text: string;
}

export interface ProcessedResult {
  parsed: ParsedBibtex;
  formatted: string;
  entriesOut: BibEntry[];
  keyDiffs: KeyDiff[];
  renamedCount: number;
  duplicatesCount: number;
  strippedFieldsCount: number;
  doiNormalizedCount: number;
  pagesNormalizedCount: number;
  titlesProtectedCount: number;
  issues: LintIssue[];
  typeCounts: TypeCount[];
  cleanCount: number;
  warningEntryCount: number;
  citations: FormattedCitation[];
}

export const SAMPLE_BIBTEX = `@string{ieeessp = "IEEE Symposium on Security and Privacy"}

@article{vaswani_2017_messy,
  Title = {Attention Is All You Need for LLM and GPU Scaling},
  year = 2017,
  Journal = {Advances in Neural Information Processing Systems},
  author = "Vaswani, Ashish and Shazeer, Noam and Parmar, Niki",
  pages = {5998-6008},
  volume = {30},
  DOI = {https://doi.org/10.5555/3295222.3295349},
  abstract = {The dominant sequence transduction models are based on complex recurrent or convolutional neural networks.},
  mendeley-groups = {NLP-Core},
  bdsk-url-1 = {https://arxiv.org/abs/1706.03762},
  file = {:papers/vaswani2017.pdf:pdf}
}

@inproceedings{muller_2022_temp,
  author = {Hans M{\\"u}ller and Jean-Luc Fran\\c{c}ois},
  title = {Robust SQL and API Security in Cloud Systems},
  booktitle = ieeessp,
  year = {2022},
  pages = "114-129",
  doi = {http://dx.doi.org/10.1109/SP46214.2022.9833712},
  keywords = {security, cloud, api},
}

@book{knuth_book_old,
  author = {Donald E. Knuth},
  publisher = {Addison-Wesley},
  title = {The Art of Computer Programming: Fundamental Algorithms},
  year = {1997},
  edition = {3rd},
  isbn = {978-0201896831}
}

@article{ref_duplicate_vaswani,
  author = {Vaswani, Ashish and Shazeer, Noam},
  title = {Attention is All You Need for LLM and GPU Scaling.},
  journal = {Advances in Neural Information Processing Systems},
  year = {2017},
  pages = {5998--6008},
  doi = {10.5555/3295222.3295349}
}

@article{chen2024_draft,
  author = {Wei Chen and Priya Nair},
  title = {Efficient Inference for Sparse Transformer Models Using HTTP Streaming},
  year = {2024},
  volume = {12},
  number = {3},
  pages = {45-62}
}

@phdthesis{ng_thesis_2003,
  author = {Andrew Y. Ng},
  title = {Shaping and Policy Search in Reinforcement Learning},
  school = {University of California, Berkeley},
  year = {2003},
  abstract = {This thesis studies reinforcement learning algorithms for sequential decision making.}
}

@online{rfc9110_http,
  author = {Fielding, Roy T. and Nottingham, Mark and Reschke, Julian},
  title = {HTTP Semantics},
  year = {2022},
  url = {https://www.ietf.org/rfc/rfc9110.html},
  urldate = {2025-01-15}
}
`;

const MONTH_MACROS: Record<string, string> = {
  jan: 'January',
  feb: 'February',
  mar: 'March',
  apr: 'April',
  may: 'May',
  jun: 'June',
  jul: 'July',
  aug: 'August',
  sep: 'September',
  oct: 'October',
  nov: 'November',
  dec: 'December',
};

const CANONICAL_ORDER: string[] = [
  'author',
  'editor',
  'title',
  'booktitle',
  'journal',
  'year',
  'month',
  'volume',
  'number',
  'pages',
  'publisher',
  'address',
  'school',
  'institution',
  'organization',
  'edition',
  'series',
  'isbn',
  'issn',
  'doi',
  'url',
  'urldate',
  'note',
];

const UNUSED_FIELD_EXACT = new Set([
  'abstract',
  'file',
  'keywords',
  'mendeley-groups',
  'mendeley-tags',
  'annotation',
  'annote',
  'date-added',
  'date-modified',
  'timestamp',
  'biburl',
  'bibsource',
  'owner',
  'review',
  'groups',
]);

const UNUSED_FIELD_PREFIXES = ['bdsk-url-', 'bdsk-file-', 'local-zo-url-'];

const REQUIRED_FIELDS: Record<string, Array<string | string[]>> = {
  article: ['author', 'title', 'journal', 'year'],
  book: [['author', 'editor'], 'title', 'publisher', 'year'],
  inproceedings: ['author', 'title', 'booktitle', 'year'],
  conference: ['author', 'title', 'booktitle', 'year'],
  incollection: ['author', 'title', 'booktitle', 'publisher', 'year'],
  phdthesis: ['author', 'title', 'school', 'year'],
  mastersthesis: ['author', 'title', 'school', 'year'],
  techreport: ['author', 'title', 'institution', 'year'],
  online: ['title', 'url', 'year'],
  misc: ['title', 'year'],
};

const TITLE_STOPWORDS = new Set([
  'a',
  'an',
  'the',
  'on',
  'in',
  'of',
  'to',
  'for',
  'and',
  'or',
  'with',
  'by',
  'at',
  'from',
  'as',
  'into',
  'is',
  'are',
  'via',
  'using',
]);

const COMMON_UPPER_WORDS = new Set([
  'ON',
  'IN',
  'OF',
  'TO',
  'IS',
  'IT',
  'BY',
  'AT',
  'AS',
  'OR',
  'AN',
  'NO',
  'IF',
  'DO',
  'GO',
  'SO',
  'UP',
  'WE',
  'HE',
  'ME',
  'MY',
  'US',
  'THE',
  'AND',
  'FOR',
  'NOT',
  'BUT',
  'ALL',
  'ARE',
  'WAS',
  'HAS',
  'HAD',
  'CAN',
  'MAY',
  'NEW',
  'OLD',
  'ONE',
  'TWO',
  'HOW',
  'WHY',
  'WHO',
  'ITS',
  'OUR',
  'OUT',
  'USE',
  'VIA',
]);

const KNOWN_ACRONYMS = new Set([
  'LLM',
  'LLMS',
  'GPU',
  'GPUS',
  'CPU',
  'CPUS',
  'TPU',
  'IEEE',
  'ACM',
  'DNA',
  'RNA',
  'SQL',
  'NOSQL',
  'API',
  'APIS',
  'HTTP',
  'HTTPS',
  'REST',
  'HTML',
  'CSS',
  'JSON',
  'XML',
  'YAML',
  'PDF',
  'CSV',
  'SVG',
  'AI',
  'ML',
  'NLP',
  'CNN',
  'RNN',
  'LSTM',
  'GAN',
  'BERT',
  'GPT',
  'CUDA',
  'FPGA',
  'IOT',
  'TLS',
  'SSL',
  'RSA',
  'AES',
  'SHA',
  'OCR',
  'SLAM',
  'LIDAR',
  'UAV',
  'MRI',
  'EEG',
  'COVID',
  'SARS',
  'WHO',
  'NASA',
  'NIST',
  'MIT',
  'RGB',
  'HDR',
  'CLI',
  'SDK',
  'IDE',
  'OS',
  'RAM',
  'SSD',
  'USB',
  'TCP',
  'UDP',
  'IP',
  'DNS',
  'URL',
  'URI',
  'DOI',
  'UTF',
  'ASCII',
  'LATEX',
  'BIBTEX',
  'PHD',
  'GDPR',
  'HIPAA',
  'SVM',
  'PCA',
  'SSH',
  'WLAN',
]);

const SPECIAL_CASE_TOKENS = new Set([
  'LaTeX',
  'BibTeX',
  'NoSQL',
  'PyTorch',
  'TensorFlow',
  'JavaScript',
  'TypeScript',
  'PostgreSQL',
  'GitHub',
  'arXiv',
  'WikiText',
  'ImageNet',
  'macOS',
  'iOS',
  'PhD',
  'LLMs',
  'GPUs',
  'CPUs',
  'APIs',
]);

const PROPER_NOUNS = new Set([
  'Python',
  'Kubernetes',
  'Docker',
  'Linux',
  'Windows',
  'Bayesian',
  'Gaussian',
  'Markov',
  'Transformer',
  'Transformers',
  'Euler',
  'Fourier',
  'Laplacian',
  'Euclidean',
  'Hilbert',
  'Riemannian',
  'Poisson',
  'Shannon',
  'Kalman',
  'Hamiltonian',
  'Monte',
  'Carlo',
  'English',
  'Vietnamese',
  'French',
  'German',
  'Japanese',
  'Chinese',
  'European',
  'American',
  'Berkeley',
  'Stanford',
  'Harvard',
  'Cambridge',
  'Oxford',
]);

const ACCENT_MAPS: Record<string, Record<string, string>> = {
  '"': {
    a: 'ä', e: 'ë', i: 'ï', o: 'ö', u: 'ü', y: 'ÿ',
    A: 'Ä', E: 'Ë', I: 'Ï', O: 'Ö', U: 'Ü', Y: 'Ÿ',
  },
  "'": {
    a: 'á', c: 'ć', e: 'é', i: 'í', l: 'ĺ', n: 'ń', o: 'ó', r: 'ŕ', s: 'ś', u: 'ú', y: 'ý', z: 'ź',
    A: 'Á', C: 'Ć', E: 'É', I: 'Í', L: 'Ĺ', N: 'Ń', O: 'Ó', R: 'Ŕ', S: 'Ś', U: 'Ú', Y: 'Ý', Z: 'Ź',
  },
  '`': {
    a: 'à', e: 'è', i: 'ì', o: 'ò', u: 'ù',
    A: 'À', E: 'È', I: 'Ì', O: 'Ò', U: 'Ù',
  },
  '^': {
    a: 'â', c: 'ĉ', e: 'ê', g: 'ĝ', h: 'ĥ', i: 'î', j: 'ĵ', o: 'ô', s: 'ŝ', u: 'û', w: 'ŵ', y: 'ŷ',
    A: 'Â', C: 'Ĉ', E: 'Ê', G: 'Ĝ', H: 'Ĥ', I: 'Î', J: 'Ĵ', O: 'Ô', S: 'Ŝ', U: 'Û', W: 'Ŵ', Y: 'Ŷ',
  },
  '~': {
    a: 'ã', i: 'ĩ', n: 'ñ', o: 'õ', u: 'ũ',
    A: 'Ã', I: 'Ĩ', N: 'Ñ', O: 'Õ', U: 'Ũ',
  },
  '=': {
    a: 'ā', e: 'ē', i: 'ī', o: 'ō', u: 'ū',
    A: 'Ā', E: 'Ē', I: 'Ī', O: 'Ō', U: 'Ū',
  },
  '.': {
    c: 'ċ', e: 'ė', g: 'ġ', I: 'İ', z: 'ż',
    C: 'Ċ', E: 'Ė', G: 'Ġ', Z: 'Ż',
  },
  c: {
    c: 'ç', s: 'ş', t: 'ţ',
    C: 'Ç', S: 'Ş', T: 'Ţ',
  },
  v: {
    c: 'č', d: 'ď', e: 'ě', n: 'ň', r: 'ř', s: 'š', t: 'ť', z: 'ž',
    C: 'Č', D: 'Ď', E: 'Ě', N: 'Ň', R: 'Ř', S: 'Š', T: 'Ť', Z: 'Ž',
  },
  u: {
    a: 'ă', g: 'ğ', u: 'ŭ',
    A: 'Ă', G: 'Ğ', U: 'Ŭ',
  },
  H: {
    o: 'ő', u: 'ű',
    O: 'Ő', U: 'Ű',
  },
  r: {
    a: 'å', u: 'ů',
    A: 'Å', U: 'Ů',
  },
  k: {
    a: 'ą', e: 'ę', i: 'į', u: 'ų',
    A: 'Ą', E: 'Ę', I: 'Į', U: 'Ų',
  },
};

const SYMBOL_MAP: Record<string, string> = {
  ss: 'ß',
  SS: 'SS',
  l: 'ł',
  L: 'Ł',
  o: 'ø',
  O: 'Ø',
  ae: 'æ',
  AE: 'Æ',
  oe: 'œ',
  OE: 'Œ',
  aa: 'å',
  AA: 'Å',
  i: 'i',
  j: 'j',
};

export function decodeLatex(input: string): string {
  let out = input;

  // Escaped punctuation first (preserve literal symbols)
  out = out.replace(/\\([&%$#_])/g, '$1');

  // Accents inside braces like {\"a}, {\'{\i}}, {\c{c}}, {\v s}
  out = out.replace(/\{\\(["'`^~=.])\{\\?([a-zA-Z])\}\}/g, (m, acc: string, ch: string) => {
    return ACCENT_MAPS[acc]?.[ch] ?? m;
  });
  out = out.replace(/\{\\(["'`^~=.])([a-zA-Z])\}/g, (m, acc: string, ch: string) => {
    return ACCENT_MAPS[acc]?.[ch] ?? m;
  });
  out = out.replace(/\{\\([cvuHrk])\{([a-zA-Z])\}\}/g, (m, acc: string, ch: string) => {
    return ACCENT_MAPS[acc]?.[ch] ?? m;
  });
  out = out.replace(/\{\\([cvuHrk])\s+([a-zA-Z])\}/g, (m, acc: string, ch: string) => {
    return ACCENT_MAPS[acc]?.[ch] ?? m;
  });

  // Unbraced accents like \"a, \'e, \~n, \c{c}, \v{s}
  out = out.replace(/\\(["'`^~=.])\{\\?([a-zA-Z])\}/g, (m, acc: string, ch: string) => {
    return ACCENT_MAPS[acc]?.[ch] ?? m;
  });
  out = out.replace(/\\(["'`^~=.])([a-zA-Z])/g, (m, acc: string, ch: string) => {
    return ACCENT_MAPS[acc]?.[ch] ?? m;
  });
  out = out.replace(/\\([cvuHrk])\{([a-zA-Z])\}/g, (m, acc: string, ch: string) => {
    return ACCENT_MAPS[acc]?.[ch] ?? m;
  });
  out = out.replace(/\\([cvuHrk])\s+([a-zA-Z])/g, (m, acc: string, ch: string) => {
    return ACCENT_MAPS[acc]?.[ch] ?? m;
  });

  // Special letter commands like {\ss}, \ss{}, \ss, \l, \o, \ae, \oe
  out = out.replace(/\{\\(ss|SS|ae|AE|oe|OE|aa|AA|l|L|o|O|i|j)\}/g, (m, cmd: string) => {
    return SYMBOL_MAP[cmd] ?? m;
  });
  out = out.replace(/\\(ss|SS|ae|AE|oe|OE|aa|AA|l|L|o|O|i|j)(?:\{\}|(?![a-zA-Z]))/g, (m, cmd: string) => {
    return SYMBOL_MAP[cmd] ?? m;
  });

  // Strip remaining grouping braces
  out = out.replace(/[{}]/g, '');

  // Collapse whitespace
  return out.replace(/\s+/g, ' ').trim();
}

export function transliterateAscii(input: string): string {
  return decodeLatex(input)
    .replace(/ß/g, 'ss')
    .replace(/ẞ/g, 'SS')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/ł/g, 'l')
    .replace(/Ł/g, 'L')
    .replace(/ø/g, 'o')
    .replace(/Ø/g, 'O')
    .replace(/æ/g, 'ae')
    .replace(/Æ/g, 'AE')
    .replace(/œ/g, 'oe')
    .replace(/Œ/g, 'OE')
    .normalize('NFD')
    .replace(/\p{M}/gu, '');
}

export function normalizeDoi(raw: string): { bare: string; wasUrl: boolean; valid: boolean } {
  const trimmed = decodeLatex(raw).trim();
  if (!trimmed) return { bare: '', wasUrl: false, valid: true };
  const stripped = trimmed
    .replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, '')
    .replace(/^doi:\s*/i, '')
    .trim();
  const wasUrl = stripped !== trimmed;
  const valid = /^10\.\d{4,9}\/[^\s]+$/i.test(stripped);
  return { bare: stripped, wasUrl, valid };
}

export function normalizePages(raw: string): { value: string; changed: boolean } {
  const trimmed = raw.trim();
  if (!trimmed) return { value: '', changed: false };
  const match = trimmed.match(/^([A-Za-z]?\d+)\s*(?:-|–|—|--)\s*([A-Za-z]?\d+)$/);
  if (!match) return { value: trimmed, changed: false };
  const normalized = `${match[1]}--${match[2]}`;
  return { value: normalized, changed: normalized !== trimmed };
}

export function isUnusedField(name: string): boolean {
  const lower = name.toLowerCase();
  if (UNUSED_FIELD_EXACT.has(lower)) return true;
  return UNUSED_FIELD_PREFIXES.some((prefix) => lower.startsWith(prefix));
}

function shouldProtectToken(token: string, protectProperNouns: boolean): boolean {
  if (SPECIAL_CASE_TOKENS.has(token)) return true;
  const upper = token.toUpperCase();
  if (KNOWN_ACRONYMS.has(upper) && token === upper) return true;
  if (/^[A-Z]{2,6}s?$/.test(token) && !COMMON_UPPER_WORDS.has(upper)) {
    return true;
  }
  if (protectProperNouns && PROPER_NOUNS.has(token)) {
    return true;
  }
  return false;
}

export function protectTitleCase(
  raw: string,
  protectProperNouns = false,
): { value: string; count: number } {
  let result = '';
  let count = 0;
  let depth = 0;
  let i = 0;

  while (i < raw.length) {
    const ch = raw[i];
    if (ch === '{') {
      depth++;
      result += ch;
      i++;
      continue;
    }
    if (ch === '}') {
      if (depth > 0) depth--;
      result += ch;
      i++;
      continue;
    }
    if (depth === 0 && ch === '\\') {
      // Preserve LaTeX command intact
      let j = i + 1;
      if (j < raw.length && /[a-zA-Z]/.test(raw[j])) {
        while (j < raw.length && /[a-zA-Z]/.test(raw[j])) j++;
      } else if (j < raw.length) {
        j++;
      }
      result += raw.slice(i, j);
      i = j;
      continue;
    }
    if (depth === 0 && /[A-Za-z]/.test(ch)) {
      let j = i;
      while (j < raw.length && /[A-Za-z0-9]/.test(raw[j])) j++;
      const token = raw.slice(i, j);
      if (shouldProtectToken(token, protectProperNouns)) {
        result += `{${token}}`;
        count++;
      } else {
        result += token;
      }
      i = j;
      continue;
    }
    result += ch;
    i++;
  }

  return { value: result, count };
}

function makeLineLocator(src: string): (pos: number) => { line: number; col: number } {
  const lineStarts: number[] = [0];
  for (let i = 0; i < src.length; i++) {
    if (src[i] === '\n') lineStarts.push(i + 1);
  }
  return (pos: number) => {
    let lo = 0;
    let hi = lineStarts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (lineStarts[mid] <= pos) lo = mid;
      else hi = mid - 1;
    }
    return { line: lo + 1, col: pos - lineStarts[lo] + 1 };
  };
}

function skipWs(src: string, pos: number): number {
  let i = pos;
  while (i < src.length && /\s/.test(src[i])) i++;
  return i;
}

function readBracedValue(
  src: string,
  start: number,
  issues: ParseIssue[],
  locate: (pos: number) => { line: number; col: number },
): { inner: string; end: number } {
  let depth = 1;
  let i = start + 1;
  while (i < src.length && depth > 0) {
    const ch = src[i];
    if (ch === '\\' && i + 1 < src.length && (src[i + 1] === '{' || src[i + 1] === '}')) {
      i += 2;
      continue;
    }
    if (ch === '{') depth++;
    else if (ch === '}') depth--;
    i++;
  }
  if (depth !== 0) {
    const loc = locate(start);
    issues.push({ code: 'unclosedBrace', line: loc.line, col: loc.col });
    return { inner: src.slice(start + 1), end: src.length };
  }
  return { inner: src.slice(start + 1, i - 1), end: i };
}

function readQuotedValue(
  src: string,
  start: number,
  issues: ParseIssue[],
  locate: (pos: number) => { line: number; col: number },
): { inner: string; end: number } {
  let depth = 0;
  let i = start + 1;
  while (i < src.length) {
    const ch = src[i];
    if (ch === '\\' && i + 1 < src.length && src[i + 1] === '"') {
      // Escaped quote or LaTeX umlaut command \"a inside quotes
      i += 2;
      continue;
    }
    if (ch === '{') depth++;
    else if (ch === '}' && depth > 0) depth--;
    else if (ch === '"' && depth === 0) {
      return { inner: src.slice(start + 1, i), end: i + 1 };
    }
    i++;
  }
  const loc = locate(start);
  issues.push({ code: 'unclosedQuote', line: loc.line, col: loc.col });
  return { inner: src.slice(start + 1), end: src.length };
}

function readFieldValueExpr(
  src: string,
  start: number,
  strings: Record<string, string>,
  issues: ParseIssue[],
  locate: (pos: number) => { line: number; col: number },
): {
  rawValue: string;
  value: string;
  resolvedValue: string;
  delimiter: 'braces' | 'quotes' | 'bare';
  hasConcat: boolean;
  end: number;
} {
  let i = skipWs(src, start);
  const rawStart = i;
  const parts: string[] = [];
  const resolvedParts: string[] = [];
  let firstDelimiter: 'braces' | 'quotes' | 'bare' = 'bare';
  let partCount = 0;

  while (i < src.length) {
    i = skipWs(src, i);
    const ch = src[i];
    if (!ch || ch === ',' || ch === '}' || ch === ')') break;

    let partText = '';
    let resolvedText = '';
    let delim: 'braces' | 'quotes' | 'bare' = 'bare';

    if (ch === '{') {
      const r = readBracedValue(src, i, issues, locate);
      partText = r.inner;
      resolvedText = r.inner;
      delim = 'braces';
      i = r.end;
    } else if (ch === '"') {
      const r = readQuotedValue(src, i, issues, locate);
      partText = r.inner;
      resolvedText = r.inner;
      delim = 'quotes';
      i = r.end;
    } else {
      let j = i;
      while (j < src.length && !/[\s,#})]/.test(src[j])) j++;
      const token = src.slice(i, j);
      if (!token) break;
      partText = token;
      const lower = token.toLowerCase();
      if (lower in strings) resolvedText = strings[lower];
      else if (lower in MONTH_MACROS) resolvedText = MONTH_MACROS[lower];
      else resolvedText = token;
      delim = 'bare';
      i = j;
    }

    if (partCount === 0) firstDelimiter = delim;
    parts.push(partText);
    resolvedParts.push(resolvedText);
    partCount++;

    const next = skipWs(src, i);
    if (src[next] === '#') {
      i = next + 1;
      continue;
    }
    i = next;
    break;
  }

  return {
    rawValue: src.slice(rawStart, i).trim(),
    value: parts.join(''),
    resolvedValue: resolvedParts.join(''),
    delimiter: firstDelimiter,
    hasConcat: partCount > 1,
    end: i,
  };
}

export function parseBibtex(input: string): ParsedBibtex {
  const issues: ParseIssue[] = [];
  const entries: BibEntry[] = [];
  const strings: Record<string, string> = {};
  const meta: BibMetaItem[] = [];

  if (input.length > MAX_INPUT_CHARS) {
    issues.push({
      code: 'inputTooLarge',
      line: 1,
      col: 1,
      detail: `${input.length}/${MAX_INPUT_CHARS}`,
    });
    return { entries, strings, meta, issues };
  }

  const locate = makeLineLocator(input);
  let i = 0;
  let nextId = 1;

  while (i < input.length) {
    const at = input.indexOf('@', i);
    if (at === -1) break;
    const atLoc = locate(at);
    let pos = at + 1;

    // Read entry type identifier
    let typeEnd = pos;
    while (typeEnd < input.length && /[A-Za-z0-9_-]/.test(input[typeEnd])) typeEnd++;
    const entryType = input.slice(pos, typeEnd).toLowerCase();
    if (!entryType) {
      issues.push({ code: 'missingEntryType', line: atLoc.line, col: atLoc.col });
      i = at + 1;
      continue;
    }

    pos = skipWs(input, typeEnd);
    const opener = input[pos];
    if (opener !== '{' && opener !== '(') {
      i = pos + 1;
      continue;
    }
    const closer = opener === '{' ? '}' : ')';

    // Handle @comment / @preamble
    if (entryType === 'comment' || entryType === 'preamble') {
      const endRes = readEntrySpan(input, pos, opener, closer, issues, locate);
      meta.push({
        id: nextId++,
        kind: entryType,
        raw: input.slice(at, endRes.end).trim(),
        line: atLoc.line,
      });
      i = endRes.end;
      continue;
    }

    // Handle @string
    if (entryType === 'string') {
      pos = skipWs(input, pos + 1);
      let nameEnd = pos;
      while (nameEnd < input.length && /[A-Za-z0-9_.:+-]/.test(input[nameEnd])) nameEnd++;
      const macroName = input.slice(pos, nameEnd).trim();
      pos = skipWs(input, nameEnd);
      if (input[pos] !== '=') {
        const loc = locate(pos);
        issues.push({ code: 'expectedEquals', line: loc.line, col: loc.col, detail: macroName });
        const skipEnd = readEntrySpan(input, at + entryType.length + 1, opener, closer, issues, locate);
        i = skipEnd.end;
        continue;
      }
      const val = readFieldValueExpr(input, pos + 1, strings, issues, locate);
      pos = skipWs(input, val.end);
      if (input[pos] === closer) pos++;
      if (macroName) {
        strings[macroName.toLowerCase()] = val.resolvedValue;
        meta.push({
          id: nextId++,
          kind: 'string',
          raw: input.slice(at, pos).trim(),
          stringName: macroName,
          stringValue: val.resolvedValue,
          line: atLoc.line,
        });
      }
      i = pos;
      continue;
    }

    if (entries.length >= MAX_ENTRIES) {
      issues.push({
        code: 'tooManyEntries',
        line: atLoc.line,
        col: atLoc.col,
        detail: `${MAX_ENTRIES}`,
      });
      break;
    }

    // Normal BibTeX entry
    pos = skipWs(input, pos + 1);
    let keyEnd = pos;
    while (keyEnd < input.length && !/[\s,})]/.test(input[keyEnd])) keyEnd++;
    const key = input.slice(pos, keyEnd).trim();
    pos = skipWs(input, keyEnd);

    if (!key || input[pos] !== ',') {
      const loc = locate(pos);
      issues.push({ code: 'missingKey', line: loc.line, col: loc.col, detail: entryType });
      if (input[pos] === closer) {
        i = pos + 1;
        continue;
      }
    } else {
      pos++; // skip comma after citation key
    }

    const fields: BibField[] = [];
    let closed = false;
    while (pos < input.length) {
      pos = skipWs(input, pos);
      if (pos >= input.length) break;
      if (input[pos] === closer) {
        pos++;
        closed = true;
        break;
      }
      if (input[pos] === ',') {
        pos++;
        continue;
      }

      // Read field name
      let fEnd = pos;
      while (fEnd < input.length && /[A-Za-z0-9_:-]/.test(input[fEnd])) fEnd++;
      const fieldName = input.slice(pos, fEnd).trim();
      if (!fieldName) {
        pos++;
        continue;
      }
      pos = skipWs(input, fEnd);
      if (input[pos] !== '=') {
        const loc = locate(pos);
        issues.push({ code: 'expectedEquals', line: loc.line, col: loc.col, detail: fieldName });
        // Skip to next comma or closing delimiter
        while (pos < input.length && input[pos] !== ',' && input[pos] !== closer) pos++;
        if (input[pos] === ',') pos++;
        continue;
      }

      const val = readFieldValueExpr(input, pos + 1, strings, issues, locate);
      fields.push({
        name: fieldName,
        rawValue: val.rawValue,
        value: val.value,
        resolvedValue: val.resolvedValue,
        delimiter: val.delimiter,
        hasConcat: val.hasConcat,
      });
      pos = skipWs(input, val.end);
      if (input[pos] === ',') pos++;
      else if (input[pos] === closer) {
        pos++;
        closed = true;
        break;
      }
    }

    if (!closed) {
      issues.push({ code: 'unclosedBrace', line: atLoc.line, col: atLoc.col, detail: key || entryType });
    }

    entries.push({
      id: nextId++,
      kind: 'entry',
      entryType,
      key,
      fields,
      line: atLoc.line,
      col: atLoc.col,
    });
    i = pos;
  }

  return { entries, strings, meta, issues };
}

function readEntrySpan(
  src: string,
  openPos: number,
  opener: string,
  closer: string,
  issues: ParseIssue[],
  locate: (pos: number) => { line: number; col: number },
): { end: number } {
  const start = src[openPos] === opener ? openPos : src.indexOf(opener, openPos);
  if (start === -1) return { end: src.length };
  let depth = 1;
  let i = start + 1;
  while (i < src.length && depth > 0) {
    const ch = src[i];
    if (ch === '"') {
      const q = readQuotedValue(src, i, [], locate);
      i = q.end;
      continue;
    }
    if (ch === opener) depth++;
    else if (ch === closer) depth--;
    i++;
  }
  if (depth !== 0) {
    const loc = locate(start);
    issues.push({ code: 'unclosedBrace', line: loc.line, col: loc.col });
  }
  return { end: i };
}

function getField(entry: BibEntry, fieldName: string): BibField | undefined {
  const target = fieldName.toLowerCase();
  return entry.fields.find((f) => f.name.toLowerCase() === target);
}

function getFieldValue(entry: BibEntry, fieldName: string): string {
  return getField(entry, fieldName)?.resolvedValue ?? '';
}

interface ParsedAuthor {
  first: string;
  last: string;
  corporate: boolean;
}

function parseAuthors(raw: string): ParsedAuthor[] {
  if (!raw.trim()) return [];
  // Split on top-level " and " (case-insensitive) outside braces
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === '{') depth++;
    else if (ch === '}' && depth > 0) depth--;
    if (depth === 0 && raw.slice(i, i + 5).toLowerCase() === ' and ') {
      parts.push(raw.slice(start, i).trim());
      start = i + 5;
      i += 4;
    }
  }
  parts.push(raw.slice(start).trim());

  return parts
    .filter(Boolean)
    .map((authorRaw) => {
      const trimmed = authorRaw.trim();
      if (trimmed.startsWith('{') && trimmed.endsWith('}') && !trimmed.includes(',')) {
        const inner = decodeLatex(trimmed.slice(1, -1));
        return { first: '', last: inner, corporate: true };
      }
      if (trimmed.includes(',')) {
        const commaIdx = trimmed.indexOf(',');
        const last = decodeLatex(trimmed.slice(0, commaIdx));
        const first = decodeLatex(trimmed.slice(commaIdx + 1));
        return { first, last, corporate: false };
      }
      const clean = decodeLatex(trimmed);
      const tokens = clean.split(/\s+/).filter(Boolean);
      if (tokens.length === 1) return { first: '', last: tokens[0], corporate: false };
      const last = tokens.pop()!;
      return { first: tokens.join(' '), last, corporate: false };
    });
}

function slugToken(text: string): string {
  return transliterateAscii(text)
    .replace(/[^A-Za-z0-9]+/g, '')
    .trim();
}

function applyCase(token: string, keyCase: KeyCase): string {
  if (!token) return '';
  if (keyCase === 'lower') return token.toLowerCase();
  return token[0].toUpperCase() + token.slice(1).toLowerCase();
}

function firstTitleWord(title: string): string {
  const words = transliterateAscii(title)
    .replace(/[^A-Za-z0-9\s]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  const meaningful = words.find((w) => !TITLE_STOPWORDS.has(w.toLowerCase()));
  return meaningful ?? words[0] ?? 'untitled';
}

function venueSlug(entry: BibEntry): string {
  const raw =
    getFieldValue(entry, 'journal') ||
    getFieldValue(entry, 'booktitle') ||
    getFieldValue(entry, 'publisher') ||
    getFieldValue(entry, 'school') ||
    getFieldValue(entry, 'institution') ||
    entry.entryType;
  const clean = transliterateAscii(raw)
    .replace(/[^A-Za-z0-9\s]+/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 0 && !TITLE_STOPWORDS.has(w.toLowerCase()));
  if (clean.length === 0) return entry.entryType;
  if (clean.length === 1) return clean[0].slice(0, 10);
  // Acronym for multi-word venues (e.g., "Advances in Neural Information Processing Systems" -> "anips")
  if (clean.length >= 3) {
    return clean.slice(0, 6).map((w) => w[0]).join('');
  }
  return clean[0].slice(0, 8);
}

export function generateCitationKey(
  entry: BibEntry,
  template: KeyTemplate,
  keyCase: KeyCase,
): string {
  const authors = parseAuthors(getFieldValue(entry, 'author') || getFieldValue(entry, 'editor'));
  const rawLast = authors[0]?.last || 'anon';
  const lastParts = transliterateAscii(rawLast)
    .replace(/[^A-Za-z0-9\s]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  const auth = applyCase(lastParts[lastParts.length - 1] ?? 'anon', keyCase);
  const yearMatch = getFieldValue(entry, 'year').match(/\d{4}/);
  const year = yearMatch ? yearMatch[0] : 'nd';
  const shortYear = year === 'nd' ? 'nd' : year.slice(2);
  const titleWord = applyCase(slugToken(firstTitleWord(getFieldValue(entry, 'title'))), keyCase);
  const venue = applyCase(slugToken(venueSlug(entry)), keyCase);

  switch (template) {
    case 'authYear':
      return `${auth}${year}`;
    case 'authYearTitle':
      return `${auth}${year}${titleWord}`;
    case 'auth_year_venue':
      return `${auth}_${year}_${venue}`;
    case 'firstAuthShortYear':
      return `${auth}${shortYear}`;
    case 'authHyphenYearTitle':
      return `${auth}-${year}-${titleWord}`;
  }
}

function disambiguateSuffix(index: number): string {
  // 0 -> 'a', 1 -> 'b', ..., 25 -> 'z', 26 -> 'aa'
  let n = index;
  let out = '';
  do {
    out = String.fromCharCode(97 + (n % 26)) + out;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return out;
}

function assignKeys(
  entries: BibEntry[],
  template: KeyTemplate,
  keyCase: KeyCase,
): { keys: string[]; keyDiffs: KeyDiff[] } {
  const baseKeys = entries.map((e) => generateCitationKey(e, template, keyCase));
  const counts = new Map<string, number>();
  for (const k of baseKeys) {
    const lk = k.toLowerCase();
    counts.set(lk, (counts.get(lk) ?? 0) + 1);
  }

  const seen = new Map<string, number>();
  const used = new Set<string>();
  const keys: string[] = [];
  const keyDiffs: KeyDiff[] = [];

  for (let i = 0; i < entries.length; i++) {
    const base = baseKeys[i];
    const lk = base.toLowerCase();
    let candidate = base;
    if ((counts.get(lk) ?? 0) > 1) {
      let idx = seen.get(lk) ?? 0;
      candidate = `${base}${disambiguateSuffix(idx)}`;
      while (used.has(candidate.toLowerCase())) {
        idx++;
        candidate = `${base}${disambiguateSuffix(idx)}`;
      }
      seen.set(lk, idx + 1);
    }
    used.add(candidate.toLowerCase());
    keys.push(candidate);
    keyDiffs.push({
      oldKey: entries[i].key || `(entry ${i + 1})`,
      newKey: candidate,
      entryType: entries[i].entryType,
      changed: candidate !== entries[i].key,
    });
  }

  return { keys, keyDiffs };
}

function normalizeTitleForCompare(title: string): string {
  return transliterateAscii(title)
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function titleSimilarity(a: string, b: string): number {
  const na = normalizeTitleForCompare(a);
  const nb = normalizeTitleForCompare(b);
  if (!na || !nb) return 0;
  if (na === nb) return 1;
  const tokensA = new Set(na.split(' '));
  const tokensB = new Set(nb.split(' '));
  let intersect = 0;
  for (const t of tokensA) {
    if (tokensB.has(t)) intersect++;
  }
  const union = tokensA.size + tokensB.size - intersect;
  return union === 0 ? 0 : intersect / union;
}

export function lintBibtex(
  parsed: ParsedBibtex,
  options: Partial<FormatOptions> = {},
): LintIssue[] {
  const issues: LintIssue[] = [];
  let seq = 1;
  const push = (issue: Omit<LintIssue, 'id'>) => {
    issues.push({ id: `lint-${seq++}`, ...issue });
  };

  const seenKeys = new Map<string, string>();
  const seenDois = new Map<string, string>();
  const titles: Array<{ key: string; norm: string; raw: string }> = [];

  for (const entry of parsed.entries) {
    const entryKey = entry.key || `(line ${entry.line})`;

    // Duplicate keys
    if (entry.key) {
      const lk = entry.key.toLowerCase();
      const firstKey = seenKeys.get(lk);
      if (firstKey !== undefined) {
        push({
          code: 'duplicateKey',
          severity: 'error',
          entryKey,
          otherKey: firstKey,
        });
      } else {
        seenKeys.set(lk, entry.key);
      }
    }

    // Required fields check
    const reqs = REQUIRED_FIELDS[entry.entryType] ?? ['title', 'year'];
    for (const req of reqs) {
      if (Array.isArray(req)) {
        const present = req.some((f) => getFieldValue(entry, f).trim().length > 0);
        if (!present) {
          push({
            code: 'missingField',
            severity: 'warning',
            entryKey,
            field: req.join(' / '),
          });
        }
      } else if (getFieldValue(entry, req).trim().length === 0) {
        push({
          code: 'missingField',
          severity: 'warning',
          entryKey,
          field: req,
        });
      }
    }

    // Year check
    const yearVal = getFieldValue(entry, 'year').trim();
    if (yearVal) {
      if (!/^\d{4}$/.test(yearVal)) {
        push({
          code: 'invalidYear',
          severity: 'warning',
          entryKey,
          field: 'year',
          detail: yearVal,
        });
      } else {
        const yr = Number(yearVal);
        if (yr < 1400 || yr > 2100) {
          push({
            code: 'invalidYear',
            severity: 'warning',
            entryKey,
            field: 'year',
            detail: yearVal,
          });
        }
      }
    }

    // DOI check & duplicate DOI
    const doiVal = getFieldValue(entry, 'doi').trim();
    if (doiVal) {
      const doiInfo = normalizeDoi(doiVal);
      if (!doiInfo.valid) {
        push({
          code: 'malformedDoi',
          severity: 'warning',
          entryKey,
          field: 'doi',
          detail: doiVal,
        });
      } else {
        if (doiInfo.wasUrl && (options.normalizeDoi ?? true)) {
          push({
            code: 'normalizedDoi',
            severity: 'info',
            entryKey,
            field: 'doi',
            detail: doiInfo.bare,
          });
        }
        const ld = doiInfo.bare.toLowerCase();
        const prev = seenDois.get(ld);
        if (prev !== undefined) {
          push({
            code: 'duplicateDoi',
            severity: 'error',
            entryKey,
            otherKey: prev,
            field: 'doi',
            detail: doiInfo.bare,
          });
        } else {
          seenDois.set(ld, entryKey);
        }
      }
    }

    // Single-dash pages notice
    const pagesVal = getFieldValue(entry, 'pages').trim();
    if (pagesVal) {
      const pInfo = normalizePages(pagesVal);
      if (pInfo.changed && (options.normalizePages ?? true)) {
        push({
          code: 'normalizedPages',
          severity: 'info',
          entryKey,
          field: 'pages',
          detail: `${pagesVal} -> ${pInfo.value}`,
        });
      }
    }

    // Fuzzy duplicate title
    const titleVal = getFieldValue(entry, 'title').trim();
    if (titleVal) {
      const norm = normalizeTitleForCompare(titleVal);
      if (norm.length >= 10) {
        for (const prev of titles) {
          const sim = titleSimilarity(norm, prev.norm);
          if (sim >= 0.85) {
            push({
              code: 'fuzzyDuplicateTitle',
              severity: 'warning',
              entryKey,
              otherKey: prev.key,
              field: 'title',
              detail: `${Math.round(sim * 100)}%`,
            });
            break;
          }
        }
        titles.push({ key: entryKey, norm, raw: titleVal });
      }
    }
  }

  return issues;
}

function getInitials(first: string, withSpace: boolean): string {
  const tokens = first.split(/[\s-]+/).filter(Boolean);
  if (tokens.length === 0) return '';
  return tokens.map((t) => `${t[0].toUpperCase()}.`).join(withSpace ? ' ' : '');
}

function formatAuthorsApa(authors: ParsedAuthor[]): string {
  if (authors.length === 0) return '';
  const fmtOne = (a: ParsedAuthor) => {
    if (a.corporate || !a.first) return a.last;
    return `${a.last}, ${getInitials(a.first, true)}`;
  };
  if (authors.length === 1) return fmtOne(authors[0]);
  if (authors.length === 2) return `${fmtOne(authors[0])}, & ${fmtOne(authors[1])}`;
  const head = authors.slice(0, -1).map(fmtOne).join(', ');
  return `${head}, & ${fmtOne(authors[authors.length - 1])}`;
}

function formatAuthorsIeee(authors: ParsedAuthor[]): string {
  if (authors.length === 0) return '';
  const fmtOne = (a: ParsedAuthor) => {
    if (a.corporate || !a.first) return a.last;
    return `${getInitials(a.first, true)} ${a.last}`;
  };
  if (authors.length === 1) return fmtOne(authors[0]);
  if (authors.length === 2) return `${fmtOne(authors[0])} and ${fmtOne(authors[1])}`;
  return `${authors.slice(0, -1).map(fmtOne).join(', ')}, and ${fmtOne(authors[authors.length - 1])}`;
}

function formatAuthorsMla(authors: ParsedAuthor[]): string {
  if (authors.length === 0) return '';
  const first = authors[0];
  const firstFmt = first.corporate || !first.first ? first.last : `${first.last}, ${first.first}`;
  if (authors.length === 1) return firstFmt;
  if (authors.length === 2) {
    const second = authors[1];
    const secondFmt =
      second.corporate || !second.first ? second.last : `${second.first} ${second.last}`;
    return `${firstFmt}, and ${secondFmt}`;
  }
  return `${firstFmt}, et al.`;
}

function formatPagesDisplay(raw: string): string {
  const clean = decodeLatex(raw).trim();
  const match = clean.match(/^([A-Za-z]?\d+)\s*(?:-|–|—|--)\s*([A-Za-z]?\d+)$/);
  if (match) return `${match[1]}–${match[2]}`;
  return clean.replace(/--/g, '–');
}

function ensurePeriod(s: string): string {
  const t = s.trim();
  if (!t) return '';
  return /[.?!]$/.test(t) ? t : `${t}.`;
}

export function formatCitationsList(
  entries: BibEntry[],
  style: CitationStyle,
): FormattedCitation[] {
  return entries.map((entry, idx) => {
    const authors = parseAuthors(getFieldValue(entry, 'author') || getFieldValue(entry, 'editor'));
    const title = decodeLatex(getFieldValue(entry, 'title'));
    const year = decodeLatex(getFieldValue(entry, 'year')) || 'n.d.';
    const journal = decodeLatex(getFieldValue(entry, 'journal'));
    const booktitle = decodeLatex(getFieldValue(entry, 'booktitle'));
    const publisher = decodeLatex(getFieldValue(entry, 'publisher'));
    const school = decodeLatex(getFieldValue(entry, 'school'));
    const institution = decodeLatex(getFieldValue(entry, 'institution'));
    const volume = decodeLatex(getFieldValue(entry, 'volume'));
    const number = decodeLatex(getFieldValue(entry, 'number'));
    const pages = formatPagesDisplay(getFieldValue(entry, 'pages'));
    const doiRaw = getFieldValue(entry, 'doi');
    const doiInfo = normalizeDoi(doiRaw);
    const doiUrl = doiInfo.bare && doiInfo.valid ? `https://doi.org/${doiInfo.bare}` : '';
    const url = decodeLatex(getFieldValue(entry, 'url'));

    if (style === 'apa7') {
      const parts: string[] = [];
      const authStr = formatAuthorsApa(authors);
      if (authStr) {
        parts.push(`${authStr} (${year}).`);
      } else if (title) {
        parts.push(`${ensurePeriod(title)} (${year}).`);
      }
      if (authStr && title) {
        parts.push(ensurePeriod(title));
      }
      if (entry.entryType === 'article' && journal) {
        let venue = journal;
        if (volume) venue += `, ${volume}`;
        if (number) venue += `(${number})`;
        if (pages) venue += `, ${pages}`;
        parts.push(ensurePeriod(venue));
      } else if (booktitle) {
        let venue = `In ${booktitle}`;
        if (pages) venue += ` (pp. ${pages})`;
        parts.push(ensurePeriod(venue));
      } else if (entry.entryType === 'phdthesis' || entry.entryType === 'mastersthesis') {
        const label =
          entry.entryType === 'phdthesis' ? 'Doctoral dissertation' : "Master's thesis";
        parts.push(ensurePeriod(school ? `[${label}, ${school}]` : `[${label}]`));
      } else if (institution) {
        parts.push(ensurePeriod(institution));
      } else if (publisher) {
        parts.push(ensurePeriod(publisher));
      }
      if (doiUrl) parts.push(doiUrl);
      else if (url) parts.push(url);
      return { key: entry.key, text: parts.join(' ').trim() };
    }

    if (style === 'ieee') {
      const authStr = formatAuthorsIeee(authors);
      const tailChunks: string[] = [];
      if (entry.entryType === 'article' && journal) tailChunks.push(journal);
      else if (booktitle) tailChunks.push(`in ${booktitle}`);
      else if (entry.entryType === 'phdthesis') tailChunks.push(`Ph.D. dissertation${school ? `, ${school}` : ''}`);
      else if (entry.entryType === 'mastersthesis') tailChunks.push(`M.S. thesis${school ? `, ${school}` : ''}`);
      else if (institution) tailChunks.push(institution);
      else if (publisher) tailChunks.push(publisher);
      if (volume) tailChunks.push(`vol. ${volume}`);
      if (number) tailChunks.push(`no. ${number}`);
      if (pages) tailChunks.push(`pp. ${pages}`);
      if (year && year !== 'n.d.') tailChunks.push(year);
      const tail = tailChunks.join(', ');
      const titleChunk = title ? (tail ? `"${title},"` : `"${title}."`) : '';
      const prefix = authStr && titleChunk ? `${authStr}, ${titleChunk}` : authStr || titleChunk;
      let line = `[${idx + 1}] ${prefix}${tail ? ` ${tail}.` : ''}`;
      if (doiInfo.bare && doiInfo.valid) line += ` doi: ${doiInfo.bare}.`;
      else if (url) line += ` [Online]. Available: ${url}`;
      return { key: entry.key, text: line };
    }

    // mla9
    const mlaParts: string[] = [];
    const authStr = formatAuthorsMla(authors);
    if (authStr) mlaParts.push(ensurePeriod(authStr));
    if (title) {
      mlaParts.push(
        entry.entryType === 'book' ? ensurePeriod(title) : `"${ensurePeriod(title)}"`,
      );
    }
    const container = journal || booktitle;
    if (container) {
      const cBits = [container];
      if (volume) cBits.push(`vol. ${volume}`);
      if (number) cBits.push(`no. ${number}`);
      if (year !== 'n.d.') cBits.push(year);
      if (pages) cBits.push(`pp. ${pages}`);
      mlaParts.push(ensurePeriod(cBits.join(', ')));
    } else if (publisher) {
      mlaParts.push(ensurePeriod(`${publisher}${year !== 'n.d.' ? `, ${year}` : ''}`));
    } else if (school) {
      mlaParts.push(ensurePeriod(`${school}${year !== 'n.d.' ? `, ${year}` : ''}`));
    } else if (year !== 'n.d.') {
      mlaParts.push(ensurePeriod(year));
    }
    if (doiUrl) mlaParts.push(ensurePeriod(doiUrl));
    else if (url) mlaParts.push(ensurePeriod(url));
    return { key: entry.key, text: mlaParts.join(' ').trim() };
  });
}

function sortEntries(entries: BibEntry[], sortBy: SortBy): BibEntry[] {
  if (sortBy === 'none') return [...entries];
  const copy = [...entries];
  const getYear = (e: BibEntry) => {
    const m = getFieldValue(e, 'year').match(/\d{4}/);
    return m ? Number(m[0]) : 0;
  };
  const getAuthorSort = (e: BibEntry) => {
    const authors = parseAuthors(getFieldValue(e, 'author') || getFieldValue(e, 'editor'));
    return transliterateAscii(authors[0]?.last ?? '').toLowerCase();
  };
  switch (sortBy) {
    case 'key':
      return copy.sort((a, b) => a.key.localeCompare(b.key));
    case 'yearDesc':
      return copy.sort((a, b) => getYear(b) - getYear(a) || a.key.localeCompare(b.key));
    case 'yearAsc':
      return copy.sort((a, b) => getYear(a) - getYear(b) || a.key.localeCompare(b.key));
    case 'author':
      return copy.sort(
        (a, b) =>
          getAuthorSort(a).localeCompare(getAuthorSort(b)) ||
          getYear(b) - getYear(a) ||
          a.key.localeCompare(b.key),
      );
    case 'type':
      return copy.sort(
        (a, b) => a.entryType.localeCompare(b.entryType) || a.key.localeCompare(b.key),
      );
  }
}

function sortFields(fields: BibField[], canonicalOrder: boolean): BibField[] {
  if (!canonicalOrder) return [...fields];
  return [...fields].sort((a, b) => {
    const ai = CANONICAL_ORDER.indexOf(a.name.toLowerCase());
    const bi = CANONICAL_ORDER.indexOf(b.name.toLowerCase());
    if (ai !== -1 && bi !== -1) return ai - bi;
    if (ai !== -1) return -1;
    if (bi !== -1) return 1;
    return a.name.toLowerCase().localeCompare(b.name.toLowerCase());
  });
}

function formatFieldValue(field: BibField, delimiter: DelimiterStyle): string {
  // Keep bare @string references / month macros / 4-digit years bare if concatenation or month macro
  if (field.hasConcat) return field.rawValue;
  if (field.delimiter === 'bare') {
    const lower = field.value.toLowerCase();
    if (lower in MONTH_MACROS || /^\d+$/.test(field.value)) {
      return field.value;
    }
    // Otherwise bare identifier (likely @string macro)
    if (/^[A-Za-z_][A-Za-z0-9_.:+-]*$/.test(field.value)) {
      return field.value;
    }
  }
  if (delimiter === 'quotes') {
    return `"${field.value}"`;
  }
  return `{${field.value}}`;
}

export function processBibtex(
  input: string,
  options: FormatOptions,
  citationStyle: CitationStyle = 'apa7',
): ProcessedResult {
  const parsed = parseBibtex(input);
  const issues = lintBibtex(parsed, options);

  // Track duplicate entries (by duplicate DOI or fuzzy duplicate title)
  const duplicateEntryKeys = new Set<string>();
  const duplicateIndices = new Set<number>();
  const seenDois = new Set<string>();
  const keptTitles: string[] = [];

  for (let idx = 0; idx < parsed.entries.length; idx++) {
    const entry = parsed.entries[idx];
    const doiInfo = normalizeDoi(getFieldValue(entry, 'doi'));
    const titleNorm = normalizeTitleForCompare(getFieldValue(entry, 'title'));
    let isDup = false;

    if (doiInfo.bare && doiInfo.valid) {
      const ld = doiInfo.bare.toLowerCase();
      if (seenDois.has(ld)) isDup = true;
      else seenDois.add(ld);
    }
    if (!isDup && titleNorm.length >= 10) {
      if (keptTitles.some((t) => titleSimilarity(t, titleNorm) >= 0.85)) {
        isDup = true;
      } else {
        keptTitles.push(titleNorm);
      }
    }

    if (isDup) {
      duplicateEntryKeys.add(entry.key || `(line ${entry.line})`);
      duplicateIndices.add(idx);
    }
  }

  let strippedFieldsCount = 0;
  let doiNormalizedCount = 0;
  let pagesNormalizedCount = 0;
  let titlesProtectedCount = 0;

  // Prepare cleaned copies of entries
  const workingEntries: BibEntry[] = [];
  for (let idx = 0; idx < parsed.entries.length; idx++) {
    if (options.deduplicate && duplicateIndices.has(idx)) continue;
    const orig = parsed.entries[idx];
    const cleanedFields: BibField[] = [];

    for (const f of orig.fields) {
      if (options.stripUnused && isUnusedField(f.name)) {
        strippedFieldsCount++;
        continue;
      }
      const lower = f.name.toLowerCase();
      let newVal = f.value;
      let newResolved = f.resolvedValue;
      let newRaw = f.rawValue;
      let newDelim = f.delimiter;

      if (lower === 'doi' && options.normalizeDoi) {
        const d = normalizeDoi(f.resolvedValue);
        if (d.valid && d.wasUrl) {
          doiNormalizedCount++;
          newVal = d.bare;
          newResolved = d.bare;
          newRaw = d.bare;
          if (newDelim === 'bare') newDelim = options.delimiter;
        }
      }

      if (lower === 'pages' && options.normalizePages) {
        const p = normalizePages(f.resolvedValue);
        if (p.changed) {
          pagesNormalizedCount++;
          newVal = p.value;
          newResolved = p.value;
          newRaw = p.value;
        }
      }

      if (lower === 'title' && options.protectTitleCase && !f.hasConcat) {
        const pt = protectTitleCase(f.value, options.protectProperNouns);
        if (pt.count > 0) {
          titlesProtectedCount += pt.count;
          newVal = pt.value;
          newResolved = pt.value;
        }
      }

      cleanedFields.push({
        name: options.fieldCase === 'lower' ? lower : f.name,
        rawValue: newRaw,
        value: newVal,
        resolvedValue: newResolved,
        delimiter: newDelim,
        hasConcat: f.hasConcat,
      });
    }

    workingEntries.push({
      ...orig,
      fields: sortFields(cleanedFields, options.canonicalOrder),
    });
  }

  // Generate / disambiguate keys
  let keyDiffs: KeyDiff[];
  let keyedEntries: BibEntry[];

  if (options.regenerateKeys) {
    const res = assignKeys(workingEntries, options.keyTemplate, options.keyCase);
    keyDiffs = res.keyDiffs;
    keyedEntries = workingEntries.map((e, i) => ({ ...e, key: res.keys[i] }));
  } else {
    keyDiffs = workingEntries.map((e) => ({
      oldKey: e.key,
      newKey: e.key,
      entryType: e.entryType,
      changed: false,
    }));
    keyedEntries = workingEntries;
  }

  const renamedCount = keyDiffs.filter((k) => k.changed).length;
  const entriesOut = sortEntries(keyedEntries, options.sortBy);

  // Format BibTeX string
  const indentStr =
    options.indent === 'tab' ? '\t' : options.indent === '4' ? '    ' : '  ';
  const blocks: string[] = [];

  if (options.preserveStrings) {
    for (const m of parsed.meta) {
      blocks.push(m.raw);
    }
  }

  for (const entry of entriesOut) {
    const maxNameLen = options.alignEquals
      ? entry.fields.reduce((acc, f) => Math.max(acc, f.name.length), 0)
      : 0;
    const fieldLines = entry.fields.map((f, idx) => {
      const paddedName = options.alignEquals ? f.name.padEnd(maxNameLen, ' ') : f.name;
      const valStr = formatFieldValue(f, options.delimiter);
      const isLast = idx === entry.fields.length - 1;
      const comma = isLast && !options.trailingComma ? '' : ',';
      return `${indentStr}${paddedName} = ${valStr}${comma}`;
    });
    const body = fieldLines.length > 0 ? `\n${fieldLines.join('\n')}\n` : '\n';
    blocks.push(`@${entry.entryType}{${entry.key},${body}}`);
  }

  // Breakdown counts (from parsed input entries so chart reflects entire library)
  const typeMap = new Map<string, number>();
  for (const entry of parsed.entries) {
    typeMap.set(entry.entryType, (typeMap.get(entry.entryType) ?? 0) + 1);
  }
  const typeCounts: TypeCount[] = Array.from(typeMap.entries())
    .map(([type, count]) => ({ type, count }))
    .sort((a, b) => b.count - a.count || a.type.localeCompare(b.type));

  const warnedKeys = new Set<string>();
  for (const iss of issues) {
    if (iss.severity === 'error' || iss.severity === 'warning') {
      warnedKeys.add(iss.entryKey);
    }
  }
  const warningEntryCount = parsed.entries.filter((e) =>
    warnedKeys.has(e.key || `(line ${e.line})`),
  ).length;
  const cleanCount = Math.max(0, parsed.entries.length - warningEntryCount);

  const citations = formatCitationsList(entriesOut, citationStyle);

  return {
    parsed,
    formatted: blocks.join('\n\n'),
    entriesOut,
    keyDiffs,
    renamedCount,
    duplicatesCount: duplicateIndices.size,
    strippedFieldsCount,
    doiNormalizedCount,
    pagesNormalizedCount,
    titlesProtectedCount,
    issues,
    typeCounts,
    cleanCount,
    warningEntryCount,
    citations,
  };
}
