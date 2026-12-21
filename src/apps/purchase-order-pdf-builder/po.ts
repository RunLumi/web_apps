export type PaymentTermId =
  | 'net_15'
  | 'net_30'
  | 'net_60'
  | 'due_on_receipt'
  | 'deposit_50_50'
  | 'custom';

export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'CAD' | 'AUD' | 'JPY' | 'VND';
export type PaperSizeId = 'letter' | 'a4';
export type ShippingMethodId = 'ground' | 'express' | 'freight' | 'pickup';
export type IncotermId = 'none' | 'EXW' | 'FOB' | 'CIF' | 'DDP';
export type UnitId = 'ea' | 'box' | 'pack' | 'hr' | 'kg' | 'set';
export type ThemeId = 'slate' | 'navy' | 'forest' | 'charcoal';
export type TermsPresetId = 'standard_goods' | 'custom_manufacturing' | 'services';
export type PresetId = 'it_hardware' | 'packaging_supplies' | 'creative_agency';

export const PAYMENT_TERM_IDS: readonly PaymentTermId[] = [
  'net_15',
  'net_30',
  'net_60',
  'due_on_receipt',
  'deposit_50_50',
  'custom',
];

export const CURRENCY_CODES: readonly CurrencyCode[] = [
  'USD',
  'EUR',
  'GBP',
  'CAD',
  'AUD',
  'JPY',
  'VND',
];

export const PAPER_SIZE_IDS: readonly PaperSizeId[] = ['letter', 'a4'];
export const SHIPPING_METHOD_IDS: readonly ShippingMethodId[] = [
  'ground',
  'express',
  'freight',
  'pickup',
];
export const INCOTERM_IDS: readonly IncotermId[] = ['none', 'EXW', 'FOB', 'CIF', 'DDP'];
export const UNIT_IDS: readonly UnitId[] = ['ea', 'box', 'pack', 'hr', 'kg', 'set'];
export const THEME_IDS: readonly ThemeId[] = ['slate', 'navy', 'forest', 'charcoal'];
export const TERMS_PRESET_IDS: readonly TermsPresetId[] = [
  'standard_goods',
  'custom_manufacturing',
  'services',
];
export const PRESET_IDS: readonly PresetId[] = [
  'it_hardware',
  'packaging_supplies',
  'creative_agency',
];

export const MAX_LINE_ITEMS = 100;
export const MAX_QTY = 1_000_000;
export const MAX_UNIT_PRICE = 999_999_999.99;
export const MAX_TAX_RATE = 100;
export const MAX_DISCOUNT_PCT = 100;
export const MAX_FEE = 999_999_999.99;
export const MAX_NAME_LENGTH = 120;
export const MAX_ADDRESS_LENGTH = 200;
export const MAX_FIELD_LENGTH = 100;
export const MAX_DESC_LENGTH = 300;
export const MAX_NOTES_LENGTH = 2000;

export interface PaperSpec {
  widthPt: number;
  heightPt: number;
  aspectCss: string;
}

export const PAPER_SPECS: Record<PaperSizeId, PaperSpec> = {
  letter: { widthPt: 612, heightPt: 792, aspectCss: '8.5 / 11' },
  a4: { widthPt: 595.28, heightPt: 841.89, aspectCss: '210 / 297' },
};

export interface RgbTuple {
  r: number;
  g: number;
  b: number;
}

export interface ThemePalette {
  id: ThemeId;
  accentHex: string;
  accentDarkHex: string;
  tintHex: string;
  borderHex: string;
  accentRgb: RgbTuple;
  accentDarkRgb: RgbTuple;
  tintRgb: RgbTuple;
  borderRgb: RgbTuple;
}

export const THEME_PALETTES: Record<ThemeId, ThemePalette> = {
  slate: {
    id: 'slate',
    accentHex: '#334155',
    accentDarkHex: '#1e293b',
    tintHex: '#f1f5f9',
    borderHex: '#cbd5e1',
    accentRgb: { r: 0.2, g: 0.255, b: 0.333 },
    accentDarkRgb: { r: 0.118, g: 0.161, b: 0.231 },
    tintRgb: { r: 0.945, g: 0.961, b: 0.976 },
    borderRgb: { r: 0.796, g: 0.835, b: 0.882 },
  },
  navy: {
    id: 'navy',
    accentHex: '#1e3a5f',
    accentDarkHex: '#132742',
    tintHex: '#eef3f9',
    borderHex: '#c3d0e0',
    accentRgb: { r: 0.118, g: 0.227, b: 0.373 },
    accentDarkRgb: { r: 0.075, g: 0.153, b: 0.259 },
    tintRgb: { r: 0.933, g: 0.953, b: 0.976 },
    borderRgb: { r: 0.765, g: 0.816, b: 0.878 },
  },
  forest: {
    id: 'forest',
    accentHex: '#1f4d3a',
    accentDarkHex: '#153628',
    tintHex: '#eef6f2',
    borderHex: '#bed5ca',
    accentRgb: { r: 0.122, g: 0.302, b: 0.227 },
    accentDarkRgb: { r: 0.082, g: 0.212, b: 0.157 },
    tintRgb: { r: 0.933, g: 0.965, b: 0.949 },
    borderRgb: { r: 0.745, g: 0.835, b: 0.792 },
  },
  charcoal: {
    id: 'charcoal',
    accentHex: '#27272a',
    accentDarkHex: '#18181b',
    tintHex: '#f4f4f5',
    borderHex: '#d4d4d8',
    accentRgb: { r: 0.153, g: 0.153, b: 0.165 },
    accentDarkRgb: { r: 0.094, g: 0.094, b: 0.106 },
    tintRgb: { r: 0.957, g: 0.957, b: 0.961 },
    borderRgb: { r: 0.831, g: 0.831, b: 0.847 },
  },
};

