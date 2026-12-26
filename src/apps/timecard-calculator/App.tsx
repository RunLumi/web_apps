import { useMemo, useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import { csvLayoutFor } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DAY_KEYS,
  DEFAULT_OPTIONS,
  MAX_BREAK_MINUTES,
  MAX_HOURLY_RATE,
  MAX_OVERTIME_MULTIPLIER,
  MAX_REGULAR_THRESHOLD,
  calculateTimecard,
  copyMondayToWeekdays,
  createClearedWeek,
  createDefaultWeek,
  formatTimecardCsv,
  formatTimecardText,
  type DayKey,
  type RoundingMode,
  type ShiftEntry,
  type TimecardError,
} from './timecard';

function fillTemplate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? '');
}

function getDayName(ui: Record<string, string>, day: DayKey): string {
  switch (day) {
    case 'mon':
      return ui.dayMon;
    case 'tue':
      return ui.dayTue;
    case 'wed':
      return ui.dayWed;
    case 'thu':
      return ui.dayThu;
    case 'fri':
      return ui.dayFri;
    case 'sat':
      return ui.daySat;
    case 'sun':
      return ui.daySun;
  }
}

function formatErrorMessage(ui: Record<string, string>, error: TimecardError): string {
  const day = error.day ? getDayName(ui, error.day) : '';
  switch (error.code) {
    case 'invalid_time':
      return fillTemplate(ui.errorInvalidTime, { day });
    case 'negative_break':
      return fillTemplate(ui.errorNegativeBreak, { day });
    case 'break_too_large':
      return fillTemplate(ui.errorBreakTooLarge, { day });
    case 'break_exceeds_shift':
      return fillTemplate(ui.errorBreakExceedsShift, { day });
    case 'invalid_threshold':
      return ui.errorInvalidThreshold;
    case 'invalid_multiplier':
      return ui.errorInvalidMultiplier;
    case 'invalid_rate':
      return ui.errorInvalidRate;
    case 'invalid_days':
      return ui.errorInvalidNumber;
  }
}

function parseStrictNumber(raw: string, emptyValue: number | null): number {
  const trimmed = raw.trim();
  if (trimmed === '') return emptyValue ?? Number.NaN;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : Number.NaN;
}

