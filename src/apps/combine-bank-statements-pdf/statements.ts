export type SortDirection = 'oldest-first' | 'newest-first' | 'manual';

export type DetectedDatePrecision = 'day' | 'month' | 'quarter' | 'year' | 'none';

export type DetectedDate = {
  year: number;
  month: number;
  day?: number;
  quarter?: number;
  precision: DetectedDatePrecision;
  sortKey: number;
  label: string;
  isoMonth: string;
  matchedText: string;
};

export type StatementEntryInput = {
  id: string;
  filename: string;
  pageCount: number;
  labelOverride?: string;
  dateOverride?: string;
  detectedDate?: DetectedDate | null;
};

export type PacketOptions = {
  includeCoverPage: boolean;
  addPageNumbers: boolean;
  duplexPadding: boolean;
  stampStatementLabel: boolean;
  accountName: string;
  taxYear: string;
  headerText: string;
  footerPrefix: string;
};

export type PlannedStatement = {
  id: string;
  order: number;
  filename: string;
  displayLabel: string;
  periodLabel: string;
  isoMonth: string | null;
  detectedPrecision: DetectedDatePrecision;
  sortKey: number | null;
  sourcePages: number;
  startPage: number;
  endPage: number;
  hasBlankPaddingAfter: boolean;
  paddingPage: number | null;
};

export type MissingMonthGap = {
  isoMonth: string;
  year: number;
  month: number;
};

export type PacketPlan = {
  entries: PlannedStatement[];
  coverPageNumber: number | null;
  coverPaddingPage: number | null;
  totalSourcePages: number;
  totalBlankPages: number;
  totalOutputPages: number;
  statementCount: number;
  dateRangeLabel: string | null;
  missingMonths: MissingMonthGap[];
  undatedCount: number;
};

export const MAX_STATEMENT_FILES = 120;
export const MAX_TOTAL_PACKET_PAGES = 2000;
export const LARGE_PACKET_BYTES = 50 * 1024 * 1024;
export const MAX_GAP_SPAN_MONTHS = 120;

const MIN_YEAR = 1990;
const MAX_YEAR = 2099;

const MONTH_NAME_MAP: Readonly<Record<string, number>> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

const MONTH_TOKEN_PATTERN =
  'january|february|march|april|may|june|july|august|september|sept|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|oct|nov|dec';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function isValidYear(year: number): boolean {
  return Number.isInteger(year) && year >= MIN_YEAR && year <= MAX_YEAR;
}

function isValidMonth(month: number): boolean {
  return Number.isInteger(month) && month >= 1 && month <= 12;
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (!isValidYear(year) || !isValidMonth(month)) return false;
  if (!Number.isInteger(day) || day < 1) return false;
  return day <= daysInMonth(year, month);
}

function buildDate(
  year: number,
  month: number,
  precision: DetectedDatePrecision,
  matchedText: string,
  day?: number,
  quarter?: number,
): DetectedDate {
  const safeDay = day ?? 1;
  const isoMonth = `${year}-${pad2(month)}`;
  let label = String(year);
  if (precision === 'day' && day !== undefined) {
    label = `${year}-${pad2(month)}-${pad2(day)}`;
  } else if (precision === 'month') {
    label = isoMonth;
  } else if (precision === 'quarter' && quarter !== undefined) {
    label = `${year} Q${quarter}`;
  }
  return {
    year,
    month,
    day: precision === 'day' ? day : undefined,
    quarter: precision === 'quarter' ? quarter : undefined,
    precision,
    sortKey: year * 10000 + month * 100 + safeDay,
    label,
    isoMonth,
    matchedText,
  };
}

function stripPdfExtension(filename: string): string {
  return filename.replace(/\.pdf$/i, '').trim();
}

/**
 * Detects a statement date from common bank PDF filenames such as:
 * - 2026-03-31-checking.pdf
 * - 2026-03-checking.pdf
 * - Statement_Jan_2026.pdf
 * - 202602_Chase.pdf
 * - 04-2026-Visa.pdf
 * - Q1_2026.pdf
 * - 2025-annual-summary.pdf
 */
