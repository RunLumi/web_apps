import { useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import { csvLayoutFor, formatNumber } from '../../lib/i18n/format';
import { getLocale } from '../../lib/i18n/locales';
import type { AppProps } from '../../lib/model';
import {
  buildPodCsv,
  calculatePod,
  DEFAULT_POD_INPUT,
  formatPodField,
  invalidPodFields,
  parsePodField,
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

function toFormState(input: PodInput, locale: string): FormState {
  return Object.fromEntries(
    Object.entries(input).map(([key, value]) => [key, formatPodField(value, locale)]),
  ) as FormState;
}

function toPodInput(form: FormState, locale: string): PodInput {
  return Object.fromEntries(
    Object.entries(form).map(([key, raw]) => [key, parsePodField(raw, locale)]),
  ) as PodInput;
}

export default function App({ lang, ui, common }: AppProps) {
  const locale = getLocale(lang).code;
  const [form, setForm] = useState<FormState>(() => toFormState(DEFAULT_POD_INPUT, locale));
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
      transactionPct: formatPodField(fee.transactionPct, locale),
      paymentPct: formatPodField(fee.paymentPct, locale),
      paymentFixed: formatPodField(fee.paymentFixed, locale),
      listingFee: formatPodField(fee.listingFee, locale),
    }));
  };

  const reset = () => {
    setPreset('etsy');
    setForm(toFormState(DEFAULT_POD_INPUT, locale));
  };

  const input = toPodInput(form, locale);
  const result = calculatePod(input);
  const invalid = invalidPodFields(input);
  const csv = result ? buildPodCsv(result, ui, csvLayoutFor(lang)) : '';

  // Text fields, not number fields: the browser would reject or rewrite a decimal comma.
  const fieldProps = (field: keyof PodInput) => ({
    type: 'text',
    inputMode: 'decimal' as const,
    value: form[field],
    onChange: (e: { target: { value: string } }) => update(field)(e.target.value),
    'aria-invalid': invalid.includes(field),
    'aria-describedby': invalid.includes(field) ? 'pod-error' : undefined,
  });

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
            <input {...fieldProps('retailPrice')} />
          </label>
          <label>
            {ui.shippingCharged}
            <input {...fieldProps('shippingCharged')} />
          </label>
        </div>

        <div className="pair">
          <label>
            {ui.discountPct}
            <input {...fieldProps('discountPct')} />
          </label>
          <label>
            {ui.adCostPerOrder}
            <input {...fieldProps('adCostPerOrder')} />
          </label>
        </div>

        <h3>{ui.costsHeading}</h3>
        <div className="pair">
          <label>
            {ui.baseCost}
            <input {...fieldProps('baseCost')} />
          </label>
          <label>
            {ui.fulfillmentShipping}
            <input {...fieldProps('fulfillmentShipping')} />
          </label>
        </div>

        <h3>{ui.feesHeading}</h3>
        <div className="pair">
          <label>
            {ui.transactionPct}
            <input {...fieldProps('transactionPct')} />
          </label>
          <label>
            {ui.paymentPct}
            <input {...fieldProps('paymentPct')} />
          </label>
        </div>

        <div className="pair">
          <label>
            {ui.paymentFixed}
            <input {...fieldProps('paymentFixed')} />
          </label>
          <label>
            {ui.listingFee}
            <input {...fieldProps('listingFee')} />
          </label>
        </div>

        <div className="pair">
          <label>
            {ui.monthlyUnits}
            <input {...fieldProps('monthlyUnits')} />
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
              <Download common={common} text={'\ufeff' + csv} name="pod-profit.csv" type="text/csv" />
              <Copy common={common} text={csv} />
            </div>
          </div>
        ) : (
          <p id="pod-error" role="alert">
            {ui.errorInvalid}
          </p>
        )}
      </div>
    </div>
  );
}
