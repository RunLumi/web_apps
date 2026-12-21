export type WorkbenchMode = 'creator' | 'sponsor';

export type NicheId =
  | 'b2b-saas'
  | 'finance'
  | 'tech-dev'
  | 'marketing'
  | 'creator-indie'
  | 'health'
  | 'lifestyle';

export type PlacementId = 'primary' | 'secondary' | 'dedicated';

export type PresetId =
  | 'b2b-saas-weekly'
  | 'indie-dev-digest'
  | 'finance-daily'
  | 'local-city-guide';

export type RoiVerdict = 'strong' | 'positive' | 'near-even' | 'loss';

export type NicheBenchmark = {
  id: NicheId;
  cpmLow: number;
  cpmFair: number;
  cpmPremium: number;
  typicalCtrPct: number;
};

export type PlacementMultiplier = {
  id: PlacementId;
  multiplier: number;
};

export type CreatorInput = {
  subscribers: number;
  openRatePct: number;
  mppAdjust: boolean;
  mppHaircutPct: number;
  ctrPct: number;
  niche: NicheId;
  placement: PlacementId;
  sendsPerMonth: number;
  fillRatePct: number;
  espCostMonthly: number;
  monthlyGrowthPct: number;
  monthlyChurnPct: number;
};

export type SponsorInput = {
  adFee: number;
  impressions: number;
  ctrPct: number;
  conversionPct: number;
  aov: number;
  grossMarginPct: number;
};

export type BundlePackage = {
  issues: number;
  discountPct: number;
  perIssue: number;
  totalPrice: number;
  savings: number;
};

export type ProjectionPoint = {
  month: number;
  subscribers: number;
  verifiedOpens: number;
  fairRate: number;
  grossRevenue: number;
  espCost: number;
  netProfit: number;
  cumulativeNetProfit: number;
};

export type CreatorResult = {
  effectiveOpenRatePct: number;
  mppInflatedOpenRatePct: number;
  reportedOpens: number;
  verifiedOpens: number;
  mppInflatedOpens: number;
  estimatedClicks: number;
  cpmLow: number;
  cpmFair: number;
  cpmPremium: number;
  placementMultiplier: number;
  lowRate: number;
  fairRate: number;
  premiumRate: number;
  eCpmOpens: number;
  eCpmSubscribers: number;
  eCpc: number | null;
  filledIssuesPerMonth: number;
  grossMonthlyRevenue: number;
  netMonthlyProfit: number;
  annualGrossRevenue: number;
  annualNetProfit: number;
  profitMarginPct: number;
  revenuePerSubscriberMonthly: number;
  breakEvenIssuesPerMonth: number | null;
  bundles: BundlePackage[];
  projection: ProjectionPoint[];
};

export type SponsorResult = {
  clicks: number;
  customers: number;
  revenue: number;
  grossProfit: number;
  netProfit: number;
  roiPct: number;
  roas: number;
  cpc: number | null;
  cpa: number | null;
  cpm: number;
  marginPerCustomer: number;
  breakEvenCustomers: number;
  breakEvenCtrPct: number;
  breakEvenConversionPct: number | null;
  isProfitable: boolean;
  verdict: RoiVerdict;
};

export type CreatorValidationErrorKey =
  | 'errSubscribers'
  | 'errOpenRate'
  | 'errMppHaircut'
  | 'errCtr'
  | 'errSends'
  | 'errFillRate'
  | 'errEspCost'
  | 'errGrowth'
  | 'errChurn';

export type SponsorValidationErrorKey =
  | 'errAdFee'
  | 'errImpressions'
  | 'errSponsorCtr'
  | 'errConversion'
  | 'errAov'
  | 'errGrossMargin';

export type CreatorPreset = {
  id: PresetId;
  creator: CreatorInput;
  sponsorDefaults: {
    conversionPct: number;
    aov: number;
    grossMarginPct: number;
  };
};

