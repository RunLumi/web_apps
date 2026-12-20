export type ChartMode = 'wealth' | 'costs';

export type Winner = 'buy' | 'rent' | 'tie';

export const HORIZON_PRESETS: readonly number[] = [5, 7, 10, 15, 20, 30];

export const LIMITS = {
  minHorizonYears: 1,
  maxHorizonYears: 30,
  minHomePrice: 10_000,
  maxHomePrice: 50_000_000,
  minDownPaymentPct: 0,
  maxDownPaymentPct: 100,
  minMortgageRatePct: 0,
  maxMortgageRatePct: 25,
  minLoanTermYears: 1,
  maxLoanTermYears: 50,
  minBuyClosingCostPct: 0,
  maxBuyClosingCostPct: 15,
  minSellClosingCostPct: 0,
  maxSellClosingCostPct: 15,
  minPropertyTaxRatePct: 0,
  maxPropertyTaxRatePct: 10,
  minHomeInsuranceAnnual: 0,
  maxHomeInsuranceAnnual: 250_000,
  minMaintenanceRatePct: 0,
  maxMaintenanceRatePct: 10,
  minMonthlyHoa: 0,
  maxMonthlyHoa: 25_000,
  minHomeAppreciationPct: -10,
  maxHomeAppreciationPct: 20,
  minMonthlyRent: 100,
  maxMonthlyRent: 250_000,
  minRentGrowthPct: -5,
  maxRentGrowthPct: 20,
  minRentersInsuranceMonthly: 0,
  maxRentersInsuranceMonthly: 5_000,
  minInvestmentReturnPct: 0,
  maxInvestmentReturnPct: 25,
} as const;

export type RentVsBuyInput = {
  horizonYears: number;
  homePrice: number;
  downPaymentPct: number;
  mortgageRatePct: number;
  loanTermYears: number;
  buyClosingCostPct: number;
  sellClosingCostPct: number;
  propertyTaxRatePct: number;
  homeInsuranceAnnual: number;
  maintenanceRatePct: number;
  monthlyHoa: number;
  homeAppreciationPct: number;
  monthlyRent: number;
  rentGrowthPct: number;
  rentersInsuranceMonthly: number;
  investmentReturnPct: number;
};

export const DEFAULT_INPUT: RentVsBuyInput = {
  horizonYears: 10,
  homePrice: 450_000,
  downPaymentPct: 20,
  mortgageRatePct: 6.5,
  loanTermYears: 30,
  buyClosingCostPct: 3,
  sellClosingCostPct: 6,
  propertyTaxRatePct: 1.2,
  homeInsuranceAnnual: 1_800,
  maintenanceRatePct: 1,
  monthlyHoa: 200,
  homeAppreciationPct: 3.5,
  monthlyRent: 2_600,
  rentGrowthPct: 3,
  rentersInsuranceMonthly: 25,
  investmentReturnPct: 6,
};

export type RentVsBuyErrorCode =
  | 'invalidNumber'
  | 'horizonYearsRange'
  | 'homePriceRange'
  | 'downPaymentRange'
  | 'mortgageRateRange'
  | 'loanTermYearsRange'
  | 'buyClosingCostRange'
  | 'sellClosingCostRange'
  | 'propertyTaxRateRange'
  | 'homeInsuranceRange'
  | 'maintenanceRateRange'
  | 'monthlyHoaRange'
  | 'homeAppreciationRange'
  | 'monthlyRentRange'
  | 'rentGrowthRange'
  | 'rentersInsuranceRange'
  | 'investmentReturnRange';

export type RentVsBuyResult<T> = { ok: true; data: T } | { ok: false; error: RentVsBuyErrorCode };

export type YearlyComparisonRow = {
  year: number;
  homeValue: number;
  remainingLoanBalance: number;
  sellClosingCosts: number;
  buyerNetProceeds: number;
  buyerSidePortfolio: number;
  buyerNetWorth: number;
  renterNetWorth: number;
  buyAdvantage: number;
  annualBuyOutflow: number;
  annualRentOutflow: number;
  monthlyRentThisYear: number;
  annualInterest: number;
  annualPrincipal: number;
  annualPropertyTax: number;
  annualHomeInsurance: number;
  annualMaintenance: number;
  annualHoa: number;
  annualRentersInsurance: number;
  cumInterest: number;
  cumPropertyTax: number;
  cumHomeInsurance: number;
  cumMaintenance: number;
  cumHoa: number;
  cumAppreciation: number;
  cumBuyGrossUnrecoverable: number;
  cumBuyNetUnrecoverable: number;
  cumRentUnrecoverable: number;
  opportunityCostGap: number;
};

