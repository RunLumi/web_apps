/**
 * Pure W-2 vs. 1099 Contractor compensation, tax & break-even analyzer.
 * Zero React, DOM, network, or storage dependencies (safe for Node 24 ESM tests).
 *
 * Tax model references (US federal baseline, user-editable effective rates & wage base):
 * - W-2 Employee FICA: 6.2% Social Security (up to wage base cap) + 1.45% Medicare
 *   (+ optional 0.9% Additional Medicare above $200,000 single threshold).
 * - 1099 Self-Employment Tax (IRS Schedule SE):
 *   Net earnings subject to SE tax = 0.9235 * Schedule C net profit.
 *   12.4% Social Security (up to wage base cap) + 2.9% Medicare
 *   (+ optional 0.9% Additional Medicare above $200,000 threshold).
 * - Optional Schedule 1 half-SE deduction: 50% of (SS + base Medicare SE tax; excludes 0.9% Additional Medicare).
 * - Above-the-line deductions for self-employed health insurance & Solo 401(k)/SEP contributions.
 * - Optional Section 199A QBI deduction: 20% of qualified business income for federal income tax.
 */

export const DEFAULT_SS_WAGE_BASE = 176_100;
export const W2_STANDARD_HOURS_PER_YEAR = 2_080;
export const W2_STANDARD_DAYS_PER_YEAR = 260;

export const SS_RATE_EMPLOYEE = 0.062;
export const MEDICARE_RATE_EMPLOYEE = 0.0145;
export const SE_NET_EARNINGS_FACTOR = 0.9235;
export const SE_SS_RATE = 0.124;
export const SE_MEDICARE_RATE = 0.029;
export const ADDITIONAL_MEDICARE_RATE = 0.009;
export const ADDITIONAL_MEDICARE_THRESHOLD = 200_000;
export const QBI_DEDUCTION_RATE = 0.2;

export type PresetId = 'software-engineer' | 'designer' | 'staff-consultant';

export const PRESET_ORDER: readonly PresetId[] = [
  'software-engineer',
  'designer',
  'staff-consultant',
];

export type W2Input = {
  baseSalary: number;
  annualBonus: number;
  employerMatchPct: number;
  employerHealthValue: number;
  ptoDays: number;
  paidHolidays: number;
  annualPerks: number;
};

export type ContractorInput = {
  hourlyRate: number;
  billableHoursPerWeek: number;
  billableWeeksPerYear: number;
  businessExpenses: number;
  healthInsurancePremium: number;
  solo401kContribution: number;
  enableQbiDeduction: boolean;
  enableSeHalfDeduction: boolean;
};

export type TaxSettings = {
  federalTaxRatePct: number;
  stateTaxRatePct: number;
  ssWageBase: number;
  includeAdditionalMedicare: boolean;
};

export type ComparatorInput = {
  w2: W2Input;
  contractor: ContractorInput;
  tax: TaxSettings;
};

export const BOUNDS = {
  minMoney: 0,
  maxSalary: 5_000_000,
  maxBonus: 5_000_000,
  maxMatchPct: 100,
  maxHealth: 100_000,
  maxPerks: 500_000,
  maxPtoDays: 100,
  maxPaidHolidays: 40,
  minHourlyRate: 1,
  maxHourlyRate: 2_500,
  minHoursPerWeek: 1,
  maxHoursPerWeek: 80,
  minWeeksPerYear: 1,
  maxWeeksPerYear: 52,
  maxExpenses: 2_000_000,
  maxRetirement: 250_000,
  minTaxRatePct: 0,
  maxTaxRatePct: 60,
  minSsWageBase: 0,
  maxSsWageBase: 2_000_000,
} as const;

