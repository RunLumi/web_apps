export const INVOICE_THEMES = ['minimal', 'modern', 'classic'] as const;
export type InvoiceTheme = (typeof INVOICE_THEMES)[number];

export const PAPER_SIZES = ['letter', 'a4'] as const;
export type PaperSizeId = (typeof PAPER_SIZES)[number];

export const PAPER_DIMENSIONS_PT: Readonly<Record<PaperSizeId, { width: number; height: number }>> = {
  letter: { width: 612, height: 792 },
  a4: { width: 595.28, height: 841.89 },
};

export const PAYMENT_TERMS = ['dueOnReceipt', 'net7', 'net15', 'net30', 'net60', 'custom'] as const;
export type PaymentTerms = (typeof PAYMENT_TERMS)[number];

export const PAYMENT_TERM_DAYS: Readonly<Partial<Record<PaymentTerms, number>>> = {
  dueOnReceipt: 0,
  net7: 7,
  net15: 15,
  net30: 30,
  net60: 60,
};

export const CURRENCY_PRESETS = ['USD', 'EUR', 'GBP', 'VND', 'JPY', 'custom'] as const;
export type CurrencyPreset = (typeof CURRENCY_PRESETS)[number];

export const ITEM_UNITS = ['hr', 'ea', 'day', 'fixed'] as const;
export type ItemUnit = (typeof ITEM_UNITS)[number];

export const DISCOUNT_TYPES = ['percent', 'fixed'] as const;
export type DiscountType = (typeof DISCOUNT_TYPES)[number];

export type InvoiceStatus = 'paid' | 'partial' | 'unpaid';

export interface AccentPreset {
  id: 'slate' | 'navy' | 'emerald' | 'burgundy' | 'teal';
  hex: string;
}

export const ACCENT_PRESETS: readonly AccentPreset[] = [
  { id: 'slate', hex: '#334155' },
  { id: 'navy', hex: '#1e3a8a' },
  { id: 'emerald', hex: '#065f46' },
  { id: 'burgundy', hex: '#881337' },
  { id: 'teal', hex: '#115e59' },
];

export const DEFAULT_ACCENT_COLOR: string = ACCENT_PRESETS[1].hex;
export const DEFAULT_TAX_LABEL: string = 'Tax';
export const DRAFT_SCHEMA_APP: string = 'lumi-invoice-pdf-generator';
export const DRAFT_SCHEMA_VERSION = 1;

export const MIN_ITEMS = 1;
export const MAX_ITEMS = 60;
export const MAX_QTY = 1_000_000;
export const MAX_RATE = 1_000_000_000;
export const MAX_TAX_PERCENT = 100;
export const MAX_DISCOUNT_PERCENT = 100;
export const MAX_DISCOUNT_FIXED = 1_000_000_000;
export const MAX_SHIPPING = 1_000_000_000;
export const MAX_AMOUNT_PAID = 1_000_000_000_000;
export const MAX_FIELD_LENGTH = 200;
export const MAX_TAX_LABEL_LENGTH = 30;
export const MAX_LONG_TEXT_LENGTH = 1000;
export const MAX_CUSTOM_CURRENCY_LENGTH = 6;
export const MAX_DRAFT_BYTES = 200_000;

export interface PartyInfo {
  name: string;
  address: string;
  email: string;
  phone: string;
  taxId: string;
}

export interface InvoiceItemInput {
  id: string;
  description: string;
  qty: number;
  unit: ItemUnit;
  rate: number;
  taxable: boolean;
}

export interface InvoiceInput {
  theme: InvoiceTheme;
  paperSize: PaperSizeId;
  accentColor: string;
  invoiceNumber: string;
  poNumber: string;
  issueDate: string;
  dueDate: string;
  paymentTerms: PaymentTerms;
  currencyPreset: CurrencyPreset;
  customCurrency: string;
  sender: PartyInfo;
  client: PartyInfo;
  items: InvoiceItemInput[];
  discountType: DiscountType;
  discountValue: number;
  taxLabel: string;
  taxPercent: number;
  shipping: number;
  amountPaid: number;
  paymentInstructions: string;
  notes: string;
}

export interface ComputedInvoiceItem {
  id: string;
  description: string;
  qty: number;
  unit: ItemUnit;
  rate: number;
  taxable: boolean;
  lineTotal: number;
}

