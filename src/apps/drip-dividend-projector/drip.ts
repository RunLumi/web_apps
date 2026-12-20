export type CurrencyCode = 'USD' | 'EUR' | 'GBP';

export type EntryMode = 'amount' | 'shares';

export type PayoutFrequency = 'quarterly' | 'monthly' | 'semiannual' | 'annual';

export type DripInput = {
  currency: CurrencyCode;
  entryMode: EntryMode;
  initialInvestment: number;
  startingShares: number;
  sharePrice: number;
  annualYieldPct: number;
  dividendGrowthPct: number;
  priceGrowthPct: number;
  monthlyContribution: number;
  payoutFrequency: PayoutFrequency;
  dividendTaxPct: number;
  horizonYears: number;
  dripEnabled: boolean;
  targetMonthlyIncome: number;
};

export type DripErrorCode =
  | 'invalidNumber'
  | 'invalidCurrency'
  | 'invalidEntryMode'
  | 'invalidPayoutFrequency'
  | 'initialInvestmentRange'
  | 'startingSharesRange'
  | 'sharePriceRange'
  | 'annualYieldRange'
  | 'dividendGrowthRange'
  | 'priceGrowthRange'
  | 'monthlyContributionRange'
  | 'dividendTaxRange'
  | 'horizonYearsRange'
  | 'targetMonthlyIncomeRange';

export type DripResult<T> = { ok: true; data: T } | { ok: false; error: DripErrorCode };

export type DripYearlyRow = {
  year: number;
  endingSharePrice: number;
  annualDps: number;
  outOfPocketBasis: number;
  annualContribution: number;
  // DRIP path
  dripShares: number;
  dripSharesAddedThisYear: number;
  extraDripSharesCumulative: number;
  dripGrossDividend: number;
  dripTaxWithheld: number;
  dripNetDividend: number;
  dripMonthlyIncome: number;
  dripCumulativeNetDividends: number;
  dripYieldOnCostPct: number;
  dripNetYieldOnCostPct: number;
  dripPortfolioValue: number;
  // Cash (no-DRIP) path
  cashShares: number;
  cashGrossDividend: number;
  cashTaxWithheld: number;
  cashNetDividend: number;
  cashMonthlyIncome: number;
  cashCumulativeNetDividends: number;
  cashYieldOnCostPct: number;
  cashNetYieldOnCostPct: number;
  cashStockValue: number;
  cashTotalWealth: number;
  // Advantage (DRIP minus Cash)
  bonusAnnualNetDividend: number;
  bonusPortfolioValue: number;
  bonusTotalWealth: number;
};

export type DripPathSummary = {
  endingShares: number;
  endingSharePrice: number;
  endingAnnualDps: number;
  endingGrossDividend: number;
  endingNetDividend: number;
  endingMonthlyIncome: number;
  cumulativeGrossDividends: number;
  cumulativeTaxWithheld: number;
  cumulativeNetDividends: number;
  endingStockValue: number;
  endingCashBalance: number;
  endingTotalWealth: number;
  yieldOnCostPct: number;
  netYieldOnCostPct: number;
  initialBasisYieldOnCostPct: number;
  targetHitYear: number | null;
};

export type DripSimulation = {
  input: DripInput;
  initialShares: number;
  initialCostBasis: number;
  initialAnnualDps: number;
  initialAnnualGrossIncome: number;
  totalContributions: number;
  totalOutOfPocketBasis: number;
  extraDripShares: number;
  bonusPortfolioValue: number;
  bonusTotalWealth: number;
  bonusAnnualNetIncome: number;
  bonusMonthlyNetIncome: number;
  bonusCumulativeNetDividends: number;
  drip: DripPathSummary;
  cash: DripPathSummary;
  active: DripPathSummary;
  yearlySchedule: DripYearlyRow[];
};

export type IncomeBarCoord = {
  year: number;
  x: number;
  barW: number;
  baseY: number;
  cashTopY: number;
  cashH: number;
  bonusTopY: number;
  bonusH: number;
  cashIncome: number;
  bonusIncome: number;
  totalIncome: number;
};

export type IncomeChartGeometry = {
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
  targetLineY: number | null;
  bars: IncomeBarCoord[];
};

