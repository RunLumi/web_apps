import { useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import { csvLayoutFor, formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  buildFunnelCsv,
  calculateFunnel,
  clicksExceedImpressions,
  DEFAULT_FUNNEL_INPUT,
  invalidFunnelFields,
  MAX_FUNNEL_VALUE,
  type FunnelInput,
} from './funnel';

type FormState = Record<keyof FunnelInput, string>;

function toFormState(input: FunnelInput): FormState {
  return {
    spend: String(input.spend),
    impressions: String(input.impressions),
    clicks: String(input.clicks),
    conversions: String(input.conversions),
    revenue: String(input.revenue),
  };
}

function parseField(raw: string): number {
  return raw.trim() === '' ? Number.NaN : Number(raw);
}

function toFunnelInput(form: FormState): FunnelInput {
  return {
    spend: parseField(form.spend),
    impressions: parseField(form.impressions),
    clicks: parseField(form.clicks),
    conversions: parseField(form.conversions),
    revenue: parseField(form.revenue),
  };
}

export default function App({ lang, ui, common }: AppProps) {
  const [form, setForm] = useState<FormState>(() => toFormState(DEFAULT_FUNNEL_INPUT));

  const update = (field: keyof FunnelInput) => (value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const reset = () => {
    setForm(toFormState(DEFAULT_FUNNEL_INPUT));
  };

  const input = toFunnelInput(form);
  const metrics = calculateFunnel(input);
  const invalidFields = invalidFunnelFields(input);
  const invalidProps = (field: keyof FunnelInput) =>
    invalidFields.includes(field)
      ? { 'aria-invalid': true, 'aria-describedby': 'funnel-input-error' }
      : {};
  const showClicksWarning = clicksExceedImpressions(input);
  const csv = metrics ? buildFunnelCsv(input, metrics, ui, csvLayoutFor(lang)) : '';

  const formatMoney = (value: number | null, maxDecimals = 2) =>
    value === null
      ? ui.notApplicable
      : formatNumber(lang, value, {
          minimumFractionDigits: 2,
          maximumFractionDigits: maxDecimals,
        });

  const formatPct = (pct: number | null) =>
    pct === null
      ? ui.notApplicable
      : formatNumber(lang, pct / 100, {
          style: 'percent',
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        });

  const formatRoas = (roas: number | null) =>
    roas === null
      ? ui.notApplicable
      : `${formatNumber(lang, roas, {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}${ui.roasSuffix}`;

  const metricRows = metrics
    ? [
        { label: ui.cpm, value: formatMoney(metrics.cpm) },
        { label: ui.ctr, value: formatPct(metrics.ctrPct) },
        { label: ui.cpc, value: formatMoney(metrics.cpc, 3) },
        { label: ui.cvr, value: formatPct(metrics.cvrPct) },
        { label: ui.cpa, value: formatMoney(metrics.cpa) },
        { label: ui.aov, value: formatMoney(metrics.aov) },
        { label: ui.epc, value: formatMoney(metrics.revenuePerClick) },
        { label: ui.roas, value: formatRoas(metrics.roas) },
        { label: ui.profit, value: formatMoney(metrics.profit) },
        { label: ui.roi, value: formatPct(metrics.roiPct) },
      ]
    : [];

  return (
    <div className="split">
      <div className="stack">
        <h2>{ui.inputsHeading}</h2>
        <div className="pair">
          <label>
            {ui.spend}
            <input
              type="number"
              min={0}
              max={MAX_FUNNEL_VALUE}
              step="any"
              value={form.spend}
              onChange={(e) => update('spend')(e.target.value)}
              {...invalidProps('spend')}
            />
          </label>
          <label>
            {ui.impressions}
            <input
              type="number"
              min={0}
              max={MAX_FUNNEL_VALUE}
              step={1}
              value={form.impressions}
              onChange={(e) => update('impressions')(e.target.value)}
              {...invalidProps('impressions')}
            />
          </label>
        </div>

        <div className="pair">
          <label>
            {ui.clicks}
            <input
              type="number"
              min={0}
              max={MAX_FUNNEL_VALUE}
              step={1}
              value={form.clicks}
              onChange={(e) => update('clicks')(e.target.value)}
              {...invalidProps('clicks')}
            />
          </label>
          <label>
            {ui.conversions}
            <input
              type="number"
              min={0}
              max={MAX_FUNNEL_VALUE}
              step={1}
              value={form.conversions}
              onChange={(e) => update('conversions')(e.target.value)}
              {...invalidProps('conversions')}
            />
          </label>
        </div>

        <div className="pair">
          <label>
            {ui.revenue}
            <input
              type="number"
              min={0}
              max={MAX_FUNNEL_VALUE}
              step="any"
              value={form.revenue}
              onChange={(e) => update('revenue')(e.target.value)}
              {...invalidProps('revenue')}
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
        <h2>{ui.summaryHeading}</h2>
        {metrics ? (
          <div className="stack" aria-live="polite">
            {showClicksWarning && <p className="meta">{ui.clicksWarning}</p>}
            <div className="stack">
              <span>{ui.roasLabel}</span>
              <span className="stat" dir="ltr">
                {formatRoas(metrics.roas)}
              </span>
              <span className="meta">
                {ui.profit}: <strong dir="ltr">{formatMoney(metrics.profit)}</strong>
              </span>
            </div>

            <h3>{ui.tableHeading}</h3>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.metric}</th>
                    <th>{ui.value}</th>
                  </tr>
                </thead>
                <tbody>
                  {metricRows.map((row) => (
                    <tr key={row.label}>
                      <td>{row.label}</td>
                      <td dir="ltr">{row.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="actions">
              <Download
                common={common}
                text={'\ufeff' + csv}
                name="funnel-metrics.csv"
                type="text/csv"
              />
              <Copy common={common} text={csv} />
            </div>
          </div>
        ) : (
          <p id="funnel-input-error" role="alert">
            {ui.errorInvalid}
          </p>
        )}
      </div>
    </div>
  );
}
