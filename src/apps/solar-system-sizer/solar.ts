export type PresetId = 'weekend-cabin' | 'camper-van' | 'home-backup' | 'remote-office';

export type BatteryChemistry = 'lifepo4' | 'agm' | 'gel';

export type SystemVoltage = 12 | 24 | 48;

export type LoadType = 'ac' | 'dc';

export type Appliance = {
  id: string;
  name: string;
  labelKey?: string;
  enabled: boolean;
  qty: number;
  runningWatts: number;
  surgeFactor: number;
  hoursPerDay: number;
  loadType: LoadType;
};

export type SolarInput = {
  appliances: Appliance[];
  peakSunHours: number;
  systemVoltage: SystemVoltage;
  chemistry: BatteryChemistry;
  daysOfAutonomy: number;
  panelUnitWatts: number;
  panelDerating: number;
  inverterEfficiency: number;
  safetyMargin: number;
};

export type ChemistrySpec = {
  id: BatteryChemistry;
  maxDod: number;
  chargeEfficiency: number;
};

export const CHEMISTRY_SPECS: Record<BatteryChemistry, ChemistrySpec> = {
  lifepo4: { id: 'lifepo4', maxDod: 0.8, chargeEfficiency: 0.95 },
  agm: { id: 'agm', maxDod: 0.5, chargeEfficiency: 0.8 },
  gel: { id: 'gel', maxDod: 0.5, chargeEfficiency: 0.85 },
};

export const SYSTEM_VOLTAGES: readonly SystemVoltage[] = [12, 24, 48];

export const STANDARD_MPPT_AMPS: readonly number[] = [
  10, 15, 20, 30, 40, 50, 60, 80, 100, 120, 150, 200, 250, 300,
];

export const STANDARD_INVERTER_WATTS: readonly number[] = [
  300, 600, 1000, 1500, 2000, 2500, 3000, 4000, 5000, 6000, 8000, 10000, 12000, 15000,
];

export const MPPT_SAFETY_FACTOR = 1.25;
export const INVERTER_SURGE_MULTIPLIER = 2;

export const BOUNDS = {
  minPeakSunHours: 1.5,
  maxPeakSunHours: 8.0,
  minDaysOfAutonomy: 1,
  maxDaysOfAutonomy: 7,
  minPanelWatts: 100,
  maxPanelWatts: 600,
  minPanelDerating: 0.5,
  maxPanelDerating: 1.0,
  minInverterEfficiency: 0.7,
  maxInverterEfficiency: 0.98,
  minSafetyMargin: 0.0,
  maxSafetyMargin: 1.0,
  minQty: 1,
  maxQty: 50,
  minWatts: 0.1,
  maxWatts: 50000,
  minSurgeFactor: 1.0,
  maxSurgeFactor: 10.0,
  minHours: 0,
  maxHours: 24,
  maxAppliances: 40,
} as const;

export type SolarErrorCode =
  | 'noAppliances'
  | 'noEnabledLoads'
  | 'invalidAppliance'
  | 'invalidSunHours'
  | 'invalidVoltage'
  | 'invalidChemistry'
  | 'invalidAutonomy'
  | 'invalidPanelWatts'
  | 'invalidDerating'
  | 'invalidInverterEff'
  | 'invalidSafetyMargin'
  | 'tooManyAppliances';

export type ApplianceBreakdown = {
  id: string;
  name: string;
  labelKey?: string;
  enabled: boolean;
  loadType: LoadType;
  qty: number;
  runningWatts: number;
  totalRunningWatts: number;
  surgeFactor: number;
  singleUnitSurgeWatts: number;
  surgeDeltaWatts: number;
  hoursPerDay: number;
  rawDailyWh: number;
  adjustedDailyWh: number;
  inverterLossWh: number;
};

