import { useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  buildEconomicsSummary,
  buildLandedCostCsv,
  calculateLandedCost,
  CURRENCY_OPTIONS,
  DEFAULT_LANDED_INPUT,
  MAX_DUTY_PCT,
  MAX_FX_RATE,
  MAX_MONEY,
  MAX_QTY,
  MIN_TARGET_MARGIN_PCT,
  type CurrencySymbol,
  type DutyBase,
  type LandedCostResult,
  type LandedErrorCode,
  type WholesaleMode,
} from './landed';

type FormState = {
  fxRate: string;
  orderQuantity: string;
  unitFobPrice: string;
  packagingPerUnit: string;
  freightTotal: string;
  insuranceTotal: string;
  dutyPct: string;
  brokerageTotal: string;
  inlandFreightTotal: string;
  defectRatePct: string;
  dtcPrice: string;
  paymentFeePct: string;
  paymentFeeFixed: string;
  fulfillmentPerUnit: string;
  shippingSubsidyPerUnit: string;
  cacPerOrder: string;
  returnRatePct: string;
  wholesalePrice: string;
  wholesaleMultiplier: string;
  brokerCommissionPct: string;
  targetNetMarginPct: string;
};

type ChartSegment = {
  key: string;
  labelKey: string;
  value: number;
  color: string;
  isLoss?: boolean;
};

const ERROR_KEYS: Record<LandedErrorCode, string> = {
  invalidFxRate: 'errorInvalidFxRate',
  invalidQuantity: 'errorInvalidQuantity',
  invalidFobPrice: 'errorInvalidFobPrice',
  invalidPackaging: 'errorInvalidPackaging',
  invalidFreight: 'errorInvalidFreight',
  invalidInsurance: 'errorInvalidInsurance',
  invalidDutyPct: 'errorInvalidDutyPct',
  invalidBrokerage: 'errorInvalidBrokerage',
  invalidInlandFreight: 'errorInvalidInlandFreight',
  invalidDefectRate: 'errorInvalidDefectRate',
  invalidDtcPrice: 'errorInvalidDtcPrice',
  invalidPaymentFeePct: 'errorInvalidPaymentFeePct',
  invalidPaymentFeeFixed: 'errorInvalidPaymentFeeFixed',
  invalidFulfillment: 'errorInvalidFulfillment',
  invalidShippingSubsidy: 'errorInvalidShippingSubsidy',
  invalidCac: 'errorInvalidCac',
  invalidReturnRate: 'errorInvalidReturnRate',
  invalidWholesalePrice: 'errorInvalidWholesalePrice',
  invalidWholesaleMultiplier: 'errorInvalidWholesaleMultiplier',
  invalidBrokerCommission: 'errorInvalidBrokerCommission',
  invalidTargetMargin: 'errorInvalidTargetMargin',
  noSellableUnits: 'errorNoSellableUnits',
  overflow: 'errorOverflow',
};

const LAYER_COLORS = {
  fob: '#1e3a8a',
  packaging: '#2563eb',
  freightIns: '#0284c7',
  duty: '#d97706',
  logistics: '#7c3aed',
  channelFees: '#64748b',
  cac: '#ea580c',
  profit: '#0f766e',
  loss: '#dc2626',
} as const;

function toFormState(input: typeof DEFAULT_LANDED_INPUT = DEFAULT_LANDED_INPUT): FormState {
  return {
    fxRate: String(input.fxRate),
    orderQuantity: String(input.orderQuantity),
    unitFobPrice: String(input.unitFobPrice),
    packagingPerUnit: String(input.packagingPerUnit),
    freightTotal: String(input.freightTotal),
    insuranceTotal: String(input.insuranceTotal),
    dutyPct: String(input.dutyPct),
    brokerageTotal: String(input.brokerageTotal),
    inlandFreightTotal: String(input.inlandFreightTotal),
    defectRatePct: String(input.defectRatePct),
    dtcPrice: String(input.dtcPrice),
    paymentFeePct: String(input.paymentFeePct),
    paymentFeeFixed: String(input.paymentFeeFixed),
    fulfillmentPerUnit: String(input.fulfillmentPerUnit),
    shippingSubsidyPerUnit: String(input.shippingSubsidyPerUnit),
    cacPerOrder: String(input.cacPerOrder),
    returnRatePct: String(input.returnRatePct),
    wholesalePrice: String(input.wholesalePrice),
    wholesaleMultiplier: String(input.wholesaleMultiplier),
    brokerCommissionPct: String(input.brokerCommissionPct),
    targetNetMarginPct: String(input.targetNetMarginPct),
  };
}

function parseField(raw: string): number {
  return raw.trim() === '' ? Number.NaN : Number(raw);
}

