export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'VND' | 'CAD' | 'AUD' | 'SGD';

export type PresetId = 'plg' | 'smb' | 'mid-market' | 'enterprise';

export type SpendPeriod = 'monthly' | 'quarterly';

export type CacMode = 'blended' | 'direct';

export type LtvBasis = 'classic' | 'capped';

export type LtvCacGrade = 'underwater' | 'needs-work' | 'healthy' | 'under-investing';

export type PaybackGrade = 'efficient' | 'acceptable' | 'long' | 'unrecovered';

export type MagicNumberGrade = 'inefficient' | 'developing' | 'efficient' | 'high-efficiency';

export type CurrencyConfig = {
  code: CurrencyCode;
  symbol: string;
  decimals: number;
};

export const CURRENCIES: Record<CurrencyCode, CurrencyConfig> = {
  USD: { code: 'USD', symbol: '$', decimals: 2 },
  EUR: { code: 'EUR', symbol: '€', decimals: 2 },
  GBP: { code: 'GBP', symbol: '£', decimals: 2 },
  VND: { code: 'VND', symbol: '₫', decimals: 0 },
  CAD: { code: 'CAD', symbol: 'CA$', decimals: 2 },
  AUD: { code: 'AUD', symbol: 'A$', decimals: 2 },
  SGD: { code: 'SGD', symbol: 'S$', decimals: 2 },
};

export const CURRENCY_ORDER: readonly CurrencyCode[] = [
  'USD',
  'EUR',
  'GBP',
  'VND',
  'CAD',
  'AUD',
  'SGD',
];

export type SaasLtvInput = {
  arpu: number;
  grossMarginPct: number;
  monthlyLogoChurnPct: number;
  monthlyExpansionPct: number;
  spendPeriod: SpendPeriod;
  smSpend: number;
  newCustomers: number;
  cacMode: CacMode;
  directCac: number;
  ltvBasis: LtvBasis;
  lifetimeCapMonths: number;
  annualDiscountRatePct: number;
  enableMagicNumber: boolean;
  periodNetNewArr: number;
  priorPeriodSmSpend: number;
};

export const PRESETS: Record<PresetId, SaasLtvInput> = {
  plg: {
    arpu: 49,
    grossMarginPct: 85,
    monthlyLogoChurnPct: 3.0,
    monthlyExpansionPct: 2.0,
    spendPeriod: 'monthly',
    smSpend: 24000,
    newCustomers: 120,
    cacMode: 'blended',
    directCac: 200,
    ltvBasis: 'capped',
    lifetimeCapMonths: 36,
    annualDiscountRatePct: 10,
    enableMagicNumber: true,
    periodNetNewArr: 26000,
    priorPeriodSmSpend: 22000,
  },
  smb: {
    arpu: 200,
    grossMarginPct: 80,
    monthlyLogoChurnPct: 2.5,
    monthlyExpansionPct: 2.0,
    spendPeriod: 'monthly',
    smSpend: 80000,
    newCustomers: 50,
    cacMode: 'blended',
    directCac: 1600,
    ltvBasis: 'classic',
    lifetimeCapMonths: 36,
    annualDiscountRatePct: 10,
    enableMagicNumber: true,
    periodNetNewArr: 72000,
    priorPeriodSmSpend: 80000,
  },
  'mid-market': {
    arpu: 1200,
    grossMarginPct: 78,
    monthlyLogoChurnPct: 1.4,
    monthlyExpansionPct: 2.2,
    spendPeriod: 'quarterly',
    smSpend: 450000,
    newCustomers: 45,
    cacMode: 'blended',
    directCac: 10000,
    ltvBasis: 'capped',
    lifetimeCapMonths: 48,
    annualDiscountRatePct: 10,
    enableMagicNumber: true,
    periodNetNewArr: 420000,
    priorPeriodSmSpend: 420000,
  },
  enterprise: {
    arpu: 5500,
    grossMarginPct: 75,
    monthlyLogoChurnPct: 0.7,
    monthlyExpansionPct: 2.0,
    spendPeriod: 'quarterly',
    smSpend: 1650000,
    newCustomers: 30,
    cacMode: 'blended',
    directCac: 55000,
    ltvBasis: 'capped',
    lifetimeCapMonths: 60,
    annualDiscountRatePct: 10,
    enableMagicNumber: true,
    periodNetNewArr: 1450000,
    priorPeriodSmSpend: 1550000,
  },
};

export const PRESET_ORDER: readonly PresetId[] = [
  'plg',
  'smb',
  'mid-market',
  'enterprise',
];

