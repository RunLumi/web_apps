export type DelimiterMode = 'newline' | 'comma' | 'semicolon' | 'tab' | 'auto';
export type ConcreteDelimiter = Exclude<DelimiterMode, 'auto'>;
export type SortMode = 'none' | 'asc' | 'desc' | 'numeric';
export type OutputFormat = 'newline' | 'comma' | 'semicolon';
export type ResultCategory = 'onlyA' | 'onlyB' | 'both' | 'union' | 'symmetricDiff';

export const MAX_LIST_CHARS = 1_000_000;
export const MAX_LIST_ITEMS = 100_000;

export const DEFAULT_LIST_A = ['apple', 'banana', 'cherry', 'date', 'banana'].join('\n');
export const DEFAULT_LIST_B = ['banana', 'cherry', 'elderberry', 'fig'].join('\n');

export type ListComparatorErrorCode = 'CHARS_LIMIT' | 'ITEMS_LIMIT';

export class ListComparatorError extends Error {
  readonly code: ListComparatorErrorCode;
  readonly list: 'A' | 'B';

  constructor(code: ListComparatorErrorCode, list: 'A' | 'B', message: string) {
    super(message);
    this.name = 'ListComparatorError';
    this.code = code;
    this.list = list;
  }
}

export type CompareOptions = {
  delimiter?: DelimiterMode;
  trimItems?: boolean;
  ignoreEmpty?: boolean;
  caseSensitive?: boolean;
  sortOutput?: SortMode;
  locale?: string;
};

export type ParsedList = {
  items: string[];
  emptyRemoved: number;
  resolvedDelimiter: ConcreteDelimiter;
};

export type CompareResult = {
  onlyA: string[];
  onlyB: string[];
  both: string[];
  union: string[];
  symmetricDiff: string[];
  rawCountA: number;
  rawCountB: number;
  uniqueCountA: number;
  uniqueCountB: number;
  duplicatesA: number;
  duplicatesB: number;
  emptyRemovedA: number;
  emptyRemovedB: number;
  jaccardSimilarity: number;
  resolvedDelimiterA: ConcreteDelimiter;
  resolvedDelimiterB: ConcreteDelimiter;
};

export type CsvLabels = {
  categoryHeader: string;
  itemHeader: string;
  onlyA: string;
  onlyB: string;
  both: string;
  union: string;
  symmetricDiff: string;
};

const DEFAULT_CSV_LABELS: CsvLabels = {
  categoryHeader: 'Category',
  itemHeader: 'Item',
  onlyA: 'only_a',
  onlyB: 'only_b',
  both: 'both',
  union: 'union',
  symmetricDiff: 'symmetric_diff',
};

const LEADING_NUMBER_RE = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/i;

function normalizeLineEndings(input: string): string {
  return input.replace(/\r\n?/g, '\n');
}

function delimiterChar(delimiter: ConcreteDelimiter): string {
  switch (delimiter) {
    case 'newline':
      return '\n';
    case 'comma':
      return ',';
    case 'semicolon':
      return ';';
    case 'tab':
      return '\t';
  }
}

function countOccurrences(text: string, char: string): number {
  let count = 0;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === char) count++;
  }
  return count;
}

/**
 * Detects the most likely delimiter for a list string.
 * Multi-line inputs default to newline so values containing commas (like "Smith, John")
 * are not accidentally split; single-line inputs pick the dominant separator.
 */
export function detectDelimiter(raw: string): ConcreteDelimiter {
  const normalized = normalizeLineEndings(raw);
  const nonEmptyLines = normalized.split('\n').filter((line) => line.trim().length > 0);
  if (nonEmptyLines.length > 1) {
    return 'newline';
  }

  const singleLine = nonEmptyLines[0] ?? '';
  const tabCount = countOccurrences(singleLine, '\t');
  const semicolonCount = countOccurrences(singleLine, ';');
  const commaCount = countOccurrences(singleLine, ',');

  if (tabCount > 0 && tabCount >= semicolonCount && tabCount >= commaCount) {
    return 'tab';
  }
  if (semicolonCount > 0 && semicolonCount >= commaCount) {
    return 'semicolon';
  }
  if (commaCount > 0) {
    return 'comma';
  }
  return 'newline';
}

