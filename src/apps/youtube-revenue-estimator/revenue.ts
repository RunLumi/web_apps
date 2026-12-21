/**
 * Pure YouTube creator revenue estimation engine.
 * Zero React, DOM, fetch, or storage dependencies so tests run cleanly in Node 24.
 * All figures are planning estimates, not official YouTube payouts.
 */

export type NicheId =
  | 'finance'
  | 'tech'
  | 'b2b'
  | 'education'
  | 'realEstate'
  | 'fitness'
  | 'travel'
  | 'cooking'
  | 'gaming'
  | 'entertainment'
  | 'music'
  | 'kids';

export type GeoId = 'tier1' | 'westernEurope' | 'globalMixed' | 'latam' | 'seaIndia';

export type SponsorFormat = 'midroll' | 'dedicated';

export type PresetId = 'growingTech' | 'personalFinance' | 'gamingHybrid' | 'cozyVlog';

export type ScenarioKey = 'low' | 'mid' | 'high';

export type RevenueErrorCode =
  | 'invalidNumber'
  | 'monthlyViewsOutOfRange'
  | 'shortsViewsOutOfRange'
  | 'monetizedPctOutOfRange'
  | 'creatorShareOutOfRange'
  | 'seasonalityOutOfRange'
  | 'shortsRpmOutOfRange'
  | 'sponsorCpmOutOfRange'
  | 'sponsorViewsOutOfRange'
  | 'sponsorVideosOutOfRange'
  | 'sponsorFillOutOfRange'
  | 'agencyCutOutOfRange'
  | 'subscribersOutOfRange'
  | 'membershipConversionOutOfRange'
  | 'membershipTierOutOfRange'
  | 'platformFeeOutOfRange'
  | 'affiliateOutOfRange'
  | 'targetIncomeOutOfRange'
  | 'overflow';

export type RangeTriple = {
  low: number;
  mid: number;
  high: number;
};

export type NicheBenchmark = {
  id: NicheId;
  /** Baseline creator RPM (USD per 1,000 total views) at Tier-1 1.0× geo, 60% monetized playback, 55% share, 1.0× seasonality. */
  rpm: RangeTriple;
};

export type GeoMultiplier = {
  id: GeoId;
  multiplier: number;
};

export type RevenueInput = {
  niche: NicheId;
  geo: GeoId;
  seasonality: number;
  monthlyViews: number;
  monetizedPlaybackPct: number;
  creatorSharePct: number;
  shortsViews: number;
  shortsRpm: number;
  sponsorFormat: SponsorFormat;
  sponsorCpm: number;
  sponsorViewsPerVideo: number;
  sponsoredVideosPerMonth: number;
  sponsorFillRatePct: number;
  agencyCutPct: number;
  subscribers: number;
  membershipConversionPct: number;
  membershipTierPrice: number;
  platformFeePct: number;
  affiliatePer1kViews: number;
  targetMonthlyIncome: number;
};

export type CreatorPreset = {
  id: PresetId;
  input: RevenueInput;
};

export type StreamBreakdown = {
  adsense: number;
  shorts: number;
  sponsorships: number;
  memberships: number;
  affiliates: number;
  total: number;
};

export type MonthlyProjectionPoint = {
  /** 0 = Jan ... 11 = Dec */
  monthIndex: number;
  seasonFactor: number;
  adsense: number;
  shorts: number;
  sponsorships: number;
  memberships: number;
  affiliates: number;
  total: number;
};

export type GoalSolverResult = {
  targetMonthlyIncome: number;
  adsenseOnlyViews: number;
  blendedViews: number;
  viewsSaved: number;
  viewsSavedPct: number;
  coveredByMemberships: boolean;
  blendedPer1kLongForm: number;
};

export type RevenueCalculation = {
  effectiveRpm: RangeTriple;
  impliedCpmMid: number;
  effectiveShortsRpm: RangeTriple;
  sponsorGrossPerDeal: number;
  sponsorNetPerDeal: number;
  expectedSponsorDeals: number;
  paidMembers: number;
  streams: {
    low: StreamBreakdown;
    mid: StreamBreakdown;
    high: StreamBreakdown;
  };
  blendedRpmMid: number;
  sharesMid: {
    adsense: number;
    shorts: number;
    sponsorships: number;
    memberships: number;
    affiliates: number;
  };
  monthlyProjection: MonthlyProjectionPoint[];
  annualTotal: number;
  annualAdsense: number;
  annualShorts: number;
  annualSponsorships: number;
  annualMemberships: number;
  annualAffiliates: number;
  peakMonth: MonthlyProjectionPoint;
  troughMonth: MonthlyProjectionPoint;
  goalSolver: GoalSolverResult;
};