export function parseStatementDate(filename: string): DetectedDate | null {
  const stem = stripPdfExtension(filename);
  if (!stem) return null;

  // 1. Quarter + Year: Q1_2026, Q1 2026, 2026-Q1, 2026Q2
  const qFirst = stem.match(/(?:^|[^a-z0-9])q([1-4])[\s._-]*(19\d{2}|20\d{2})(?:$|[^0-9])/i);
  if (qFirst) {
    const quarter = Number(qFirst[1]);
    const year = Number(qFirst[2]);
    if (isValidYear(year)) {
      return buildDate(year, (quarter - 1) * 3 + 1, 'quarter', qFirst[0].replace(/^[^a-z0-9]+|[^0-9]+$/gi, ''), undefined, quarter);
    }
  }
  const qLast = stem.match(/(?:^|[^0-9])(19\d{2}|20\d{2})[\s._-]*q([1-4])(?:$|[^a-z0-9])/i);
  if (qLast) {
    const year = Number(qLast[1]);
    const quarter = Number(qLast[2]);
    if (isValidYear(year)) {
      return buildDate(year, (quarter - 1) * 3 + 1, 'quarter', qLast[0].replace(/^[^0-9]+|[^a-z0-9]+$/gi, ''), undefined, quarter);
    }
  }

  // 2. Full ISO date: 2026-03-31, 2026_03_31, 2026.03.31
  const isoFull = stem.match(/(?:^|[^0-9])(19\d{2}|20\d{2})[-_./](0?[1-9]|1[0-2])[-_./](0?[1-9]|[12]\d|3[01])(?:$|[^0-9])/);
  if (isoFull) {
    const year = Number(isoFull[1]);
    const month = Number(isoFull[2]);
    const day = Number(isoFull[3]);
    if (isValidCalendarDate(year, month, day)) {
      return buildDate(year, month, 'day', `${isoFull[1]}-${pad2(month)}-${pad2(day)}`, day);
    }
  }

  // 3. Compact 8-digit date: 20260331
  const compactFull = stem.match(/(?:^|[^0-9])(19\d{2}|20\d{2})(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])(?:$|[^0-9])/);
  if (compactFull) {
    const year = Number(compactFull[1]);
    const month = Number(compactFull[2]);
    const day = Number(compactFull[3]);
    if (isValidCalendarDate(year, month, day)) {
      return buildDate(year, month, 'day', `${compactFull[1]}${compactFull[2]}${compactFull[3]}`, day);
    }
  }

  // 4. Day + Month name + Year: 31-Mar-2026, 15 Jan 2026
  const dmyName = stem.match(
    new RegExp(`(?:^|[^a-z0-9])(0?[1-9]|[12]\\d|3[01])[\\s._-]*(${MONTH_TOKEN_PATTERN})[\\s._-]*(19\\d{2}|20\\d{2})(?:$|[^0-9])`, 'i'),
  );
  if (dmyName) {
    const day = Number(dmyName[1]);
    const month = MONTH_NAME_MAP[dmyName[2].toLowerCase()];
    const year = Number(dmyName[3]);
    if (month && isValidCalendarDate(year, month, day)) {
      return buildDate(year, month, 'day', `${day} ${dmyName[2]} ${year}`, day);
    }
  }

  // 5. Month name + Day + Year: Jan_31_2026, March 15 2026
  const mdyName = stem.match(
    new RegExp(`(?:^|[^a-z])(${MONTH_TOKEN_PATTERN})[\\s._-]+(0?[1-9]|[12]\\d|3[01])(?:st|nd|rd|th)?[\\s._,-]+(19\\d{2}|20\\d{2})(?:$|[^0-9])`, 'i'),
  );
  if (mdyName) {
    const month = MONTH_NAME_MAP[mdyName[1].toLowerCase()];
    const day = Number(mdyName[2]);
    const year = Number(mdyName[3]);
    if (month && isValidCalendarDate(year, month, day)) {
      return buildDate(year, month, 'day', `${mdyName[1]} ${day} ${year}`, day);
    }
  }

  // 6. Month name + Year: Statement_Jan_2026, feb2026, March 2026
  const myName = stem.match(
    new RegExp(`(?:^|[^a-z])(${MONTH_TOKEN_PATTERN})[\\s._-]*(19\\d{2}|20\\d{2})(?:$|[^0-9])`, 'i'),
  );
  if (myName) {
    const month = MONTH_NAME_MAP[myName[1].toLowerCase()];
    const year = Number(myName[2]);
    if (month && isValidYear(year)) {
      return buildDate(year, month, 'month', `${myName[1]} ${year}`);
    }
  }

  // 7. Year + Month name: 2026_Jan_Chase, 2026-January
  const ymName = stem.match(
    new RegExp(`(?:^|[^0-9])(19\\d{2}|20\\d{2})[\\s._-]*(${MONTH_TOKEN_PATTERN})(?:$|[^a-z])`, 'i'),
  );
  if (ymName) {
    const year = Number(ymName[1]);
    const month = MONTH_NAME_MAP[ymName[2].toLowerCase()];
    if (month && isValidYear(year)) {
      return buildDate(year, month, 'month', `${year} ${ymName[2]}`);
    }
  }

  // 8. ISO Year-Month: 2026-03, 2026_03, 2026.03
  const isoMonth = stem.match(/(?:^|[^0-9])(19\d{2}|20\d{2})[-_./](0[1-9]|1[0-2])(?:$|[^0-9])/);
  if (isoMonth) {
    const year = Number(isoMonth[1]);
    const month = Number(isoMonth[2]);
    if (isValidYear(year) && isValidMonth(month)) {
      return buildDate(year, month, 'month', `${isoMonth[1]}-${isoMonth[2]}`);
    }
  }

  // 9. Compact 6-digit YYYYMM: 202602_Chase, stmt202602
  const compactMonth = stem.match(/(?:^|[^0-9])(19\d{2}|20\d{2})(0[1-9]|1[0-2])(?:$|[^0-9])/);
  if (compactMonth) {
    const year = Number(compactMonth[1]);
    const month = Number(compactMonth[2]);
    if (isValidYear(year) && isValidMonth(month)) {
      return buildDate(year, month, 'month', `${compactMonth[1]}${compactMonth[2]}`);
    }
  }

  // 10. Month-Year numeric: 04-2026-Visa, 04_2026, 4.2026
  const monthYear = stem.match(/(?:^|[^0-9])(0?[1-9]|1[0-2])[-_./](19\d{2}|20\d{2})(?:$|[^0-9])/);
  if (monthYear) {
    const month = Number(monthYear[1]);
    const year = Number(monthYear[2]);
    if (isValidYear(year) && isValidMonth(month)) {
      return buildDate(year, month, 'month', `${monthYear[1]}-${monthYear[2]}`);
    }
  }

  // 11. Standalone year fallback: 2025-annual-summary
  const yearOnly = stem.match(/(?:^|[^0-9])(19\d{2}|20\d{2})(?:$|[^0-9])/);
  if (yearOnly) {
    const year = Number(yearOnly[1]);
    if (isValidYear(year)) {
      return buildDate(year, 1, 'year', yearOnly[1]);
    }
  }

  return null;
}