export type UnrecoverableCostBreakdown = {
  buyClosingCosts: number;
  sellClosingCosts: number;
  mortgageInterest: number;
  propertyTax: number;
  homeInsurance: number;
  maintenance: number;
  hoa: number;
  totalBuyGrossUnrecoverable: number;
  homeAppreciationGain: number;
  totalBuyNetUnrecoverable: number;
  rentPaid: number;
  rentersInsurance: number;
  totalRentUnrecoverable: number;
  rentOpportunityEarnings: number;
  buyerSideEarnings: number;
};

export type SensitivityCell = {
  mortgageRatePct: number;
  homeAppreciationPct: number;
  isBaseline: boolean;
  netAdvantage: number;
  breakEvenYearExact: number | null;
  winner: Winner;
};

export type SensitivityMatrix = {
  rates: number[];
  appreciations: number[];
  rows: SensitivityCell[][];
};

export type RentVsBuySummary = {
  input: RentVsBuyInput;
  downPayment: number;
  loanAmount: number;
  buyClosingCosts: number;
  initialUpfrontCash: number;
  monthlyPI: number;
  initialMonthlyBuyTotal: number;
  initialMonthlyRentTotal: number;
  initialMonthlyCashDiff: number;
  breakEvenMonth: number | null;
  breakEvenYearExact: number | null;
  horizonWinner: Winner;
  buyerNetWorthAtHorizon: number;
  renterNetWorthAtHorizon: number;
  netAdvantageAtHorizon: number;
  equivalentBreakEvenRent: number;
  equivalentRentBeatsFree: boolean;
  finalHomeValue: number;
  finalLoanBalance: number;
  finalSellClosingCosts: number;
  finalBuyerNetProceeds: number;
  finalBuyerSidePortfolio: number;
  unrecoverable: UnrecoverableCostBreakdown;
  yearlyRows: YearlyComparisonRow[];
  sensitivity: SensitivityMatrix;
};

export type ChartTick = {
  value: number;
  pos: number;
  label: string;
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
  minVal: number;
  maxVal: number;
  yTicks: number[];
  xTicks: { year: number; x: number }[];
  primaryPath: string;
  secondaryPath: string;
  tertiaryPath: string | null;
  primaryAreaPath: string;
  secondaryAreaPath: string;
  breakEvenX: number | null;
  breakEvenY: number | null;
};

export type RentVsBuyCsvHeaders = {
  year: string;
  homeValue: string;
  remainingLoan: string;
  sellCosts: string;
  buyerNetProceeds: string;
  buyerSidePortfolio: string;
  buyerNetWorth: string;
  renterNetWorth: string;
  buyAdvantage: string;
  monthlyRent: string;
  annualBuyOutflow: string;
  annualRentOutflow: string;
  cumBuyGrossUnrecoverable: string;
  cumBuyNetUnrecoverable: string;
  cumRentUnrecoverable: string;
};

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function round4(n: number): number {
  return Math.round((n + Number.EPSILON) * 10000) / 10000;
}

