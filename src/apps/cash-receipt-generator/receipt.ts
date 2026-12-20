export const PAYMENT_METHODS = ['cash', 'check', 'bankTransfer', 'card', 'other'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const CURRENCY_PRESETS = ['USD', 'EUR', 'GBP', 'VND', 'JPY', 'custom'] as const;
export type CurrencyPreset = (typeof CURRENCY_PRESETS)[number];

export const DISCOUNT_TYPES = ['fixed', 'percent'] as const;
export type DiscountType = (typeof DISCOUNT_TYPES)[number];

export const PAPER_SIZES = ['letter', 'a4'] as const;
export type PaperSizeId = (typeof PAPER_SIZES)[number];

export const PAPER_DIMENSIONS_PT: Readonly<Record<PaperSizeId, { width: number; height: number }>> = {
  letter: { width: 612, height: 792 },
  a4: { width: 595.28, height: 841.89 },
};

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

export const MIN_ITEMS = 1;
export const MAX_ITEMS = 50;
export const MAX_QTY = 1_000_000;
export const MAX_UNIT_PRICE = 1_000_000_000;
export const MAX_TAX_PERCENT = 100;
export const MAX_DISCOUNT_PERCENT = 100;
export const MAX_DISCOUNT_FIXED = 1_000_000_000;
export const MAX_AMOUNT_PAID = 1_000_000_000_000;
export const MAX_FIELD_LENGTH = 200;
export const MAX_NOTES_LENGTH = 600;
export const MAX_CUSTOM_CURRENCY_LENGTH = 6;

export interface PartyInfo {
  name: string;
  address: string;
  phone: string;
  email: string;
}

export interface ReceiptItemInput {
  id: string;
  description: string;
  qty: number;
  unitPrice: number;
}

export interface ReceiptInput {
  receiptNumber: string;
  date: string;
  paymentMethod: PaymentMethod;
  currencyPreset: CurrencyPreset;
  customCurrency: string;
  seller: PartyInfo;
  buyer: PartyInfo;
  items: ReceiptItemInput[];
  taxPercent: number;
  discountType: DiscountType;
  discountValue: number;
  amountPaid: number;
  notes: string;
  paperSize: PaperSizeId;
  accentColor: string;
}

export interface ComputedItem {
  id: string;
  description: string;
  qty: number;
  unitPrice: number;
  lineTotal: number;
}

export interface ReceiptTotals {
  currencySymbol: string;
  currencyDecimals: number;
  currencySuffix: boolean;
  items: ComputedItem[];
  subtotal: number;
  discountAmount: number;
  taxableSubtotal: number;
  taxAmount: number;
  grandTotal: number;
  amountPaid: number;
  balanceDue: number;
  changeDue: number;
  isPaidInFull: boolean;
  amountInWords: string;
  paperDimensionsPt: { width: number; height: number };
  accentHex: string;
  hasNonWinAnsiText: boolean;
}

export type ReceiptErrorCode =
  | 'invalidItemsCount'
  | 'invalidQty'
  | 'invalidUnitPrice'
  | 'invalidTax'
  | 'invalidDiscountPercent'
  | 'invalidDiscountFixed'
  | 'invalidAmountPaid'
  | 'invalidColor'
  | 'invalidCurrency'
  | 'invalidPaperSize'
  | 'invalidPaymentMethod'
  | 'fieldTooLong'
  | 'notesTooLong';

export interface ReceiptError {
  code: ReceiptErrorCode;
  row?: number;
  min?: number;
  max?: number;
}

export type ReceiptResult =
  | { ok: true; value: ReceiptTotals }
  | { ok: false; error: ReceiptError };

export interface TextSummaryLabels {
  heading: string;
  receiptNo: string;
  date: string;
  paymentMethod: string;
  paymentMethodName: string;
  receivedBy: string;
  receivedFrom: string;
  items: string;
  qty: string;
  unitPrice: string;
  lineTotal: string;
  subtotal: string;
  discount: string;
  tax: string;
  grandTotal: string;
  amountPaid: string;
  balanceDue: string;
  changeDue: string;
  amountInWords: string;
  notes: string;
}

interface CurrencyMeta {
  symbol: string;
  decimals: number;
  suffix: boolean;
  wordSingular: string;
  wordPlural: string;
}

const CURRENCY_META: Readonly<Record<Exclude<CurrencyPreset, 'custom'>, CurrencyMeta>> = {
  USD: { symbol: '$', decimals: 2, suffix: false, wordSingular: 'dollar', wordPlural: 'dollars' },
  EUR: { symbol: '€', decimals: 2, suffix: false, wordSingular: 'euro', wordPlural: 'euros' },
  GBP: { symbol: '£', decimals: 2, suffix: false, wordSingular: 'pound', wordPlural: 'pounds' },
  VND: { symbol: '₫', decimals: 0, suffix: true, wordSingular: 'dong', wordPlural: 'dong' },
  JPY: { symbol: '¥', decimals: 0, suffix: false, wordSingular: 'yen', wordPlural: 'yen' },
};

const HEX_COLOR_PATTERN = /^#?([0-9a-f]{6})$/i;

export function normalizeHexColor(input: string): string | null {
  const match = HEX_COLOR_PATTERN.exec(input.trim());
  if (!match) return null;
  return `#${match[1].toLowerCase()}`;
}

export function parseHexColor(hex: string): { r: number; g: number; b: number } | null {
  const normalized = normalizeHexColor(hex);
  if (!normalized) return null;
  const r = parseInt(normalized.slice(1, 3), 16) / 255;
  const g = parseInt(normalized.slice(3, 5), 16) / 255;
  const b = parseInt(normalized.slice(5, 7), 16) / 255;
  return { r, g, b };
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function resolveCurrency(
  preset: CurrencyPreset,
  customCurrency: string,
): { symbol: string; decimals: number; suffix: boolean; wordSingular: string; wordPlural: string } | null {
  if (preset === 'custom') {
    const trimmed = customCurrency.trim();
    if (!trimmed || trimmed.length > MAX_CUSTOM_CURRENCY_LENGTH) return null;
    const isCode = /^[A-Za-z]{2,6}$/.test(trimmed);
    return {
      symbol: isCode ? `${trimmed} ` : trimmed,
      decimals: 2,
      suffix: false,
      wordSingular: '',
      wordPlural: '',
    };
  }
  const meta = CURRENCY_META[preset];
  return meta ?? null;
}

export function formatMoney(
  amount: number,
  currencySymbol: string,
  decimals: number,
  suffix = false,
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

const ONES = [
  'zero',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
  'twelve',
  'thirteen',
  'fourteen',
  'fifteen',
  'sixteen',
  'seventeen',
  'eighteen',
  'nineteen',
];

const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

const SCALES = ['', 'thousand', 'million', 'billion', 'trillion'];

function chunkToWords(n: number): string {
  const parts: string[] = [];
  const hundreds = Math.floor(n / 100);
  const rem = n % 100;
  if (hundreds > 0) {
    parts.push(`${ONES[hundreds]} hundred`);
  }
  if (rem > 0) {
    if (rem < 20) {
      parts.push(ONES[rem]);
    } else {
      const t = Math.floor(rem / 10);
      const o = rem % 10;
      parts.push(o > 0 ? `${TENS[t]}-${ONES[o]}` : TENS[t]);
    }
  }
  return parts.join(' ');
}

function integerToWords(n: number): string {
  if (!Number.isFinite(n) || n < 0) return 'zero';
  const whole = Math.floor(n);
  if (whole === 0) return 'zero';
  if (whole >= 1_000_000_000_000_000) return String(whole);

  const chunks: string[] = [];
  let remaining = whole;
  let scaleIndex = 0;

  while (remaining > 0) {
    const chunk = remaining % 1000;
    if (chunk > 0) {
      const words = chunkToWords(chunk);
      const scale = SCALES[scaleIndex] ?? '';
      chunks.unshift(scale ? `${words} ${scale}` : words);
    }
    remaining = Math.floor(remaining / 1000);
    scaleIndex += 1;
  }

  return chunks.join(' ');
}

function capitalize(str: string): string {
  if (!str) return '';
  return str[0].toUpperCase() + str.slice(1);
}

export function numberToWords(amount: number, currencyPreset: CurrencyPreset): string {
  const meta = currencyPreset === 'custom'
    ? { decimals: 2, wordSingular: '', wordPlural: '' }
    : CURRENCY_META[currencyPreset];

  const safe = Number.isFinite(amount) && amount > 0 ? amount : 0;

  if (meta.decimals === 0) {
    const whole = Math.round(safe);
    const words = capitalize(integerToWords(whole));
    const unit = whole === 1 ? meta.wordSingular : meta.wordPlural;
    return unit ? `${words} ${unit}` : words;
  }

  const totalCents = Math.round(safe * 100);
  const whole = Math.floor(totalCents / 100);
  const cents = totalCents % 100;
  const words = capitalize(integerToWords(whole));
  const centsText = `${String(cents).padStart(2, '0')}/100`;
  const unit = whole === 1 ? meta.wordSingular : meta.wordPlural;
  if (unit) {
    return `${words} ${unit} and ${centsText}`;
  }
  return `${words} and ${centsText}`;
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
  ' ': ' ',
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

export function computeReceipt(input: ReceiptInput): ReceiptResult {
  if (!PAYMENT_METHODS.includes(input.paymentMethod)) {
    return { ok: false, error: { code: 'invalidPaymentMethod' } };
  }
  if (!PAPER_SIZES.includes(input.paperSize)) {
    return { ok: false, error: { code: 'invalidPaperSize' } };
  }
  const currency = resolveCurrency(input.currencyPreset, input.customCurrency);
  if (!currency) {
    return { ok: false, error: { code: 'invalidCurrency', max: MAX_CUSTOM_CURRENCY_LENGTH } };
  }
  const accentHex = normalizeHexColor(input.accentColor);
  if (!accentHex) {
    return { ok: false, error: { code: 'invalidColor' } };
  }

  const shortFields = [
    input.receiptNumber,
    input.date,
    input.seller.name,
    input.seller.address,
    input.seller.phone,
    input.seller.email,
    input.buyer.name,
    input.buyer.address,
    input.buyer.phone,
    input.buyer.email,
  ];
  if (shortFields.some((f) => isTooLong(f, MAX_FIELD_LENGTH))) {
    return { ok: false, error: { code: 'fieldTooLong', max: MAX_FIELD_LENGTH } };
  }
  if (isTooLong(input.notes, MAX_NOTES_LENGTH)) {
    return { ok: false, error: { code: 'notesTooLong', max: MAX_NOTES_LENGTH } };
  }

  if (input.items.length < MIN_ITEMS || input.items.length > MAX_ITEMS) {
    return {
      ok: false,
      error: { code: 'invalidItemsCount', min: MIN_ITEMS, max: MAX_ITEMS },
    };
  }

  const computedItems: ComputedItem[] = [];
  let rawSubtotal = 0;

  for (let i = 0; i < input.items.length; i += 1) {
    const item = input.items[i];
    if (isTooLong(item.description, MAX_FIELD_LENGTH)) {
      return { ok: false, error: { code: 'fieldTooLong', row: i + 1, max: MAX_FIELD_LENGTH } };
    }
    if (!Number.isFinite(item.qty) || item.qty < 0 || item.qty > MAX_QTY) {
      return { ok: false, error: { code: 'invalidQty', row: i + 1, min: 0, max: MAX_QTY } };
    }
    if (
      !Number.isFinite(item.unitPrice) ||
      item.unitPrice < 0 ||
      item.unitPrice > MAX_UNIT_PRICE
    ) {
      return {
        ok: false,
        error: { code: 'invalidUnitPrice', row: i + 1, min: 0, max: MAX_UNIT_PRICE },
      };
    }
    const lineTotal = roundTo(item.qty * item.unitPrice, currency.decimals);
    computedItems.push({
      id: item.id,
      description: item.description,
      qty: item.qty,
      unitPrice: item.unitPrice,
      lineTotal,
    });
    rawSubtotal += lineTotal;
  }

  const subtotal = roundTo(rawSubtotal, currency.decimals);

  if (
    !Number.isFinite(input.taxPercent) ||
    input.taxPercent < 0 ||
    input.taxPercent > MAX_TAX_PERCENT
  ) {
    return { ok: false, error: { code: 'invalidTax', min: 0, max: MAX_TAX_PERCENT } };
  }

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

  const taxableSubtotal = roundTo(Math.max(0, subtotal - discountAmount), currency.decimals);
  const taxAmount = roundTo(taxableSubtotal * (input.taxPercent / 100), currency.decimals);
  const grandTotal = roundTo(taxableSubtotal + taxAmount, currency.decimals);

  if (
    !Number.isFinite(input.amountPaid) ||
    input.amountPaid < 0 ||
    input.amountPaid > MAX_AMOUNT_PAID
  ) {
    return { ok: false, error: { code: 'invalidAmountPaid', min: 0, max: MAX_AMOUNT_PAID } };
  }

  const amountPaid = roundTo(input.amountPaid, currency.decimals);
  const balanceDue = roundTo(Math.max(0, grandTotal - amountPaid), currency.decimals);
  const changeDue = roundTo(Math.max(0, amountPaid - grandTotal), currency.decimals);
  const isPaidInFull = balanceDue === 0;
  const amountInWords = numberToWords(grandTotal, input.currencyPreset);

  const textBlob = [
    input.receiptNumber,
    input.date,
    currency.symbol,
    input.seller.name,
    input.seller.address,
    input.seller.phone,
    input.seller.email,
    input.buyer.name,
    input.buyer.address,
    input.buyer.phone,
    input.buyer.email,
    input.notes,
    ...input.items.map((it) => it.description),
  ].join(' ');

  return {
    ok: true,
    value: {
      currencySymbol: currency.symbol,
      currencyDecimals: currency.decimals,
      currencySuffix: currency.suffix,
      items: computedItems,
      subtotal,
      discountAmount,
      taxableSubtotal,
      taxAmount,
      grandTotal,
      amountPaid,
      balanceDue,
      changeDue,
      isPaidInFull,
      amountInWords,
      paperDimensionsPt: { ...PAPER_DIMENSIONS_PT[input.paperSize] },
      accentHex,
      hasNonWinAnsiText: hasNonWinAnsi(textBlob),
    },
  };
}

export function buildReceiptFilename(receiptNumber: string): string {
  const cleaned = receiptNumber
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
  return cleaned ? `receipt-${cleaned}.pdf` : 'cash-receipt.pdf';
}

export function buildReceiptTextSummary(
  input: ReceiptInput,
  totals: ReceiptTotals,
  labels: TextSummaryLabels,
): string {
  const fmt = (val: number) =>
    formatMoney(val, totals.currencySymbol, totals.currencyDecimals, totals.currencySuffix);

  const lines: string[] = [
    labels.heading.toUpperCase(),
    `${labels.receiptNo}: ${input.receiptNumber || '-'}`,
    `${labels.date}: ${input.date || '-'}`,
    `${labels.paymentMethod}: ${labels.paymentMethodName}`,
    '',
  ];

  const sellerLines = [
    input.seller.name,
    input.seller.address,
    input.seller.phone,
    input.seller.email,
  ].filter(Boolean);
  if (sellerLines.length > 0) {
    lines.push(`${labels.receivedBy}: ${sellerLines.join(' | ')}`);
  }

  const buyerLines = [
    input.buyer.name,
    input.buyer.address,
    input.buyer.phone,
    input.buyer.email,
  ].filter(Boolean);
  if (buyerLines.length > 0) {
    lines.push(`${labels.receivedFrom}: ${buyerLines.join(' | ')}`);
  }

  lines.push('', `${labels.items}:`);
  for (const item of totals.items) {
    const desc = item.description.trim() || '-';
    lines.push(
      `- ${desc} (${item.qty} × ${fmt(item.unitPrice)}) = ${fmt(item.lineTotal)}`,
    );
  }

  lines.push('', `${labels.subtotal}: ${fmt(totals.subtotal)}`);
  if (totals.discountAmount > 0) {
    lines.push(`${labels.discount}: -${fmt(totals.discountAmount)}`);
  }
  if (input.taxPercent > 0) {
    lines.push(`${labels.tax} (${input.taxPercent}%): ${fmt(totals.taxAmount)}`);
  }
  lines.push(`${labels.grandTotal}: ${fmt(totals.grandTotal)}`);
  lines.push(`${labels.amountPaid}: ${fmt(totals.amountPaid)}`);
  if (totals.balanceDue > 0) {
    lines.push(`${labels.balanceDue}: ${fmt(totals.balanceDue)}`);
  } else if (totals.changeDue > 0) {
    lines.push(`${labels.changeDue}: ${fmt(totals.changeDue)}`);
  }
  lines.push(`${labels.amountInWords}: ${totals.amountInWords}`);

  if (input.notes.trim()) {
    lines.push('', `${labels.notes}: ${input.notes.trim()}`);
  }

  return lines.join('\n');
}

export function createDefaultReceipt(todayIso = '2026-12-20'): ReceiptInput {
  return {
    receiptNumber: 'RCP-0001',
    date: todayIso,
    paymentMethod: 'cash',
    currencyPreset: 'USD',
    customCurrency: '',
    seller: { name: '', address: '', phone: '', email: '' },
    buyer: { name: '', address: '', phone: '', email: '' },
    items: [{ id: 'item-1', description: '', qty: 1, unitPrice: 0 }],
    taxPercent: 0,
    discountType: 'fixed',
    discountValue: 0,
    amountPaid: 0,
    notes: '',
    paperSize: 'letter',
    accentColor: ACCENT_PRESETS[0].hex,
  };
}

export function createSampleReceipt(): ReceiptInput {
  return {
    receiptNumber: 'RCP-2026-0042',
    date: '2026-12-20',
    paymentMethod: 'cash',
    currencyPreset: 'USD',
    customCurrency: '',
    seller: {
      name: 'Harbor Studio LLC',
      address: '142 Pine St, Portland, OR',
      phone: '+1 (503) 555-0148',
      email: 'billing@harborstudio.example',
    },
    buyer: {
      name: 'Elena Morales',
      address: '88 Oak Ave, Seattle, WA',
      phone: '+1 (206) 555-0192',
      email: 'elena@example.com',
    },
    items: [
      { id: 'sample-1', description: 'Logo design package', qty: 1, unitPrice: 100 },
      { id: 'sample-2', description: 'Printed business cards (pack)', qty: 2, unitPrice: 15 },
    ],
    taxPercent: 5,
    discountType: 'percent',
    discountValue: 10,
    amountPaid: 130,
    notes: 'Thank you for your business. Paid in cash at studio pickup.',
    paperSize: 'letter',
    accentColor: ACCENT_PRESETS[1].hex,
  };
}
