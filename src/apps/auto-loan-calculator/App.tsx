import { useId, useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import { csvLayoutFor, formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  buildScheduleCsv,
  calculateAutoLoan,
  DEFAULT_INPUT,
  fieldsForError,
  LIMITS,
  TERM_PRESETS,
  type AutoLoanInput,
} from './loan';

type NumericField =
  | 'vehiclePrice'
  | 'downPayment'
  | 'tradeInValue'
  | 'salesTaxPct'
  | 'fees'
  | 'aprPct'
  | 'loanTermMonths'
  | 'extraMonthlyPayment';

type FormState = Record<NumericField, string> & {
  tradeInReducesTax: boolean;
};

type ScheduleView = 'yearly' | 'monthly';

function toFormState(input: AutoLoanInput): FormState {
  return {
    vehiclePrice: String(input.vehiclePrice),
    downPayment: String(input.downPayment),
    tradeInValue: String(input.tradeInValue),
    tradeInReducesTax: input.tradeInReducesTax,
    salesTaxPct: String(input.salesTaxPct),
    fees: String(input.fees),
    aprPct: String(input.aprPct),
    loanTermMonths: String(input.loanTermMonths),
    extraMonthlyPayment: String(input.extraMonthlyPayment),
  };
}

function parseField(raw: string): number {
  return raw.trim() === '' ? Number.NaN : Number(raw);
}

function toInput(form: FormState): AutoLoanInput {
  return {
    vehiclePrice: parseField(form.vehiclePrice),
    downPayment: parseField(form.downPayment),
    tradeInValue: parseField(form.tradeInValue),
    tradeInReducesTax: form.tradeInReducesTax,
    salesTaxPct: parseField(form.salesTaxPct),
    fees: parseField(form.fees),
    aprPct: parseField(form.aprPct),
    loanTermMonths: parseField(form.loanTermMonths),
    extraMonthlyPayment: parseField(form.extraMonthlyPayment),
  };
}

export default function App({ lang, ui, common }: AppProps) {
  const [form, setForm] = useState<FormState>(() => toFormState(DEFAULT_INPUT));
  const [scheduleView, setScheduleView] = useState<ScheduleView>('yearly');

  const updateNumber = (field: NumericField) => (value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const reset = () => {
    setForm(toFormState(DEFAULT_INPUT));
    setScheduleView('yearly');
  };

  const input = toInput(form);
  const calc = calculateAutoLoan(input);

  const errorId = useId();
  const invalidFields = calc.ok ? [] : fieldsForError(calc.error, input);
  const errorProps = (field: NumericField) =>
    invalidFields.includes(field) ? { 'aria-invalid': true, 'aria-describedby': errorId } : undefined;

  const formatMoney = (value: number) =>
    formatNumber(lang, value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const formatPct = (pct: number) =>
    formatNumber(lang, pct / 100, {
      style: 'percent',
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });

  const formatInt = (value: number) => formatNumber(lang, value, { maximumFractionDigits: 0 });

  const termPresetLabel = (term: (typeof TERM_PRESETS)[number]) =>
    ui[`termPreset${term}`] ?? String(term);
  const monthUnit = (count: number) =>
    count === 1 ? (ui.monthUnitOne ?? ui.monthsUnit) : ui.monthsUnit;

  const csv = calc.ok
    ? buildScheduleCsv(
        calc.data.monthlySchedule,
        {
          month: ui.monthCol,
          year: ui.yearCol,
          startingBalance: ui.startingBalanceCol,
          basePayment: ui.basePaymentCol,
          extraPayment: ui.extraPaymentCol,
          totalPayment: ui.totalPaymentCol,
          principal: ui.principalCol,
          interest: ui.interestCol,
          endingBalance: ui.endingBalanceCol,
        },
        csvLayoutFor(lang),
      )
    : '';

  const breakdownTotal = calc.ok ? calc.data.totalLoanPayments : 0;
  const principalPct =
    calc.ok && breakdownTotal > 0 ? (calc.data.baseVehicleFinanced / breakdownTotal) * 100 : 0;
  const taxFeesPct =
    calc.ok && breakdownTotal > 0 ? (calc.data.taxAndFeesFinanced / breakdownTotal) * 100 : 0;
  const interestPct =
    calc.ok && breakdownTotal > 0 ? (calc.data.totalInterest / breakdownTotal) * 100 : 0;

  return (
    <div className="stack">
      <div className="split">
        <div className="stack">
          <h2>{ui.loanInputsTitle}</h2>

          <div className="pair">
            <label>
              {ui.vehiclePrice}
              <input
                type="number"
                min={LIMITS.minVehiclePrice}
                max={LIMITS.maxVehiclePrice}
                step="any"
                value={form.vehiclePrice}
                {...errorProps('vehiclePrice')}
                onChange={(e) => updateNumber('vehiclePrice')(e.target.value)}
              />
            </label>
            <label>
              {ui.downPayment}
              <input
                type="number"
                min={LIMITS.minDownPayment}
                step="any"
                value={form.downPayment}
                {...errorProps('downPayment')}
                onChange={(e) => updateNumber('downPayment')(e.target.value)}
              />
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.tradeInValue}
              <input
                type="number"
                min={LIMITS.minTradeInValue}
                step="any"
                value={form.tradeInValue}
                {...errorProps('tradeInValue')}
                onChange={(e) => updateNumber('tradeInValue')(e.target.value)}
              />
            </label>
            <label>
              {ui.salesTaxPct}
              <input
                type="number"
                min={LIMITS.minSalesTaxPct}
                max={LIMITS.maxSalesTaxPct}
                step="any"
                value={form.salesTaxPct}
                {...errorProps('salesTaxPct')}
                onChange={(e) => updateNumber('salesTaxPct')(e.target.value)}
              />
            </label>
          </div>

          <label className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem' }}>
            <input
              type="checkbox"
              checked={form.tradeInReducesTax}
              onChange={(e) => setForm((prev) => ({ ...prev, tradeInReducesTax: e.target.checked }))}
            />
            <span>{ui.tradeInReducesTax}</span>
          </label>

          <div className="pair">
            <label>
              {ui.fees}
              <input
                type="number"
                min={LIMITS.minFees}
                max={LIMITS.maxFees}
                step="any"
                value={form.fees}
                {...errorProps('fees')}
                onChange={(e) => updateNumber('fees')(e.target.value)}
              />
            </label>
            <label>
              {ui.aprPct}
              <input
                type="number"
                min={LIMITS.minAprPct}
                max={LIMITS.maxAprPct}
                step="any"
                value={form.aprPct}
                {...errorProps('aprPct')}
                onChange={(e) => updateNumber('aprPct')(e.target.value)}
              />
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.loanTermMonths}
              <input
                type="number"
                min={LIMITS.minLoanTermMonths}
                max={LIMITS.maxLoanTermMonths}
                step={1}
                value={form.loanTermMonths}
                {...errorProps('loanTermMonths')}
                onChange={(e) => updateNumber('loanTermMonths')(e.target.value)}
              />
            </label>
            <label>
              {ui.extraMonthlyPayment}
              <input
                type="number"
                min={LIMITS.minExtraPayment}
                max={LIMITS.maxExtraPayment}
                step="any"
                value={form.extraMonthlyPayment}
                {...errorProps('extraMonthlyPayment')}
                onChange={(e) => updateNumber('extraMonthlyPayment')(e.target.value)}
              />
            </label>
          </div>

          <div className="actions">
            {TERM_PRESETS.map((term) => {
              const active = parseField(form.loanTermMonths) === term;
              return (
                <button
                  key={term}
                  type="button"
                  className={active ? 'btn primary' : 'btn'}
                  aria-pressed={active}
                  onClick={() => updateNumber('loanTermMonths')(String(term))}
                >
                  {termPresetLabel(term)}
                </button>
              );
            })}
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
                <span>{ui.monthlyPaymentLabel}</span>
                <span className="stat" dir="ltr">
                  {formatMoney(calc.data.baseMonthlyPayment)}
                </span>
                <span className="meta">
                  {ui.perMonthUnit} · <strong dir="ltr">{formatInt(calc.data.loanTermMonths)}</strong>{' '}
                  {ui.monthsUnit}
                </span>
                {calc.data.extraMonthlyPayment > 0 && (
                  <span className="meta">
                    {ui.withExtraLabel}:{' '}
                    <strong dir="ltr">{formatMoney(calc.data.effectiveMonthlyPayment)}</strong>{' '}
                    {ui.perMonthUnit}
                  </span>
                )}
              </div>

              <div className="stack">
                <div className="row">
                  <span>{ui.taxableBase}</span>
                  <strong dir="ltr">{formatMoney(calc.data.taxableBase)}</strong>
                </div>
                <div className="row">
                  <span>{ui.salesTax}</span>
                  <strong dir="ltr">{formatMoney(calc.data.salesTax)}</strong>
                </div>
                <div className="row">
                  <span>{ui.feesLabel}</span>
                  <strong dir="ltr">{formatMoney(calc.data.fees)}</strong>
                </div>
                <div className="row">
                  <span>{ui.outTheDoorPrice}</span>
                  <strong dir="ltr">{formatMoney(calc.data.outTheDoorPrice)}</strong>
                </div>
                <div className="row">
                  <span>{ui.principalFinanced}</span>
                  <strong dir="ltr">{formatMoney(calc.data.principalFinanced)}</strong>
                </div>
                <div className="row">
                  <span>{ui.totalInterest}</span>
                  <strong dir="ltr">{formatMoney(calc.data.totalInterest)}</strong>
                </div>
                <div className="row">
                  <span>{ui.totalLoanPayments}</span>
                  <strong dir="ltr">{formatMoney(calc.data.totalLoanPayments)}</strong>
                </div>
                <div className="row">
                  <span>{ui.totalCost}</span>
                  <strong dir="ltr">{formatMoney(calc.data.totalCost)}</strong>
                </div>
              </div>

              {calc.data.extraMonthlyPayment > 0 && (
                <div className="stack">
                  <h3>{ui.payoffSummaryTitle}</h3>
                  <div className="row">
                    <span>{ui.payoffInLabel}</span>
                    <strong dir="ltr">
                      {formatInt(calc.data.actualPayoffMonths)} {monthUnit(calc.data.actualPayoffMonths)}
                    </strong>
                  </div>
                  <div className="row">
                    <span>{ui.monthsSavedLabel}</span>
                    <strong dir="ltr">
                      {formatInt(calc.data.monthsSaved)} {monthUnit(calc.data.monthsSaved)}
                    </strong>
                  </div>
                  <div className="row">
                    <span>{ui.interestSavedLabel}</span>
                    <strong dir="ltr">{formatMoney(calc.data.interestSaved)}</strong>
                  </div>
                </div>
              )}

              <div className="stack">
                <h3>{ui.breakdownTitle}</h3>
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
                  <div
                    style={{
                      width: `${principalPct}%`,
                      background: '#2563eb',
                    }}
                  />
                  <div
                    style={{
                      width: `${taxFeesPct}%`,
                      background: '#d97706',
                    }}
                  />
                  <div
                    style={{
                      width: `${interestPct}%`,
                      background: '#dc2626',
                    }}
                  />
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
                      {ui.breakdownPrincipal}
                    </span>
                    <span dir="ltr">
                      <strong>{formatMoney(calc.data.baseVehicleFinanced)}</strong> (
                      {formatPct(principalPct)})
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
                      {ui.breakdownTaxFees}
                    </span>
                    <span dir="ltr">
                      <strong>{formatMoney(calc.data.taxAndFeesFinanced)}</strong> (
                      {formatPct(taxFeesPct)})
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
                      {ui.breakdownInterest}
                    </span>
                    <span dir="ltr">
                      <strong>{formatMoney(calc.data.totalInterest)}</strong> ({formatPct(interestPct)})
                    </span>
                  </div>
                </div>
              </div>

              <div className="actions">
                <Download
                  common={common}
                  text={'\ufeff' + csv}
                  name="auto-loan-schedule.csv"
                  type="text/csv"
                />
                <Copy common={common} text={csv}>
                  {ui.copySummary}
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
        <>
          <section className="panel stack">
            <h3>{ui.termComparisonTitle}</h3>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.termCol}</th>
                    <th>{ui.monthlyCol}</th>
                    <th>{ui.interestCol}</th>
                    <th>{ui.totalCostCol}</th>
                    {calc.data.extraMonthlyPayment > 0 && <th>{ui.payoffCol}</th>}
                  </tr>
                </thead>
                <tbody>
                  {calc.data.termComparison.map((row) => (
                    <tr
                      key={row.termMonths}
                      aria-current={row.isSelected ? 'true' : undefined}
                      style={
                        row.isSelected
                          ? { fontWeight: 600, background: 'rgba(37, 99, 235, 0.08)' }
                          : undefined
                      }
                    >
                      <td>
                        <span dir="ltr">{formatInt(row.termMonths)}</span> {monthUnit(row.termMonths)}
                        {row.isSelected ? ` · ${ui.selectedBadge}` : ''}
                      </td>
                      <td dir="ltr">{formatMoney(row.monthlyPayment)}</td>
                      <td dir="ltr">{formatMoney(row.totalInterest)}</td>
                      <td dir="ltr">{formatMoney(row.totalCost)}</td>
                      {calc.data.extraMonthlyPayment > 0 && (
                        <td dir="ltr">
                          {formatInt(row.actualMonths)} {monthUnit(row.actualMonths)}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="panel stack">
            <div className="row">
              <h3>{ui.scheduleTitle}</h3>
              <div className="actions">
                <button
                  type="button"
                  className={scheduleView === 'yearly' ? 'btn primary' : 'btn'}
                  aria-pressed={scheduleView === 'yearly'}
                  onClick={() => setScheduleView('yearly')}
                >
                  {ui.viewYearly}
                </button>
                <button
                  type="button"
                  className={scheduleView === 'monthly' ? 'btn primary' : 'btn'}
                  aria-pressed={scheduleView === 'monthly'}
                  onClick={() => setScheduleView('monthly')}
                >
                  {ui.viewMonthly}
                </button>
              </div>
            </div>

            <div className="table-scroll">
              {scheduleView === 'yearly' ? (
                <table>
                  <thead>
                    <tr>
                      <th>{ui.periodCol}</th>
                      <th>{ui.startingBalanceCol}</th>
                      <th>{ui.principalCol}</th>
                      <th>{ui.interestCol}</th>
                      <th>{ui.extraPaymentCol}</th>
                      <th>{ui.totalPaymentCol}</th>
                      <th>{ui.endingBalanceCol}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {calc.data.yearlySchedule.map((row) => (
                      <tr key={row.year}>
                        <td>
                          {ui.yearLabel} <span dir="ltr">{formatInt(row.year)}</span>
                        </td>
                        <td dir="ltr">{formatMoney(row.startingBalance)}</td>
                        <td dir="ltr">{formatMoney(row.principal)}</td>
                        <td dir="ltr">{formatMoney(row.interest)}</td>
                        <td dir="ltr">{formatMoney(row.extraPayment)}</td>
                        <td dir="ltr">{formatMoney(row.totalPayment)}</td>
                        <td dir="ltr">{formatMoney(row.endingBalance)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <table>
                  <thead>
                    <tr>
                      <th>{ui.monthCol}</th>
                      <th>{ui.startingBalanceCol}</th>
                      <th>{ui.basePaymentCol}</th>
                      <th>{ui.extraPaymentCol}</th>
                      <th>{ui.principalCol}</th>
                      <th>{ui.interestCol}</th>
                      <th>{ui.totalPaymentCol}</th>
                      <th>{ui.endingBalanceCol}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {calc.data.monthlySchedule.map((row) => (
                      <tr key={row.month}>
                        <td dir="ltr">{formatInt(row.month)}</td>
                        <td dir="ltr">{formatMoney(row.startingBalance)}</td>
                        <td dir="ltr">{formatMoney(row.basePayment)}</td>
                        <td dir="ltr">{formatMoney(row.extraPayment)}</td>
                        <td dir="ltr">{formatMoney(row.principal)}</td>
                        <td dir="ltr">{formatMoney(row.interest)}</td>
                        <td dir="ltr">{formatMoney(row.totalPayment)}</td>
                        <td dir="ltr">{formatMoney(row.endingBalance)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
