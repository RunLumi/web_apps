export const PAYMENT_METHODS = [
  'bankTransfer',
  'check',
  'cash',
  'zelleVenmo',
  'card',
  'moneyOrder',
] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const CURRENCIES = ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'VND', 'SGD'] as const;
export type CurrencyCode = (typeof CURRENCIES)[number];

export const PAPER_SIZES = ['letter', 'a4'] as const;
export type PaperSizeId = (typeof PAPER_SIZES)[number];

export const LAYOUT_MODES = ['full', 'duplicate'] as const;
export type LayoutMode = (typeof LAYOUT_MODES)[number];

export const PDF_STYLES = ['classic', 'minimal', 'bold'] as const;
export type PdfStyleId = (typeof PDF_STYLES)[number];

export const ADDON_KINDS = ['charge', 'credit'] as const;
export type AddonKind = (typeof ADDON_KINDS)[number];

export const ADDON_PRESETS = [
  'parking',
  'utilities',
  'petFee',
  'lateFee',
  'securityDeposit',
  'discount',
] as const;
export type AddonPresetId = (typeof ADDON_PRESETS)[number];

export const PAPER_DIMENSIONS_PT: Readonly<Record<PaperSizeId, { width: number; height: number }>> = {
  letter: { width: 612, height: 792 },
  a4: { width: 595.28, height: 841.89 },
};

export interface AccentPreset {
  id: 'forest' | 'navy' | 'slate' | 'burgundy' | 'amber';
  hex: string;
}

export const ACCENT_PRESETS: readonly AccentPreset[] = [
  { id: 'forest', hex: '#14532d' },
  { id: 'navy', hex: '#1e3a8a' },
  { id: 'slate', hex: '#334155' },
  { id: 'burgundy', hex: '#881337' },
  { id: 'amber', hex: '#92400e' },
];

export const MAX_ADDONS = 12;
export const MAX_AMOUNT = 1_000_000_000_000;
export const MAX_FIELD_LENGTH = 200;
export const MAX_NOTES_LENGTH = 600;

export interface CurrencyMeta {
  code: CurrencyCode;
  symbol: string;
  pdfSymbol: string;
  decimals: number;
  suffix: boolean;
  enSingular: string;
  enPlural: string;
  viName: string;
}

export const CURRENCY_META: Readonly<Record<CurrencyCode, CurrencyMeta>> = {
  USD: {
    code: 'USD',
    symbol: '$',
    pdfSymbol: '$',
    decimals: 2,
    suffix: false,
    enSingular: 'dollar',
    enPlural: 'dollars',
    viName: 'đô la Mỹ',
  },
  EUR: {
    code: 'EUR',
    symbol: '€',
    pdfSymbol: 'EUR ',
    decimals: 2,
    suffix: false,
    enSingular: 'euro',
    enPlural: 'euros',
    viName: 'euro',
  },
  GBP: {
    code: 'GBP',
    symbol: '£',
    pdfSymbol: 'GBP ',
    decimals: 2,
    suffix: false,
    enSingular: 'pound',
    enPlural: 'pounds',
    viName: 'bảng Anh',
  },
  CAD: {
    code: 'CAD',
    symbol: 'CA$',
    pdfSymbol: 'CA$',
    decimals: 2,
    suffix: false,
    enSingular: 'Canadian dollar',
    enPlural: 'Canadian dollars',
    viName: 'đô la Canada',
  },
  AUD: {
    code: 'AUD',
    symbol: 'A$',
    pdfSymbol: 'A$',
    decimals: 2,
    suffix: false,
    enSingular: 'Australian dollar',
    enPlural: 'Australian dollars',
    viName: 'đô la Úc',
  },
  VND: {
    code: 'VND',
    symbol: '₫',
    pdfSymbol: 'VND',
    decimals: 0,
    suffix: true,
    enSingular: 'dong',
    enPlural: 'dong',
    viName: 'đồng',
  },
  SGD: {
    code: 'SGD',
    symbol: 'S$',
    pdfSymbol: 'S$',
    decimals: 2,
    suffix: false,
    enSingular: 'Singapore dollar',
    enPlural: 'Singapore dollars',
    viName: 'đô la Singapore',
  },
};

