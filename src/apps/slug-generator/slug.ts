export const MAX_INPUT_BYTES = 500_000;

export type SlugSeparator = '-' | '_' | '.';
export type OutputMode = 'plain' | 'csv' | 'markdown';
export type SlugErrorCode = 'INPUT_TOO_LARGE';

export type SlugOptions = {
  separator: SlugSeparator;
  lowercase: boolean;
  removeStopWords: boolean;
  expandAmpersand: boolean;
  stripNumbers: boolean;
  maxLength: number;
  smartTrim: boolean;
  deduplicate: boolean;
  prefix: string;
  suffix: string;
};

export const DEFAULT_SLUG_OPTIONS: SlugOptions = {
  separator: '-',
  lowercase: true,
  removeStopWords: false,
  expandAmpersand: true,
  stripNumbers: false,
  maxLength: 0,
  smartTrim: true,
  deduplicate: true,
  prefix: '',
  suffix: '',
};

export const DEFAULT_SAMPLE_LINES = [
  'Hướng dẫn tối ưu SEO 2026',
  'Größe & Qualität',
  'Tips & Tricks for Fast Web Apps',
  'Tips & Tricks for Fast Web Apps',
];

export const DEFAULT_SAMPLE = DEFAULT_SAMPLE_LINES.join('\n');

export type SlugEntry = {
  original: string;
  slug: string;
  fullSlug: string;
  length: number;
  isDuplicate: boolean;
};

export type SlugStats = {
  total: number;
  duplicates: number;
  avgLength: number;
  maxSlugLength: number;
};

export type SlugGenerateResult =
  | {
      ok: true;
      entries: SlugEntry[];
      outputs: Record<OutputMode, string>;
      stats: SlugStats;
    }
  | {
      ok: false;
      error: SlugErrorCode;
    };

const TRANSLITERATE_MAP: Record<string, string> = {
  // Vietnamese
  đ: 'd',
  Đ: 'D',
  // German
  ß: 'ss',
  ẞ: 'SS',
  // Polish
  ł: 'l',
  Ł: 'L',
  // Nordic & Icelandic
  ø: 'o',
  Ø: 'O',
  æ: 'ae',
  Æ: 'AE',
  å: 'a',
  Å: 'A',
  ð: 'd',
  Ð: 'D',
  þ: 'th',
  Þ: 'TH',
  // French & Latin ligatures
  œ: 'oe',
  Œ: 'OE',
  ĳ: 'ij',
  Ĳ: 'IJ',
  ﬀ: 'ff',
  ﬁ: 'fi',
  ﬂ: 'fl',
  ﬃ: 'ffi',
  ﬄ: 'ffl',
  // Additional Latin letters with strokes/bars
  ı: 'i',
  ħ: 'h',
  Ħ: 'H',
  ŧ: 't',
  Ŧ: 'T',
  ŋ: 'n',
  Ŋ: 'N',
  ĸ: 'k',
};

const TRANSLITERATE_PATTERN = new RegExp(
  `[${Object.keys(TRANSLITERATE_MAP).join('')}]`,
  'gu',
);

export const ENGLISH_STOP_WORDS: ReadonlySet<string> = new Set([
  'a',
  'an',
  'the',
  'and',
  'or',
  'but',
  'if',
  'then',
  'else',
  'in',
  'on',
  'at',
  'to',
  'for',
  'of',
  'with',
  'by',
  'from',
  'as',
  'into',
  'about',
  'like',
  'through',
  'after',
  'over',
  'between',
  'out',
  'against',
  'during',
  'without',
  'before',
  'under',
  'around',
  'among',
  'is',
  'are',
  'was',
  'were',
  'be',
  'been',
  'being',
  'have',
  'has',
  'had',
  'do',
  'does',
  'did',
  'this',
  'that',
  'these',
  'those',
  'it',
  'its',
  'your',
  'our',
  'my',
  'his',
  'her',
  'their',
  'we',
  'you',
  'they',
  'he',
  'she',
]);

