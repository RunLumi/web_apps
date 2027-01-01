/**
 * Pure fuel economy conversion, road-trip gas splitting, CO₂ estimation,
 * sensitivity comparison, actual trip MPG logging, and CSV export helpers.
 * Zero React or DOM imports so Node 24 can test this module directly.
 */

export const LITERS_PER_US_GALLON = 3.785411784;
export const LITERS_PER_IMP_GALLON = 4.54609;
export const KM_PER_MILE = 1.609344;

export const CO2_KG_PER_LITER: Record<FuelType, number> = {
  gasoline: 2.31,
  diesel: 2.68,
};

export const CO2_KG_PER_US_GALLON: Record<FuelType, number> = {
  gasoline: 8.887,
  diesel: 10.18,
};

export const CURRENCY_SYMBOLS = ['$', '€', '£', '₫', '¥'] as const;
export type CurrencySymbol = (typeof CURRENCY_SYMBOLS)[number];

export type DistanceUnit = 'mi' | 'km';
export type EconomyUnit = 'mpg_us' | 'mpg_uk' | 'l_per_100km' | 'km_per_l';
export type FuelPriceUnit = 'gal' | 'L';
export type FuelVolumeUnit = 'gal_us' | 'gal_uk' | 'L';
export type FuelType = 'gasoline' | 'diesel';
export type LogDistanceMode = 'odometer' | 'distance';

export type EconomyAll = {
  mpgUs: number;
  mpgUk: number;
  lPer100km: number;
  kmPerL: number;
};

export type FuelErrorCode =
  | 'empty'
  | 'invalid_number'
  | 'out_of_range'
  | 'odometer_order';

export type FuelField =
  | 'distance'
  | 'economy'
  | 'fuelPrice'
  | 'extraCosts'
  | 'passengers'
  | 'odometerStart'
  | 'odometerEnd'
  | 'fuelUsed'
  | 'totalPaid';

export type Result<T> =
  | { ok: true; value: T }
  | { ok: false; error: FuelErrorCode; field: FuelField };

export const BOUNDS = {
  distance: { min: 0.1, max: 100_000 },
  economy: { min: 0.1, max: 500 },
  fuelPrice: { min: 0, max: 1_000_000 },
  extraCosts: { min: 0, max: 100_000_000 },
  passengers: { min: 1, max: 20 },
  odometer: { min: 0, max: 5_000_000 },
  fuelUsed: { min: 0.01, max: 10_000 },
  totalPaid: { min: 0, max: 100_000_000 },
} as const;

export const DEFAULT_TRIP_INPUT: TripInput = {
  distance: 300,
  distanceUnit: 'mi',
  economy: 30,
  economyUnit: 'mpg_us',
  fuelPrice: 3.6,
  fuelPriceUnit: 'gal',
  currency: '$',
  roundTrip: false,
  extraCosts: 0,
  passengers: 4,
  driverExempt: false,
  fuelType: 'gasoline',
};

export const REFERENCE_MPG_US: readonly number[] = [15, 20, 25, 30, 35, 40, 50];

export type TripInput = {
  distance: number;
  distanceUnit: DistanceUnit;
  economy: number;
  economyUnit: EconomyUnit;
  fuelPrice: number;
  fuelPriceUnit: FuelPriceUnit;
  currency: CurrencySymbol;
  roundTrip: boolean;
  extraCosts: number;
  passengers: number;
  driverExempt: boolean;
  fuelType: FuelType;
};

export type SensitivityRowId =
  | 'eff_minus_20'
  | 'eff_minus_10'
  | 'baseline'
  | 'eff_plus_10'
  | 'eff_plus_20'
  | 'price_down'
  | 'price_up';

export type SensitivityRow = {
  id: SensitivityRowId;
  kind: 'efficiency' | 'baseline' | 'price';
  economyAll: EconomyAll;
  fuelPrice: number;
  priceDelta: number;
  fuelUsGal: number;
  fuelLiters: number;
  fuelCost: number;
  totalCost: number;
  perPerson: number;
  costDelta: number;
};

