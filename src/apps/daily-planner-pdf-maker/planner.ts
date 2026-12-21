export const PAPER_SIZE_IDS = ['letter', 'a4', 'a5'] as const;
export type PaperSizeId = (typeof PAPER_SIZE_IDS)[number];

export const LAYOUT_ARCHETYPE_IDS = ['classic', 'deep-work', 'minimal', 'executive'] as const;
export type LayoutArchetypeId = (typeof LAYOUT_ARCHETYPE_IDS)[number];

export const PALETTE_IDS = ['charcoal', 'slate', 'sage', 'terracotta', 'bw'] as const;
export type PaletteId = (typeof PALETTE_IDS)[number];

export const PLANNER_MODE_IDS = ['blank', 'agenda'] as const;
export type PlannerModeId = (typeof PLANNER_MODE_IDS)[number];

export const CLOCK_FORMAT_IDS = ['12h', '24h'] as const;
export type ClockFormatId = (typeof CLOCK_FORMAT_IDS)[number];

export const INTERVAL_MINUTES_OPTIONS = [30, 60] as const;
export type IntervalMinutes = (typeof INTERVAL_MINUTES_OPTIONS)[number];

export const MIN_START_HOUR = 5;
export const MAX_START_HOUR = 21;
export const MIN_END_HOUR = 7;
export const MAX_END_HOUR = 23;
export const MIN_HOURS_SPAN = 2;
export const MIN_PACK_DAYS = 1;
export const MAX_PACK_DAYS = 14;
export const HOLE_PUNCH_EXTRA_PT = 20;
export const MAX_TITLE_LENGTH = 60;
export const MAX_ITEM_LENGTH = 110;
export const MAX_NOTES_LENGTH = 1200;
export const MAX_PRIORITIES = 3;
export const MAX_TASKS = 10;
export const WATER_DROPLET_COUNT = 8;
export const ENERGY_LEVEL_COUNT = 5;
export const DEFAULT_START_DATE = '2026-10-14';

export interface RgbNormalized {
  r: number;
  g: number;
  b: number;
}

export interface PaperSpec {
  id: PaperSizeId;
  widthPt: number;
  heightPt: number;
  marginTopPt: number;
  marginRightPt: number;
  marginBottomPt: number;
  marginLeftPt: number;
  headerHeightPt: number;
  gapPt: number;
}

export const PAPER_SPECS: Record<PaperSizeId, PaperSpec> = {
  letter: {
    id: 'letter',
    widthPt: 612,
    heightPt: 792,
    marginTopPt: 28,
    marginRightPt: 28,
    marginBottomPt: 26,
    marginLeftPt: 28,
    headerHeightPt: 46,
    gapPt: 12,
  },
  a4: {
    id: 'a4',
    widthPt: 595.28,
    heightPt: 841.89,
    marginTopPt: 28,
    marginRightPt: 28,
    marginBottomPt: 26,
    marginLeftPt: 28,
    headerHeightPt: 48,
    gapPt: 12,
  },
  a5: {
    id: 'a5',
    widthPt: 419.53,
    heightPt: 595.28,
    marginTopPt: 20,
    marginRightPt: 18,
    marginBottomPt: 18,
    marginLeftPt: 18,
    headerHeightPt: 38,
    gapPt: 8,
  },
};

export interface PlannerPalette {
  id: PaletteId;
  primaryHex: string;
  accentHex: string;
  subtleHex: string;
  ruleHex: string;
  dotHex: string;
  tintHex: string;
  softBandHex: string;
  textHex: string;
  primaryRgb: RgbNormalized;
  accentRgb: RgbNormalized;
  subtleRgb: RgbNormalized;
  ruleRgb: RgbNormalized;
  dotRgb: RgbNormalized;
  tintRgb: RgbNormalized;
  softBandRgb: RgbNormalized;
  textRgb: RgbNormalized;
}

function hexToRgb(hex: string): RgbNormalized {
  const clean = hex.replace('#', '');
  const n = Number.parseInt(clean, 16);
  return {
    r: ((n >> 16) & 255) / 255,
    g: ((n >> 8) & 255) / 255,
    b: (n & 255) / 255,
  };
}

function makePalette(
  id: PaletteId,
  colors: {
    primaryHex: string;
    accentHex: string;
    subtleHex: string;
    ruleHex: string;
    dotHex: string;
    tintHex: string;
    softBandHex: string;
    textHex: string;
  },
): PlannerPalette {
  return {
    id,
    ...colors,
    primaryRgb: hexToRgb(colors.primaryHex),
    accentRgb: hexToRgb(colors.accentHex),
    subtleRgb: hexToRgb(colors.subtleHex),
    ruleRgb: hexToRgb(colors.ruleHex),
    dotRgb: hexToRgb(colors.dotHex),
    tintRgb: hexToRgb(colors.tintHex),
    softBandRgb: hexToRgb(colors.softBandHex),
    textRgb: hexToRgb(colors.textHex),
  };
}