export type SolarSizingResult = {
  items: ApplianceBreakdown[];
  enabledCount: number;
  rawAcDailyWh: number;
  adjustedAcDailyWh: number;
  inverterLossDailyWh: number;
  dcDailyWh: number;
  rawTotalDailyWh: number;
  totalDailyWh: number;
  acRunningWatts: number;
  dcRunningWatts: number;
  totalRunningWatts: number;
  maxSingleSurgeDeltaWatts: number;
  peakSurgeWatts: number;
  chemistrySpec: ChemistrySpec;
  daysOfAutonomy: number;
  usableEnergyNeededWh: number;
  usableBatteryKwh: number;
  usableBatteryAh: number;
  batteryBankWh: number;
  batteryBankKwh: number;
  batteryBankAh: number;
  batteryChargeInputWh: number;
  effectiveSunHours: number;
  rawArrayWatts: number;
  panelUnitWatts: number;
  panelCount: number;
  recommendedArrayWatts: number;
  estimatedDailyYieldWh: number;
  solarCoverageRatio: number;
  mpptRawAmps: number;
  mpptMinAmps: number;
  mpptRecommendedAmps: number;
  inverterNeeded: boolean;
  inverterRequiredContinuousWatts: number;
  inverterMinContinuousWatts: number;
  inverterRecommendedWatts: number;
  inverterSurgeRatingWatts: number;
  inverterSurgeOk: boolean;
  systemVoltage: SystemVoltage;
  voltageRecommendation: SystemVoltage;
  voltageBelowRecommended: boolean;
};

export type SolarSizingResponse =
  | { ok: true; data: SolarSizingResult }
  | { ok: false; error: SolarErrorCode };

export type DiagramNodeId = 'solar' | 'mppt' | 'battery' | 'inverter' | 'loads';

export type DiagramNode = {
  id: DiagramNodeId;
  x: number;
  y: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
  active: boolean;
};

export type DiagramEdge = {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  dashed: boolean;
  active: boolean;
};

export type DiagramLayout = {
  width: number;
  height: number;
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  hasDcBypass: boolean;
  dcBypassPath: string;
};

