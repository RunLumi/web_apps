export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'CAD' | 'AUD' | 'VND' | 'JPY';
export type SplitMode = 'equal' | 'itemized';
export type TipBasis = 'preTax' | 'postTax';
export type DiscountType = 'amount' | 'percent';
export type RoundingMode = 'none' | 'small' | 'large';
export type PresetId = 'fridayDinner' | 'coffeeBrunch' | 'birthdayTasting';

export type CurrencySpec = {
  code: CurrencyCode;
  symbol: string;
  decimals: 0 | 2;
  roundSmallMinor: number;
  roundLargeMinor: number;
  roundSmallMajor: number;
  roundLargeMajor: number;
  maxAmountMajor: number;
};

export const CURRENCIES: Record<CurrencyCode, CurrencySpec> = {
  USD: {
    code: 'USD',
    symbol: '$',
    decimals: 2,
    roundSmallMinor: 100,
    roundLargeMinor: 500,
    roundSmallMajor: 1,
    roundLargeMajor: 5,
    maxAmountMajor: 1_000_000,
  },
  EUR: {
    code: 'EUR',
    symbol: '€',
    decimals: 2,
    roundSmallMinor: 100,
    roundLargeMinor: 500,
    roundSmallMajor: 1,
    roundLargeMajor: 5,
    maxAmountMajor: 1_000_000,
  },
  GBP: {
    code: 'GBP',
    symbol: '£',
    decimals: 2,
    roundSmallMinor: 100,
    roundLargeMinor: 500,
    roundSmallMajor: 1,
    roundLargeMajor: 5,
    maxAmountMajor: 1_000_000,
  },
  CAD: {
    code: 'CAD',
    symbol: 'CA$',
    decimals: 2,
    roundSmallMinor: 100,
    roundLargeMinor: 500,
    roundSmallMajor: 1,
    roundLargeMajor: 5,
    maxAmountMajor: 1_000_000,
  },
  AUD: {
    code: 'AUD',
    symbol: 'A$',
    decimals: 2,
    roundSmallMinor: 100,
    roundLargeMinor: 500,
    roundSmallMajor: 1,
    roundLargeMajor: 5,
    maxAmountMajor: 1_000_000,
  },
  VND: {
    code: 'VND',
    symbol: '₫',
    decimals: 0,
    roundSmallMinor: 1_000,
    roundLargeMinor: 10_000,
    roundSmallMajor: 1_000,
    roundLargeMajor: 10_000,
    maxAmountMajor: 100_000_000,
  },
  JPY: {
    code: 'JPY',
    symbol: '¥',
    decimals: 0,
    roundSmallMinor: 100,
    roundLargeMinor: 500,
    roundSmallMajor: 100,
    roundLargeMajor: 500,
    maxAmountMajor: 10_000_000,
  },
};

export const CURRENCY_CODES: readonly CurrencyCode[] = [
  'USD',
  'EUR',
  'GBP',
  'CAD',
  'AUD',
  'VND',
  'JPY',
];

export const TIP_PRESETS: readonly number[] = [15, 18, 20, 22, 25];

export const LIMITS = {
  minEqualDiners: 1,
  maxEqualDiners: 20,
  minItemizedDiners: 2,
  maxItemizedDiners: 12,
  minItems: 1,
  maxItems: 40,
  minTaxPct: 0,
  maxTaxPct: 40,
  minServicePct: 0,
  maxServicePct: 50,
  minTipPct: 0,
  maxTipPct: 100,
  maxNameLength: 60,
} as const;

export type Diner = {
  id: string;
  name: string;
};

export type BillItem = {
  id: string;
  name: string;
  price: number;
  dinerIds: string[];
};

export type BillInput = {
  mode: SplitMode;
  currency: CurrencyCode;
  subtotal: number;
  equalDinersCount: number;
  diners: Diner[];
  items: BillItem[];
  taxPct: number;
  servicePct: number;
  discountType: DiscountType;
  discountValue: number;
  tipPct: number;
  tipBasis: TipBasis;
  roundingMode: RoundingMode;
};

