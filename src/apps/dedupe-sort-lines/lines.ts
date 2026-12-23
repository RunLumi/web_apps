import { canonicalLocale, leadingLocalizedNumber } from '../../lib/i18n/numbers.ts';

export const MAX_TEXT_LENGTH = 1_000_000;
export const MAX_LINES = 100_000;

export type SortMode =
  | 'none'
  | 'asc'
  | 'desc'
  | 'length-asc'
  | 'length-desc'
  | 'numeric-asc'
  | 'numeric-desc';

export type LineOptions = {
  dedupe: boolean;
  caseSensitive: boolean;
  trimLines: boolean;
  removeEmpty: boolean;
  sort: SortMode;
  locale?: string;
};

export type DuplicateEntry = {
  value: string;
  count: number;
};

export type LineResult = {
  output: string;
  inputLines: number;
  outputLines: number;
  removedDuplicates: number;
  removedEmpty: number;
  topDuplicates: DuplicateEntry[];
};

const MAX_TOP_DUPLICATES = 10;

// "Line length" counts visible characters. A plain .length counts an emoji such as U+1F600 as two
// UTF-16 units, so grapheme clusters are used when the browser supports Intl.Segmenter.
const graphemeSegmenter =
  typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    : null;

function visibleLength(line: string): number {
  if (graphemeSegmenter) {
    return Array.from(graphemeSegmenter.segment(line)).length;
  }
  return Array.from(line).length;
}

function createCollator(locale: string | undefined, caseSensitive: boolean): Intl.Collator {
  const options: Intl.CollatorOptions = {
    numeric: true,
    sensitivity: caseSensitive ? 'variant' : 'base',
  };
  try {
    return new Intl.Collator(locale || 'en', options);
  } catch {
    return new Intl.Collator('en', options);
  }
}

function sortLines(
  lines: string[],
  sort: SortMode,
  collator: Intl.Collator,
  locale: string | undefined,
): void {
  if (sort === 'none' || lines.length <= 1) return;

  switch (sort) {
    case 'asc':
      lines.sort((a, b) => collator.compare(a, b));
      break;
    case 'desc':
      lines.sort((a, b) => collator.compare(b, a));
      break;
    case 'length-asc':
    case 'length-desc': {
      const desc = sort === 'length-desc';
      const keyed = lines.map((line) => ({ line, len: visibleLength(line) }));
      keyed.sort((a, b) => (desc ? b.len - a.len : a.len - b.len));
      for (let i = 0; i < keyed.length; i += 1) {
        lines[i] = keyed[i].line;
      }
      break;
    }
    case 'numeric-asc':
    case 'numeric-desc': {
      const desc = sort === 'numeric-desc';
      const keyed = lines.map((line) => ({ line, num: leadingLocalizedNumber(line, locale) }));
      keyed.sort((a, b) => {
        if (a.num !== null && b.num !== null) {
          const diff = desc ? b.num - a.num : a.num - b.num;
          return diff !== 0 ? diff : collator.compare(a.line, b.line);
        }
        if (a.num !== null) return -1;
        if (b.num !== null) return 1;
        return desc ? collator.compare(b.line, a.line) : collator.compare(a.line, b.line);
      });
      for (let i = 0; i < keyed.length; i += 1) {
        lines[i] = keyed[i].line;
      }
      break;
    }
  }
}

/**
 * Cleans, deduplicates, counts duplicates, and sorts lines according to the given options.
 */
export function processLines(input: string, options: LineOptions): LineResult {
  if (input.length > MAX_TEXT_LENGTH) {
    throw new Error('limit');
  }

  if (input.length === 0) {
    return {
      output: '',
      inputLines: 0,
      outputLines: 0,
      removedDuplicates: 0,
      removedEmpty: 0,
      topDuplicates: [],
    };
  }

  const normalized = input.replace(/\r\n?/g, '\n');
  const rawLines = normalized.split('\n');
  if (rawLines.length > MAX_LINES) {
    throw new Error('limit');
  }

  const inputLines = rawLines.length;
  let removedEmpty = 0;
  const prepared: string[] = [];

  for (const rawLine of rawLines) {
    const line = options.trimLines ? rawLine.trim() : rawLine;
    if (options.removeEmpty && line.length === 0) {
      removedEmpty += 1;
      continue;
    }
    prepared.push(line);
  }

  const counts = new Map<string, DuplicateEntry>();
  const kept: string[] = [];
  // Case folding follows the selected language (for example Turkish I/ı), not the browser's language.
  const foldLocale = canonicalLocale(options.locale);

  for (const line of prepared) {
    const key = options.caseSensitive ? line : line.toLocaleLowerCase(foldLocale);
    const existing = counts.get(key);
    if (existing) {
      existing.count += 1;
      if (!options.dedupe) {
        kept.push(line);
      }
    } else {
      counts.set(key, { value: line, count: 1 });
      kept.push(line);
    }
  }

  const removedDuplicates = options.dedupe ? prepared.length - kept.length : 0;

  const topDuplicates: DuplicateEntry[] = [];
  for (const entry of counts.values()) {
    if (entry.count > 1) {
      topDuplicates.push({ value: entry.value, count: entry.count });
    }
  }
  topDuplicates.sort((a, b) => b.count - a.count);
  if (topDuplicates.length > MAX_TOP_DUPLICATES) {
    topDuplicates.length = MAX_TOP_DUPLICATES;
  }

  const collator = createCollator(options.locale, options.caseSensitive);
  sortLines(kept, options.sort, collator, options.locale);

  return {
    output: kept.join('\n'),
    inputLines,
    outputLines: kept.length,
    removedDuplicates,
    removedEmpty,
    topDuplicates,
  };
}
