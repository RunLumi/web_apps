export type UnitSystem = 'metric' | 'imperial';

export type RoofMaterialId =
  | 'standing_seam_metal'
  | 'corrugated_metal'
  | 'concrete_clay_tile'
  | 'asphalt_shingle'
  | 'flat_membrane'
  | 'green_roof'
  | 'custom';

export type AreaMode = 'plan' | 'sloped';

export type FirstFlushPresetId = 'light' | 'standard' | 'heavy' | 'us_1gal' | 'us_2gal';

export type ClimateCurveId = 'temperate' | 'monsoon' | 'mediterranean' | 'semi_arid' | 'custom';

export type DemandBreakdown = {
  garden: number;
  toilet: number;
  laundry: number;
  carWash: number;
  custom: number;
};

export type RainwaterInput = {
  units: UnitSystem;
  areaMode: AreaMode;
  roofArea: number; // m² (metric) or ft² (imperial)
  roofPitchDeg: number; // 0..70 degrees (used only when areaMode === 'sloped')
  roofMaterial: RoofMaterialId;
  customRunoffCoeff: number; // 0.05..1.00
  annualRainfall: number; // mm (metric) or in (imperial)
  monthlyRainfall: number[]; // length 12, mm (metric) or in (imperial)
  climateCurve: ClimateCurveId;
  firstFlushPreset: FirstFlushPresetId;
  firstFlushEventsPerMonth: number; // 0..15
  tankCapacity: number; // L (metric) or US gal (imperial)
  initialTankPercent: number; // 0..100
  stormIntensity: number; // mm/hr (metric) or in/hr (imperial)
  demand: DemandBreakdown; // monthly demand in L (metric) or US gal (imperial)
};

export type RainwaterErrorCode =
  | 'invalid_roof_area'
  | 'roof_area_too_large'
  | 'invalid_pitch'
  | 'invalid_runoff_coeff'
  | 'invalid_monthly_rainfall'
  | 'invalid_first_flush_events'
  | 'invalid_tank_capacity'
  | 'invalid_initial_fill'
  | 'invalid_storm_intensity'
  | 'invalid_demand';

export type VolumePair = {
  liters: number;
  cubicMeters: number;
  usGal: number;
};

export type MonthSimulation = {
  monthIndex: number; // 0..11
  rainfallMm: number;
  rainfallIn: number;
  grossHarvestL: number;
  firstFlushLossL: number;
  netHarvestL: number;
  demandL: number;
  startTankL: number;
  usedL: number;
  overflowL: number;
  deficitL: number;
  endTankL: number;
  endTankFillRatio: number; // 0..1
};

export type TankSizeOption = {
  capacityL: number;
  capacityUsGal: number;
  selfSufficiency: number; // 0..1
  annualOverflowL: number;
  annualDeficitL: number;
};

export type DownpipeTierId = 'pipe_50' | 'pipe_75' | 'pipe_100' | 'pipe_2x100' | 'pipe_150';

export type PeakStormResult = {
  intensityMmPerHr: number;
  intensityInPerHr: number;
  flowLPerMin: number;
  flowGpm: number;
  flowM3PerHr: number;
  downpipeTier: DownpipeTierId;
};

export type FirstFlushResult = {
  rateLPer100M2: number;
  rateGalPer100Ft2: number;
  recommendedMinL: number;
  recommendedMaxL: number;
  recommendedMinGal: number;
  recommendedMaxGal: number;
  perEventL: number;
  perEventUsGal: number;
  eventsPerMonth: number;
};

