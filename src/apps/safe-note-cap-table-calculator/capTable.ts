export type SafeType = 'post-money' | 'pre-money' | 'mfn';
export type OptionPoolMode = 'pre-money' | 'post-money';
export type ConversionTrigger = 'cap' | 'discount' | 'series-a';
export type WaterfallDecision = 'converted' | 'preference' | 'pari-passu' | 'common';
export type PresetId =
  | 'typical-yc-seed'
  | 'stacked-post-money'
  | 'pre-vs-post-shock'
  | 'uncapped-mfn-seed';

export type SafeNoteInput = {
  id: string;
  name: string;
  amount: number;
  valuationCap: number | null;
  discountPct: number;
  type: SafeType;
  proRata: boolean;
};

export type CapTableInput = {
  founderShares: number;
  existingOptionPoolShares: number;
  safes: SafeNoteInput[];
  seriesAPreMoney: number;
  seriesARaised: number;
  targetOptionPoolPct: number;
  optionPoolMode: OptionPoolMode;
  exitValuation: number;
};

export type CapTableErrorCode =
  | 'err_invalidNumber'
  | 'err_founderSharesRange'
  | 'err_existingPoolRange'
  | 'err_tooManySafes'
  | 'err_safeAmountRange'
  | 'err_safeCapRange'
  | 'err_safeDiscountRange'
  | 'err_seriesAPreMoneyRange'
  | 'err_seriesARaisedRange'
  | 'err_targetPoolRange'
  | 'err_exitValuationRange'
  | 'err_poolPlusSeriesAExceeds100'
  | 'err_safeOwnershipTooHigh'
  | 'err_convergenceFailed';

export type ResolvedSafeInfo = {
  id: string;
  name: string;
  type: SafeType;
  effectiveConvention: 'post-money' | 'pre-money';
  amount: number;
  originalCap: number | null;
  resolvedCap: number | null;
  inheritedCapFrom: string | null;
  originalDiscountPct: number;
  resolvedDiscountPct: number;
  inheritedDiscountFrom: string | null;
  proRata: boolean;
  capPrice: number | null;
  discountPrice: number;
  effectivePrice: number;
  trigger: ConversionTrigger;
  shares: number;
  ownershipPct: number;
  preSeriesAOwnershipPct: number;
  impliedPostMoneyAtCap: number | null;
  effectiveValuation: number;
  proRataNextRoundAmount: number;
};

export type CapTableRow = {
  id: string;
  kind: 'founders' | 'safe' | 'series-a' | 'option-pool';
  name: string;
  safeType?: SafeType;
  invested: number;
  effectivePrice: number | null;
  trigger?: ConversionTrigger;
  shares: number;
  ownershipPct: number;
  proRata: boolean;
  inheritedMfn: boolean;
};

export type WaterfallRow = {
  id: string;
  kind: 'founders' | 'safe' | 'series-a' | 'option-pool';
  name: string;
  invested: number;
  shares: number;
  ownershipPct: number;
  entryPrice: number | null;
  decision: WaterfallDecision;
  proceeds: number;
  moic: number | null;
};

export type ComparisonSnapshot = {
  founderPct: number;
  safesPct: number;
  seriesAPct: number;
  optionPoolPct: number;
  seriesAPrice: number;
  totalShares: number;
  founderExitProceeds: number;
};

export type CapTableResultData = {
  postMoneyValuation: number;
  seriesAPreMoney: number;
  seriesARaised: number;
  seriesAPrice: number;
  seriesAOwnershipPct: number;
  seriesAShares: number;
  totalSafeRaised: number;
  totalSafeShares: number;
  totalSafeOwnershipPct: number;
  founderShares: number;
  founderOwnershipPct: number;
  founderDilutionPct: number;
  existingOptionPoolShares: number;
  newOptionPoolShares: number;
  totalOptionPoolShares: number;
  optionPoolOwnershipPct: number;
  totalShares: number;
  companyCapForPostSafe: number;
  companyCapForPreSafe: number;
  safes: ResolvedSafeInfo[];
  rows: CapTableRow[];
  waterfall: {
    exitValuation: number;
    totalPreference: number;
    pricePerCommonShare: number;
    isPariPassu: boolean;
    allConverted: boolean;
    rows: WaterfallRow[];
  };
  comparison: {
    current: ComparisonSnapshot;
    allPostMoney: ComparisonSnapshot;
    allPreMoney: ComparisonSnapshot;
    founderPctDiffPostVsPre: number;
    founderExitDiffPostVsPre: number;
  };
  poolModeComparison: {
    preMoneyPoolFounderPct: number;
    postMoneyPoolFounderPct: number;
    founderPctSavedWithPostMoneyPool: number;
  };
};

export type CapTableResult =
  | { ok: true; data: CapTableResultData }
  | { ok: false; error: CapTableErrorCode; safeIndex?: number };