export type PortfolioChartCoord = {
  year: number;
  x: number;
  yDrip: number;
  yCashStock: number;
  yCashTotal: number;
  yBasis: number;
};

export type PortfolioChartGeometry = {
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
  dripAreaPath: string;
  dripLinePath: string;
  cashStockLinePath: string;
  cashTotalLinePath: string;
  basisLinePath: string;
  coords: PortfolioChartCoord[];
};

export type DripCsvHeaders = {
  year: string;
  sharePrice: string;
  annualDps: string;
  outOfPocketBasis: string;
  dripShares: string;
  extraDripShares: string;
  dripNetDividend: string;
  dripMonthlyIncome: string;
  dripYieldOnCostPct: string;
  dripPortfolioValue: string;
  cashShares: string;
  cashNetDividend: string;
  cashStockValue: string;
  cashCumulativeDividends: string;
  bonusPortfolioValue: string;
  bonusNetDividend: string;
};

export const CURRENCIES: readonly CurrencyCode[] = ['USD', 'EUR', 'GBP'];

export const CURRENCY_META: Record<CurrencyCode, { symbol: string; decimals: number }> = {
  USD: { symbol: '$', decimals: 2 },
  EUR: { symbol: '€', decimals: 2 },
  GBP: { symbol: '£', decimals: 2 },
};

export const ENTRY_MODES: readonly EntryMode[] = ['amount', 'shares'];

export const PAYOUT_FREQUENCIES: readonly PayoutFrequency[] = [
  'quarterly',
  'monthly',
  'semiannual',
  'annual',
];

export const PAYOUTS_PER_YEAR: Record<PayoutFrequency, number> = {
  quarterly: 4,
  monthly: 12,
  semiannual: 2,
  annual: 1,
};

export const LIMITS = {
  minInitialInvestment: 0,
  maxInitialInvestment: 100_000_000,
  minStartingShares: 0,
  maxStartingShares: 10_000_000,
  minSharePrice: 0.01,
  maxSharePrice: 1_000_000,
  minAnnualYieldPct: 0,
  maxAnnualYieldPct: 30,
  minDividendGrowthPct: -20,
  maxDividendGrowthPct: 30,
  minPriceGrowthPct: -20,
  maxPriceGrowthPct: 30,
  minMonthlyContribution: 0,
  maxMonthlyContribution: 1_000_000,
  minDividendTaxPct: 0,
  maxDividendTaxPct: 60,
  minHorizonYears: 1,
  maxHorizonYears: 50,
  minTargetMonthlyIncome: 0,
  maxTargetMonthlyIncome: 10_000_000,
} as const;

export const DEFAULT_INPUT: DripInput = {
  currency: 'USD',
  entryMode: 'amount',
  initialInvestment: 50_000,
  startingShares: 500,
  sharePrice: 100,
  annualYieldPct: 4,
  dividendGrowthPct: 5,
  priceGrowthPct: 4,
  monthlyContribution: 300,
  payoutFrequency: 'quarterly',
  dividendTaxPct: 15,
  horizonYears: 20,
  dripEnabled: true,
  targetMonthlyIncome: 1_000,
};

function isCurrency(value: unknown): value is CurrencyCode {
  return CURRENCIES.includes(value as CurrencyCode);
}

function isEntryMode(value: unknown): value is EntryMode {
  return ENTRY_MODES.includes(value as EntryMode);
}

function isPayoutFrequency(value: unknown): value is PayoutFrequency {
  return PAYOUT_FREQUENCIES.includes(value as PayoutFrequency);
}

