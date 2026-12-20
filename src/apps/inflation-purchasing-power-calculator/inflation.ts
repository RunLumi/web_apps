export type CalcMode = 'historical' | 'forward';

export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'JPY' | 'VND';

export type BasketItemId = 'coffee' | 'groceries' | 'rent';

export type Result<T> = { ok: true; data: T } | { ok: false; error: string };

export const CALC_MODES: readonly CalcMode[] = ['historical', 'forward'] as const;

export const CURRENCIES: readonly CurrencyCode[] = ['USD', 'EUR', 'GBP', 'JPY', 'VND'] as const;

export type CurrencyMeta = {
  symbol: string;
  decimals: number;
  defaultAmount: number;
  baskets: Record<BasketItemId, number>;
};

export const CURRENCY_META: Readonly<Record<CurrencyCode, CurrencyMeta>> = {
  USD: {
    symbol: '$',
    decimals: 2,
    defaultAmount: 1000,
    baskets: { coffee: 4.5, groceries: 100, rent: 2000 },
  },
  EUR: {
    symbol: '€',
    decimals: 2,
    defaultAmount: 1000,
    baskets: { coffee: 4, groceries: 90, rent: 1500 },
  },
  GBP: {
    symbol: '£',
    decimals: 2,
    defaultAmount: 1000,
    baskets: { coffee: 3.8, groceries: 80, rent: 1400 },
  },
  JPY: {
    symbol: '¥',
    decimals: 0,
    defaultAmount: 100000,
    baskets: { coffee: 500, groceries: 10000, rent: 120000 },
  },
  VND: {
    symbol: '₫',
    decimals: 0,
    defaultAmount: 20000000,
    baskets: { coffee: 35000, groceries: 500000, rent: 10000000 },
  },
};

export const CPI_MIN_YEAR = 1913;
export const CPI_MAX_YEAR = 2025;

/**
 * Historical U.S. City Average Consumer Price Index for All Urban Consumers
 * (CPI-U, All Items, 1982–84 = 100, annual averages, 1913–2025).
 * Sources: U.S. Bureau of Labor Statistics (BLS) & Federal Reserve Bank of Minneapolis.
 * Note: 2025 annual average uses the 11 published monthly observations from BLS.
 */
export const US_CPI_ANNUAL: Readonly<Record<number, number>> = {
  1913: 9.9,
  1914: 10.0,
  1915: 10.1,
  1916: 10.9,
  1917: 12.8,
  1918: 15.1,
  1919: 17.3,
  1920: 20.0,
  1921: 17.9,
  1922: 16.8,
  1923: 17.1,
  1924: 17.1,
  1925: 17.5,
  1926: 17.7,
  1927: 17.4,
  1928: 17.2,
  1929: 17.1,
  1930: 16.7,
  1931: 15.2,
  1932: 13.7,
  1933: 13.0,
  1934: 13.4,
  1935: 13.7,
  1936: 13.9,
  1937: 14.4,
  1938: 14.1,
  1939: 13.9,
  1940: 14.0,
  1941: 14.7,
  1942: 16.3,
  1943: 17.3,
  1944: 17.6,
  1945: 18.0,
  1946: 19.5,
  1947: 22.3,
  1948: 24.1,
  1949: 23.8,
  1950: 24.1,
  1951: 26.0,
  1952: 26.6,
  1953: 26.8,
  1954: 26.9,
  1955: 26.8,
  1956: 27.2,
  1957: 28.1,
  1958: 28.9,
  1959: 29.2,
  1960: 29.6,
  1961: 29.9,
  1962: 30.3,
  1963: 30.6,
  1964: 31.0,
  1965: 31.5,
  1966: 32.5,
  1967: 33.4,
  1968: 34.8,
  1969: 36.7,
  1970: 38.8,
  1971: 40.5,
  1972: 41.8,
  1973: 44.4,
  1974: 49.3,
  1975: 53.8,
  1976: 56.9,
  1977: 60.6,
  1978: 65.2,
  1979: 72.6,
  1980: 82.4,
  1981: 90.9,
  1982: 96.5,
  1983: 99.6,
  1984: 103.9,
  1985: 107.6,
  1986: 109.6,
  1987: 113.6,
  1988: 118.3,
  1989: 124.0,
  1990: 130.7,
  1991: 136.2,
  1992: 140.3,
  1993: 144.5,
  1994: 148.2,
  1995: 152.4,
  1996: 156.9,
  1997: 160.5,
  1998: 163.0,
  1999: 166.6,
  2000: 172.2,
  2001: 177.1,
  2002: 179.9,
  2003: 184.0,
  2004: 188.9,
  2005: 195.3,
  2006: 201.6,
  2007: 207.3,
  2008: 215.3,
  2009: 214.5,
  2010: 218.056,
  2011: 224.9,
  2012: 229.6,
  2013: 233.0,
  2014: 236.7,
  2015: 237.017,
  2016: 240.0,
  2017: 245.1,
  2018: 251.1,
  2019: 255.657,
  2020: 258.811,
  2021: 270.97,
  2022: 292.655,
  2023: 304.702,
  2024: 313.689,
  2025: 321.943,
};

