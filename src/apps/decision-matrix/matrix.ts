export const MAX_OPTIONS = 8;
export const MAX_CRITERIA = 10;
export const MAX_LABEL = 60;
export const MIN_WEIGHT = 1;
export const MAX_WEIGHT = 10;
export const MIN_SCORE = 0;
export const MAX_SCORE = 10;
// The share link must fit every matrix the form accepts: 10 criteria by 8 options with
// 60-character CJK names and long decimal scores encodes to about 7,100 characters.
export const MAX_HASH_LENGTH = 16384;

export type Criterion = {
  id: string;
  name: string;
  weight: number;
};

export type OptionRow = {
  id: string;
  name: string;
  scores: number[];
};

export type MatrixState = {
  criteria: Criterion[];
  options: OptionRow[];
};

export type RankedOption = {
  id: string;
  name: string;
  weightedTotal: number;
  maxPossible: number;
  pct: number;
  rank: number;
};

export type CsvHeaders = {
  option: string;
  total: string;
  pct: string;
};

function roundScore(value: number): number {
  return Math.round(value * 1e6) / 1e6;
}

/**
 * Computes weighted totals, percentages, descending sort order, and tie-aware ranks.
 */
export function scoreMatrix(state: MatrixState): RankedOption[] {
  const maxPossible = roundScore(
    state.criteria.reduce(
      (sum, criterion) =>
        sum + (Number.isFinite(criterion.weight) ? criterion.weight : 0) * MAX_SCORE,
      0,
    ),
  );

  const scored = state.options.map((option) => {
    const weightedTotal = roundScore(
      state.criteria.reduce((sum, criterion, index) => {
        const weight = Number.isFinite(criterion.weight) ? criterion.weight : 0;
        const rawScore = option.scores[index];
        const score = Number.isFinite(rawScore) ? rawScore : 0;
        return sum + weight * score;
      }, 0),
    );
    const pct = maxPossible > 0 ? (weightedTotal / maxPossible) * 100 : 0;
    return {
      id: option.id,
      name: option.name,
      weightedTotal,
      maxPossible,
      pct,
    };
  });

  scored.sort((a, b) => b.weightedTotal - a.weightedTotal);

  let prevTotal: number | null = null;
  let prevRank = 1;
  return scored.map((entry, index) => {
    const rank = prevTotal !== null && entry.weightedTotal === prevTotal ? prevRank : index + 1;
    prevTotal = entry.weightedTotal;
    prevRank = rank;
    return {
      ...entry,
      rank,
    };
  });
}

function encodeBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeBase64Url(encoded: string): string | null {
  if (!encoded || encoded.length % 4 === 1 || !/^[A-Za-z0-9\-_]+$/.test(encoded)) {
    return null;
  }
  const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  try {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasExactKeys(obj: Record<string, unknown>, allowed: readonly string[]): boolean {
  const keys = Object.keys(obj);
  return (
    keys.length === allowed.length &&
    allowed.every((key) => Object.prototype.hasOwnProperty.call(obj, key))
  );
}

/**
 * Cuts a name to MAX_LABEL UTF-16 units without leaving half of a surrogate pair behind,
 * which would otherwise encode as a broken character.
 */
function clipLabel(name: string): string {
  const clipped = name.slice(0, MAX_LABEL);
  const last = clipped.charCodeAt(clipped.length - 1);
  return last >= 0xd800 && last <= 0xdbff ? clipped.slice(0, -1) : clipped;
}

/**
 * Serializes a matrix state into a compact URL-safe base64url string containing only
 * allowlisted criteria and option fields.
 */
export function serializeMatrix(state: MatrixState): string {
  const payload = {
    criteria: state.criteria.slice(0, MAX_CRITERIA).map((criterion) => ({
      name: clipLabel(criterion.name),
      weight: criterion.weight,
    })),
    options: state.options.slice(0, MAX_OPTIONS).map((option) => ({
      name: clipLabel(option.name),
      scores: option.scores.slice(0, state.criteria.length),
    })),
  };
  return encodeBase64Url(JSON.stringify(payload));
}

/**
 * Parses and strictly validates a base64url hash payload (optional leading `#`).
 * Returns `null` for oversized, malformed, out-of-bounds, or non-allowlisted payloads.
 */
export function parseMatrix(hash: string): MatrixState | null {
  if (typeof hash !== 'string' || hash.length === 0 || hash.length > MAX_HASH_LENGTH) {
    return null;
  }
  const raw = hash.startsWith('#') ? hash.slice(1) : hash;
  if (raw.length === 0 || raw.length > MAX_HASH_LENGTH) {
    return null;
  }

  const json = decodeBase64Url(raw);
  if (json === null) {
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return null;
  }

  if (!isPlainObject(parsed) || !hasExactKeys(parsed, ['criteria', 'options'])) {
    return null;
  }

  const rawCriteria = parsed.criteria;
  const rawOptions = parsed.options;
  if (
    !Array.isArray(rawCriteria) ||
    rawCriteria.length < 1 ||
    rawCriteria.length > MAX_CRITERIA ||
    !Array.isArray(rawOptions) ||
    rawOptions.length < 1 ||
    rawOptions.length > MAX_OPTIONS
  ) {
    return null;
  }

  const criteria: Criterion[] = [];
  for (let i = 0; i < rawCriteria.length; i += 1) {
    const item = rawCriteria[i];
    if (!isPlainObject(item) || !hasExactKeys(item, ['name', 'weight'])) {
      return null;
    }
    if (
      typeof item.name !== 'string' ||
      item.name.length > MAX_LABEL ||
      typeof item.weight !== 'number' ||
      !Number.isFinite(item.weight) ||
      item.weight < MIN_WEIGHT ||
      item.weight > MAX_WEIGHT
    ) {
      return null;
    }
    criteria.push({
      id: `c${i + 1}`,
      name: item.name,
      weight: item.weight,
    });
  }

  const options: OptionRow[] = [];
  for (let i = 0; i < rawOptions.length; i += 1) {
    const item = rawOptions[i];
    if (!isPlainObject(item) || !hasExactKeys(item, ['name', 'scores'])) {
      return null;
    }
    if (
      typeof item.name !== 'string' ||
      item.name.length > MAX_LABEL ||
      !Array.isArray(item.scores) ||
      item.scores.length !== criteria.length
    ) {
      return null;
    }
    const scores: number[] = [];
    for (let j = 0; j < item.scores.length; j += 1) {
      const score = item.scores[j];
      if (
        typeof score !== 'number' ||
        !Number.isFinite(score) ||
        score < MIN_SCORE ||
        score > MAX_SCORE
      ) {
        return null;
      }
      scores.push(score);
    }
    options.push({
      id: `o${i + 1}`,
      name: item.name,
      scores,
    });
  }

  return { criteria, options };
}

/**
 * Spreadsheets run a cell that starts with = + - @ (or a tab or carriage return) as a formula.
 * Names can arrive through a shared link, so such cells get a leading apostrophe.
 */
function neutralizeFormula(value: string): string {
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
}

function escapeCsvCell(value: string): string {
  const safe = neutralizeFormula(value);
  if (/[",\r\n]/.test(safe)) {
    return '"' + safe.replace(/"/g, '""') + '"';
  }
  return safe;
}

/**
 * Builds an RFC 4180 CSV export sorted in ranked order.
 */
export function buildMatrixCsv(
  state: MatrixState,
  ranked: RankedOption[],
  headers: CsvHeaders,
): string {
  const optionMap = new Map<string, OptionRow>();
  for (const option of state.options) {
    optionMap.set(option.id, option);
  }

  const headerRow = [
    headers.option,
    ...state.criteria.map((criterion) => `${criterion.name} (${criterion.weight})`),
    headers.total,
    headers.pct,
  ];

  const rows = ranked.map((entry) => {
    const option = optionMap.get(entry.id);
    const scores = state.criteria.map((_, index) => String(option?.scores[index] ?? 0));
    return [
      entry.name,
      ...scores,
      `${entry.weightedTotal} / ${entry.maxPossible}`,
      `${entry.pct.toFixed(1)}%`,
    ];
  });

  return [headerRow, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}

/**
 * Generates the next unused sequential ID with the given prefix.
 */
export function nextMatrixId(prefix: string, existingIds: Iterable<string>): string {
  const used = new Set(existingIds);
  let index = 1;
  while (used.has(`${prefix}${index}`)) {
    index += 1;
  }
  return `${prefix}${index}`;
}
