export const DAYS_PER_YEAR = 365;
export const DAYS_PER_MONTH = DAYS_PER_YEAR / 12;

export const MAX_APPLIANCES = 25;
export const MAX_ACTIVE_WATTS = 50000;
export const MAX_STANDBY_WATTS = 5000;
export const MAX_HOURS_PER_DAY = 24;
export const MAX_DAYS_PER_WEEK = 7;
export const MAX_QUANTITY = 100;
export const MAX_RATE = 100000;
export const MAX_CARBON_INTENSITY = 2000;
export const MAX_UPGRADE_PRICE = 1000000000;
export const MAX_NAME_LENGTH = 60;

export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'CAD' | 'AUD' | 'VND' | 'JPY';

export const CURRENCY_CODES: readonly CurrencyCode[] = [
  'USD',
  'EUR',
  'GBP',
  'CAD',
  'AUD',
  'VND',
  'JPY',
];

export const CURRENCY_DECIMALS: Readonly<Record<CurrencyCode, number>> = {
  USD: 2,
  EUR: 2,
  GBP: 2,
  CAD: 2,
  AUD: 2,
  VND: 0,
  JPY: 0,
};

export type ApplianceCategory =
  | 'cooling-heating'
  | 'kitchen'
  | 'laundry-ev'
  | 'computing'
  | 'entertainment'
  | 'lighting';

export const APPLIANCE_CATEGORIES: readonly ApplianceCategory[] = [
  'cooling-heating',
  'kitchen',
  'laundry-ev',
  'computing',
  'entertainment',
  'lighting',
];

export type RatePresetId = 'us-avg' | 'ca-tou' | 'uk-cap' | 'eu-avg' | 'vn-tier';

export type RatePreset = {
  id: RatePresetId;
  currency: CurrencyCode;
  flatRate: number;
  peakRate: number;
  offPeakRate: number;
  peakSharePct: number;
  carbonIntensityGPerKwh: number;
};

export const RATE_PRESETS: readonly RatePreset[] = [
  {
    id: 'us-avg',
    currency: 'USD',
    flatRate: 0.17,
    peakRate: 0.28,
    offPeakRate: 0.12,
    peakSharePct: 35,
    carbonIntensityGPerKwh: 385,
  },
  {
    id: 'ca-tou',
    currency: 'USD',
    flatRate: 0.32,
    peakRate: 0.48,
    offPeakRate: 0.24,
    peakSharePct: 35,
    carbonIntensityGPerKwh: 210,
  },
  {
    id: 'uk-cap',
    currency: 'GBP',
    flatRate: 0.25,
    peakRate: 0.35,
    offPeakRate: 0.14,
    peakSharePct: 35,
    carbonIntensityGPerKwh: 160,
  },
  {
    id: 'eu-avg',
    currency: 'EUR',
    flatRate: 0.30,
    peakRate: 0.42,
    offPeakRate: 0.20,
    peakSharePct: 35,
    carbonIntensityGPerKwh: 250,
  },
  {
    id: 'vn-tier',
    currency: 'VND',
    flatRate: 2500,
    peakRate: 3800,
    offPeakRate: 1600,
    peakSharePct: 35,
    carbonIntensityGPerKwh: 610,
  },
];

export type LibraryAppliance = {
  id: string;
  category: ApplianceCategory;
  activeWatts: number;
  dutyCyclePct: number;
  standbyWatts: number;
  hoursPerDay: number;
  daysPerWeek: number;
  quantity: number;
};

