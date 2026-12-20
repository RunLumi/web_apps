export type WeightUnit = 'lb' | 'kg';
export type CalculatorMode = 'target' | 'build';
export type BarPresetId = 'mens' | 'womens' | 'trap' | 'ez' | 'training' | 'custom';
export type InventoryPresetId = 'commercial' | 'home' | 'unlimited';

export type PlateSpec = {
  weight: number;
  fill: string;
  stroke: string;
  textColor: string;
  heightPx: number;
  widthPx: number;
  label: string;
  isLight: boolean;
};

export type BarPreset = {
  id: Exclude<BarPresetId, 'custom'>;
  weightKg: number;
  weightLb: number;
};

export type PlateInventoryEntry = {
  enabled: boolean;
  pairs: number;
};

export type PlateInventory = Record<string, PlateInventoryEntry>;

export type LoadedPlate = {
  spec: PlateSpec;
  count: number;
};

export type ValidationError =
  | 'invalidBar'
  | 'invalidTarget'
  | 'belowBar'
  | 'belowBarWithCollars';

export type SolveInput = {
  targetWeight: number;
  unit: WeightUnit;
  barWeight: number;
  useCollars: boolean;
  inventory?: PlateInventory;
  unlimited?: boolean;
};

export type BarbellSolution = {
  unit: WeightUnit;
  targetWeight: number;
  barWeight: number;
  useCollars: boolean;
  collarPerSide: number;
  collarTotal: number;
  requestedPerSide: number;
  loadedPerSide: number;
  achievableTotal: number;
  remainderPerSide: number;
  deltaTotal: number;
  isExact: boolean;
  platesPerSide: LoadedPlate[];
  expandedPlates: PlateSpec[];
  totalPlateCount: number;
  convertedTotalKg: number;
  convertedTotalLb: number;
  limitedByInventory: boolean;
};

export type CalcOutput<T> =
  | { ok: true; value: T }
  | { ok: false; error: ValidationError };

export type BuiltBarbell = {
  unit: WeightUnit;
  barWeight: number;
  useCollars: boolean;
  collarPerSide: number;
  collarTotal: number;
  loadedPerSide: number;
  totalWeight: number;
  platesPerSide: LoadedPlate[];
  expandedPlates: PlateSpec[];
  totalPlateCount: number;
  convertedTotalKg: number;
  convertedTotalLb: number;
};

export type WarmupRow = {
  percent: number;
  rawTarget: number;
  belowMinimum: boolean;
  achievableTotal: number;
  deltaTotal: number;
  isExact: boolean;
  platesPerSide: LoadedPlate[];
  limitedByInventory: boolean;
};

export const KG_PER_LB = 0.45359237;
const SCALE = 1000;
const EPS = 1e-6;
const MAX_DFS_NODES = 15000;

export const MAX_TARGET_WEIGHT: Record<WeightUnit, number> = {
  kg: 1000,
  lb: 2200,
};

export const MAX_BAR_WEIGHT: Record<WeightUnit, number> = {
  kg: 100,
  lb: 220,
};

export const MAX_PLATE_PAIRS = 20;

export const COLLAR_PER_SIDE: Record<WeightUnit, number> = {
  kg: 2.5,
  lb: 2.5,
};

export const COLLAR_PAIR_TOTAL: Record<WeightUnit, number> = {
  kg: 5,
  lb: 5,
};

export const WARMUP_PERCENTS: readonly number[] = [40, 50, 60, 70, 75, 80, 85, 90, 95, 100];

/**
 * Authentic IPF competition color-coded kilogram plates with proportional
 * sleeve heights (450mm standard reference) and thickness widths.
 */
