export const MAX_OUTPUT_CAP = 25_000;
export const MAX_COLUMN_TERMS = 500;
export const MAX_INPUT_CHARS = 50_000;
export const DEFAULT_PAGE_SIZE = 50;
export const MIN_WORD_LIMIT = 1;
export const MAX_WORD_LIMIT = 12;

export type ColumnKey = 'a' | 'b' | 'c' | 'd';

export type ColumnInput = {
  key: ColumnKey;
  rawText: string;
  optional: boolean;
};

export type MatchType = 'broad' | 'phrase' | 'exact' | 'bmm' | 'all';
export type OutputMatchType = 'Broad' | 'Phrase' | 'Exact' | 'BMM';
export type CaseMode = 'keep' | 'lower' | 'title';
export type SeparatorId = 'space' | 'hyphen' | 'underscore' | 'slash';
export type SortMode = 'natural' | 'az' | 'words_asc' | 'words_desc' | 'len_asc' | 'len_desc';
export type PresetId = 'saas' | 'local' | 'ecommerce' | 'content';

export type CombinerOptions = {
  matchType: MatchType;
  separator: SeparatorId;
  prefix: string;
  suffix: string;
  caseMode: CaseMode;
  dedupeExact: boolean;
  dedupeWordOrder: boolean;
  stripExtraSpaces: boolean;
  slugify: boolean;
  includeTerms: string;
  excludeTerms: string;
  sortMode: SortMode;
  minWords: number;
  maxWords: number;
  campaignName: string;
  adGroupName: string;
};

export type ColumnStats = {
  key: ColumnKey;
  rawCount: number;
  uniqueCount: number;
  effectiveFactor: number;
  optional: boolean;
  active: boolean;
};

export type GeneratedKeyword = {
  index: number;
  keyword: string;
  baseText: string;
  matchType: OutputMatchType;
  wordCount: number;
  charCount: number;
};

export type CombinerErrorCode =
  | 'INPUT_TOO_LONG'
  | 'TOO_MANY_TERMS'
  | 'INVALID_WORD_RANGE';

export type CombinerStats = {
  columns: ColumnStats[];
  theoreticalBaseCombinations: number;
  matchMultiplier: number;
  theoreticalTotal: number;
  rawGeneratedBase: number;
  filteredByInclude: number;
  filteredByExclude: number;
  filteredByWordCount: number;
  removedDuplicatesExact: number;
  removedDuplicatesWordOrder: number;
  retainedBase: number;
  finalCount: number;
  capped: boolean;
  retentionRatio: number;
  avgWords: number;
  avgChars: number;
};

export type CombinerResult =
  | {
      ok: true;
      rows: GeneratedKeyword[];
      stats: CombinerStats;
    }
  | {
      ok: false;
      error: CombinerErrorCode;
    };

export type KeywordPreset = {
  id: PresetId;
  columns: Record<ColumnKey, { rawText: string; optional: boolean }>;
  campaignName: string;
  adGroupName: string;
};

export const SEPARATOR_CHARS: Record<SeparatorId, string> = {
  space: ' ',
  hyphen: '-',
  underscore: '_',
  slash: '/',
};

export const DEFAULT_OPTIONS: CombinerOptions = {
  matchType: 'broad',
  separator: 'space',
  prefix: '',
  suffix: '',
  caseMode: 'lower',
  dedupeExact: true,
  dedupeWordOrder: false,
  stripExtraSpaces: true,
  slugify: false,
  includeTerms: '',
  excludeTerms: '',
  sortMode: 'natural',
  minWords: 1,
  maxWords: 12,
  campaignName: 'Search - Core',
  adGroupName: 'Long-Tail Keywords',
};