export const PRESETS: Record<PresetId, ComparatorInput> = {
  'software-engineer': {
    w2: {
      baseSalary: 140_000,
      annualBonus: 10_000,
      employerMatchPct: 4,
      employerHealthValue: 7_200,
      ptoDays: 20,
      paidHolidays: 11,
      annualPerks: 2_000,
    },
    contractor: {
      hourlyRate: 95,
      billableHoursPerWeek: 40,
      billableWeeksPerYear: 46,
      businessExpenses: 8_500,
      healthInsurancePremium: 7_800,
      solo401kContribution: 15_000,
      enableQbiDeduction: true,
      enableSeHalfDeduction: true,
    },
    tax: {
      federalTaxRatePct: 22,
      stateTaxRatePct: 5,
      ssWageBase: DEFAULT_SS_WAGE_BASE,
      includeAdditionalMedicare: true,
    },
  },
  designer: {
    w2: {
      baseSalary: 105_000,
      annualBonus: 5_000,
      employerMatchPct: 3,
      employerHealthValue: 6_600,
      ptoDays: 18,
      paidHolidays: 10,
      annualPerks: 1_500,
    },
    contractor: {
      hourlyRate: 72,
      billableHoursPerWeek: 38,
      billableWeeksPerYear: 46,
      businessExpenses: 5_500,
      healthInsurancePremium: 6_800,
      solo401kContribution: 10_000,
      enableQbiDeduction: true,
      enableSeHalfDeduction: true,
    },
    tax: {
      federalTaxRatePct: 18,
      stateTaxRatePct: 4,
      ssWageBase: DEFAULT_SS_WAGE_BASE,
      includeAdditionalMedicare: true,
    },
  },
  'staff-consultant': {
    w2: {
      baseSalary: 185_000,
      annualBonus: 25_000,
      employerMatchPct: 5,
      employerHealthValue: 9_000,
      ptoDays: 25,
      paidHolidays: 11,
      annualPerks: 3_500,
    },
    contractor: {
      hourlyRate: 125,
      billableHoursPerWeek: 40,
      billableWeeksPerYear: 45,
      businessExpenses: 14_000,
      healthInsurancePremium: 10_500,
      solo401kContribution: 23_500,
      enableQbiDeduction: true,
      enableSeHalfDeduction: true,
    },
    tax: {
      federalTaxRatePct: 24,
      stateTaxRatePct: 6,
      ssWageBase: DEFAULT_SS_WAGE_BASE,
      includeAdditionalMedicare: true,
    },
  },
};

export const DEFAULT_INPUT: ComparatorInput = PRESETS['software-engineer'];

export type ValidationErrorKey =
  | 'errW2BaseSalary'
  | 'errW2AnnualBonus'
  | 'errW2MatchPct'
  | 'errW2HealthValue'
  | 'errW2PtoDays'
  | 'errW2PaidHolidays'
  | 'errW2Perks'
  | 'errTimeOffExceedsYear'
  | 'errHourlyRate'
  | 'errHoursPerWeek'
  | 'errWeeksPerYear'
  | 'errBusinessExpenses'
  | 'errSelfHealth'
  | 'errSolo401k'
  | 'errFederalTaxRate'
  | 'errStateTaxRate'
  | 'errSsWageBase';

export type W2Breakdown = {
  cashGross: number;
  employerMatchValue: number;
  employerHealthValue: number;
  annualPerks: number;
  benefitsValue: number;
  totalCompensation: number;
  workedDaysPerYear: number;
  workedHoursPerYear: number;
  nominalHourlyRate: number;
  effectiveHourlyRate: number;
  impliedPtoValue: number;
  ssTax: number;
  medicareTax: number;
  additionalMedicareTax: number;
  payrollTax: number;
  federalIncomeTax: number;
  stateIncomeTax: number;
  incomeTax: number;
  totalTax: number;
  effectiveTaxRatePct: number;
  outOfPocketCosts: number;
  netCashTakeHome: number;
  /** Cash take-home + employer 401(k) match + perks (health plan already paid by employer). */
  trueNetWealth: number;
  /** Total economic value including employer-paid health insurance value. */
  totalEconomicValue: number;
};