export const LIMITS = {
  maxSafes: 10,
  minFounderShares: 1,
  maxFounderShares: 1_000_000_000,
  minSafeAmount: 1,
  maxSafeAmount: 1_000_000_000,
  minSafeCap: 10_000,
  maxSafeCap: 100_000_000_000,
  minDiscountPct: 0,
  maxDiscountPct: 50,
  minSeriesAPreMoney: 10_000,
  maxSeriesAPreMoney: 100_000_000_000,
  minSeriesARaised: 1,
  maxSeriesARaised: 100_000_000_000,
  minTargetPoolPct: 0,
  maxTargetPoolPct: 50,
  minExitValuation: 0,
  maxExitValuation: 100_000_000_000,
  sliderMinExit: 5_000_000,
  sliderMaxExit: 1_000_000_000,
} as const;

export const EXIT_PRESETS = [
  5_000_000,
  15_000_000,
  50_000_000,
  100_000_000,
  250_000_000,
  500_000_000,
  1_000_000_000,
] as const;

export const PRESET_IDS: readonly PresetId[] = [
  'typical-yc-seed',
  'stacked-post-money',
  'pre-vs-post-shock',
  'uncapped-mfn-seed',
];

export const PRESETS: Record<PresetId, CapTableInput> = {
  'typical-yc-seed': {
    founderShares: 10_000_000,
    existingOptionPoolShares: 0,
    safes: [
      {
        id: 'safe-1',
        name: 'YC Seed SAFE',
        amount: 1_000_000,
        valuationCap: 10_000_000,
        discountPct: 0,
        type: 'post-money',
        proRata: true,
      },
    ],
    seriesAPreMoney: 20_000_000,
    seriesARaised: 5_000_000,
    targetOptionPoolPct: 10,
    optionPoolMode: 'pre-money',
    exitValuation: 100_000_000,
  },
  'stacked-post-money': {
    founderShares: 10_000_000,
    existingOptionPoolShares: 0,
    safes: [
      {
        id: 'safe-1',
        name: 'Friends & Family',
        amount: 500_000,
        valuationCap: 8_000_000,
        discountPct: 0,
        type: 'post-money',
        proRata: false,
      },
      {
        id: 'safe-2',
        name: 'Seed Lead SAFE',
        amount: 2_000_000,
        valuationCap: 12_000_000,
        discountPct: 0,
        type: 'post-money',
        proRata: true,
      },
      {
        id: 'safe-3',
        name: 'Bridge SAFE',
        amount: 1_500_000,
        valuationCap: 15_000_000,
        discountPct: 20,
        type: 'post-money',
        proRata: false,
      },
    ],
    seriesAPreMoney: 25_000_000,
    seriesARaised: 6_000_000,
    targetOptionPoolPct: 10,
    optionPoolMode: 'pre-money',
    exitValuation: 150_000_000,
  },
  'pre-vs-post-shock': {
    founderShares: 10_000_000,
    existingOptionPoolShares: 0,
    safes: [
      {
        id: 'safe-1',
        name: 'Seed Tranche A',
        amount: 2_000_000,
        valuationCap: 10_000_000,
        discountPct: 0,
        type: 'post-money',
        proRata: true,
      },
      {
        id: 'safe-2',
        name: 'Seed Tranche B',
        amount: 2_000_000,
        valuationCap: 10_000_000,
        discountPct: 0,
        type: 'post-money',
        proRata: true,
      },
    ],
    seriesAPreMoney: 20_000_000,
    seriesARaised: 5_000_000,
    targetOptionPoolPct: 10,
    optionPoolMode: 'pre-money',
    exitValuation: 100_000_000,
  },
  'uncapped-mfn-seed': {
    founderShares: 10_000_000,
    existingOptionPoolShares: 0,
    safes: [
      {
        id: 'safe-1',
        name: 'Early Angel (MFN)',
        amount: 250_000,
        valuationCap: null,
        discountPct: 0,
        type: 'mfn',
        proRata: true,
      },
      {
        id: 'safe-2',
        name: 'Pre-Seed Fund',
        amount: 1_000_000,
        valuationCap: 10_000_000,
        discountPct: 20,
        type: 'post-money',
        proRata: true,
      },
      {
        id: 'safe-3',
        name: 'Discount Bridge',
        amount: 500_000,
        valuationCap: null,
        discountPct: 20,
        type: 'post-money',
        proRata: false,
      },
    ],
    seriesAPreMoney: 12_000_000,
    seriesARaised: 3_000_000,
    targetOptionPoolPct: 10,
    optionPoolMode: 'post-money',
    exitValuation: 80_000_000,
  },
};

export const DEFAULT_INPUT: CapTableInput = PRESETS['typical-yc-seed'];

function cloneSafe(s: SafeNoteInput): SafeNoteInput {
  return { ...s };
}