export const KEYWORD_PRESETS: readonly KeywordPreset[] = [
  {
    id: 'saas',
    campaignName: 'SaaS SEO - Tools',
    adGroupName: 'Web App Long-Tail',
    columns: {
      a: {
        rawText: 'free\nbest\nonline\noffline',
        optional: true,
      },
      b: {
        rawText: 'pdf converter\nimage resizer\ncolor picker',
        optional: false,
      },
      c: {
        rawText: 'for students\nfor designers\nwithout watermark',
        optional: true,
      },
      d: {
        rawText: '2026\nno signup',
        optional: true,
      },
    },
  },
  {
    id: 'local',
    campaignName: 'Local Services - Search',
    adGroupName: 'High Intent Geo',
    columns: {
      a: {
        rawText: 'emergency\naffordable\n24 hour\nlicensed',
        optional: true,
      },
      b: {
        rawText: 'plumber\nelectrician\nlocksmith',
        optional: false,
      },
      c: {
        rawText: 'repair\ninstallation\ninspection',
        optional: true,
      },
      d: {
        rawText: 'near me\naustin\ndowntown',
        optional: true,
      },
    },
  },
  {
    id: 'ecommerce',
    campaignName: 'Shopping - Footwear',
    adGroupName: 'Product Attributes',
    columns: {
      a: {
        rawText: 'mens\nwomens\nwaterproof\nlightweight',
        optional: true,
      },
      b: {
        rawText: 'running shoes\ntrail sneakers\nhiking boots',
        optional: false,
      },
      c: {
        rawText: 'wide fit\nblack\non sale',
        optional: true,
      },
      d: {
        rawText: 'free shipping\n2026',
        optional: true,
      },
    },
  },
  {
    id: 'content',
    campaignName: 'Editorial - SEO Matrix',
    adGroupName: 'Blog Topic Ideas',
    columns: {
      a: {
        rawText: 'how to\ncomplete guide to\nbest ways to',
        optional: true,
      },
      b: {
        rawText: 'keyword research\ntechnical seo\nlink building',
        optional: false,
      },
      c: {
        rawText: 'for beginners\nfor small business\nchecklist',
        optional: true,
      },
      d: {
        rawText: 'step by step\nexamples',
        optional: true,
      },
    },
  },
];

export function getPreset(id: PresetId): KeywordPreset {
  return KEYWORD_PRESETS.find((preset) => preset.id === id) ?? KEYWORD_PRESETS[0];
}

export function makeColumnsFromPreset(preset: KeywordPreset): ColumnInput[] {
  const keys: ColumnKey[] = ['a', 'b', 'c', 'd'];
  return keys.map((key) => ({
    key,
    rawText: preset.columns[key].rawText,
    optional: preset.columns[key].optional,
  }));
}

export function parseTermList(rawText: string, stripExtraSpaces = true): string[] {
  const lines = rawText.split(/\r?\n/);
  const terms: string[] = [];
  for (const line of lines) {
    const cleaned = stripExtraSpaces
      ? line.replace(/\s+/g, ' ').trim()
      : line.trim();
    if (cleaned.length > 0) {
      terms.push(cleaned);
    }
  }
  return terms;
}

export function parseFilterList(rawText: string): string[] {
  return rawText
    .split(/[,\r\n]+/)
    .map((item) => item.replace(/\s+/g, ' ').trim().toLowerCase())
    .filter((item) => item.length > 0);
}

export function cleanColumnText(rawText: string): {
  text: string;
  removedEmpty: number;
  removedDuplicates: number;
} {
  const lines = rawText.split(/\r?\n/);
  const seen = new Set<string>();
  const kept: string[] = [];
  let removedEmpty = 0;
  let removedDuplicates = 0;

  for (const line of lines) {
    const normalized = line.replace(/\s+/g, ' ').trim();
    if (!normalized) {
      removedEmpty += 1;
      continue;
    }
    const key = normalized.toLowerCase();
    if (seen.has(key)) {
      removedDuplicates += 1;
      continue;
    }
    seen.add(key);
    kept.push(normalized);
  }

  return {
    text: kept.join('\n'),
    removedEmpty,
    removedDuplicates,
  };
}

export function countWords(phrase: string): number {
  const trimmed = phrase.trim();
  if (!trimmed) return 0;
  return trimmed.split(/[\s\-_/]+/).filter((token) => token.length > 0).length;
}