export const KG_PLATES: readonly PlateSpec[] = [
  {
    weight: 25,
    fill: '#dc2626',
    stroke: '#991b1b',
    textColor: '#ffffff',
    heightPx: 184,
    widthPx: 26,
    label: '25',
    isLight: false,
  },
  {
    weight: 20,
    fill: '#2563eb',
    stroke: '#1d4ed8',
    textColor: '#ffffff',
    heightPx: 184,
    widthPx: 22,
    label: '20',
    isLight: false,
  },
  {
    weight: 15,
    fill: '#eab308',
    stroke: '#a16207',
    textColor: '#111827',
    heightPx: 164,
    widthPx: 20,
    label: '15',
    isLight: true,
  },
  {
    weight: 10,
    fill: '#16a34a',
    stroke: '#15803d',
    textColor: '#ffffff',
    heightPx: 134,
    widthPx: 18,
    label: '10',
    isLight: false,
  },
  {
    weight: 5,
    fill: '#f8fafc',
    stroke: '#64748b',
    textColor: '#0f172a',
    heightPx: 100,
    widthPx: 16,
    label: '5',
    isLight: true,
  },
  {
    weight: 2.5,
    fill: '#18181b',
    stroke: '#52525b',
    textColor: '#ffffff',
    heightPx: 82,
    widthPx: 14,
    label: '2.5',
    isLight: false,
  },
  {
    weight: 1.25,
    fill: '#cbd5e1',
    stroke: '#475569',
    textColor: '#0f172a',
    heightPx: 70,
    widthPx: 12,
    label: '1.25',
    isLight: true,
  },
  {
    weight: 0.5,
    fill: '#e2e8f0',
    stroke: '#64748b',
    textColor: '#0f172a',
    heightPx: 58,
    widthPx: 10,
    label: '0.5',
    isLight: true,
  },
  {
    weight: 0.25,
    fill: '#f1f5f9',
    stroke: '#64748b',
    textColor: '#0f172a',
    heightPx: 50,
    widthPx: 9,
    label: '0.25',
    isLight: true,
  },
];

/**
 * Standard pound plates styled with competition-inspired color coding.
 */
export const LB_PLATES: readonly PlateSpec[] = [
  {
    weight: 45,
    fill: '#2563eb',
    stroke: '#1d4ed8',
    textColor: '#ffffff',
    heightPx: 184,
    widthPx: 24,
    label: '45',
    isLight: false,
  },
  {
    weight: 35,
    fill: '#eab308',
    stroke: '#a16207',
    textColor: '#111827',
    heightPx: 164,
    widthPx: 20,
    label: '35',
    isLight: true,
  },
  {
    weight: 25,
    fill: '#16a34a',
    stroke: '#15803d',
    textColor: '#ffffff',
    heightPx: 138,
    widthPx: 18,
    label: '25',
    isLight: false,
  },
  {
    weight: 10,
    fill: '#f8fafc',
    stroke: '#64748b',
    textColor: '#0f172a',
    heightPx: 102,
    widthPx: 16,
    label: '10',
    isLight: true,
  },
  {
    weight: 5,
    fill: '#dc2626',
    stroke: '#991b1b',
    textColor: '#ffffff',
    heightPx: 82,
    widthPx: 14,
    label: '5',
    isLight: false,
  },
  {
    weight: 2.5,
    fill: '#18181b',
    stroke: '#52525b',
    textColor: '#ffffff',
    heightPx: 68,
    widthPx: 12,
    label: '2.5',
    isLight: false,
  },
  {
    weight: 1.25,
    fill: '#cbd5e1',
    stroke: '#475569',
    textColor: '#0f172a',
    heightPx: 56,
    widthPx: 10,
    label: '1.25',
    isLight: true,
  },
];

export const BAR_PRESETS: readonly BarPreset[] = [
  { id: 'mens', weightKg: 20, weightLb: 45 },
  { id: 'womens', weightKg: 15, weightLb: 35 },
  { id: 'trap', weightKg: 25, weightLb: 55 },
  { id: 'ez', weightKg: 10, weightLb: 25 },
  { id: 'training', weightKg: 10, weightLb: 15 },
];

export function getPlatesForUnit(unit: WeightUnit): readonly PlateSpec[] {
  return unit === 'kg' ? KG_PLATES : LB_PLATES;
}

export function getBarPresetWeight(id: Exclude<BarPresetId, 'custom'>, unit: WeightUnit): number {
  const preset = BAR_PRESETS.find((item) => item.id === id);
  if (!preset) return unit === 'kg' ? 20 : 45;
  return unit === 'kg' ? preset.weightKg : preset.weightLb;
}

export function plateKey(weight: number): string {
  return String(weight);
}

export function kgToLb(kg: number): number {
  return kg / KG_PER_LB;
}

export function lbToKg(lb: number): number {
  return lb * KG_PER_LB;
}

