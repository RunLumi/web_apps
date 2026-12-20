export type UnitSystem = 'imperial' | 'metric';
export type RoomMode = 'room' | 'walls';
export type SurfacePresetId =
  | 'smooth'
  | 'light_texture'
  | 'heavy_texture'
  | 'bare_drywall'
  | 'masonry'
  | 'custom';

export type ContainerId = 'large' | 'medium' | 'small';

export interface WallSegment {
  id: string;
  label: string;
  width: number;
  height: number;
}

export interface ContainerPrices {
  large: number;
  medium: number;
  small: number;
}

export interface ContainerSpec {
  id: ContainerId;
  /** Size in gallons (imperial) or liters (metric). */
  volume: number;
  /** Integer count of the smallest container unit. */
  units: number;
  /** Unit price in user currency. */
  price: number;
}

export interface ContainerMixItem {
  id: ContainerId;
  volume: number;
  count: number;
  unitPrice: number;
  subtotal: number;
}

export interface ContainerMixResult {
  items: ContainerMixItem[];
  totalVolume: number;
  leftoverVolume: number;
  totalCans: number;
  totalCost: number;
}

export interface PaintInput {
  units: UnitSystem;
  mode: RoomMode;
  length: number;
  width: number;
  height: number;
  includeCeiling: boolean;
  walls: WallSegment[];
  doors: number;
  doorArea: number;
  windows: number;
  windowArea: number;
  customCutout: number;
  surface: SurfacePresetId;
  customCoverage: number;
  coats: number;
  includePrimer: boolean;
  primerCoverage: number;
  wastePct: number;
  prices: ContainerPrices;
}

export type PaintErrorCode =
  | 'invalid_room_dimensions'
  | 'invalid_walls'
  | 'invalid_deductions'
  | 'deductions_exceed_area'
  | 'invalid_coverage'
  | 'invalid_coats'
  | 'invalid_primer_coverage'
  | 'invalid_waste'
  | 'invalid_prices';

export interface PaintCalculation {
  units: UnitSystem;
  mode: RoomMode;
  wallBreakdown: { label: string; width: number; height: number; area: number }[];
  grossWallArea: number;
  doorDeductionArea: number;
  windowDeductionArea: number;
  customCutoutArea: number;
  totalDeductions: number;
  netWallArea: number;
  ceilingArea: number;
  totalPaintableArea: number;
  /** Single-coat equivalent area in the other unit system. */
  totalPaintableAreaAlt: number;
  coats: number;
  coatedArea: number;
  wastePct: number;
  totalAreaWithBuffer: number;
  coverageRate: number;
  /** Required paint volume in gal (imperial) or L (metric). */
  paintVolume: number;
  /** Required paint volume converted to the other unit system. */
  paintVolumeAlt: number;
  /** Exact rounded-up US quarts (imperial) or liters (metric). */
  smallestUnitsNeeded: number;
  paintMix: ContainerMixResult;
  includePrimer: boolean;
  primerCoverage: number;
  primerArea: number;
  primerVolume: number;
  primerVolumeAlt: number;
  primerMix: ContainerMixResult | null;
}

export type PaintResult =
  | { ok: true; data: PaintCalculation }
  | { ok: false; error: PaintErrorCode };

export const METERS_PER_FOOT = 0.3048;
export const SQ_M_PER_SQ_FT = METERS_PER_FOOT * METERS_PER_FOOT;
export const SQ_FT_PER_SQ_M = 1 / SQ_M_PER_SQ_FT;
export const LITERS_PER_GALLON = 3.785411784;
export const QUARTS_PER_GALLON = 4;

export const STANDARD_DOOR_SQ_FT = 21;
export const STANDARD_DOOR_SQ_M = 1.95;
export const STANDARD_WINDOW_SQ_FT = 15;
export const STANDARD_WINDOW_SQ_M = 1.4;

export const MAX_WALLS = 50;
export const MAX_DIMENSION_FT = 500;
export const MAX_DIMENSION_M = 150;
export const MAX_CUTOUT_SQ_FT = 50000;
export const MAX_CUTOUT_SQ_M = 5000;
export const MAX_OPENINGS = 100;
export const MAX_COATS = 4;
export const MAX_WASTE_PCT = 25;
export const MAX_COVERAGE_IMPERIAL = 1000;
export const MAX_COVERAGE_METRIC = 25;
export const MAX_PRICE = 10000;