export function toTitleCase(input: string): string {
  return input.replace(
    /\p{L}[\p{L}\p{M}'’]*/gu,
    (word) => word.charAt(0).toLocaleUpperCase() + word.slice(1).toLocaleLowerCase(),
  );
}

export function slugifyKeyword(input: string): string {
  return input
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function normalizeWordOrderKey(phrase: string): string {
  return phrase
    .toLowerCase()
    .split(/[\s\-_/]+/)
    .filter((token) => token.length > 0)
    .sort((a, b) => a.localeCompare(b))
    .join(' ');
}

function wrapMatchType(base: string, matchType: Exclude<MatchType, 'all'>): string {
  if (matchType === 'phrase') return `"${base}"`;
  if (matchType === 'exact') return `[${base}]`;
  if (matchType === 'bmm') {
    return base
      .split(/\s+/)
      .filter((token) => token.length > 0)
      .map((token) => (token.startsWith('+') ? token : `+${token}`))
      .join(' ');
  }
  return base;
}

function matchTypeLabel(matchType: Exclude<MatchType, 'all'>): OutputMatchType {
  if (matchType === 'phrase') return 'Phrase';
  if (matchType === 'exact') return 'Exact';
  if (matchType === 'bmm') return 'BMM';
  return 'Broad';
}

function applyFormatting(
  parts: string[],
  options: CombinerOptions,
): string {
  const sep = SEPARATOR_CHARS[options.separator];
  const segments: string[] = [];

  const cleanPrefix = options.stripExtraSpaces
    ? options.prefix.replace(/\s+/g, ' ').trim()
    : options.prefix.trim();
  const cleanSuffix = options.stripExtraSpaces
    ? options.suffix.replace(/\s+/g, ' ').trim()
    : options.suffix.trim();

  if (cleanPrefix) segments.push(cleanPrefix);
  for (const part of parts) {
    if (part) segments.push(part);
  }
  if (cleanSuffix) segments.push(cleanSuffix);

  let joined = segments.join(sep);

  if (options.stripExtraSpaces) {
    if (options.separator === 'space') {
      joined = joined.replace(/\s+/g, ' ').trim();
    } else {
      joined = joined.trim();
    }
  }

  if (options.slugify) {
    return slugifyKeyword(joined);
  }

  if (options.caseMode === 'lower') {
    return joined.toLowerCase();
  }
  if (options.caseMode === 'title') {
    return toTitleCase(joined);
  }
  return joined;
}

function sortRows(rows: GeneratedKeyword[], mode: SortMode): GeneratedKeyword[] {
  if (mode === 'natural') return rows;
  const copy = [...rows];
  copy.sort((a, b) => {
    switch (mode) {
      case 'az':
        return a.baseText.localeCompare(b.baseText) || a.matchType.localeCompare(b.matchType);
      case 'words_asc':
        return a.wordCount - b.wordCount || a.baseText.localeCompare(b.baseText);
      case 'words_desc':
        return b.wordCount - a.wordCount || a.baseText.localeCompare(b.baseText);
      case 'len_asc':
        return a.charCount - b.charCount || a.baseText.localeCompare(b.baseText);
      case 'len_desc':
        return b.charCount - a.charCount || a.baseText.localeCompare(b.baseText);
      default:
        return 0;
    }
  });
  return copy;
}

export function combineKeywords(
  columns: readonly ColumnInput[],
  options: CombinerOptions,
  cap = MAX_OUTPUT_CAP,
): CombinerResult {
  const safeCap = Math.max(1, Math.min(cap, MAX_OUTPUT_CAP));

  if (
    options.prefix.length > 500 ||
    options.suffix.length > 500 ||
    options.includeTerms.length > MAX_INPUT_CHARS ||
    options.excludeTerms.length > MAX_INPUT_CHARS
  ) {
    return { ok: false, error: 'INPUT_TOO_LONG' };
  }

  if (options.minWords > options.maxWords || options.minWords < 0 || options.maxWords < 0) {
    return { ok: false, error: 'INVALID_WORD_RANGE' };
  }

  const parsedChoices: string[][] = [];
  const columnStats: ColumnStats[] = [];

  for (const col of columns) {
    if (col.rawText.length > MAX_INPUT_CHARS) {
      return { ok: false, error: 'INPUT_TOO_LONG' };
    }

    const rawTerms = parseTermList(col.rawText, options.stripExtraSpaces);
    if (rawTerms.length > MAX_COLUMN_TERMS) {
      return { ok: false, error: 'TOO_MANY_TERMS' };
    }

    const seen = new Set<string>();
    const uniqueTerms: string[] = [];
    for (const term of rawTerms) {
      const key = term.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        uniqueTerms.push(term);
      }
    }

    const active = uniqueTerms.length > 0;
    const effectiveFactor = active
      ? uniqueTerms.length + (col.optional ? 1 : 0)
      : 1;

    columnStats.push({
      key: col.key,
      rawCount: rawTerms.length,
      uniqueCount: uniqueTerms.length,
      effectiveFactor,
      optional: col.optional,
      active,
    });

    if (!active) {
      parsedChoices.push(['']);
    } else if (col.optional) {
      // Place empty choice last so full combinations appear first in natural order.
      parsedChoices.push([...uniqueTerms, '']);
    } else {
      parsedChoices.push(uniqueTerms);
    }
  }

  const activeColumns = columnStats.filter((col) => col.active);
  const matchMultiplier = options.matchType === 'all' ? 3 : 1;

  if (activeColumns.length === 0) {
    return {
      ok: true,
      rows: [],
      stats: {
        columns: columnStats,
        theoreticalBaseCombinations: 0,
        matchMultiplier,
        theoreticalTotal: 0,
        rawGeneratedBase: 0,
        filteredByInclude: 0,
        filteredByExclude: 0,
        filteredByWordCount: 0,
        removedDuplicatesExact: 0,
        removedDuplicatesWordOrder: 0,
        retainedBase: 0,
        finalCount: 0,
        capped: false,
        retentionRatio: 0,
        avgWords: 0,
        avgChars: 0,
      },
    };
  }

  const allActiveOptional = activeColumns.every((col) => col.optional);
  const rawProduct = columnStats.reduce((acc, col) => acc * col.effectiveFactor, 1);
  const theoreticalBaseCombinations = Math.max(0, rawProduct - (allActiveOptional ? 1 : 0));
  const theoreticalTotal = theoreticalBaseCombinations * matchMultiplier;

  const includeList = parseFilterList(options.includeTerms);
  const excludeList = parseFilterList(options.excludeTerms);

  const seenExact = new Set<string>();
  const seenWordOrder = new Set<string>();
  const rows: GeneratedKeyword[] = [];

  let rawGeneratedBase = 0;
  let filteredByInclude = 0;
  let filteredByExclude = 0;
  let filteredByWordCount = 0;
  let removedDuplicatesExact = 0;
  let removedDuplicatesWordOrder = 0;
  let retainedBase = 0;
  let totalWords = 0;
  let totalChars = 0;
  let capped = false;

  const chosen: string[] = new Array<string>(parsedChoices.length).fill('');
  const matchTypesToEmit: Exclude<MatchType, 'all'>[] =
    options.matchType === 'all'
      ? ['broad', 'phrase', 'exact']
      : [options.matchType];

  function visit(depth: number): void {
    if (capped) return;
    if (depth === parsedChoices.length) {
      const hasAnyTerm = chosen.some((part) => part.length > 0);
      if (!hasAnyTerm) return;

      rawGeneratedBase += 1;

      const baseText = applyFormatting(chosen, options);
      if (!baseText) return;

      const wordCount = countWords(baseText);
      if (wordCount < options.minWords || wordCount > options.maxWords) {
        filteredByWordCount += 1;
        return;
      }

      const lowerBase = baseText.toLowerCase();
      if (includeList.length > 0 && !includeList.some((term) => lowerBase.includes(term))) {
        filteredByInclude += 1;
        return;
      }

      if (excludeList.length > 0 && excludeList.some((term) => lowerBase.includes(term))) {
        filteredByExclude += 1;
        return;
      }

      if (options.dedupeExact) {
        if (seenExact.has(lowerBase)) {
          removedDuplicatesExact += 1;
          return;
        }
        seenExact.add(lowerBase);
      }

      if (options.dedupeWordOrder) {
        const orderKey = normalizeWordOrderKey(baseText);
        if (seenWordOrder.has(orderKey)) {
          removedDuplicatesWordOrder += 1;
          return;
        }
        seenWordOrder.add(orderKey);
      }

      if (rows.length + matchTypesToEmit.length > safeCap) {
        capped = true;
        return;
      }

      retainedBase += 1;
      const charCount = baseText.length;
      totalWords += wordCount;
      totalChars += charCount;

      for (const mt of matchTypesToEmit) {
        rows.push({
          index: rows.length + 1,
          keyword: wrapMatchType(baseText, mt),
          baseText,
          matchType: matchTypeLabel(mt),
          wordCount,
          charCount,
        });
      }
      return;
    }

    const list = parsedChoices[depth];
    for (let i = 0; i < list.length; i += 1) {
      chosen[depth] = list[i];
      visit(depth + 1);
      if (capped) return;
    }
  }

  visit(0);

  const sortedRows = sortRows(rows, options.sortMode).map((row, idx) => ({
    ...row,
    index: idx + 1,
  }));

  const retentionRatio = rawGeneratedBase > 0 ? retainedBase / rawGeneratedBase : 0;
  const avgWords = retainedBase > 0 ? totalWords / retainedBase : 0;
  const avgChars = retainedBase > 0 ? totalChars / retainedBase : 0;

  return {
    ok: true,
    rows: sortedRows,
    stats: {
      columns: columnStats,
      theoreticalBaseCombinations,
      matchMultiplier,
      theoreticalTotal,
      rawGeneratedBase,
      filteredByInclude,
      filteredByExclude,
      filteredByWordCount,
      removedDuplicatesExact,
      removedDuplicatesWordOrder,
      retainedBase,
      finalCount: sortedRows.length,
      capped,
      retentionRatio,
      avgWords,
      avgChars,
    },
  };
}

export function sanitizeFormulaCell(value: string): string {
  if (/^[=+\-@\t\r]/.test(value)) {
    return `'${value}`;
  }
  return value;
}

export function escapeCsvCell(value: string): string {
  const safe = sanitizeFormulaCell(value);
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replaceAll('"', '""')}"`;
  }
  return safe;
}

