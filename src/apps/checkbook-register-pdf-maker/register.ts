export type RegisterMode = 'register' | 'blank';

export type BlankTemplateId =
  | 'classic_checkbook'
  | 'compact_pocket'
  | 'monthly_budget'
  | 'business_expense';

export type RowHeightId = 'compact' | 'standard' | 'large';

export type ThemeId = 'ledger_green' | 'slate_blue' | 'crisp_mono' | 'warm_charcoal';

export type PaperSizeId = 'letter' | 'a4';

export type OrientationId = 'portrait' | 'landscape';

export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'CAD' | 'AUD' | 'JPY' | 'VND';

export type CategoryId =
  | 'income'
  | 'housing'
  | 'groceries'
  | 'utilities'
  | 'transportation'
  | 'dining'
  | 'healthcare'
  | 'savings'
  | 'subscriptions'
  | 'other';

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface ThemePalette {
  id: ThemeId;
  accentHex: string;
  accentDarkHex: string;
  tintHex: string;
  zebraHex: string;
  borderHex: string;
  accentRgb: RgbColor;
  accentDarkRgb: RgbColor;
  tintRgb: RgbColor;
  zebraRgb: RgbColor;
  borderRgb: RgbColor;
}

export interface PaperDimensions {
  widthPt: number;
  heightPt: number;
}

export interface RowHeightSpec {
  id: RowHeightId;
  pt: number;
  previewPx: number;
}

export interface LedgerEntry {
  id: string;
  refNumber: string;
  date: string;
  payee: string;
  category: CategoryId;
  payment: string;
  deposit: string;
  cleared: boolean;
}

export interface BlankPackSettings {
  template: BlankTemplateId;
  pages: number;
  rowHeight: RowHeightId;
  zebraTint: boolean;
  includeReconciliationBox: boolean;
  beginningBalanceNote: string;
}

export interface RegisterForm {
  mode: RegisterMode;
  accountName: string;
  accountRef: string;
  periodLabel: string;
  currency: CurrencyCode;
  paperSize: PaperSizeId;
  orientation: OrientationId;
  theme: ThemeId;
  openingBalance: string;
  statementBalance: string;
  statementDate: string;
  zebraTint: boolean;
  rowHeight: RowHeightId;
  entries: LedgerEntry[];
  blank: BlankPackSettings;
}

export interface ComputedEntryRow {
  entry: LedgerEntry;
  paymentCents: number;
  depositCents: number;
  runningBalanceCents: number;
  hasAmountError: boolean;
}

export interface LedgerSummary {
  openingBalanceCents: number;
  totalPaymentsCents: number;
  totalDepositsCents: number;
  netChangeCents: number;
  endingBalanceCents: number;
  clearedPaymentsCents: number;
  clearedDepositsCents: number;
  clearedBalanceCents: number;
  outstandingPaymentsCents: number;
  outstandingDepositsCents: number;
  outstandingPaymentCount: number;
  outstandingDepositCount: number;
  clearedCount: number;
  rows: ComputedEntryRow[];
}

export interface ReconciliationResult {
  statementBalanceCents: number;
  outstandingDepositsCents: number;
  outstandingChecksCents: number;
  adjustedStatementBalanceCents: number;
  registerBalanceCents: number;
  differenceCents: number;
  isBalanced: boolean;
}

export interface CategoryBreakdownItem {
  category: CategoryId;
  amountCents: number;
  share: number;
  count: number;
  colorHex: string;
}

export interface ValidationIssue {
  field: string;
  severity: 'error' | 'warning';
  code:
    | 'errAccountName'
    | 'errOpeningBalance'
    | 'errStatementBalance'
    | 'errStatementDate'
    | 'errNoEntries'
    | 'errTooManyEntries'
    | 'errEntryDate'
    | 'errEntryPayee'
    | 'errEntryPayment'
    | 'errEntryDeposit'
    | 'errBlankPages'
    | 'warnBothAmounts'
    | 'warnUnbalanced';
  rowNumber?: number;
}

export interface BlankColumnSpec {
  key: string;
  widthRatio: number;
  align: 'left' | 'center' | 'right';
}

export const MAX_ENTRIES = 120;
export const MAX_BLANK_PAGES = 10;
export const MIN_BLANK_PAGES = 1;
export const MAX_ACCOUNT_LENGTH = 80;
export const MAX_PERIOD_LENGTH = 48;
export const MAX_REF_LENGTH = 16;
export const MAX_PAYEE_LENGTH = 90;
export const MAX_ABS_AMOUNT = 99_999_999.99;

