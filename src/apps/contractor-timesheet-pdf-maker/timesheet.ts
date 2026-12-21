export const CURRENCIES = ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'VND', 'SGD'] as const;
export type CurrencyCode = (typeof CURRENCIES)[number];

export const PERIOD_MODES = ['weekly', 'biweekly', 'semimonthly', 'custom'] as const;
export type PeriodMode = (typeof PERIOD_MODES)[number];

export const PAPER_SIZES = ['letter', 'a4'] as const;
export type PaperSizeId = (typeof PAPER_SIZES)[number];

export const ACCENT_PRESETS = [
  { id: 'navy', hex: '#1e3a5f' },
  { id: 'forest', hex: '#14532d' },
  { id: 'teal', hex: '#0f766e' },
  { id: 'slate', hex: '#334155' },
  { id: 'burgundy', hex: '#7f1d1d' },
] as const;
export type AccentPresetId = (typeof ACCENT_PRESETS)[number]['id'];

export const MAX_ROWS = 62;
export const MAX_BREAK_MINUTES = 720;
export const MAX_HOURLY_RATE = 1_000_000;
export const MAX_EXPENSES = 10_000_000;
export const MAX_OT_THRESHOLD = 168;
export const MIN_OT_MULTIPLIER = 1;
export const MAX_OT_MULTIPLIER = 4;

export const PAPER_DIMENSIONS_PT: Record<PaperSizeId, { width: number; height: number }> = {
  letter: { width: 612, height: 792 },
  a4: { width: 595.28, height: 841.89 },
};

export interface TimesheetRow {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  breakMinutes: number;
  billable: boolean;
  task: string;
}

export interface TimesheetInput {
  timesheetNumber: string;
  periodMode: PeriodMode;
  periodStart: string;
  issueDate: string;
  contractorName: string;
  contractorBusiness: string;
  contractorAddress: string;
  contractorEmail: string;
  maskedTaxId: string;
  clientName: string;
  clientCompany: string;
  clientDepartment: string;
  projectPo: string;
  currency: CurrencyCode;
  hourlyRate: number;
  enableOvertime: boolean;
  overtimeThresholdHours: number;
  overtimeMultiplier: number;
  expenses: number;
  expensesNote: string;
  notes: string;
  paperSize: PaperSizeId;
  accentId: AccentPresetId;
  rows: TimesheetRow[];
}

export interface ComputedRowResult {
  id: string;
  date: string;
  weekdayIndex: number | null; // 0 = Sun ... 6 = Sat
  weekKey: string;
  startTime: string;
  endTime: string;
  breakMinutes: number;
  rawMinutes: number;
  netMinutes: number;
  hours: number;
  regularMinutes: number;
  overtimeMinutes: number;
  nonBillableMinutes: number;
  regularHours: number;
  overtimeHours: number;
  nonBillableHours: number;
  billable: boolean;
  isOvernight: boolean;
  task: string;
}

export interface WeeklyBreakdown {
  weekKey: string;
  billableMinutes: number;
  regularMinutes: number;
  overtimeMinutes: number;
  nonBillableMinutes: number;
  regularHours: number;
  overtimeHours: number;
  nonBillableHours: number;
}

export interface TimesheetTotals {
  periodStart: string;
  periodEnd: string;
  currency: CurrencyCode;
  accentHex: string;
  paperDimensionsPt: { width: number; height: number };
  rows: ComputedRowResult[];
  weeks: WeeklyBreakdown[];
  totalMinutes: number;
  billableMinutes: number;
  regularMinutes: number;
  overtimeMinutes: number;
  nonBillableMinutes: number;
  totalHours: number;
  billableHours: number;
  regularHours: number;
  overtimeHours: number;
  nonBillableHours: number;
  billableShare: number;
  hourlyRate: number;
  overtimeRate: number;
  regularPay: number;
  overtimePay: number;
  laborSubtotal: number;
  expenses: number;
  grandTotal: number;
  overnightCount: number;
  billableDaysCount: number;
}

