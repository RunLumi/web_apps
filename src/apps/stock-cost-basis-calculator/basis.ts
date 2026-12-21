export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'CAD' | 'JPY' | 'VND';

export type CurrencySpec = {
  code: CurrencyCode;
  symbol: string;
  zeroDecimal: boolean;
};

export const CURRENCIES: readonly CurrencySpec[] = [
  { code: 'USD', symbol: '$', zeroDecimal: false },
  { code: 'EUR', symbol: '€', zeroDecimal: false },
  { code: 'GBP', symbol: '£', zeroDecimal: false },
  { code: 'CAD', symbol: 'C$', zeroDecimal: false },
  { code: 'JPY', symbol: '¥', zeroDecimal: true },
  { code: 'VND', symbol: '₫', zeroDecimal: true },
] as const;

export const LIMITS = {
  minLots: 1,
  maxLots: 100,
  minShares: 0.000001,
  maxShares: 100_000_000,
  minPrice: 0.0001,
  maxPrice: 1_000_000_000,
  minFee: 0,
  maxFee: 10_000_000,
} as const;

export type TaxMethod = 'fifo' | 'lifo' | 'avg';

export type LotInput = {
  id: string;
  date: string;
  shares: number;
  price: number;
  fee: number;
  isDrip: boolean;
};

export type PositionInput = {
  ticker: string;
  currency: CurrencyCode;
  currentPrice: number;
  includeDripInBasis: boolean;
  lots: LotInput[];
};

export type AnalyzedLot = {
  id: string;
  orderIndex: number;
  date: string;
  shares: number;
  price: number;
  fee: number;
  isDrip: boolean;
  grossCost: number;
  totalCost: number;
  effectiveUnitCost: number;
  includedInBasis: boolean;
  basisContribution: number;
  runningShares: number;
  runningInvested: number;
  runningAvgCost: number;
  unrealizedPL: number;
  unrealizedPLPct: number;
};

export type PositionSummary = {
  ticker: string;
  currency: CurrencyCode;
  currentPrice: number;
  includeDripInBasis: boolean;
  totalShares: number;
  regularShares: number;
  dripShares: number;
  cashInvested: number;
  dripCostBasis: number;
  totalFees: number;
  totalInvested: number;
  avgCostBasis: number;
  taxAvgCostBasis: number;
  cashAvgCostBasis: number;
  currentMarketValue: number;
  unrealizedPL: number;
  unrealizedPLPct: number;
  breakEvenPrice: number;
  drawdownFromAvgPct: number;
  moveToBreakEvenPct: number;
  lots: AnalyzedLot[];
};

export type ErrorCode =
  | 'err_noLots'
  | 'err_tooManyLots'
  | 'err_invalidCurrentPrice'
  | 'err_invalidLotShares'
  | 'err_invalidLotPrice'
  | 'err_invalidLotFee'
  | 'err_invalidTargetPrice'
  | 'err_invalidBuyPrice'
  | 'err_invalidBuyFee'
  | 'err_invalidSellShares'
  | 'err_sellExceedsShares'
  | 'err_invalidSellPrice'
  | 'err_invalidSellFee';

export type CalcResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: ErrorCode; lotIndex?: number };

export type SolverInput = {
  targetAvgPrice: number;
  buyPrice: number;
  buyFee: number;
};

export type SolverStatus =
  | 'solved'
  | 'already_at_or_below'
  | 'buy_above_avg'
  | 'unreachable_below_buy';

export type SolverResult = {
  status: SolverStatus;
  targetAvgPrice: number;
  buyPrice: number;
  buyFee: number;
  sharesNeeded: number;
  wholeSharesNeeded: number;
  cashForShares: number;
  totalCashNeeded: number;
  newTotalShares: number;
  newTotalInvested: number;
  newAvgCost: number;
};

export type TargetCurvePoint = {
  targetAvgPrice: number;
  sharesNeeded: number;
  totalCashNeeded: number;
};

export type SaleInput = {
  sellShares: number;
  sellPrice: number;
  sellFee: number;
};

