import { useId, useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import { csvLayoutFor, formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  buildMarginCsv,
  calculateMarginMarkup,
  carryOverFields,
  DEFAULT_MARGIN_INPUT,
  errorField,
  MARGIN_REFERENCE_TABLE,
  MARKUP_REFERENCE_TABLE,
  MAX_AMOUNT,
  MAX_MARKUP_PCT,
  MAX_UNITS,
  MIN_MARGIN_PCT,
  MODE_ORDER,
  referenceRowInput,
  type InputField,
  type MarginErrorCode,
  type ReferenceRow,
  type SolveMode,
} from './margin';

type FormState = {
  cost: string;
  sellingPrice: string;
  targetMarginPct: string;
  targetMarkupPct: string;
  units: string;
};

const MODE_LABEL_KEYS: Record<SolveMode, string> = {
  'cost-price': 'modeCostPrice',
  'cost-margin': 'modeCostMargin',
  'cost-markup': 'modeCostMarkup',
};

const ERROR_LABEL_KEYS: Record<MarginErrorCode, string> = {
  invalidCost: 'errorInvalidCost',
  costMustBePositive: 'errorCostMustBePositive',
  invalidPrice: 'errorInvalidPrice',
  invalidMargin: 'errorInvalidMargin',
  marginTooHigh: 'errorMarginTooHigh',
  invalidMarkup: 'errorInvalidMarkup',
  markupTooLow: 'errorMarkupTooLow',
  invalidUnits: 'errorInvalidUnits',
  overflow: 'errorOverflow',
};

function toFormState(input = DEFAULT_MARGIN_INPUT): FormState {
  return {
    cost: String(input.cost),
    sellingPrice: String(input.sellingPrice),
    targetMarginPct: String(input.targetMarginPct),
    targetMarkupPct: String(input.targetMarkupPct),
    units: String(input.units),
  };
}

function parseField(raw: string): number {
  return raw.trim() === '' ? Number.NaN : Number(raw);
}

function clampPct(value: number): number {
  return Math.max(0, Math.min(100, value));
}

export default function App({ lang, ui, common }: AppProps) {
  const [mode, setMode] = useState<SolveMode>(DEFAULT_MARGIN_INPUT.mode);
  const [form, setForm] = useState<FormState>(() => toFormState(DEFAULT_MARGIN_INPUT));
  const [refTab, setRefTab] = useState<'markup' | 'margin'>('markup');

  const errorId = useId();

  const update = (field: keyof FormState) => (value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const calculation = calculateMarginMarkup({
    mode,
    cost: parseField(form.cost),
    sellingPrice: parseField(form.sellingPrice),
    targetMarginPct: parseField(form.targetMarginPct),
    targetMarkupPct: parseField(form.targetMarkupPct),
    units: parseField(form.units),
  });

  const invalidField = calculation.ok ? null : errorField(calculation.error);
  const errorProps = (field: InputField) =>
    invalidField === field ? { 'aria-invalid': true, 'aria-describedby': errorId } : {};

  const switchMode = (nextMode: SolveMode) => {
    if (nextMode === mode) return;
    if (calculation.ok) {
      const next = carryOverFields(calculation.value);
      setForm((prev) => ({
        ...prev,
        ...next,
        targetMarkupPct: next.targetMarkupPct ?? prev.targetMarkupPct,
      }));
    }
    setMode(nextMode);
  };

  const applyReferenceRow = (row: ReferenceRow) => {
    if (row.source === 'markup') {
      setMode('cost-markup');
      setForm((prev) => ({
        ...prev,
        cost: parseField(prev.cost) > 0 ? prev.cost : String(DEFAULT_MARGIN_INPUT.cost),
        targetMarkupPct: referenceRowInput(row),
      }));
    } else {
      setMode('cost-margin');
      setForm((prev) => ({
        ...prev,
        cost: parseField(prev.cost) > 0 ? prev.cost : String(DEFAULT_MARGIN_INPUT.cost),
        targetMarginPct: referenceRowInput(row),
      }));
    }
  };

  const reset = () => {
    setMode(DEFAULT_MARGIN_INPUT.mode);
    setForm(toFormState(DEFAULT_MARGIN_INPUT));
  };

  const formatMoney = (value: number) =>
    formatNumber(lang, value, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  const formatPct = (pct: number) =>
    formatNumber(lang, pct / 100, {
      style: 'percent',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  const formatMultiplier = (mult: number) =>
    `${formatNumber(lang, mult, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}×`;

  const csv = calculation.ok ? buildMarginCsv(calculation.value, ui, csvLayoutFor(lang)) : '';
  const refRows = refTab === 'markup' ? MARKUP_REFERENCE_TABLE : MARGIN_REFERENCE_TABLE;

  const costBarWidth = calculation.ok
    ? calculation.value.isLoss
      ? 100
      : clampPct(calculation.value.costSharePct)
    : 0;
  const profitBarWidth = calculation.ok
    ? calculation.value.isLoss
      ? 0
      : clampPct(calculation.value.profitSharePct)
    : 0;

  return (
    <div className="stack">
      <div className="split">
        <div className="stack">
          <h2>{ui.inputsHeading}</h2>

          <div className="stack">
            <span className="meta">{ui.modeLabel}</span>
            <div className="actions" role="group" aria-label={ui.modeLabel}>
              {MODE_ORDER.map((modeKey) => (
                <button
                  key={modeKey}
                  type="button"
                  className={mode === modeKey ? 'btn primary' : 'btn'}
                  aria-pressed={mode === modeKey}
                  onClick={() => switchMode(modeKey)}
                >
                  {ui[MODE_LABEL_KEYS[modeKey]]}
                </button>
              ))}
            </div>
          </div>

          <div className="pair">
            <label>
              {ui.costLabel}
              <input
                type="number"
                min={mode === 'cost-price' ? 0 : 0.01}
                max={MAX_AMOUNT}
                step="any"
                value={form.cost}
                {...errorProps('cost')}
                onChange={(e) => update('cost')(e.target.value)}
              />
            </label>

            {mode === 'cost-price' && (
              <label>
                {ui.priceLabel}
                <input
                  type="number"
                  min={0.01}
                  max={MAX_AMOUNT}
                  step="any"
                  value={form.sellingPrice}
                  {...errorProps('sellingPrice')}
                  onChange={(e) => update('sellingPrice')(e.target.value)}
                />
              </label>
            )}

            {mode === 'cost-margin' && (
              <label>
                {ui.targetMarginLabel}
                <input
                  type="number"
                  min={MIN_MARGIN_PCT}
                  max={99.999999999}
                  step="any"
                  value={form.targetMarginPct}
                  {...errorProps('targetMarginPct')}
                  onChange={(e) => update('targetMarginPct')(e.target.value)}
                />
              </label>
            )}

            {mode === 'cost-markup' && (
              <label>
                {ui.targetMarkupLabel}
                <input
                  type="number"
                  min={-99.99}
                  max={MAX_MARKUP_PCT}
                  step="any"
                  value={form.targetMarkupPct}
                  {...errorProps('targetMarkupPct')}
                  onChange={(e) => update('targetMarkupPct')(e.target.value)}
                />
              </label>
            )}
          </div>

          <div className="pair">
            <label>
              {ui.unitsLabel}
              <input
                type="number"
                min={0}
                max={MAX_UNITS}
                step={1}
                value={form.units}
                {...errorProps('units')}
                onChange={(e) => update('units')(e.target.value)}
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
          <div className="row">
            <h2>{ui.resultsHeading}</h2>
            {calculation.ok && (
              <span className="meta">
                {calculation.value.isLoss
                  ? ui.statusLoss
                  : calculation.value.isBreakEven
                    ? ui.statusBreakEven
                    : ui.statusProfit}
              </span>
            )}
          </div>

          {calculation.ok ? (
            <div className="stack" aria-live="polite">
              <div className="pair">
                <div className="stack">
                  <span className="meta">{ui.grossMarginLabel}</span>
                  <span className="stat" dir="ltr">
                    {formatPct(calculation.value.grossMarginPct)}
                  </span>
                </div>
                <div className="stack">
                  <span className="meta">{ui.markupLabel}</span>
                  <span className="stat" dir="ltr">
                    {calculation.value.markupPct === null
                      ? ui.notApplicable
                      : formatPct(calculation.value.markupPct)}
                  </span>
                </div>
              </div>

              <div className="row">
                <span className="meta">{ui.sellingPriceLabel}</span>
                <strong dir="ltr">{formatMoney(calculation.value.sellingPrice)}</strong>
              </div>
              <div className="row">
                <span className="meta">{ui.unitCostLabel}</span>
                <strong dir="ltr">{formatMoney(calculation.value.cost)}</strong>
              </div>
              <div className="row">
                <span className="meta">
                  {calculation.value.isLoss ? ui.grossLossUnit : ui.grossProfitUnit}
                </span>
                <strong dir="ltr">{formatMoney(calculation.value.grossProfit)}</strong>
              </div>
              <div className="row">
                <span className="meta">{ui.costShareLabel}</span>
                <strong dir="ltr">{formatPct(calculation.value.costSharePct)}</strong>
              </div>

              <div className="stack">
                <span className="meta">{ui.visualBarLabel}</span>
                <div
                  role="img"
                  aria-label={ui.visualBarLabel}
                  style={{
                    display: 'flex',
                    width: '100%',
                    height: '20px',
                    borderRadius: '8px',
                    overflow: 'hidden',
                    border: '1px solid var(--line, #cbd5e1)',
                    background: 'var(--bg, #f1f5f9)',
                  }}
                >
                  <div
                    style={{
                      width: `${costBarWidth}%`,
                      background: calculation.value.isLoss
                        ? 'var(--danger, #dc2626)'
                        : 'var(--muted, #64748b)',
                      transition: 'width 180ms ease',
                    }}
                  />
                  <div
                    style={{
                      width: `${profitBarWidth}%`,
                      background: 'var(--accent, #0f766e)',
                      transition: 'width 180ms ease',
                    }}
                  />
                </div>
                <div className="row">
                  <span className="meta">
                    {ui.costBarSegment}:{' '}
                    <strong dir="ltr">
                      {formatPercent(lang, calculation.value.costSharePct / 100)}
                    </strong>
                  </span>
                  <span className="meta">
                    {ui.profitBarSegment}:{' '}
                    <strong dir="ltr">
                      {formatPercent(lang, calculation.value.profitSharePct / 100)}
                    </strong>
                  </span>
                </div>
                {calculation.value.isLoss && <span className="meta">{ui.lossBarNote}</span>}
              </div>

              <h3>{ui.batchHeading}</h3>
              <div className="row">
                <span className="meta">{ui.totalRevenue}</span>
                <strong dir="ltr">{formatMoney(calculation.value.totalRevenue)}</strong>
              </div>
              <div className="row">
                <span className="meta">{ui.totalCost}</span>
                <strong dir="ltr">{formatMoney(calculation.value.totalCost)}</strong>
              </div>
              <div className="row">
                <span className="meta">{ui.totalGrossProfit}</span>
                <strong dir="ltr">{formatMoney(calculation.value.totalGrossProfit)}</strong>
              </div>

              <div className="actions">
                <Download
                  common={common}
                  text={'\ufeff' + csv}
                  name="margin-vs-markup.csv"
                  type="text/csv"
                />
                <Copy common={common} text={csv} />
              </div>
            </div>
          ) : (
            <p role="alert" id={errorId}>
              {ui[ERROR_LABEL_KEYS[calculation.error]]}
            </p>
          )}
        </div>
      </div>

      <div className="panel stack">
        <div className="row">
          <h2>{ui.referenceHeading}</h2>
          <div className="actions" role="group" aria-label={ui.referenceHeading}>
            <button
              type="button"
              className={refTab === 'markup' ? 'btn primary' : 'btn'}
              aria-pressed={refTab === 'markup'}
              onClick={() => setRefTab('markup')}
            >
              {ui.referenceTabMarkup}
            </button>
            <button
              type="button"
              className={refTab === 'margin' ? 'btn primary' : 'btn'}
              aria-pressed={refTab === 'margin'}
              onClick={() => setRefTab('margin')}
            >
              {ui.referenceTabMargin}
            </button>
          </div>
        </div>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{refTab === 'markup' ? ui.colMarkup : ui.colMargin}</th>
                <th>{refTab === 'markup' ? ui.colMargin : ui.colMarkup}</th>
                <th>{ui.colMultiplier}</th>
                <th>{ui.applyRow}</th>
              </tr>
            </thead>
            <tbody>
              {refRows.map((row) => (
                <tr key={`${row.source}-${row.markupPct.toFixed(4)}`}>
                  <td dir="ltr">{formatPct(refTab === 'markup' ? row.markupPct : row.marginPct)}</td>
                  <td dir="ltr">{formatPct(refTab === 'markup' ? row.marginPct : row.markupPct)}</td>
                  <td dir="ltr">{formatMultiplier(row.multiplier)}</td>
                  <td>
                    <button
                      type="button"
                      className="btn"
                      aria-label={`${ui.applyRow} ${formatPct(
                        refTab === 'markup' ? row.markupPct : row.marginPct,
                      )}`}
                      onClick={() => applyReferenceRow(row)}
                    >
                      {ui.applyRow}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
