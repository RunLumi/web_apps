export type CalcMode = 'reverse' | 'forward';

export type PresetId =
  | 'stripe-card'
  | 'stripe-ach'
  | 'paypal-standard'
  | 'paypal-invoice'
  | 'shopify-basic'
  | 'shopify-advanced'
  | 'square-online';

export type ProcessorSelection = PresetId | 'custom';

export type ProcessorPreset = {
  id: PresetId;
  ratePct: number;
  fixedFee: number;
  feeCap: number | null;
};

export const PROCESSOR_ORDER: readonly PresetId[] = [
  'stripe-card',
  'stripe-ach',
  'paypal-standard',
  'paypal-invoice',
  'shopify-basic',
  'shopify-advanced',
  'square-online',
];

/**
 * Standard illustrative US domestic online rates.
 * Processors update pricing by country, plan, and negotiated volume,
 * so every preset loads editable values in the UI.
 */
export const PROCESSOR_PRESETS: Record<PresetId, ProcessorPreset> = {
  'stripe-card': { id: 'stripe-card', ratePct: 2.9, fixedFee: 0.3, feeCap: null },
  'stripe-ach': { id: 'stripe-ach', ratePct: 0.8, fixedFee: 0, feeCap: 5 },
  'paypal-standard': { id: 'paypal-standard', ratePct: 3.49, fixedFee: 0.49, feeCap: null },
  'paypal-invoice': { id: 'paypal-invoice', ratePct: 2.99, fixedFee: 0.49, feeCap: null },
  'shopify-basic': { id: 'shopify-basic', ratePct: 2.9, fixedFee: 0.3, feeCap: null },
  'shopify-advanced': { id: 'shopify-advanced', ratePct: 2.5, fixedFee: 0.3, feeCap: null },
  'square-online': { id: 'square-online', ratePct: 2.9, fixedFee: 0.3, feeCap: null },
};

export const MODE_ORDER: readonly CalcMode[] = ['reverse', 'forward'];

export const MIN_AMOUNT = 0.01;
export const MAX_AMOUNT = 1_000_000_000;
export const MAX_PCT = 95;
export const MAX_FIXED_FEE = 100_000;
export const MAX_FEE_CAP = 1_000_000;
export const MAX_MONTHLY_ORDERS = 1_000_000;
export const DEFAULT_INTERNATIONAL_PCT = 1.5;
export const DEFAULT_FX_PCT = 1.0;
export const DEFAULT_THIRD_PARTY_PCT = 2.0;

export type FeeInput = {
  mode: CalcMode;
  amount: number;
  baseRatePct: number;
  fixedFee: number;
  feeCap: number | null;
  includeInternational: boolean;
  internationalPct: number;
  includeFx: boolean;
  fxPct: number;
  includeThirdParty: boolean;
  thirdPartyPct: number;
  monthlyOrders: number;
};

export const DEFAULT_FEE_INPUT: FeeInput = {
  mode: 'reverse',
  amount: 100,
  baseRatePct: PROCESSOR_PRESETS['stripe-card'].ratePct,
  fixedFee: PROCESSOR_PRESETS['stripe-card'].fixedFee,
  feeCap: PROCESSOR_PRESETS['stripe-card'].feeCap,
  includeInternational: false,
  internationalPct: DEFAULT_INTERNATIONAL_PCT,
  includeFx: false,
  fxPct: DEFAULT_FX_PCT,
  includeThirdParty: false,
  thirdPartyPct: DEFAULT_THIRD_PARTY_PCT,
  monthlyOrders: 100,
};

export type FeeErrorCode =
  | 'invalidAmount'
  | 'invalidRate'
  | 'invalidFixedFee'
  | 'invalidFeeCap'
  | 'invalidAddonRate'
  | 'totalRateTooHigh'
  | 'invalidOrders'
  | 'overflow';

export type FeeResult = {
  mode: CalcMode;
  inputAmount: number;
  baseRatePct: number;
  addonRatePct: number;
  totalRatePct: number;
  fixedFee: number;
  feeCap: number | null;
  exactUnroundedCharge: number;
  chargeAmount: number;
  baseFeeAmount: number;
  addonFeeAmount: number;
  feeAmount: number;
  netAmount: number;
  effectiveFeePct: number;
  feeMarkupOverTargetPct: number;
  wasFeeCapped: boolean;
  pennyVariance: number;
  monthlyOrders: number;
  monthlyGross: number;
  monthlyFees: number;
  monthlyNet: number;
  annualGross: number;
  annualFees: number;
  annualNet: number;
};

export type FeeCalcResponse = { ok: true; value: FeeResult } | { ok: false; error: FeeErrorCode };