export const LIMITS = {
  minAmount: 0.01,
  maxAmount: 1_000_000_000_000,
  minInflationRatePct: 0,
  maxInflationRatePct: 25,
  minSalaryRaisePct: -20,
  maxSalaryRaisePct: 50,
  minHorizonYears: 1,
  maxHorizonYears: 60,
} as const;

export type HistoricalInput = {
  amount: number;
  startYear: number;
  endYear: number;
};

export type ForwardInput = {
  currency: CurrencyCode;
  amount: number;
  annualRatePct: number;
  horizonYears: number;
  salaryRaisePct: number;
};

export const DEFAULT_HISTORICAL_INPUT: HistoricalInput = {
  amount: 1000,
  startYear: 2000,
  endYear: 2025,
};

export const DEFAULT_FORWARD_INPUT: ForwardInput = {
  currency: 'USD',
  amount: 1000,
  annualRatePct: 3.5,
  horizonYears: 25,
  salaryRaisePct: 3.0,
};

export type BasketComparisonItem = {
  id: BasketItemId;
  basePrice: number;
  equivalentCost: number;
  realBuyingPower: number;
};

export type HistoricalScheduleRow = {
  year: number;
  cpi: number;
  yoyInflationPct: number | null;
  cumulativeInflationPct: number;
  nominalNeeded: number;
  realValue: number;
  purchasingPowerPct: number;
  isHalfLifeMilestone: boolean;
};

export type HistoricalResult = {
  input: HistoricalInput;
  direction: 'forward' | 'backward' | 'same';
  startCpi: number;
  endCpi: number;
  yearSpan: number;
  equivalentAmount: number;
  realValueRemaining: number;
  purchasingPowerPct: number;
  purchasingPowerLossPct: number;
  cumulativeInflationPct: number;
  annualizedRatePct: number;
  priceMultiplier: number;
  rule72HalfLifeYears: number | null;
  exactHalfLifeYears: number | null;
  halfLifeYear: number | null;
  deflationYearsCount: number;
  peakYear: number | null;
  peakYoYPct: number | null;
  basket: BasketComparisonItem[];
  schedule: HistoricalScheduleRow[];
};

export type ForwardScheduleRow = {
  yearOffset: number;
  nominalNeeded: number;
  realValue: number;
  purchasingPowerPct: number;
  cumulativeInflationPct: number;
  nominalSalary: number;
  realSalary: number;
  isHalfLifeMilestone: boolean;
};

export type WageStatus = 'gain' | 'loss' | 'flat';

export type ForwardResult = {
  input: ForwardInput;
  futureNominalNeeded: number;
  realValueRemaining: number;
  purchasingPowerPct: number;
  purchasingPowerLossPct: number;
  cumulativeInflationPct: number;
  priceMultiplier: number;
  rule72HalfLifeYears: number | null;
  exactHalfLifeYears: number | null;
  halfLifeHorizonYear: number | null;
  nominalFutureSalary: number;
  realFutureSalary: number;
  annualRealWageRatePct: number;
  cumulativeRealWageChangePct: number;
  realWageDelta: number;
  wageStatus: WageStatus;
  basket: BasketComparisonItem[];
  schedule: ForwardScheduleRow[];
};

export type ChartPointInput = {
  label: number;
  nominalNeeded: number;
  realValue: number;
  isHalfLifeMilestone: boolean;
};