export type ContractorBreakdown = {
  billableHoursPerYear: number;
  grossRevenue: number;
  businessExpenses: number;
  healthInsurancePremium: number;
  solo401kContribution: number;
  outOfPocketCosts: number;
  netBusinessProfit: number;
  seTaxableEarnings: number;
  seSsTax: number;
  seMedicareTax: number;
  seAdditionalMedicareTax: number;
  seTax: number;
  seHalfDeduction: number;
  effectiveHealthDeduction: number;
  effectiveRetirementDeduction: number;
  agiBeforeQbi: number;
  qbiDeduction: number;
  federalTaxableIncome: number;
  stateTaxableIncome: number;
  federalIncomeTax: number;
  stateIncomeTax: number;
  incomeTax: number;
  totalTax: number;
  effectiveTaxRatePct: number;
  /** Actual cash hitting bank account after expenses, health insurance, taxes, and Solo 401(k). */
  netCashTakeHome: number;
  /** Cash take-home + Solo 401(k) balance (apples-to-apples after self-paid health & expenses). */
  trueNetWealth: number;
  effectiveHourlyNet: number;
  qbiTaxSavings: number;
};

export type SensitivityPoint = {
  hourlyRate: number;
  grossRevenue: number;
  totalTax: number;
  netCashTakeHome: number;
  trueNetWealth: number;
  effectiveTaxRatePct: number;
};

export type ComparisonResult = {
  w2: W2Breakdown;
  contractor: ContractorBreakdown;
  breakEvenHourlyRate: number;
  breakEvenAnnualGross: number;
  multiplierVsW2Nominal: number;
  multiplierVsW2TotalComp: number;
  currentRateDelta: number;
  annualAdvantage: number;
  monthlyAdvantage: number;
  winner: 'contractor' | 'w2' | 'tie';
  unpaidDaysEquivalent: number;
  recommendedWeeksFromW2: number;
  sensitivityCurve: SensitivityPoint[];
};

function isFiniteInRange(val: number, min: number, max: number): boolean {
  return Number.isFinite(val) && val >= min && val <= max;
}

export function recommendedBillableWeeks(ptoDays: number, paidHolidays: number): number {
  const raw = 52 - (ptoDays + paidHolidays) / 5;
  return Math.round(Math.max(BOUNDS.minWeeksPerYear, Math.min(BOUNDS.maxWeeksPerYear, raw)) * 10) / 10;
}

export function validateInput(input: ComparatorInput): ValidationErrorKey[] {
  const errors: ValidationErrorKey[] = [];
  const { w2, contractor, tax } = input;

  if (!isFiniteInRange(w2.baseSalary, BOUNDS.minMoney, BOUNDS.maxSalary)) errors.push('errW2BaseSalary');
  if (!isFiniteInRange(w2.annualBonus, BOUNDS.minMoney, BOUNDS.maxBonus)) errors.push('errW2AnnualBonus');
  if (!isFiniteInRange(w2.employerMatchPct, 0, BOUNDS.maxMatchPct)) errors.push('errW2MatchPct');
  if (!isFiniteInRange(w2.employerHealthValue, 0, BOUNDS.maxHealth)) errors.push('errW2HealthValue');
  if (!isFiniteInRange(w2.ptoDays, 0, BOUNDS.maxPtoDays)) errors.push('errW2PtoDays');
  if (!isFiniteInRange(w2.paidHolidays, 0, BOUNDS.maxPaidHolidays)) errors.push('errW2PaidHolidays');
  if (!isFiniteInRange(w2.annualPerks, 0, BOUNDS.maxPerks)) errors.push('errW2Perks');
  if (
    Number.isFinite(w2.ptoDays) &&
    Number.isFinite(w2.paidHolidays) &&
    w2.ptoDays + w2.paidHolidays >= W2_STANDARD_DAYS_PER_YEAR
  ) {
    errors.push('errTimeOffExceedsYear');
  }

  if (!isFiniteInRange(contractor.hourlyRate, BOUNDS.minHourlyRate, BOUNDS.maxHourlyRate)) {
    errors.push('errHourlyRate');
  }
  if (!isFiniteInRange(contractor.billableHoursPerWeek, BOUNDS.minHoursPerWeek, BOUNDS.maxHoursPerWeek)) {
    errors.push('errHoursPerWeek');
  }
  if (!isFiniteInRange(contractor.billableWeeksPerYear, BOUNDS.minWeeksPerYear, BOUNDS.maxWeeksPerYear)) {
    errors.push('errWeeksPerYear');
  }
  if (!isFiniteInRange(contractor.businessExpenses, 0, BOUNDS.maxExpenses)) {
    errors.push('errBusinessExpenses');
  }
  if (!isFiniteInRange(contractor.healthInsurancePremium, 0, BOUNDS.maxHealth)) {
    errors.push('errSelfHealth');
  }
  if (!isFiniteInRange(contractor.solo401kContribution, 0, BOUNDS.maxRetirement)) {
    errors.push('errSolo401k');
  }

  if (!isFiniteInRange(tax.federalTaxRatePct, BOUNDS.minTaxRatePct, BOUNDS.maxTaxRatePct)) {
    errors.push('errFederalTaxRate');
  }
  if (!isFiniteInRange(tax.stateTaxRatePct, BOUNDS.minTaxRatePct, BOUNDS.maxTaxRatePct)) {
    errors.push('errStateTaxRate');
  }
  if (!isFiniteInRange(tax.ssWageBase, BOUNDS.minSsWageBase, BOUNDS.maxSsWageBase)) {
    errors.push('errSsWageBase');
  }

  return errors;
}

