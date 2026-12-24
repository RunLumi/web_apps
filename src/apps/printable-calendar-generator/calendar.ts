export type CalendarLayout = 'monthly' | 'yearly';
export type PaperSize = 'A4' | 'Letter';
export type Orientation = 'landscape' | 'portrait';
export type WeekStart = 0 | 1;

export type CalendarCell = {
  day: number | null;
  isWeekend: boolean;
};

export type CalendarWeek = {
  isoWeek: number;
  cells: CalendarCell[];
};

export type MonthGrid = {
  year: number;
  month: number;
  weeks: CalendarWeek[];
  daysInMonth: number;
};

export const MIN_YEAR = 1970;
export const MAX_YEAR = 2100;

const PAPER_POINTS: Record<PaperSize, readonly [number, number]> = {
  A4: [595.28, 841.89],
  Letter: [612, 792],
};

/**
 * Returns [width, height] in PDF points for the requested paper size and orientation.
 */
export function getPaperDimensions(
  paperSize: PaperSize,
  orientation: Orientation,
): [number, number] {
  const [portraitW, portraitH] = PAPER_POINTS[paperSize];
  return orientation === 'landscape' ? [portraitH, portraitW] : [portraitW, portraitH];
}

/**
 * Generates the default download filename for a calendar PDF.
 */
export function buildPdfFilename(layout: CalendarLayout, year: number, month: number): string {
  if (layout === 'yearly') {
    return `calendar-${year}.pdf`;
  }
  return `calendar-${year}-${String(month).padStart(2, '0')}.pdf`;
}

/**
 * Validates that a year is an integer within the supported calendar range.
 */
export function isValidYear(year: number): boolean {
  return Number.isInteger(year) && year >= MIN_YEAR && year <= MAX_YEAR;
}

/**
 * Computes the UTC ISO-8601 week number (1..53) for a given calendar date.
 */
export function getIsoWeekNumber(year: number, month: number, day: number): number {
  const target = new Date(Date.UTC(year, month - 1, day));
  const isoDay = target.getUTCDay() || 7;
  // Move to Thursday of the same ISO week to determine the ISO week-year.
  target.setUTCDate(target.getUTCDate() + 4 - isoDay);
  const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1));
  return Math.ceil(((target.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
}

/**
 * Builds a monthly calendar grid with 4 to 6 week rows and weekend flags.
 * Returns null if year or month is outside valid integer bounds.
 */
export function buildMonthGrid(
  year: number,
  month: number,
  weekStart: WeekStart,
): MonthGrid | null {
  if (!isValidYear(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    return null;
  }
  if (weekStart !== 0 && weekStart !== 1) {
    return null;
  }

  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const firstDow = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const leadingBlanks = (firstDow - weekStart + 7) % 7;
  const weekCount = Math.ceil((leadingBlanks + daysInMonth) / 7);

  // A row takes the ISO week of its Thursday. Thursday is in the same Monday-Sunday week as the
  // row's other Monday-to-Saturday days, even when the row starts on Sunday. The first valid day
  // would give a Sunday-start row the previous week's number.
  const thursdayColumn = (4 - weekStart + 7) % 7;

  const weeks: CalendarWeek[] = [];
  for (let w = 0; w < weekCount; w++) {
    const cells: CalendarCell[] = [];

    for (let c = 0; c < 7; c++) {
      const dayIndex = w * 7 + c - leadingBlanks + 1;
      const day = dayIndex >= 1 && dayIndex <= daysInMonth ? dayIndex : null;
      const dow = (weekStart + c) % 7;
      cells.push({
        day,
        isWeekend: dow === 0 || dow === 6,
      });
    }

    // May fall outside the month; getIsoWeekNumber normalises such days through Date.UTC.
    const thursdayOfRow = w * 7 - leadingBlanks + 1 + thursdayColumn;
    const isoWeek = getIsoWeekNumber(year, month, thursdayOfRow);
    weeks.push({ isoWeek, cells });
  }

  return { year, month, weeks, daysInMonth };
}

/**
 * Builds all 12 monthly calendar grids for a given year.
 */
export function buildYearGrids(year: number, weekStart: WeekStart): MonthGrid[] | null {
  if (!isValidYear(year) || (weekStart !== 0 && weekStart !== 1)) {
    return null;
  }
  const grids: MonthGrid[] = [];
  for (let month = 1; month <= 12; month++) {
    const grid = buildMonthGrid(year, month, weekStart);
    if (!grid) return null;
    grids.push(grid);
  }
  return grids;
}

/**
 * Folds Unicode text into a WinAnsi-safe string so pdf-lib standard fonts
 * never throw on Vietnamese diacritics, curly punctuation, or non-Latin characters.
 */
export function toWinAnsiSafe(text: string): string {
  return text
    .replace(/[\r\n\t\u00A0]+/g, ' ')
    .replace(/[–—]/g, '-')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/…/g, '...')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/œ/g, 'oe')
    .replace(/Œ/g, 'OE')
    .replace(/ł/g, 'l')
    .replace(/Ł/g, 'L')
    .replace(/ı/g, 'i')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
