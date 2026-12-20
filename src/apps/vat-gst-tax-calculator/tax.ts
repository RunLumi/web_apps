export type CalcMode = 'add' | 'extract' | 'invoice';
export type DiscountOrder = 'before-tax' | 'after-tax';
export type DiscountType = 'percent' | 'fixed';
export type TaxStackMode = 'additive' | 'compound';

export type TaxPresetId =
  | 'custom'
  | 'uk'
  | 'de'
  | 'fr'
  | 'es'
  | 'nl'
  | 'se'
  | 'vn10'
  | 'vn8'
  | 'jp'
  | 'au'
  | 'ca'
  | 'sg'
  | 'nz';

export type TaxPreset = {
  id: TaxPresetId;
  labelKey: string;
  ratePct: number;
  countryCode: string;
};

export type TaxErrorCode =
  | 'invalidNumber'
  | 'negativeAmount'
  | 'amountOutOfRange'
  | 'rateOutOfRange'
  | 'discountOutOfRange'
  | 'discountExceedsAmount'
  | 'invalidQuantity'
  | 'tooManyLines'
  | 'noLines'
  | 'overflow';

export type Result<T> = { ok: true; value: T } | { ok: false; error: TaxErrorCode };

export const MAX_AMOUNT = 1_000_000_000;
export const MAX_RATE_PERCENT = 100;
export const MAX_DISCOUNT_PERCENT = 100;
export const MAX_QTY = 1_000_000;
export const MIN_INVOICE_LINES = 1;
export const MAX_INVOICE_LINES = 15;

export const MODE_ORDER: readonly CalcMode[] = ['add', 'extract', 'invoice'];

export const TAX_PRESETS: readonly TaxPreset[] = [
  { id: 'uk', labelKey: 'presetUk', ratePct: 20, countryCode: 'GB' },
  { id: 'de', labelKey: 'presetDe', ratePct: 19, countryCode: 'DE' },
  { id: 'fr', labelKey: 'presetFr', ratePct: 20, countryCode: 'FR' },
  { id: 'es', labelKey: 'presetEs', ratePct: 21, countryCode: 'ES' },
  { id: 'nl', labelKey: 'presetNl', ratePct: 21, countryCode: 'NL' },
  { id: 'se', labelKey: 'presetSe', ratePct: 25, countryCode: 'SE' },
  { id: 'vn10', labelKey: 'presetVn10', ratePct: 10, countryCode: 'VN' },
  { id: 'vn8', labelKey: 'presetVn8', ratePct: 8, countryCode: 'VN' },
  { id: 'jp', labelKey: 'presetJp', ratePct: 10, countryCode: 'JP' },
  { id: 'au', labelKey: 'presetAu', ratePct: 10, countryCode: 'AU' },
  { id: 'ca', labelKey: 'presetCa', ratePct: 5, countryCode: 'CA' },
  { id: 'sg', labelKey: 'presetSg', ratePct: 9, countryCode: 'SG' },
  { id: 'nz', labelKey: 'presetNz', ratePct: 15, countryCode: 'NZ' },
  { id: 'custom', labelKey: 'presetCustom', ratePct: 20, countryCode: '' },
];

export type SingleTaxInput = {
  mode: 'add' | 'extract';
  amount: number;
  primaryRatePct: number;
  secondaryEnabled: boolean;
  secondaryRatePct: number;
  stackMode: TaxStackMode;
  discountType: DiscountType;
  discountValue: number;
  discountOrder: DiscountOrder;
};