export function validateInput(input: RentVsBuyInput): RentVsBuyErrorCode | null {
  const numericValues: number[] = [
    input.horizonYears,
    input.homePrice,
    input.downPaymentPct,
    input.mortgageRatePct,
    input.loanTermYears,
    input.buyClosingCostPct,
    input.sellClosingCostPct,
    input.propertyTaxRatePct,
    input.homeInsuranceAnnual,
    input.maintenanceRatePct,
    input.monthlyHoa,
    input.homeAppreciationPct,
    input.monthlyRent,
    input.rentGrowthPct,
    input.rentersInsuranceMonthly,
    input.investmentReturnPct,
  ];
  for (const val of numericValues) {
    if (!Number.isFinite(val)) return 'invalidNumber';
  }

  if (
    !Number.isInteger(input.horizonYears) ||
    input.horizonYears < LIMITS.minHorizonYears ||
    input.horizonYears > LIMITS.maxHorizonYears
  ) {
    return 'horizonYearsRange';
  }
  if (input.homePrice < LIMITS.minHomePrice || input.homePrice > LIMITS.maxHomePrice) {
    return 'homePriceRange';
  }
  if (
    input.downPaymentPct < LIMITS.minDownPaymentPct ||
    input.downPaymentPct > LIMITS.maxDownPaymentPct
  ) {
    return 'downPaymentRange';
  }
  if (
    input.mortgageRatePct < LIMITS.minMortgageRatePct ||
    input.mortgageRatePct > LIMITS.maxMortgageRatePct
  ) {
    return 'mortgageRateRange';
  }
  if (
    !Number.isInteger(input.loanTermYears) ||
    input.loanTermYears < LIMITS.minLoanTermYears ||
    input.loanTermYears > LIMITS.maxLoanTermYears
  ) {
    return 'loanTermYearsRange';
  }
  if (
    input.buyClosingCostPct < LIMITS.minBuyClosingCostPct ||
    input.buyClosingCostPct > LIMITS.maxBuyClosingCostPct
  ) {
    return 'buyClosingCostRange';
  }
  if (
    input.sellClosingCostPct < LIMITS.minSellClosingCostPct ||
    input.sellClosingCostPct > LIMITS.maxSellClosingCostPct
  ) {
    return 'sellClosingCostRange';
  }
  if (
    input.propertyTaxRatePct < LIMITS.minPropertyTaxRatePct ||
    input.propertyTaxRatePct > LIMITS.maxPropertyTaxRatePct
  ) {
    return 'propertyTaxRateRange';
  }
  if (
    input.homeInsuranceAnnual < LIMITS.minHomeInsuranceAnnual ||
    input.homeInsuranceAnnual > LIMITS.maxHomeInsuranceAnnual
  ) {
    return 'homeInsuranceRange';
  }
  if (
    input.maintenanceRatePct < LIMITS.minMaintenanceRatePct ||
    input.maintenanceRatePct > LIMITS.maxMaintenanceRatePct
  ) {
    return 'maintenanceRateRange';
  }
  if (input.monthlyHoa < LIMITS.minMonthlyHoa || input.monthlyHoa > LIMITS.maxMonthlyHoa) {
    return 'monthlyHoaRange';
  }
  if (
    input.homeAppreciationPct < LIMITS.minHomeAppreciationPct ||
    input.homeAppreciationPct > LIMITS.maxHomeAppreciationPct
  ) {
    return 'homeAppreciationRange';
  }
  if (input.monthlyRent < LIMITS.minMonthlyRent || input.monthlyRent > LIMITS.maxMonthlyRent) {
    return 'monthlyRentRange';
  }
  if (input.rentGrowthPct < LIMITS.minRentGrowthPct || input.rentGrowthPct > LIMITS.maxRentGrowthPct) {
    return 'rentGrowthRange';
  }
  if (
    input.rentersInsuranceMonthly < LIMITS.minRentersInsuranceMonthly ||
    input.rentersInsuranceMonthly > LIMITS.maxRentersInsuranceMonthly
  ) {
    return 'rentersInsuranceRange';
  }
  if (
    input.investmentReturnPct < LIMITS.minInvestmentReturnPct ||
    input.investmentReturnPct > LIMITS.maxInvestmentReturnPct
  ) {
    return 'investmentReturnRange';
  }

  return null;
}

export function computeMonthlyMortgagePI(
  loanAmount: number,
  annualRatePct: number,
  loanTermYears: number,
): number {
  if (loanAmount <= 0) return 0;
  const n = loanTermYears * 12;
  const monthlyRate = annualRatePct / 100 / 12;
  if (monthlyRate === 0) return loanAmount / n;
  const factor = Math.pow(1 + monthlyRate, n);
  return (loanAmount * (monthlyRate * factor)) / (factor - 1);
}

type SimulationCoreResult = {
  downPayment: number;
  loanAmount: number;
  buyClosingCosts: number;
  initialUpfrontCash: number;
  monthlyPI: number;
  initialMonthlyBuyTotal: number;
  initialMonthlyRentTotal: number;
  breakEvenMonth: number | null;
  breakEvenYearExact: number | null;
  buyerNetWorthAtHorizon: number;
  renterNetWorthAtHorizon: number;
  netAdvantageAtHorizon: number;
  finalHomeValue: number;
  finalLoanBalance: number;
  finalSellClosingCosts: number;
  finalBuyerNetProceeds: number;
  finalBuyerSidePortfolio: number;
  unrecoverable: UnrecoverableCostBreakdown;
  yearlyRows: YearlyComparisonRow[];
};