/**
 * Parses a manual user date override such as "2026-03", "2026-03-31", "03/2026",
 * "Mar 2026", "Q1 2026", or "2026".
 */
export function parseDateOverride(raw: string): DetectedDate | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  return parseStatementDate(trimmed);
}

export function isValidDateOverride(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  return parseDateOverride(trimmed) !== null;
}

export function resolveEffectiveDate(
  filename: string,
  dateOverride?: string,
  cachedDetected?: DetectedDate | null,
): DetectedDate | null {
  const override = dateOverride?.trim();
  if (override) {
    const parsedOverride = parseDateOverride(override);
    if (parsedOverride) return parsedOverride;
  }
  return cachedDetected !== undefined ? cachedDetected : parseStatementDate(filename);
}

/**
 * Derives a clean, readable display label for a statement entry.
 */
export function deriveDisplayLabel(filename: string, labelOverride?: string): string {
  const custom = labelOverride?.trim();
  if (custom) return custom;
  const stem = stripPdfExtension(filename);
  const cleaned = stem.replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim();
  return cleaned || filename;
}

/**
 * Sorts statements chronologically while keeping undated files together at the end.
 */
export function sortStatements<
  T extends {
    id: string;
    filename: string;
    dateOverride?: string;
    detectedDate?: DetectedDate | null;
  },