export type RateCardSummaryLabels = {
  heading: string;
  nicheLine: string;
  placementLine: string;
  audienceLine: string;
  verifiedOpensLine: string;
  estimatedClicksLine: string;
  mppAdjustedTag: string;
  ratesHeading: string;
  lowLabel: string;
  fairLabel: string;
  premiumLabel: string;
  ecpmOpensLabel: string;
  ecpmSubsLabel: string;
  ecpcLabel: string;
  bundlesHeading: string;
  bundleItemFormat: (issues: number, discountPct: number, perIssue: string, total: string) => string;
  economicsHeading: string;
  monthlyGrossLabel: string;
  monthlyNetLabel: string;
  annualNetLabel: string;
  subscribersUnit: string;
  naValue: string;
};

export type SponsorSummaryLabels = {
  heading: string;
  feeLabel: string;
  impressionsLabel: string;
  clicksLabel: string;
  customersLabel: string;
  revenueLabel: string;
  grossProfitLabel: string;
  netProfitLabel: string;
  roiLabel: string;
  roasLabel: string;
  cpaLabel: string;
  breakEvenHeading: string;
  breakEvenCtrLabel: string;
  breakEvenConvLabel: string;
  breakEvenCustLabel: string;
  naValue: string;
};

export type CsvHeaders = {
  month: string;
  subscribers: string;
  verifiedOpens: string;
  fairRate: string;
  grossRevenue: string;
  espCost: string;
  netProfit: string;
  cumulativeProfit: string;
};

export const BOUNDS = {
  minSubscribers: 100,
  maxSubscribers: 5_000_000,
  minOpenRatePct: 1,
  maxOpenRatePct: 100,
  minMppHaircutPct: 0,
  maxMppHaircutPct: 50,
  minCtrPct: 0.1,
  maxCtrPct: 25,
  minSendsPerMonth: 1,
  maxSendsPerMonth: 31,
  minFillRatePct: 0,
  maxFillRatePct: 100,
  minEspCost: 0,
  maxEspCost: 100_000,
  minGrowthPct: 0,
  maxGrowthPct: 50,
  minChurnPct: 0,
  maxChurnPct: 30,
  minAdFee: 1,
  maxAdFee: 1_000_000,
  minImpressions: 100,
  maxImpressions: 10_000_000,
  minSponsorCtrPct: 0.05,
  maxSponsorCtrPct: 30,
  minConversionPct: 0.05,
  maxConversionPct: 50,
  minAov: 1,
  maxAov: 1_000_000,
  minGrossMarginPct: 1,
  maxGrossMarginPct: 100,
} as const;

export const NICHE_ORDER: readonly NicheId[] = [
  'b2b-saas',
  'finance',
  'tech-dev',
  'marketing',
  'creator-indie',
  'health',
  'lifestyle',
];

export const NICHE_BENCHMARKS: Record<NicheId, NicheBenchmark> = {
  'b2b-saas': { id: 'b2b-saas', cpmLow: 38, cpmFair: 55, cpmPremium: 78, typicalCtrPct: 4.0 },
  finance: { id: 'finance', cpmLow: 42, cpmFair: 65, cpmPremium: 95, typicalCtrPct: 3.2 },
  'tech-dev': { id: 'tech-dev', cpmLow: 30, cpmFair: 45, cpmPremium: 65, typicalCtrPct: 5.0 },
  marketing: { id: 'marketing', cpmLow: 32, cpmFair: 48, cpmPremium: 68, typicalCtrPct: 3.6 },
  'creator-indie': { id: 'creator-indie', cpmLow: 20, cpmFair: 32, cpmPremium: 48, typicalCtrPct: 4.2 },
  health: { id: 'health', cpmLow: 22, cpmFair: 35, cpmPremium: 52, typicalCtrPct: 3.4 },
  lifestyle: { id: 'lifestyle', cpmLow: 15, cpmFair: 25, cpmPremium: 38, typicalCtrPct: 3.8 },
};

export const PLACEMENT_ORDER: readonly PlacementId[] = ['primary', 'secondary', 'dedicated'];