export type RainwaterResult = {
  units: UnitSystem;
  planAreaM2: number;
  planAreaFt2: number;
  inputAreaM2: number;
  inputAreaFt2: number;
  roofPitchDeg: number;
  areaMode: AreaMode;
  runoffCoeff: number;
  annualRainfallMm: number;
  annualRainfallIn: number;
  unitStormYieldLPerMm: number; // L captured per 1 mm rainfall on plan area
  unitStormYieldGalPerIn: number; // US gal captured per 1 in rainfall on plan area
  grossAnnual: VolumePair;
  firstFlushAnnualLoss: VolumePair;
  netAnnualHarvest: VolumePair;
  annualDemand: VolumePair;
  annualUsed: VolumePair;
  annualOverflow: VolumePair;
  annualDeficit: VolumePair;
  tankCapacity: VolumePair;
  optimalTank: VolumePair;
  optimalTankSelfSufficiency: number;
  maxAchievableSelfSufficiency: number;
  selfSufficiency: number; // 0..1
  captureEfficiency: number; // used / netHarvest (0..1)
  overflowRatio: number; // overflow / netHarvest (0..1)
  months: MonthSimulation[];
  tankCurve: TankSizeOption[];
  firstFlush: FirstFlushResult;
  peakStorm: PeakStormResult;
};

export type CalculationOutput =
  | { ok: true; data: RainwaterResult }
  | { ok: false; error: RainwaterErrorCode };

// Exact physical conversion constants
export const LITERS_PER_US_GAL = 3.785411784;
export const LITERS_PER_M3 = 1000;
export const MM_PER_INCH = 25.4;
export const SQ_M_PER_SQ_FT = 0.09290304;
export const GALLONS_PER_SQFT_PER_INCH = (SQ_M_PER_SQ_FT * MM_PER_INCH) / LITERS_PER_US_GAL; // exact 48/77 ≈ 0.623376623

export const MAX_ROOF_AREA_M2 = 50_000;
export const MAX_ROOF_AREA_FT2 = MAX_ROOF_AREA_M2 / SQ_M_PER_SQ_FT;
export const MAX_PITCH_DEG = 70;
export const MIN_RUNOFF_COEFF = 0.05;
export const MAX_RUNOFF_COEFF = 1.0;
export const MAX_MONTHLY_RAIN_MM = 2_000;
export const MAX_FIRST_FLUSH_EVENTS = 15;
export const MAX_TANK_LITERS = 2_000_000;
export const MAX_STORM_INTENSITY_MM_HR = 300;
export const MAX_MONTHLY_DEMAND_L = 500_000;

export const ROOF_MATERIALS: readonly {
  id: Exclude<RoofMaterialId, 'custom'>;
  coeff: number;
}[] = [
  { id: 'standing_seam_metal', coeff: 0.95 },
  { id: 'corrugated_metal', coeff: 0.9 },
  { id: 'concrete_clay_tile', coeff: 0.85 },
  { id: 'asphalt_shingle', coeff: 0.8 },
  { id: 'flat_membrane', coeff: 0.88 },
  { id: 'green_roof', coeff: 0.4 },
] as const;

export const FIRST_FLUSH_RATES_L_PER_100M2: Record<FirstFlushPresetId, number> = {
  light: 20,
  standard: 30,
  heavy: 40,
  us_1gal: LITERS_PER_US_GAL / SQ_M_PER_SQ_FT, // 1 US gal per 100 ft² ≈ 40.7458 L / 100 m²
  us_2gal: (2 * LITERS_PER_US_GAL) / SQ_M_PER_SQ_FT, // 2 US gal per 100 ft² ≈ 81.4917 L / 100 m²
};

export const CLIMATE_CURVES: Record<Exclude<ClimateCurveId, 'custom'>, readonly number[]> = {
  // Each curve sums to exactly 1.000
  temperate: [0.075, 0.068, 0.08, 0.082, 0.09, 0.088, 0.085, 0.084, 0.083, 0.09, 0.088, 0.087],
  monsoon: [0.015, 0.012, 0.02, 0.045, 0.115, 0.155, 0.175, 0.175, 0.145, 0.09, 0.038, 0.015],
  mediterranean: [0.165, 0.15, 0.125, 0.075, 0.035, 0.012, 0.005, 0.008, 0.025, 0.075, 0.145, 0.18],
  semi_arid: [0.055, 0.05, 0.065, 0.09, 0.115, 0.105, 0.13, 0.145, 0.1, 0.065, 0.045, 0.035],
};