function runSimulationCore(input: RentVsBuyInput, collectRows: boolean): SimulationCoreResult {
  const downPayment = input.homePrice * (input.downPaymentPct / 100);
  const loanAmount = input.homePrice - downPayment;
  const buyClosingCosts = input.homePrice * (input.buyClosingCostPct / 100);
  const initialUpfrontCash = downPayment + buyClosingCosts;
  const totalLoanMonths = input.loanTermYears * 12;
  const monthlyLoanRate = input.mortgageRatePct / 100 / 12;
  const monthlyPI = computeMonthlyMortgagePI(loanAmount, input.mortgageRatePct, input.loanTermYears);

  // Effective annual compounding converted to exact monthly growth factors.
  const monthlyAppreciationFactor = Math.pow(1 + input.homeAppreciationPct / 100, 1 / 12);
  const monthlyInvestmentFactor = Math.pow(1 + input.investmentReturnPct / 100, 1 / 12);

  const monthlyHomeInsurance = input.homeInsuranceAnnual / 12;
  const initialMonthlyPropertyTax = (input.homePrice * (input.propertyTaxRatePct / 100)) / 12;
  const initialMonthlyMaintenance = (input.homePrice * (input.maintenanceRatePct / 100)) / 12;
  const initialMonthlyBuyTotal =
    monthlyPI +
    initialMonthlyPropertyTax +
    monthlyHomeInsurance +
    initialMonthlyMaintenance +
    input.monthlyHoa;
  const initialMonthlyRentTotal = input.monthlyRent + input.rentersInsuranceMonthly;

  let homeValue = input.homePrice;
  let remainingLoanBalance = loanAmount;
  let renterPortfolio = initialUpfrontCash;
  let buyerSidePortfolio = 0;

  let totalRenterDeposits = initialUpfrontCash;
  let totalBuyerSideDeposits = 0;

  let cumInterest = 0;
  let cumPropertyTax = 0;
  let cumHomeInsurance = 0;
  let cumMaintenance = 0;
  let cumHoa = 0;
  let cumRent = 0;
  let cumRentersInsurance = 0;

  const month0SellCosts = homeValue * (input.sellClosingCostPct / 100);
  const month0BuyerNetWorth = homeValue - month0SellCosts - remainingLoanBalance;
  const month0RenterNetWorth = renterPortfolio;
  let prevAdvantage = month0BuyerNetWorth - month0RenterNetWorth;

  let breakEvenMonth: number | null = null;
  let breakEvenYearExact: number | null = null;

  const yearlyRows: YearlyComparisonRow[] = [];

  for (let year = 1; year <= input.horizonYears; year++) {
    const startOfYearHomeValue = homeValue;
    const monthlyPropertyTax = (startOfYearHomeValue * (input.propertyTaxRatePct / 100)) / 12;
    const monthlyMaintenance = (startOfYearHomeValue * (input.maintenanceRatePct / 100)) / 12;
    const currentMonthlyRent = input.monthlyRent * Math.pow(1 + input.rentGrowthPct / 100, year - 1);

    let annualBuyOutflow = 0;
    let annualRentOutflow = 0;
    let annualInterest = 0;
    let annualPrincipal = 0;
    let annualPropertyTax = 0;
    let annualHomeInsurance = 0;
    let annualMaintenance = 0;
    let annualHoa = 0;
    let annualRentersInsurance = 0;

    for (let mInYear = 1; mInYear <= 12; mInYear++) {
      const monthIndex = (year - 1) * 12 + mInYear;

      // Compound existing portfolios and home value for the month.
      renterPortfolio *= monthlyInvestmentFactor;
      buyerSidePortfolio *= monthlyInvestmentFactor;
      homeValue *= monthlyAppreciationFactor;

      let interest = 0;
      let principal = 0;
      let mortgagePaid = 0;
      if (monthIndex <= totalLoanMonths && remainingLoanBalance > 1e-9) {
        interest = remainingLoanBalance * monthlyLoanRate;
        const scheduledPrincipal = monthlyPI - interest;
        if (monthIndex === totalLoanMonths || scheduledPrincipal >= remainingLoanBalance) {
          principal = remainingLoanBalance;
        } else {
          principal = Math.max(0, scheduledPrincipal);
        }
        mortgagePaid = interest + principal;
        remainingLoanBalance = Math.max(0, remainingLoanBalance - principal);
      }

      const buyCashOutflow =
        mortgagePaid + monthlyPropertyTax + monthlyHomeInsurance + monthlyMaintenance + input.monthlyHoa;
      const rentCashOutflow = currentMonthlyRent + input.rentersInsuranceMonthly;
      const cashDiff = buyCashOutflow - rentCashOutflow;

      if (cashDiff > 0) {
        renterPortfolio += cashDiff;
        totalRenterDeposits += cashDiff;
      } else if (cashDiff < 0) {
        const buySavings = -cashDiff;
        buyerSidePortfolio += buySavings;
        totalBuyerSideDeposits += buySavings;
      }

      cumInterest += interest;
      cumPropertyTax += monthlyPropertyTax;
      cumHomeInsurance += monthlyHomeInsurance;
      cumMaintenance += monthlyMaintenance;
      cumHoa += input.monthlyHoa;
      cumRent += currentMonthlyRent;
      cumRentersInsurance += input.rentersInsuranceMonthly;

      annualBuyOutflow += buyCashOutflow;
      annualRentOutflow += rentCashOutflow;
      annualInterest += interest;
      annualPrincipal += principal;
      annualPropertyTax += monthlyPropertyTax;
      annualHomeInsurance += monthlyHomeInsurance;
      annualMaintenance += monthlyMaintenance;
      annualHoa += input.monthlyHoa;
      annualRentersInsurance += input.rentersInsuranceMonthly;

      const sellCosts = homeValue * (input.sellClosingCostPct / 100);
      const buyerNetProceeds = homeValue - sellCosts - remainingLoanBalance;
      const buyerNetWorth = buyerNetProceeds + buyerSidePortfolio;
      const renterNetWorth = renterPortfolio;
      const currAdvantage = buyerNetWorth - renterNetWorth;

      if (breakEvenMonth === null && currAdvantage >= -0.005) {
        breakEvenMonth = monthIndex;
        if (prevAdvantage < 0 && currAdvantage > prevAdvantage) {
          const frac = -prevAdvantage / (currAdvantage - prevAdvantage);
          breakEvenYearExact = Math.max(0, (monthIndex - 1 + frac) / 12);
        } else {
          breakEvenYearExact = monthIndex / 12;
        }
      }

      prevAdvantage = currAdvantage;
    }

    if (collectRows) {
      const sellClosingCosts = homeValue * (input.sellClosingCostPct / 100);
      const buyerNetProceeds = homeValue - sellClosingCosts - remainingLoanBalance;
      const buyerNetWorth = buyerNetProceeds + buyerSidePortfolio;
      const renterNetWorth = renterPortfolio;
      const buyAdvantage = buyerNetWorth - renterNetWorth;
      const cumAppreciation = homeValue - input.homePrice;
      const cumBuyGrossUnrecoverable =
        buyClosingCosts +
        sellClosingCosts +
        cumInterest +
        cumPropertyTax +
        cumHomeInsurance +
        cumMaintenance +
        cumHoa;
      const cumBuyNetUnrecoverable = cumBuyGrossUnrecoverable - cumAppreciation;
      const cumRentUnrecoverable = cumRent + cumRentersInsurance;

      yearlyRows.push({
        year,
        homeValue,
        remainingLoanBalance,
        sellClosingCosts,
        buyerNetProceeds,
        buyerSidePortfolio,
        buyerNetWorth,
        renterNetWorth,
        buyAdvantage,
        annualBuyOutflow,
        annualRentOutflow,
        monthlyRentThisYear: currentMonthlyRent,
        annualInterest,
        annualPrincipal,
        annualPropertyTax,
        annualHomeInsurance,
        annualMaintenance,
        annualHoa,
        annualRentersInsurance,
        cumInterest,
        cumPropertyTax,
        cumHomeInsurance,
        cumMaintenance,
        cumHoa,
        cumAppreciation,
        cumBuyGrossUnrecoverable,
        cumBuyNetUnrecoverable,
        cumRentUnrecoverable,
        opportunityCostGap: (renterPortfolio - totalRenterDeposits) - (buyerSidePortfolio - totalBuyerSideDeposits),
      });
    }
  }

  const finalSellClosingCosts = homeValue * (input.sellClosingCostPct / 100);
  const finalBuyerNetProceeds = homeValue - finalSellClosingCosts - remainingLoanBalance;
  const buyerNetWorthAtHorizon = finalBuyerNetProceeds + buyerSidePortfolio;
  const renterNetWorthAtHorizon = renterPortfolio;
  const netAdvantageAtHorizon = buyerNetWorthAtHorizon - renterNetWorthAtHorizon;
  const homeAppreciationGain = homeValue - input.homePrice;
  const totalBuyGrossUnrecoverable =
    buyClosingCosts +
    finalSellClosingCosts +
    cumInterest +
    cumPropertyTax +
    cumHomeInsurance +
    cumMaintenance +
    cumHoa;

  return {
    downPayment,
    loanAmount,
    buyClosingCosts,
    initialUpfrontCash,
    monthlyPI,
    initialMonthlyBuyTotal,
    initialMonthlyRentTotal,
    breakEvenMonth,
    breakEvenYearExact,
    buyerNetWorthAtHorizon,
    renterNetWorthAtHorizon,
    netAdvantageAtHorizon,
    finalHomeValue: homeValue,
    finalLoanBalance: remainingLoanBalance,
    finalSellClosingCosts,
    finalBuyerNetProceeds,
    finalBuyerSidePortfolio: buyerSidePortfolio,
    unrecoverable: {
      buyClosingCosts,
      sellClosingCosts: finalSellClosingCosts,
      mortgageInterest: cumInterest,
      propertyTax: cumPropertyTax,
      homeInsurance: cumHomeInsurance,
      maintenance: cumMaintenance,
      hoa: cumHoa,
      totalBuyGrossUnrecoverable,
      homeAppreciationGain,
      totalBuyNetUnrecoverable: totalBuyGrossUnrecoverable - homeAppreciationGain,
      rentPaid: cumRent,
      rentersInsurance: cumRentersInsurance,
      totalRentUnrecoverable: cumRent + cumRentersInsurance,
      rentOpportunityEarnings: renterPortfolio - totalRenterDeposits,
      buyerSideEarnings: buyerSidePortfolio - totalBuyerSideDeposits,
    },
    yearlyRows,
  };
}