export const PLACEMENT_MULTIPLIERS: Record<PlacementId, PlacementMultiplier> = {
  primary: { id: 'primary', multiplier: 1.0 },
  secondary: { id: 'secondary', multiplier: 0.45 },
  dedicated: { id: 'dedicated', multiplier: 2.25 },
};

export const BUNDLE_TIERS: readonly { issues: number; discountPct: number }[] = [
  { issues: 1, discountPct: 0 },
  { issues: 4, discountPct: 10 },
  { issues: 8, discountPct: 15 },
  { issues: 12, discountPct: 20 },
];

export const PRESET_ORDER: readonly PresetId[] = [
  'b2b-saas-weekly',
  'indie-dev-digest',
  'finance-daily',
  'local-city-guide',
];

export const CREATOR_PRESETS: Record<PresetId, CreatorPreset> = {
  'b2b-saas-weekly': {
    id: 'b2b-saas-weekly',
    creator: {
      subscribers: 15000,
      openRatePct: 45,
      mppAdjust: true,
      mppHaircutPct: 20,
      ctrPct: 4.0,
      niche: 'b2b-saas',
      placement: 'primary',
      sendsPerMonth: 4,
      fillRatePct: 80,
      espCostMonthly: 149,
      monthlyGrowthPct: 6,
      monthlyChurnPct: 1.5,
    },
    sponsorDefaults: {
      conversionPct: 4.0,
      aov: 180,
      grossMarginPct: 75,
    },
  },
  'indie-dev-digest': {
    id: 'indie-dev-digest',
    creator: {
      subscribers: 8000,
      openRatePct: 50,
      mppAdjust: true,
      mppHaircutPct: 20,
      ctrPct: 5.0,
      niche: 'tech-dev',
      placement: 'primary',
      sendsPerMonth: 4,
      fillRatePct: 75,
      espCostMonthly: 79,
      monthlyGrowthPct: 8,
      monthlyChurnPct: 1.5,
    },
    sponsorDefaults: {
      conversionPct: 3.5,
      aov: 120,
      grossMarginPct: 80,
    },
  },
  'finance-daily': {
    id: 'finance-daily',
    creator: {
      subscribers: 50000,
      openRatePct: 42,
      mppAdjust: true,
      mppHaircutPct: 22,
      ctrPct: 3.2,
      niche: 'finance',
      placement: 'primary',
      sendsPerMonth: 20,
      fillRatePct: 70,
      espCostMonthly: 650,
      monthlyGrowthPct: 5,
      monthlyChurnPct: 2.0,
    },
    sponsorDefaults: {
      conversionPct: 2.8,
      aov: 240,
      grossMarginPct: 70,
    },
  },
  'local-city-guide': {
    id: 'local-city-guide',
    creator: {
      subscribers: 22000,
      openRatePct: 48,
      mppAdjust: true,
      mppHaircutPct: 25,
      ctrPct: 3.8,
      niche: 'lifestyle',
      placement: 'primary',
      sendsPerMonth: 8,
      fillRatePct: 65,
      espCostMonthly: 220,
      monthlyGrowthPct: 4.5,
      monthlyChurnPct: 1.5,
    },
    sponsorDefaults: {
      conversionPct: 5.0,
      aov: 75,
      grossMarginPct: 60,
    },
  },
};

export const DEFAULT_CREATOR_INPUT: CreatorInput = CREATOR_PRESETS['b2b-saas-weekly'].creator;

export const DEFAULT_SPONSOR_INPUT: SponsorInput = {
  adFee: 297,
  impressions: 5400,
  ctrPct: 4.0,
  conversionPct: 4.0,
  aov: 180,
  grossMarginPct: 75,
};

function isFiniteInRange(val: number, min: number, max: number): boolean {
  return Number.isFinite(val) && val >= min && val <= max;
}