export const SURFACE_COVERAGE_PRESETS: Record<
  Exclude<SurfacePresetId, 'custom'>,
  { imperial: number; metric: number }
> = {
  smooth: { imperial: 400, metric: 9.8 },
  light_texture: { imperial: 350, metric: 8.6 },
  heavy_texture: { imperial: 275, metric: 6.75 },
  bare_drywall: { imperial: 300, metric: 7.4 },
  masonry: { imperial: 225, metric: 5.5 },
};

export const DEFAULT_PRIMER_COVERAGE: Record<UnitSystem, number> = {
  imperial: 300,
  metric: 7.4,
};

export const DEFAULT_CONTAINER_PRICES: Record<UnitSystem, ContainerPrices> = {
  imperial: { large: 185, medium: 42, small: 16 },
  metric: { large: 150, medium: 48, small: 14 },
};

export const CONTAINER_VOLUMES: Record<UnitSystem, Record<ContainerId, number>> = {
  imperial: { large: 5, medium: 1, small: 0.25 },
  metric: { large: 18, medium: 5, small: 1 },
};

export const DEFAULT_PAINT_INPUT: PaintInput = {
  units: 'imperial',
  mode: 'room',
  length: 12,
  width: 14,
  height: 9,
  includeCeiling: false,
  walls: [
    { id: 'wall-1', label: '1', width: 12, height: 9 },
    { id: 'wall-2', label: '2', width: 14, height: 9 },
  ],
  doors: 1,
  doorArea: STANDARD_DOOR_SQ_FT,
  windows: 2,
  windowArea: STANDARD_WINDOW_SQ_FT,
  customCutout: 0,
  surface: 'smooth',
  customCoverage: 400,
  coats: 2,
  includePrimer: false,
  primerCoverage: DEFAULT_PRIMER_COVERAGE.imperial,
  wastePct: 10,
  prices: { ...DEFAULT_CONTAINER_PRICES.imperial },
};

export function getCoverageRate(
  units: UnitSystem,
  surface: SurfacePresetId,
  customCoverage: number,
): number {
  if (surface === 'custom') return customCoverage;
  return SURFACE_COVERAGE_PRESETS[surface][units];
}

export function getContainerSpecs(units: UnitSystem, prices: ContainerPrices): ContainerSpec[] {
  const vols = CONTAINER_VOLUMES[units];
  const smallVol = vols.small;
  return [
    {
      id: 'large',
      volume: vols.large,
      units: Math.round(vols.large / smallVol),
      price: prices.large,
    },
    {
      id: 'medium',
      volume: vols.medium,
      units: Math.round(vols.medium / smallVol),
      price: prices.medium,
    },
    {
      id: 'small',
      volume: vols.small,
      units: 1,
      price: prices.small,
    },
  ];
}

export function convertLength(value: number, to: UnitSystem): number {
  const factor = to === 'metric' ? METERS_PER_FOOT : 1 / METERS_PER_FOOT;
  return Math.round(value * factor * 100) / 100;
}

export function convertArea(value: number, to: UnitSystem): number {
  const factor = to === 'metric' ? SQ_M_PER_SQ_FT : SQ_FT_PER_SQ_M;
  return Math.round(value * factor * 100) / 100;
}

export function convertCoverage(value: number, to: UnitSystem): number {
  const factor =
    to === 'metric'
      ? SQ_M_PER_SQ_FT / LITERS_PER_GALLON
      : LITERS_PER_GALLON / SQ_M_PER_SQ_FT;
  return Math.round(value * factor * 100) / 100;
}

function isPositiveFinite(n: number, max: number): boolean {
  return Number.isFinite(n) && n > 0 && n <= max;
}

function isNonNegativeFinite(n: number, max: number): boolean {
  return Number.isFinite(n) && n >= 0 && n <= max;
}

function isWholeInRange(n: number, min: number, max: number): boolean {
  return Number.isFinite(n) && Number.isInteger(n) && n >= min && n <= max;
}

interface DpEntry {
  costCents: number;
  totalUnits: number;
  totalCans: number;
  counts: [number, number, number];
}