export interface CurrencyMeta {
  code: CurrencyCode;
  symbol: string;
  asciiSymbol: string;
  decimals: 0 | 2;
  symbolAfter?: boolean;
}

export const CURRENCY_META: Record<CurrencyCode, CurrencyMeta> = {
  USD: { code: 'USD', symbol: '$', asciiSymbol: '$', decimals: 2 },
  EUR: { code: 'EUR', symbol: '€', asciiSymbol: 'EUR ', decimals: 2 },
  GBP: { code: 'GBP', symbol: '£', asciiSymbol: 'GBP ', decimals: 2 },
  CAD: { code: 'CAD', symbol: 'CA$', asciiSymbol: 'CA$', decimals: 2 },
  AUD: { code: 'AUD', symbol: 'A$', asciiSymbol: 'A$', decimals: 2 },
  JPY: { code: 'JPY', symbol: '¥', asciiSymbol: 'JPY ', decimals: 0 },
  VND: { code: 'VND', symbol: ' ₫', asciiSymbol: ' VND', decimals: 0, symbolAfter: true },
};

export interface PartyInfo {
  company: string;
  contactName: string;
  address: string;
  cityStateZip: string;
  email: string;
  phone: string;
  taxId: string;
}

export interface PoLineItem {
  id: string;
  sku: string;
  description: string;
  unit: UnitId;
  quantity: string;
  unitPrice: string;
  discountPct: string;
  taxable: boolean;
}

export interface PoForm {
  poNumber: string;
  issueDate: string;
  deliveryDate: string;
  paymentTerms: PaymentTermId;
  customPaymentTerms: string;
  currency: CurrencyCode;
  paperSize: PaperSizeId;
  theme: ThemeId;
  shippingMethod: ShippingMethodId;
  incoterms: IncotermId;
  buyer: PartyInfo;
  vendor: PartyInfo;
  shipToSameAsBillTo: boolean;
  shipTo: PartyInfo;
  items: PoLineItem[];
  taxRatePct: string;
  shippingFee: string;
  otherFee: string;
  requestedBy: string;
  approvedBy: string;
  department: string;
  vendorNotes: string;
  deliveryInstructions: string;
  termsPreset: TermsPresetId;
  customTerms: string;
}

export interface ComputedLineItem {
  id: string;
  quantity: number;
  unitPrice: number;
  discountPct: number;
  gross: number;
  discountAmount: number;
  net: number;
  taxable: boolean;
  validNumbers: boolean;
}

export interface PoTotals {
  lines: ComputedLineItem[];
  grossSubtotal: number;
  discountTotal: number;
  subtotal: number;
  taxableSubtotal: number;
  taxRatePct: number;
  taxAmount: number;
  shippingFee: number;
  otherFee: number;
  grandTotal: number;
  lineCount: number;
  totalUnits: number;
}

export type ValidationSeverity = 'error' | 'warning';

export type ValidationCode =
  | 'po_number_required'
  | 'issue_date_invalid'
  | 'delivery_date_invalid'
  | 'delivery_before_issue'
  | 'buyer_company_required'
  | 'vendor_company_required'
  | 'no_line_items'
  | 'too_many_line_items'
  | 'item_desc_required'
  | 'item_qty_invalid'
  | 'item_price_invalid'
  | 'item_discount_invalid'
  | 'tax_rate_invalid'
  | 'shipping_fee_invalid'
  | 'other_fee_invalid'
  | 'custom_terms_recommended'
  | 'email_format_warning';

export interface ValidationIssue {
  code: ValidationCode;
  severity: ValidationSeverity;
  itemIndex?: number;
  field?: string;
}