export interface RentAddonItem {
  id: string;
  label: string;
  amount: number;
  kind: AddonKind;
}

export interface RentReceiptInput {
  receiptNumber: string;
  datePaid: string;
  periodFrom: string;
  periodTo: string;
  tenantName: string;
  landlordName: string;
  landlordContact: string;
  propertyAddress: string;
  unitNumber: string;
  paymentMethod: PaymentMethod;
  referenceNumber: string;
  currency: CurrencyCode;
  baseRent: number;
  addons: RentAddonItem[];
  previousBalance: number;
  amountPaid: number;
  notes: string;
  paperSize: PaperSizeId;
  layoutMode: LayoutMode;
  pdfStyle: PdfStyleId;
  accentColor: string;
}

export type PaymentStatus = 'paidInFull' | 'partial' | 'overpaid';

export interface ComputedAddonItem {
  id: string;
  label: string;
  amount: number;
  kind: AddonKind;
  signedAmount: number;
}

export interface RentReceiptTotals {
  currency: CurrencyMeta;
  baseRent: number;
  addons: ComputedAddonItem[];
  chargesTotal: number;
  creditsTotal: number;
  currentPeriodTotal: number;
  previousBalance: number;
  totalDue: number;
  amountPaid: number;
  remainingBalance: number;
  creditBalance: number;
  paymentStatus: PaymentStatus;
  amountInWordsEn: string;
  amountInWordsVi: string;
  amountInWords: string;
  paperDimensionsPt: { width: number; height: number };
  accentHex: string;
  hasNonWinAnsiText: boolean;
}

export type RentReceiptErrorCode =
  | 'invalidCurrency'
  | 'invalidPaymentMethod'
  | 'invalidPaperSize'
  | 'invalidLayoutMode'
  | 'invalidPdfStyle'
  | 'invalidColor'
  | 'invalidDate'
  | 'invalidPeriodOrder'
  | 'invalidBaseRent'
  | 'invalidAddonCount'
  | 'invalidAddonAmount'
  | 'invalidPreviousBalance'
  | 'invalidAmountPaid'
  | 'fieldTooLong'
  | 'notesTooLong';

export interface RentReceiptError {
  code: RentReceiptErrorCode;
  row?: number;
  min?: number;
  max?: number;
}

export type RentReceiptResult =
  | { ok: true; value: RentReceiptTotals }
  | { ok: false; error: RentReceiptError };

export interface RentTextSummaryLabels {
  heading: string;
  receiptNo: string;
  datePaid: string;
  period: string;
  tenant: string;
  landlord: string;
  property: string;
  unit: string;
  paymentMethod: string;
  paymentMethodName: string;
  reference: string;
  baseRent: string;
  previousBalance: string;
  totalDue: string;
  amountPaid: string;
  remainingBalance: string;
  creditBalance: string;
  paidInFull: string;
  partialPayment: string;
  overpaidCredit: string;
  statusLabel: string;
  amountInWords: string;
  notes: string;
  defaultAddon: string;
}

const HEX_COLOR_PATTERN = /^#?([0-9a-f]{6})$/i;
const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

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

export function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function formatMoney(
  amount: number,
  currency: CurrencyMeta,
  usePdfSymbol = false,
): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const abs = Math.abs(safe);
  const fixed = abs.toFixed(currency.decimals);
  const parts = fixed.split('.');
  const intFormatted = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const numStr = currency.decimals > 0 ? `${intFormatted}.${parts[1]}` : intFormatted;
  const sign = safe < 0 && roundTo(abs, currency.decimals) > 0 ? '-' : '';
  const sym = usePdfSymbol ? currency.pdfSymbol : currency.symbol;
  if (currency.suffix) {
    return `${sign}${numStr} ${sym}`;
  }
  return `${sign}${sym}${numStr}`;
}

