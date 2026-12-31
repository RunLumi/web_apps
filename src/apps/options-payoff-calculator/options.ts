import type { CsvLayout } from '../../lib/i18n/format';

export type LegSide = 'long' | 'short';
export type LegType = 'call' | 'put' | 'stock';

export type PresetId =
  | 'long-call'
  | 'long-put'
  | 'short-call'
  | 'short-put'
  | 'covered-call'
  | 'protective-put'
  | 'bull-call-spread'
  | 'bear-put-spread'
  | 'long-straddle'
  | 'long-strangle'
  | 'iron-condor';

export type OptionLeg = {
  id: string;
  side: LegSide;
  type: LegType;
  strike: number;
  premium: number;
  contracts: number;
};

export type PayoffInput = {
  legs: readonly OptionLeg[];
  currentPrice: number;
  minPrice: number;
  maxPrice: number;
  multiplier: number;
};

export type PayoffErrorCode =
  | 'noLegs'
  | 'tooManyLegs'
  | 'invalidNumber'
  | 'strikeRange'
  | 'premiumRange'
  | 'contractsRange'
  | 'multiplierRange'
  | 'currentPriceRange'
  | 'priceRangeInvalid';

export type PayoffResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: PayoffErrorCode; legIndex?: number };

export type BoundResult = {
  unlimited: boolean;
  value: number | null;
};

export type Breakeven =
  | { kind: 'point'; price: number }
  | { kind: 'range'; start: number; end: number | null };

export type ScenarioTag =
  | 'minus20'
  | 'minus10'
  | 'current'
  | 'plus10'
  | 'plus20'
  | 'strike'
  | 'breakeven';

export type ScenarioRow = {
  price: number;
  changePct: number;
  pnl: number;
  returnOnRiskPct: number | null;
  tags: ScenarioTag[];
};

export type PayoffPoint = {
  price: number;
  pnl: number;
};

export type PayoffReport = {
  legs: OptionLeg[];
  currentPrice: number;
  minPrice: number;
  maxPrice: number;
  multiplier: number;
  hasStockLegs: boolean;
  netOptionCashFlow: number;
  netEntryCashFlow: number;
  currentPnl: number;
  maxProfit: BoundResult;
  maxLoss: BoundResult;
  riskRewardRatio: number | null;
  upperSlope: number;
  lowerSlope: number;
  criticalPrices: number[];
  breakevens: Breakeven[];
  breakevenPoints: number[];
  scenarioRows: ScenarioRow[];
  evalPayoff: (price: number) => number;
};

export type ChartLayout = {
  width: number;
  height: number;
  padLeft: number;
  padRight: number;
  padTop: number;
  padBottom: number;
};

export type ChartTick = {
  value: number;
  pos: number;
};

export type ChartGeometry = {
  width: number;
  height: number;
  padLeft: number;
  padRight: number;
  padTop: number;
  padBottom: number;
  plotW: number;
  plotH: number;
  minPrice: number;
  maxPrice: number;
  yMin: number;
  yMax: number;
  zeroY: number;
  currentPriceX: number | null;
  curvePoints: string;
  profitAreaPaths: string[];
  lossAreaPaths: string[];
  breakevenMarkers: { price: number; x: number }[];
  breakevenBands: { x: number; width: number; start: number; end: number | null }[];
  xTicks: ChartTick[];
  yTicks: ChartTick[];
  vertices: PayoffPoint[];
};

export type PresetConfig = {
  id: PresetId;
  currentPrice: number;
  minPrice: number;
  maxPrice: number;
  multiplier: number;
  legs: OptionLeg[];
};

export type CsvLabels = {
  price: string;
  changePct: string;
  pnl: string;
  returnOnRiskPct: string;
  markers: string;
};

export type SummaryLabels = {
  title: string;
  strategyLabel: string;
  strategyName: string;
  underlyingLabel: string;
  multiplierLabel: string;
  legsHeading: string;
  sideLong: string;
  sideShort: string;
  typeCall: string;
  typePut: string;
  typeStock: string;
  strikeLabel: string;
  entryLabel: string;
  premiumLabel: string;
  netOptionLabel: string;
  netEntryLabel: string;
  netDebitTag: string;
  netCreditTag: string;
  evenTag: string;
  maxProfitLabel: string;
  maxLossLabel: string;
  unlimitedLabel: string;
  riskRewardLabel: string;
  breakevenLabel: string;
  breakevenNone: string;
  breakevenAndAbove: string;
  currentPnlLabel: string;
  disclaimer: string;
};