export interface InvoiceTotals {
  currencySymbol: string;
  currencyDecimals: number;
  currencySuffix: boolean;
  items: ComputedInvoiceItem[];
  subtotal: number;
  taxableLineSubtotal: number;
  discountAmount: number;
  taxableBase: number;
  taxLabel: string;
  taxAmount: number;
  shipping: number;
  grandTotal: number;
  amountPaid: number;
  balanceDue: number;
  overpaidAmount: number;
  status: InvoiceStatus;
  hasMixedTaxability: boolean;
  paperDimensionsPt: { width: number; height: number };
  accentHex: string;
  hasNonWinAnsiText: boolean;
}

export type InvoiceErrorCode =
  | 'invalidTheme'
  | 'invalidPaperSize'
  | 'invalidPaymentTerms'
  | 'invalidCurrency'
  | 'invalidColor'
  | 'invalidDate'
  | 'invalidItemsCount'
  | 'invalidUnit'
  | 'invalidQty'
  | 'invalidRate'
  | 'invalidDiscountPercent'
  | 'invalidDiscountFixed'
  | 'invalidTax'
  | 'invalidShipping'
  | 'invalidAmountPaid'
  | 'fieldTooLong'
  | 'taxLabelTooLong'
  | 'longTextTooLong';

export interface InvoiceError {
  code: InvoiceErrorCode;
  row?: number;
  min?: number;
  max?: number;
}

export type InvoiceResult =
  | { ok: true; value: InvoiceTotals }
  | { ok: false; error: InvoiceError };

export type InvoiceDraftErrorCode =
  | 'draftTooLarge'
  | 'invalidJson'
  | 'invalidSchema'
  | 'unsupportedVersion'
  | 'invalidInvoiceData';

export type InvoiceDraftResult =
  | { ok: true; value: InvoiceInput }
  | { ok: false; error: InvoiceDraftErrorCode };

export interface TextSummaryLabels {
  heading: string;
  invoiceNo: string;
  poNo: string;
  issueDate: string;
  dueDate: string;
  paymentTerms: string;
  paymentTermsName: string;
  from: string;
  billTo: string;
  taxId: string;
  items: string;
  unitLabels: Record<ItemUnit, string>;
  subtotal: string;
  discount: string;
  shipping: string;
  grandTotal: string;
  amountPaid: string;
  balanceDue: string;
  overpaid: string;
  statusLabel: string;
  statusText: string;
  paymentInstructions: string;
  notes: string;
  taxExemptMarker: string;
}

interface CurrencyMeta {
  symbol: string;
  decimals: number;
  suffix: boolean;
}

const CURRENCY_META: Readonly<Record<Exclude<CurrencyPreset, 'custom'>, CurrencyMeta>> = {
  USD: { symbol: '$', decimals: 2, suffix: false },
  EUR: { symbol: '€', decimals: 2, suffix: false },
  GBP: { symbol: '£', decimals: 2, suffix: false },
  VND: { symbol: '₫', decimals: 0, suffix: true },
  JPY: { symbol: '¥', decimals: 0, suffix: false },
};

const HEX_COLOR_PATTERN = /^#?([0-9a-f]{6})$/i;
const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export function normalizeHexColor(
  input: string,
  fallback: string = DEFAULT_ACCENT_COLOR,
): string | null {
  const trimmed = input.trim();
  if (!trimmed) return fallback;
  const match = HEX_COLOR_PATTERN.exec(trimmed);
  if (!match) return null;
  return `#${match[1].toLowerCase()}`;
}

export function parseHexColor(hex: string): { r: number; g: number; b: number } | null {
  const match = HEX_COLOR_PATTERN.exec(hex.trim());
  if (!match) return null;
  const normalized = match[1].toLowerCase();
  const r = parseInt(normalized.slice(0, 2), 16) / 255;
  const g = parseInt(normalized.slice(2, 4), 16) / 255;
  const b = parseInt(normalized.slice(4, 6), 16) / 255;
  return { r, g, b };
}