export type ChartCoord = {
  index: number;
  label: number;
  x: number;
  yNominal: number;
  yReal: number;
  isHalfLifeMilestone: boolean;
};

export type InflationChartGeometry = {
  width: number;
  height: number;
  padLeft: number;
  padRight: number;
  padTop: number;
  padBottom: number;
  plotW: number;
  plotH: number;
  maxVal: number;
  yTicks: number[];
  xTicks: number[];
  nominalLinePath: string;
  realLinePath: string;
  realAreaPath: string;
  halfLifeCoord: ChartCoord | null;
  coords: ChartCoord[];
};

function isFiniteNum(v: number): boolean {
  return typeof v === 'number' && Number.isFinite(v);
}

export function isCurrencyCode(v: string): v is CurrencyCode {
  return (CURRENCIES as readonly string[]).includes(v);
}

export function isCalcMode(v: string): v is CalcMode {
  return (CALC_MODES as readonly string[]).includes(v);
}

export function getUsCpi(year: number): number | null {
  if (!Number.isInteger(year) || year < CPI_MIN_YEAR || year > CPI_MAX_YEAR) {
    return null;
  }
  const value = US_CPI_ANNUAL[year];
  return typeof value === 'number' ? value : null;
}

export function buildBasketItems(
  currency: CurrencyCode,
  priceMultiplier: number,
): BasketComparisonItem[] {
  const safeMult = priceMultiplier > 0 ? priceMultiplier : 1;
  const presets = CURRENCY_META[currency].baskets;
  const ids: readonly BasketItemId[] = ['coffee', 'groceries', 'rent'];
  return ids.map((id) => {
    const basePrice = presets[id];
    return {
      id,
      basePrice,
      equivalentCost: basePrice * safeMult,
      realBuyingPower: basePrice / safeMult,
    };
  });
}

export function computeRule72HalfLife(annualRatePct: number): number | null {
  if (!isFiniteNum(annualRatePct) || annualRatePct <= 0) return null;
  return 72 / annualRatePct;
}

export function computeExactHalfLife(annualRatePct: number): number | null {
  if (!isFiniteNum(annualRatePct) || annualRatePct <= 0) return null;
  return Math.log(2) / Math.log(1 + annualRatePct / 100);
}

