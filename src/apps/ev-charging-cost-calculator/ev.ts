export type UnitSystem = 'imperial' | 'metric';
export type CurrencyCode = 'USD' | 'EUR' | 'GBP';
export type TaperProfile = 'flat' | 'standard' | 'aggressive';
export type VehiclePresetId = 'compact' | 'suv' | 'sedan' | 'truck' | 'custom';
export type ChargerPresetId = 'l1' | 'l2_7' | 'l2_11' | 'dc_50' | 'dc_150' | 'dc_250' | 'dc_350' | 'custom';

export const UNIT_SYSTEMS: readonly UnitSystem[] = ['imperial', 'metric'];
export const CURRENCIES: readonly CurrencyCode[] = ['USD', 'EUR', 'GBP'];
export const TAPER_PROFILES: readonly TaperProfile[] = ['flat', 'standard', 'aggressive'];

export const KM_PER_MILE = 1.609344;
export const LITERS_PER_GALLON = 3.785411784;
export const KWH_PER_GALLON_GAS = 33.705;
export const CO2_KG_PER_GALLON_GAS = 8.887;
export const CO2_KG_PER_LITER_GAS = CO2_KG_PER_GALLON_GAS / LITERS_PER_GALLON;
export const COMPARISON_DISTANCE = 10000;
export const COST_BAR_DISTANCE = 100;

export type CurrencyMeta = {
  code: CurrencyCode;
  symbol: string;
  decimals: number;
};

export const CURRENCY_META: Record<CurrencyCode, CurrencyMeta> = {
  USD: { code: 'USD', symbol: '$', decimals: 2 },
  EUR: { code: 'EUR', symbol: '€', decimals: 2 },
  GBP: { code: 'GBP', symbol: '£', decimals: 2 },
};

export type VehiclePreset = {
  id: Exclude<VehiclePresetId, 'custom'>;
  batteryKwh: number;
  efficiencyMiPerKwh: number;
  maxDcPowerKw: number;
};

export const VEHICLE_PRESETS: readonly VehiclePreset[] = [
  { id: 'compact', batteryKwh: 58, efficiencyMiPerKwh: 4.1, maxDcPowerKw: 125 },
  { id: 'suv', batteryKwh: 77, efficiencyMiPerKwh: 3.6, maxDcPowerKw: 235 },
  { id: 'sedan', batteryKwh: 82, efficiencyMiPerKwh: 4.2, maxDcPowerKw: 250 },
  { id: 'truck', batteryKwh: 131, efficiencyMiPerKwh: 2.3, maxDcPowerKw: 300 },
];

export type ChargerPreset = {
  id: Exclude<ChargerPresetId, 'custom'>;
  powerKw: number;
  efficiencyPct: number;
  taperProfile: TaperProfile;
  isDc: boolean;
};

export const CHARGER_PRESETS: readonly ChargerPreset[] = [
  { id: 'l1', powerKw: 1.4, efficiencyPct: 85, taperProfile: 'flat', isDc: false },
  { id: 'l2_7', powerKw: 7.4, efficiencyPct: 89, taperProfile: 'flat', isDc: false },
  { id: 'l2_11', powerKw: 11, efficiencyPct: 90, taperProfile: 'flat', isDc: false },
  { id: 'dc_50', powerKw: 50, efficiencyPct: 93, taperProfile: 'standard', isDc: true },
  { id: 'dc_150', powerKw: 150, efficiencyPct: 94, taperProfile: 'standard', isDc: true },
  { id: 'dc_250', powerKw: 250, efficiencyPct: 94, taperProfile: 'standard', isDc: true },
  { id: 'dc_350', powerKw: 350, efficiencyPct: 95, taperProfile: 'aggressive', isDc: true },
];