export function calculateW2(w2: W2Input, tax: TaxSettings): W2Breakdown {
  const cashGross = w2.baseSalary + w2.annualBonus;
  const employerMatchValue = cashGross * (w2.employerMatchPct / 100);
  const employerHealthValue = w2.employerHealthValue;
  const annualPerks = w2.annualPerks;
  const benefitsValue = employerMatchValue + employerHealthValue + annualPerks;
  const totalCompensation = cashGross + benefitsValue;

  const totalTimeOffDays = w2.ptoDays + w2.paidHolidays;
  const workedDaysPerYear = Math.max(1, W2_STANDARD_DAYS_PER_YEAR - totalTimeOffDays);
  const workedHoursPerYear = workedDaysPerYear * 8;
  const nominalHourlyRate = cashGross / W2_STANDARD_HOURS_PER_YEAR;
  const effectiveHourlyRate = totalCompensation / workedHoursPerYear;
  const impliedPtoValue = (cashGross / W2_STANDARD_DAYS_PER_YEAR) * totalTimeOffDays;

  const ssTax = Math.min(cashGross, tax.ssWageBase) * SS_RATE_EMPLOYEE;
  const medicareTax = cashGross * MEDICARE_RATE_EMPLOYEE;
  const additionalMedicareTax = tax.includeAdditionalMedicare
    ? Math.max(0, cashGross - ADDITIONAL_MEDICARE_THRESHOLD) * ADDITIONAL_MEDICARE_RATE
    : 0;
  const payrollTax = ssTax + medicareTax + additionalMedicareTax;

  const federalIncomeTax = cashGross * (tax.federalTaxRatePct / 100);
  const stateIncomeTax = cashGross * (tax.stateTaxRatePct / 100);
  const incomeTax = federalIncomeTax + stateIncomeTax;
  const totalTax = incomeTax + payrollTax;
  const effectiveTaxRatePct = cashGross > 0 ? (totalTax / cashGross) * 100 : 0;

  const netCashTakeHome = cashGross - totalTax;
  const trueNetWealth = netCashTakeHome + employerMatchValue + annualPerks;
  const totalEconomicValue = trueNetWealth + employerHealthValue;

  return {
    cashGross,
    employerMatchValue,
    employerHealthValue,
    annualPerks,
    benefitsValue,
    totalCompensation,
    workedDaysPerYear,
    workedHoursPerYear,
    nominalHourlyRate,
    effectiveHourlyRate,
    impliedPtoValue,
    ssTax,
    medicareTax,
    additionalMedicareTax,
    payrollTax,
    federalIncomeTax,
    stateIncomeTax,
    incomeTax,
    totalTax,
    effectiveTaxRatePct,
    outOfPocketCosts: 0,
    netCashTakeHome,
    trueNetWealth,
    totalEconomicValue,
  };
}

