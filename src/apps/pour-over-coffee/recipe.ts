export const DEFAULT_DOSE = 20;
export const DEFAULT_RATIO = 16;
export const DEFAULT_STARTS = [0, 45, 90, 135] as const;
export const MAX_TIMING_SECONDS = 600;
export const MAX_HASH_LENGTH = 80;
export const DRAW_BUFFER_SECONDS = 45;

export type PourTimings = readonly [number, number, number, number];
export type PourOverSettings = {
  grams: number;
  ratio: number;
  starts: PourTimings;
};

export const DEFAULT_SETTINGS: PourOverSettings = {
  grams: DEFAULT_DOSE,
  ratio: DEFAULT_RATIO,
  starts: DEFAULT_STARTS,
};

export function recipe(grams: number, ratio: number) {
  if (!(grams >= 5 && grams <= 100 && ratio >= 10 && ratio <= 22)) return null;
  // Trim binary float noise before rounding: 8.2 × 12.5 is 102.49999999999999 and must give 103.
  const total = Math.round(Number((grams * ratio).toFixed(6)));
  return [Math.round(grams * 3), Math.round(total / 2), Math.round(total * 0.75), total];
}

export function isValidTimings(starts: readonly number[]): starts is PourTimings {
  return (
    starts.length === 4 &&
    starts.every((s) => Number.isInteger(s) && s >= 0 && s <= MAX_TIMING_SECONDS) &&
    starts[0] === 0 &&
    starts[0] < starts[1] &&
    starts[1] < starts[2] &&
    starts[2] < starts[3]
  );
}

export function brewDurationMs(starts: PourTimings): number {
  return (starts[3] + DRAW_BUFFER_SECONDS) * 1000;
}

/** Serialize only dose, ratio and four pour timestamps. Returns '' when out of range. */
export function serializeRecipe(grams: number, ratio: number, starts: PourTimings): string {
  if (!recipe(grams, ratio) || !isValidTimings(starts)) return '';
  const roundedGrams = Number(grams.toFixed(1));
  const roundedRatio = Number(ratio.toFixed(1));
  if (!recipe(roundedGrams, roundedRatio)) return '';
  return [roundedGrams, roundedRatio, ...starts].join(',');
}

/** Strictly parse a `#<hash>` fragment (without the leading `#`). Rejects any extra or invalid fields. */
export function parseRecipeHash(hash: string): PourOverSettings | null {
  if (typeof hash !== 'string' || !hash || hash.length > MAX_HASH_LENGTH) return null;
  const fields = hash.split(',');
  if (fields.length !== 6) return null;
  const [rawGrams, rawRatio, ...rawStarts] = fields;
  if (!/^(?:0|[1-9]\d*)(?:\.\d)?$/.test(rawGrams)) return null;
  if (!/^(?:0|[1-9]\d*)(?:\.(?:0|5))?$/.test(rawRatio)) return null;
  if (!rawStarts.every((part) => /^(?:0|[1-9]\d{0,2})$/.test(part))) return null;

  const grams = Number(rawGrams);
  const ratio = Number(rawRatio);
  const starts = rawStarts.map(Number);
  if (!recipe(grams, ratio) || !isValidTimings(starts)) return null;
  return { grams, ratio, starts };
}

/** Empty fragment selects defaults; invalid fragment selects defaults with `invalid: true`. */
export function stateFromHash(hash: string): { settings: PourOverSettings; invalid: boolean } {
  if (!hash) return { settings: DEFAULT_SETTINGS, invalid: false };
  const parsed = parseRecipeHash(hash);
  return parsed ? { settings: parsed, invalid: false } : { settings: DEFAULT_SETTINGS, invalid: true };
}