export type ConsumedLotSlice = {
  lotId: string;
  date: string;
  sharesSold: number;
  unitCost: number;
  costBasis: number;
  isDrip: boolean;
};

export type TaxMethodResult = {
  method: TaxMethod;
  sellShares: number;
  sellPrice: number;
  grossProceeds: number;
  sellFee: number;
  netProceeds: number;
  costBasisSold: number;
  realizedGain: number;
  realizedGainPct: number;
  remainingShares: number;
  remainingCostBasis: number;
  remainingAvgCost: number;
  consumedLots: ConsumedLotSlice[];
};

export type SaleComparison = {
  sellShares: number;
  sellPrice: number;
  sellFee: number;
  grossProceeds: number;
  netProceeds: number;
  methods: Record<TaxMethod, TaxMethodResult>;
  lowestTaxMethod: TaxMethod;
  gainSpread: number;
};

export type PresetId =
  | 'tech-pullback'
  | 'etf-dca'
  | 'growth-dip'
  | 'multi-rebalance';

export type PositionPreset = {
  id: PresetId;
  position: PositionInput;
  solver: SolverInput;
  sale: SaleInput;
};

export const PRESETS: readonly PositionPreset[] = [
  {
    id: 'tech-pullback',
    position: {
      ticker: 'NVDA',
      currency: 'USD',
      currentPrice: 100,
      includeDripInBasis: true,
      lots: [
        { id: 'lot-1', date: '2024-02-15', shares: 10, price: 180, fee: 1, isDrip: false },
        { id: 'lot-2', date: '2024-05-10', shares: 10, price: 150, fee: 1, isDrip: false },
        { id: 'lot-3', date: '2024-08-05', shares: 20, price: 120, fee: 2, isDrip: false },
      ],
    },
    solver: {
      targetAvgPrice: 120,
      buyPrice: 100,
      buyFee: 0,
    },
    sale: {
      sellShares: 15,
      sellPrice: 135,
      sellFee: 0,
    },
  },
  {
    id: 'etf-dca',
    position: {
      ticker: 'VOO',
      currency: 'USD',
      currentPrice: 510,
      includeDripInBasis: true,
      lots: [
        { id: 'etf-1', date: '2024-01-02', shares: 2.5, price: 440, fee: 0, isDrip: false },
        { id: 'etf-2', date: '2024-03-01', shares: 2.25, price: 465, fee: 0, isDrip: false },
        { id: 'etf-3', date: '2024-04-02', shares: 0.068, price: 472.5, fee: 0, isDrip: true },
        { id: 'etf-4', date: '2024-06-03', shares: 2.1, price: 485, fee: 0, isDrip: false },
      ],
    },
    solver: {
      targetAvgPrice: 460,
      buyPrice: 430,
      buyFee: 0,
    },
    sale: {
      sellShares: 2,
      sellPrice: 510,
      sellFee: 0,
    },
  },
  {
    id: 'growth-dip',
    position: {
      ticker: 'SOL',
      currency: 'USD',
      currentPrice: 85,
      includeDripInBasis: true,
      lots: [
        { id: 'dip-1', date: '2024-03-14', shares: 1.5, price: 220, fee: 2.5, isDrip: false },
        { id: 'dip-2', date: '2024-06-20', shares: 1.5, price: 180, fee: 2.5, isDrip: false },
        { id: 'dip-3', date: '2024-09-05', shares: 2.0, price: 140, fee: 2.5, isDrip: false },
      ],
    },
    solver: {
      targetAvgPrice: 125,
      buyPrice: 85,
      buyFee: 2.5,
    },
    sale: {
      sellShares: 2,
      sellPrice: 120,
      sellFee: 2.5,
    },
  },
  {
    id: 'multi-rebalance',
    position: {
      ticker: 'MSFT',
      currency: 'USD',
      currentPrice: 118,
      includeDripInBasis: true,
      lots: [
        { id: 'reb-1', date: '2022-01-18', shares: 25, price: 64, fee: 0, isDrip: false },
        { id: 'reb-2', date: '2022-10-12', shares: 30, price: 48, fee: 0, isDrip: false },
        { id: 'reb-3', date: '2023-07-19', shares: 2.4, price: 75, fee: 0, isDrip: true },
        { id: 'reb-4', date: '2024-01-25', shares: 15, price: 92, fee: 0, isDrip: false },
      ],
    },
    solver: {
      targetAvgPrice: 60,
      buyPrice: 50,
      buyFee: 0,
    },
    sale: {
      sellShares: 25,
      sellPrice: 118,
      sellFee: 0,
    },
  },
] as const;