export const DEFAULT_PRESET: PresetId = 'smb';
export const DEFAULT_INPUT: SaasLtvInput = PRESETS[DEFAULT_PRESET];

export const SENSITIVITY_CHURN_RATES: readonly number[] = [
  0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 4.0, 5.0, 7.5, 10.0,
];

export const CHART_HORIZON_MONTHS = 36;
export const MAX_PAYBACK_SEARCH_MONTHS = 120;

export type ValidationErrorKey =
  | 'errArpu'
  | 'errGrossMarginPct'
  | 'errMonthlyLogoChurnPct'
  | 'errMonthlyExpansionPct'
  | 'errSmSpend'
  | 'errNewCustomers'
  | 'errDirectCac'
  | 'errLifetimeCapMonths'
  | 'errAnnualDiscountRatePct'
  | 'errPeriodNetNewArr'
  | 'errPriorPeriodSmSpend';

export function validateInput(input: SaasLtvInput): ValidationErrorKey[] {
  const errors: ValidationErrorKey[] = [];

  if (!Number.isFinite(input.arpu) || input.arpu <= 0 || input.arpu > 1_000_000_000) {
    errors.push('errArpu');
  }
  if (!Number.isFinite(input.grossMarginPct) || input.grossMarginPct <= 0 || input.grossMarginPct > 100) {
    errors.push('errGrossMarginPct');
  }
  if (
    !Number.isFinite(input.monthlyLogoChurnPct) ||
    input.monthlyLogoChurnPct < 0 ||
    input.monthlyLogoChurnPct > 50
  ) {
    errors.push('errMonthlyLogoChurnPct');
  }
  if (
    !Number.isFinite(input.monthlyExpansionPct) ||
    input.monthlyExpansionPct < 0 ||
    input.monthlyExpansionPct > 50
  ) {
    errors.push('errMonthlyExpansionPct');
  }

  if (input.cacMode === 'blended') {
    if (!Number.isFinite(input.smSpend) || input.smSpend < 0 || input.smSpend > 100_000_000_000) {
      errors.push('errSmSpend');
    }
    if (!Number.isFinite(input.newCustomers) || input.newCustomers <= 0 || input.newCustomers > 10_000_000) {
      errors.push('errNewCustomers');
    }
  } else {
    if (!Number.isFinite(input.directCac) || input.directCac < 0 || input.directCac > 1_000_000_000) {
      errors.push('errDirectCac');
    }
  }

  if (
    !Number.isFinite(input.lifetimeCapMonths) ||
    !Number.isInteger(input.lifetimeCapMonths) ||
    input.lifetimeCapMonths < 1 ||
    input.lifetimeCapMonths > 120
  ) {
    errors.push('errLifetimeCapMonths');
  }
  if (
    !Number.isFinite(input.annualDiscountRatePct) ||
    input.annualDiscountRatePct < 0 ||
    input.annualDiscountRatePct > 50
  ) {
    errors.push('errAnnualDiscountRatePct');
  }

  if (input.enableMagicNumber) {
    if (
      !Number.isFinite(input.periodNetNewArr) ||
      input.periodNetNewArr < -100_000_000_000 ||
      input.periodNetNewArr > 100_000_000_000
    ) {
      errors.push('errPeriodNetNewArr');
    }
    if (
      !Number.isFinite(input.priorPeriodSmSpend) ||
      input.priorPeriodSmSpend <= 0 ||
      input.priorPeriodSmSpend > 100_000_000_000
    ) {
      errors.push('errPriorPeriodSmSpend');
    }
  }

  return errors;
}

export type CohortPoint = {
  month: number;
  logoSurvivalFraction: number;
  nrrFraction: number;
  monthlyGrossProfit: number;
  cumulativeGrossProfit: number;
  cumulativeSimpleGrossProfit: number;
  netCashVsCac: number;
  paybackPct: number | null;
};

export type SensitivityRow = {
  churnPct: number;
  avgLifetimeMonths: number;
  nrr12Fraction: number;
  classicLtv: number;
  classicLtvCac: number | null;
  cappedLtv: number;
  cappedLtvCac: number | null;
  cohortPaybackMonths: number | null;
  activeGrade: LtvCacGrade | null;
  isCurrent: boolean;
};