export function roundWeight(value: number, digits = 2): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function createInventoryPreset(
  unit: WeightUnit,
  preset: InventoryPresetId,
): PlateInventory {
  const plates = getPlatesForUnit(unit);
  const inv: PlateInventory = {};

  for (const plate of plates) {
    const key = plateKey(plate.weight);
    if (preset === 'unlimited') {
      inv[key] = { enabled: true, pairs: MAX_PLATE_PAIRS };
    } else if (preset === 'commercial') {
      if (unit === 'kg') {
        const pairs = plate.weight >= 20 ? 10 : plate.weight >= 10 ? 4 : plate.weight >= 2.5 ? 2 : 1;
        inv[key] = { enabled: true, pairs };
      } else {
        const pairs = plate.weight >= 45 ? 10 : plate.weight >= 25 ? 4 : plate.weight >= 5 ? 2 : 1;
        inv[key] = { enabled: true, pairs };
      }
    } else {
      // Home gym starter set
      if (unit === 'kg') {
        const pairs =
          plate.weight === 25
            ? 0
            : plate.weight === 20
              ? 2
              : plate.weight === 15
                ? 1
                : plate.weight === 10
                  ? 2
                  : plate.weight === 5
                    ? 2
                    : plate.weight === 2.5
                      ? 2
                      : plate.weight === 1.25
                        ? 1
                        : 0;
        inv[key] = { enabled: pairs > 0, pairs: pairs > 0 ? pairs : 1 };
      } else {
        const pairs =
          plate.weight === 45
            ? 2
            : plate.weight === 35
              ? 1
              : plate.weight === 25
                ? 1
                : plate.weight === 10
                  ? 2
                  : plate.weight === 5
                    ? 2
                    : plate.weight === 2.5
                      ? 1
                      : 0;
        inv[key] = { enabled: pairs > 0, pairs: pairs > 0 ? pairs : 1 };
      }
    }
  }

  return inv;
}

function getEffectivePlateCap(
  spec: PlateSpec,
  inventory: PlateInventory | undefined,
  unlimited: boolean,
): number {
  if (unlimited || !inventory) return Number.POSITIVE_INFINITY;
  const entry = inventory[plateKey(spec.weight)];
  if (!entry || !entry.enabled) return 0;
  if (!Number.isFinite(entry.pairs) || entry.pairs <= 0) return 0;
  return Math.min(MAX_PLATE_PAIRS, Math.floor(entry.pairs));
}

function runGreedyScaled(
  targetScaled: number,
  weightsScaled: readonly number[],
  caps: readonly number[],
): { counts: number[]; loadedScaled: number } {
  const counts: number[] = new Array<number>(weightsScaled.length).fill(0);
  let remaining = targetScaled;

  for (let i = 0; i < weightsScaled.length; i += 1) {
    const w = weightsScaled[i];
    if (w <= 0 || caps[i] <= 0 || w > remaining) continue;
    const needed = Math.floor(remaining / w);
    const take = Math.min(needed, caps[i]);
    counts[i] = take;
    remaining -= take * w;
  }

  return { counts, loadedScaled: targetScaled - remaining };
}

function compareCandidateBetter(
  candLoaded: number,
  candCount: number,
  bestLoaded: number,
  bestCount: number,
): boolean {
  if (candLoaded !== bestLoaded) return candLoaded > bestLoaded;
  return candCount < bestCount;
}

/**
 * Optimal bounded plate solver: runs greedy first (exact in O(n) for standard
 * sets), and falls back to bounded DFS branch-and-bound when inventory caps
 * leave a nonzero remainder so combinations like 2x15 instead of 1x20 are found.
 */
function solveScaledCounts(
  targetScaled: number,
  plates: readonly PlateSpec[],
  caps: readonly number[],
): { counts: number[]; loadedScaled: number } {
  if (targetScaled <= 0) {
    return {
      counts: new Array<number>(plates.length).fill(0),
      loadedScaled: 0,
    };
  }

  const weightsScaled = plates.map((plate) => Math.round(plate.weight * SCALE));
  const greedy = runGreedyScaled(targetScaled, weightsScaled, caps);
  if (greedy.loadedScaled === targetScaled) {
    return greedy;
  }

  // Only run fallback DFS when at least one cap is finite or greedy couldn't fill exact
  const effectiveCaps = caps.map((cap, idx) => {
    const maxNeeded = Math.floor(targetScaled / weightsScaled[idx]);
    return Math.min(cap, maxNeeded);
  });

  // Precompute suffix maximum reachable weight for pruning
  const suffixMax: number[] = new Array<number>(plates.length + 1).fill(0);
  for (let i = plates.length - 1; i >= 0; i -= 1) {
    suffixMax[i] = suffixMax[i + 1] + effectiveCaps[i] * weightsScaled[i];
  }

  let bestLoaded = greedy.loadedScaled;
  let bestCount = greedy.counts.reduce((sum, c) => sum + c, 0);
  let bestCounts = [...greedy.counts];
  const currentCounts: number[] = new Array<number>(plates.length).fill(0);
  let nodes = 0;

  function dfs(index: number, currentLoaded: number, currentCount: number): void {
    nodes += 1;
    if (nodes > MAX_DFS_NODES) return;

    if (compareCandidateBetter(currentLoaded, currentCount, bestLoaded, bestCount)) {
      bestLoaded = currentLoaded;
      bestCount = currentCount;
      bestCounts = [...currentCounts];
    }

    if (index >= plates.length) return;
    if (bestLoaded === targetScaled && currentLoaded < targetScaled && currentCount >= bestCount) {
      return;
    }
    if (currentLoaded + suffixMax[index] < bestLoaded) return;

    const w = weightsScaled[index];
    const maxTake = Math.min(effectiveCaps[index], Math.floor((targetScaled - currentLoaded) / w));

    for (let take = maxTake; take >= 0; take -= 1) {
      if (nodes > MAX_DFS_NODES) return;
      const nextLoaded = currentLoaded + take * w;
      const nextCount = currentCount + take;
      if (bestLoaded === targetScaled && nextCount >= bestCount && nextLoaded <= targetScaled) {
        continue;
      }
      currentCounts[index] = take;
      dfs(index + 1, nextLoaded, nextCount);
      if (bestLoaded === targetScaled && bestCount === 1) return;
    }
    currentCounts[index] = 0;
  }

  dfs(0, 0, 0);
  return { counts: bestCounts, loadedScaled: bestLoaded };
}