export function escapeTsvCell(value: string): string {
  const safe = sanitizeFormulaCell(value);
  return safe.replace(/[\t\r\n]+/g, ' ');
}

export function formatKeywordsTxt(rows: readonly GeneratedKeyword[]): string {
  return rows.map((row) => row.keyword).join('\n');
}

export function formatKeywordsCsv(
  rows: readonly GeneratedKeyword[],
  campaignName: string,
  adGroupName: string,
): string {
  const header = 'Campaign,Ad Group,Keyword,Match Type,Words,Characters';
  if (rows.length === 0) return '';
  const campaign = campaignName.trim() || 'Campaign';
  const adGroup = adGroupName.trim() || 'Ad Group';
  const lines = rows.map((row) =>
    [
      escapeCsvCell(campaign),
      escapeCsvCell(adGroup),
      escapeCsvCell(row.keyword),
      escapeCsvCell(row.matchType),
      String(row.wordCount),
      String(row.charCount),
    ].join(','),
  );
  return [header, ...lines].join('\n');
}

export function formatKeywordsTsv(
  rows: readonly GeneratedKeyword[],
  campaignName: string,
  adGroupName: string,
): string {
  const header = 'Campaign\tAd Group\tKeyword\tMatch Type\tWords\tCharacters';
  if (rows.length === 0) return '';
  const campaign = campaignName.trim() || 'Campaign';
  const adGroup = adGroupName.trim() || 'Ad Group';
  const lines = rows.map((row) =>
    [
      escapeTsvCell(campaign),
      escapeTsvCell(adGroup),
      escapeTsvCell(row.keyword),
      escapeTsvCell(row.matchType),
      String(row.wordCount),
      String(row.charCount),
    ].join('\t'),
  );
  return [header, ...lines].join('\n');
}

export function paginateRows<T>(
  rows: readonly T[],
  page: number,
  pageSize = DEFAULT_PAGE_SIZE,
): {
  items: T[];
  page: number;
  totalPages: number;
  startIndex: number;
  endIndex: number;
} {
  const safeSize = Math.max(1, pageSize);
  const totalPages = Math.max(1, Math.ceil(rows.length / safeSize));
  const safePage = Math.max(1, Math.min(page, totalPages));
  const start = (safePage - 1) * safeSize;
  const end = Math.min(start + safeSize, rows.length);
  return {
    items: rows.slice(start, end),
    page: safePage,
    totalPages,
    startIndex: rows.length === 0 ? 0 : start + 1,
    endIndex: end,
  };
}