export type SaasLtvResult = {
  monthlyGrossProfit: number;
  cac: number;
  effectiveCustomersForCohort: number;
  monthlyRetentionFactor: number;
  monthlyNetMrrChurnFraction: number;
  annualizedLogoChurnFraction: number;
  nrr12Fraction: number;
  avgLifetimeMonths: number | null;
  classicLtv: number | null;
  cappedLogoLtv: number;
  cappedExpansionLtv: number;
  primaryLtv: number | null;
  primaryLtvCac: number | null;
  classicLtvCac: number | null;
  cappedExpansionLtvCac: number | null;
  ltvCacGrade: LtvCacGrade | null;
  simplePaybackMonths: number | null;
  cohortPaybackMonths: number | null;
  paybackGrade: PaybackGrade;
  year1GrossProfitPerCustomer: number;
  firstYearNetCashPerCustomer: number;
  firstYearNetCashTotalCohort: number;
  magicNumber: number | null;
  magicNumberGrade: MagicNumberGrade | null;
  cohortSeries: CohortPoint[];
  sensitivity: SensitivityRow[];
  grossNewArrForPeriod: number;
  effectiveMonthlyDiscountRate: number;
  breakEvenMonthForChart: number | null;
};

export function classifyLtvCac(ratio: number | null): LtvCacGrade | null {
  if (ratio === null || !Number.isFinite(ratio)) return null;
  if (ratio < 1) return 'underwater';
  if (ratio < 3) return 'needs-work';
  if (ratio <= 5) return 'healthy';
  return 'under-investing';
}

export function classifyPayback(months: number | null): PaybackGrade {
  if (months === null || !Number.isFinite(months)) return 'unrecovered';
  if (months <= 12) return 'efficient';
  if (months <= 18) return 'acceptable';
  return 'long';
}

export function classifyMagicNumber(magicNumber: number | null): MagicNumberGrade | null {
  if (magicNumber === null || !Number.isFinite(magicNumber)) return null;
  if (magicNumber < 0.5) return 'inefficient';
  if (magicNumber < 0.75) return 'developing';
  if (magicNumber <= 1.0) return 'efficient';
  return 'high-efficiency';
}

function computeCappedLtv(
  monthlyGrossProfit: number,
  retentionFactor: number,
  monthlyDiscountRate: number,
  capMonths: number,
): number {
  let sum = 0;
  let weight = 1;
  const discountBase = 1 + monthlyDiscountRate;
  let discountFactor = 1;

  for (let m = 0; m < capMonths; m++) {
    sum += (monthlyGrossProfit * weight) / discountFactor;
    weight *= retentionFactor;
    discountFactor *= discountBase;
  }
  return sum;
}

function findCohortPaybackMonths(
  cac: number,
  monthlyGrossProfit: number,
  retentionFactor: number,
): number | null {
  if (cac <= 0) return 0;
  if (monthlyGrossProfit <= 0) return null;

  let cumulative = 0;
  let factor = 1;

  for (let m = 1; m <= MAX_PAYBACK_SEARCH_MONTHS; m++) {
    const gp = monthlyGrossProfit * factor;
    const prev = cumulative;
    cumulative += gp;
    if (cumulative >= cac) {
      const needed = cac - prev;
      const frac = gp > 0 ? needed / gp : 0;
      return m - 1 + frac;
    }
    factor *= retentionFactor;
  }
  return null;
}