export const DEFAULT_PRESET: PositionPreset = PRESETS[0];

export function isZeroDecimalCurrency(currency: CurrencyCode): boolean {
  return currency === 'JPY' || currency === 'VND';
}

export function getCurrencySpec(currency: CurrencyCode): CurrencySpec {
  return CURRENCIES.find((c) => c.code === currency) ?? CURRENCIES[0];
}

function compareLotDates(a: { date: string; idx: number }, b: { date: string; idx: number }): number {
  const da = a.date.trim();
  const db = b.date.trim();
  if (da && db && da !== db) {
    return da < db ? -1 : 1;
  }
  if (da && !db) return -1;
  if (!da && db) return 1;
  return a.idx - b.idx;
}

export function sortLotsChronologically<T extends { date: string }>(lots: readonly T[]): Array<{ lot: T; originalIndex: number }> {
  return lots
    .map((lot, originalIndex) => ({ lot, originalIndex }))
    .sort((a, b) => compareLotDates({ date: a.lot.date, idx: a.originalIndex }, { date: b.lot.date, idx: b.originalIndex }));
}

export function calculatePosition(input: PositionInput): CalcResult<PositionSummary> {
  if (!Number.isFinite(input.currentPrice) || input.currentPrice < LIMITS.minPrice || input.currentPrice > LIMITS.maxPrice) {
    return { ok: false, error: 'err_invalidCurrentPrice' };
  }
  if (input.lots.length < LIMITS.minLots) {
    return { ok: false, error: 'err_noLots' };
  }
  if (input.lots.length > LIMITS.maxLots) {
    return { ok: false, error: 'err_tooManyLots' };
  }

  for (let i = 0; i < input.lots.length; i += 1) {
    const lot = input.lots[i];
    if (!Number.isFinite(lot.shares) || lot.shares < LIMITS.minShares || lot.shares > LIMITS.maxShares) {
      return { ok: false, error: 'err_invalidLotShares', lotIndex: i };
    }
    if (!Number.isFinite(lot.price) || lot.price < LIMITS.minPrice || lot.price > LIMITS.maxPrice) {
      return { ok: false, error: 'err_invalidLotPrice', lotIndex: i };
    }
    if (!Number.isFinite(lot.fee) || lot.fee < LIMITS.minFee || lot.fee > LIMITS.maxFee) {
      return { ok: false, error: 'err_invalidLotFee', lotIndex: i };
    }
  }

  const ordered = sortLotsChronologically(input.lots);
  let runningShares = 0;
  let runningInvested = 0;
  let regularShares = 0;
  let dripShares = 0;
  let cashInvested = 0;
  let dripCostBasis = 0;
  let totalFees = 0;

  const analyzedLots: AnalyzedLot[] = ordered.map(({ lot, originalIndex }, orderIndex) => {
    const grossCost = lot.shares * lot.price;
    const totalCost = grossCost + lot.fee;
    const includedInBasis = !lot.isDrip || input.includeDripInBasis;
    const basisContribution = includedInBasis ? totalCost : 0;

    if (lot.isDrip) {
      dripShares += lot.shares;
      dripCostBasis += totalCost;
    } else {
      regularShares += lot.shares;
      cashInvested += totalCost;
    }

    if (includedInBasis) {
      totalFees += lot.fee;
    }

    runningShares += lot.shares;
    runningInvested += basisContribution;
    const runningAvgCost = runningShares > 0 ? runningInvested / runningShares : 0;
    const lotMarketValue = lot.shares * input.currentPrice;
    const lotUnrealizedPL = lotMarketValue - basisContribution;
    const lotUnrealizedPLPct = basisContribution > 0 ? lotUnrealizedPL / basisContribution : 0;

    return {
      id: lot.id,
      orderIndex: originalIndex >= 0 ? orderIndex : 0,
      date: lot.date.trim(),
      shares: lot.shares,
      price: lot.price,
      fee: lot.fee,
      isDrip: lot.isDrip,
      grossCost,
      totalCost,
      effectiveUnitCost: totalCost / lot.shares,
      includedInBasis,
      basisContribution,
      runningShares,
      runningInvested,
      runningAvgCost,
      unrealizedPL: lotUnrealizedPL,
      unrealizedPLPct: lotUnrealizedPLPct,
    };
  });

  const totalShares = runningShares;
  const totalInvested = runningInvested;
  const avgCostBasis = totalShares > 0 ? totalInvested / totalShares : 0;
  const fullTaxBasis = cashInvested + dripCostBasis;
  const taxAvgCostBasis = totalShares > 0 ? fullTaxBasis / totalShares : 0;
  const cashAvgCostBasis = totalShares > 0 ? cashInvested / totalShares : 0;
  const currentMarketValue = totalShares * input.currentPrice;
  const unrealizedPL = currentMarketValue - totalInvested;
  const unrealizedPLPct = totalInvested > 0 ? unrealizedPL / totalInvested : 0;
  const breakEvenPrice = avgCostBasis;
  const drawdownFromAvgPct = avgCostBasis > 0 ? (input.currentPrice - avgCostBasis) / avgCostBasis : 0;
  const moveToBreakEvenPct =
    input.currentPrice > 0 ? (breakEvenPrice - input.currentPrice) / input.currentPrice : 0;

  return {
    ok: true,
    data: {
      ticker: input.ticker.trim().toUpperCase(),
      currency: input.currency,
      currentPrice: input.currentPrice,
      includeDripInBasis: input.includeDripInBasis,
      totalShares,
      regularShares,
      dripShares,
      cashInvested,
      dripCostBasis,
      totalFees,
      totalInvested,
      avgCostBasis,
      taxAvgCostBasis,
      cashAvgCostBasis,
      currentMarketValue,
      unrealizedPL,
      unrealizedPLPct,
      breakEvenPrice,
      drawdownFromAvgPct,
      moveToBreakEvenPct,
      lots: analyzedLots,
    },
  };
}

