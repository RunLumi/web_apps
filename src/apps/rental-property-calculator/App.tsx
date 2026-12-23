import { useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, localeDefaults } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  buildRentalCsv,
  calculateRental,
  DEFAULT_RENTAL_INPUT,
  type RentalInput,
} from './calc';

type FormState = Record<keyof RentalInput, string>;

function toFormState(input: RentalInput): FormState {
  return {
    purchasePrice: String(input.purchasePrice),
    downPaymentPct: String(input.downPaymentPct),
    interestRatePct: String(input.interestRatePct),
    loanTermYears: String(input.loanTermYears),
    closingCosts: String(input.closingCosts),
    rehabCosts: String(input.rehabCosts),
    monthlyRent: String(input.monthlyRent),
    vacancyPct: String(input.vacancyPct),
    annualTax: String(input.annualTax),
    annualInsurance: String(input.annualInsurance),
    monthlyHoa: String(input.monthlyHoa),
    maintenancePct: String(input.maintenancePct),
    managementPct: String(input.managementPct),
  };
}

function parseField(raw: string): number {
  return raw.trim() === '' ? Number.NaN : Number(raw);
}

function toRentalInput(form: FormState): RentalInput {
  return {
    purchasePrice: parseField(form.purchasePrice),
    downPaymentPct: parseField(form.downPaymentPct),
    interestRatePct: parseField(form.interestRatePct),
    loanTermYears: parseField(form.loanTermYears),
    closingCosts: parseField(form.closingCosts),
    rehabCosts: parseField(form.rehabCosts),
    monthlyRent: parseField(form.monthlyRent),
    vacancyPct: parseField(form.vacancyPct),
    annualTax: parseField(form.annualTax),
    annualInsurance: parseField(form.annualInsurance),
    monthlyHoa: parseField(form.monthlyHoa),
    maintenancePct: parseField(form.maintenancePct),
    managementPct: parseField(form.managementPct),
  };
}