export const LIMITS = {
  minBatteryKwh: 5,
  maxBatteryKwh: 250,
  minPowerKw: 0.5,
  maxPowerKw: 500,
  minVehicleMaxDcKw: 10,
  maxVehicleMaxDcKw: 500,
  minStartSocPct: 0,
  maxStartSocPct: 99,
  minTargetSocPct: 1,
  maxTargetSocPct: 100,
  minChargingEfficiencyPct: 50,
  maxChargingEfficiencyPct: 100,
  minElectricityRate: 0,
  maxElectricityRate: 5,
  minEvEfficiencyMiPerKwh: 0.5,
  maxEvEfficiencyMiPerKwh: 10,
  minEvKwhPer100Km: 6,
  maxEvKwhPer100Km: 125,
  minGasMpg: 5,
  maxGasMpg: 120,
  minGasLPer100Km: 2,
  maxGasLPer100Km: 50,
  minGasPricePerGal: 0,
  maxGasPricePerGal: 20,
  minGasPricePerL: 0,
  maxGasPricePerL: 6,
  minGridCo2KgPerKwh: 0,
  maxGridCo2KgPerKwh: 1.5,
} as const;

export type EvInput = {
  batteryKwh: number;
  chargerPowerKw: number;
  vehicleMaxDcKw: number;
  startSocPct: number;
  targetSocPct: number;
  chargingEfficiencyPct: number;
  taperProfile: TaperProfile;
  electricityRate: number;
  evEfficiencyMiPerKwh: number;
  gasMpg: number;
  gasPricePerGal: number;
  homeBenchmarkRate: number;
  homeBenchmarkEffPct: number;
  dcBenchmarkRate: number;
  dcBenchmarkEffPct: number;
  gridCo2KgPerKwh: number;
};

export const DEFAULT_INPUT: EvInput = {
  batteryKwh: 77,
  chargerPowerKw: 150,
  vehicleMaxDcKw: 235,
  startSocPct: 10,
  targetSocPct: 80,
  chargingEfficiencyPct: 94,
  taperProfile: 'standard',
  electricityRate: 0.38,
  evEfficiencyMiPerKwh: 3.6,
  gasMpg: 28,
  gasPricePerGal: 3.5,
  homeBenchmarkRate: 0.16,
  homeBenchmarkEffPct: 89,
  dcBenchmarkRate: 0.38,
  dcBenchmarkEffPct: 94,
  gridCo2KgPerKwh: 0.386,
};

export type ValidationErrorKey =
  | 'errBatteryRange'
  | 'errChargerPowerRange'
  | 'errVehicleMaxDcRange'
  | 'errSocRange'
  | 'errSocOrder'
  | 'errChargingEffRange'
  | 'errElectricityRateRange'
  | 'errEvEfficiencyRange'
  | 'errGasMpgRange'
  | 'errGasPriceRange'
  | 'errBenchmarkRateRange'
  | 'errGridCo2Range';

export type CurvePoint = {
  minute: number;
  socPct: number;
  powerKw: number;
  batteryKwhAdded: number;
  taperFactor: number;
};

export type SegmentMetrics = {
  startSocPct: number;
  targetSocPct: number;
  socAddedPct: number;
  energyBatteryKwh: number;
  energyWallKwh: number;
  efficiencyLossKwh: number;
  durationMinutes: number;
  avgPowerKw: number;
  minutesPerSocPct: number;
  sessionCost: number;
  addedRangeMi: number;
  addedRangeKm: number;
};

export type CostComparisonEntry = {
  id: 'homeL2' | 'session' | 'dcFast' | 'gas';
  costPer100Mi: number;
  costPer100Km: number;
  costPerMile: number;
  costPerKm: number;
};

