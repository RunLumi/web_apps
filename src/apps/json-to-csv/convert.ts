import { clipText } from '../../lib/text.ts';

const record = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const plainInteger = /^-?\d+$/;

/**
 * Parses JSON but keeps integers beyond 2^53 as exact BigInts. A plain number would round their
 * digits, which corrupts long IDs such as 18-digit Discord snowflakes. Engines without source
 * text access keep ordinary numbers.
 */
function parseExact(source: string): unknown {
  return JSON.parse(source, (_key, value: unknown, context?: { source?: string }) =>
    typeof value === 'number' &&
    !Number.isSafeInteger(value) &&
    typeof context?.source === 'string' &&
    plainInteger.test(context.source)
      ? BigInt(context.source)
      : value,
  );
}

/** Serializes a parsed value like JSON.stringify, but writes exact BigInts as bare digits. */
function serialize(value: unknown): string {
  if (typeof value === 'bigint') return value.toString();
  if (Array.isArray(value)) return '[' + value.map(serialize).join(',') + ']';
  if (record(value)) {
    return (
      '{' +
      Object.entries(value)
        .map(([key, item]) => JSON.stringify(key) + ':' + serialize(item))
        .join(',') +
      '}'
    );
  }
  return JSON.stringify(value);
}

export function convert(source: string, separator = ',', safe = true) {
  if (source.length > 2_000_000 || new TextEncoder().encode(source).length > 2_000_000)
    throw Error('limit');
  const parsed = parseExact(source);
  const data = Array.isArray(parsed) ? parsed : [parsed];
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
          cells.set(name, typeof value === 'object' && value !== null ? serialize(value) : value);
        }
      }
    }
    walk(item, []);
    return cells;
  });
  if (!keys.size) throw Error('shape');
  function quote(value: unknown) {
    let cell = String(value ?? '');
    if (safe && typeof value === 'string' && /^(?:\s*[=+\-@＝＋－＠]|[\t\r\n])/.test(cell))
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
  };
}