export const STANDARD_TANK_SIZES_L: readonly number[] = [
  500, 1000, 2000, 3000, 5000, 7500, 10000, 15000, 20000, 30000, 50000,
];

export const STANDARD_TANK_SIZES_US_GAL: readonly number[] = [
  250, 500, 1000, 1500, 2000, 2500, 3000, 5000, 7500, 10000, 15000,
];

export function distributeAnnualRainfall(
  annualRainfall: number,
  curveId: Exclude<ClimateCurveId, 'custom'>,
): number[] {
  const fractions = CLIMATE_CURVES[curveId];
  return fractions.map((f) => Math.round(annualRainfall * f * 100) / 100);
}

export const DEFAULT_RAINWATER_INPUT: RainwaterInput = {
  units: 'metric',
  areaMode: 'plan',
  roofArea: 120,
  roofPitchDeg: 22,
  roofMaterial: 'standing_seam_metal',
  customRunoffCoeff: 0.85,
  annualRainfall: 1000,
  monthlyRainfall: distributeAnnualRainfall(1000, 'monsoon'),
  climateCurve: 'monsoon',
  firstFlushPreset: 'standard',
  firstFlushEventsPerMonth: 3,
  tankCapacity: 5000,
  initialTankPercent: 0,
  stormIntensity: 50,
  demand: {
    garden: 3200,
    toilet: 3000,
    laundry: 1800,
    carWash: 500,
    custom: 0,
  },
};

export function toVolumePair(liters: number): VolumePair {
  return {
    liters,
    cubicMeters: liters / LITERS_PER_M3,
    usGal: liters / LITERS_PER_US_GAL,
  };
}

export function getRunoffCoeff(material: RoofMaterialId, customCoeff: number): number {
  if (material === 'custom') return customCoeff;
  const found = ROOF_MATERIALS.find((m) => m.id === material);
  return found ? found.coeff : 0.85;
}

export function areaToM2(area: number, units: UnitSystem): number {
  return units === 'imperial' ? area * SQ_M_PER_SQ_FT : area;
}

export function depthToMm(depth: number, units: UnitSystem): number {
  return units === 'imperial' ? depth * MM_PER_INCH : depth;
}

export function volumeToLiters(volume: number, units: UnitSystem): number {
  return units === 'imperial' ? volume * LITERS_PER_US_GAL : volume;
}

export function convertArea(area: number, from: UnitSystem, to: UnitSystem): number {
  if (from === to) return area;
  return from === 'metric' ? area / SQ_M_PER_SQ_FT : area * SQ_M_PER_SQ_FT;
}

export function convertDepth(depth: number, from: UnitSystem, to: UnitSystem): number {
  if (from === to) return depth;
  return from === 'metric' ? depth / MM_PER_INCH : depth * MM_PER_INCH;
}

export function convertVolume(volume: number, from: UnitSystem, to: UnitSystem): number {
  if (from === to) return volume;
  return from === 'metric' ? volume / LITERS_PER_US_GAL : volume * LITERS_PER_US_GAL;
}

/**
 * Pure catchment formula using horizontal plan area.
 * Vertical rainfall falling on planAreaM2 (m²) × rainfallMm (mm) × coeff yields exact liters.
 */
export function calculateSingleCatchmentLiters(
  planAreaM2: number,
  rainfallMm: number,
  runoffCoeff: number,
): number {
  return planAreaM2 * rainfallMm * runoffCoeff;
}

/**
 * Exact Imperial catchment formula using horizontal plan area.
 * planAreaFt2 (ft²) × rainfallIn (in) × coeff × (48/77) yields US gallons.
 */