export function isValidIsoDate(dateStr: string): boolean {
  const match = ISO_DATE_PATTERN.exec(dateStr.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1) return false;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return day <= daysInMonth;
}

export function getMonthRange(year: number, month1To12: number): { from: string; to: string } {
  const date = new Date(Date.UTC(year, month1To12 - 1, 1));
  const y = date.getUTCFullYear();
  const m = date.getUTCMonth() + 1;
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const mm = String(m).padStart(2, '0');
  const dd = String(lastDay).padStart(2, '0');
  return {
    from: `${y}-${mm}-01`,
    to: `${y}-${mm}-${dd}`,
  };
}

export function shiftMonthPeriod(
  periodFrom: string,
  offsetMonths: number,
): { from: string; to: string } | null {
  const match = ISO_DATE_PATTERN.exec(periodFrom.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12 || year < 1900 || year > 2100) return null;
  return getMonthRange(year, month + offsetMonths);
}

export function incrementReceiptNumber(receiptNumber: string): string {
  const trimmed = receiptNumber.trim();
  if (!trimmed) return 'RR-0002';
  const match = /^(.*?)(\d+)$/.exec(trimmed);
  if (!match) return `${trimmed}-02`;
  const prefix = match[1];
  const digits = match[2];
  const nextVal = Number(digits) + 1;
  const padded = String(nextVal).padStart(digits.length, '0');
  return `${prefix}${padded}`;
}

export function getNextMonthUpdate(
  input: RentReceiptInput,
  currentRemainingBalance = 0,
): Partial<RentReceiptInput> {
  const baseDate = isValidIsoDate(input.periodFrom)
    ? input.periodFrom
    : isValidIsoDate(input.datePaid)
      ? input.datePaid
      : '2026-01-01';
  const nextPeriod = shiftMonthPeriod(baseDate, 1);
  if (!nextPeriod) return {};
  return {
    receiptNumber: incrementReceiptNumber(input.receiptNumber),
    datePaid: nextPeriod.from,
    periodFrom: nextPeriod.from,
    periodTo: nextPeriod.to,
    previousBalance: currentRemainingBalance > 0 ? currentRemainingBalance : 0,
  };
}

