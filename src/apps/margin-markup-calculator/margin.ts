import type { CsvLayout } from '../../lib/i18n/format';

export type SolveMode = 'cost-price' | 'cost-margin' | 'cost-markup';

export const MODE_ORDER: readonly SolveMode[] = ['cost-price', 'cost-margin', 'cost-markup'];

export const MAX_AMOUNT = 1_000_000_000;
export const MAX_UNITS = 1_000_000_000;
export const MAX_MARKUP_PCT = 10_000;
export const MIN_MARGIN_PCT = -1_000;

export type MarginInput = {
  mode: SolveMode;
  cost: number;
  sellingPrice: number;
  targetMarginPct: number;
  targetMarkupPct: number;
  units: number;
};

export const DEFAULT_MARGIN_INPUT: MarginInput = {
  mode: 'cost-price',
  cost: 60,
  sellingPrice: 100,
  targetMarginPct: 40,
  targetMarkupPct: 66.67,
  units: 100,
};

export type MarginErrorCode =
  | 'invalidCost'
  | 'costMustBePositive'
  | 'invalidPrice'
  | 'invalidMargin'
  | 'marginTooHigh'
  | 'invalidMarkup'
  | 'markupTooLow'
  | 'invalidUnits'
  | 'overflow';

export type MarginResult = {
  mode: SolveMode;
  cost: number;
  sellingPrice: number;
  grossProfit: number;
  grossMarginPct: number;
  markupPct: number | null;
  costSharePct: number;
  profitSharePct: number;
  isLoss: boolean;
  isBreakEven: boolean;
  units: number;
  totalRevenue: number;
  totalCost: number;
  totalGrossProfit: number;
};

export type MarginCalculation =
  { ok: true; value: MarginResult } | { ok: false; error: MarginErrorCode };

export type ReferenceRow = {
  source: 'markup' | 'margin';
  markupPct: number;
  marginPct: number;
  multiplier: number;
};

/**
 * Convert a markup ratio (e.g. 0.5 for 50%) to a gross margin ratio (0.3333... for 33.33%).
 * Returns NaN when markupRatio <= -1 or is not finite.
 */
export function marginFromMarkup(markupRatio: number): number {
  if (!Number.isFinite(markupRatio) || markupRatio <= -1) {
    return Number.NaN;
  }
  return markupRatio / (1 + markupRatio);
}

/**
 * Convert a gross margin ratio (e.g. 0.4 for 40%, strictly < 1) to a markup ratio (0.6666... for 66.67%).
 * Returns NaN when marginRatio >= 1 or is not finite.
 */
export function markupFromMargin(marginRatio: number): number {
  if (!Number.isFinite(marginRatio) || marginRatio >= 1) {
    return Number.NaN;
  }
  return marginRatio / (1 - marginRatio);
}

const REFERENCE_MARKUP_PCTS: readonly number[] = [10, 15, 20, 25, 30, 100 / 3, 40, 50, 60, 75, 100];

const REFERENCE_MARGIN_PCTS: readonly number[] = [10, 15, 20, 25, 30, 35, 40, 45, 50, 60, 75];

export const MARKUP_REFERENCE_TABLE: readonly ReferenceRow[] = REFERENCE_MARKUP_PCTS.map((markupPct) => {
  const markupRatio = markupPct / 100;
  const marginRatio = marginFromMarkup(markupRatio);
  return {
    source: 'markup',
    markupPct,
    marginPct: marginRatio * 100,
    multiplier: 1 + markupRatio,
  };
});

export const MARGIN_REFERENCE_TABLE: readonly ReferenceRow[] = REFERENCE_MARGIN_PCTS.map((marginPct) => {
  const marginRatio = marginPct / 100;
  const markupRatio = markupFromMargin(marginRatio);
  return {
    source: 'margin',
    markupPct: markupRatio * 100,
    marginPct,
    multiplier: 1 + markupRatio,
  };
});

export type InputField = 'cost' | 'sellingPrice' | 'targetMarginPct' | 'targetMarkupPct' | 'units';

const ERROR_FIELDS: Record<MarginErrorCode, InputField | null> = {
  invalidCost: 'cost',
  costMustBePositive: 'cost',
  invalidPrice: 'sellingPrice',
  invalidMargin: 'targetMarginPct',
  marginTooHigh: 'targetMarginPct',
  invalidMarkup: 'targetMarkupPct',
  markupTooLow: 'targetMarkupPct',
  invalidUnits: 'units',
  overflow: null,
};