export function roundMoney(amount: number, currency: CurrencyCode): number {
  const decimals = CURRENCY_META[currency].decimals;
  if (!Number.isFinite(amount)) return 0;
  if (decimals === 0) return Math.round(amount + Number.EPSILON);
  const factor = 100;
  return Math.round((amount + Number.EPSILON * Math.sign(amount || 1)) * factor) / factor;
}

export function parseNumericInput(raw: string): number | null {
  const cleaned = raw.trim().replaceAll(',', '').replace(/\s+/g, '');
  if (!cleaned) return null;
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

export function parseOptionalNonNegative(raw: string): { valid: boolean; value: number } {
  const trimmed = raw.trim();
  if (!trimmed) return { valid: true, value: 0 };
  const parsed = parseNumericInput(trimmed);
  if (parsed === null || parsed < 0) return { valid: false, value: 0 };
  return { valid: true, value: parsed };
}

export function isValidIsoDate(raw: string): boolean {
  const trimmed = raw.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1900 || year > 2199 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

export function computePoTotals(form: PoForm): PoTotals {
  const currency = form.currency;
  const lines: ComputedLineItem[] = form.items.map((item) => {
    const qtyRaw = parseNumericInput(item.quantity);
    const priceRaw = parseNumericInput(item.unitPrice);
    const discCheck = parseOptionalNonNegative(item.discountPct);

    const qtyOk = qtyRaw !== null && qtyRaw > 0 && qtyRaw <= MAX_QTY;
    const priceOk = priceRaw !== null && priceRaw >= 0 && priceRaw <= MAX_UNIT_PRICE;
    const discOk = discCheck.valid && discCheck.value <= MAX_DISCOUNT_PCT;

    const quantity = qtyOk ? qtyRaw : 0;
    const unitPrice = priceOk ? priceRaw : 0;
    const discountPct = discOk ? discCheck.value : 0;

    const gross = roundMoney(quantity * unitPrice, currency);
    const discountAmount = roundMoney(gross * (discountPct / 100), currency);
    const net = roundMoney(Math.max(0, gross - discountAmount), currency);

    return {
      id: item.id,
      quantity,
      unitPrice,
      discountPct,
      gross,
      discountAmount,
      net,
      taxable: item.taxable,
      validNumbers: qtyOk && priceOk && discOk,
    };
  });

  const grossSubtotal = roundMoney(
    lines.reduce((acc, l) => acc + l.gross, 0),
    currency,
  );
  const discountTotal = roundMoney(
    lines.reduce((acc, l) => acc + l.discountAmount, 0),
    currency,
  );
  const subtotal = roundMoney(
    lines.reduce((acc, l) => acc + l.net, 0),
    currency,
  );
  const taxableSubtotal = roundMoney(
    lines.reduce((acc, l) => acc + (l.taxable ? l.net : 0), 0),
    currency,
  );

  const taxParsed = parseOptionalNonNegative(form.taxRatePct);
  const taxRatePct = taxParsed.valid && taxParsed.value <= MAX_TAX_RATE ? taxParsed.value : 0;
  const taxAmount = roundMoney(taxableSubtotal * (taxRatePct / 100), currency);

  const shipParsed = parseOptionalNonNegative(form.shippingFee);
  const shippingFee =
    shipParsed.valid && shipParsed.value <= MAX_FEE
      ? roundMoney(shipParsed.value, currency)
      : 0;

  const otherParsed = parseOptionalNonNegative(form.otherFee);
  const otherFee =
    otherParsed.valid && otherParsed.value <= MAX_FEE
      ? roundMoney(otherParsed.value, currency)
      : 0;

  const grandTotal = roundMoney(subtotal + taxAmount + shippingFee + otherFee, currency);
  const totalUnits = Math.round(lines.reduce((acc, l) => acc + l.quantity, 0) * 1000) / 1000;

  return {
    lines,
    grossSubtotal,
    discountTotal,
    subtotal,
    taxableSubtotal,
    taxRatePct,
    taxAmount,
    shippingFee,
    otherFee,
    grandTotal,
    lineCount: lines.length,
    totalUnits,
  };
}

export function validatePoForm(form: PoForm): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (!form.poNumber.trim()) {
    issues.push({ code: 'po_number_required', severity: 'error', field: 'poNumber' });
  }

  const issueValid = isValidIsoDate(form.issueDate);
  if (!issueValid) {
    issues.push({ code: 'issue_date_invalid', severity: 'error', field: 'issueDate' });
  }

  const deliveryTrimmed = form.deliveryDate.trim();
  if (deliveryTrimmed) {
    const deliveryValid = isValidIsoDate(deliveryTrimmed);
    if (!deliveryValid) {
      issues.push({ code: 'delivery_date_invalid', severity: 'error', field: 'deliveryDate' });
    } else if (issueValid && deliveryTrimmed < form.issueDate.trim()) {
      issues.push({ code: 'delivery_before_issue', severity: 'error', field: 'deliveryDate' });
    }
  }

  if (form.paymentTerms === 'custom' && !form.customPaymentTerms.trim()) {
    issues.push({
      code: 'custom_terms_recommended',
      severity: 'warning',
      field: 'customPaymentTerms',
    });
  }

  if (!form.buyer.company.trim()) {
    issues.push({ code: 'buyer_company_required', severity: 'error', field: 'buyer.company' });
  }

  if (!form.vendor.company.trim()) {
    issues.push({ code: 'vendor_company_required', severity: 'error', field: 'vendor.company' });
  }

  const emails = [form.buyer.email, form.vendor.email, form.shipToSameAsBillTo ? '' : form.shipTo.email];
  if (emails.some((e) => e.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim()))) {
    issues.push({ code: 'email_format_warning', severity: 'warning', field: 'email' });
  }

  if (form.items.length === 0) {
    issues.push({ code: 'no_line_items', severity: 'error', field: 'items' });
  } else if (form.items.length > MAX_LINE_ITEMS) {
    issues.push({ code: 'too_many_line_items', severity: 'error', field: 'items' });
  }

  form.items.forEach((item, idx) => {
    if (!item.description.trim()) {
      issues.push({
        code: 'item_desc_required',
        severity: 'error',
        itemIndex: idx,
        field: 'description',
      });
    }
    const qty = parseNumericInput(item.quantity);
    if (qty === null || qty <= 0 || qty > MAX_QTY) {
      issues.push({
        code: 'item_qty_invalid',
        severity: 'error',
        itemIndex: idx,
        field: 'quantity',
      });
    }
    const price = parseNumericInput(item.unitPrice);
    if (price === null || price < 0 || price > MAX_UNIT_PRICE) {
      issues.push({
        code: 'item_price_invalid',
        severity: 'error',
        itemIndex: idx,
        field: 'unitPrice',
      });
    }
    const disc = parseOptionalNonNegative(item.discountPct);
    if (!disc.valid || disc.value > MAX_DISCOUNT_PCT) {
      issues.push({
        code: 'item_discount_invalid',
        severity: 'error',
        itemIndex: idx,
        field: 'discountPct',
      });
    }
  });

  const taxParsed = parseOptionalNonNegative(form.taxRatePct);
  if (!taxParsed.valid || taxParsed.value > MAX_TAX_RATE) {
    issues.push({ code: 'tax_rate_invalid', severity: 'error', field: 'taxRatePct' });
  }

  const shipParsed = parseOptionalNonNegative(form.shippingFee);
  if (!shipParsed.valid || shipParsed.value > MAX_FEE) {
    issues.push({ code: 'shipping_fee_invalid', severity: 'error', field: 'shippingFee' });
  }

  const otherParsed = parseOptionalNonNegative(form.otherFee);
  if (!otherParsed.valid || otherParsed.value > MAX_FEE) {
    issues.push({ code: 'other_fee_invalid', severity: 'error', field: 'otherFee' });
  }

  return issues;
}

