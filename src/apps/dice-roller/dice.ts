export const STANDARD_DICE = [4, 6, 8, 10, 12, 20, 100] as const;

export const MAX_DICE_COUNT = 100;
export const MAX_SIDES = 10_000;
export const MAX_TERMS = 20;
const MAX_CONSTANT = 1_000_000;

export type KeepRule = {
  mode: 'kh' | 'kl';
  n: number;
};

export type DiceTerm =
  | {
      sign: 1 | -1;
      count: number;
      sides: number;
      keep?: KeepRule;
    }
  | {
      sign: 1 | -1;
      constant: number;
    };

export type RolledDie = {
  value: number;
  kept: boolean;
};

export type TermRoll = {
  label: string;
  sign: 1 | -1;
  dice?: RolledDie[];
  constant?: number;
  subtotal: number;
};

export type RollResult = {
  expression: string;
  total: number;
  terms: TermRoll[];
  minPossible: number;
  maxPossible: number;
  expectedAvg: number;
};

export type RollStats = {
  expression: string;
  minPossible: number;
  maxPossible: number;
  expectedAvg: number;
};

const ALLOWED_CHARS_RE = /^[0-9dDkKhHlL+\-\s]+$/;
const DICE_BODY_RE = /^(\d*)d(\d+)(?:(kh|kl)(\d+))?$/i;
const CONSTANT_BODY_RE = /^(\d+)$/;

export function formatTermLabel(term: DiceTerm): string {
  if ('constant' in term) {
    return String(term.constant);
  }
  const keepSuffix = term.keep ? `${term.keep.mode}${term.keep.n}` : '';
  return `${term.count}d${term.sides}${keepSuffix}`;
}

export function formatExpression(terms: readonly DiceTerm[]): string {
  return terms
    .map((term, index) => {
      const label = formatTermLabel(term);
      if (index === 0) {
        return term.sign === -1 ? `-${label}` : label;
      }
      return `${term.sign === -1 ? '-' : '+'}${label}`;
    })
    .join('');
}

export function parseDiceNotation(expr: string): DiceTerm[] | null {
  // The copy and the breakdown print the typographic minus sign (U+2212); read it as "-".
  const trimmed = expr.replace(/\u2212/g, '-').trim();
  if (!trimmed || !ALLOWED_CHARS_RE.test(trimmed)) {
    return null;
  }

  // Allow whitespace around + and -, but reject unexpected spaces inside a term.
  const normalized = trimmed.replace(/\s*([+-])\s*/g, '$1');
  if (/\s/.test(normalized) || normalized.endsWith('+') || normalized.endsWith('-')) {
    return null;
  }

  const terms: DiceTerm[] = [];
  let cursor = 0;

  while (cursor < normalized.length) {
    let sign: 1 | -1 = 1;
    const ch = normalized[cursor];
    if (ch === '+' || ch === '-') {
      sign = ch === '-' ? -1 : 1;
      cursor += 1;
      if (cursor >= normalized.length) return null;
      const next = normalized[cursor];
      if (next === '+' || next === '-') return null;
    } else if (cursor > 0) {
      return null;
    }

    let end = cursor;
    while (end < normalized.length && normalized[end] !== '+' && normalized[end] !== '-') {
      end += 1;
    }

    const body = normalized.slice(cursor, end);
    if (!body) return null;

    if (terms.length >= MAX_TERMS) {
      return null;
    }

    const diceMatch = DICE_BODY_RE.exec(body);
    if (diceMatch) {
      const count = diceMatch[1] === '' ? 1 : Number(diceMatch[1]);
      const sides = Number(diceMatch[2]);

      if (!Number.isInteger(count) || count < 1 || count > MAX_DICE_COUNT) {
        return null;
      }
      if (!Number.isInteger(sides) || sides < 2 || sides > MAX_SIDES) {
        return null;
      }

      if (diceMatch[3] && diceMatch[4] !== undefined) {
        const mode = diceMatch[3].toLowerCase() as 'kh' | 'kl';
        const n = Number(diceMatch[4]);
        if (!Number.isInteger(n) || n < 1 || n > count) {
          return null;
        }
        terms.push({ sign, count, sides, keep: { mode, n } });
      } else {
        terms.push({ sign, count, sides });
      }
    } else {
      const constMatch = CONSTANT_BODY_RE.exec(body);
      if (!constMatch) return null;
      const constant = Number(constMatch[1]);
      if (!Number.isSafeInteger(constant) || constant < 0 || constant > MAX_CONSTANT) {
        return null;
      }
      terms.push({ sign, constant });
    }

    cursor = end;
  }

  // A roll needs at least one die: a bare modifier such as "5" is not dice notation.
  return terms.some((term) => 'count' in term) ? terms : null;
}