function buildDtcSegments(result: LandedCostResult): ChartSegment[] {
  const l = result.layersPerSellableUnit;
  const feesAndReturns = result.dtc.channelFeesPerUnit + result.dtc.returnReservePerUnit;
  const segments: ChartSegment[] = [
    { key: 'fob', labelKey: 'layerFob', value: l.fobGoods, color: LAYER_COLORS.fob },
    { key: 'pkg', labelKey: 'layerPackaging', value: l.packaging, color: LAYER_COLORS.packaging },
    {
      key: 'frt',
      labelKey: 'layerFreightIns',
      value: l.freightAndInsurance,
      color: LAYER_COLORS.freightIns,
    },
    { key: 'duty', labelKey: 'layerDuty', value: l.duty, color: LAYER_COLORS.duty },
    {
      key: 'log',
      labelKey: 'layerLogistics',
      value: l.brokerageAndInland,
      color: LAYER_COLORS.logistics,
    },
    {
      key: 'fees',
      labelKey: 'layerChannelFees',
      value: feesAndReturns,
      color: LAYER_COLORS.channelFees,
    },
    { key: 'cac', labelKey: 'layerCac', value: result.dtc.adCostPerUnit, color: LAYER_COLORS.cac },
  ];
  if (result.dtc.netProfitPerUnit >= 0) {
    segments.push({
      key: 'profit',
      labelKey: 'layerNetProfit',
      value: result.dtc.netProfitPerUnit,
      color: LAYER_COLORS.profit,
    });
  } else {
    segments.push({
      key: 'loss',
      labelKey: 'layerNetLoss',
      value: Math.abs(result.dtc.netProfitPerUnit),
      color: LAYER_COLORS.loss,
      isLoss: true,
    });
  }
  return segments;
}

function buildWholesaleSegments(result: LandedCostResult): ChartSegment[] {
  const l = result.layersPerSellableUnit;
  const segments: ChartSegment[] = [
    { key: 'fob', labelKey: 'layerFob', value: l.fobGoods, color: LAYER_COLORS.fob },
    { key: 'pkg', labelKey: 'layerPackaging', value: l.packaging, color: LAYER_COLORS.packaging },
    {
      key: 'frt',
      labelKey: 'layerFreightIns',
      value: l.freightAndInsurance,
      color: LAYER_COLORS.freightIns,
    },
    { key: 'duty', labelKey: 'layerDuty', value: l.duty, color: LAYER_COLORS.duty },
    {
      key: 'log',
      labelKey: 'layerLogistics',
      value: l.brokerageAndInland,
      color: LAYER_COLORS.logistics,
    },
    {
      key: 'fees',
      labelKey: 'layerChannelFees',
      value: result.wholesale.commissionPerUnit,
      color: LAYER_COLORS.channelFees,
    },
  ];
  if (result.wholesale.netProfitPerUnit >= 0) {
    segments.push({
      key: 'profit',
      labelKey: 'layerNetProfit',
      value: result.wholesale.netProfitPerUnit,
      color: LAYER_COLORS.profit,
    });
  } else {
    segments.push({
      key: 'loss',
      labelKey: 'layerNetLoss',
      value: Math.abs(result.wholesale.netProfitPerUnit),
      color: LAYER_COLORS.loss,
      isLoss: true,
    });
  }
  return segments;
}

function renderSvgBar(
  segments: ChartSegment[],
  maxTotal: number,
  y: number,
  barWidth: number,
  barHeight: number,
) {
  let cursor = 0;
  const nodes: Array<{ key: string; x: number; w: number; color: string; opacity: number }> = [];
  if (maxTotal <= 0) return nodes;
  for (const seg of segments) {
    if (seg.value <= 0) continue;
    const w = (seg.value / maxTotal) * barWidth;
    nodes.push({
      key: seg.key,
      x: cursor,
      w,
      color: seg.color,
      opacity: seg.isLoss ? 0.72 : 1,
    });
    cursor += w;
  }
  return nodes.map((node) => (
    <rect
      key={node.key}
      x={node.x}
      y={y}
      width={Math.max(node.w, 0.5)}
      height={barHeight}
      fill={node.color}
      fillOpacity={node.opacity}
    />
  ));
}