function classifyWinner(netAdvantage: number): Winner {
  if (Math.abs(netAdvantage) < 0.5) return 'tie';
  return netAdvantage > 0 ? 'buy' : 'rent';
}

export function findEquivalentBreakEvenRent(input: RentVsBuyInput): {
  rent: number;
  beatsFreeRent: boolean;
} {
  const advantageAt = (rent: number): number =>
    runSimulationCore({ ...input, monthlyRent: rent }, false).netAdvantageAtHorizon;

  if (advantageAt(0) >= 0) {
    return { rent: 0, beatsFreeRent: true };
  }

  let lo = 0;
  let hi = Math.max(input.monthlyRent * 2, input.homePrice * 0.02, 1_000);
  const maxUpper = 10_000_000;
  while (advantageAt(hi) < 0 && hi < maxUpper) {
    hi *= 2;
  }
  if (advantageAt(hi) < 0) {
    return { rent: maxUpper, beatsFreeRent: false };
  }

  for (let iter = 0; iter < 52; iter++) {
    const mid = (lo + hi) / 2;
    const adv = advantageAt(mid);
    if (adv >= 0) {
      hi = mid;
    } else {
      lo = mid;
    }
    if (hi - lo < 0.005) break;
  }
  return { rent: round2((lo + hi) / 2), beatsFreeRent: false };
}

