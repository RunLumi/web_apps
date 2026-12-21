import { useId, useMemo, useState } from 'react';
import {
  IconAdjustments,
  IconCalculator,
  IconChevronDown,
  IconChevronUp,
  IconRestore,
  IconSparkles,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  buildBreakdownSummaryText,
  buildEtsyCsv,
  buildSensitivityCurve,
  calculateEtsyOrder,
  COUNTRY_PRESET_ORDER,
  COUNTRY_PRESETS,
  DEFAULT_ETSY_INPUT,
  MAX_MONEY,
  MAX_MONTHLY_ORDERS,
  MAX_PCT,
  MAX_QTY,
  MIN_MONTHLY_ORDERS,
  SHOP_PRESET_ORDER,
  SHOP_PRESETS,
  simulateMonthlyShop,
  solveTargetPrice,
  type AdMode,
  type CountryPresetId,
  type EtsyInput,
  type EtsyOrderResult,
  type OffsiteAdsRate,
  type SensitivityPoint,
  type ShopPresetId,
  type TargetMode,
} from './etsy';

type FormStrings = {
  itemPrice: string;
  quantity: string;
  shippingCharged: string;
  giftWrapCharged: string;
  discountPct: string;
  cogsPerUnit: string;
  actualShippingCost: string;
  adSpendPerOrder: string;
  adRoas: string;
  listingFeeUnit: string;
  transactionPct: string;
  paymentPct: string;
  paymentFixed: string;
  regulatoryPct: string;
  currencyConversionPct: string;
};

const COUNTRY_LABEL_KEYS: Record<CountryPresetId, string> = {
  us: 'countryUs',
  uk: 'countryUk',
  ca: 'countryCa',
  eu: 'countryEu',
  au: 'countryAu',
  vn: 'countryVn',
  custom: 'countryCustom',
};

const SHOP_LABEL_KEYS: Record<ShopPresetId, string> = {
  candle: 'presetCandle',
  digital: 'presetDigital',
  'pod-tee': 'presetPodTee',
  jewelry: 'presetJewelry',
};

function toFormStrings(input: EtsyInput): FormStrings {
  return {
    itemPrice: String(input.itemPrice),
    quantity: String(input.quantity),
    shippingCharged: String(input.shippingCharged),
    giftWrapCharged: String(input.giftWrapCharged),
    discountPct: String(input.discountPct),
    cogsPerUnit: String(input.cogsPerUnit),
    actualShippingCost: String(input.actualShippingCost),
    adSpendPerOrder: String(input.adSpendPerOrder),
    adRoas: String(input.adRoas),
    listingFeeUnit: String(input.listingFeeUnit),
    transactionPct: String(input.transactionPct),
    paymentPct: String(input.paymentPct),
    paymentFixed: String(input.paymentFixed),
    regulatoryPct: String(input.regulatoryPct),
    currencyConversionPct: String(input.currencyConversionPct),
  };
}

function parseNum(raw: string): number {
  return raw.trim() === '' ? Number.NaN : Number(raw);
}