export const APPLIANCE_LIBRARY: readonly LibraryAppliance[] = [
  {
    id: 'central-ac',
    category: 'cooling-heating',
    activeWatts: 3500,
    dutyCyclePct: 45,
    standbyWatts: 5,
    hoursPerDay: 8,
    daysPerWeek: 7,
    quantity: 1,
  },
  {
    id: 'split-ac',
    category: 'cooling-heating',
    activeWatts: 1200,
    dutyCyclePct: 50,
    standbyWatts: 3,
    hoursPerDay: 8,
    daysPerWeek: 7,
    quantity: 1,
  },
  {
    id: 'space-heater',
    category: 'cooling-heating',
    activeWatts: 1500,
    dutyCyclePct: 80,
    standbyWatts: 1,
    hoursPerDay: 4,
    daysPerWeek: 7,
    quantity: 1,
  },
  {
    id: 'heat-pump',
    category: 'cooling-heating',
    activeWatts: 2800,
    dutyCyclePct: 40,
    standbyWatts: 5,
    hoursPerDay: 8,
    daysPerWeek: 7,
    quantity: 1,
  },
  {
    id: 'ceiling-fan',
    category: 'cooling-heating',
    activeWatts: 60,
    dutyCyclePct: 100,
    standbyWatts: 0,
    hoursPerDay: 8,
    daysPerWeek: 7,
    quantity: 1,
  },
  {
    id: 'dehumidifier',
    category: 'cooling-heating',
    activeWatts: 500,
    dutyCyclePct: 60,
    standbyWatts: 2,
    hoursPerDay: 10,
    daysPerWeek: 7,
    quantity: 1,
  },
  {
    id: 'fridge',
    category: 'kitchen',
    activeWatts: 180,
    dutyCyclePct: 35,
    standbyWatts: 0,
    hoursPerDay: 24,
    daysPerWeek: 7,
    quantity: 1,
  },
  {
    id: 'chest-freezer',
    category: 'kitchen',
    activeWatts: 120,
    dutyCyclePct: 30,
    standbyWatts: 0,
    hoursPerDay: 24,
    daysPerWeek: 7,
    quantity: 1,
  },
  {
    id: 'induction-stove',
    category: 'kitchen',
    activeWatts: 2000,
    dutyCyclePct: 60,
    standbyWatts: 2,
    hoursPerDay: 1,
    daysPerWeek: 7,
    quantity: 1,
  },
  {
    id: 'electric-oven',
    category: 'kitchen',
    activeWatts: 2400,
    dutyCyclePct: 50,
    standbyWatts: 3,
    hoursPerDay: 1,
    daysPerWeek: 5,
    quantity: 1,
  },
  {
    id: 'microwave',
    category: 'kitchen',
    activeWatts: 1100,
    dutyCyclePct: 100,
    standbyWatts: 3,
    hoursPerDay: 0.25,
    daysPerWeek: 7,
    quantity: 1,
  },
  {
    id: 'dishwasher',
    category: 'kitchen',
    activeWatts: 1500,
    dutyCyclePct: 65,
    standbyWatts: 2,
    hoursPerDay: 1.5,
    daysPerWeek: 5,
    quantity: 1,
  },
  {
    id: 'coffee-maker',
    category: 'kitchen',
    activeWatts: 1000,
    dutyCyclePct: 100,
    standbyWatts: 2,
    hoursPerDay: 0.25,
    daysPerWeek: 7,
    quantity: 1,
  },
  {
    id: 'electric-kettle',
    category: 'kitchen',
    activeWatts: 1800,
    dutyCyclePct: 100,
    standbyWatts: 0,
    hoursPerDay: 0.2,
    daysPerWeek: 7,
    quantity: 1,
  },
  {
    id: 'rice-cooker',
    category: 'kitchen',
    activeWatts: 700,
    dutyCyclePct: 80,
    standbyWatts: 30,
    hoursPerDay: 0.75,
    daysPerWeek: 7,
    quantity: 1,
  },
  {
    id: 'ev-charger-l2',
    category: 'laundry-ev',
    activeWatts: 7200,
    dutyCyclePct: 100,
    standbyWatts: 4,
    hoursPerDay: 2,
    daysPerWeek: 5,
    quantity: 1,
  },
  {
    id: 'washer',
    category: 'laundry-ev',
    activeWatts: 500,
    dutyCyclePct: 70,
    standbyWatts: 2,
    hoursPerDay: 1,
    daysPerWeek: 4,
    quantity: 1,
  },
  {
    id: 'dryer',
    category: 'laundry-ev',
    activeWatts: 3000,
    dutyCyclePct: 80,
    standbyWatts: 2,
    hoursPerDay: 1,
    daysPerWeek: 4,
    quantity: 1,
  },
  {
    id: 'water-heater',
    category: 'laundry-ev',
    activeWatts: 4500,
    dutyCyclePct: 30,
    standbyWatts: 0,
    hoursPerDay: 6,
    daysPerWeek: 7,
    quantity: 1,
  },
  {
    id: 'gaming-pc',
    category: 'computing',
    activeWatts: 450,
    dutyCyclePct: 100,
    standbyWatts: 5,
    hoursPerDay: 4,
    daysPerWeek: 7,
    quantity: 1,
  },
  {
    id: 'laptop-work',
    category: 'computing',
    activeWatts: 65,
    dutyCyclePct: 100,
    standbyWatts: 2,
    hoursPerDay: 8,
    daysPerWeek: 5,
    quantity: 1,
  },
  {
    id: 'monitor-27',
    category: 'computing',
    activeWatts: 35,
    dutyCyclePct: 100,
    standbyWatts: 1,
    hoursPerDay: 8,
    daysPerWeek: 5,
    quantity: 1,
  },
  {
    id: 'wifi-router',
    category: 'computing',
    activeWatts: 12,
    dutyCyclePct: 100,
    standbyWatts: 0,
    hoursPerDay: 24,
    daysPerWeek: 7,
    quantity: 1,
  },
  {
    id: 'led-tv-55',
    category: 'entertainment',
    activeWatts: 110,
    dutyCyclePct: 100,
    standbyWatts: 4,
    hoursPerDay: 4,
    daysPerWeek: 7,
    quantity: 1,
  },
  {
    id: 'game-console',
    category: 'entertainment',
    activeWatts: 180,
    dutyCyclePct: 100,
    standbyWatts: 12,
    hoursPerDay: 2,
    daysPerWeek: 5,
    quantity: 1,
  },
  {
    id: 'led-bulb',
    category: 'lighting',
    activeWatts: 9,
    dutyCyclePct: 100,
    standbyWatts: 0,
    hoursPerDay: 5,
    daysPerWeek: 7,
    quantity: 1,
  },
  {
    id: 'incandescent-bulb',
    category: 'lighting',
    activeWatts: 60,
    dutyCyclePct: 100,
    standbyWatts: 0,
    hoursPerDay: 5,
    daysPerWeek: 7,
    quantity: 1,
  },
];