export type EvSimulationResult = {
  effectivePeakKw: number;
  taperKneeSocPct: number | null;
  taperKneeMinute: number | null;
  session: SegmentMetrics;
  sessionStartMinute: number;
  sessionEndMinute: number;
  sweetSpot10to80: SegmentMetrics;
  block60to80: SegmentMetrics;
  penalty80to100: SegmentMetrics;
  penaltySpeedRatioVsSweetSpot: number;
  penaltySpeedRatioVs60to80: number;
  costPerMile: number;
  costPerKm: number;
  costPer100Mi: number;
  costPer100Km: number;
  mpgeWallToWheel: number;
  gasCostPerMile: number;
  gasCostPerKm: number;
  equivalentGasPricePerGal: number;
  equivalentGasPricePerLiter: number;
  savingsPer10kMi: number;
  savingsPer10kKm: number;
  evCo2KgPer10kMi: number;
  gasCo2KgPer10kMi: number;
  co2SavedKgPer10kMi: number;
  evCo2KgPer10kKm: number;
  gasCo2KgPer10kKm: number;
  co2SavedKgPer10kKm: number;
  fullCurve: CurvePoint[];
  comparisonBars: CostComparisonEntry[];
  evKwhPer100Km: number;
  gasLPer100Km: number;
};

export type SimulationOutcome =
  | { ok: true; data: EvSimulationResult }
  | { ok: false; error: ValidationErrorKey };

type TaperAnchor = readonly [number, number];

const TAPER_CURVES: Record<TaperProfile, readonly TaperAnchor[]> = {
  flat: [
    [0, 1.0],
    [100, 1.0],
  ],
  standard: [
    [0, 1.0],
    [55, 1.0],
    [65, 0.82],
    [75, 0.6],
    [80, 0.45],
    [88, 0.25],
    [95, 0.14],
    [100, 0.08],
  ],
  aggressive: [
    [0, 1.0],
    [35, 1.0],
    [50, 0.72],
    [65, 0.48],
    [80, 0.3],
    [90, 0.16],
    [95, 0.1],
    [100, 0.06],
  ],
};

export function getTaperKneeSoc(profile: TaperProfile): number | null {
  if (profile === 'standard') return 55;
  if (profile === 'aggressive') return 35;
  return null;
}

export function getTaperFactor(socPct: number, profile: TaperProfile): number {
  const clamped = Math.min(Math.max(socPct, 0), 100);
  if (profile === 'flat') return 1.0;

  const anchors = TAPER_CURVES[profile];
  for (let i = 0; i < anchors.length - 1; i += 1) {
    const a = anchors[i];
    const b = anchors[i + 1];
    if (!a || !b) continue;
    if (clamped >= a[0] && clamped <= b[0]) {
      const span = b[0] - a[0];
      if (span <= 0) return a[1];
      const t = (clamped - a[0]) / span;
      return a[1] + (b[1] - a[1]) * t;
    }
  }
  const last = anchors[anchors.length - 1];
  return last ? last[1] : 1.0;
}

export function miPerKwhToKwhPer100Km(miPerKwh: number): number {
  if (!Number.isFinite(miPerKwh) || miPerKwh <= 0) return 0;
  return 100 / (miPerKwh * KM_PER_MILE);
}

export function kwhPer100KmToMiPerKwh(kwhPer100Km: number): number {
  if (!Number.isFinite(kwhPer100Km) || kwhPer100Km <= 0) return 0;
  return 100 / (kwhPer100Km * KM_PER_MILE);
}

export function mpgToLPer100Km(mpg: number): number {
  if (!Number.isFinite(mpg) || mpg <= 0) return 0;
  return (100 * LITERS_PER_GALLON) / (mpg * KM_PER_MILE);
}

export function lPer100KmToMpg(lPer100Km: number): number {
  if (!Number.isFinite(lPer100Km) || lPer100Km <= 0) return 0;
  return (100 * LITERS_PER_GALLON) / (lPer100Km * KM_PER_MILE);
}

export function pricePerGalToPerLiter(pricePerGal: number): number {
  return pricePerGal / LITERS_PER_GALLON;
}

export function pricePerLiterToPerGal(pricePerLiter: number): number {
  return pricePerLiter * LITERS_PER_GALLON;
}

export function getEffectivePeakKw(
  chargerPowerKw: number,
  vehicleMaxDcKw: number,
  taperProfile: TaperProfile,
): number {
  if (taperProfile === 'flat') return chargerPowerKw;
  return Math.min(chargerPowerKw, vehicleMaxDcKw);
}