export function calculateContractor(
  contractor: ContractorInput,
  tax: TaxSettings,
  hourlyRateOverride?: number,
): ContractorBreakdown {
  const rate = hourlyRateOverride ?? contractor.hourlyRate;
  const billableHoursPerYear = contractor.billableHoursPerWeek * contractor.billableWeeksPerYear;
  const grossRevenue = rate * billableHoursPerYear;
  const businessExpenses = contractor.businessExpenses;
  const healthInsurancePremium = contractor.healthInsurancePremium;
  const solo401kContribution = contractor.solo401kContribution;
  const outOfPocketCosts = businessExpenses + healthInsurancePremium;

  const netBusinessProfit = Math.max(0, grossRevenue - businessExpenses);

  // IRS Schedule SE calculation: 92.35% of net profit
  const seTaxableEarnings = netBusinessProfit * SE_NET_EARNINGS_FACTOR;
  const seSsTax = Math.min(seTaxableEarnings, tax.ssWageBase) * SE_SS_RATE;
  const seMedicareTax = seTaxableEarnings * SE_MEDICARE_RATE;
  const seAdditionalMedicareTax = tax.includeAdditionalMedicare
    ? Math.max(0, seTaxableEarnings - ADDITIONAL_MEDICARE_THRESHOLD) * ADDITIONAL_MEDICARE_RATE
    : 0;
  const seTax = seSsTax + seMedicareTax + seAdditionalMedicareTax;

  // Schedule 1 deductible half applies only to base 12.4% SS + 2.9% Medicare (not 0.9% Add'l Medicare)
  const seHalfDeduction = contractor.enableSeHalfDeduction ? (seSsTax + seMedicareTax) * 0.5 : 0;

  // Above-the-line deductions capped so taxable base cannot drop below zero
  const baseAfterSeHalf = Math.max(0, netBusinessProfit - seHalfDeduction);
  const effectiveHealthDeduction = Math.min(healthInsurancePremium, baseAfterSeHalf);
  const baseAfterHealth = Math.max(0, baseAfterSeHalf - effectiveHealthDeduction);
  const effectiveRetirementDeduction = Math.min(solo401kContribution, baseAfterHealth);
  const agiBeforeQbi = Math.max(0, baseAfterHealth - effectiveRetirementDeduction);

  // Section 199A QBI 20% deduction (federal only; most states do not conform)
  const qbiDeduction = contractor.enableQbiDeduction ? agiBeforeQbi * QBI_DEDUCTION_RATE : 0;
  const federalTaxableIncome = Math.max(0, agiBeforeQbi - qbiDeduction);
  const stateTaxableIncome = agiBeforeQbi;

  const federalIncomeTax = federalTaxableIncome * (tax.federalTaxRatePct / 100);
  const stateIncomeTax = stateTaxableIncome * (tax.stateTaxRatePct / 100);
  const incomeTax = federalIncomeTax + stateIncomeTax;
  const totalTax = incomeTax + seTax;
  const effectiveTaxRatePct = grossRevenue > 0 ? (totalTax / grossRevenue) * 100 : 0;

  const qbiTaxSavings = qbiDeduction * (tax.federalTaxRatePct / 100);

  // Apples-to-apples bottom line: after business expenses, health insurance, and all taxes
  const trueNetWealth = grossRevenue - outOfPocketCosts - totalTax;
  const netCashTakeHome = trueNetWealth - solo401kContribution;
  const effectiveHourlyNet = billableHoursPerYear > 0 ? trueNetWealth / billableHoursPerYear : 0;

  return {
    billableHoursPerYear,
    grossRevenue,
    businessExpenses,
    healthInsurancePremium,
    solo401kContribution,
    outOfPocketCosts,
    netBusinessProfit,
    seTaxableEarnings,
    seSsTax,
    seMedicareTax,
    seAdditionalMedicareTax,
    seTax,
    seHalfDeduction,
    effectiveHealthDeduction,
    effectiveRetirementDeduction,
    agiBeforeQbi,
    qbiDeduction,
    federalTaxableIncome,
    stateTaxableIncome,
    federalIncomeTax,
    stateIncomeTax,
    incomeTax,
    totalTax,
    effectiveTaxRatePct,
    netCashTakeHome,
    trueNetWealth,
    effectiveHourlyNet,
    qbiTaxSavings,
  };
}