export function formatMoney(
  amount: number,
  currency: CurrencyCode,
  asciiSafe = false,
): string {
  const meta = CURRENCY_META[currency];
  const rounded = roundMoney(amount, currency);
  const absVal = Math.abs(rounded);
  const sign = rounded < 0 ? '-' : '';
  const fixed = absVal.toFixed(meta.decimals);
  const parts = fixed.split('.');
  const intFormatted = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const numStr = parts.length > 1 ? `${intFormatted}.${parts[1]}` : intFormatted;
  const sym = asciiSafe ? meta.asciiSymbol : meta.symbol;
  return meta.symbolAfter ? `${sign}${numStr}${sym}` : `${sign}${sym}${numStr}`;
}

export function formatQuantity(qty: number): string {
  if (!Number.isFinite(qty)) return '0';
  const rounded = Math.round(qty * 1000) / 1000;
  const str = String(rounded);
  const parts = str.split('.');
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return parts.join('.');
}

function transliterateForWinAnsi(text: string): string {
  return text
    .replace(/₫/g, 'VND')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/ł/g, 'l')
    .replace(/Ł/g, 'L')
    .replace(/ø/g, 'o')
    .replace(/Ø/g, 'O')
    .replace(/ß/g, 'ss')
    .replace(/€/g, 'EUR ')
    .replace(/£/g, 'GBP ')
    .replace(/¥/g, 'JPY ')
    .replace(/[“”„‟]/g, '"')
    .replace(/[‘’‚‛]/g, "'")
    .replace(/[–—−]/g, '-')
    .replace(/…/g, '...')
    .replace(/•/g, '-')
    .replace(/×/g, 'x')
    .replace(/÷/g, '/')
    .replace(/≈/g, '~')
    .replace(/≤/g, '<=')
    .replace(/≥/g, '>=')
    .replace(/\u00a0/g, ' ')
    .normalize('NFD')
    .replace(/\p{M}/gu, '');
}

