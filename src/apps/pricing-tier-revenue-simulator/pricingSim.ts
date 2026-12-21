export const MIN_TIERS = 2;
export const MAX_TIERS = 5;
export const ANNUAL_CHURN_MULTIPLIER = 0.35;

export const BOUNDS = {
  minPrice: 1,
  maxPrice: 50_000,
  minDiscountPct: 0,
  maxDiscountPct: 50,
  minCustomers: 0,
  maxCustomers: 10_000_000,
  minAdoptionPct: 0,
  maxAdoptionPct: 100,
  minChurnPct: 0,
  maxChurnPct: 50,
  minMarginPct: 0,
  maxMarginPct: 100,
  minPriceAdjPct: -30,
  maxPriceAdjPct: 60,
  minDiscountShiftPp: -20,
  maxDiscountShiftPp: 20,
  minAdoptionShiftPp: -30,
  maxAdoptionShiftPp: 40,
  minElasticity: 0,
  maxElasticity: 1.5,
} as const;

export type PricingTier = {
  id: string;
  name: string;
  monthlyPrice: number;
  annualDiscountPct: number;
  customers: number;
  annualAdoptionPct: number;
  monthlyChurnPct: number;
  grossMarginPct: number;
};

export type ScenarioLevers = {
  priceAdjustmentPct: number;
  annualDiscountShiftPp: number;
  annualAdoptionShiftPp: number;
  elasticityFactor: number;
};

export type PresetId = 'default-trio' | 'annual-push' | 'price-lift' | 'enterprise-mix';

export const PRESET_ORDER: readonly PresetId[] = [
  'default-trio',
  'annual-push',
  'price-lift',
  'enterprise-mix',
];

export const DEFAULT_TIERS: PricingTier[] = [
  {
    id: 'tier-starter',
    name: 'Starter',
    monthlyPrice: 19,
    annualDiscountPct: 15,
    customers: 450,
    annualAdoptionPct: 25,
    monthlyChurnPct: 5.5,
    grossMarginPct: 82,
  },
  {
    id: 'tier-pro',
    name: 'Pro',
    monthlyPrice: 49,
    annualDiscountPct: 20,
    customers: 220,
    annualAdoptionPct: 40,
    monthlyChurnPct: 3.2,
    grossMarginPct: 84,
  },
  {
    id: 'tier-team',
    name: 'Team',
    monthlyPrice: 129,
    annualDiscountPct: 25,
    customers: 65,
    annualAdoptionPct: 55,
    monthlyChurnPct: 1.8,
    grossMarginPct: 80,
  },
];

export const DEFAULT_LEVERS: ScenarioLevers = {
  priceAdjustmentPct: 0,
  annualDiscountShiftPp: 0,
  annualAdoptionShiftPp: 0,
  elasticityFactor: 0.35,
};

export const PRESETS: Record<PresetId, { tiers: PricingTier[]; levers: ScenarioLevers }> = {
  'default-trio': {
    tiers: DEFAULT_TIERS,
    levers: {
      priceAdjustmentPct: 0,
      annualDiscountShiftPp: 0,
      annualAdoptionShiftPp: 0,
      elasticityFactor: 0.35,
    },
  },
  'annual-push': {
    tiers: DEFAULT_TIERS,
    levers: {
      priceAdjustmentPct: 0,
      annualDiscountShiftPp: 5,
      annualAdoptionShiftPp: 20,
      elasticityFactor: 0.35,
    },
  },
  'price-lift': {
    tiers: DEFAULT_TIERS,
    levers: {
      priceAdjustmentPct: 15,
      annualDiscountShiftPp: 0,
      annualAdoptionShiftPp: 10,
      elasticityFactor: 0.35,
    },
  },
  'enterprise-mix': {
    tiers: [
      {
        id: 'tier-growth',
        name: 'Growth',
        monthlyPrice: 49,
        annualDiscountPct: 15,
        customers: 320,
        annualAdoptionPct: 30,
        monthlyChurnPct: 4.0,
        grossMarginPct: 82,
      },
      {
        id: 'tier-business',
        name: 'Business',
        monthlyPrice: 149,
        annualDiscountPct: 20,
        customers: 140,
        annualAdoptionPct: 55,
        monthlyChurnPct: 2.1,
        grossMarginPct: 85,
      },
      {
        id: 'tier-scale',
        name: 'Scale',
        monthlyPrice: 399,
        annualDiscountPct: 25,
        customers: 45,
        annualAdoptionPct: 70,
        monthlyChurnPct: 1.2,
        grossMarginPct: 83,
      },
      {
        id: 'tier-enterprise',
        name: 'Enterprise',
        monthlyPrice: 999,
        annualDiscountPct: 20,
        customers: 15,
        annualAdoptionPct: 85,
        monthlyChurnPct: 0.7,
        grossMarginPct: 78,
      },
    ],
    levers: {
      priceAdjustmentPct: 10,
      annualDiscountShiftPp: -5,
      annualAdoptionShiftPp: 10,
      elasticityFactor: 0.25,
    },
  },
};