export type SingleTaxResult = {
  mode: 'add' | 'extract';
  inputAmount: number;
  baseNet: number;
  taxableNet: number;
  discountAmount: number;
  discountType: DiscountType;
  discountValue: number;
  discountOrder: DiscountOrder;
  primaryRatePct: number;
  secondaryEnabled: boolean;
  secondaryRatePct: number;
  stackMode: TaxStackMode;
  combinedFactor: number;
  effectiveRatePct: number;
  primaryTax: number;
  secondaryTax: number;
  totalTax: number;
  grossBeforeDiscount: number;
  finalGross: number;
  netShareFraction: number;
  primaryTaxShareFraction: number;
  secondaryTaxShareFraction: number;
  naiveWrongNet: number;
  naiveWrongTax: number;
  trapGap: number;
  steps: string[];
};

export type InvoiceLineInput = {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
  taxRatePct: number;
};

export type InvoiceLineResult = {
  id: string;
  index: number;
  description: string;
  quantity: number;
  unitPrice: number;
  taxRatePct: number;
  netAmount: number;
  taxAmount: number;
  grossAmount: number;
};

export type TaxBucket = {
  taxRatePct: number;
  lineCount: number;
  netAmount: number;
  taxAmount: number;
  grossAmount: number;
};

export type InvoiceResult = {
  lines: InvoiceLineResult[];
  buckets: TaxBucket[];
  subtotalNet: number;
  totalTax: number;
  grandTotal: number;
  effectiveRatePct: number;
};

export type InvoiceCsvHeaders = {
  colLine: string;
  colDescription: string;
  colQuantity: string;
  colUnitPrice: string;
  colTaxRate: string;
  colNet: string;
  colTax: string;
  colGross: string;
  bucketHeading: string;
  colLinesCount: string;
  subtotalNetLabel: string;
  totalTaxLabel: string;
  grandTotalLabel: string;
};

export const DEFAULT_SINGLE_INPUT: SingleTaxInput = {
  mode: 'add',
  amount: 100,
  primaryRatePct: 20,
  secondaryEnabled: false,
  secondaryRatePct: 5,
  stackMode: 'additive',
  discountType: 'percent',
  discountValue: 0,
  discountOrder: 'before-tax',
};

export const DEFAULT_INVOICE_LINES: readonly InvoiceLineInput[] = [
  { id: 'line-1', description: '', quantity: 2, unitPrice: 100, taxRatePct: 20 },
  { id: 'line-2', description: '', quantity: 3, unitPrice: 20, taxRatePct: 5 },
  { id: 'line-3', description: '', quantity: 1, unitPrice: 50, taxRatePct: 0 },
];