export function validateCreatorInput(input: CreatorInput): CreatorValidationErrorKey[] {
  const errors: CreatorValidationErrorKey[] = [];
  if (!isFiniteInRange(input.subscribers, BOUNDS.minSubscribers, BOUNDS.maxSubscribers)) {
    errors.push('errSubscribers');
  }
  if (!isFiniteInRange(input.openRatePct, BOUNDS.minOpenRatePct, BOUNDS.maxOpenRatePct)) {
    errors.push('errOpenRate');
  }
  if (!isFiniteInRange(input.mppHaircutPct, BOUNDS.minMppHaircutPct, BOUNDS.maxMppHaircutPct)) {
    errors.push('errMppHaircut');
  }
  if (!isFiniteInRange(input.ctrPct, BOUNDS.minCtrPct, BOUNDS.maxCtrPct)) {
    errors.push('errCtr');
  }
  if (!isFiniteInRange(input.sendsPerMonth, BOUNDS.minSendsPerMonth, BOUNDS.maxSendsPerMonth)) {
    errors.push('errSends');
  }
  if (!isFiniteInRange(input.fillRatePct, BOUNDS.minFillRatePct, BOUNDS.maxFillRatePct)) {
    errors.push('errFillRate');
  }
  if (!isFiniteInRange(input.espCostMonthly, BOUNDS.minEspCost, BOUNDS.maxEspCost)) {
    errors.push('errEspCost');
  }
  if (!isFiniteInRange(input.monthlyGrowthPct, BOUNDS.minGrowthPct, BOUNDS.maxGrowthPct)) {
    errors.push('errGrowth');
  }
  if (!isFiniteInRange(input.monthlyChurnPct, BOUNDS.minChurnPct, BOUNDS.maxChurnPct)) {
    errors.push('errChurn');
  }
  return errors;
}

export function validateSponsorInput(input: SponsorInput): SponsorValidationErrorKey[] {
  const errors: SponsorValidationErrorKey[] = [];
  if (!isFiniteInRange(input.adFee, BOUNDS.minAdFee, BOUNDS.maxAdFee)) {
    errors.push('errAdFee');
  }
  if (!isFiniteInRange(input.impressions, BOUNDS.minImpressions, BOUNDS.maxImpressions)) {
    errors.push('errImpressions');
  }
  if (!isFiniteInRange(input.ctrPct, BOUNDS.minSponsorCtrPct, BOUNDS.maxSponsorCtrPct)) {
    errors.push('errSponsorCtr');
  }
  if (!isFiniteInRange(input.conversionPct, BOUNDS.minConversionPct, BOUNDS.maxConversionPct)) {
    errors.push('errConversion');
  }
  if (!isFiniteInRange(input.aov, BOUNDS.minAov, BOUNDS.maxAov)) {
    errors.push('errAov');
  }
  if (!isFiniteInRange(input.grossMarginPct, BOUNDS.minGrossMarginPct, BOUNDS.maxGrossMarginPct)) {
    errors.push('errGrossMargin');
  }
  return errors;
}