export function cloneInput(input: CapTableInput): CapTableInput {
  return {
    ...input,
    safes: input.safes.map(cloneSafe),
  };
}

function isFiniteNum(v: number): boolean {
  return typeof v === 'number' && Number.isFinite(v);
}

type InternalResolvedSafe = {
  input: SafeNoteInput;
  effectiveConvention: 'post-money' | 'pre-money';
  resolvedCap: number | null;
  inheritedCapFrom: string | null;
  resolvedDiscountPct: number;
  inheritedDiscountFrom: string | null;
};

function resolveMfnTerms(safes: readonly SafeNoteInput[]): InternalResolvedSafe[] {
  const resolved: InternalResolvedSafe[] = safes.map((s) => ({
    input: s,
    effectiveConvention: s.type === 'pre-money' ? 'pre-money' : 'post-money',
    resolvedCap: s.valuationCap,
    inheritedCapFrom: null,
    resolvedDiscountPct: s.discountPct,
    inheritedDiscountFrom: null,
  }));

  // Walk backwards so an earlier MFN sees the resolved terms of later SAFEs too.
  for (let i = resolved.length - 1; i >= 0; i--) {
    const current = resolved[i];
    if (current.input.type !== 'mfn') continue;

    let bestCap = current.resolvedCap;
    let bestCapSource: string | null = null;
    let bestDiscount = current.resolvedDiscountPct;
    let bestDiscountSource: string | null = null;

    for (let j = i + 1; j < resolved.length; j++) {
      const later = resolved[j];
      if (later.resolvedCap !== null && (bestCap === null || later.resolvedCap < bestCap)) {
        bestCap = later.resolvedCap;
        bestCapSource = later.inheritedCapFrom ?? later.input.name;
      }
      if (later.resolvedDiscountPct > bestDiscount) {
        bestDiscount = later.resolvedDiscountPct;
        bestDiscountSource = later.inheritedDiscountFrom ?? later.input.name;
      }
    }

    current.resolvedCap = bestCap;
    current.inheritedCapFrom = bestCapSource;
    current.resolvedDiscountPct = bestDiscount;
    current.inheritedDiscountFrom = bestDiscountSource;
  }

  return resolved;
}

type CoreSolution = {
  seriesAPrice: number;
  seriesAShares: number;
  newOptionPoolShares: number;
  totalOptionPoolShares: number;
  totalShares: number;
  companyCapForPostSafe: number;
  companyCapForPreSafe: number;
  safes: ResolvedSafeInfo[];
  totalSafeShares: number;
};

function validateInput(input: CapTableInput): { ok: true } | { ok: false; error: CapTableErrorCode; safeIndex?: number } {
  if (
    !isFiniteNum(input.founderShares) ||
    !isFiniteNum(input.existingOptionPoolShares) ||
    !isFiniteNum(input.seriesAPreMoney) ||
    !isFiniteNum(input.seriesARaised) ||
    !isFiniteNum(input.targetOptionPoolPct) ||
    !isFiniteNum(input.exitValuation)
  ) {
    return { ok: false, error: 'err_invalidNumber' };
  }

  if (
    input.founderShares < LIMITS.minFounderShares ||
    input.founderShares > LIMITS.maxFounderShares ||
    !Number.isInteger(input.founderShares)
  ) {
    return { ok: false, error: 'err_founderSharesRange' };
  }

  if (
    input.existingOptionPoolShares < 0 ||
    input.existingOptionPoolShares > LIMITS.maxFounderShares ||
    !Number.isInteger(input.existingOptionPoolShares)
  ) {
    return { ok: false, error: 'err_existingPoolRange' };
  }

  if (input.safes.length > LIMITS.maxSafes) {
    return { ok: false, error: 'err_tooManySafes' };
  }

  for (let i = 0; i < input.safes.length; i++) {
    const s = input.safes[i];
    if (!isFiniteNum(s.amount) || !isFiniteNum(s.discountPct)) {
      return { ok: false, error: 'err_invalidNumber', safeIndex: i };
    }
    if (s.amount < LIMITS.minSafeAmount || s.amount > LIMITS.maxSafeAmount) {
      return { ok: false, error: 'err_safeAmountRange', safeIndex: i };
    }
    if (s.valuationCap !== null) {
      if (!isFiniteNum(s.valuationCap) || s.valuationCap < LIMITS.minSafeCap || s.valuationCap > LIMITS.maxSafeCap) {
        return { ok: false, error: 'err_safeCapRange', safeIndex: i };
      }
    }
    if (s.discountPct < LIMITS.minDiscountPct || s.discountPct > LIMITS.maxDiscountPct) {
      return { ok: false, error: 'err_safeDiscountRange', safeIndex: i };
    }
  }

  if (
    input.seriesAPreMoney < LIMITS.minSeriesAPreMoney ||
    input.seriesAPreMoney > LIMITS.maxSeriesAPreMoney
  ) {
    return { ok: false, error: 'err_seriesAPreMoneyRange' };
  }

  if (
    input.seriesARaised < LIMITS.minSeriesARaised ||
    input.seriesARaised > LIMITS.maxSeriesARaised
  ) {
    return { ok: false, error: 'err_seriesARaisedRange' };
  }

  if (
    input.targetOptionPoolPct < LIMITS.minTargetPoolPct ||
    input.targetOptionPoolPct > LIMITS.maxTargetPoolPct
  ) {
    return { ok: false, error: 'err_targetPoolRange' };
  }

  if (
    input.exitValuation < LIMITS.minExitValuation ||
    input.exitValuation > LIMITS.maxExitValuation
  ) {
    return { ok: false, error: 'err_exitValuationRange' };
  }

  const postMoney = input.seriesAPreMoney + input.seriesARaised;
  const fA = input.seriesARaised / postMoney;
  const p = input.targetOptionPoolPct / 100;
  if (input.optionPoolMode === 'pre-money' && fA + p >= 0.999) {
    return { ok: false, error: 'err_poolPlusSeriesAExceeds100' };
  }

  return { ok: true };
}

