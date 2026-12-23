export type FlipInput = {
  arv: number;
  purchasePrice: number;
  rehabCost: number;
  holdingMonths: number;
  monthlyHoldingCost: number;
  buyClosingPct: number;
  sellClosingPct: number;
  loanPct: number;
  interestRatePct: number;
  loanPointsPct: number;
};

export type FlipResult = {
  mao70: number;
  vsMaoDelta: number;
  passes70Rule: boolean;
  loanAmount: number;
  downPayment: number;
  buyClosingCost: number;
  sellClosingCost: number;
  totalHoldingCost: number;
  totalInterestCost: number;
  loanPointsCost: number;
  totalFinancingCost: number;
  totalProjectCost: number;
  cashRequired: number;
  netProfit: number;
  roiPct: number;
  cashOnCashRoiPct: number | null;
  annualizedRoiPct: number | null;
  breakEvenArv: number;
};

export const DEFAULT_FLIP_INPUT: FlipInput = {
  arv: 400000,
  purchasePrice: 220000,
  rehabCost: 55000,
  holdingMonths: 6,
  monthlyHoldingCost: 1200,
  buyClosingPct: 3,
  sellClosingPct: 8,
  loanPct: 80,
  interestRatePct: 10,
  loanPointsPct: 2,
};

function isValidFlipInput(input: FlipInput): boolean {
  const values = Object.values(input);
  if (values.some((v) => typeof v !== 'number' || !Number.isFinite(v))) {
    return false;
  }
  return (
    input.arv > 0 &&
    input.arv <= 1e9 &&
    input.purchasePrice > 0 &&
    input.purchasePrice <= 1e9 &&
    input.rehabCost >= 0 &&
    input.holdingMonths >= 1 &&
    input.holdingMonths <= 60 &&
    input.monthlyHoldingCost >= 0 &&
    input.buyClosingPct >= 0 &&
    input.buyClosingPct <= 25 &&
    input.sellClosingPct >= 0 &&
    input.sellClosingPct <= 25 &&
    input.loanPct >= 0 &&
    input.loanPct <= 100 &&
    input.interestRatePct >= 0 &&
    input.interestRatePct <= 50 &&
    input.loanPointsPct >= 0 &&
    input.loanPointsPct <= 15
  );
}

/**
 * Evaluates a fix-and-flip deal against the 70% rule, interest-only bridge
 * financing, holding costs, closing costs, ROI, and break-even ARV.
 */
export function calculateFlip(input: FlipInput): FlipResult | null {
  if (!isValidFlipInput(input)) return null;

  // Rounded to cents: 0.7 has no exact binary form, so 90000 * 0.7 is 62999.99999999999 and a
  // price of exactly 63000 would wrongly fail the rule.
  const mao70 = Math.round((input.arv * 0.7 - input.rehabCost) * 100) / 100;
  const vsMaoDelta = mao70 - input.purchasePrice;
  const passes70Rule = input.purchasePrice <= mao70;

  const loanAmount = input.purchasePrice * (input.loanPct / 100);
  const downPayment = input.purchasePrice - loanAmount;
  const buyClosingCost = input.purchasePrice * (input.buyClosingPct / 100);
  const sellClosingCost = input.arv * (input.sellClosingPct / 100);
  const totalHoldingCost = input.monthlyHoldingCost * input.holdingMonths;
  const totalInterestCost =
    loanAmount * (input.interestRatePct / 100) * (input.holdingMonths / 12);
  const loanPointsCost = loanAmount * (input.loanPointsPct / 100);
  const totalFinancingCost = totalInterestCost + loanPointsCost;

  const totalProjectCost =
    input.purchasePrice +
    input.rehabCost +
    buyClosingCost +
    sellClosingCost +
    totalHoldingCost +
    totalFinancingCost;

  const cashRequired =
    downPayment +
    input.rehabCost +
    buyClosingCost +
    totalHoldingCost +
    totalFinancingCost;

  const netProfit = input.arv - totalProjectCost;
  const roiPct = (netProfit / totalProjectCost) * 100;
  const cashOnCashRoiPct =
    cashRequired > 0 ? (netProfit / cashRequired) * 100 : null;
  const annualizedRoiPct =
    cashOnCashRoiPct !== null
      ? cashOnCashRoiPct * (12 / input.holdingMonths)
      : null;
  const breakEvenArv =
    (input.purchasePrice +
      input.rehabCost +
      buyClosingCost +
      totalHoldingCost +
      totalFinancingCost) /
    (1 - input.sellClosingPct / 100);

  const finiteChecks = [totalProjectCost, netProfit, breakEvenArv, mao70, vsMaoDelta, cashRequired];
  // Inputs are bounded, but a very large holding cost can still overflow to Infinity: report it
  // as invalid instead of showing infinite profit.
  if (!finiteChecks.every((value) => Number.isFinite(value))) return null;

  return {
    mao70,
    vsMaoDelta,
    passes70Rule,
    loanAmount,
    downPayment,
    buyClosingCost,
    sellClosingCost,
    totalHoldingCost,
    totalInterestCost,
    loanPointsCost,
    totalFinancingCost,
    totalProjectCost,
    cashRequired,
    netProfit,
    roiPct,
    cashOnCashRoiPct,
    annualizedRoiPct,
    breakEvenArv,
  };
}

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return '"' + value.replaceAll('"', '""') + '"';
  }
  return value;
}