export const PLANNER_PALETTES: Record<PaletteId, PlannerPalette> = {
  charcoal: makePalette('charcoal', {
    primaryHex: '#232320',
    accentHex: '#4f4c46',
    subtleHex: '#6c6861',
    ruleHex: '#d8d4cd',
    dotHex: '#c7c2b9',
    tintHex: '#f5f3ef',
    softBandHex: '#faf9f7',
    textHex: '#1f1f1c',
  }),
  slate: makePalette('slate', {
    primaryHex: '#24364a',
    accentHex: '#446282',
    subtleHex: '#5c748e',
    ruleHex: '#cfd9e3',
    dotHex: '#b8c8d8',
    tintHex: '#f0f4f8',
    softBandHex: '#f6f9fc',
    textHex: '#1a2736',
  }),
  sage: makePalette('sage', {
    primaryHex: '#2e4438',
    accentHex: '#4d6f5c',
    subtleHex: '#647d6e',
    ruleHex: '#d0dbd3',
    dotHex: '#b8cabd',
    tintHex: '#f1f5f2',
    softBandHex: '#f7faf8',
    textHex: '#1d2d24',
  }),
  terracotta: makePalette('terracotta', {
    primaryHex: '#733b2c',
    accentHex: '#a35842',
    subtleHex: '#8a6154',
    ruleHex: '#e4d3cd',
    dotHex: '#d4bcb4',
    tintHex: '#f9f2ef',
    softBandHex: '#fcf8f6',
    textHex: '#331d16',
  }),
  bw: makePalette('bw', {
    primaryHex: '#111111',
    accentHex: '#333333',
    subtleHex: '#555555',
    ruleHex: '#cccccc',
    dotHex: '#bbbbbb',
    tintHex: '#ffffff',
    softBandHex: '#ffffff',
    textHex: '#000000',
  }),
};

export interface AgendaContent {
  priorities: string[];
  tasks: string[];
  secondaryList: string[];
  scheduleEntries: Record<string, string>;
  notes: string;
  gratitude: string;
  tomorrow: string;
}

export interface PlannerConfig {
  mode: PlannerModeId;
  archetype: LayoutArchetypeId;
  paper: PaperSizeId;
  palette: PaletteId;
  startHour: number;
  endHour: number;
  intervalMinutes: IntervalMinutes;
  clockFormat: ClockFormatId;
  packDays: number;
  autoDate: boolean;
  startDate: string;
  customTitle: string;
  holePunchMargin: boolean;
  showWater: boolean;
  showEnergy: boolean;
  showGratitude: boolean;
  showTomorrow: boolean;
  showPageNumbers: boolean;
  agenda: AgendaContent;
}

export const EMPTY_AGENDA: AgendaContent = {
  priorities: ['', '', ''],
  tasks: ['', '', '', '', ''],
  secondaryList: ['', '', ''],
  scheduleEntries: {},
  notes: '',
  gratitude: '',
  tomorrow: '',
};

export const DEFAULT_PLANNER_CONFIG: PlannerConfig = {
  mode: 'blank',
  archetype: 'classic',
  paper: 'a4',
  palette: 'charcoal',
  startHour: 6,
  endHour: 21,
  intervalMinutes: 60,
  clockFormat: '12h',
  packDays: 7,
  autoDate: true,
  startDate: DEFAULT_START_DATE,
  customTitle: '',
  holePunchMargin: false,
  showWater: true,
  showEnergy: true,
  showGratitude: true,
  showTomorrow: true,
  showPageNumbers: true,
  agenda: { ...EMPTY_AGENDA },
};

export type ValidationErrorCode =
  | 'INVALID_START_HOUR'
  | 'INVALID_END_HOUR'
  | 'SPAN_TOO_SHORT'
  | 'INVALID_PACK_DAYS'
  | 'INVALID_START_DATE';

export interface PlannerValidationError {
  code: ValidationErrorCode;
  field: 'startHour' | 'endHour' | 'packDays' | 'startDate';
}

export interface TimeSlot {
  index: number;
  key: string;
  startMinutes: number;
  endMinutes: number;
  hour: number;
  minute: number;
  label: string;
  shortLabel: string;
  isHour: boolean;
  isAfternoon: boolean;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface LineSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface DotPoint {
  x: number;
  y: number;
}

export interface CheckRow {
  x: number;
  y: number;
  width: number;
  height: number;
  boxSize: number;
  boxX: number;
  boxY: number;
  lineStartX: number;
  lineEndX: number;
  baselineY: number;
  dashed: boolean;
  numberLabel?: string;
}

export interface SectionBox {
  id:
    | 'priorities'
    | 'tasks'
    | 'admin'
    | 'shutdown'
    | 'meetings'
    | 'waiting'
    | 'notes'
    | 'reflection'
    | 'focus-banner';
  kind: 'numbered' | 'checkbox' | 'lined' | 'dot' | 'focus-line';
  box: Rect;
  headerHeight: number;
  inner: Rect;
  rows: CheckRow[];
  lines: LineSegment[];
  dots: DotPoint[];
}

export interface ScheduleRowGeometry {
  slot: TimeSlot;
  row: Rect;
  labelWidth: number;
  textBaselineY: number;
  accentBand: boolean;
  dividerY: number;
  isTopBorder: boolean;
}

export interface ScheduleSection {
  titleKey: 'schedule' | 'focusBlocks' | 'timeline' | 'morning' | 'afternoon';
  box: Rect;
  headerHeight: number;
  rows: ScheduleRowGeometry[];
  labelColWidth: number;
}

export interface WaterModuleGeometry {
  box: Rect;
  droplets: { cx: number; cy: number; size: number }[];
}

export interface EnergyModuleGeometry {
  box: Rect;
  circles: { cx: number; cy: number; r: number; value: number }[];
}

export interface TextLineModuleGeometry {
  id: 'gratitude' | 'tomorrow';
  box: Rect;
  line: LineSegment;
  textX: number;
  textBaselineY: number;
}

export interface PunchGuide {
  cx: number;
  cy: number;
  r: number;
}

export interface DailyPlannerLayout {
  pageWidth: number;
  pageHeight: number;
  safeRect: Rect;
  headerBox: Rect;
  headerTitleY: number;
  headerDateBaselineY: number;
  headerFocusBox: Rect | null;
  scheduleSections: ScheduleSection[];
  sections: SectionBox[];
  waterModule: WaterModuleGeometry | null;
  energyModule: EnergyModuleGeometry | null;
  gratitudeModule: TextLineModuleGeometry | null;
  tomorrowModule: TextLineModuleGeometry | null;
  footerY: number | null;
  punchGuides: PunchGuide[];
  compact: boolean;
  scheduleFontSizePt: number;
  sectionLabelFontSizePt: number;
  bodyFontSizePt: number;
  totalSlots: number;
  marginLeftPt: number;
  marginRightPt: number;
  marginTopPt: number;
  marginBottomPt: number;
}

export interface SheetDayMeta {
  pageIndex: number;
  pageNumber: number;
  totalPages: number;
  isoDate: string | null;
  weekdayIndex: number | null;
  year: number | null;
  month: number | null;
  day: number | null;
}

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function parseIsoDate(raw: string): { year: number; month: number; day: number } | null {
  const trimmed = raw.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1900 || year > 2199 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

export function addDaysToIsoDate(isoDate: string, offsetDays: number): string | null {
  const parsed = parseIsoDate(isoDate);
  if (!parsed) return null;
  const dt = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day + Math.trunc(offsetDays)));
  const y = String(dt.getUTCFullYear()).padStart(4, '0');
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getWeekdayIndex(isoDate: string): number | null {
  const parsed = parseIsoDate(isoDate);
  if (!parsed) return null;
  const dt = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day));
  return dt.getUTCDay();
}