/**
 * Exact expected value of the sum of the top `n` dice out of `count` i.i.d.
 * uniform dice on {1, ..., sides}.
 *
 * Uses E[sum of top n] = sum_{v=1}^{sides} E[min(Y_v, n)],
 * where Y_v ~ Binomial(count, q) with q = (sides - v + 1) / sides.
 */
function expectedKeepHighest(count: number, sides: number, n: number): number {
  if (n >= count) {
    return (count * (sides + 1)) / 2;
  }

  let total = 0;

  for (let v = 1; v <= sides; v += 1) {
    const q = (sides - v + 1) / sides;
    if (q >= 1) {
      total += n;
      continue;
    }

    if (q <= 0.5) {
      // E[min(Y, n)] = n - sum_{j=0}^{n-1} (n - j) * P(Y = j)
      const oneMinusQ = 1 - q;
      const ratio = q / oneMinusQ;
      let pmf = Math.pow(oneMinusQ, count);
      let deficit = 0;
      for (let j = 0; j < n; j += 1) {
        deficit += (n - j) * pmf;
        pmf *= ((count - j) / (j + 1)) * ratio;
      }
      total += n - deficit;
    } else {
      // Let Z = count - Y ~ Binomial(count, p) with p = 1 - q < 0.5.
      // E[min(Y, n)] = count * q - sum_{j=0}^{count - n - 1} (count - n - j) * P(Z = j)
      const p = 1 - q;
      const ratio = p / q;
      const limit = count - n;
      let pmf = Math.pow(q, count);
      let excess = 0;
      for (let j = 0; j < limit; j += 1) {
        excess += (limit - j) * pmf;
        pmf *= ((count - j) / (j + 1)) * ratio;
      }
      total += count * q - excess;
    }
  }

  return total;
}

export function expectedTermAverage(term: DiceTerm): number {
  if ('constant' in term) {
    return term.sign * term.constant;
  }

  if (!term.keep || term.keep.n >= term.count) {
    return term.sign * ((term.count * (term.sides + 1)) / 2);
  }

  const kh = expectedKeepHighest(term.count, term.sides, term.keep.n);
  const raw =
    term.keep.mode === 'kh' ? kh : term.keep.n * (term.sides + 1) - kh;
  return term.sign * raw;
}

export function computeRollStats(terms: readonly DiceTerm[]): RollStats {
  let minPossible = 0;
  let maxPossible = 0;
  let expectedAvg = 0;

  for (const term of terms) {
    if ('constant' in term) {
      const signed = term.sign * term.constant;
      minPossible += signed;
      maxPossible += signed;
      expectedAvg += signed;
    } else {
      const keptCount = term.keep ? term.keep.n : term.count;
      const rawMin = keptCount;
      const rawMax = keptCount * term.sides;
      if (term.sign === 1) {
        minPossible += rawMin;
        maxPossible += rawMax;
      } else {
        minPossible -= rawMax;
        maxPossible -= rawMin;
      }
      expectedAvg += expectedTermAverage(term);
    }
  }

  return {
    expression: formatExpression(terms),
    minPossible,
    maxPossible,
    expectedAvg,
  };
}