export type PersonBreakdown = {
  id: string;
  name: string;
  grossSubtotalMinor: number;
  discountMinor: number;
  netSubtotalMinor: number;
  serviceMinor: number;
  taxMinor: number;
  tipMinor: number;
  rawTotalMinor: number;
  roundingMinor: number;
  totalMinor: number;
  itemShares: { itemId: string; itemName: string; shareMinor: number }[];
};

export type BillResultData = {
  currency: CurrencyCode;
  decimals: 0 | 2;
  mode: SplitMode;
  grossSubtotalMinor: number;
  discountMinor: number;
  netSubtotalMinor: number;
  serviceMinor: number;
  taxMinor: number;
  tipBaseMinor: number;
  tipMinor: number;
  baseGrandTotalMinor: number;
  roundingTotalMinor: number;
  grandTotalMinor: number;
  effectiveTipPctOfNet: number;
  effectiveTipPctOfGross: number;
  people: PersonBreakdown[];
  reconciledDiffMinor: number;
};

export type BillErrorCode =
  | 'invalidNumber'
  | 'invalidSubtotal'
  | 'invalidDinersCount'
  | 'invalidTaxPct'
  | 'invalidServicePct'
  | 'invalidTipPct'
  | 'invalidDiscount'
  | 'discountExceedsSubtotal'
  | 'tooFewDiners'
  | 'tooManyDiners'
  | 'invalidDinerName'
  | 'emptyItems'
  | 'tooManyItems'
  | 'invalidItemName'
  | 'invalidItemPrice'
  | 'unassignedItem';

export type BillResult =
  | { ok: true; data: BillResultData }
  | { ok: false; error: BillErrorCode; itemName?: string };

export function scaleFactor(decimals: 0 | 2): number {
  return decimals === 0 ? 1 : 100;
}

export function toMinorUnits(major: number, decimals: 0 | 2): number {
  return Math.round(major * scaleFactor(decimals));
}

export function fromMinorUnits(minor: number, decimals: 0 | 2): number {
  return minor / scaleFactor(decimals);
}

/**
 * Largest-remainder (Hamilton) integer allocation using BigInt arithmetic.
 * Guarantees sum(result) === totalMinor with zero rounding drift and zero
 * floating-point precision errors.
 * Tie-breaking: larger remainder, then larger weight, then smaller index.
 */
export function allocateLargestRemainder(
  totalMinor: number,
  weights: readonly number[],
): number[] {
  const n = weights.length;
  if (n === 0) return [];
  const intTotal = Math.round(totalMinor);
  if (intTotal === 0) return Array.from({ length: n }, () => 0);

  const negative = intTotal < 0;
  const absTotal = BigInt(Math.abs(intTotal));

  const cleanWeights = weights.map((w) => (Number.isFinite(w) && w > 0 ? Math.round(w) : 0));
  const rawSum = cleanWeights.reduce((acc, w) => acc + w, 0);
  const effectiveWeights =
    rawSum > 0 ? cleanWeights.map((w) => BigInt(w)) : Array.from({ length: n }, () => 1n);
  const bigSum = effectiveWeights.reduce((acc, w) => acc + w, 0n);

  const shares: number[] = [];
  const remainders: { index: number; rem: bigint; weight: bigint }[] = [];
  let floorSum = 0n;

  for (let i = 0; i < n; i++) {
    const num = absTotal * effectiveWeights[i];
    const q = num / bigSum;
    const r = num % bigSum;
    shares.push(Number(q));
    floorSum += q;
    remainders.push({ index: i, rem: r, weight: effectiveWeights[i] });
  }

  let leftover = Number(absTotal - floorSum);
  if (leftover > 0) {
    remainders.sort((a, b) => {
      if (b.rem !== a.rem) return b.rem > a.rem ? 1 : -1;
      if (b.weight !== a.weight) return b.weight > a.weight ? 1 : -1;
      return a.index - b.index;
    });
    for (let k = 0; k < leftover; k++) {
      shares[remainders[k].index] += 1;
    }
  }

  if (negative) {
    return shares.map((v) => (v === 0 ? 0 : -v));
  }
  return shares;
}