export type TripResult = {
  input: TripInput;
  totalDistanceMi: number;
  totalDistanceKm: number;
  economyAll: EconomyAll;
  fuelUsGal: number;
  fuelImpGal: number;
  fuelLiters: number;
  fuelCost: number;
  extraCosts: number;
  totalCost: number;
  payerCount: number;
  driverPays: number;
  passengerPays: number;
  driverExemptApplied: boolean;
  costPerMile: number;
  costPerKm: number;
  fuelCostPerMile: number;
  fuelCostPerKm: number;
  co2Kg: number;
  co2KgPerMile: number;
  co2KgPerKm: number;
  co2Basis: 'us_gal' | 'liter';
  priceStep: number;
  sensitivityRows: SensitivityRow[];
};

export type LogInput = {
  mode: LogDistanceMode;
  odometerStart: number;
  odometerEnd: number;
  distanceDriven: number;
  distanceUnit: DistanceUnit;
  fuelUsed: number;
  fuelUnit: FuelVolumeUnit;
  totalPaid: number;
  currency: CurrencySymbol;
  fuelType: FuelType;
};

export type LogResult = {
  input: LogInput;
  distanceMi: number;
  distanceKm: number;
  fuelUsGal: number;
  fuelImpGal: number;
  fuelLiters: number;
  economyAll: EconomyAll;
  totalPaid: number;
  costPerMile: number;
  costPerKm: number;
  pricePerUsGal: number;
  pricePerLiter: number;
  co2Kg: number;
  co2Basis: 'us_gal' | 'liter';
};

export type TripCsvLabels = {
  metric: string;
  value: string;
  unit: string;
  distance: string;
  fuelNeeded: string;
  fuelCost: string;
  extraCosts: string;
  totalCost: string;
  payers: string;
  costPerPerson: string;
  driverPays: string;
  costPerMile: string;
  costPerKm: string;
  co2: string;
  scenarioHeading: string;
  scenario: string;
  economy: string;
  fuelPrice: string;
  diffVsBaseline: string;
  scenarioNames: Record<SensitivityRowId, string>;
};

export type LogCsvLabels = {
  entry: string;
  distance: string;
  fuel: string;
  mpgUs: string;
  mpgUk: string;
  lPer100km: string;
  kmPerL: string;
  totalPaid: string;
  costPerMile: string;
  costPerKm: string;
  co2Kg: string;
};

/**
 * Parse a decimal string allowing optional surrounding whitespace and comma
 * decimal separators. Rejects scientific notation, NaN, Infinity, and garbage.
 */
export function parseNumericField(
  raw: string,
  field: FuelField,
  min: number,
  max: number,
  requireInteger = false,
): Result<number> {
  const trimmed = raw.trim();
  if (trimmed === '') {
    return { ok: false, error: 'empty', field };
  }
  const normalized = trimmed.replace(',', '.');
  if (!/^-?\d+(?:\.\d+)?$/.test(normalized)) {
    return { ok: false, error: 'invalid_number', field };
  }
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) {
    return { ok: false, error: 'invalid_number', field };
  }
  if (requireInteger && !Number.isInteger(parsed)) {
    return { ok: false, error: 'invalid_number', field };
  }
  if (parsed < min || parsed > max) {
    return { ok: false, error: 'out_of_range', field };
  }
  return { ok: true, value: parsed };
}