export function parseList(
  raw: string,
  options: {
    delimiter?: DelimiterMode;
    trimItems?: boolean;
    ignoreEmpty?: boolean;
    listLabel?: 'A' | 'B';
  } = {},
): ParsedList {
  const delimiterMode = options.delimiter ?? 'newline';
  const trimItems = options.trimItems ?? true;
  const ignoreEmpty = options.ignoreEmpty ?? true;
  const listLabel = options.listLabel ?? 'A';

  if (raw.length > MAX_LIST_CHARS) {
    throw new ListComparatorError(
      'CHARS_LIMIT',
      listLabel,
      `List ${listLabel} exceeds maximum length of ${MAX_LIST_CHARS} characters.`,
    );
  }

  const normalized = normalizeLineEndings(raw);
  const resolvedDelimiter = delimiterMode === 'auto' ? detectDelimiter(normalized) : delimiterMode;

  if (normalized.length === 0) {
    return { items: [], emptyRemoved: 0, resolvedDelimiter };
  }

  const tokens = normalized.split(delimiterChar(resolvedDelimiter));
  const items: string[] = [];
  let emptyRemoved = 0;

  for (let i = 0; i < tokens.length; i++) {
    const token = trimItems ? tokens[i].trim() : tokens[i];
    if (ignoreEmpty && token.length === 0) {
      emptyRemoved++;
      continue;
    }
    items.push(token);
    if (items.length > MAX_LIST_ITEMS) {
      throw new ListComparatorError(
        'ITEMS_LIMIT',
        listLabel,
        `List ${listLabel} exceeds maximum of ${MAX_LIST_ITEMS} items.`,
      );
    }
  }

  return { items, emptyRemoved, resolvedDelimiter };
}

/**
 * Reads a leading number written with the page locale's separators, such as "1,000"
 * in English or "2,5" and "1.000" in German. Returns null when neither applies.
 */
function createLocaleNumberParser(locale?: string): (value: string) => number | null {
  const parts = new Intl.NumberFormat(locale || undefined).formatToParts(1234567.5);
  const group = parts.find((part) => part.type === 'group')?.value ?? ',';
  const decimal = parts.find((part) => part.type === 'decimal')?.value ?? '.';
  const g = `\\${group}`;
  const d = `\\${decimal}`;
  // \s and punctuation both accept an identity escape without the "u" flag.
  const grouped = new RegExp(
    `^[+-]?\\d{1,3}(?:${g}\\d{3})+(?![\\d${g}])(?:${d}\\d+)?(?:[eE][+-]?\\d+)?`,
  );
  const fraction = new RegExp(`^[+-]?\\d*${d}\\d+(?![\\d${d}])(?:[eE][+-]?\\d+)?`);

  return (value) => {
    const trimmed = value.trim();
    const match = grouped.exec(trimmed) ?? fraction.exec(trimmed);
    if (!match) return parseNumericValue(trimmed);
    const parsed = Number(match[0].replaceAll(group, '').replace(decimal, '.'));
    return Number.isFinite(parsed) ? parsed : null;
  };
}

function parseNumericValue(value: string): number | null {
  const trimmed = value.trim();
  const match = LEADING_NUMBER_RE.exec(trimmed);
  if (!match) return null;
  const parsed = Number(match[0]);
  return Number.isFinite(parsed) ? parsed : null;
}

export function sortItems(items: readonly string[], mode: SortMode, locale?: string): string[] {
  const copy = [...items];
  if (mode === 'none' || copy.length <= 1) return copy;

  const collator = new Intl.Collator(locale || undefined, {
    numeric: true,
    sensitivity: 'base',
  });
  const strictCollator = new Intl.Collator(locale || undefined, {
    numeric: true,
    sensitivity: 'variant',
  });

  const compareAlpha = (a: string, b: string): number =>
    collator.compare(a, b) || strictCollator.compare(a, b);

  if (mode === 'asc') {
    return copy.sort(compareAlpha);
  }
  if (mode === 'desc') {
    return copy.sort((a, b) => compareAlpha(b, a));
  }

  // Numeric sort: numeric values ascending first, then non-numeric alphabetically.
  const parseNumber = createLocaleNumberParser(locale);
  return copy.sort((a, b) => {
    const numA = parseNumber(a);
    const numB = parseNumber(b);
    if (numA !== null && numB !== null) {
      return numA - numB || compareAlpha(a, b);
    }
    if (numA !== null) return -1;
    if (numB !== null) return 1;
    return compareAlpha(a, b);
  });
}