export type HomePresetId = 'apartment-2br' | 'wfh-office' | 'ev-heat-pump';

export type HomePresetEntry = {
  libraryId: string;
  quantity?: number;
  hoursPerDay?: number;
  daysPerWeek?: number;
  dutyCyclePct?: number;
};

export type HomePreset = {
  id: HomePresetId;
  items: readonly HomePresetEntry[];
};

export const HOME_PRESETS: readonly HomePreset[] = [
  {
    id: 'apartment-2br',
    items: [
      { libraryId: 'split-ac', hoursPerDay: 6, daysPerWeek: 7 },
      { libraryId: 'fridge' },
      { libraryId: 'induction-stove', hoursPerDay: 1 },
      { libraryId: 'coffee-maker' },
      { libraryId: 'washer', daysPerWeek: 4 },
      { libraryId: 'wifi-router' },
      { libraryId: 'led-tv-55', hoursPerDay: 4 },
      { libraryId: 'laptop-work' },
      { libraryId: 'led-bulb', quantity: 8 },
    ],
  },
  {
    id: 'wfh-office',
    items: [
      { libraryId: 'split-ac', hoursPerDay: 8, daysPerWeek: 5 },
      { libraryId: 'gaming-pc', hoursPerDay: 6, daysPerWeek: 5 },
      { libraryId: 'laptop-work', hoursPerDay: 8, daysPerWeek: 5 },
      { libraryId: 'monitor-27', quantity: 2, hoursPerDay: 8, daysPerWeek: 5 },
      { libraryId: 'wifi-router' },
      { libraryId: 'coffee-maker', hoursPerDay: 0.35 },
      { libraryId: 'electric-kettle', hoursPerDay: 0.25 },
      { libraryId: 'led-bulb', quantity: 4, hoursPerDay: 6 },
    ],
  },
  {
    id: 'ev-heat-pump',
    items: [
      { libraryId: 'ev-charger-l2', hoursPerDay: 2, daysPerWeek: 5 },
      { libraryId: 'heat-pump', hoursPerDay: 8, daysPerWeek: 7 },
      { libraryId: 'water-heater', hoursPerDay: 6, daysPerWeek: 7 },
      { libraryId: 'fridge' },
      { libraryId: 'dishwasher', daysPerWeek: 5 },
      { libraryId: 'dryer', daysPerWeek: 4 },
      { libraryId: 'induction-stove', hoursPerDay: 1.2 },
      { libraryId: 'wifi-router' },
      { libraryId: 'led-tv-55', hoursPerDay: 3.5 },
      { libraryId: 'led-bulb', quantity: 10 },
    ],
  },
];

export type ApplianceItem = {
  id: string;
  name: string;
  activeWatts: number;
  dutyCyclePct: number;
  standbyWatts: number;
  hoursPerDay: number;
  daysPerWeek: number;
  quantity: number;
};

