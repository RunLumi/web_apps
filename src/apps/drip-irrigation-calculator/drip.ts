import type { CsvLayout } from '../../lib/i18n/format';

export type UnitSystem = 'imperial' | 'metric';
export type RuntimeMode = 'target-volume' | 'fixed-runtime';
export type TargetBasis = 'per-emitter' | 'total-zone' | 'depth';
export type PresetId = 'vegetable-bed' | 'potted-patio' | 'fruit-trees' | 'hedge-line';

export type EmitterGroup = {
  id: string;
  label: string;
  count: number;
  flowRate: number;
};

export type DripInput = {
  units: UnitSystem;
  mode: RuntimeMode;
  targetBasis: TargetBasis;
  groups: EmitterGroup[];
  targetAmount: number;
  targetDepth: number;
  area: number;
  runtimeMinutes: number;
  sessionsPerWeek: number;
  maxFlowLimit: number;
};

export type GroupBreakdown = {
  id: string;
  label: string;
  count: number;
  flowRateGph: number;
  flowRateLh: number;
  groupFlowGph: number;
  groupFlowGpm: number;
  groupFlowLh: number;
  groupFlowLmin: number;
  sharePct: number;
  perEmitterGal: number;
  perEmitterL: number;
  groupVolumeGal: number;
  groupVolumeL: number;
};

export type DripCalculationResult = {
  input: DripInput;
  totalEmitters: number;
  totalFlowGph: number;
  totalFlowGpm: number;
  totalFlowLh: number;
  totalFlowLmin: number;
  runtimeMinutes: number;
  runtimeHours: number;
  runtimeFormatted: string;
  totalVolumeGal: number;
  totalVolumeL: number;
  avgPerEmitterGal: number;
  avgPerEmitterL: number;
  equivalentDepthIn: number | null;
  equivalentDepthMm: number | null;
  areaSqFt: number | null;
  areaSqM: number | null;
  maxFlowLimitGph: number;
  maxFlowLimitGpm: number;
  maxFlowLimitLh: number;
  maxFlowLimitLmin: number;
  capacityUtilizationPct: number;
  nearCapacity: boolean;
  exceedsCapacity: boolean;
  recommendedZones: number;
  weeklyGal: number;
  weeklyL: number;
  monthlyGal: number;
  monthlyL: number;
  groups: GroupBreakdown[];
};

export type DripValidationError =
  | 'invalidUnits'
  | 'invalidMode'
  | 'invalidTargetBasis'
  | 'emptyGroups'
  | 'tooManyGroups'
  | 'invalidEmitterCount'
  | 'invalidFlowRate'
  | 'invalidTargetAmount'
  | 'invalidTargetDepth'
  | 'invalidArea'
  | 'invalidRuntime'
  | 'invalidSessionsPerWeek'
  | 'invalidMaxFlowLimit';

export type DripCalculationOutcome =
  | { ok: true; value: DripCalculationResult }
  | { ok: false; error: DripValidationError };

export const LITERS_PER_GALLON = 3.785411784;
export const SQM_PER_SQFT = 0.09290304;
export const MM_PER_INCH = 25.4;
export const GAL_PER_SQFT_INCH = 144 / 231; // Exact: 1 in over 1 ft² = 144 in³ / 231 in³/gal
export const WEEKS_PER_MONTH = 30 / 7; // 30-day month
export const MAX_GROUPS = 20;
export const MAX_EMITTERS_PER_GROUP = 10000;
export const MAX_FLOW_RATE_GPH = 1000;
export const MAX_FLOW_RATE_LH = 4000;
export const MAX_VOLUME_GAL = 100000;
export const MAX_VOLUME_L = 400000;
export const MAX_DEPTH_IN = 24;
export const MAX_DEPTH_MM = 600;
export const MAX_AREA_SQFT = 1000000;
export const MAX_AREA_SQM = 100000;
export const MAX_RUNTIME_MINUTES = 1440;
export const MAX_SESSIONS_PER_WEEK = 28;
export const MAX_FLOW_LIMIT_GPH = 10000;
export const MAX_FLOW_LIMIT_LH = 40000;
export const CAPACITY_WARN_PCT = 80;

