const record = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

export function convert(source: string, separator = ',', safe = true) {
  if (source.length > 2_000_000 || new TextEncoder().encode(source).length > 2_000_000)
    throw Error('limit');
  const parsed: unknown = JSON.parse(source);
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
          cells.set(name, typeof value === 'object' && value !== null ? JSON.stringify(value) : value);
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
    preview: lines.slice(0, 6).join('\n').slice(0, 2000),
    rows: data.length,
    columns: columns.length,
  };
}