/**
 * Equal-mode balanced integer allocation: guarantees sum === totalMinor and
 * breaks ties toward the diner with the smallest running balance (for charges)
 * or largest running balance (for discounts), so no single diner stacks extra
 * pennies across subtotal, discount, service, tax, and tip.
 */
function allocateEqualBalanced(
  totalMinor: number,
  running: readonly number[],
  subtract = false,
): number[] {
  const n = running.length;
  if (n === 0) return [];
  const intTotal = Math.round(totalMinor);
  if (intTotal === 0) return Array.from({ length: n }, () => 0);

  const floorShare = Math.floor(intTotal / n);
  const leftover = intTotal - floorShare * n;
  const shares = Array.from({ length: n }, () => floorShare);
  if (leftover > 0) {
    const indices = Array.from({ length: n }, (_, i) => i);
    indices.sort((a, b) => {
      if (running[a] !== running[b]) {
        return subtract ? running[b] - running[a] : running[a] - running[b];
      }
      return a - b;
    });
    for (let k = 0; k < leftover; k++) {
      shares[indices[k]] += 1;
    }
  }
  return shares;
}

function isFiniteInRange(value: number, min: number, max: number): boolean {
  return Number.isFinite(value) && value >= min && value <= max;
}

function roundUpToIncrement(minor: number, incrementMinor: number): number {
  if (incrementMinor <= 0) return minor;
  if (minor <= 0) return 0;
  return Math.ceil(minor / incrementMinor) * incrementMinor;
}