function roundTo(value: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  const rounded = Math.round(value * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function validateDripInput(input: DripInput): DripResult<DripInput> {
  if (!isCurrency(input.currency)) {
    return { ok: false, error: 'invalidCurrency' };
  }
  if (!isEntryMode(input.entryMode)) {
    return { ok: false, error: 'invalidEntryMode' };
  }
  if (!isPayoutFrequency(input.payoutFrequency)) {
    return { ok: false, error: 'invalidPayoutFrequency' };
  }

  if (
    !Number.isFinite(input.initialInvestment) ||
    !Number.isFinite(input.startingShares) ||
    !Number.isFinite(input.sharePrice) ||
    !Number.isFinite(input.annualYieldPct) ||
    !Number.isFinite(input.dividendGrowthPct) ||
    !Number.isFinite(input.priceGrowthPct) ||
    !Number.isFinite(input.monthlyContribution) ||
    !Number.isFinite(input.dividendTaxPct) ||
    !Number.isFinite(input.horizonYears) ||
    !Number.isFinite(input.targetMonthlyIncome)
  ) {
    return { ok: false, error: 'invalidNumber' };
  }

  if (
    input.sharePrice < LIMITS.minSharePrice ||
    input.sharePrice > LIMITS.maxSharePrice
  ) {
    return { ok: false, error: 'sharePriceRange' };
  }
  if (
    input.entryMode === 'amount' &&
    (input.initialInvestment < LIMITS.minInitialInvestment ||
      input.initialInvestment > LIMITS.maxInitialInvestment)
  ) {
    return { ok: false, error: 'initialInvestmentRange' };
  }
  if (
    input.entryMode === 'shares' &&
    (input.startingShares < LIMITS.minStartingShares ||
      input.startingShares > LIMITS.maxStartingShares)
  ) {
    return { ok: false, error: 'startingSharesRange' };
  }
  if (
    input.annualYieldPct < LIMITS.minAnnualYieldPct ||
    input.annualYieldPct > LIMITS.maxAnnualYieldPct
  ) {
    return { ok: false, error: 'annualYieldRange' };
  }
  if (
    input.dividendGrowthPct < LIMITS.minDividendGrowthPct ||
    input.dividendGrowthPct > LIMITS.maxDividendGrowthPct
  ) {
    return { ok: false, error: 'dividendGrowthRange' };
  }
  if (
    input.priceGrowthPct < LIMITS.minPriceGrowthPct ||
    input.priceGrowthPct > LIMITS.maxPriceGrowthPct
  ) {
    return { ok: false, error: 'priceGrowthRange' };
  }
  if (
    input.monthlyContribution < LIMITS.minMonthlyContribution ||
    input.monthlyContribution > LIMITS.maxMonthlyContribution
  ) {
    return { ok: false, error: 'monthlyContributionRange' };
  }
  if (
    input.dividendTaxPct < LIMITS.minDividendTaxPct ||
    input.dividendTaxPct > LIMITS.maxDividendTaxPct
  ) {
    return { ok: false, error: 'dividendTaxRange' };
  }
  if (
    !Number.isInteger(input.horizonYears) ||
    input.horizonYears < LIMITS.minHorizonYears ||
    input.horizonYears > LIMITS.maxHorizonYears
  ) {
    return { ok: false, error: 'horizonYearsRange' };
  }
  if (
    input.targetMonthlyIncome < LIMITS.minTargetMonthlyIncome ||
    input.targetMonthlyIncome > LIMITS.maxTargetMonthlyIncome
  ) {
    return { ok: false, error: 'targetMonthlyIncomeRange' };
  }

  return { ok: true, data: input };
}

function safePct(numerator: number, denominator: number): number {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator <= 0) {
    return 0;
  }
  return (numerator / denominator) * 100;
}

export function simulateDrip(input: DripInput): DripResult<DripSimulation> {
  const validated = validateDripInput(input);
  if (!validated.ok) return validated;

  const clean = validated.data;
  const payoutsPerYear = PAYOUTS_PER_YEAR[clean.payoutFrequency];
  const payoutIntervalMonths = 12 / payoutsPerYear;
  const monthlyPriceFactor = Math.pow(1 + clean.priceGrowthPct / 100, 1 / 12);
  const taxRate = clean.dividendTaxPct / 100;
  const divGrowthRate = clean.dividendGrowthPct / 100;

  const initialShares =
    clean.entryMode === 'shares' ? clean.startingShares : clean.initialInvestment / clean.sharePrice;
  const initialCostBasis = initialShares * clean.sharePrice;
  const initialAnnualDps = clean.sharePrice * (clean.annualYieldPct / 100);
  const initialAnnualGrossIncome = initialShares * initialAnnualDps;

  let price = clean.sharePrice;
  let dripShares = initialShares;
  let cashShares = initialShares;
  let totalContributions = 0;

  let dripCumulativeGross = 0;
  let dripCumulativeTax = 0;
  let dripCumulativeNet = 0;

  let cashCumulativeGross = 0;
  let cashCumulativeTax = 0;
  let cashCumulativeNet = 0;

  let dripTargetHitYear: number | null = null;
  let cashTargetHitYear: number | null = null;

  const yearlySchedule: DripYearlyRow[] = [];

  for (let year = 1; year <= clean.horizonYears; year++) {
    const annualDps = initialAnnualDps * Math.pow(1 + divGrowthRate, year - 1);
    const dpsPerPayout = annualDps / payoutsPerYear;

    let yearContribution = 0;
    let dripYearSharesFromReinvest = 0;
    let dripYearGross = 0;
    let dripYearTax = 0;
    let dripYearNet = 0;

    let cashYearGross = 0;
    let cashYearTax = 0;
    let cashYearNet = 0;

    for (let month = 1; month <= 12; month++) {
      price *= monthlyPriceFactor;

      if (clean.monthlyContribution > 0) {
        const sharesBought = clean.monthlyContribution / price;
        dripShares += sharesBought;
        cashShares += sharesBought;
        yearContribution += clean.monthlyContribution;
        totalContributions += clean.monthlyContribution;
      }

      if (month % payoutIntervalMonths === 0) {
        const dripGrossPayout = dripShares * dpsPerPayout;
        const dripTax = dripGrossPayout * taxRate;
        const dripNet = dripGrossPayout - dripTax;

        dripYearGross += dripGrossPayout;
        dripYearTax += dripTax;
        dripYearNet += dripNet;

        const reinvestedShares = price > 0 ? dripNet / price : 0;
        dripShares += reinvestedShares;
        dripYearSharesFromReinvest += reinvestedShares;

        const cashGrossPayout = cashShares * dpsPerPayout;
        const cashTax = cashGrossPayout * taxRate;
        const cashNet = cashGrossPayout - cashTax;

        cashYearGross += cashGrossPayout;
        cashYearTax += cashTax;
        cashYearNet += cashNet;
      }
    }

    dripCumulativeGross += dripYearGross;
    dripCumulativeTax += dripYearTax;
    dripCumulativeNet += dripYearNet;

    cashCumulativeGross += cashYearGross;
    cashCumulativeTax += cashYearTax;
    cashCumulativeNet += cashYearNet;

    const outOfPocketBasis = initialCostBasis + totalContributions;
    const dripPortfolioValue = dripShares * price;
    const cashStockValue = cashShares * price;
    const cashTotalWealth = cashStockValue + cashCumulativeNet;

    const dripMonthlyIncome = dripYearNet / 12;
    const cashMonthlyIncome = cashYearNet / 12;

    if (
      clean.targetMonthlyIncome > 0 &&
      dripTargetHitYear === null &&
      dripMonthlyIncome >= clean.targetMonthlyIncome
    ) {
      dripTargetHitYear = year;
    }
    if (
      clean.targetMonthlyIncome > 0 &&
      cashTargetHitYear === null &&
      cashMonthlyIncome >= clean.targetMonthlyIncome
    ) {
      cashTargetHitYear = year;
    }

    yearlySchedule.push({
      year,
      endingSharePrice: price,
      annualDps,
      outOfPocketBasis,
      annualContribution: yearContribution,
      dripShares,
      dripSharesAddedThisYear: dripYearSharesFromReinvest,
      extraDripSharesCumulative: Math.max(0, dripShares - cashShares),
      dripGrossDividend: dripYearGross,
      dripTaxWithheld: dripYearTax,
      dripNetDividend: dripYearNet,
      dripMonthlyIncome,
      dripCumulativeNetDividends: dripCumulativeNet,
      dripYieldOnCostPct: safePct(dripYearGross, outOfPocketBasis),
      dripNetYieldOnCostPct: safePct(dripYearNet, outOfPocketBasis),
      dripPortfolioValue,
      cashShares,
      cashGrossDividend: cashYearGross,
      cashTaxWithheld: cashYearTax,
      cashNetDividend: cashYearNet,
      cashMonthlyIncome,
      cashCumulativeNetDividends: cashCumulativeNet,
      cashYieldOnCostPct: safePct(cashYearGross, outOfPocketBasis),
      cashNetYieldOnCostPct: safePct(cashYearNet, outOfPocketBasis),
      cashStockValue,
      cashTotalWealth,
      bonusAnnualNetDividend: dripYearNet - cashYearNet,
      bonusPortfolioValue: dripPortfolioValue - cashStockValue,
      bonusTotalWealth: dripPortfolioValue - cashTotalWealth,
    });
  }

  const lastRow = yearlySchedule[yearlySchedule.length - 1];
  const totalOutOfPocketBasis = initialCostBasis + totalContributions;

  const dripSummary: DripPathSummary = {
    endingShares: lastRow.dripShares,
    endingSharePrice: lastRow.endingSharePrice,
    endingAnnualDps: lastRow.annualDps,
    endingGrossDividend: lastRow.dripGrossDividend,
    endingNetDividend: lastRow.dripNetDividend,
    endingMonthlyIncome: lastRow.dripMonthlyIncome,
    cumulativeGrossDividends: dripCumulativeGross,
    cumulativeTaxWithheld: dripCumulativeTax,
    cumulativeNetDividends: dripCumulativeNet,
    endingStockValue: lastRow.dripPortfolioValue,
    endingCashBalance: 0,
    endingTotalWealth: lastRow.dripPortfolioValue,
    yieldOnCostPct: lastRow.dripYieldOnCostPct,
    netYieldOnCostPct: lastRow.dripNetYieldOnCostPct,
    initialBasisYieldOnCostPct: safePct(lastRow.dripGrossDividend, initialCostBasis),
    targetHitYear: dripTargetHitYear,
  };

  const cashSummary: DripPathSummary = {
    endingShares: lastRow.cashShares,
    endingSharePrice: lastRow.endingSharePrice,
    endingAnnualDps: lastRow.annualDps,
    endingGrossDividend: lastRow.cashGrossDividend,
    endingNetDividend: lastRow.cashNetDividend,
    endingMonthlyIncome: lastRow.cashMonthlyIncome,
    cumulativeGrossDividends: cashCumulativeGross,
    cumulativeTaxWithheld: cashCumulativeTax,
    cumulativeNetDividends: cashCumulativeNet,
    endingStockValue: lastRow.cashStockValue,
    endingCashBalance: cashCumulativeNet,
    endingTotalWealth: lastRow.cashTotalWealth,
    yieldOnCostPct: lastRow.cashYieldOnCostPct,
    netYieldOnCostPct: lastRow.cashNetYieldOnCostPct,
    initialBasisYieldOnCostPct: safePct(lastRow.cashGrossDividend, initialCostBasis),
    targetHitYear: cashTargetHitYear,
  };

  return {
    ok: true,
    data: {
      input: clean,
      initialShares,
      initialCostBasis,
      initialAnnualDps,
      initialAnnualGrossIncome,
      totalContributions,
      totalOutOfPocketBasis,
      extraDripShares: Math.max(0, lastRow.dripShares - lastRow.cashShares),
      bonusPortfolioValue: lastRow.dripPortfolioValue - lastRow.cashStockValue,
      bonusTotalWealth: lastRow.dripPortfolioValue - lastRow.cashTotalWealth,
      bonusAnnualNetIncome: lastRow.dripNetDividend - lastRow.cashNetDividend,
      bonusMonthlyNetIncome: lastRow.dripMonthlyIncome - lastRow.cashMonthlyIncome,
      bonusCumulativeNetDividends: dripCumulativeNet - cashCumulativeNet,
      drip: dripSummary,
      cash: cashSummary,
      active: clean.dripEnabled ? dripSummary : cashSummary,
      yearlySchedule,
    },
  };
}

function computeXTicks(years: readonly number[]): number[] {
  if (years.length === 0) return [];
  const minY = years[0];
  const maxY = years[years.length - 1];
  const count = maxY - minY + 1;
  const step = count <= 10 ? 1 : count <= 20 ? 2 : count <= 35 ? 5 : 10;
  const ticks: number[] = [];
  for (let y = minY; y <= maxY; y += step) {
    ticks.push(y);
  }
  if (ticks[ticks.length - 1] !== maxY) {
    ticks.push(maxY);
  }
  return ticks;
}

export function buildIncomeChartGeometry(
  rows: readonly DripYearlyRow[],
  targetMonthlyIncome: number = 0,
): IncomeChartGeometry {
  const width = 760;
  const height = 310;
  const padLeft = 68;
  const padRight = 24;
  const padTop = 24;
  const padBottom = 42;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;
  const baseY = padTop + plotH;

  const targetAnnual = targetMonthlyIncome > 0 ? targetMonthlyIncome * 12 : 0;
  let maxVal = 0;
  for (const row of rows) {
    const total = Math.max(row.dripNetDividend, row.cashNetDividend);
    if (total > maxVal) maxVal = total;
  }
  if (targetAnnual > 0 && targetAnnual <= maxVal * 1.35) {
    maxVal = Math.max(maxVal, targetAnnual);
  }
  if (!Number.isFinite(maxVal) || maxVal <= 0) {
    maxVal = 1;
  } else {
    maxVal *= 1.1;
  }

  const slotCount = Math.max(1, rows.length);
  const slotW = plotW / slotCount;
  const barW = Math.max(3, Math.min(28, slotW * 0.72));

  const getY = (val: number): number => padTop + (1 - val / maxVal) * plotH;

  const bars: IncomeBarCoord[] = rows.map((row, idx) => {
    const centerX = padLeft + (idx + 0.5) * slotW;
    const cashVal = Math.max(0, row.cashNetDividend);
    const totalVal = Math.max(cashVal, row.dripNetDividend);
    const bonusVal = totalVal - cashVal;
    const cashTopY = getY(cashVal);
    const bonusTopY = getY(totalVal);
    return {
      year: row.year,
      x: centerX - barW / 2,
      barW,
      baseY,
      cashTopY,
      cashH: Math.max(0, baseY - cashTopY),
      bonusTopY,
      bonusH: Math.max(0, cashTopY - bonusTopY),
      cashIncome: cashVal,
      bonusIncome: bonusVal,
      totalIncome: totalVal,
    };
  });

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => maxVal * t);
  const xTicks = computeXTicks(rows.map((r) => r.year));
  const targetLineY =
    targetAnnual > 0 && targetAnnual <= maxVal ? getY(targetAnnual) : null;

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
    targetLineY,
    bars,
  };
}