const PRESET_DATA: Record<PresetId, SolarInput> = {
  'weekend-cabin': {
    peakSunHours: 4.5,
    systemVoltage: 24,
    chemistry: 'lifepo4',
    daysOfAutonomy: 2,
    panelUnitWatts: 400,
    panelDerating: 0.8,
    inverterEfficiency: 0.9,
    safetyMargin: 0.25,
    appliances: [
      {
        id: 'cabin-led',
        name: 'LED cabin lights',
        labelKey: 'appCabinLed',
        enabled: true,
        qty: 6,
        runningWatts: 8,
        surgeFactor: 1,
        hoursPerDay: 4,
        loadType: 'dc',
      },
      {
        id: 'cabin-fridge',
        name: 'Compact fridge',
        labelKey: 'appCabinFridge',
        enabled: true,
        qty: 1,
        runningWatts: 70,
        surgeFactor: 3,
        hoursPerDay: 8,
        loadType: 'ac',
      },
      {
        id: 'cabin-pump',
        name: 'DC water pump',
        labelKey: 'appCabinPump',
        enabled: true,
        qty: 1,
        runningWatts: 120,
        surgeFactor: 1,
        hoursPerDay: 0.5,
        loadType: 'dc',
      },
      {
        id: 'cabin-laptop',
        name: 'Laptop & Wi-Fi router',
        labelKey: 'appCabinLaptop',
        enabled: true,
        qty: 1,
        runningWatts: 65,
        surgeFactor: 1,
        hoursPerDay: 4,
        loadType: 'ac',
      },
      {
        id: 'cabin-phone',
        name: 'USB phone chargers',
        labelKey: 'appCabinPhone',
        enabled: true,
        qty: 2,
        runningWatts: 10,
        surgeFactor: 1,
        hoursPerDay: 3,
        loadType: 'dc',
      },
      {
        id: 'cabin-kettle',
        name: 'Electric kettle',
        labelKey: 'appCabinKettle',
        enabled: true,
        qty: 1,
        runningWatts: 1000,
        surgeFactor: 1,
        hoursPerDay: 0.2,
        loadType: 'ac',
      },
    ],
  },
  'camper-van': {
    peakSunHours: 4.0,
    systemVoltage: 12,
    chemistry: 'lifepo4',
    daysOfAutonomy: 2,
    panelUnitWatts: 200,
    panelDerating: 0.8,
    inverterEfficiency: 0.9,
    safetyMargin: 0.25,
    appliances: [
      {
        id: 'van-fridge',
        name: '12V compressor fridge',
        labelKey: 'appVanFridge',
        enabled: true,
        qty: 1,
        runningWatts: 45,
        surgeFactor: 1.5,
        hoursPerDay: 10,
        loadType: 'dc',
      },
      {
        id: 'van-fan',
        name: 'Roof vent fan',
        labelKey: 'appVanFan',
        enabled: true,
        qty: 1,
        runningWatts: 30,
        surgeFactor: 1,
        hoursPerDay: 8,
        loadType: 'dc',
      },
      {
        id: 'van-led',
        name: 'LED puck lights',
        labelKey: 'appVanLed',
        enabled: true,
        qty: 4,
        runningWatts: 4,
        surgeFactor: 1,
        hoursPerDay: 4,
        loadType: 'dc',
      },
      {
        id: 'van-internet',
        name: 'Mobile Wi-Fi / Starlink',
        labelKey: 'appVanInternet',
        enabled: true,
        qty: 1,
        runningWatts: 40,
        surgeFactor: 1,
        hoursPerDay: 6,
        loadType: 'dc',
      },
      {
        id: 'van-laptop',
        name: 'Laptop charger',
        labelKey: 'appVanLaptop',
        enabled: true,
        qty: 1,
        runningWatts: 65,
        surgeFactor: 1,
        hoursPerDay: 4,
        loadType: 'ac',
      },
      {
        id: 'van-induction',
        name: 'Induction cooktop',
        labelKey: 'appVanInduction',
        enabled: true,
        qty: 1,
        runningWatts: 1200,
        surgeFactor: 1,
        hoursPerDay: 0.5,
        loadType: 'ac',
      },
    ],
  },
  'home-backup': {
    peakSunHours: 4.5,
    systemVoltage: 48,
    chemistry: 'lifepo4',
    daysOfAutonomy: 2,
    panelUnitWatts: 400,
    panelDerating: 0.8,
    inverterEfficiency: 0.9,
    safetyMargin: 0.25,
    appliances: [
      {
        id: 'home-fridge',
        name: 'Full-size refrigerator',
        labelKey: 'appHomeFridge',
        enabled: true,
        qty: 1,
        runningWatts: 150,
        surgeFactor: 3.5,
        hoursPerDay: 8,
        loadType: 'ac',
      },
      {
        id: 'home-freezer',
        name: 'Chest freezer',
        labelKey: 'appHomeFreezer',
        enabled: true,
        qty: 1,
        runningWatts: 100,
        surgeFactor: 3,
        hoursPerDay: 6,
        loadType: 'ac',
      },
      {
        id: 'home-pump',
        name: 'Sump / well pump',
        labelKey: 'appHomePump',
        enabled: true,
        qty: 1,
        runningWatts: 750,
        surgeFactor: 3,
        hoursPerDay: 0.5,
        loadType: 'ac',
      },
      {
        id: 'home-wifi',
        name: 'Router & modem',
        labelKey: 'appHomeWifi',
        enabled: true,
        qty: 1,
        runningWatts: 20,
        surgeFactor: 1,
        hoursPerDay: 24,
        loadType: 'ac',
      },
      {
        id: 'home-led',
        name: 'LED house lighting',
        labelKey: 'appHomeLed',
        enabled: true,
        qty: 8,
        runningWatts: 10,
        surgeFactor: 1,
        hoursPerDay: 5,
        loadType: 'ac',
      },
      {
        id: 'home-pc',
        name: 'Home workstations',
        labelKey: 'appHomePc',
        enabled: true,
        qty: 2,
        runningWatts: 80,
        surgeFactor: 1,
        hoursPerDay: 6,
        loadType: 'ac',
      },
      {
        id: 'home-microwave',
        name: 'Microwave oven',
        labelKey: 'appHomeMicrowave',
        enabled: true,
        qty: 1,
        runningWatts: 1000,
        surgeFactor: 1.5,
        hoursPerDay: 0.25,
        loadType: 'ac',
      },
    ],
  },
  'remote-office': {
    peakSunHours: 5.0,
    systemVoltage: 24,
    chemistry: 'lifepo4',
    daysOfAutonomy: 2,
    panelUnitWatts: 400,
    panelDerating: 0.8,
    inverterEfficiency: 0.9,
    safetyMargin: 0.25,
    appliances: [
      {
        id: 'office-workstation',
        name: 'Laptop & monitor',
        labelKey: 'appOfficeWorkstation',
        enabled: true,
        qty: 1,
        runningWatts: 110,
        surgeFactor: 1,
        hoursPerDay: 8,
        loadType: 'ac',
      },
      {
        id: 'office-starlink',
        name: 'Satellite internet',
        labelKey: 'appOfficeStarlink',
        enabled: true,
        qty: 1,
        runningWatts: 55,
        surgeFactor: 1,
        hoursPerDay: 10,
        loadType: 'ac',
      },
      {
        id: 'office-led',
        name: 'LED desk lamps',
        labelKey: 'appOfficeLed',
        enabled: true,
        qty: 2,
        runningWatts: 10,
        surgeFactor: 1,
        hoursPerDay: 6,
        loadType: 'dc',
      },
      {
        id: 'office-hub',
        name: 'USB charging hub',
        labelKey: 'appOfficeHub',
        enabled: true,
        qty: 1,
        runningWatts: 25,
        surgeFactor: 1,
        hoursPerDay: 4,
        loadType: 'dc',
      },
      {
        id: 'office-fan',
        name: 'DC desk fan',
        labelKey: 'appOfficeFan',
        enabled: true,
        qty: 1,
        runningWatts: 20,
        surgeFactor: 1,
        hoursPerDay: 6,
        loadType: 'dc',
      },
      {
        id: 'office-espresso',
        name: 'Coffee maker / kettle',
        labelKey: 'appOfficeEspresso',
        enabled: true,
        qty: 1,
        runningWatts: 900,
        surgeFactor: 1,
        hoursPerDay: 0.2,
        loadType: 'ac',
      },
    ],
  },
};