/**
 * Exact optimal container mixer minimizing:
 *  1. total cost (or leftover volume when `optimizeFor === 'leftover'`)
 *  2. leftover volume (in smallest container units)
 *  3. total number of cans
 */
export function optimizeContainerMix(
  requiredVolume: number,
  specs: ContainerSpec[],
  optimizeFor: 'cost' | 'leftover' = 'cost',
): ContainerMixResult {
  const smallVol = specs[2].volume;
  if (!Number.isFinite(requiredVolume) || requiredVolume <= 0) {
    return {
      items: specs.map((spec) => ({
        id: spec.id,
        volume: spec.volume,
        count: 0,
        unitPrice: spec.price,
        subtotal: 0,
      })),
      totalVolume: 0,
      leftoverVolume: 0,
      totalCans: 0,
      totalCost: 0,
    };
  }

  // Subtract tiny epsilon so floating point noise (e.g. 2.0000000000000004) never adds an extra can.
  const targetUnits = Math.max(1, Math.ceil(requiredVolume / smallVol - 1e-9));
  const maxUnitSize = Math.max(specs[0].units, specs[1].units, specs[2].units);

  // For extremely large jobs, peel off guaranteed base large containers so DP stays fast & bounded.
  const maxDpUnits = 2000;
  let baseLargeCount = 0;
  let remainingTarget = targetUnits;
  if (targetUnits > maxDpUnits && optimizeFor === 'cost') {
    const costPerUnit0 = specs[0].price / specs[0].units;
    const costPerUnit1 = specs[1].price / specs[1].units;
    const costPerUnit2 = specs[2].price / specs[2].units;
    if (costPerUnit0 <= costPerUnit1 && costPerUnit0 <= costPerUnit2) {
      baseLargeCount = Math.floor((targetUnits - maxDpUnits) / specs[0].units);
      remainingTarget = targetUnits - baseLargeCount * specs[0].units;
    }
  } else if (targetUnits > maxDpUnits && optimizeFor === 'leftover') {
    baseLargeCount = Math.floor((targetUnits - maxDpUnits) / specs[0].units);
    remainingTarget = targetUnits - baseLargeCount * specs[0].units;
  }

  const limit = remainingTarget + maxUnitSize;
  const priceCents = specs.map((s) => Math.round(s.price * 100)) as [number, number, number];
  const sizes = specs.map((s) => s.units) as [number, number, number];

  const dp: (DpEntry | null)[] = new Array(limit + 1).fill(null);
  dp[0] = { costCents: 0, totalUnits: 0, totalCans: 0, counts: [0, 0, 0] };

  for (let u = 0; u <= limit; u++) {
    const cur = dp[u];
    if (!cur) continue;
    for (let i = 0; i < 3; i++) {
      const nextU = u + sizes[i];
      if (nextU > limit) continue;
      const nextCost = cur.costCents + priceCents[i];
      const nextCans = cur.totalCans + 1;
      const existing = dp[nextU];
      const isBetter =
        !existing ||
        (optimizeFor === 'cost'
          ? nextCost < existing.costCents ||
            (nextCost === existing.costCents && nextCans < existing.totalCans)
          : nextCans < existing.totalCans ||
            (nextCans === existing.totalCans && nextCost < existing.costCents));

      if (isBetter) {
        const nextCounts: [number, number, number] = [cur.counts[0], cur.counts[1], cur.counts[2]];
        nextCounts[i] += 1;
        dp[nextU] = {
          costCents: nextCost,
          totalUnits: nextU,
          totalCans: nextCans,
          counts: nextCounts,
        };
      }
    }
  }

  let best: DpEntry | null = null;
  for (let u = remainingTarget; u <= limit; u++) {
    const candidate = dp[u];
    if (!candidate) continue;
    if (!best) {
      best = candidate;
      continue;
    }
    const candLeftover = candidate.totalUnits - remainingTarget;
    const bestLeftover = best.totalUnits - remainingTarget;
    if (optimizeFor === 'cost') {
      if (
        candidate.costCents < best.costCents ||
        (candidate.costCents === best.costCents && candLeftover < bestLeftover) ||
        (candidate.costCents === best.costCents &&
          candLeftover === bestLeftover &&
          candidate.totalCans < best.totalCans)
      ) {
        best = candidate;
      }
    } else if (
      candLeftover < bestLeftover ||
      (candLeftover === bestLeftover && candidate.totalCans < best.totalCans) ||
      (candLeftover === bestLeftover &&
        candidate.totalCans === best.totalCans &&
        candidate.costCents < best.costCents)
    ) {
      best = candidate;
    }
  }

  const finalCounts: [number, number, number] = best
    ? [best.counts[0] + baseLargeCount, best.counts[1], best.counts[2]]
    : [baseLargeCount + Math.ceil(remainingTarget / specs[0].units), 0, 0];

  const items: ContainerMixItem[] = specs.map((spec, idx) => {
    const count = finalCounts[idx];
    return {
      id: spec.id,
      volume: spec.volume,
      count,
      unitPrice: spec.price,
      subtotal: Math.round(count * spec.price * 100) / 100,
    };
  });

  const totalVolume = items.reduce((sum, item) => sum + item.count * item.volume, 0);
  const totalCans = items.reduce((sum, item) => sum + item.count, 0);
  const totalCost = Math.round(items.reduce((sum, item) => sum + item.subtotal, 0) * 100) / 100;
  const leftoverVolume = Math.max(0, totalVolume - requiredVolume);

  return {
    items,
    totalVolume,
    leftoverVolume,
    totalCans,
    totalCost,
  };
}