/** The input an error message is about, or null when no single input is at fault. */
export function errorField(error: MarginErrorCode): InputField | null {
  return ERROR_FIELDS[error];
}

/**
 * The target value a reference row puts into its input. Eight decimals, because rounding the
 * one-third markup to two would turn a cost of 6000 into a price of 7999.80 instead of 8000.
 */
export function referenceRowInput(row: ReferenceRow): string {
  const pct = row.source === 'markup' ? row.markupPct : row.marginPct;
  return String(Number(pct.toFixed(8)));
}

const EPSILON = 1e-9;

function buildResult(
  mode: SolveMode,
  cost: number,
  sellingPrice: number,
  units: number,
  explicitMarginPct?: number,
  explicitMarkupPct?: number | null,
): MarginCalculation {
  if (!Number.isFinite(sellingPrice) || sellingPrice <= 0) {
    return { ok: false, error: 'invalidPrice' };
  }

  const grossProfit = sellingPrice - cost;
  const grossMarginPct =
    explicitMarginPct !== undefined ? explicitMarginPct : (grossProfit / sellingPrice) * 100;
  const markupPct =
    explicitMarkupPct !== undefined ? explicitMarkupPct : cost > 0 ? (grossProfit / cost) * 100 : null;

  const costSharePct = (cost / sellingPrice) * 100;
  const profitSharePct = grossMarginPct;

  const totalRevenue = sellingPrice * units;
  const totalCost = cost * units;
  const totalGrossProfit = grossProfit * units;

  if (
    !Number.isFinite(grossProfit) ||
    !Number.isFinite(grossMarginPct) ||
    (markupPct !== null && !Number.isFinite(markupPct)) ||
    !Number.isFinite(costSharePct) ||
    !Number.isFinite(totalRevenue) ||
    !Number.isFinite(totalCost) ||
    !Number.isFinite(totalGrossProfit)
  ) {
    return { ok: false, error: 'overflow' };
  }

  const isBreakEven = Math.abs(grossProfit) < EPSILON;
  const isLoss = !isBreakEven && grossProfit < 0;

  return {
    ok: true,
    value: {
      mode,
      cost,
      sellingPrice,
      grossProfit: isBreakEven ? 0 : grossProfit,
      grossMarginPct: isBreakEven ? 0 : grossMarginPct,
      markupPct: isBreakEven && markupPct !== null ? 0 : markupPct,
      costSharePct,
      profitSharePct: isBreakEven ? 0 : profitSharePct,
      isLoss,
      isBreakEven,
      units,
      totalRevenue,
      totalCost,
      totalGrossProfit: isBreakEven ? 0 : totalGrossProfit,
    },
  };
}

export function calculateMarginMarkup(input: MarginInput): MarginCalculation {
  if (!Number.isFinite(input.units) || input.units < 0 || input.units > MAX_UNITS) {
    return { ok: false, error: 'invalidUnits' };
  }

  if (input.mode === 'cost-price') {
    if (!Number.isFinite(input.cost) || input.cost < 0 || input.cost > MAX_AMOUNT) {
      return { ok: false, error: 'invalidCost' };
    }
    if (
      !Number.isFinite(input.sellingPrice) ||
      input.sellingPrice <= 0 ||
      input.sellingPrice > MAX_AMOUNT
    ) {
      return { ok: false, error: 'invalidPrice' };
    }
    return buildResult('cost-price', input.cost, input.sellingPrice, input.units);
  }

  if (!Number.isFinite(input.cost) || input.cost < 0 || input.cost > MAX_AMOUNT) {
    return { ok: false, error: 'invalidCost' };
  }
  if (input.cost === 0) {
    return { ok: false, error: 'costMustBePositive' };
  }

  if (input.mode === 'cost-margin') {
    if (!Number.isFinite(input.targetMarginPct) || input.targetMarginPct < MIN_MARGIN_PCT) {
      return { ok: false, error: 'invalidMargin' };
    }
    if (input.targetMarginPct >= 100) {
      return { ok: false, error: 'marginTooHigh' };
    }
    const marginRatio = input.targetMarginPct / 100;
    const sellingPrice = input.cost / (1 - marginRatio);
    const markupPct = markupFromMargin(marginRatio) * 100;
    return buildResult(
      'cost-margin',
      input.cost,
      sellingPrice,
      input.units,
      input.targetMarginPct,
      markupPct,
    );
  }

  // mode === 'cost-markup'
  if (!Number.isFinite(input.targetMarkupPct) || input.targetMarkupPct > MAX_MARKUP_PCT) {
    return { ok: false, error: 'invalidMarkup' };
  }
  if (input.targetMarkupPct <= -100) {
    return { ok: false, error: 'markupTooLow' };
  }
  const markupRatio = input.targetMarkupPct / 100;
  const sellingPrice = input.cost * (1 + markupRatio);
  const marginPct = marginFromMarkup(markupRatio) * 100;
  return buildResult(
    'cost-markup',
    input.cost,
    sellingPrice,
    input.units,
    marginPct,
    input.targetMarkupPct,
  );
}

