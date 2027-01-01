/** Max roster size for bounded O(n²) repeat-pair tracking across classroom rounds. */
export const MAX_ROTATE_PEOPLE = 120;

export type PairStats = {
  uniquePairs: number;
  repeatedPairs: number;
  maxPairCount: number;
};

export function pairKey(a: number, b: number): string {
  return a < b ? `${a}:${b}` : `${b}:${a}`;
}

export function recordRound(
  history: ReadonlyMap<string, number>,
  indexGroups: readonly (readonly number[])[],
): Map<string, number> {
  const next = new Map(history);
  for (const group of indexGroups) {
    for (let i = 0; i < group.length; i++) {
      for (let j = i + 1; j < group.length; j++) {
        const key = pairKey(group[i], group[j]);
        next.set(key, (next.get(key) ?? 0) + 1);
      }
    }
  }
  return next;
}

export function pairStats(history: ReadonlyMap<string, number>): PairStats {
  let uniquePairs = 0;
  let repeatedPairs = 0;
  let maxPairCount = 0;
  for (const count of history.values()) {
    if (count <= 0) continue;
    uniquePairs += 1;
    if (count > 1) repeatedPairs += count - 1;
    if (count > maxPairCount) maxPairCount = count;
  }
  return { uniquePairs, repeatedPairs, maxPairCount };
}

function validate(names: readonly string[], count: number) {
  if (names.length > 1000) throw new RangeError('names');
  if (!Number.isInteger(count) || count < 2 || count > Math.min(50, names.length))
    throw new RangeError('count');
}

function shuffleIndices(length: number, random: () => number): number[] {
  const order = Array.from({ length }, (_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

/**
 * Shuffles names and deals them round-robin into `count` teams, so team sizes differ by at most one.
 * Throws RangeError('names') above 1,000 names and RangeError('count') unless count is an integer from 2 to min(50, names).
 */
export function teams(names: string[], count: number, random = Math.random) {
  validate(names, count);
  const pool = shuffleIndices(names.length, random);
  const groups = Array.from({ length: count }, () => [] as string[]);
  pool.forEach((index, i) => groups[i % count].push(names[index]));
  return groups;
}

/**
 * Builds the next balanced round of teams while minimizing repeat intra-team pairings against `history`
 * (keyed by canonical person-index pairs so identical names are tracked separately).
 */
export function rotateRound(
  names: readonly string[],
  count: number,
  history: ReadonlyMap<string, number>,
  random = Math.random,
): { groups: string[][]; indexGroups: number[][] } {
  validate(names, count);
  if (names.length > MAX_ROTATE_PEOPLE) throw new RangeError('rotate');
  const base = Math.floor(names.length / count);
  const remainder = names.length % count;
  const targetSizes = Array.from({ length: count }, (_, i) => base + (i < remainder ? 1 : 0));
  const trials = names.length <= 60 ? 24 : 8;

  let bestGroups: number[][] = [];
  let bestCost = Number.POSITIVE_INFINITY;

  for (let trial = 0; trial < trials; trial++) {
    const order = shuffleIndices(names.length, random);
    const candidate = Array.from({ length: count }, () => [] as number[]);
    let totalCost = 0;

    for (const person of order) {
      let pick = -1;
      let pickCost = Number.POSITIVE_INFINITY;
      let pickSize = Number.POSITIVE_INFINITY;
      for (let t = 0; t < count; t++) {
        const group = candidate[t];
        if (group.length >= targetSizes[t]) continue;
        let added = 0;
        for (const member of group) {
          added += history.get(pairKey(person, member)) ?? 0;
        }
        // Prefer fewer repeat pairings, then emptier teams to avoid late packing dead-ends.
        if (added < pickCost || (added === pickCost && group.length < pickSize)) {
          pick = t;
          pickCost = added;
          pickSize = group.length;
        }
      }
      candidate[pick].push(person);
      totalCost += pickCost;
    }

    if (totalCost < bestCost) {
      bestGroups = candidate;
      bestCost = totalCost;
      if (bestCost === 0) break;
    }
  }

  return {
    indexGroups: bestGroups,
    groups: bestGroups.map((group) => group.map((index) => names[index])),
  };
}