export type RevenueResult =
  | { ok: true; value: RevenueCalculation }
  | { ok: false; code: RevenueErrorCode };

export const BASELINE_MONETIZED_PCT = 60;
export const BASELINE_CREATOR_SHARE_PCT = 55;

export const LIMITS = {
  monthlyViews: { min: 0, max: 500_000_000 },
  shortsViews: { min: 0, max: 1_000_000_000 },
  monetizedPlaybackPct: { min: 40, max: 85 },
  creatorSharePct: { min: 45, max: 70 },
  seasonality: { min: 0.6, max: 1.6 },
  shortsRpm: { min: 0.04, max: 0.2 },
  sponsorCpm: { min: 15, max: 50 },
  sponsorViewsPerVideo: { min: 0, max: 50_000_000 },
  sponsoredVideosPerMonth: { min: 0, max: 30 },
  sponsorFillRatePct: { min: 0, max: 100 },
  agencyCutPct: { min: 0, max: 25 },
  subscribers: { min: 0, max: 500_000_000 },
  membershipConversionPct: { min: 0, max: 5 },
  membershipTierPrice: { min: 1, max: 200 },
  platformFeePct: { min: 0, max: 35 },
  affiliatePer1kViews: { min: 0, max: 50 },
  targetMonthlyIncome: { min: 100, max: 1_000_000 },
} as const;

export const NICHE_BENCHMARKS: readonly NicheBenchmark[] = [
  { id: 'finance', rpm: { low: 12.0, mid: 22.0, high: 38.0 } },
  { id: 'tech', rpm: { low: 7.0, mid: 13.0, high: 22.0 } },
  { id: 'b2b', rpm: { low: 8.0, mid: 15.0, high: 26.0 } },
  { id: 'education', rpm: { low: 4.5, mid: 8.5, high: 15.0 } },
  { id: 'realEstate', rpm: { low: 10.0, mid: 19.0, high: 34.0 } },
  { id: 'fitness', rpm: { low: 3.5, mid: 6.5, high: 11.5 } },
  { id: 'travel', rpm: { low: 3.0, mid: 5.5, high: 9.5 } },
  { id: 'cooking', rpm: { low: 2.5, mid: 4.5, high: 8.0 } },
  { id: 'gaming', rpm: { low: 1.5, mid: 3.0, high: 5.5 } },
  { id: 'entertainment', rpm: { low: 1.8, mid: 3.5, high: 6.5 } },
  { id: 'music', rpm: { low: 0.9, mid: 1.8, high: 3.4 } },
  { id: 'kids', rpm: { low: 0.6, mid: 1.3, high: 2.6 } },
];

export const GEO_MULTIPLIERS: readonly GeoMultiplier[] = [
  { id: 'tier1', multiplier: 1.0 },
  { id: 'westernEurope', multiplier: 0.72 },
  { id: 'globalMixed', multiplier: 0.48 },
  { id: 'latam', multiplier: 0.26 },
  { id: 'seaIndia', multiplier: 0.14 },
];

export const SPONSOR_DEFAULT_CPM: Record<SponsorFormat, number> = {
  midroll: 25,
  dedicated: 40,
};

/**
 * 12-month ad-spend seasonality index (Jan–Dec).
 * Sum is exactly 12.00 (mean 1.00): Q1 avg ~0.81×, Q2 ~0.98×, Q3 ~0.97×, Q4 ~1.23× (peak Dec 1.30×).
 */
export const MONTHLY_SEASONALITY: readonly number[] = [
  0.78, 0.8, 0.86, 0.94, 0.99, 1.01, 0.92, 0.95, 1.05, 1.12, 1.28, 1.3,
];

export const QUICK_GOAL_PRESETS: readonly number[] = [1000, 5000, 10000];