export const PRESET_IDS: readonly PresetId[] = [
  'weekend-cabin',
  'camper-van',
  'home-backup',
  'remote-office',
];

export function cloneInput(input: SolarInput): SolarInput {
  return {
    ...input,
    appliances: input.appliances.map((item) => ({ ...item })),
  };
}

export function getPresetInput(preset: PresetId): SolarInput {
  const found = PRESET_DATA[preset];
  return cloneInput(found ?? PRESET_DATA['weekend-cabin']);
}

export const DEFAULT_SOLAR_INPUT: SolarInput = getPresetInput('weekend-cabin');

export function pickStandardSize(minValue: number, sizes: readonly number[], overflowStep: number): number {
  if (!Number.isFinite(minValue) || minValue <= 0) return 0;
  for (const size of sizes) {
    if (size >= minValue) return size;
  }
  return Math.ceil(minValue / overflowStep) * overflowStep;
}

export function recommendSystemVoltage(
  arrayWatts: number,
  inverterWatts: number,
  batteryBankWh: number = 0,
): SystemVoltage {
  if (arrayWatts <= 1500 && inverterWatts <= 1500 && batteryBankWh <= 4500) return 12;
  if (arrayWatts <= 3500 && inverterWatts <= 3000 && batteryBankWh <= 9000) return 24;
  return 48;
}

