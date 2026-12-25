import { useId, useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import { csvLayoutFor, formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  buildRateCsv,
  calculateFreelanceRate,
  DEFAULT_INPUT,
  invalidField,
  LIMITS,
  switchRateUnit,
  type FreelanceRateInput,
  type RateSwap,
  type RateUnit,
  type SolveMode,
} from './rate';

type NumericField =
  | 'targetNetIncome'
  | 'inputRate'
  | 'annualExpenses'
  | 'taxRatePct'
  | 'profitBufferPct'
  | 'workingWeeks'
  | 'hoursPerWeek'
  | 'billablePct'
  | 'hoursPerDay';

type FormState = Record<NumericField, string> & {
  mode: SolveMode;
  rateUnit: RateUnit;
  rateSwap?: RateSwap;
};

function toFormState(input: FreelanceRateInput): FormState {
  return {
    mode: input.mode,
    targetNetIncome: String(input.targetNetIncome),
    rateUnit: input.rateUnit,
    inputRate: String(input.inputRate),
    annualExpenses: String(input.annualExpenses),
    taxRatePct: String(input.taxRatePct),
    profitBufferPct: String(input.profitBufferPct),
    workingWeeks: String(input.workingWeeks),
    hoursPerWeek: String(input.hoursPerWeek),
    billablePct: String(input.billablePct),
    hoursPerDay: String(input.hoursPerDay),
  };
}

function parseField(raw: string): number {
  return raw.trim() === '' ? Number.NaN : Number(raw);
}

function toInput(form: FormState): FreelanceRateInput {
  return {
    mode: form.mode,
    targetNetIncome: parseField(form.targetNetIncome),
    rateUnit: form.rateUnit,
    inputRate: parseField(form.inputRate),
    annualExpenses: parseField(form.annualExpenses),
    taxRatePct: parseField(form.taxRatePct),
    profitBufferPct: parseField(form.profitBufferPct),
    workingWeeks: parseField(form.workingWeeks),
    hoursPerWeek: parseField(form.hoursPerWeek),
    billablePct: parseField(form.billablePct),
    hoursPerDay: parseField(form.hoursPerDay),
  };
}

export default function App({ lang, ui, common }: AppProps) {
  const [form, setForm] = useState<FormState>(() => toFormState(DEFAULT_INPUT));

  const updateNumber = (field: NumericField) => (value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const setMode = (mode: SolveMode) => {
    setForm((prev) => ({ ...prev, mode }));
  };

  const setRateUnit = (nextUnit: RateUnit) => {
    setForm((prev) => {
      if (prev.rateUnit === nextUnit) return prev;
      const { rate, swap } = switchRateUnit(prev.inputRate, nextUnit, prev.hoursPerDay, prev.rateSwap);
      return { ...prev, rateUnit: nextUnit, inputRate: rate, rateSwap: swap };
    });
  };

  const reset = () => {
    setForm(toFormState(DEFAULT_INPUT));
  };

  const calc = calculateFreelanceRate(toInput(form));
  const errorId = useId();
  const invalid = invalidField(toInput(form));
  const errorProps = (field: NumericField) => ({
    'aria-invalid': invalid === field || undefined,
    'aria-describedby': invalid === field ? errorId : undefined,
  });

  const formatMoney = (value: number) =>
    formatNumber(lang, value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const formatHours = (value: number) =>
    formatNumber(lang, value, { minimumFractionDigits: 0, maximumFractionDigits: 1 });

  const formatDays = (value: number) =>
    formatNumber(lang, value, { minimumFractionDigits: 1, maximumFractionDigits: 1 });

  const formatMultiple = (value: number) =>
    formatNumber(lang, value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const formatPct = (pct: number) =>
    formatNumber(lang, pct / 100, {
      style: 'percent',
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });

  const formatIntPct = (pct: number) =>
    formatNumber(lang, pct / 100, {
      style: 'percent',
      maximumFractionDigits: 0,
    });

  const csv = calc.ok
    ? buildRateCsv(
        calc.data,
        {
          metricCol: ui.csvMetricCol,
          valueCol: ui.csvValueCol,
          modeRow: ui.csvModeRow,
          modeTargetToRate: ui.modeTargetToRate,
          modeRateToIncome: ui.modeRateToIncome,
          hourlyRateRow: calc.data.mode === 'target-to-rate' ? ui.hourlyRateLabel : ui.rateUnitHourly,
          dayRateRow: calc.data.mode === 'target-to-rate' ? ui.dayRateLabel : ui.rateUnitDay,
          monthlyRetainerRow: ui.monthlyRetainerLabel,
          annualGrossRow:
            calc.data.mode === 'target-to-rate' ? ui.annualGrossLabel : ui.projectedGrossLabel,
          annualNetRow: ui.annualNetLabel,
          monthlyNetRow: ui.monthlyNetLabel,
          annualTaxRow: ui.annualTaxLabel,
          annualExpensesRow: ui.annualExpensesLabel,
          annualBufferRow: ui.annualBufferLabel,
          billableHoursRow: ui.billableHoursLabel,
          billableDaysRow: ui.billableDaysLabel,
          nonBillableHoursRow: ui.nonBillableHoursLabel,
          salaryMultipleRow: ui.salaryMultipleLabel,
          utilizationCol: ui.utilizationCol,
          billableHoursCol: ui.billableHoursCol,
          billableDaysCol: ui.billableDaysCol,
          weeklyBillableCol: ui.weeklyBillableCol,
          hourlyCol: ui.hourlyCol,
          dayCol: ui.dayCol,
          grossRevenueCol: ui.grossRevenueCol,
          netTakeHomeCol: ui.netTakeHomeCol,
          monthlyNetCol: ui.monthlyNetCol,
        },
        csvLayoutFor(lang),
      )
    : '';

  const breakdownTotal = calc.ok ? calc.data.annualGrossRevenue : 0;
  const takeHomeBarVal = calc.ok ? Math.max(0, calc.data.annualNetTakeHome) : 0;
  const taxBarVal = calc.ok ? Math.max(0, calc.data.annualTaxReserve) : 0;
  const expensesBarVal = calc.ok ? Math.max(0, calc.data.annualExpenses) : 0;
  const bufferBarVal = calc.ok ? Math.max(0, calc.data.annualProfitBuffer) : 0;
  const barDenom = takeHomeBarVal + taxBarVal + expensesBarVal + bufferBarVal;

  const takeHomeBarPct = barDenom > 0 ? (takeHomeBarVal / barDenom) * 100 : 0;
  const taxBarPct = barDenom > 0 ? (taxBarVal / barDenom) * 100 : 0;
  const expensesBarPct = barDenom > 0 ? (expensesBarVal / barDenom) * 100 : 0;
  const bufferBarPct = barDenom > 0 ? (bufferBarVal / barDenom) * 100 : 0;

  const sharePct = (value: number) => (breakdownTotal > 0 ? (value / breakdownTotal) * 100 : 0);

  return (
    <div className="stack">
      <div className="split">
        <div className="stack">
          <h2>{ui.inputsTitle}</h2>

          <div className="actions" role="group" aria-label={ui.modeGroupLabel}>
            <button
              type="button"
              className={form.mode === 'target-to-rate' ? 'btn primary' : 'btn'}
              aria-pressed={form.mode === 'target-to-rate'}
              onClick={() => setMode('target-to-rate')}
            >
              {ui.modeTargetToRate}
            </button>
            <button
              type="button"
              className={form.mode === 'rate-to-income' ? 'btn primary' : 'btn'}
              aria-pressed={form.mode === 'rate-to-income'}
              onClick={() => setMode('rate-to-income')}
            >
              {ui.modeRateToIncome}
            </button>
          </div>

          {form.mode === 'target-to-rate' ? (
            <label>
              {ui.targetNetIncome}
              <input
                type="number"
                min={LIMITS.minTargetNet}
                max={LIMITS.maxTargetNet}
                step="any"
                value={form.targetNetIncome}
                {...errorProps('targetNetIncome')}
                onChange={(e) => updateNumber('targetNetIncome')(e.target.value)}
              />
            </label>
          ) : (
            <div className="stack">
              <div className="actions" role="group" aria-label={ui.rateUnitGroupLabel}>
                <button
                  type="button"
                  className={form.rateUnit === 'hourly' ? 'btn primary' : 'btn'}
                  aria-pressed={form.rateUnit === 'hourly'}
                  onClick={() => setRateUnit('hourly')}
                >
                  {ui.rateUnitHourly}
                </button>
                <button
                  type="button"
                  className={form.rateUnit === 'day' ? 'btn primary' : 'btn'}
                  aria-pressed={form.rateUnit === 'day'}
                  onClick={() => setRateUnit('day')}
                >
                  {ui.rateUnitDay}
                </button>
              </div>
              <label>
                {form.rateUnit === 'hourly' ? ui.inputHourlyRate : ui.inputDayRate}
                <input
                  type="number"
                  min={LIMITS.minInputRate}
                  max={LIMITS.maxInputRate}
                  step="any"
                  value={form.inputRate}
                  {...errorProps('inputRate')}
                  onChange={(e) => updateNumber('inputRate')(e.target.value)}
                />
              </label>
            </div>
          )}

          <div className="pair">
            <label>
              {ui.annualExpenses}
              <input
                type="number"
                min={LIMITS.minExpenses}
                max={LIMITS.maxExpenses}
                step="any"
                value={form.annualExpenses}
                {...errorProps('annualExpenses')}
                onChange={(e) => updateNumber('annualExpenses')(e.target.value)}
              />
            </label>
            <label>
              {ui.taxRatePct}
              <input
                type="number"
                min={LIMITS.minTaxPct}
                max={LIMITS.maxTaxPctExclusive - 0.1}
                step="any"
                value={form.taxRatePct}
                {...errorProps('taxRatePct')}
                onChange={(e) => updateNumber('taxRatePct')(e.target.value)}
              />
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.profitBufferPct}
              <input
                type="number"
                min={LIMITS.minProfitBufferPct}
                max={LIMITS.maxProfitBufferPct}
                step="any"
                value={form.profitBufferPct}
                {...errorProps('profitBufferPct')}
                onChange={(e) => updateNumber('profitBufferPct')(e.target.value)}
              />
            </label>
            <label>
              {ui.billablePct}
              <input
                type="number"
                min={0.1}
                max={LIMITS.maxBillablePct}
                step="any"
                value={form.billablePct}
                {...errorProps('billablePct')}
                onChange={(e) => updateNumber('billablePct')(e.target.value)}
              />
            </label>
          </div>

          <h3>{ui.scheduleInputsTitle}</h3>

          <div className="pair">
            <label>
              {ui.workingWeeks}
              <input
                type="number"
                min={0.1}
                max={LIMITS.maxWorkingWeeks}
                step="any"
                value={form.workingWeeks}
                {...errorProps('workingWeeks')}
                onChange={(e) => updateNumber('workingWeeks')(e.target.value)}
              />
            </label>
            <label>
              {ui.hoursPerWeek}
              <input
                type="number"
                min={0.1}
                max={LIMITS.maxHoursPerWeek}
                step="any"
                value={form.hoursPerWeek}
                {...errorProps('hoursPerWeek')}
                onChange={(e) => updateNumber('hoursPerWeek')(e.target.value)}
              />
            </label>
          </div>

          <label>
            {ui.hoursPerDay}
            <input
              type="number"
              min={0.1}
              max={LIMITS.maxHoursPerDay}
              step="any"
              value={form.hoursPerDay}
              {...errorProps('hoursPerDay')}
              onChange={(e) => updateNumber('hoursPerDay')(e.target.value)}
            />
          </label>

          <p className="meta">{ui.scheduleHint}</p>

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
              {calc.data.mode === 'target-to-rate' ? (
                <div className="pair">
                  <div className="stack">
                    <span>{ui.hourlyRateLabel}</span>
                    <span className="stat" dir="ltr">
                      {formatMoney(calc.data.minimumHourlyRate)}
                    </span>
                    <span className="meta">{ui.perHourUnit}</span>
                  </div>
                  <div className="stack">
                    <span>{ui.dayRateLabel}</span>
                    <span className="stat" dir="ltr">
                      {formatMoney(calc.data.minimumDayRate)}
                    </span>
                    <span className="meta">{ui.perDayUnit}</span>
                  </div>
                </div>
              ) : (
                <div className="pair">
                  <div className="stack">
                    <span>{ui.annualNetLabel}</span>
                    <span className="stat" dir="ltr">
                      {formatMoney(calc.data.annualNetTakeHome)}
                    </span>
                    <span className="meta">{ui.perYearUnit}</span>
                  </div>
                  <div className="stack">
                    <span>{ui.monthlyNetLabel}</span>
                    <span className="stat" dir="ltr">
                      {formatMoney(calc.data.monthlyNetTakeHome)}
                    </span>
                    <span className="meta">{ui.perMonthUnit}</span>
                  </div>
                </div>
              )}

              {calc.data.isNetLoss && (
                <p role="status" className="meta">
                  {ui.lossNotice}
                </p>
              )}

              <div className="stack">
                <div className="row">
                  <span>
                    {calc.data.mode === 'target-to-rate'
                      ? ui.annualGrossLabel
                      : ui.projectedGrossLabel}
                  </span>
                  <strong dir="ltr">{formatMoney(calc.data.annualGrossRevenue)}</strong>
                </div>
                <div className="row">
                  <span>{ui.monthlyRetainerLabel}</span>
                  <strong dir="ltr">{formatMoney(calc.data.recommendedMonthlyRetainer)}</strong>
                </div>
                {calc.data.mode === 'rate-to-income' ? (
                  <>
                    <div className="row">
                      <span>{ui.rateUnitHourly}</span>
                      <strong dir="ltr">
                        {formatMoney(calc.data.hourlyRate)} {ui.perHourUnit}
                      </strong>
                    </div>
                    <div className="row">
                      <span>{ui.rateUnitDay}</span>
                      <strong dir="ltr">
                        {formatMoney(calc.data.dayRate)} {ui.perDayUnit}
                      </strong>
                    </div>
                  </>
                ) : (
                  <div className="row">
                    <span>{ui.monthlyNetLabel}</span>
                    <strong dir="ltr">{formatMoney(calc.data.monthlyNetTakeHome)}</strong>
                  </div>
                )}
                <div className="row">
                  <span>{ui.annualTaxLabel}</span>
                  <strong dir="ltr">{formatMoney(calc.data.annualTaxReserve)}</strong>
                </div>
                <div className="row">
                  <span>{ui.annualExpensesLabel}</span>
                  <strong dir="ltr">{formatMoney(calc.data.annualExpenses)}</strong>
                </div>
                <div className="row">
                  <span>{ui.annualBufferLabel}</span>
                  <strong dir="ltr">{formatMoney(calc.data.annualProfitBuffer)}</strong>
                </div>
                <div className="row">
                  <span>{ui.billableHoursLabel}</span>
                  <strong dir="ltr">
                    {formatHours(calc.data.billableHoursPerYear)} {ui.hoursUnit}
                  </strong>
                </div>
                <div className="row">
                  <span>{ui.billableDaysLabel}</span>
                  <strong dir="ltr">
                    {formatDays(calc.data.billableDaysPerYear)} {ui.daysUnit}
                  </strong>
                </div>
                <div className="row">
                  <span>{ui.nonBillableHoursLabel}</span>
                  <strong dir="ltr">
                    {formatHours(calc.data.nonBillableHoursPerYear)} {ui.hoursUnit}
                  </strong>
                </div>
                {calc.data.equivalentSalaryMultiple > 0 && (
                  <div className="row">
                    <span>{ui.salaryMultipleLabel}</span>
                    <strong dir="ltr">{formatMultiple(calc.data.equivalentSalaryMultiple)}×</strong>
                  </div>
                )}
              </div>

              <div className="stack">
                <h3>{ui.breakdownTitle}</h3>
                <div
                  role="img"
                  aria-label={ui.breakdownTitle}
                  style={{
                    display: 'flex',
                    width: '100%',
                    height: '14px',
                    borderRadius: '7px',
                    overflow: 'hidden',
                    background: 'rgba(128, 128, 128, 0.2)',
                  }}
                >
                  <div style={{ width: `${takeHomeBarPct}%`, background: '#16a34a' }} />
                  <div style={{ width: `${taxBarPct}%`, background: '#dc2626' }} />
                  <div style={{ width: `${expensesBarPct}%`, background: '#d97706' }} />
                  <div style={{ width: `${bufferBarPct}%`, background: '#2563eb' }} />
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
                          background: '#16a34a',
                          display: 'inline-block',
                        }}
                      />
                      {ui.breakdownTakeHome}
                    </span>
                    <span dir="ltr">
                      <strong>{formatMoney(calc.data.annualNetTakeHome)}</strong> (
                      {formatPct(sharePct(calc.data.annualNetTakeHome))})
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
                          background: '#dc2626',
                          display: 'inline-block',
                        }}
                      />
                      {ui.breakdownTax}
                    </span>
                    <span dir="ltr">
                      <strong>{formatMoney(calc.data.annualTaxReserve)}</strong> (
                      {formatPct(sharePct(calc.data.annualTaxReserve))})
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
                      {ui.breakdownExpenses}
                    </span>
                    <span dir="ltr">
                      <strong>{formatMoney(calc.data.annualExpenses)}</strong> (
                      {formatPct(sharePct(calc.data.annualExpenses))})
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
                          background: '#2563eb',
                          display: 'inline-block',
                        }}
                      />
                      {ui.breakdownBuffer}
                    </span>
                    <span dir="ltr">
                      <strong>{formatMoney(calc.data.annualProfitBuffer)}</strong> (
                      {formatPct(sharePct(calc.data.annualProfitBuffer))})
                    </span>
                  </div>
                </div>
              </div>

              <div className="actions">
                <Download
                  common={common}
                  text={'\ufeff' + csv}
                  name="freelance-rate-breakdown.csv"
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
            <p id={errorId} role="alert">
              {ui['err_' + calc.error] ?? ui.err_invalidNumber}
            </p>
          )}
        </div>
      </div>

      {calc.ok && (
        <section className="panel stack">
          <h3>{ui.sensitivityTitle}</h3>
          <p className="meta">
            {calc.data.mode === 'target-to-rate'
              ? ui.sensitivitySubtitleTarget
              : ui.sensitivitySubtitleRate}
          </p>
          <div className="table-scroll">
            <table>
              <thead>
                {calc.data.mode === 'target-to-rate' ? (
                  <tr>
                    <th>{ui.utilizationCol}</th>
                    <th>{ui.billableHoursCol}</th>
                    <th>{ui.billableDaysCol}</th>
                    <th>{ui.weeklyBillableCol}</th>
                    <th>{ui.hourlyCol}</th>
                    <th>{ui.dayCol}</th>
                  </tr>
                ) : (
                  <tr>
                    <th>{ui.utilizationCol}</th>
                    <th>{ui.billableHoursCol}</th>
                    <th>{ui.billableDaysCol}</th>
                    <th>{ui.grossRevenueCol}</th>
                    <th>{ui.netTakeHomeCol}</th>
                    <th>{ui.monthlyNetCol}</th>
                  </tr>
                )}
              </thead>
              <tbody>
                {calc.data.sensitivityMatrix.map((row) => (
                  <tr
                    key={row.billablePct}
                    aria-current={row.isSelected ? 'true' : undefined}
                    style={
                      row.isSelected
                        ? { fontWeight: 600, background: 'rgba(37, 99, 235, 0.08)' }
                        : undefined
                    }
                  >
                    <td dir="ltr">
                      {formatIntPct(row.billablePct)}
                      {row.isSelected ? ` · ${ui.selectedBadge}` : ''}
                    </td>
                    <td dir="ltr">{formatHours(row.billableHoursPerYear)}</td>
                    <td dir="ltr">{formatDays(row.billableDaysPerYear)}</td>
                    {calc.data.mode === 'target-to-rate' ? (
                      <>
                        <td dir="ltr">{formatHours(row.weeklyBillableHours)}</td>
                        <td dir="ltr">{formatMoney(row.hourlyRate)}</td>
                        <td dir="ltr">{formatMoney(row.dayRate)}</td>
                      </>
                    ) : (
                      <>
                        <td dir="ltr">{formatMoney(row.annualGrossRevenue)}</td>
                        <td dir="ltr">{formatMoney(row.annualNetTakeHome)}</td>
                        <td dir="ltr">{formatMoney(row.monthlyNetTakeHome)}</td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