export function solveTargetAverage(
  summary: PositionSummary,
  input: SolverInput,
): CalcResult<SolverResult> {
  if (!Number.isFinite(input.targetAvgPrice) || input.targetAvgPrice < LIMITS.minPrice || input.targetAvgPrice > LIMITS.maxPrice) {
    return { ok: false, error: 'err_invalidTargetPrice' };
  }
  if (!Number.isFinite(input.buyPrice) || input.buyPrice < LIMITS.minPrice || input.buyPrice > LIMITS.maxPrice) {
    return { ok: false, error: 'err_invalidBuyPrice' };
  }
  if (!Number.isFinite(input.buyFee) || input.buyFee < LIMITS.minFee || input.buyFee > LIMITS.maxFee) {
    return { ok: false, error: 'err_invalidBuyFee' };
  }

  const eps = 1e-9;

  if (summary.avgCostBasis <= input.targetAvgPrice + eps) {
    return {
      ok: true,
      data: {
        status: 'already_at_or_below',
        targetAvgPrice: input.targetAvgPrice,
        buyPrice: input.buyPrice,
        buyFee: input.buyFee,
        sharesNeeded: 0,
        wholeSharesNeeded: 0,
        cashForShares: 0,
        totalCashNeeded: 0,
        newTotalShares: summary.totalShares,
        newTotalInvested: summary.totalInvested,
        newAvgCost: summary.avgCostBasis,
      },
    };
  }

  if (input.buyPrice >= summary.avgCostBasis - eps) {
    return {
      ok: true,
      data: {
        status: 'buy_above_avg',
        targetAvgPrice: input.targetAvgPrice,
        buyPrice: input.buyPrice,
        buyFee: input.buyFee,
        sharesNeeded: 0,
        wholeSharesNeeded: 0,
        cashForShares: 0,
        totalCashNeeded: 0,
        newTotalShares: summary.totalShares,
        newTotalInvested: summary.totalInvested,
        newAvgCost: summary.avgCostBasis,
      },
    };
  }

  if (input.targetAvgPrice <= input.buyPrice + eps) {
    return {
      ok: true,
      data: {
        status: 'unreachable_below_buy',
        targetAvgPrice: input.targetAvgPrice,
        buyPrice: input.buyPrice,
        buyFee: input.buyFee,
        sharesNeeded: Infinity,
        wholeSharesNeeded: Infinity,
        cashForShares: Infinity,
        totalCashNeeded: Infinity,
        newTotalShares: Infinity,
        newTotalInvested: Infinity,
        newAvgCost: input.buyPrice,
      },
    };
  }

  const numerator = summary.totalInvested + input.buyFee - input.targetAvgPrice * summary.totalShares;
  const denominator = input.targetAvgPrice - input.buyPrice;
  const sharesNeeded = numerator / denominator;
  const cashForShares = sharesNeeded * input.buyPrice;
  const totalCashNeeded = cashForShares + input.buyFee;
  const newTotalShares = summary.totalShares + sharesNeeded;
  const newTotalInvested = summary.totalInvested + totalCashNeeded;
  const newAvgCost = newTotalShares > 0 ? newTotalInvested / newTotalShares : 0;

  return {
    ok: true,
    data: {
      status: 'solved',
      targetAvgPrice: input.targetAvgPrice,
      buyPrice: input.buyPrice,
      buyFee: input.buyFee,
      sharesNeeded,
      wholeSharesNeeded: Math.ceil(sharesNeeded - eps),
      cashForShares,
      totalCashNeeded,
      newTotalShares,
      newTotalInvested,
      newAvgCost,
    },
  };
}