export const REGISTER_MODES: readonly RegisterMode[] = ['register', 'blank'];

export const BLANK_TEMPLATE_IDS: readonly BlankTemplateId[] = [
  'classic_checkbook',
  'compact_pocket',
  'monthly_budget',
  'business_expense',
];

export const ROW_HEIGHT_IDS: readonly RowHeightId[] = ['compact', 'standard', 'large'];

export const THEME_IDS: readonly ThemeId[] = [
  'ledger_green',
  'slate_blue',
  'crisp_mono',
  'warm_charcoal',
];

export const PAPER_SIZE_IDS: readonly PaperSizeId[] = ['letter', 'a4'];
export const ORIENTATION_IDS: readonly OrientationId[] = ['portrait', 'landscape'];

export const CURRENCY_CODES: readonly CurrencyCode[] = [
  'USD',
  'EUR',
  'GBP',
  'CAD',
  'AUD',
  'JPY',
  'VND',
];

export const CATEGORY_IDS: readonly CategoryId[] = [
  'income',
  'housing',
  'groceries',
  'utilities',
  'transportation',
  'dining',
  'healthcare',
  'savings',
  'subscriptions',
  'other',
];

export const CURRENCY_META: Record<CurrencyCode, { symbol: string; decimals: number; ascii: string }> = {
  USD: { symbol: '$', decimals: 2, ascii: '$' },
  EUR: { symbol: '€', decimals: 2, ascii: 'EUR ' },
  GBP: { symbol: '£', decimals: 2, ascii: 'GBP ' },
  CAD: { symbol: 'CA$', decimals: 2, ascii: 'CA$' },
  AUD: { symbol: 'A$', decimals: 2, ascii: 'A$' },
  JPY: { symbol: '¥', decimals: 0, ascii: 'JPY ' },
  VND: { symbol: '₫', decimals: 0, ascii: 'VND ' },
};

export const CATEGORY_COLORS: Record<CategoryId, string> = {
  income: '#15803D',
  housing: '#1E5A3E',
  savings: '#2563EB',
  groceries: '#0D9488',
  utilities: '#D97706',
  healthcare: '#DC2626',
  transportation: '#4F46E5',
  dining: '#EA580C',
  subscriptions: '#7C3AED',
  other: '#64748B',
};

export const ROW_HEIGHT_SPECS: Record<RowHeightId, RowHeightSpec> = {
  compact: { id: 'compact', pt: 18, previewPx: 22 },
  standard: { id: 'standard', pt: 24, previewPx: 29 },
  large: { id: 'large', pt: 32, previewPx: 38 },
};

export const BASE_PAPER_SPECS: Record<PaperSizeId, PaperDimensions> = {
  letter: { widthPt: 612, heightPt: 792 },
  a4: { widthPt: 595.28, heightPt: 841.89 },
};

export const THEME_PALETTES: Record<ThemeId, ThemePalette> = {
  ledger_green: {
    id: 'ledger_green',
    accentHex: '#1E5A3E',
    accentDarkHex: '#133B28',
    tintHex: '#EDF5F0',
    zebraHex: '#F5FAF7',
    borderHex: '#B6D0C1',
    accentRgb: { r: 0.118, g: 0.353, b: 0.243 },
    accentDarkRgb: { r: 0.075, g: 0.231, b: 0.157 },
    tintRgb: { r: 0.929, g: 0.961, b: 0.941 },
    zebraRgb: { r: 0.961, g: 0.980, b: 0.969 },
    borderRgb: { r: 0.714, g: 0.816, b: 0.757 },
  },
  slate_blue: {
    id: 'slate_blue',
    accentHex: '#274C77',
    accentDarkHex: '#1A3452',
    tintHex: '#EEF3F9',
    zebraHex: '#F5F8FC',
    borderHex: '#BAC9DC',
    accentRgb: { r: 0.153, g: 0.298, b: 0.467 },
    accentDarkRgb: { r: 0.102, g: 0.204, b: 0.322 },
    tintRgb: { r: 0.933, g: 0.953, b: 0.976 },
    zebraRgb: { r: 0.961, g: 0.973, b: 0.988 },
    borderRgb: { r: 0.729, g: 0.788, b: 0.863 },
  },
  crisp_mono: {
    id: 'crisp_mono',
    accentHex: '#1F2933',
    accentDarkHex: '#111827',
    tintHex: '#F3F4F6',
    zebraHex: '#F9FAFB',
    borderHex: '#CBD2D9',
    accentRgb: { r: 0.122, g: 0.161, b: 0.2 },
    accentDarkRgb: { r: 0.067, g: 0.094, b: 0.153 },
    tintRgb: { r: 0.953, g: 0.957, b: 0.965 },
    zebraRgb: { r: 0.976, g: 0.980, b: 0.984 },
    borderRgb: { r: 0.796, g: 0.824, b: 0.851 },
  },
  warm_charcoal: {
    id: 'warm_charcoal',
    accentHex: '#4B3F35',
    accentDarkHex: '#2F261F',
    tintHex: '#F6F2EC',
    zebraHex: '#FAF7F3',
    borderHex: '#D1C5B8',
    accentRgb: { r: 0.294, g: 0.247, b: 0.208 },
    accentDarkRgb: { r: 0.184, g: 0.149, b: 0.122 },
    tintRgb: { r: 0.965, g: 0.949, b: 0.925 },
    zebraRgb: { r: 0.980, g: 0.969, b: 0.953 },
    borderRgb: { r: 0.820, g: 0.773, b: 0.722 },
  },
};