function formatCsvNumber(value: number | null, fallback: string): string {
  return value === null ? fallback : value.toFixed(2);
}

/**
 * Builds an RFC-4180 CSV summary of the house flip estimate and cost breakdown.
 */
export function buildFlipCsv(
  result: FlipResult,
  labels: Record<string, string>,
): string {
  const label = (key: string, fallback: string) => labels[key] ?? fallback;
  const na = label('notApplicable', 'N/A');

  const rows: [string, string][] = [
    [label('costItem', 'Metric'), label('amount', 'Value')],
    [label('netProfit', 'Net profit'), formatCsvNumber(result.netProfit, na)],
    [label('mao70', '70% rule MAO'), formatCsvNumber(result.mao70, na)],
    [label('vsMaoDelta', 'Price vs. MAO'), formatCsvNumber(result.vsMaoDelta, na)],
    [
      label('rule70Status', '70% rule status'),
      result.passes70Rule
        ? label('passBadge', 'Pass')
        : label('overMaoBadge', 'Over MAO'),
    ],
    [label('downPayment', 'Down payment'), formatCsvNumber(result.downPayment, na)],
    [label('loanAmount', 'Loan amount'), formatCsvNumber(result.loanAmount, na)],
    [
      label('buyClosingCost', 'Buy closing costs'),
      formatCsvNumber(result.buyClosingCost, na),
    ],
    [
      label('sellClosingCost', 'Sell closing costs'),
      formatCsvNumber(result.sellClosingCost, na),
    ],
    [
      label('totalHoldingCost', 'Total holding costs'),
      formatCsvNumber(result.totalHoldingCost, na),
    ],
    [
      label('totalInterestCost', 'Loan interest'),
      formatCsvNumber(result.totalInterestCost, na),
    ],
    [
      label('loanPointsCost', 'Loan points'),
      formatCsvNumber(result.loanPointsCost, na),
    ],
    [
      label('totalFinancingCost', 'Total financing costs'),
      formatCsvNumber(result.totalFinancingCost, na),
    ],
    [
      label('totalProjectCost', 'Total project cost'),
      formatCsvNumber(result.totalProjectCost, na),
    ],
    [label('cashRequired', 'Cash required'), formatCsvNumber(result.cashRequired, na)],
    [label('roiPct', 'Total ROI (%)'), formatCsvNumber(result.roiPct, na)],
    [
      label('cashOnCashRoiPct', 'Cash-on-Cash ROI (%)'),
      formatCsvNumber(result.cashOnCashRoiPct, na),
    ],
    [
      label('annualizedRoiPct', 'Annualized ROI (%)'),
      formatCsvNumber(result.annualizedRoiPct, na),
    ],
    [
      label('breakEvenArv', 'Break-even ARV'),
      formatCsvNumber(result.breakEvenArv, na),
    ],
  ];

  return rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
}
