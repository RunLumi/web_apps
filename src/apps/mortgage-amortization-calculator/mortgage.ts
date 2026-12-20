export type DownPaymentMode = 'percent' | 'amount';

export type ScheduleViewMode = 'yearly' | 'monthly';

export type TermPreset = 10 | 15 | 20 | 25 | 30;

export const TERM_PRESETS: readonly TermPreset[] = [10, 15, 20, 25, 30];

export const DOWN_PAYMENT_MODES: readonly DownPaymentMode[] = ['percent', 'amount'];

export const PMI_LTV_THRESHOLD = 0.8;

export const LIMITS = {
  minHomePrice: 1_000,
  maxHomePrice: 100_000_000,
  minDownPaymentPct: 0,
  maxDownPaymentPct: 99.99,
  minLoanAmount: 1,
  minAnnualRatePct: 0,
  maxAnnualRatePct: 30,
  minTermYears: 1,
  maxTermYears: 50,
  minStartYear: 1970,
  maxStartYear: 2100,
  minStartMonth: 1,
  maxStartMonth: 12,
  minAnnualPropertyTax: 0,
  maxAnnualPropertyTax: 1_000_000,
  minAnnualInsurance: 0,
  maxAnnualInsurance: 1_000_000,
  minMonthlyHoa: 0,
  maxMonthlyHoa: 100_000,
  minPmiRatePct: 0,
  maxPmiRatePct: 5,
  minExtraMonthlyPrincipal: 0,
  maxExtraMonthlyPrincipal: 1_000_000,
} as const;

export type MortgageInput = {
  homePrice: number;
  downPaymentMode: DownPaymentMode;
  downPaymentValue: number;
  annualRatePct: number;
  termYears: number;
  startYear: number;
  startMonth: number;
  annualPropertyTax: number;
  annualInsurance: number;
  monthlyHoa: number;
  pmiRatePct: number;
  extraMonthlyPrincipal: number;
};

export const DEFAULT_INPUT: MortgageInput = {
  homePrice: 400_000,
  downPaymentMode: 'percent',
  downPaymentValue: 20,
  annualRatePct: 6.5,
  termYears: 30,
  startYear: 2026,
  startMonth: 1,
  annualPropertyTax: 4_800,
  annualInsurance: 1_500,
  monthlyHoa: 150,
  pmiRatePct: 0.5,
  extraMonthlyPrincipal: 0,
};

export type MortgageErrorCode =
  | 'invalidNumber'
  | 'invalidDownPaymentMode'
  | 'homePriceRange'
  | 'downPaymentRange'
  | 'loanAmountPositive'
  | 'annualRateRange'
  | 'termYearsRange'
  | 'startYearRange'
  | 'startMonthRange'
  | 'annualPropertyTaxRange'
  | 'annualInsuranceRange'
  | 'monthlyHoaRange'
  | 'pmiRateRange'
  | 'extraMonthlyPrincipalRange';

export type MortgageResult<T> = { ok: true; data: T } | { ok: false; error: MortgageErrorCode };

export type MonthlyAmortizationRow = {
  month: number;
  loanYear: number;
  calendarYear: number;
  calendarMonth: number;
  beginningBalance: number;
  paymentPI: number;
  scheduledPrincipal: number;
  extraPrincipal: number;
  principal: number;
  interest: number;
  propertyTax: number;
  insurance: number;
  pmi: number;
  hoa: number;
  totalPayment: number;
  endingBalance: number;
  cumulativePrincipal: number;
  cumulativeInterest: number;
  cumulativePmi: number;
  cumulativeTax: number;
  cumulativeInsurance: number;
  cumulativeHoa: number;
  cumulativeTotalPaid: number;
  ltvPct: number;
  isPmiDropOff: boolean;
};

export type YearlyAmortizationRow = {
  year: number;
  startCalendarYear: number;
  startCalendarMonth: number;
  endCalendarYear: number;
  endCalendarMonth: number;
  monthsCount: number;
  beginningBalance: number;
  scheduledPrincipal: number;
  extraPrincipal: number;
  principal: number;
  interest: number;
  propertyTax: number;
  insurance: number;
  pmi: number;
  hoa: number;
  totalPayment: number;
  endingBalance: number;
  cumulativePrincipal: number;
  cumulativeInterest: number;
  cumulativePmi: number;
  ltvPct: number;
  containsPmiDropOff: boolean;
};