export function getExpressionStats(expr: string): RollStats | null {
  const terms = parseDiceNotation(expr);
  if (!terms) return null;
  return computeRollStats(terms);
}

/**
 * Rolls a single fair die in [1, sides].
 * Uses rejection sampling over Web Crypto Uint32 when no RNG is injected.
 */
export function rollDie(sides: number, rng?: () => number): number {
  if (!Number.isInteger(sides) || sides < 1 || sides > MAX_SIDES) {
    throw new RangeError(`Die sides must be an integer between 1 and ${MAX_SIDES}.`);
  }

  if (sides === 1) return 1;

  if (rng) {
    const sample = rng();
    const bounded = Number.isFinite(sample)
      ? Math.min(Math.max(sample, 0), 1 - Number.EPSILON)
      : 0;
    const value = Math.floor(bounded * sides) + 1;
    return Math.min(Math.max(value, 1), sides);
  }

  const cryptoObj = globalThis.crypto;
  if (!cryptoObj || typeof cryptoObj.getRandomValues !== 'function') {
    throw new Error('Cryptographically secure random generator is unavailable.');
  }

  const buffer = new Uint32Array(1);
  const range = 0x1_0000_0000;
  const limit = range - (range % sides);

  while (true) {
    cryptoObj.getRandomValues(buffer);
    const candidate = buffer[0];
    if (candidate < limit) {
      return (candidate % sides) + 1;
    }
  }
}

export function rollDice(expr: string, rng?: () => number): RollResult | null {
  const terms = parseDiceNotation(expr);
  if (!terms) return null;

  const stats = computeRollStats(terms);
  const termRolls: TermRoll[] = [];
  let total = 0;

  for (const term of terms) {
    const label = formatTermLabel(term);

    if ('constant' in term) {
      const subtotal = term.sign * term.constant;
      total += subtotal;
      termRolls.push({
        label,
        sign: term.sign,
        constant: term.constant,
        subtotal,
      });
      continue;
    }

    const values: number[] = [];
    for (let i = 0; i < term.count; i += 1) {
      values.push(rollDie(term.sides, rng));
    }

    const keepMask = new Array<boolean>(term.count).fill(true);
    if (term.keep && term.keep.n < term.count) {
      keepMask.fill(false);
      const indexed = values.map((value, index) => ({ value, index }));
      indexed.sort((a, b) =>
        term.keep!.mode === 'kh'
          ? b.value - a.value || a.index - b.index
          : a.value - b.value || a.index - b.index,
      );
      for (let i = 0; i < term.keep.n; i += 1) {
        keepMask[indexed[i].index] = true;
      }
    }

    let keptSum = 0;
    const dice: RolledDie[] = values.map((value, index) => {
      const kept = keepMask[index];
      if (kept) keptSum += value;
      return { value, kept };
    });

    const subtotal = term.sign * keptSum;
    total += subtotal;
    termRolls.push({
      label,
      sign: term.sign,
      dice,
      subtotal,
    });
  }

  return {
    expression: stats.expression,
    total,
    terms: termRolls,
    minPossible: stats.minPossible,
    maxPossible: stats.maxPossible,
    expectedAvg: stats.expectedAvg,
  };
}

export function formatAverage(value: number): string {
  const rounded = Math.round(value * 1000) / 1000;
  return Object.is(rounded, -0) ? '0' : String(rounded);
}

export function formatRollBreakdown(result: RollResult): string {
  return result.terms
    .map((term, index) => {
      const prefix = index === 0 ? (term.sign === -1 ? '−' : '') : term.sign === -1 ? ' − ' : ' + ';
      if (term.dice) {
        const diceList = term.dice
          .map((d) => (d.kept ? String(d.value) : `~${d.value}~`))
          .join(', ');
        return `${prefix}${term.label} [${diceList}]`;
      }
      return `${prefix}${term.constant ?? 0}`;
    })
    .join('');
}