export function calculateHistoricalInflation(input: HistoricalInput): Result<HistoricalResult> {
  if (!isFiniteNum(input.amount) || !isFiniteNum(input.startYear) || !isFiniteNum(input.endYear)) {
    return { ok: false, error: 'err_invalidNumber' };
  }
  if (input.amount < LIMITS.minAmount || input.amount > LIMITS.maxAmount) {
    return { ok: false, error: 'err_amountRange' };
  }
  if (
    !Number.isInteger(input.startYear) ||
    input.startYear < CPI_MIN_YEAR ||
    input.startYear > CPI_MAX_YEAR
  ) {
    return { ok: false, error: 'err_yearRange' };
  }
  if (
    !Number.isInteger(input.endYear) ||
    input.endYear < CPI_MIN_YEAR ||
    input.endYear > CPI_MAX_YEAR
  ) {
    return { ok: false, error: 'err_yearRange' };
  }

  const startCpi = getUsCpi(input.startYear);
  const endCpi = getUsCpi(input.endYear);
  if (startCpi === null || endCpi === null) {
    return { ok: false, error: 'err_yearRange' };
  }

  const direction: 'forward' | 'backward' | 'same' =
    input.endYear > input.startYear
      ? 'forward'
      : input.endYear < input.startYear
        ? 'backward'
        : 'same';
  const yearSpan = Math.abs(input.endYear - input.startYear);
  const priceMultiplier = endCpi / startCpi;
  const equivalentAmount = input.amount * priceMultiplier;
  const realValueRemaining = input.amount / priceMultiplier;
  const purchasingPowerPct = (startCpi / endCpi) * 100;
  const purchasingPowerLossPct = 100 - purchasingPowerPct;
  const cumulativeInflationPct = (priceMultiplier - 1) * 100;
  const annualizedRatePct =
    yearSpan > 0 ? (Math.pow(priceMultiplier, 1 / yearSpan) - 1) * 100 : 0;

  const schedule: HistoricalScheduleRow[] = [];
  const step = direction === 'backward' ? -1 : 1;
  let halfLifeYear: number | null = null;
  let deflationYearsCount = 0;
  let peakYear: number | null = null;
  let peakYoYPct: number | null = null;

  const minSpanYear = Math.min(input.startYear, input.endYear);
  for (let i = 0; i <= yearSpan; i += 1) {
    const year = input.startYear + i * step;
    const cpi = getUsCpi(year) ?? startCpi;
    const prevYearCpi = getUsCpi(year - 1);
    const yoyInflationPct =
      prevYearCpi !== null ? ((cpi - prevYearCpi) / prevYearCpi) * 100 : null;

    if (year > minSpanYear && yoyInflationPct !== null) {
      if (yoyInflationPct < 0) deflationYearsCount += 1;
      if (peakYoYPct === null || yoyInflationPct > peakYoYPct) {
        peakYoYPct = yoyInflationPct;
        peakYear = year;
      }
    }

    const rowMult = cpi / startCpi;
    const rowReal = input.amount / rowMult;
    const rowPowerPct = (startCpi / cpi) * 100;
    const rowCumPct = (rowMult - 1) * 100;

    let isHalfLifeMilestone = false;
    if (halfLifeYear === null && i > 0 && direction === 'forward' && rowPowerPct <= 50) {
      halfLifeYear = year;
      isHalfLifeMilestone = true;
    }

    schedule.push({
      year,
      cpi,
      yoyInflationPct,
      cumulativeInflationPct: rowCumPct,
      nominalNeeded: input.amount * rowMult,
      realValue: rowReal,
      purchasingPowerPct: rowPowerPct,
      isHalfLifeMilestone,
    });
  }

  return {
    ok: true,
    data: {
      input,
      direction,
      startCpi,
      endCpi,
      yearSpan,
      equivalentAmount,
      realValueRemaining,
      purchasingPowerPct,
      purchasingPowerLossPct,
      cumulativeInflationPct,
      annualizedRatePct,
      priceMultiplier,
      rule72HalfLifeYears: computeRule72HalfLife(annualizedRatePct),
      exactHalfLifeYears: computeExactHalfLife(annualRatePctOrNull(annualizedRatePct)),
      halfLifeYear,
      deflationYearsCount,
      peakYear,
      peakYoYPct,
      basket: buildBasketItems('USD', priceMultiplier),
      schedule,
    },
  };
}

function annualRatePctOrNull(rate: number): number {
  return rate > 0 ? rate : 0;
}