export function calculateBill(
  input: BillInput,
  equalDinerName: (index: number) => string = (i) => `Diner ${i + 1}`,
): BillResult {
  const spec = CURRENCIES[input.currency];
  const { decimals, maxAmountMajor } = spec;

  if (
    !Number.isFinite(input.taxPct) ||
    !Number.isFinite(input.servicePct) ||
    !Number.isFinite(input.tipPct) ||
    !Number.isFinite(input.discountValue)
  ) {
    return { ok: false, error: 'invalidNumber' };
  }

  if (!isFiniteInRange(input.taxPct, LIMITS.minTaxPct, LIMITS.maxTaxPct)) {
    return { ok: false, error: 'invalidTaxPct' };
  }
  if (!isFiniteInRange(input.servicePct, LIMITS.minServicePct, LIMITS.maxServicePct)) {
    return { ok: false, error: 'invalidServicePct' };
  }
  if (!isFiniteInRange(input.tipPct, LIMITS.minTipPct, LIMITS.maxTipPct)) {
    return { ok: false, error: 'invalidTipPct' };
  }
  if (input.discountValue < 0) {
    return { ok: false, error: 'invalidDiscount' };
  }
  if (input.discountType === 'percent' && input.discountValue > 100) {
    return { ok: false, error: 'invalidDiscount' };
  }

  let personIds: string[] = [];
  let personNames: string[] = [];
  let grossByPerson: number[] = [];
  let itemSharesByPerson: { itemId: string; itemName: string; shareMinor: number }[][] = [];
  let grossSubtotalMinor = 0;

  if (input.mode === 'equal') {
    if (!Number.isFinite(input.subtotal) || input.subtotal <= 0 || input.subtotal > maxAmountMajor) {
      return { ok: false, error: 'invalidSubtotal' };
    }
    if (
      !Number.isFinite(input.equalDinersCount) ||
      !Number.isInteger(input.equalDinersCount) ||
      input.equalDinersCount < LIMITS.minEqualDiners ||
      input.equalDinersCount > LIMITS.maxEqualDiners
    ) {
      return { ok: false, error: 'invalidDinersCount' };
    }
    grossSubtotalMinor = toMinorUnits(input.subtotal, decimals);
    if (grossSubtotalMinor <= 0) {
      return { ok: false, error: 'invalidSubtotal' };
    }
    const n = input.equalDinersCount;
    personIds = Array.from({ length: n }, (_, i) => `diner-${i + 1}`);
    personNames = Array.from({ length: n }, (_, i) => equalDinerName(i));
    grossByPerson = allocateLargestRemainder(
      grossSubtotalMinor,
      Array.from({ length: n }, () => 1),
    );
    itemSharesByPerson = Array.from({ length: n }, () => []);
  } else {
    if (input.diners.length < LIMITS.minItemizedDiners) {
      return { ok: false, error: 'tooFewDiners' };
    }
    if (input.diners.length > LIMITS.maxItemizedDiners) {
      return { ok: false, error: 'tooManyDiners' };
    }
    for (const diner of input.diners) {
      if (!diner.name.trim()) {
        return { ok: false, error: 'invalidDinerName' };
      }
    }
    if (input.items.length < LIMITS.minItems) {
      return { ok: false, error: 'emptyItems' };
    }
    if (input.items.length > LIMITS.maxItems) {
      return { ok: false, error: 'tooManyItems' };
    }

    const n = input.diners.length;
    const dinerIndexMap = new Map<string, number>();
    input.diners.forEach((d, idx) => dinerIndexMap.set(d.id, idx));

    personIds = input.diners.map((d) => d.id);
    personNames = input.diners.map((d) => d.name.trim());
    grossByPerson = Array.from({ length: n }, () => 0);
    itemSharesByPerson = Array.from({ length: n }, () => []);

    for (const item of input.items) {
      const cleanName = item.name.trim();
      if (!cleanName) {
        return { ok: false, error: 'invalidItemName' };
      }
      if (!Number.isFinite(item.price) || item.price <= 0 || item.price > maxAmountMajor) {
        return { ok: false, error: 'invalidItemPrice', itemName: cleanName };
      }
      const priceMinor = toMinorUnits(item.price, decimals);
      if (priceMinor <= 0) {
        return { ok: false, error: 'invalidItemPrice', itemName: cleanName };
      }
      const validIndices: number[] = [];
      const seen = new Set<string>();
      for (const did of item.dinerIds) {
        if (seen.has(did)) continue;
        const idx = dinerIndexMap.get(did);
        if (idx !== undefined) {
          seen.add(did);
          validIndices.push(idx);
        }
      }
      if (validIndices.length === 0) {
        return { ok: false, error: 'unassignedItem', itemName: cleanName };
      }

      const shares = allocateLargestRemainder(
        priceMinor,
        validIndices.map(() => 1),
      );
      validIndices.forEach((dinerIdx, shareIdx) => {
        const shareMinor = shares[shareIdx];
        grossByPerson[dinerIdx] += shareMinor;
        itemSharesByPerson[dinerIdx].push({
          itemId: item.id,
          itemName: cleanName,
          shareMinor,
        });
      });
      grossSubtotalMinor += priceMinor;
    }
  }

  let discountMinor = 0;
  if (input.discountType === 'percent') {
    discountMinor = Math.round((grossSubtotalMinor * input.discountValue) / 100);
    if (discountMinor > grossSubtotalMinor) discountMinor = grossSubtotalMinor;
  } else {
    if (input.discountValue > maxAmountMajor) {
      return { ok: false, error: 'invalidDiscount' };
    }
    discountMinor = toMinorUnits(input.discountValue, decimals);
    if (discountMinor > grossSubtotalMinor) {
      return { ok: false, error: 'discountExceedsSubtotal' };
    }
  }

  const netSubtotalMinor = grossSubtotalMinor - discountMinor;
  const serviceMinor = Math.round((netSubtotalMinor * input.servicePct) / 100);
  const taxMinor = Math.round((netSubtotalMinor * input.taxPct) / 100);
  const tipBaseMinor = input.tipBasis === 'postTax' ? netSubtotalMinor + taxMinor : netSubtotalMinor;
  const tipMinor = Math.round((tipBaseMinor * input.tipPct) / 100);
  const baseGrandTotalMinor = netSubtotalMinor + serviceMinor + taxMinor + tipMinor;

  const isEqual = input.mode === 'equal';
  const weights = isEqual ? Array.from({ length: personIds.length }, () => 1) : grossByPerson;

  let discountShares: number[];
  let netShares: number[];
  let serviceShares: number[];
  let taxShares: number[];
  let tipShares: number[];

  if (isEqual) {
    const running = [...grossByPerson];
    discountShares = allocateEqualBalanced(discountMinor, running, true);
    netShares = grossByPerson.map((g, i) => g - discountShares[i]);
    for (let i = 0; i < running.length; i++) running[i] = netShares[i];

    serviceShares = allocateEqualBalanced(serviceMinor, running, false);
    for (let i = 0; i < running.length; i++) running[i] += serviceShares[i];

    taxShares = allocateEqualBalanced(taxMinor, running, false);
    for (let i = 0; i < running.length; i++) running[i] += taxShares[i];

    tipShares = allocateEqualBalanced(tipMinor, running, false);
  } else {
    discountShares = allocateLargestRemainder(discountMinor, weights);
    netShares = grossByPerson.map((g, i) => g - discountShares[i]);
    // Weight service, tax, and tip by net subtotal share (allocateLargestRemainder
    // falls back to equal weights if net subtotal is 0).
    serviceShares = allocateLargestRemainder(serviceMinor, netShares);
    taxShares = allocateLargestRemainder(taxMinor, netShares);
    tipShares = allocateLargestRemainder(tipMinor, netShares);
  }

  const incrementMinor =
    input.roundingMode === 'small'
      ? spec.roundSmallMinor
      : input.roundingMode === 'large'
        ? spec.roundLargeMinor
        : 0;

  const people: PersonBreakdown[] = personIds.map((id, i) => {
    const rawTotalMinor = netShares[i] + serviceShares[i] + taxShares[i] + tipShares[i];
    const totalMinor =
      incrementMinor > 0 ? roundUpToIncrement(rawTotalMinor, incrementMinor) : rawTotalMinor;
    const roundingMinor = totalMinor - rawTotalMinor;
    return {
      id,
      name: personNames[i],
      grossSubtotalMinor: grossByPerson[i],
      discountMinor: discountShares[i],
      netSubtotalMinor: netShares[i],
      serviceMinor: serviceShares[i],
      taxMinor: taxShares[i],
      tipMinor: tipShares[i],
      rawTotalMinor,
      roundingMinor,
      totalMinor,
      itemShares: itemSharesByPerson[i],
    };
  });

  const sumTotals = people.reduce((acc, p) => acc + p.totalMinor, 0);
  const roundingTotalMinor = people.reduce((acc, p) => acc + p.roundingMinor, 0);
  const grandTotalMinor = baseGrandTotalMinor + roundingTotalMinor;
  const reconciledDiffMinor = sumTotals - grandTotalMinor;

  const effectiveTipPctOfNet = netSubtotalMinor > 0 ? tipMinor / netSubtotalMinor : 0;
  const effectiveTipPctOfGross = grossSubtotalMinor > 0 ? tipMinor / grossSubtotalMinor : 0;

  return {
    ok: true,
    data: {
      currency: input.currency,
      decimals,
      mode: input.mode,
      grossSubtotalMinor,
      discountMinor,
      netSubtotalMinor,
      serviceMinor,
      taxMinor,
      tipBaseMinor,
      tipMinor,
      baseGrandTotalMinor,
      roundingTotalMinor,
      grandTotalMinor,
      effectiveTipPctOfNet,
      effectiveTipPctOfGross,
      people,
      reconciledDiffMinor,
    },
  };
}