export type TimesheetErrorCode =
  | 'invalidCurrency'
  | 'invalidPeriodMode'
  | 'invalidPaperSize'
  | 'invalidDate'
  | 'invalidTime'
  | 'invalidBreak'
  | 'breakExceedsShift'
  | 'invalidRate'
  | 'invalidOvertimeThreshold'
  | 'invalidOvertimeMultiplier'
  | 'invalidExpenses'
  | 'tooManyRows';

export interface TimesheetError {
  code: TimesheetErrorCode;
  rowIndex?: number;
}

export type TimesheetResult =
  | { ok: true; totals: TimesheetTotals }
  | { ok: false; error: TimesheetError };

export interface CurrencyMeta {
  code: CurrencyCode;
  symbol: string;
  asciiSymbol: string;
  decimals: number;
  symbolAfter?: boolean;
}

export const CURRENCY_META: Record<CurrencyCode, CurrencyMeta> = {
  USD: { code: 'USD', symbol: '$', asciiSymbol: '$', decimals: 2 },
  EUR: { code: 'EUR', symbol: '€', asciiSymbol: 'EUR ', decimals: 2 },
  GBP: { code: 'GBP', symbol: '£', asciiSymbol: 'GBP ', decimals: 2 },
  CAD: { code: 'CAD', symbol: 'CA$', asciiSymbol: 'CA$', decimals: 2 },
  AUD: { code: 'AUD', symbol: 'A$', asciiSymbol: 'A$', decimals: 2 },
  VND: { code: 'VND', symbol: '₫', asciiSymbol: ' VND', decimals: 0, symbolAfter: true },
  SGD: { code: 'SGD', symbol: 'S$', asciiSymbol: 'S$', decimals: 2 },
};