/**
 * Format the current result for the other modes' inputs. Two decimals, with more added when
 * rounding would turn a valid value into an invalid one (99.999% margin into 100%, a tiny price
 * into 0) or would noticeably move a price that depends on how close the value is to its limit.
 */
export function carryOverFields(result: MarginResult) {
  const round = (value: number, limit: number): string => {
    for (let digits = 2; digits <= 12; digits += 1) {
      const rounded = Number(value.toFixed(digits));
      if (Math.abs(rounded - value) <= Math.abs(limit - value) * 0.001) return String(rounded);
    }
    return String(value);
  };

  return {
    sellingPrice: round(result.sellingPrice, 0),
    targetMarginPct: round(result.grossMarginPct, 100),
    targetMarkupPct: result.markupPct === null ? null : round(result.markupPct, -100),
  };
}

function escapeCsvCell(value: string, delimiter: string): string {
  if (value.includes(delimiter) || /["\r\n]/.test(value)) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

function formatCsvRow(cells: readonly string[], delimiter: string): string {
  return cells.map((cell) => escapeCsvCell(cell, delimiter)).join(delimiter);
}

export function buildMarginCsv(
  result: MarginResult,
  labels: Record<string, string>,
  layout: CsvLayout = { delimiter: ',', decimal: '.' },
): string {
  const lines: string[] = [];
  const row = (cells: readonly string[]) => formatCsvRow(cells, layout.delimiter);
  const fixed = (value: number) => value.toFixed(2).replace('.', layout.decimal);

  lines.push(row([labels.csvSectionCalc ?? 'Calculation summary', '', '']));
  lines.push(row([labels.csvMetric ?? 'Metric', labels.csvValue ?? 'Value']));

  const calcRows: Array<[string, string]> = [
    [labels.unitCostLabel ?? 'Unit cost', fixed(result.cost)],
    [labels.sellingPriceLabel ?? 'Selling price', fixed(result.sellingPrice)],
    [labels.grossProfitUnit ?? 'Gross profit per unit', fixed(result.grossProfit)],
    [labels.grossMarginLabel ?? 'Gross margin (%)', `${fixed(result.grossMarginPct)}%`],
    [
      labels.markupLabel ?? 'Markup (%)',
      result.markupPct === null ? (labels.notApplicable ?? 'N/A') : `${fixed(result.markupPct)}%`,
    ],
    [labels.costShareLabel ?? 'Cost % of revenue', `${fixed(result.costSharePct)}%`],
    [labels.unitsLabel ?? 'Units', String(result.units).replace('.', layout.decimal)],
    [labels.totalRevenue ?? 'Total revenue', fixed(result.totalRevenue)],
    [labels.totalCost ?? 'Total cost', fixed(result.totalCost)],
    [labels.totalGrossProfit ?? 'Total gross profit', fixed(result.totalGrossProfit)],
  ];

  for (const cells of calcRows) {
    lines.push(row(cells));
  }

  lines.push('');
  lines.push(row([labels.csvSectionRefMarkup ?? 'Markup to margin reference']));
  lines.push(
    row([
      labels.colMarkup ?? 'Markup %',
      labels.colMargin ?? 'Gross margin %',
      labels.colMultiplier ?? 'Price multiplier',
    ]),
  );
  for (const entry of MARKUP_REFERENCE_TABLE) {
    lines.push(
      row([`${fixed(entry.markupPct)}%`, `${fixed(entry.marginPct)}%`, `${fixed(entry.multiplier)}x`]),
    );
  }

  lines.push('');
  lines.push(row([labels.csvSectionRefMargin ?? 'Margin to markup reference']));
  lines.push(
    row([
      labels.colMargin ?? 'Gross margin %',
      labels.colMarkup ?? 'Markup %',
      labels.colMultiplier ?? 'Price multiplier',
    ]),
  );
  for (const entry of MARGIN_REFERENCE_TABLE) {
    lines.push(
      row([`${fixed(entry.marginPct)}%`, `${fixed(entry.markupPct)}%`, `${fixed(entry.multiplier)}x`]),
    );
  }

  return lines.join('\r\n');
}