export default function App({ lang, ui, common }: AppProps) {
  const [form, setForm] = useState<FormState>(() => toFormState(DEFAULT_RENTAL_INPUT));

  const update = (field: keyof RentalInput) => (value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const reset = () => {
    setForm(toFormState(DEFAULT_RENTAL_INPUT));
  };

  const result = calculateRental(toRentalInput(form));
  // Use the locale's CSV delimiter and decimal separator so spreadsheets read the amounts correctly.
  const csv = result
    ? buildRentalCsv(result, ui, {
        delimiter: localeDefaults(lang).csvDelimiter,
        formatNumber: (value) =>
          formatNumber(lang, value, {
            useGrouping: false,
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          }),
      })
    : '';

  const formatMoney = (value: number) =>
    formatNumber(lang, value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const formatPct = (pct: number | null) =>
    pct === null
      ? ui.notApplicable
      : formatNumber(lang, pct / 100, {
          style: 'percent',
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        });

  const formatRatio = (value: number | null) =>
    value === null
      ? ui.notApplicable
      : formatNumber(lang, value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const breakdownRows = result
    ? [
        {
          label: ui.grossRent,
          monthly: result.grossMonthlyRent,
          annual: result.grossMonthlyRent * 12,
        },
        {
          label: ui.vacancyLoss,
          monthly: result.monthlyVacancy,
          annual: result.monthlyVacancy * 12,
        },
        {
          label: ui.effectiveIncome,
          monthly: result.effectiveMonthlyIncome,
          annual: result.effectiveMonthlyIncome * 12,
        },
        {
          label: ui.propertyTax,
          monthly: result.monthlyTax,
          annual: result.monthlyTax * 12,
        },
        {
          label: ui.insurance,
          monthly: result.monthlyInsurance,
          annual: result.monthlyInsurance * 12,
        },
        {
          label: ui.hoa,
          monthly: result.monthlyHoa,
          annual: result.monthlyHoa * 12,
        },
        {
          label: ui.maintenance,
          monthly: result.monthlyMaintenance,
          annual: result.monthlyMaintenance * 12,
        },
        {
          label: ui.management,
          monthly: result.monthlyManagement,
          annual: result.monthlyManagement * 12,
        },
        {
          label: ui.operatingExpenses,
          monthly: result.monthlyOperatingExpenses,
          annual: result.monthlyOperatingExpenses * 12,
        },
        {
          label: ui.noi,
          monthly: result.monthlyNoi,
          annual: result.annualNoi,
        },
        {
          label: ui.mortgagePayment,
          monthly: result.monthlyMortgage,
          annual: result.monthlyMortgage * 12,
        },
        {
          label: ui.cashFlow,
          monthly: result.monthlyCashFlow,
          annual: result.annualCashFlow,
        },
      ]
    : [];

  return (
    <div className="split">
      <div className="stack">
        <h2>{ui.purchaseFinancing}</h2>
        <div className="pair">
          <label>
            {ui.purchasePrice}
            <input
              type="number"
              min={1}
              max={1000000000}
              step="any"
              value={form.purchasePrice}
              onChange={(e) => update('purchasePrice')(e.target.value)}
            />
          </label>
          <label>
            {ui.downPaymentPct}
            <input
              type="number"
              min={0}
              max={100}
              step="any"
              value={form.downPaymentPct}
              onChange={(e) => update('downPaymentPct')(e.target.value)}
            />
          </label>
        </div>
        <div className="pair">
          <label>
            {ui.interestRatePct}
            <input
              type="number"
              min={0}
              max={50}
              step="any"
              value={form.interestRatePct}
              onChange={(e) => update('interestRatePct')(e.target.value)}
            />
          </label>
          <label>
            {ui.loanTermYears}
            <input
              type="number"
              min={1}
              max={50}
              step={1}
              value={form.loanTermYears}
              onChange={(e) => update('loanTermYears')(e.target.value)}
            />
          </label>
        </div>
        <div className="pair">
          <label>
            {ui.closingCosts}
            <input
              type="number"
              min={0}
              step="any"
              value={form.closingCosts}
              onChange={(e) => update('closingCosts')(e.target.value)}
            />
          </label>
          <label>
            {ui.rehabCosts}
            <input
              type="number"
              min={0}
              step="any"
              value={form.rehabCosts}
              onChange={(e) => update('rehabCosts')(e.target.value)}
            />
          </label>
        </div>

        <h2>{ui.rentExpenses}</h2>
        <div className="pair">
          <label>
            {ui.monthlyRent}
            <input
              type="number"
              min={0}
              step="any"
              value={form.monthlyRent}
              onChange={(e) => update('monthlyRent')(e.target.value)}
            />
          </label>
          <label>
            {ui.vacancyPct}
            <input
              type="number"
              min={0}
              max={100}
              step="any"
              value={form.vacancyPct}
              onChange={(e) => update('vacancyPct')(e.target.value)}
            />
          </label>
        </div>
        <div className="pair">
          <label>
            {ui.annualTax}
            <input
              type="number"
              min={0}
              step="any"
              value={form.annualTax}
              onChange={(e) => update('annualTax')(e.target.value)}
            />
          </label>
          <label>
            {ui.annualInsurance}
            <input
              type="number"
              min={0}
              step="any"
              value={form.annualInsurance}
              onChange={(e) => update('annualInsurance')(e.target.value)}
            />
          </label>
        </div>
        <div className="pair">
          <label>
            {ui.monthlyHoa}
            <input
              type="number"
              min={0}
              step="any"
              value={form.monthlyHoa}
              onChange={(e) => update('monthlyHoa')(e.target.value)}
            />
          </label>
          <label>
            {ui.maintenancePct}
            <input
              type="number"
              min={0}
              max={100}
              step="any"
              value={form.maintenancePct}
              onChange={(e) => update('maintenancePct')(e.target.value)}
            />
          </label>
        </div>
        <label>
          {ui.managementPct}
          <input
            type="number"
            min={0}
            max={100}
            step="any"
            value={form.managementPct}
            onChange={(e) => update('managementPct')(e.target.value)}
          />
        </label>

        <div className="actions">
          <button type="button" className="btn" onClick={reset}>
            {ui.resetDefaults}
          </button>
        </div>
      </div>

      <div className="panel stack">
        <h2>{ui.analysisSummary}</h2>
        {result ? (
          <div className="stack" aria-live="polite">
            <div className="stack">
              <span>{ui.monthlyCashFlow}</span>
              <span className="stat" dir="ltr">
                {formatMoney(result.monthlyCashFlow)}
              </span>
              <span className="meta">
                {ui.annualCashFlowLabel}:{' '}
                <strong dir="ltr">{formatMoney(result.annualCashFlow)}</strong>
              </span>
            </div>

            <div className="stack">
              <div className="row">
                <span>{ui.downPaymentAmount}</span>
                <strong dir="ltr">{formatMoney(result.downPayment)}</strong>
              </div>
              <div className="row">
                <span>{ui.loanAmount}</span>
                <strong dir="ltr">{formatMoney(result.loanAmount)}</strong>
              </div>
              <div className="row">
                <span>{ui.totalCashInvested}</span>
                <strong dir="ltr">{formatMoney(result.totalCashInvested)}</strong>
              </div>
              <div className="row">
                <span>{ui.capRate}</span>
                <strong dir="ltr">{formatPct(result.capRatePct)}</strong>
              </div>
              <div className="row">
                <span>{ui.cashOnCash}</span>
                <strong dir="ltr">{formatPct(result.cashOnCashPct)}</strong>
              </div>
              <div className="row">
                <span>{ui.dscr}</span>
                <strong dir="ltr">{formatRatio(result.dscr)}</strong>
              </div>
              <div className="row">
                <span>{ui.grm}</span>
                <strong dir="ltr">{formatRatio(result.grm)}</strong>
              </div>
              <div className="row">
                <span>{ui.rentToPrice}</span>
                <strong dir="ltr">{formatPct(result.rentToPricePct)}</strong>
              </div>
            </div>

            <h3>{ui.monthlyAnnualBreakdown}</h3>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.metric}</th>
                    <th>{ui.monthly}</th>
                    <th>{ui.annual}</th>
                  </tr>
                </thead>
                <tbody>
                  {breakdownRows.map((row) => (
                    <tr key={row.label}>
                      <td>{row.label}</td>
                      <td dir="ltr">{formatMoney(row.monthly)}</td>
                      <td dir="ltr">{formatMoney(row.annual)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="actions">
              <Download
                common={common}
                text={'\ufeff' + csv}
                name="rental-analysis.csv"
                type="text/csv"
              />
              <Copy common={common} text={csv} />
            </div>
          </div>
        ) : (
          <p role="alert">{ui.errorInvalid}</p>
        )}
      </div>
    </div>
  );
}