function integrateSegment(
  batteryKwh: number,
  effectivePeakKw: number,
  startSocPct: number,
  targetSocPct: number,
  chargingEfficiencyPct: number,
  taperProfile: TaperProfile,
  electricityRate: number,
  evEfficiencyMiPerKwh: number,
): SegmentMetrics {
  const stepMax = 0.5;
  const span = Math.max(0, targetSocPct - startSocPct);
  const steps = Math.max(1, Math.ceil(span / stepMax));
  const ds = span / steps;

  let elapsedMinutes = 0;
  let energyBatteryKwh = 0;

  for (let i = 0; i < steps; i += 1) {
    const s0 = startSocPct + i * ds;
    const sMid = s0 + ds * 0.5;
    const factor = getTaperFactor(sMid, taperProfile);
    const powerKw = Math.max(0.05, effectivePeakKw * factor);
    const sliceKwh = (batteryKwh * ds) / 100;
    const sliceMinutes = (sliceKwh / powerKw) * 60;
    elapsedMinutes += sliceMinutes;
    energyBatteryKwh += sliceKwh;
  }

  const effRatio = chargingEfficiencyPct / 100;
  const energyWallKwh = energyBatteryKwh / effRatio;
  const efficiencyLossKwh = energyWallKwh - energyBatteryKwh;
  const avgPowerKw = elapsedMinutes > 0 ? energyBatteryKwh / (elapsedMinutes / 60) : 0;
  const minutesPerSocPct = span > 0 ? elapsedMinutes / span : 0;
  const sessionCost = energyWallKwh * electricityRate;
  const addedRangeMi = energyBatteryKwh * evEfficiencyMiPerKwh;
  const addedRangeKm = addedRangeMi * KM_PER_MILE;

  return {
    startSocPct,
    targetSocPct,
    socAddedPct: span,
    energyBatteryKwh,
    energyWallKwh,
    efficiencyLossKwh,
    durationMinutes: elapsedMinutes,
    avgPowerKw,
    minutesPerSocPct,
    sessionCost,
    addedRangeMi,
    addedRangeKm,
  };
}

function buildFullCurve(
  batteryKwh: number,
  effectivePeakKw: number,
  taperProfile: TaperProfile,
): CurvePoint[] {
  const step = 1;
  const points: CurvePoint[] = [];
  let elapsedMinutes = 0;
  let addedKwh = 0;

  const initialFactor = getTaperFactor(0, taperProfile);
  points.push({
    minute: 0,
    socPct: 0,
    powerKw: effectivePeakKw * initialFactor,
    batteryKwhAdded: 0,
    taperFactor: initialFactor,
  });

  for (let soc = step; soc <= 100; soc += step) {
    const sMid = soc - step * 0.5;
    const midFactor = getTaperFactor(sMid, taperProfile);
    const midPowerKw = Math.max(0.05, effectivePeakKw * midFactor);
    const sliceKwh = (batteryKwh * step) / 100;
    elapsedMinutes += (sliceKwh / midPowerKw) * 60;
    addedKwh += sliceKwh;

    const endFactor = getTaperFactor(soc, taperProfile);
    points.push({
      minute: elapsedMinutes,
      socPct: soc,
      powerKw: effectivePeakKw * endFactor,
      batteryKwhAdded: addedKwh,
      taperFactor: endFactor,
    });
  }

  return points;
}

function interpolateMinuteAtSoc(curve: readonly CurvePoint[], targetSoc: number): number {
  const clamped = Math.min(Math.max(targetSoc, 0), 100);
  for (let i = 0; i < curve.length - 1; i += 1) {
    const a = curve[i];
    const b = curve[i + 1];
    if (!a || !b) continue;
    if (clamped >= a.socPct && clamped <= b.socPct) {
      const span = b.socPct - a.socPct;
      if (span <= 0) return a.minute;
      const t = (clamped - a.socPct) / span;
      return a.minute + (b.minute - a.minute) * t;
    }
  }
  const last = curve[curve.length - 1];
  return last ? last.minute : 0;
}