/**
 * Binary-search solver for the exact 1099 hourly rate whose trueNetWealth
 * matches the target W-2 trueNetWealth (accurate across SS cap, Additional Medicare,
 * QBI, SE half-deduction, and deduction floor kinks).
 */
export function solveBreakEvenHourlyRate(
  targetNetWealth: number,
  contractor: ContractorInput,
  tax: TaxSettings,
): number {
  const hours = contractor.billableHoursPerWeek * contractor.billableWeeksPerYear;
  if (hours <= 0) return 0;

  let low = 0;
  let high = Math.max(50, (targetNetWealth + contractor.businessExpenses + contractor.healthInsurancePremium) / hours);

  while (calculateContractor(contractor, tax, high).trueNetWealth < targetNetWealth && high < 100_000) {
    high *= 2;
  }

  for (let i = 0; i < 64; i += 1) {
    const mid = (low + high) / 2;
    const midWealth = calculateContractor(contractor, tax, mid).trueNetWealth;
    if (midWealth < targetNetWealth) {
      low = mid;
    } else {
      high = mid;
    }
    if (high - low < 0.0005) break;
  }

  return Math.round(((low + high) / 2) * 100) / 100;
}

export function buildSensitivityCurve(
  contractor: ContractorInput,
  tax: TaxSettings,
  breakEvenHourlyRate: number,
  steps = 24,
): SensitivityPoint[] {
  const anchorLow = Math.min(contractor.hourlyRate, breakEvenHourlyRate);
  const anchorHigh = Math.max(contractor.hourlyRate, breakEvenHourlyRate);
  const minRate = Math.max(5, Math.floor((anchorLow * 0.55) / 5) * 5);
  const maxRate = Math.max(minRate + 20, Math.ceil((anchorHigh * 1.45) / 5) * 5);
  const points: SensitivityPoint[] = [];

  for (let i = 0; i <= steps; i += 1) {
    const rate = Math.round((minRate + ((maxRate - minRate) * i) / steps) * 100) / 100;
    const res = calculateContractor(contractor, tax, rate);
    points.push({
      hourlyRate: rate,
      grossRevenue: res.grossRevenue,
      totalTax: res.totalTax,
      netCashTakeHome: res.netCashTakeHome,
      trueNetWealth: res.trueNetWealth,
      effectiveTaxRatePct: res.effectiveTaxRatePct,
    });
  }

  return points;
}

export function compareOffers(input: ComparatorInput): ComparisonResult {
  const w2 = calculateW2(input.w2, input.tax);
  const contractor = calculateContractor(input.contractor, input.tax);
  const breakEvenHourlyRate = solveBreakEvenHourlyRate(w2.trueNetWealth, input.contractor, input.tax);
  const breakEvenAnnualGross = breakEvenHourlyRate * contractor.billableHoursPerYear;

  const multiplierVsW2Nominal = w2.nominalHourlyRate > 0 ? breakEvenHourlyRate / w2.nominalHourlyRate : 0;
  const totalCompHourly = w2.totalCompensation / W2_STANDARD_HOURS_PER_YEAR;
  const multiplierVsW2TotalComp = totalCompHourly > 0 ? breakEvenHourlyRate / totalCompHourly : 0;

  const currentRateDelta = input.contractor.hourlyRate - breakEvenHourlyRate;
  const annualAdvantage = contractor.trueNetWealth - w2.trueNetWealth;
  const monthlyAdvantage = annualAdvantage / 12;
  const winner: ComparisonResult['winner'] =
    Math.abs(annualAdvantage) < 50 ? 'tie' : annualAdvantage > 0 ? 'contractor' : 'w2';

  const unpaidDaysEquivalent = Math.max(0, (52 - input.contractor.billableWeeksPerYear) * 5);
  const recommendedWeeksFromW2 = recommendedBillableWeeks(input.w2.ptoDays, input.w2.paidHolidays);
  const sensitivityCurve = buildSensitivityCurve(input.contractor, input.tax, breakEvenHourlyRate);

  return {
    w2,
    contractor,
    breakEvenHourlyRate,
    breakEvenAnnualGross,
    multiplierVsW2Nominal,
    multiplierVsW2TotalComp,
    currentRateDelta,
    annualAdvantage,
    monthlyAdvantage,
    winner,
    unpaidDaysEquivalent,
    recommendedWeeksFromW2,
    sensitivityCurve,
  };
}