export function calculateCreatorRateCard(input: CreatorInput): CreatorResult {
  const benchmark = NICHE_BENCHMARKS[input.niche];
  const placementMultiplier = PLACEMENT_MULTIPLIERS[input.placement].multiplier;

  const effectiveOpenRatePct = input.mppAdjust
    ? input.openRatePct * (1 - input.mppHaircutPct / 100)
    : input.openRatePct;
  const mppInflatedOpenRatePct = input.openRatePct - effectiveOpenRatePct;

  const reportedOpens = input.subscribers * (input.openRatePct / 100);
  const verifiedOpens = input.subscribers * (effectiveOpenRatePct / 100);
  const mppInflatedOpens = reportedOpens - verifiedOpens;
  const estimatedClicks = verifiedOpens * (input.ctrPct / 100);

  const cpmLow = benchmark.cpmLow * placementMultiplier;
  const cpmFair = benchmark.cpmFair * placementMultiplier;
  const cpmPremium = benchmark.cpmPremium * placementMultiplier;

  const lowRate = (verifiedOpens / 1000) * cpmLow;
  const fairRate = (verifiedOpens / 1000) * cpmFair;
  const premiumRate = (verifiedOpens / 1000) * cpmPremium;

  const eCpmOpens = verifiedOpens > 0 ? (fairRate / verifiedOpens) * 1000 : 0;
  const eCpmSubscribers = input.subscribers > 0 ? (fairRate / input.subscribers) * 1000 : 0;
  const eCpc = estimatedClicks > 0 ? fairRate / estimatedClicks : null;

  const filledIssuesPerMonth = input.sendsPerMonth * (input.fillRatePct / 100);
  const grossMonthlyRevenue = filledIssuesPerMonth * fairRate;
  const netMonthlyProfit = grossMonthlyRevenue - input.espCostMonthly;
  const annualGrossRevenue = grossMonthlyRevenue * 12;
  const annualNetProfit = netMonthlyProfit * 12;
  const profitMarginPct =
    grossMonthlyRevenue > 0 ? (netMonthlyProfit / grossMonthlyRevenue) * 100 : 0;
  const revenuePerSubscriberMonthly =
    input.subscribers > 0 ? grossMonthlyRevenue / input.subscribers : 0;
  const breakEvenIssuesPerMonth = fairRate > 0 ? input.espCostMonthly / fairRate : null;

  const bundles: BundlePackage[] = BUNDLE_TIERS.map(({ issues, discountPct }) => {
    const undiscountedTotal = fairRate * issues;
    const totalPrice = undiscountedTotal * (1 - discountPct / 100);
    const perIssue = totalPrice / issues;
    const savings = undiscountedTotal - totalPrice;
    return { issues, discountPct, perIssue, totalPrice, savings };
  });

  const compoundFactor = (1 + input.monthlyGrowthPct / 100) * (1 - input.monthlyChurnPct / 100);
  const projection: ProjectionPoint[] = [];
  let currentSubs = input.subscribers;
  let cumulativeNetProfit = 0;

  for (let month = 1; month <= 12; month++) {
    if (month > 1) {
      currentSubs = currentSubs * compoundFactor;
    }
    const monthVerifiedOpens = currentSubs * (effectiveOpenRatePct / 100);
    const monthFairRate = (monthVerifiedOpens / 1000) * cpmFair;
    const monthGrossRevenue = filledIssuesPerMonth * monthFairRate;
    const monthNetProfit = monthGrossRevenue - input.espCostMonthly;
    cumulativeNetProfit += monthNetProfit;

    projection.push({
      month,
      subscribers: currentSubs,
      verifiedOpens: monthVerifiedOpens,
      fairRate: monthFairRate,
      grossRevenue: monthGrossRevenue,
      espCost: input.espCostMonthly,
      netProfit: monthNetProfit,
      cumulativeNetProfit,
    });
  }

  return {
    effectiveOpenRatePct,
    mppInflatedOpenRatePct,
    reportedOpens,
    verifiedOpens,
    mppInflatedOpens,
    estimatedClicks,
    cpmLow,
    cpmFair,
    cpmPremium,
    placementMultiplier,
    lowRate,
    fairRate,
    premiumRate,
    eCpmOpens,
    eCpmSubscribers,
    eCpc,
    filledIssuesPerMonth,
    grossMonthlyRevenue,
    netMonthlyProfit,
    annualGrossRevenue,
    annualNetProfit,
    profitMarginPct,
    revenuePerSubscriberMonthly,
    breakEvenIssuesPerMonth,
    bundles,
    projection,
  };
}

