import { clipText } from '../../lib/text.ts';

const record = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const plainInteger = /^-?\d+$/;

export type InputFormat = 'auto' | 'json' | 'jsonl';

/**
 * Parses JSON but keeps integers beyond 2^53 as exact BigInts. A plain number would round their
 * digits, which corrupts long IDs such as 18-digit Discord snowflakes. Engines without source
 * text access keep ordinary numbers.
 */
function parseExact(source: string): unknown {
  try {
    return JSON.parse(source, (_key, value: unknown, context?: { source?: string }) =>
      typeof value === 'number' &&
      !Number.isSafeInteger(value) &&
      typeof context?.source === 'string' &&
      plainInteger.test(context.source)
        ? BigInt(context.source)
        : value,
    );
  } catch (e) {
    // The reviver recurses once per nesting level, so very deep input overflows the call stack.
    if (e instanceof RangeError) throw Error('limit');
    throw e;
  }
}

/**
 * Parses newline-delimited JSON (JSON Lines / NDJSON), one JSON object per non-empty line.
 * Blank lines are ignored; malformed or non-object lines fail loudly rather than being skipped.
 */
function parseJsonLines(source: string): Record<string, unknown>[] {
  const rows: Record<string, unknown>[] = [];
  for (const rawLine of source.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const parsed = parseExact(line);
    if (!record(parsed)) throw Error('shape');
    rows.push(parsed);
    if (rows.length > 20_000) throw Error('limit');
  }
  return rows;
}

/**
 * Serializes a parsed value like JSON.stringify, but writes exact BigInts as bare digits.
 * Containers count toward the same 32-level limit as object keys, and non-finite numbers are
 * rejected instead of being written as null.
 */
function serialize(value: unknown, level: number): string {
  if (typeof value === 'bigint') return value.toString();
  if (typeof value === 'number' && !Number.isFinite(value)) throw Error('shape');
  if (Array.isArray(value)) {
    if (level > 32) throw Error('limit');
    return '[' + value.map((item) => serialize(item, level + 1)).join(',') + ']';
  }
  if (record(value)) {
    if (level > 32) throw Error('limit');
    return (
      '{' +
      Object.entries(value)
        .map(([key, item]) => JSON.stringify(key) + ':' + serialize(item, level + 1))
        .join(',') +
      '}'
    );
  }
  return JSON.stringify(value);
}

export function convert(source: string, separator = ',', safe = true, format: InputFormat = 'auto') {
  // Semicolon files are for spreadsheets in decimal-comma regions, so their decimals use a comma too.
  const decimalComma = separator === ';';
  if (source.length > 2_000_000 || new TextEncoder().encode(source).length > 2_000_000)
    throw Error('limit');
  // A byte-order mark from a UTF-8 file is not JSON whitespace, so drop one leading U+FEFF first.
  const cleaned = source.replace(/^\uFEFF/, '');
  let data: unknown[];
  let detectedFormat: 'json' | 'jsonl' = 'json';
  if (format === 'jsonl') {
    data = parseJsonLines(cleaned);
    detectedFormat = 'jsonl';
  } else if (format === 'json') {
    const parsed = parseExact(cleaned);
    data = Array.isArray(parsed) ? parsed : [parsed];
  } else {
    try {
      const parsed = parseExact(cleaned);
      data = Array.isArray(parsed) ? parsed : [parsed];
    } catch (e) {
      if (!(e instanceof SyntaxError)) throw e;
      const lines = cleaned.split(/\r?\n/).filter((l) => l.trim().length > 0);
      if (lines.length < 2) throw e;
      data = parseJsonLines(cleaned);
      detectedFormat = 'jsonl';
    }
  }
  if (data.length > 20_000) throw Error('limit');
  if (!data.length || !data.every(record)) throw Error('shape');
  const keys = new Set<string>();
  const rows = data.map((item) => {
    const cells = new Map<string, unknown>();
    function walk(obj: Record<string, unknown>, path: string[]) {
      if (path.length > 32) throw Error('limit');
      for (const [key, value] of Object.entries(obj)) {
        const next = [...path, key.replaceAll('\\', '\\\\').replaceAll('.', '\\.')];
        if (record(value) && Object.keys(value).length) walk(value, next);
        else {
          const name = next.join('.');
          keys.add(name);
          if (keys.size > 200 || keys.size * data.length > 250000) throw Error('limit');
          if (typeof value === 'number' && !Number.isFinite(value)) throw Error('shape');
          cells.set(
            name,
            typeof value === 'object' && value !== null ? serialize(value, next.length) : value,
          );
        }
      }
    }
    walk(item, []);
    return cells;
  });
  if (!keys.size) throw Error('shape');
  function quote(value: unknown) {
    // Only top-level numbers follow the decimal layout. Nested JSON text keeps its JSON syntax.
    let cell =
      typeof value === 'number' && decimalComma ? String(value).replace('.', ',') : String(value ?? '');
    if (
      safe &&
      typeof value === 'string' &&
      /^(?:[\s\u0000-\u001f\u007f-\u009f\uFEFF]*[=+\-@＝＋－＠]|[\t\r\n])/u.test(cell)
    )
      cell = "'" + cell;
    return '"' + cell.replaceAll('"', '""') + '"';
  }
  const columns = [...keys];
  const lines = [
    columns.map(quote).join(separator),
    ...rows.map((r) => columns.map((k) => quote(r.get(k))).join(separator)),
  ];
  return {
    csv: lines.join('\r\n'),
    preview: clipText(lines.slice(0, 6).join('\n'), 2000),
    rows: data.length,
    columns: columns.length,
    format: detectedFormat,
  };
}