function money(val: number): string {
  const sign = val < 0 ? '-' : '';
  return `${sign}$${Math.abs(Math.round(val)).toLocaleString('en-US')}`;
}

function csvCell(value: string | number): string {
  const text = String(value);
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function buildSummaryText(result: ComparisonResult, input: ComparatorInput): string {
  const diffSign = result.annualAdvantage >= 0 ? '+' : '';
  const verdict =
    result.winner === 'contractor'
      ? `1099 Contractor leads by ${money(result.annualAdvantage)}/yr (${money(result.monthlyAdvantage)}/mo)`
      : result.winner === 'w2'
        ? `W-2 Full-Time leads by ${money(-result.annualAdvantage)}/yr (${money(-result.monthlyAdvantage)}/mo)`
        : 'Offers are essentially tied (within $50/yr)';

  return [
    'Contractor (1099) vs. W-2 Full-Time Offer Summary',
    '================================================',
    `Verdict: ${verdict}`,
    `Break-Even 1099 Hourly Rate: $${result.breakEvenHourlyRate.toFixed(2)}/hr (${result.multiplierVsW2Nominal.toFixed(2)}x W-2 nominal hourly)`,
    `Current 1099 Rate: $${input.contractor.hourlyRate.toFixed(2)}/hr (${result.currentRateDelta >= 0 ? '+' : ''}$${result.currentRateDelta.toFixed(2)}/hr vs break-even)`,
    '',
    'Annual Breakdown:',
    `- W-2 Cash Gross: ${money(result.w2.cashGross)} | Total Comp (incl. benefits): ${money(result.w2.totalCompensation)}`,
    `- W-2 Taxes: ${money(result.w2.totalTax)} (${result.w2.effectiveTaxRatePct.toFixed(1)}% eff.)`,
    `- W-2 True Net Wealth (cash + match + perks, health covered): ${money(result.w2.trueNetWealth)}`,
    '',
    `- 1099 Gross Revenue: ${money(result.contractor.grossRevenue)} (${result.contractor.billableHoursPerYear.toLocaleString('en-US')} billable hrs)`,
    `- 1099 Business Expenses: ${money(result.contractor.businessExpenses)} | Self-Paid Health: ${money(result.contractor.healthInsurancePremium)}`,
    `- 1099 Taxes: ${money(result.contractor.totalTax)} (${result.contractor.effectiveTaxRatePct.toFixed(1)}% eff.; SE: ${money(result.contractor.seTax)}, QBI savings: ${money(result.contractor.qbiTaxSavings)})`,
    `- 1099 True Net Wealth (cash + Solo 401k, after health & expenses): ${money(result.contractor.trueNetWealth)} (${diffSign}${money(result.annualAdvantage)})`,
    '',
    `Assumptions: Fed ${input.tax.federalTaxRatePct}%, State ${input.tax.stateTaxRatePct}%, SS Cap ${money(input.tax.ssWageBase)}, QBI 199A: ${input.contractor.enableQbiDeduction ? 'On' : 'Off'}, Half-SE Deduction: ${input.contractor.enableSeHalfDeduction ? 'On' : 'Off'}.`,
    'Estimate only — not tax, legal, or financial advice.',
  ].join('\n');
}

export function buildCsvReport(result: ComparisonResult, input: ComparatorInput): string {
  const rows: Array<[string, string | number, string | number, string | number]> = [
    ['Metric', 'W-2 Full-Time', '1099 Contractor', 'Difference (1099 - W-2)'],
    ['Gross Cash / Revenue (USD)', result.w2.cashGross.toFixed(2), result.contractor.grossRevenue.toFixed(2), (result.contractor.grossRevenue - result.w2.cashGross).toFixed(2)],
    ['Employer / Total Benefits Value (USD)', result.w2.benefitsValue.toFixed(2), '0.00', (-result.w2.benefitsValue).toFixed(2)],
    ['Total Compensation Package (USD)', result.w2.totalCompensation.toFixed(2), result.contractor.grossRevenue.toFixed(2), (result.contractor.grossRevenue - result.w2.totalCompensation).toFixed(2)],
    ['Deductible Business Expenses (USD)', '0.00', result.contractor.businessExpenses.toFixed(2), result.contractor.businessExpenses.toFixed(2)],
    ['Self-Paid Health Insurance (USD)', '0.00', result.contractor.healthInsurancePremium.toFixed(2), result.contractor.healthInsurancePremium.toFixed(2)],
    ['FICA / Self-Employment Tax (USD)', result.w2.payrollTax.toFixed(2), result.contractor.seTax.toFixed(2), (result.contractor.seTax - result.w2.payrollTax).toFixed(2)],
    ['Federal Income Tax (USD)', result.w2.federalIncomeTax.toFixed(2), result.contractor.federalIncomeTax.toFixed(2), (result.contractor.federalIncomeTax - result.w2.federalIncomeTax).toFixed(2)],
    ['State Income Tax (USD)', result.w2.stateIncomeTax.toFixed(2), result.contractor.stateIncomeTax.toFixed(2), (result.contractor.stateIncomeTax - result.w2.stateIncomeTax).toFixed(2)],
    ['Total Taxes (USD)', result.w2.totalTax.toFixed(2), result.contractor.totalTax.toFixed(2), (result.contractor.totalTax - result.w2.totalTax).toFixed(2)],
    ['Effective Tax Rate (%)', result.w2.effectiveTaxRatePct.toFixed(2), result.contractor.effectiveTaxRatePct.toFixed(2), (result.contractor.effectiveTaxRatePct - result.w2.effectiveTaxRatePct).toFixed(2)],
    ['Half-SE Deduction (USD)', '0.00', result.contractor.seHalfDeduction.toFixed(2), result.contractor.seHalfDeduction.toFixed(2)],
    ['Section 199A QBI Deduction (USD)', '0.00', result.contractor.qbiDeduction.toFixed(2), result.contractor.qbiDeduction.toFixed(2)],
    ['Solo 401(k) / Employer Match (USD)', result.w2.employerMatchValue.toFixed(2), result.contractor.solo401kContribution.toFixed(2), (result.contractor.solo401kContribution - result.w2.employerMatchValue).toFixed(2)],
    ['Spendable Net Cash Take-Home (USD)', result.w2.netCashTakeHome.toFixed(2), result.contractor.netCashTakeHome.toFixed(2), (result.contractor.netCashTakeHome - result.w2.netCashTakeHome).toFixed(2)],
    ['True Net Wealth (USD)', result.w2.trueNetWealth.toFixed(2), result.contractor.trueNetWealth.toFixed(2), result.annualAdvantage.toFixed(2)],
    ['Break-Even 1099 Hourly Rate (USD/hr)', '', result.breakEvenHourlyRate.toFixed(2), result.currentRateDelta.toFixed(2)],
    ['Recommended Multiplier vs W-2 Nominal', '', `${result.multiplierVsW2Nominal.toFixed(2)}x`, ''],
    ['Billable / Worked Hours per Year', result.w2.workedHoursPerYear, result.contractor.billableHoursPerYear, result.contractor.billableHoursPerYear - result.w2.workedHoursPerYear],
    ['Federal Tax Rate Setting (%)', input.tax.federalTaxRatePct, input.tax.federalTaxRatePct, 0],
    ['State Tax Rate Setting (%)', input.tax.stateTaxRatePct, input.tax.stateTaxRatePct, 0],
    ['SS Wage Base Cap (USD)', input.tax.ssWageBase, input.tax.ssWageBase, 0],
  ];

  return rows.map((row) => row.map(csvCell).join(',')).join('\n');
}