/**
 * Generates points along the hyperbolic average-down curve as target average
 * moves from just below current avg down toward the buy price.
 */
export function buildTargetCurve(
  summary: PositionSummary,
  buyPrice: number,
  buyFee: number,
  steps = 24,
): TargetCurvePoint[] {
  const spread = summary.avgCostBasis - buyPrice;
  if (!Number.isFinite(spread) || spread <= 1e-6 || steps < 2) {
    return [];
  }

  const points: TargetCurvePoint[] = [];
  // Stop at 10% above buyPrice within the spread so the hyperbolic curve stays readable.
  const minFraction = 0.1;
  const maxFraction = 0.96;

  for (let i = 0; i < steps; i += 1) {
    const t = i / (steps - 1);
    const frac = maxFraction - t * (maxFraction - minFraction);
    const targetAvgPrice = buyPrice + spread * frac;
    const solved = solveTargetAverage(summary, {
      targetAvgPrice,
      buyPrice,
      buyFee,
    });
    if (solved.ok && solved.data.status === 'solved' && Number.isFinite(solved.data.sharesNeeded)) {
      points.push({
        targetAvgPrice,
        sharesNeeded: solved.data.sharesNeeded,
        totalCashNeeded: solved.data.totalCashNeeded,
      });
    }
  }

  return points;
}

function consumeLotsForSale(
  orderedLots: readonly AnalyzedLot[],
  sellShares: number,
  reverse: boolean,
): { costBasisSold: number; consumedLots: ConsumedLotSlice[] } {
  const list = reverse ? [...orderedLots].reverse() : orderedLots;
  let remainingToSell = sellShares;
  let costBasisSold = 0;
  const consumedLots: ConsumedLotSlice[] = [];

  for (const lot of list) {
    if (remainingToSell <= 1e-12) break;
    const sharesSold = Math.min(lot.shares, remainingToSell);
    const unitCost = lot.shares > 0 ? lot.basisContribution / lot.shares : 0;
    const costBasis = (sharesSold / lot.shares) * lot.basisContribution;

    consumedLots.push({
      lotId: lot.id,
      date: lot.date,
      sharesSold,
      unitCost,
      costBasis,
      isDrip: lot.isDrip,
    });

    costBasisSold += costBasis;
    remainingToSell -= sharesSold;
  }

  return { costBasisSold, consumedLots };
}