export type ComparisonRow = {
  id: ProcessorSelection;
  isActive: boolean;
  isCustom: boolean;
  isCheapest: boolean;
  baseRatePct: number;
  fixedFee: number;
  feeCap: number | null;
  addonRatePct: number;
  totalRatePct: number;
  chargeAmount: number;
  feeAmount: number;
  netAmount: number;
  effectiveFeePct: number;
  annualFees: number;
  wasFeeCapped: boolean;
  savingsVsActiveAnnual: number;
};

const EPS = 1e-9;

function roundToCents(value: number): number {
  const scaled = value * 100;
  const rounded = scaled >= 0 ? Math.floor(scaled + 0.5 + EPS) : Math.ceil(scaled - 0.5 - EPS);
  const result = rounded / 100;
  return Object.is(result, -0) ? 0 : result;
}

function toCents(value: number): number {
  return Math.round(roundToCents(value) * 100);
}

function computeRoundedFeeBreakdown(
  charge: number,
  baseRate: number,
  fixedFee: number,
  feeCap: number | null,
  addonRate: number,
): {
  baseFee: number;
  addonFee: number;
  totalFee: number;
  wasFeeCapped: boolean;
} {
  const rawBaseFee = charge * baseRate + fixedFee;
  const wasFeeCapped = feeCap !== null && rawBaseFee > feeCap + EPS;
  const effectiveBaseFee = feeCap !== null ? Math.min(rawBaseFee, feeCap) : rawBaseFee;
  const rawAddonFee = charge * addonRate;
  const rawTotalFee = effectiveBaseFee + rawAddonFee;

  const totalFee = roundToCents(rawTotalFee);
  const baseFee = roundToCents(effectiveBaseFee);
  const addonFee = addonRate > 0 ? roundToCents(totalFee - baseFee) : 0;

  return { baseFee, addonFee, totalFee, wasFeeCapped };
}

function solveExactReverseCharge(
  targetNet: number,
  baseRate: number,
  fixedFee: number,
  feeCap: number | null,
  addonRate: number,
): number {
  const totalRate = baseRate + addonRate;
  const uncappedCharge = (targetNet + fixedFee) / (1 - totalRate);

  if (feeCap === null) {
    return uncappedCharge;
  }

  const uncappedBaseFee = uncappedCharge * baseRate + fixedFee;
  if (uncappedBaseFee <= feeCap + EPS) {
    return uncappedCharge;
  }

  return (targetNet + feeCap) / (1 - addonRate);
}

function validateFeeInput(input: FeeInput): FeeErrorCode | null {
  if (
    !Number.isFinite(input.amount) ||
    input.amount < MIN_AMOUNT ||
    input.amount > MAX_AMOUNT
  ) {
    return 'invalidAmount';
  }

  if (!Number.isFinite(input.baseRatePct) || input.baseRatePct < 0 || input.baseRatePct > MAX_PCT) {
    return 'invalidRate';
  }

  if (!Number.isFinite(input.fixedFee) || input.fixedFee < 0 || input.fixedFee > MAX_FIXED_FEE) {
    return 'invalidFixedFee';
  }

  if (input.feeCap !== null) {
    if (!Number.isFinite(input.feeCap) || input.feeCap < 0 || input.feeCap > MAX_FEE_CAP) {
      return 'invalidFeeCap';
    }
  }

  if (
    input.includeInternational &&
    (!Number.isFinite(input.internationalPct) ||
      input.internationalPct < 0 ||
      input.internationalPct > MAX_PCT)
  ) {
    return 'invalidAddonRate';
  }

  if (
    input.includeFx &&
    (!Number.isFinite(input.fxPct) || input.fxPct < 0 || input.fxPct > MAX_PCT)
  ) {
    return 'invalidAddonRate';
  }

  if (
    input.includeThirdParty &&
    (!Number.isFinite(input.thirdPartyPct) ||
      input.thirdPartyPct < 0 ||
      input.thirdPartyPct > MAX_PCT)
  ) {
    return 'invalidAddonRate';
  }

  const addonRatePct =
    (input.includeInternational ? input.internationalPct : 0) +
    (input.includeFx ? input.fxPct : 0) +
    (input.includeThirdParty ? input.thirdPartyPct : 0);

  if (input.baseRatePct + addonRatePct >= 100) {
    return 'totalRateTooHigh';
  }

  if (
    !Number.isFinite(input.monthlyOrders) ||
    !Number.isInteger(input.monthlyOrders) ||
    input.monthlyOrders < 0 ||
    input.monthlyOrders > MAX_MONTHLY_ORDERS
  ) {
    return 'invalidOrders';
  }

  return null;
}

