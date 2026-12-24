import type { CsvLayout } from '../../lib/i18n/format';

export type FtpMode = 'direct' | 'test20' | 'ramp' | 'test8';
export type WeightUnit = 'kg' | 'lb';
export type FitnessCategory = 'novice' | 'fair' | 'moderate' | 'good' | 'veryGood' | 'exceptional';

export type ZoneId = 'z1' | 'z2' | 'z3' | 'z4' | 'z5' | 'z6' | 'z7';

export type FtpErrorCode = 'power_required' | 'power_range' | 'weight_required' | 'weight_range';

export type FtpInput = {
  mode: FtpMode;
  power: number;
  weight: number;
  weightUnit: WeightUnit;
};

export type PowerZone = {
  id: ZoneId;
  code: 'Z1' | 'Z2' | 'Z3' | 'Z4' | 'Z5' | 'Z6' | 'Z7';
  minPct: number;
  maxPct: number | null;
  minWatts: number;
  maxWatts: number | null;
  minWkg: number;
  maxWkg: number | null;
  lthrPctLabel: string;
  barColor: string;
};

export type SweetSpotRange = {
  minPct: number;
  maxPct: number;
  minWatts: number;
  maxWatts: number;
  minWkg: number;
  maxWkg: number;
};

export type FtpResult = {
  mode: FtpMode;
  factor: number;
  inputPower: number;
  ftpWatts: number;
  exactFtpWatts: number;
  weightKg: number;
  weightLb: number;
  wattsPerKg: number;
  category: FitnessCategory;
  sweetSpot: SweetSpotRange;
  zones: PowerZone[];
};

export type FtpCalculation = { ok: true; value: FtpResult } | { ok: false; error: FtpErrorCode };

export type CsvZoneLabels = {
  headerZone: string;
  headerName: string;
  headerPctFtp: string;
  headerWatts: string;
  headerWkg: string;
  headerLthr: string;
  zoneNames: Record<ZoneId, string>;
  notApplicable: string;
  unitW: string;
  unitWkg: string;
};

export const KG_PER_LB = 0.45359237;
export const MIN_POWER_W = 50;
export const MAX_POWER_W = 2000;
export const MIN_WEIGHT_KG = 25;
export const MAX_WEIGHT_KG = 250;

export const MODE_FACTORS: Record<FtpMode, number> = {
  direct: 1,
  test20: 0.95,
  ramp: 0.75,
  test8: 0.9,
};

export const DEFAULT_FTP_INPUT: FtpInput = {
  mode: 'direct',
  power: 250,
  weight: 75,
  weightUnit: 'kg',
};

type ZoneSpec = {
  id: ZoneId;
  code: PowerZone['code'];
  minPct: number;
  maxPct: number | null;
  lthrPctLabel: string;
  barColor: string;
};

export const COGGAN_ZONE_SPECS: readonly ZoneSpec[] = [
  { id: 'z1', code: 'Z1', minPct: 0, maxPct: 0.55, lthrPctLabel: '< 68%', barColor: '#64748b' },
  { id: 'z2', code: 'Z2', minPct: 0.56, maxPct: 0.75, lthrPctLabel: '69–83%', barColor: '#3b82f6' },
  { id: 'z3', code: 'Z3', minPct: 0.76, maxPct: 0.9, lthrPctLabel: '84–94%', barColor: '#10b981' },
  { id: 'z4', code: 'Z4', minPct: 0.91, maxPct: 1.05, lthrPctLabel: '95–105%', barColor: '#eab308' },
  { id: 'z5', code: 'Z5', minPct: 1.06, maxPct: 1.2, lthrPctLabel: '> 106%', barColor: '#f97316' },
  { id: 'z6', code: 'Z6', minPct: 1.21, maxPct: 1.5, lthrPctLabel: '', barColor: '#ef4444' },
  { id: 'z7', code: 'Z7', minPct: 1.5, maxPct: null, lthrPctLabel: '', barColor: '#a855f7' },
];

export const SWEET_SPOT_MIN_PCT = 0.88;
export const SWEET_SPOT_MAX_PCT = 0.94;
export const VISUAL_MAX_PCT = 1.8;

export function toKg(weight: number, unit: WeightUnit): number {
  return unit === 'lb' ? weight * KG_PER_LB : weight;
}

export function fromKg(weightKg: number, unit: WeightUnit): number {
  return unit === 'lb' ? weightKg / KG_PER_LB : weightKg;
}

export function classifyWattsPerKg(wkg: number): FitnessCategory {
  if (wkg < 2.0) return 'novice';
  if (wkg < 2.5) return 'fair';
  if (wkg < 3.2) return 'moderate';
  if (wkg < 3.9) return 'good';
  if (wkg < 4.6) return 'veryGood';
  return 'exceptional';
}