export type ValidationError = {
  code:
    | 'errTierCount'
    | 'errTierName'
    | 'errTierPrice'
    | 'errTierDiscount'
    | 'errTierCustomers'
    | 'errTierAdoption'
    | 'errTierChurn'
    | 'errTierMargin'
    | 'errLeverPrice'
    | 'errLeverDiscount'
    | 'errLeverAdoption'
    | 'errLeverElasticity';
  tierIndex?: number;
};

export type TierOutcome = {
  id: string;
  name: string;
  listPrice: number;
  annualDiscountPct: number;
  annualUpfrontPrice: number;
  annualEffectiveMonthlyPrice: number;
  annualAdoptionPct: number;
  monthlyChurnPct: number;
  annualMonthlyChurnEquivPct: number;
  grossMarginPct: number;
  customers: number;
  monthlyCustomers: number;
  annualCustomers: number;
  listMrr: number;
  monthlyMrr: number;
  annualMrr: number;
  totalMrr: number;
  totalArr: number;
  discountLeakageMrr: number;
  discountLeakageArr: number;
  discountLeakagePct: number;
  grossProfitMrr: number;
  upfrontCashMonth1: number;
  annualRetentionPct: number;
};

export type MonthlyProjectionPoint = {
  month: number;
  cashCollected: number;
  cumulativeCash: number;
  recognizedRevenue: number;
  cumulativeRecognized: number;
  activeCustomers: number;
};

export type SnapshotResult = {
  tiers: TierOutcome[];
  totalCustomers: number;
  monthlyCustomers: number;
  annualCustomers: number;
  listMrr: number;
  monthlyMrr: number;
  annualMrr: number;
  totalMrr: number;
  totalArr: number;
  effectiveArpu: number;
  discountLeakageMrr: number;
  discountLeakageArr: number;
  discountLeakagePct: number;
  grossProfitMrr: number;
  grossProfitArr: number;
  blendedGrossMarginPct: number;
  upfrontCashMonth1: number;
  deferredRevenueMonth1: number;
  annualShareOfMrrPct: number;
  annualShareOfCustomersPct: number;
  weightedMonthlyChurnPct: number;
  annualRetentionPct: number;
  retentionMultiplier: number;
  customerDropOffPct: number;
  projection12m: MonthlyProjectionPoint[];
  cumulativeCash12m: number;
  cumulativeRecognized12m: number;
};