export function simulateSale(
  summary: PositionSummary,
  input: SaleInput,
): CalcResult<SaleComparison> {
  if (!Number.isFinite(input.sellShares) || input.sellShares < LIMITS.minShares) {
    return { ok: false, error: 'err_invalidSellShares' };
  }
  if (input.sellShares > summary.totalShares + 1e-9) {
    return { ok: false, error: 'err_sellExceedsShares' };
  }
  if (!Number.isFinite(input.sellPrice) || input.sellPrice < LIMITS.minPrice || input.sellPrice > LIMITS.maxPrice) {
    return { ok: false, error: 'err_invalidSellPrice' };
  }
  if (!Number.isFinite(input.sellFee) || input.sellFee < LIMITS.minFee || input.sellFee > LIMITS.maxFee) {
    return { ok: false, error: 'err_invalidSellFee' };
  }

  const sellShares = Math.min(input.sellShares, summary.totalShares);
  const grossProceeds = sellShares * input.sellPrice;
  const netProceeds = grossProceeds - input.sellFee;

  const makeResult = (
    method: TaxMethod,
    costBasisSold: number,
    consumedLots: ConsumedLotSlice[],
  ): TaxMethodResult => {
    const realizedGain = netProceeds - costBasisSold;
    const realizedGainPct = costBasisSold > 0 ? realizedGain / costBasisSold : 0;
    const remainingShares = Math.max(0, summary.totalShares - sellShares);
    const remainingCostBasis = Math.max(0, summary.totalInvested - costBasisSold);
    const remainingAvgCost = remainingShares > 1e-12 ? remainingCostBasis / remainingShares : 0;

    return {
      method,
      sellShares,
      sellPrice: input.sellPrice,
      grossProceeds,
      sellFee: input.sellFee,
      netProceeds,
      costBasisSold,
      realizedGain,
      realizedGainPct,
      remainingShares,
      remainingCostBasis,
      remainingAvgCost,
      consumedLots,
    };
  };

  const fifoConsumed = consumeLotsForSale(summary.lots, sellShares, false);
  const lifoConsumed = consumeLotsForSale(summary.lots, sellShares, true);
  const avgCostSold = sellShares * summary.avgCostBasis;

  const methods: Record<TaxMethod, TaxMethodResult> = {
    fifo: makeResult('fifo', fifoConsumed.costBasisSold, fifoConsumed.consumedLots),
    lifo: makeResult('lifo', lifoConsumed.costBasisSold, lifoConsumed.consumedLots),
    avg: makeResult('avg', avgCostSold, []),
  };

  const order: TaxMethod[] = ['fifo', 'lifo', 'avg'];
  let lowestTaxMethod: TaxMethod = 'fifo';
  let minGain = methods.fifo.realizedGain;
  let maxGain = methods.fifo.realizedGain;

  for (const m of order) {
    const g = methods[m].realizedGain;
    if (g < minGain) {
      minGain = g;
      lowestTaxMethod = m;
    }
    if (g > maxGain) {
      maxGain = g;
    }
  }

  return {
    ok: true,
    data: {
      sellShares,
      sellPrice: input.sellPrice,
      sellFee: input.sellFee,
      grossProceeds,
      netProceeds,
      methods,
      lowestTaxMethod,
      gainSpread: maxGain - minGain,
    },
  };
}