/**
 * Strips line breaks and converts text safely into printable WinAnsi characters
 * so pdf-lib standard Helvetica fonts never throw encoding errors.
 */
export function sanitizeWinAnsi(raw: string): string {
  if (!raw) return '';
  const folded = transliterateForWinAnsi(raw).replace(/[\r\n\t]+/g, ' ');
  let out = '';
  for (let i = 0; i < folded.length; i += 1) {
    const code = folded.charCodeAt(i);
    if (code >= 0x20 && code <= 0x7e) {
      out += folded[i];
    } else if (code >= 0xa0 && code <= 0xff) {
      out += folded[i];
    } else {
      out += ' ';
    }
  }
  return out.replace(/\s{2,}/g, ' ').trim();
}

/**
 * Preserves explicit newlines while ensuring every character is WinAnsi-safe.
 */
export function sanitizeWinAnsiMultiline(raw: string): string {
  if (!raw) return '';
  const normalized = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  return normalized
    .split('\n')
    .map((line) => sanitizeWinAnsi(line))
    .join('\n')
    .trim();
}

export function sanitizeOutputFilename(poNumber: string, ext: 'pdf' | 'csv' = 'pdf'): string {
  const cleaned = transliterateForWinAnsi(poNumber)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const suffix = ext === 'csv' ? '-items.csv' : '.pdf';
  return cleaned ? `purchase-order-${cleaned}${suffix}` : `purchase-order${suffix}`;
}