function formatMoney(lang: AppProps['lang'], value: number, symbol: string): string {
  const absFormatted = formatNumber(lang, Math.abs(value), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${value < 0 ? '-' : ''}${symbol}${absFormatted}`;
}

function formatPct2(lang: AppProps['lang'], pct: number): string {
  return formatNumber(lang, pct / 100, {
    style: 'percent',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function WaterfallSvg({
  lang,
  symbol,
  result,
  ui,
}: {
  lang: AppProps['lang'];
  symbol: string;
  result: EtsyOrderResult;
  ui: Record<string, string>;
}) {
  const clipId = useId();
  const isLoss = result.netProfit < 0;
  const totalScale = Math.max(
    isLoss ? result.totalCosts : result.orderRevenue,
    0.01,
  );

  const segments: Array<{ key: string; label: string; value: number; color: string }> = [
    { key: 'cogs', label: ui.legendCogs, value: result.totalCogs, color: '#64748b' },
    {
      key: 'shipping',
      label: ui.legendShipping,
      value: result.actualShippingCost,
      color: '#0284c7',
    },
    { key: 'fees', label: ui.legendFees, value: result.totalEtsyFees, color: '#d97706' },
    { key: 'ads', label: ui.legendAds, value: result.etsyAdsCost, color: '#7c3aed' },
    isLoss
      ? {
          key: 'loss',
          label: ui.legendLoss,
          value: Math.abs(result.netProfit),
          color: '#dc2626',
        }
      : {
          key: 'profit',
          label: ui.legendProfit,
          value: result.netProfit,
          color: '#059669',
        },
  ];

  const barX = 12;
  const barY = 18;
  const barW = 496;
  const barH = 38;
  let cursor = barX;

  const rects = segments
    .filter((s) => s.value > 0)
    .map((seg) => {
      const segW = Math.max(0, (seg.value / totalScale) * barW);
      const x = cursor;
      cursor += segW;
      return { ...seg, x, w: segW };
    });

  return (
    <svg
      viewBox="0 0 520 132"
      width="100%"
      role="img"
      aria-label={ui.waterfallAria}
      style={{ display: 'block', maxWidth: '100%' }}
    >
      <defs>
        <clipPath id={clipId}>
          <rect x={barX} y={barY} width={barW} height={barH} rx={8} />
        </clipPath>
      </defs>
      <rect
        x={barX}
        y={barY}
        width={barW}
        height={barH}
        rx={8}
        fill="rgba(148, 163, 184, 0.18)"
      />
      <g clipPath={`url(#${clipId})`}>
        {rects.map((seg) => (
          <rect
            key={seg.key}
            x={seg.x}
            y={barY}
            width={seg.w}
            height={barH}
            fill={seg.color}
          />
        ))}
      </g>
      {rects.map((seg) => {
        const share = (seg.value / totalScale) * 100;
        if (seg.w < 46) return null;
        return (
          <text
            key={`${seg.key}-lbl`}
            x={seg.x + seg.w / 2}
            y={barY + barH / 2 + 4}
            textAnchor="middle"
            fontSize="11"
            fontWeight="600"
            fill="#ffffff"
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {Math.round(share)}%
          </text>
        );
      })}
      {segments.map((seg, idx) => {
        const col = idx % 3;
        const row = Math.floor(idx / 3);
        const lx = 12 + col * 170;
        const ly = 78 + row * 26;
        return (
          <g key={`${seg.key}-leg`} transform={`translate(${lx}, ${ly})`}>
            <rect x={0} y={0} width={11} height={11} rx={3} fill={seg.color} />
            <text
              x={17}
              y={10}
              fontSize="11.5"
              fill="currentColor"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {seg.label}: {formatMoney(lang, seg.value, symbol)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function SensitivityCurveSvg({
  lang,
  symbol,
  points,
  currentPrice,
  breakEvenPrice,
  ui,
}: {
  lang: AppProps['lang'];
  symbol: string;
  points: SensitivityPoint[];
  currentPrice: number;
  breakEvenPrice: number | null;
  ui: Record<string, string>;
}) {
  if (points.length < 2) return null;

  const padL = 46;
  const padR = 16;
  const padT = 18;
  const padB = 34;
  const width = 520;
  const height = 220;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const minX = points[0].price;
  const maxX = points[points.length - 1].price;
  const spanX = Math.max(maxX - minX, 1);

  const rawValues = points.flatMap((p) => [p.marginPct, p.effectiveFeePct]);
  const minY = Math.max(-100, Math.floor(Math.min(0, ...rawValues) / 10) * 10);
  const maxY = Math.min(100, Math.ceil(Math.max(40, ...rawValues) / 10) * 10);
  const spanY = Math.max(maxY - minY, 20);

  const clampY = (val: number) => Math.max(minY, Math.min(maxY, val));
  const xPos = (price: number) => padL + ((price - minX) / spanX) * plotW;
  const yPos = (pct: number) => padT + ((maxY - clampY(pct)) / spanY) * plotH;

  const marginPath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${xPos(p.price).toFixed(1)},${yPos(p.marginPct).toFixed(1)}`)
    .join(' ');
  const feePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${xPos(p.price).toFixed(1)},${yPos(p.effectiveFeePct).toFixed(1)}`)
    .join(' ');

  const yTicks = [minY, Math.round((minY + maxY) / 2), 0, maxY].filter(
    (v, i, arr) => arr.indexOf(v) === i,
  );

  const zeroY = yPos(0);
  const showBreakEven =
    breakEvenPrice !== null && breakEvenPrice >= minX && breakEvenPrice <= maxX;
  const showCurrent = currentPrice >= minX && currentPrice <= maxX;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width="100%"
      role="img"
      aria-label={ui.curveAria}
      style={{ display: 'block', maxWidth: '100%' }}
    >
      {yTicks.map((tick) => {
        const y = yPos(tick);
        return (
          <g key={`ytick-${tick}`}>
            <line
              x1={padL}
              y1={y}
              x2={width - padR}
              y2={y}
              stroke="currentColor"
              strokeOpacity={tick === 0 ? 0.45 : 0.14}
              strokeDasharray={tick === 0 ? '4 4' : undefined}
            />
            <text
              x={padL - 8}
              y={y + 4}
              textAnchor="end"
              fontSize="10.5"
              fill="currentColor"
              fillOpacity={0.75}
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {tick}%
            </text>
          </g>
        );
      })}

      <path d={feePath} fill="none" stroke="#d97706" strokeWidth={2.2} />
      <path d={marginPath} fill="none" stroke="#059669" strokeWidth={2.5} />

      {showBreakEven && breakEvenPrice !== null && (() => {
        const bx = xPos(breakEvenPrice);
        const anchor = bx < padL + 70 ? 'start' : bx > width - padR - 70 ? 'end' : 'middle';
        return (
          <g>
            <line
              x1={bx}
              y1={padT}
              x2={bx}
              y2={padT + plotH}
              stroke="#dc2626"
              strokeWidth={1.5}
              strokeDasharray="4 3"
            />
            <circle cx={bx} cy={zeroY} r={4.5} fill="#dc2626" />
            <text
              x={bx}
              y={padT - 5}
              textAnchor={anchor}
              fontSize="10"
              fontWeight="600"
              fill="#dc2626"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {ui.markerBreakEven}: {formatMoney(lang, breakEvenPrice, symbol)}
            </text>
          </g>
        );
      })()}

      {showCurrent && (
        <g>
          <line
            x1={xPos(currentPrice)}
            y1={padT}
            x2={xPos(currentPrice)}
            y2={padT + plotH}
            stroke="#0284c7"
            strokeWidth={1.2}
            strokeOpacity={0.55}
            strokeDasharray="2 3"
          />
          <circle
            cx={xPos(currentPrice)}
            cy={yPos(
              points.reduce((best, p) =>
                Math.abs(p.price - currentPrice) < Math.abs(best.price - currentPrice) ? p : best,
              ).marginPct,
            )}
            r={4.5}
            fill="#0284c7"
          />
        </g>
      )}

      <text
        x={padL}
        y={height - 10}
        fontSize="10.5"
        fill="currentColor"
        fillOpacity={0.75}
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {formatMoney(lang, minX, symbol)}
      </text>
      <text
        x={padL + plotW / 2}
        y={height - 10}
        textAnchor="middle"
        fontSize="10.5"
        fill="currentColor"
        fillOpacity={0.75}
      >
        {ui.axisPrice}
      </text>
      <text
        x={width - padR}
        y={height - 10}
        textAnchor="end"
        fontSize="10.5"
        fill="currentColor"
        fillOpacity={0.75}
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {formatMoney(lang, maxX, symbol)}
      </text>

      <g transform={`translate(${padL}, ${padT + 2})`}>
        <rect x={0} y={0} width={10} height={3} fill="#059669" rx={1.5} />
        <text x={14} y={4.5} fontSize="10" fill="currentColor">
          {ui.axisMargin}
        </text>
        <rect x={92} y={0} width={10} height={3} fill="#d97706" rx={1.5} />
        <text x={106} y={4.5} fontSize="10" fill="currentColor">
          {ui.axisFee}
        </text>
        {showCurrent && (
          <>
            <circle cx={175} cy={1.5} r={3.5} fill="#0284c7" />
            <text x={183} y={4.5} fontSize="10" fill="currentColor">
              {ui.markerCurrent}
            </text>
          </>
        )}
      </g>
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [countryPreset, setCountryPreset] = useState<CountryPresetId>('us');
  const [shopPreset, setShopPreset] = useState<ShopPresetId | null>('candle');
  const [symbol, setSymbol] = useState<string>(COUNTRY_PRESETS.us.symbol);
  const [form, setForm] = useState<FormStrings>(() => toFormStrings(DEFAULT_ETSY_INPUT));
  const [adMode, setAdMode] = useState<AdMode>(DEFAULT_ETSY_INPUT.adMode);
  const [autoRenewSold, setAutoRenewSold] = useState<boolean>(DEFAULT_ETSY_INPUT.autoRenewSold);
  const [offsiteAdsRate, setOffsiteAdsRate] = useState<OffsiteAdsRate>(
    DEFAULT_ETSY_INPUT.offsiteAdsRate,
  );
  const [currencyConversionEnabled, setCurrencyConversionEnabled] = useState<boolean>(
    DEFAULT_ETSY_INPUT.currencyConversionEnabled,
  );
  const [monthlyOrders, setMonthlyOrders] = useState<number>(DEFAULT_ETSY_INPUT.monthlyOrders);
  const [offsiteAdsSharePct, setOffsiteAdsSharePct] = useState<number>(
    DEFAULT_ETSY_INPUT.offsiteAdsSharePct,
  );
  const [feesExpanded, setFeesExpanded] = useState<boolean>(false);
  const [solverMode, setSolverMode] = useState<TargetMode>('profit');
  const [targetProfitRaw, setTargetProfitRaw] = useState<string>('15');
  const [targetMarginRaw, setTargetMarginRaw] = useState<string>('35');

  const input: EtsyInput = useMemo(
    () => ({
      itemPrice: parseNum(form.itemPrice),
      quantity: parseNum(form.quantity),
      shippingCharged: parseNum(form.shippingCharged),
      giftWrapCharged: parseNum(form.giftWrapCharged),
      discountPct: parseNum(form.discountPct),
      cogsPerUnit: parseNum(form.cogsPerUnit),
      actualShippingCost: parseNum(form.actualShippingCost),
      adMode,
      adSpendPerOrder: parseNum(form.adSpendPerOrder),
      adRoas: parseNum(form.adRoas),
      listingFeeUnit: parseNum(form.listingFeeUnit),
      autoRenewSold,
      transactionPct: parseNum(form.transactionPct),
      paymentPct: parseNum(form.paymentPct),
      paymentFixed: parseNum(form.paymentFixed),
      offsiteAdsRate,
      regulatoryPct: parseNum(form.regulatoryPct),
      currencyConversionEnabled,
      currencyConversionPct: parseNum(form.currencyConversionPct),
      monthlyOrders,
      offsiteAdsSharePct,
    }),
    [
      form,
      adMode,
      autoRenewSold,
      offsiteAdsRate,
      currencyConversionEnabled,
      monthlyOrders,
      offsiteAdsSharePct,
    ],
  );

  const result = useMemo(() => calculateEtsyOrder(input), [input]);
  const monthly = useMemo(() => simulateMonthlyShop(input), [input]);
  const curve = useMemo(() => buildSensitivityCurve(input, 29), [input]);
  const solverTargetValue = parseNum(solverMode === 'profit' ? targetProfitRaw : targetMarginRaw);
  const solverResult = useMemo(
    () => solveTargetPrice(input, solverMode, solverTargetValue),
    [input, solverMode, solverTargetValue],
  );

  const csv = useMemo(
    () => (result ? buildEtsyCsv(result, monthly, ui) : ''),
    [result, monthly, ui],
  );
  const summaryText = useMemo(
    () => (result ? buildBreakdownSummaryText(result, monthly, symbol, ui) : ''),
    [result, monthly, symbol, ui],
  );

  const updateField = (field: keyof FormStrings) => (value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (
      field === 'paymentPct' ||
      field === 'paymentFixed' ||
      field === 'regulatoryPct' ||
      field === 'transactionPct' ||
      field === 'listingFeeUnit'
    ) {
      setCountryPreset('custom');
    } else {
      setShopPreset(null);
    }
  };

  const applyCountryPreset = (id: CountryPresetId) => {
    setCountryPreset(id);
    if (id === 'custom') return;
    const preset = COUNTRY_PRESETS[id];
    setSymbol(preset.symbol);
    setForm((prev) => ({
      ...prev,
      paymentPct: String(preset.paymentPct),
      paymentFixed: String(preset.paymentFixed),
      regulatoryPct: String(preset.regulatoryPct),
    }));
  };

  const applyShopPreset = (id: ShopPresetId) => {
    const preset = SHOP_PRESETS[id];
    setShopPreset(id);
    setAdMode(preset.values.adMode);
    setMonthlyOrders(preset.values.monthlyOrders);
    setOffsiteAdsSharePct(preset.values.offsiteAdsSharePct);
    setForm((prev) => ({
      ...prev,
      itemPrice: String(preset.values.itemPrice),
      quantity: String(preset.values.quantity),
      shippingCharged: String(preset.values.shippingCharged),
      giftWrapCharged: String(preset.values.giftWrapCharged),
      discountPct: String(preset.values.discountPct),
      cogsPerUnit: String(preset.values.cogsPerUnit),
      actualShippingCost: String(preset.values.actualShippingCost),
      adSpendPerOrder: String(preset.values.adSpendPerOrder),
      adRoas: String(preset.values.adRoas),
    }));
  };

  const applySolvedPrice = () => {
    if (solverResult.requiredPrice === null) return;
    setShopPreset(null);
    setForm((prev) => ({
      ...prev,
      itemPrice: solverResult.requiredPrice!.toFixed(2),
    }));
  };

  const resetAll = () => {
    setCountryPreset('us');
    setShopPreset('candle');
    setSymbol(COUNTRY_PRESETS.us.symbol);
    setForm(toFormStrings(DEFAULT_ETSY_INPUT));
    setAdMode(DEFAULT_ETSY_INPUT.adMode);
    setAutoRenewSold(DEFAULT_ETSY_INPUT.autoRenewSold);
    setOffsiteAdsRate(DEFAULT_ETSY_INPUT.offsiteAdsRate);
    setCurrencyConversionEnabled(DEFAULT_ETSY_INPUT.currencyConversionEnabled);
    setMonthlyOrders(DEFAULT_ETSY_INPUT.monthlyOrders);
    setOffsiteAdsSharePct(DEFAULT_ETSY_INPUT.offsiteAdsSharePct);
    setSolverMode('profit');
    setTargetProfitRaw('15');
    setTargetMarginRaw('35');
  };

  const breakdownRows = result
    ? [
        { label: ui.grossItemSubtotal, value: formatMoney(lang, result.grossItemSubtotal, symbol) },
        { label: ui.discountAmount, value: formatMoney(lang, -result.discountAmount, symbol) },
        { label: ui.shippingCharged, value: formatMoney(lang, result.shippingCharged, symbol) },
        { label: ui.giftWrapCharged, value: formatMoney(lang, result.giftWrapCharged, symbol) },
        { label: ui.orderRevenue, value: formatMoney(lang, result.orderRevenue, symbol), strong: true },
        { label: ui.listingFee, value: formatMoney(lang, result.listingFee, symbol) },
        { label: ui.transactionFee, value: formatMoney(lang, result.transactionFee, symbol) },
        {
          label: ui.paymentProcessingFee,
          value: formatMoney(lang, result.paymentProcessingFee, symbol),
        },
        { label: ui.offsiteAdsFee, value: formatMoney(lang, result.offsiteAdsFee, symbol) },
        { label: ui.regulatoryFee, value: formatMoney(lang, result.regulatoryFee, symbol) },
        {
          label: ui.currencyConversionFee,
          value: formatMoney(lang, result.currencyConversionFee, symbol),
        },
        { label: ui.totalEtsyFees, value: formatMoney(lang, result.totalEtsyFees, symbol), strong: true },
        { label: ui.totalCogs, value: formatMoney(lang, result.totalCogs, symbol) },
        {
          label: ui.actualShippingCost,
          value: formatMoney(lang, result.actualShippingCost, symbol),
        },
        { label: ui.etsyAdsCost, value: formatMoney(lang, result.etsyAdsCost, symbol) },
        { label: ui.totalCosts, value: formatMoney(lang, result.totalCosts, symbol), strong: true },
        { label: ui.netProfit, value: formatMoney(lang, result.netProfit, symbol), strong: true },
      ]
    : [];

  return (
    <div className="split">
      <div className="stack">
        <h2>
          <IconCalculator size={20} aria-hidden /> {ui.inputsHeading}
        </h2>

        <div className="stack">
          <span className="meta">{ui.shopPresetsLabel}</span>
          <div className="actions" role="group" aria-label={ui.shopPresetsLabel}>
            {SHOP_PRESET_ORDER.map((id) => (
              <button
                key={id}
                type="button"
                className={shopPreset === id ? 'btn primary' : 'btn'}
                aria-pressed={shopPreset === id}
                onClick={() => applyShopPreset(id)}
              >
                {ui[SHOP_LABEL_KEYS[id]]}
              </button>
            ))}
          </div>
        </div>

        <label>
          {ui.countryLabel}
          <select
            value={countryPreset}
            onChange={(e) => applyCountryPreset(e.target.value as CountryPresetId)}
          >
            {COUNTRY_PRESET_ORDER.map((id) => (
              <option key={id} value={id}>
                {ui[COUNTRY_LABEL_KEYS[id]]}
              </option>
            ))}
          </select>
        </label>

        <h3>{ui.orderHeading}</h3>
        <div className="pair">
          <label>
            {ui.itemPrice}
            <input
              type="number"
              min={0}
              max={MAX_MONEY}
              step="any"
              value={form.itemPrice}
              onChange={(e) => updateField('itemPrice')(e.target.value)}
            />
          </label>
          <label>
            {ui.quantity}
            <input
              type="number"
              min={1}
              max={MAX_QTY}
              step={1}
              value={form.quantity}
              onChange={(e) => updateField('quantity')(e.target.value)}
            />
          </label>
        </div>

        <div className="pair">
          <label>
            {ui.shippingCharged}
            <input
              type="number"
              min={0}
              max={MAX_MONEY}
              step="any"
              value={form.shippingCharged}
              onChange={(e) => updateField('shippingCharged')(e.target.value)}
            />
          </label>
          <label>
            {ui.giftWrapCharged}
            <input
              type="number"
              min={0}
              max={MAX_MONEY}
              step="any"
              value={form.giftWrapCharged}
              onChange={(e) => updateField('giftWrapCharged')(e.target.value)}
            />
          </label>
        </div>

        <label>
          {ui.discountPct}
          <input
            type="number"
            min={0}
            max={MAX_PCT}
            step="any"
            value={form.discountPct}
            onChange={(e) => updateField('discountPct')(e.target.value)}
          />
        </label>

        <h3>{ui.costsHeading}</h3>
        <div className="pair">
          <label>
            {ui.cogsPerUnit}
            <input
              type="number"
              min={0}
              max={MAX_MONEY}
              step="any"
              value={form.cogsPerUnit}
              onChange={(e) => updateField('cogsPerUnit')(e.target.value)}
            />
          </label>
          <label>
            {ui.actualShippingCost}
            <input
              type="number"
              min={0}
              max={MAX_MONEY}
              step="any"
              value={form.actualShippingCost}
              onChange={(e) => updateField('actualShippingCost')(e.target.value)}
            />
          </label>
        </div>

        <div className="stack">
          <span className="meta">{ui.adModeLabel}</span>
          <div className="actions" role="group" aria-label={ui.adModeLabel}>
            <button
              type="button"
              className={adMode === 'spend' ? 'btn primary' : 'btn'}
              aria-pressed={adMode === 'spend'}
              onClick={() => setAdMode('spend')}
            >
              {ui.adModeSpend}
            </button>
            <button
              type="button"
              className={adMode === 'roas' ? 'btn primary' : 'btn'}
              aria-pressed={adMode === 'roas'}
              onClick={() => setAdMode('roas')}
            >
              {ui.adModeRoas}
            </button>
          </div>
          {adMode === 'spend' ? (
            <label>
              {ui.adSpendPerOrder}
              <input
                type="number"
                min={0}
                max={MAX_MONEY}
                step="any"
                value={form.adSpendPerOrder}
                onChange={(e) => updateField('adSpendPerOrder')(e.target.value)}
              />
            </label>
          ) : (
            <label>
              {ui.adRoas}
              <input
                type="number"
                min={0}
                max={10000}
                step="any"
                value={form.adRoas}
                onChange={(e) => updateField('adRoas')(e.target.value)}
              />
            </label>
          )}
        </div>

        <div className="stack">
          <span className="meta">{ui.offsiteAdsLabel}</span>
          <div className="actions" role="group" aria-label={ui.offsiteAdsLabel}>
            {([0, 12, 15] as const).map((rate) => {
              const labelKey =
                rate === 0 ? 'offsiteNone' : rate === 12 ? 'offsite12' : 'offsite15';
              return (
                <button
                  key={rate}
                  type="button"
                  className={offsiteAdsRate === rate ? 'btn primary' : 'btn'}
                  aria-pressed={offsiteAdsRate === rate}
                  onClick={() => setOffsiteAdsRate(rate)}
                >
                  {ui[labelKey]}
                </button>
              );
            })}
          </div>
        </div>

        <label className="row">
          <span>{ui.autoRenewSold}</span>
          <input
            type="checkbox"
            checked={autoRenewSold}
            onChange={(e) => setAutoRenewSold(e.target.checked)}
          />
        </label>

        <label className="row">
          <span>{ui.currencyConversionEnabled}</span>
          <input
            type="checkbox"
            checked={currencyConversionEnabled}
            onChange={(e) => setCurrencyConversionEnabled(e.target.checked)}
          />
        </label>

        <button
          type="button"
          className="btn"
          aria-expanded={feesExpanded}
          onClick={() => setFeesExpanded((v) => !v)}
        >
          <IconAdjustments size={18} aria-hidden />
          {ui.toggleFeeRates}
          {feesExpanded ? (
            <IconChevronUp size={16} aria-hidden />
          ) : (
            <IconChevronDown size={16} aria-hidden />
          )}
        </button>

        {feesExpanded && (
          <div className="panel stack">
            <h3>{ui.feesHeading}</h3>
            <p className="meta">{ui.feesNote}</p>
            <div className="pair">
              <label>
                {ui.listingFeeUnit}
                <input
                  type="number"
                  min={0}
                  max={MAX_MONEY}
                  step="any"
                  value={form.listingFeeUnit}
                  onChange={(e) => updateField('listingFeeUnit')(e.target.value)}
                />
              </label>
              <label>
                {ui.transactionPct}
                <input
                  type="number"
                  min={0}
                  max={MAX_PCT}
                  step="any"
                  value={form.transactionPct}
                  onChange={(e) => updateField('transactionPct')(e.target.value)}
                />
              </label>
            </div>
            <div className="pair">
              <label>
                {ui.paymentPct}
                <input
                  type="number"
                  min={0}
                  max={MAX_PCT}
                  step="any"
                  value={form.paymentPct}
                  onChange={(e) => updateField('paymentPct')(e.target.value)}
                />
              </label>
              <label>
                {ui.paymentFixed}
                <input
                  type="number"
                  min={0}
                  max={MAX_MONEY}
                  step="any"
                  value={form.paymentFixed}
                  onChange={(e) => updateField('paymentFixed')(e.target.value)}
                />
              </label>
            </div>
            <div className="pair">
              <label>
                {ui.regulatoryPct}
                <input
                  type="number"
                  min={0}
                  max={MAX_PCT}
                  step="any"
                  value={form.regulatoryPct}
                  onChange={(e) => updateField('regulatoryPct')(e.target.value)}
                />
              </label>
              <label>
                {ui.currencyConversionPct}
                <input
                  type="number"
                  min={0}
                  max={MAX_PCT}
                  step="any"
                  value={form.currencyConversionPct}
                  onChange={(e) => updateField('currencyConversionPct')(e.target.value)}
                />
              </label>
            </div>
          </div>
        )}

        <div className="panel stack">
          <h3>
            <IconSparkles size={18} aria-hidden /> {ui.solverHeading}
          </h3>
          <div className="actions" role="group" aria-label={ui.solverModeLabel}>
            <button
              type="button"
              className={solverMode === 'profit' ? 'btn primary' : 'btn'}
              aria-pressed={solverMode === 'profit'}
              onClick={() => setSolverMode('profit')}
            >
              {ui.solverProfit}
            </button>
            <button
              type="button"
              className={solverMode === 'margin' ? 'btn primary' : 'btn'}
              aria-pressed={solverMode === 'margin'}
              onClick={() => setSolverMode('margin')}
            >
              {ui.solverMargin}
            </button>
          </div>
          {solverMode === 'profit' ? (
            <label>
              {ui.solverTargetProfitInput}
              <input
                type="number"
                min={0}
                max={MAX_MONEY}
                step="any"
                value={targetProfitRaw}
                onChange={(e) => setTargetProfitRaw(e.target.value)}
              />
            </label>
          ) : (
            <label>
              {ui.solverTargetMarginInput}
              <input
                type="number"
                min={0}
                max={MAX_PCT}
                step="any"
                value={targetMarginRaw}
                onChange={(e) => setTargetMarginRaw(e.target.value)}
              />
            </label>
          )}

          {solverResult.requiredPrice !== null && solverResult.projectedOrder ? (
            <div className="stack" aria-live="polite">
              <div className="row">
                <span className="meta">{ui.solverResultLabel}</span>
                <strong dir="ltr">
                  {formatMoney(lang, solverResult.requiredPrice, symbol)}
                </strong>
              </div>
              <div className="row">
                <span className="meta">{ui.solverVerifiedProfit}</span>
                <span dir="ltr">
                  {formatMoney(lang, solverResult.projectedOrder.netProfit, symbol)}
                </span>
              </div>
              <div className="row">
                <span className="meta">{ui.solverVerifiedMargin}</span>
                <span dir="ltr">
                  {formatPct2(lang, solverResult.projectedOrder.netMarginPct)}
                </span>
              </div>
              <div className="actions">
                <button type="button" className="btn primary" onClick={applySolvedPrice}>
                  {ui.solverApplyPrice}
                </button>
              </div>
            </div>
          ) : (
            <p role="alert" className="meta">
              {ui.solverUnreachable}
            </p>
          )}
        </div>

        <div className="panel stack">
          <h3>{ui.simulatorHeading}</h3>
          <Range
            label={ui.monthlyOrders}
            value={monthlyOrders}
            min={MIN_MONTHLY_ORDERS}
            max={MAX_MONTHLY_ORDERS}
            step={5}
            onChange={setMonthlyOrders}
          />
          <Range
            label={ui.offsiteAdsSharePct}
            value={offsiteAdsSharePct}
            min={0}
            max={100}
            step={1}
            unit="%"
            onChange={setOffsiteAdsSharePct}
          />
          {monthly && (
            <div className="stack">
              <p className="meta">
                {ui.simulatorRateNote}:{' '}
                <strong dir="ltr">{formatPercent(lang, monthly.offsiteAdsRateApplied / 100)}</strong>
              </p>
              <div className="row">
                <span className="meta">{ui.blendedFeePct}</span>
                <strong dir="ltr">{formatPct2(lang, monthly.blendedEffectiveFeePct)}</strong>
              </div>
              <div className="row">
                <span className="meta">{ui.blendedProfitPerOrder}</span>
                <strong dir="ltr">
                  {formatMoney(lang, monthly.blendedProfitPerOrder, symbol)}
                </strong>
              </div>
              <div className="row">
                <span className="meta">{ui.monthlyRevenue}</span>
                <strong dir="ltr">{formatMoney(lang, monthly.monthlyRevenue, symbol)}</strong>
              </div>
              <div className="row">
                <span className="meta">{ui.monthlyProfit}</span>
                <strong dir="ltr">{formatMoney(lang, monthly.monthlyProfit, symbol)}</strong>
              </div>
              <div className="row">
                <span className="meta">{ui.annualRunRate}</span>
                <strong dir="ltr">
                  {formatMoney(lang, monthly.annualRunRateProfit, symbol)}
                </strong>
              </div>
              <div className="row">
                <span className="meta">{ui.annualRevenue}</span>
                <strong dir="ltr">
                  {formatMoney(lang, monthly.annualRunRateRevenue, symbol)}
                </strong>
              </div>
            </div>
          )}
        </div>

        <div className="actions">
          <button type="button" className="btn" onClick={resetAll}>
            <IconRestore size={18} aria-hidden />
            {ui.resetDefaults}
          </button>
        </div>
      </div>

      <div className="panel stack">
        <h2>{ui.resultsHeading}</h2>
        {result ? (
          <div className="stack" aria-live="polite">
            <div className="stack">
              <span>{ui.netProfitLabel}</span>
              <span className="stat" dir="ltr">
                {formatMoney(lang, result.netProfit, symbol)}
              </span>
              {result.offsiteAdsCapped && (
                <p role="status" className="meta">
                  {ui.offsiteCappedBadge}
                </p>
              )}
              {result.netProfit < 0 && (
                <p role="alert" className="meta">
                  {ui.lossBadge}
                </p>
              )}
            </div>

            <div className="row">
              <span className="meta">{ui.profitPerUnit}</span>
              <strong dir="ltr">{formatMoney(lang, result.profitPerUnit, symbol)}</strong>
            </div>
            <div className="row">
              <span className="meta">{ui.netMargin}</span>
              <strong dir="ltr">{formatPct2(lang, result.netMarginPct)}</strong>
            </div>
            <div className="row">
              <span className="meta">{ui.roi}</span>
              <strong dir="ltr">{formatPct2(lang, result.roiPct)}</strong>
            </div>
            <div className="row">
              <span className="meta">{ui.effectiveFeePct}</span>
              <strong dir="ltr">{formatPct2(lang, result.effectiveFeePct)}</strong>
            </div>
            <div className="row">
              <span className="meta">{ui.breakEvenPrice}</span>
              <strong dir="ltr">
                {result.breakEvenPrice !== null
                  ? formatMoney(lang, result.breakEvenPrice, symbol)
                  : ui.notAvailable}
              </strong>
            </div>

            <h3>{ui.waterfallHeading}</h3>
            <WaterfallSvg lang={lang} symbol={symbol} result={result} ui={ui} />

            <h3>{ui.curveHeading}</h3>
            <SensitivityCurveSvg
              lang={lang}
              symbol={symbol}
              points={curve}
              currentPrice={input.itemPrice}
              breakEvenPrice={result.breakEvenPrice}
              ui={ui}
            />

            <h3>{ui.breakdownHeading}</h3>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colItem}</th>
                    <th>{ui.colAmount}</th>
                  </tr>
                </thead>
                <tbody>
                  {breakdownRows.map((row) => (
                    <tr key={row.label}>
                      <td>{row.strong ? <strong>{row.label}</strong> : row.label}</td>
                      <td dir="ltr">{row.strong ? <strong>{row.value}</strong> : row.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="actions">
              <Download
                common={common}
                text={'\ufeff' + csv}
                name="etsy-fee-profit.csv"
                type="text/csv"
              />
              <Copy common={common} text={summaryText}>
                {ui.copyBreakdown}
              </Copy>
            </div>
          </div>
        ) : (
          <p role="alert">{ui.errorInvalid}</p>
        )}
      </div>
    </div>
  );
}
