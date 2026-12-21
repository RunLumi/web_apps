/**
 * Shuffles names and deals them round-robin into `count` teams, so team sizes differ by at most one.
 * Throws RangeError('names') above 1,000 names and RangeError('count') unless count is an integer from 2 to min(50, names).
 */
export function teams(names: string[], count: number, random = Math.random) {
  if (names.length > 1000) throw new RangeError('names');
  if (!Number.isInteger(count) || count < 2 || count > Math.min(50, names.length))
    throw new RangeError('count');
  const pool = [...names];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const groups = Array.from({ length: count }, () => [] as string[]);
  pool.forEach((name, i) => groups[i % count].push(name));
  return groups;
}