function validateInput(input: EvInput): ValidationErrorKey | null {
  if (
    !Number.isFinite(input.batteryKwh) ||
    input.batteryKwh < LIMITS.minBatteryKwh ||
    input.batteryKwh > LIMITS.maxBatteryKwh
  ) {
    return 'errBatteryRange';
  }
  if (
    !Number.isFinite(input.chargerPowerKw) ||
    input.chargerPowerKw < LIMITS.minPowerKw ||
    input.chargerPowerKw > LIMITS.maxPowerKw
  ) {
    return 'errChargerPowerRange';
  }
  if (
    !Number.isFinite(input.vehicleMaxDcKw) ||
    input.vehicleMaxDcKw < LIMITS.minVehicleMaxDcKw ||
    input.vehicleMaxDcKw > LIMITS.maxVehicleMaxDcKw
  ) {
    return 'errVehicleMaxDcRange';
  }
  if (
    !Number.isFinite(input.startSocPct) ||
    !Number.isFinite(input.targetSocPct) ||
    input.startSocPct < LIMITS.minStartSocPct ||
    input.startSocPct > LIMITS.maxStartSocPct ||
    input.targetSocPct < LIMITS.minTargetSocPct ||
    input.targetSocPct > LIMITS.maxTargetSocPct
  ) {
    return 'errSocRange';
  }
  if (input.targetSocPct <= input.startSocPct) {
    return 'errSocOrder';
  }
  if (
    !Number.isFinite(input.chargingEfficiencyPct) ||
    input.chargingEfficiencyPct < LIMITS.minChargingEfficiencyPct ||
    input.chargingEfficiencyPct > LIMITS.maxChargingEfficiencyPct
  ) {
    return 'errChargingEffRange';
  }
  if (
    !Number.isFinite(input.electricityRate) ||
    input.electricityRate < LIMITS.minElectricityRate ||
    input.electricityRate > LIMITS.maxElectricityRate
  ) {
    return 'errElectricityRateRange';
  }
  if (
    !Number.isFinite(input.evEfficiencyMiPerKwh) ||
    input.evEfficiencyMiPerKwh < LIMITS.minEvEfficiencyMiPerKwh ||
    input.evEfficiencyMiPerKwh > LIMITS.maxEvEfficiencyMiPerKwh
  ) {
    return 'errEvEfficiencyRange';
  }
  if (
    !Number.isFinite(input.gasMpg) ||
    input.gasMpg < LIMITS.minGasMpg ||
    input.gasMpg > LIMITS.maxGasMpg
  ) {
    return 'errGasMpgRange';
  }
  if (
    !Number.isFinite(input.gasPricePerGal) ||
    input.gasPricePerGal < LIMITS.minGasPricePerGal ||
    input.gasPricePerGal > LIMITS.maxGasPricePerGal
  ) {
    return 'errGasPriceRange';
  }
  if (
    !Number.isFinite(input.homeBenchmarkRate) ||
    input.homeBenchmarkRate < LIMITS.minElectricityRate ||
    input.homeBenchmarkRate > LIMITS.maxElectricityRate ||
    !Number.isFinite(input.dcBenchmarkRate) ||
    input.dcBenchmarkRate < LIMITS.minElectricityRate ||
    input.dcBenchmarkRate > LIMITS.maxElectricityRate ||
    !Number.isFinite(input.homeBenchmarkEffPct) ||
    input.homeBenchmarkEffPct < LIMITS.minChargingEfficiencyPct ||
    input.homeBenchmarkEffPct > LIMITS.maxChargingEfficiencyPct ||
    !Number.isFinite(input.dcBenchmarkEffPct) ||
    input.dcBenchmarkEffPct < LIMITS.minChargingEfficiencyPct ||
    input.dcBenchmarkEffPct > LIMITS.maxChargingEfficiencyPct
  ) {
    return 'errBenchmarkRateRange';
  }
  if (
    !Number.isFinite(input.gridCo2KgPerKwh) ||
    input.gridCo2KgPerKwh < LIMITS.minGridCo2KgPerKwh ||
    input.gridCo2KgPerKwh > LIMITS.maxGridCo2KgPerKwh
  ) {
    return 'errGridCo2Range';
  }
  return null;
}