export const CREATOR_PRESETS: readonly CreatorPreset[] = [
  {
    id: 'growingTech',
    input: {
      niche: 'tech',
      geo: 'tier1',
      seasonality: 1.0,
      monthlyViews: 120_000,
      monetizedPlaybackPct: 60,
      creatorSharePct: 55,
      shortsViews: 80_000,
      shortsRpm: 0.1,
      sponsorFormat: 'midroll',
      sponsorCpm: 30,
      sponsorViewsPerVideo: 25_000,
      sponsoredVideosPerMonth: 3,
      sponsorFillRatePct: 70,
      agencyCutPct: 0,
      subscribers: 45_000,
      membershipConversionPct: 0.15,
      membershipTierPrice: 5,
      platformFeePct: 30,
      affiliatePer1kViews: 2.5,
      targetMonthlyIncome: 5_000,
    },
  },
  {
    id: 'personalFinance',
    input: {
      niche: 'finance',
      geo: 'tier1',
      seasonality: 1.0,
      monthlyViews: 200_000,
      monetizedPlaybackPct: 65,
      creatorSharePct: 55,
      shortsViews: 150_000,
      shortsRpm: 0.12,
      sponsorFormat: 'dedicated',
      sponsorCpm: 45,
      sponsorViewsPerVideo: 35_000,
      sponsoredVideosPerMonth: 2,
      sponsorFillRatePct: 80,
      agencyCutPct: 15,
      subscribers: 120_000,
      membershipConversionPct: 0.2,
      membershipTierPrice: 9,
      platformFeePct: 30,
      affiliatePer1kViews: 6.0,
      targetMonthlyIncome: 10_000,
    },
  },
  {
    id: 'gamingHybrid',
    input: {
      niche: 'gaming',
      geo: 'globalMixed',
      seasonality: 1.0,
      monthlyViews: 450_000,
      monetizedPlaybackPct: 55,
      creatorSharePct: 55,
      shortsViews: 3_000_000,
      shortsRpm: 0.08,
      sponsorFormat: 'midroll',
      sponsorCpm: 18,
      sponsorViewsPerVideo: 40_000,
      sponsoredVideosPerMonth: 3,
      sponsorFillRatePct: 60,
      agencyCutPct: 10,
      subscribers: 180_000,
      membershipConversionPct: 0.25,
      membershipTierPrice: 4,
      platformFeePct: 30,
      affiliatePer1kViews: 0.4,
      targetMonthlyIncome: 5_000,
    },
  },
  {
    id: 'cozyVlog',
    input: {
      niche: 'travel',
      geo: 'westernEurope',
      seasonality: 1.0,
      monthlyViews: 25_000,
      monetizedPlaybackPct: 58,
      creatorSharePct: 55,
      shortsViews: 40_000,
      shortsRpm: 0.09,
      sponsorFormat: 'midroll',
      sponsorCpm: 22,
      sponsorViewsPerVideo: 6_000,
      sponsoredVideosPerMonth: 1,
      sponsorFillRatePct: 50,
      agencyCutPct: 0,
      subscribers: 12_000,
      membershipConversionPct: 0.3,
      membershipTierPrice: 5,
      platformFeePct: 12,
      affiliatePer1kViews: 1.0,
      targetMonthlyIncome: 1_000,
    },
  },
];

export const DEFAULT_INPUT: RevenueInput = { ...CREATOR_PRESETS[0].input };

const NICHE_MAP = new Map<NicheId, NicheBenchmark>(NICHE_BENCHMARKS.map((n) => [n.id, n]));
const GEO_MAP = new Map<GeoId, GeoMultiplier>(GEO_MULTIPLIERS.map((g) => [g.id, g]));

export function getNicheBenchmark(id: NicheId): NicheBenchmark {
  const found = NICHE_MAP.get(id);
  if (!found) {
    throw new RangeError(`Unknown niche: ${id}`);
  }
  return found;
}

export function getGeoMultiplier(id: GeoId): number {
  const found = GEO_MAP.get(id);
  if (!found) {
    throw new RangeError(`Unknown geo: ${id}`);
  }
  return found.multiplier;
}