function escapeCsvCell(raw: string | number): string {
  let str = String(raw);
  if (
    typeof raw === 'string' &&
    /^[=+\-@\t\r]/.test(str) &&
    !/^[+-]?\d+(?:\.\d+)?%?$/.test(str)
  ) {
    str = "'" + str;
  }
  if (/[",\r\n]/.test(str)) {
    return '"' + str.replace(/"/g, '""') + '"';
  }
  return str;
}

export type CsvHeaders = {
  date: string;
  type: string;
  typeRegular: string;
  typeDrip: string;
  shares: string;
  price: string;
  fee: string;
  totalCost: string;
  runningAvg: string;
  unrealizedPL: string;
  summarySection: string;
  ticker: string;
  currency: string;
  totalShares: string;
  totalInvested: string;
  avgCostBasis: string;
  currentPrice: string;
  marketValue: string;
  breakEvenMove: string;
  taxSection: string;
  method: string;
  costBasisSold: string;
  netProceeds: string;
  realizedGain: string;
  remainingAvg: string;
  fifo: string;
  lifo: string;
  avg: string;
};

export function buildPositionCsv(
  summary: PositionSummary,
  sale: SaleComparison | null,
  headers: CsvHeaders,
): string {
  const lines: string[] = [];

  lines.push(
    [
      headers.date,
      headers.type,
      headers.shares,
      headers.price,
      headers.fee,
      headers.totalCost,
      headers.runningAvg,
      headers.unrealizedPL,
    ]
      .map(escapeCsvCell)
      .join(','),
  );

  for (const lot of summary.lots) {
    lines.push(
      [
        lot.date || '-',
        lot.isDrip ? headers.typeDrip : headers.typeRegular,
        Number(lot.shares.toFixed(6)),
        Number(lot.price.toFixed(4)),
        Number(lot.fee.toFixed(2)),
        Number(lot.totalCost.toFixed(2)),
        Number(lot.runningAvgCost.toFixed(4)),
        Number(lot.unrealizedPL.toFixed(2)),
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }

  lines.push('');
  lines.push(escapeCsvCell(headers.summarySection));
  lines.push([headers.ticker, summary.ticker || '-'].map(escapeCsvCell).join(','));
  lines.push([headers.currency, summary.currency].map(escapeCsvCell).join(','));
  lines.push([headers.totalShares, Number(summary.totalShares.toFixed(6))].map(escapeCsvCell).join(','));
  lines.push([headers.totalInvested, Number(summary.totalInvested.toFixed(2))].map(escapeCsvCell).join(','));
  lines.push([headers.avgCostBasis, Number(summary.avgCostBasis.toFixed(4))].map(escapeCsvCell).join(','));
  lines.push([headers.currentPrice, Number(summary.currentPrice.toFixed(4))].map(escapeCsvCell).join(','));
  lines.push([headers.marketValue, Number(summary.currentMarketValue.toFixed(2))].map(escapeCsvCell).join(','));
  lines.push([headers.unrealizedPL, Number(summary.unrealizedPL.toFixed(2))].map(escapeCsvCell).join(','));
  lines.push([headers.breakEvenMove, Number((summary.moveToBreakEvenPct * 100).toFixed(2)) + '%'].map(escapeCsvCell).join(','));

  if (sale) {
    lines.push('');
    lines.push(escapeCsvCell(headers.taxSection));
    lines.push(
      [headers.method, headers.netProceeds, headers.costBasisSold, headers.realizedGain, headers.remainingAvg]
        .map(escapeCsvCell)
        .join(','),
    );
    const labelMap: Record<TaxMethod, string> = {
      fifo: headers.fifo,
      lifo: headers.lifo,
      avg: headers.avg,
    };
    for (const m of ['fifo', 'lifo', 'avg'] as const) {
      const row = sale.methods[m];
      lines.push(
        [
          labelMap[m],
          Number(row.netProceeds.toFixed(2)),
          Number(row.costBasisSold.toFixed(2)),
          Number(row.realizedGain.toFixed(2)),
          Number(row.remainingAvgCost.toFixed(4)),
        ]
          .map(escapeCsvCell)
          .join(','),
      );
    }
  }

  return lines.join('\n');
}
