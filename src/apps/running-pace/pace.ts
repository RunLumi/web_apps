import { time } from '../../lib/time.ts';
export const mile = 1.609344;
export function pace(km: number, goal: string, miles: boolean) {
  const parts = /^(\d{1,2}):([0-5]\d):([0-5]\d)$/.exec(goal);
  if (!parts || !(km >= 0.1 && km <= 500)) return null;
  const elapsed = (+parts[1] * 60 + +parts[2]) * 60 + +parts[3];
  const distance = km / (miles ? mile : 1);
  if (elapsed < distance || elapsed < 1) return null;
  const perUnit = elapsed / distance;
  const splits = Array.from({ length: Math.ceil(distance - 1e-9) }, (_, i) => {
    const d = Math.min(i + 1, distance);
    const end = Math.round(d * perUnit);
    return [String(+d.toFixed(6)), time(end - Math.round(i * perUnit)), time(end)];
  });
  return { per: time(perUnit), splits };
}

/** Joins rows into CSV text, quoting cells that hold the separator, a quote or a line break. */
export function csvRows(rows: readonly (readonly string[])[], separator = ','): string {
  const cell = (value: string) =>
    /["\r\n]/.test(value) || value.includes(separator) ? '"' + value.replaceAll('"', '""') + '"' : value;
  return rows.map((row) => row.map(cell).join(separator)).join('\r\n');
}
