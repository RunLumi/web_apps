export const TEMPLATE_IDS = ['studio_minimal', 'executive_split', 'modern_agency'] as const;
export type TemplateId = (typeof TEMPLATE_IDS)[number];

export const ACCENT_COLOR_IDS = ['slate', 'navy', 'forest', 'burgundy', 'charcoal'] as const;
export type AccentColorId = (typeof ACCENT_COLOR_IDS)[number];

export const PAPER_SIZE_IDS = ['letter', 'a4'] as const;
export type PaperSizeId = (typeof PAPER_SIZE_IDS)[number];

export const CURRENCY_CODES = ['USD', 'EUR', 'GBP', 'VND', 'CAD', 'AUD', 'JPY', 'SGD'] as const;
export type CurrencyCode = (typeof CURRENCY_CODES)[number];

export const UNIT_TYPES = ['hr', 'day', 'milestone', 'fixed', 'page'] as const;
export type UnitType = (typeof UNIT_TYPES)[number];

export const DISCOUNT_MODES = ['percent', 'fixed'] as const;
export type DiscountMode = (typeof DISCOUNT_MODES)[number];

export const VALIDITY_DAYS_OPTIONS = [14, 30, 60] as const;
export type ValidityDays = (typeof VALIDITY_DAYS_OPTIONS)[number];

export const SAMPLE_IDS = ['design_sprint', 'fullstack_mvp', 'brand_identity'] as const;
export type SampleId = (typeof SAMPLE_IDS)[number];

export const MAX_LINE_ITEMS = 25;
export const MAX_MILESTONES = 8;
export const MAX_SHORT_TEXT = 120;
export const MAX_LONG_TEXT = 1200;
export const MAX_QUANTITY = 10_000;
export const MAX_RATE = 1_000_000_000;
export const MAX_TAX_RATE = 50;
export const DRAFT_SCHEMA_VERSION = 1;

export interface AccentPalette {
  id: AccentColorId;
  hex: string;
  tintHex: string;
  rgb: readonly [number, number, number];
  tintRgb: readonly [number, number, number];
}

export const ACCENT_PALETTES: Record<AccentColorId, AccentPalette> = {
  slate: {
    id: 'slate',
    hex: '#334155',
    tintHex: '#f1f5f9',
    rgb: [0.2, 0.255, 0.333],
    tintRgb: [0.945, 0.961, 0.976],
  },
  navy: {
    id: 'navy',
    hex: '#1e3a5f',
    tintHex: '#eef3f8',
    rgb: [0.118, 0.227, 0.373],
    tintRgb: [0.933, 0.953, 0.973],
  },
  forest: {
    id: 'forest',
    hex: '#1f4d3f',
    tintHex: '#eef5f2',
    rgb: [0.122, 0.302, 0.247],
    tintRgb: [0.933, 0.961, 0.949],
  },
  burgundy: {
    id: 'burgundy',
    hex: '#642437',
    tintHex: '#f7eff2',
    rgb: [0.392, 0.141, 0.216],
    tintRgb: [0.969, 0.937, 0.949],
  },
  charcoal: {
    id: 'charcoal',
    hex: '#262626',
    tintHex: '#f4f4f5',
    rgb: [0.149, 0.149, 0.149],
    tintRgb: [0.957, 0.957, 0.961],
  },
};

export interface PaperSpec {
  id: PaperSizeId;
  widthPt: number;
  heightPt: number;
  aspectRatio: string;
}

export const PAPER_SPECS: Record<PaperSizeId, PaperSpec> = {
  letter: { id: 'letter', widthPt: 612, heightPt: 792, aspectRatio: '8.5 / 11' },
  a4: { id: 'a4', widthPt: 595.28, heightPt: 841.89, aspectRatio: '210 / 297' },
};

export interface CurrencySpec {
  code: CurrencyCode;
  decimals: number;
  pdfPrefix: string;
}

export const CURRENCY_SPECS: Record<CurrencyCode, CurrencySpec> = {
  USD: { code: 'USD', decimals: 2, pdfPrefix: '$' },
  EUR: { code: 'EUR', decimals: 2, pdfPrefix: 'EUR ' },
  GBP: { code: 'GBP', decimals: 2, pdfPrefix: 'GBP ' },
  VND: { code: 'VND', decimals: 0, pdfPrefix: 'VND ' },
  CAD: { code: 'CAD', decimals: 2, pdfPrefix: 'CA$' },
  AUD: { code: 'AUD', decimals: 2, pdfPrefix: 'A$' },
  JPY: { code: 'JPY', decimals: 0, pdfPrefix: 'JPY ' },
  SGD: { code: 'SGD', decimals: 2, pdfPrefix: 'S$' },
};

export interface QuoteLineItem {
  id: string;
  title: string;
  description: string;
  quantity: number;
  unit: UnitType;
  unitRate: number;
  discountPct: number;
  taxable: boolean;
  optional: boolean;
}

export interface QuoteMilestone {
  id: string;
  label: string;
  percentage: number;
  dueTrigger: string;
}