export default function App({ lang, ui, common }: AppProps) {
  const [shifts, setShifts] = useState<ShiftEntry[]>(() => createDefaultWeek());
  const [breakInputs, setBreakInputs] = useState<Record<DayKey, string>>(() => {
    const initial = createDefaultWeek();
    return Object.fromEntries(
      initial.map((entry) => [entry.day, String(entry.breakMinutes)]),
    ) as Record<DayKey, string>;
  });
  const [rounding, setRounding] = useState<RoundingMode>(DEFAULT_OPTIONS.rounding);
  const [thresholdInput, setThresholdInput] = useState(String(DEFAULT_OPTIONS.regularThresholdHours));
  const [multiplierInput, setMultiplierInput] = useState(String(DEFAULT_OPTIONS.overtimeMultiplier));
  const [rateInput, setRateInput] = useState(String(DEFAULT_OPTIONS.hourlyRate));

  const currencyFormatter = useMemo(() => {
    try {
      return new Intl.NumberFormat(lang === 'vi' ? 'vi-VN' : 'en-US', {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
    } catch {
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
    }
  }, [lang]);

  const formatMoney = (amount: number): string => currencyFormatter.format(amount);

  const dayNames = useMemo(
    () =>
      Object.fromEntries(DAY_KEYS.map((day) => [day, getDayName(ui, day)])) as Record<
        DayKey,
        string
      >,
    [ui],
  );

  const updateShift = (day: DayKey, patch: Partial<ShiftEntry>) => {
    setShifts((prev) => prev.map((entry) => (entry.day === day ? { ...entry, ...patch } : entry)));
  };

  const applyWeek = (next: ShiftEntry[]) => {
    setShifts(next);
    setBreakInputs(
      Object.fromEntries(next.map((entry) => [entry.day, String(entry.breakMinutes)])) as Record<
        DayKey,
        string
      >,
    );
  };

  const parsedShifts: ShiftEntry[] = shifts.map((entry) => ({
    ...entry,
    breakMinutes: parseStrictNumber(breakInputs[entry.day] ?? '', 0),
  }));

  const regularThresholdHours = parseStrictNumber(thresholdInput, null);
  const overtimeMultiplier = parseStrictNumber(multiplierInput, null);
  const hourlyRate = parseStrictNumber(rateInput, 0);

  const calcResult = calculateTimecard(parsedShifts, {
    regularThresholdHours,
    overtimeMultiplier,
    hourlyRate,
    rounding,
  });

  const errorMessage = calcResult.ok ? '' : formatErrorMessage(ui, calcResult.error);
  const summary = calcResult.ok ? calcResult.value : null;

  const csvOutput = summary
    ? formatTimecardCsv(
        summary,
        {
          day: ui.colDay,
          enabled: ui.csvEnabled,
          start: ui.colStart,
          end: ui.colEnd,
          breakMinutes: ui.colBreak,
          overnight: ui.csvOvernight,
          duration: ui.csvDuration,
          decimalHours: ui.csvDecimalHours,
          yes: ui.yesLabel,
          no: ui.noLabel,
          total: ui.csvTotal,
          regularHours: ui.regularHoursLabel,
          overtimeHours: ui.overtimeHoursLabel,
          regularPay: ui.regularPayLabel,
          overtimePay: ui.overtimePayLabel,
          totalGrossPay: ui.totalGrossPayLabel,
          dayNames,
        },
        csvLayoutFor(lang),
      )
    : '';

  const textOutput = summary
    ? formatTimecardText(
        summary,
        {
          title: ui.summaryTitle,
          totalHours: ui.totalHoursStat,
          regularHours: ui.regularHoursLabel,
          overtimeHours: ui.overtimeHoursLabel,
          regularPay: ui.regularPayLabel,
          overtimePay: ui.overtimePayLabel,
          totalGrossPay: ui.totalGrossPayLabel,
          overnightTag: ui.overnightBadge,
          breakUnit: ui.breakUnit,
          hourUnit: ui.hourUnit,
          off: ui.offLabel,
          dayNames,
        },
        formatMoney,
      )
    : '';

  return (
    <div className="split">
      <div className="stack">
        <div className="actions" role="group" aria-label={ui.quickActionsLabel}>
          <button type="button" className="btn" onClick={() => applyWeek(createDefaultWeek())}>
            {ui.fillWeekdays}
          </button>
          <button type="button" className="btn" onClick={() => applyWeek(copyMondayToWeekdays(parsedShifts.map((s) => ({ ...s, breakMinutes: Number.isFinite(s.breakMinutes) ? s.breakMinutes : 0 }))))}>
            {ui.copyMonToWeekdays}
          </button>
          <button type="button" className="btn" onClick={() => applyWeek(createClearedWeek())}>
            {ui.clearAll}
          </button>
        </div>

        <div className="table-scroll">
          <table aria-label={ui.tableLabel}>
            <thead>
              <tr>
                <th scope="col">{ui.colEnabled}</th>
                <th scope="col">{ui.colDay}</th>
                <th scope="col">{ui.colStart}</th>
                <th scope="col">{ui.colEnd}</th>
                <th scope="col">{ui.colBreak}</th>
                <th scope="col">{ui.colHours}</th>
              </tr>
            </thead>
            <tbody>
              {shifts.map((entry, idx) => {
                const dayName = dayNames[entry.day];
                const breakdown = summary?.days[idx];
                return (
                  <tr key={entry.day}>
                    <td>
                      <input
                        type="checkbox"
                        checked={entry.enabled}
                        aria-label={fillTemplate(ui.toggleDayLabel, { day: dayName })}
                        onChange={(e) => updateShift(entry.day, { enabled: e.target.checked })}
                      />
                    </td>
                    <th scope="row">
                      <span>{dayName}</span>
                      {breakdown?.overnight && (
                        <div className="meta">{ui.overnightBadge}</div>
                      )}
                    </th>
                    <td>
                      <input
                        type="time"
                        dir="ltr"
                        disabled={!entry.enabled}
                        value={entry.start}
                        aria-label={fillTemplate(ui.startLabel, { day: dayName })}
                        onChange={(e) => updateShift(entry.day, { start: e.target.value })}
                      />
                    </td>
                    <td>
                      <input
                        type="time"
                        dir="ltr"
                        disabled={!entry.enabled}
                        value={entry.end}
                        aria-label={fillTemplate(ui.endLabel, { day: dayName })}
                        onChange={(e) => updateShift(entry.day, { end: e.target.value })}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        dir="ltr"
                        min={0}
                        max={MAX_BREAK_MINUTES}
                        step={5}
                        disabled={!entry.enabled}
                        value={breakInputs[entry.day]}
                        aria-label={fillTemplate(ui.breakLabel, { day: dayName })}
                        onChange={(e) =>
                          setBreakInputs((prev) => ({ ...prev, [entry.day]: e.target.value }))
                        }
                      />
                    </td>
                    <td>
                      {entry.enabled && breakdown ? (
                        <code className="output" dir="ltr">
                          {breakdown.decimalHours.toFixed(2)}
                        </code>
                      ) : (
                        <span className="meta">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="panel stack">
          <h2>{ui.settingsHeading}</h2>
          <div className="pair">
            <label>
              {ui.roundingLabel}
              <select
                value={rounding}
                onChange={(e) => setRounding(e.target.value as RoundingMode)}
              >
                <option value="exact">{ui.roundingExact}</option>
                <option value="5">{ui.rounding5}</option>
                <option value="6">{ui.rounding6}</option>
                <option value="15">{ui.rounding15}</option>
              </select>
            </label>
            <label>
              {ui.thresholdLabel}
              <input
                type="number"
                dir="ltr"
                min={0}
                max={MAX_REGULAR_THRESHOLD}
                step={0.5}
                value={thresholdInput}
                onChange={(e) => setThresholdInput(e.target.value)}
              />
            </label>
          </div>
          <div className="pair">
            <label>
              {ui.multiplierLabel}
              <input
                type="number"
                dir="ltr"
                min={1}
                max={MAX_OVERTIME_MULTIPLIER}
                step={0.25}
                value={multiplierInput}
                onChange={(e) => setMultiplierInput(e.target.value)}
              />
            </label>
            <label>
              {ui.rateLabel}
              <input
                type="number"
                dir="ltr"
                min={0}
                max={MAX_HOURLY_RATE}
                step={0.5}
                value={rateInput}
                onChange={(e) => setRateInput(e.target.value)}
              />
            </label>
          </div>
        </div>
      </div>

      <div className="panel stack">
        <h2>{ui.resultHeading}</h2>

        {errorMessage ? (
          <p role="alert">{errorMessage}</p>
        ) : summary ? (
          <div className="stack" aria-live="polite">
            <div className="pair">
              <div>
                <p className="meta">{ui.totalHoursStat}</p>
                <span className="stat" dir="ltr">
                  {summary.totalHours.toFixed(2)} {ui.hourUnit}
                </span>
              </div>
              {summary.hourlyRate > 0 && (
                <div>
                  <p className="meta">{ui.grossPayStat}</p>
                  <span className="stat" dir="ltr">
                    {formatMoney(summary.totalGrossPay)}
                  </span>
                </div>
              )}
            </div>

            <div className="table-scroll">
              <table>
                <tbody>
                  <tr>
                    <th scope="row">{ui.totalDurationLabel}</th>
                    <td>
                      <code className="output" dir="ltr">
                        {summary.formattedTotal}
                      </code>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.regularHoursLabel}</th>
                    <td>
                      <code className="output" dir="ltr">
                        {summary.regularHours.toFixed(2)} {ui.hourUnit}
                      </code>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.overtimeHoursLabel}</th>
                    <td>
                      <code className="output" dir="ltr">
                        {summary.overtimeHours.toFixed(2)} {ui.hourUnit}
                      </code>
                    </td>
                  </tr>
                  {summary.hourlyRate > 0 && (
                    <>
                      <tr>
                        <th scope="row">{ui.regularPayLabel}</th>
                        <td>
                          <code className="output" dir="ltr">
                            {formatMoney(summary.regularPay)}
                          </code>
                        </td>
                      </tr>
                      <tr>
                        <th scope="row">{ui.overtimePayLabel}</th>
                        <td>
                          <code className="output" dir="ltr">
                            {formatMoney(summary.overtimePay)}
                          </code>
                        </td>
                      </tr>
                      <tr>
                        <th scope="row">{ui.totalGrossPayLabel}</th>
                        <td>
                          <code className="output" dir="ltr">
                            {formatMoney(summary.totalGrossPay)}
                          </code>
                        </td>
                      </tr>
                    </>
                  )}
                </tbody>
              </table>
            </div>

            <div className="actions">
              <Copy common={common} text={textOutput} />
              <Download
                common={common}
                text={csvOutput}
                name="timecard.csv"
                type="text/csv"
              />
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
