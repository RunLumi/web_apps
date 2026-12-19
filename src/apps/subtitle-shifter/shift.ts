const stamp = /^(\d{2,4}):([0-5]\d):([0-5]\d)[,.](\d{3})$/;
function parse(s: string) {
  const m = stamp.exec(s);
  if (!m) throw Error('format');
  return ((+m[1] * 60 + +m[2]) * 60 + +m[3]) * 1000 + +m[4];
}
function format(t: number) {
  const pad = (v: number) => String(Math.floor(v)).padStart(2, '0');
  return (
    pad(t / 3600000) +
    ':' +
    pad((t / 60000) % 60) +
    ':' +
    pad((t / 1000) % 60) +
    ',' +
    String(t % 1000).padStart(3, '0')
  );
}
export function shift(s: string, offset: number) {
  if (!Number.isInteger(offset) || Math.abs(offset) > 86400000) throw Error('offset');
  if (s.length > 1e6 || new TextEncoder().encode(s).length > 1e6) throw Error('size');
  const out: string[] = [];
  let removed = 0;
  for (const block of s
    .replace(/\r\n?/g, '\n')
    .trim()
    .split(/\n[ \t]*\n+/)) {
    const lines = block.split('\n');
    if (/^\d+\s*$/.test(lines[0])) lines.shift();
    const timing = /^(\S+)\s+-->\s+(\S+)(.*)$/.exec(lines.shift()?.trim() || '');
    if (!timing || !lines.length || lines.some((line) => line.includes('-->'))) throw Error('format');
    const start = parse(timing[1]) + offset;
    const end = parse(timing[2]) + offset;
    if (end <= start) throw Error('format');
    if (end <= 0) {
      removed++;
      continue;
    }
    out.push(
      [
        String(out.length + 1),
        format(Math.max(0, start)) + ' --> ' + format(end) + timing[3],
        ...lines,
      ].join('\r\n'),
    );
  }
  return {
    removed,
    count: out.length,
    preview: out.slice(0, 3).join('\n\n').slice(0, 1200),
    text: out.length ? out.join('\r\n\r\n') + '\r\n' : '',
  };
}