export function calculateSingleCatchmentUsGal(
  planAreaFt2: number,
  rainfallIn: number,
  runoffCoeff: number,
): number {
  return planAreaFt2 * rainfallIn * runoffCoeff * GALLONS_PER_SQFT_PER_INCH;
}

export function calculateDownpipeTier(flowLPerMin: number): DownpipeTierId {
  if (flowLPerMin <= 60) return 'pipe_50';
  if (flowLPerMin <= 150) return 'pipe_75';
  if (flowLPerMin <= 300) return 'pipe_100';
  if (flowLPerMin <= 500) return 'pipe_2x100';
  return 'pipe_150';
}

function simulateTwelveMonths(
  planAreaM2: number,
  monthlyRainfallMm: readonly number[],
  runoffCoeff: number,
  firstFlushPerEventL: number,
  firstFlushEventsPerMonth: number,
  monthlyDemandL: number,
  tankCapacityL: number,
  initialTankRatio: number,
): {
  months: MonthSimulation[];
  grossAnnualL: number;
  firstFlushAnnualLossL: number;
  netAnnualHarvestL: number;
  annualDemandL: number;
  annualUsedL: number;
  annualOverflowL: number;
  annualDeficitL: number;
} {
  let tankL =
    initialTankRatio <= 0 || !Number.isFinite(tankCapacityL)
      ? 0
      : Math.max(0, Math.min(tankCapacityL, tankCapacityL * initialTankRatio));
  const months: MonthSimulation[] = [];
  let grossAnnualL = 0;
  let firstFlushAnnualLossL = 0;
  let netAnnualHarvestL = 0;
  let annualDemandL = 0;
  let annualUsedL = 0;
  let annualOverflowL = 0;
  let annualDeficitL = 0;

  for (let i = 0; i < 12; i++) {
    const rainMm = monthlyRainfallMm[i];
    const grossHarvestL = calculateSingleCatchmentLiters(planAreaM2, rainMm, runoffCoeff);
    const firstFlushLossL =
      rainMm > 0 ? Math.min(grossHarvestL, firstFlushPerEventL * firstFlushEventsPerMonth) : 0;
    const netHarvestL = grossHarvestL - firstFlushLossL;
    const startTankL = tankL;
    const availableL = startTankL + netHarvestL;
    const usedL = Math.min(availableL, monthlyDemandL);
    const deficitL = monthlyDemandL - usedL;
    const remainingL = availableL - usedL;
    const overflowL = Math.max(0, remainingL - tankCapacityL);
    const endTankL = Math.min(tankCapacityL, remainingL);

    tankL = endTankL;

    months.push({
      monthIndex: i,
      rainfallMm: rainMm,
      rainfallIn: rainMm / MM_PER_INCH,
      grossHarvestL,
      firstFlushLossL,
      netHarvestL,
      demandL: monthlyDemandL,
      startTankL,
      usedL,
      overflowL,
      deficitL,
      endTankL,
      endTankFillRatio: tankCapacityL > 0 ? endTankL / tankCapacityL : 0,
    });

    grossAnnualL += grossHarvestL;
    firstFlushAnnualLossL += firstFlushLossL;
    netAnnualHarvestL += netHarvestL;
    annualDemandL += monthlyDemandL;
    annualUsedL += usedL;
    annualOverflowL += overflowL;
    annualDeficitL += deficitL;
  }

  return {
    months,
    grossAnnualL,
    firstFlushAnnualLossL,
    netAnnualHarvestL,
    annualDemandL,
    annualUsedL,
    annualOverflowL,
    annualDeficitL,
  };
}