export type TariffConfig = {
  currency: CurrencyCode;
  flatRate: number;
  touEnabled: boolean;
  peakRate: number;
  offPeakRate: number;
  peakSharePct: number;
  carbonIntensityGPerKwh: number;
};

export const DEFAULT_TARIFF: TariffConfig = {
  currency: 'USD',
  flatRate: 0.17,
  touEnabled: false,
  peakRate: 0.28,
  offPeakRate: 0.12,
  peakSharePct: 35,
  carbonIntensityGPerKwh: 385,
};

export type ApplianceBreakdown = {
  id: string;
  name: string;
  quantity: number;
  activeWatts: number;
  dutyCyclePct: number;
  standbyWatts: number;
  hoursPerDay: number;
  daysPerWeek: number;
  avgActiveClockHoursPerDay: number;
  standbyHoursPerDay: number;
  activeDailyKwh: number;
  standbyDailyKwh: number;
  totalDailyKwh: number;
  monthlyKwh: number;
  annualKwh: number;
  activeMonthlyKwh: number;
  standbyMonthlyKwh: number;
  activeAnnualKwh: number;
  standbyAnnualKwh: number;
  dailyCost: number;
  monthlyCost: number;
  annualCost: number;
  activeAnnualCost: number;
  standbyAnnualCost: number;
  annualCo2Kg: number;
  costSharePct: number;
  standbySharePct: number;
};

export type LoadSummary = {
  items: ApplianceBreakdown[];
  effectiveRate: number;
  flatRate: number;
  touEnabled: boolean;
  touPeakAnnualCost: number;
  touOffPeakAnnualCost: number;
  flatAnnualCost: number;
  touVsFlatAnnualDiff: number;
  activeDailyKwh: number;
  standbyDailyKwh: number;
  totalDailyKwh: number;
  activeMonthlyKwh: number;
  standbyMonthlyKwh: number;
  totalMonthlyKwh: number;
  activeAnnualKwh: number;
  standbyAnnualKwh: number;
  totalAnnualKwh: number;
  activeDailyCost: number;
  standbyDailyCost: number;
  totalDailyCost: number;
  activeMonthlyCost: number;
  standbyMonthlyCost: number;
  totalMonthlyCost: number;
  activeAnnualCost: number;
  standbyAnnualCost: number;
  totalAnnualCost: number;
  dailyCo2Kg: number;
  monthlyCo2Kg: number;
  annualCo2Kg: number;
  standbySharePct: number;
  peakConnectedWatts: number;
};

export type UpgradeInput = {
  oldWatts: number;
  oldDutyCyclePct: number;
  oldStandbyWatts: number;
  newWatts: number;
  newDutyCyclePct: number;
  newStandbyWatts: number;
  hoursPerDay: number;
  daysPerWeek: number;
  quantity: number;
  purchasePrice: number;
  ratePerKwh: number;
  carbonIntensityGPerKwh: number;
};

export const DEFAULT_UPGRADE_INPUT: Omit<UpgradeInput, 'ratePerKwh' | 'carbonIntensityGPerKwh'> = {
  oldWatts: 60,
  oldDutyCyclePct: 100,
  oldStandbyWatts: 0,
  newWatts: 9,
  newDutyCyclePct: 100,
  newStandbyWatts: 0,
  hoursPerDay: 5,
  daysPerWeek: 7,
  quantity: 4,
  purchasePrice: 24,
};

export type UpgradeResult = {
  oldAnnualKwh: number;
  newAnnualKwh: number;
  savedAnnualKwh: number;
  savedMonthlyKwh: number;
  oldAnnualCost: number;
  newAnnualCost: number;
  savedAnnualCost: number;
  savedMonthlyCost: number;
  savedAnnualCo2Kg: number;
  paybackMonths: number | null;
  paybackYears: number | null;
  tenYearNetSavings: number;
  status: 'saves' | 'same' | 'costs-more';
};

export function findLibraryAppliance(id: string): LibraryAppliance | undefined {
  return APPLIANCE_LIBRARY.find((item) => item.id === id);
}

export function buildPresetAppliances(
  presetId: HomePresetId,
  nameLookup: (libraryId: string) => string,
): ApplianceItem[] {
  const preset = HOME_PRESETS.find((p) => p.id === presetId);
  if (!preset) return [];
  const result: ApplianceItem[] = [];
  for (let i = 0; i < preset.items.length; i += 1) {
    const entry = preset.items[i];
    const lib = findLibraryAppliance(entry.libraryId);
    if (!lib) continue;
    result.push({
      id: `${presetId}-${lib.id}-${i}`,
      name: nameLookup(lib.id),
      activeWatts: lib.activeWatts,
      dutyCyclePct: entry.dutyCyclePct ?? lib.dutyCyclePct,
      standbyWatts: lib.standbyWatts,
      hoursPerDay: entry.hoursPerDay ?? lib.hoursPerDay,
      daysPerWeek: entry.daysPerWeek ?? lib.daysPerWeek,
      quantity: entry.quantity ?? lib.quantity,
    });
  }
  return result;
}