export const LIMITS = {
  minLegs: 1,
  maxLegs: 6,
  minStrike: 0.01,
  maxStrike: 1_000_000,
  minPremium: 0,
  maxPremium: 1_000_000,
  minContracts: 1,
  maxContracts: 1_000,
  minCurrentPrice: 0.01,
  minPriceBound: 0,
  maxPriceBound: 10_000_000,
  minMultiplier: 1,
  maxMultiplier: 10_000,
} as const;

export const PRESET_IDS: readonly PresetId[] = [
  'long-call',
  'long-put',
  'short-call',
  'short-put',
  'covered-call',
  'protective-put',
  'bull-call-spread',
  'bear-put-spread',
  'long-straddle',
  'long-strangle',
  'iron-condor',
] as const;

export const DEFAULT_PRESET_ID: PresetId = 'bull-call-spread';

export const DEFAULT_CHART_LAYOUT: ChartLayout = {
  width: 700,
  height: 310,
  padLeft: 74,
  padRight: 20,
  padTop: 22,
  padBottom: 44,
};

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  const rounded = Math.round((value + Number.EPSILON) * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function getPreset(id: PresetId): PresetConfig {
  switch (id) {
    case 'long-call':
      return {
        id,
        currentPrice: 100,
        minPrice: 70,
        maxPrice: 130,
        multiplier: 100,
        legs: [{ id: 'leg-1', side: 'long', type: 'call', strike: 100, premium: 5, contracts: 1 }],
      };
    case 'long-put':
      return {
        id,
        currentPrice: 100,
        minPrice: 70,
        maxPrice: 130,
        multiplier: 100,
        legs: [{ id: 'leg-1', side: 'long', type: 'put', strike: 100, premium: 5, contracts: 1 }],
      };
    case 'short-call':
      return {
        id,
        currentPrice: 100,
        minPrice: 70,
        maxPrice: 130,
        multiplier: 100,
        legs: [{ id: 'leg-1', side: 'short', type: 'call', strike: 100, premium: 5, contracts: 1 }],
      };
    case 'short-put':
      return {
        id,
        currentPrice: 100,
        minPrice: 70,
        maxPrice: 130,
        multiplier: 100,
        legs: [{ id: 'leg-1', side: 'short', type: 'put', strike: 100, premium: 5, contracts: 1 }],
      };
    case 'covered-call':
      return {
        id,
        currentPrice: 100,
        minPrice: 70,
        maxPrice: 130,
        multiplier: 100,
        legs: [
          { id: 'leg-1', side: 'long', type: 'stock', strike: 100, premium: 0, contracts: 1 },
          { id: 'leg-2', side: 'short', type: 'call', strike: 110, premium: 3, contracts: 1 },
        ],
      };
    case 'protective-put':
      return {
        id,
        currentPrice: 100,
        minPrice: 70,
        maxPrice: 130,
        multiplier: 100,
        legs: [
          { id: 'leg-1', side: 'long', type: 'stock', strike: 100, premium: 0, contracts: 1 },
          { id: 'leg-2', side: 'long', type: 'put', strike: 95, premium: 2.5, contracts: 1 },
        ],
      };
    case 'bull-call-spread':
      return {
        id,
        currentPrice: 100,
        minPrice: 75,
        maxPrice: 125,
        multiplier: 100,
        legs: [
          { id: 'leg-1', side: 'long', type: 'call', strike: 100, premium: 6.5, contracts: 1 },
          { id: 'leg-2', side: 'short', type: 'call', strike: 110, premium: 2.5, contracts: 1 },
        ],
      };
    case 'bear-put-spread':
      return {
        id,
        currentPrice: 100,
        minPrice: 75,
        maxPrice: 125,
        multiplier: 100,
        legs: [
          { id: 'leg-1', side: 'long', type: 'put', strike: 100, premium: 6, contracts: 1 },
          { id: 'leg-2', side: 'short', type: 'put', strike: 90, premium: 2.5, contracts: 1 },
        ],
      };
    case 'long-straddle':
      return {
        id,
        currentPrice: 100,
        minPrice: 70,
        maxPrice: 130,
        multiplier: 100,
        legs: [
          { id: 'leg-1', side: 'long', type: 'call', strike: 100, premium: 5, contracts: 1 },
          { id: 'leg-2', side: 'long', type: 'put', strike: 100, premium: 4.5, contracts: 1 },
        ],
      };
    case 'long-strangle':
      return {
        id,
        currentPrice: 100,
        minPrice: 70,
        maxPrice: 130,
        multiplier: 100,
        legs: [
          { id: 'leg-1', side: 'long', type: 'put', strike: 95, premium: 2.5, contracts: 1 },
          { id: 'leg-2', side: 'long', type: 'call', strike: 105, premium: 2.5, contracts: 1 },
        ],
      };
    case 'iron-condor':
      return {
        id,
        currentPrice: 100,
        minPrice: 75,
        maxPrice: 125,
        multiplier: 100,
        legs: [
          { id: 'leg-1', side: 'long', type: 'put', strike: 85, premium: 0.8, contracts: 1 },
          { id: 'leg-2', side: 'short', type: 'put', strike: 90, premium: 2, contracts: 1 },
          { id: 'leg-3', side: 'short', type: 'call', strike: 110, premium: 2, contracts: 1 },
          { id: 'leg-4', side: 'long', type: 'call', strike: 115, premium: 0.8, contracts: 1 },
        ],
      };
  }
}

export function legPayoffAtPrice(leg: OptionLeg, price: number, multiplier: number): number {
  const s = Math.max(0, price);
  const sign = leg.side === 'long' ? 1 : -1;
  const qty = leg.contracts * multiplier;

  if (leg.type === 'call') {
    const intrinsic = Math.max(s - leg.strike, 0);
    return qty * sign * (intrinsic - leg.premium);
  }
  if (leg.type === 'put') {
    const intrinsic = Math.max(leg.strike - s, 0);
    return qty * sign * (intrinsic - leg.premium);
  }
  return qty * sign * (s - leg.strike);
}

export function totalPayoffAtPrice(
  legs: readonly OptionLeg[],
  price: number,
  multiplier: number,
): number {
  let sum = 0;
  for (const leg of legs) {
    sum += legPayoffAtPrice(leg, price, multiplier);
  }
  return sum;
}

function getSlopeAtRegion(
  legs: readonly OptionLeg[],
  multiplier: number,
  aboveAllStrikes: boolean,
  belowAllStrikes: boolean,
): number {
  let slope = 0;
  for (const leg of legs) {
    const sign = leg.side === 'long' ? 1 : -1;
    const qty = leg.contracts * multiplier;
    if (leg.type === 'stock') {
      slope += sign * qty;
    } else if (leg.type === 'call' && aboveAllStrikes) {
      slope += sign * qty;
    } else if (leg.type === 'put' && belowAllStrikes) {
      slope -= sign * qty;
    }
  }
  return slope;
}

function uniqueSortedNumbers(values: readonly number[], tolerance = 1e-7): number[] {
  const sorted = [...values].filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  const result: number[] = [];
  for (const v of sorted) {
    if (result.length === 0 || Math.abs(v - result[result.length - 1]) > tolerance) {
      result.push(v);
    }
  }
  return result;
}

function mergeBreakevens(raw: readonly Breakeven[], tol = 1e-6): Breakeven[] {
  const ranges: { start: number; end: number | null }[] = [];
  const points: number[] = [];

  for (const be of raw) {
    if (be.kind === 'range') {
      ranges.push({ start: be.start, end: be.end });
    } else {
      points.push(be.price);
    }
  }

  // Sort and merge overlapping/touching ranges
  ranges.sort((a, b) => a.start - b.start);
  const mergedRanges: { start: number; end: number | null }[] = [];
  for (const r of ranges) {
    if (mergedRanges.length === 0) {
      mergedRanges.push({ ...r });
      continue;
    }
    const prev = mergedRanges[mergedRanges.length - 1];
    if (prev.end === null) continue;
    if (r.start <= prev.end + tol) {
      prev.end = r.end === null ? null : Math.max(prev.end, r.end);
    } else {
      mergedRanges.push({ ...r });
    }
  }

  // Filter out points covered by a range, then deduplicate remaining points
  const filteredPoints = uniqueSortedNumbers(
    points.filter((p) => {
      for (const r of mergedRanges) {
        if (p >= r.start - tol && (r.end === null || p <= r.end + tol)) {
          return false;
        }
      }
      return true;
    }),
    tol,
  );

  const combined: Breakeven[] = [
    ...mergedRanges.map((r) => ({
      kind: 'range' as const,
      start: roundTo(r.start, 4),
      end: r.end === null ? null : roundTo(r.end, 4),
    })),
    ...filteredPoints.map((p) => ({
      kind: 'point' as const,
      price: roundTo(p, 4),
    })),
  ];

  combined.sort((a, b) => {
    const posA = a.kind === 'point' ? a.price : a.start;
    const posB = b.kind === 'point' ? b.price : b.start;
    return posA - posB;
  });

  return combined;
}

function solveBreakevens(
  criticalPrices: readonly number[],
  evalFn: (p: number) => number,
  upperSlope: number,
  yScale: number,
  slopeScale: number,
): Breakeven[] {
  const yTol = Math.max(1e-7, yScale * 1e-10);
  const sTol = Math.max(1e-7, slopeScale * 1e-10);
  const raw: Breakeven[] = [];

  for (let i = 0; i < criticalPrices.length - 1; i++) {
    const x0 = criticalPrices[i];
    const x1 = criticalPrices[i + 1];
    const y0 = evalFn(x0);
    const y1 = evalFn(x1);

    const z0 = Math.abs(y0) <= yTol;
    const z1 = Math.abs(y1) <= yTol;

    if (z0 && z1) {
      raw.push({ kind: 'range', start: x0, end: x1 });
    } else if (z0) {
      raw.push({ kind: 'point', price: x0 });
    } else if (z1) {
      raw.push({ kind: 'point', price: x1 });
    } else if ((y0 < 0 && y1 > 0) || (y0 > 0 && y1 < 0)) {
      const root = x0 + (-y0 / (y1 - y0)) * (x1 - x0);
      raw.push({ kind: 'point', price: root });
    }
  }

  // Handle unbounded upper ray [lastX, +infinity)
  const lastX = criticalPrices[criticalPrices.length - 1];
  const lastY = evalFn(lastX);
  const lastZero = Math.abs(lastY) <= yTol;
  const flatUpper = Math.abs(upperSlope) <= sTol;

  if (lastZero && flatUpper) {
    raw.push({ kind: 'range', start: lastX, end: null });
  } else if (lastZero) {
    raw.push({ kind: 'point', price: lastX });
  } else if (!flatUpper) {
    const root = lastX - lastY / upperSlope;
    if (root > lastX + 1e-7 && Number.isFinite(root)) {
      raw.push({ kind: 'point', price: root });
    }
  }

  return mergeBreakevens(raw, 1e-5);
}

export function calculatePayoff(input: PayoffInput): PayoffResult<PayoffReport> {
  if (!Array.isArray(input.legs) || input.legs.length < LIMITS.minLegs) {
    return { ok: false, error: 'noLegs' };
  }
  if (input.legs.length > LIMITS.maxLegs) {
    return { ok: false, error: 'tooManyLegs' };
  }

  if (
    !Number.isFinite(input.multiplier) ||
    !Number.isFinite(input.currentPrice) ||
    !Number.isFinite(input.minPrice) ||
    !Number.isFinite(input.maxPrice)
  ) {
    return { ok: false, error: 'invalidNumber' };
  }

  if (input.multiplier < LIMITS.minMultiplier || input.multiplier > LIMITS.maxMultiplier) {
    return { ok: false, error: 'multiplierRange' };
  }

  if (input.currentPrice < LIMITS.minCurrentPrice || input.currentPrice > LIMITS.maxStrike) {
    return { ok: false, error: 'currentPriceRange' };
  }

  if (
    input.minPrice < LIMITS.minPriceBound ||
    input.maxPrice > LIMITS.maxPriceBound ||
    input.maxPrice <= input.minPrice
  ) {
    return { ok: false, error: 'priceRangeInvalid' };
  }

  const normalizedLegs: OptionLeg[] = [];
  for (let i = 0; i < input.legs.length; i++) {
    const leg = input.legs[i];
    if (
      !Number.isFinite(leg.strike) ||
      !Number.isFinite(leg.premium) ||
      !Number.isFinite(leg.contracts)
    ) {
      return { ok: false, error: 'invalidNumber', legIndex: i };
    }
    if (leg.strike < LIMITS.minStrike || leg.strike > LIMITS.maxStrike) {
      return { ok: false, error: 'strikeRange', legIndex: i };
    }
    if (leg.type !== 'stock' && (leg.premium < LIMITS.minPremium || leg.premium > LIMITS.maxPremium)) {
      return { ok: false, error: 'premiumRange', legIndex: i };
    }
    if (
      !Number.isInteger(leg.contracts) ||
      leg.contracts < LIMITS.minContracts ||
      leg.contracts > LIMITS.maxContracts
    ) {
      return { ok: false, error: 'contractsRange', legIndex: i };
    }

    normalizedLegs.push({
      id: leg.id,
      side: leg.side,
      type: leg.type,
      strike: leg.strike,
      premium: leg.type === 'stock' ? 0 : leg.premium,
      contracts: leg.contracts,
    });
  }

  const multiplier = input.multiplier;
  const hasStockLegs = normalizedLegs.some((leg) => leg.type === 'stock');

  let netOptionCashFlow = 0;
  let netEntryCashFlow = 0;
  let yScale = 1;
  let slopeScale = 1;

  for (const leg of normalizedLegs) {
    const sign = leg.side === 'long' ? 1 : -1;
    const qty = leg.contracts * multiplier;
    slopeScale = Math.max(slopeScale, qty);
    if (leg.type === 'stock') {
      const cash = -sign * qty * leg.strike;
      netEntryCashFlow += cash;
      yScale = Math.max(yScale, Math.abs(cash));
    } else {
      const cash = -sign * qty * leg.premium;
      netOptionCashFlow += cash;
      netEntryCashFlow += cash;
      yScale = Math.max(yScale, Math.abs(cash), qty * leg.strike);
    }
  }

  const strikes = normalizedLegs
    .filter((leg) => leg.type !== 'stock')
    .map((leg) => leg.strike);
  const criticalPrices = uniqueSortedNumbers([0, ...strikes]);

  const evalPayoff = (price: number): number => totalPayoffAtPrice(normalizedLegs, price, multiplier);

  const upperSlope = getSlopeAtRegion(normalizedLegs, multiplier, true, false);
  const lowerSlope = getSlopeAtRegion(normalizedLegs, multiplier, false, true);
  const slopeTol = Math.max(1e-7, slopeScale * 1e-10);

  let finiteMin = Infinity;
  let finiteMax = -Infinity;
  for (const p of criticalPrices) {
    const y = evalPayoff(p);
    if (y < finiteMin) finiteMin = y;
    if (y > finiteMax) finiteMax = y;
    if (Math.abs(y) > yScale) yScale = Math.abs(y);
  }

  const maxProfit: BoundResult =
    upperSlope > slopeTol
      ? { unlimited: true, value: null }
      : { unlimited: false, value: roundTo(finiteMax, 2) };

  const maxLoss: BoundResult =
    upperSlope < -slopeTol
      ? { unlimited: true, value: null }
      : { unlimited: false, value: roundTo(finiteMin, 2) };

  const riskRewardRatio =
    !maxProfit.unlimited &&
    !maxLoss.unlimited &&
    maxProfit.value !== null &&
    maxLoss.value !== null &&
    maxProfit.value > 0 &&
    maxLoss.value < 0
      ? roundTo(maxProfit.value / Math.abs(maxLoss.value), 2)
      : null;

  const breakevens = solveBreakevens(criticalPrices, evalPayoff, upperSlope, yScale, slopeScale);
  const breakevenPoints = breakevens
    .filter((b): b is { kind: 'point'; price: number } => b.kind === 'point')
    .map((b) => b.price);

  const currentPnl = roundTo(evalPayoff(input.currentPrice), 2);

  // Build deduplicated scenario table rows
  const candidatePrices: { price: number; tag: ScenarioTag }[] = [
    { price: roundTo(input.currentPrice * 0.8, 2), tag: 'minus20' },
    { price: roundTo(input.currentPrice * 0.9, 2), tag: 'minus10' },
    { price: roundTo(input.currentPrice, 2), tag: 'current' },
    { price: roundTo(input.currentPrice * 1.1, 2), tag: 'plus10' },
    { price: roundTo(input.currentPrice * 1.2, 2), tag: 'plus20' },
  ];

  for (const s of uniqueSortedNumbers(strikes)) {
    candidatePrices.push({ price: roundTo(s, 4), tag: 'strike' });
  }
  for (const be of breakevenPoints) {
    candidatePrices.push({ price: roundTo(be, 4), tag: 'breakeven' });
  }

  candidatePrices.sort((a, b) => a.price - b.price);

  const maxRiskAbs =
    !maxLoss.unlimited && maxLoss.value !== null && maxLoss.value < 0
      ? Math.abs(maxLoss.value)
      : null;

  const scenarioRows: ScenarioRow[] = [];
  for (const item of candidatePrices) {
    if (item.price < 0) continue;
    const prev = scenarioRows[scenarioRows.length - 1];
    if (prev && Math.abs(prev.price - item.price) <= 1e-4) {
      if (!prev.tags.includes(item.tag)) {
        prev.tags.push(item.tag);
      }
      continue;
    }
    const pnl = roundTo(evalPayoff(item.price), 2);
    const changePct = roundTo(((item.price - input.currentPrice) / input.currentPrice) * 100, 2);
    const returnOnRiskPct =
      maxRiskAbs !== null && maxRiskAbs > 0 ? roundTo((pnl / maxRiskAbs) * 100, 2) : null;
    scenarioRows.push({
      price: item.price,
      changePct,
      pnl,
      returnOnRiskPct,
      tags: [item.tag],
    });
  }

  return {
    ok: true,
    data: {
      legs: normalizedLegs,
      currentPrice: input.currentPrice,
      minPrice: input.minPrice,
      maxPrice: input.maxPrice,
      multiplier,
      hasStockLegs,
      netOptionCashFlow: roundTo(netOptionCashFlow, 2),
      netEntryCashFlow: roundTo(netEntryCashFlow, 2),
      currentPnl,
      maxProfit,
      maxLoss,
      riskRewardRatio,
      upperSlope: roundTo(upperSlope, 4),
      lowerSlope: roundTo(lowerSlope, 4),
      criticalPrices,
      breakevens,
      breakevenPoints,
      scenarioRows,
      evalPayoff,
    },
  };
}

function niceStep(range: number, targetTicks: number): number {
  if (range <= 0 || !Number.isFinite(range)) return 1;
  const rough = range / Math.max(1, targetTicks);
  const mag = 10 ** Math.floor(Math.log10(rough));
  const norm = rough / mag;
  if (norm <= 1) return mag;
  if (norm <= 2) return 2 * mag;
  if (norm <= 2.5) return 2.5 * mag;
  if (norm <= 5) return 5 * mag;
  return 10 * mag;
}

function buildTicks(min: number, max: number, targetCount: number): number[] {
  const span = max - min;
  if (span <= 0 || !Number.isFinite(span)) return [min];
  const step = niceStep(span, targetCount);
  const start = Math.ceil(min / step - 1e-9) * step;
  const ticks: number[] = [];
  for (let v = start; v <= max + step * 1e-6; v += step) {
    const clean = Math.abs(v) < step * 1e-9 ? 0 : roundTo(v, 4);
    ticks.push(clean);
    if (ticks.length > 20) break;
  }
  return ticks.length > 0 ? ticks : [roundTo(min, 4), roundTo(max, 4)];
}

export function buildChartGeometry(
  report: PayoffReport,
  layout: ChartLayout = DEFAULT_CHART_LAYOUT,
): ChartGeometry {
  const { width, height, padLeft, padRight, padTop, padBottom } = layout;
  const plotW = Math.max(10, width - padLeft - padRight);
  const plotH = Math.max(10, height - padTop - padBottom);
  const { minPrice, maxPrice, evalPayoff, criticalPrices, breakevenPoints, breakevens } = report;

  // Collect exact piecewise-linear vertices inside [minPrice, maxPrice]
  const rawXs: number[] = [minPrice, maxPrice];
  for (const cp of criticalPrices) {
    if (cp > minPrice && cp < maxPrice) rawXs.push(cp);
  }
  for (const be of breakevenPoints) {
    if (be > minPrice && be < maxPrice) rawXs.push(be);
  }
  if (report.currentPrice > minPrice && report.currentPrice < maxPrice) {
    rawXs.push(report.currentPrice);
  }

  const xs = uniqueSortedNumbers(rawXs, 1e-6);
  const vertices: PayoffPoint[] = xs.map((price) => ({
    price,
    pnl: evalPayoff(price),
  }));

  let dataMin = 0;
  let dataMax = 0;
  for (const v of vertices) {
    if (v.pnl < dataMin) dataMin = v.pnl;
    if (v.pnl > dataMax) dataMax = v.pnl;
  }

  let span = dataMax - dataMin;
  if (span < 1e-6) {
    const pad = Math.max(100, Math.abs(dataMax) * 0.2);
    dataMin -= pad;
    dataMax += pad;
    span = dataMax - dataMin;
  }

  const yPad = span * 0.14;
  const yMin = dataMin - yPad;
  const yMax = dataMax + yPad;
  const ySpan = Math.max(1e-6, yMax - yMin);
  const xSpan = Math.max(1e-6, maxPrice - minPrice);

  const mapX = (p: number): number => padLeft + ((p - minPrice) / xSpan) * plotW;
  const mapY = (y: number): number => padTop + plotH - ((y - yMin) / ySpan) * plotH;

  const zeroY = mapY(0);
  const curvePoints = vertices
    .map((v) => `${mapX(v.price).toFixed(2)},${mapY(v.pnl).toFixed(2)}`)
    .join(' ');

  // Build exact profit (>0) and loss (<0) closed area paths anchored to zeroY
  const profitAreaPaths: string[] = [];
  const lossAreaPaths: string[] = [];
  const eps = Math.max(1e-6, ySpan * 1e-7);

  for (let i = 0; i < vertices.length - 1; i++) {
    const a = vertices[i];
    const b = vertices[i + 1];
    const maxSeg = Math.max(a.pnl, b.pnl);
    const minSeg = Math.min(a.pnl, b.pnl);
    const x0 = mapX(a.price).toFixed(2);
    const x1 = mapX(b.price).toFixed(2);
    const y0 = mapY(a.pnl).toFixed(2);
    const y1 = mapY(b.pnl).toFixed(2);
    const zy = zeroY.toFixed(2);

    if (maxSeg > eps && minSeg < -eps) {
      // A breakeven rounded to 4 decimals can miss zero, so split a crossing segment at zero.
      const zeroPrice = a.price + (a.pnl / (a.pnl - b.pnl)) * (b.price - a.price);
      const xz = mapX(zeroPrice).toFixed(2);
      (a.pnl > 0 ? profitAreaPaths : lossAreaPaths).push(`M${x0},${zy} L${x0},${y0} L${xz},${zy} Z`);
      (b.pnl > 0 ? profitAreaPaths : lossAreaPaths).push(`M${xz},${zy} L${x1},${y1} L${x1},${zy} Z`);
    } else if (maxSeg > eps && minSeg >= -eps) {
      profitAreaPaths.push(`M${x0},${zy} L${x0},${y0} L${x1},${y1} L${x1},${zy} Z`);
    } else if (minSeg < -eps && maxSeg <= eps) {
      lossAreaPaths.push(`M${x0},${zy} L${x0},${y0} L${x1},${y1} L${x1},${zy} Z`);
    }
  }

  const breakevenMarkers = breakevenPoints
    .filter((p) => p >= minPrice && p <= maxPrice)
    .map((price) => ({ price, x: mapX(price) }));

  const breakevenBands = breakevens
    .filter((b): b is { kind: 'range'; start: number; end: number | null } => b.kind === 'range')
    .map((b) => {
      const clampedStart = Math.max(minPrice, b.start);
      const clampedEnd = b.end === null ? maxPrice : Math.min(maxPrice, b.end);
      if (clampedEnd <= clampedStart) return null;
      return {
        x: mapX(clampedStart),
        width: mapX(clampedEnd) - mapX(clampedStart),
        start: b.start,
        end: b.end,
      };
    })
    .filter((item): item is { x: number; width: number; start: number; end: number | null } => item !== null);

  const currentPriceX =
    report.currentPrice >= minPrice && report.currentPrice <= maxPrice
      ? mapX(report.currentPrice)
      : null;

  const xTicks = buildTicks(minPrice, maxPrice, 6).map((value) => ({ value, pos: mapX(value) }));
  const yTickRaw = buildTicks(yMin, yMax, 5);
  const yTicks = yTickRaw.map((value) => ({ value, pos: mapY(value) }));

  return {
    width,
    height,
    padLeft,
    padRight,
    padTop,
    padBottom,
    plotW,
    plotH,
    minPrice,
    maxPrice,
    yMin,
    yMax,
    zeroY,
    currentPriceX,
    curvePoints,
    profitAreaPaths,
    lossAreaPaths,
    breakevenMarkers,
    breakevenBands,
    xTicks,
    yTicks,
    vertices,
  };
}

// Spreadsheet formula guard for text only: a plain number such as -250.00 or -250,00 stays numeric.
function csvCell(value: string, delimiter: CsvLayout['delimiter']): string {
  const isNumber = /^-?\d+(?:[.,]\d+)?$/.test(value);
  const safe = !isNumber && /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  if (safe.includes(delimiter) || /["\r\n]/.test(safe)) {
    return `"${safe.replaceAll('"', '""')}"`;
  }
  return safe;
}

export function buildScenarioCsv(
  rows: readonly ScenarioRow[],
  labels: CsvLabels,
  formatTags: (tags: readonly ScenarioTag[]) => string,
  layout: CsvLayout = { delimiter: ',', decimal: '.' },
): string {
  const line = (cells: string[]) =>
    cells.map((value) => csvCell(value, layout.delimiter)).join(layout.delimiter);
  const num = (value: number) => value.toFixed(2).replace('.', layout.decimal);

  const header = line([
    labels.price,
    labels.changePct,
    labels.pnl,
    labels.returnOnRiskPct,
    labels.markers,
  ]);

  const body = rows.map((row) =>
    line([
      num(row.price),
      num(row.changePct),
      num(row.pnl),
      row.returnOnRiskPct === null ? '' : num(row.returnOnRiskPct),
      formatTags(row.tags),
    ]),
  );

  return [header, ...body].join('\n');
}

export function buildPayoffSummaryText(
  report: PayoffReport,
  labels: SummaryLabels,
  formatMoney: (value: number) => string,
  formatPrice: (value: number) => string,
  formatCount: (value: number) => string = String,
): string {
  const entryTag = (cashFlow: number): string => {
    if (cashFlow > 0) return `${formatMoney(cashFlow)} (${labels.netCreditTag})`;
    if (cashFlow < 0) return `${formatMoney(Math.abs(cashFlow))} (${labels.netDebitTag})`;
    return `${formatMoney(0)} (${labels.evenTag})`;
  };

  const legLines = report.legs.map((leg) => {
    const side = leg.side === 'long' ? labels.sideLong : labels.sideShort;
    const type =
      leg.type === 'call' ? labels.typeCall : leg.type === 'put' ? labels.typePut : labels.typeStock;
    if (leg.type === 'stock') {
      return `- ${side} ${leg.contracts}x ${type} @ ${formatPrice(leg.strike)}`;
    }
    return `- ${side} ${leg.contracts}x ${type} ${labels.strikeLabel} ${formatPrice(leg.strike)}, ${labels.premiumLabel} ${formatPrice(leg.premium)}`;
  });

  const beText =
    report.breakevens.length === 0
      ? labels.breakevenNone
      : report.breakevens
          .map((be) => {
            if (be.kind === 'point') return formatPrice(be.price);
            if (be.end === null) return `${formatPrice(be.start)} ${labels.breakevenAndAbove}`;
            return `${formatPrice(be.start)} – ${formatPrice(be.end)}`;
          })
          .join(', ');

  const maxProfitText = report.maxProfit.unlimited
    ? labels.unlimitedLabel
    : formatMoney(report.maxProfit.value ?? 0);

  const maxLossText = report.maxLoss.unlimited
    ? labels.unlimitedLabel
    : formatMoney(report.maxLoss.value ?? 0);

  const lines = [
    labels.title,
    `${labels.strategyLabel}: ${labels.strategyName}`,
    `${labels.underlyingLabel}: ${formatPrice(report.currentPrice)} | ${labels.multiplierLabel}: ${formatCount(report.multiplier)}`,
    '',
    `${labels.legsHeading}:`,
    ...legLines,
    '',
    ...(report.hasStockLegs
      ? [
          `${labels.netOptionLabel}: ${entryTag(report.netOptionCashFlow)}`,
          `${labels.netEntryLabel}: ${entryTag(report.netEntryCashFlow)}`,
        ]
      : [`${labels.netOptionLabel}: ${entryTag(report.netOptionCashFlow)}`]),
    `${labels.maxProfitLabel}: ${maxProfitText}`,
    `${labels.maxLossLabel}: ${maxLossText}`,
    `${labels.breakevenLabel}: ${beText}`,
    `${labels.currentPnlLabel}: ${formatMoney(report.currentPnl)}`,
    ...(report.riskRewardRatio !== null
      ? [`${labels.riskRewardLabel}: ${formatPrice(report.riskRewardRatio)} : 1`]
      : []),
    '',
    labels.disclaimer,
  ];

  return lines.join('\n');
}