export function calculateRainwater(input: RainwaterInput): CalculationOutput {
  if (!Number.isFinite(input.roofArea) || input.roofArea <= 0) {
    return { ok: false, error: 'invalid_roof_area' };
  }

  const inputAreaM2 = areaToM2(input.roofArea, input.units);
  if (inputAreaM2 > MAX_ROOF_AREA_M2) {
    return { ok: false, error: 'roof_area_too_large' };
  }

  if (
    input.areaMode === 'sloped' &&
    (!Number.isFinite(input.roofPitchDeg) ||
      input.roofPitchDeg < 0 ||
      input.roofPitchDeg > MAX_PITCH_DEG)
  ) {
    return { ok: false, error: 'invalid_pitch' };
  }

  const runoffCoeff = getRunoffCoeff(input.roofMaterial, input.customRunoffCoeff);
  if (
    !Number.isFinite(runoffCoeff) ||
    runoffCoeff < MIN_RUNOFF_COEFF ||
    runoffCoeff > MAX_RUNOFF_COEFF
  ) {
    return { ok: false, error: 'invalid_runoff_coeff' };
  }

  if (input.monthlyRainfall.length !== 12) {
    return { ok: false, error: 'invalid_monthly_rainfall' };
  }

  const monthlyRainfallMm: number[] = [];
  for (const r of input.monthlyRainfall) {
    if (!Number.isFinite(r) || r < 0) {
      return { ok: false, error: 'invalid_monthly_rainfall' };
    }
    const mm = depthToMm(r, input.units);
    if (mm > MAX_MONTHLY_RAIN_MM) {
      return { ok: false, error: 'invalid_monthly_rainfall' };
    }
    monthlyRainfallMm.push(mm);
  }

  if (
    !Number.isFinite(input.firstFlushEventsPerMonth) ||
    input.firstFlushEventsPerMonth < 0 ||
    input.firstFlushEventsPerMonth > MAX_FIRST_FLUSH_EVENTS
  ) {
    return { ok: false, error: 'invalid_first_flush_events' };
  }

  if (!Number.isFinite(input.tankCapacity) || input.tankCapacity <= 0) {
    return { ok: false, error: 'invalid_tank_capacity' };
  }
  const tankCapacityL = volumeToLiters(input.tankCapacity, input.units);
  if (tankCapacityL > MAX_TANK_LITERS) {
    return { ok: false, error: 'invalid_tank_capacity' };
  }

  if (
    !Number.isFinite(input.initialTankPercent) ||
    input.initialTankPercent < 0 ||
    input.initialTankPercent > 100
  ) {
    return { ok: false, error: 'invalid_initial_fill' };
  }

  if (!Number.isFinite(input.stormIntensity) || input.stormIntensity <= 0) {
    return { ok: false, error: 'invalid_storm_intensity' };
  }
  const stormIntensityMmHr = depthToMm(input.stormIntensity, input.units);
  if (stormIntensityMmHr > MAX_STORM_INTENSITY_MM_HR) {
    return { ok: false, error: 'invalid_storm_intensity' };
  }

  const demandValues = [
    input.demand.garden,
    input.demand.toilet,
    input.demand.laundry,
    input.demand.carWash,
    input.demand.custom,
  ];
  for (const val of demandValues) {
    if (!Number.isFinite(val) || val < 0) {
      return { ok: false, error: 'invalid_demand' };
    }
  }
  const monthlyDemandRaw = demandValues.reduce((sum, v) => sum + v, 0);
  const monthlyDemandL = volumeToLiters(monthlyDemandRaw, input.units);
  if (monthlyDemandL > MAX_MONTHLY_DEMAND_L) {
    return { ok: false, error: 'invalid_demand' };
  }

  const effectivePitchDeg = input.areaMode === 'sloped' ? input.roofPitchDeg : 0;
  const planAreaM2 =
    input.areaMode === 'sloped'
      ? inputAreaM2 * Math.cos((effectivePitchDeg * Math.PI) / 180)
      : inputAreaM2;
  const planAreaFt2 = planAreaM2 / SQ_M_PER_SQ_FT;
  const inputAreaFt2 = inputAreaM2 / SQ_M_PER_SQ_FT;

  const annualRainfallMm = monthlyRainfallMm.reduce((sum, v) => sum + v, 0);
  const annualRainfallIn = annualRainfallMm / MM_PER_INCH;

  const rateLPer100M2 = FIRST_FLUSH_RATES_L_PER_100M2[input.firstFlushPreset];
  const rateGalPer100Ft2 = (rateLPer100M2 * SQ_M_PER_SQ_FT) / LITERS_PER_US_GAL;
  const perEventL = (planAreaM2 / 100) * rateLPer100M2;
  const recommendedMinL = (planAreaM2 / 100) * 20;
  const recommendedMaxL = (planAreaM2 / 100) * 40;
  const recommendedMinGal = (planAreaFt2 / 100) * 1;
  const recommendedMaxGal = (planAreaFt2 / 100) * 2;

  const sim = simulateTwelveMonths(
    planAreaM2,
    monthlyRainfallMm,
    runoffCoeff,
    perEventL,
    input.firstFlushEventsPerMonth,
    monthlyDemandL,
    tankCapacityL,
    input.initialTankPercent / 100,
  );

  // Peak storm flow via Rational Method: Q = C * I * A
  const flowLPerHr = planAreaM2 * stormIntensityMmHr * runoffCoeff;
  const flowLPerMin = flowLPerHr / 60;
  const flowGpm = flowLPerMin / LITERS_PER_US_GAL;
  const flowM3PerHr = flowLPerHr / LITERS_PER_M3;

  // Tank size optimization curve (evaluate standard commercial sizes)
  const candidateSizesL =
    input.units === 'imperial'
      ? STANDARD_TANK_SIZES_US_GAL.map((g) => g * LITERS_PER_US_GAL)
      : [...STANDARD_TANK_SIZES_L];

  const infiniteSim = simulateTwelveMonths(
    planAreaM2,
    monthlyRainfallMm,
    runoffCoeff,
    perEventL,
    input.firstFlushEventsPerMonth,
    monthlyDemandL,
    Number.POSITIVE_INFINITY,
    0,
  );
  const maxAchievableSelfSufficiency =
    infiniteSim.annualDemandL > 0 ? infiniteSim.annualUsedL / infiniteSim.annualDemandL : 0;

  const tankCurve: TankSizeOption[] = candidateSizesL.map((capL) => {
    const cSim = simulateTwelveMonths(
      planAreaM2,
      monthlyRainfallMm,
      runoffCoeff,
      perEventL,
      input.firstFlushEventsPerMonth,
      monthlyDemandL,
      capL,
      input.initialTankPercent / 100,
    );
    return {
      capacityL: capL,
      capacityUsGal: capL / LITERS_PER_US_GAL,
      selfSufficiency: cSim.annualDemandL > 0 ? cSim.annualUsedL / cSim.annualDemandL : 0,
      annualOverflowL: cSim.annualOverflowL,
      annualDeficitL: cSim.annualDeficitL,
    };
  });

  // Pick smallest standard tank reaching >= 95% of max achievable self-sufficiency (knee of curve)
  const targetSS = maxAchievableSelfSufficiency * 0.95;
  const optimalOption =
    tankCurve.find((opt) => opt.selfSufficiency >= targetSS - 1e-9) ??
    tankCurve[tankCurve.length - 1];

  const selfSufficiency = sim.annualDemandL > 0 ? sim.annualUsedL / sim.annualDemandL : 0;
  const captureEfficiency =
    sim.netAnnualHarvestL > 0 ? sim.annualUsedL / sim.netAnnualHarvestL : 0;
  const overflowRatio =
    sim.netAnnualHarvestL > 0 ? sim.annualOverflowL / sim.netAnnualHarvestL : 0;

  return {
    ok: true,
    data: {
      units: input.units,
      planAreaM2,
      planAreaFt2,
      inputAreaM2,
      inputAreaFt2,
      roofPitchDeg: effectivePitchDeg,
      areaMode: input.areaMode,
      runoffCoeff,
      annualRainfallMm,
      annualRainfallIn,
      unitStormYieldLPerMm: calculateSingleCatchmentLiters(planAreaM2, 1, runoffCoeff),
      unitStormYieldGalPerIn: calculateSingleCatchmentUsGal(planAreaFt2, 1, runoffCoeff),
      grossAnnual: toVolumePair(sim.grossAnnualL),
      firstFlushAnnualLoss: toVolumePair(sim.firstFlushAnnualLossL),
      netAnnualHarvest: toVolumePair(sim.netAnnualHarvestL),
      annualDemand: toVolumePair(sim.annualDemandL),
      annualUsed: toVolumePair(sim.annualUsedL),
      annualOverflow: toVolumePair(sim.annualOverflowL),
      annualDeficit: toVolumePair(sim.annualDeficitL),
      tankCapacity: toVolumePair(tankCapacityL),
      optimalTank: toVolumePair(optimalOption.capacityL),
      optimalTankSelfSufficiency: optimalOption.selfSufficiency,
      maxAchievableSelfSufficiency,
      selfSufficiency,
      captureEfficiency,
      overflowRatio,
      months: sim.months,
      tankCurve,
      firstFlush: {
        rateLPer100M2,
        rateGalPer100Ft2,
        recommendedMinL,
        recommendedMaxL,
        recommendedMinGal,
        recommendedMaxGal,
        perEventL,
        perEventUsGal: perEventL / LITERS_PER_US_GAL,
        eventsPerMonth: input.firstFlushEventsPerMonth,
      },
      peakStorm: {
        intensityMmPerHr: stormIntensityMmHr,
        intensityInPerHr: stormIntensityMmHr / MM_PER_INCH,
        flowLPerMin,
        flowGpm,
        flowM3PerHr,
        downpipeTier: calculateDownpipeTier(flowLPerMin),
      },
    },
  };
}

