import { useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import { csvLayoutFor, formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  buildSalaryCsv,
  calculateSalary,
  DEFAULT_INPUT,
  LIMITS,
  PAY_PERIODS,
  type PayPeriod,
  type SalaryInput,
} from './salary';

type NumericField =
  | 'amount'
  | 'hoursPerWeek'
  | 'daysPerWeek'
  | 'weeksPerYear'
  | 'unpaidVacationDays'
  | 'unpaidHolidays'
  | 'paidPtoDays'
  | 'paidHolidays';

type FormState = Record<NumericField, string> & {
  period: PayPeriod;
};

function toFormState(input: SalaryInput): FormState {
  return {
    amount: String(input.amount),
    period: input.period,
    hoursPerWeek: String(input.hoursPerWeek),
    daysPerWeek: String(input.daysPerWeek),
    weeksPerYear: String(input.weeksPerYear),
    unpaidVacationDays: String(input.unpaidVacationDays),
    unpaidHolidays: String(input.unpaidHolidays),
    paidPtoDays: String(input.paidPtoDays),
    paidHolidays: String(input.paidHolidays),
  };
}

function parseField(raw: string): number {
  return raw.trim() === '' ? Number.NaN : Number(raw);
}

function toInput(form: FormState): SalaryInput {
  return {
    amount: parseField(form.amount),
    period: form.period,
    hoursPerWeek: parseField(form.hoursPerWeek),
    daysPerWeek: parseField(form.daysPerWeek),
    weeksPerYear: parseField(form.weeksPerYear),
    unpaidVacationDays: parseField(form.unpaidVacationDays),
    unpaidHolidays: parseField(form.unpaidHolidays),
    paidPtoDays: parseField(form.paidPtoDays),
    paidHolidays: parseField(form.paidHolidays),
  };
}

export default function App({ lang, ui, common }: AppProps) {
  const [form, setForm] = useState<FormState>(() => toFormState(DEFAULT_INPUT));

  const updateNumber = (field: NumericField) => (value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const reset = () => {
    setForm(toFormState(DEFAULT_INPUT));
  };

  const calc = calculateSalary(toInput(form));

  const formatMoney = (value: number) =>
    formatNumber(lang, value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const formatSignedMoney = (value: number) => {
    const abs = Math.abs(value);
    const formatted = formatMoney(abs);
    if (abs < 0.005) return formatted;
    return value > 0 ? `+${formatted}` : `-${formatted}`;
  };

  const formatHours = (value: number) =>
    formatNumber(lang, value, {
      minimumFractionDigits: Number.isInteger(Math.round(value * 100) / 100) ? 0 : 1,
      maximumFractionDigits: 2,
    });

  const formatDays = (value: number) => formatNumber(lang, value, { maximumFractionDigits: 2 });

  const formatPct = (pct: number, signed = false) => {
    const abs = formatNumber(lang, Math.abs(pct) / 100, {
      style: 'percent',
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });
    if (!signed || Math.abs(pct) < 0.05) return pct < 0 && !signed ? `-${abs}` : abs;
    return pct > 0 ? `+${abs}` : `-${abs}`;
  };

  const periodLabels: Record<PayPeriod, string> = {
    hourly: ui.period_hourly,
    daily: ui.period_daily,
    weekly: ui.period_weekly,
    biweekly: ui.period_biweekly,
    semimonthly: ui.period_semimonthly,
    monthly: ui.period_monthly,
    annual: ui.period_annual,
  };

  const csv = calc.ok
    ? buildSalaryCsv(
        calc.data,
        {
          metricCol: ui.metricCol,
          adjustedCol: ui.adjustedCol,
          unadjustedCol: ui.unadjustedCol,
          differenceCol: ui.differenceCol,
          periodLabels,
          effectiveHourlyLabel: ui.effectiveHourlyLabel,
          effectiveDailyLabel: ui.effectiveDailyLabel,
          paidHoursLabel: ui.paidHoursSummary,
          unpaidHoursLabel: ui.unpaidHoursSummary,
          paidTimeOffHoursLabel: ui.paidTimeOffHoursSummary,
          actualWorkedHoursLabel: ui.actualWorkedHoursSummary,
        },
        csvLayoutFor(lang),
      )
    : '';

  const totalScheduled = calc.ok ? calc.data.totalScheduledHours : 0;
  const workedPct =
    calc.ok && totalScheduled > 0 ? (calc.data.actualWorkedHours / totalScheduled) * 100 : 0;
  const paidOffPct =
    calc.ok && totalScheduled > 0 ? (calc.data.totalPaidTimeOffHours / totalScheduled) * 100 : 0;
  const unpaidPct =
    calc.ok && totalScheduled > 0 ? (calc.data.totalUnpaidHours / totalScheduled) * 100 : 0;

  return (
    <div className="stack">
      <div className="split">
        <div className="stack">
          <h2>{ui.inputsTitle}</h2>

          <div className="pair">
            <label>
              {ui.amountLabel}
              <input
                type="number"
                min={LIMITS.minAmount}
                max={LIMITS.maxAmount}
                step="any"
                value={form.amount}
                onChange={(e) => updateNumber('amount')(e.target.value)}
              />
            </label>
            <label>
              {ui.periodLabel}
              <select
                value={form.period}
                onChange={(e) => setForm((prev) => ({ ...prev, period: e.target.value as PayPeriod }))}
              >
                {PAY_PERIODS.map((p) => (
                  <option key={p} value={p}>
                    {periodLabels[p]}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.hoursPerWeek}
              <input
                type="number"
                min={LIMITS.minHoursPerWeek}
                max={LIMITS.maxHoursPerWeek}
                step="any"
                value={form.hoursPerWeek}
                onChange={(e) => updateNumber('hoursPerWeek')(e.target.value)}
              />
            </label>
            <label>
              {ui.daysPerWeek}
              <input
                type="number"
                min={LIMITS.minDaysPerWeek}
                max={LIMITS.maxDaysPerWeek}
                step="any"
                value={form.daysPerWeek}
                onChange={(e) => updateNumber('daysPerWeek')(e.target.value)}
              />
            </label>
          </div>

          <label>
            {ui.weeksPerYear}
            <input
              type="number"
              min={LIMITS.minWeeksPerYear}
              max={LIMITS.maxWeeksPerYear}
              step="any"
              value={form.weeksPerYear}
              onChange={(e) => updateNumber('weeksPerYear')(e.target.value)}
            />
          </label>

          <h3>{ui.unpaidSectionTitle}</h3>
          <div className="pair">
            <label>
              {ui.unpaidVacationDays}
              <input
                type="number"
                min={LIMITS.minDaysOff}
                max={LIMITS.maxDaysOff}
                step="any"
                value={form.unpaidVacationDays}
                onChange={(e) => updateNumber('unpaidVacationDays')(e.target.value)}
              />
            </label>
            <label>
              {ui.unpaidHolidays}
              <input
                type="number"
                min={LIMITS.minDaysOff}
                max={LIMITS.maxDaysOff}
                step="any"
                value={form.unpaidHolidays}
                onChange={(e) => updateNumber('unpaidHolidays')(e.target.value)}
              />
            </label>
          </div>

          <h3>{ui.paidSectionTitle}</h3>
          <div className="pair">
            <label>
              {ui.paidPtoDays}
              <input
                type="number"
                min={LIMITS.minDaysOff}
                max={LIMITS.maxDaysOff}
                step="any"
                value={form.paidPtoDays}
                onChange={(e) => updateNumber('paidPtoDays')(e.target.value)}
              />
            </label>
            <label>
              {ui.paidHolidays}
              <input
                type="number"
                min={LIMITS.minDaysOff}
                max={LIMITS.maxDaysOff}
                step="any"
                value={form.paidHolidays}
                onChange={(e) => updateNumber('paidHolidays')(e.target.value)}
              />
            </label>
          </div>

          <div className="actions">
            <button type="button" className="btn" onClick={reset}>
              {ui.resetDefaults}
            </button>
          </div>
        </div>

        <div className="panel stack">
          <h2>{ui.summaryTitle}</h2>
          {calc.ok ? (
            <div className="stack" aria-live="polite">
              <div className="stack">
                <span>{ui.annualGrossLabel}</span>
                <span className="stat" dir="ltr">
                  {formatMoney(calc.data.adjusted.annual)}
                </span>
                <span className="meta">
                  {ui.monthlyLabel}: <strong dir="ltr">{formatMoney(calc.data.adjusted.monthly)}</strong>{' '}
                  · {ui.biweeklyLabel}:{' '}
                  <strong dir="ltr">{formatMoney(calc.data.adjusted.biweekly)}</strong>
                </span>
              </div>

              <div className="stack">
                <div className="row">
                  <span>{ui.effectiveHourlyLabel}</span>
                  <strong dir="ltr">
                    {formatMoney(calc.data.effectiveHourlyRate)} {ui.perHourUnit}
                  </strong>
                </div>
                {calc.data.totalPaidTimeOffDays > 0 && (
                  <span className="meta">
                    <span dir="ltr">{formatPct(calc.data.effectivePremiumPct, true)}</span>{' '}
                    {ui.vsNominalSuffix} ({ui.nominalHourlyLabel}:{' '}
                    <span dir="ltr">{formatMoney(calc.data.adjusted.hourly)}</span> {ui.perHourUnit})
                  </span>
                )}
                <div className="row">
                  <span>{ui.effectiveDailyLabel}</span>
                  <strong dir="ltr">
                    {formatMoney(calc.data.effectiveDailyRate)} {ui.perDayUnit}
                  </strong>
                </div>
                <div className="row">
                  <span>{ui.paidHoursSummary}</span>
                  <strong dir="ltr">
                    {formatHours(calc.data.paidHours)} {ui.hoursUnit} ({formatDays(calc.data.paidDays)}{' '}
                    {ui.daysUnit})
                  </strong>
                </div>
                <div className="row">
                  <span>{ui.actualWorkedHoursSummary}</span>
                  <strong dir="ltr">
                    {formatHours(calc.data.actualWorkedHours)} {ui.hoursUnit} (
                    {formatDays(calc.data.actualWorkedDays)} {ui.daysUnit})
                  </strong>
                </div>
                <div className="row">
                  <span>{ui.paidTimeOffHoursSummary}</span>
                  <strong dir="ltr">
                    {formatHours(calc.data.totalPaidTimeOffHours)} {ui.hoursUnit} (
                    {formatDays(calc.data.totalPaidTimeOffDays)} {ui.daysUnit})
                  </strong>
                </div>
                <div className="row">
                  <span>{ui.unpaidHoursSummary}</span>
                  <strong dir="ltr">
                    {formatHours(calc.data.totalUnpaidHours)} {ui.hoursUnit} (
                    {formatDays(calc.data.totalUnpaidDays)} {ui.daysUnit})
                  </strong>
                </div>
              </div>

              {calc.data.hasUnpaidAdjustment && (
                <div className="stack">
                  <h3>{ui.comparisonNoteTitle}</h3>
                  <div className="row">
                    <span>{ui.adjustedAnnualLabel}</span>
                    <strong dir="ltr">{formatMoney(calc.data.adjusted.annual)}</strong>
                  </div>
                  <div className="row">
                    <span>{ui.unadjustedAnnualLabel}</span>
                    <strong dir="ltr">{formatMoney(calc.data.unadjusted.annual)}</strong>
                  </div>
                  <div className="row">
                    <span>{ui.differenceLabel}</span>
                    <strong dir="ltr">
                      {formatSignedMoney(calc.data.differenceAnnual)} (
                      {formatPct(calc.data.differencePct, true)})
                    </strong>
                  </div>
                </div>
              )}

              <div className="stack">
                <h3>{ui.hoursBreakdownTitle}</h3>
                <div
                  style={{
                    display: 'flex',
                    width: '100%',
                    height: '14px',
                    borderRadius: '7px',
                    overflow: 'hidden',
                    background: 'rgba(128, 128, 128, 0.2)',
                  }}
                >
                  <div style={{ width: `${workedPct}%`, background: '#2563eb' }} />
                  <div style={{ width: `${paidOffPct}%`, background: '#16a34a' }} />
                  <div style={{ width: `${unpaidPct}%`, background: '#d97706' }} />
                </div>
                <div className="stack">
                  <div className="row">
                    <span className="row" style={{ gap: '0.4rem' }}>
                      <span
                        aria-hidden="true"
                        style={{
                          width: '10px',
                          height: '10px',
                          borderRadius: '2px',
                          background: '#2563eb',
                          display: 'inline-block',
                        }}
                      />
                      {ui.workedBarLabel}
                    </span>
                    <span dir="ltr">
                      <strong>{formatHours(calc.data.actualWorkedHours)}</strong> {ui.hoursUnit} (
                      {formatPct(workedPct)})
                    </span>
                  </div>
                  <div className="row">
                    <span className="row" style={{ gap: '0.4rem' }}>
                      <span
                        aria-hidden="true"
                        style={{
                          width: '10px',
                          height: '10px',
                          borderRadius: '2px',
                          background: '#16a34a',
                          display: 'inline-block',
                        }}
                      />
                      {ui.paidOffBarLabel}
                    </span>
                    <span dir="ltr">
                      <strong>{formatHours(calc.data.totalPaidTimeOffHours)}</strong> {ui.hoursUnit} (
                      {formatPct(paidOffPct)})
                    </span>
                  </div>
                  <div className="row">
                    <span className="row" style={{ gap: '0.4rem' }}>
                      <span
                        aria-hidden="true"
                        style={{
                          width: '10px',
                          height: '10px',
                          borderRadius: '2px',
                          background: '#d97706',
                          display: 'inline-block',
                        }}
                      />
                      {ui.unpaidBarLabel}
                    </span>
                    <span dir="ltr">
                      <strong>{formatHours(calc.data.totalUnpaidHours)}</strong> {ui.hoursUnit} (
                      {formatPct(unpaidPct)})
                    </span>
                  </div>
                </div>
              </div>

              <div className="actions">
                <Download
                  common={common}
                  text={'\ufeff' + csv}
                  name="salary-hourly-breakdown.csv"
                  type="text/csv"
                />
                <Copy common={common} text={csv}>
                  {ui.copyCsv}
                </Copy>
              </div>

              <p className="meta">{ui.formulaNote}</p>
              <p className="meta">{ui.disclaimer}</p>
            </div>
          ) : (
            <p role="alert">{ui['err_' + calc.error] ?? ui.err_invalidNumber}</p>
          )}
        </div>
      </div>

      {calc.ok && (
        <section className="panel stack">
          <h3>{ui.tableTitle}</h3>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.metricCol}</th>
                  <th>{ui.adjustedCol}</th>
                  {calc.data.hasUnpaidAdjustment && (
                    <>
                      <th>{ui.unadjustedCol}</th>
                      <th>{ui.differenceCol}</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody>
                {PAY_PERIODS.map((period) => {
                  const isSelected = calc.data.input.period === period;
                  const diff = calc.data.adjusted[period] - calc.data.unadjusted[period];
                  return (
                    <tr
                      key={period}
                      aria-current={isSelected ? 'true' : undefined}
                      style={
                        isSelected
                          ? { fontWeight: 600, background: 'rgba(37, 99, 235, 0.08)' }
                          : undefined
                      }
                    >
                      <td>
                        {periodLabels[period]}
                        {isSelected ? ` · ${ui.selectedBadge}` : ''}
                      </td>
                      <td dir="ltr">{formatMoney(calc.data.adjusted[period])}</td>
                      {calc.data.hasUnpaidAdjustment && (
                        <>
                          <td dir="ltr">{formatMoney(calc.data.unadjusted[period])}</td>
                          <td dir="ltr">{formatSignedMoney(diff)}</td>
                        </>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