export type PresetLabels = {
  fridayItems: [string, string, string, string, string, string, string];
  birthdayItems: [string, string, string, string, string];
};

export const DEFAULT_PRESET_LABELS: PresetLabels = {
  fridayItems: [
    'Wood-Fired Pizza',
    'Wagyu Burger',
    'Truffle Pasta',
    'Grilled Salmon',
    'Mushroom Risotto',
    'Matcha Tiramisu',
    'Bottle of Wine',
  ],
  birthdayItems: [
    'Chef Tasting Menu',
    'Wine Pairing',
    'Zero-Proof Flight',
    'Birthday Layer Cake',
    'Espresso Martinis',
  ],
};

export function createPresetInput(
  preset: PresetId,
  labels: PresetLabels = DEFAULT_PRESET_LABELS,
): BillInput {
  if (preset === 'coffeeBrunch') {
    return {
      mode: 'equal',
      currency: 'USD',
      subtotal: 84.5,
      equalDinersCount: 3,
      diners: [
        { id: 'd1', name: 'Alex' },
        { id: 'd2', name: 'Maya' },
        { id: 'd3', name: 'Sam' },
      ],
      items: [],
      taxPct: 8.25,
      servicePct: 0,
      discountType: 'amount',
      discountValue: 0,
      tipPct: 18,
      tipBasis: 'preTax',
      roundingMode: 'none',
    };
  }

  if (preset === 'birthdayTasting') {
    return {
      mode: 'itemized',
      currency: 'USD',
      subtotal: 400,
      equalDinersCount: 4,
      diners: [
        { id: 'd1', name: 'Jordan' },
        { id: 'd2', name: 'Priya' },
        { id: 'd3', name: 'Diego' },
        { id: 'd4', name: 'Hannah' },
      ],
      items: [
        { id: 'i1', name: labels.birthdayItems[0], price: 240, dinerIds: ['d1', 'd2', 'd3', 'd4'] },
        { id: 'i2', name: labels.birthdayItems[1], price: 68, dinerIds: ['d1', 'd2'] },
        { id: 'i3', name: labels.birthdayItems[2], price: 24, dinerIds: ['d3'] },
        { id: 'i4', name: labels.birthdayItems[3], price: 32, dinerIds: ['d1', 'd2', 'd3', 'd4'] },
        { id: 'i5', name: labels.birthdayItems[4], price: 36, dinerIds: ['d1', 'd4'] },
      ],
      taxPct: 8.875,
      servicePct: 18,
      discountType: 'amount',
      discountValue: 25,
      tipPct: 5,
      tipBasis: 'preTax',
      roundingMode: 'none',
    };
  }

  // Default: Friday Group Dinner (Itemized)
  return {
    mode: 'itemized',
    currency: 'USD',
    subtotal: 200,
    equalDinersCount: 4,
    diners: [
      { id: 'd1', name: 'Alex' },
      { id: 'd2', name: 'Maya' },
      { id: 'd3', name: 'Sam' },
      { id: 'd4', name: 'Linh' },
    ],
    items: [
      { id: 'i1', name: labels.fridayItems[0], price: 32, dinerIds: ['d1', 'd2', 'd3', 'd4'] },
      { id: 'i2', name: labels.fridayItems[1], price: 28, dinerIds: ['d1'] },
      { id: 'i3', name: labels.fridayItems[2], price: 24, dinerIds: ['d2'] },
      { id: 'i4', name: labels.fridayItems[3], price: 26, dinerIds: ['d3'] },
      { id: 'i5', name: labels.fridayItems[4], price: 22, dinerIds: ['d4'] },
      { id: 'i6', name: labels.fridayItems[5], price: 14, dinerIds: ['d2', 'd4'] },
      { id: 'i7', name: labels.fridayItems[6], price: 54, dinerIds: ['d1', 'd3', 'd4'] },
    ],
    taxPct: 8.5,
    servicePct: 0,
    discountType: 'amount',
    discountValue: 0,
    tipPct: 20,
    tipBasis: 'preTax',
    roundingMode: 'none',
  };
}