export function buildSheetDays(config: PlannerConfig): SheetDayMeta[] {
  const totalPages =
    config.mode === 'agenda'
      ? 1
      : clamp(Math.round(config.packDays), MIN_PACK_DAYS, MAX_PACK_DAYS);
  const out: SheetDayMeta[] = [];

  for (let i = 0; i < totalPages; i += 1) {
    let isoDate: string | null = null;
    let weekdayIndex: number | null = null;
    let year: number | null = null;
    let month: number | null = null;
    let day: number | null = null;

    if (config.autoDate || config.mode === 'agenda') {
      const shifted = addDaysToIsoDate(config.startDate, i);
      if (shifted) {
        const parsed = parseIsoDate(shifted);
        if (parsed) {
          isoDate = shifted;
          weekdayIndex = getWeekdayIndex(shifted);
          year = parsed.year;
          month = parsed.month;
          day = parsed.day;
        }
      }
    }

    out.push({
      pageIndex: i,
      pageNumber: i + 1,
      totalPages,
      isoDate,
      weekdayIndex,
      year,
      month,
      day,
    });
  }

  return out;
}

export function validatePlannerConfig(config: PlannerConfig): PlannerValidationError[] {
  const errors: PlannerValidationError[] = [];

  if (
    !Number.isInteger(config.startHour) ||
    config.startHour < MIN_START_HOUR ||
    config.startHour > MAX_START_HOUR
  ) {
    errors.push({ code: 'INVALID_START_HOUR', field: 'startHour' });
  }

  if (
    !Number.isInteger(config.endHour) ||
    config.endHour < MIN_END_HOUR ||
    config.endHour > MAX_END_HOUR
  ) {
    errors.push({ code: 'INVALID_END_HOUR', field: 'endHour' });
  }

  if (
    Number.isInteger(config.startHour) &&
    Number.isInteger(config.endHour) &&
    config.endHour - config.startHour < MIN_HOURS_SPAN
  ) {
    errors.push({ code: 'SPAN_TOO_SHORT', field: 'endHour' });
  }

  if (
    config.mode === 'blank' &&
    (!Number.isInteger(config.packDays) ||
      config.packDays < MIN_PACK_DAYS ||
      config.packDays > MAX_PACK_DAYS)
  ) {
    errors.push({ code: 'INVALID_PACK_DAYS', field: 'packDays' });
  }

  if ((config.autoDate || config.mode === 'agenda') && !parseIsoDate(config.startDate)) {
    errors.push({ code: 'INVALID_START_DATE', field: 'startDate' });
  }

  return errors;
}