export type SimulationComparison = {
  baseline: SnapshotResult;
  scenario: SnapshotResult;
  deltas: {
    mrr: number;
    mrrPct: number;
    arr: number;
    arpu: number;
    customers: number;
    customersPct: number;
    discountLeakageArr: number;
    discountLeakagePctPp: number;
    upfrontCashMonth1: number;
    upfrontCashMonth1Pct: number;
    annualRetentionPctPp: number;
    cumulativeCash12m: number;
    cumulativeCash12mPct: number;
    grossProfitArr: number;
  };
  elasticityWarning: boolean;
  hasPriceHike: boolean;
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function isFiniteInRange(value: number, min: number, max: number): boolean {
  return Number.isFinite(value) && value >= min && value <= max;
}

export function cloneTiers(tiers: readonly PricingTier[]): PricingTier[] {
  return tiers.map((t) => ({ ...t }));
}

export function createNewTier(existingCount: number, namePrefix: string): PricingTier {
  const index = existingCount + 1;
  const priceSuggestions = [19, 49, 129, 249, 499];
  const price = priceSuggestions[Math.min(existingCount, priceSuggestions.length - 1)] ?? 99;
  return {
    id: `tier-custom-${Date.now()}-${index}`,
    name: `${namePrefix} ${index}`,
    monthlyPrice: price,
    annualDiscountPct: 20,
    customers: 30,
    annualAdoptionPct: 35,
    monthlyChurnPct: 3.0,
    grossMarginPct: 80,
  };
}

export function validateSimulationInput(
  tiers: readonly PricingTier[],
  levers: ScenarioLevers,
): ValidationError[] {
  const errors: ValidationError[] = [];

  if (tiers.length < MIN_TIERS || tiers.length > MAX_TIERS) {
    errors.push({ code: 'errTierCount' });
  }

  tiers.forEach((tier, index) => {
    if (!tier.name.trim()) {
      errors.push({ code: 'errTierName', tierIndex: index });
    }
    if (!isFiniteInRange(tier.monthlyPrice, BOUNDS.minPrice, BOUNDS.maxPrice)) {
      errors.push({ code: 'errTierPrice', tierIndex: index });
    }
    if (!isFiniteInRange(tier.annualDiscountPct, BOUNDS.minDiscountPct, BOUNDS.maxDiscountPct)) {
      errors.push({ code: 'errTierDiscount', tierIndex: index });
    }
    if (!isFiniteInRange(tier.customers, BOUNDS.minCustomers, BOUNDS.maxCustomers)) {
      errors.push({ code: 'errTierCustomers', tierIndex: index });
    }
    if (!isFiniteInRange(tier.annualAdoptionPct, BOUNDS.minAdoptionPct, BOUNDS.maxAdoptionPct)) {
      errors.push({ code: 'errTierAdoption', tierIndex: index });
    }
    if (!isFiniteInRange(tier.monthlyChurnPct, BOUNDS.minChurnPct, BOUNDS.maxChurnPct)) {
      errors.push({ code: 'errTierChurn', tierIndex: index });
    }
    if (!isFiniteInRange(tier.grossMarginPct, BOUNDS.minMarginPct, BOUNDS.maxMarginPct)) {
      errors.push({ code: 'errTierMargin', tierIndex: index });
    }
  });

  if (!isFiniteInRange(levers.priceAdjustmentPct, BOUNDS.minPriceAdjPct, BOUNDS.maxPriceAdjPct)) {
    errors.push({ code: 'errLeverPrice' });
  }
  if (!isFiniteInRange(levers.annualDiscountShiftPp, BOUNDS.minDiscountShiftPp, BOUNDS.maxDiscountShiftPp)) {
    errors.push({ code: 'errLeverDiscount' });
  }
  if (!isFiniteInRange(levers.annualAdoptionShiftPp, BOUNDS.minAdoptionShiftPp, BOUNDS.maxAdoptionShiftPp)) {
    errors.push({ code: 'errLeverAdoption' });
  }
  if (!isFiniteInRange(levers.elasticityFactor, BOUNDS.minElasticity, BOUNDS.maxElasticity)) {
    errors.push({ code: 'errLeverElasticity' });
  }

  return errors;
}

export function computeRetentionMultiplier(priceAdjustmentPct: number, elasticityFactor: number): number {
  if (priceAdjustmentPct <= 0) return 1;
  const dropFraction = (priceAdjustmentPct / 100) * elasticityFactor;
  return clamp(1 - dropFraction, 0.25, 1);
}

export function evaluateSnapshot(
  tiers: readonly PricingTier[],
  levers: ScenarioLevers,
): SnapshotResult {
  const retentionMultiplier = computeRetentionMultiplier(
    levers.priceAdjustmentPct,
    levers.elasticityFactor,
  );
  const customerDropOffPct = (1 - retentionMultiplier) * 100;

  const tierOutcomes: TierOutcome[] = tiers.map((tier) => {
    const listPrice = Math.max(0.01, tier.monthlyPrice * (1 + levers.priceAdjustmentPct / 100));
    const annualDiscountPct = clamp(
      tier.annualDiscountPct + levers.annualDiscountShiftPp,
      BOUNDS.minDiscountPct,
      BOUNDS.maxDiscountPct,
    );
    const annualAdoptionPct = clamp(
      tier.annualAdoptionPct + levers.annualAdoptionShiftPp,
      BOUNDS.minAdoptionPct,
      BOUNDS.maxAdoptionPct,
    );
    const customers = Math.max(0, tier.customers * retentionMultiplier);
    const annualCustomers = customers * (annualAdoptionPct / 100);
    const monthlyCustomers = customers - annualCustomers;

    const annualEffectiveMonthlyPrice = listPrice * (1 - annualDiscountPct / 100);
    const annualUpfrontPrice = annualEffectiveMonthlyPrice * 12;

    const listMrr = customers * listPrice;
    const monthlyMrr = monthlyCustomers * listPrice;
    const annualMrr = annualCustomers * annualEffectiveMonthlyPrice;
    const totalMrr = monthlyMrr + annualMrr;
    const totalArr = totalMrr * 12;
    const discountLeakageMrr = listMrr - totalMrr;
    const discountLeakageArr = discountLeakageMrr * 12;
    const discountLeakagePct = listMrr > 0 ? (discountLeakageMrr / listMrr) * 100 : 0;
    const grossProfitMrr = totalMrr * (tier.grossMarginPct / 100);
    const upfrontCashMonth1 = monthlyMrr + annualMrr * 12;

    const mRate = tier.monthlyChurnPct / 100;
    const aRate = mRate * ANNUAL_CHURN_MULTIPLIER;
    const monthlyRetained12 = Math.pow(1 - mRate, 12);
    const annualRetained12 = Math.pow(1 - aRate, 12);
    const annualRetentionPct =
      customers > 0
        ? ((monthlyCustomers * monthlyRetained12 + annualCustomers * annualRetained12) / customers) * 100
        : 0;

    return {
      id: tier.id,
      name: tier.name,
      listPrice,
      annualDiscountPct,
      annualUpfrontPrice,
      annualEffectiveMonthlyPrice,
      annualAdoptionPct,
      monthlyChurnPct: tier.monthlyChurnPct,
      annualMonthlyChurnEquivPct: tier.monthlyChurnPct * ANNUAL_CHURN_MULTIPLIER,
      grossMarginPct: tier.grossMarginPct,
      customers,
      monthlyCustomers,
      annualCustomers,
      listMrr,
      monthlyMrr,
      annualMrr,
      totalMrr,
      totalArr,
      discountLeakageMrr,
      discountLeakageArr,
      discountLeakagePct,
      grossProfitMrr,
      upfrontCashMonth1,
      annualRetentionPct,
    };
  });

  const customerValues: number[] = tierOutcomes.map((t) => t.customers);
  const monthlyCustomerValues: number[] = tierOutcomes.map((t) => t.monthlyCustomers);
  const annualCustomerValues: number[] = tierOutcomes.map((t) => t.annualCustomers);
  const listMrrValues: number[] = tierOutcomes.map((t) => t.listMrr);
  const monthlyMrrValues: number[] = tierOutcomes.map((t) => t.monthlyMrr);
  const annualMrrValues: number[] = tierOutcomes.map((t) => t.annualMrr);
  const totalMrrValues: number[] = tierOutcomes.map((t) => t.totalMrr);
  const grossProfitMrrValues: number[] = tierOutcomes.map((t) => t.grossProfitMrr);
  const upfrontCashValues: number[] = tierOutcomes.map((t) => t.upfrontCashMonth1);

  const totalCustomers = customerValues.reduce((sum, v) => sum + v, 0);
  const monthlyCustomers = monthlyCustomerValues.reduce((sum, v) => sum + v, 0);
  const annualCustomers = annualCustomerValues.reduce((sum, v) => sum + v, 0);
  const listMrr = listMrrValues.reduce((sum, v) => sum + v, 0);
  const monthlyMrr = monthlyMrrValues.reduce((sum, v) => sum + v, 0);
  const annualMrr = annualMrrValues.reduce((sum, v) => sum + v, 0);
  const totalMrr = totalMrrValues.reduce((sum, v) => sum + v, 0);
  const totalArr = totalMrr * 12;
  const grossProfitMrr = grossProfitMrrValues.reduce((sum, v) => sum + v, 0);
  const grossProfitArr = grossProfitMrr * 12;
  const upfrontCashMonth1 = upfrontCashValues.reduce((sum, v) => sum + v, 0);

  const effectiveArpu = totalCustomers > 0 ? totalMrr / totalCustomers : 0;
  const discountLeakageMrr = listMrr - totalMrr;
  const discountLeakageArr = discountLeakageMrr * 12;
  const discountLeakagePct = listMrr > 0 ? (discountLeakageMrr / listMrr) * 100 : 0;
  const blendedGrossMarginPct = totalMrr > 0 ? (grossProfitMrr / totalMrr) * 100 : 0;
  const deferredRevenueMonth1 = Math.max(0, upfrontCashMonth1 - totalMrr);
  const annualShareOfMrrPct = totalMrr > 0 ? (annualMrr / totalMrr) * 100 : 0;
  const annualShareOfCustomersPct = totalCustomers > 0 ? (annualCustomers / totalCustomers) * 100 : 0;

  const churnWeightedValues: number[] = tierOutcomes.map((t) => {
    const mShare = t.monthlyCustomers * t.monthlyChurnPct;
    const aShare = t.annualCustomers * t.annualMonthlyChurnEquivPct;
    return mShare + aShare;
  });
  const weightedMonthlyChurnPct =
    totalCustomers > 0 ? churnWeightedValues.reduce((sum, v) => sum + v, 0) / totalCustomers : 0;

  const retained12WeightedValues: number[] = tierOutcomes.map(
    (t) => t.customers * (t.annualRetentionPct / 100),
  );
  const annualRetentionPct =
    totalCustomers > 0
      ? (retained12WeightedValues.reduce((sum, v) => sum + v, 0) / totalCustomers) * 100
      : 0;

  const projection12m: MonthlyProjectionPoint[] = [];
  let cumulativeCash = 0;
  let cumulativeRecognized = 0;

  for (let m = 1; m <= 12; m += 1) {
    let monthCash = 0;
    let monthRecognized = 0;
    let monthActive = 0;

    for (const tier of tierOutcomes) {
      const mRate = tier.monthlyChurnPct / 100;
      const survivingMonthly = tier.monthlyCustomers * Math.pow(1 - mRate, m - 1);
      const monthlyCash = survivingMonthly * tier.listPrice;
      const annualCash = m === 1 ? tier.annualCustomers * tier.annualUpfrontPrice : 0;

      monthCash += monthlyCash + annualCash;
      monthRecognized += monthlyCash + tier.annualMrr;
      monthActive += survivingMonthly + tier.annualCustomers;
    }

    cumulativeCash += monthCash;
    cumulativeRecognized += monthRecognized;

    projection12m.push({
      month: m,
      cashCollected: monthCash,
      cumulativeCash,
      recognizedRevenue: monthRecognized,
      cumulativeRecognized,
      activeCustomers: monthActive,
    });
  }

  return {
    tiers: tierOutcomes,
    totalCustomers,
    monthlyCustomers,
    annualCustomers,
    listMrr,
    monthlyMrr,
    annualMrr,
    totalMrr,
    totalArr,
    effectiveArpu,
    discountLeakageMrr,
    discountLeakageArr,
    discountLeakagePct,
    grossProfitMrr,
    grossProfitArr,
    blendedGrossMarginPct,
    upfrontCashMonth1,
    deferredRevenueMonth1,
    annualShareOfMrrPct,
    annualShareOfCustomersPct,
    weightedMonthlyChurnPct,
    annualRetentionPct,
    retentionMultiplier,
    customerDropOffPct,
    projection12m,
    cumulativeCash12m: cumulativeCash,
    cumulativeRecognized12m: cumulativeRecognized,
  };
}

function pctDelta(scenarioVal: number, baselineVal: number): number {
  if (baselineVal === 0) return 0;
  return ((scenarioVal - baselineVal) / baselineVal) * 100;
}

export function simulatePricing(
  tiers: readonly PricingTier[],
  levers: ScenarioLevers,
): SimulationComparison {
  const baseline = evaluateSnapshot(tiers, {
    priceAdjustmentPct: 0,
    annualDiscountShiftPp: 0,
    annualAdoptionShiftPp: 0,
    elasticityFactor: levers.elasticityFactor,
  });
  const scenario = evaluateSnapshot(tiers, levers);

  return {
    baseline,
    scenario,
    deltas: {
      mrr: scenario.totalMrr - baseline.totalMrr,
      mrrPct: pctDelta(scenario.totalMrr, baseline.totalMrr),
      arr: scenario.totalArr - baseline.totalArr,
      arpu: scenario.effectiveArpu - baseline.effectiveArpu,
      customers: scenario.totalCustomers - baseline.totalCustomers,
      customersPct: pctDelta(scenario.totalCustomers, baseline.totalCustomers),
      discountLeakageArr: scenario.discountLeakageArr - baseline.discountLeakageArr,
      discountLeakagePctPp: scenario.discountLeakagePct - baseline.discountLeakagePct,
      upfrontCashMonth1: scenario.upfrontCashMonth1 - baseline.upfrontCashMonth1,
      upfrontCashMonth1Pct: pctDelta(scenario.upfrontCashMonth1, baseline.upfrontCashMonth1),
      annualRetentionPctPp: scenario.annualRetentionPct - baseline.annualRetentionPct,
      cumulativeCash12m: scenario.cumulativeCash12m - baseline.cumulativeCash12m,
      cumulativeCash12mPct: pctDelta(scenario.cumulativeCash12m, baseline.cumulativeCash12m),
      grossProfitArr: scenario.grossProfitArr - baseline.grossProfitArr,
    },
    elasticityWarning: levers.priceAdjustmentPct > 0 && scenario.customerDropOffPct >= 5,
    hasPriceHike: levers.priceAdjustmentPct > 0,
  };
}

function fmtUsdPlain(value: number): string {
  const sign = value < 0 ? '-' : '';
  return `${sign}$${Math.abs(value).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function fmtSignedUsd(value: number): string {
  const prefix = value > 0 ? '+' : '';
  return `${prefix}${fmtUsdPlain(value)}`;
}

function fmtSignedPct(value: number): string {
  const prefix = value > 0 ? '+' : '';
  return `${prefix}${value.toFixed(2)}%`;
}

export type ReportLabels = {
  title: string;
  metric: string;
  baseline: string;
  scenario: string;
  delta: string;
  mrr: string;
  arr: string;
  arpu: string;
  customers: string;
  discountLeakage: string;
  upfrontCash: string;
  cumulativeCash12m: string;
  annualRetention: string;
  grossProfitArr: string;
  tierHeading: string;
  tier: string;
  listPrice: string;
  annualDiscount: string;
  annualAdoption: string;
  monthlyMrr: string;
  annualMrr: string;
  totalMrr: string;
  leversNote: string;
};

export const DEFAULT_REPORT_LABELS: ReportLabels = {
  title: 'Pricing Tier & Annual Discount Revenue Simulation',
  metric: 'Metric',
  baseline: 'Baseline',
  scenario: 'Scenario',
  delta: 'Delta',
  mrr: 'MRR (Normalized)',
  arr: 'ARR (12x MRR)',
  arpu: 'Effective ARPU',
  customers: 'Active Customers',
  discountLeakage: 'Annual Discount Leakage',
  upfrontCash: 'Month-1 Upfront Cash',
  cumulativeCash12m: '12-Month Cumulative Cash',
  annualRetention: '12-Month Retention',
  grossProfitArr: 'Gross Profit ARR',
  tierHeading: 'Scenario Tier Breakdown',
  tier: 'Tier',
  listPrice: 'List Price/mo',
  annualDiscount: 'Annual Discount',
  annualAdoption: 'Annual Share',
  monthlyMrr: 'Monthly MRR',
  annualMrr: 'Annual MRR',
  totalMrr: 'Total MRR',
  leversNote: 'Levers',
};

export function buildMarkdownSummary(
  result: SimulationComparison,
  levers: ScenarioLevers,
  labels: ReportLabels = DEFAULT_REPORT_LABELS,
): string {
  const b = result.baseline;
  const s = result.scenario;
  const d = result.deltas;

  const lines: string[] = [
    `## ${labels.title}`,
    '',
    `${labels.leversNote}: price ${levers.priceAdjustmentPct >= 0 ? '+' : ''}${levers.priceAdjustmentPct}%, discount ${levers.annualDiscountShiftPp >= 0 ? '+' : ''}${levers.annualDiscountShiftPp} pp, adoption ${levers.annualAdoptionShiftPp >= 0 ? '+' : ''}${levers.annualAdoptionShiftPp} pp, elasticity ${levers.elasticityFactor.toFixed(2)}.`,
    '',
    `| ${labels.metric} | ${labels.baseline} | ${labels.scenario} | ${labels.delta} |`,
    '| --- | ---: | ---: | ---: |',
    `| ${labels.mrr} | ${fmtUsdPlain(b.totalMrr)} | ${fmtUsdPlain(s.totalMrr)} | ${fmtSignedUsd(d.mrr)} (${fmtSignedPct(d.mrrPct)}) |`,
    `| ${labels.arr} | ${fmtUsdPlain(b.totalArr)} | ${fmtUsdPlain(s.totalArr)} | ${fmtSignedUsd(d.arr)} |`,
    `| ${labels.arpu} | ${fmtUsdPlain(b.effectiveArpu)} | ${fmtUsdPlain(s.effectiveArpu)} | ${fmtSignedUsd(d.arpu)} |`,
    `| ${labels.customers} | ${b.totalCustomers.toFixed(1)} | ${s.totalCustomers.toFixed(1)} | ${d.customers >= 0 ? '+' : ''}${d.customers.toFixed(1)} (${fmtSignedPct(d.customersPct)}) |`,
    `| ${labels.discountLeakage} | ${fmtUsdPlain(b.discountLeakageArr)} (${b.discountLeakagePct.toFixed(2)}%) | ${fmtUsdPlain(s.discountLeakageArr)} (${s.discountLeakagePct.toFixed(2)}%) | ${fmtSignedUsd(d.discountLeakageArr)} |`,
    `| ${labels.upfrontCash} | ${fmtUsdPlain(b.upfrontCashMonth1)} | ${fmtUsdPlain(s.upfrontCashMonth1)} | ${fmtSignedUsd(d.upfrontCashMonth1)} (${fmtSignedPct(d.upfrontCashMonth1Pct)}) |`,
    `| ${labels.cumulativeCash12m} | ${fmtUsdPlain(b.cumulativeCash12m)} | ${fmtUsdPlain(s.cumulativeCash12m)} | ${fmtSignedUsd(d.cumulativeCash12m)} (${fmtSignedPct(d.cumulativeCash12mPct)}) |`,
    `| ${labels.annualRetention} | ${b.annualRetentionPct.toFixed(2)}% | ${s.annualRetentionPct.toFixed(2)}% | ${d.annualRetentionPctPp >= 0 ? '+' : ''}${d.annualRetentionPctPp.toFixed(2)} pp |`,
    `| ${labels.grossProfitArr} | ${fmtUsdPlain(b.grossProfitArr)} | ${fmtUsdPlain(s.grossProfitArr)} | ${fmtSignedUsd(d.grossProfitArr)} |`,
    '',
    `### ${labels.tierHeading}`,
    '',
    `| ${labels.tier} | ${labels.listPrice} | ${labels.annualDiscount} | ${labels.annualAdoption} | ${labels.monthlyMrr} | ${labels.annualMrr} | ${labels.totalMrr} |`,
    '| --- | ---: | ---: | ---: | ---: | ---: | ---: |',
  ];

  for (const t of s.tiers) {
    lines.push(
      `| ${t.name} | ${fmtUsdPlain(t.listPrice)} | ${t.annualDiscountPct.toFixed(1)}% | ${t.annualAdoptionPct.toFixed(1)}% | ${fmtUsdPlain(t.monthlyMrr)} | ${fmtUsdPlain(t.annualMrr)} | ${fmtUsdPlain(t.totalMrr)} |`,
    );
  }

  return lines.join('\n');
}

