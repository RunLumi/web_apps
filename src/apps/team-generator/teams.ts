export function teams(names: string[], count: number, random = Math.random) {
  if (!Number.isInteger(count) || count < 2 || count > Math.min(50, names.length) || names.length > 1000)
    throw Error('count');
  const pool = [...names];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const groups = Array.from({ length: count }, () => [] as string[]);
  pool.forEach((name, i) => groups[i % count].push(name));
  return groups;
}