export function formatSlotKey(hour: number, minute: number): string {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export function formatClockLabel(
  hour: number,
  minute: number,
  clockFormat: ClockFormatId,
  compact = false,
): string {
  const mm = String(minute).padStart(2, '0');
  if (clockFormat === '24h') {
    return `${String(hour).padStart(2, '0')}:${mm}`;
  }
  const suffix = hour < 12 ? 'AM' : 'PM';
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  if (compact) {
    return minute === 0 ? `${h12} ${suffix}` : `${h12}:${mm}`;
  }
  return `${h12}:${mm} ${suffix}`;
}

export function generateTimeSlots(
  startHour: number,
  endHour: number,
  intervalMinutes: IntervalMinutes,
  clockFormat: ClockFormatId,
): TimeSlot[] {
  const safeStart = clamp(Math.floor(startHour), MIN_START_HOUR, MAX_START_HOUR);
  const safeEnd = clamp(Math.floor(endHour), safeStart + MIN_HOURS_SPAN, MAX_END_HOUR);
  const safeInterval: IntervalMinutes = intervalMinutes === 30 ? 30 : 60;

  const slots: TimeSlot[] = [];
  let index = 0;
  for (let mins = safeStart * 60; mins < safeEnd * 60; mins += safeInterval) {
    const hour = Math.floor(mins / 60);
    const minute = mins % 60;
    slots.push({
      index,
      key: formatSlotKey(hour, minute),
      startMinutes: mins,
      endMinutes: mins + safeInterval,
      hour,
      minute,
      label: formatClockLabel(hour, minute, clockFormat, false),
      shortLabel: formatClockLabel(hour, minute, clockFormat, true),
      isHour: minute === 0,
      isAfternoon: hour >= 12,
    });
    index += 1;
  }

  return slots;
}

const WINANSI_MAP: Record<string, string> = {
  '\u00A0': ' ',
  '\u2013': '-',
  '\u2014': '-',
  '\u2015': '-',
  '\u2018': "'",
  '\u2019': "'",
  '\u201A': ',',
  '\u201C': '"',
  '\u201D': '"',
  '\u201E': '"',
  '\u2022': '-',
  '\u2026': '...',
  '\u2032': "'",
  '\u2033': '"',
  '\u2190': '<-',
  '\u2192': '->',
  '\u2194': '<->',
  '\u2212': '-',
  '\u00D7': 'x',
  '\u00F7': '/',
  '\u2610': '[ ]',
  '\u2611': '[x]',
  '\u2713': 'v',
  '\u2714': 'v',
  '\u0110': 'D',
  '\u0111': 'd',
  '\u01A0': 'O',
  '\u01A1': 'o',
  '\u01AF': 'U',
  '\u01B0': 'u',
  '\u0141': 'L',
  '\u0142': 'l',
  '\u00DF': 'ss',
  '\u0131': 'i',
  '\u0152': 'OE',
  '\u0153': 'oe',
  '\u00C6': 'AE',
  '\u00E6': 'ae',
  '\u00D8': 'O',
  '\u00F8': 'o',
};

/**
 * Safely transliterates Unicode/Vietnamese/smart punctuation into WinAnsi/ASCII
 * so pdf-lib standard Helvetica fonts never throw encoding errors.
 */
export function sanitizeWinAnsi(input: string): string {
  if (!input) return '';
  let out = '';
  for (const ch of input.normalize('NFC')) {
    if (Object.prototype.hasOwnProperty.call(WINANSI_MAP, ch)) {
      out += WINANSI_MAP[ch];
      continue;
    }
    const code = ch.charCodeAt(0);
    if (ch === '\n' || ch === '\t' || (code >= 0x20 && code <= 0x7e)) {
      out += ch;
      continue;
    }
    if (ch === '\r') continue;

    // Decompose accented Latin/Vietnamese characters and drop combining marks
    const decomposed = ch.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    for (const d of decomposed) {
      if (Object.prototype.hasOwnProperty.call(WINANSI_MAP, d)) {
        out += WINANSI_MAP[d];
      } else {
        const dc = d.charCodeAt(0);
        if (dc >= 0x20 && dc <= 0x7e) {
          out += d;
        }
      }
    }
  }
  return out;
}

export function sanitizeTitleText(raw: string): string {
  return sanitizeWinAnsi(raw).replace(/\s+/g, ' ').trim().slice(0, MAX_TITLE_LENGTH);
}

export function buildPlannerFilename(config: PlannerConfig): string {
  const paper = config.paper;
  const archetype = config.archetype;
  if (config.mode === 'agenda') {
    const datePart = parseIsoDate(config.startDate) ? config.startDate : 'day';
    return `daily-planner-${archetype}-${paper}-${datePart}.pdf`;
  }
  const days = clamp(Math.round(config.packDays), MIN_PACK_DAYS, MAX_PACK_DAYS);
  const dayUnit = days === 1 ? '1day' : `${days}days`;
  return `daily-planner-${archetype}-${paper}-${dayUnit}.pdf`;
}

function makeCheckRows(
  inner: Rect,
  rowCount: number,
  options: { numbered?: boolean; dashed?: boolean; compact?: boolean },
): CheckRow[] {
  if (rowCount <= 0 || inner.height <= 4) return [];
  const rowHeight = inner.height / rowCount;
  const boxSize = options.compact ? Math.min(7.5, rowHeight * 0.52) : Math.min(8.5, rowHeight * 0.5);
  const rows: CheckRow[] = [];

  for (let i = 0; i < rowCount; i += 1) {
    const y = inner.y + i * rowHeight;
    const baselineY = y + rowHeight - Math.max(3.5, (rowHeight - boxSize) * 0.45);
    const boxX = inner.x + 6;
    const boxY = baselineY - boxSize + 0.5;
    const lineStartX = options.numbered ? boxX + boxSize + 6 : boxX + boxSize + 6;
    const lineEndX = inner.x + inner.width - 6;

    rows.push({
      x: inner.x,
      y: round2(y),
      width: round2(inner.width),
      height: round2(rowHeight),
      boxSize: round2(boxSize),
      boxX: round2(boxX),
      boxY: round2(boxY),
      lineStartX: round2(lineStartX),
      lineEndX: round2(lineEndX),
      baselineY: round2(baselineY),
      dashed: Boolean(options.dashed),
      numberLabel: options.numbered ? String(i + 1) : undefined,
    });
  }

  return rows;
}

function makeRuledLines(inner: Rect, rowSpacingPt: number): LineSegment[] {
  const lines: LineSegment[] = [];
  const topPad = Math.max(10, rowSpacingPt * 0.9);
  for (let y = inner.y + topPad; y <= inner.y + inner.height - 4; y += rowSpacingPt) {
    lines.push({
      x1: round2(inner.x + 6),
      y1: round2(y),
      x2: round2(inner.x + inner.width - 6),
      y2: round2(y),
    });
  }
  return lines;
}

function makeDotGrid(inner: Rect, pitchPt: number): DotPoint[] {
  const dots: DotPoint[] = [];
  const padX = 8;
  const padY = 8;
  const usableW = Math.max(0, inner.width - padX * 2);
  const usableH = Math.max(0, inner.height - padY * 2);
  const cols = Math.floor(usableW / pitchPt);
  const rows = Math.floor(usableH / pitchPt);
  const offsetX = inner.x + (inner.width - cols * pitchPt) / 2;
  const offsetY = inner.y + (inner.height - rows * pitchPt) / 2;

  for (let r = 0; r <= rows; r += 1) {
    for (let c = 0; c <= cols; c += 1) {
      dots.push({
        x: round2(offsetX + c * pitchPt),
        y: round2(offsetY + r * pitchPt),
      });
    }
  }
  return dots;
}

function buildScheduleSection(
  titleKey: ScheduleSection['titleKey'],
  box: Rect,
  slots: TimeSlot[],
  headerHeight: number,
  clockFormat: ClockFormatId,
  compact: boolean,
  accentEveryHourBlock: boolean,
): ScheduleSection {
  const bodyY = box.y + headerHeight;
  const bodyH = Math.max(20, box.height - headerHeight);
  const count = Math.max(1, slots.length);
  const rowHeight = bodyH / count;
  const labelColWidth =
    clockFormat === '24h' ? (compact ? 30 : 38) : compact ? 38 : 48;

  const rows: ScheduleRowGeometry[] = slots.map((slot, idx) => {
    const ry = bodyY + idx * rowHeight;
    const isHour = slot.isHour;
    // Slight breathing band on alternating whole hours for scannability
    const accentBand = accentEveryHourBlock
      ? Math.floor(slot.hour) % 2 === 0
      : false;
    const textBaselineY = ry + rowHeight / 2 + (compact ? 1.9 : 2.3);

    return {
      slot,
      row: {
        x: round2(box.x),
        y: round2(ry),
        width: round2(box.width),
        height: round2(rowHeight),
      },
      labelWidth: labelColWidth,
      textBaselineY: round2(textBaselineY),
      accentBand,
      dividerY: round2(ry + rowHeight),
      isTopBorder: isHour || idx === 0,
    };
  });

  return {
    titleKey,
    box: {
      x: round2(box.x),
      y: round2(box.y),
      width: round2(box.width),
      height: round2(box.height),
    },
    headerHeight,
    rows,
    labelColWidth,
  };
}

function makeSectionBox(
  id: SectionBox['id'],
  kind: SectionBox['kind'],
  box: Rect,
  headerHeight: number,
  compact: boolean,
  options?: {
    rowCount?: number;
    lineSpacingPt?: number;
    dotPitchPt?: number;
    dashed?: boolean;
  },
): SectionBox {
  const inner: Rect = {
    x: round2(box.x),
    y: round2(box.y + headerHeight),
    width: round2(box.width),
    height: round2(Math.max(0, box.height - headerHeight)),
  };

  let rows: CheckRow[] = [];
  let lines: LineSegment[] = [];
  let dots: DotPoint[] = [];

  if (kind === 'numbered') {
    rows = makeCheckRows(inner, options?.rowCount ?? 3, { numbered: true, compact });
  } else if (kind === 'checkbox') {
    rows = makeCheckRows(inner, options?.rowCount ?? 5, {
      dashed: options?.dashed,
      compact,
    });
  } else if (kind === 'lined') {
    lines = makeRuledLines(inner, options?.lineSpacingPt ?? (compact ? 15.5 : 18.5));
  } else if (kind === 'dot') {
    dots = makeDotGrid(inner, options?.dotPitchPt ?? (compact ? 12.5 : 14.17));
  }

  return {
    id,
    kind,
    box: {
      x: round2(box.x),
      y: round2(box.y),
      width: round2(box.width),
      height: round2(box.height),
    },
    headerHeight,
    inner,
    rows,
    lines,
    dots,
  };
}

export function buildDailyPlannerLayout(config: PlannerConfig): DailyPlannerLayout {
  const spec = PAPER_SPECS[config.paper];
  const compact = config.paper === 'a5';
  const leftMargin = spec.marginLeftPt + (config.holePunchMargin ? HOLE_PUNCH_EXTRA_PT : 0);
  const rightMargin = spec.marginRightPt;
  const topMargin = spec.marginTopPt;
  const bottomMargin = spec.marginBottomPt;

  const safeWidth = spec.widthPt - leftMargin - rightMargin;
  const footerReserve = config.showPageNumbers ? (compact ? 12 : 14) : 0;
  const gap = spec.gapPt;

  const headerHeight = spec.headerHeightPt;
  const headerBox: Rect = {
    x: round2(leftMargin),
    y: round2(topMargin),
    width: round2(safeWidth),
    height: round2(headerHeight),
  };

  // Optional bottom modules
  const hasTopStrip = config.showWater || config.showEnergy;
  const hasBottomStrip = config.showGratitude || config.showTomorrow;
  const topStripH = hasTopStrip ? (compact ? 28 : 34) : 0;
  const bottomStripH = hasBottomStrip ? (compact ? 30 : 36) : 0;
  const stripGap = hasTopStrip && hasBottomStrip ? (compact ? 6 : 8) : 0;
  const totalBottomH =
    (hasTopStrip ? topStripH : 0) +
    (hasBottomStrip ? bottomStripH : 0) +
    stripGap +
    (hasTopStrip || hasBottomStrip ? gap * 0.8 : 0);

  const footerY = config.showPageNumbers
    ? round2(spec.heightPt - bottomMargin + (compact ? 1 : 2))
    : null;

  const bodyTop = headerBox.y + headerBox.height + gap;
  const bodyBottom = spec.heightPt - bottomMargin - footerReserve - totalBottomH;
  const bodyHeight = Math.max(180, bodyBottom - bodyTop);

  const slots = generateTimeSlots(
    config.startHour,
    config.endHour,
    config.intervalMinutes,
    config.clockFormat,
  );
  const sectionHeaderH = compact ? 15 : 18;
  const denseSchedule = slots.length >= 22 || (compact && slots.length >= 16);
  const scheduleFontSizePt = denseSchedule ? (compact ? 5.2 : 6.0) : compact ? 6.0 : 7.0;
  const sectionLabelFontSizePt = compact ? 6.0 : 6.8;
  const bodyFontSizePt = compact ? 7.2 : 8.4;

  const scheduleSections: ScheduleSection[] = [];
  const sections: SectionBox[] = [];
  let headerFocusBox: Rect | null = null;

  const colGap = compact ? 8 : 11;

  if (config.archetype === 'classic') {
    const leftW = round2((safeWidth - colGap) * 0.45);
    const rightW = round2(safeWidth - colGap - leftW);
    const leftX = leftMargin;
    const rightX = leftMargin + leftW + colGap;

    const prioH = compact ? 76 : 96;
    const taskH = round2((bodyHeight - prioH - colGap * 2) * 0.56);
    const notesH = round2(bodyHeight - prioH - taskH - colGap * 2);

    sections.push(
      makeSectionBox(
        'priorities',
        'numbered',
        { x: leftX, y: bodyTop, width: leftW, height: prioH },
        sectionHeaderH,
        compact,
        { rowCount: 3 },
      ),
    );
    sections.push(
      makeSectionBox(
        'tasks',
        'checkbox',
        { x: leftX, y: bodyTop + prioH + colGap, width: leftW, height: taskH },
        sectionHeaderH,
        compact,
        { rowCount: compact ? 6 : 8 },
      ),
    );
    sections.push(
      makeSectionBox(
        'notes',
        'lined',
        {
          x: leftX,
          y: bodyTop + prioH + colGap + taskH + colGap,
          width: leftW,
          height: notesH,
        },
        sectionHeaderH,
        compact,
        { lineSpacingPt: compact ? 14 : 17.5 },
      ),
    );

    scheduleSections.push(
      buildScheduleSection(
        'schedule',
        { x: rightX, y: bodyTop, width: rightW, height: bodyHeight },
        slots,
        sectionHeaderH,
        config.clockFormat,
        compact,
        true,
      ),
    );
  } else if (config.archetype === 'deep-work') {
    const leftW = round2((safeWidth - colGap) * 0.55);
    const rightW = round2(safeWidth - colGap - leftW);
    const leftX = leftMargin;
    const rightX = leftMargin + leftW + colGap;

    scheduleSections.push(
      buildScheduleSection(
        'focusBlocks',
        { x: leftX, y: bodyTop, width: leftW, height: bodyHeight },
        slots,
        sectionHeaderH,
        config.clockFormat,
        compact,
        true,
      ),
    );

    const prioH = compact ? 74 : 92;
    const adminH = round2((bodyHeight - prioH - colGap * 3) * 0.36);
    const shutdownH = compact ? 68 : 88;
    const reflectionH = round2(bodyHeight - prioH - adminH - shutdownH - colGap * 3);

    sections.push(
      makeSectionBox(
        'priorities',
        'numbered',
        { x: rightX, y: bodyTop, width: rightW, height: prioH },
        sectionHeaderH,
        compact,
        { rowCount: 3 },
      ),
    );
    sections.push(
      makeSectionBox(
        'admin',
        'checkbox',
        { x: rightX, y: bodyTop + prioH + colGap, width: rightW, height: adminH },
        sectionHeaderH,
        compact,
        { rowCount: compact ? 4 : 5 },
      ),
    );
    sections.push(
      makeSectionBox(
        'shutdown',
        'checkbox',
        {
          x: rightX,
          y: bodyTop + prioH + colGap + adminH + colGap,
          width: rightW,
          height: shutdownH,
        },
        sectionHeaderH,
        compact,
        { rowCount: compact ? 3 : 4 },
      ),
    );
    sections.push(
      makeSectionBox(
        'reflection',
        'lined',
        {
          x: rightX,
          y: bodyTop + prioH + colGap + adminH + colGap + shutdownH + colGap,
          width: rightW,
          height: reflectionH,
        },
        sectionHeaderH,
        compact,
        { lineSpacingPt: compact ? 14 : 17 },
      ),
    );
  } else if (config.archetype === 'minimal') {
    const focusBannerH = compact ? 34 : 42;
    const innerTop = bodyTop + focusBannerH + colGap;
    const innerHeight = bodyHeight - focusBannerH - colGap;

    sections.push(
      makeSectionBox(
        'focus-banner',
        'focus-line',
        { x: leftMargin, y: bodyTop, width: safeWidth, height: focusBannerH },
        compact ? 13 : 15,
        compact,
      ),
    );
    headerFocusBox = {
      x: round2(leftMargin),
      y: round2(bodyTop),
      width: round2(safeWidth),
      height: round2(focusBannerH),
    };

    const leftW = round2((safeWidth - colGap) * 0.4);
    const rightW = round2(safeWidth - colGap - leftW);

    scheduleSections.push(
      buildScheduleSection(
        'timeline',
        { x: leftMargin, y: innerTop, width: leftW, height: innerHeight },
        slots,
        sectionHeaderH,
        config.clockFormat,
        compact,
        false,
      ),
    );

    sections.push(
      makeSectionBox(
        'notes',
        'dot',
        { x: leftMargin + leftW + colGap, y: innerTop, width: rightW, height: innerHeight },
        sectionHeaderH,
        compact,
        { dotPitchPt: compact ? 12 : 14.17 },
      ),
    );
  } else {
    // executive split: Morning / Afternoon schedule left, Priorities + Calls/Meetings + Waiting-For + Notes right
    const leftW = round2((safeWidth - colGap) * 0.5);
    const rightW = round2(safeWidth - colGap - leftW);
    const leftX = leftMargin;
    const rightX = leftMargin + leftW + colGap;

    const morningSlots = slots.filter((s) => !s.isAfternoon);
    const afternoonSlots = slots.filter((s) => s.isAfternoon);

    if (morningSlots.length > 0 && afternoonSlots.length > 0) {
      const availH = bodyHeight - colGap;
      const ratio = morningSlots.length / slots.length;
      const morningH = round2(
        clamp(availH * ratio, Math.max(60, sectionHeaderH + 24), availH - Math.max(60, sectionHeaderH + 24)),
      );
      const afternoonH = round2(availH - morningH);

      scheduleSections.push(
        buildScheduleSection(
          'morning',
          { x: leftX, y: bodyTop, width: leftW, height: morningH },
          morningSlots,
          sectionHeaderH,
          config.clockFormat,
          compact,
          true,
        ),
      );
      scheduleSections.push(
        buildScheduleSection(
          'afternoon',
          { x: leftX, y: bodyTop + morningH + colGap, width: leftW, height: afternoonH },
          afternoonSlots,
          sectionHeaderH,
          config.clockFormat,
          compact,
          true,
        ),
      );
    } else {
      scheduleSections.push(
        buildScheduleSection(
          morningSlots.length > 0 ? 'morning' : 'afternoon',
          { x: leftX, y: bodyTop, width: leftW, height: bodyHeight },
          slots,
          sectionHeaderH,
          config.clockFormat,
          compact,
          true,
        ),
      );
    }

    const prioH = compact ? 74 : 92;
    const meetingH = round2((bodyHeight - prioH - colGap * 3) * 0.38);
    const waitingH = round2((bodyHeight - prioH - colGap * 3) * 0.32);
    const notesH = round2(bodyHeight - prioH - meetingH - waitingH - colGap * 3);

    sections.push(
      makeSectionBox(
        'priorities',
        'numbered',
        { x: rightX, y: bodyTop, width: rightW, height: prioH },
        sectionHeaderH,
        compact,
        { rowCount: 3 },
      ),
    );
    sections.push(
      makeSectionBox(
        'meetings',
        'checkbox',
        { x: rightX, y: bodyTop + prioH + colGap, width: rightW, height: meetingH },
        sectionHeaderH,
        compact,
        { rowCount: compact ? 4 : 5 },
      ),
    );
    sections.push(
      makeSectionBox(
        'waiting',
        'checkbox',
        {
          x: rightX,
          y: bodyTop + prioH + colGap + meetingH + colGap,
          width: rightW,
          height: waitingH,
        },
        sectionHeaderH,
        compact,
        { rowCount: compact ? 3 : 4, dashed: true },
      ),
    );
    sections.push(
      makeSectionBox(
        'notes',
        'lined',
        {
          x: rightX,
          y: bodyTop + prioH + colGap + meetingH + colGap + waitingH + colGap,
          width: rightW,
          height: notesH,
        },
        sectionHeaderH,
        compact,
        { lineSpacingPt: compact ? 14 : 17 },
      ),
    );
  }

  // Bottom strip placement
  let waterModule: WaterModuleGeometry | null = null;
  let energyModule: EnergyModuleGeometry | null = null;
  let gratitudeModule: TextLineModuleGeometry | null = null;
  let tomorrowModule: TextLineModuleGeometry | null = null;

  let stripCursorY = bodyBottom + (hasTopStrip || hasBottomStrip ? gap * 0.8 : 0);

  if (hasTopStrip) {
    const both = config.showWater && config.showEnergy;
    const wBoxWidth = both ? round2((safeWidth - colGap) * 0.56) : safeWidth;
    const eBoxWidth = both ? round2(safeWidth - colGap - wBoxWidth) : safeWidth;

    if (config.showWater) {
      const box: Rect = {
        x: round2(leftMargin),
        y: round2(stripCursorY),
        width: round2(wBoxWidth),
        height: round2(topStripH),
      };
      const availDropW = box.width - (compact ? 68 : 84);
      const stepX = availDropW / WATER_DROPLET_COUNT;
      const startX = box.x + (compact ? 58 : 74) + stepX / 2;
      const cy = box.y + box.height / 2 + 1;
      const dropSize = compact ? 5.2 : 6.4;
      const droplets = Array.from({ length: WATER_DROPLET_COUNT }, (_, i) => ({
        cx: round2(startX + i * stepX),
        cy: round2(cy),
        size: dropSize,
      }));
      waterModule = { box, droplets };
    }

    if (config.showEnergy) {
      const x = config.showWater ? leftMargin + wBoxWidth + colGap : leftMargin;
      const box: Rect = {
        x: round2(x),
        y: round2(stripCursorY),
        width: round2(eBoxWidth),
        height: round2(topStripH),
      };
      const availW = box.width - (compact ? 68 : 86);
      const stepX = availW / ENERGY_LEVEL_COUNT;
      const startX = box.x + (compact ? 58 : 76) + stepX / 2;
      const cy = box.y + box.height / 2 + 1;
      const r = compact ? 6.2 : 7.6;
      const circles = Array.from({ length: ENERGY_LEVEL_COUNT }, (_, i) => ({
        cx: round2(startX + i * stepX),
        cy: round2(cy),
        r,
        value: i + 1,
      }));
      energyModule = { box, circles };
    }

    stripCursorY += topStripH + stripGap;
  }

  if (hasBottomStrip) {
    const both = config.showGratitude && config.showTomorrow;
    const itemW = both ? round2((safeWidth - colGap) / 2) : safeWidth;

    if (config.showGratitude) {
      const box: Rect = {
        x: round2(leftMargin),
        y: round2(stripCursorY),
        width: round2(itemW),
        height: round2(bottomStripH),
      };
      const ly = round2(box.y + box.height - (compact ? 6.5 : 8));
      gratitudeModule = {
        id: 'gratitude',
        box,
        line: { x1: round2(box.x + 6), y1: ly, x2: round2(box.x + box.width - 6), y2: ly },
        textX: round2(box.x + 6),
        textBaselineY: round2(ly - 2.5),
      };
    }

    if (config.showTomorrow) {
      const x = config.showGratitude ? leftMargin + itemW + colGap : leftMargin;
      const box: Rect = {
        x: round2(x),
        y: round2(stripCursorY),
        width: round2(itemW),
        height: round2(bottomStripH),
      };
      const ly = round2(box.y + box.height - (compact ? 6.5 : 8));
      tomorrowModule = {
        id: 'tomorrow',
        box,
        line: { x1: round2(box.x + 6), y1: ly, x2: round2(box.x + box.width - 6), y2: ly },
        textX: round2(box.x + 6),
        textBaselineY: round2(ly - 2.5),
      };
    }
  }

  // Binder hole punch guides (3-hole proportional on Letter/A4, 2/3-hole clean spacing on A5)
  const punchGuides: PunchGuide[] = [];
  if (config.holePunchMargin) {
    const cx = round2(Math.min(18, leftMargin * 0.42));
    const r = compact ? 5.2 : 6.4;
    if (compact) {
      // Standard A5 2-ring spacing
      punchGuides.push(
        { cx, cy: round2(spec.heightPt * 0.34), r },
        { cx, cy: round2(spec.heightPt * 0.66), r },
      );
    } else {
      // Standard 3-ring binder guide marks
      punchGuides.push(
        { cx, cy: round2(spec.heightPt * 0.16), r },
        { cx, cy: round2(spec.heightPt * 0.5), r },
        { cx, cy: round2(spec.heightPt * 0.84), r },
      );
    }
  }

  return {
    pageWidth: spec.widthPt,
    pageHeight: spec.heightPt,
    safeRect: {
      x: round2(leftMargin),
      y: round2(topMargin),
      width: round2(safeWidth),
      height: round2(spec.heightPt - topMargin - bottomMargin),
    },
    headerBox,
    headerTitleY: round2(headerBox.y + (compact ? 17 : 21)),
    headerDateBaselineY: round2(headerBox.y + headerBox.height - (compact ? 8 : 10)),
    headerFocusBox,
    scheduleSections,
    sections,
    waterModule,
    energyModule,
    gratitudeModule,
    tomorrowModule,
    footerY,
    punchGuides,
    compact,
    scheduleFontSizePt,
    sectionLabelFontSizePt,
    bodyFontSizePt,
    totalSlots: slots.length,
    marginLeftPt: leftMargin,
    marginRightPt: rightMargin,
    marginTopPt: topMargin,
    marginBottomPt: bottomMargin,
  };
}

/**
 * Generates an SVG teardrop path centered at (cx, cy) with height roughly 2.2 * size.
 * Used identically in both the SVG live preview and vector pdf-lib export!
 */
export function buildDropletSvgPath(cx: number, cy: number, size: number): string {
  const topY = cy - size * 1.1;
  const botY = cy + size * 0.95;
  const w = size * 0.78;
  return [
    `M ${round2(cx)} ${round2(topY)}`,
    `C ${round2(cx + w * 0.45)} ${round2(cy - size * 0.35)}, ${round2(cx + w)} ${round2(cy + size * 0.15)}, ${round2(cx + w)} ${round2(cy + size * 0.42)}`,
    `C ${round2(cx + w)} ${round2(cy + size * 0.76)}, ${round2(cx + w * 0.55)} ${round2(botY)}, ${round2(cx)} ${round2(botY)}`,
    `C ${round2(cx - w * 0.55)} ${round2(botY)}, ${round2(cx - w)} ${round2(cy + size * 0.76)}, ${round2(cx - w)} ${round2(cy + size * 0.42)}`,
    `C ${round2(cx - w)} ${round2(cy + size * 0.15)}, ${round2(cx - w * 0.45)} ${round2(cy - size * 0.35)}, ${round2(cx)} ${round2(topY)}`,
    'Z',
  ].join(' ');
}

export function wrapTextToWidth(
  text: string,
  maxWidth: number,
  measure: (candidate: string) => number,
  maxLines: number,
): string[] {
  const safe = sanitizeWinAnsi(text);
  if (!safe.trim() || maxLines <= 0) return [];
  const paragraphs = safe.split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    if (lines.length >= maxLines) break;
    const trimmed = para.trim();
    if (!trimmed) {
      if (lines.length > 0 && lines[lines.length - 1] !== '') {
        lines.push('');
      }
      continue;
    }

    const words = trimmed.split(/\s+/);
    let current = '';
    for (const word of words) {
      if (lines.length >= maxLines) break;
      const candidate = current ? `${current} ${word}` : word;
      if (measure(candidate) <= maxWidth) {
        current = candidate;
      } else {
        if (current) {
          lines.push(current);
          if (lines.length >= maxLines) {
            current = '';
            break;
          }
        }
        if (measure(word) <= maxWidth) {
          current = word;
        } else {
          // Hard split very long single token
          let chunk = '';
          for (const ch of word) {
            if (measure(chunk + ch) <= maxWidth) {
              chunk += ch;
            } else {
              if (chunk) lines.push(chunk);
              if (lines.length >= maxLines) break;
              chunk = ch;
            }
          }
          current = chunk;
        }
      }
    }
    if (current && lines.length < maxLines) {
      lines.push(current);
    }
  }

  return lines.slice(0, maxLines);
}