export function simulateEvCharging(input: EvInput): SimulationOutcome {
  const err = validateInput(input);
  if (err !== null) {
    return { ok: false, error: err };
  }

  const effectivePeakKw = getEffectivePeakKw(
    input.chargerPowerKw,
    input.vehicleMaxDcKw,
    input.taperProfile,
  );

  const session = integrateSegment(
    input.batteryKwh,
    effectivePeakKw,
    input.startSocPct,
    input.targetSocPct,
    input.chargingEfficiencyPct,
    input.taperProfile,
    input.electricityRate,
    input.evEfficiencyMiPerKwh,
  );

  const sweetSpot10to80 = integrateSegment(
    input.batteryKwh,
    effectivePeakKw,
    10,
    80,
    input.chargingEfficiencyPct,
    input.taperProfile,
    input.electricityRate,
    input.evEfficiencyMiPerKwh,
  );

  const block60to80 = integrateSegment(
    input.batteryKwh,
    effectivePeakKw,
    60,
    80,
    input.chargingEfficiencyPct,
    input.taperProfile,
    input.electricityRate,
    input.evEfficiencyMiPerKwh,
  );

  const penalty80to100 = integrateSegment(
    input.batteryKwh,
    effectivePeakKw,
    80,
    100,
    input.chargingEfficiencyPct,
    input.taperProfile,
    input.electricityRate,
    input.evEfficiencyMiPerKwh,
  );

  const fullCurve = buildFullCurve(input.batteryKwh, effectivePeakKw, input.taperProfile);
  const taperKneeSocPct = getTaperKneeSoc(input.taperProfile);
  const taperKneeMinute =
    taperKneeSocPct !== null ? interpolateMinuteAtSoc(fullCurve, taperKneeSocPct) : null;
  const sessionStartMinute = interpolateMinuteAtSoc(fullCurve, input.startSocPct);
  const sessionEndMinute = interpolateMinuteAtSoc(fullCurve, input.targetSocPct);

  const effRatio = input.chargingEfficiencyPct / 100;
  const wallKwhPerMile = 1 / (input.evEfficiencyMiPerKwh * effRatio);
  const wallKwhPerKm = wallKwhPerMile / KM_PER_MILE;

  const costPerMile = wallKwhPerMile * input.electricityRate;
  const costPerKm = costPerMile / KM_PER_MILE;
  const costPer100Mi = costPerMile * COST_BAR_DISTANCE;
  const costPer100Km = costPerKm * COST_BAR_DISTANCE;
  const mpgeWallToWheel = KWH_PER_GALLON_GAS / wallKwhPerMile;

  const homeWallKwhPerMile = 1 / (input.evEfficiencyMiPerKwh * (input.homeBenchmarkEffPct / 100));
  const homeCostPerMile = homeWallKwhPerMile * input.homeBenchmarkRate;
  const homeCostPerKm = homeCostPerMile / KM_PER_MILE;

  const dcWallKwhPerMile = 1 / (input.evEfficiencyMiPerKwh * (input.dcBenchmarkEffPct / 100));
  const dcCostPerMile = dcWallKwhPerMile * input.dcBenchmarkRate;
  const dcCostPerKm = dcCostPerMile / KM_PER_MILE;

  const gasCostPerMile = input.gasPricePerGal / input.gasMpg;
  const gasCostPerKm = gasCostPerMile / KM_PER_MILE;

  const equivalentGasPricePerGal = costPerMile * input.gasMpg;
  const equivalentGasPricePerLiter = pricePerGalToPerLiter(equivalentGasPricePerGal);

  const savingsPer10kMi = (gasCostPerMile - costPerMile) * COMPARISON_DISTANCE;
  const savingsPer10kKm = (gasCostPerKm - costPerKm) * COMPARISON_DISTANCE;

  const evCo2KgPer10kMi = wallKwhPerMile * COMPARISON_DISTANCE * input.gridCo2KgPerKwh;
  const gasCo2KgPer10kMi = (COMPARISON_DISTANCE / input.gasMpg) * CO2_KG_PER_GALLON_GAS;
  const co2SavedKgPer10kMi = gasCo2KgPer10kMi - evCo2KgPer10kMi;

  const evCo2KgPer10kKm = wallKwhPerKm * COMPARISON_DISTANCE * input.gridCo2KgPerKwh;
  const gasCo2KgPer10kKm = (COMPARISON_DISTANCE / KM_PER_MILE / input.gasMpg) * CO2_KG_PER_GALLON_GAS;
  const co2SavedKgPer10kKm = gasCo2KgPer10kKm - evCo2KgPer10kKm;

  const comparisonBars: CostComparisonEntry[] = [
    {
      id: 'homeL2',
      costPerMile: homeCostPerMile,
      costPerKm: homeCostPerKm,
      costPer100Mi: homeCostPerMile * COST_BAR_DISTANCE,
      costPer100Km: homeCostPerKm * COST_BAR_DISTANCE,
    },
    {
      id: 'session',
      costPerMile,
      costPerKm,
      costPer100Mi,
      costPer100Km,
    },
    {
      id: 'dcFast',
      costPerMile: dcCostPerMile,
      costPerKm: dcCostPerKm,
      costPer100Mi: dcCostPerMile * COST_BAR_DISTANCE,
      costPer100Km: dcCostPerKm * COST_BAR_DISTANCE,
    },
    {
      id: 'gas',
      costPerMile: gasCostPerMile,
      costPerKm: gasCostPerKm,
      costPer100Mi: gasCostPerMile * COST_BAR_DISTANCE,
      costPer100Km: gasCostPerKm * COST_BAR_DISTANCE,
    },
  ];

  const penaltySpeedRatioVsSweetSpot =
    sweetSpot10to80.minutesPerSocPct > 0
      ? penalty80to100.minutesPerSocPct / sweetSpot10to80.minutesPerSocPct
      : 1;
  const penaltySpeedRatioVs60to80 =
    block60to80.minutesPerSocPct > 0
      ? penalty80to100.minutesPerSocPct / block60to80.minutesPerSocPct
      : 1;

  return {
    ok: true,
    data: {
      effectivePeakKw,
      taperKneeSocPct,
      taperKneeMinute,
      session,
      sessionStartMinute,
      sessionEndMinute,
      sweetSpot10to80,
      block60to80,
      penalty80to100,
      penaltySpeedRatioVsSweetSpot,
      penaltySpeedRatioVs60to80,
      costPerMile,
      costPerKm,
      costPer100Mi,
      costPer100Km,
      mpgeWallToWheel,
      gasCostPerMile,
      gasCostPerKm,
      equivalentGasPricePerGal,
      equivalentGasPricePerLiter,
      savingsPer10kMi,
      savingsPer10kKm,
      evCo2KgPer10kMi,
      gasCo2KgPer10kMi,
      co2SavedKgPer10kMi,
      evCo2KgPer10kKm,
      gasCo2KgPer10kKm,
      co2SavedKgPer10kKm,
      fullCurve,
      comparisonBars,
      evKwhPer100Km: miPerKwhToKwhPer100Km(input.evEfficiencyMiPerKwh),
      gasLPer100Km: mpgToLPer100Km(input.gasMpg),
    },
  };
}