export const PRESET_IDS: readonly PresetId[] = [
  'vegetable-bed',
  'potted-patio',
  'fruit-trees',
  'hedge-line',
];

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

/** m² with the fewest decimals (2 to 4) that convert back to the same ft² value. */
function toSquareMeters(squareFeet: number): number {
  let value = 0;
  for (let decimals = 2; decimals <= 4; decimals++) {
    value = roundTo(squareFeet * SQM_PER_SQFT, decimals);
    if (roundTo(value / SQM_PER_SQFT, 2) === roundTo(squareFeet, 2)) break;
  }
  return value;
}

export function getPresetInput(preset: PresetId, units: UnitSystem = 'imperial'): DripInput {
  let base: DripInput;
  switch (preset) {
    case 'vegetable-bed':
      base = {
        units: 'imperial',
        mode: 'target-volume',
        targetBasis: 'per-emitter',
        groups: [{ id: 'g1', label: '', count: 20, flowRate: 1 }],
        targetAmount: 0.5,
        targetDepth: 0.5,
        area: 50,
        runtimeMinutes: 30,
        sessionsPerWeek: 3,
        maxFlowLimit: 240,
      };
      break;
    case 'potted-patio':
      base = {
        units: 'imperial',
        mode: 'target-volume',
        targetBasis: 'per-emitter',
        groups: [{ id: 'g1', label: '', count: 12, flowRate: 0.5 }],
        targetAmount: 0.25,
        targetDepth: 0.5,
        area: 24,
        runtimeMinutes: 30,
        sessionsPerWeek: 4,
        maxFlowLimit: 240,
      };
      break;
    case 'fruit-trees':
      base = {
        units: 'imperial',
        mode: 'target-volume',
        targetBasis: 'per-emitter',
        groups: [
          { id: 'g1', label: '', count: 6, flowRate: 2 },
          { id: 'g2', label: '', count: 4, flowRate: 4 },
        ],
        targetAmount: 4,
        targetDepth: 1,
        area: 200,
        runtimeMinutes: 60,
        sessionsPerWeek: 2,
        maxFlowLimit: 240,
      };
      break;
    case 'hedge-line':
      base = {
        units: 'imperial',
        mode: 'fixed-runtime',
        targetBasis: 'per-emitter',
        groups: [{ id: 'g1', label: '', count: 40, flowRate: 1 }],
        targetAmount: 0.75,
        targetDepth: 0.5,
        area: 120,
        runtimeMinutes: 45,
        sessionsPerWeek: 3,
        maxFlowLimit: 240,
      };
      break;
  }

  return units === 'imperial' ? base : convertDripInputUnits(base, 'metric');
}

export const DEFAULT_DRIP_INPUT: DripInput = getPresetInput('vegetable-bed', 'imperial');

export function convertDripInputUnits(input: DripInput, nextUnits: UnitSystem): DripInput {
  if (input.units === nextUnits) {
    return {
      ...input,
      groups: input.groups.map((g) => ({ ...g })),
    };
  }

  const volFactor = nextUnits === 'metric' ? LITERS_PER_GALLON : 1 / LITERS_PER_GALLON;
  const depthFactor = nextUnits === 'metric' ? MM_PER_INCH : 1 / MM_PER_INCH;
  const areaFactor = nextUnits === 'metric' ? SQM_PER_SQFT : 1 / SQM_PER_SQFT;

  return {
    ...input,
    units: nextUnits,
    groups: input.groups.map((g) => ({
      ...g,
      flowRate: Number.isFinite(g.flowRate) && g.flowRate > 0 ? roundTo(g.flowRate * volFactor, 2) : g.flowRate,
    })),
    targetAmount:
      Number.isFinite(input.targetAmount) && input.targetAmount > 0
        ? roundTo(input.targetAmount * volFactor, 2)
        : input.targetAmount,
    targetDepth:
      Number.isFinite(input.targetDepth) && input.targetDepth > 0
        ? roundTo(input.targetDepth * depthFactor, 2)
        : input.targetDepth,
    area:
      Number.isFinite(input.area) && input.area > 0
        ? nextUnits === 'metric'
          ? toSquareMeters(input.area)
          : roundTo(input.area * areaFactor, 2)
        : input.area,
    maxFlowLimit:
      Number.isFinite(input.maxFlowLimit) && input.maxFlowLimit > 0
        ? roundTo(input.maxFlowLimit * volFactor, 1)
        : input.maxFlowLimit,
  };
}