export function calculateFee(input: FeeInput): FeeCalcResponse {
  const err = validateFeeInput(input);
  if (err !== null) {
    return { ok: false, error: err };
  }

  const addonRatePct =
    (input.includeInternational ? input.internationalPct : 0) +
    (input.includeFx ? input.fxPct : 0) +
    (input.includeThirdParty ? input.thirdPartyPct : 0);
  const totalRatePct = input.baseRatePct + addonRatePct;

  const baseRate = input.baseRatePct / 100;
  const addonRate = addonRatePct / 100;
  const activeFeeCap = input.feeCap !== null && input.feeCap > 0 ? input.feeCap : null;
  const normalizedInput = roundToCents(input.amount);

  let exactUnroundedCharge = normalizedInput;
  let chargeAmount = normalizedInput;
  let baseFeeAmount = 0;
  let addonFeeAmount = 0;
  let feeAmount = 0;
  let netAmount = 0;
  let wasFeeCapped = false;
  let pennyVariance = 0;

  if (input.mode === 'forward') {
    const breakdown = computeRoundedFeeBreakdown(
      chargeAmount,
      baseRate,
      input.fixedFee,
      activeFeeCap,
      addonRate,
    );
    baseFeeAmount = breakdown.baseFee;
    addonFeeAmount = breakdown.addonFee;
    feeAmount = breakdown.totalFee;
    netAmount = roundToCents(chargeAmount - feeAmount);
    wasFeeCapped = breakdown.wasFeeCapped;
  } else {
    exactUnroundedCharge = solveExactReverseCharge(
      normalizedInput,
      baseRate,
      input.fixedFee,
      activeFeeCap,
      addonRate,
    );

    if (!Number.isFinite(exactUnroundedCharge) || exactUnroundedCharge > MAX_AMOUNT * 100) {
      return { ok: false, error: 'overflow' };
    }

    const targetCents = toCents(normalizedInput);
    const startCents = Math.max(1, Math.floor(exactUnroundedCharge * 100) - 2);
    let candidateCents = startCents;
    let found = false;

    for (let step = 0; step < 25; step += 1) {
      const candidateCharge = candidateCents / 100;
      const breakdown = computeRoundedFeeBreakdown(
        candidateCharge,
        baseRate,
        input.fixedFee,
        activeFeeCap,
        addonRate,
      );
      const candidateNetCents = candidateCents - toCents(breakdown.totalFee);
      if (candidateNetCents >= targetCents) {
        chargeAmount = candidateCharge;
        baseFeeAmount = breakdown.baseFee;
        addonFeeAmount = breakdown.addonFee;
        feeAmount = breakdown.totalFee;
        netAmount = candidateNetCents / 100;
        wasFeeCapped = breakdown.wasFeeCapped;
        pennyVariance = (candidateNetCents - targetCents) / 100;
        found = true;
        break;
      }
      candidateCents += 1;
    }

    if (!found) {
      const fallbackCharge = roundToCents(Math.ceil(exactUnroundedCharge * 100 - EPS) / 100);
      const breakdown = computeRoundedFeeBreakdown(
        fallbackCharge,
        baseRate,
        input.fixedFee,
        activeFeeCap,
        addonRate,
      );
      chargeAmount = fallbackCharge;
      baseFeeAmount = breakdown.baseFee;
      addonFeeAmount = breakdown.addonFee;
      feeAmount = breakdown.totalFee;
      netAmount = roundToCents(chargeAmount - feeAmount);
      wasFeeCapped = breakdown.wasFeeCapped;
      pennyVariance = roundToCents(netAmount - normalizedInput);
    }
  }

  const effectiveFeePct = chargeAmount > 0 ? (feeAmount / chargeAmount) * 100 : 0;
  const feeMarkupOverTargetPct = normalizedInput > 0 ? (feeAmount / normalizedInput) * 100 : 0;

  const monthlyGross = roundToCents(chargeAmount * input.monthlyOrders);
  const monthlyFees = roundToCents(feeAmount * input.monthlyOrders);
  const monthlyNet = roundToCents(netAmount * input.monthlyOrders);
  const annualGross = roundToCents(monthlyGross * 12);
  const annualFees = roundToCents(monthlyFees * 12);
  const annualNet = roundToCents(monthlyNet * 12);

  if (
    !Number.isFinite(annualGross) ||
    !Number.isFinite(annualFees) ||
    !Number.isFinite(annualNet) ||
    !Number.isFinite(effectiveFeePct)
  ) {
    return { ok: false, error: 'overflow' };
  }

  return {
    ok: true,
    value: {
      mode: input.mode,
      inputAmount: normalizedInput,
      baseRatePct: input.baseRatePct,
      addonRatePct,
      totalRatePct,
      fixedFee: input.fixedFee,
      feeCap: activeFeeCap,
      exactUnroundedCharge,
      chargeAmount,
      baseFeeAmount,
      addonFeeAmount,
      feeAmount,
      netAmount,
      effectiveFeePct,
      feeMarkupOverTargetPct,
      wasFeeCapped,
      pennyVariance,
      monthlyOrders: input.monthlyOrders,
      monthlyGross,
      monthlyFees,
      monthlyNet,
      annualGross,
      annualFees,
      annualNet,
    },
  };
}