function solveCore(
  input: CapTableInput,
  forceSafeConvention?: 'post-money' | 'pre-money',
  overridePoolMode?: OptionPoolMode,
): { ok: true; core: CoreSolution } | { ok: false; error: CapTableErrorCode } {
  const F = input.founderShares;
  const E = input.existingOptionPoolShares;
  const Pre = input.seriesAPreMoney;
  const Inv = input.seriesARaised;
  const Post = Pre + Inv;
  const fA = Inv / Post;
  const p = input.targetOptionPoolPct / 100;
  const poolMode = overridePoolMode ?? input.optionPoolMode;

  if (poolMode === 'pre-money' && fA + p >= 0.999) {
    return { ok: false, error: 'err_poolPlusSeriesAExceeds100' };
  }

  const resolvedSafes = resolveMfnTerms(input.safes).map((s) =>
    forceSafeConvention ? { ...s, effectiveConvention: forceSafeConvention } : s,
  );

  // Guard against post-money SAFEs claiming >= 95% of pre-Series-A capitalization on their caps.
  let postCapFractionSum = 0;
  for (const s of resolvedSafes) {
    if (s.effectiveConvention === 'post-money' && s.resolvedCap !== null) {
      postCapFractionSum += s.input.amount / s.resolvedCap;
    }
  }
  if (postCapFractionSum >= 0.95) {
    return { ok: false, error: 'err_safeOwnershipTooHigh' };
  }

  // Initial guesses
  let sPost = 0;
  let sPre = 0;
  let oNew = 0;
  let sA = 0;
  let totalShares = F + E;
  let pA = Pre / Math.max(F + E, 1);

  const safeShares = new Array<number>(resolvedSafes.length).fill(0);
  const safeCapPrices = new Array<number | null>(resolvedSafes.length).fill(null);
  const safeDiscPrices = new Array<number>(resolvedSafes.length).fill(pA);
  const safeEffPrices = new Array<number>(resolvedSafes.length).fill(pA);
  const safeTriggers = new Array<ConversionTrigger>(resolvedSafes.length).fill('series-a');

  let converged = false;

  for (let iter = 0; iter < 400; iter++) {
    const companyCapPost = F + E + sPost + sPre;
    const companyCapPre = poolMode === 'pre-money' ? F + E + oNew : F + E;

    let nextSPost = 0;
    let nextSPre = 0;

    for (let i = 0; i < resolvedSafes.length; i++) {
      const s = resolvedSafes[i];
      const capDenom = s.effectiveConvention === 'post-money' ? companyCapPost : companyCapPre;
      const capPrice = s.resolvedCap !== null ? s.resolvedCap / capDenom : Number.POSITIVE_INFINITY;
      const discPrice = pA * (1 - s.resolvedDiscountPct / 100);

      let effPrice: number;
      let trigger: ConversionTrigger;
      if (s.resolvedCap === null && s.resolvedDiscountPct === 0) {
        effPrice = pA;
        trigger = 'series-a';
      } else if (capPrice <= discPrice) {
        effPrice = capPrice;
        trigger = 'cap';
      } else if (s.resolvedDiscountPct > 0) {
        effPrice = discPrice;
        trigger = 'discount';
      } else {
        effPrice = pA;
        trigger = 'series-a';
      }

      if (!Number.isFinite(effPrice) || effPrice <= 0) {
        return { ok: false, error: 'err_safeOwnershipTooHigh' };
      }

      const shares = s.input.amount / effPrice;
      safeShares[i] = shares;
      safeCapPrices[i] = s.resolvedCap !== null ? capPrice : null;
      safeDiscPrices[i] = discPrice;
      safeEffPrices[i] = effPrice;
      safeTriggers[i] = trigger;

      if (s.effectiveConvention === 'post-money') {
        nextSPost += shares;
      } else {
        nextSPre += shares;
      }
    }

    // Damped update for stability with mixed post-money/pre-money/discount notes.
    const alpha = iter < 20 ? 0.5 : 0.65;
    const blendedSPost = sPost + alpha * (nextSPost - sPost);
    const blendedSPre = sPre + alpha * (nextSPre - sPre);

    const baseShares = F + E + blendedSPost + blendedSPre;
    let nextONew: number;
    let nextTotal: number;
    let nextSA: number;
    let nextPA: number;

    if (poolMode === 'pre-money') {
      const tWithPool = (F + blendedSPost + blendedSPre) / (1 - fA - p);
      if (p * tWithPool > E) {
        nextONew = p * tWithPool - E;
        nextTotal = tWithPool;
      } else {
        nextONew = 0;
        nextTotal = baseShares / (1 - fA);
      }
      nextSA = fA * nextTotal;
      nextPA = Inv / nextSA;
    } else {
      nextPA = Pre / baseShares;
      nextSA = Inv / nextPA;
      const beforePool = baseShares + nextSA;
      nextONew = Math.max(0, (p * beforePool - E) / (1 - p));
      nextTotal = beforePool + nextONew;
    }

    const maxRelDiff = Math.max(
      Math.abs(nextTotal - totalShares) / Math.max(totalShares, 1),
      Math.abs(nextPA - pA) / Math.max(pA, 1e-12),
      Math.abs(nextSPost - sPost) / Math.max(nextSPost, 1),
      Math.abs(nextSPre - sPre) / Math.max(nextSPre, 1),
      Math.abs(nextONew - oNew) / Math.max(nextONew, 1),
    );

    sPost = blendedSPost;
    sPre = blendedSPre;
    oNew = nextONew;
    sA = nextSA;
    totalShares = nextTotal;
    pA = nextPA;

    if (maxRelDiff < 1e-11 && iter > 2) {
      converged = true;
      break;
    }
  }

  if (
    !converged ||
    !Number.isFinite(totalShares) ||
    !Number.isFinite(pA) ||
    pA <= 0 ||
    totalShares <= 0
  ) {
    return { ok: false, error: 'err_convergenceFailed' };
  }

  const companyCapForPostSafe = F + E + sPost + sPre;
  const companyCapForPreSafe = poolMode === 'pre-money' ? F + E + oNew : F + E;
  const preSeriesADenom = F + E + sPost + sPre;
  const totalSafeShares = sPost + sPre;

  // Reject runaway discount dilution where total SAFE shares exceed 95% of pre-Series-A cap table.
  if (totalSafeShares / Math.max(preSeriesADenom, 1) >= 0.98) {
    return { ok: false, error: 'err_safeOwnershipTooHigh' };
  }

  const safesOut: ResolvedSafeInfo[] = resolvedSafes.map((s, i) => {
    const shares = safeShares[i];
    const ownershipPct = shares / totalShares;
    const preSeriesAOwnershipPct = shares / preSeriesADenom;
    return {
      id: s.input.id,
      name: s.input.name,
      type: s.input.type,
      effectiveConvention: s.effectiveConvention,
      amount: s.input.amount,
      originalCap: s.input.valuationCap,
      resolvedCap: s.resolvedCap,
      inheritedCapFrom: s.inheritedCapFrom,
      originalDiscountPct: s.input.discountPct,
      resolvedDiscountPct: s.resolvedDiscountPct,
      inheritedDiscountFrom: s.inheritedDiscountFrom,
      proRata: s.input.proRata,
      capPrice: safeCapPrices[i],
      discountPrice: safeDiscPrices[i],
      effectivePrice: safeEffPrices[i],
      trigger: safeTriggers[i],
      shares,
      ownershipPct,
      preSeriesAOwnershipPct,
      impliedPostMoneyAtCap:
        s.resolvedCap !== null
          ? s.effectiveConvention === 'post-money'
            ? s.resolvedCap
            : s.resolvedCap * (companyCapForPostSafe / companyCapForPreSafe)
          : null,
      effectiveValuation: safeEffPrices[i] * companyCapForPostSafe,
      proRataNextRoundAmount: s.input.proRata ? preSeriesAOwnershipPct * Inv : 0,
    };
  });

  return {
    ok: true,
    core: {
      seriesAPrice: pA,
      seriesAShares: sA,
      newOptionPoolShares: oNew,
      totalOptionPoolShares: E + oNew,
      totalShares,
      companyCapForPostSafe,
      companyCapForPreSafe,
      safes: safesOut,
      totalSafeShares,
    },
  };
}