export function csvEscape(raw: string): string {
  const str = String(raw ?? '');
  const trimmedStart = str.trimStart();
  const neutralized =
    trimmedStart.length > 0 && /^[=+\-@\t\r]/.test(trimmedStart) ? `'${str}` : str;
  if (/[",\r\n]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export interface CsvHeaders {
  poNumber: string;
  sku: string;
  description: string;
  unit: string;
  quantity: string;
  unitPrice: string;
  discountPct: string;
  taxable: string;
  lineTotal: string;
  currency: string;
  yes: string;
  no: string;
}

export function buildItemsCsv(
  form: PoForm,
  totals: PoTotals,
  headers: CsvHeaders,
  unitLabels: Record<UnitId, string>,
): string {
  const headerRow = [
    headers.poNumber,
    headers.sku,
    headers.description,
    headers.unit,
    headers.quantity,
    headers.unitPrice,
    headers.discountPct,
    headers.taxable,
    headers.lineTotal,
    headers.currency,
  ]
    .map(csvEscape)
    .join(',');

  const decimals = CURRENCY_META[form.currency].decimals;
  const rows = form.items.map((item, idx) => {
    const computed = totals.lines[idx];
    return [
      form.poNumber.trim(),
      item.sku.trim(),
      item.description.trim(),
      unitLabels[item.unit] ?? item.unit,
      String(computed ? computed.quantity : 0),
      (computed ? computed.unitPrice : 0).toFixed(decimals),
      String(computed ? computed.discountPct : 0),
      item.taxable ? headers.yes : headers.no,
      (computed ? computed.net : 0).toFixed(decimals),
      form.currency,
    ]
      .map(csvEscape)
      .join(',');
  });

  return [headerRow, ...rows].join('\r\n');
}

export interface SummaryLabels {
  docTitle: string;
  poNumberLabel: string;
  issueDateLabel: string;
  deliveryDateLabel: string;
  paymentTermsLabel: string;
  shippingMethodLabel: string;
  incotermsLabel: string;
  buyerHeading: string;
  vendorHeading: string;
  shipToHeading: string;
  sameAsBillTo: string;
  itemsHeading: string;
  skuLabel: string;
  qtyLabel: string;
  unitPriceLabel: string;
  discountLabel: string;
  taxableBadge: string;
  subtotalLabel: string;
  discountTotalLabel: string;
  taxLabel: string;
  shippingFeeLabel: string;
  otherFeeLabel: string;
  grandTotalLabel: string;
  notesHeading: string;
  deliveryNotesHeading: string;
  approvalsHeading: string;
  requestedByLabel: string;
  approvedByLabel: string;
  notProvided: string;
}

export function buildPlainTextSummary(
  form: PoForm,
  totals: PoTotals,
  paymentTermsText: string,
  shippingMethodText: string,
  unitLabels: Record<UnitId, string>,
  labels: SummaryLabels,
): string {
  const money = (v: number) => formatMoney(v, form.currency, false);
  const out: string[] = [];

  out.push(labels.docTitle.toUpperCase());
  out.push(`${labels.poNumberLabel}: ${form.poNumber.trim() || labels.notProvided}`);
  out.push(`${labels.issueDateLabel}: ${form.issueDate.trim() || labels.notProvided}`);
  if (form.deliveryDate.trim()) {
    out.push(`${labels.deliveryDateLabel}: ${form.deliveryDate.trim()}`);
  }
  out.push(`${labels.paymentTermsLabel}: ${paymentTermsText}`);
  out.push(`${labels.shippingMethodLabel}: ${shippingMethodText}`);
  if (form.incoterms !== 'none') {
    out.push(`${labels.incotermsLabel}: ${form.incoterms}`);
  }
  out.push('');

  const formatParty = (p: PartyInfo): string => {
    const parts = [
      p.company.trim() || labels.notProvided,
      p.contactName.trim(),
      p.address.trim(),
      p.cityStateZip.trim(),
      [p.phone.trim(), p.email.trim()].filter(Boolean).join(' | '),
      p.taxId.trim(),
    ].filter(Boolean);
    return parts.join('\n  ');
  };

  out.push(`${labels.buyerHeading}:`);
  out.push(`  ${formatParty(form.buyer)}`);
  out.push('');

  out.push(`${labels.vendorHeading}:`);
  out.push(`  ${formatParty(form.vendor)}`);
  out.push('');

  out.push(`${labels.shipToHeading}:`);
  out.push(
    form.shipToSameAsBillTo
      ? `  ${labels.sameAsBillTo}`
      : `  ${formatParty(form.shipTo)}`,
  );
  out.push('');

  out.push(`${labels.itemsHeading}:`);
  form.items.forEach((item, idx) => {
    const c = totals.lines[idx];
    const skuPart = item.sku.trim() ? `[${item.sku.trim()}] ` : '';
    const discPart = c && c.discountPct > 0 ? ` (-${c.discountPct}% ${labels.discountLabel})` : '';
    const taxPart = item.taxable ? ` [${labels.taxableBadge}]` : '';
    out.push(
      `  ${idx + 1}. ${skuPart}${item.description.trim() || labels.notProvided} — ${formatQuantity(c ? c.quantity : 0)} ${unitLabels[item.unit]} × ${money(c ? c.unitPrice : 0)}${discPart}${taxPart} = ${money(c ? c.net : 0)}`,
    );
  });
  out.push('');

  out.push(`${labels.subtotalLabel}: ${money(totals.grossSubtotal)}`);
  if (totals.discountTotal > 0) {
    out.push(`${labels.discountTotalLabel}: -${money(totals.discountTotal)}`);
  }
  out.push(`${labels.taxLabel} (${totals.taxRatePct}%): ${money(totals.taxAmount)}`);
  if (totals.shippingFee > 0) {
    out.push(`${labels.shippingFeeLabel}: ${money(totals.shippingFee)}`);
  }
  if (totals.otherFee > 0) {
    out.push(`${labels.otherFeeLabel}: ${money(totals.otherFee)}`);
  }
  out.push(`${labels.grandTotalLabel}: ${money(totals.grandTotal)} (${form.currency})`);

  if (form.requestedBy.trim() || form.approvedBy.trim()) {
    out.push('');
    out.push(`${labels.approvalsHeading}:`);
    if (form.requestedBy.trim()) {
      out.push(`  ${labels.requestedByLabel}: ${form.requestedBy.trim()}`);
    }
    if (form.approvedBy.trim()) {
      out.push(`  ${labels.approvedByLabel}: ${form.approvedBy.trim()}`);
    }
  }

  if (form.vendorNotes.trim()) {
    out.push('');
    out.push(`${labels.notesHeading}: ${form.vendorNotes.trim()}`);
  }
  if (form.deliveryInstructions.trim()) {
    out.push('');
    out.push(`${labels.deliveryNotesHeading}: ${form.deliveryInstructions.trim()}`);
  }

  return out.join('\n');
}

export function emptyParty(): PartyInfo {
  return {
    company: '',
    contactName: '',
    address: '',
    cityStateZip: '',
    email: '',
    phone: '',
    taxId: '',
  };
}

export function createEmptyLineItem(id: string): PoLineItem {
  return {
    id,
    sku: '',
    description: '',
    unit: 'ea',
    quantity: '1',
    unitPrice: '0.00',
    discountPct: '0',
    taxable: true,
  };
}

export function addLineItem(items: PoLineItem[], newId: string): PoLineItem[] {
  if (items.length >= MAX_LINE_ITEMS) return items;
  return [...items, createEmptyLineItem(newId)];
}

export function removeLineItem(items: PoLineItem[], id: string): PoLineItem[] {
  return items.filter((item) => item.id !== id);
}

export function moveLineItem(
  items: PoLineItem[],
  index: number,
  direction: 'up' | 'down',
): PoLineItem[] {
  const target = direction === 'up' ? index - 1 : index + 1;
  if (index < 0 || index >= items.length || target < 0 || target >= items.length) {
    return items;
  }
  const next = items.slice();
  const [moved] = next.splice(index, 1);
  next.splice(target, 0, moved);
  return next;
}

export function createBlankForm(): PoForm {
  return {
    poNumber: '',
    issueDate: '2026-10-15',
    deliveryDate: '',
    paymentTerms: 'net_30',
    customPaymentTerms: '',
    currency: 'USD',
    paperSize: 'letter',
    theme: 'navy',
    shippingMethod: 'ground',
    incoterms: 'none',
    buyer: emptyParty(),
    vendor: emptyParty(),
    shipToSameAsBillTo: true,
    shipTo: emptyParty(),
    items: [createEmptyLineItem('row-1')],
    taxRatePct: '0',
    shippingFee: '0',
    otherFee: '0',
    requestedBy: '',
    approvedBy: '',
    department: '',
    vendorNotes: '',
    deliveryInstructions: '',
    termsPreset: 'standard_goods',
    customTerms: '',
  };
}

export function createSampleForm(preset: PresetId = 'it_hardware'): PoForm {
  if (preset === 'packaging_supplies') {
    return {
      poNumber: 'PO-2026-2087',
      issueDate: '2026-10-15',
      deliveryDate: '2026-10-27',
      paymentTerms: 'net_15',
      customPaymentTerms: '',
      currency: 'USD',
      paperSize: 'letter',
      theme: 'forest',
      shippingMethod: 'freight',
      incoterms: 'FOB',
      buyer: {
        company: 'Harbor Roast Coffee Co.',
        contactName: 'Hannah Brooks',
        address: '410 Maritime Way, Bldg B',
        cityStateZip: 'Seattle, WA 98109',
        email: 'purchasing@harborroast.example',
        phone: '(206) 555-0192',
        taxId: 'EIN 91-4820115',
      },
      vendor: {
        company: 'Cascade Eco Packaging',
        contactName: 'Daniel Ortiz',
        address: '1920 Industrial Pkwy',
        cityStateZip: 'Tacoma, WA 98421',
        email: 'orders@cascadeeco.example',
        phone: '(253) 555-0134',
        taxId: 'EIN 94-7731092',
      },
      shipToSameAsBillTo: true,
      shipTo: emptyParty(),
      items: [
        {
          id: 'pkg-1',
          sku: 'BX-121208',
          description: 'Corrugated Shipping Boxes (12x12x8 in, 200# kraft)',
          unit: 'pack',
          quantity: '40',
          unitPrice: '32.50',
          discountPct: '5',
          taxable: false,
        },
        {
          id: 'pkg-2',
          sku: 'TP-KRF-72',
          description: 'Water-Activated Kraft Tape (72 mm x 137 m)',
          unit: 'box',
          quantity: '8',
          unitPrice: '68.00',
          discountPct: '0',
          taxable: false,
        },
        {
          id: 'pkg-3',
          sku: 'VF-BIO-50',
          description: 'Biodegradable Starch Void Fill Bags',
          unit: 'pack',
          quantity: '15',
          unitPrice: '24.00',
          discountPct: '0',
          taxable: false,
        },
        {
          id: 'pkg-4',
          sku: 'LB-THM-46',
          description: 'Thermal Shipping Labels (4x6 in, 1,000/roll)',
          unit: 'box',
          quantity: '6',
          unitPrice: '45.00',
          discountPct: '10',
          taxable: false,
        },
      ],
      taxRatePct: '0',
      shippingFee: '210.00',
      otherFee: '35.00',
      requestedBy: 'Hannah Brooks',
      approvedBy: 'Marcus Nguyen',
      department: 'Fulfillment',
      vendorNotes: 'Resale exemption certificate #WA-RES-88421 on file.',
      deliveryInstructions: 'Deliver to Loading Dock #2 between 07:00 and 15:00. Pallet height max 60 in.',
      termsPreset: 'standard_goods',
      customTerms: '',
    };
  }

  if (preset === 'creative_agency') {
    return {
      poNumber: 'PO-2026-3105',
      issueDate: '2026-10-15',
      deliveryDate: '2026-11-30',
      paymentTerms: 'deposit_50_50',
      customPaymentTerms: '',
      currency: 'EUR',
      paperSize: 'a4',
      theme: 'slate',
      shippingMethod: 'pickup',
      incoterms: 'none',
      buyer: {
        company: 'Linden Mobility GmbH',
        contactName: 'Claire Weber',
        address: 'Torstrasse 118',
        cityStateZip: '10119 Berlin, Germany',
        email: 'finance@lindenmobility.example',
        phone: '+49 30 5550 1820',
        taxId: 'VAT DE321998412',
      },
      vendor: {
        company: 'Studio North Design BV',
        contactName: 'Sven Lindholm',
        address: 'Keizersgracht 402',
        cityStateZip: '1016 GC Amsterdam, NL',
        email: 'billing@studionorth.example',
        phone: '+31 20 555 0144',
        taxId: 'VAT NL854210987B01',
      },
      shipToSameAsBillTo: true,
      shipTo: emptyParty(),
      items: [
        {
          id: 'crt-1',
          sku: 'SVC-DISC',
          description: 'Brand Discovery Workshop & Positioning Deck',
          unit: 'set',
          quantity: '1',
          unitPrice: '2800.00',
          discountPct: '0',
          taxable: false,
        },
        {
          id: 'crt-2',
          sku: 'SVC-ID',
          description: 'Visual Identity System, Logo Suite & Typography',
          unit: 'set',
          quantity: '1',
          unitPrice: '4500.00',
          discountPct: '5',
          taxable: false,
        },
        {
          id: 'crt-3',
          sku: 'SVC-WEB',
          description: 'Marketing Website UI Design (Desktop & Mobile)',
          unit: 'hr',
          quantity: '24',
          unitPrice: '125.00',
          discountPct: '0',
          taxable: false,
        },
      ],
      taxRatePct: '0',
      shippingFee: '0',
      otherFee: '0',
      requestedBy: 'Claire Weber',
      approvedBy: 'Stefan Braun',
      department: 'Brand & Marketing',
      vendorNotes: 'Reverse-charge EU B2B service supply. Reference PO number on both milestone invoices.',
      deliveryInstructions: 'Deliver final Figma source files and SVG/PDF brand guidelines via shared drive.',
      termsPreset: 'services',
      customTerms: '',
    };
  }

  // Default: it_hardware (exact worked example!)
  return {
    poNumber: 'PO-2026-1042',
    issueDate: '2026-10-15',
    deliveryDate: '2026-10-29',
    paymentTerms: 'net_30',
    customPaymentTerms: '',
    currency: 'USD',
    paperSize: 'letter',
    theme: 'navy',
    shippingMethod: 'express',
    incoterms: 'DDP',
    buyer: {
      company: 'Northwind Operations LLC',
      contactName: 'Rachel Kim',
      address: '800 Congress Ave, Suite 1400',
      cityStateZip: 'Austin, TX 78701',
      email: 'ap@northwindops.example',
      phone: '(512) 555-0148',
      taxId: 'EIN 74-3092841',
    },
    vendor: {
      company: 'Meridian Hardware Supply',
      contactName: 'David Patel',
      address: '2450 Zanker Rd',
      cityStateZip: 'San Jose, CA 95131',
      email: 'sales@meridianhw.example',
      phone: '(408) 555-0175',
      taxId: 'EIN 82-6154903',
    },
    shipToSameAsBillTo: false,
    shipTo: {
      company: 'Northwind IT Depot',
      contactName: 'Receiving Desk',
      address: '1215 E Cesar Chavez St, Unit C',
      cityStateZip: 'Austin, TX 78702',
      email: 'receiving@northwindops.example',
      phone: '(512) 555-0199',
      taxId: '',
    },
    items: [
      {
        id: 'hw-1',
        sku: 'LT-14PRO',
        description: '14" Business Laptop (32GB RAM / 1TB SSD)',
        unit: 'ea',
        quantity: '5',
        unitPrice: '1450.00',
        discountPct: '5',
        taxable: true,
      },
      {
        id: 'hw-2',
        sku: 'MON-27UHD',
        description: '27" 4K IPS Ergonomic Monitor',
        unit: 'ea',
        quantity: '10',
        unitPrice: '340.00',
        discountPct: '0',
        taxable: true,
      },
      {
        id: 'hw-3',
        sku: 'DOC-USBC',
        description: 'USB-C Dual-Display Docking Station',
        unit: 'ea',
        quantity: '5',
        unitPrice: '185.00',
        discountPct: '10',
        taxable: true,
      },
      {
        id: 'hw-4',
        sku: 'SVC-IMG',
        description: 'Imaging & Asset Tagging Setup',
        unit: 'hr',
        quantity: '4',
        unitPrice: '95.00',
        discountPct: '0',
        taxable: false,
      },
    ],
    taxRatePct: '8.25',
    shippingFee: '145.00',
    otherFee: '0',
    requestedBy: 'Rachel Kim',
    approvedBy: 'James Okafor',
    department: 'IT Infrastructure',
    vendorNotes: 'Please include serial numbers on packing slip and reference PO-2026-1042 on all invoices.',
    deliveryInstructions: 'Signature required on delivery. Call Receiving Desk 30 minutes prior to arrival.',
    termsPreset: 'standard_goods',
    customTerms: '',
  };
}