function inRange(value: number, min: number, max: number): boolean {
  return Number.isFinite(value) && value >= min && value <= max;
}

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function buildStreamBreakdown(
  adsense: number,
  shorts: number,
  sponsorships: number,
  memberships: number,
  affiliates: number,
): StreamBreakdown {
  const a = roundMoney(adsense);
  const s = roundMoney(shorts);
  const sp = roundMoney(sponsorships);
  const m = roundMoney(memberships);
  const af = roundMoney(affiliates);
  return {
    adsense: a,
    shorts: s,
    sponsorships: sp,
    memberships: m,
    affiliates: af,
    total: roundMoney(a + s + sp + m + af),
  };
}

export function validateRevenueInput(input: RevenueInput): RevenueErrorCode | null {
  const fields = [
    input.seasonality,
    input.monthlyViews,
    input.monetizedPlaybackPct,
    input.creatorSharePct,
    input.shortsViews,
    input.shortsRpm,
    input.sponsorCpm,
    input.sponsorViewsPerVideo,
    input.sponsoredVideosPerMonth,
    input.sponsorFillRatePct,
    input.agencyCutPct,
    input.subscribers,
    input.membershipConversionPct,
    input.membershipTierPrice,
    input.platformFeePct,
    input.affiliatePer1kViews,
    input.targetMonthlyIncome,
  ];
  if (fields.some((v) => !Number.isFinite(v))) return 'invalidNumber';
  if (!inRange(input.monthlyViews, LIMITS.monthlyViews.min, LIMITS.monthlyViews.max)) {
    return 'monthlyViewsOutOfRange';
  }
  if (!inRange(input.shortsViews, LIMITS.shortsViews.min, LIMITS.shortsViews.max)) {
    return 'shortsViewsOutOfRange';
  }
  if (
    !inRange(
      input.monetizedPlaybackPct,
      LIMITS.monetizedPlaybackPct.min,
      LIMITS.monetizedPlaybackPct.max,
    )
  ) {
    return 'monetizedPctOutOfRange';
  }
  if (!inRange(input.creatorSharePct, LIMITS.creatorSharePct.min, LIMITS.creatorSharePct.max)) {
    return 'creatorShareOutOfRange';
  }
  if (!inRange(input.seasonality, LIMITS.seasonality.min, LIMITS.seasonality.max)) {
    return 'seasonalityOutOfRange';
  }
  if (!inRange(input.shortsRpm, LIMITS.shortsRpm.min, LIMITS.shortsRpm.max)) {
    return 'shortsRpmOutOfRange';
  }
  if (!inRange(input.sponsorCpm, LIMITS.sponsorCpm.min, LIMITS.sponsorCpm.max)) {
    return 'sponsorCpmOutOfRange';
  }
  if (
    !inRange(
      input.sponsorViewsPerVideo,
      LIMITS.sponsorViewsPerVideo.min,
      LIMITS.sponsorViewsPerVideo.max,
    )
  ) {
    return 'sponsorViewsOutOfRange';
  }
  if (
    !inRange(
      input.sponsoredVideosPerMonth,
      LIMITS.sponsoredVideosPerMonth.min,
      LIMITS.sponsoredVideosPerMonth.max,
    )
  ) {
    return 'sponsorVideosOutOfRange';
  }
  if (
    !inRange(
      input.sponsorFillRatePct,
      LIMITS.sponsorFillRatePct.min,
      LIMITS.sponsorFillRatePct.max,
    )
  ) {
    return 'sponsorFillOutOfRange';
  }
  if (!inRange(input.agencyCutPct, LIMITS.agencyCutPct.min, LIMITS.agencyCutPct.max)) {
    return 'agencyCutOutOfRange';
  }
  if (!inRange(input.subscribers, LIMITS.subscribers.min, LIMITS.subscribers.max)) {
    return 'subscribersOutOfRange';
  }
  if (
    !inRange(
      input.membershipConversionPct,
      LIMITS.membershipConversionPct.min,
      LIMITS.membershipConversionPct.max,
    )
  ) {
    return 'membershipConversionOutOfRange';
  }
  if (
    !inRange(
      input.membershipTierPrice,
      LIMITS.membershipTierPrice.min,
      LIMITS.membershipTierPrice.max,
    )
  ) {
    return 'membershipTierOutOfRange';
  }
  if (!inRange(input.platformFeePct, LIMITS.platformFeePct.min, LIMITS.platformFeePct.max)) {
    return 'platformFeeOutOfRange';
  }
  if (
    !inRange(
      input.affiliatePer1kViews,
      LIMITS.affiliatePer1kViews.min,
      LIMITS.affiliatePer1kViews.max,
    )
  ) {
    return 'affiliateOutOfRange';
  }
  if (
    !inRange(
      input.targetMonthlyIncome,
      LIMITS.targetMonthlyIncome.min,
      LIMITS.targetMonthlyIncome.max,
    )
  ) {
    return 'targetIncomeOutOfRange';
  }
  return null;
}

