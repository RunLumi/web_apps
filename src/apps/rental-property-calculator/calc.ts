export type RentalInput = {
  purchasePrice: number;
  downPaymentPct: number;
  interestRatePct: number;
  loanTermYears: number;
  closingCosts: number;
  rehabCosts: number;
  monthlyRent: number;
  vacancyPct: number;
  annualTax: number;
  annualInsurance: number;
  monthlyHoa: number;
  maintenancePct: number;
  managementPct: number;
};

export type RentalResult = {
  downPayment: number;
  loanAmount: number;
  totalCashInvested: number;
  monthlyMortgage: number;
  grossMonthlyRent: number;
  monthlyVacancy: number;
  effectiveMonthlyIncome: number;
  monthlyTax: number;
  monthlyInsurance: number;
  monthlyHoa: number;
  monthlyMaintenance: number;
  monthlyManagement: number;
  monthlyOperatingExpenses: number;
  monthlyNoi: number;
  annualNoi: number;
  monthlyCashFlow: number;
  annualCashFlow: number;
  capRatePct: number;
  cashOnCashPct: number | null;
  grm: number | null;
  dscr: number | null;
  rentToPricePct: number;
};

export const DEFAULT_RENTAL_INPUT: RentalInput = {
  purchasePrice: 300000,
  downPaymentPct: 20,
  interestRatePct: 6.5,
  loanTermYears: 30,
  closingCosts: 9000,
  rehabCosts: 6000,
  monthlyRent: 2600,
  vacancyPct: 5,
  annualTax: 3600,
  annualInsurance: 1200,
  monthlyHoa: 0,
  maintenancePct: 5,
  managementPct: 8,
};

function isValidInput(input: RentalInput): boolean {
  const values = Object.values(input);
  if (values.some((v) => typeof v !== 'number' || !Number.isFinite(v))) {
    return false;
  }
  return (
    input.purchasePrice > 0 &&
    input.purchasePrice <= 1e9 &&
    input.downPaymentPct >= 0 &&
    input.downPaymentPct <= 100 &&
    input.interestRatePct >= 0 &&
    input.interestRatePct <= 50 &&
    input.loanTermYears >= 1 &&
    input.loanTermYears <= 50 &&
    input.closingCosts >= 0 &&
    input.rehabCosts >= 0 &&
    input.monthlyRent >= 0 &&
    input.vacancyPct >= 0 &&
    input.vacancyPct <= 100 &&
    input.annualTax >= 0 &&
    input.annualInsurance >= 0 &&
    input.monthlyHoa >= 0 &&
    input.maintenancePct >= 0 &&
    input.maintenancePct <= 100 &&
    input.managementPct >= 0 &&
    input.managementPct <= 100
  );
}

/**
 * Calculates rental property cash flow, net operating income, cap rate,
 * cash-on-cash return, GRM, DSCR, and rent-to-price ratio.
 */
export function calculateRental(input: RentalInput): RentalResult | null {
  if (!isValidInput(input)) return null;

  const downPayment = input.purchasePrice * (input.downPaymentPct / 100);
  const loanAmount = input.purchasePrice * (1 - input.downPaymentPct / 100);
  const totalCashInvested = downPayment + input.closingCosts + input.rehabCosts;

  let monthlyMortgage = 0;
  if (loanAmount > 0) {
    if (input.interestRatePct === 0) {
      monthlyMortgage = loanAmount / (input.loanTermYears * 12);
    } else {
      const r = input.interestRatePct / 100 / 12;
      const n = input.loanTermYears * 12;
      const factor = Math.pow(1 + r, n);
      monthlyMortgage = (loanAmount * (r * factor)) / (factor - 1);
    }
  }

  const grossMonthlyRent = input.monthlyRent;
  const monthlyVacancy = grossMonthlyRent * (input.vacancyPct / 100);
  const effectiveMonthlyIncome = grossMonthlyRent - monthlyVacancy;

  const monthlyTax = input.annualTax / 12;
  const monthlyInsurance = input.annualInsurance / 12;
  const monthlyHoa = input.monthlyHoa;
  const monthlyMaintenance = grossMonthlyRent * (input.maintenancePct / 100);
  const monthlyManagement = effectiveMonthlyIncome * (input.managementPct / 100);
  const monthlyOperatingExpenses =
    monthlyTax + monthlyInsurance + monthlyHoa + monthlyMaintenance + monthlyManagement;

  const monthlyNoi = effectiveMonthlyIncome - monthlyOperatingExpenses;
  const annualNoi = monthlyNoi * 12;
  const monthlyCashFlow = monthlyNoi - monthlyMortgage;
  const annualCashFlow = monthlyCashFlow * 12;

  const capRatePct = (annualNoi / input.purchasePrice) * 100;
  const cashOnCashPct =
    totalCashInvested > 0 ? (annualCashFlow / totalCashInvested) * 100 : null;
  const grm = grossMonthlyRent > 0 ? input.purchasePrice / (grossMonthlyRent * 12) : null;
  const dscr = monthlyMortgage > 0 ? monthlyNoi / monthlyMortgage : null;
  const rentToPricePct = (grossMonthlyRent / input.purchasePrice) * 100;

  return {
    downPayment,
    loanAmount,
    totalCashInvested,
    monthlyMortgage,
    grossMonthlyRent,
    monthlyVacancy,
    effectiveMonthlyIncome,
    monthlyTax,
    monthlyInsurance,
    monthlyHoa,
    monthlyMaintenance,
    monthlyManagement,
    monthlyOperatingExpenses,
    monthlyNoi,
    annualNoi,
    monthlyCashFlow,
    annualCashFlow,
    capRatePct,
    cashOnCashPct,
    grm,
    dscr,
    rentToPricePct,
  };
}