export function roundMoney(value: number): number {
  if (!Number.isFinite(value)) return Number.NaN;
  const eps = value >= 0 ? 1e-12 : -1e-12;
  const rounded = Math.round((value + eps) * 100) / 100;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function roundRate(value: number): number {
  if (!Number.isFinite(value)) return Number.NaN;
  const eps = value >= 0 ? 1e-12 : -1e-12;
  const rounded = Math.round((value + eps) * 10000) / 10000;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function fmtPlain(value: number, decimals = 2): string {
  return value.toFixed(decimals);
}

function computeCombinedFactor(
  primaryRatePct: number,
  secondaryEnabled: boolean,
  secondaryRatePct: number,
  stackMode: TaxStackMode,
): number {
  const r1 = primaryRatePct / 100;
  const r2 = secondaryEnabled ? secondaryRatePct / 100 : 0;
  if (!secondaryEnabled || stackMode === 'additive') {
    return 1 + r1 + r2;
  }
  return (1 + r1) * (1 + r2);
}

function splitTaxes(
  taxableNet: number,
  primaryRatePct: number,
  secondaryEnabled: boolean,
  secondaryRatePct: number,
  stackMode: TaxStackMode,
): { primaryTax: number; secondaryTax: number; totalTax: number } {
  const r1 = primaryRatePct / 100;
  const r2 = secondaryEnabled ? secondaryRatePct / 100 : 0;
  const primaryTax = taxableNet * r1;
  const secondaryTax = secondaryEnabled
    ? stackMode === 'compound'
      ? (taxableNet + primaryTax) * r2
      : taxableNet * r2
    : 0;
  return {
    primaryTax,
    secondaryTax,
    totalTax: primaryTax + secondaryTax,
  };
}

export function calculateSingleTax(input: SingleTaxInput): Result<SingleTaxResult> {
  const {
    mode,
    amount,
    primaryRatePct,
    secondaryEnabled,
    secondaryRatePct,
    stackMode,
    discountType,
    discountValue,
    discountOrder,
  } = input;

  if (
    !Number.isFinite(amount) ||
    !Number.isFinite(primaryRatePct) ||
    !Number.isFinite(discountValue) ||
    (secondaryEnabled && !Number.isFinite(secondaryRatePct))
  ) {
    return { ok: false, error: 'invalidNumber' };
  }

  if (amount < 0) {
    return { ok: false, error: 'negativeAmount' };
  }

  if (amount > MAX_AMOUNT) {
    return { ok: false, error: 'amountOutOfRange' };
  }

  if (primaryRatePct < 0 || primaryRatePct > MAX_RATE_PERCENT) {
    return { ok: false, error: 'rateOutOfRange' };
  }

  if (secondaryEnabled && (secondaryRatePct < 0 || secondaryRatePct > MAX_RATE_PERCENT)) {
    return { ok: false, error: 'rateOutOfRange' };
  }

  if (discountValue < 0) {
    return { ok: false, error: 'discountOutOfRange' };
  }

  if (discountType === 'percent' && discountValue > MAX_DISCOUNT_PERCENT) {
    return { ok: false, error: 'discountOutOfRange' };
  }

  if (discountType === 'fixed' && discountValue > MAX_AMOUNT) {
    return { ok: false, error: 'discountOutOfRange' };
  }

  const effectiveSecondary = secondaryEnabled ? secondaryRatePct : 0;
  const combinedFactor = computeCombinedFactor(
    primaryRatePct,
    secondaryEnabled,
    effectiveSecondary,
    stackMode,
  );
  const effectiveRatePct = Math.round(((combinedFactor - 1) * 100 + 1e-12) * 1e6) / 1e6;

  let baseNet = 0;
  let taxableNet = 0;
  let discountAmount = 0;
  let primaryTax = 0;
  let secondaryTax = 0;
  let totalTax = 0;
  let grossBeforeDiscount = 0;
  let finalGross = 0;
  const steps: string[] = [];

  if (mode === 'add') {
    baseNet = amount;
    if (discountOrder === 'before-tax') {
      discountAmount =
        discountType === 'percent' ? baseNet * (discountValue / 100) : discountValue;
      if (discountAmount > baseNet + 1e-9) {
        return { ok: false, error: 'discountExceedsAmount' };
      }
      discountAmount = Math.min(discountAmount, baseNet);
      taxableNet = Math.max(0, baseNet - discountAmount);
      const taxes = splitTaxes(
        taxableNet,
        primaryRatePct,
        secondaryEnabled,
        effectiveSecondary,
        stackMode,
      );
      primaryTax = taxes.primaryTax;
      secondaryTax = taxes.secondaryTax;
      totalTax = taxes.totalTax;
      grossBeforeDiscount = baseNet * combinedFactor;
      finalGross = taxableNet + totalTax;

      if (discountAmount > 0) {
        steps.push(
          `Discount (before tax) = ${
            discountType === 'percent'
              ? `${fmtPlain(baseNet)} × ${fmtPlain(discountValue)}%`
              : fmtPlain(discountValue)
          } = ${fmtPlain(discountAmount)}`,
        );
        steps.push(
          `Taxable Net = ${fmtPlain(baseNet)} − ${fmtPlain(discountAmount)} = ${fmtPlain(taxableNet)}`,
        );
      } else {
        steps.push(`Net = ${fmtPlain(taxableNet)}`);
      }
    } else {
      taxableNet = baseNet;
      const taxes = splitTaxes(
        taxableNet,
        primaryRatePct,
        secondaryEnabled,
        effectiveSecondary,
        stackMode,
      );
      primaryTax = taxes.primaryTax;
      secondaryTax = taxes.secondaryTax;
      totalTax = taxes.totalTax;
      grossBeforeDiscount = taxableNet + totalTax;
      discountAmount =
        discountType === 'percent'
          ? grossBeforeDiscount * (discountValue / 100)
          : discountValue;
      if (discountAmount > grossBeforeDiscount + 1e-9) {
        return { ok: false, error: 'discountExceedsAmount' };
      }
      discountAmount = Math.min(discountAmount, grossBeforeDiscount);
      finalGross = Math.max(0, grossBeforeDiscount - discountAmount);
      steps.push(`Taxable Net = ${fmtPlain(taxableNet)}`);
    }

    steps.push(
      `Tax 1 (${fmtPlain(primaryRatePct)}%) = ${fmtPlain(taxableNet)} × ${fmtPlain(primaryRatePct / 100, 4)} = ${fmtPlain(primaryTax)}`,
    );
    if (secondaryEnabled) {
      if (stackMode === 'compound') {
        const afterFirst = taxableNet + primaryTax;
        steps.push(
          `Tax 2 compound (${fmtPlain(effectiveSecondary)}%) = (${fmtPlain(taxableNet)} + ${fmtPlain(primaryTax)}) × ${fmtPlain(effectiveSecondary / 100, 4)} = ${fmtPlain(afterFirst)} × ${fmtPlain(effectiveSecondary / 100, 4)} = ${fmtPlain(secondaryTax)}`,
        );
      } else {
        steps.push(
          `Tax 2 additive (${fmtPlain(effectiveSecondary)}%) = ${fmtPlain(taxableNet)} × ${fmtPlain(effectiveSecondary / 100, 4)} = ${fmtPlain(secondaryTax)}`,
        );
      }
      steps.push(
        `Total Tax (eff. ${fmtPlain(effectiveRatePct, 4)}%) = ${fmtPlain(primaryTax)} + ${fmtPlain(secondaryTax)} = ${fmtPlain(totalTax)}`,
      );
    }

    if (discountOrder === 'after-tax' && discountAmount > 0) {
      steps.push(
        `Gross before discount = ${fmtPlain(taxableNet)} + ${fmtPlain(totalTax)} = ${fmtPlain(grossBeforeDiscount)}`,
      );
      steps.push(
        `Discount (after tax) = ${
          discountType === 'percent'
            ? `${fmtPlain(grossBeforeDiscount)} × ${fmtPlain(discountValue)}%`
            : fmtPlain(discountValue)
        } = ${fmtPlain(discountAmount)}`,
      );
      steps.push(
        `Final Gross = ${fmtPlain(grossBeforeDiscount)} − ${fmtPlain(discountAmount)} = ${fmtPlain(finalGross)}`,
      );
    } else {
      steps.push(
        `Gross = ${fmtPlain(taxableNet)} + ${fmtPlain(totalTax)} = ${fmtPlain(finalGross)}`,
      );
    }
  } else {
    grossBeforeDiscount = amount;
    baseNet = amount / combinedFactor;

    if (discountOrder === 'before-tax') {
      discountAmount =
        discountType === 'percent' ? amount * (discountValue / 100) : discountValue;
      if (discountAmount > amount + 1e-9) {
        return { ok: false, error: 'discountExceedsAmount' };
      }
      discountAmount = Math.min(discountAmount, amount);
      finalGross = Math.max(0, amount - discountAmount);
      taxableNet = finalGross / combinedFactor;
      const taxes = splitTaxes(
        taxableNet,
        primaryRatePct,
        secondaryEnabled,
        effectiveSecondary,
        stackMode,
      );
      primaryTax = taxes.primaryTax;
      secondaryTax = taxes.secondaryTax;
      totalTax = taxes.totalTax;

      if (discountAmount > 0) {
        steps.push(
          `Discounted Gross = ${fmtPlain(amount)} − ${fmtPlain(discountAmount)} = ${fmtPlain(finalGross)}`,
        );
      }
      steps.push(
        `Net = ${fmtPlain(finalGross)} ÷ ${fmtPlain(combinedFactor, 4)} = ${fmtPlain(taxableNet)}`,
      );
    } else {
      discountAmount =
        discountType === 'percent' ? amount * (discountValue / 100) : discountValue;
      if (discountAmount > amount + 1e-9) {
        return { ok: false, error: 'discountExceedsAmount' };
      }
      discountAmount = Math.min(discountAmount, amount);
      taxableNet = baseNet;
      const taxes = splitTaxes(
        taxableNet,
        primaryRatePct,
        secondaryEnabled,
        effectiveSecondary,
        stackMode,
      );
      primaryTax = taxes.primaryTax;
      secondaryTax = taxes.secondaryTax;
      totalTax = taxes.totalTax;
      finalGross = Math.max(0, amount - discountAmount);

      steps.push(
        `Net = ${fmtPlain(amount)} ÷ ${fmtPlain(combinedFactor, 4)} = ${fmtPlain(taxableNet)}`,
      );
    }

    steps.push(
      `Tax 1 (${fmtPlain(primaryRatePct)}%) = ${fmtPlain(taxableNet)} × ${fmtPlain(primaryRatePct / 100, 4)} = ${fmtPlain(primaryTax)}`,
    );
    if (secondaryEnabled) {
      if (stackMode === 'compound') {
        steps.push(
          `Tax 2 compound (${fmtPlain(effectiveSecondary)}%) = (${fmtPlain(taxableNet)} + ${fmtPlain(primaryTax)}) × ${fmtPlain(effectiveSecondary / 100, 4)} = ${fmtPlain(secondaryTax)}`,
        );
      } else {
        steps.push(
          `Tax 2 additive (${fmtPlain(effectiveSecondary)}%) = ${fmtPlain(taxableNet)} × ${fmtPlain(effectiveSecondary / 100, 4)} = ${fmtPlain(secondaryTax)}`,
        );
      }
      steps.push(
        `Total Tax (eff. ${fmtPlain(effectiveRatePct, 4)}%) = ${fmtPlain(primaryTax)} + ${fmtPlain(secondaryTax)} = ${fmtPlain(totalTax)}`,
      );
    } else {
      steps.push(
        `Embedded Tax = ${fmtPlain(grossBeforeDiscount - (discountOrder === 'before-tax' ? discountAmount : 0))} − ${fmtPlain(taxableNet)} = ${fmtPlain(totalTax)}`,
      );
    }
    if (discountOrder === 'after-tax' && discountAmount > 0) {
      steps.push(
        `Final Payable (after tax voucher) = ${fmtPlain(amount)} − ${fmtPlain(discountAmount)} = ${fmtPlain(finalGross)}`,
      );
    }
  }

  if (
    !Number.isFinite(taxableNet) ||
    !Number.isFinite(totalTax) ||
    !Number.isFinite(finalGross) ||
    !Number.isFinite(combinedFactor)
  ) {
    return { ok: false, error: 'overflow' };
  }

  const trapBasisGross =
    mode === 'extract' && discountOrder === 'before-tax' ? finalGross : grossBeforeDiscount;
  const trapTrueNet = trapBasisGross / combinedFactor;
  const naiveWrongNet = Math.max(0, trapBasisGross * (1 - effectiveRatePct / 100));
  const naiveWrongTax = Math.max(0, trapBasisGross - naiveWrongNet);
  const trapGap = Math.abs(trapTrueNet - naiveWrongNet);

  const shareTotal = taxableNet + primaryTax + secondaryTax;
  const netShareFraction = shareTotal > 0 ? taxableNet / shareTotal : 1;
  const primaryTaxShareFraction = shareTotal > 0 ? primaryTax / shareTotal : 0;
  const secondaryTaxShareFraction = shareTotal > 0 ? secondaryTax / shareTotal : 0;

  return {
    ok: true,
    value: {
      mode,
      inputAmount: amount,
      baseNet,
      taxableNet,
      discountAmount,
      discountType,
      discountValue,
      discountOrder,
      primaryRatePct,
      secondaryEnabled,
      secondaryRatePct: effectiveSecondary,
      stackMode,
      combinedFactor,
      effectiveRatePct,
      primaryTax,
      secondaryTax,
      totalTax,
      grossBeforeDiscount,
      finalGross,
      netShareFraction,
      primaryTaxShareFraction,
      secondaryTaxShareFraction,
      naiveWrongNet,
      naiveWrongTax,
      trapGap,
      steps,
    },
  };
}

export function calculateInvoice(linesInput: readonly InvoiceLineInput[]): Result<InvoiceResult> {
  if (linesInput.length < MIN_INVOICE_LINES) {
    return { ok: false, error: 'noLines' };
  }
  if (linesInput.length > MAX_INVOICE_LINES) {
    return { ok: false, error: 'tooManyLines' };
  }

  const lines: InvoiceLineResult[] = [];
  const bucketMap = new Map<number, TaxBucket>();
  let subtotalNet = 0;
  let totalTax = 0;
  let grandTotal = 0;

  for (let i = 0; i < linesInput.length; i++) {
    const item = linesInput[i];
    if (
      !Number.isFinite(item.quantity) ||
      !Number.isFinite(item.unitPrice) ||
      !Number.isFinite(item.taxRatePct)
    ) {
      return { ok: false, error: 'invalidNumber' };
    }
    if (item.quantity <= 0 || item.quantity > MAX_QTY) {
      return { ok: false, error: 'invalidQuantity' };
    }
    if (item.unitPrice < 0) {
      return { ok: false, error: 'negativeAmount' };
    }
    if (item.unitPrice > MAX_AMOUNT) {
      return { ok: false, error: 'amountOutOfRange' };
    }
    if (item.taxRatePct < 0 || item.taxRatePct > MAX_RATE_PERCENT) {
      return { ok: false, error: 'rateOutOfRange' };
    }

    const rawNet = item.quantity * item.unitPrice;
    if (!Number.isFinite(rawNet) || rawNet > MAX_AMOUNT * 100) {
      return { ok: false, error: 'overflow' };
    }

    const netAmount = roundMoney(rawNet);
    const rateKey = roundRate(item.taxRatePct);
    const taxAmount = roundMoney(netAmount * (rateKey / 100));
    const grossAmount = roundMoney(netAmount + taxAmount);

    lines.push({
      id: item.id,
      index: i + 1,
      description: item.description,
      quantity: item.quantity,
      unitPrice: roundMoney(item.unitPrice),
      taxRatePct: rateKey,
      netAmount,
      taxAmount,
      grossAmount,
    });

    subtotalNet = roundMoney(subtotalNet + netAmount);
    totalTax = roundMoney(totalTax + taxAmount);
    grandTotal = roundMoney(grandTotal + grossAmount);

    const existing = bucketMap.get(rateKey);
    if (existing) {
      existing.lineCount += 1;
      existing.netAmount = roundMoney(existing.netAmount + netAmount);
      existing.taxAmount = roundMoney(existing.taxAmount + taxAmount);
      existing.grossAmount = roundMoney(existing.grossAmount + grossAmount);
    } else {
      bucketMap.set(rateKey, {
        taxRatePct: rateKey,
        lineCount: 1,
        netAmount,
        taxAmount,
        grossAmount,
      });
    }
  }

  const buckets: TaxBucket[] = Array.from(bucketMap.values()).sort(
    (a, b) => b.taxRatePct - a.taxRatePct,
  );
  const effectiveRatePct = subtotalNet > 0 ? (totalTax / subtotalNet) * 100 : 0;

  return {
    ok: true,
    value: {
      lines,
      buckets,
      subtotalNet,
      totalTax,
      grandTotal,
      effectiveRatePct,
    },
  };
}

export function escapeCsvCell(value: string | number): string {
  const raw = String(value);
  const safe = typeof value === 'string' && /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replaceAll('"', '""')}"`;
  }
  return safe;
}