function buildAxisValues(
  center: number,
  deltas: readonly number[],
  min: number,
  max: number,
  stepPrecision: number,
): number[] {
  const values: number[] = [];
  const scale = Math.pow(10, stepPrecision);
  for (const d of deltas) {
    const raw = center + d;
    const clamped = Math.min(Math.max(raw, min), max);
    const rounded = Math.round(clamped * scale) / scale;
    if (!values.some((v) => Math.abs(v - rounded) < 1e-6)) {
      values.push(rounded);
    }
  }
  values.sort((a, b) => a - b);
  return values;
}

export function buildSensitivityMatrix(input: RentVsBuyInput): SensitivityMatrix {
  const rateDeltas: readonly number[] = [-1.0, -0.5, 0, 0.5, 1.0];
  const appDeltas: readonly number[] = [-1.5, -0.75, 0, 0.75, 1.5];

  const rates = buildAxisValues(
    input.mortgageRatePct,
    rateDeltas,
    LIMITS.minMortgageRatePct,
    LIMITS.maxMortgageRatePct,
    3,
  );
  const appreciations = buildAxisValues(
    input.homeAppreciationPct,
    appDeltas,
    LIMITS.minHomeAppreciationPct,
    LIMITS.maxHomeAppreciationPct,
    3,
  );

  const rows: SensitivityCell[][] = rates.map((rate) =>
    appreciations.map((app) => {
      const sim = runSimulationCore(
        {
          ...input,
          mortgageRatePct: rate,
          homeAppreciationPct: app,
        },
        false,
      );
      return {
        mortgageRatePct: rate,
        homeAppreciationPct: app,
        isBaseline:
          Math.abs(rate - input.mortgageRatePct) < 1e-6 &&
          Math.abs(app - input.homeAppreciationPct) < 1e-6,
        netAdvantage: sim.netAdvantageAtHorizon,
        breakEvenYearExact: sim.breakEvenYearExact,
        winner: classifyWinner(sim.netAdvantageAtHorizon),
      };
    }),
  );

  return { rates, appreciations, rows };
}