export function calculatePaint(input: PaintInput): PaintResult {
  const maxDim = input.units === 'imperial' ? MAX_DIMENSION_FT : MAX_DIMENSION_M;
  const maxArea = input.units === 'imperial' ? MAX_CUTOUT_SQ_FT : MAX_CUTOUT_SQ_M;
  const maxCoverage = input.units === 'imperial' ? MAX_COVERAGE_IMPERIAL : MAX_COVERAGE_METRIC;

  let wallBreakdown: { label: string; width: number; height: number; area: number }[] = [];
  let ceilingArea = 0;

  if (input.mode === 'room') {
    if (
      !isPositiveFinite(input.length, maxDim) ||
      !isPositiveFinite(input.width, maxDim) ||
      !isPositiveFinite(input.height, maxDim)
    ) {
      return { ok: false, error: 'invalid_room_dimensions' };
    }
    wallBreakdown = [
      { label: 'A', width: input.length, height: input.height, area: input.length * input.height },
      { label: 'B', width: input.width, height: input.height, area: input.width * input.height },
      { label: 'C', width: input.length, height: input.height, area: input.length * input.height },
      { label: 'D', width: input.width, height: input.height, area: input.width * input.height },
    ];
    if (input.includeCeiling) {
      ceilingArea = input.length * input.width;
    }
  } else {
    if (!Array.isArray(input.walls) || input.walls.length === 0 || input.walls.length > MAX_WALLS) {
      return { ok: false, error: 'invalid_walls' };
    }
    for (const wall of input.walls) {
      if (!isPositiveFinite(wall.width, maxDim) || !isPositiveFinite(wall.height, maxDim)) {
        return { ok: false, error: 'invalid_walls' };
      }
      wallBreakdown.push({
        label: wall.label,
        width: wall.width,
        height: wall.height,
        area: wall.width * wall.height,
      });
    }
  }

  if (
    !isWholeInRange(input.doors, 0, MAX_OPENINGS) ||
    !isWholeInRange(input.windows, 0, MAX_OPENINGS) ||
    !isNonNegativeFinite(input.doorArea, maxArea) ||
    !isNonNegativeFinite(input.windowArea, maxArea) ||
    !isNonNegativeFinite(input.customCutout, maxArea)
  ) {
    return { ok: false, error: 'invalid_deductions' };
  }

  const coverageRate = getCoverageRate(input.units, input.surface, input.customCoverage);
  if (!isPositiveFinite(coverageRate, maxCoverage)) {
    return { ok: false, error: 'invalid_coverage' };
  }

  if (!isWholeInRange(input.coats, 1, MAX_COATS)) {
    return { ok: false, error: 'invalid_coats' };
  }

  if (input.includePrimer && !isPositiveFinite(input.primerCoverage, maxCoverage)) {
    return { ok: false, error: 'invalid_primer_coverage' };
  }

  if (!isNonNegativeFinite(input.wastePct, MAX_WASTE_PCT)) {
    return { ok: false, error: 'invalid_waste' };
  }

  if (
    !isNonNegativeFinite(input.prices.large, MAX_PRICE) ||
    !isNonNegativeFinite(input.prices.medium, MAX_PRICE) ||
    !isNonNegativeFinite(input.prices.small, MAX_PRICE)
  ) {
    return { ok: false, error: 'invalid_prices' };
  }

  const grossWallArea = wallBreakdown.reduce((sum, w) => sum + w.area, 0);
  const doorDeductionArea = input.doors * input.doorArea;
  const windowDeductionArea = input.windows * input.windowArea;
  const customCutoutArea = input.customCutout;
  const totalDeductions = doorDeductionArea + windowDeductionArea + customCutoutArea;

  if (totalDeductions >= grossWallArea + ceilingArea) {
    return { ok: false, error: 'deductions_exceed_area' };
  }

  const netWallArea = Math.max(0, grossWallArea - totalDeductions);
  const overflowDeduction = Math.max(0, totalDeductions - grossWallArea);
  const effectiveCeilingArea = Math.max(0, ceilingArea - overflowDeduction);
  const totalPaintableArea = netWallArea + effectiveCeilingArea;
  const totalPaintableAreaAlt =
    input.units === 'imperial'
      ? totalPaintableArea * SQ_M_PER_SQ_FT
      : totalPaintableArea * SQ_FT_PER_SQ_M;

  const coatedArea = totalPaintableArea * input.coats;
  const totalAreaWithBuffer = coatedArea * (1 + input.wastePct / 100);
  const paintVolume = totalAreaWithBuffer / coverageRate;
  const paintVolumeAlt =
    input.units === 'imperial'
      ? paintVolume * LITERS_PER_GALLON
      : paintVolume / LITERS_PER_GALLON;

  const specs = getContainerSpecs(input.units, input.prices);
  const smallestUnitsNeeded = Math.max(
    1,
    Math.ceil(paintVolume / specs[2].volume - 1e-9),
  );
  const paintMix = optimizeContainerMix(paintVolume, specs, 'cost');

  const primerArea = input.includePrimer ? totalPaintableArea * (1 + input.wastePct / 100) : 0;
  const primerVolume = input.includePrimer ? primerArea / input.primerCoverage : 0;
  const primerVolumeAlt =
    input.units === 'imperial'
      ? primerVolume * LITERS_PER_GALLON
      : primerVolume / LITERS_PER_GALLON;
  const primerMix = input.includePrimer
    ? optimizeContainerMix(primerVolume, specs, 'leftover')
    : null;

  return {
    ok: true,
    data: {
      units: input.units,
      mode: input.mode,
      wallBreakdown,
      grossWallArea,
      doorDeductionArea,
      windowDeductionArea,
      customCutoutArea,
      totalDeductions,
      netWallArea,
      ceilingArea: effectiveCeilingArea,
      totalPaintableArea,
      totalPaintableAreaAlt,
      coats: input.coats,
      coatedArea,
      wastePct: input.wastePct,
      totalAreaWithBuffer,
      coverageRate,
      paintVolume,
      paintVolumeAlt,
      smallestUnitsNeeded,
      paintMix,
      includePrimer: input.includePrimer,
      primerCoverage: input.primerCoverage,
      primerArea,
      primerVolume,
      primerVolumeAlt,
      primerMix,
    },
  };
}

function escapeCsvCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

export function buildPaintCsv(data: PaintCalculation, ui: Record<string, string>): string {
  const areaUnit = data.units === 'imperial' ? ui.unitSqFt : ui.unitSqM;
  const volUnit = data.units === 'imperial' ? ui.unitGal : ui.unitL;
  const covUnit = data.units === 'imperial' ? ui.unitSqFtGal : ui.unitSqML;
  const containerLabel = (id: ContainerId) =>
    data.units === 'imperial'
      ? id === 'large'
        ? ui.can5Gal
        : id === 'medium'
          ? ui.can1Gal
          : ui.can1Qt
      : id === 'large'
        ? ui.can18L
        : id === 'medium'
          ? ui.can5L
          : ui.can1L;

  const rows: [string, string][] = [
    [ui.csvItem, ui.csvValue],
    [ui.grossWallArea, `${data.grossWallArea.toFixed(2)} ${areaUnit}`],
    [ui.doorDeduction, `${data.doorDeductionArea.toFixed(2)} ${areaUnit}`],
    [ui.windowDeduction, `${data.windowDeductionArea.toFixed(2)} ${areaUnit}`],
    [ui.customCutoutLabel, `${data.customCutoutArea.toFixed(2)} ${areaUnit}`],
    [ui.netWallArea, `${data.netWallArea.toFixed(2)} ${areaUnit}`],
    [ui.ceilingArea, `${data.ceilingArea.toFixed(2)} ${areaUnit}`],
    [ui.statPaintableArea, `${data.totalPaintableArea.toFixed(2)} ${areaUnit}`],
    [ui.coatsLabel, String(data.coats)],
    [ui.coatedArea, `${data.coatedArea.toFixed(2)} ${areaUnit}`],
    [ui.wasteLabel, `${data.wastePct}%`],
    [ui.areaWithBuffer, `${data.totalAreaWithBuffer.toFixed(2)} ${areaUnit}`],
    [ui.coverageRateLabel, `${data.coverageRate.toFixed(2)} ${covUnit}`],
    [ui.statPaintNeeded, `${data.paintVolume.toFixed(2)} ${volUnit}`],
  ];

  for (const item of data.paintMix.items) {
    if (item.count > 0) {
      rows.push([
        `${ui.paintMixTitle} — ${containerLabel(item.id)}`,
        `${item.count} (${item.subtotal.toFixed(2)})`,
      ]);
    }
  }
  rows.push([ui.purchasedVolume, `${data.paintMix.totalVolume.toFixed(2)} ${volUnit}`]);
  rows.push([ui.leftoverVolume, `${data.paintMix.leftoverVolume.toFixed(2)} ${volUnit}`]);
  rows.push([ui.statEstimatedCost, `${data.paintMix.totalCost.toFixed(2)}`]);

  if (data.includePrimer && data.primerMix) {
    rows.push([ui.primerNeeded, `${data.primerVolume.toFixed(2)} ${volUnit}`]);
    for (const item of data.primerMix.items) {
      if (item.count > 0) {
        rows.push([
          `${ui.primerMixTitle} — ${containerLabel(item.id)}`,
          String(item.count),
        ]);
      }
    }
  }

  return rows.map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}

