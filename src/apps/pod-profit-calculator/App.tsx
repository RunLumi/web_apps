import { useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  buildPodCsv,
  calculatePod,
  DEFAULT_POD_INPUT,
  MAX_PCT_VALUE,
  MAX_POD_VALUE,
  PLATFORM_ORDER,
  PLATFORM_PRESETS,
  type PlatformPreset,
  type PodInput,
  roundUpToCent,
} from './pod';

type FormState = Record<keyof PodInput, string>;

const PRESET_LABEL_KEYS: Record<PlatformPreset, string> = {
  etsy: 'presetEtsy',
  shopify: 'presetShopify',
  'amazon-merch': 'presetAmazonMerch',
  custom: 'presetCustom',
};

function toFormState(input: PodInput): FormState {
  return {
    retailPrice: String(input.retailPrice),
    shippingCharged: String(input.shippingCharged),
    baseCost: String(input.baseCost),
    fulfillmentShipping: String(input.fulfillmentShipping),
    discountPct: String(input.discountPct),
    transactionPct: String(input.transactionPct),
    paymentPct: String(input.paymentPct),
    paymentFixed: String(input.paymentFixed),
    listingFee: String(input.listingFee),
    adCostPerOrder: String(input.adCostPerOrder),
    monthlyUnits: String(input.monthlyUnits),
  };
}

function parseField(raw: string): number {
  return raw.trim() === '' ? Number.NaN : Number(raw);
}

function toPodInput(form: FormState): PodInput {
  return {
    retailPrice: parseField(form.retailPrice),
    shippingCharged: parseField(form.shippingCharged),
    baseCost: parseField(form.baseCost),
    fulfillmentShipping: parseField(form.fulfillmentShipping),
    discountPct: parseField(form.discountPct),
    transactionPct: parseField(form.transactionPct),
    paymentPct: parseField(form.paymentPct),
    paymentFixed: parseField(form.paymentFixed),
    listingFee: parseField(form.listingFee),
    adCostPerOrder: parseField(form.adCostPerOrder),
    monthlyUnits: parseField(form.monthlyUnits),
  };
}