export function calculateForwardInflation(input: ForwardInput): Result<ForwardResult> {
  if (!isCurrencyCode(input.currency)) {
    return { ok: false, error: 'err_invalidCurrency' };
  }
  if (
    !isFiniteNum(input.amount) ||
    !isFiniteNum(input.annualRatePct) ||
    !isFiniteNum(input.horizonYears) ||
    !isFiniteNum(input.salaryRaisePct)
  ) {
    return { ok: false, error: 'err_invalidNumber' };
  }
  if (input.amount < LIMITS.minAmount || input.amount > LIMITS.maxAmount) {
    return { ok: false, error: 'err_amountRange' };
  }
  if (
    input.annualRatePct < LIMITS.minInflationRatePct ||
    input.annualRatePct > LIMITS.maxInflationRatePct
  ) {
    return { ok: false, error: 'err_inflationRateRange' };
  }
  if (
    !Number.isInteger(input.horizonYears) ||
    input.horizonYears < LIMITS.minHorizonYears ||
    input.horizonYears > LIMITS.maxHorizonYears
  ) {
    return { ok: false, error: 'err_horizonRange' };
  }
  if (
    input.salaryRaisePct < LIMITS.minSalaryRaisePct ||
    input.salaryRaisePct > LIMITS.maxSalaryRaisePct
  ) {
    return { ok: false, error: 'err_salaryRaiseRange' };
  }

  const r = input.annualRatePct / 100;
  const g = input.salaryRaisePct / 100;
  const n = input.horizonYears;

  const priceMultiplier = Math.pow(1 + r, n);
  const futureNominalNeeded = input.amount * priceMultiplier;
  const realValueRemaining = input.amount / priceMultiplier;
  const purchasingPowerPct = (1 / priceMultiplier) * 100;
  const purchasingPowerLossPct = 100 - purchasingPowerPct;
  const cumulativeInflationPct = (priceMultiplier - 1) * 100;

  const nominalFutureSalary = input.amount * Math.pow(1 + g, n);
  const realFutureSalary = nominalFutureSalary / priceMultiplier;
  const annualRealWageRatePct = ((1 + g) / (1 + r) - 1) * 100;
  const cumulativeRealWageChangePct = (realFutureSalary / input.amount - 1) * 100;
  const realWageDelta = realFutureSalary - input.amount;

  const eps = 1e-9;
  const wageStatus: WageStatus =
    Math.abs(annualRealWageRatePct) < eps
      ? 'flat'
      : annualRealWageRatePct > 0
        ? 'gain'
        : 'loss';

  const schedule: ForwardScheduleRow[] = [];
  let halfLifeHorizonYear: number | null = null;

  for (let yr = 0; yr <= n; yr += 1) {
    const mult = Math.pow(1 + r, yr);
    const nomNeeded = input.amount * mult;
    const realVal = input.amount / mult;
    const powerPct = (1 / mult) * 100;
    const cumInfPct = (mult - 1) * 100;
    const nomSal = input.amount * Math.pow(1 + g, yr);
    const realSal = nomSal / mult;

    let isHalfLifeMilestone = false;
    if (halfLifeHorizonYear === null && yr > 0 && powerPct <= 50) {
      halfLifeHorizonYear = yr;
      isHalfLifeMilestone = true;
    }

    schedule.push({
      yearOffset: yr,
      nominalNeeded: nomNeeded,
      realValue: realVal,
      purchasingPowerPct: powerPct,
      cumulativeInflationPct: cumInfPct,
      nominalSalary: nomSal,
      realSalary: realSal,
      isHalfLifeMilestone,
    });
  }

  return {
    ok: true,
    data: {
      input,
      futureNominalNeeded,
      realValueRemaining,
      purchasingPowerPct,
      purchasingPowerLossPct,
      cumulativeInflationPct,
      priceMultiplier,
      rule72HalfLifeYears: computeRule72HalfLife(input.annualRatePct),
      exactHalfLifeYears: computeExactHalfLife(input.annualRatePct),
      halfLifeHorizonYear,
      nominalFutureSalary,
      realFutureSalary,
      annualRealWageRatePct,
      cumulativeRealWageChangePct,
      realWageDelta,
      wageStatus,
      basket: buildBasketItems(input.currency, priceMultiplier),
      schedule,
    },
  };
}

function niceUpperBound(rawMax: number): number {
  if (!Number.isFinite(rawMax) || rawMax <= 0) return 100;
  const exp = Math.floor(Math.log10(rawMax));
  const pow = Math.pow(10, exp);
  const frac = rawMax / pow;
  let nice = 10;
  if (frac <= 1) nice = 1;
  else if (frac <= 1.2) nice = 1.2;
  else if (frac <= 1.5) nice = 1.5;
  else if (frac <= 2) nice = 2;
  else if (frac <= 2.5) nice = 2.5;
  else if (frac <= 3) nice = 3;
  else if (frac <= 4) nice = 4;
  else if (frac <= 5) nice = 5;
  else if (frac <= 6) nice = 6;
  else if (frac <= 8) nice = 8;
  return nice * pow;
}