/** Largest value accepted for the field an error names, in the selected units. */
export function errorLimit(error: DripValidationError, units: UnitSystem): number | null {
  const imperial = units === 'imperial';
  switch (error) {
    case 'invalidFlowRate':
      return imperial ? MAX_FLOW_RATE_GPH : MAX_FLOW_RATE_LH;
    case 'invalidTargetAmount':
      return imperial ? MAX_VOLUME_GAL : MAX_VOLUME_L;
    case 'invalidArea':
      return imperial ? MAX_AREA_SQFT : MAX_AREA_SQM;
    case 'invalidMaxFlowLimit':
      return imperial ? MAX_FLOW_LIMIT_GPH : MAX_FLOW_LIMIT_LH;
    default:
      return null;
  }
}

/** A solved runtime can exceed a day; the fixed-runtime input is already capped at one. */
export function runsPastOneDay(runtimeMinutes: number): boolean {
  return runtimeMinutes > MAX_RUNTIME_MINUTES + 1e-9;
}

export function formatDurationHhMm(minutes: number): string {
  const totalMinutes = Math.max(0, Math.round(minutes));
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

export function calculateDrip(input: DripInput): DripCalculationOutcome {
  if (input.units !== 'imperial' && input.units !== 'metric') {
    return { ok: false, error: 'invalidUnits' };
  }
  if (input.mode !== 'target-volume' && input.mode !== 'fixed-runtime') {
    return { ok: false, error: 'invalidMode' };
  }
  if (
    input.targetBasis !== 'per-emitter' &&
    input.targetBasis !== 'total-zone' &&
    input.targetBasis !== 'depth'
  ) {
    return { ok: false, error: 'invalidTargetBasis' };
  }
  if (!Array.isArray(input.groups) || input.groups.length === 0) {
    return { ok: false, error: 'emptyGroups' };
  }
  if (input.groups.length > MAX_GROUPS) {
    return { ok: false, error: 'tooManyGroups' };
  }

  const maxFlowPerEmitter = input.units === 'imperial' ? MAX_FLOW_RATE_GPH : MAX_FLOW_RATE_LH;
  const maxVolume = input.units === 'imperial' ? MAX_VOLUME_GAL : MAX_VOLUME_L;
  const maxDepth = input.units === 'imperial' ? MAX_DEPTH_IN : MAX_DEPTH_MM;
  const maxArea = input.units === 'imperial' ? MAX_AREA_SQFT : MAX_AREA_SQM;
  const maxLimit = input.units === 'imperial' ? MAX_FLOW_LIMIT_GPH : MAX_FLOW_LIMIT_LH;

  let totalEmitters = 0;
  let totalFlowRaw = 0;

  for (const group of input.groups) {
    if (
      typeof group.count !== 'number' ||
      !Number.isInteger(group.count) ||
      group.count < 1 ||
      group.count > MAX_EMITTERS_PER_GROUP
    ) {
      return { ok: false, error: 'invalidEmitterCount' };
    }
    if (
      typeof group.flowRate !== 'number' ||
      !Number.isFinite(group.flowRate) ||
      group.flowRate <= 0 ||
      group.flowRate > maxFlowPerEmitter
    ) {
      return { ok: false, error: 'invalidFlowRate' };
    }
    totalEmitters += group.count;
    totalFlowRaw += group.count * group.flowRate;
  }

  if (
    typeof input.sessionsPerWeek !== 'number' ||
    !Number.isFinite(input.sessionsPerWeek) ||
    input.sessionsPerWeek <= 0 ||
    input.sessionsPerWeek > MAX_SESSIONS_PER_WEEK
  ) {
    return { ok: false, error: 'invalidSessionsPerWeek' };
  }

  if (
    typeof input.maxFlowLimit !== 'number' ||
    !Number.isFinite(input.maxFlowLimit) ||
    input.maxFlowLimit <= 0 ||
    input.maxFlowLimit > maxLimit
  ) {
    return { ok: false, error: 'invalidMaxFlowLimit' };
  }

  // Area is required when targetBasis === 'depth' in target-volume mode, and optional otherwise (if provided must be valid).
  const areaRequired = input.mode === 'target-volume' && input.targetBasis === 'depth';
  const hasArea =
    typeof input.area === 'number' && !Number.isNaN(input.area) && input.area !== 0;

  if (areaRequired) {
    if (
      typeof input.area !== 'number' ||
      !Number.isFinite(input.area) ||
      input.area <= 0 ||
      input.area > maxArea
    ) {
      return { ok: false, error: 'invalidArea' };
    }
  } else if (hasArea) {
    if (!Number.isFinite(input.area) || input.area < 0 || input.area > maxArea) {
      return { ok: false, error: 'invalidArea' };
    }
  }

  const totalFlowGph =
    input.units === 'imperial' ? totalFlowRaw : totalFlowRaw / LITERS_PER_GALLON;
  const totalFlowLh =
    input.units === 'metric' ? totalFlowRaw : totalFlowRaw * LITERS_PER_GALLON;
  const totalFlowGpm = totalFlowGph / 60;
  const totalFlowLmin = totalFlowLh / 60;

  const maxFlowLimitGph =
    input.units === 'imperial' ? input.maxFlowLimit : input.maxFlowLimit / LITERS_PER_GALLON;
  const maxFlowLimitLh =
    input.units === 'metric' ? input.maxFlowLimit : input.maxFlowLimit * LITERS_PER_GALLON;
  const maxFlowLimitGpm = maxFlowLimitGph / 60;
  const maxFlowLimitLmin = maxFlowLimitLh / 60;

  let areaSqFt: number | null = null;
  let areaSqM: number | null = null;
  if (hasArea && input.area > 0) {
    areaSqFt = input.units === 'imperial' ? input.area : input.area / SQM_PER_SQFT;
    areaSqM = input.units === 'metric' ? input.area : input.area * SQM_PER_SQFT;
  }

  let runtimeHours = 0;
  let totalVolumeGal = 0;
  let totalVolumeL = 0;

  if (input.mode === 'target-volume') {
    if (input.targetBasis === 'depth') {
      if (
        typeof input.targetDepth !== 'number' ||
        !Number.isFinite(input.targetDepth) ||
        input.targetDepth <= 0 ||
        input.targetDepth > maxDepth
      ) {
        return { ok: false, error: 'invalidTargetDepth' };
      }
      if (input.units === 'imperial') {
        totalVolumeGal = input.targetDepth * input.area * GAL_PER_SQFT_INCH;
        totalVolumeL = totalVolumeGal * LITERS_PER_GALLON;
      } else {
        // 1 mm over 1 m² = exactly 1 L
        totalVolumeL = input.targetDepth * input.area;
        totalVolumeGal = totalVolumeL / LITERS_PER_GALLON;
      }
    } else {
      if (
        typeof input.targetAmount !== 'number' ||
        !Number.isFinite(input.targetAmount) ||
        input.targetAmount <= 0 ||
        input.targetAmount > maxVolume
      ) {
        return { ok: false, error: 'invalidTargetAmount' };
      }
      const totalTargetRaw =
        input.targetBasis === 'per-emitter'
          ? input.targetAmount * totalEmitters
          : input.targetAmount;
      if (input.units === 'imperial') {
        totalVolumeGal = totalTargetRaw;
        totalVolumeL = totalVolumeGal * LITERS_PER_GALLON;
      } else {
        totalVolumeL = totalTargetRaw;
        totalVolumeGal = totalVolumeL / LITERS_PER_GALLON;
      }
    }
    runtimeHours = totalVolumeGal / totalFlowGph;
  } else {
    if (
      typeof input.runtimeMinutes !== 'number' ||
      !Number.isFinite(input.runtimeMinutes) ||
      input.runtimeMinutes <= 0 ||
      input.runtimeMinutes > MAX_RUNTIME_MINUTES
    ) {
      return { ok: false, error: 'invalidRuntime' };
    }
    runtimeHours = input.runtimeMinutes / 60;
    totalVolumeGal = totalFlowGph * runtimeHours;
    totalVolumeL = totalFlowLh * runtimeHours;
  }

  const runtimeMinutes = runtimeHours * 60;
  const runtimeFormatted = formatDurationHhMm(runtimeMinutes);
  const avgPerEmitterGal = totalVolumeGal / totalEmitters;
  const avgPerEmitterL = totalVolumeL / totalEmitters;

  let equivalentDepthIn: number | null = null;
  let equivalentDepthMm: number | null = null;
  if (areaSqFt !== null && areaSqM !== null) {
    equivalentDepthMm = totalVolumeL / areaSqM;
    equivalentDepthIn = equivalentDepthMm / MM_PER_INCH;
  }

  const capacityUtilizationPct = (totalFlowGph / maxFlowLimitGph) * 100;
  const exceedsCapacity = totalFlowGph > maxFlowLimitGph + 1e-9;
  const nearCapacity = !exceedsCapacity && capacityUtilizationPct >= CAPACITY_WARN_PCT - 1e-9;
  const recommendedZones = Math.max(1, Math.ceil(totalFlowGph / maxFlowLimitGph - 1e-9));

  const weeklyGal = totalVolumeGal * input.sessionsPerWeek;
  const weeklyL = totalVolumeL * input.sessionsPerWeek;
  const monthlyGal = weeklyGal * WEEKS_PER_MONTH;
  const monthlyL = weeklyL * WEEKS_PER_MONTH;

  const groups: GroupBreakdown[] = input.groups.map((group) => {
    const flowRateGph =
      input.units === 'imperial' ? group.flowRate : group.flowRate / LITERS_PER_GALLON;
    const flowRateLh =
      input.units === 'metric' ? group.flowRate : group.flowRate * LITERS_PER_GALLON;
    const groupFlowGph = group.count * flowRateGph;
    const groupFlowLh = group.count * flowRateLh;
    const sharePct = (groupFlowGph / totalFlowGph) * 100;
    const perEmitterGal = flowRateGph * runtimeHours;
    const perEmitterL = flowRateLh * runtimeHours;
    const groupVolumeGal = groupFlowGph * runtimeHours;
    const groupVolumeL = groupFlowLh * runtimeHours;

    return {
      id: group.id,
      label: group.label,
      count: group.count,
      flowRateGph,
      flowRateLh,
      groupFlowGph,
      groupFlowGpm: groupFlowGph / 60,
      groupFlowLh,
      groupFlowLmin: groupFlowLh / 60,
      sharePct,
      perEmitterGal,
      perEmitterL,
      groupVolumeGal,
      groupVolumeL,
    };
  });

  return {
    ok: true,
    value: {
      input: {
        ...input,
        groups: input.groups.map((g) => ({ ...g })),
      },
      totalEmitters,
      totalFlowGph,
      totalFlowGpm,
      totalFlowLh,
      totalFlowLmin,
      runtimeMinutes,
      runtimeHours,
      runtimeFormatted,
      totalVolumeGal,
      totalVolumeL,
      avgPerEmitterGal,
      avgPerEmitterL,
      equivalentDepthIn,
      equivalentDepthMm,
      areaSqFt,
      areaSqM,
      maxFlowLimitGph,
      maxFlowLimitGpm,
      maxFlowLimitLh,
      maxFlowLimitLmin,
      capacityUtilizationPct,
      nearCapacity,
      exceedsCapacity,
      recommendedZones,
      weeklyGal,
      weeklyL,
      monthlyGal,
      monthlyL,
      groups,
    },
  };
}

function escapeCsvCell(value: string, delimiter: string): string {
  if (/["\r\n]/.test(value) || value.includes(delimiter)) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

export function buildDripCsv(
  result: DripCalculationResult,
  labels: Record<string, string>,
  layout: CsvLayout = { delimiter: ',', decimal: '.' },
): string {
  const label = (key: string, fallback: string) => labels[key] ?? fallback;
  const num = (value: number, digits: number) => value.toFixed(digits).replace('.', layout.decimal);
  const flowUnits = ` (${label('unitGph', 'GPH')} / ${label('unitLh', 'L/h')})`;
  const volumeUnits = ` (${label('unitGal', 'gal')} / ${label('unitL', 'L')})`;
  const rows: string[][] = [
    [label('csvMetric', 'Metric'), label('csvValue', 'Value')],
    [label('totalEmittersLabel', 'Total emitters'), String(result.totalEmitters)],
    [label('totalFlowGphLabel', 'Total flow (GPH)'), num(result.totalFlowGph, 2)],
    [label('totalFlowGpmLabel', 'Total flow (GPM)'), num(result.totalFlowGpm, 3)],
    [label('totalFlowLhLabel', 'Total flow (L/h)'), num(result.totalFlowLh, 2)],
    [label('totalFlowLminLabel', 'Total flow (L/min)'), num(result.totalFlowLmin, 3)],
    [label('runtimeMinutesLabel', 'Runtime (min)'), num(result.runtimeMinutes, 2)],
    [label('runtimeHhMmLabel', 'Runtime (HH:MM)'), result.runtimeFormatted],
    [label('totalVolumeGalLabel', 'Total volume per session (gal)'), num(result.totalVolumeGal, 2)],
    [label('totalVolumeLLabel', 'Total volume per session (L)'), num(result.totalVolumeL, 2)],
    [label('avgPerEmitterGalLabel', 'Average per emitter (gal)'), num(result.avgPerEmitterGal, 3)],
    [label('avgPerEmitterLLabel', 'Average per emitter (L)'), num(result.avgPerEmitterL, 3)],
  ];

  if (result.equivalentDepthIn !== null && result.equivalentDepthMm !== null) {
    rows.push([label('depthInLabel', 'Equivalent depth (in)'), num(result.equivalentDepthIn, 3)]);
    rows.push([label('depthMmLabel', 'Equivalent depth (mm)'), num(result.equivalentDepthMm, 2)]);
  }

  rows.push(
    [label('capacityUsageLabel', 'Valve capacity used (%)'), num(result.capacityUtilizationPct, 1)],
    [label('recommendedZonesLabel', 'Recommended zones'), String(result.recommendedZones)],
    [
      label('sessionsPerWeekLabel', 'Sessions per week'),
      String(result.input.sessionsPerWeek).replace('.', layout.decimal),
    ],
    [label('weeklyGalLabel', 'Weekly usage (gal)'), num(result.weeklyGal, 2)],
    [label('weeklyLLabel', 'Weekly usage (L)'), num(result.weeklyL, 2)],
    [label('monthlyGalLabel', '30-day monthly usage (gal)'), num(result.monthlyGal, 2)],
    [label('monthlyLLabel', '30-day monthly usage (L)'), num(result.monthlyL, 2)],
    [],
    [
      label('groupColName', 'Group'),
      label('groupColCount', 'Emitters'),
      label('groupColRate', 'Rate') + flowUnits,
      label('groupColFlow', 'Group flow') + flowUnits,
      label('groupColShare', 'Share') + ' (%)',
      label('groupColPerEmitter', 'Per emitter') + volumeUnits,
      label('groupColVolume', 'Group volume') + volumeUnits,
    ],
  );

  result.groups.forEach((group, idx) => {
    const groupName = group.label.trim() || `${label('groupDefaultPrefix', 'Group')} ${idx + 1}`;
    rows.push([
      groupName,
      String(group.count),
      `${num(group.flowRateGph, 2)} / ${num(group.flowRateLh, 2)}`,
      `${num(group.groupFlowGph, 2)} / ${num(group.groupFlowLh, 2)}`,
      num(group.sharePct, 1),
      `${num(group.perEmitterGal, 3)} / ${num(group.perEmitterL, 2)}`,
      `${num(group.groupVolumeGal, 2)} / ${num(group.groupVolumeL, 2)}`,
    ]);
  });

  return rows
    .map((row) => row.map((cell) => escapeCsvCell(cell, layout.delimiter)).join(layout.delimiter))
    .join('\r\n');
}