export function calculateSponsorRoi(input: SponsorInput): SponsorResult {
  const clicks = input.impressions * (input.ctrPct / 100);
  const customers = clicks * (input.conversionPct / 100);
  const revenue = customers * input.aov;
  const grossProfit = revenue * (input.grossMarginPct / 100);
  const netProfit = grossProfit - input.adFee;
  const roiPct = input.adFee > 0 ? (netProfit / input.adFee) * 100 : 0;
  const roas = input.adFee > 0 ? revenue / input.adFee : 0;
  const cpc = clicks > 0 ? input.adFee / clicks : null;
  const cpa = customers > 0 ? input.adFee / customers : null;
  const cpm = input.impressions > 0 ? (input.adFee / input.impressions) * 1000 : 0;

  const marginPerCustomer = input.aov * (input.grossMarginPct / 100);
  const breakEvenCustomers = marginPerCustomer > 0 ? input.adFee / marginPerCustomer : 0;
  const convFraction = input.conversionPct / 100;
  const breakEvenCtrPct =
    input.impressions > 0 && convFraction > 0
      ? (breakEvenCustomers / (input.impressions * convFraction)) * 100
      : 0;
  const breakEvenConversionPct = clicks > 0 ? (breakEvenCustomers / clicks) * 100 : null;

  let verdict: RoiVerdict = 'loss';
  if (roiPct >= 100) verdict = 'strong';
  else if (roiPct >= 0) verdict = 'positive';
  else if (roiPct >= -25) verdict = 'near-even';

  return {
    clicks,
    customers,
    revenue,
    grossProfit,
    netProfit,
    roiPct,
    roas,
    cpc,
    cpa,
    cpm,
    marginPerCustomer,
    breakEvenCustomers,
    breakEvenCtrPct,
    breakEvenConversionPct,
    isProfitable: netProfit >= 0,
    verdict,
  };
}

export function buildSponsorInputFromCreator(
  creator: CreatorInput,
  result: CreatorResult,
  existingSponsor: SponsorInput,
): SponsorInput {
  const safeAdFee = Math.min(BOUNDS.maxAdFee, Math.max(BOUNDS.minAdFee, Number(result.fairRate.toFixed(2))));
  const safeImpressions = Math.min(
    BOUNDS.maxImpressions,
    Math.max(BOUNDS.minImpressions, Math.round(result.verifiedOpens)),
  );
  const safeCtr = Math.min(BOUNDS.maxSponsorCtrPct, Math.max(BOUNDS.minSponsorCtrPct, creator.ctrPct));
  return {
    adFee: safeAdFee,
    impressions: safeImpressions,
    ctrPct: safeCtr,
    conversionPct: existingSponsor.conversionPct,
    aov: existingSponsor.aov,
    grossMarginPct: existingSponsor.grossMarginPct,
  };
}

/**
 * Formula-injection-safe CSV cell serializer.
 * Guards against leading =, +, -, @, tab, and carriage return spreadsheet formulas,
 * while preserving genuine numeric negatives (e.g. -149.00).
 */