export function compareProcessors(
  input: FeeInput,
  activeSelection: ProcessorSelection,
  activeResult: FeeResult,
): ComparisonRow[] {
  const rows: ComparisonRow[] = [];

  for (const presetId of PROCESSOR_ORDER) {
    const preset = PROCESSOR_PRESETS[presetId];
    const calc = calculateFee({
      ...input,
      baseRatePct: preset.ratePct,
      fixedFee: preset.fixedFee,
      feeCap: preset.feeCap,
    });
    if (!calc.ok) continue;
    rows.push({
      id: presetId,
      isActive: activeSelection === presetId,
      isCustom: false,
      isCheapest: false,
      baseRatePct: preset.ratePct,
      fixedFee: preset.fixedFee,
      feeCap: preset.feeCap,
      addonRatePct: calc.value.addonRatePct,
      totalRatePct: calc.value.totalRatePct,
      chargeAmount: calc.value.chargeAmount,
      feeAmount: calc.value.feeAmount,
      netAmount: calc.value.netAmount,
      effectiveFeePct: calc.value.effectiveFeePct,
      annualFees: calc.value.annualFees,
      wasFeeCapped: calc.value.wasFeeCapped,
      savingsVsActiveAnnual: roundToCents(activeResult.annualFees - calc.value.annualFees),
    });
  }

  if (activeSelection === 'custom') {
    rows.push({
      id: 'custom',
      isActive: true,
      isCustom: true,
      isCheapest: false,
      baseRatePct: activeResult.baseRatePct,
      fixedFee: activeResult.fixedFee,
      feeCap: activeResult.feeCap,
      addonRatePct: activeResult.addonRatePct,
      totalRatePct: activeResult.totalRatePct,
      chargeAmount: activeResult.chargeAmount,
      feeAmount: activeResult.feeAmount,
      netAmount: activeResult.netAmount,
      effectiveFeePct: activeResult.effectiveFeePct,
      annualFees: activeResult.annualFees,
      wasFeeCapped: activeResult.wasFeeCapped,
      savingsVsActiveAnnual: 0,
    });
  }

  if (rows.length === 0) {
    return rows;
  }

  const minEffectivePct = rows.reduce(
    (min, row) => (row.effectiveFeePct < min ? row.effectiveFeePct : min),
    rows[0].effectiveFeePct,
  );

  const sorted = rows
    .map((row) => ({
      ...row,
      isCheapest: row.effectiveFeePct <= minEffectivePct + EPS,
    }))
    .sort((a, b) => {
      if (Math.abs(a.effectiveFeePct - b.effectiveFeePct) > EPS) {
        return a.effectiveFeePct - b.effectiveFeePct;
      }
      if (Math.abs(a.feeAmount - b.feeAmount) > EPS) {
        return a.feeAmount - b.feeAmount;
      }
      const indexA = a.id === 'custom' ? PROCESSOR_ORDER.length : PROCESSOR_ORDER.indexOf(a.id);
      const indexB = b.id === 'custom' ? PROCESSOR_ORDER.length : PROCESSOR_ORDER.indexOf(b.id);
      return indexA - indexB;
    });

  return sorted;
}

export function detectPreset(
  ratePct: number,
  fixedFee: number,
  feeCap: number | null,
  preferred: ProcessorSelection = 'stripe-card',
): ProcessorSelection {
  const normalizedCap = feeCap !== null && feeCap > 0 ? feeCap : null;
  if (preferred !== 'custom') {
    const pref = PROCESSOR_PRESETS[preferred];
    if (
      Math.abs(pref.ratePct - ratePct) < EPS &&
      Math.abs(pref.fixedFee - fixedFee) < EPS &&
      pref.feeCap === normalizedCap
    ) {
      return preferred;
    }
  }
  for (const presetId of PROCESSOR_ORDER) {
    const preset = PROCESSOR_PRESETS[presetId];
    if (
      Math.abs(preset.ratePct - ratePct) < EPS &&
      Math.abs(preset.fixedFee - fixedFee) < EPS &&
      preset.feeCap === normalizedCap
    ) {
      return presetId;
    }
  }
  return 'custom';
}