function roundTwo(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Accepted body weight range in the given unit, to one decimal as the error message states it. */
export function weightBounds(unit: WeightUnit): { min: number; max: number } {
  const inUnit = (kg: number) => Math.round(fromKg(kg, unit) * 10) / 10;
  return { min: inUnit(MIN_WEIGHT_KG), max: inUnit(MAX_WEIGHT_KG) };
}

export function calculateFtpZones(input: FtpInput): FtpCalculation {
  if (!Number.isFinite(input.power)) {
    return { ok: false, error: 'power_required' };
  }
  if (input.power < MIN_POWER_W || input.power > MAX_POWER_W) {
    return { ok: false, error: 'power_range' };
  }

  if (!Number.isFinite(input.weight)) {
    return { ok: false, error: 'weight_required' };
  }
  const weightKg = toKg(input.weight, input.weightUnit);
  const bounds = weightBounds(input.weightUnit);
  if (input.weight < bounds.min || input.weight > bounds.max) {
    return { ok: false, error: 'weight_range' };
  }

  const factor = MODE_FACTORS[input.mode];
  const exactFtpWatts = input.power * factor;
  const ftpWatts = Math.round(exactFtpWatts);
  const weightLb = fromKg(weightKg, 'lb');
  const wattsPerKg = roundTwo(ftpWatts / weightKg);

  // Each zone starts 1 W above the previous one, so every whole watt belongs to exactly one zone.
  // The open top zone reads "> X W", so it keeps the previous maximum as X.
  let previousMax = 0;
  const zones: PowerZone[] = COGGAN_ZONE_SPECS.map((spec) => {
    const maxWatts = spec.maxPct === null ? null : Math.round(ftpWatts * spec.maxPct);
    let minWatts = 0;
    if (maxWatts === null) minWatts = previousMax;
    else if (spec.minPct > 0) minWatts = previousMax + 1;
    if (maxWatts !== null) previousMax = maxWatts;
    const minWkg = roundTwo(minWatts / weightKg);
    const maxWkg = maxWatts === null ? null : roundTwo(maxWatts / weightKg);

    return {
      id: spec.id,
      code: spec.code,
      minPct: spec.minPct,
      maxPct: spec.maxPct,
      minWatts,
      maxWatts,
      minWkg,
      maxWkg,
      lthrPctLabel: spec.lthrPctLabel,
      barColor: spec.barColor,
    };
  });

  const sweetSpot: SweetSpotRange = {
    minPct: SWEET_SPOT_MIN_PCT,
    maxPct: SWEET_SPOT_MAX_PCT,
    minWatts: Math.round(ftpWatts * SWEET_SPOT_MIN_PCT),
    maxWatts: Math.round(ftpWatts * SWEET_SPOT_MAX_PCT),
    minWkg: roundTwo((ftpWatts * SWEET_SPOT_MIN_PCT) / weightKg),
    maxWkg: roundTwo((ftpWatts * SWEET_SPOT_MAX_PCT) / weightKg),
  };

  return {
    ok: true,
    value: {
      mode: input.mode,
      factor,
      inputPower: input.power,
      ftpWatts,
      exactFtpWatts,
      weightKg,
      weightLb,
      wattsPerKg,
      // Classify the two-decimal value on screen, so "3.20 W/kg" never shows the band below 3.2.
      category: classifyWattsPerKg(wattsPerKg),
      sweetSpot,
      zones,
    },
  };
}

export function formatPctRange(zone: Pick<PowerZone, 'minPct' | 'maxPct'>): string {
  if (zone.minPct === 0 && zone.maxPct !== null) {
    return `< ${Math.round(zone.maxPct * 100)}%`;
  }
  if (zone.maxPct === null) {
    return `> ${Math.round(zone.minPct * 100)}%`;
  }
  return `${Math.round(zone.minPct * 100)}%–${Math.round(zone.maxPct * 100)}%`;
}

export function escapeCsvField(field: string, delimiter = ','): string {
  if (field.includes(delimiter) || /["\r\n]/.test(field)) {
    return `"${field.replaceAll('"', '""')}"`;
  }
  return field;
}

export function zonesToCsv(
  result: FtpResult,
  labels: CsvZoneLabels,
  layout: CsvLayout = { delimiter: ',', decimal: '.' },
): string {
  const fixed = (value: number) => value.toFixed(2).replace('.', layout.decimal);
  const toRow = (cells: string[]) =>
    cells.map((cell) => escapeCsvField(cell, layout.delimiter)).join(layout.delimiter);

  const header = toRow([
    labels.headerZone,
    labels.headerName,
    labels.headerPctFtp,
    labels.headerWatts,
    labels.headerWkg,
    labels.headerLthr,
  ]);

  const rows = result.zones.map((zone) => {
    const pctText = formatPctRange(zone);
    const wattsText =
      zone.minPct === 0 && zone.maxWatts !== null
        ? `≤ ${zone.maxWatts} ${labels.unitW}`
        : zone.maxWatts === null
          ? `> ${zone.minWatts} ${labels.unitW}`
          : `${zone.minWatts}–${zone.maxWatts} ${labels.unitW}`;

    const wkgText =
      zone.minPct === 0 && zone.maxWkg !== null
        ? `≤ ${fixed(zone.maxWkg)} ${labels.unitWkg}`
        : zone.maxWkg === null
          ? `> ${fixed(zone.minWkg)} ${labels.unitWkg}`
          : `${fixed(zone.minWkg)}–${fixed(zone.maxWkg)} ${labels.unitWkg}`;

    const lthrText = zone.lthrPctLabel || labels.notApplicable;

    return toRow([zone.code, labels.zoneNames[zone.id], pctText, wattsText, wkgText, lthrText]);
  });

  return [header, ...rows].join('\r\n');
}