export function calculateRentVsBuy(input: RentVsBuyInput): RentVsBuyResult<RentVsBuySummary> {
  const error = validateInput(input);
  if (error !== null) return { ok: false, error };

  const core = runSimulationCore(input, true);
  const eq = findEquivalentBreakEvenRent(input);
  const sensitivity = buildSensitivityMatrix(input);

  return {
    ok: true,
    data: {
      input: { ...input },
      downPayment: core.downPayment,
      loanAmount: core.loanAmount,
      buyClosingCosts: core.buyClosingCosts,
      initialUpfrontCash: core.initialUpfrontCash,
      monthlyPI: core.monthlyPI,
      initialMonthlyBuyTotal: core.initialMonthlyBuyTotal,
      initialMonthlyRentTotal: core.initialMonthlyRentTotal,
      initialMonthlyCashDiff: core.initialMonthlyBuyTotal - core.initialMonthlyRentTotal,
      breakEvenMonth: core.breakEvenMonth,
      breakEvenYearExact: core.breakEvenYearExact,
      horizonWinner: classifyWinner(core.netAdvantageAtHorizon),
      buyerNetWorthAtHorizon: core.buyerNetWorthAtHorizon,
      renterNetWorthAtHorizon: core.renterNetWorthAtHorizon,
      netAdvantageAtHorizon: core.netAdvantageAtHorizon,
      equivalentBreakEvenRent: eq.rent,
      equivalentRentBeatsFree: eq.beatsFreeRent,
      finalHomeValue: core.finalHomeValue,
      finalLoanBalance: core.finalLoanBalance,
      finalSellClosingCosts: core.finalSellClosingCosts,
      finalBuyerNetProceeds: core.finalBuyerNetProceeds,
      finalBuyerSidePortfolio: core.finalBuyerSidePortfolio,
      unrecoverable: core.unrecoverable,
      yearlyRows: core.yearlyRows,
      sensitivity,
    },
  };
}

function niceTicks(minVal: number, maxVal: number, count = 5): number[] {
  const span = Math.max(1, maxVal - minVal);
  const rawStep = span / count;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const normalized = rawStep / magnitude;
  let step: number;
  if (normalized <= 1) step = 1 * magnitude;
  else if (normalized <= 2) step = 2 * magnitude;
  else if (normalized <= 2.5) step = 2.5 * magnitude;
  else if (normalized <= 5) step = 5 * magnitude;
  else step = 10 * magnitude;

  const start = Math.floor(minVal / step) * step;
  const ticks: number[] = [];
  for (let v = start; v <= maxVal + step * 0.5; v += step) {
    ticks.push(Math.round(v));
  }
  return ticks;
}