function expandPlates(loaded: readonly LoadedPlate[]): PlateSpec[] {
  const result: PlateSpec[] = [];
  for (const item of loaded) {
    for (let i = 0; i < item.count; i += 1) {
      result.push(item.spec);
    }
  }
  return result;
}

export function solveBarbellLoad(input: SolveInput): CalcOutput<BarbellSolution> {
  const { targetWeight, unit, barWeight, useCollars, inventory, unlimited = false } = input;
  const maxBar = MAX_BAR_WEIGHT[unit];
  const maxTarget = MAX_TARGET_WEIGHT[unit];

  if (!Number.isFinite(barWeight) || barWeight <= 0 || barWeight > maxBar) {
    return { ok: false, error: 'invalidBar' };
  }
  if (!Number.isFinite(targetWeight) || targetWeight <= 0 || targetWeight > maxTarget) {
    return { ok: false, error: 'invalidTarget' };
  }
  if (targetWeight + EPS < barWeight) {
    return { ok: false, error: 'belowBar' };
  }

  const collarPerSide = useCollars ? COLLAR_PER_SIDE[unit] : 0;
  const collarTotal = collarPerSide * 2;
  const baseWeight = barWeight + collarTotal;

  if (useCollars && targetWeight + EPS < baseWeight) {
    return { ok: false, error: 'belowBarWithCollars' };
  }

  const plates = getPlatesForUnit(unit);
  const requestedPerSide = Math.max(0, (targetWeight - baseWeight) / 2);
  const targetPerSideScaled = Math.round(requestedPerSide * SCALE);

  const caps = plates.map((spec) => getEffectivePlateCap(spec, inventory, unlimited));
  const solved = solveScaledCounts(targetPerSideScaled, plates, caps);

  const platesPerSide: LoadedPlate[] = [];
  for (let i = 0; i < plates.length; i += 1) {
    if (solved.counts[i] > 0) {
      platesPerSide.push({ spec: plates[i], count: solved.counts[i] });
    }
  }

  const loadedPerSide = solved.loadedScaled / SCALE;
  const achievableTotal = roundWeight(baseWeight + loadedPerSide * 2, 3);
  const remainderPerSide = roundWeight(requestedPerSide - loadedPerSide, 3);
  const deltaTotal = roundWeight(achievableTotal - targetWeight, 3);
  const isExact = Math.abs(deltaTotal) < 1e-3;

  let limitedByInventory = false;
  if (!isExact && !unlimited && inventory) {
    const unlimitedCaps = plates.map(() => Number.POSITIVE_INFINITY);
    const ideal = solveScaledCounts(targetPerSideScaled, plates, unlimitedCaps);
    limitedByInventory = ideal.loadedScaled > solved.loadedScaled;
  }

  const totalPlateCount = platesPerSide.reduce((sum, item) => sum + item.count * 2, 0);
  const convertedTotalKg = unit === 'kg' ? achievableTotal : lbToKg(achievableTotal);
  const convertedTotalLb = unit === 'lb' ? achievableTotal : kgToLb(achievableTotal);

  return {
    ok: true,
    value: {
      unit,
      targetWeight,
      barWeight,
      useCollars,
      collarPerSide,
      collarTotal,
      requestedPerSide: roundWeight(requestedPerSide, 3),
      loadedPerSide: roundWeight(loadedPerSide, 3),
      achievableTotal,
      remainderPerSide,
      deltaTotal,
      isExact,
      platesPerSide,
      expandedPlates: expandPlates(platesPerSide),
      totalPlateCount,
      convertedTotalKg,
      convertedTotalLb,
      limitedByInventory,
    },
  };
}