function escapeCsvCell(value: string, delimiter: string): string {
  if (value.includes(delimiter) || /["\r\n]/.test(value)) {
    return '"' + value.replaceAll('"', '""') + '"';
  }
  return value;
}

export type CsvOptions = {
  /** Field separator: ',' by default, ';' in most European locales. */
  delimiter?: string;
  /** Formats one amount or ratio. Defaults to two decimals with a point. */
  formatNumber?: (value: number) => string;
};

/**
 * Builds an RFC-4180 CSV summary of monthly/annual cash flow and key ratios.
 * Pass the locale's delimiter and number format so the file opens correctly in local spreadsheets.
 */
export function buildRentalCsv(
  result: RentalResult,
  labels: Record<string, string>,
  options: CsvOptions = {},
): string {
  const delimiter = options.delimiter ?? ',';
  const format = options.formatNumber ?? ((value: number) => value.toFixed(2));
  const label = (key: string, fallback: string) => labels[key] ?? fallback;
  const na = label('notApplicable', 'N/A');
  const fmtCsvNum = (value: number | null, fallback: string) =>
    value === null ? fallback : format(value);

  const rows: [string, string, string][] = [
    [label('metric', 'Metric'), label('monthly', 'Monthly'), label('annual', 'Annual')],
    [
      label('grossRent', 'Gross Rent'),
      fmtCsvNum(result.grossMonthlyRent, na),
      fmtCsvNum(result.grossMonthlyRent * 12, na),
    ],
    [
      label('vacancyLoss', 'Vacancy'),
      fmtCsvNum(result.monthlyVacancy, na),
      fmtCsvNum(result.monthlyVacancy * 12, na),
    ],
    [
      label('effectiveIncome', 'Effective Income'),
      fmtCsvNum(result.effectiveMonthlyIncome, na),
      fmtCsvNum(result.effectiveMonthlyIncome * 12, na),
    ],
    [
      label('propertyTax', 'Property Tax'),
      fmtCsvNum(result.monthlyTax, na),
      fmtCsvNum(result.monthlyTax * 12, na),
    ],
    [
      label('insurance', 'Insurance'),
      fmtCsvNum(result.monthlyInsurance, na),
      fmtCsvNum(result.monthlyInsurance * 12, na),
    ],
    [
      label('hoa', 'HOA'),
      fmtCsvNum(result.monthlyHoa, na),
      fmtCsvNum(result.monthlyHoa * 12, na),
    ],
    [
      label('maintenance', 'Maintenance'),
      fmtCsvNum(result.monthlyMaintenance, na),
      fmtCsvNum(result.monthlyMaintenance * 12, na),
    ],
    [
      label('management', 'Management'),
      fmtCsvNum(result.monthlyManagement, na),
      fmtCsvNum(result.monthlyManagement * 12, na),
    ],
    [
      label('operatingExpenses', 'Operating Expenses'),
      fmtCsvNum(result.monthlyOperatingExpenses, na),
      fmtCsvNum(result.monthlyOperatingExpenses * 12, na),
    ],
    [
      label('noi', 'Net Operating Income (NOI)'),
      fmtCsvNum(result.monthlyNoi, na),
      fmtCsvNum(result.annualNoi, na),
    ],
    [
      label('mortgagePayment', 'Mortgage Payment'),
      fmtCsvNum(result.monthlyMortgage, na),
      fmtCsvNum(result.monthlyMortgage * 12, na),
    ],
    [
      label('cashFlow', 'Cash Flow'),
      fmtCsvNum(result.monthlyCashFlow, na),
      fmtCsvNum(result.annualCashFlow, na),
    ],
    [label('downPaymentAmount', 'Down Payment'), fmtCsvNum(result.downPayment, na), ''],
    [label('loanAmount', 'Loan Amount'), fmtCsvNum(result.loanAmount, na), ''],
    [label('totalCashInvested', 'Total Cash Invested'), fmtCsvNum(result.totalCashInvested, na), ''],
    [label('capRate', 'Cap Rate (%)'), fmtCsvNum(result.capRatePct, na), ''],
    [label('cashOnCash', 'Cash-on-Cash (%)'), fmtCsvNum(result.cashOnCashPct, na), ''],
    [label('dscr', 'DSCR'), fmtCsvNum(result.dscr, na), ''],
    [label('grm', 'GRM'), fmtCsvNum(result.grm, na), ''],
    [label('rentToPrice', 'Rent-to-Price (%)'), fmtCsvNum(result.rentToPricePct, na), ''],
  ];

  return rows
    .map((row) => row.map((cell) => escapeCsvCell(cell, delimiter)).join(delimiter))
    .join('\r\n');
}