export function calculateSolarSystem(input: SolarInput): SolarSizingResponse {
  if (!Array.isArray(input.appliances) || input.appliances.length === 0) {
    return { ok: false, error: 'noAppliances' };
  }
  if (input.appliances.length > BOUNDS.maxAppliances) {
    return { ok: false, error: 'tooManyAppliances' };
  }
  if (
    !Number.isFinite(input.peakSunHours) ||
    input.peakSunHours < BOUNDS.minPeakSunHours ||
    input.peakSunHours > BOUNDS.maxPeakSunHours
  ) {
    return { ok: false, error: 'invalidSunHours' };
  }
  if (!SYSTEM_VOLTAGES.includes(input.systemVoltage)) {
    return { ok: false, error: 'invalidVoltage' };
  }
  if (!(input.chemistry in CHEMISTRY_SPECS)) {
    return { ok: false, error: 'invalidChemistry' };
  }
  if (
    !Number.isFinite(input.daysOfAutonomy) ||
    !Number.isInteger(input.daysOfAutonomy) ||
    input.daysOfAutonomy < BOUNDS.minDaysOfAutonomy ||
    input.daysOfAutonomy > BOUNDS.maxDaysOfAutonomy
  ) {
    return { ok: false, error: 'invalidAutonomy' };
  }
  if (
    !Number.isFinite(input.panelUnitWatts) ||
    input.panelUnitWatts < BOUNDS.minPanelWatts ||
    input.panelUnitWatts > BOUNDS.maxPanelWatts
  ) {
    return { ok: false, error: 'invalidPanelWatts' };
  }
  if (
    !Number.isFinite(input.panelDerating) ||
    input.panelDerating < BOUNDS.minPanelDerating ||
    input.panelDerating > BOUNDS.maxPanelDerating
  ) {
    return { ok: false, error: 'invalidDerating' };
  }
  if (
    !Number.isFinite(input.inverterEfficiency) ||
    input.inverterEfficiency < BOUNDS.minInverterEfficiency ||
    input.inverterEfficiency > BOUNDS.maxInverterEfficiency
  ) {
    return { ok: false, error: 'invalidInverterEff' };
  }
  if (
    !Number.isFinite(input.safetyMargin) ||
    input.safetyMargin < BOUNDS.minSafetyMargin ||
    input.safetyMargin > BOUNDS.maxSafetyMargin
  ) {
    return { ok: false, error: 'invalidSafetyMargin' };
  }

  const items: ApplianceBreakdown[] = [];
  let enabledCount = 0;
  let rawAcDailyWh = 0;
  let adjustedAcDailyWh = 0;
  let dcDailyWh = 0;
  let acRunningWatts = 0;
  let dcRunningWatts = 0;
  let maxSingleSurgeDeltaWatts = 0;

  for (const app of input.appliances) {
    if (
      !Number.isFinite(app.qty) ||
      !Number.isInteger(app.qty) ||
      app.qty < BOUNDS.minQty ||
      app.qty > BOUNDS.maxQty ||
      !Number.isFinite(app.runningWatts) ||
      app.runningWatts < BOUNDS.minWatts ||
      app.runningWatts > BOUNDS.maxWatts ||
      !Number.isFinite(app.surgeFactor) ||
      app.surgeFactor < BOUNDS.minSurgeFactor ||
      app.surgeFactor > BOUNDS.maxSurgeFactor ||
      !Number.isFinite(app.hoursPerDay) ||
      app.hoursPerDay < BOUNDS.minHours ||
      app.hoursPerDay > BOUNDS.maxHours ||
      (app.loadType !== 'ac' && app.loadType !== 'dc')
    ) {
      return { ok: false, error: 'invalidAppliance' };
    }

    const totalRunningWatts = app.qty * app.runningWatts;
    const singleUnitSurgeWatts = app.runningWatts * app.surgeFactor;
    const surgeDeltaWatts = (app.surgeFactor - 1) * app.runningWatts;
    const rawDailyWh = totalRunningWatts * app.hoursPerDay;
    const adjustedDailyWh =
      app.loadType === 'ac' ? rawDailyWh / input.inverterEfficiency : rawDailyWh;
    const inverterLossWh = adjustedDailyWh - rawDailyWh;

    items.push({
      id: app.id,
      name: app.name,
      labelKey: app.labelKey,
      enabled: app.enabled,
      loadType: app.loadType,
      qty: app.qty,
      runningWatts: app.runningWatts,
      totalRunningWatts,
      surgeFactor: app.surgeFactor,
      singleUnitSurgeWatts,
      surgeDeltaWatts,
      hoursPerDay: app.hoursPerDay,
      rawDailyWh,
      adjustedDailyWh,
      inverterLossWh,
    });

    if (app.enabled) {
      enabledCount += 1;
      if (app.loadType === 'ac') {
        rawAcDailyWh += rawDailyWh;
        adjustedAcDailyWh += adjustedDailyWh;
        acRunningWatts += totalRunningWatts;
        if (surgeDeltaWatts > maxSingleSurgeDeltaWatts) {
          maxSingleSurgeDeltaWatts = surgeDeltaWatts;
        }
      } else {
        dcDailyWh += rawDailyWh;
        dcRunningWatts += totalRunningWatts;
      }
    }
  }

  const rawTotalDailyWh = rawAcDailyWh + dcDailyWh;
  const totalDailyWh = adjustedAcDailyWh + dcDailyWh;

  if (enabledCount === 0 || totalDailyWh <= 0) {
    return { ok: false, error: 'noEnabledLoads' };
  }

  const inverterLossDailyWh = adjustedAcDailyWh - rawAcDailyWh;
  const totalRunningWatts = acRunningWatts + dcRunningWatts;
  const peakSurgeWatts = acRunningWatts + maxSingleSurgeDeltaWatts;

  const chemistrySpec = CHEMISTRY_SPECS[input.chemistry];
  const usableEnergyNeededWh = totalDailyWh * input.daysOfAutonomy;
  const usableBatteryKwh = usableEnergyNeededWh / 1000;
  const usableBatteryAh = usableEnergyNeededWh / input.systemVoltage;
  const batteryBankWh = usableEnergyNeededWh / chemistrySpec.maxDod;
  const batteryBankKwh = batteryBankWh / 1000;
  const batteryBankAh = batteryBankWh / input.systemVoltage;

  const batteryChargeInputWh = totalDailyWh / chemistrySpec.chargeEfficiency;
  const effectiveSunHours = input.peakSunHours * input.panelDerating;
  const rawArrayWatts = batteryChargeInputWh / effectiveSunHours;
  const panelCount = Math.max(1, Math.ceil(rawArrayWatts / input.panelUnitWatts));
  const recommendedArrayWatts = panelCount * input.panelUnitWatts;
  const estimatedDailyYieldWh = recommendedArrayWatts * effectiveSunHours;
  const solarCoverageRatio =
    batteryChargeInputWh > 0 ? estimatedDailyYieldWh / batteryChargeInputWh : 0;

  const mpptRawAmps = recommendedArrayWatts / input.systemVoltage;
  const mpptMinAmps = mpptRawAmps * MPPT_SAFETY_FACTOR;
  const mpptRecommendedAmps = pickStandardSize(mpptMinAmps, STANDARD_MPPT_AMPS, 10);

  const inverterNeeded = acRunningWatts > 0;
  const inverterRequiredContinuousWatts = inverterNeeded
    ? acRunningWatts * (1 + input.safetyMargin)
    : 0;
  const inverterMinContinuousWatts = inverterNeeded
    ? Math.max(inverterRequiredContinuousWatts, peakSurgeWatts / INVERTER_SURGE_MULTIPLIER)
    : 0;
  const inverterRecommendedWatts = inverterNeeded
    ? pickStandardSize(inverterMinContinuousWatts, STANDARD_INVERTER_WATTS, 1000)
    : 0;
  const inverterSurgeRatingWatts = inverterRecommendedWatts * INVERTER_SURGE_MULTIPLIER;
  const inverterSurgeOk = !inverterNeeded || inverterSurgeRatingWatts >= peakSurgeWatts;

  const voltageRecommendation = recommendSystemVoltage(
    recommendedArrayWatts,
    inverterRecommendedWatts,
    batteryBankWh,
  );
  const voltageBelowRecommended = input.systemVoltage < voltageRecommendation;

  return {
    ok: true,
    data: {
      items,
      enabledCount,
      rawAcDailyWh,
      adjustedAcDailyWh,
      inverterLossDailyWh,
      dcDailyWh,
      rawTotalDailyWh,
      totalDailyWh,
      acRunningWatts,
      dcRunningWatts,
      totalRunningWatts,
      maxSingleSurgeDeltaWatts,
      peakSurgeWatts,
      chemistrySpec,
      daysOfAutonomy: input.daysOfAutonomy,
      usableEnergyNeededWh,
      usableBatteryKwh,
      usableBatteryAh,
      batteryBankWh,
      batteryBankKwh,
      batteryBankAh,
      batteryChargeInputWh,
      effectiveSunHours,
      rawArrayWatts,
      panelUnitWatts: input.panelUnitWatts,
      panelCount,
      recommendedArrayWatts,
      estimatedDailyYieldWh,
      solarCoverageRatio,
      mpptRawAmps,
      mpptMinAmps,
      mpptRecommendedAmps,
      inverterNeeded,
      inverterRequiredContinuousWatts,
      inverterMinContinuousWatts,
      inverterRecommendedWatts,
      inverterSurgeRatingWatts,
      inverterSurgeOk,
      systemVoltage: input.systemVoltage,
      voltageRecommendation,
      voltageBelowRecommended,
    },
  };
}

