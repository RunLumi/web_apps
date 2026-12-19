import { useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  buildFlipCsv,
  calculateFlip,
  DEFAULT_FLIP_INPUT,
  type FlipInput,
} from './flip';

type FormState = Record<keyof FlipInput, string>;

function toFormState(input: FlipInput): FormState {
  return {
    arv: String(input.arv),
    purchasePrice: String(input.purchasePrice),
    rehabCost: String(input.rehabCost),
    holdingMonths: String(input.holdingMonths),
    monthlyHoldingCost: String(input.monthlyHoldingCost),
    buyClosingPct: String(input.buyClosingPct),
    sellClosingPct: String(input.sellClosingPct),
    loanPct: String(input.loanPct),
    interestRatePct: String(input.interestRatePct),
    loanPointsPct: String(input.loanPointsPct),
  };
}

function parseField(raw: string): number {
  return raw.trim() === '' ? Number.NaN : Number(raw);
}

function toFlipInput(form: FormState): FlipInput {
  return {
    arv: parseField(form.arv),
    purchasePrice: parseField(form.purchasePrice),
    rehabCost: parseField(form.rehabCost),
    holdingMonths: parseField(form.holdingMonths),
    monthlyHoldingCost: parseField(form.monthlyHoldingCost),
    buyClosingPct: parseField(form.buyClosingPct),
    sellClosingPct: parseField(form.sellClosingPct),
    loanPct: parseField(form.loanPct),
    interestRatePct: parseField(form.interestRatePct),
    loanPointsPct: parseField(form.loanPointsPct),
  };
}

export default function App({ lang, ui, common }: AppProps) {
  const [form, setForm] = useState<FormState>(() => toFormState(DEFAULT_FLIP_INPUT));

  const update = (field: keyof FlipInput) => (value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const reset = () => {
    setForm(toFormState(DEFAULT_FLIP_INPUT));
  };

  const parsedInput = toFlipInput(form);
  const result = calculateFlip(parsedInput);
  const csv = result ? buildFlipCsv(result, ui) : '';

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

  const breakdownRows = result
    ? [
        { label: ui.purchasePrice, value: parsedInput.purchasePrice },
        { label: ui.rehabCost, value: parsedInput.rehabCost },
        { label: ui.buyClosingCost, value: result.buyClosingCost },
        { label: ui.totalHoldingCost, value: result.totalHoldingCost },
        { label: ui.totalInterestCost, value: result.totalInterestCost },
        { label: ui.loanPointsCost, value: result.loanPointsCost },
        { label: ui.totalFinancingCost, value: result.totalFinancingCost },
        { label: ui.sellClosingCost, value: result.sellClosingCost },
        { label: ui.totalProjectCost, value: result.totalProjectCost },
        { label: ui.loanAmount, value: result.loanAmount },
        { label: ui.downPayment, value: result.downPayment },
      ]
    : [];

  return (
    <div className="split">
      <div className="stack">
        <h2>{ui.dealRehabSection}</h2>
        <div className="pair">
          <label>
            {ui.arv}
            <input
              type="number"
              min={1}
              max={1000000000}
              step="any"
              value={form.arv}
              onChange={(e) => update('arv')(e.target.value)}
            />
          </label>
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
        </div>
        <label>
          {ui.rehabCost}
          <input
            type="number"
            min={0}
            step="any"
            value={form.rehabCost}
            onChange={(e) => update('rehabCost')(e.target.value)}
          />
        </label>

        <h2>{ui.holdingClosingSection}</h2>
        <div className="pair">
          <label>
            {ui.holdingMonths}
            <input
              type="number"
              min={1}
              max={60}
              step={1}
              value={form.holdingMonths}
              onChange={(e) => update('holdingMonths')(e.target.value)}
            />
          </label>
          <label>
            {ui.monthlyHoldingCost}
            <input
              type="number"
              min={0}
              step="any"
              value={form.monthlyHoldingCost}
              onChange={(e) => update('monthlyHoldingCost')(e.target.value)}
            />
          </label>
        </div>
        <div className="pair">
          <label>
            {ui.buyClosingPct}
            <input
              type="number"
              min={0}
              max={25}
              step="any"
              value={form.buyClosingPct}
              onChange={(e) => update('buyClosingPct')(e.target.value)}
            />
          </label>
          <label>
            {ui.sellClosingPct}
            <input
              type="number"
              min={0}
              max={25}
              step="any"
              value={form.sellClosingPct}
              onChange={(e) => update('sellClosingPct')(e.target.value)}
            />
          </label>
        </div>

        <h2>{ui.financingSection}</h2>
        <div className="pair">
          <label>
            {ui.loanPct}
            <input
              type="number"
              min={0}
              max={100}
              step="any"
              value={form.loanPct}
              onChange={(e) => update('loanPct')(e.target.value)}
            />
          </label>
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
        </div>
        <label>
          {ui.loanPointsPct}
          <input
            type="number"
            min={0}
            max={15}
            step="any"
            value={form.loanPointsPct}
            onChange={(e) => update('loanPointsPct')(e.target.value)}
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
              <span>{ui.netProfit}</span>
              <span className="stat" dir="ltr">
                {formatMoney(result.netProfit)}
              </span>
              <div className="row">
                <span>{ui.rule70Status}</span>
                <strong
                  style={{
                    border: '1px solid currentColor',
                    borderRadius: '999px',
                    padding: '0.15rem 0.65rem',
                    fontSize: '0.85em',
                  }}
                >
                  {result.passes70Rule ? ui.passBadge : ui.overMaoBadge}
                </strong>
              </div>
            </div>

            <div className="stack">
              <div className="row">
                <span>{ui.mao70}</span>
                <strong dir="ltr">{formatMoney(result.mao70)}</strong>
              </div>
              <div className="row">
                <span>{ui.vsMaoDelta}</span>
                <strong dir="ltr">
                  {(result.vsMaoDelta > 0 ? '+' : '') + formatMoney(result.vsMaoDelta)}
                </strong>
              </div>
              <div className="row">
                <span>{ui.cashRequired}</span>
                <strong dir="ltr">{formatMoney(result.cashRequired)}</strong>
              </div>
              <div className="row">
                <span>{ui.roiPct}</span>
                <strong dir="ltr">{formatPct(result.roiPct)}</strong>
              </div>
              <div className="row">
                <span>{ui.cashOnCashRoiPct}</span>
                <strong dir="ltr">{formatPct(result.cashOnCashRoiPct)}</strong>
              </div>
              <div className="row">
                <span>{ui.annualizedRoiPct}</span>
                <strong dir="ltr">{formatPct(result.annualizedRoiPct)}</strong>
              </div>
              <div className="row">
                <span>{ui.breakEvenArv}</span>
                <strong dir="ltr">{formatMoney(result.breakEvenArv)}</strong>
              </div>
            </div>

            <h3>{ui.costBreakdown}</h3>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.costItem}</th>
                    <th>{ui.amount}</th>
                  </tr>
                </thead>
                <tbody>
                  {breakdownRows.map((row) => (
                    <tr key={row.label}>
                      <td>{row.label}</td>
                      <td dir="ltr">{formatMoney(row.value)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="actions">
              <Download
                common={common}
                text={'\ufeff' + csv}
                name="house-flip-estimate.csv"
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