export type AmortizationPathSummary = {
  actualMonths: number;
  scheduledMonths: number;
  payoffYear: number;
  payoffMonth: number;
  monthlyPI: number;
  firstMonthTotalPayment: number;
  postPmiMonthlyPayment: number;
  totalPrincipal: number;
  totalInterest: number;
  totalPropertyTax: number;
  totalInsurance: number;
  totalPmi: number;
  totalHoa: number;
  totalLoanCost: number;
  totalAllInCost: number;
  pmiAppliesInitially: boolean;
  initialMonthlyPmi: number;
  pmiMonthsCharged: number;
  pmiDropOffMonth: number | null;
  pmiDropOffYear: number | null;
  pmiDropOffCalendarMonth: number | null;
  monthlySchedule: MonthlyAmortizationRow[];
  yearlySchedule: YearlyAmortizationRow[];
};

export type MortgageBreakdown = {
  principalAndInterest: number;
  propertyTax: number;
  insurance: number;
  pmi: number;
  hoa: number;
  total: number;
};

export type MortgageCalculation = {
  input: MortgageInput;
  homePrice: number;
  downPaymentAmount: number;
  downPaymentPct: number;
  loanAmount: number;
  initialLtvPct: number;
  monthlyPropertyTax: number;
  monthlyInsurance: number;
  monthlyHoa: number;
  initialBreakdown: MortgageBreakdown;
  active: AmortizationPathSummary;
  baseline: AmortizationPathSummary;
  monthsSaved: number;
  interestSaved: number;
  pmiSaved: number;
  loanCostSaved: number;
};

export type DonutSegmentInput = {
  key: string;
  value: number;
  color: string;
};

export type DonutSegmentGeometry = {
  key: string;
  value: number;
  color: string;
  fraction: number;
  dashArray: string;
  dashOffset: number;
};

export type DonutGeometry = {
  size: number;
  cx: number;
  cy: number;
  radius: number;
  strokeWidth: number;
  circumference: number;
  total: number;
  segments: DonutSegmentGeometry[];
};

export type AmortizationChartPoint = {
  month: number;
  x: number;
  yBalance: number;
  yPrincipal: number;
  yInterest: number;
  yBaselineBalance: number | null;
};

export type AmortizationChartGeometry = {
  width: number;
  height: number;
  padLeft: number;
  padRight: number;
  padTop: number;
  padBottom: number;
  plotW: number;
  plotH: number;
  maxVal: number;
  totalMonths: number;
  yTicks: number[];
  xTicks: { month: number; labelYear: number; x: number }[];
  balancePath: string;
  balanceAreaPath: string;
  principalPath: string;
  principalAreaPath: string;
  interestPath: string;
  interestAreaPath: string;
  baselineBalancePath: string | null;
  pmiDropOffX: number | null;
  points: AmortizationChartPoint[];
};

export type AmortizationCsvHeaders = {
  period: string;
  date: string;
  beginningBalance: string;
  principal: string;
  extraPrincipal: string;
  interest: string;
  propertyTax: string;
  insurance: string;
  pmi: string;
  hoa: string;
  totalPayment: string;
  endingBalance: string;
  cumulativeInterest: string;
  ltvPct: string;
};