export function cleanZero(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  const rounded = Math.round(value * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function currencyDecimals(currency: CurrencySymbol): number {
  return currency === '₫' || currency === '¥' ? 0 : 2;
}

/** A fuel price such as 1.799 keeps its third decimal, so it agrees with the cost. */
export function priceDecimals(price: number, currency: CurrencySymbol): number {
  const dec = currencyDecimals(currency);
  return dec > 0 && cleanZero(price, 3) !== cleanZero(price, dec) ? 3 : dec;
}

export function defaultPriceStep(currency: CurrencySymbol): number {
  if (currency === '₫') return 5000;
  if (currency === '¥') return 20;
  return 0.5;
}

export function formatFixed(value: number, decimals: number): string {
  if (!Number.isFinite(value)) return '—';
  return cleanZero(value, decimals).toFixed(decimals);
}

export function convertToKmPerL(value: number, unit: EconomyUnit): number {
  switch (unit) {
    case 'mpg_us':
      return (value * KM_PER_MILE) / LITERS_PER_US_GALLON;
    case 'mpg_uk':
      return (value * KM_PER_MILE) / LITERS_PER_IMP_GALLON;
    case 'l_per_100km':
      return 100 / value;
    case 'km_per_l':
      return value;
    default:
      return 0;
  }
}

export function convertEconomy(value: number, unit: EconomyUnit): Result<EconomyAll> {
  if (!Number.isFinite(value) || value <= 0 || value > BOUNDS.economy.max) {
    return {
      ok: false,
      error: !Number.isFinite(value) ? 'invalid_number' : 'out_of_range',
      field: 'economy',
    };
  }
  const kmPerL = convertToKmPerL(value, unit);
  if (!Number.isFinite(kmPerL) || kmPerL <= 0) {
    return { ok: false, error: 'out_of_range', field: 'economy' };
  }
  return {
    ok: true,
    value: {
      mpgUs: (kmPerL * LITERS_PER_US_GALLON) / KM_PER_MILE,
      mpgUk: (kmPerL * LITERS_PER_IMP_GALLON) / KM_PER_MILE,
      lPer100km: 100 / kmPerL,
      kmPerL,
    },
  };
}

export function buildReferenceTable(): EconomyAll[] {
  const rows: EconomyAll[] = [];
  for (const mpg of REFERENCE_MPG_US) {
    const conv = convertEconomy(mpg, 'mpg_us');
    if (conv.ok) rows.push(conv.value);
  }
  return rows;
}

export function estimateCo2Kg(
  fuelLiters: number,
  fuelUsGal: number,
  fuelType: FuelType,
  basis: 'us_gal' | 'liter',
): number {
  if (basis === 'us_gal') {
    return fuelUsGal * CO2_KG_PER_US_GALLON[fuelType];
  }
  return fuelLiters * CO2_KG_PER_LITER[fuelType];
}

function validateTripInput(input: TripInput): Result<TripInput> {
  if (!Number.isFinite(input.distance)) {
    return { ok: false, error: 'invalid_number', field: 'distance' };
  }
  if (input.distance < BOUNDS.distance.min || input.distance > BOUNDS.distance.max) {
    return { ok: false, error: 'out_of_range', field: 'distance' };
  }
  if (!Number.isFinite(input.economy)) {
    return { ok: false, error: 'invalid_number', field: 'economy' };
  }
  if (input.economy < BOUNDS.economy.min || input.economy > BOUNDS.economy.max) {
    return { ok: false, error: 'out_of_range', field: 'economy' };
  }
  if (!Number.isFinite(input.fuelPrice)) {
    return { ok: false, error: 'invalid_number', field: 'fuelPrice' };
  }
  if (input.fuelPrice < BOUNDS.fuelPrice.min || input.fuelPrice > BOUNDS.fuelPrice.max) {
    return { ok: false, error: 'out_of_range', field: 'fuelPrice' };
  }
  if (!Number.isFinite(input.extraCosts)) {
    return { ok: false, error: 'invalid_number', field: 'extraCosts' };
  }
  if (input.extraCosts < BOUNDS.extraCosts.min || input.extraCosts > BOUNDS.extraCosts.max) {
    return { ok: false, error: 'out_of_range', field: 'extraCosts' };
  }
  if (!Number.isFinite(input.passengers) || !Number.isInteger(input.passengers)) {
    return { ok: false, error: 'invalid_number', field: 'passengers' };
  }
  if (input.passengers < BOUNDS.passengers.min || input.passengers > BOUNDS.passengers.max) {
    return { ok: false, error: 'out_of_range', field: 'passengers' };
  }
  return { ok: true, value: input };
}

function computeFuelForTrip(
  totalDistanceKm: number,
  economyAll: EconomyAll,
  fuelPrice: number,
  fuelPriceUnit: FuelPriceUnit,
  extraCosts: number,
  payerCount: number,
): {
  fuelLiters: number;
  fuelUsGal: number;
  fuelImpGal: number;
  fuelCost: number;
  totalCost: number;
  perPerson: number;
} {
  const fuelLiters = totalDistanceKm / economyAll.kmPerL;
  const fuelUsGal = fuelLiters / LITERS_PER_US_GALLON;
  const fuelImpGal = fuelLiters / LITERS_PER_IMP_GALLON;
  const fuelCost = fuelPriceUnit === 'gal' ? fuelUsGal * fuelPrice : fuelLiters * fuelPrice;
  const totalCost = fuelCost + extraCosts;
  const perPerson = totalCost / payerCount;
  return { fuelLiters, fuelUsGal, fuelImpGal, fuelCost, totalCost, perPerson };
}

export function buildSensitivityRows(
  totalDistanceKm: number,
  baselineEconomy: EconomyAll,
  baselineFuelPrice: number,
  fuelPriceUnit: FuelPriceUnit,
  extraCosts: number,
  payerCount: number,
  baselineTotalCost: number,
  priceStep: number,
): SensitivityRow[] {
  const makeRow = (
    id: SensitivityRowId,
    kind: SensitivityRow['kind'],
    kmPerL: number,
    price: number,
  ): SensitivityRow => {
    const economyAll: EconomyAll = {
      mpgUs: (kmPerL * LITERS_PER_US_GALLON) / KM_PER_MILE,
      mpgUk: (kmPerL * LITERS_PER_IMP_GALLON) / KM_PER_MILE,
      lPer100km: 100 / kmPerL,
      kmPerL,
    };
    const calc = computeFuelForTrip(
      totalDistanceKm,
      economyAll,
      price,
      fuelPriceUnit,
      extraCosts,
      payerCount,
    );
    return {
      id,
      kind,
      economyAll,
      fuelPrice: price,
      priceDelta: price - baselineFuelPrice,
      fuelUsGal: calc.fuelUsGal,
      fuelLiters: calc.fuelLiters,
      fuelCost: calc.fuelCost,
      totalCost: calc.totalCost,
      perPerson: calc.perPerson,
      costDelta: calc.totalCost - baselineTotalCost,
    };
  };

  const lowPrice = Math.max(0, baselineFuelPrice - priceStep);
  const highPrice = baselineFuelPrice + priceStep;

  return [
    makeRow('eff_minus_20', 'efficiency', baselineEconomy.kmPerL * 0.8, baselineFuelPrice),
    makeRow('eff_minus_10', 'efficiency', baselineEconomy.kmPerL * 0.9, baselineFuelPrice),
    makeRow('baseline', 'baseline', baselineEconomy.kmPerL, baselineFuelPrice),
    makeRow('eff_plus_10', 'efficiency', baselineEconomy.kmPerL * 1.1, baselineFuelPrice),
    makeRow('eff_plus_20', 'efficiency', baselineEconomy.kmPerL * 1.2, baselineFuelPrice),
    makeRow('price_down', 'price', baselineEconomy.kmPerL, lowPrice),
    makeRow('price_up', 'price', baselineEconomy.kmPerL, highPrice),
  ];
}

export function calculateTrip(rawInput: TripInput): Result<TripResult> {
  const valid = validateTripInput(rawInput);
  if (!valid.ok) return valid;
  const input = valid.value;

  const ecoResult = convertEconomy(input.economy, input.economyUnit);
  if (!ecoResult.ok) return ecoResult;
  const economyAll = ecoResult.value;

  const multiplier = input.roundTrip ? 2 : 1;
  const rawDistance = input.distance * multiplier;
  const totalDistanceKm = input.distanceUnit === 'km' ? rawDistance : rawDistance * KM_PER_MILE;
  const totalDistanceMi = input.distanceUnit === 'mi' ? rawDistance : rawDistance / KM_PER_MILE;

  const driverExemptApplied = input.driverExempt && input.passengers > 1;
  const payerCount = driverExemptApplied ? input.passengers - 1 : input.passengers;

  const calc = computeFuelForTrip(
    totalDistanceKm,
    economyAll,
    input.fuelPrice,
    input.fuelPriceUnit,
    input.extraCosts,
    payerCount,
  );

  const driverPays = driverExemptApplied ? 0 : calc.perPerson;
  const passengerPays = calc.perPerson;

  const co2Basis: 'us_gal' | 'liter' = input.fuelPriceUnit === 'gal' ? 'us_gal' : 'liter';
  const co2Kg = estimateCo2Kg(calc.fuelLiters, calc.fuelUsGal, input.fuelType, co2Basis);
  const priceStep = defaultPriceStep(input.currency);

  const sensitivityRows = buildSensitivityRows(
    totalDistanceKm,
    economyAll,
    input.fuelPrice,
    input.fuelPriceUnit,
    input.extraCosts,
    payerCount,
    calc.totalCost,
    priceStep,
  );

  return {
    ok: true,
    value: {
      input,
      totalDistanceMi,
      totalDistanceKm,
      economyAll,
      fuelUsGal: calc.fuelUsGal,
      fuelImpGal: calc.fuelImpGal,
      fuelLiters: calc.fuelLiters,
      fuelCost: calc.fuelCost,
      extraCosts: input.extraCosts,
      totalCost: calc.totalCost,
      payerCount,
      driverPays,
      passengerPays,
      driverExemptApplied,
      costPerMile: calc.totalCost / totalDistanceMi,
      costPerKm: calc.totalCost / totalDistanceKm,
      fuelCostPerMile: calc.fuelCost / totalDistanceMi,
      fuelCostPerKm: calc.fuelCost / totalDistanceKm,
      co2Kg,
      co2KgPerMile: co2Kg / totalDistanceMi,
      co2KgPerKm: co2Kg / totalDistanceKm,
      co2Basis,
      priceStep,
      sensitivityRows,
    },
  };
}

export function calculateActualLog(input: LogInput): Result<LogResult> {
  let distanceRaw: number;
  if (input.mode === 'odometer') {
    if (!Number.isFinite(input.odometerStart)) {
      return { ok: false, error: 'invalid_number', field: 'odometerStart' };
    }
    if (input.odometerStart < BOUNDS.odometer.min || input.odometerStart > BOUNDS.odometer.max) {
      return { ok: false, error: 'out_of_range', field: 'odometerStart' };
    }
    if (!Number.isFinite(input.odometerEnd)) {
      return { ok: false, error: 'invalid_number', field: 'odometerEnd' };
    }
    if (input.odometerEnd < BOUNDS.odometer.min || input.odometerEnd > BOUNDS.odometer.max) {
      return { ok: false, error: 'out_of_range', field: 'odometerEnd' };
    }
    if (input.odometerEnd <= input.odometerStart) {
      return { ok: false, error: 'odometer_order', field: 'odometerEnd' };
    }
    distanceRaw = input.odometerEnd - input.odometerStart;
  } else {
    if (!Number.isFinite(input.distanceDriven)) {
      return { ok: false, error: 'invalid_number', field: 'distance' };
    }
    if (input.distanceDriven < BOUNDS.distance.min || input.distanceDriven > BOUNDS.distance.max) {
      return { ok: false, error: 'out_of_range', field: 'distance' };
    }
    distanceRaw = input.distanceDriven;
  }

  if (!Number.isFinite(input.fuelUsed)) {
    return { ok: false, error: 'invalid_number', field: 'fuelUsed' };
  }
  if (input.fuelUsed < BOUNDS.fuelUsed.min || input.fuelUsed > BOUNDS.fuelUsed.max) {
    return { ok: false, error: 'out_of_range', field: 'fuelUsed' };
  }

  if (!Number.isFinite(input.totalPaid)) {
    return { ok: false, error: 'invalid_number', field: 'totalPaid' };
  }
  if (input.totalPaid < BOUNDS.totalPaid.min || input.totalPaid > BOUNDS.totalPaid.max) {
    return { ok: false, error: 'out_of_range', field: 'totalPaid' };
  }

  const distanceKm = input.distanceUnit === 'km' ? distanceRaw : distanceRaw * KM_PER_MILE;
  const distanceMi = input.distanceUnit === 'mi' ? distanceRaw : distanceRaw / KM_PER_MILE;

  let fuelLiters: number;
  if (input.fuelUnit === 'gal_us') {
    fuelLiters = input.fuelUsed * LITERS_PER_US_GALLON;
  } else if (input.fuelUnit === 'gal_uk') {
    fuelLiters = input.fuelUsed * LITERS_PER_IMP_GALLON;
  } else {
    fuelLiters = input.fuelUsed;
  }
  const fuelUsGal = fuelLiters / LITERS_PER_US_GALLON;
  const fuelImpGal = fuelLiters / LITERS_PER_IMP_GALLON;

  const kmPerL = distanceKm / fuelLiters;
  const economyAll: EconomyAll = {
    mpgUs: (kmPerL * LITERS_PER_US_GALLON) / KM_PER_MILE,
    mpgUk: (kmPerL * LITERS_PER_IMP_GALLON) / KM_PER_MILE,
    lPer100km: 100 / kmPerL,
    kmPerL,
  };

  const co2Basis: 'us_gal' | 'liter' = input.fuelUnit === 'gal_us' ? 'us_gal' : 'liter';
  const co2Kg = estimateCo2Kg(fuelLiters, fuelUsGal, input.fuelType, co2Basis);

  return {
    ok: true,
    value: {
      input,
      distanceMi,
      distanceKm,
      fuelUsGal,
      fuelImpGal,
      fuelLiters,
      economyAll,
      totalPaid: input.totalPaid,
      costPerMile: input.totalPaid / distanceMi,
      costPerKm: input.totalPaid / distanceKm,
      pricePerUsGal: input.totalPaid / fuelUsGal,
      pricePerLiter: input.totalPaid / fuelLiters,
      co2Kg,
      co2Basis,
    },
  };
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  const safe = /^[=+\-@\t\r]/.test(str) && !/^-\d+(?:\.\d+)?$/.test(str) ? `'${str}` : str;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replaceAll('"', '""')}"`;
  }
  return safe;
}