export function csvEscapeCell(value: string | number): string {
  const raw = String(value);
  const isPureNumber = /^-?\d+(\.\d+)?$/.test(raw);
  const neutralized = !isPureNumber && /^[=+\-@\t\r]/.test(raw) ? "'" + raw : raw;
  if (/[",\r\n]/.test(neutralized) || neutralized !== raw) {
    return `"${neutralized.replaceAll('"', '""')}"`;
  }
  return neutralized;
}

export function buildProjectionCsv(projection: readonly ProjectionPoint[], headers: CsvHeaders): string {
  const headerRow = [
    headers.month,
    headers.subscribers,
    headers.verifiedOpens,
    headers.fairRate,
    headers.grossRevenue,
    headers.espCost,
    headers.netProfit,
    headers.cumulativeProfit,
  ]
    .map((h) => csvEscapeCell(h))
    .join(',');

  const rows = projection.map((pt) =>
    [
      pt.month,
      Math.round(pt.subscribers),
      Math.round(pt.verifiedOpens),
      pt.fairRate.toFixed(2),
      pt.grossRevenue.toFixed(2),
      pt.espCost.toFixed(2),
      pt.netProfit.toFixed(2),
      pt.cumulativeNetProfit.toFixed(2),
    ]
      .map((cell) => csvEscapeCell(cell))
      .join(','),
  );

  return [headerRow, ...rows].join('\r\n');
}

export function buildRateCardSummaryText(
  input: CreatorInput,
  result: CreatorResult,
  nicheName: string,
  placementName: string,
  labels: RateCardSummaryLabels,
  fmtMoney: (n: number) => string,
  fmtInt: (n: number) => string,
  fmtPct: (pct: number) => string,
): string {
  const openSuffix = input.mppAdjust ? ` (${labels.mppAdjustedTag})` : '';
  const lines: string[] = [
    labels.heading,
    `${labels.nicheLine}: ${nicheName}`,
    `${labels.placementLine}: ${placementName}`,
    `${labels.audienceLine}: ${fmtInt(input.subscribers)} ${labels.subscribersUnit}`,
    `${labels.verifiedOpensLine}: ${fmtInt(result.verifiedOpens)} (${fmtPct(result.effectiveOpenRatePct)})${openSuffix}`,
    `${labels.estimatedClicksLine}: ${fmtInt(result.estimatedClicks)} (${fmtPct(input.ctrPct)})`,
    '',
    labels.ratesHeading,
    `- ${labels.lowLabel}: ${fmtMoney(result.lowRate)}`,
    `- ${labels.fairLabel}: ${fmtMoney(result.fairRate)}`,
    `- ${labels.premiumLabel}: ${fmtMoney(result.premiumRate)}`,
    `- ${labels.ecpmOpensLabel}: ${fmtMoney(result.eCpmOpens)} | ${labels.ecpmSubsLabel}: ${fmtMoney(result.eCpmSubscribers)} | ${labels.ecpcLabel}: ${result.eCpc !== null ? fmtMoney(result.eCpc) : labels.naValue}`,
    '',
    labels.bundlesHeading,
    ...result.bundles.map((b) =>
      `- ${labels.bundleItemFormat(b.issues, b.discountPct, fmtMoney(b.perIssue), fmtMoney(b.totalPrice))}`,
    ),
    '',
    labels.economicsHeading,
    `- ${labels.monthlyGrossLabel}: ${fmtMoney(result.grossMonthlyRevenue)}`,
    `- ${labels.monthlyNetLabel}: ${fmtMoney(result.netMonthlyProfit)}`,
    `- ${labels.annualNetLabel}: ${fmtMoney(result.annualNetProfit)}`,
  ];
  return lines.join('\n');
}

export function buildSponsorSummaryText(
  input: SponsorInput,
  result: SponsorResult,
  labels: SponsorSummaryLabels,
  fmtMoney: (n: number) => string,
  fmtNum: (n: number, digits?: number) => string,
  fmtPct: (pct: number) => string,
): string {
  const lines: string[] = [
    labels.heading,
    `- ${labels.feeLabel}: ${fmtMoney(input.adFee)}`,
    `- ${labels.impressionsLabel}: ${fmtNum(input.impressions, 0)}`,
    `- ${labels.clicksLabel}: ${fmtNum(result.clicks, 1)} (${fmtPct(input.ctrPct)})`,
    `- ${labels.customersLabel}: ${fmtNum(result.customers, 2)} (${fmtPct(input.conversionPct)})`,
    `- ${labels.revenueLabel}: ${fmtMoney(result.revenue)}`,
    `- ${labels.grossProfitLabel}: ${fmtMoney(result.grossProfit)} (${fmtPct(input.grossMarginPct)})`,
    `- ${labels.netProfitLabel}: ${fmtMoney(result.netProfit)}`,
    `- ${labels.roiLabel}: ${fmtPct(result.roiPct)}`,
    `- ${labels.roasLabel}: ${fmtNum(result.roas, 2)}x`,
    `- ${labels.cpaLabel}: ${result.cpa !== null ? fmtMoney(result.cpa) : labels.naValue}`,
    '',
    labels.breakEvenHeading,
    `- ${labels.breakEvenCustLabel}: ${fmtNum(result.breakEvenCustomers, 2)}`,
    `- ${labels.breakEvenCtrLabel}: ${fmtPct(result.breakEvenCtrPct)}`,
    `- ${labels.breakEvenConvLabel}: ${result.breakEvenConversionPct !== null ? fmtPct(result.breakEvenConversionPct) : labels.naValue}`,
  ];
  return lines.join('\n');
}