function roundTo(value: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function addMonths(startYear: number, startMonth: number, offset: number): { year: number; month: number } {
  const zeroIndexed = startYear * 12 + (startMonth - 1) + offset;
  return {
    year: Math.floor(zeroIndexed / 12),
    month: (zeroIndexed % 12) + 1,
  };
}

export function convertDownPayment(
  homePrice: number,
  value: number,
  fromMode: DownPaymentMode,
  toMode: DownPaymentMode,
): number {
  if (fromMode === toMode || !Number.isFinite(homePrice) || homePrice <= 0 || !Number.isFinite(value)) {
    return value;
  }
  if (fromMode === 'percent' && toMode === 'amount') {
    return roundTo((homePrice * value) / 100, 2);
  }
  return roundTo((value / homePrice) * 100, 2);
}

export function monthlyPrincipalAndInterest(
  loanAmount: number,
  annualRatePct: number,
  totalMonths: number,
): number {
  if (loanAmount <= 0 || totalMonths <= 0) return 0;
  if (annualRatePct <= 0) {
    return loanAmount / totalMonths;
  }
  const monthlyRate = annualRatePct / 100 / 12;
  const factor = Math.pow(1 + monthlyRate, totalMonths);
  return loanAmount * ((monthlyRate * factor) / (factor - 1));
}

function validateInput(
  input: MortgageInput,
): MortgageResult<{
  clean: MortgageInput;
  downPaymentAmount: number;
  downPaymentPct: number;
  loanAmount: number;
}> {
  if (!DOWN_PAYMENT_MODES.includes(input.downPaymentMode)) {
    return { ok: false, error: 'invalidDownPaymentMode' };
  }

  const numericFields: number[] = [
    input.homePrice,
    input.downPaymentValue,
    input.annualRatePct,
    input.termYears,
    input.startYear,
    input.startMonth,
    input.annualPropertyTax,
    input.annualInsurance,
    input.monthlyHoa,
    input.pmiRatePct,
    input.extraMonthlyPrincipal,
  ];

  if (!numericFields.every((n) => Number.isFinite(n))) {
    return { ok: false, error: 'invalidNumber' };
  }

  if (input.homePrice < LIMITS.minHomePrice || input.homePrice > LIMITS.maxHomePrice) {
    return { ok: false, error: 'homePriceRange' };
  }

  let downPaymentAmount = 0;
  let downPaymentPct = 0;

  if (input.downPaymentMode === 'percent') {
    if (
      input.downPaymentValue < LIMITS.minDownPaymentPct ||
      input.downPaymentValue > LIMITS.maxDownPaymentPct
    ) {
      return { ok: false, error: 'downPaymentRange' };
    }
    downPaymentPct = input.downPaymentValue;
    downPaymentAmount = (input.homePrice * downPaymentPct) / 100;
  } else {
    if (input.downPaymentValue < 0 || input.downPaymentValue >= input.homePrice) {
      return { ok: false, error: 'downPaymentRange' };
    }
    downPaymentAmount = input.downPaymentValue;
    downPaymentPct = (downPaymentAmount / input.homePrice) * 100;
  }

  const loanAmount = input.homePrice - downPaymentAmount;
  if (loanAmount < LIMITS.minLoanAmount) {
    return { ok: false, error: 'loanAmountPositive' };
  }

  if (input.annualRatePct < LIMITS.minAnnualRatePct || input.annualRatePct > LIMITS.maxAnnualRatePct) {
    return { ok: false, error: 'annualRateRange' };
  }

  if (
    !Number.isInteger(input.termYears) ||
    input.termYears < LIMITS.minTermYears ||
    input.termYears > LIMITS.maxTermYears
  ) {
    return { ok: false, error: 'termYearsRange' };
  }

  if (
    !Number.isInteger(input.startYear) ||
    input.startYear < LIMITS.minStartYear ||
    input.startYear > LIMITS.maxStartYear
  ) {
    return { ok: false, error: 'startYearRange' };
  }

  if (
    !Number.isInteger(input.startMonth) ||
    input.startMonth < LIMITS.minStartMonth ||
    input.startMonth > LIMITS.maxStartMonth
  ) {
    return { ok: false, error: 'startMonthRange' };
  }

  if (
    input.annualPropertyTax < LIMITS.minAnnualPropertyTax ||
    input.annualPropertyTax > LIMITS.maxAnnualPropertyTax
  ) {
    return { ok: false, error: 'annualPropertyTaxRange' };
  }

  if (
    input.annualInsurance < LIMITS.minAnnualInsurance ||
    input.annualInsurance > LIMITS.maxAnnualInsurance
  ) {
    return { ok: false, error: 'annualInsuranceRange' };
  }

  if (input.monthlyHoa < LIMITS.minMonthlyHoa || input.monthlyHoa > LIMITS.maxMonthlyHoa) {
    return { ok: false, error: 'monthlyHoaRange' };
  }

  if (input.pmiRatePct < LIMITS.minPmiRatePct || input.pmiRatePct > LIMITS.maxPmiRatePct) {
    return { ok: false, error: 'pmiRateRange' };
  }

  if (
    input.extraMonthlyPrincipal < LIMITS.minExtraMonthlyPrincipal ||
    input.extraMonthlyPrincipal > LIMITS.maxExtraMonthlyPrincipal
  ) {
    return { ok: false, error: 'extraMonthlyPrincipalRange' };
  }

  return {
    ok: true,
    data: {
      clean: { ...input },
      downPaymentAmount,
      downPaymentPct,
      loanAmount,
    },
  };
}

function buildSchedulePath(
  clean: MortgageInput,
  loanAmount: number,
  extraMonthlyPrincipal: number,
): AmortizationPathSummary {
  const scheduledMonths = clean.termYears * 12;
  const monthlyRate = clean.annualRatePct / 100 / 12;
  const monthlyPI = monthlyPrincipalAndInterest(loanAmount, clean.annualRatePct, scheduledMonths);
  const monthlyTax = clean.annualPropertyTax / 12;
  const monthlyInsurance = clean.annualInsurance / 12;
  const monthlyHoa = clean.monthlyHoa;

  const pmiThreshold = clean.homePrice * PMI_LTV_THRESHOLD;
  const pmiAppliesInitially = loanAmount > pmiThreshold + 1e-6 && clean.pmiRatePct > 0;
  const initialMonthlyPmi = pmiAppliesInitially ? (loanAmount * (clean.pmiRatePct / 100)) / 12 : 0;

  let balance = loanAmount;
  let cumulativePrincipal = 0;
  let cumulativeInterest = 0;
  let cumulativePmi = 0;
  let cumulativeTax = 0;
  let cumulativeInsurance = 0;
  let cumulativeHoa = 0;
  let cumulativeTotalPaid = 0;

  let pmiMonthsCharged = 0;
  let pmiDropOffMonth: number | null = null;
  let pmiDropOffYear: number | null = null;
  let pmiDropOffCalendarMonth: number | null = null;

  const monthlySchedule: MonthlyAmortizationRow[] = [];

  for (let month = 1; month <= scheduledMonths; month++) {
    if (balance <= 1e-7) break;

    const beginningBalance = balance;
    const { year: calendarYear, month: calendarMonth } = addMonths(
      clean.startYear,
      clean.startMonth,
      month - 1,
    );

    const interest = monthlyRate === 0 ? 0 : beginningBalance * monthlyRate;
    const scheduledPrincipalRaw = Math.max(0, monthlyPI - interest);
    const scheduledPrincipal = Math.min(beginningBalance, scheduledPrincipalRaw);
    const remainingAfterScheduled = Math.max(0, beginningBalance - scheduledPrincipal);
    const extraPrincipal =
      extraMonthlyPrincipal > 0 ? Math.min(remainingAfterScheduled, extraMonthlyPrincipal) : 0;

    let principal = scheduledPrincipal + extraPrincipal;
    let endingBalance = Math.max(0, beginningBalance - principal);

    // Snap floating-point dust or final scheduled payment residue cleanly to 0
    if (endingBalance < 0.005 || month === scheduledMonths) {
      principal = beginningBalance;
      endingBalance = 0;
    }

    const pmiStillRequired = pmiAppliesInitially && beginningBalance > pmiThreshold + 1e-6;
    const pmi = pmiStillRequired ? initialMonthlyPmi : 0;
    let isPmiDropOff = false;

    if (pmiStillRequired) {
      pmiMonthsCharged += 1;
    } else if (pmiAppliesInitially && pmiDropOffMonth === null) {
      pmiDropOffMonth = month;
      pmiDropOffYear = calendarYear;
      pmiDropOffCalendarMonth = calendarMonth;
      isPmiDropOff = true;
    }

    const paymentPI = interest + principal;
    const totalPayment = paymentPI + monthlyTax + monthlyInsurance + pmi + monthlyHoa;

    cumulativePrincipal += principal;
    cumulativeInterest += interest;
    cumulativePmi += pmi;
    cumulativeTax += monthlyTax;
    cumulativeInsurance += monthlyInsurance;
    cumulativeHoa += monthlyHoa;
    cumulativeTotalPaid += totalPayment;
    balance = endingBalance;

    const ltvPct = (endingBalance / clean.homePrice) * 100;
    const loanYear = Math.ceil(month / 12);

    monthlySchedule.push({
      month,
      loanYear,
      calendarYear,
      calendarMonth,
      beginningBalance,
      paymentPI,
      scheduledPrincipal,
      extraPrincipal,
      principal,
      interest,
      propertyTax: monthlyTax,
      insurance: monthlyInsurance,
      pmi,
      hoa: monthlyHoa,
      totalPayment,
      endingBalance,
      cumulativePrincipal,
      cumulativeInterest,
      cumulativePmi,
      cumulativeTax,
      cumulativeInsurance,
      cumulativeHoa,
      cumulativeTotalPaid,
      ltvPct,
      isPmiDropOff,
    });
  }

  const yearlySchedule: YearlyAmortizationRow[] = [];
  for (const row of monthlySchedule) {
    const existing = yearlySchedule[row.loanYear - 1];
    if (!existing) {
      yearlySchedule.push({
        year: row.loanYear,
        startCalendarYear: row.calendarYear,
        startCalendarMonth: row.calendarMonth,
        endCalendarYear: row.calendarYear,
        endCalendarMonth: row.calendarMonth,
        monthsCount: 1,
        beginningBalance: row.beginningBalance,
        scheduledPrincipal: row.scheduledPrincipal,
        extraPrincipal: row.extraPrincipal,
        principal: row.principal,
        interest: row.interest,
        propertyTax: row.propertyTax,
        insurance: row.insurance,
        pmi: row.pmi,
        hoa: row.hoa,
        totalPayment: row.totalPayment,
        endingBalance: row.endingBalance,
        cumulativePrincipal: row.cumulativePrincipal,
        cumulativeInterest: row.cumulativeInterest,
        cumulativePmi: row.cumulativePmi,
        ltvPct: row.ltvPct,
        containsPmiDropOff: row.isPmiDropOff,
      });
    } else {
      existing.endCalendarYear = row.calendarYear;
      existing.endCalendarMonth = row.calendarMonth;
      existing.monthsCount += 1;
      existing.scheduledPrincipal += row.scheduledPrincipal;
      existing.extraPrincipal += row.extraPrincipal;
      existing.principal += row.principal;
      existing.interest += row.interest;
      existing.propertyTax += row.propertyTax;
      existing.insurance += row.insurance;
      existing.pmi += row.pmi;
      existing.hoa += row.hoa;
      existing.totalPayment += row.totalPayment;
      existing.endingBalance = row.endingBalance;
      existing.cumulativePrincipal = row.cumulativePrincipal;
      existing.cumulativeInterest = row.cumulativeInterest;
      existing.cumulativePmi = row.cumulativePmi;
      existing.ltvPct = row.ltvPct;
      if (row.isPmiDropOff) existing.containsPmiDropOff = true;
    }
  }

  const lastRow = monthlySchedule[monthlySchedule.length - 1];
  const actualMonths = monthlySchedule.length;
  const payoffYear = lastRow ? lastRow.calendarYear : clean.startYear;
  const payoffMonth = lastRow ? lastRow.calendarMonth : clean.startMonth;
  const firstMonthTotalPayment =
    monthlyPI + monthlyTax + monthlyInsurance + initialMonthlyPmi + monthlyHoa;
  const postPmiMonthlyPayment = monthlyPI + monthlyTax + monthlyInsurance + monthlyHoa;

  return {
    actualMonths,
    scheduledMonths,
    payoffYear,
    payoffMonth,
    monthlyPI,
    firstMonthTotalPayment,
    postPmiMonthlyPayment,
    totalPrincipal: cumulativePrincipal,
    totalInterest: cumulativeInterest,
    totalPropertyTax: cumulativeTax,
    totalInsurance: cumulativeInsurance,
    totalPmi: cumulativePmi,
    totalHoa: cumulativeHoa,
    totalLoanCost: cumulativePrincipal + cumulativeInterest + cumulativePmi,
    totalAllInCost: cumulativeTotalPaid,
    pmiAppliesInitially,
    initialMonthlyPmi,
    pmiMonthsCharged,
    pmiDropOffMonth,
    pmiDropOffYear,
    pmiDropOffCalendarMonth,
    monthlySchedule,
    yearlySchedule,
  };
}

export function calculateMortgage(input: MortgageInput): MortgageResult<MortgageCalculation> {
  const validated = validateInput(input);
  if (!validated.ok) return validated;

  const { clean, downPaymentAmount, downPaymentPct, loanAmount } = validated.data;
  const baseline = buildSchedulePath(clean, loanAmount, 0);
  const active =
    clean.extraMonthlyPrincipal > 0
      ? buildSchedulePath(clean, loanAmount, clean.extraMonthlyPrincipal)
      : baseline;

  const monthlyPropertyTax = clean.annualPropertyTax / 12;
  const monthlyInsurance = clean.annualInsurance / 12;
  const monthlyHoa = clean.monthlyHoa;
  const initialLtvPct = (loanAmount / clean.homePrice) * 100;

  const initialBreakdown: MortgageBreakdown = {
    principalAndInterest: active.monthlyPI,
    propertyTax: monthlyPropertyTax,
    insurance: monthlyInsurance,
    pmi: active.initialMonthlyPmi,
    hoa: monthlyHoa,
    total:
      active.monthlyPI +
      monthlyPropertyTax +
      monthlyInsurance +
      active.initialMonthlyPmi +
      monthlyHoa,
  };

  const monthsSaved = Math.max(0, baseline.actualMonths - active.actualMonths);
  const interestSaved = Math.max(0, baseline.totalInterest - active.totalInterest);
  const pmiSaved = Math.max(0, baseline.totalPmi - active.totalPmi);
  const loanCostSaved = Math.max(0, baseline.totalLoanCost - active.totalLoanCost);

  return {
    ok: true,
    data: {
      input: clean,
      homePrice: clean.homePrice,
      downPaymentAmount,
      downPaymentPct,
      loanAmount,
      initialLtvPct,
      monthlyPropertyTax,
      monthlyInsurance,
      monthlyHoa,
      initialBreakdown,
      active,
      baseline,
      monthsSaved,
      interestSaved,
      pmiSaved,
      loanCostSaved,
    },
  };
}

export function buildDonutGeometry(
  items: readonly DonutSegmentInput[],
  size = 200,
  strokeWidth = 30,
): DonutGeometry {
  const cx = size / 2;
  const cy = size / 2;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const filtered = items.filter((item) => item.value > 0);
  const total = filtered.reduce((acc, item) => acc + item.value, 0);

  let cumulativeOffset = 0;
  const segments: DonutSegmentGeometry[] = filtered.map((item) => {
    const fraction = total > 0 ? item.value / total : 0;
    const segmentLength = fraction * circumference;
    const segment: DonutSegmentGeometry = {
      key: item.key,
      value: item.value,
      color: item.color,
      fraction,
      dashArray: `${segmentLength.toFixed(3)} ${(circumference - segmentLength).toFixed(3)}`,
      dashOffset: -cumulativeOffset,
    };
    cumulativeOffset += segmentLength;
    return segment;
  });

  return {
    size,
    cx,
    cy,
    radius,
    strokeWidth,
    circumference,
    total,
    segments,
  };
}

function niceCeil(value: number): number {
  if (value <= 0) return 100;
  const magnitude = Math.pow(10, Math.floor(Math.log10(value)));
  const normalized = value / magnitude;
  if (normalized <= 1) return magnitude;
  if (normalized <= 2) return 2 * magnitude;
  if (normalized <= 2.5) return 2.5 * magnitude;
  if (normalized <= 5) return 5 * magnitude;
  return 10 * magnitude;
}

function buildLinePath(pts: readonly { x: number; y: number }[]): string {
  if (pts.length === 0) return '';
  return pts
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'}${p.x.toFixed(2)},${p.y.toFixed(2)}`)
    .join(' ');
}

function buildAreaPath(pts: readonly { x: number; y: number }[], baseY: number): string {
  if (pts.length === 0) return '';
  const first = pts[0]!;
  const last = pts[pts.length - 1]!;
  return `${buildLinePath(pts)} L${last.x.toFixed(2)},${baseY.toFixed(2)} L${first.x.toFixed(2)},${baseY.toFixed(2)} Z`;
}

export function buildAmortizationChartGeometry(
  activeRows: readonly MonthlyAmortizationRow[],
  baselineRows: readonly MonthlyAmortizationRow[],
  loanAmount: number,
  pmiDropOffMonth: number | null,
  hasExtraPrincipal: boolean,
): AmortizationChartGeometry {
  const width = 760;
  const height = 310;
  const padLeft = 66;
  const padRight = 22;
  const padTop = 20;
  const padBottom = 42;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;
  const baseY = padTop + plotH;

  const totalMonths = Math.max(1, baselineRows.length, activeRows.length);
  const lastActive = activeRows[activeRows.length - 1];
  const maxInterest = lastActive ? lastActive.cumulativeInterest : 0;
  const maxVal = niceCeil(Math.max(loanAmount, maxInterest));

  const yTickCount = 4;
  const yTicks: number[] = [];
  for (let i = 0; i <= yTickCount; i++) {
    yTicks.push((maxVal * i) / yTickCount);
  }

  const xForMonth = (month: number): number => padLeft + (month / totalMonths) * plotW;
  const yForValue = (val: number): number => padTop + (1 - Math.min(val, maxVal) / maxVal) * plotH;

  const points: AmortizationChartPoint[] = [];

  // Month 0 starting anchor
  points.push({
    month: 0,
    x: xForMonth(0),
    yBalance: yForValue(loanAmount),
    yPrincipal: yForValue(0),
    yInterest: yForValue(0),
    yBaselineBalance: hasExtraPrincipal ? yForValue(loanAmount) : null,
  });

  // Sample evenly (every row if <= 120 months, otherwise quarterly/monthly stride while always keeping the final payoff month)
  const stride = activeRows.length > 180 ? 3 : activeRows.length > 90 ? 2 : 1;

  for (let i = 0; i < activeRows.length; i++) {
    const row = activeRows[i]!;
    const isLast = i === activeRows.length - 1;
    const isDropOff = pmiDropOffMonth !== null && row.month === pmiDropOffMonth;
    if (i % stride !== 0 && !isLast && !isDropOff) continue;

    const baselineRow = baselineRows[i];
    points.push({
      month: row.month,
      x: xForMonth(row.month),
      yBalance: yForValue(row.endingBalance),
      yPrincipal: yForValue(row.cumulativePrincipal),
      yInterest: yForValue(row.cumulativeInterest),
      yBaselineBalance: hasExtraPrincipal && baselineRow ? yForValue(baselineRow.endingBalance) : null,
    });
  }

  const balancePts = points.map((p) => ({ x: p.x, y: p.yBalance }));
  const principalPts = points.map((p) => ({ x: p.x, y: p.yPrincipal }));
  const interestPts = points.map((p) => ({ x: p.x, y: p.yInterest }));

  let baselineBalancePath: string | null = null;
  if (hasExtraPrincipal && baselineRows.length > 0) {
    const bPts: { x: number; y: number }[] = [{ x: xForMonth(0), y: yForValue(loanAmount) }];
    const bStride = baselineRows.length > 180 ? 3 : baselineRows.length > 90 ? 2 : 1;
    for (let i = 0; i < baselineRows.length; i++) {
      const isLast = i === baselineRows.length - 1;
      if (i % bStride !== 0 && !isLast) continue;
      const row = baselineRows[i]!;
      bPts.push({ x: xForMonth(row.month), y: yForValue(row.endingBalance) });
    }
    baselineBalancePath = buildLinePath(bPts);
  }

  const totalYears = Math.ceil(totalMonths / 12);
  const yearStep = totalYears <= 6 ? 1 : totalYears <= 12 ? 2 : totalYears <= 24 ? 4 : 5;
  const xTicks: { month: number; labelYear: number; x: number }[] = [];
  for (let yr = 0; yr <= totalYears; yr += yearStep) {
    const m = Math.min(yr * 12, totalMonths);
    xTicks.push({ month: m, labelYear: yr, x: xForMonth(m) });
  }
  const lastTick = xTicks[xTicks.length - 1];
  if (!lastTick || lastTick.month < totalMonths) {
    xTicks.push({ month: totalMonths, labelYear: totalYears, x: xForMonth(totalMonths) });
  }

  const pmiDropOffX =
    pmiDropOffMonth !== null && pmiDropOffMonth > 0 && pmiDropOffMonth <= totalMonths
      ? xForMonth(pmiDropOffMonth)
      : null;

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
    totalMonths,
    yTicks,
    xTicks,
    balancePath: buildLinePath(balancePts),
    balanceAreaPath: buildAreaPath(balancePts, baseY),
    principalPath: buildLinePath(principalPts),
    principalAreaPath: buildAreaPath(principalPts, baseY),
    interestPath: buildLinePath(interestPts),
    interestAreaPath: buildAreaPath(interestPts, baseY),
    baselineBalancePath,
    pmiDropOffX,
    points,
  };
}