export function calculateSaasLtv(input: SaasLtvInput): SaasLtvResult {
  const gm = input.grossMarginPct / 100;
  const churn = input.monthlyLogoChurnPct / 100;
  const expansion = input.monthlyExpansionPct / 100;
  const annualDiscount = input.annualDiscountRatePct / 100;
  const monthlyDiscountRate = Math.pow(1 + annualDiscount, 1 / 12) - 1;

  const monthlyGrossProfit = input.arpu * gm;
  const cac = input.cacMode === 'blended' ? input.smSpend / input.newCustomers : input.directCac;
  const effectiveCustomersForCohort = input.cacMode === 'blended' ? input.newCustomers : 1;

  const logoSurvivalBase = 1 - churn;
  const monthlyRetentionFactor = logoSurvivalBase * (1 + expansion);
  const monthlyNetMrrChurnFraction = 1 - monthlyRetentionFactor;
  const annualizedLogoChurnFraction = 1 - Math.pow(logoSurvivalBase, 12);
  const nrr12Fraction = Math.pow(monthlyRetentionFactor, 12);

  const avgLifetimeMonths = churn > 0 ? 1 / churn : null;
  const classicLtv = churn > 0 ? monthlyGrossProfit / churn : null;
  const cappedLogoLtv = computeCappedLtv(
    monthlyGrossProfit,
    logoSurvivalBase,
    monthlyDiscountRate,
    input.lifetimeCapMonths,
  );
  const cappedExpansionLtv = computeCappedLtv(
    monthlyGrossProfit,
    monthlyRetentionFactor,
    monthlyDiscountRate,
    input.lifetimeCapMonths,
  );

  const classicLtvCac =
    classicLtv !== null && cac > 0 ? classicLtv / cac : null;
  const cappedExpansionLtvCac = cac > 0 ? cappedExpansionLtv / cac : null;

  const primaryLtv =
    input.ltvBasis === 'classic'
      ? classicLtv
      : cappedExpansionLtv;
  const primaryLtvCac =
    input.ltvBasis === 'classic'
      ? classicLtvCac
      : cappedExpansionLtvCac;

  const ltvCacGrade = classifyLtvCac(primaryLtvCac);

  const simplePaybackMonths =
    cac <= 0 ? 0 : monthlyGrossProfit > 0 ? cac / monthlyGrossProfit : null;
  const cohortPaybackMonths = findCohortPaybackMonths(
    cac,
    monthlyGrossProfit,
    monthlyRetentionFactor,
  );
  const paybackGrade = classifyPayback(cohortPaybackMonths ?? simplePaybackMonths);

  const cohortSeries: CohortPoint[] = [];
  let cumulativeGp = 0;
  for (let m = 0; m <= CHART_HORIZON_MONTHS; m++) {
    const logoSurvivalFraction = Math.pow(logoSurvivalBase, m);
    const nrrFraction = Math.pow(monthlyRetentionFactor, m);
    const gpThisMonth = m === 0 ? 0 : monthlyGrossProfit * Math.pow(monthlyRetentionFactor, m - 1);
    if (m > 0) {
      cumulativeGp += gpThisMonth;
    }
    const simpleCum = m * monthlyGrossProfit;
    cohortSeries.push({
      month: m,
      logoSurvivalFraction,
      nrrFraction,
      monthlyGrossProfit: m === 0 ? monthlyGrossProfit : monthlyGrossProfit * nrrFraction,
      cumulativeGrossProfit: cumulativeGp,
      cumulativeSimpleGrossProfit: simpleCum,
      netCashVsCac: cumulativeGp - cac,
      paybackPct: cac > 0 ? cumulativeGp / cac : null,
    });
  }

  const month12 = cohortSeries[12];
  const year1GrossProfitPerCustomer = month12 ? month12.cumulativeGrossProfit : 0;
  const firstYearNetCashPerCustomer = year1GrossProfitPerCustomer - cac;
  const firstYearNetCashTotalCohort = firstYearNetCashPerCustomer * effectiveCustomersForCohort;

  const magicNumber =
    input.enableMagicNumber && input.priorPeriodSmSpend > 0
      ? input.periodNetNewArr / input.priorPeriodSmSpend
      : null;
  const magicNumberGrade = classifyMagicNumber(magicNumber);

  const grossNewArrForPeriod =
    input.cacMode === 'blended'
      ? input.newCustomers * input.arpu * 12
      : input.arpu * 12;

  const closestChurnIndex = SENSITIVITY_CHURN_RATES.reduce((bestIdx, rate, idx) => {
    const bestDiff = Math.abs(SENSITIVITY_CHURN_RATES[bestIdx] - input.monthlyLogoChurnPct);
    const currDiff = Math.abs(rate - input.monthlyLogoChurnPct);
    return currDiff < bestDiff ? idx : bestIdx;
  }, 0);

  const sensitivity: SensitivityRow[] = SENSITIVITY_CHURN_RATES.map((churnPct, idx) => {
    const c = churnPct / 100;
    const base = 1 - c;
    const retFactor = base * (1 + expansion);
    const nrr12 = Math.pow(retFactor, 12);
    const classic = monthlyGrossProfit / c;
    const capped = computeCappedLtv(
      monthlyGrossProfit,
      retFactor,
      monthlyDiscountRate,
      input.lifetimeCapMonths,
    );
    const classicRatio = cac > 0 ? classic / cac : null;
    const cappedRatio = cac > 0 ? capped / cac : null;
    const activeRatio = input.ltvBasis === 'classic' ? classicRatio : cappedRatio;
    return {
      churnPct,
      avgLifetimeMonths: 1 / c,
      nrr12Fraction: nrr12,
      classicLtv: classic,
      classicLtvCac: classicRatio,
      cappedLtv: capped,
      cappedLtvCac: cappedRatio,
      cohortPaybackMonths: findCohortPaybackMonths(cac, monthlyGrossProfit, retFactor),
      activeGrade: classifyLtvCac(activeRatio),
      isCurrent: idx === closestChurnIndex && Math.abs(churnPct - input.monthlyLogoChurnPct) <= 0.35,
    };
  });

  const breakEvenMonthForChart =
    cohortPaybackMonths !== null && cohortPaybackMonths <= CHART_HORIZON_MONTHS
      ? cohortPaybackMonths
      : null;

  return {
    monthlyGrossProfit,
    cac,
    effectiveCustomersForCohort,
    monthlyRetentionFactor,
    monthlyNetMrrChurnFraction,
    annualizedLogoChurnFraction,
    nrr12Fraction,
    avgLifetimeMonths,
    classicLtv,
    cappedLogoLtv,
    cappedExpansionLtv,
    primaryLtv,
    primaryLtvCac,
    classicLtvCac,
    cappedExpansionLtvCac,
    ltvCacGrade,
    simplePaybackMonths,
    cohortPaybackMonths,
    paybackGrade,
    year1GrossProfitPerCustomer,
    firstYearNetCashPerCustomer,
    firstYearNetCashTotalCohort,
    magicNumber,
    magicNumberGrade,
    cohortSeries,
    sensitivity,
    grossNewArrForPeriod,
    effectiveMonthlyDiscountRate: monthlyDiscountRate,
    breakEvenMonthForChart,
  };
}