function pickEconomyValue(eco: EconomyAll, unit: EconomyUnit): number {
  switch (unit) {
    case 'mpg_us':
      return eco.mpgUs;
    case 'mpg_uk':
      return eco.mpgUk;
    case 'l_per_100km':
      return eco.lPer100km;
    case 'km_per_l':
      return eco.kmPerL;
    default:
      return eco.mpgUs;
  }
}

export function buildTripCsv(result: TripResult, labels: TripCsvLabels): string {
  const dec = currencyDecimals(result.input.currency);
  const distVal =
    result.input.distanceUnit === 'mi' ? result.totalDistanceMi : result.totalDistanceKm;
  const fuelVal =
    result.input.fuelPriceUnit === 'gal' ? result.fuelUsGal : result.fuelLiters;
  const fuelUnit = result.input.fuelPriceUnit === 'gal' ? 'gal (US)' : 'L';
  const ecoUnit = result.input.economyUnit;
  const priceDec = priceDecimals(result.input.fuelPrice, result.input.currency);

  const lines: string[] = [
    [labels.metric, labels.value, labels.unit].map(escapeCsvCell).join(','),
    [labels.distance, formatFixed(distVal, 1), result.input.distanceUnit].map(escapeCsvCell).join(','),
    [labels.fuelNeeded, formatFixed(fuelVal, 2), fuelUnit].map(escapeCsvCell).join(','),
    [labels.fuelCost, formatFixed(result.fuelCost, dec), result.input.currency].map(escapeCsvCell).join(','),
    [labels.extraCosts, formatFixed(result.extraCosts, dec), result.input.currency].map(escapeCsvCell).join(','),
    [labels.totalCost, formatFixed(result.totalCost, dec), result.input.currency].map(escapeCsvCell).join(','),
    [labels.payers, String(result.payerCount), ''].map(escapeCsvCell).join(','),
    [labels.costPerPerson, formatFixed(result.passengerPays, dec), result.input.currency].map(escapeCsvCell).join(','),
    [labels.driverPays, formatFixed(result.driverPays, dec), result.input.currency].map(escapeCsvCell).join(','),
    [labels.costPerMile, formatFixed(result.costPerMile, dec === 0 ? 0 : 3), `${result.input.currency}/mi`].map(escapeCsvCell).join(','),
    [labels.costPerKm, formatFixed(result.costPerKm, dec === 0 ? 0 : 3), `${result.input.currency}/km`].map(escapeCsvCell).join(','),
    [labels.co2, formatFixed(result.co2Kg, 2), 'kg CO2'].map(escapeCsvCell).join(','),
    '',
    [labels.scenarioHeading].map(escapeCsvCell).join(','),
    [
      labels.scenario,
      labels.economy,
      labels.fuelPrice,
      labels.fuelNeeded,
      labels.totalCost,
      labels.costPerPerson,
      labels.diffVsBaseline,
    ]
      .map(escapeCsvCell)
      .join(','),
  ];

  for (const row of result.sensitivityRows) {
    const rowFuel = result.input.fuelPriceUnit === 'gal' ? row.fuelUsGal : row.fuelLiters;
    lines.push(
      [
        labels.scenarioNames[row.id],
        formatFixed(pickEconomyValue(row.economyAll, ecoUnit), 2),
        formatFixed(row.fuelPrice, priceDec),
        formatFixed(rowFuel, 2),
        formatFixed(row.totalCost, dec),
        formatFixed(row.perPerson, dec),
        formatFixed(row.costDelta, dec),
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }

  return lines.join('\n');
}

export function buildLogCsv(entries: readonly LogResult[], labels: LogCsvLabels): string {
  const lines: string[] = [
    [
      labels.entry,
      labels.distance,
      labels.fuel,
      labels.mpgUs,
      labels.mpgUk,
      labels.lPer100km,
      labels.kmPerL,
      labels.totalPaid,
      labels.costPerMile,
      labels.costPerKm,
      labels.co2Kg,
    ]
      .map(escapeCsvCell)
      .join(','),
  ];

  entries.forEach((entry, index) => {
    const dec = currencyDecimals(entry.input.currency);
    const dist =
      entry.input.distanceUnit === 'mi'
        ? `${formatFixed(entry.distanceMi, 1)} mi`
        : `${formatFixed(entry.distanceKm, 1)} km`;
    const fuel =
      entry.input.fuelUnit === 'gal_us'
        ? `${formatFixed(entry.fuelUsGal, 2)} gal (US)`
        : entry.input.fuelUnit === 'gal_uk'
          ? `${formatFixed(entry.fuelImpGal, 2)} gal (UK)`
          : `${formatFixed(entry.fuelLiters, 2)} L`;
    lines.push(
      [
        `#${index + 1}`,
        dist,
        fuel,
        formatFixed(entry.economyAll.mpgUs, 2),
        formatFixed(entry.economyAll.mpgUk, 2),
        formatFixed(entry.economyAll.lPer100km, 2),
        formatFixed(entry.economyAll.kmPerL, 2),
        `${entry.input.currency}${formatFixed(entry.totalPaid, dec)}`,
        formatFixed(entry.costPerMile, dec === 0 ? 0 : 3),
        formatFixed(entry.costPerKm, dec === 0 ? 0 : 3),
        formatFixed(entry.co2Kg, 2),
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  });

  return lines.join('\n');
}