export function validateAppliance(item: ApplianceItem): boolean {
  return (
    Number.isFinite(item.activeWatts) &&
    item.activeWatts >= 0 &&
    item.activeWatts <= MAX_ACTIVE_WATTS &&
    Number.isFinite(item.dutyCyclePct) &&
    item.dutyCyclePct >= 0 &&
    item.dutyCyclePct <= 100 &&
    Number.isFinite(item.standbyWatts) &&
    item.standbyWatts >= 0 &&
    item.standbyWatts <= MAX_STANDBY_WATTS &&
    Number.isFinite(item.hoursPerDay) &&
    item.hoursPerDay >= 0 &&
    item.hoursPerDay <= MAX_HOURS_PER_DAY &&
    Number.isFinite(item.daysPerWeek) &&
    item.daysPerWeek >= 0 &&
    item.daysPerWeek <= MAX_DAYS_PER_WEEK &&
    Number.isInteger(item.quantity) &&
    item.quantity >= 1 &&
    item.quantity <= MAX_QUANTITY
  );
}

export function validateTariff(tariff: TariffConfig): boolean {
  const baseValid =
    Number.isFinite(tariff.flatRate) &&
    tariff.flatRate >= 0 &&
    tariff.flatRate <= MAX_RATE &&
    Number.isFinite(tariff.carbonIntensityGPerKwh) &&
    tariff.carbonIntensityGPerKwh >= 0 &&
    tariff.carbonIntensityGPerKwh <= MAX_CARBON_INTENSITY;
  if (!baseValid) return false;
  if (!tariff.touEnabled) return true;
  return (
    Number.isFinite(tariff.peakRate) &&
    tariff.peakRate >= 0 &&
    tariff.peakRate <= MAX_RATE &&
    Number.isFinite(tariff.offPeakRate) &&
    tariff.offPeakRate >= 0 &&
    tariff.offPeakRate <= MAX_RATE &&
    Number.isFinite(tariff.peakSharePct) &&
    tariff.peakSharePct >= 0 &&
    tariff.peakSharePct <= 100
  );
}

export function computeEffectiveRate(tariff: TariffConfig): number {
  if (!tariff.touEnabled) return tariff.flatRate;
  const peakFrac = tariff.peakSharePct / 100;
  return tariff.peakRate * peakFrac + tariff.offPeakRate * (1 - peakFrac);
}

export function computeDailyEnergy(
  activeWatts: number,
  dutyCyclePct: number,
  standbyWatts: number,
  hoursPerDay: number,
  daysPerWeek: number,
  quantity: number,
): {
  avgActiveClockHoursPerDay: number;
  standbyHoursPerDay: number;
  activeDailyKwh: number;
  standbyDailyKwh: number;
  totalDailyKwh: number;
} {
  const avgActiveClockHoursPerDay = hoursPerDay * (daysPerWeek / 7);
  const standbyHoursPerDay = Math.max(0, 24 - avgActiveClockHoursPerDay);
  const activeDailyKwh =
    (activeWatts * (dutyCyclePct / 100) * avgActiveClockHoursPerDay * quantity) / 1000;
  const standbyDailyKwh = (standbyWatts * standbyHoursPerDay * quantity) / 1000;
  return {
    avgActiveClockHoursPerDay,
    standbyHoursPerDay,
    activeDailyKwh,
    standbyDailyKwh,
    totalDailyKwh: activeDailyKwh + standbyDailyKwh,
  };
}

