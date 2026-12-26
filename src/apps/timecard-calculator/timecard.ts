import { formatNumber, type CsvLayout } from '../../lib/i18n/format.ts';
import type { LocaleId } from '../../lib/i18n/locales.ts';

export const DAY_KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
export type DayKey = (typeof DAY_KEYS)[number];

export const ROUNDING_MODES = ['exact', '5', '6', '15'] as const;
export type RoundingMode = (typeof ROUNDING_MODES)[number];

export const MAX_BREAK_MINUTES = 1440;
export const MAX_REGULAR_THRESHOLD = 168;
export const MAX_OVERTIME_MULTIPLIER = 10;
export const MAX_HOURLY_RATE = 100000;

export type ShiftEntry = {
  day: DayKey;
  enabled: boolean;
  start: string;
  end: string;
  breakMinutes: number;
};

export type TimecardOptions = {
  regularThresholdHours: number;
  overtimeMultiplier: number;
  hourlyRate: number;
  rounding: RoundingMode;
};

export type DayBreakdown = {
  day: DayKey;
  enabled: boolean;
  start: string;
  end: string;
  breakMinutes: number;
  overnight: boolean;
  rawMinutes: number;
  netRawMinutes: number;
  netMinutes: number;
  decimalHours: number;
  formattedDuration: string;
};

export type TimecardErrorCode =
  | 'invalid_time'
  | 'negative_break'
  | 'break_too_large'
  | 'break_exceeds_shift'
  | 'invalid_threshold'
  | 'invalid_multiplier'
  | 'invalid_rate'
  | 'invalid_days';

export type TimecardError = {
  code: TimecardErrorCode;
  day?: DayKey;
  field?: 'start' | 'end' | 'breakMinutes' | 'regularThresholdHours' | 'overtimeMultiplier' | 'hourlyRate';
  message: string;
};

export type TimecardSummary = {
  days: DayBreakdown[];
  totalMinutes: number;
  totalHours: number;
  formattedTotal: string;
  regularHours: number;
  overtimeHours: number;
  regularPay: number;
  overtimePay: number;
  totalGrossPay: number;
  rounding: RoundingMode;
  regularThresholdHours: number;
  overtimeMultiplier: number;
  hourlyRate: number;
};

export type TimecardResult =
  | { ok: true; value: TimecardSummary }
  | { ok: false; error: TimecardError };

export type TimecardCsvLabels = {
  day: string;
  enabled: string;
  start: string;
  end: string;
  breakMinutes: string;
  overnight: string;
  duration: string;
  decimalHours: string;
  yes: string;
  no: string;
  total: string;
  regularHours: string;
  overtimeHours: string;
  regularPay: string;
  overtimePay: string;
  totalGrossPay: string;
  dayNames: Record<DayKey, string>;
};

export type TimecardTextLabels = {
  title: string;
  totalHours: string;
  regularHours: string;
  overtimeHours: string;
  regularPay: string;
  overtimePay: string;
  totalGrossPay: string;
  overnightTag: string;
  breakUnit: string;
  hourUnit: string;
  off: string;
  dayNames: Record<DayKey, string>;
};

export const DEFAULT_OPTIONS: TimecardOptions = {
  regularThresholdHours: 40,
  overtimeMultiplier: 1.5,
  hourlyRate: 25,
  rounding: 'exact',
};

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