>(items: readonly T[], direction: SortDirection): T[] {
  const copy = items.slice();
  if (direction === 'manual') return copy;

  return copy.sort((a, b) => {
    const dateA = resolveEffectiveDate(a.filename, a.dateOverride, a.detectedDate);
    const dateB = resolveEffectiveDate(b.filename, b.dateOverride, b.detectedDate);

    if (dateA && !dateB) return -1;
    if (!dateA && dateB) return 1;
    if (dateA && dateB && dateA.sortKey !== dateB.sortKey) {
      return direction === 'oldest-first'
        ? dateA.sortKey - dateB.sortKey
        : dateB.sortKey - dateA.sortKey;
    }

    const nameCmp = a.filename.localeCompare(b.filename);
    if (nameCmp !== 0) return nameCmp;
    return a.id.localeCompare(b.id);
  });
}

export function moveItem<T>(items: readonly T[], fromIndex: number, toIndex: number): T[] {
  if (
    fromIndex < 0 ||
    fromIndex >= items.length ||
    toIndex < 0 ||
    toIndex >= items.length ||
    fromIndex === toIndex
  ) {
    return items.slice();
  }
  const next = items.slice();
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

/**
 * Detects missing calendar months between the earliest and latest monthly/daily statements.
 * Quarterly and annual-only entries are ignored so they do not trigger false gaps.
 */
export function detectMissingMonths(entries: readonly PlannedStatement[]): MissingMonthGap[] {
  const monthlyEntries: PlannedStatement[] = entries.filter(
    (e) =>
      e.isoMonth !== null &&
      (e.detectedPrecision === 'month' || e.detectedPrecision === 'day'),
  );
  if (monthlyEntries.length < 2) return [];

  const monthIndices: number[] = [];
  const presentSet = new Set<string>();

  for (const entry of monthlyEntries) {
    if (!entry.isoMonth) continue;
    const [yStr, mStr] = entry.isoMonth.split('-');
    const year = Number(yStr);
    const month = Number(mStr);
    if (!isValidYear(year) || !isValidMonth(month)) continue;
    presentSet.add(entry.isoMonth);
    monthIndices.push(year * 12 + (month - 1));
  }

  if (monthIndices.length < 2) return [];

  let minIdx = monthIndices[0];
  let maxIdx = monthIndices[0];
  for (let i = 1; i < monthIndices.length; i += 1) {
    if (monthIndices[i] < minIdx) minIdx = monthIndices[i];
    if (monthIndices[i] > maxIdx) maxIdx = monthIndices[i];
  }

  if (maxIdx - minIdx <= 1 || maxIdx - minIdx > MAX_GAP_SPAN_MONTHS) {
    return [];
  }

  const gaps: MissingMonthGap[] = [];
  for (let idx = minIdx + 1; idx < maxIdx; idx += 1) {
    const year = Math.floor(idx / 12);
    const month = (idx % 12) + 1;
    const isoMonth = `${year}-${pad2(month)}`;
    if (!presentSet.has(isoMonth)) {
      gaps.push({ isoMonth, year, month });
    }
  }

  return gaps;
}

export function formatPageRange(startPage: number, endPage: number): string {
  return startPage === endPage ? String(startPage) : `${startPage}–${endPage}`;
}

/**
 * Builds the exact merged PDF page plan including cover/TOC page numbers,
 * odd-page duplex padding blank pages, date range, and missing-month audit.
 */
export function buildPacketPlan(
  entries: readonly StatementEntryInput[],
  options: Pick<PacketOptions, 'includeCoverPage' | 'duplexPadding'>,
): PacketPlan {
  if (entries.length === 0) {
    return {
      entries: [],
      coverPageNumber: options.includeCoverPage ? 1 : null,
      coverPaddingPage: null,
      totalSourcePages: 0,
      totalBlankPages: 0,
      totalOutputPages: options.includeCoverPage ? 1 : 0,
      statementCount: 0,
      dateRangeLabel: null,
      missingMonths: [],
      undatedCount: 0,
    };
  }

  const coverPageNumber = options.includeCoverPage ? 1 : null;
  let cursor = options.includeCoverPage ? 2 : 1;
  let coverPaddingPage: number | null = null;
  let totalBlankPages = 0;

  if (options.includeCoverPage && options.duplexPadding && cursor % 2 === 0) {
    // Keep cover as a standalone front sheet so Statement 1 starts on odd page 3.
    coverPaddingPage = cursor;
    cursor += 1;
    totalBlankPages += 1;
  }

  let totalSourcePages = 0;
  let undatedCount = 0;
  const planned: PlannedStatement[] = [];

  for (let i = 0; i < entries.length; i += 1) {
    const item = entries[i];
    const safePages = Math.max(1, Math.floor(item.pageCount));
    const effectiveDate = resolveEffectiveDate(item.filename, item.dateOverride, item.detectedDate);
    if (!effectiveDate) {
      undatedCount += 1;
    }

    const startPage = cursor;
    const endPage = startPage + safePages - 1;
    cursor = endPage + 1;
    totalSourcePages += safePages;

    const isLast = i === entries.length - 1;
    let hasBlankPaddingAfter = false;
    let paddingPage: number | null = null;

    if (!isLast && options.duplexPadding && cursor % 2 === 0) {
      hasBlankPaddingAfter = true;
      paddingPage = cursor;
      cursor += 1;
      totalBlankPages += 1;
    }

    planned.push({
      id: item.id,
      order: i + 1,
      filename: item.filename,
      displayLabel: deriveDisplayLabel(item.filename, item.labelOverride),
      periodLabel: effectiveDate ? effectiveDate.label : '—',
      isoMonth: effectiveDate ? effectiveDate.isoMonth : null,
      detectedPrecision: effectiveDate ? effectiveDate.precision : 'none',
      sortKey: effectiveDate ? effectiveDate.sortKey : null,
      sourcePages: safePages,
      startPage,
      endPage,
      hasBlankPaddingAfter,
      paddingPage,
    });
  }

  const datedEntries: PlannedStatement[] = planned.filter((p) => p.sortKey !== null);
  let dateRangeLabel: string | null = null;
  if (datedEntries.length > 0) {
    const sortedDated = datedEntries.slice().sort((a, b) => (a.sortKey ?? 0) - (b.sortKey ?? 0));
    const first = sortedDated[0].periodLabel;
    const last = sortedDated[sortedDated.length - 1].periodLabel;
    dateRangeLabel = first === last ? first : `${first} → ${last}`;
  }

  const missingMonths = detectMissingMonths(planned);
  const totalOutputPages = cursor - 1;

  return {
    entries: planned,
    coverPageNumber,
    coverPaddingPage,
    totalSourcePages,
    totalBlankPages,
    totalOutputPages,
    statementCount: planned.length,
    dateRangeLabel,
    missingMonths,
    undatedCount,
  };
}

/**
 * Infers the most common year from planned statements for quick tax-year defaults.
 */
export function inferTaxYear(entries: readonly PlannedStatement[]): string {
  const counts = new Map<string, number>();
  for (const entry of entries) {
    if (!entry.isoMonth) continue;
    const year = entry.isoMonth.slice(0, 4);
    counts.set(year, (counts.get(year) ?? 0) + 1);
  }
  let bestYear = '';
  let bestCount = 0;
  for (const [year, count] of counts.entries()) {
    if (count > bestCount || (count === bestCount && year > bestYear)) {
      bestYear = year;
      bestCount = count;
    }
  }
  return bestYear;
}

/**
 * Sanitizes a raw string into a safe cross-platform filename stem.
 */
export function sanitizeFilenameStem(raw: string): string {
  const normalized = raw
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return normalized;
}

/**
 * Builds a descriptive output PDF filename for the combined packet.
 */
export function buildPacketFilename(
  accountName: string,
  taxYear: string,
  statementCount: number,
): string {
  const parts: string[] = [];
  const acct = sanitizeFilenameStem(accountName);
  const year = sanitizeFilenameStem(taxYear);
  if (acct) parts.push(acct);
  if (year) parts.push(year);
  parts.push('bank-statements');
  if (statementCount > 0) {
    parts.push(`${statementCount}-files`);
  }
  return `${parts.join('-')}.pdf`;
}

/**
 * Formats a clean plain-text packet Table of Contents summary for copying or accountant notes.
 */
export function formatPacketSummaryText(
  plan: PacketPlan,
  meta: { accountName?: string; taxYear?: string } = {},
): string {
  const lines: string[] = [];
  const titleParts: string[] = [];
  if (meta.accountName?.trim()) titleParts.push(meta.accountName.trim());
  if (meta.taxYear?.trim()) titleParts.push(meta.taxYear.trim());
  lines.push(
    titleParts.length > 0 ? `${titleParts.join(' — ')} Bank Statements Packet` : 'Bank Statements Packet',
  );
  lines.push(
    `Statements: ${plan.statementCount} | Source pages: ${plan.totalSourcePages} | Blank duplex pages: ${plan.totalBlankPages} | Total pages: ${plan.totalOutputPages}`,
  );
  if (plan.dateRangeLabel) {
    lines.push(`Period coverage: ${plan.dateRangeLabel}`);
  }
  if (plan.missingMonths.length > 0) {
    lines.push(`Missing months: ${plan.missingMonths.map((g) => g.isoMonth).join(', ')}`);
  }
  lines.push('');

  if (plan.coverPageNumber !== null) {
    lines.push(`Cover / Index — p. ${plan.coverPageNumber}`);
  }
  if (plan.coverPaddingPage !== null) {
    lines.push(`Blank duplex separator — p. ${plan.coverPaddingPage}`);
  }
  for (const entry of plan.entries) {
    const period = entry.periodLabel !== '—' ? ` [${entry.periodLabel}]` : '';
    lines.push(
      `${entry.order}. ${entry.displayLabel}${period} — pp. ${formatPageRange(entry.startPage, entry.endPage)} (${entry.sourcePages}p)`,
    );
    if (entry.hasBlankPaddingAfter && entry.paddingPage !== null) {
      lines.push(`   Blank duplex separator — p. ${entry.paddingPage}`);
    }
  }
  return lines.join('\n');
}

/**
 * Checks whether any source statement PDF exceeds the soft memory warning threshold.
 */
export function isLargePacket(totalBytes: number): boolean {
  return totalBytes > LARGE_PACKET_BYTES;
}

/**
 * Converts arbitrary Unicode text (including Vietnamese diacritics and smart punctuation)
 * to clean WinAnsi-safe ASCII text so pdf-lib's StandardFonts never throw encoding errors.
 */
export function toPdfSafeText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[–—]/g, '-')
    .replace(/[→]/g, '->')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[•·]/g, '-')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