const textEncoder = new TextEncoder();

export function getUtf8ByteLength(text: string): number {
  return textEncoder.encode(text).byteLength;
}

export function transliterateText(text: string): string {
  return text
    .replace(TRANSLITERATE_PATTERN, (char) => TRANSLITERATE_MAP[char] ?? char)
    .normalize('NFD')
    // Japanese voiced and semi-voiced marks (U+3099, U+309A) belong to their kana, so they stay.
    .replace(/(?![\u3099\u309a])\p{M}/gu, '')
    .normalize('NFC');
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function trimTrailingSeparators(value: string, separator: string): string {
  if (!value) return value;
  const escaped = escapeRegExp(separator);
  return value.replace(new RegExp(`${escaped}+$`, 'u'), '');
}

/**
 * Counts user-visible characters as code points, so an astral letter (for example a CJK
 * extension B ideograph, which is two UTF-16 units) counts once, as it does in the output.
 */
export function codePointLength(value: string): number {
  return Array.from(value).length;
}

export function truncateSlug(
  slug: string,
  maxLength: number,
  separator: SlugSeparator,
  smartTrim: boolean,
): string {
  if (!Number.isFinite(maxLength) || maxLength <= 0) return slug;
  const limit = Math.floor(maxLength);
  // Work on code points: slicing UTF-16 units can split a surrogate pair and leave an invalid
  // half character in the slug, which downloads as a replacement character.
  const chars = Array.from(slug);
  if (chars.length <= limit) return slug;
  const head = chars.slice(0, limit).join('');

  if (smartTrim) {
    if (chars[limit] === separator) {
      return trimTrailingSeparators(head, separator);
    }
    // The separator is ASCII, so its UTF-16 index is also a safe cut point.
    const lastSep = head.lastIndexOf(separator);
    if (lastSep > 0) {
      return trimTrailingSeparators(head.slice(0, lastSep), separator);
    }
    return trimTrailingSeparators(head, separator);
  }

  return trimTrailingSeparators(head, separator);
}

export function slugifyLine(raw: string, options: Partial<SlugOptions> = {}): string {
  const opts: SlugOptions = { ...DEFAULT_SLUG_OPTIONS, ...options };
  let value = transliterateText(raw);

  if (opts.expandAmpersand) {
    value = value.replace(/&/g, ' and ');
  }

  if (opts.stripNumbers) {
    value = value.replace(/\p{N}+/gu, ' ');
  }

  if (opts.lowercase) {
    value = value.toLowerCase();
  }

  const tokens = value
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .split(/\s+/u)
    .filter(Boolean);

  const filtered = opts.removeStopWords
    ? tokens.filter((token) => !ENGLISH_STOP_WORDS.has(token.toLowerCase()))
    : tokens;

  const joined = filtered.join(opts.separator);
  return truncateSlug(joined, opts.maxLength, opts.separator, opts.smartTrim);
}

export function escapeCsvField(field: string): string {
  if (/[",\r\n]/u.test(field)) {
    return `"${field.replace(/"/g, '""')}"`;
  }
  return field;
}

// Escapes the characters that would change how a Markdown link label renders: brackets, emphasis
// and code markers, backslashes, angle brackets (raw HTML) and ampersands (entity references).
function escapeMarkdownLabel(label: string): string {
  return label.replace(/[\\`*_[\]<>&]/g, '\\$&');
}

// A link destination cannot contain spaces, control characters, angle brackets, backslashes or
// unbalanced parentheses. Percent-encode only those characters so the rest of the path stays readable.
// encodeURIComponent leaves parentheses unencoded, so they are mapped explicitly.
const DESTINATION_ESCAPES: Partial<Record<string, string>> = { '(': '%28', ')': '%29' };

function markdownDestination(url: string): string {
  return url.replace(
    /[\s()<>\\\u0000-\u001f\u007f]/g,
    (char) => DESTINATION_ESCAPES[char] ?? encodeURIComponent(char),
  );
}

function applyDeduplication(
  baseSlug: string,
  seen: Set<string>,
  opts: SlugOptions,
): { slug: string; isDuplicate: boolean } {
  if (!baseSlug) {
    return { slug: '', isDuplicate: false };
  }

  const normalized = baseSlug.toLowerCase();
  if (!seen.has(normalized)) {
    seen.add(normalized);
    return { slug: baseSlug, isDuplicate: false };
  }

  let counter = 2;
  const maxLimit =
    Number.isFinite(opts.maxLength) && opts.maxLength > 0 ? Math.floor(opts.maxLength) : 0;

  while (true) {
    const suffixToken = `${opts.separator}${counter}`;
    let candidateBase = baseSlug;
    if (maxLimit > 0 && codePointLength(baseSlug) + suffixToken.length > maxLimit) {
      const available = maxLimit - suffixToken.length;
      if (available > 0) {
        candidateBase = truncateSlug(baseSlug, available, opts.separator, opts.smartTrim);
      } else {
        candidateBase = '';
      }
    }

    const candidate = candidateBase ? `${candidateBase}${suffixToken}` : String(counter);
    const candidateKey = candidate.toLowerCase();
    if (!seen.has(candidateKey)) {
      seen.add(candidateKey);
      return { slug: candidate, isDuplicate: true };
    }
    counter += 1;
  }
}

export function generateSlugs(
  input: string,
  options: Partial<SlugOptions> = {},
): SlugGenerateResult {
  if (input.length > MAX_INPUT_BYTES || getUtf8ByteLength(input) > MAX_INPUT_BYTES) {
    return { ok: false, error: 'INPUT_TOO_LARGE' };
  }

  const opts: SlugOptions = { ...DEFAULT_SLUG_OPTIONS, ...options };
  const lines = input
    .split(/\r?\n/u)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (lines.length === 0) {
    return {
      ok: true,
      entries: [],
      outputs: { plain: '', csv: '', markdown: '' },
      stats: { total: 0, duplicates: 0, avgLength: 0, maxSlugLength: 0 },
    };
  }

  const seen = new Set<string>();
  const entries: SlugEntry[] = [];
  let duplicates = 0;
  let totalLength = 0;
  let maxSlugLength = 0;

  for (const original of lines) {
    const baseSlug = slugifyLine(original, opts);
    let slug = baseSlug;
    let isDuplicate = false;

    if (opts.deduplicate) {
      const deduped = applyDeduplication(baseSlug, seen, opts);
      slug = deduped.slug;
      isDuplicate = deduped.isDuplicate;
    } else if (baseSlug) {
      const normalized = baseSlug.toLowerCase();
      if (seen.has(normalized)) {
        isDuplicate = true;
      } else {
        seen.add(normalized);
      }
    }

    if (isDuplicate) duplicates += 1;

    const fullSlug = slug ? `${opts.prefix}${slug}${opts.suffix}` : '';
    const length = codePointLength(fullSlug);
    totalLength += length;
    if (length > maxSlugLength) maxSlugLength = length;

    entries.push({ original, slug, fullSlug, length, isDuplicate });
  }

  const plain = entries.map((entry) => entry.fullSlug).join('\n');
  const markdown = entries
    .map((entry) => `- [${escapeMarkdownLabel(entry.original)}](${markdownDestination(entry.fullSlug)})`)
    .join('\n');
  const csvRows = [
    'original,slug,length',
    ...entries.map(
      (entry) =>
        `${escapeCsvField(entry.original)},${escapeCsvField(entry.fullSlug)},${entry.length}`,
    ),
  ];
  const csv = csvRows.join('\n');

  return {
    ok: true,
    entries,
    outputs: { plain, csv, markdown },
    stats: {
      total: entries.length,
      duplicates,
      avgLength: Math.round((totalLength / entries.length) * 10) / 10,
      maxSlugLength,
    },
  };
}