export function buildShoppingListText(data: PaintCalculation, ui: Record<string, string>): string {
  const areaUnit = data.units === 'imperial' ? ui.unitSqFt : ui.unitSqM;
  const volUnit = data.units === 'imperial' ? ui.unitGal : ui.unitL;
  const currency = ui.currencySymbol ?? '$';
  const containerLabel = (id: ContainerId) =>
    data.units === 'imperial'
      ? id === 'large'
        ? ui.can5Gal
        : id === 'medium'
          ? ui.can1Gal
          : ui.can1Qt
      : id === 'large'
        ? ui.can18L
        : id === 'medium'
          ? ui.can5L
          : ui.can1L;

  const lines: string[] = [
    ui.shoppingListHeading,
    `${ui.statPaintableArea}: ${data.totalPaintableArea.toFixed(2)} ${areaUnit} (${data.coats} × ${data.wastePct}% ${ui.wasteShort})`,
    `${ui.statPaintNeeded}: ${data.paintVolume.toFixed(2)} ${volUnit}`,
    '',
    ui.paintMixTitle + ':',
  ];

  for (const item of data.paintMix.items) {
    if (item.count > 0) {
      lines.push(
        `- ${item.count} × ${containerLabel(item.id)} (${currency}${item.subtotal.toFixed(2)})`,
      );
    }
  }
  lines.push(`${ui.purchasedVolume}: ${data.paintMix.totalVolume.toFixed(2)} ${volUnit}`);
  lines.push(`${ui.leftoverVolume}: ${data.paintMix.leftoverVolume.toFixed(2)} ${volUnit}`);
  lines.push(`${ui.statEstimatedCost}: ${currency}${data.paintMix.totalCost.toFixed(2)}`);

  if (data.includePrimer && data.primerMix) {
    lines.push('', `${ui.primerMixTitle} (${data.primerVolume.toFixed(2)} ${volUnit}):`);
    for (const item of data.primerMix.items) {
      if (item.count > 0) {
        lines.push(`- ${item.count} × ${containerLabel(item.id)}`);
      }
    }
  }

  return lines.join('\n');
}