export function buildInflationChartGeometry(
  points: readonly ChartPointInput[],
): InflationChartGeometry {
  const width = 680;
  const height = 290;
  const padLeft = 70;
  const padRight = 22;
  const padTop = 24;
  const padBottom = 42;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  let rawMax = 0;
  for (const pt of points) {
    if (pt.nominalNeeded > rawMax) rawMax = pt.nominalNeeded;
    if (pt.realValue > rawMax) rawMax = pt.realValue;
  }
  const maxVal = niceUpperBound(rawMax * 1.08);
  const tickCount = 4;
  const yTicks: number[] = [];
  for (let i = 0; i <= tickCount; i += 1) {
    yTicks.push((maxVal * i) / tickCount);
  }

  const count = points.length;
  const denom = Math.max(1, count - 1);
  const coords: ChartCoord[] = points.map((pt, idx) => {
    const x = padLeft + (count === 1 ? plotW / 2 : (idx / denom) * plotW);
    const yNominal = padTop + (1 - Math.max(0, pt.nominalNeeded) / maxVal) * plotH;
    const yReal = padTop + (1 - Math.max(0, pt.realValue) / maxVal) * plotH;
    return {
      index: idx,
      label: pt.label,
      x,
      yNominal,
      yReal,
      isHalfLifeMilestone: pt.isHalfLifeMilestone,
    };
  });

  const nominalLinePath =
    coords.length > 0
      ? coords
          .map((c, i) => `${i === 0 ? 'M' : 'L'}${c.x.toFixed(2)},${c.yNominal.toFixed(2)}`)
          .join(' ')
      : '';

  const realLinePath =
    coords.length > 0
      ? coords
          .map((c, i) => `${i === 0 ? 'M' : 'L'}${c.x.toFixed(2)},${c.yReal.toFixed(2)}`)
          .join(' ')
      : '';

  const baseLineY = padTop + plotH;
  const realAreaPath =
    coords.length > 0
      ? `${realLinePath} L${coords[coords.length - 1].x.toFixed(2)},${baseLineY.toFixed(2)} L${coords[0].x.toFixed(2)},${baseLineY.toFixed(2)} Z`
      : '';

  const xTicks: number[] = [];
  if (count <= 6) {
    for (let i = 0; i < count; i += 1) xTicks.push(i);
  } else {
    const steps = 5;
    for (let i = 0; i <= steps; i += 1) {
      const idx = Math.round((i / steps) * (count - 1));
      if (!xTicks.includes(idx)) xTicks.push(idx);
    }
  }

  const halfLifeCoord = coords.find((c) => c.isHalfLifeMilestone) ?? null;

  return {
    width,
    height,
    padLeft,
    padRight,
    padTop,
    padBottom,
    plotW,
    plotH,
    maxVal,
    yTicks,
    xTicks,
    nominalLinePath,
    realLinePath,
    realAreaPath,
    halfLifeCoord,
    coords,
  };
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  const safe = /^[=+\-@\t\r]/.test(str) && typeof value === 'string' ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replaceAll('"', '""')}"`;
  }
  return safe;
}

export type HistoricalCsvHeaders = {
  year: string;
  cpi: string;
  yoyInflationPct: string;
  cumulativeInflationPct: string;
  nominalNeeded: string;
  realValue: string;
  purchasingPowerPct: string;
};

export function buildHistoricalCsv(
  rows: readonly HistoricalScheduleRow[],
  headers: HistoricalCsvHeaders,
): string {
  const headerLine = [
    headers.year,
    headers.cpi,
    headers.yoyInflationPct,
    headers.cumulativeInflationPct,
    headers.nominalNeeded,
    headers.realValue,
    headers.purchasingPowerPct,
  ]
    .map(escapeCsvCell)
    .join(',');

  const body = rows.map((row) =>
    [
      row.year,
      row.cpi.toFixed(3),
      row.yoyInflationPct === null ? '' : row.yoyInflationPct.toFixed(2),
      row.cumulativeInflationPct.toFixed(2),
      row.nominalNeeded.toFixed(2),
      row.realValue.toFixed(2),
      row.purchasingPowerPct.toFixed(2),
    ]
      .map(escapeCsvCell)
      .join(','),
  );

  return [headerLine, ...body].join('\n');
}

export type ForwardCsvHeaders = {
  year: string;
  nominalNeeded: string;
  realValue: string;
  purchasingPowerPct: string;
  cumulativeInflationPct: string;
  nominalSalary: string;
  realSalary: string;
};

export function buildForwardCsv(
  rows: readonly ForwardScheduleRow[],
  headers: ForwardCsvHeaders,
  decimals: number,
): string {
  const headerLine = [
    headers.year,
    headers.nominalNeeded,
    headers.realValue,
    headers.purchasingPowerPct,
    headers.cumulativeInflationPct,
    headers.nominalSalary,
    headers.realSalary,
  ]
    .map(escapeCsvCell)
    .join(',');

  const body = rows.map((row) =>
    [
      row.yearOffset,
      row.nominalNeeded.toFixed(decimals),
      row.realValue.toFixed(decimals),
      row.purchasingPowerPct.toFixed(2),
      row.cumulativeInflationPct.toFixed(2),
      row.nominalSalary.toFixed(decimals),
      row.realSalary.toFixed(decimals),
    ]
      .map(escapeCsvCell)
      .join(','),
  );

  return [headerLine, ...body].join('\n');
}