function computeWaterfall(
  exitValuation: number,
  founderShares: number,
  totalOptionPoolShares: number,
  seriesARaised: number,
  seriesAShares: number,
  seriesAPrice: number,
  safes: readonly ResolvedSafeInfo[],
  totalShares: number,
): CapTableResultData['waterfall'] {
  type PrefClass = {
    id: string;
    kind: 'safe' | 'series-a';
    name: string;
    invested: number;
    shares: number;
    prefPerShare: number;
  };

  const prefClasses: PrefClass[] = [
    ...safes.map((s) => ({
      id: s.id,
      kind: 'safe' as const,
      name: s.name,
      invested: s.amount,
      shares: s.shares,
      prefPerShare: s.amount / Math.max(s.shares, 1e-12),
    })),
    {
      id: 'series-a',
      kind: 'series-a',
      name: 'Series A',
      invested: seriesARaised,
      shares: seriesAShares,
      prefPerShare: seriesARaised / Math.max(seriesAShares, 1e-12),
    },
  ];

  // Sort by preference-per-share ascending: lowest price converts first.
  const sortedPref = [...prefClasses].sort((a, b) => a.prefPerShare - b.prefPerShare);
  const totalPreference = sortedPref.reduce((acc, c) => acc + c.invested, 0);
  const commonShares = founderShares + totalOptionPoolShares;

  const isPariPassu = exitValuation < totalPreference;
  const convertedSet = new Set<string>();
  let pricePerCommonShare = 0;

  if (!isPariPassu) {
    // Find the unique equilibrium m in [0..N] where the lowest m classes convert
    // and the remaining N - m take their 1x non-participating liquidation preference.
    for (let m = sortedPref.length; m >= 0; m--) {
      const prefSum = sortedPref.slice(m).reduce((acc, c) => acc + c.invested, 0);
      const convShares =
        commonShares + sortedPref.slice(0, m).reduce((acc, c) => acc + c.shares, 0);
      const pps = convShares > 0 ? Math.max(0, (exitValuation - prefSum) / convShares) : 0;

      const lowerOk = sortedPref
        .slice(0, m)
        .every((c) => pps >= c.prefPerShare - 1e-9);
      const upperOk = sortedPref
        .slice(m)
        .every((c) => pps <= c.prefPerShare + 1e-9);

      if (lowerOk && upperOk) {
        pricePerCommonShare = pps;
        for (let i = 0; i < m; i++) convertedSet.add(sortedPref[i].id);
        break;
      }
    }
  }

  const prefById = new Map<string, { decision: WaterfallDecision; proceeds: number }>();
  for (const c of prefClasses) {
    if (isPariPassu) {
      const proceeds = totalPreference > 0 ? exitValuation * (c.invested / totalPreference) : 0;
      prefById.set(c.id, { decision: 'pari-passu', proceeds });
    } else if (convertedSet.has(c.id)) {
      prefById.set(c.id, { decision: 'converted', proceeds: c.shares * pricePerCommonShare });
    } else {
      prefById.set(c.id, { decision: 'preference', proceeds: c.invested });
    }
  }

  const founderProceeds = isPariPassu ? 0 : founderShares * pricePerCommonShare;
  const poolProceeds = isPariPassu ? 0 : totalOptionPoolShares * pricePerCommonShare;

  const rows: WaterfallRow[] = [
    {
      id: 'founders',
      kind: 'founders',
      name: 'Founders',
      invested: 0,
      shares: founderShares,
      ownershipPct: founderShares / totalShares,
      entryPrice: null,
      decision: 'common',
      proceeds: founderProceeds,
      moic: null,
    },
    ...safes.map((s): WaterfallRow => {
      const outcome = prefById.get(s.id)!;
      return {
        id: s.id,
        kind: 'safe',
        name: s.name,
        invested: s.amount,
        shares: s.shares,
        ownershipPct: s.ownershipPct,
        entryPrice: s.effectivePrice,
        decision: outcome.decision,
        proceeds: outcome.proceeds,
        moic: s.amount > 0 ? outcome.proceeds / s.amount : null,
      };
    }),
    (() => {
      const outcome = prefById.get('series-a')!;
      return {
        id: 'series-a',
        kind: 'series-a' as const,
        name: 'Series A',
        invested: seriesARaised,
        shares: seriesAShares,
        ownershipPct: seriesAShares / totalShares,
        entryPrice: seriesAPrice,
        decision: outcome.decision,
        proceeds: outcome.proceeds,
        moic: seriesARaised > 0 ? outcome.proceeds / seriesARaised : null,
      };
    })(),
    {
      id: 'option-pool',
      kind: 'option-pool',
      name: 'Option pool',
      invested: 0,
      shares: totalOptionPoolShares,
      ownershipPct: totalOptionPoolShares / totalShares,
      entryPrice: null,
      decision: 'common',
      proceeds: poolProceeds,
      moic: null,
    },
  ];

  return {
    exitValuation,
    totalPreference,
    pricePerCommonShare,
    isPariPassu,
    allConverted: !isPariPassu && convertedSet.size === prefClasses.length,
    rows,
  };
}