function csvCell(value: string | number): string {
  const str = String(value);
  if (/[",\n]/.test(str)) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

export function buildCsvReport(result: SimulationComparison): string {
  const rows: string[] = [
    [
      'section',
      'name',
      'month_or_tier_index',
      'baseline_value',
      'scenario_value',
      'delta_value',
      'monthly_mrr',
      'annual_mrr',
      'discount_leakage_arr',
      'annual_retention_pct',
    ].join(','),
  ];

  const b = result.baseline;
  const s = result.scenario;
  const d = result.deltas;

  rows.push(
    ['summary', 'mrr', '', b.totalMrr.toFixed(2), s.totalMrr.toFixed(2), d.mrr.toFixed(2), s.monthlyMrr.toFixed(2), s.annualMrr.toFixed(2), s.discountLeakageArr.toFixed(2), s.annualRetentionPct.toFixed(2)].map(csvCell).join(','),
  );
  rows.push(
    ['summary', 'arr', '', b.totalArr.toFixed(2), s.totalArr.toFixed(2), d.arr.toFixed(2), '', '', '', ''].map(csvCell).join(','),
  );
  rows.push(
    ['summary', 'effective_arpu', '', b.effectiveArpu.toFixed(2), s.effectiveArpu.toFixed(2), d.arpu.toFixed(2), '', '', '', ''].map(csvCell).join(','),
  );
  rows.push(
    ['summary', 'customers', '', b.totalCustomers.toFixed(2), s.totalCustomers.toFixed(2), d.customers.toFixed(2), '', '', '', ''].map(csvCell).join(','),
  );
  rows.push(
    ['summary', 'upfront_cash_month1', '', b.upfrontCashMonth1.toFixed(2), s.upfrontCashMonth1.toFixed(2), d.upfrontCashMonth1.toFixed(2), '', '', '', ''].map(csvCell).join(','),
  );
  rows.push(
    ['summary', 'cumulative_cash_12m', '', b.cumulativeCash12m.toFixed(2), s.cumulativeCash12m.toFixed(2), d.cumulativeCash12m.toFixed(2), '', '', '', ''].map(csvCell).join(','),
  );

  s.tiers.forEach((tier, idx) => {
    const baseTier = b.tiers[idx];
    rows.push(
      [
        'tier',
        tier.name,
        idx + 1,
        baseTier ? baseTier.totalMrr.toFixed(2) : '',
        tier.totalMrr.toFixed(2),
        baseTier ? (tier.totalMrr - baseTier.totalMrr).toFixed(2) : '',
        tier.monthlyMrr.toFixed(2),
        tier.annualMrr.toFixed(2),
        tier.discountLeakageArr.toFixed(2),
        tier.annualRetentionPct.toFixed(2),
      ].map(csvCell).join(','),
    );
  });

  s.projection12m.forEach((pt, idx) => {
    const basePt = b.projection12m[idx];
    rows.push(
      [
        'cash_12m',
        `month_${pt.month}`,
        pt.month,
        basePt ? basePt.cumulativeCash.toFixed(2) : '',
        pt.cumulativeCash.toFixed(2),
        basePt ? (pt.cumulativeCash - basePt.cumulativeCash).toFixed(2) : '',
        '',
        '',
        '',
        '',
      ].map(csvCell).join(','),
    );
  });

  return rows.join('\n');
}