export function buildPaymentSummaryText(
  data: BillResultData,
  formatMoney: (minor: number) => string,
  labels: {
    owesTemplate: (name: string, amount: string) => string;
    totalLabel: string;
    tipLabel: string;
    taxLabel: string;
    serviceLabel: string;
    discountLabel: string;
    roundingLabel: string;
  },
): string {
  const parts = data.people.map((p) => labels.owesTemplate(p.name, formatMoney(p.totalMinor)));
  const metaParts: string[] = [`${labels.totalLabel}: ${formatMoney(data.grandTotalMinor)}`];
  if (data.discountMinor > 0) {
    metaParts.push(`${labels.discountLabel}: -${formatMoney(data.discountMinor)}`);
  }
  if (data.serviceMinor > 0) {
    metaParts.push(`${labels.serviceLabel}: ${formatMoney(data.serviceMinor)}`);
  }
  if (data.taxMinor > 0) {
    metaParts.push(`${labels.taxLabel}: ${formatMoney(data.taxMinor)}`);
  }
  if (data.tipMinor > 0) {
    metaParts.push(`${labels.tipLabel}: ${formatMoney(data.tipMinor)}`);
  }
  if (data.roundingTotalMinor > 0) {
    metaParts.push(`${labels.roundingLabel}: +${formatMoney(data.roundingTotalMinor)}`);
  }
  return `${parts.join(' · ')}\n${metaParts.join(' | ')}`;
}

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