export const BLANK_TEMPLATE_COLUMNS: Record<BlankTemplateId, readonly BlankColumnSpec[]> = {
  classic_checkbook: [
    { key: 'colRef', widthRatio: 0.11, align: 'left' },
    { key: 'colDate', widthRatio: 0.11, align: 'left' },
    { key: 'colPayee', widthRatio: 0.34, align: 'left' },
    { key: 'colPayment', widthRatio: 0.13, align: 'right' },
    { key: 'colCleared', widthRatio: 0.05, align: 'center' },
    { key: 'colDeposit', widthRatio: 0.13, align: 'right' },
    { key: 'colBalance', widthRatio: 0.13, align: 'right' },
  ],
  compact_pocket: [
    { key: 'colDate', widthRatio: 0.14, align: 'left' },
    { key: 'colRef', widthRatio: 0.12, align: 'left' },
    { key: 'colPayee', widthRatio: 0.38, align: 'left' },
    { key: 'colAmount', widthRatio: 0.18, align: 'right' },
    { key: 'colBalance', widthRatio: 0.18, align: 'right' },
  ],
  monthly_budget: [
    { key: 'colCategory', widthRatio: 0.30, align: 'left' },
    { key: 'colPlanned', widthRatio: 0.16, align: 'right' },
    { key: 'colActual', widthRatio: 0.16, align: 'right' },
    { key: 'colDifference', widthRatio: 0.16, align: 'right' },
    { key: 'colDueDate', widthRatio: 0.14, align: 'left' },
    { key: 'colPaid', widthRatio: 0.08, align: 'center' },
  ],
  business_expense: [
    { key: 'colDate', widthRatio: 0.11, align: 'left' },
    { key: 'colReceipt', widthRatio: 0.11, align: 'left' },
    { key: 'colVendor', widthRatio: 0.28, align: 'left' },
    { key: 'colCategory', widthRatio: 0.16, align: 'left' },
    { key: 'colMethod', widthRatio: 0.13, align: 'left' },
    { key: 'colAmount', widthRatio: 0.14, align: 'right' },
    { key: 'colTax', widthRatio: 0.07, align: 'center' },
  ],
};

export function getPaperDimensions(paperSize: PaperSizeId, orientation: OrientationId): PaperDimensions {
  const base = BASE_PAPER_SPECS[paperSize];
  if (orientation === 'landscape') {
    return { widthPt: base.heightPt, heightPt: base.widthPt };
  }
  return { widthPt: base.widthPt, heightPt: base.heightPt };
}

/**
 * Estimates how many blank writable rows fit cleanly on one PDF page.
 */
export function estimateBlankRowsPerPage(
  paperSize: PaperSizeId,
  orientation: OrientationId,
  rowHeightId: RowHeightId,
  includeReconciliationBox: boolean,
  isFirstPage: boolean,
): number {
  const { heightPt } = getPaperDimensions(paperSize, orientation);
  const marginTop = 36;
  const marginBottom = 36;
  const footerReserve = 22;
  const headerH = isFirstPage ? 64 : 28;
  const tableHeaderH = 22;
  const reconBoxH = includeReconciliationBox ? 86 : 0;
  const available = heightPt - marginTop - marginBottom - footerReserve - headerH - tableHeaderH - reconBoxH;
  const rowPt = ROW_HEIGHT_SPECS[rowHeightId].pt;
  return Math.max(6, Math.floor(available / rowPt));
}

export function createEntryId(seed: number): string {
  return `tx-${Date.now().toString(36)}-${seed.toString(36)}`;
}