export function buildDiagramLayout(result: SolarSizingResult): DiagramLayout {
  const width = 680;
  const height = 190;
  const nodeW = 112;
  const nodeH = 82;
  const topY = 38;
  const gap = 22;
  const startX = 16;

  const specs: { id: DiagramNodeId; active: boolean }[] = [
    { id: 'solar', active: true },
    { id: 'mppt', active: true },
    { id: 'battery', active: true },
    { id: 'inverter', active: result.inverterNeeded },
    { id: 'loads', active: true },
  ];

  const nodes: DiagramNode[] = specs.map((spec, idx) => {
    const x = startX + idx * (nodeW + gap);
    return {
      id: spec.id,
      x,
      y: topY,
      w: nodeW,
      h: nodeH,
      cx: x + nodeW / 2,
      cy: topY + nodeH / 2,
      active: spec.active,
    };
  });

  const edges: DiagramEdge[] = [
    {
      id: 'solar-mppt',
      x1: nodes[0].x + nodes[0].w,
      y1: nodes[0].cy,
      x2: nodes[1].x,
      y2: nodes[1].cy,
      dashed: false,
      active: true,
    },
    {
      id: 'mppt-battery',
      x1: nodes[1].x + nodes[1].w,
      y1: nodes[1].cy,
      x2: nodes[2].x,
      y2: nodes[2].cy,
      dashed: false,
      active: true,
    },
    {
      id: 'battery-inverter',
      x1: nodes[2].x + nodes[2].w,
      y1: nodes[2].cy,
      x2: nodes[3].x,
      y2: nodes[3].cy,
      dashed: !result.inverterNeeded,
      active: result.inverterNeeded,
    },
    {
      id: 'inverter-loads',
      x1: nodes[3].x + nodes[3].w,
      y1: nodes[3].cy,
      x2: nodes[4].x,
      y2: nodes[4].cy,
      dashed: !result.inverterNeeded,
      active: result.inverterNeeded,
    },
  ];

  const hasDcBypass = result.dcDailyWh > 0;
  const bypassY = topY + nodeH + 34;
  const dcBypassPath = `M ${nodes[2].cx} ${nodes[2].y + nodes[2].h} L ${nodes[2].cx} ${bypassY} L ${nodes[4].cx} ${bypassY} L ${nodes[4].cx} ${nodes[4].y + nodes[4].h}`;

  return {
    width,
    height,
    nodes,
    edges,
    hasDcBypass,
    dcBypassPath,
  };
}

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export type CsvLabels = {
  colAppliance: string;
  colEnabled: string;
  colType: string;
  colQty: string;
  colWatts: string;
  colSurgeFactor: string;
  colHours: string;
  colRawWh: string;
  colAdjustedWh: string;
  yes: string;
  no: string;
  ac: string;
  dc: string;
  summarySection: string;
  metric: string;
  value: string;
  dailyEnergy: string;
  solarArray: string;
  panelCount: string;
  batteryBank: string;
  batteryAh: string;
  mpptCurrent: string;
  inverterSize: string;
  peakSurge: string;
};

