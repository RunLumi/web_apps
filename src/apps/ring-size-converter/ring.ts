export type RingSizeEntry = {
  us: number;
  uk: string;
  eu: number;
  jp: number;
  circumferenceMm: number;
  insideDiameterMm: number;
};

// Limits are the chart ends (US 3 and US 13) plus about a quarter of a full US size (about
// 0.2 mm of diameter), so a measurement outside the chart is rejected instead of being
// reported as the first or last size.
export const MIN_DIAMETER_MM = 13.9;
export const MAX_DIAMETER_MM = 22.4;
export const MIN_CIRCUMFERENCE_MM = 43.5;
export const MAX_CIRCUMFERENCE_MM = 70.4;

const RAW_RING_SIZES: readonly Omit<RingSizeEntry, 'insideDiameterMm'>[] = [
  { us: 3, uk: 'F', eu: 44, jp: 4, circumferenceMm: 44.2 },
  { us: 3.5, uk: 'G', eu: 46, jp: 5, circumferenceMm: 45.5 },
  { us: 4, uk: 'H', eu: 47, jp: 7, circumferenceMm: 46.8 },
  { us: 4.5, uk: 'I', eu: 48, jp: 8, circumferenceMm: 48.0 },
  { us: 5, uk: 'J 1/2', eu: 49, jp: 9, circumferenceMm: 49.3 },
  { us: 5.5, uk: 'K 1/2', eu: 51, jp: 10, circumferenceMm: 50.6 },
  { us: 6, uk: 'L 1/2', eu: 52, jp: 12, circumferenceMm: 51.9 },
  { us: 6.5, uk: 'M 1/2', eu: 53, jp: 13, circumferenceMm: 53.1 },
  { us: 7, uk: 'N 1/2', eu: 54, jp: 14, circumferenceMm: 54.4 },
  { us: 7.5, uk: 'O 1/2', eu: 56, jp: 15, circumferenceMm: 55.7 },
  { us: 8, uk: 'P 1/2', eu: 57, jp: 16, circumferenceMm: 57.0 },
  { us: 8.5, uk: 'Q 1/2', eu: 58, jp: 17, circumferenceMm: 58.3 },
  { us: 9, uk: 'R 1/2', eu: 60, jp: 18, circumferenceMm: 59.5 },
  { us: 9.5, uk: 'S 1/2', eu: 61, jp: 19, circumferenceMm: 60.8 },
  { us: 10, uk: 'T 1/2', eu: 62, jp: 20, circumferenceMm: 62.1 },
  { us: 10.5, uk: 'U 1/2', eu: 63, jp: 22, circumferenceMm: 63.4 },
  { us: 11, uk: 'V 1/2', eu: 65, jp: 23, circumferenceMm: 64.6 },
  { us: 11.5, uk: 'W 1/2', eu: 66, jp: 24, circumferenceMm: 65.9 },
  { us: 12, uk: 'Y', eu: 67, jp: 25, circumferenceMm: 67.2 },
  { us: 12.5, uk: 'Z', eu: 69, jp: 26, circumferenceMm: 68.5 },
  { us: 13, uk: 'Z+1', eu: 70, jp: 27, circumferenceMm: 69.7 },
];

export const RING_SIZES: readonly RingSizeEntry[] = RAW_RING_SIZES.map((entry) => ({
  ...entry,
  insideDiameterMm: entry.circumferenceMm / Math.PI,
}));

export function diameterToCircumference(diameterMm: number): number {
  return diameterMm * Math.PI;
}

export function circumferenceToDiameter(circMm: number): number {
  return circMm / Math.PI;
}

export function findClosestByDiameter(diameterMm: number): RingSizeEntry | null {
  if (!Number.isFinite(diameterMm) || diameterMm < MIN_DIAMETER_MM || diameterMm > MAX_DIAMETER_MM) {
    return null;
  }
  let closest = RING_SIZES[0];
  let minDiff = Math.abs(closest.insideDiameterMm - diameterMm);
  for (let i = 1; i < RING_SIZES.length; i += 1) {
    const candidate = RING_SIZES[i];
    const diff = Math.abs(candidate.insideDiameterMm - diameterMm);
    if (diff < minDiff) {
      closest = candidate;
      minDiff = diff;
    }
  }
  return closest;
}

export function findClosestByCircumference(circMm: number): RingSizeEntry | null {
  if (!Number.isFinite(circMm) || circMm < MIN_CIRCUMFERENCE_MM || circMm > MAX_CIRCUMFERENCE_MM) {
    return null;
  }
  let closest = RING_SIZES[0];
  let minDiff = Math.abs(closest.circumferenceMm - circMm);
  for (let i = 1; i < RING_SIZES.length; i += 1) {
    const candidate = RING_SIZES[i];
    const diff = Math.abs(candidate.circumferenceMm - circMm);
    if (diff < minDiff) {
      closest = candidate;
      minDiff = diff;
    }
  }
  return closest;
}

export function findByUsSize(us: number): RingSizeEntry | null {
  if (!Number.isFinite(us)) return null;
  return RING_SIZES.find((entry) => entry.us === us) ?? null;
}

export type LookupMode = 'diameter' | 'circumference' | 'us';

// What the user last entered. Switching the lookup mode only changes how this is shown, so the
// typed value and the matched size survive a round trip between modes.
export type Measurement =
  { kind: 'diameter' | 'circumference'; text: string } | { kind: 'us'; us: number };

export const DEFAULT_US_SIZE = 7;

export function parseMeasurement(text: string): number {
  return text.trim() === '' ? Number.NaN : Number(text);
}

export function measurementText(source: Measurement, target: 'diameter' | 'circumference'): string {
  if (source.kind === 'us') {
    const entry = findByUsSize(source.us);
    if (!entry) return '';
    const mm = target === 'diameter' ? entry.insideDiameterMm : entry.circumferenceMm;
    return mm.toFixed(1);
  }
  if (source.kind === target) return source.text;
  const value = parseMeasurement(source.text);
  if (!Number.isFinite(value)) return '';
  const converted =
    target === 'diameter' ? circumferenceToDiameter(value) : diameterToCircumference(value);
  return converted.toFixed(2);
}

export function matchForMode(source: Measurement, mode: LookupMode): RingSizeEntry | null {
  const matched =
    source.kind === 'us'
      ? findByUsSize(source.us)
      : source.kind === 'diameter'
        ? findClosestByDiameter(parseMeasurement(source.text))
        : findClosestByCircumference(parseMeasurement(source.text));
  if (mode !== 'us') return matched;
  return matched ?? findByUsSize(DEFAULT_US_SIZE);
}