export function calculateLoadSummary(
  appliances: readonly ApplianceItem[],
  tariff: TariffConfig,
): LoadSummary | null {
  if (appliances.length > MAX_APPLIANCES) return null;
  if (!validateTariff(tariff)) return null;
  for (const item of appliances) {
    if (!validateAppliance(item)) return null;
  }

  const effectiveRate = computeEffectiveRate(tariff);
  const rawItems: ApplianceBreakdown[] = [];

  let activeDailyKwh = 0;
  let standbyDailyKwh = 0;
  let peakConnectedWatts = 0;

  for (const item of appliances) {
    const energy = computeDailyEnergy(
      item.activeWatts,
      item.dutyCyclePct,
      item.standbyWatts,
      item.hoursPerDay,
      item.daysPerWeek,
      item.quantity,
    );
    const activeMonthlyKwh = energy.activeDailyKwh * DAYS_PER_MONTH;
    const standbyMonthlyKwh = energy.standbyDailyKwh * DAYS_PER_MONTH;
    const activeAnnualKwh = energy.activeDailyKwh * DAYS_PER_YEAR;
    const standbyAnnualKwh = energy.standbyDailyKwh * DAYS_PER_YEAR;
    const monthlyKwh = energy.totalDailyKwh * DAYS_PER_MONTH;
    const annualKwh = energy.totalDailyKwh * DAYS_PER_YEAR;
    const activeAnnualCost = activeAnnualKwh * effectiveRate;
    const standbyAnnualCost = standbyAnnualKwh * effectiveRate;
    const annualCost = annualKwh * effectiveRate;
    const dailyCost = energy.totalDailyKwh * effectiveRate;
    const monthlyCost = monthlyKwh * effectiveRate;
    const annualCo2Kg = (annualKwh * tariff.carbonIntensityGPerKwh) / 1000;
    const standbySharePct =
      energy.totalDailyKwh > 0 ? (energy.standbyDailyKwh / energy.totalDailyKwh) * 100 : 0;

    activeDailyKwh += energy.activeDailyKwh;
    standbyDailyKwh += energy.standbyDailyKwh;
    if (item.hoursPerDay > 0 && item.daysPerWeek > 0) {
      peakConnectedWatts += item.activeWatts * item.quantity;
    }

    rawItems.push({
      id: item.id,
      name: item.name,
      quantity: item.quantity,
      activeWatts: item.activeWatts,
      dutyCyclePct: item.dutyCyclePct,
      standbyWatts: item.standbyWatts,
      hoursPerDay: item.hoursPerDay,
      daysPerWeek: item.daysPerWeek,
      avgActiveClockHoursPerDay: energy.avgActiveClockHoursPerDay,
      standbyHoursPerDay: energy.standbyHoursPerDay,
      activeDailyKwh: energy.activeDailyKwh,
      standbyDailyKwh: energy.standbyDailyKwh,
      totalDailyKwh: energy.totalDailyKwh,
      monthlyKwh,
      annualKwh,
      activeMonthlyKwh,
      standbyMonthlyKwh,
      activeAnnualKwh,
      standbyAnnualKwh,
      dailyCost,
      monthlyCost,
      annualCost,
      activeAnnualCost,
      standbyAnnualCost,
      annualCo2Kg,
      costSharePct: 0,
      standbySharePct,
    });
  }

  const totalDailyKwh = activeDailyKwh + standbyDailyKwh;
  const activeMonthlyKwh = activeDailyKwh * DAYS_PER_MONTH;
  const standbyMonthlyKwh = standbyDailyKwh * DAYS_PER_MONTH;
  const totalMonthlyKwh = totalDailyKwh * DAYS_PER_MONTH;
  const activeAnnualKwh = activeDailyKwh * DAYS_PER_YEAR;
  const standbyAnnualKwh = standbyDailyKwh * DAYS_PER_YEAR;
  const totalAnnualKwh = totalDailyKwh * DAYS_PER_YEAR;

  const activeDailyCost = activeDailyKwh * effectiveRate;
  const standbyDailyCost = standbyDailyKwh * effectiveRate;
  const totalDailyCost = totalDailyKwh * effectiveRate;
  const activeMonthlyCost = activeMonthlyKwh * effectiveRate;
  const standbyMonthlyCost = standbyMonthlyKwh * effectiveRate;
  const totalMonthlyCost = totalMonthlyKwh * effectiveRate;
  const activeAnnualCost = activeAnnualKwh * effectiveRate;
  const standbyAnnualCost = standbyAnnualKwh * effectiveRate;
  const totalAnnualCost = totalAnnualKwh * effectiveRate;

  const dailyCo2Kg = (totalDailyKwh * tariff.carbonIntensityGPerKwh) / 1000;
  const monthlyCo2Kg = (totalMonthlyKwh * tariff.carbonIntensityGPerKwh) / 1000;
  const annualCo2Kg = (totalAnnualKwh * tariff.carbonIntensityGPerKwh) / 1000;

  const peakFrac = tariff.touEnabled ? tariff.peakSharePct / 100 : 0;
  const touPeakAnnualCost = tariff.touEnabled ? totalAnnualKwh * peakFrac * tariff.peakRate : 0;
  const touOffPeakAnnualCost = tariff.touEnabled
    ? totalAnnualKwh * (1 - peakFrac) * tariff.offPeakRate
    : 0;
  const flatAnnualCost = totalAnnualKwh * tariff.flatRate;
  const touVsFlatAnnualDiff = tariff.touEnabled ? totalAnnualCost - flatAnnualCost : 0;

  const standbySharePct = totalDailyKwh > 0 ? (standbyDailyKwh / totalDailyKwh) * 100 : 0;

  const items = rawItems
    .map((entry) => ({
      ...entry,
      costSharePct: totalAnnualKwh > 0 ? (entry.annualKwh / totalAnnualKwh) * 100 : 0,
    }))
    .sort((a, b) => b.annualKwh - a.annualKwh);

  return {
    items,
    effectiveRate,
    flatRate: tariff.flatRate,
    touEnabled: tariff.touEnabled,
    touPeakAnnualCost,
    touOffPeakAnnualCost,
    flatAnnualCost,
    touVsFlatAnnualDiff,
    activeDailyKwh,
    standbyDailyKwh,
    totalDailyKwh,
    activeMonthlyKwh,
    standbyMonthlyKwh,
    totalMonthlyKwh,
    activeAnnualKwh,
    standbyAnnualKwh,
    totalAnnualKwh,
    activeDailyCost,
    standbyDailyCost,
    totalDailyCost,
    activeMonthlyCost,
    standbyMonthlyCost,
    totalMonthlyCost,
    activeAnnualCost,
    standbyAnnualCost,
    totalAnnualCost,
    dailyCo2Kg,
    monthlyCo2Kg,
    annualCo2Kg,
    standbySharePct,
    peakConnectedWatts,
  };
}