export function buildComparisonChartGeometry(
  summary: RentVsBuySummary,
  mode: ChartMode,
): ChartGeometry {
  const width = 680;
  const height = 290;
  const padLeft = 66;
  const padRight = 22;
  const padTop = 20;
  const padBottom = 42;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;
  const years = summary.input.horizonYears;

  const ptsPrimary: { year: number; value: number }[] = [];
  const ptsSecondary: { year: number; value: number }[] = [];
  const ptsTertiary: { year: number; value: number }[] = [];

  if (mode === 'wealth') {
    ptsPrimary.push({
      year: 0,
      value: summary.input.homePrice - summary.input.homePrice * (summary.input.sellClosingCostPct / 100) - summary.loanAmount,
    });
    ptsSecondary.push({ year: 0, value: summary.initialUpfrontCash });
    for (const r of summary.yearlyRows) {
      ptsPrimary.push({ year: r.year, value: r.buyerNetWorth });
      ptsSecondary.push({ year: r.year, value: r.renterNetWorth });
    }
  } else {
    ptsPrimary.push({
      year: 0,
      value: summary.buyClosingCosts + summary.input.homePrice * (summary.input.sellClosingCostPct / 100),
    });
    ptsSecondary.push({ year: 0, value: 0 });
    ptsTertiary.push({
      year: 0,
      value: summary.buyClosingCosts + summary.input.homePrice * (summary.input.sellClosingCostPct / 100),
    });
    for (const r of summary.yearlyRows) {
      ptsPrimary.push({ year: r.year, value: r.cumBuyGrossUnrecoverable });
      ptsSecondary.push({ year: r.year, value: r.cumRentUnrecoverable });
      ptsTertiary.push({ year: r.year, value: r.cumBuyNetUnrecoverable });
    }
  }

  const allValues: number[] = [
    ...ptsPrimary.map((p) => p.value),
    ...ptsSecondary.map((p) => p.value),
    ...ptsTertiary.map((p) => p.value),
  ];
  const rawMin = Math.min(0, ...allValues);
  const rawMax = Math.max(1_000, ...allValues);
  const yTicks = niceTicks(rawMin, rawMax, 5);
  const minVal = yTicks[0] ?? rawMin;
  const maxVal = yTicks[yTicks.length - 1] ?? rawMax;
  const span = Math.max(1, maxVal - minVal);

  const xFor = (year: number): number => padLeft + (year / years) * plotW;
  const yFor = (val: number): number => padTop + (1 - (val - minVal) / span) * plotH;

  const toPath = (pts: readonly { year: number; value: number }[]): string =>
    pts
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${xFor(p.year).toFixed(2)} ${yFor(p.value).toFixed(2)}`)
      .join(' ');

  const baselineY = yFor(Math.max(minVal, 0)).toFixed(2);
  const toArea = (pts: readonly { year: number; value: number }[]): string => {
    if (pts.length === 0) return '';
    const line = toPath(pts);
    const last = pts[pts.length - 1]!;
    const first = pts[0]!;
    return `${line} L ${xFor(last.year).toFixed(2)} ${baselineY} L ${xFor(first.year).toFixed(2)} ${baselineY} Z`;
  };

  let breakEvenX: number | null = null;
  let breakEvenY: number | null = null;
  if (mode === 'wealth' && summary.breakEvenYearExact !== null) {
    const beYear = Math.min(Math.max(0, summary.breakEvenYearExact), years);
    breakEvenX = xFor(beYear);
    // Interpolate renter net worth at break-even year.
    const floorYr = Math.min(Math.floor(beYear), ptsSecondary.length - 1);
    const ceilYr = Math.min(floorYr + 1, ptsSecondary.length - 1);
    const frac = beYear - floorYr;
    const p0 = ptsSecondary[floorYr]!;
    const p1 = ptsSecondary[ceilYr]!;
    const valAtBe = p0.value + (p1.value - p0.value) * frac;
    breakEvenY = yFor(valAtBe);
  }

  const xStep = years <= 10 ? 1 : years <= 20 ? 2 : 5;
  const xTicks: { year: number; x: number }[] = [];
  for (let y = 0; y <= years; y += xStep) {
    xTicks.push({ year: y, x: xFor(y) });
  }
  if (xTicks[xTicks.length - 1]?.year !== years) {
    xTicks.push({ year: years, x: xFor(years) });
  }

  return {
    width,
    height,
    padLeft,
    padRight,
    padTop,
    padBottom,
    plotW,
    plotH,
    minVal,
    maxVal,
    yTicks,
    xTicks,
    primaryPath: toPath(ptsPrimary),
    secondaryPath: toPath(ptsSecondary),
    tertiaryPath: ptsTertiary.length > 0 ? toPath(ptsTertiary) : null,
    primaryAreaPath: toArea(ptsPrimary),
    secondaryAreaPath: toArea(ptsSecondary),
    breakEvenX,
    breakEvenY,
  };
}

function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replaceAll('"', '""')}"`;
  }
  return safe;
}

function csvNumber(value: number): string {
  return round2(value).toFixed(2);
}

export function buildComparisonCsv(
  rows: readonly YearlyComparisonRow[],
  headers: RentVsBuyCsvHeaders,
): string {
  const headerLine = [
    headers.year,
    headers.homeValue,
    headers.remainingLoan,
    headers.sellCosts,
    headers.buyerNetProceeds,
    headers.buyerSidePortfolio,
    headers.buyerNetWorth,
    headers.renterNetWorth,
    headers.buyAdvantage,
    headers.monthlyRent,
    headers.annualBuyOutflow,
    headers.annualRentOutflow,
    headers.cumBuyGrossUnrecoverable,
    headers.cumBuyNetUnrecoverable,
    headers.cumRentUnrecoverable,
  ]
    .map(escapeCsvCell)
    .join(',');

  const dataLines = rows.map((row) =>
    [
      String(row.year),
      csvNumber(row.homeValue),
      csvNumber(row.remainingLoanBalance),
      csvNumber(row.sellClosingCosts),
      csvNumber(row.buyerNetProceeds),
      csvNumber(row.buyerSidePortfolio),
      csvNumber(row.buyerNetWorth),
      csvNumber(row.renterNetWorth),
      csvNumber(row.buyAdvantage),
      csvNumber(row.monthlyRentThisYear),
      csvNumber(row.annualBuyOutflow),
      csvNumber(row.annualRentOutflow),
      csvNumber(row.cumBuyGrossUnrecoverable),
      csvNumber(row.cumBuyNetUnrecoverable),
      csvNumber(row.cumRentUnrecoverable),
    ].join(','),
  );

  return [headerLine, ...dataLines].join('\r\n');
}

export function formatYearDecimal(years: number): string {
  return round4(years).toFixed(1);
}