export function buildSolarCsv(
  result: SolarSizingResult,
  labels: CsvLabels,
  resolveName: (item: ApplianceBreakdown) => string = (item) => item.name,
): string {
  const header = [
    labels.colAppliance,
    labels.colEnabled,
    labels.colType,
    labels.colQty,
    labels.colWatts,
    labels.colSurgeFactor,
    labels.colHours,
    labels.colRawWh,
    labels.colAdjustedWh,
  ];

  const rows: string[][] = [header];

  for (const item of result.items) {
    rows.push([
      resolveName(item),
      item.enabled ? labels.yes : labels.no,
      item.loadType === 'ac' ? labels.ac : labels.dc,
      String(item.qty),
      String(item.runningWatts),
      item.surgeFactor.toFixed(2),
      String(item.hoursPerDay),
      item.rawDailyWh.toFixed(1),
      item.adjustedDailyWh.toFixed(1),
    ]);
  }

  rows.push([]);
  rows.push([labels.summarySection, labels.metric, labels.value]);
  rows.push(['', labels.dailyEnergy, `${Math.round(result.totalDailyWh)} Wh/day`]);
  rows.push(['', labels.solarArray, `${result.recommendedArrayWatts} W`]);
  rows.push(['', labels.panelCount, `${result.panelCount} x ${result.panelUnitWatts} W`]);
  rows.push(['', labels.batteryBank, `${result.batteryBankKwh.toFixed(2)} kWh`]);
  rows.push(['', labels.batteryAh, `${Math.round(result.batteryBankAh)} Ah @ ${result.systemVoltage} V`]);
  rows.push(['', labels.mpptCurrent, `${result.mpptRecommendedAmps} A`]);
  rows.push(['', labels.inverterSize, `${result.inverterRecommendedWatts} W`]);
  rows.push(['', labels.peakSurge, `${Math.round(result.peakSurgeWatts)} W`]);

  const body = rows
    .map((row) => row.map((cell) => escapeCsvCell(cell)).join(','))
    .join('\r\n');

  return '\uFEFF' + body;
}