export type ChargeCurveGeometry = {
  width: number;
  height: number;
  padLeft: number;
  padRight: number;
  padTop: number;
  padBottom: number;
  plotW: number;
  plotH: number;
  maxMinutes: number;
  maxPowerKw: number;
  powerLinePath: string;
  powerAreaPath: string;
  socLinePath: string;
  sessionStartX: number;
  sessionEndX: number;
  kneeX: number | null;
  xTicks: number[];
  powerTicks: number[];
  socTicks: number[];
};

function buildNiceMax(value: number): number {
  if (value <= 0) return 10;
  const magnitude = Math.pow(10, Math.floor(Math.log10(value)));
  const normalized = value / magnitude;
  if (normalized <= 1.2) return 1.2 * magnitude;
  if (normalized <= 1.5) return 1.5 * magnitude;
  if (normalized <= 2) return 2 * magnitude;
  if (normalized <= 2.5) return 2.5 * magnitude;
  if (normalized <= 3) return 3 * magnitude;
  if (normalized <= 4) return 4 * magnitude;
  if (normalized <= 5) return 5 * magnitude;
  if (normalized <= 6) return 6 * magnitude;
  if (normalized <= 8) return 8 * magnitude;
  return 10 * magnitude;
}

export function buildChargeCurveGeometry(result: EvSimulationResult): ChargeCurveGeometry {
  const width = 640;
  const height = 270;
  const padLeft = 52;
  const padRight = 46;
  const padTop = 22;
  const padBottom = 38;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const lastPoint = result.fullCurve[result.fullCurve.length - 1];
  const rawMaxMin = lastPoint ? lastPoint.minute : 60;
  const maxMinutes = Math.max(1, rawMaxMin);
  const maxPowerKw = buildNiceMax(Math.max(1, result.effectivePeakKw));

  const toX = (minute: number): number => padLeft + (minute / maxMinutes) * plotW;
  const toPowerY = (kw: number): number => padTop + (1 - kw / maxPowerKw) * plotH;
  const toSocY = (soc: number): number => padTop + (1 - soc / 100) * plotH;

  let powerLinePath = '';
  let socLinePath = '';

  for (let i = 0; i < result.fullCurve.length; i += 1) {
    const pt = result.fullCurve[i];
    if (!pt) continue;
    const x = toX(pt.minute).toFixed(1);
    const yp = toPowerY(pt.powerKw).toFixed(1);
    const ys = toSocY(pt.socPct).toFixed(1);
    if (i === 0) {
      powerLinePath += `M ${x} ${yp}`;
      socLinePath += `M ${x} ${ys}`;
    } else {
      powerLinePath += ` L ${x} ${yp}`;
      socLinePath += ` L ${x} ${ys}`;
    }
  }

  const baseY = (padTop + plotH).toFixed(1);
  const firstX = padLeft.toFixed(1);
  const lastX = (padLeft + plotW).toFixed(1);
  const powerAreaPath = `${powerLinePath} L ${lastX} ${baseY} L ${firstX} ${baseY} Z`;

  const xTicks: number[] = [];
  const xCount = 5;
  for (let i = 0; i <= xCount; i += 1) {
    xTicks.push((maxMinutes * i) / xCount);
  }

  const powerTicks: number[] = [];
  for (let i = 0; i <= 4; i += 1) {
    powerTicks.push((maxPowerKw * i) / 4);
  }

  const socTicks: number[] = [0, 25, 50, 75, 100];

  return {
    width,
    height,
    padLeft,
    padRight,
    padTop,
    padBottom,
    plotW,
    plotH,
    maxMinutes,
    maxPowerKw,
    powerLinePath,
    powerAreaPath,
    socLinePath,
    sessionStartX: toX(result.sessionStartMinute),
    sessionEndX: toX(result.sessionEndMinute),
    kneeX: result.taperKneeMinute !== null ? toX(result.taperKneeMinute) : null,
    xTicks,
    powerTicks,
    socTicks,
  };
}

export function findNearestCurvePoint(
  curve: readonly CurvePoint[],
  targetMinute: number,
): CurvePoint | null {
  if (curve.length === 0) return null;
  let best: CurvePoint = curve[0]!;
  let bestDist = Math.abs(best.minute - targetMinute);
  for (let i = 1; i < curve.length; i += 1) {
    const candidate = curve[i];
    if (!candidate) continue;
    const dist = Math.abs(candidate.minute - targetMinute);
    if (dist < bestDist) {
      best = candidate;
      bestDist = dist;
    }
  }
  return best;
}

export function formatDurationParts(totalMinutes: number): { hours: number; minutes: number } {
  const rounded = Math.max(0, Math.round(totalMinutes));
  return {
    hours: Math.floor(rounded / 60),
    minutes: rounded % 60,
  };
}