function roundCurrency(amount: number): number {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

export function createDefaultWeek(): ShiftEntry[] {
  return DAY_KEYS.map((day) => {
    const isWeekday = day !== 'sat' && day !== 'sun';
    return {
      day,
      enabled: isWeekday,
      start: '09:00',
      end: isWeekday ? '17:30' : '13:00',
      breakMinutes: isWeekday ? 30 : 0,
    };
  });
}

export function createClearedWeek(): ShiftEntry[] {
  return DAY_KEYS.map((day) => ({
    day,
    enabled: false,
    start: '09:00',
    end: '17:30',
    breakMinutes: 0,
  }));
}

export function copyMondayToWeekdays(week: readonly ShiftEntry[]): ShiftEntry[] {
  const monday = week.find((entry) => entry.day === 'mon');
  if (!monday) return week.map((entry) => ({ ...entry }));
  const weekdayTargets: ReadonlySet<DayKey> = new Set(['tue', 'wed', 'thu', 'fri']);
  return week.map((entry) =>
    weekdayTargets.has(entry.day)
      ? {
          day: entry.day,
          enabled: monday.enabled,
          start: monday.start,
          end: monday.end,
          breakMinutes: monday.breakMinutes,
        }
      : { ...entry },
  );
}

export function parseTimeToMinutes(value: string): number | null {
  const match = TIME_RE.exec(value.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  return hours * 60 + minutes;
}

export function roundMinutes(minutes: number, rounding: RoundingMode): number {
  if (rounding === 'exact') return minutes;
  const step = Number(rounding);
  return Math.round(minutes / step) * step;
}

export function formatDuration(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  return `${hours}:${String(mins).padStart(2, '0')}`;
}

/** Decimal hours with two places and the locale's decimal separator. */
export function formatHours(lang: LocaleId, hours: number): string {
  return formatNumber(lang, hours, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** Pay is in US dollars in every locale, written the way the locale writes it. */
export function formatPay(lang: LocaleId, amount: number): string {
  return formatNumber(lang, amount, { style: 'currency', currency: 'USD' });
}

export function calculateTimecard(
  shifts: readonly ShiftEntry[],
  options: TimecardOptions,
): TimecardResult {
  if (shifts.length !== DAY_KEYS.length) {
    return {
      ok: false,
      error: { code: 'invalid_days', message: 'Expected exactly 7 daily entries.' },
    };
  }

  if (
    !Number.isFinite(options.regularThresholdHours) ||
    options.regularThresholdHours < 0 ||
    options.regularThresholdHours > MAX_REGULAR_THRESHOLD
  ) {
    return {
      ok: false,
      error: {
        code: 'invalid_threshold',
        field: 'regularThresholdHours',
        message: `Regular hours threshold must be between 0 and ${MAX_REGULAR_THRESHOLD}.`,
      },
    };
  }

  if (
    !Number.isFinite(options.overtimeMultiplier) ||
    options.overtimeMultiplier < 1 ||
    options.overtimeMultiplier > MAX_OVERTIME_MULTIPLIER
  ) {
    return {
      ok: false,
      error: {
        code: 'invalid_multiplier',
        field: 'overtimeMultiplier',
        message: `Overtime multiplier must be between 1 and ${MAX_OVERTIME_MULTIPLIER}.`,
      },
    };
  }

  if (
    !Number.isFinite(options.hourlyRate) ||
    options.hourlyRate < 0 ||
    options.hourlyRate > MAX_HOURLY_RATE
  ) {
    return {
      ok: false,
      error: {
        code: 'invalid_rate',
        field: 'hourlyRate',
        message: `Hourly rate must be between 0 and ${MAX_HOURLY_RATE}.`,
      },
    };
  }

  const days: DayBreakdown[] = [];
  let totalMinutes = 0;

  for (const entry of shifts) {
    // A day that is off has a disabled break field, so its value must not block the week.
    if (!entry.enabled) {
      days.push({
        day: entry.day,
        enabled: false,
        start: entry.start,
        end: entry.end,
        breakMinutes: entry.breakMinutes,
        overnight: false,
        rawMinutes: 0,
        netRawMinutes: 0,
        netMinutes: 0,
        decimalHours: 0,
        formattedDuration: '0:00',
      });
      continue;
    }

    if (!Number.isFinite(entry.breakMinutes) || entry.breakMinutes < 0) {
      return {
        ok: false,
        error: {
          code: 'negative_break',
          day: entry.day,
          field: 'breakMinutes',
          message: `Break minutes for ${entry.day} cannot be negative.`,
        },
      };
    }

    if (entry.breakMinutes > MAX_BREAK_MINUTES) {
      return {
        ok: false,
        error: {
          code: 'break_too_large',
          day: entry.day,
          field: 'breakMinutes',
          message: `Break minutes for ${entry.day} cannot exceed ${MAX_BREAK_MINUTES}.`,
        },
      };
    }

    const startMinutes = parseTimeToMinutes(entry.start);
    if (startMinutes === null) {
      return {
        ok: false,
        error: {
          code: 'invalid_time',
          day: entry.day,
          field: 'start',
          message: `Invalid start time "${entry.start}" for ${entry.day}. Use HH:MM (24-hour).`,
        },
      };
    }

    const endMinutes = parseTimeToMinutes(entry.end);
    if (endMinutes === null) {
      return {
        ok: false,
        error: {
          code: 'invalid_time',
          day: entry.day,
          field: 'end',
          message: `Invalid end time "${entry.end}" for ${entry.day}. Use HH:MM (24-hour).`,
        },
      };
    }

    const overnight = endMinutes < startMinutes;
    const rawMinutes = overnight ? endMinutes + 1440 - startMinutes : endMinutes - startMinutes;

    if (rawMinutes === 0) {
      if (entry.breakMinutes > 0) {
        return {
          ok: false,
          error: {
            code: 'break_exceeds_shift',
            day: entry.day,
            field: 'breakMinutes',
            message: `Break duration (${entry.breakMinutes} min) must be shorter than the shift length for ${entry.day}.`,
          },
        };
      }
      days.push({
        day: entry.day,
        enabled: true,
        start: entry.start,
        end: entry.end,
        breakMinutes: entry.breakMinutes,
        overnight: false,
        rawMinutes: 0,
        netRawMinutes: 0,
        netMinutes: 0,
        decimalHours: 0,
        formattedDuration: '0:00',
      });
      continue;
    }

    if (entry.breakMinutes >= rawMinutes) {
      return {
        ok: false,
        error: {
          code: 'break_exceeds_shift',
          day: entry.day,
          field: 'breakMinutes',
          message: `Break duration (${entry.breakMinutes} min) must be shorter than the shift length (${rawMinutes} min) for ${entry.day}.`,
        },
      };
    }

    const netRawMinutes = rawMinutes - entry.breakMinutes;
    const netMinutes = roundMinutes(netRawMinutes, options.rounding);
    const decimalHours = netMinutes / 60;

    totalMinutes += netMinutes;

    days.push({
      day: entry.day,
      enabled: true,
      start: entry.start,
      end: entry.end,
      breakMinutes: entry.breakMinutes,
      overnight,
      rawMinutes,
      netRawMinutes,
      netMinutes,
      decimalHours,
      formattedDuration: formatDuration(netMinutes),
    });
  }

  const totalHours = totalMinutes / 60;
  const regularHours = Math.min(totalHours, options.regularThresholdHours);
  const overtimeHours = Math.max(0, totalHours - options.regularThresholdHours);
  const regularPay = roundCurrency(regularHours * options.hourlyRate);
  const overtimePay = roundCurrency(overtimeHours * options.hourlyRate * options.overtimeMultiplier);
  const totalGrossPay = roundCurrency(regularPay + overtimePay);

  return {
    ok: true,
    value: {
      days,
      totalMinutes,
      totalHours,
      formattedTotal: formatDuration(totalMinutes),
      regularHours,
      overtimeHours,
      regularPay,
      overtimePay,
      totalGrossPay,
      rounding: options.rounding,
      regularThresholdHours: options.regularThresholdHours,
      overtimeMultiplier: options.overtimeMultiplier,
      hourlyRate: options.hourlyRate,
    },
  };
}

export function csvEscape(value: string, delimiter: CsvLayout['delimiter'] = ','): string {
  if (value.includes(delimiter) || /["\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function formatTimecardCsv(
  summary: TimecardSummary,
  labels: TimecardCsvLabels,
  layout: CsvLayout = { delimiter: ',', decimal: '.' },
): string {
  const decimal = (value: number) => value.toFixed(2).replace('.', layout.decimal);
  const rows: string[][] = [
    [
      labels.day,
      labels.enabled,
      labels.start,
      labels.end,
      labels.breakMinutes,
      labels.overnight,
      labels.duration,
      labels.decimalHours,
    ],
  ];

  for (const day of summary.days) {
    rows.push([
      labels.dayNames[day.day],
      day.enabled ? labels.yes : labels.no,
      day.enabled ? day.start : '',
      day.enabled ? day.end : '',
      day.enabled ? String(day.breakMinutes).replace('.', layout.decimal) : '0',
      day.overnight ? labels.yes : labels.no,
      day.formattedDuration,
      decimal(day.decimalHours),
    ]);
  }

  rows.push([]);
  rows.push([labels.total, '', '', '', '', '', summary.formattedTotal, decimal(summary.totalHours)]);
  rows.push([labels.regularHours, decimal(summary.regularHours)]);
  rows.push([labels.overtimeHours, decimal(summary.overtimeHours)]);

  if (summary.hourlyRate > 0) {
    rows.push([labels.regularPay, decimal(summary.regularPay)]);
    rows.push([labels.overtimePay, decimal(summary.overtimePay)]);
    rows.push([labels.totalGrossPay, decimal(summary.totalGrossPay)]);
  }

  return rows
    .map((row) => row.map((cell) => csvEscape(cell, layout.delimiter)).join(layout.delimiter))
    .join('\r\n');
}

export function formatTimecardText(
  summary: TimecardSummary,
  labels: TimecardTextLabels,
  formatMoney: (amount: number) => string,
  hours: (value: number) => string = (value) => value.toFixed(2),
  minutes: (value: number) => string = String,
): string {
  const lines: string[] = [labels.title];

  for (const day of summary.days) {
    const name = labels.dayNames[day.day];
    if (!day.enabled) {
      lines.push(`${name}: ${labels.off}`);
      continue;
    }
    const overnightSuffix = day.overnight ? ` (${labels.overnightTag})` : '';
    lines.push(
      `${name}: ${day.start}–${day.end}${overnightSuffix}, -${minutes(day.breakMinutes)} ${labels.breakUnit} = ${day.formattedDuration} (${hours(day.decimalHours)} ${labels.hourUnit})`,
    );
  }

  lines.push('');
  lines.push(
    `${labels.totalHours}: ${hours(summary.totalHours)} ${labels.hourUnit} (${summary.formattedTotal})`,
  );
  lines.push(`${labels.regularHours}: ${hours(summary.regularHours)} ${labels.hourUnit}`);
  lines.push(`${labels.overtimeHours}: ${hours(summary.overtimeHours)} ${labels.hourUnit}`);

  if (summary.hourlyRate > 0) {
    lines.push(`${labels.regularPay}: ${formatMoney(summary.regularPay)}`);
    lines.push(`${labels.overtimePay}: ${formatMoney(summary.overtimePay)}`);
    lines.push(`${labels.totalGrossPay}: ${formatMoney(summary.totalGrossPay)}`);
  }

  return lines.join('\n');
}