export interface QuoteForm {
  templateId: TemplateId;
  accentId: AccentColorId;
  paperSize: PaperSizeId;
  currency: CurrencyCode;
  studioName: string;
  senderName: string;
  senderRole: string;
  senderEmail: string;
  senderPhone: string;
  senderLocation: string;
  senderWebsite: string;
  clientCompany: string;
  clientContact: string;
  clientEmail: string;
  clientAddress: string;
  quoteNumber: string;
  issueDate: string;
  validityDays: ValidityDays;
  projectTitle: string;
  projectSummary: string;
  items: QuoteLineItem[];
  discountMode: DiscountMode;
  discountValue: number;
  taxRatePct: number;
  depositPct: number;
  showMilestones: boolean;
  milestones: QuoteMilestone[];
  scopeExclusions: string;
  termsNotes: string;
  includeAcceptance: boolean;
}

export interface ComputedLineItem {
  item: QuoteLineItem;
  gross: number;
  lineDiscountAmount: number;
  net: number;
}

export interface ComputedMilestone {
  milestone: QuoteMilestone;
  amount: number;
}

export interface QuoteTotals {
  baseLines: ComputedLineItem[];
  optionalLines: ComputedLineItem[];
  baseSubtotal: number;
  taxableBaseSubtotal: number;
  globalDiscountAmount: number;
  discountedBase: number;
  taxableAfterDiscount: number;
  taxAmount: number;
  total: number;
  optionalSubtotal: number;
  optionalTaxEstimate: number;
  optionalTotalWithTax: number;
  totalIfAllOptionalAccepted: number;
  depositAmount: number;
  balanceDue: number;
  milestonePctTotal: number;
  milestonesBalanced: boolean;
  computedMilestones: ComputedMilestone[];
}

export type ValidationCode =
  | 'studio_name_required'
  | 'client_company_required'
  | 'project_title_required'
  | 'issue_date_invalid'
  | 'sender_email_invalid'
  | 'client_email_invalid'
  | 'no_base_items'
  | 'invalid_line_item'
  | 'discount_out_of_range'
  | 'discount_exceeds_subtotal'
  | 'tax_out_of_range'
  | 'deposit_out_of_range'
  | 'milestones_sum_mismatch'
  | 'optional_items_present'
  | 'no_deposit_configured'
  | 'no_terms_provided';

export interface ValidationIssue {
  severity: 'error' | 'warning';
  code: ValidationCode;
}

export interface QuoteDraftEnvelope {
  schema: 'runlumi-freelance-quote';
  version: number;
  exportedAt: string;
  form: QuoteForm;
}

export function roundMoney(value: number, currency: CurrencyCode): number {
  const decimals = CURRENCY_SPECS[currency].decimals;
  const factor = Math.pow(10, decimals);
  const rounded = Math.round((value + Number.EPSILON) * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function formatMoneyForPdf(amount: number, currency: CurrencyCode): string {
  const spec = CURRENCY_SPECS[currency];
  const rounded = roundMoney(amount, currency);
  const abs = Math.abs(rounded);
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: spec.decimals,
    maximumFractionDigits: spec.decimals,
  }).format(abs);
  return `${rounded < 0 ? '-' : ''}${spec.pdfPrefix}${formatted}`;
}

export function formatMoneyDisplay(
  amount: number,
  currency: CurrencyCode,
  localeCode: string,
): string {
  const spec = CURRENCY_SPECS[currency];
  const rounded = roundMoney(amount, currency);
  return new Intl.NumberFormat(localeCode, {
    style: 'currency',
    currency,
    minimumFractionDigits: spec.decimals,
    maximumFractionDigits: spec.decimals,
  }).format(rounded);
}

export function formatTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : match,
  );
}

export function isValidIsoDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1970 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return false;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year && dt.getUTCMonth() === month - 1 && dt.getUTCDate() === day
  );
}