// English number-to-words
const EN_ONES = [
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
const EN_TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const EN_SCALES = ['', 'thousand', 'million', 'billion', 'trillion'];

function enChunkToWords(n: number): string {
  const parts: string[] = [];
  const hundreds = Math.floor(n / 100);
  const rem = n % 100;
  if (hundreds > 0) parts.push(`${EN_ONES[hundreds]} hundred`);
  if (rem > 0) {
    if (rem < 20) {
      parts.push(EN_ONES[rem]);
    } else {
      const t = Math.floor(rem / 10);
      const o = rem % 10;
      parts.push(o > 0 ? `${EN_TENS[t]}-${EN_ONES[o]}` : EN_TENS[t]);
    }
  }
  return parts.join(' ');
}

function enIntegerToWords(n: number): string {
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
      const words = enChunkToWords(chunk);
      const scale = EN_SCALES[scaleIndex] ?? '';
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

export function numberToWordsEn(amount: number, currency: CurrencyCode): string {
  const meta = CURRENCY_META[currency];
  const safe = Number.isFinite(amount) && amount > 0 ? amount : 0;

  if (meta.decimals === 0) {
    const whole = Math.round(safe);
    const unit = whole === 1 ? meta.enSingular : meta.enPlural;
    return `${capitalize(enIntegerToWords(whole))} ${unit}`;
  }

  const totalCents = Math.round(safe * 100);
  const whole = Math.floor(totalCents / 100);
  const cents = totalCents % 100;
  const unit = whole === 1 ? meta.enSingular : meta.enPlural;
  const centsText = `${String(cents).padStart(2, '0')}/100`;
  return `${capitalize(enIntegerToWords(whole))} ${unit} and ${centsText}`;
}

// Vietnamese number-to-words
const VI_DIGITS = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];
const VI_SCALES = ['', 'nghìn', 'triệu', 'tỷ', 'nghìn tỷ'];

function viGroupToWords(n: number, showZeroHundred: boolean): string {
  const hundreds = Math.floor(n / 100);
  const tens = Math.floor((n % 100) / 10);
  const ones = n % 10;
  const parts: string[] = [];

  if (hundreds > 0 || showZeroHundred) {
    parts.push(`${VI_DIGITS[hundreds]} trăm`);
  }

  if (tens > 1) {
    parts.push(`${VI_DIGITS[tens]} mươi`);
    if (ones === 1) parts.push('mốt');
    else if (ones === 4) parts.push('tư');
    else if (ones === 5) parts.push('lăm');
    else if (ones > 0) parts.push(VI_DIGITS[ones]);
  } else if (tens === 1) {
    parts.push('mười');
    if (ones === 5) parts.push('lăm');
    else if (ones > 0) parts.push(VI_DIGITS[ones]);
  } else if (tens === 0 && ones > 0) {
    if (hundreds > 0 || showZeroHundred) {
      parts.push('lẻ');
    }
    parts.push(VI_DIGITS[ones]);
  }

  return parts.join(' ');
}

function viIntegerToWords(n: number): string {
  if (!Number.isFinite(n) || n < 0) return 'không';
  const whole = Math.floor(n);
  if (whole === 0) return 'không';
  if (whole >= 1_000_000_000_000_000) return String(whole);

  const groups: number[] = [];
  let remaining = whole;
  while (remaining > 0) {
    groups.push(remaining % 1000);
    remaining = Math.floor(remaining / 1000);
  }

  const parts: string[] = [];
  for (let i = groups.length - 1; i >= 0; i -= 1) {
    const group = groups[i];
    if (group === 0) continue;
    const isLeading = i === groups.length - 1;
    const groupText = viGroupToWords(group, !isLeading);
    const scale = VI_SCALES[i] ?? '';
    parts.push(scale ? `${groupText} ${scale}` : groupText);
  }

  return parts.join(' ');
}

export function numberToWordsVi(amount: number, currency: CurrencyCode): string {
  const meta = CURRENCY_META[currency];
  const safe = Number.isFinite(amount) && amount > 0 ? amount : 0;

  if (meta.decimals === 0) {
    const whole = Math.round(safe);
    return `${capitalize(viIntegerToWords(whole))} ${meta.viName} chẵn`;
  }

  const totalCents = Math.round(safe * 100);
  const whole = Math.floor(totalCents / 100);
  const cents = totalCents % 100;
  if (cents === 0) {
    return `${capitalize(viIntegerToWords(whole))} ${meta.viName} chẵn`;
  }
  return `${capitalize(viIntegerToWords(whole))} ${meta.viName} và ${viIntegerToWords(cents)} xu`;
}

export function numberToWords(amount: number, currency: CurrencyCode, lang: string): string {
  return lang === 'vi' ? numberToWordsVi(amount, currency) : numberToWordsEn(amount, currency);
}

// WinAnsi safety helpers for pdf-lib StandardFonts
const WIN_ANSI_EXTRA_CODES = new Set<number>([
  0x20ac, 0x201a, 0x0192, 0x201e, 0x2026, 0x2020, 0x2021, 0x02c6, 0x2030, 0x0160, 0x2039,
  0x0152, 0x017d, 0x2018, 0x2019, 0x201c, 0x201d, 0x2022, 0x2013, 0x2014, 0x02dc, 0x2122,
  0x0161, 0x203a, 0x0153, 0x017e, 0x0178,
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
  '×': 'x',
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

export function computeRentReceipt(input: RentReceiptInput, lang = 'en'): RentReceiptResult {
  if (!CURRENCIES.includes(input.currency)) {
    return { ok: false, error: { code: 'invalidCurrency' } };
  }
  if (!PAYMENT_METHODS.includes(input.paymentMethod)) {
    return { ok: false, error: { code: 'invalidPaymentMethod' } };
  }
  if (!PAPER_SIZES.includes(input.paperSize)) {
    return { ok: false, error: { code: 'invalidPaperSize' } };
  }
  if (!LAYOUT_MODES.includes(input.layoutMode)) {
    return { ok: false, error: { code: 'invalidLayoutMode' } };
  }
  if (!PDF_STYLES.includes(input.pdfStyle)) {
    return { ok: false, error: { code: 'invalidPdfStyle' } };
  }
  const accentHex = normalizeHexColor(input.accentColor);
  if (!accentHex) {
    return { ok: false, error: { code: 'invalidColor' } };
  }

  const shortFields = [
    input.receiptNumber,
    input.datePaid,
    input.periodFrom,
    input.periodTo,
    input.tenantName,
    input.landlordName,
    input.landlordContact,
    input.propertyAddress,
    input.unitNumber,
    input.referenceNumber,
  ];
  if (shortFields.some((f) => isTooLong(f, MAX_FIELD_LENGTH))) {
    return { ok: false, error: { code: 'fieldTooLong', max: MAX_FIELD_LENGTH } };
  }
  if (isTooLong(input.notes, MAX_NOTES_LENGTH)) {
    return { ok: false, error: { code: 'notesTooLong', max: MAX_NOTES_LENGTH } };
  }

  if (input.datePaid.trim() && !isValidIsoDate(input.datePaid)) {
    return { ok: false, error: { code: 'invalidDate' } };
  }
  if (input.periodFrom.trim() && !isValidIsoDate(input.periodFrom)) {
    return { ok: false, error: { code: 'invalidDate' } };
  }
  if (input.periodTo.trim() && !isValidIsoDate(input.periodTo)) {
    return { ok: false, error: { code: 'invalidDate' } };
  }
  if (input.periodFrom.trim() && input.periodTo.trim() && input.periodFrom > input.periodTo) {
    return { ok: false, error: { code: 'invalidPeriodOrder' } };
  }

  const currency = CURRENCY_META[input.currency];

  if (!Number.isFinite(input.baseRent) || input.baseRent < 0 || input.baseRent > MAX_AMOUNT) {
    return { ok: false, error: { code: 'invalidBaseRent', min: 0, max: MAX_AMOUNT } };
  }

  if (input.addons.length > MAX_ADDONS) {
    return { ok: false, error: { code: 'invalidAddonCount', max: MAX_ADDONS } };
  }

  const computedAddons: ComputedAddonItem[] = [];
  const chargeValues: number[] = [roundTo(input.baseRent, currency.decimals)];
  const creditValues: number[] = [];

  for (let i = 0; i < input.addons.length; i += 1) {
    const addon = input.addons[i];
    if (isTooLong(addon.label, MAX_FIELD_LENGTH)) {
      return { ok: false, error: { code: 'fieldTooLong', row: i + 1, max: MAX_FIELD_LENGTH } };
    }
    if (!Number.isFinite(addon.amount) || addon.amount < 0 || addon.amount > MAX_AMOUNT) {
      return {
        ok: false,
        error: { code: 'invalidAddonAmount', row: i + 1, min: 0, max: MAX_AMOUNT },
      };
    }
    const cleanAmt = roundTo(addon.amount, currency.decimals);
    const isCredit = addon.kind === 'credit';
    const signedAmount = isCredit ? -cleanAmt : cleanAmt;
    computedAddons.push({
      id: addon.id,
      label: addon.label,
      amount: cleanAmt,
      kind: addon.kind,
      signedAmount,
    });
    if (isCredit) {
      creditValues.push(cleanAmt);
    } else {
      chargeValues.push(cleanAmt);
    }
  }

  if (
    !Number.isFinite(input.previousBalance) ||
    Math.abs(input.previousBalance) > MAX_AMOUNT
  ) {
    return {
      ok: false,
      error: { code: 'invalidPreviousBalance', min: -MAX_AMOUNT, max: MAX_AMOUNT },
    };
  }
  if (!Number.isFinite(input.amountPaid) || input.amountPaid < 0 || input.amountPaid > MAX_AMOUNT) {
    return { ok: false, error: { code: 'invalidAmountPaid', min: 0, max: MAX_AMOUNT } };
  }

  const baseRent = roundTo(input.baseRent, currency.decimals);
  const chargesTotal = roundTo(
    chargeValues.reduce((sum, v) => sum + v, 0),
    currency.decimals,
  );
  const creditsTotal = roundTo(
    creditValues.reduce((sum, v) => sum + v, 0),
    currency.decimals,
  );
  const currentPeriodTotal = roundTo(chargesTotal - creditsTotal, currency.decimals);
  const previousBalance = roundTo(input.previousBalance, currency.decimals);
  const totalDue = roundTo(currentPeriodTotal + previousBalance, currency.decimals);
  const amountPaid = roundTo(input.amountPaid, currency.decimals);
  const remainingBalance = roundTo(Math.max(0, totalDue - amountPaid), currency.decimals);
  const creditBalance = roundTo(Math.max(0, amountPaid - totalDue), currency.decimals);

  let paymentStatus: PaymentStatus = 'paidInFull';
  if (remainingBalance > 0) {
    paymentStatus = 'partial';
  } else if (creditBalance > 0) {
    paymentStatus = 'overpaid';
  }

  const amountInWordsEn = numberToWordsEn(amountPaid, input.currency);
  const amountInWordsVi = numberToWordsVi(amountPaid, input.currency);
  const amountInWords = lang === 'vi' ? amountInWordsVi : amountInWordsEn;

  const textBlob = [
    input.receiptNumber,
    input.tenantName,
    input.landlordName,
    input.landlordContact,
    input.propertyAddress,
    input.unitNumber,
    input.referenceNumber,
    input.notes,
    currency.symbol,
    amountInWords,
    ...input.addons.map((a) => a.label),
  ].join(' ');

  return {
    ok: true,
    value: {
      currency,
      baseRent,
      addons: computedAddons,
      chargesTotal,
      creditsTotal,
      currentPeriodTotal,
      previousBalance,
      totalDue,
      amountPaid,
      remainingBalance,
      creditBalance,
      paymentStatus,
      amountInWordsEn,
      amountInWordsVi,
      amountInWords,
      paperDimensionsPt: { ...PAPER_DIMENSIONS_PT[input.paperSize] },
      accentHex,
      hasNonWinAnsiText: hasNonWinAnsi(textBlob),
    },
  };
}

export function buildRentReceiptFilename(receiptNumber: string, periodFrom: string): string {
  const numPart = receiptNumber
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32);
  const monthPart = ISO_DATE_PATTERN.test(periodFrom.trim()) ? periodFrom.trim().slice(0, 7) : '';
  const parts: string[] = ['rent-receipt'];
  if (numPart) parts.push(numPart);
  if (monthPart && !numPart.includes(monthPart)) parts.push(monthPart);
  return `${parts.join('-')}.pdf`;
}

export function buildRentReceiptSummary(
  input: RentReceiptInput,
  totals: RentReceiptTotals,
  labels: RentTextSummaryLabels,
): string {
  const fmt = (val: number) => formatMoney(val, totals.currency, false);
  const lines: string[] = [
    labels.heading.toUpperCase(),
    `${labels.receiptNo}: ${input.receiptNumber || '-'}`,
    `${labels.datePaid}: ${input.datePaid || '-'}`,
  ];

  if (input.periodFrom || input.periodTo) {
    lines.push(`${labels.period}: ${input.periodFrom || '-'} -> ${input.periodTo || '-'}`);
  }
  lines.push('');

  if (input.tenantName.trim()) {
    lines.push(`${labels.tenant}: ${input.tenantName.trim()}`);
  }
  if (input.landlordName.trim() || input.landlordContact.trim()) {
    const landlordInfo = [input.landlordName.trim(), input.landlordContact.trim()]
      .filter(Boolean)
      .join(' | ');
    lines.push(`${labels.landlord}: ${landlordInfo}`);
  }
  if (input.propertyAddress.trim() || input.unitNumber.trim()) {
    const addr = input.unitNumber.trim()
      ? `${input.propertyAddress.trim()} (${labels.unit}: ${input.unitNumber.trim()})`
      : input.propertyAddress.trim();
    lines.push(`${labels.property}: ${addr}`);
  }

  const refText = input.referenceNumber.trim() ? ` (${labels.reference}: ${input.referenceNumber.trim()})` : '';
  lines.push(`${labels.paymentMethod}: ${labels.paymentMethodName}${refText}`, '');

  lines.push(`${labels.baseRent}: ${fmt(totals.baseRent)}`);
  for (const addon of totals.addons) {
    const title = addon.label.trim() || labels.defaultAddon;
    const prefix = addon.kind === 'credit' ? '-' : '+';
    lines.push(`  ${title}: ${prefix}${fmt(addon.amount)}`);
  }
  if (totals.previousBalance !== 0) {
    lines.push(`${labels.previousBalance}: ${fmt(totals.previousBalance)}`);
  }
  lines.push(`${labels.totalDue}: ${fmt(totals.totalDue)}`);
  lines.push(`${labels.amountPaid}: ${fmt(totals.amountPaid)}`);

  const statusText =
    totals.paymentStatus === 'paidInFull'
      ? labels.paidInFull
      : totals.paymentStatus === 'overpaid'
        ? `${labels.overpaidCredit} (${fmt(totals.creditBalance)})`
        : `${labels.partialPayment} — ${labels.remainingBalance}: ${fmt(totals.remainingBalance)}`;
  lines.push(`${labels.statusLabel}: ${statusText}`);
  lines.push(`${labels.amountInWords}: ${totals.amountInWords}`);

  if (input.notes.trim()) {
    lines.push('', `${labels.notes}: ${input.notes.trim()}`);
  }

  return lines.join('\n');
}

export function createSampleRentReceipt(): RentReceiptInput {
  return {
    receiptNumber: 'RR-2026-05',
    datePaid: '2026-05-01',
    periodFrom: '2026-05-01',
    periodTo: '2026-05-31',
    tenantName: 'Maya Chen & David Ortiz',
    landlordName: 'Maple Court Properties LLC',
    landlordContact: '+1 (503) 555-0182 · leasing@maplecourt.example',
    propertyAddress: '418 Maple Court, Portland, OR',
    unitNumber: 'Apt 3B',
    paymentMethod: 'bankTransfer',
    referenceNumber: 'ACH-884920',
    currency: 'USD',
    baseRent: 1850,
    addons: [
      { id: 'addon-1', label: 'Parking spot #14', amount: 75, kind: 'charge' },
      { id: 'addon-2', label: 'Water & trash utilities', amount: 50, kind: 'charge' },
      { id: 'addon-3', label: 'On-time payment credit', amount: 50, kind: 'credit' },
    ],
    previousBalance: 0,
    amountPaid: 1925,
    notes: 'Thank you for your prompt payment. Next rent due June 1, 2026.',
    paperSize: 'letter',
    layoutMode: 'duplicate',
    pdfStyle: 'classic',
    accentColor: ACCENT_PRESETS[0].hex,
  };
}

export function createDefaultRentReceipt(todayIso = '2026-05-01'): RentReceiptInput {
  const safeDate = isValidIsoDate(todayIso) ? todayIso : '2026-05-01';
  const period = shiftMonthPeriod(safeDate, 0) ?? { from: '2026-05-01', to: '2026-05-31' };
  const yearMonth = safeDate.slice(0, 7);
  return {
    receiptNumber: `RR-${yearMonth}-01`,
    datePaid: safeDate,
    periodFrom: period.from,
    periodTo: period.to,
    tenantName: '',
    landlordName: '',
    landlordContact: '',
    propertyAddress: '',
    unitNumber: '',
    paymentMethod: 'bankTransfer',
    referenceNumber: '',
    currency: 'USD',
    baseRent: 0,
    addons: [],
    previousBalance: 0,
    amountPaid: 0,
    notes: '',
    paperSize: 'letter',
    layoutMode: 'duplicate',
    pdfStyle: 'classic',
    accentColor: ACCENT_PRESETS[0].hex,
  };
}