function makeSnapshot(input: CapTableInput, core: CoreSolution): ComparisonSnapshot {
  const wf = computeWaterfall(
    input.exitValuation,
    input.founderShares,
    core.totalOptionPoolShares,
    input.seriesARaised,
    core.seriesAShares,
    core.seriesAPrice,
    core.safes,
    core.totalShares,
  );
  const founderExitProceeds = wf.rows.find((r) => r.kind === 'founders')?.proceeds ?? 0;

  return {
    founderPct: input.founderShares / core.totalShares,
    safesPct: core.totalSafeShares / core.totalShares,
    seriesAPct: core.seriesAShares / core.totalShares,
    optionPoolPct: core.totalOptionPoolShares / core.totalShares,
    seriesAPrice: core.seriesAPrice,
    totalShares: core.totalShares,
    founderExitProceeds,
  };
}

export function calculateCapTable(input: CapTableInput): CapTableResult {
  const check = validateInput(input);
  if (!check.ok) return check;

  const currentSolved = solveCore(input);
  if (!currentSolved.ok) return currentSolved;

  const core = currentSolved.core;
  const postMoneyValuation = input.seriesAPreMoney + input.seriesARaised;
  const totalSafeRaised = core.safes.reduce((acc, s) => acc + s.amount, 0);
  const founderOwnershipPct = input.founderShares / core.totalShares;

  const rows: CapTableRow[] = [
    {
      id: 'founders',
      kind: 'founders',
      name: 'Founders',
      invested: 0,
      effectivePrice: null,
      shares: input.founderShares,
      ownershipPct: founderOwnershipPct,
      proRata: false,
      inheritedMfn: false,
    },
    ...core.safes.map((s): CapTableRow => ({
      id: s.id,
      kind: 'safe',
      name: s.name,
      safeType: s.type,
      invested: s.amount,
      effectivePrice: s.effectivePrice,
      trigger: s.trigger,
      shares: s.shares,
      ownershipPct: s.ownershipPct,
      proRata: s.proRata,
      inheritedMfn: s.inheritedCapFrom !== null || s.inheritedDiscountFrom !== null,
    })),
    {
      id: 'series-a',
      kind: 'series-a',
      name: 'Series A',
      invested: input.seriesARaised,
      effectivePrice: core.seriesAPrice,
      shares: core.seriesAShares,
      ownershipPct: core.seriesAShares / core.totalShares,
      proRata: false,
      inheritedMfn: false,
    },
    {
      id: 'option-pool',
      kind: 'option-pool',
      name: 'Option pool',
      invested: 0,
      effectivePrice: null,
      shares: core.totalOptionPoolShares,
      ownershipPct: core.totalOptionPoolShares / core.totalShares,
      proRata: false,
      inheritedMfn: false,
    },
  ];

  const waterfall = computeWaterfall(
    input.exitValuation,
    input.founderShares,
    core.totalOptionPoolShares,
    input.seriesARaised,
    core.seriesAShares,
    core.seriesAPrice,
    core.safes,
    core.totalShares,
  );

  // Side-by-side Post-Money vs Pre-Money SAFE comparison (using the same option pool mode).
  const currentSnap = makeSnapshot(input, core);
  const allPostSolved = solveCore(input, 'post-money');
  const allPreSolved = solveCore(input, 'pre-money');
  const allPostSnap = allPostSolved.ok ? makeSnapshot(input, allPostSolved.core) : currentSnap;
  const allPreSnap = allPreSolved.ok ? makeSnapshot(input, allPreSolved.core) : currentSnap;

  // Option pool shuffle comparison (pre-money pool vs post-money pool).
  const prePoolSolved = solveCore(input, undefined, 'pre-money');
  const postPoolSolved = solveCore(input, undefined, 'post-money');
  const preMoneyPoolFounderPct = prePoolSolved.ok
    ? input.founderShares / prePoolSolved.core.totalShares
    : founderOwnershipPct;
  const postMoneyPoolFounderPct = postPoolSolved.ok
    ? input.founderShares / postPoolSolved.core.totalShares
    : founderOwnershipPct;

  return {
    ok: true,
    data: {
      postMoneyValuation,
      seriesAPreMoney: input.seriesAPreMoney,
      seriesARaised: input.seriesARaised,
      seriesAPrice: core.seriesAPrice,
      seriesAOwnershipPct: core.seriesAShares / core.totalShares,
      seriesAShares: core.seriesAShares,
      totalSafeRaised,
      totalSafeShares: core.totalSafeShares,
      totalSafeOwnershipPct: core.totalSafeShares / core.totalShares,
      founderShares: input.founderShares,
      founderOwnershipPct,
      founderDilutionPct: 1 - founderOwnershipPct,
      existingOptionPoolShares: input.existingOptionPoolShares,
      newOptionPoolShares: core.newOptionPoolShares,
      totalOptionPoolShares: core.totalOptionPoolShares,
      optionPoolOwnershipPct: core.totalOptionPoolShares / core.totalShares,
      totalShares: core.totalShares,
      companyCapForPostSafe: core.companyCapForPostSafe,
      companyCapForPreSafe: core.companyCapForPreSafe,
      safes: core.safes,
      rows,
      waterfall,
      comparison: {
        current: currentSnap,
        allPostMoney: allPostSnap,
        allPreMoney: allPreSnap,
        founderPctDiffPostVsPre: allPostSnap.founderPct - allPreSnap.founderPct,
        founderExitDiffPostVsPre:
          allPostSnap.founderExitProceeds - allPreSnap.founderExitProceeds,
      },
      poolModeComparison: {
        preMoneyPoolFounderPct,
        postMoneyPoolFounderPct,
        founderPctSavedWithPostMoneyPool: postMoneyPoolFounderPct - preMoneyPoolFounderPct,
      },
    },
  };
}