export function calculateUpgradePayback(input: UpgradeInput): UpgradeResult | null {
  const valid =
    Number.isFinite(input.oldWatts) &&
    input.oldWatts >= 0 &&
    input.oldWatts <= MAX_ACTIVE_WATTS &&
    Number.isFinite(input.oldDutyCyclePct) &&
    input.oldDutyCyclePct >= 0 &&
    input.oldDutyCyclePct <= 100 &&
    Number.isFinite(input.oldStandbyWatts) &&
    input.oldStandbyWatts >= 0 &&
    input.oldStandbyWatts <= MAX_STANDBY_WATTS &&
    Number.isFinite(input.newWatts) &&
    input.newWatts >= 0 &&
    input.newWatts <= MAX_ACTIVE_WATTS &&
    Number.isFinite(input.newDutyCyclePct) &&
    input.newDutyCyclePct >= 0 &&
    input.newDutyCyclePct <= 100 &&
    Number.isFinite(input.newStandbyWatts) &&
    input.newStandbyWatts >= 0 &&
    input.newStandbyWatts <= MAX_STANDBY_WATTS &&
    Number.isFinite(input.hoursPerDay) &&
    input.hoursPerDay >= 0 &&
    input.hoursPerDay <= MAX_HOURS_PER_DAY &&
    Number.isFinite(input.daysPerWeek) &&
    input.daysPerWeek >= 0 &&
    input.daysPerWeek <= MAX_DAYS_PER_WEEK &&
    Number.isInteger(input.quantity) &&
    input.quantity >= 1 &&
    input.quantity <= MAX_QUANTITY &&
    Number.isFinite(input.purchasePrice) &&
    input.purchasePrice >= 0 &&
    input.purchasePrice <= MAX_UPGRADE_PRICE &&
    Number.isFinite(input.ratePerKwh) &&
    input.ratePerKwh >= 0 &&
    input.ratePerKwh <= MAX_RATE &&
    Number.isFinite(input.carbonIntensityGPerKwh) &&
    input.carbonIntensityGPerKwh >= 0 &&
    input.carbonIntensityGPerKwh <= MAX_CARBON_INTENSITY;

  if (!valid) return null;

  const oldEnergy = computeDailyEnergy(
    input.oldWatts,
    input.oldDutyCyclePct,
    input.oldStandbyWatts,
    input.hoursPerDay,
    input.daysPerWeek,
    input.quantity,
  );
  const newEnergy = computeDailyEnergy(
    input.newWatts,
    input.newDutyCyclePct,
    input.newStandbyWatts,
    input.hoursPerDay,
    input.daysPerWeek,
    input.quantity,
  );

  const oldAnnualKwh = oldEnergy.totalDailyKwh * DAYS_PER_YEAR;
  const newAnnualKwh = newEnergy.totalDailyKwh * DAYS_PER_YEAR;
  const savedAnnualKwh = oldAnnualKwh - newAnnualKwh;
  const savedMonthlyKwh = savedAnnualKwh / 12;

  const oldAnnualCost = oldAnnualKwh * input.ratePerKwh;
  const newAnnualCost = newAnnualKwh * input.ratePerKwh;
  const savedAnnualCost = oldAnnualCost - newAnnualCost;
  const savedMonthlyCost = savedAnnualCost / 12;
  const savedAnnualCo2Kg = (savedAnnualKwh * input.carbonIntensityGPerKwh) / 1000;

  let status: UpgradeResult['status'] = 'same';
  if (savedAnnualKwh > 1e-9) status = 'saves';
  else if (savedAnnualKwh < -1e-9) status = 'costs-more';

  let paybackMonths: number | null = null;
  let paybackYears: number | null = null;
  if (savedAnnualCost > 1e-9) {
    paybackMonths = input.purchasePrice === 0 ? 0 : input.purchasePrice / savedMonthlyCost;
    paybackYears = paybackMonths / 12;
  }

  const tenYearNetSavings = savedAnnualCost * 10 - input.purchasePrice;

  return {
    oldAnnualKwh,
    newAnnualKwh,
    savedAnnualKwh,
    savedMonthlyKwh,
    oldAnnualCost,
    newAnnualCost,
    savedAnnualCost,
    savedMonthlyCost,
    savedAnnualCo2Kg,
    paybackMonths,
    paybackYears,
    tenYearNetSavings,
    status,
  };
}