export function roundMoney(value: number, currency: CurrencyCode): number {
  const decimals = CURRENCY_META[currency].decimals;
  const factor = Math.pow(10, decimals);
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function formatMoney(
  value: number,
  currency: CurrencyCode,
  asciiSafe = false,
): string {
  const meta = CURRENCY_META[currency];
  const rounded = roundMoney(value, currency);
  const abs = Math.abs(rounded);
  const sign = rounded < 0 ? '-' : '';
  const fixed = abs.toFixed(meta.decimals);
  const [intPart, decPart] = fixed.split('.');
  const withCommas = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const numStr = decPart !== undefined ? `${withCommas}.${decPart}` : withCommas;

  if (asciiSafe) {
    return meta.symbolAfter
      ? `${sign}${numStr}${meta.asciiSymbol}`
      : `${sign}${meta.asciiSymbol}${numStr}`;
  }
  return meta.symbolAfter
    ? `${sign}${numStr} ${meta.symbol}`
    : `${sign}${meta.symbol}${numStr}`;
}

export function formatHours(hours: number): string {
  return (Math.round((hours + Number.EPSILON) * 100) / 100).toFixed(2);
}

export function getAccentHex(id: AccentPresetId): string {
  const found = ACCENT_PRESETS.find((preset) => preset.id === id);
  return found ? found.hex : ACCENT_PRESETS[0].hex;
}

export function parseHexColor(hex: string): { r: number; g: number; b: number } | null {
  const match = /^#?([0-9a-fA-F]{6})$/.exec(hex.trim());
  if (!match) return null;
  const num = parseInt(match[1], 16);
  return {
    r: ((num >> 16) & 255) / 255,
    g: ((num >> 8) & 255) / 255,
    b: (num & 255) / 255,
  };
}

export function parseIsoDateUtc(iso: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

export function formatIsoDateUtc(date: Date): string {
  const y = String(date.getUTCFullYear()).padStart(4, '0');
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysIso(iso: string, days: number): string {
  const date = parseIsoDateUtc(iso);
  if (!date) return iso;
  date.setUTCDate(date.getUTCDate() + days);
  return formatIsoDateUtc(date);
}

export function getWeekdayIndex(iso: string): number | null {
  const date = parseIsoDateUtc(iso);
  return date ? date.getUTCDay() : null;
}

export function getIsoWeekKey(iso: string): string {
  const date = parseIsoDateUtc(iso);
  if (!date) return '__undated__';
  const mondayOffset = (date.getUTCDay() + 6) % 7; // Mon=0 ... Sun=6
  date.setUTCDate(date.getUTCDate() - mondayOffset);
  return formatIsoDateUtc(date);
}

export function computePeriodEnd(periodStart: string, periodMode: PeriodMode, rows?: TimesheetRow[]): string {
  const startDate = parseIsoDateUtc(periodStart);
  if (!startDate) return periodStart;

  if (periodMode === 'weekly') {
    return addDaysIso(periodStart, 6);
  }
  if (periodMode === 'biweekly') {
    return addDaysIso(periodStart, 13);
  }
  if (periodMode === 'semimonthly') {
    const day = startDate.getUTCDate();
    if (day <= 15) {
      return formatIsoDateUtc(new Date(Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth(), 15)));
    }
    const lastDay = new Date(Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth() + 1, 0));
    return formatIsoDateUtc(lastDay);
  }
  // custom: use latest valid row date >= periodStart
  if (rows && rows.length > 0) {
    let latest = periodStart;
    for (const row of rows) {
      if (parseIsoDateUtc(row.date) && row.date > latest) {
        latest = row.date;
      }
    }
    return latest;
  }
  return periodStart;
}

export function listDatesInRange(startIso: string, endIso: string, limit = MAX_ROWS): string[] {
  const start = parseIsoDateUtc(startIso);
  const end = parseIsoDateUtc(endIso);
  if (!start || !end || end.getTime() < start.getTime()) return [];
  const dates: string[] = [];
  const cursor = new Date(start.getTime());
  while (cursor.getTime() <= end.getTime() && dates.length < limit) {
    dates.push(formatIsoDateUtc(cursor));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
}

export function parseTimeMinutes(hhmm: string): number | null {
  const trimmed = hhmm.trim();
  const match = /^(\d{1,2}):(\d{2})$/.exec(trimmed);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (!Number.isInteger(h) || !Number.isInteger(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return null;
  }
  return h * 60 + m;
}

export function computeShiftDuration(
  startTime: string,
  endTime: string,
  breakMinutes: number,
): {
  valid: boolean;
  errorCode?: TimesheetErrorCode;
  rawMinutes: number;
  netMinutes: number;
  isOvernight: boolean;
} {
  if (!Number.isFinite(breakMinutes) || breakMinutes < 0 || breakMinutes > MAX_BREAK_MINUTES) {
    return { valid: false, errorCode: 'invalidBreak', rawMinutes: 0, netMinutes: 0, isOvernight: false };
  }
  const roundedBreak = Math.round(breakMinutes);
  const s = startTime.trim();
  const e = endTime.trim();

  if (!s && !e) {
    if (roundedBreak > 0) {
      return { valid: false, errorCode: 'breakExceedsShift', rawMinutes: 0, netMinutes: 0, isOvernight: false };
    }
    return { valid: true, rawMinutes: 0, netMinutes: 0, isOvernight: false };
  }

  const startMin = parseTimeMinutes(s);
  const endMin = parseTimeMinutes(e);
  if (startMin === null || endMin === null) {
    return { valid: false, errorCode: 'invalidTime', rawMinutes: 0, netMinutes: 0, isOvernight: false };
  }

  let rawMinutes = 0;
  let isOvernight = false;
  if (endMin > startMin) {
    rawMinutes = endMin - startMin;
  } else if (endMin < startMin) {
    rawMinutes = 1440 - startMin + endMin;
    isOvernight = true;
  }

  if (roundedBreak > rawMinutes) {
    return { valid: false, errorCode: 'breakExceedsShift', rawMinutes, netMinutes: 0, isOvernight };
  }

  return {
    valid: true,
    rawMinutes,
    netMinutes: rawMinutes - roundedBreak,
    isOvernight,
  };
}

export function sanitizeForWinAnsi(input: string): string {
  return input
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u00D7/g, 'x')
    .replace(/\u20AB/g, 'VND')
    .replace(/\u20AC/g, 'EUR')
    .replace(/\u00A3/g, 'GBP')
    .replace(/\u0111/g, 'd')
    .replace(/\u0110/g, 'D')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '');
}

function makeRowId(index: number): string {
  return `row-${index + 1}`;
}

export function createRow(
  date: string,
  startTime = '09:00',
  endTime = '17:00',
  breakMinutes = 0,
  billable = true,
  task = '',
  id?: string,
): TimesheetRow {
  return {
    id: id ?? `row-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    date,
    startTime,
    endTime,
    breakMinutes,
    billable,
    task,
  };
}

export function fillMonFriNineToFive(
  periodStart: string,
  periodMode: PeriodMode,
  existingRows: TimesheetRow[],
  defaultTask = '',
): TimesheetRow[] {
  const validStart = parseIsoDateUtc(periodStart) ? periodStart : '2026-05-04';
  const periodEnd =
    periodMode === 'custom'
      ? addDaysIso(validStart, 6)
      : computePeriodEnd(validStart, periodMode, existingRows);
  const allDates = listDatesInRange(validStart, periodEnd, MAX_ROWS);
  const weekdays = allDates.filter((d) => {
    const idx = getWeekdayIndex(d);
    return idx !== null && idx >= 1 && idx <= 5;
  });

  const existingTaskByDate = new Map<string, string>();
  for (const row of existingRows) {
    if (row.date && row.task.trim() && !existingTaskByDate.has(row.date)) {
      existingTaskByDate.set(row.date, row.task);
    }
  }

  return weekdays.map((date, idx) => ({
    id: makeRowId(idx),
    date,
    startTime: '09:00',
    endTime: '17:00',
    breakMinutes: 0,
    billable: true,
    task: existingTaskByDate.get(date) ?? defaultTask,
  }));
}

export function buildPeriodRows(
  periodStart: string,
  periodMode: PeriodMode,
  existingRows: TimesheetRow[],
): TimesheetRow[] {
  if (!parseIsoDateUtc(periodStart)) return existingRows;
  const effectiveMode = periodMode === 'custom' ? 'weekly' : periodMode;
  const periodEnd = computePeriodEnd(periodStart, effectiveMode);
  const dates = listDatesInRange(periodStart, periodEnd, MAX_ROWS);
  const byDate = new Map<string, TimesheetRow>();
  for (const row of existingRows) {
    if (row.date && !byDate.has(row.date)) byDate.set(row.date, row);
  }
  return dates.map((date, idx) => {
    const prev = byDate.get(date);
    if (prev) return { ...prev, id: makeRowId(idx), date };
    const dow = getWeekdayIndex(date);
    const isWeekend = dow === 0 || dow === 6;
    return {
      id: makeRowId(idx),
      date,
      startTime: isWeekend ? '' : '09:00',
      endTime: isWeekend ? '' : '17:00',
      breakMinutes: 0,
      billable: !isWeekend,
      task: '',
    };
  });
}

export function createSampleTimesheet(): TimesheetInput {
  return {
    timesheetNumber: 'TS-2026-104',
    periodMode: 'weekly',
    periodStart: '2026-05-04',
    issueDate: '2026-05-11',
    contractorName: 'Maya Chen',
    contractorBusiness: 'Northstar UX Studio',
    contractorAddress: '410 Market St, Suite 220, Portland, OR',
    contractorEmail: 'maya.chen@northstar.studio',
    maskedTaxId: 'XX-XXX4821',
    clientName: 'David Ortiz',
    clientCompany: 'Harbor Logistics Inc.',
    clientDepartment: 'Digital Operations',
    projectPo: 'PRJ-440 / PO-8821',
    currency: 'USD',
    hourlyRate: 95,
    enableOvertime: true,
    overtimeThresholdHours: 40,
    overtimeMultiplier: 1.5,
    expenses: 125,
    expensesNote: 'Usability test incentives & local transit',
    notes: 'Net 15 upon client approval. Reference masked EIN only; separate IRS Form W-9 provided directly during onboarding.',
    paperSize: 'letter',
    accentId: 'navy',
    rows: [
      { id: 'row-1', date: '2026-05-04', startTime: '09:00', endTime: '18:00', breakMinutes: 30, billable: true, task: 'Discovery interviews & flow audit' },
      { id: 'row-2', date: '2026-05-05', startTime: '09:00', endTime: '18:30', breakMinutes: 30, billable: true, task: 'Wireframes & navigation architecture' },
      { id: 'row-3', date: '2026-05-06', startTime: '09:00', endTime: '18:00', breakMinutes: 30, billable: true, task: 'Interactive prototype & design tokens' },
      { id: 'row-4', date: '2026-05-07', startTime: '09:00', endTime: '19:00', breakMinutes: 30, billable: true, task: 'Usability testing sessions (batch A)' },
      { id: 'row-5', date: '2026-05-08', startTime: '09:00', endTime: '17:30', breakMinutes: 30, billable: true, task: 'Design review & engineering handoff' },
      { id: 'row-6', date: '2026-05-09', startTime: '10:00', endTime: '12:00', breakMinutes: 0, billable: false, task: 'Internal portfolio & file cleanup' },
    ],
  };
}

export function createDefaultTimesheet(todayIso = '2026-05-04'): TimesheetInput {
  const safeDate = parseIsoDateUtc(todayIso) ? todayIso : '2026-05-04';
  const d = parseIsoDateUtc(safeDate)!;
  const monOffset = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - monOffset);
  const mondayIso = formatIsoDateUtc(d);

  return {
    timesheetNumber: 'TS-2026-001',
    periodMode: 'weekly',
    periodStart: mondayIso,
    issueDate: safeDate,
    contractorName: '',
    contractorBusiness: '',
    contractorAddress: '',
    contractorEmail: '',
    maskedTaxId: '',
    clientName: '',
    clientCompany: '',
    clientDepartment: '',
    projectPo: '',
    currency: 'USD',
    hourlyRate: 75,
    enableOvertime: true,
    overtimeThresholdHours: 40,
    overtimeMultiplier: 1.5,
    expenses: 0,
    expensesNote: '',
    notes: '',
    paperSize: 'letter',
    accentId: 'navy',
    rows: fillMonFriNineToFive(mondayIso, 'weekly', [], ''),
  };
}

export function computeTimesheet(input: TimesheetInput): TimesheetResult {
  if (!CURRENCIES.includes(input.currency)) {
    return { ok: false, error: { code: 'invalidCurrency' } };
  }
  if (!PERIOD_MODES.includes(input.periodMode)) {
    return { ok: false, error: { code: 'invalidPeriodMode' } };
  }
  if (!PAPER_SIZES.includes(input.paperSize)) {
    return { ok: false, error: { code: 'invalidPaperSize' } };
  }
  if (!parseIsoDateUtc(input.periodStart)) {
    return { ok: false, error: { code: 'invalidDate' } };
  }
  if (input.issueDate.trim() && !parseIsoDateUtc(input.issueDate)) {
    return { ok: false, error: { code: 'invalidDate' } };
  }
  if (!Number.isFinite(input.hourlyRate) || input.hourlyRate < 0 || input.hourlyRate > MAX_HOURLY_RATE) {
    return { ok: false, error: { code: 'invalidRate' } };
  }
  if (
    !Number.isFinite(input.overtimeThresholdHours) ||
    input.overtimeThresholdHours < 0 ||
    input.overtimeThresholdHours > MAX_OT_THRESHOLD
  ) {
    return { ok: false, error: { code: 'invalidOvertimeThreshold' } };
  }
  if (
    !Number.isFinite(input.overtimeMultiplier) ||
    input.overtimeMultiplier < MIN_OT_MULTIPLIER ||
    input.overtimeMultiplier > MAX_OT_MULTIPLIER
  ) {
    return { ok: false, error: { code: 'invalidOvertimeMultiplier' } };
  }
  if (!Number.isFinite(input.expenses) || input.expenses < 0 || input.expenses > MAX_EXPENSES) {
    return { ok: false, error: { code: 'invalidExpenses' } };
  }
  if (input.rows.length > MAX_ROWS) {
    return { ok: false, error: { code: 'tooManyRows' } };
  }

  // Validate rows and compute shift durations first
  const parsedRows: {
    originalIndex: number;
    row: TimesheetRow;
    weekKey: string;
    weekdayIndex: number | null;
    rawMinutes: number;
    netMinutes: number;
    isOvernight: boolean;
  }[] = [];

  for (let i = 0; i < input.rows.length; i += 1) {
    const row = input.rows[i];
    if (row.date.trim() && !parseIsoDateUtc(row.date)) {
      return { ok: false, error: { code: 'invalidDate', rowIndex: i } };
    }
    const shift = computeShiftDuration(row.startTime, row.endTime, row.breakMinutes);
    if (!shift.valid) {
      return {
        ok: false,
        error: { code: shift.errorCode ?? 'invalidTime', rowIndex: i },
      };
    }
    parsedRows.push({
      originalIndex: i,
      row,
      weekKey: getIsoWeekKey(row.date),
      weekdayIndex: row.date.trim() ? getWeekdayIndex(row.date) : null,
      rawMinutes: shift.rawMinutes,
      netMinutes: shift.netMinutes,
      isOvernight: shift.isOvernight,
    });
  }

  // Accumulate weekly overtime chronologically (stable by original index for same date)
  const chronological = [...parsedRows].sort((a, b) => {
    const ad = a.row.date.trim() || '9999-99-99';
    const bd = b.row.date.trim() || '9999-99-99';
    if (ad !== bd) return ad.localeCompare(bd);
    return a.originalIndex - b.originalIndex;
  });

  const thresholdMinutes = Math.round(input.overtimeThresholdHours * 60);
  const weekBillableSoFar = new Map<string, number>();
  const weekTotals = new Map<
    string,
    { billable: number; regular: number; overtime: number; nonBillable: number }
  >();
  const rowResults = new Array<ComputedRowResult>(parsedRows.length);

  for (const item of chronological) {
    const wk = weekTotals.get(item.weekKey) ?? {
      billable: 0,
      regular: 0,
      overtime: 0,
      nonBillable: 0,
    };

    let regularMinutes = 0;
    let overtimeMinutes = 0;
    let nonBillableMinutes = 0;

    if (item.row.billable) {
      if (input.enableOvertime) {
        const used = weekBillableSoFar.get(item.weekKey) ?? 0;
        const remainingRegular = Math.max(0, thresholdMinutes - used);
        regularMinutes = Math.min(item.netMinutes, remainingRegular);
        overtimeMinutes = item.netMinutes - regularMinutes;
        weekBillableSoFar.set(item.weekKey, used + item.netMinutes);
      } else {
        regularMinutes = item.netMinutes;
      }
      wk.billable += item.netMinutes;
      wk.regular += regularMinutes;
      wk.overtime += overtimeMinutes;
    } else {
      nonBillableMinutes = item.netMinutes;
      wk.nonBillable += nonBillableMinutes;
    }

    weekTotals.set(item.weekKey, wk);

    rowResults[item.originalIndex] = {
      id: item.row.id,
      date: item.row.date,
      weekdayIndex: item.weekdayIndex,
      weekKey: item.weekKey,
      startTime: item.row.startTime,
      endTime: item.row.endTime,
      breakMinutes: Math.round(item.row.breakMinutes),
      rawMinutes: item.rawMinutes,
      netMinutes: item.netMinutes,
      hours: item.netMinutes / 60,
      regularMinutes,
      overtimeMinutes,
      nonBillableMinutes,
      regularHours: regularMinutes / 60,
      overtimeHours: overtimeMinutes / 60,
      nonBillableHours: nonBillableMinutes / 60,
      billable: item.row.billable,
      isOvernight: item.isOvernight,
      task: item.row.task,
    };
  }

  const totalMinutesList: number[] = rowResults.map((r) => r.netMinutes);
  const regularMinutesList: number[] = rowResults.map((r) => r.regularMinutes);
  const overtimeMinutesList: number[] = rowResults.map((r) => r.overtimeMinutes);
  const nonBillableMinutesList: number[] = rowResults.map((r) => r.nonBillableMinutes);

  const totalMinutes = totalMinutesList.reduce((acc, v) => acc + v, 0);
  const regularMinutes = regularMinutesList.reduce((acc, v) => acc + v, 0);
  const overtimeMinutes = overtimeMinutesList.reduce((acc, v) => acc + v, 0);
  const nonBillableMinutes = nonBillableMinutesList.reduce((acc, v) => acc + v, 0);
  const billableMinutes = regularMinutes + overtimeMinutes;

  const totalHours = totalMinutes / 60;
  const billableHours = billableMinutes / 60;
  const regularHours = regularMinutes / 60;
  const overtimeHours = overtimeMinutes / 60;
  const nonBillableHours = nonBillableMinutes / 60;
  const billableShare = totalMinutes > 0 ? billableMinutes / totalMinutes : 0;

  const hourlyRate = roundMoney(input.hourlyRate, input.currency);
  const overtimeRate = input.hourlyRate * input.overtimeMultiplier;
  const regularPay = roundMoney((regularMinutes / 60) * input.hourlyRate, input.currency);
  const overtimePay = roundMoney((overtimeMinutes / 60) * overtimeRate, input.currency);
  const laborSubtotal = roundMoney(regularPay + overtimePay, input.currency);
  const expenses = roundMoney(input.expenses, input.currency);
  const grandTotal = roundMoney(laborSubtotal + expenses, input.currency);

  const overnightRows: ComputedRowResult[] = rowResults.filter((r) => r.isOvernight);
  const activeBillableRows: ComputedRowResult[] = rowResults.filter(
    (r) => r.billable && r.netMinutes > 0,
  );

  const weeks: WeeklyBreakdown[] = [...weekTotals.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([weekKey, w]) => ({
      weekKey,
      billableMinutes: w.billable,
      regularMinutes: w.regular,
      overtimeMinutes: w.overtime,
      nonBillableMinutes: w.nonBillable,
      regularHours: w.regular / 60,
      overtimeHours: w.overtime / 60,
      nonBillableHours: w.nonBillable / 60,
    }));

  const periodEnd = computePeriodEnd(input.periodStart, input.periodMode, input.rows);

  return {
    ok: true,
    totals: {
      periodStart: input.periodStart,
      periodEnd,
      currency: input.currency,
      accentHex: getAccentHex(input.accentId),
      paperDimensionsPt: PAPER_DIMENSIONS_PT[input.paperSize],
      rows: rowResults,
      weeks,
      totalMinutes,
      billableMinutes,
      regularMinutes,
      overtimeMinutes,
      nonBillableMinutes,
      totalHours,
      billableHours,
      regularHours,
      overtimeHours,
      nonBillableHours,
      billableShare,
      hourlyRate,
      overtimeRate: roundMoney(overtimeRate, input.currency),
      regularPay,
      overtimePay,
      laborSubtotal,
      expenses,
      grandTotal,
      overnightCount: overnightRows.length,
      billableDaysCount: activeBillableRows.length,
    },
  };
}

function escapeCsvCell(value: string | number | boolean): string {
  const str = String(value);
  // Prevent CSV formula injection in spreadsheet tools
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildTimesheetCsv(input: TimesheetInput, totals: TimesheetTotals): string {
  const header = [
    'Timesheet #',
    'Date',
    'Start',
    'End',
    'Overnight',
    'Unpaid Break (min)',
    'Total Hours',
    'Regular Hours',
    'Overtime Hours',
    'Non-Billable Hours',
    'Billable',
    'Rate',
    'Currency',
    'Project / Task',
  ];
  const lines: string[] = [header.map(escapeCsvCell).join(',')];

  for (const row of totals.rows) {
    lines.push(
      [
        input.timesheetNumber,
        row.date,
        row.startTime,
        row.endTime,
        row.isOvernight ? 'Yes' : 'No',
        row.breakMinutes,
        formatHours(row.hours),
        formatHours(row.regularHours),
        formatHours(row.overtimeHours),
        formatHours(row.nonBillableHours),
        row.billable ? 'Yes' : 'No',
        input.hourlyRate,
        input.currency,
        row.task,
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }

  lines.push(
    [
      input.timesheetNumber,
      'TOTAL',
      '',
      '',
      '',
      '',
      formatHours(totals.totalHours),
      formatHours(totals.regularHours),
      formatHours(totals.overtimeHours),
      formatHours(totals.nonBillableHours),
      '',
      totals.grandTotal,
      totals.currency,
      `Regular: ${formatMoney(totals.regularPay, totals.currency, true)} | OT: ${formatMoney(totals.overtimePay, totals.currency, true)} | Expenses: ${formatMoney(totals.expenses, totals.currency, true)}`,
    ]
      .map(escapeCsvCell)
      .join(','),
  );

  return lines.join('\r\n');
}

export interface SummaryLabels {
  title: string;
  timesheetNo: string;
  period: string;
  contractor: string;
  client: string;
  projectPo: string;
  taxIdRef: string;
  regularHours: string;
  overtimeHours: string;
  nonBillableHours: string;
  laborSubtotal: string;
  expenses: string;
  grandTotal: string;
  billableYes: string;
  billableNo: string;
  notW9Notice: string;
}

export function buildTimesheetSummary(
  input: TimesheetInput,
  totals: TimesheetTotals,
  labels: SummaryLabels,
): string {
  const money = (v: number) => formatMoney(v, totals.currency, false);
  const lines: string[] = [
    labels.title.toUpperCase(),
    `${labels.timesheetNo}: ${input.timesheetNumber || '-'}`,
    `${labels.period}: ${totals.periodStart} -> ${totals.periodEnd}`,
    `${labels.contractor}: ${input.contractorName || '-'}${input.contractorBusiness ? ` (${input.contractorBusiness})` : ''}`,
    `${labels.client}: ${input.clientCompany || '-'}${input.clientName ? ` — ${input.clientName}` : ''}`,
  ];
  if (input.projectPo.trim()) {
    lines.push(`${labels.projectPo}: ${input.projectPo.trim()}`);
  }
  if (input.maskedTaxId.trim()) {
    lines.push(`${labels.taxIdRef}: ${input.maskedTaxId.trim()}`);
  }
  lines.push('');
  for (const row of totals.rows) {
    const timeStr = row.startTime && row.endTime
      ? `${row.startTime}-${row.endTime}${row.isOvernight ? ' (+1d)' : ''}`
      : '--:--';
    const flag = row.billable ? labels.billableYes : labels.billableNo;
    const task = row.task.trim() ? ` | ${row.task.trim()}` : '';
    lines.push(
      `${row.date || '-'}  ${timeStr}  (${row.breakMinutes}m)  ${formatHours(row.hours)}h  [${flag}]${task}`,
    );
  }
  lines.push('');
  lines.push(`${labels.regularHours}: ${formatHours(totals.regularHours)} h × ${money(totals.hourlyRate)} = ${money(totals.regularPay)}`);
  if (input.enableOvertime || totals.overtimeMinutes > 0) {
    lines.push(`${labels.overtimeHours}: ${formatHours(totals.overtimeHours)} h × ${input.overtimeMultiplier}× = ${money(totals.overtimePay)}`);
  }
  lines.push(`${labels.nonBillableHours}: ${formatHours(totals.nonBillableHours)} h`);
  lines.push(`${labels.laborSubtotal}: ${money(totals.laborSubtotal)}`);
  if (totals.expenses > 0) {
    lines.push(`${labels.expenses}: ${money(totals.expenses)}${input.expensesNote.trim() ? ` (${input.expensesNote.trim()})` : ''}`);
  }
  lines.push(`${labels.grandTotal}: ${money(totals.grandTotal)}`);
  lines.push('');
  lines.push(labels.notW9Notice);
  return lines.join('\n');
}

export function buildTimesheetFilename(input: TimesheetInput, ext: 'pdf' | 'csv'): string {
  const num = (input.timesheetNumber || 'timesheet')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'timesheet';
  const period = parseIsoDateUtc(input.periodStart) ? input.periodStart : 'period';
  return `contractor-timesheet-${num}-${period}.${ext}`;
}