/** Logarithmic slider helpers ($5M <-> $1B across 0..100). */
export function exitSliderToValuation(sliderValue: number): number {
  const clamped = Math.max(0, Math.min(100, sliderValue));
  const minLog = Math.log10(LIMITS.sliderMinExit);
  const maxLog = Math.log10(LIMITS.sliderMaxExit);
  const raw = Math.pow(10, minLog + (clamped / 100) * (maxLog - minLog));
  // Round nicely to nearest $1M (below $100M) or $5M (below $500M) or $10M.
  if (raw < 100_000_000) return Math.round(raw / 1_000_000) * 1_000_000;
  if (raw < 500_000_000) return Math.round(raw / 5_000_000) * 5_000_000;
  return Math.round(raw / 10_000_000) * 10_000_000;
}

export function exitValuationToSlider(valuation: number): number {
  const clamped = Math.max(LIMITS.sliderMinExit, Math.min(LIMITS.sliderMaxExit, valuation));
  const minLog = Math.log10(LIMITS.sliderMinExit);
  const maxLog = Math.log10(LIMITS.sliderMaxExit);
  return Math.round(((Math.log10(clamped) - minLog) / (maxLog - minLog)) * 100);
}

/** Escape CSV cells and neutralize spreadsheet formula injection (=, +, -, @, tab, CR). */
export function escapeCsvCell(value: string | number): string {
  let str = String(value);
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(str)) {
    str = "'" + str;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

export type CsvLabels = {
  stakeholder: string;
  type: string;
  invested: string;
  effectivePrice: string;
  trigger: string;
  shares: string;
  ownershipPct: string;
  exitProceeds: string;
  moic: string;
  founders: string;
  seriesA: string;
  optionPool: string;
  safePost: string;
  safePre: string;
  safeMfn: string;
  triggerCap: string;
  triggerDiscount: string;
  triggerSeriesA: string;
};

export function buildCapTableCsv(data: CapTableResultData, labels: CsvLabels): string {
  const header = [
    labels.stakeholder,
    labels.type,
    labels.invested,
    labels.effectivePrice,
    labels.trigger,
    labels.shares,
    labels.ownershipPct,
    labels.exitProceeds,
    labels.moic,
  ];

  const wfById = new Map(data.waterfall.rows.map((r) => [r.id, r]));

  const lines = [header.map(escapeCsvCell).join(',')];

  for (const row of data.rows) {
    const stakeholder =
      row.kind === 'founders'
        ? labels.founders
        : row.kind === 'series-a'
          ? labels.seriesA
          : row.kind === 'option-pool'
            ? labels.optionPool
            : row.name;

    const typeLabel =
      row.kind === 'founders'
        ? labels.founders
        : row.kind === 'series-a'
          ? labels.seriesA
          : row.kind === 'option-pool'
            ? labels.optionPool
            : row.safeType === 'pre-money'
              ? labels.safePre
              : row.safeType === 'mfn'
                ? labels.safeMfn
                : labels.safePost;

    const triggerLabel =
      row.trigger === 'cap'
        ? labels.triggerCap
        : row.trigger === 'discount'
          ? labels.triggerDiscount
          : row.trigger === 'series-a'
            ? labels.triggerSeriesA
            : '';

    const wf = wfById.get(row.id);

    lines.push(
      [
        stakeholder,
        typeLabel,
        row.invested.toFixed(2),
        row.effectivePrice !== null ? row.effectivePrice.toFixed(4) : '',
        triggerLabel,
        Math.round(row.shares),
        (row.ownershipPct * 100).toFixed(2) + '%',
        wf ? wf.proceeds.toFixed(2) : '',
        wf && wf.moic !== null ? wf.moic.toFixed(2) + 'x' : '',
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }

  return lines.join('\n');
}