export function sanitizeCsvCell(value: string | number): string {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return '';
    return String(value);
  }
  const str = String(value);
  const needsFormulaGuard = /^[=+\-@\t\r]/.test(str);
  const safe = needsFormulaGuard ? `'${str}` : str;
  if (safe.includes('"') || safe.includes(',') || safe.includes('\n') || safe.includes('\r')) {
    return `"${safe.replaceAll('"', '""')}"`;
  }
  return safe;
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

export function buildAmortizationCsv(
  mode: ScheduleViewMode,
  monthlyRows: readonly MonthlyAmortizationRow[],
  yearlyRows: readonly YearlyAmortizationRow[],
  headers: AmortizationCsvHeaders,
): string {
  const headerLine = [
    headers.period,
    headers.date,
    headers.beginningBalance,
    headers.principal,
    headers.extraPrincipal,
    headers.interest,
    headers.propertyTax,
    headers.insurance,
    headers.pmi,
    headers.hoa,
    headers.totalPayment,
    headers.endingBalance,
    headers.cumulativeInterest,
    headers.ltvPct,
  ]
    .map(sanitizeCsvCell)
    .join(',');

  const fmt2 = (val: number): string => roundTo(val, 2).toFixed(2);

  const lines =
    mode === 'yearly'
      ? yearlyRows.map((row) => {
          const dateRange =
            row.startCalendarYear === row.endCalendarYear
              ? `${row.startCalendarYear}`
              : `${row.startCalendarYear}-${row.endCalendarYear}`;
          return [
            row.year,
            dateRange,
            fmt2(row.beginningBalance),
            fmt2(row.principal),
            fmt2(row.extraPrincipal),
            fmt2(row.interest),
            fmt2(row.propertyTax),
            fmt2(row.insurance),
            fmt2(row.pmi),
            fmt2(row.hoa),
            fmt2(row.totalPayment),
            fmt2(row.endingBalance),
            fmt2(row.cumulativeInterest),
            fmt2(row.ltvPct),
          ]
            .map(sanitizeCsvCell)
            .join(',');
        })
      : monthlyRows.map((row) =>
          [
            row.month,
            `${row.calendarYear}-${pad2(row.calendarMonth)}`,
            fmt2(row.beginningBalance),
            fmt2(row.principal),
            fmt2(row.extraPrincipal),
            fmt2(row.interest),
            fmt2(row.propertyTax),
            fmt2(row.insurance),
            fmt2(row.pmi),
            fmt2(row.hoa),
            fmt2(row.totalPayment),
            fmt2(row.endingBalance),
            fmt2(row.cumulativeInterest),
            fmt2(row.ltvPct),
          ]
            .map(sanitizeCsvCell)
            .join(','),
        );

  return [headerLine, ...lines].join('\r\n');
}