export function createSampleForm(): RegisterForm {
  return {
    mode: 'register',
    accountName: 'Household Checking',
    accountRef: '•••• 4821',
    periodLabel: 'March 2026',
    currency: 'USD',
    paperSize: 'letter',
    orientation: 'portrait',
    theme: 'ledger_green',
    openingBalance: '2450.00',
    statementBalance: '3164.55',
    statementDate: '2026-03-18',
    zebraTint: true,
    rowHeight: 'standard',
    entries: [
      {
        id: 'sample-1',
        refNumber: 'ACH',
        date: '2026-03-01',
        payee: 'Riverside Payroll Deposit',
        category: 'income',
        payment: '',
        deposit: '3200.00',
        cleared: true,
      },
      {
        id: 'sample-2',
        refNumber: '1041',
        date: '2026-03-02',
        payee: 'Oakwood Properties (Rent)',
        category: 'housing',
        payment: '1450.00',
        deposit: '',
        cleared: true,
      },
      {
        id: 'sample-3',
        refNumber: 'DC',
        date: '2026-03-04',
        payee: 'Fresh Market Groceries',
        category: 'groceries',
        payment: '168.45',
        deposit: '',
        cleared: true,
      },
      {
        id: 'sample-4',
        refNumber: 'AUTO',
        date: '2026-03-06',
        payee: 'City Electric & Gas',
        category: 'utilities',
        payment: '142.80',
        deposit: '',
        cleared: true,
      },
      {
        id: 'sample-5',
        refNumber: 'DC',
        date: '2026-03-08',
        payee: 'Metro Transit Pass',
        category: 'transportation',
        payment: '85.00',
        deposit: '',
        cleared: true,
      },
      {
        id: 'sample-6',
        refNumber: '1042',
        date: '2026-03-10',
        payee: 'Maple Dental Clinic',
        category: 'healthcare',
        payment: '125.00',
        deposit: '',
        cleared: false,
      },
      {
        id: 'sample-7',
        refNumber: 'AUTO',
        date: '2026-03-12',
        payee: 'High-Speed Fiber Internet',
        category: 'subscriptions',
        payment: '65.00',
        deposit: '',
        cleared: true,
      },
      {
        id: 'sample-8',
        refNumber: 'DC',
        date: '2026-03-14',
        payee: 'Harbor Bistro Dinner',
        category: 'dining',
        payment: '74.20',
        deposit: '',
        cleared: true,
      },
      {
        id: 'sample-9',
        refNumber: 'ACH',
        date: '2026-03-15',
        payee: 'Freelance Design Invoice',
        category: 'income',
        payment: '',
        deposit: '480.00',
        cleared: false,
      },
      {
        id: 'sample-10',
        refNumber: 'XFER',
        date: '2026-03-18',
        payee: 'High-Yield Savings Transfer',
        category: 'savings',
        payment: '500.00',
        deposit: '',
        cleared: true,
      },
    ],
    blank: {
      template: 'classic_checkbook',
      pages: 2,
      rowHeight: 'standard',
      zebraTint: true,
      includeReconciliationBox: true,
      beginningBalanceNote: '',
    },
  };
}

export function createEmptyForm(): RegisterForm {
  return {
    mode: 'register',
    accountName: '',
    accountRef: '',
    periodLabel: '',
    currency: 'USD',
    paperSize: 'letter',
    orientation: 'portrait',
    theme: 'ledger_green',
    openingBalance: '0.00',
    statementBalance: '0.00',
    statementDate: '',
    zebraTint: true,
    rowHeight: 'standard',
    entries: [
      {
        id: 'row-1',
        refNumber: '',
        date: '',
        payee: '',
        category: 'other',
        payment: '',
        deposit: '',
        cleared: false,
      },
    ],
    blank: {
      template: 'classic_checkbook',
      pages: 1,
      rowHeight: 'standard',
      zebraTint: true,
      includeReconciliationBox: true,
      beginningBalanceNote: '',
    },
  };
}

/**
 * Parses a decimal monetary string into integer cents safely.
 * Returns null if the string is non-empty and invalid or exceeds bounds.
 */
export function parseMoneyToCents(raw: string, allowNegative = false): number | null {
  const cleaned = raw.trim().replace(/,/g, '').replace(/\s+/g, '');
  if (!cleaned) return 0;
  if (!/^[+-]?\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num)) return null;
  if (!allowNegative && num < 0) return null;
  if (Math.abs(num) > MAX_ABS_AMOUNT) return null;
  const cents = Math.round(num * 100);
  return Object.is(cents, -0) ? 0 : cents;
}