export function calculateRevenue(input: RevenueInput): RevenueResult {
  const err = validateRevenueInput(input);
  if (err) return { ok: false, code: err };

  const niche = getNicheBenchmark(input.niche);
  const geoMult = getGeoMultiplier(input.geo);
  const playbackFactor = input.monetizedPlaybackPct / BASELINE_MONETIZED_PCT;
  const shareFactor = input.creatorSharePct / BASELINE_CREATOR_SHARE_PCT;
  const baseAdMultiplier = geoMult * playbackFactor * shareFactor;

  const effectiveRpmUnseasonal: RangeTriple = {
    low: niche.rpm.low * baseAdMultiplier,
    mid: niche.rpm.mid * baseAdMultiplier,
    high: niche.rpm.high * baseAdMultiplier,
  };

  const effectiveRpm: RangeTriple = {
    low: roundMoney(effectiveRpmUnseasonal.low * input.seasonality),
    mid: roundMoney(effectiveRpmUnseasonal.mid * input.seasonality),
    high: roundMoney(effectiveRpmUnseasonal.high * input.seasonality),
  };

  const monetizedFraction = (input.monetizedPlaybackPct / 100) * (input.creatorSharePct / 100);
  const impliedCpmMid =
    monetizedFraction > 0
      ? roundMoney((effectiveRpmUnseasonal.mid * input.seasonality) / monetizedFraction)
      : 0;

  const longViewsK = input.monthlyViews / 1000;
  const adsenseLow = longViewsK * (effectiveRpmUnseasonal.low * input.seasonality);
  const adsenseMid = longViewsK * (effectiveRpmUnseasonal.mid * input.seasonality);
  const adsenseHigh = longViewsK * (effectiveRpmUnseasonal.high * input.seasonality);

  const shortsBaseRpm = input.shortsRpm * geoMult;
  const effectiveShortsRpm: RangeTriple = {
    low: Math.round(shortsBaseRpm * input.seasonality * 0.7 * 1000) / 1000,
    mid: Math.round(shortsBaseRpm * input.seasonality * 1000) / 1000,
    high: Math.round(shortsBaseRpm * input.seasonality * 1.3 * 1000) / 1000,
  };

  const shortsViewsK = input.shortsViews / 1000;
  const shortsLow = shortsViewsK * shortsBaseRpm * input.seasonality * 0.7;
  const shortsMid = shortsViewsK * shortsBaseRpm * input.seasonality;
  const shortsHigh = shortsViewsK * shortsBaseRpm * input.seasonality * 1.3;

  const sponsorGrossPerDeal = (input.sponsorViewsPerVideo / 1000) * input.sponsorCpm;
  const sponsorNetFactor = 1 - input.agencyCutPct / 100;
  const sponsorNetPerDeal = sponsorGrossPerDeal * sponsorNetFactor;
  const expectedSponsorDeals = input.sponsoredVideosPerMonth * (input.sponsorFillRatePct / 100);
  const sponsorMid = sponsorNetPerDeal * expectedSponsorDeals;
  const sponsorLow = sponsorMid * 0.75;
  const sponsorHigh = sponsorMid * 1.25;

  const paidMembers = input.subscribers * (input.membershipConversionPct / 100);
  const membershipMid =
    paidMembers * input.membershipTierPrice * (1 - input.platformFeePct / 100);
  const membershipLow = membershipMid * 0.8;
  const membershipHigh = membershipMid * 1.2;

  const affiliateMid = longViewsK * input.affiliatePer1kViews;
  const affiliateLow = affiliateMid * 0.7;
  const affiliateHigh = affiliateMid * 1.35;

  const low = buildStreamBreakdown(adsenseLow, shortsLow, sponsorLow, membershipLow, affiliateLow);
  const mid = buildStreamBreakdown(adsenseMid, shortsMid, sponsorMid, membershipMid, affiliateMid);
  const high = buildStreamBreakdown(
    adsenseHigh,
    shortsHigh,
    sponsorHigh,
    membershipHigh,
    affiliateHigh,
  );

  if (!Number.isFinite(high.total) || high.total > 1e12) {
    return { ok: false, code: 'overflow' };
  }

  const totalMid = mid.total;
  const sharesMid =
    totalMid > 0
      ? {
          adsense: mid.adsense / totalMid,
          shorts: mid.shorts / totalMid,
          sponsorships: mid.sponsorships / totalMid,
          memberships: mid.memberships / totalMid,
          affiliates: mid.affiliates / totalMid,
        }
      : { adsense: 0, shorts: 0, sponsorships: 0, memberships: 0, affiliates: 0 };

  const blendedRpmMid = longViewsK > 0 ? roundMoney(mid.total / longViewsK) : 0;

  // 12-month calendar projection using realistic seasonal ad-spend curve
  const baseCalendarAdsense = longViewsK * effectiveRpmUnseasonal.mid;
  const baseCalendarShorts = shortsViewsK * shortsBaseRpm;

  const monthlyProjection: MonthlyProjectionPoint[] = MONTHLY_SEASONALITY.map(
    (seasonFactor, monthIndex) => {
      const a = roundMoney(baseCalendarAdsense * seasonFactor);
      const s = roundMoney(baseCalendarShorts * seasonFactor);
      const sp = mid.sponsorships;
      const m = mid.memberships;
      const af = mid.affiliates;
      return {
        monthIndex,
        seasonFactor,
        adsense: a,
        shorts: s,
        sponsorships: sp,
        memberships: m,
        affiliates: af,
        total: roundMoney(a + s + sp + m + af),
      };
    },
  );

  let annualAdsense = 0;
  let annualShorts = 0;
  let annualSponsorships = 0;
  let annualMemberships = 0;
  let annualAffiliates = 0;
  let annualTotal = 0;
  let peakMonth = monthlyProjection[0];
  let troughMonth = monthlyProjection[0];

  for (const pt of monthlyProjection) {
    annualAdsense += pt.adsense;
    annualShorts += pt.shorts;
    annualSponsorships += pt.sponsorships;
    annualMemberships += pt.memberships;
    annualAffiliates += pt.affiliates;
    annualTotal += pt.total;
    if (pt.total > peakMonth.total) peakMonth = pt;
    if (pt.total < troughMonth.total) troughMonth = pt;
  }

  // Reverse Income Goal Solver
  const rpmForGoal = effectiveRpmUnseasonal.mid * input.seasonality;
  const adsenseOnlyViews =
    rpmForGoal > 0 ? Math.ceil((input.targetMonthlyIncome / rpmForGoal) * 1000) : 0;

  const remainingAfterMemberships = Math.max(0, input.targetMonthlyIncome - membershipMid);
  const viewDrivenPer1k =
    longViewsK > 0
      ? (adsenseMid + shortsMid + sponsorMid + affiliateMid) / longViewsK
      : rpmForGoal + input.affiliatePer1kViews;

  const blendedViews =
    remainingAfterMemberships === 0
      ? 0
      : viewDrivenPer1k > 0
        ? Math.ceil((remainingAfterMemberships / viewDrivenPer1k) * 1000)
        : 0;

  const viewsSaved = Math.max(0, adsenseOnlyViews - blendedViews);
  const viewsSavedPct = adsenseOnlyViews > 0 ? viewsSaved / adsenseOnlyViews : 0;

  return {
    ok: true,
    value: {
      effectiveRpm,
      impliedCpmMid,
      effectiveShortsRpm,
      sponsorGrossPerDeal: roundMoney(sponsorGrossPerDeal),
      sponsorNetPerDeal: roundMoney(sponsorNetPerDeal),
      expectedSponsorDeals: Math.round(expectedSponsorDeals * 100) / 100,
      paidMembers: Math.round(paidMembers * 10) / 10,
      streams: { low, mid, high },
      blendedRpmMid,
      sharesMid,
      monthlyProjection,
      annualTotal: roundMoney(annualTotal),
      annualAdsense: roundMoney(annualAdsense),
      annualShorts: roundMoney(annualShorts),
      annualSponsorships: roundMoney(annualSponsorships),
      annualMemberships: roundMoney(annualMemberships),
      annualAffiliates: roundMoney(annualAffiliates),
      peakMonth,
      troughMonth,
      goalSolver: {
        targetMonthlyIncome: input.targetMonthlyIncome,
        adsenseOnlyViews,
        blendedViews,
        viewsSaved,
        viewsSavedPct,
        coveredByMemberships: remainingAfterMemberships === 0,
        blendedPer1kLongForm: roundMoney(viewDrivenPer1k),
      },
    },
  };
}