function roundTo(value: number, decimals: number = 2): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function isValidIsoDate(iso: string): boolean {
  const match = ISO_DATE_PATTERN.exec(iso.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const d = new Date(Date.UTC(year, month - 1, day));
  return (
    d.getUTCFullYear() === year &&
    d.getUTCMonth() === month - 1 &&
    d.getUTCDate() === day
  );
}

export function computeDueDate(issueDate: string, terms: PaymentTerms): string | null {
  if (terms === 'custom') return null;
  const days = PAYMENT_TERM_DAYS[terms];
  if (days === undefined) return null;
  if (!isValidIsoDate(issueDate)) return null;
  const match = ISO_DATE_PATTERN.exec(issueDate.trim());
  if (!match) return null;
  const d = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  d.setUTCDate(d.getUTCDate() + days);
  const y = String(d.getUTCFullYear()).padStart(4, '0');
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function resolveCurrency(
  preset: CurrencyPreset,
  customCurrency: string,
): CurrencyMeta | null {
  if (preset === 'custom') {
    const trimmed = customCurrency.trim();
    if (!trimmed || trimmed.length > MAX_CUSTOM_CURRENCY_LENGTH) return null;
    const isCode = /^[A-Za-z]{2,6}$/.test(trimmed);
    return {
      symbol: isCode ? `${trimmed} ` : trimmed,
      decimals: 2,
      suffix: false,
    };
  }
  const meta = CURRENCY_META[preset];
  return meta ?? null;
}

export function formatMoney(
  amount: number,
  currencySymbol: string,
  decimals: number = 2,
  suffix: boolean = false,
): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const abs = Math.abs(safe);
  const fixed = abs.toFixed(decimals);
  const parts = fixed.split('.');
  const intFormatted = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const numStr = decimals > 0 ? `${intFormatted}.${parts[1]}` : intFormatted;
  const sign = safe < 0 && roundTo(abs, decimals) > 0 ? '-' : '';
  if (suffix) {
    return `${sign}${numStr} ${currencySymbol}`;
  }
  return `${sign}${currencySymbol}${numStr}`;
}

// Windows-1252 characters mapped outside Latin-1 (0x80..0x9F)
const WIN_ANSI_EXTRA_CODES = new Set<number>([
  0x20ac, // €
  0x201a, // ‚
  0x0192, // ƒ
  0x201e, // „
  0x2026, // …
  0x2020, // †
  0x2021, // ‡
  0x02c6, // ˆ
  0x2030, // ‰
  0x0160, // Š
  0x2039, // ‹
  0x0152, // Œ
  0x017d, // Ž
  0x2018, // ‘
  0x2019, // ’
  0x201c, // “
  0x201d, // ”
  0x2022, // •
  0x2013, // –
  0x2014, // —
  0x02dc, // ˜
  0x2122, // ™
  0x0161, // š
  0x203a, // ›
  0x0153, // œ
  0x017e, // ž
  0x0178, // Ÿ
]);

export function isWinAnsiChar(ch: string): boolean {
  const code = ch.codePointAt(0);
  if (code === undefined) return true;
  if (code === 0x09 || code === 0x0a || code === 0x0d) return true;
  if (code >= 0x20 && code <= 0x7e) return true;
  if (code >= 0xa0 && code <= 0xff) return true;
  return WIN_ANSI_EXTRA_CODES.has(code);
}

const SYMBOL_REPLACEMENTS: Readonly<Record<string, string>> = {
  '₫': 'VND',
  'đ': 'd',
  'Đ': 'D',
  'ł': 'l',
  'Ł': 'L',
  '→': '->',
  '←': '<-',
  '≤': '<=',
  '≥': '>=',
  '≠': '!=',
  '−': '-',
  '‐': '-',
  '‑': '-',
  '\u00a0': ' ',
};

export function hasNonWinAnsi(text: string): boolean {
  for (const ch of text) {
    if (!isWinAnsiChar(ch)) return true;
  }
  return false;
}

export function sanitizeForWinAnsi(text: string): string {
  let out = '';
  for (const ch of text) {
    if (isWinAnsiChar(ch)) {
      out += ch;
      continue;
    }
    const mapped = SYMBOL_REPLACEMENTS[ch];
    if (mapped !== undefined) {
      out += mapped;
      continue;
    }
    const stripped = ch.normalize('NFD').replace(/\p{M}/gu, '');
    let asciiPart = '';
    for (const part of stripped) {
      if (isWinAnsiChar(part)) {
        asciiPart += part;
      }
    }
    out += asciiPart || '?';
  }
  return out;
}

function isTooLong(value: string, max: number): boolean {
  return value.length > max;
}

export function computeInvoice(input: InvoiceInput): InvoiceResult {
  if (!INVOICE_THEMES.includes(input.theme)) {
    return { ok: false, error: { code: 'invalidTheme' } };
  }
  if (!PAPER_SIZES.includes(input.paperSize)) {
    return { ok: false, error: { code: 'invalidPaperSize' } };
  }
  if (!PAYMENT_TERMS.includes(input.paymentTerms)) {
    return { ok: false, error: { code: 'invalidPaymentTerms' } };
  }
  const currency = resolveCurrency(input.currencyPreset, input.customCurrency);
  if (!currency) {
    return { ok: false, error: { code: 'invalidCurrency', max: MAX_CUSTOM_CURRENCY_LENGTH } };
  }
  const trimmedColor = input.accentColor.trim();
  const accentHex = trimmedColor ? normalizeHexColor(trimmedColor) : null;
  if (!accentHex) {
    return { ok: false, error: { code: 'invalidColor' } };
  }
  if (input.issueDate.trim() && !isValidIsoDate(input.issueDate)) {
    return { ok: false, error: { code: 'invalidDate' } };
  }
  if (input.dueDate.trim() && !isValidIsoDate(input.dueDate)) {
    return { ok: false, error: { code: 'invalidDate' } };
  }

  const shortFields: string[] = [
    input.invoiceNumber,
    input.poNumber,
    input.issueDate,
    input.dueDate,
    input.sender.name,
    input.sender.address,
    input.sender.email,
    input.sender.phone,
    input.sender.taxId,
    input.client.name,
    input.client.address,
    input.client.email,
    input.client.phone,
    input.client.taxId,
  ];
  if (shortFields.some((f: string) => isTooLong(f, MAX_FIELD_LENGTH))) {
    return { ok: false, error: { code: 'fieldTooLong', max: MAX_FIELD_LENGTH } };
  }
  if (isTooLong(input.taxLabel, MAX_TAX_LABEL_LENGTH)) {
    return { ok: false, error: { code: 'taxLabelTooLong', max: MAX_TAX_LABEL_LENGTH } };
  }
  if (
    isTooLong(input.paymentInstructions, MAX_LONG_TEXT_LENGTH) ||
    isTooLong(input.notes, MAX_LONG_TEXT_LENGTH)
  ) {
    return { ok: false, error: { code: 'longTextTooLong', max: MAX_LONG_TEXT_LENGTH } };
  }

  if (input.items.length < MIN_ITEMS || input.items.length > MAX_ITEMS) {
    return {
      ok: false,
      error: { code: 'invalidItemsCount', min: MIN_ITEMS, max: MAX_ITEMS },
    };
  }

  const computedItems: ComputedInvoiceItem[] = [];
  let rawSubtotal = 0;
  let rawTaxableSubtotal = 0;
  let taxableCount = 0;

  for (let i = 0; i < input.items.length; i += 1) {
    const item = input.items[i];
    if (isTooLong(item.description, MAX_FIELD_LENGTH)) {
      return { ok: false, error: { code: 'fieldTooLong', row: i + 1, max: MAX_FIELD_LENGTH } };
    }
    if (!ITEM_UNITS.includes(item.unit)) {
      return { ok: false, error: { code: 'invalidUnit', row: i + 1 } };
    }
    if (!Number.isFinite(item.qty) || item.qty < 0 || item.qty > MAX_QTY) {
      return { ok: false, error: { code: 'invalidQty', row: i + 1, min: 0, max: MAX_QTY } };
    }
    if (!Number.isFinite(item.rate) || item.rate < 0 || item.rate > MAX_RATE) {
      return { ok: false, error: { code: 'invalidRate', row: i + 1, min: 0, max: MAX_RATE } };
    }
    const lineTotal = roundTo(item.qty * item.rate, currency.decimals);
    computedItems.push({
      id: item.id,
      description: item.description,
      qty: item.qty,
      unit: item.unit,
      rate: item.rate,
      taxable: item.taxable,
      lineTotal,
    });
    rawSubtotal += lineTotal;
    if (item.taxable) {
      rawTaxableSubtotal += lineTotal;
      taxableCount += 1;
    }
  }

  const subtotal = roundTo(rawSubtotal, currency.decimals);
  const taxableLineSubtotal = roundTo(rawTaxableSubtotal, currency.decimals);
  const hasMixedTaxability = taxableCount > 0 && taxableCount < input.items.length;

  let discountAmount = 0;
  if (input.discountType === 'percent') {
    if (
      !Number.isFinite(input.discountValue) ||
      input.discountValue < 0 ||
      input.discountValue > MAX_DISCOUNT_PERCENT
    ) {
      return {
        ok: false,
        error: { code: 'invalidDiscountPercent', min: 0, max: MAX_DISCOUNT_PERCENT },
      };
    }
    discountAmount = roundTo(subtotal * (input.discountValue / 100), currency.decimals);
  } else {
    if (
      !Number.isFinite(input.discountValue) ||
      input.discountValue < 0 ||
      input.discountValue > MAX_DISCOUNT_FIXED
    ) {
      return {
        ok: false,
        error: { code: 'invalidDiscountFixed', min: 0, max: MAX_DISCOUNT_FIXED },
      };
    }
    discountAmount = roundTo(Math.min(input.discountValue, subtotal), currency.decimals);
  }

  if (
    !Number.isFinite(input.taxPercent) ||
    input.taxPercent < 0 ||
    input.taxPercent > MAX_TAX_PERCENT
  ) {
    return { ok: false, error: { code: 'invalidTax', min: 0, max: MAX_TAX_PERCENT } };
  }

  if (
    !Number.isFinite(input.shipping) ||
    input.shipping < 0 ||
    input.shipping > MAX_SHIPPING
  ) {
    return { ok: false, error: { code: 'invalidShipping', min: 0, max: MAX_SHIPPING } };
  }

  if (
    !Number.isFinite(input.amountPaid) ||
    input.amountPaid < 0 ||
    input.amountPaid > MAX_AMOUNT_PAID
  ) {
    return { ok: false, error: { code: 'invalidAmountPaid', min: 0, max: MAX_AMOUNT_PAID } };
  }

  let taxableBase = 0;
  if (subtotal > 0 && taxableLineSubtotal > 0) {
    const discountShare = discountAmount * (taxableLineSubtotal / subtotal);
    taxableBase = roundTo(Math.max(0, taxableLineSubtotal - discountShare), currency.decimals);
  }
  const taxAmount = roundTo(taxableBase * (input.taxPercent / 100), currency.decimals);
  const shipping = roundTo(input.shipping, currency.decimals);
  const netAfterDiscount = roundTo(Math.max(0, subtotal - discountAmount), currency.decimals);
  const grandTotal = roundTo(netAfterDiscount + taxAmount + shipping, currency.decimals);
  const amountPaid = roundTo(input.amountPaid, currency.decimals);
  const balanceDue = roundTo(Math.max(0, grandTotal - amountPaid), currency.decimals);
  const overpaidAmount = roundTo(Math.max(0, amountPaid - grandTotal), currency.decimals);

  let status: InvoiceStatus = 'unpaid';
  if (balanceDue === 0) {
    status = 'paid';
  } else if (amountPaid > 0) {
    status = 'partial';
  }

  const taxLabel = input.taxLabel.trim() || DEFAULT_TAX_LABEL;

  const textBlob = [
    input.invoiceNumber,
    input.poNumber,
    input.issueDate,
    input.dueDate,
    currency.symbol,
    input.sender.name,
    input.sender.address,
    input.sender.email,
    input.sender.phone,
    input.sender.taxId,
    input.client.name,
    input.client.address,
    input.client.email,
    input.client.phone,
    input.client.taxId,
    taxLabel,
    input.paymentInstructions,
    input.notes,
    ...input.items.map((it: InvoiceItemInput) => it.description),
  ].join(' ');

  return {
    ok: true,
    value: {
      currencySymbol: currency.symbol,
      currencyDecimals: currency.decimals,
      currencySuffix: currency.suffix,
      items: computedItems,
      subtotal,
      taxableLineSubtotal,
      discountAmount,
      taxableBase,
      taxLabel,
      taxAmount,
      shipping,
      grandTotal,
      amountPaid,
      balanceDue,
      overpaidAmount,
      status,
      hasMixedTaxability,
      paperDimensionsPt: { ...PAPER_DIMENSIONS_PT[input.paperSize] },
      accentHex,
      hasNonWinAnsiText: hasNonWinAnsi(textBlob),
    },
  };
}

export function buildInvoiceFilename(invoiceNumber: string, ext: string = 'pdf'): string {
  const safeExt = ext.replace(/[^a-z0-9]/gi, '').toLowerCase() || 'pdf';
  const cleaned = invoiceNumber
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
  return cleaned ? `invoice-${cleaned}.${safeExt}` : `invoice.${safeExt}`;
}

export function buildInvoiceTextSummary(
  input: InvoiceInput,
  totals: InvoiceTotals,
  labels: TextSummaryLabels,
): string {
  const fmt = (val: number) =>
    formatMoney(val, totals.currencySymbol, totals.currencyDecimals, totals.currencySuffix);

  const lines: string[] = [
    labels.heading.toUpperCase(),
    `${labels.invoiceNo}: ${input.invoiceNumber || '-'}`,
  ];
  if (input.poNumber.trim()) {
    lines.push(`${labels.poNo}: ${input.poNumber.trim()}`);
  }
  lines.push(`${labels.issueDate}: ${input.issueDate || '-'}`);
  lines.push(`${labels.dueDate}: ${input.dueDate || '-'}`);
  lines.push(`${labels.paymentTerms}: ${labels.paymentTermsName}`);
  lines.push(`${labels.statusLabel}: ${labels.statusText}`);
  lines.push('');

  const senderParts: string[] = [
    input.sender.name,
    input.sender.address,
    input.sender.email,
    input.sender.phone,
    input.sender.taxId ? `${labels.taxId}: ${input.sender.taxId}` : '',
  ].filter((part: string) => part.trim().length > 0);
  if (senderParts.length > 0) {
    lines.push(`${labels.from}: ${senderParts.join(' | ')}`);
  }

  const clientParts: string[] = [
    input.client.name,
    input.client.address,
    input.client.email,
    input.client.phone,
    input.client.taxId ? `${labels.taxId}: ${input.client.taxId}` : '',
  ].filter((part: string) => part.trim().length > 0);
  if (clientParts.length > 0) {
    lines.push(`${labels.billTo}: ${clientParts.join(' | ')}`);
  }

  lines.push('', `${labels.items}:`);
  for (const item of totals.items) {
    const desc = item.description.trim() || '-';
    const unitLabel = labels.unitLabels[item.unit];
    const taxFlag = !item.taxable && input.taxPercent > 0 ? ` ${labels.taxExemptMarker}` : '';
    lines.push(
      `- ${desc} (${item.qty} ${unitLabel} × ${fmt(item.rate)}) = ${fmt(item.lineTotal)}${taxFlag}`,
    );
  }

  lines.push('', `${labels.subtotal}: ${fmt(totals.subtotal)}`);
  if (totals.discountAmount > 0) {
    const discLabel =
      input.discountType === 'percent'
        ? `${labels.discount} (${input.discountValue}%)`
        : labels.discount;
    lines.push(`${discLabel}: -${fmt(totals.discountAmount)}`);
  }
  if (input.taxPercent > 0) {
    lines.push(`${totals.taxLabel} (${input.taxPercent}%): ${fmt(totals.taxAmount)}`);
  }
  if (totals.shipping > 0) {
    lines.push(`${labels.shipping}: ${fmt(totals.shipping)}`);
  }
  lines.push(`${labels.grandTotal}: ${fmt(totals.grandTotal)}`);
  if (totals.amountPaid > 0) {
    lines.push(`${labels.amountPaid}: -${fmt(totals.amountPaid)}`);
  }
  if (totals.overpaidAmount > 0) {
    lines.push(`${labels.overpaid}: ${fmt(totals.overpaidAmount)}`);
  } else {
    lines.push(`${labels.balanceDue}: ${fmt(totals.balanceDue)}`);
  }

  if (input.paymentInstructions.trim()) {
    lines.push('', `${labels.paymentInstructions}:`, input.paymentInstructions.trim());
  }
  if (input.notes.trim()) {
    lines.push('', `${labels.notes}:`, input.notes.trim());
  }

  return lines.join('\n');
}

export function serializeInvoiceDraft(input: InvoiceInput): string {
  return JSON.stringify(
    {
      app: DRAFT_SCHEMA_APP,
      version: DRAFT_SCHEMA_VERSION,
      invoice: input,
    },
    null,
    2,
  );
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asString(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

function asFiniteNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function parseParty(value: unknown): PartyInfo | null {
  if (!isPlainRecord(value)) return null;
  const name = asString(value.name);
  const address = asString(value.address);
  const email = asString(value.email);
  const phone = asString(value.phone);
  const taxId = asString(value.taxId);
  if (
    name === null ||
    address === null ||
    email === null ||
    phone === null ||
    taxId === null
  ) {
    return null;
  }
  return { name, address, email, phone, taxId };
}

function parseItem(value: unknown, index: number): InvoiceItemInput | null {
  if (!isPlainRecord(value)) return null;
  const idRaw = asString(value.id);
  const description = asString(value.description);
  const qty = asFiniteNumber(value.qty);
  const unitRaw = asString(value.unit);
  const rate = asFiniteNumber(value.rate);
  const taxable = typeof value.taxable === 'boolean' ? value.taxable : null;
  if (
    description === null ||
    qty === null ||
    unitRaw === null ||
    rate === null ||
    taxable === null
  ) {
    return null;
  }
  if (!ITEM_UNITS.includes(unitRaw as ItemUnit)) return null;
  return {
    id: idRaw && idRaw.length <= 64 ? idRaw : `item-${index + 1}`,
    description,
    qty,
    unit: unitRaw as ItemUnit,
    rate,
    taxable,
  };
}

export function parseInvoiceDraft(jsonText: string): InvoiceDraftResult {
  if (jsonText.length > MAX_DRAFT_BYTES) {
    return { ok: false, error: 'draftTooLarge' };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return { ok: false, error: 'invalidJson' };
  }
  if (!isPlainRecord(parsed) || parsed.app !== DRAFT_SCHEMA_APP) {
    return { ok: false, error: 'invalidSchema' };
  }
  if (parsed.version !== DRAFT_SCHEMA_VERSION) {
    return { ok: false, error: 'unsupportedVersion' };
  }
  const inv = parsed.invoice;
  if (!isPlainRecord(inv)) {
    return { ok: false, error: 'invalidInvoiceData' };
  }

  const theme = asString(inv.theme);
  const paperSize = asString(inv.paperSize);
  const accentColor = asString(inv.accentColor);
  const invoiceNumber = asString(inv.invoiceNumber);
  const poNumber = asString(inv.poNumber);
  const issueDate = asString(inv.issueDate);
  const dueDate = asString(inv.dueDate);
  const paymentTerms = asString(inv.paymentTerms);
  const currencyPreset = asString(inv.currencyPreset);
  const customCurrency = asString(inv.customCurrency);
  const discountType = asString(inv.discountType);
  const discountValue = asFiniteNumber(inv.discountValue);
  const taxLabel = asString(inv.taxLabel);
  const taxPercent = asFiniteNumber(inv.taxPercent);
  const shipping = asFiniteNumber(inv.shipping);
  const amountPaid = asFiniteNumber(inv.amountPaid);
  const paymentInstructions = asString(inv.paymentInstructions);
  const notes = asString(inv.notes);
  const sender = parseParty(inv.sender);
  const client = parseParty(inv.client);

  if (
    !theme ||
    !INVOICE_THEMES.includes(theme as InvoiceTheme) ||
    !paperSize ||
    !PAPER_SIZES.includes(paperSize as PaperSizeId) ||
    accentColor === null ||
    invoiceNumber === null ||
    poNumber === null ||
    issueDate === null ||
    dueDate === null ||
    !paymentTerms ||
    !PAYMENT_TERMS.includes(paymentTerms as PaymentTerms) ||
    !currencyPreset ||
    !CURRENCY_PRESETS.includes(currencyPreset as CurrencyPreset) ||
    customCurrency === null ||
    !discountType ||
    !DISCOUNT_TYPES.includes(discountType as DiscountType) ||
    discountValue === null ||
    taxLabel === null ||
    taxPercent === null ||
    shipping === null ||
    amountPaid === null ||
    paymentInstructions === null ||
    notes === null ||
    !sender ||
    !client ||
    !Array.isArray(inv.items)
  ) {
    return { ok: false, error: 'invalidInvoiceData' };
  }

  if (inv.items.length < MIN_ITEMS || inv.items.length > MAX_ITEMS) {
    return { ok: false, error: 'invalidInvoiceData' };
  }

  const items: InvoiceItemInput[] = [];
  for (let i = 0; i < inv.items.length; i += 1) {
    const parsedItem = parseItem(inv.items[i], i);
    if (!parsedItem) return { ok: false, error: 'invalidInvoiceData' };
    items.push(parsedItem);
  }

  const candidate: InvoiceInput = {
    theme: theme as InvoiceTheme,
    paperSize: paperSize as PaperSizeId,
    accentColor,
    invoiceNumber,
    poNumber,
    issueDate,
    dueDate,
    paymentTerms: paymentTerms as PaymentTerms,
    currencyPreset: currencyPreset as CurrencyPreset,
    customCurrency,
    sender,
    client,
    items,
    discountType: discountType as DiscountType,
    discountValue,
    taxLabel,
    taxPercent,
    shipping,
    amountPaid,
    paymentInstructions,
    notes,
  };

  const validation = computeInvoice(candidate);
  if (!validation.ok) {
    return { ok: false, error: 'invalidInvoiceData' };
  }

  return { ok: true, value: candidate };
}

export function createDefaultInvoice(todayIso: string = '2026-12-20'): InvoiceInput {
  const issueDate = isValidIsoDate(todayIso) ? todayIso : '2026-12-20';
  const dueDate = computeDueDate(issueDate, 'net30') ?? issueDate;
  return {
    theme: 'modern',
    paperSize: 'letter',
    accentColor: DEFAULT_ACCENT_COLOR,
    invoiceNumber: 'INV-0001',
    poNumber: '',
    issueDate,
    dueDate,
    paymentTerms: 'net30',
    currencyPreset: 'USD',
    customCurrency: '',
    sender: { name: '', address: '', email: '', phone: '', taxId: '' },
    client: { name: '', address: '', email: '', phone: '', taxId: '' },
    items: [{ id: 'item-1', description: '', qty: 1, unit: 'hr', rate: 0, taxable: true }],
    discountType: 'percent',
    discountValue: 0,
    taxLabel: DEFAULT_TAX_LABEL,
    taxPercent: 0,
    shipping: 0,
    amountPaid: 0,
    paymentInstructions: '',
    notes: '',
  };
}

export function createSampleInvoice(): InvoiceInput {
  return {
    theme: 'modern',
    paperSize: 'letter',
    accentColor: DEFAULT_ACCENT_COLOR,
    invoiceNumber: 'INV-2026-0108',
    poNumber: 'PO-4490',
    issueDate: '2026-12-20',
    dueDate: '2027-01-19',
    paymentTerms: 'net30',
    currencyPreset: 'USD',
    customCurrency: '',
    sender: {
      name: 'Northstar Design Studio',
      address: '210 Market St, Suite 4B, Austin, TX 78701',
      email: 'billing@northstardesign.example',
      phone: '+1 (512) 555-0184',
      taxId: 'EIN 84-2910455',
    },
    client: {
      name: 'Bramble Coffee Roasters',
      address: '74 Cedar Ave, Portland, OR 97209',
      email: 'accounts@bramblecoffee.example',
      phone: '+1 (503) 555-0126',
      taxId: 'VAT US-992014',
    },
    items: [
      {
        id: 'sample-1',
        description: 'Brand identity & packaging design',
        qty: 1,
        unit: 'fixed',
        rate: 1200,
        taxable: true,
      },
      {
        id: 'sample-2',
        description: 'Frontend landing page development',
        qty: 10,
        unit: 'hr',
        rate: 80,
        taxable: true,
      },
      {
        id: 'sample-3',
        description: 'Domain & SSL setup pass-through',
        qty: 1,
        unit: 'ea',
        rate: 100,
        taxable: false,
      },
    ],
    discountType: 'percent',
    discountValue: 10,
    taxLabel: 'Tax',
    taxPercent: 8,
    shipping: 25,
    amountPaid: 500,
    paymentInstructions:
      'ACH / Wire: Northstar Bank · Routing 021000021 · Account 4401928374 · Reference INV-2026-0108',
    notes: 'Thank you for your business. Please remit payment by the due date.',
  };
}