export function calculateExpiryDate(issueDate: string, validityDays: number): string {
  if (!isValidIsoDate(issueDate)) return '';
  const [y, m, d] = issueDate.trim().split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + Math.max(0, Math.round(validityDays))));
  const yyyy = String(dt.getUTCFullYear()).padStart(4, '0');
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function isValidEmail(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (trimmed.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
}

export function sanitizeOutputBasename(raw: string): string {
  const cleaned = sanitizeWinAnsi(raw)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return cleaned || 'freelance-quote';
}

const VIETNAMESE_MAP: Record<string, string> = {
  à: 'a', á: 'a', ả: 'a', ã: 'a', ạ: 'a',
  ă: 'a', ằ: 'a', ắ: 'a', ẳ: 'a', ẵ: 'a', ặ: 'a',
  â: 'a', ầ: 'a', ấ: 'a', ẩ: 'a', ẫ: 'a', ậ: 'a',
  è: 'e', é: 'e', ẻ: 'e', ẽ: 'e', ẹ: 'e',
  ê: 'e', ề: 'e', ế: 'e', ể: 'e', ễ: 'e', ệ: 'e',
  ì: 'i', í: 'i', ỉ: 'i', ĩ: 'i', ị: 'i',
  ò: 'o', ó: 'o', ỏ: 'o', õ: 'o', ọ: 'o',
  ô: 'o', ồ: 'o', ố: 'o', ổ: 'o', ỗ: 'o', ộ: 'o',
  ơ: 'o', ờ: 'o', ớ: 'o', ở: 'o', ỡ: 'o', ợ: 'o',
  ù: 'u', ú: 'u', ủ: 'u', ũ: 'u', ụ: 'u',
  ư: 'u', ừ: 'u', ứ: 'u', ử: 'u', ữ: 'u', ự: 'u',
  ỳ: 'y', ý: 'y', ỷ: 'y', ỹ: 'y', ỵ: 'y',
  đ: 'd', Đ: 'D',
};

function normalizeCharsToWinAnsi(text: string): string {
  let out = '';
  const replaced = text
    .replace(/[\u2018\u2019\u2032]/g, "'")
    .replace(/[\u201C\u201D\u2033]/g, '"')
    .replace(/[\u2013\u2014\u2212]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/[\u00A0\u2007\u202F]/g, ' ')
    .replace(/\u2022/g, '-')
    .replace(/\u20AB/g, 'VND')
    .replace(/\u20AC/g, 'EUR');

  for (const ch of replaced) {
    if (VIETNAMESE_MAP[ch]) {
      out += VIETNAMESE_MAP[ch];
      continue;
    }
    const lower = ch.toLowerCase();
    if (VIETNAMESE_MAP[lower] && ch !== lower) {
      out += VIETNAMESE_MAP[lower].toUpperCase();
      continue;
    }
    const code = ch.codePointAt(0) ?? 0;
    if (code >= 0x20 && code <= 0x7e) {
      out += ch;
      continue;
    }
    // Try NFD stripping for other accented Latin characters
    const stripped = ch.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (stripped && [...stripped].every((c) => (c.codePointAt(0) ?? 0) >= 0x20 && (c.codePointAt(0) ?? 0) <= 0x7e)) {
      out += stripped;
      continue;
    }
    if (code >= 0xa1 && code <= 0xff) {
      out += ch;
    }
  }
  return out;
}

export function sanitizeWinAnsi(raw: string): string {
  return normalizeCharsToWinAnsi(raw.replace(/[\r\n\t]+/g, ' '))
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function sanitizeWinAnsiMultiline(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((line) => normalizeCharsToWinAnsi(line.replace(/\t/g, ' ')).trimEnd())
    .join('\n')
    .trim();
}

function clamp(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

export function calculateQuoteTotals(form: QuoteForm): QuoteTotals {
  const currency = form.currency;
  const baseLines: ComputedLineItem[] = [];
  const optionalLines: ComputedLineItem[] = [];

  for (const item of form.items) {
    const qty = Math.max(0, Number.isFinite(item.quantity) ? item.quantity : 0);
    const rate = Math.max(0, Number.isFinite(item.unitRate) ? item.unitRate : 0);
    const discPct = clamp(item.discountPct, 0, 100);
    const gross = roundMoney(qty * rate, currency);
    const lineDiscountAmount = roundMoney(gross * (discPct / 100), currency);
    const net = roundMoney(Math.max(0, gross - lineDiscountAmount), currency);
    const computed: ComputedLineItem = { item, gross, lineDiscountAmount, net };
    if (item.optional) {
      optionalLines.push(computed);
    } else {
      baseLines.push(computed);
    }
  }

  const baseSubtotal = roundMoney(
    baseLines.reduce((sum, l) => sum + l.net, 0),
    currency,
  );
  const taxableBaseSubtotal = roundMoney(
    baseLines.reduce((sum, l) => sum + (l.item.taxable ? l.net : 0), 0),
    currency,
  );

  const safeDiscountVal = Math.max(0, Number.isFinite(form.discountValue) ? form.discountValue : 0);
  const rawGlobalDiscount =
    form.discountMode === 'percent'
      ? baseSubtotal * (clamp(safeDiscountVal, 0, 100) / 100)
      : Math.min(baseSubtotal, safeDiscountVal);
  const globalDiscountAmount = roundMoney(rawGlobalDiscount, currency);
  const discountedBase = roundMoney(Math.max(0, baseSubtotal - globalDiscountAmount), currency);

  const discountRatio = baseSubtotal > 0 ? discountedBase / baseSubtotal : 0;
  const taxableAfterDiscount = roundMoney(taxableBaseSubtotal * discountRatio, currency);
  const taxRatePct = clamp(form.taxRatePct, 0, MAX_TAX_RATE);
  const taxAmount = roundMoney(taxableAfterDiscount * (taxRatePct / 100), currency);
  const total = roundMoney(discountedBase + taxAmount, currency);

  const optionalSubtotal = roundMoney(
    optionalLines.reduce((sum, l) => sum + l.net, 0),
    currency,
  );
  const optionalTaxable = roundMoney(
    optionalLines.reduce((sum, l) => sum + (l.item.taxable ? l.net : 0), 0),
    currency,
  );
  const optionalTaxEstimate = roundMoney(optionalTaxable * (taxRatePct / 100), currency);
  const optionalTotalWithTax = roundMoney(optionalSubtotal + optionalTaxEstimate, currency);
  const totalIfAllOptionalAccepted = roundMoney(total + optionalTotalWithTax, currency);

  const depositPct = clamp(form.depositPct, 0, 100);
  const depositAmount = roundMoney(total * (depositPct / 100), currency);
  const balanceDue = roundMoney(Math.max(0, total - depositAmount), currency);

  const milestonePctTotal = roundMoney(
    form.milestones.reduce(
      (sum, m) => sum + (Number.isFinite(m.percentage) ? Math.max(0, m.percentage) : 0),
      0,
    ),
    'USD',
  );
  const milestonesBalanced =
    form.milestones.length === 0 || Math.abs(milestonePctTotal - 100) < 0.01;

  let runningAllocated = 0;
  const computedMilestones: ComputedMilestone[] = form.milestones.map((milestone, idx) => {
    const pct = Math.max(0, Number.isFinite(milestone.percentage) ? milestone.percentage : 0);
    const isLast = idx === form.milestones.length - 1;
    let amount: number;
    if (milestonesBalanced && isLast) {
      amount = roundMoney(Math.max(0, total - runningAllocated), currency);
    } else {
      amount = roundMoney(total * (pct / 100), currency);
    }
    runningAllocated = roundMoney(runningAllocated + amount, currency);
    return { milestone, amount };
  });

  return {
    baseLines,
    optionalLines,
    baseSubtotal,
    taxableBaseSubtotal,
    globalDiscountAmount,
    discountedBase,
    taxableAfterDiscount,
    taxAmount,
    total,
    optionalSubtotal,
    optionalTaxEstimate,
    optionalTotalWithTax,
    totalIfAllOptionalAccepted,
    depositAmount,
    balanceDue,
    milestonePctTotal,
    milestonesBalanced,
    computedMilestones,
  };
}

export function validateQuote(form: QuoteForm, totals: QuoteTotals): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (!form.studioName.trim()) {
    issues.push({ severity: 'error', code: 'studio_name_required' });
  }
  if (!form.clientCompany.trim()) {
    issues.push({ severity: 'error', code: 'client_company_required' });
  }
  if (!form.projectTitle.trim()) {
    issues.push({ severity: 'error', code: 'project_title_required' });
  }
  if (!isValidIsoDate(form.issueDate)) {
    issues.push({ severity: 'error', code: 'issue_date_invalid' });
  }
  if (!isValidEmail(form.senderEmail)) {
    issues.push({ severity: 'error', code: 'sender_email_invalid' });
  }
  if (!isValidEmail(form.clientEmail)) {
    issues.push({ severity: 'error', code: 'client_email_invalid' });
  }

  const baseCount = form.items.filter((i) => !i.optional).length;
  if (baseCount === 0) {
    issues.push({ severity: 'error', code: 'no_base_items' });
  }

  const hasInvalidItem = form.items.some(
    (item) =>
      !item.title.trim() ||
      !Number.isFinite(item.quantity) ||
      item.quantity <= 0 ||
      item.quantity > MAX_QUANTITY ||
      !Number.isFinite(item.unitRate) ||
      item.unitRate < 0 ||
      item.unitRate > MAX_RATE ||
      !Number.isFinite(item.discountPct) ||
      item.discountPct < 0 ||
      item.discountPct > 100,
  );
  if (hasInvalidItem) {
    issues.push({ severity: 'error', code: 'invalid_line_item' });
  }

  if (!Number.isFinite(form.discountValue) || form.discountValue < 0) {
    issues.push({ severity: 'error', code: 'discount_out_of_range' });
  } else if (form.discountMode === 'percent' && form.discountValue > 100) {
    issues.push({ severity: 'error', code: 'discount_out_of_range' });
  } else if (form.discountMode === 'fixed' && form.discountValue > totals.baseSubtotal && totals.baseSubtotal > 0) {
    issues.push({ severity: 'error', code: 'discount_exceeds_subtotal' });
  }

  if (!Number.isFinite(form.taxRatePct) || form.taxRatePct < 0 || form.taxRatePct > MAX_TAX_RATE) {
    issues.push({ severity: 'error', code: 'tax_out_of_range' });
  }

  if (!Number.isFinite(form.depositPct) || form.depositPct < 0 || form.depositPct > 100) {
    issues.push({ severity: 'error', code: 'deposit_out_of_range' });
  }

  if (form.showMilestones && form.milestones.length > 0 && !totals.milestonesBalanced) {
    issues.push({ severity: 'error', code: 'milestones_sum_mismatch' });
  }

  if (totals.optionalLines.length > 0) {
    issues.push({ severity: 'warning', code: 'optional_items_present' });
  }
  if (form.depositPct === 0 && totals.total > 0) {
    issues.push({ severity: 'warning', code: 'no_deposit_configured' });
  }
  if (!form.termsNotes.trim() && !form.scopeExclusions.trim()) {
    issues.push({ severity: 'warning', code: 'no_terms_provided' });
  }

  return issues;
}

export function buildSenderContactItems(form: QuoteForm): string[] {
  return [
    form.senderEmail.trim(),
    form.senderPhone.trim(),
    form.senderLocation.trim(),
    form.senderWebsite.trim(),
  ].filter(Boolean);
}

export function reorderList<T>(list: readonly T[], index: number, direction: -1 | 1): T[] {
  const target = index + direction;
  if (index < 0 || index >= list.length || target < 0 || target >= list.length) {
    return [...list];
  }
  const next = [...list];
  const [moved] = next.splice(index, 1);
  next.splice(target, 0, moved);
  return next;
}

export function buildPlainTextSummary(
  form: QuoteForm,
  totals: QuoteTotals,
  labels: {
    quoteHeading: string;
    quoteNo: string;
    issued: string;
    validUntil: string;
    preparedFor: string;
    from: string;
    baseScope: string;
    optionalAddons: string;
    subtotal: string;
    discount: string;
    tax: string;
    total: string;
    deposit: string;
    balance: string;
    optionalTotal: string;
    combinedTotal: string;
    milestonesHeading: string;
    exclusionsHeading: string;
    termsHeading: string;
    unitLabels: Record<UnitType, string>;
  },
  localeCode: string,
): string {
  const money = (v: number) => formatMoneyDisplay(v, form.currency, localeCode);
  const expiry = calculateExpiryDate(form.issueDate, form.validityDays);
  const lines: string[] = [
    `${labels.quoteHeading}: ${form.projectTitle || '-'}`,
    `${labels.quoteNo}: ${form.quoteNumber || '-'} | ${labels.issued}: ${form.issueDate} | ${labels.validUntil}: ${expiry || '-'}`,
    `${labels.from}: ${[form.studioName, form.senderName, form.senderEmail].filter(Boolean).join(' · ')}`,
    `${labels.preparedFor}: ${[form.clientCompany, form.clientContact, form.clientEmail].filter(Boolean).join(' · ')}`,
    '',
    labels.baseScope,
  ];

  for (const line of totals.baseLines) {
    const unitLabel = labels.unitLabels[line.item.unit];
    const discNote = line.item.discountPct > 0 ? ` (-${line.item.discountPct}%)` : '';
    lines.push(
      `- ${line.item.title}: ${line.item.quantity} ${unitLabel} x ${money(line.item.unitRate)}${discNote} = ${money(line.net)}`,
    );
  }

  lines.push('');
  lines.push(`${labels.subtotal}: ${money(totals.baseSubtotal)}`);
  if (totals.globalDiscountAmount > 0) {
    lines.push(`${labels.discount}: -${money(totals.globalDiscountAmount)}`);
  }
  if (form.taxRatePct > 0) {
    lines.push(`${labels.tax} (${form.taxRatePct}%): ${money(totals.taxAmount)}`);
  }
  lines.push(`${labels.total}: ${money(totals.total)}`);
  if (form.depositPct > 0) {
    lines.push(`${labels.deposit} (${form.depositPct}%): ${money(totals.depositAmount)}`);
    lines.push(`${labels.balance}: ${money(totals.balanceDue)}`);
  }

  if (totals.optionalLines.length > 0) {
    lines.push('');
    lines.push(labels.optionalAddons);
    for (const line of totals.optionalLines) {
      const unitLabel = labels.unitLabels[line.item.unit];
      lines.push(
        `- [+] ${line.item.title}: ${line.item.quantity} ${unitLabel} x ${money(line.item.unitRate)} = ${money(line.net)}`,
      );
    }
    lines.push(`${labels.optionalTotal}: ${money(totals.optionalTotalWithTax)}`);
    lines.push(`${labels.combinedTotal}: ${money(totals.totalIfAllOptionalAccepted)}`);
  }

  if (form.showMilestones && form.milestones.length > 0) {
    lines.push('');
    lines.push(labels.milestonesHeading);
    for (const cm of totals.computedMilestones) {
      lines.push(
        `- ${cm.milestone.label} (${cm.milestone.percentage}%): ${money(cm.amount)}${cm.milestone.dueTrigger ? ` — ${cm.milestone.dueTrigger}` : ''}`,
      );
    }
  }

  if (form.scopeExclusions.trim()) {
    lines.push('');
    lines.push(labels.exclusionsHeading);
    lines.push(form.scopeExclusions.trim());
  }

  if (form.termsNotes.trim()) {
    lines.push('');
    lines.push(labels.termsHeading);
    lines.push(form.termsNotes.trim());
  }

  return lines.join('\n');
}

export function createSampleQuote(sampleId: SampleId): QuoteForm {
  if (sampleId === 'design_sprint') {
    return {
      templateId: 'studio_minimal',
      accentId: 'navy',
      paperSize: 'letter',
      currency: 'USD',
      studioName: 'Northstar Product Studio',
      senderName: 'Maya Lin',
      senderRole: 'Principal Product Designer',
      senderEmail: 'studio@northstar.local',
      senderPhone: '+1 (555) 014-8820',
      senderLocation: 'Seattle, WA',
      senderWebsite: 'northstar.local',
      clientCompany: 'Harbor Logistics',
      clientContact: 'Daniel Brooks',
      clientEmail: 'ops@harborlogistics.local',
      clientAddress: '210 Maritime Way, Portland, OR 97209',
      quoteNumber: 'Q-2026-041',
      issueDate: '2026-04-15',
      validityDays: 30,
      projectTitle: 'Freight Dispatch Portal Design Sprint',
      projectSummary:
        'A focused 3-week UX and interface sprint to redesign Harbor Logistics dispatch workflows, reduce booking clicks, and deliver an engineering-ready Figma prototype.',
      items: [
        {
          id: 'ds-1',
          title: 'Discovery & Stakeholder Workshop',
          description: 'Two 90-minute alignment sessions, workflow audit, and prioritized sprint brief.',
          quantity: 1,
          unit: 'fixed',
          unitRate: 2000,
          discountPct: 0,
          taxable: true,
          optional: false,
        },
        {
          id: 'ds-2',
          title: 'UX Flows & Interactive Wireframes',
          description: 'Core dispatch queue, carrier assignment, and exception handling flows.',
          quantity: 16,
          unit: 'hr',
          unitRate: 150,
          discountPct: 0,
          taxable: true,
          optional: false,
        },
        {
          id: 'ds-3',
          title: 'High-Fidelity Figma Prototype',
          description: 'Responsive desktop views, component states, and clickable review prototype.',
          quantity: 20,
          unit: 'hr',
          unitRate: 150,
          discountPct: 10,
          taxable: true,
          optional: false,
        },
        {
          id: 'ds-4',
          title: 'Usability Testing Stipends (Pass-Through)',
          description: 'Direct participant honoraria for 5 moderated dispatcher sessions (non-taxable).',
          quantity: 1,
          unit: 'fixed',
          unitRate: 400,
          discountPct: 0,
          taxable: false,
          optional: false,
        },
        {
          id: 'ds-5',
          title: 'Design System Token Kit',
          description: 'Figma variables, spacing/color tokens, and dark-mode palette documentation.',
          quantity: 1,
          unit: 'fixed',
          unitRate: 1800,
          discountPct: 0,
          taxable: true,
          optional: true,
        },
        {
          id: 'ds-6',
          title: 'Developer Handoff QA Support',
          description: 'Post-sprint design reviews and staging polish checks with frontend team.',
          quantity: 8,
          unit: 'hr',
          unitRate: 150,
          discountPct: 0,
          taxable: true,
          optional: true,
        },
      ],
      discountMode: 'percent',
      discountValue: 10,
      taxRatePct: 8,
      depositPct: 50,
      showMilestones: true,
      milestones: [
        { id: 'ms-1', label: 'Kickoff Deposit', percentage: 50, dueTrigger: 'Upon quote acceptance' },
        { id: 'ms-2', label: 'Prototype Draft Review', percentage: 25, dueTrigger: 'End of Week 2' },
        { id: 'ms-3', label: 'Final Launch & Handoff', percentage: 25, dueTrigger: 'Final Figma delivery' },
      ],
      scopeExclusions:
        'Production frontend/backend coding, custom illustration, copywriting for marketing pages, and third-party software licenses are outside this estimate.',
      termsNotes:
        'Includes two consolidated revision rounds per milestone. Additional hours beyond approved scope are billed at $150/hr with prior written approval. Final IP transfers upon full payment.',
      includeAcceptance: true,
    };
  }

  if (sampleId === 'fullstack_mvp') {
    return {
      templateId: 'executive_split',
      accentId: 'forest',
      paperSize: 'a4',
      currency: 'EUR',
      studioName: 'Kestrel Digital Craft',
      senderName: 'Lukas Meyer',
      senderRole: 'Lead Full-Stack Engineer',
      senderEmail: 'hello@kestreldigital.local',
      senderPhone: '+49 30 5550 1920',
      senderLocation: 'Berlin, Germany',
      senderWebsite: 'kestreldigital.local',
      clientCompany: 'Brightline Health GmbH',
      clientContact: 'Hannah Keller',
      clientEmail: 'product@brightline.local',
      clientAddress: 'Torstrasse 88, 10119 Berlin',
      quoteNumber: 'Q-2026-082',
      issueDate: '2026-05-04',
      validityDays: 30,
      projectTitle: 'Patient Onboarding Web App MVP',
      projectSummary:
        'Design, engineering, and cloud deployment of a responsive web MVP for intake questionnaires, appointment booking, and clinic staff triage dashboards.',
      items: [
        {
          id: 'fs-1',
          title: 'Technical Architecture & Data Model',
          description: 'API contract, role-based access design, database schema, and staging pipeline.',
          quantity: 1,
          unit: 'milestone',
          unitRate: 2400,
          discountPct: 0,
          taxable: true,
          optional: false,
        },
        {
          id: 'fs-2',
          title: 'Frontend App & Intake Forms',
          description: 'Accessible React/TypeScript client portal with validation and multi-step progress.',
          quantity: 12,
          unit: 'day',
          unitRate: 650,
          discountPct: 0,
          taxable: true,
          optional: false,
        },
        {
          id: 'fs-3',
          title: 'Backend API & Staff Triage View',
          description: 'REST endpoints, audit logs, email notifications, and CSV export tooling.',
          quantity: 10,
          unit: 'day',
          unitRate: 680,
          discountPct: 5,
          taxable: true,
          optional: false,
        },
        {
          id: 'fs-4',
          title: 'Automated E2E Test Suite',
          description: 'Playwright coverage for onboarding, scheduling, and role permissions.',
          quantity: 4,
          unit: 'day',
          unitRate: 600,
          discountPct: 0,
          taxable: true,
          optional: true,
        },
        {
          id: 'fs-5',
          title: '30-Day Post-Launch Retainer',
          description: 'Priority bug fixes, dependency monitoring, and minor copy updates.',
          quantity: 1,
          unit: 'fixed',
          unitRate: 1800,
          discountPct: 0,
          taxable: true,
          optional: true,
        },
      ],
      discountMode: 'fixed',
      discountValue: 660,
      taxRatePct: 19,
      depositPct: 40,
      showMilestones: true,
      milestones: [
        { id: 'fm-1', label: 'Architecture Sign-off', percentage: 40, dueTrigger: 'Contract signing' },
        { id: 'fm-2', label: 'Beta Staging Release', percentage: 30, dueTrigger: 'Week 4 demo' },
        { id: 'fm-3', label: 'Production Launch', percentage: 30, dueTrigger: 'Go-live acceptance' },
      ],
      scopeExclusions:
        'Cloud hosting fees, SMS gateway charges, formal security penetration testing, and legal privacy policy drafting are billed directly to the client.',
      termsNotes:
        'Invoices due Net 14 days from issue. Estimated timeline is 6 weeks starting upon kickoff deposit and receipt of final brand assets.',
      includeAcceptance: true,
    };
  }

  return {
    templateId: 'modern_agency',
    accentId: 'burgundy',
    paperSize: 'letter',
    currency: 'GBP',
    studioName: 'Paper & Grain Studio',
    senderName: 'Clara Bennett',
    senderRole: 'Creative Director',
    senderEmail: 'hello@paperandgrain.local',
    senderPhone: '+44 20 7946 0412',
    senderLocation: 'Bristol, UK',
    senderWebsite: 'paperandgrain.local',
    clientCompany: 'Cinder Coffee Roasters',
    clientContact: 'Owen Patel',
    clientEmail: 'founders@cindercoffee.local',
    clientAddress: '14 Redcliffe Parade, Bristol BS1 6SW',
    quoteNumber: 'Q-2026-109',
    issueDate: '2026-06-01',
    validityDays: 14,
    projectTitle: 'Brand Identity & Packaging Refresh',
    projectSummary:
      'Complete visual identity refresh spanning primary/secondary marks, typography pairing, 3 coffee bag layouts, and a concise brand usage guide.',
    items: [
      {
        id: 'bi-1',
        title: 'Brand Strategy & Moodboards',
        description: 'Positioning workshop and two visual direction boards with typographic pairings.',
        quantity: 1,
        unit: 'milestone',
        unitRate: 1200,
        discountPct: 0,
        taxable: true,
        optional: false,
      },
      {
        id: 'bi-2',
        title: 'Logo Suite & Color System',
        description: 'Primary wordmark, stacked badge, monogram icon, and print/digital color specs.',
        quantity: 1,
        unit: 'fixed',
        unitRate: 2400,
        discountPct: 0,
        taxable: true,
        optional: false,
      },
      {
        id: 'bi-3',
        title: 'Retail Bag Packaging Designs',
        description: 'Print-ready dielines for 3 flagship single-origin 250g coffee pouches.',
        quantity: 3,
        unit: 'page',
        unitRate: 550,
        discountPct: 0,
        taxable: true,
        optional: false,
      },
      {
        id: 'bi-4',
        title: 'Brand Guidelines Book (PDF)',
        description: '20-page reference manual covering logo clearspace, type hierarchy, and photo tone.',
        quantity: 1,
        unit: 'fixed',
        unitRate: 950,
        discountPct: 0,
        taxable: true,
        optional: false,
      },
      {
        id: 'bi-5',
        title: 'Wholesale Pitch Deck Template',
        description: '10 editable slide layouts built for cafes and stockists.',
        quantity: 1,
        unit: 'fixed',
        unitRate: 850,
        discountPct: 0,
        taxable: true,
        optional: true,
      },
    ],
    discountMode: 'percent',
    discountValue: 0,
    taxRatePct: 20,
    depositPct: 50,
    showMilestones: true,
    milestones: [
      { id: 'bm-1', label: 'Booking Deposit', percentage: 50, dueTrigger: 'To reserve studio dates' },
      { id: 'bm-2', label: 'Final Asset Release', percentage: 50, dueTrigger: 'Prior to master file handoff' },
    ],
    scopeExclusions:
      'Commercial font licensing, physical printing runs, photography shoots, and trademark registration fees are excluded.',
    termsNotes:
      'Two refinement rounds included on the selected concept. Rush turnaround (<5 business days) carries a 25% surcharge if requested after kickoff.',
    includeAcceptance: true,
  };
}

export function createEmptyQuote(todayIso = '2026-04-15'): QuoteForm {
  const validDate = isValidIsoDate(todayIso) ? todayIso : '2026-04-15';
  return {
    templateId: 'studio_minimal',
    accentId: 'slate',
    paperSize: 'letter',
    currency: 'USD',
    studioName: '',
    senderName: '',
    senderRole: '',
    senderEmail: '',
    senderPhone: '',
    senderLocation: '',
    senderWebsite: '',
    clientCompany: '',
    clientContact: '',
    clientEmail: '',
    clientAddress: '',
    quoteNumber: 'Q-2026-001',
    issueDate: validDate,
    validityDays: 30,
    projectTitle: '',
    projectSummary: '',
    items: [
      {
        id: 'item-1',
        title: '',
        description: '',
        quantity: 1,
        unit: 'fixed',
        unitRate: 0,
        discountPct: 0,
        taxable: true,
        optional: false,
      },
    ],
    discountMode: 'percent',
    discountValue: 0,
    taxRatePct: 0,
    depositPct: 50,
    showMilestones: true,
    milestones: [
      { id: 'm-1', label: 'Deposit', percentage: 50, dueTrigger: '' },
      { id: 'm-2', label: 'Final Delivery', percentage: 50, dueTrigger: '' },
    ],
    scopeExclusions: '',
    termsNotes: '',
    includeAcceptance: true,
  };
}

export function serializeQuoteDraft(form: QuoteForm): string {
  const envelope: QuoteDraftEnvelope = {
    schema: 'runlumi-freelance-quote',
    version: DRAFT_SCHEMA_VERSION,
    exportedAt: new Date().toISOString().slice(0, 10),
    form,
  };
  return JSON.stringify(envelope, null, 2);
}

function asString(v: unknown, maxLen: number, fallback = ''): string {
  return typeof v === 'string' ? v.slice(0, maxLen) : fallback;
}

function asFiniteNumber(v: unknown, min: number, max: number, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? clamp(v, min, max) : fallback;
}

function asEnum<T extends string>(v: unknown, allowed: readonly T[], fallback: T): T {
  return typeof v === 'string' && (allowed as readonly string[]).includes(v)
    ? (v as T)
    : fallback;
}

export function parseQuoteDraft(
  rawJson: string,
): { ok: true; form: QuoteForm } | { ok: false; error: 'invalid_json' | 'invalid_schema' } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'invalid_json' };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'invalid_schema' };
  }
  const obj = parsed as Record<string, unknown>;
  const candidate =
    obj.schema === 'runlumi-freelance-quote' && obj.form && typeof obj.form === 'object'
      ? (obj.form as Record<string, unknown>)
      : null;

  if (!candidate) {
    return { ok: false, error: 'invalid_schema' };
  }

  const rawItems = Array.isArray(candidate.items) ? candidate.items.slice(0, MAX_LINE_ITEMS) : [];
  const items: QuoteLineItem[] = rawItems
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
    .map((entry, idx) => ({
      id: asString(entry.id, 40, `imp-item-${idx + 1}`),
      title: asString(entry.title, MAX_SHORT_TEXT),
      description: asString(entry.description, MAX_LONG_TEXT),
      quantity: asFiniteNumber(entry.quantity, 0, MAX_QUANTITY, 1),
      unit: asEnum(entry.unit, UNIT_TYPES, 'fixed'),
      unitRate: asFiniteNumber(entry.unitRate, 0, MAX_RATE, 0),
      discountPct: asFiniteNumber(entry.discountPct, 0, 100, 0),
      taxable: typeof entry.taxable === 'boolean' ? entry.taxable : true,
      optional: typeof entry.optional === 'boolean' ? entry.optional : false,
    }));

  const rawMilestones = Array.isArray(candidate.milestones)
    ? candidate.milestones.slice(0, MAX_MILESTONES)
    : [];
  const milestones: QuoteMilestone[] = rawMilestones
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
    .map((entry, idx) => ({
      id: asString(entry.id, 40, `imp-ms-${idx + 1}`),
      label: asString(entry.label, MAX_SHORT_TEXT),
      percentage: asFiniteNumber(entry.percentage, 0, 100, 0),
      dueTrigger: asString(entry.dueTrigger, MAX_SHORT_TEXT),
    }));

  const rawValidity = candidate.validityDays;
  const validityDays: ValidityDays =
    rawValidity === 14 || rawValidity === 30 || rawValidity === 60 ? rawValidity : 30;

  const issueDateStr = asString(candidate.issueDate, 10, '2026-04-15');

  return {
    ok: true,
    form: {
      templateId: asEnum(candidate.templateId, TEMPLATE_IDS, 'studio_minimal'),
      accentId: asEnum(candidate.accentId, ACCENT_COLOR_IDS, 'navy'),
      paperSize: asEnum(candidate.paperSize, PAPER_SIZE_IDS, 'letter'),
      currency: asEnum(candidate.currency, CURRENCY_CODES, 'USD'),
      studioName: asString(candidate.studioName, MAX_SHORT_TEXT),
      senderName: asString(candidate.senderName, MAX_SHORT_TEXT),
      senderRole: asString(candidate.senderRole, MAX_SHORT_TEXT),
      senderEmail: asString(candidate.senderEmail, MAX_SHORT_TEXT),
      senderPhone: asString(candidate.senderPhone, MAX_SHORT_TEXT),
      senderLocation: asString(candidate.senderLocation, MAX_SHORT_TEXT),
      senderWebsite: asString(candidate.senderWebsite, MAX_SHORT_TEXT),
      clientCompany: asString(candidate.clientCompany, MAX_SHORT_TEXT),
      clientContact: asString(candidate.clientContact, MAX_SHORT_TEXT),
      clientEmail: asString(candidate.clientEmail, MAX_SHORT_TEXT),
      clientAddress: asString(candidate.clientAddress, MAX_LONG_TEXT),
      quoteNumber: asString(candidate.quoteNumber, 40),
      issueDate: isValidIsoDate(issueDateStr) ? issueDateStr : '2026-04-15',
      validityDays,
      projectTitle: asString(candidate.projectTitle, MAX_SHORT_TEXT),
      projectSummary: asString(candidate.projectSummary, MAX_LONG_TEXT),
      items,
      discountMode: asEnum(candidate.discountMode, DISCOUNT_MODES, 'percent'),
      discountValue: asFiniteNumber(candidate.discountValue, 0, MAX_RATE, 0),
      taxRatePct: asFiniteNumber(candidate.taxRatePct, 0, MAX_TAX_RATE, 0),
      depositPct: asFiniteNumber(candidate.depositPct, 0, 100, 0),
      showMilestones: typeof candidate.showMilestones === 'boolean' ? candidate.showMilestones : true,
      milestones,
      scopeExclusions: asString(candidate.scopeExclusions, MAX_LONG_TEXT),
      termsNotes: asString(candidate.termsNotes, MAX_LONG_TEXT),
      includeAcceptance:
        typeof candidate.includeAcceptance === 'boolean' ? candidate.includeAcceptance : true,
    },
  };
}