/**
 * Formula-injection-safe CSV cell escaping (prevents Excel/Sheets from executing =,+,-,@,\t,\r).
 */
export function csvCell(raw: string | number): string {
  const str = String(raw);
  const safe = /^[=+\-@\t\r]/.test(str) ? "'" + str : str;
  return /[",\n\r]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

export function buildProjectionCsv(
  calc: RevenueCalculation,
  monthLabels: readonly string[],
  headers: readonly string[],
  totalLabel: string,
): string {
  const lines: string[] = [headers.map(csvCell).join(',')];
  for (const pt of calc.monthlyProjection) {
    const label = monthLabels[pt.monthIndex] ?? `M${pt.monthIndex + 1}`;
    lines.push(
      [
        label,
        pt.seasonFactor.toFixed(2),
        pt.adsense.toFixed(2),
        pt.shorts.toFixed(2),
        pt.sponsorships.toFixed(2),
        pt.memberships.toFixed(2),
        pt.affiliates.toFixed(2),
        pt.total.toFixed(2),
      ]
        .map(csvCell)
        .join(','),
    );
  }
  lines.push(
    [
      totalLabel,
      '1.00',
      calc.annualAdsense.toFixed(2),
      calc.annualShorts.toFixed(2),
      calc.annualSponsorships.toFixed(2),
      calc.annualMemberships.toFixed(2),
      calc.annualAffiliates.toFixed(2),
      calc.annualTotal.toFixed(2),
    ]
      .map(csvCell)
      .join(','),
  );
  return lines.join('\n');
}

export type SummaryLabels = {
  title: string;
  disclaimer: string;
  niche: string;
  geo: string;
  monthlyViews: string;
  shortsViews: string;
  effectiveRpm: string;
  blendedRpm: string;
  low: string;
  expected: string;
  high: string;
  annual: string;
  goalHeading: string;
  adsenseOnly: string;
  blended: string;
  adsense: string;
  shorts: string;
  sponsorships: string;
  memberships: string;
  affiliates: string;
};

function usd(value: number): string {
  return '$' + value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function buildSummaryText(
  input: RevenueInput,
  calc: RevenueCalculation,
  nicheName: string,
  geoName: string,
  labels: SummaryLabels,
): string {
  const m = calc.streams.mid;
  return [
    labels.title,
    `${labels.niche}: ${nicheName} | ${labels.geo}: ${geoName}`,
    `${labels.monthlyViews}: ${input.monthlyViews.toLocaleString('en-US')} | ${labels.shortsViews}: ${input.shortsViews.toLocaleString('en-US')}`,
    `${labels.effectiveRpm}: ${usd(calc.effectiveRpm.mid)} | ${labels.blendedRpm}: ${usd(calc.blendedRpmMid)}`,
    '',
    `${labels.low}: ${usd(calc.streams.low.total)}/mo`,
    `${labels.expected}: ${usd(m.total)}/mo`,
    `${labels.high}: ${usd(calc.streams.high.total)}/mo`,
    `  - ${labels.adsense}: ${usd(m.adsense)}`,
    `  - ${labels.shorts}: ${usd(m.shorts)}`,
    `  - ${labels.sponsorships}: ${usd(m.sponsorships)}`,
    `  - ${labels.memberships}: ${usd(m.memberships)}`,
    `  - ${labels.affiliates}: ${usd(m.affiliates)}`,
    `${labels.annual}: ${usd(calc.annualTotal)}`,
    '',
    `${labels.goalHeading} (${usd(calc.goalSolver.targetMonthlyIncome)}/mo):`,
    `  - ${labels.adsenseOnly}: ${calc.goalSolver.adsenseOnlyViews.toLocaleString('en-US')}`,
    `  - ${labels.blended}: ${calc.goalSolver.blendedViews.toLocaleString('en-US')}`,
    '',
    labels.disclaimer,
  ].join('\n');
}