export type CsvHeaders = {
  person: string;
  subtotal: string;
  discount: string;
  netSubtotal: string;
  service: string;
  tax: string;
  tip: string;
  rounding: string;
  total: string;
  items: string;
  grandTotalRow: string;
};

export function buildBillCsv(data: BillResultData, headers: CsvHeaders): string {
  const fmtPlain = (minor: number) => fromMinorUnits(minor, data.decimals).toFixed(data.decimals);
  const rows: string[] = [
    [
      headers.person,
      headers.subtotal,
      headers.discount,
      headers.netSubtotal,
      headers.service,
      headers.tax,
      headers.tip,
      headers.rounding,
      headers.total,
      headers.items,
    ]
      .map(escapeCsvCell)
      .join(','),
  ];

  for (const p of data.people) {
    const itemsText = p.itemShares
      .map((s) => `${s.itemName} (${fmtPlain(s.shareMinor)})`)
      .join('; ');
    rows.push(
      [
        p.name,
        fmtPlain(p.grossSubtotalMinor),
        fmtPlain(p.discountMinor),
        fmtPlain(p.netSubtotalMinor),
        fmtPlain(p.serviceMinor),
        fmtPlain(p.taxMinor),
        fmtPlain(p.tipMinor),
        fmtPlain(p.roundingMinor),
        fmtPlain(p.totalMinor),
        itemsText,
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }

  rows.push(
    [
      headers.grandTotalRow,
      fmtPlain(data.grossSubtotalMinor),
      fmtPlain(data.discountMinor),
      fmtPlain(data.netSubtotalMinor),
      fmtPlain(data.serviceMinor),
      fmtPlain(data.taxMinor),
      fmtPlain(data.tipMinor),
      fmtPlain(data.roundingTotalMinor),
      fmtPlain(data.grandTotalMinor),
      '',
    ]
      .map(escapeCsvCell)
      .join(','),
  );

  return rows.join('\n');
}