function escapeCsvCell(cell: string | number): string {
  const s = String(cell);
  if (/[",\r\n]/.test(s)) {
    return `"${s.replaceAll('"', '""')}"`;
  }
  return s;
}

export type CsvLabels = {
  headers: readonly string[];
  monthNames: readonly string[];
  totalLabel: string;
};

export function buildMonthlyCsv(
  result: RainwaterResult,
  labels: CsvLabels,
  units: UnitSystem,
): string {
  const rainVal = (m: MonthSimulation) =>
    units === 'imperial' ? m.rainfallIn.toFixed(2) : m.rainfallMm.toFixed(1);
  const volVal = (liters: number) =>
    units === 'imperial' ? (liters / LITERS_PER_US_GAL).toFixed(1) : liters.toFixed(1);

  const lines: string[] = [labels.headers.map(escapeCsvCell).join(',')];

  for (const m of result.months) {
    lines.push(
      [
        labels.monthNames[m.monthIndex] ?? String(m.monthIndex + 1),
        rainVal(m),
        volVal(m.grossHarvestL),
        volVal(m.firstFlushLossL),
        volVal(m.netHarvestL),
        volVal(m.demandL),
        volVal(m.usedL),
        volVal(m.overflowL),
        volVal(m.deficitL),
        volVal(m.endTankL),
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }

  const totalRain =
    units === 'imperial'
      ? result.annualRainfallIn.toFixed(2)
      : result.annualRainfallMm.toFixed(1);
  lines.push(
    [
      labels.totalLabel,
      totalRain,
      volVal(result.grossAnnual.liters),
      volVal(result.firstFlushAnnualLoss.liters),
      volVal(result.netAnnualHarvest.liters),
      volVal(result.annualDemand.liters),
      volVal(result.annualUsed.liters),
      volVal(result.annualOverflow.liters),
      volVal(result.annualDeficit.liters),
      volVal(result.months[11].endTankL),
    ]
      .map(escapeCsvCell)
      .join(','),
  );

  return lines.join('\n');
}