function escapeCsvCell(value: string): string {
  const neutralized = /^[=+\-@\t\r]/.test(value) ? "'" + value : value;
  return `"${neutralized.replaceAll('"', '""')}"`;
}

export function getPresetLabelKey(id: ProcessorSelection): string {
  switch (id) {
    case 'stripe-card':
      return 'presetStripeCard';
    case 'stripe-ach':
      return 'presetStripeAch';
    case 'paypal-standard':
      return 'presetPayPalStandard';
    case 'paypal-invoice':
      return 'presetPayPalInvoice';
    case 'shopify-basic':
      return 'presetShopifyBasic';
    case 'shopify-advanced':
      return 'presetShopifyAdvanced';
    case 'square-online':
      return 'presetSquareOnline';
    default:
      return 'presetCustom';
  }
}

export function buildComparisonCsv(
  rows: readonly ComparisonRow[],
  ui: Record<string, string>,
): string {
  const headers = [
    ui.colProcessor ?? 'Processor',
    ui.colRateFormula ?? 'Rate formula',
    ui.colCharge ?? 'Charge amount',
    ui.colFee ?? 'Processing fee',
    ui.colNet ?? 'Net kept',
    ui.colEffectivePct ?? 'Effective fee %',
    ui.colAnnualFees ?? 'Annual fees',
    ui.colCapped ?? 'Cap applied',
  ];

  const lines: string[] = [headers.map((h) => escapeCsvCell(h)).join(',')];

  for (const row of rows) {
    const name = ui[getPresetLabelKey(row.id)] ?? row.id;
    const capPart =
      row.feeCap !== null && row.feeCap > 0
        ? ` (${ui.capShortLabel ?? 'cap'} ${row.feeCap.toFixed(2)})`
        : '';
    const formula = `${row.totalRatePct.toFixed(2)}% + ${row.fixedFee.toFixed(2)}${capPart}`;
    const cells = [
      escapeCsvCell(name),
      escapeCsvCell(formula),
      row.chargeAmount.toFixed(2),
      row.feeAmount.toFixed(2),
      row.netAmount.toFixed(2),
      row.effectiveFeePct.toFixed(2),
      row.annualFees.toFixed(2),
      escapeCsvCell(row.wasFeeCapped ? (ui.yesLabel ?? 'Yes') : (ui.noLabel ?? 'No')),
    ];
    lines.push(cells.join(','));
  }

  return lines.join('\n');
}

export function buildQuoteText(
  result: FeeResult,
  activeSelection: ProcessorSelection,
  ui: Record<string, string>,
): string {
  const processorName = ui[getPresetLabelKey(activeSelection)] ?? activeSelection;
  const modeLabel = result.mode === 'reverse' ? ui.modeReverse ?? 'Reverse' : ui.modeForward ?? 'Forward';
  const capSuffix =
    result.feeCap !== null ? ` (${ui.capShortLabel ?? 'cap'} ${result.feeCap.toFixed(2)})` : '';
  const lines: string[] = [
    `${ui.quoteTitle ?? 'Processing Fee Breakdown'}`,
    `${ui.modeLabel ?? 'Mode'}: ${modeLabel}`,
    `${ui.processorLabel ?? 'Processor'}: ${processorName} (${result.totalRatePct.toFixed(2)}% + ${result.fixedFee.toFixed(2)}${capSuffix})`,
    `${ui.statChargeLabel ?? 'Charge amount'}: ${result.chargeAmount.toFixed(2)}`,
    `${ui.statFeeLabel ?? 'Processing fee'}: ${result.feeAmount.toFixed(2)}${result.wasFeeCapped ? ` [${ui.capAppliedBadge ?? 'Cap applied'}]` : ''}`,
    `${ui.statNetLabel ?? 'Net kept'}: ${result.netAmount.toFixed(2)}`,
    `${ui.statEffectiveLabel ?? 'Effective fee %'}: ${result.effectiveFeePct.toFixed(2)}%`,
    `${ui.monthlyOrdersLabel ?? 'Monthly orders'}: ${result.monthlyOrders}`,
    `${ui.monthlyFeesLabel ?? 'Monthly fees'}: ${result.monthlyFees.toFixed(2)}`,
    `${ui.statAnnualFeesLabel ?? 'Annual fees'}: ${result.annualFees.toFixed(2)}`,
  ];
  return lines.join('\n');
}