function deduplicate(
  items: readonly string[],
  caseSensitive: boolean,
): { map: Map<string, string>; duplicates: number } {
  const map = new Map<string, string>();
  let duplicates = 0;

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    // NFC: a precomposed "é" and "e" plus a combining accent are the same text.
    const normalized = item.normalize('NFC');
    const key = caseSensitive ? normalized : normalized.toLowerCase();
    if (map.has(key)) {
      duplicates++;
    } else {
      map.set(key, item);
    }
  }

  return { map, duplicates };
}

export function compareLists(rawA: string, rawB: string, options: CompareOptions = {}): CompareResult {
  const delimiter = options.delimiter ?? 'newline';
  const trimItems = options.trimItems ?? true;
  const ignoreEmpty = options.ignoreEmpty ?? true;
  const caseSensitive = options.caseSensitive ?? false;
  const sortOutput = options.sortOutput ?? 'none';
  const locale = options.locale;

  const parsedA = parseList(rawA, { delimiter, trimItems, ignoreEmpty, listLabel: 'A' });
  const parsedB = parseList(rawB, { delimiter, trimItems, ignoreEmpty, listLabel: 'B' });

  const { map: mapA, duplicates: duplicatesA } = deduplicate(parsedA.items, caseSensitive);
  const { map: mapB, duplicates: duplicatesB } = deduplicate(parsedB.items, caseSensitive);

  const rawOnlyA: string[] = [];
  const rawOnlyB: string[] = [];
  const rawBoth: string[] = [];
  const rawUnion: string[] = [];

  for (const [key, value] of mapA) {
    rawUnion.push(value);
    if (mapB.has(key)) {
      rawBoth.push(value);
    } else {
      rawOnlyA.push(value);
    }
  }

  for (const [key, value] of mapB) {
    if (!mapA.has(key)) {
      rawOnlyB.push(value);
      rawUnion.push(value);
    }
  }

  const rawSymmetricDiff = [...rawOnlyA, ...rawOnlyB];

  const onlyA = sortItems(rawOnlyA, sortOutput, locale);
  const onlyB = sortItems(rawOnlyB, sortOutput, locale);
  const both = sortItems(rawBoth, sortOutput, locale);
  const union = sortItems(rawUnion, sortOutput, locale);
  const symmetricDiff = sortItems(rawSymmetricDiff, sortOutput, locale);

  const jaccardSimilarity = union.length === 0 ? 0 : both.length / union.length;

  return {
    onlyA,
    onlyB,
    both,
    union,
    symmetricDiff,
    rawCountA: parsedA.items.length,
    rawCountB: parsedB.items.length,
    uniqueCountA: mapA.size,
    uniqueCountB: mapB.size,
    duplicatesA,
    duplicatesB,
    emptyRemovedA: parsedA.emptyRemoved,
    emptyRemovedB: parsedB.emptyRemoved,
    jaccardSimilarity,
    resolvedDelimiterA: parsedA.resolvedDelimiter,
    resolvedDelimiterB: parsedB.resolvedDelimiter,
  };
}

export function formatOutput(items: readonly string[], format: OutputFormat = 'newline'): string {
  switch (format) {
    case 'newline':
      return items.join('\n');
    case 'comma':
      return items.join(', ');
    case 'semicolon':
      return items.join('; ');
  }
}

/**
 * Escapes a single cell according to RFC-4180 CSV rules.
 */
export function escapeCsvField(value: string): string {
  if (value.includes('"') || value.includes(',') || value.includes('\n') || value.includes('\r')) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

export function buildCsvReport(result: CompareResult, labels: CsvLabels = DEFAULT_CSV_LABELS): string {
  const rows: string[] = [
    `${escapeCsvField(labels.categoryHeader)},${escapeCsvField(labels.itemHeader)}`,
  ];

  const sections: ReadonlyArray<{ label: string; items: readonly string[] }> = [
    { label: labels.onlyA, items: result.onlyA },
    { label: labels.onlyB, items: result.onlyB },
    { label: labels.both, items: result.both },
    { label: labels.union, items: result.union },
    { label: labels.symmetricDiff, items: result.symmetricDiff },
  ];

  for (const section of sections) {
    const escapedLabel = escapeCsvField(section.label);
    for (let i = 0; i < section.items.length; i++) {
      rows.push(`${escapedLabel},${escapeCsvField(section.items[i])}`);
    }
  }

  return rows.join('\r\n');
}