export function computeBuiltLoad(params: {
  unit: WeightUnit;
  barWeight: number;
  useCollars: boolean;
  countsPerSide: Record<string, number>;
}): BuiltBarbell {
  const { unit, barWeight, useCollars, countsPerSide } = params;
  const plates = getPlatesForUnit(unit);
  const collarPerSide = useCollars ? COLLAR_PER_SIDE[unit] : 0;
  const collarTotal = collarPerSide * 2;

  const platesPerSide: LoadedPlate[] = [];
  let loadedPerSideScaled = 0;

  for (const spec of plates) {
    const rawCount = countsPerSide[plateKey(spec.weight)] ?? 0;
    const count = Number.isFinite(rawCount) && rawCount > 0 ? Math.min(MAX_PLATE_PAIRS, Math.floor(rawCount)) : 0;
    if (count > 0) {
      platesPerSide.push({ spec, count });
      loadedPerSideScaled += count * Math.round(spec.weight * SCALE);
    }
  }

  const loadedPerSide = loadedPerSideScaled / SCALE;
  const totalWeight = roundWeight(barWeight + collarTotal + loadedPerSide * 2, 3);
  const totalPlateCount = platesPerSide.reduce((sum, item) => sum + item.count * 2, 0);
  const convertedTotalKg = unit === 'kg' ? totalWeight : lbToKg(totalWeight);
  const convertedTotalLb = unit === 'lb' ? totalWeight : kgToLb(totalWeight);

  return {
    unit,
    barWeight,
    useCollars,
    collarPerSide,
    collarTotal,
    loadedPerSide: roundWeight(loadedPerSide, 3),
    totalWeight,
    platesPerSide,
    expandedPlates: expandPlates(platesPerSide),
    totalPlateCount,
    convertedTotalKg,
    convertedTotalLb,
  };
}

export function generateWarmupRamp(params: {
  oneRepMax: number;
  unit: WeightUnit;
  barWeight: number;
  useCollars: boolean;
  inventory?: PlateInventory;
  unlimited?: boolean;
}): WarmupRow[] {
  const { oneRepMax, unit, barWeight, useCollars, inventory, unlimited = false } = params;
  if (!Number.isFinite(oneRepMax) || oneRepMax <= 0) return [];
  if (!Number.isFinite(barWeight) || barWeight <= 0) return [];

  const collarTotal = useCollars ? COLLAR_PAIR_TOTAL[unit] : 0;
  const minWeight = barWeight + collarTotal;

  return WARMUP_PERCENTS.map((percent) => {
    const rawTarget = roundWeight((oneRepMax * percent) / 100, 2);
    if (rawTarget + EPS < minWeight) {
      return {
        percent,
        rawTarget,
        belowMinimum: true,
        achievableTotal: minWeight,
        deltaTotal: roundWeight(minWeight - rawTarget, 2),
        isExact: false,
        platesPerSide: [],
        limitedByInventory: false,
      };
    }

    const res = solveBarbellLoad({
      targetWeight: rawTarget,
      unit,
      barWeight,
      useCollars,
      inventory,
      unlimited,
    });

    if (!res.ok) {
      return {
        percent,
        rawTarget,
        belowMinimum: true,
        achievableTotal: minWeight,
        deltaTotal: roundWeight(minWeight - rawTarget, 2),
        isExact: false,
        platesPerSide: [],
        limitedByInventory: false,
      };
    }

    return {
      percent,
      rawTarget,
      belowMinimum: false,
      achievableTotal: res.value.achievableTotal,
      deltaTotal: res.value.deltaTotal,
      isExact: res.value.isExact,
      platesPerSide: res.value.platesPerSide,
      limitedByInventory: res.value.limitedByInventory,
    };
  });
}

export function formatPlateShortList(platesPerSide: readonly LoadedPlate[], unit: WeightUnit): string {
  if (platesPerSide.length === 0) return `0 ${unit}`;
  return `${platesPerSide.map((item) => `${item.count}×${item.spec.label}`).join(' + ')} ${unit}`;
}