export default function App({ lang, ui, common }: AppProps) {
  const [form, setForm] = useState<FormState>(() => toFormState(DEFAULT_POD_INPUT));
  const [preset, setPreset] = useState<PlatformPreset>('etsy');

  const update = (field: keyof PodInput) => (value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (
      field === 'transactionPct' ||
      field === 'paymentPct' ||
      field === 'paymentFixed' ||
      field === 'listingFee'
    ) {
      setPreset('custom');
    }
  };

  const applyPreset = (nextPreset: PlatformPreset) => {
    const fee = PLATFORM_PRESETS[nextPreset];
    setPreset(nextPreset);
    setForm((prev) => ({
      ...prev,
      transactionPct: String(fee.transactionPct),
      paymentPct: String(fee.paymentPct),
      paymentFixed: String(fee.paymentFixed),
      listingFee: String(fee.listingFee),
    }));
  };

  const reset = () => {
    setPreset('etsy');
    setForm(toFormState(DEFAULT_POD_INPUT));
  };

  const input = toPodInput(form);
  const result = calculatePod(input);
  const csv = result ? buildPodCsv(result, ui) : '';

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

  const breakdownRows = result
    ? [
        { label: ui.discountedPrice, value: formatMoney(result.discountedPrice) },
        { label: ui.grossRevenue, value: formatMoney(result.grossRevenue) },
        { label: ui.baseCost, value: formatMoney(result.baseCost) },
        { label: ui.fulfillmentShipping, value: formatMoney(result.fulfillmentShipping) },
        { label: ui.transactionFee, value: formatMoney(result.transactionFee) },
        { label: ui.paymentFee, value: formatMoney(result.paymentFee) },
        { label: ui.listingFee, value: formatMoney(result.listingFee) },
        { label: ui.totalFees, value: formatMoney(result.totalFees) },
        { label: ui.adCostPerOrder, value: formatMoney(result.adCostPerOrder) },
        { label: ui.totalCost, value: formatMoney(result.totalCost) },
        { label: ui.netProfit, value: formatMoney(result.netProfit) },
      ]
    : [];

  return (
    <div className="split">
      <div className="stack">
        <h2>{ui.inputsHeading}</h2>

        <div className="stack">
          <span className="meta">{ui.platformLabel}</span>
          <div className="actions" role="group" aria-label={ui.platformLabel}>
            {PLATFORM_ORDER.map((key) => (
              <button
                key={key}
                type="button"
                className={preset === key ? 'btn primary' : 'btn'}
                aria-pressed={preset === key}
                onClick={() => applyPreset(key)}
              >
                {ui[PRESET_LABEL_KEYS[key]]}
              </button>
            ))}
          </div>
        </div>

        <h3>{ui.pricingHeading}</h3>
        <div className="pair">
          <label>
            {ui.retailPrice}
            <input
              type="number"
              min={0.01}
              max={MAX_POD_VALUE}
              step="any"
              value={form.retailPrice}
              onChange={(e) => update('retailPrice')(e.target.value)}
            />
          </label>
          <label>
            {ui.shippingCharged}
            <input
              type="number"
              min={0}
              max={MAX_POD_VALUE}
              step="any"
              value={form.shippingCharged}
              onChange={(e) => update('shippingCharged')(e.target.value)}
            />
          </label>
        </div>

        <div className="pair">
          <label>
            {ui.discountPct}
            <input
              type="number"
              min={0}
              max={MAX_PCT_VALUE}
              step="any"
              value={form.discountPct}
              onChange={(e) => update('discountPct')(e.target.value)}
            />
          </label>
          <label>
            {ui.adCostPerOrder}
            <input
              type="number"
              min={0}
              max={MAX_POD_VALUE}
              step="any"
              value={form.adCostPerOrder}
              onChange={(e) => update('adCostPerOrder')(e.target.value)}
            />
          </label>
        </div>

        <h3>{ui.costsHeading}</h3>
        <div className="pair">
          <label>
            {ui.baseCost}
            <input
              type="number"
              min={0}
              max={MAX_POD_VALUE}
              step="any"
              value={form.baseCost}
              onChange={(e) => update('baseCost')(e.target.value)}
            />
          </label>
          <label>
            {ui.fulfillmentShipping}
            <input
              type="number"
              min={0}
              max={MAX_POD_VALUE}
              step="any"
              value={form.fulfillmentShipping}
              onChange={(e) => update('fulfillmentShipping')(e.target.value)}
            />
          </label>
        </div>

        <h3>{ui.feesHeading}</h3>
        <div className="pair">
          <label>
            {ui.transactionPct}
            <input
              type="number"
              min={0}
              max={MAX_PCT_VALUE}
              step="any"
              value={form.transactionPct}
              onChange={(e) => update('transactionPct')(e.target.value)}
            />
          </label>
          <label>
            {ui.paymentPct}
            <input
              type="number"
              min={0}
              max={MAX_PCT_VALUE}
              step="any"
              value={form.paymentPct}
              onChange={(e) => update('paymentPct')(e.target.value)}
            />
          </label>
        </div>

        <div className="pair">
          <label>
            {ui.paymentFixed}
            <input
              type="number"
              min={0}
              max={MAX_POD_VALUE}
              step="any"
              value={form.paymentFixed}
              onChange={(e) => update('paymentFixed')(e.target.value)}
            />
          </label>
          <label>
            {ui.listingFee}
            <input
              type="number"
              min={0}
              max={MAX_POD_VALUE}
              step="any"
              value={form.listingFee}
              onChange={(e) => update('listingFee')(e.target.value)}
            />
          </label>
        </div>

        <div className="pair">
          <label>
            {ui.monthlyUnits}
            <input
              type="number"
              min={0}
              max={MAX_POD_VALUE}
              step={1}
              value={form.monthlyUnits}
              onChange={(e) => update('monthlyUnits')(e.target.value)}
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
        {result ? (
          <div className="stack" aria-live="polite">
            <div className="stack">
              <span>{ui.netProfitLabel}</span>
              <span className="stat" dir="ltr">
                {formatMoney(result.netProfit)}
              </span>
            </div>

            <div className="row">
              <span className="meta">{ui.profitMargin}</span>
              <strong dir="ltr">{formatPct(result.profitMarginPct)}</strong>
            </div>
            <div className="row">
              <span className="meta">{ui.roi}</span>
              <strong dir="ltr">{result.roiPct === null ? '—' : formatPct(result.roiPct)}</strong>
            </div>
            <div className="row">
              <span className="meta">{ui.breakEvenPrice}</span>
              <strong dir="ltr">{formatMoney(roundUpToCent(result.breakEvenPrice))}</strong>
            </div>
            <div className="row">
              <span className="meta">{ui.monthlyRevenue}</span>
              <strong dir="ltr">{formatMoney(result.monthlyRevenue)}</strong>
            </div>
            <div className="row">
              <span className="meta">{ui.monthlyProfit}</span>
              <strong dir="ltr">{formatMoney(result.monthlyProfit)}</strong>
            </div>

            <h3>{ui.breakdownHeading}</h3>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.metric}</th>
                    <th>{ui.value}</th>
                  </tr>
                </thead>
                <tbody>
                  {breakdownRows.map((row) => (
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
                name="pod-profit.csv"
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