export function isValidIsoDate(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

/**
 * Formats integer cents into a readable currency string.
 * Set `asciiSafe` true for standard WinAnsi PDF fonts (Helvetica).
 */
export function formatCents(
  cents: number,
  currency: CurrencyCode,
  asciiSafe = false,
): string {
  const meta = CURRENCY_META[currency];
  const safeCents = Object.is(cents, -0) ? 0 : Math.round(cents);
  const negative = safeCents < 0;
  const absValue = Math.abs(safeCents) / 100;
  const formattedNumber = absValue.toLocaleString('en-US', {
    minimumFractionDigits: meta.decimals,
    maximumFractionDigits: meta.decimals,
  });
  const prefix = asciiSafe ? meta.ascii : meta.symbol;
  if (currency === 'VND' && !asciiSafe) {
    return `${negative ? '-' : ''}${formattedNumber} ${meta.symbol}`;
  }
  return `${negative ? '-' : ''}${prefix}${formattedNumber}`;
}

export function centsToInputValue(cents: number): string {
  const safeCents = Object.is(cents, -0) ? 0 : Math.round(cents);
  return (safeCents / 100).toFixed(2);
}

/**
 * Computes running balances and cleared vs. outstanding totals using exact integer cents.
 */
export function computeLedgerSummary(
  openingBalanceRaw: string,
  entries: readonly LedgerEntry[],
): LedgerSummary {
  const openingBalanceCents = parseMoneyToCents(openingBalanceRaw, true) ?? 0;
  let running = openingBalanceCents;
  let totalPaymentsCents = 0;
  let totalDepositsCents = 0;
  let clearedPaymentsCents = 0;
  let clearedDepositsCents = 0;
  let outstandingPaymentsCents = 0;
  let outstandingDepositsCents = 0;
  let outstandingPaymentCount = 0;
  let outstandingDepositCount = 0;
  let clearedCount = 0;

  const rows: ComputedEntryRow[] = entries.map((entry) => {
    const parsedPay = parseMoneyToCents(entry.payment, false);
    const parsedDep = parseMoneyToCents(entry.deposit, false);
    const paymentCents = parsedPay ?? 0;
    const depositCents = parsedDep ?? 0;
    const hasAmountError = parsedPay === null || parsedDep === null;

    running = running - paymentCents + depositCents;
    totalPaymentsCents += paymentCents;
    totalDepositsCents += depositCents;

    if (entry.cleared) {
      clearedCount += 1;
      clearedPaymentsCents += paymentCents;
      clearedDepositsCents += depositCents;
    } else {
      if (paymentCents > 0) {
        outstandingPaymentsCents += paymentCents;
        outstandingPaymentCount += 1;
      }
      if (depositCents > 0) {
        outstandingDepositsCents += depositCents;
        outstandingDepositCount += 1;
      }
    }

    return {
      entry,
      paymentCents,
      depositCents,
      runningBalanceCents: running,
      hasAmountError,
    };
  });

  const netChangeCents = totalDepositsCents - totalPaymentsCents;
  const clearedBalanceCents = openingBalanceCents + clearedDepositsCents - clearedPaymentsCents;

  return {
    openingBalanceCents,
    totalPaymentsCents,
    totalDepositsCents,
    netChangeCents,
    endingBalanceCents: running,
    clearedPaymentsCents,
    clearedDepositsCents,
    clearedBalanceCents,
    outstandingPaymentsCents,
    outstandingDepositsCents,
    outstandingPaymentCount,
    outstandingDepositCount,
    clearedCount,
    rows,
  };
}

/**
 * Standard bank statement reconciliation:
 * Adjusted Statement Balance = Statement Balance + Outstanding Deposits - Outstanding Checks.
 */
export function computeReconciliation(
  statementBalanceRaw: string,
  summary: LedgerSummary,
): ReconciliationResult {
  const statementBalanceCents = parseMoneyToCents(statementBalanceRaw, true) ?? 0;
  const outstandingDepositsCents = summary.outstandingDepositsCents;
  const outstandingChecksCents = summary.outstandingPaymentsCents;
  const adjustedStatementBalanceCents =
    statementBalanceCents + outstandingDepositsCents - outstandingChecksCents;
  const registerBalanceCents = summary.endingBalanceCents;
  const rawDiff = registerBalanceCents - adjustedStatementBalanceCents;
  const differenceCents = Object.is(rawDiff, -0) ? 0 : rawDiff;

  return {
    statementBalanceCents,
    outstandingDepositsCents,
    outstandingChecksCents,
    adjustedStatementBalanceCents,
    registerBalanceCents,
    differenceCents,
    isBalanced: differenceCents === 0,
  };
}

/**
 * Aggregates spending (payments only) by category, sorted largest-first.
 */
export function computeCategoryBreakdown(entries: readonly LedgerEntry[]): CategoryBreakdownItem[] {
  const totals = new Map<CategoryId, { amountCents: number; count: number }>();
  let grandTotal = 0;

  for (const entry of entries) {
    const paymentCents = parseMoneyToCents(entry.payment, false) ?? 0;
    if (paymentCents <= 0) continue;
    grandTotal += paymentCents;
    const prev = totals.get(entry.category) ?? { amountCents: 0, count: 0 };
    totals.set(entry.category, {
      amountCents: prev.amountCents + paymentCents,
      count: prev.count + 1,
    });
  }

  if (grandTotal <= 0) return [];

  const list: CategoryBreakdownItem[] = [];
  for (const [category, data] of totals.entries()) {
    list.push({
      category,
      amountCents: data.amountCents,
      share: data.amountCents / grandTotal,
      count: data.count,
      colorHex: CATEGORY_COLORS[category],
    });
  }

  return list.sort((a, b) => b.amountCents - a.amountCents);
}

export function addEntryRow(entries: readonly LedgerEntry[], newId: string): LedgerEntry[] {
  if (entries.length >= MAX_ENTRIES) return [...entries];
  return [
    ...entries,
    {
      id: newId,
      refNumber: '',
      date: '',
      payee: '',
      category: 'other',
      payment: '',
      deposit: '',
      cleared: false,
    },
  ];
}

export function removeEntryRow(entries: readonly LedgerEntry[], id: string): LedgerEntry[] {
  return entries.filter((row) => row.id !== id);
}

export function moveEntryRow(
  entries: readonly LedgerEntry[],
  index: number,
  direction: -1 | 1,
): LedgerEntry[] {
  const target = index + direction;
  if (index < 0 || index >= entries.length || target < 0 || target >= entries.length) {
    return [...entries];
  }
  const copy = [...entries];
  const current = copy[index];
  copy[index] = copy[target];
  copy[target] = current;
  return copy;
}

export function validateRegisterForm(
  form: RegisterForm,
  reconciliation: ReconciliationResult,
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (!form.accountName.trim()) {
    issues.push({ field: 'accountName', severity: 'error', code: 'errAccountName' });
  }

  if (form.mode === 'blank') {
    if (
      !Number.isInteger(form.blank.pages) ||
      form.blank.pages < MIN_BLANK_PAGES ||
      form.blank.pages > MAX_BLANK_PAGES
    ) {
      issues.push({ field: 'blankPages', severity: 'error', code: 'errBlankPages' });
    }
    return issues;
  }

  if (parseMoneyToCents(form.openingBalance, true) === null) {
    issues.push({ field: 'openingBalance', severity: 'error', code: 'errOpeningBalance' });
  }

  if (parseMoneyToCents(form.statementBalance, true) === null) {
    issues.push({ field: 'statementBalance', severity: 'error', code: 'errStatementBalance' });
  }

  if (!isValidIsoDate(form.statementDate)) {
    issues.push({ field: 'statementDate', severity: 'error', code: 'errStatementDate' });
  }

  if (form.entries.length === 0) {
    issues.push({ field: 'entries', severity: 'error', code: 'errNoEntries' });
    return issues;
  }

  if (form.entries.length > MAX_ENTRIES) {
    issues.push({ field: 'entries', severity: 'error', code: 'errTooManyEntries' });
  }

  form.entries.forEach((entry, idx) => {
    const rowNumber = idx + 1;
    if (!isValidIsoDate(entry.date)) {
      issues.push({ field: `entry-${entry.id}-date`, severity: 'error', code: 'errEntryDate', rowNumber });
    }
    const payCents = parseMoneyToCents(entry.payment, false);
    const depCents = parseMoneyToCents(entry.deposit, false);
    if (payCents === null) {
      issues.push({ field: `entry-${entry.id}-payment`, severity: 'error', code: 'errEntryPayment', rowNumber });
    }
    if (depCents === null) {
      issues.push({ field: `entry-${entry.id}-deposit`, severity: 'error', code: 'errEntryDeposit', rowNumber });
    }
    if (!entry.payee.trim() && ((payCents ?? 0) > 0 || (depCents ?? 0) > 0)) {
      issues.push({ field: `entry-${entry.id}-payee`, severity: 'error', code: 'errEntryPayee', rowNumber });
    }
    if ((payCents ?? 0) > 0 && (depCents ?? 0) > 0) {
      issues.push({ field: `entry-${entry.id}-both`, severity: 'warning', code: 'warnBothAmounts', rowNumber });
    }
  });

  if (!reconciliation.isBalanced) {
    issues.push({ field: 'reconciliation', severity: 'warning', code: 'warnUnbalanced' });
  }

  return issues;
}

const VIETNAMESE_CHAR_MAP: Record<string, string> = {
  à: 'a', á: 'a', ạ: 'a', ả: 'a', ã: 'a',
  â: 'a', ầ: 'a', ấ: 'a', ậ: 'a', ẩ: 'a', ẫ: 'a',
  ă: 'a', ằ: 'a', ắ: 'a', ặ: 'a', ẳ: 'a', ẵ: 'a',
  è: 'e', é: 'e', ẹ: 'e', ẻ: 'e', ẽ: 'e',
  ê: 'e', ề: 'e', ế: 'e', ệ: 'e', ể: 'e', ễ: 'e',
  ì: 'i', í: 'i', ị: 'i', ỉ: 'i', ĩ: 'i',
  ò: 'o', ó: 'o', ọ: 'o', ỏ: 'o', õ: 'o',
  ô: 'o', ồ: 'o', ố: 'o', ộ: 'o', ổ: 'o', ỗ: 'o',
  ơ: 'o', ờ: 'o', ớ: 'o', ợ: 'o', ở: 'o', ỡ: 'o',
  ù: 'u', ú: 'u', ụ: 'u', ủ: 'u', ũ: 'u',
  ư: 'u', ừ: 'u', ứ: 'u', ự: 'u', ử: 'u', ữ: 'u',
  ỳ: 'y', ý: 'y', ỵ: 'y', ỷ: 'y', ỹ: 'y',
  đ: 'd',
  À: 'A', Á: 'A', Ạ: 'A', Ả: 'A', Ã: 'A',
  Â: 'A', Ầ: 'A', Ấ: 'A', Ậ: 'A', Ẩ: 'A', Ẫ: 'A',
  Ă: 'A', Ằ: 'A', Ắ: 'A', Ặ: 'A', Ẳ: 'A', Ẵ: 'A',
  È: 'E', É: 'E', Ẹ: 'E', Ẻ: 'E', Ẽ: 'E',
  Ê: 'E', Ề: 'E', Ế: 'E', Ệ: 'E', Ể: 'E', Ễ: 'E',
  Ì: 'I', Í: 'I', Ị: 'I', Ỉ: 'I', Ĩ: 'I',
  Ò: 'O', Ó: 'O', Ọ: 'O', Ỏ: 'O', Õ: 'O',
  Ô: 'O', Ồ: 'O', Ố: 'O', Ộ: 'O', Ổ: 'O', Ỗ: 'O',
  Ơ: 'O', Ờ: 'O', Ớ: 'O', Ợ: 'O', Ở: 'O', Ỡ: 'O',
  Ù: 'U', Ú: 'U', Ụ: 'U', Ủ: 'U', Ũ: 'U',
  Ư: 'U', Ừ: 'U', Ứ: 'U', Ự: 'U', Ử: 'U', Ữ: 'U',
  Ỳ: 'Y', Ý: 'Y', Ỵ: 'Y', Ỷ: 'Y', Ỹ: 'Y',
  Đ: 'D',
};

const SYMBOL_MAP: Record<string, string> = {
  '–': '-',
  '—': '-',
  '−': '-',
  '“': '"',
  '”': '"',
  '‘': "'",
  '’': "'",
  '…': '...',
  '•': '*',
  '·': '.',
  '✓': 'Y',
  '✔': 'Y',
  '×': 'x',
  '₫': 'VND',
  '€': 'EUR',
  '£': 'GBP',
  '¥': 'JPY',
  '\u00A0': ' ',
  '\u200B': '',
};

/**
 * Sanitizes text into printable WinAnsi/ASCII characters so standard PDF fonts
 * (Helvetica) never throw encoding errors on Vietnamese, symbols, or emoji.
 */
export function sanitizeWinAnsi(input: string): string {
  if (!input) return '';
  let out = '';
  for (const ch of input) {
    if (VIETNAMESE_CHAR_MAP[ch]) {
      out += VIETNAMESE_CHAR_MAP[ch];
      continue;
    }
    if (ch in SYMBOL_MAP) {
      out += SYMBOL_MAP[ch];
      continue;
    }
    const code = ch.charCodeAt(0);
    if (code >= 0x20 && code <= 0x7e) {
      out += ch;
      continue;
    }
    if (code >= 0xa0 && code <= 0xff) {
      out += ch;
      continue;
    }
    const decomposed = ch.normalize('NFD').replace(/\p{M}/gu, '');
    let safeChunk = '';
    for (const d of decomposed) {
      const dc = d.charCodeAt(0);
      if (dc >= 0x20 && dc <= 0x7e) safeChunk += d;
    }
    out += safeChunk || '';
  }
  return out.replace(/\s+/g, ' ').trim();
}

export function escapeCsvCell(value: string): string {
  const safe = value.replace(/\r?\n/g, ' ');
  // Neutralize spreadsheet formula injection while preserving plain numeric negative signs
  const neutralized =
    /^[=+@\t\r]/.test(safe) || (/^-[^0-9.]/.test(safe) && safe.length > 1)
      ? `'${safe}`
      : safe;
  if (neutralized.includes('"') || neutralized.includes(',') || neutralized.includes('\n')) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export interface CsvHeaders {
  ref: string;
  date: string;
  payee: string;
  category: string;
  cleared: string;
  payment: string;
  deposit: string;
  balance: string;
  openingBalance: string;
  yes: string;
  no: string;
}

/**
 * Builds a clean, formula-safe CSV ledger export with running balance column.
 */
export function buildLedgerCsv(
  summary: LedgerSummary,
  categoryLabels: Record<CategoryId, string>,
  headers: CsvHeaders,
): string {
  const lines: string[] = [
    [
      headers.ref,
      headers.date,
      headers.payee,
      headers.category,
      headers.cleared,
      headers.payment,
      headers.deposit,
      headers.balance,
    ]
      .map(escapeCsvCell)
      .join(','),
  ];

  lines.push(
    [
      '',
      '',
      headers.openingBalance,
      '',
      '',
      '',
      '',
      centsToInputValue(summary.openingBalanceCents),
    ]
      .map(escapeCsvCell)
      .join(','),
  );

  for (const row of summary.rows) {
    lines.push(
      [
        row.entry.refNumber.trim(),
        row.entry.date.trim(),
        row.entry.payee.trim(),
        categoryLabels[row.entry.category] ?? row.entry.category,
        row.entry.cleared ? headers.yes : headers.no,
        row.paymentCents > 0 ? centsToInputValue(row.paymentCents) : '',
        row.depositCents > 0 ? centsToInputValue(row.depositCents) : '',
        centsToInputValue(row.runningBalanceCents),
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }

  return lines.join('\r\n');
}

export interface SummaryTextLabels {
  title: string;
  account: string;
  period: string;
  openingBalance: string;
  totalDeposits: string;
  totalPayments: string;
  endingBalance: string;
  statementBalance: string;
  outstandingDeposits: string;
  outstandingChecks: string;
  adjustedStatement: string;
  difference: string;
  balanced: string;
  unbalanced: string;
  entriesCount: string;
}

export function buildSummaryText(
  form: RegisterForm,
  summary: LedgerSummary,
  reconciliation: ReconciliationResult,
  labels: SummaryTextLabels,
): string {
  const money = (cents: number) => formatCents(cents, form.currency, false);
  const status = reconciliation.isBalanced ? labels.balanced : labels.unbalanced;
  return [
    labels.title,
    `${labels.account}: ${form.accountName || '-'}${form.accountRef ? ` (${form.accountRef})` : ''}`,
    `${labels.period}: ${form.periodLabel || '-'}`,
    `${labels.entriesCount}: ${summary.rows.length}`,
    '',
    `${labels.openingBalance}: ${money(summary.openingBalanceCents)}`,
    `${labels.totalDeposits}: +${money(summary.totalDepositsCents)}`,
    `${labels.totalPayments}: -${money(summary.totalPaymentsCents)}`,
    `${labels.endingBalance}: ${money(summary.endingBalanceCents)}`,
    '',
    `${labels.statementBalance}: ${money(reconciliation.statementBalanceCents)}`,
    `${labels.outstandingDeposits}: +${money(reconciliation.outstandingDepositsCents)}`,
    `${labels.outstandingChecks}: -${money(reconciliation.outstandingChecksCents)}`,
    `${labels.adjustedStatement}: ${money(reconciliation.adjustedStatementBalanceCents)}`,
    `${labels.difference}: ${money(reconciliation.differenceCents)} (${status})`,
  ].join('\n');
}

export function sanitizeOutputFilename(raw: string, fallback: string): string {
  const cleaned = sanitizeWinAnsi(raw)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return cleaned || fallback;
}