export type ReportLabels = {
  title: string;
  sectionAssumptions: string;
  sectionKpis: string;
  sectionCohort: string;
  sectionSensitivity: string;
  presetName: string;
  currency: string;
  arpu: string;
  grossMargin: string;
  monthlyLogoChurn: string;
  monthlyExpansion: string;
  cac: string;
  ltvBasis: string;
  ltvBasisLabel: string;
  classicLtv: string;
  cappedLtv: string;
  ltvCacRatio: string;
  gradeLabel: string;
  simplePayback: string;
  cohortPayback: string;
  nrr12: string;
  avgLifetime: string;
  year1NetCash: string;
  year1NetCashTotal: string;
  magicNumber: string;
  magicNumberGrade: string;
  month: string;
  logoSurvival: string;
  nrrPct: string;
  monthlyGp: string;
  cumulativeGp: string;
  netCashVsCac: string;
  churnRate: string;
  unlimited: string;
  unrecovered: string;
  monthsUnit: string;
};

function csvEscape(value: string | number): string {
  const s = String(value);
  if (/[",\r\n]/.test(s)) {
    return `"${s.replaceAll('"', '""')}"`;
  }
  return s;
}

export function buildSummaryText(
  input: SaasLtvInput,
  result: SaasLtvResult,
  currency: CurrencyCode,
  labels: ReportLabels,
): string {
  const fmtC = (v: number | null) =>
    v === null ? labels.unlimited : `${currency} ${v.toFixed(CURRENCIES[currency].decimals)}`;
  const fmtP = (f: number) => `${(f * 100).toFixed(1)}%`;
  const fmtR = (r: number | null) => (r === null ? '—' : `${r.toFixed(2)}x`);
  const fmtM = (m: number | null) =>
    m === null ? labels.unrecovered : `${m.toFixed(1)} ${labels.monthsUnit}`;

  const lines: string[] = [
    labels.title,
    `========================================`,
    `${labels.presetName} | ${labels.currency}: ${currency}`,
    `${labels.arpu}: ${fmtC(input.arpu)} | ${labels.grossMargin}: ${input.grossMarginPct.toFixed(1)}%`,
    `${labels.monthlyLogoChurn}: ${input.monthlyLogoChurnPct.toFixed(2)}% | ${labels.monthlyExpansion}: ${input.monthlyExpansionPct.toFixed(2)}%`,
    `${labels.ltvBasis}: ${labels.ltvBasisLabel}`,
    ``,
    labels.sectionKpis,
    `- ${labels.cac}: ${fmtC(result.cac)}`,
    `- ${labels.classicLtv}: ${fmtC(result.classicLtv)}`,
    `- ${labels.cappedLtv} (${input.lifetimeCapMonths}m, ${input.annualDiscountRatePct}%): ${fmtC(result.cappedExpansionLtv)}`,
    `- ${labels.ltvCacRatio}: ${fmtR(result.primaryLtvCac)} (${labels.gradeLabel})`,
    `- ${labels.simplePayback}: ${fmtM(result.simplePaybackMonths)}`,
    `- ${labels.cohortPayback}: ${fmtM(result.cohortPaybackMonths)}`,
    `- ${labels.avgLifetime}: ${result.avgLifetimeMonths === null ? labels.unlimited : `${result.avgLifetimeMonths.toFixed(1)} ${labels.monthsUnit}`}`,
    `- ${labels.nrr12}: ${fmtP(result.nrr12Fraction)}`,
    `- ${labels.year1NetCash}: ${fmtC(result.firstYearNetCashPerCustomer)}`,
  ];

  if (input.cacMode === 'blended') {
    lines.push(`- ${labels.year1NetCashTotal}: ${fmtC(result.firstYearNetCashTotalCohort)}`);
  }
  if (result.magicNumber !== null) {
    lines.push(
      `- ${labels.magicNumber}: ${result.magicNumber.toFixed(2)} (${labels.magicNumberGrade})`,
    );
  }
  return lines.join('\n');
}

export function buildCsvReport(
  input: SaasLtvInput,
  result: SaasLtvResult,
  currency: CurrencyCode,
  labels: ReportLabels,
): string {
  const dec = CURRENCIES[currency].decimals;
  const rows: string[][] = [
    [labels.title],
    [],
    [labels.sectionAssumptions],
    [labels.currency, currency],
    [labels.arpu, input.arpu.toFixed(dec)],
    [labels.grossMargin, `${input.grossMarginPct.toFixed(2)}%`],
    [labels.monthlyLogoChurn, `${input.monthlyLogoChurnPct.toFixed(2)}%`],
    [labels.monthlyExpansion, `${input.monthlyExpansionPct.toFixed(2)}%`],
    [labels.cac, result.cac.toFixed(dec)],
    [labels.ltvBasis, labels.ltvBasisLabel],
    [],
    [labels.sectionKpis],
    [labels.classicLtv, result.classicLtv === null ? labels.unlimited : result.classicLtv.toFixed(dec)],
    [labels.cappedLtv, result.cappedExpansionLtv.toFixed(dec)],
    [labels.ltvCacRatio, result.primaryLtvCac === null ? '' : result.primaryLtvCac.toFixed(2)],
    [labels.simplePayback, result.simplePaybackMonths === null ? '' : result.simplePaybackMonths.toFixed(2)],
    [labels.cohortPayback, result.cohortPaybackMonths === null ? '' : result.cohortPaybackMonths.toFixed(2)],
    [labels.nrr12, `${(result.nrr12Fraction * 100).toFixed(2)}%`],
    [labels.year1NetCash, result.firstYearNetCashPerCustomer.toFixed(dec)],
    [labels.magicNumber, result.magicNumber === null ? '' : result.magicNumber.toFixed(2)],
    [],
    [labels.sectionCohort],
    [
      labels.month,
      labels.logoSurvival,
      labels.nrrPct,
      labels.monthlyGp,
      labels.cumulativeGp,
      labels.netCashVsCac,
    ],
  ];

  for (const pt of result.cohortSeries) {
    rows.push([
      String(pt.month),
      `${(pt.logoSurvivalFraction * 100).toFixed(2)}%`,
      `${(pt.nrrFraction * 100).toFixed(2)}%`,
      pt.monthlyGrossProfit.toFixed(dec),
      pt.cumulativeGrossProfit.toFixed(dec),
      pt.netCashVsCac.toFixed(dec),
    ]);
  }

  rows.push([]);
  rows.push([labels.sectionSensitivity]);
  rows.push([
    labels.churnRate,
    labels.avgLifetime,
    labels.nrr12,
    labels.classicLtv,
    `${labels.classicLtv} : CAC`,
    labels.cappedLtv,
    `${labels.cappedLtv} : CAC`,
    labels.cohortPayback,
  ]);

  for (const r of result.sensitivity) {
    rows.push([
      `${r.churnPct.toFixed(1)}%`,
      r.avgLifetimeMonths.toFixed(1),
      `${(r.nrr12Fraction * 100).toFixed(1)}%`,
      r.classicLtv.toFixed(dec),
      r.classicLtvCac === null ? '' : r.classicLtvCac.toFixed(2),
      r.cappedLtv.toFixed(dec),
      r.cappedLtvCac === null ? '' : r.cappedLtvCac.toFixed(2),
      r.cohortPaybackMonths === null ? '' : r.cohortPaybackMonths.toFixed(1),
    ]);
  }

  return rows.map((row) => row.map(csvEscape).join(',')).join('\r\n');
}