function buildLinePath(coords: readonly { x: number; y: number }[]): string {
  if (coords.length === 0) return '';
  return coords
    .map((pt, i) => `${i === 0 ? 'M' : 'L'}${pt.x.toFixed(2)},${pt.y.toFixed(2)}`)
    .join(' ');
}

function buildAreaPath(
  coords: readonly { x: number; y: number }[],
  baseY: number,
): string {
  if (coords.length === 0) return '';
  const line = buildLinePath(coords);
  const last = coords[coords.length - 1];
  const first = coords[0];
  return `${line} L${last.x.toFixed(2)},${baseY.toFixed(2)} L${first.x.toFixed(2)},${baseY.toFixed(2)} Z`;
}

export function buildPortfolioChartGeometry(
  rows: readonly DripYearlyRow[],
  initialCostBasis: number,
): PortfolioChartGeometry {
  const width = 760;
  const height = 310;
  const padLeft = 68;
  const padRight = 24;
  const padTop = 24;
  const padBottom = 42;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;
  const baseY = padTop + plotH;

  type RawPoint = {
    year: number;
    dripVal: number;
    cashStockVal: number;
    cashTotalVal: number;
    basisVal: number;
  };

  const points: RawPoint[] = [
    {
      year: 0,
      dripVal: Math.max(0, initialCostBasis),
      cashStockVal: Math.max(0, initialCostBasis),
      cashTotalVal: Math.max(0, initialCostBasis),
      basisVal: Math.max(0, initialCostBasis),
    },
    ...rows.map((r) => ({
      year: r.year,
      dripVal: Math.max(0, r.dripPortfolioValue),
      cashStockVal: Math.max(0, r.cashStockValue),
      cashTotalVal: Math.max(0, r.cashTotalWealth),
      basisVal: Math.max(0, r.outOfPocketBasis),
    })),
  ];

  const maxYear = Math.max(1, points[points.length - 1]?.year ?? 1);
  let maxVal = 0;
  for (const pt of points) {
    if (pt.dripVal > maxVal) maxVal = pt.dripVal;
    if (pt.cashTotalVal > maxVal) maxVal = pt.cashTotalVal;
    if (pt.basisVal > maxVal) maxVal = pt.basisVal;
  }
  if (!Number.isFinite(maxVal) || maxVal <= 0) {
    maxVal = 1;
  } else {
    maxVal *= 1.08;
  }

  const getX = (year: number): number => padLeft + (year / maxYear) * plotW;
  const getY = (val: number): number => padTop + (1 - val / maxVal) * plotH;

  const coords: PortfolioChartCoord[] = points.map((pt) => ({
    year: pt.year,
    x: getX(pt.year),
    yDrip: getY(pt.dripVal),
    yCashStock: getY(pt.cashStockVal),
    yCashTotal: getY(pt.cashTotalVal),
    yBasis: getY(pt.basisVal),
  }));

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => maxVal * t);
  const xTicks = computeXTicks(points.map((p) => p.year));

  const dripPts = coords.map((c) => ({ x: c.x, y: c.yDrip }));
  const cashStockPts = coords.map((c) => ({ x: c.x, y: c.yCashStock }));
  const cashTotalPts = coords.map((c) => ({ x: c.x, y: c.yCashTotal }));
  const basisPts = coords.map((c) => ({ x: c.x, y: c.yBasis }));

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
    dripAreaPath: buildAreaPath(dripPts, baseY),
    dripLinePath: buildLinePath(dripPts),
    cashStockLinePath: buildLinePath(cashStockPts),
    cashTotalLinePath: buildLinePath(cashTotalPts),
    basisLinePath: buildLinePath(basisPts),
    coords,
  };
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (str.includes('"') || str.includes(',') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

export function buildDripCsv(
  rows: readonly DripYearlyRow[],
  headers: DripCsvHeaders,
  decimals: number = 2,
): string {
  const headerLine = [
    headers.year,
    headers.sharePrice,
    headers.annualDps,
    headers.outOfPocketBasis,
    headers.dripShares,
    headers.extraDripShares,
    headers.dripNetDividend,
    headers.dripMonthlyIncome,
    headers.dripYieldOnCostPct,
    headers.dripPortfolioValue,
    headers.cashShares,
    headers.cashNetDividend,
    headers.cashStockValue,
    headers.cashCumulativeDividends,
    headers.bonusPortfolioValue,
    headers.bonusNetDividend,
  ]
    .map(escapeCsvCell)
    .join(',');

  const fmtMoney = (val: number): string => roundTo(val, decimals).toFixed(decimals);
  const fmtShares = (val: number): string => roundTo(val, 4).toFixed(4);
  const fmtPct = (val: number): string => roundTo(val, 2).toFixed(2);

  const lines = rows.map((row) =>
    [
      row.year,
      fmtMoney(row.endingSharePrice),
      fmtMoney(row.annualDps),
      fmtMoney(row.outOfPocketBasis),
      fmtShares(row.dripShares),
      fmtShares(row.extraDripSharesCumulative),
      fmtMoney(row.dripNetDividend),
      fmtMoney(row.dripMonthlyIncome),
      fmtPct(row.dripYieldOnCostPct),
      fmtMoney(row.dripPortfolioValue),
      fmtShares(row.cashShares),
      fmtMoney(row.cashNetDividend),
      fmtMoney(row.cashStockValue),
      fmtMoney(row.cashCumulativeNetDividends),
      fmtMoney(row.bonusPortfolioValue),
      fmtMoney(row.bonusAnnualNetDividend),
    ]
      .map(escapeCsvCell)
      .join(','),
  );

  return [headerLine, ...lines].join('\r\n');
}