export function sanitizeCsvCell(value: string | number): string {
  const str = String(value);
  const neutralized = /^[=+\-@\t\r]/.test(str) ? "'" + str : str;
  if (/[",\r\n]/.test(neutralized)) {
    return `"${neutralized.replaceAll('"', '""')}"`;
  }
  return neutralized;
}

export type CsvLabels = {
  appliance: string;
  qty: string;
  activeW: string;
  dutyPct: string;
  standbyW: string;
  hoursDay: string;
  daysWeek: string;
  dailyKwh: string;
  monthlyKwh: string;
  annualKwh: string;
  monthlyCost: string;
  annualCost: string;
  annualCo2Kg: string;
  sharePct: string;
  totalRow: string;
};

export function buildCsvReport(
  summary: LoadSummary,
  currency: CurrencyCode,
  labels: CsvLabels,
): string {
  const costDecimals = CURRENCY_DECIMALS[currency];
  const header = [
    labels.appliance,
    labels.qty,
    labels.activeW,
    labels.dutyPct,
    labels.standbyW,
    labels.hoursDay,
    labels.daysWeek,
    labels.dailyKwh,
    labels.monthlyKwh,
    labels.annualKwh,
    `${labels.monthlyCost} (${currency})`,
    `${labels.annualCost} (${currency})`,
    labels.annualCo2Kg,
    labels.sharePct,
  ].map(sanitizeCsvCell);

  const rows = summary.items.map((item) =>
    [
      item.name,
      item.quantity,
      item.activeWatts,
      item.dutyCyclePct,
      item.standbyWatts,
      item.hoursPerDay,
      item.daysPerWeek,
      item.totalDailyKwh.toFixed(3),
      item.monthlyKwh.toFixed(2),
      item.annualKwh.toFixed(2),
      item.monthlyCost.toFixed(costDecimals),
      item.annualCost.toFixed(costDecimals),
      item.annualCo2Kg.toFixed(2),
      item.costSharePct.toFixed(1),
    ].map(sanitizeCsvCell),
  );

  const totals = [
    labels.totalRow,
    summary.items.reduce((acc, item) => acc + item.quantity, 0),
    '',
    '',
    '',
    '',
    '',
    summary.totalDailyKwh.toFixed(3),
    summary.totalMonthlyKwh.toFixed(2),
    summary.totalAnnualKwh.toFixed(2),
    summary.totalMonthlyCost.toFixed(costDecimals),
    summary.totalAnnualCost.toFixed(costDecimals),
    summary.annualCo2Kg.toFixed(2),
    '100.0',
  ].map(sanitizeCsvCell);

  return [header.join(','), ...rows.map((r) => r.join(',')), totals.join(',')].join('\n');
}