export default function App({ lang, ui, common }: AppProps) {
  const [currency, setCurrency] = useState<CurrencySymbol>(DEFAULT_LANDED_INPUT.currency);
  const [dutyBase, setDutyBase] = useState<DutyBase>(DEFAULT_LANDED_INPUT.dutyBase);
  const [wholesaleMode, setWholesaleMode] = useState<WholesaleMode>(
    DEFAULT_LANDED_INPUT.wholesaleMode,
  );
  const [form, setForm] = useState<FormState>(() => toFormState(DEFAULT_LANDED_INPUT));

  const update = (field: keyof FormState) => (value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const calculation = calculateLandedCost({
    currency,
    fxRate: parseField(form.fxRate),
    orderQuantity: parseField(form.orderQuantity),
    unitFobPrice: parseField(form.unitFobPrice),
    packagingPerUnit: parseField(form.packagingPerUnit),
    freightTotal: parseField(form.freightTotal),
    insuranceTotal: parseField(form.insuranceTotal),
    dutyBase,
    dutyPct: parseField(form.dutyPct),
    brokerageTotal: parseField(form.brokerageTotal),
    inlandFreightTotal: parseField(form.inlandFreightTotal),
    defectRatePct: parseField(form.defectRatePct),
    dtcPrice: parseField(form.dtcPrice),
    paymentFeePct: parseField(form.paymentFeePct),
    paymentFeeFixed: parseField(form.paymentFeeFixed),
    fulfillmentPerUnit: parseField(form.fulfillmentPerUnit),
    shippingSubsidyPerUnit: parseField(form.shippingSubsidyPerUnit),
    cacPerOrder: parseField(form.cacPerOrder),
    returnRatePct: parseField(form.returnRatePct),
    wholesaleMode,
    wholesalePrice: parseField(form.wholesalePrice),
    wholesaleMultiplier: parseField(form.wholesaleMultiplier),
    brokerCommissionPct: parseField(form.brokerCommissionPct),
    targetNetMarginPct: parseField(form.targetNetMarginPct),
  });

  const switchWholesaleMode = (nextMode: WholesaleMode) => {
    if (nextMode === wholesaleMode) return;
    if (calculation.ok) {
      if (nextMode === 'multiplier' && calculation.value.wholesale.priceMultiplier !== null) {
        setForm((prev) => ({
          ...prev,
          wholesaleMultiplier: String(
            Number(calculation.value.wholesale.priceMultiplier!.toFixed(2)),
          ),
        }));
      } else if (nextMode === 'price') {
        const dec = currency === '₫' ? 0 : 2;
        setForm((prev) => ({
          ...prev,
          wholesalePrice: String(Number(calculation.value.wholesale.grossPrice.toFixed(dec))),
        }));
      }
    }
    setWholesaleMode(nextMode);
  };

  const applyTargetDtc = () => {
    if (!calculation.ok || calculation.value.targetPricing.requiredDtcPrice === null) return;
    const dec = currency === '₫' ? 0 : 2;
    setForm((prev) => ({
      ...prev,
      dtcPrice: String(Number(calculation.value.targetPricing.requiredDtcPrice!.toFixed(dec))),
    }));
  };

  const applyTargetWholesale = () => {
    if (!calculation.ok || calculation.value.targetPricing.requiredWholesalePrice === null) return;
    const dec = currency === '₫' ? 0 : 2;
    setWholesaleMode('price');
    setForm((prev) => ({
      ...prev,
      wholesalePrice: String(
        Number(calculation.value.targetPricing.requiredWholesalePrice!.toFixed(dec)),
      ),
    }));
  };

  const reset = () => {
    setCurrency(DEFAULT_LANDED_INPUT.currency);
    setDutyBase(DEFAULT_LANDED_INPUT.dutyBase);
    setWholesaleMode(DEFAULT_LANDED_INPUT.wholesaleMode);
    setForm(toFormState(DEFAULT_LANDED_INPUT));
  };

  const formatMoney = (value: number) => {
    const decimals = currency === '₫' ? 0 : 2;
    const formatted = formatNumber(lang, Math.abs(value), {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
    const sign = value < 0 ? '−' : '';
    return currency === '₫' ? `${sign}${formatted}${currency}` : `${sign}${currency}${formatted}`;
  };

  const formatSignedMoney = (value: number) => {
    if (Math.abs(value) < 0.005) return formatMoney(0);
    return value > 0 ? `+${formatMoney(value)}` : formatMoney(value);
  };

  const formatPct = (pct: number) =>
    formatNumber(lang, pct / 100, {
      style: 'percent',
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });

  const formatQty = (value: number) =>
    formatNumber(lang, value, {
      minimumFractionDigits: Number.isInteger(value) ? 0 : 1,
      maximumFractionDigits: 1,
    });

  const formatMult = (value: number) =>
    `${formatNumber(lang, value, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}×`;

  const csv = calculation.ok ? buildLandedCostCsv(calculation.value, ui) : '';
  const summaryText = calculation.ok ? buildEconomicsSummary(calculation.value, ui) : '';

  const statusLabel = (() => {
    if (!calculation.ok) return '';
    const dtcLoss = calculation.value.dtc.isLoss;
    const wsLoss = calculation.value.wholesale.isLoss;
    if (dtcLoss && wsLoss) return ui.statusBothLoss;
    if (dtcLoss) return ui.statusDtcLoss;
    if (wsLoss) return ui.statusWholesaleLoss;
    return ui.statusProfitable;
  })();

  const dtcSegments = calculation.ok ? buildDtcSegments(calculation.value) : [];
  const wsSegments = calculation.ok ? buildWholesaleSegments(calculation.value) : [];
  const dtcStackTotal = dtcSegments.reduce((acc, s) => acc + Math.max(0, s.value), 0);
  const wsStackTotal = wsSegments.reduce((acc, s) => acc + Math.max(0, s.value), 0);
  const chartMaxTotal = Math.max(dtcStackTotal, wsStackTotal, 1);

  const SVG_BAR_WIDTH = 600;
  const SVG_BAR_HEIGHT = 28;

  const legendItems = calculation.ok
    ? [
        {
          key: 'fob',
          label: ui.layerFob,
          color: LAYER_COLORS.fob,
          value: calculation.value.layersPerSellableUnit.fobGoods,
        },
        {
          key: 'pkg',
          label: ui.layerPackaging,
          color: LAYER_COLORS.packaging,
          value: calculation.value.layersPerSellableUnit.packaging,
        },
        {
          key: 'frt',
          label: ui.layerFreightIns,
          color: LAYER_COLORS.freightIns,
          value: calculation.value.layersPerSellableUnit.freightAndInsurance,
        },
        {
          key: 'duty',
          label: ui.layerDuty,
          color: LAYER_COLORS.duty,
          value: calculation.value.layersPerSellableUnit.duty,
        },
        {
          key: 'log',
          label: ui.layerLogistics,
          color: LAYER_COLORS.logistics,
          value: calculation.value.layersPerSellableUnit.brokerageAndInland,
        },
        {
          key: 'fees',
          label: ui.layerChannelFees,
          color: LAYER_COLORS.channelFees,
          value:
            calculation.value.dtc.channelFeesPerUnit + calculation.value.dtc.returnReservePerUnit,
        },
        {
          key: 'cac',
          label: ui.layerCac,
          color: LAYER_COLORS.cac,
          value: calculation.value.dtc.adCostPerUnit,
        },
        {
          key: 'net',
          label: calculation.value.dtc.isLoss ? ui.layerNetLoss : ui.layerNetProfit,
          color: calculation.value.dtc.isLoss ? LAYER_COLORS.loss : LAYER_COLORS.profit,
          value: calculation.value.dtc.netProfitPerUnit,
        },
      ]
    : [];

  return (
    <div className="stack">
      <div className="split">
        <div className="stack">
          <h2>{ui.shipmentHeading}</h2>

          <div className="stack">
            <span className="meta">{ui.currencyLabel}</span>
            <div className="actions" role="group" aria-label={ui.currencyLabel}>
              {CURRENCY_OPTIONS.map((sym) => (
                <button
                  key={sym}
                  type="button"
                  className={currency === sym ? 'btn primary' : 'btn'}
                  aria-pressed={currency === sym}
                  onClick={() => setCurrency(sym)}
                >
                  {sym}
                </button>
              ))}
            </div>
          </div>

          <div className="pair">
            <label>
              {ui.fxRateLabel}
              <input
                type="number"
                min={0.0001}
                max={MAX_FX_RATE}
                step="any"
                value={form.fxRate}
                onChange={(e) => update('fxRate')(e.target.value)}
              />
            </label>
            <label>
              {ui.orderQuantityLabel}
              <input
                type="number"
                min={1}
                max={MAX_QTY}
                step={1}
                value={form.orderQuantity}
                onChange={(e) => update('orderQuantity')(e.target.value)}
              />
            </label>
          </div>
          <span className="meta">{ui.fxRateHint}</span>

          <div className="pair">
            <label>
              {ui.unitFobPriceLabel}
              <input
                type="number"
                min={0}
                max={MAX_MONEY}
                step="any"
                value={form.unitFobPrice}
                onChange={(e) => update('unitFobPrice')(e.target.value)}
              />
            </label>
            <label>
              {ui.packagingPerUnitLabel}
              <input
                type="number"
                min={0}
                max={MAX_MONEY}
                step="any"
                value={form.packagingPerUnit}
                onChange={(e) => update('packagingPerUnit')(e.target.value)}
              />
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.freightTotalLabel}
              <input
                type="number"
                min={0}
                max={MAX_MONEY}
                step="any"
                value={form.freightTotal}
                onChange={(e) => update('freightTotal')(e.target.value)}
              />
            </label>
            <label>
              {ui.insuranceTotalLabel}
              <input
                type="number"
                min={0}
                max={MAX_MONEY}
                step="any"
                value={form.insuranceTotal}
                onChange={(e) => update('insuranceTotal')(e.target.value)}
              />
            </label>
          </div>

          <div className="stack">
            <span className="meta">{ui.dutyBaseLabel}</span>
            <div className="actions" role="group" aria-label={ui.dutyBaseLabel}>
              <button
                type="button"
                className={dutyBase === 'fob' ? 'btn primary' : 'btn'}
                aria-pressed={dutyBase === 'fob'}
                onClick={() => setDutyBase('fob')}
              >
                {ui.dutyBaseFob}
              </button>
              <button
                type="button"
                className={dutyBase === 'cif' ? 'btn primary' : 'btn'}
                aria-pressed={dutyBase === 'cif'}
                onClick={() => setDutyBase('cif')}
              >
                {ui.dutyBaseCif}
              </button>
            </div>
            <span className="meta">
              {dutyBase === 'fob' ? ui.dutyBaseHintFob : ui.dutyBaseHintCif}
            </span>
          </div>

          <div className="pair">
            <label>
              {ui.dutyPctLabel}
              <input
                type="number"
                min={0}
                max={MAX_DUTY_PCT}
                step="any"
                value={form.dutyPct}
                onChange={(e) => update('dutyPct')(e.target.value)}
              />
            </label>
            <label>
              {ui.defectRatePctLabel}
              <input
                type="number"
                min={0}
                max={99.9}
                step="any"
                value={form.defectRatePct}
                onChange={(e) => update('defectRatePct')(e.target.value)}
              />
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.brokerageTotalLabel}
              <input
                type="number"
                min={0}
                max={MAX_MONEY}
                step="any"
                value={form.brokerageTotal}
                onChange={(e) => update('brokerageTotal')(e.target.value)}
              />
            </label>
            <label>
              {ui.inlandFreightTotalLabel}
              <input
                type="number"
                min={0}
                max={MAX_MONEY}
                step="any"
                value={form.inlandFreightTotal}
                onChange={(e) => update('inlandFreightTotal')(e.target.value)}
              />
            </label>
          </div>

          <h2>{ui.channelsHeading}</h2>
          <h3>{ui.dtcHeading}</h3>
          <div className="pair">
            <label>
              {ui.dtcPriceLabel}
              <input
                type="number"
                min={0.01}
                max={MAX_MONEY}
                step="any"
                value={form.dtcPrice}
                onChange={(e) => update('dtcPrice')(e.target.value)}
              />
            </label>
            <label>
              {ui.cacPerOrderLabel}
              <input
                type="number"
                min={0}
                max={MAX_MONEY}
                step="any"
                value={form.cacPerOrder}
                onChange={(e) => update('cacPerOrder')(e.target.value)}
              />
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.paymentFeePctLabel}
              <input
                type="number"
                min={0}
                max={99.9}
                step="any"
                value={form.paymentFeePct}
                onChange={(e) => update('paymentFeePct')(e.target.value)}
              />
            </label>
            <label>
              {ui.paymentFeeFixedLabel}
              <input
                type="number"
                min={0}
                max={MAX_MONEY}
                step="any"
                value={form.paymentFeeFixed}
                onChange={(e) => update('paymentFeeFixed')(e.target.value)}
              />
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.fulfillmentPerUnitLabel}
              <input
                type="number"
                min={0}
                max={MAX_MONEY}
                step="any"
                value={form.fulfillmentPerUnit}
                onChange={(e) => update('fulfillmentPerUnit')(e.target.value)}
              />
            </label>
            <label>
              {ui.shippingSubsidyPerUnitLabel}
              <input
                type="number"
                min={0}
                max={MAX_MONEY}
                step="any"
                value={form.shippingSubsidyPerUnit}
                onChange={(e) => update('shippingSubsidyPerUnit')(e.target.value)}
              />
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.returnRatePctLabel}
              <input
                type="number"
                min={0}
                max={99.9}
                step="any"
                value={form.returnRatePct}
                onChange={(e) => update('returnRatePct')(e.target.value)}
              />
            </label>
          </div>

          <h3>{ui.wholesaleHeading}</h3>
          <div className="stack">
            <span className="meta">{ui.wholesaleModeLabel}</span>
            <div className="actions" role="group" aria-label={ui.wholesaleModeLabel}>
              <button
                type="button"
                className={wholesaleMode === 'price' ? 'btn primary' : 'btn'}
                aria-pressed={wholesaleMode === 'price'}
                onClick={() => switchWholesaleMode('price')}
              >
                {ui.wholesaleModePrice}
              </button>
              <button
                type="button"
                className={wholesaleMode === 'multiplier' ? 'btn primary' : 'btn'}
                aria-pressed={wholesaleMode === 'multiplier'}
                onClick={() => switchWholesaleMode('multiplier')}
              >
                {ui.wholesaleModeMultiplier}
              </button>
            </div>
          </div>

          <div className="pair">
            {wholesaleMode === 'price' ? (
              <label>
                {ui.wholesalePriceLabel}
                <input
                  type="number"
                  min={0.01}
                  max={MAX_MONEY}
                  step="any"
                  value={form.wholesalePrice}
                  onChange={(e) => update('wholesalePrice')(e.target.value)}
                />
              </label>
            ) : (
              <label>
                {ui.wholesaleMultiplierLabel}
                <input
                  type="number"
                  min={0.01}
                  max={1000}
                  step="any"
                  value={form.wholesaleMultiplier}
                  onChange={(e) => update('wholesaleMultiplier')(e.target.value)}
                />
              </label>
            )}
            <label>
              {ui.brokerCommissionPctLabel}
              <input
                type="number"
                min={0}
                max={99.9}
                step="any"
                value={form.brokerCommissionPct}
                onChange={(e) => update('brokerCommissionPct')(e.target.value)}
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
            {calculation.ok && <span className="meta">{statusLabel}</span>}
          </div>

          {calculation.ok ? (
            <div className="stack" aria-live="polite">
              <div className="pair">
                <div className="stack">
                  <span className="meta">{ui.statLandedUnit}</span>
                  <span className="stat" dir="ltr">
                    {formatMoney(calculation.value.landedCostPerSellableUnit)}
                  </span>
                </div>
                <div className="stack">
                  <span className="meta">{ui.statTotalInvestment}</span>
                  <span className="stat" dir="ltr">
                    {formatMoney(calculation.value.totalShipmentInvestment)}
                  </span>
                </div>
              </div>

              <div className="pair">
                <div className="stack">
                  <span className="meta">{ui.statDtcGrossMargin}</span>
                  <span className="stat" dir="ltr">
                    {formatPct(calculation.value.dtc.grossMarginPct)}
                  </span>
                </div>
                <div className="stack">
                  <span className="meta">{ui.statDtcNetProfit}</span>
                  <span className="stat" dir="ltr">
                    {formatMoney(calculation.value.dtc.netProfitPerUnit)}
                  </span>
                  <span className="meta">
                    {ui.batchNetProfitSub}:{' '}
                    <strong dir="ltr">
                      {formatMoney(calculation.value.dtc.totalBatchNetProfit)}
                    </strong>
                  </span>
                </div>
              </div>

              <div className="stack">
                <div className="row">
                  <span className="meta">{ui.sellableUnitsLabel}</span>
                  <strong dir="ltr">
                    {formatQty(calculation.value.sellableUnits)} {ui.unitsSuffix}
                  </strong>
                </div>
                <div className="row">
                  <span className="meta">{ui.defectUnitsLabel}</span>
                  <strong dir="ltr">
                    {formatQty(calculation.value.defectUnits)} {ui.unitsSuffix}
                  </strong>
                </div>
                <div className="row">
                  <span className="meta">{ui.landedPerOrderedLabel}</span>
                  <strong dir="ltr">
                    {formatMoney(calculation.value.landedCostPerOrderedUnit)}
                  </strong>
                </div>
                <div className="row">
                  <span className="meta">{ui.defectCostLabel}</span>
                  <strong dir="ltr">
                    {formatSignedMoney(calculation.value.defectCostPerSellableUnit)}
                  </strong>
                </div>
                <div className="row">
                  <span className="meta">{ui.dutiableBaseLabel}</span>
                  <strong dir="ltr">{formatMoney(calculation.value.dutiableBase)}</strong>
                </div>
                <div className="row">
                  <span className="meta">{ui.dutyAmountLabel}</span>
                  <strong dir="ltr">{formatMoney(calculation.value.dutyTotal)}</strong>
                </div>
                <div className="row">
                  <span className="meta">{ui.retailDiscountLabel}</span>
                  <strong dir="ltr">{formatPct(calculation.value.retailDiscountPct)}</strong>
                </div>
              </div>

              <div className="stack">
                <h3>{ui.chartHeading}</h3>
                <div className="row">
                  <span className="meta">{ui.chartDtcLabel}</span>
                  <strong dir="ltr">{formatMoney(calculation.value.dtc.grossPrice)}</strong>
                </div>
                <svg
                  role="img"
                  aria-label={ui.chartAriaLabel}
                  viewBox={`0 0 ${SVG_BAR_WIDTH} 96`}
                  width="100%"
                  style={{
                    direction: 'ltr',
                    display: 'block',
                    maxWidth: '100%',
                    height: 'auto',
                  }}
                >
                  <rect
                    x={0}
                    y={6}
                    width={SVG_BAR_WIDTH}
                    height={SVG_BAR_HEIGHT}
                    rx={6}
                    fill="var(--bg, #f1f5f9)"
                  />
                  {renderSvgBar(dtcSegments, chartMaxTotal, 6, SVG_BAR_WIDTH, SVG_BAR_HEIGHT)}
                  <rect
                    x={0}
                    y={58}
                    width={SVG_BAR_WIDTH}
                    height={SVG_BAR_HEIGHT}
                    rx={6}
                    fill="var(--bg, #f1f5f9)"
                  />
                  {renderSvgBar(wsSegments, chartMaxTotal, 58, SVG_BAR_WIDTH, SVG_BAR_HEIGHT)}
                </svg>
                <div className="row">
                  <span className="meta">{ui.chartWholesaleLabel}</span>
                  <strong dir="ltr">{formatMoney(calculation.value.wholesale.grossPrice)}</strong>
                </div>

                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '0.5rem 0.9rem',
                    fontSize: '0.85rem',
                  }}
                >
                  {legendItems.map((item) => (
                    <span
                      key={item.key}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                    >
                      <span
                        aria-hidden="true"
                        style={{
                          width: '10px',
                          height: '10px',
                          borderRadius: '2px',
                          background: item.color,
                          display: 'inline-block',
                          flexShrink: 0,
                        }}
                      />
                      <span>{item.label}</span>
                      <strong dir="ltr">{formatMoney(item.value)}</strong>
                    </span>
                  ))}
                </div>
                {(calculation.value.dtc.isLoss || calculation.value.wholesale.isLoss) && (
                  <span className="meta">{ui.chartLossNote}</span>
                )}
              </div>

              <div className="stack">
                <h3>{ui.targetHeading}</h3>
                <div className="pair">
                  <label>
                    {ui.targetNetMarginLabel}
                    <input
                      type="number"
                      min={MIN_TARGET_MARGIN_PCT}
                      max={99.9}
                      step="any"
                      value={form.targetNetMarginPct}
                      onChange={(e) => update('targetNetMarginPct')(e.target.value)}
                    />
                  </label>
                </div>

                <div className="row">
                  <span className="meta">{ui.targetDtcPriceLabel}</span>
                  <span className="actions">
                    <strong dir="ltr">
                      {calculation.value.targetPricing.requiredDtcPrice === null
                        ? ui.notFeasible
                        : formatMoney(calculation.value.targetPricing.requiredDtcPrice)}
                    </strong>
                    <button
                      type="button"
                      className="btn"
                      disabled={calculation.value.targetPricing.requiredDtcPrice === null}
                      onClick={applyTargetDtc}
                    >
                      {ui.applyTargetDtc}
                    </button>
                  </span>
                </div>

                <div className="row">
                  <span className="meta">{ui.targetWholesalePriceLabel}</span>
                  <span className="actions">
                    <strong dir="ltr">
                      {calculation.value.targetPricing.requiredWholesalePrice === null
                        ? ui.notFeasible
                        : formatMoney(calculation.value.targetPricing.requiredWholesalePrice)}
                    </strong>
                    {calculation.value.targetPricing.requiredWholesaleMultiplier !== null && (
                      <span className="meta" dir="ltr">
                        ({formatMult(calculation.value.targetPricing.requiredWholesaleMultiplier)})
                      </span>
                    )}
                    <button
                      type="button"
                      className="btn"
                      disabled={calculation.value.targetPricing.requiredWholesalePrice === null}
                      onClick={applyTargetWholesale}
                    >
                      {ui.applyTargetWholesale}
                    </button>
                  </span>
                </div>
              </div>

              <div className="actions">
                <Download
                  common={common}
                  text={'\ufeff' + csv}
                  name="ecommerce-landed-cost.csv"
                  type="text/csv"
                />
                <Copy common={common} text={summaryText}>
                  {ui.copySummary}
                </Copy>
              </div>
            </div>
          ) : (
            <p role="alert">{ui[ERROR_KEYS[calculation.error]]}</p>
          )}
        </div>
      </div>

      {calculation.ok && (
        <>
          <div className="panel stack">
            <h2>{ui.comparisonHeading}</h2>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.metricCol}</th>
                    <th>{ui.dtcHeading}</th>
                    <th>{ui.wholesaleHeading}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>{ui.sellingPriceCol}</td>
                    <td dir="ltr">{formatMoney(calculation.value.dtc.grossPrice)}</td>
                    <td dir="ltr">{formatMoney(calculation.value.wholesale.grossPrice)}</td>
                  </tr>
                  <tr>
                    <td>{ui.returnReserveLabel}</td>
                    <td dir="ltr">{formatMoney(calculation.value.dtc.returnReservePerUnit)}</td>
                    <td dir="ltr">{formatMoney(calculation.value.wholesale.returnReservePerUnit)}</td>
                  </tr>
                  <tr>
                    <td>{ui.netRevenueCol}</td>
                    <td dir="ltr">{formatMoney(calculation.value.dtc.netRevenuePerUnit)}</td>
                    <td dir="ltr">{formatMoney(calculation.value.wholesale.netRevenuePerUnit)}</td>
                  </tr>
                  <tr>
                    <td>{ui.statLandedUnit}</td>
                    <td dir="ltr">{formatMoney(calculation.value.dtc.landedCostPerUnit)}</td>
                    <td dir="ltr">{formatMoney(calculation.value.wholesale.landedCostPerUnit)}</td>
                  </tr>
                  <tr>
                    <td>{ui.grossProfitUnitLabel}</td>
                    <td dir="ltr">{formatMoney(calculation.value.dtc.grossProfitPerUnit)}</td>
                    <td dir="ltr">{formatMoney(calculation.value.wholesale.grossProfitPerUnit)}</td>
                  </tr>
                  <tr>
                    <td>{ui.grossMarginLabel}</td>
                    <td dir="ltr">{formatPct(calculation.value.dtc.grossMarginPct)}</td>
                    <td dir="ltr">{formatPct(calculation.value.wholesale.grossMarginPct)}</td>
                  </tr>
                  <tr>
                    <td>{ui.markupLabel}</td>
                    <td dir="ltr">
                      {calculation.value.dtc.markupPct === null
                        ? ui.notFeasible
                        : formatPct(calculation.value.dtc.markupPct)}
                    </td>
                    <td dir="ltr">
                      {calculation.value.wholesale.markupPct === null
                        ? ui.notFeasible
                        : formatPct(calculation.value.wholesale.markupPct)}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.multiplierLabel}</td>
                    <td dir="ltr">
                      {calculation.value.dtc.priceMultiplier === null
                        ? ui.notFeasible
                        : formatMult(calculation.value.dtc.priceMultiplier)}
                    </td>
                    <td dir="ltr">
                      {calculation.value.wholesale.priceMultiplier === null
                        ? ui.notFeasible
                        : formatMult(calculation.value.wholesale.priceMultiplier)}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.channelFeesLabel}</td>
                    <td dir="ltr">{formatMoney(calculation.value.dtc.channelFeesPerUnit)}</td>
                    <td dir="ltr">{formatMoney(calculation.value.wholesale.channelFeesPerUnit)}</td>
                  </tr>
                  <tr>
                    <td>{ui.cacPerOrderLabel}</td>
                    <td dir="ltr">{formatMoney(calculation.value.dtc.adCostPerUnit)}</td>
                    <td dir="ltr">{formatMoney(calculation.value.wholesale.adCostPerUnit)}</td>
                  </tr>
                  <tr>
                    <td>
                      <strong>{ui.netProfitUnitLabel}</strong>
                    </td>
                    <td dir="ltr">
                      <strong>{formatMoney(calculation.value.dtc.netProfitPerUnit)}</strong>
                    </td>
                    <td dir="ltr">
                      <strong>{formatMoney(calculation.value.wholesale.netProfitPerUnit)}</strong>
                    </td>
                  </tr>
                  <tr>
                    <td>
                      <strong>{ui.netMarginLabel}</strong>
                    </td>
                    <td dir="ltr">
                      <strong>{formatPct(calculation.value.dtc.netMarginPct)}</strong>
                    </td>
                    <td dir="ltr">
                      <strong>{formatPct(calculation.value.wholesale.netMarginPct)}</strong>
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.batchRevenueLabel}</td>
                    <td dir="ltr">{formatMoney(calculation.value.dtc.totalBatchRevenue)}</td>
                    <td dir="ltr">{formatMoney(calculation.value.wholesale.totalBatchRevenue)}</td>
                  </tr>
                  <tr>
                    <td>
                      <strong>{ui.batchNetProfitLabel}</strong>
                    </td>
                    <td dir="ltr">
                      <strong>{formatMoney(calculation.value.dtc.totalBatchNetProfit)}</strong>
                    </td>
                    <td dir="ltr">
                      <strong>{formatMoney(calculation.value.wholesale.totalBatchNetProfit)}</strong>
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.batchRoiLabel}</td>
                    <td dir="ltr">
                      {calculation.value.dtc.batchRoiPct === null
                        ? ui.notFeasible
                        : formatPct(calculation.value.dtc.batchRoiPct)}
                    </td>
                    <td dir="ltr">
                      {calculation.value.wholesale.batchRoiPct === null
                        ? ui.notFeasible
                        : formatPct(calculation.value.wholesale.batchRoiPct)}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.breakEvenUnitsLabel}</td>
                    <td dir="ltr">
                      {calculation.value.dtc.breakEvenUnits === null
                        ? ui.notFeasible
                        : `${formatQty(Math.ceil(calculation.value.dtc.breakEvenUnits))} ${ui.unitsSuffix}`}
                    </td>
                    <td dir="ltr">
                      {calculation.value.wholesale.breakEvenUnits === null
                        ? ui.notFeasible
                        : `${formatQty(Math.ceil(calculation.value.wholesale.breakEvenUnits))} ${ui.unitsSuffix}`}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="panel stack">
            <h2>{ui.sensitivityHeading}</h2>
            <p className="meta">{ui.sensitivityNote}</p>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colFreightDelta}</th>
                    <th>{ui.colDutyRate}</th>
                    <th>{ui.statLandedUnit}</th>
                    <th>{ui.colCostDelta}</th>
                    <th>{ui.colDtcGrossMargin}</th>
                    <th>{ui.colDtcNetMargin}</th>
                  </tr>
                </thead>
                <tbody>
                  {calculation.value.sensitivity.map((cell) => {
                    const isBase = cell.freightDeltaPct === 0 && cell.dutyDeltaPts === 0;
                    const freightLabel =
                      cell.freightDeltaPct > 0
                        ? `+${formatPct(cell.freightDeltaPct)}`
                        : formatPct(cell.freightDeltaPct);
                    return (
                      <tr key={`${cell.freightDeltaPct}-${cell.dutyDeltaPts}`}>
                        <td dir="ltr">
                          {freightLabel}
                          {isBase ? ` (${ui.baseBadge})` : ''}
                        </td>
                        <td dir="ltr">{formatPct(cell.effectiveDutyPct)}</td>
                        <td dir="ltr">
                          {isBase ? (
                            <strong>{formatMoney(cell.landedCostPerUnit)}</strong>
                          ) : (
                            formatMoney(cell.landedCostPerUnit)
                          )}
                        </td>
                        <td dir="ltr">{formatSignedMoney(cell.landedCostDelta)}</td>
                        <td dir="ltr">{formatPct(cell.dtcGrossMarginPct)}</td>
                        <td dir="ltr">{formatPct(cell.dtcNetMarginPct)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