export function buildInvoiceCsv(invoice: InvoiceResult, headers: InvoiceCsvHeaders): string {
  const rows: string[] = [];
  rows.push(
    [
      headers.colLine,
      headers.colDescription,
      headers.colQuantity,
      headers.colUnitPrice,
      headers.colTaxRate,
      headers.colNet,
      headers.colTax,
      headers.colGross,
    ]
      .map((cell) => escapeCsvCell(cell))
      .join(','),
  );

  for (const line of invoice.lines) {
    rows.push(
      [
        line.index,
        line.description,
        line.quantity,
        line.unitPrice.toFixed(2),
        `${line.taxRatePct}%`,
        line.netAmount.toFixed(2),
        line.taxAmount.toFixed(2),
        line.grossAmount.toFixed(2),
      ]
        .map((cell) => escapeCsvCell(cell))
        .join(','),
    );
  }

  rows.push('');
  rows.push(
    [
      headers.bucketHeading,
      headers.colTaxRate,
      headers.colLinesCount,
      headers.colNet,
      headers.colTax,
      headers.colGross,
    ]
      .map((cell) => escapeCsvCell(cell))
      .join(','),
  );

  for (const bucket of invoice.buckets) {
    rows.push(
      [
        '',
        `${bucket.taxRatePct}%`,
        bucket.lineCount,
        bucket.netAmount.toFixed(2),
        bucket.taxAmount.toFixed(2),
        bucket.grossAmount.toFixed(2),
      ]
        .map((cell) => escapeCsvCell(cell))
        .join(','),
    );
  }

  rows.push('');
  rows.push(
    [headers.subtotalNetLabel, invoice.subtotalNet.toFixed(2)]
      .map((cell) => escapeCsvCell(cell))
      .join(','),
  );
  rows.push(
    [headers.totalTaxLabel, invoice.totalTax.toFixed(2)]
      .map((cell) => escapeCsvCell(cell))
      .join(','),
  );
  rows.push(
    [headers.grandTotalLabel, invoice.grandTotal.toFixed(2)]
      .map((cell) => escapeCsvCell(cell))
      .join(','),
  );

  return rows.join('\n');
}

export function buildSingleSummary(
  result: SingleTaxResult,
  labels: {
    modeLabel: string;
    netLabel: string;
    discountLabel: string;
    tax1Label: string;
    tax2Label: string;
    totalTaxLabel: string;
    effectiveRateLabel: string;
    grossLabel: string;
  },
): string {
  const lines: string[] = [
    `${labels.modeLabel}`,
    `${labels.netLabel}: ${result.taxableNet.toFixed(2)}`,
  ];
  if (result.discountAmount > 0) {
    lines.push(`${labels.discountLabel}: -${result.discountAmount.toFixed(2)}`);
  }
  lines.push(`${labels.tax1Label} (${result.primaryRatePct}%): ${result.primaryTax.toFixed(2)}`);
  if (result.secondaryEnabled) {
    lines.push(`${labels.tax2Label} (${result.secondaryRatePct}%): ${result.secondaryTax.toFixed(2)}`);
  }
  lines.push(`${labels.totalTaxLabel}: ${result.totalTax.toFixed(2)}`);
  lines.push(`${labels.effectiveRateLabel}: ${result.effectiveRatePct.toFixed(2)}%`);
  lines.push(`${labels.grossLabel}: ${result.finalGross.toFixed(2)}`);
  return lines.join('\n');
}
