import { useId, useMemo, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCalculator,
  IconCircleCheck,
  IconInfoCircle,
  IconRefresh,
  IconSparkles,
  IconTable,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  buildBreakEvenCurve,
  buildCsvReport,
  buildSummaryText,
  calculateUnitEconomics,
  CURRENCIES,
  CURRENCY_ORDER,
  DEFAULT_INPUT,
  DEFAULT_PRESET,
  PRESET_ORDER,
  PRESETS,
  validateInput,
  type CurrencyCode,
  type LtvMode,
  type PresetId,
  type ReportLabels,
  type UnitEconomicsInput,
  type UnitEconomicsResult,
  type WaterfallStep,
  type WaterfallStepId,
} from './unitEconomics';

const PRESET_LABEL_KEYS: Record<PresetId, string> = {
  'dtc-ecommerce': 'presetDtcEcommerce',
  'subscription-box': 'presetSubscriptionBox',
  'digital-saas': 'presetDigitalSaas',
};

const WF_SHORT_KEYS: Record<WaterfallStepId, string> = {
  grossPrice: 'wfGrossPrice',
  discount: 'wfDiscount',
  returns: 'wfReturns',
  netRevenue: 'wfNetRevenue',
  directCogs: 'wfDirectCogs',
  cm1: 'wfCm1',
  fulfillment: 'wfFulfillment',
  feesAndSupport: 'wfFeesAndSupport',
  cm2: 'wfCm2',
  cac: 'wfCac',
  cm3: 'wfCm3',
};

const WF_FULL_KEYS: Record<WaterfallStepId, string> = {
  grossPrice: 'wfFullGrossPrice',
  discount: 'wfFullDiscount',
  returns: 'wfFullReturns',
  netRevenue: 'wfFullNetRevenue',
  directCogs: 'wfFullDirectCogs',
  cm1: 'wfFullCm1',
  fulfillment: 'wfFullFulfillment',
  feesAndSupport: 'wfFullFeesAndSupport',
  cm2: 'wfFullCm2',
  cac: 'wfFullCac',
  cm3: 'wfFullCm3',
};

type NumericFieldKey = Exclude<keyof UnitEconomicsInput, 'ltvMode'>;

type FormState = Record<NumericFieldKey, string>;

function inputToForm(input: UnitEconomicsInput): FormState {
  return {
    sellingPrice: String(input.sellingPrice),
    discountPct: String(input.discountPct),
    returnRatePct: String(input.returnRatePct),
    cogs: String(input.cogs),
    inboundFreight: String(input.inboundFreight),
    outboundShipping: String(input.outboundShipping),
    packaging: String(input.packaging),
    paymentProcessingPct: String(input.paymentProcessingPct),
    paymentFixedFee: String(input.paymentFixedFee),
    marketplaceCommissionPct: String(input.marketplaceCommissionPct),
    variableSupport: String(input.variableSupport),
    cac: String(input.cac),
    monthlyFixedOverhead: String(input.monthlyFixedOverhead),
    monthlyUnits: String(input.monthlyUnits),
    expectedLifetimeOrders: String(input.expectedLifetimeOrders),
    monthlyChurnPct: String(input.monthlyChurnPct),
  };
}

function parseFinite(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return Number.NaN;
  return Number(trimmed);
}

function fmtMoney(
  lang: AppProps['lang'],
  value: number,
  currency: CurrencyCode,
  overrideDigits?: number,
): string {
  const digits = overrideDigits ?? CURRENCIES[currency].decimals;
  return formatNumber(lang, value, {
    style: 'currency',
    currency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function fmtMoneyCompact(
  lang: AppProps['lang'],
  value: number,
  currency: CurrencyCode,
): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  const sym = CURRENCIES[currency].symbol;
  if (abs >= 1_000_000_000) {
    return `${sign}${sym}${formatNumber(lang, abs / 1_000_000_000, { maximumFractionDigits: 1 })}B`;
  }
  if (abs >= 1_000_000) {
    return `${sign}${sym}${formatNumber(lang, abs / 1_000_000, { maximumFractionDigits: 1 })}M`;
  }
  if (abs >= 1_000) {
    return `${sign}${sym}${formatNumber(lang, abs / 1_000, { maximumFractionDigits: 1 })}k`;
  }
  return fmtMoney(lang, value, currency, 0);
}

function fmtPctExact(lang: AppProps['lang'], fraction: number, digits = 2): string {
  return formatNumber(lang, fraction, {
    style: 'percent',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function fmtInt(lang: AppProps['lang'], value: number): string {
  return formatNumber(lang, Math.round(value), { maximumFractionDigits: 0 });
}

function fmtDec(lang: AppProps['lang'], value: number, digits = 2): string {
  return formatNumber(lang, value, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function WaterfallChart({
  lang,
  result,
  currency,
  ui,
}: {
  lang: AppProps['lang'];
  result: UnitEconomicsResult;
  currency: CurrencyCode;
  ui: Record<string, string>;
}) {
  const [selectedId, setSelectedId] = useState<WaterfallStepId>('cm3');

  const steps: WaterfallStep[] = result.waterfall;
  const selectedStep = steps.find((s) => s.id === selectedId) ?? steps[steps.length - 1];

  const width = 760;
  const height = 290;
  const padLeft = 64;
  const padRight = 18;
  const padTop = 26;
  const padBottom = 56;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const yValues: number[] = [0];
  for (const s of steps) {
    yValues.push(s.startY, s.endY);
  }
  const rawMin = Math.min(...yValues);
  const rawMax = Math.max(...yValues);
  const span = Math.max(rawMax - rawMin, 1);
  const minY = rawMin < 0 ? rawMin - span * 0.12 : 0;
  const maxY = rawMax + span * 0.12;
  const rangeY = Math.max(maxY - minY, 1);

  const toY = (v: number) => padTop + ((maxY - v) / rangeY) * plotH;
  const zeroY = toY(0);

  const slotW = plotW / steps.length;
  const barW = Math.max(16, Math.min(44, slotW * 0.64));

  const gridCount = 4;
  const ticks: number[] = [];
  for (let i = 0; i <= gridCount; i++) {
    ticks.push(minY + (rangeY * i) / gridCount);
  }

  const barColor = (step: WaterfallStep): string => {
    if (step.kind === 'start') return '#2563eb';
    if (step.kind === 'subtotal') return step.value >= 0 ? '#0f766e' : '#dc2626';
    if (step.kind === 'final') return step.value >= 0 ? '#16a34a' : '#dc2626';
    return '#ea580c';
  };

  return (
    <div className="stack" style={{ gap: '0.6rem' }}>
      <div style={{ width: '100%', overflow: 'hidden' }}>
        <svg
          viewBox={`0 0 ${width} ${height}`}
          width="100%"
          role="img"
          aria-label={ui.waterfallAriaLabel}
          style={{
            display: 'block',
            maxWidth: '100%',
            height: 'auto',
            direction: 'ltr',
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {/* Grid lines */}
          {ticks.map((tick, idx) => {
            const y = toY(tick);
            return (
              <g key={idx}>
                <line
                  x1={padLeft}
                  x2={width - padRight}
                  y1={y}
                  y2={y}
                  stroke="currentColor"
                  strokeOpacity={0.12}
                  strokeDasharray="3 4"
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="11"
                  fill="currentColor"
                  fillOpacity={0.7}
                  style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
                >
                  {fmtMoneyCompact(lang, tick, currency)}
                </text>
              </g>
            );
          })}

          {/* Zero baseline */}
          <line
            x1={padLeft}
            x2={width - padRight}
            y1={zeroY}
            y2={zeroY}
            stroke="currentColor"
            strokeOpacity={0.55}
            strokeWidth={1.25}
          />

          {/* Connector lines */}
          {steps.map((step, i) => {
            if (i >= steps.length - 1) return null;
            const next = steps[i + 1];
            const x1 = padLeft + slotW * i + (slotW + barW) / 2;
            const x2 = padLeft + slotW * (i + 1) + (slotW - barW) / 2;
            const yConn = toY(next.kind === 'deduction' ? next.startY : step.endY);
            return (
              <line
                key={`c-${step.id}`}
                x1={x1}
                x2={x2}
                y1={yConn}
                y2={yConn}
                stroke="currentColor"
                strokeOpacity={0.28}
                strokeDasharray="2 3"
              />
            );
          })}

          {/* Bars */}
          {steps.map((step, i) => {
            const x = padLeft + slotW * i + (slotW - barW) / 2;
            const yTop = Math.min(toY(step.startY), toY(step.endY));
            const yBot = Math.max(toY(step.startY), toY(step.endY));
            const barH = Math.max(2, yBot - yTop);
            const isSelected = step.id === selectedStep.id;
            const fill = barColor(step);
            const cx = x + barW / 2;
            const labelValue =
              step.kind === 'deduction' && step.value === 0
                ? fmtMoneyCompact(lang, 0, currency)
                : fmtMoneyCompact(lang, step.value, currency);
            const valueY = step.value < 0 && step.kind !== 'deduction' ? yBot + 14 : yTop - 6;

            return (
              <g
                key={step.id}
                role="button"
                tabIndex={0}
                aria-label={`${ui[WF_FULL_KEYS[step.id]]}: ${fmtMoney(lang, step.value, currency)}`}
                onClick={() => setSelectedId(step.id)}
                onMouseEnter={() => setSelectedId(step.id)}
                onFocus={() => setSelectedId(step.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedId(step.id);
                  }
                }}
                style={{ cursor: 'pointer', outline: 'none' }}
              >
                <rect
                  x={x - 3}
                  y={padTop}
                  width={barW + 6}
                  height={plotH}
                  fill="currentColor"
                  fillOpacity={isSelected ? 0.06 : 0}
                  rx={4}
                />
                <rect
                  x={x}
                  y={yTop}
                  width={barW}
                  height={barH}
                  fill={fill}
                  fillOpacity={isSelected ? 1 : 0.82}
                  stroke={isSelected ? 'currentColor' : 'none'}
                  strokeWidth={isSelected ? 1.5 : 0}
                  rx={3}
                />
                <text
                  x={cx}
                  y={Math.max(13, Math.min(height - padBottom - 4, valueY))}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight={isSelected ? 700 : 600}
                  fill="currentColor"
                  fillOpacity={isSelected ? 1 : 0.78}
                  style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
                >
                  {labelValue}
                </text>
                <text
                  x={cx}
                  y={height - padBottom + 18}
                  textAnchor="middle"
                  fontSize="10.5"
                  fontWeight={step.kind === 'subtotal' || step.kind === 'final' || isSelected ? 700 : 500}
                  fill="currentColor"
                  fillOpacity={isSelected ? 1 : 0.8}
                >
                  {ui[WF_SHORT_KEYS[step.id]]}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Interactive inspector bar */}
      <div
        className="stat"
        style={{
          padding: '0.6rem 0.85rem',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.5rem',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.1rem' }}>
          <strong style={{ fontSize: '0.92rem' }}>{ui[WF_FULL_KEYS[selectedStep.id]]}</strong>
          <span className="meta">{ui.waterfallHint}</span>
        </div>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '0.85rem',
            alignItems: 'baseline',
            fontVariantNumeric: 'tabular-nums',
            direction: 'ltr',
          }}
        >
          <strong
            style={{
              fontSize: '1.05rem',
              color:
                selectedStep.kind === 'deduction'
                  ? '#c2410c'
                  : selectedStep.value >= 0
                    ? '#15803d'
                    : '#b91c1c',
            }}
          >
            {fmtMoney(lang, selectedStep.value, currency)}
          </strong>
          <span className="meta">
            {fmtPctExact(lang, selectedStep.pctOfGross, 1)} {ui.ofGrossPrice}
          </span>
          <span className="meta">
            {fmtPctExact(lang, selectedStep.pctOfNet, 1)} {ui.ofNetRev}
          </span>
        </div>
      </div>
    </div>
  );
}

function BreakEvenCurveChart({
  lang,
  result,
  currency,
  showPreCac,
  ui,
}: {
  lang: AppProps['lang'];
  result: UnitEconomicsResult;
  currency: CurrencyCode;
  showPreCac: boolean;
  ui: Record<string, string>;
}) {
  const { maxUnits, points } = useMemo(() => buildBreakEvenCurve(result, 40), [result]);
  const [inspectUnits, setInspectUnits] = useState<number | null>(null);

  const activeUnits = Math.min(
    maxUnits,
    Math.max(0, inspectUnits !== null ? inspectUnits : Math.round(result.monthlyUnits)),
  );
  const activeCm3Profit = activeUnits * result.cm3 - result.monthlyFixedOverhead;
  const activeCm2Profit = activeUnits * result.cm2 - result.monthlyFixedOverhead;

  const width = 760;
  const height = 285;
  const padLeft = 72;
  const padRight = 24;
  const padTop = 24;
  const padBottom = 46;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const yVals: number[] = [0, -result.monthlyFixedOverhead];
  for (const p of points) {
    yVals.push(p.profitCm3);
    if (showPreCac) yVals.push(p.profitCm2);
  }
  const rawMin = Math.min(...yVals);
  const rawMax = Math.max(...yVals);
  const span = Math.max(rawMax - rawMin, 100);
  const minY = rawMin - span * 0.08;
  const maxY = rawMax + span * 0.12;
  const rangeY = Math.max(maxY - minY, 1);

  const toX = (u: number) => padLeft + (u / maxUnits) * plotW;
  const toY = (v: number) => padTop + ((maxY - v) / rangeY) * plotH;
  const zeroY = toY(0);

  const cm3Path = points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(p.units).toFixed(1)} ${toY(p.profitCm3).toFixed(1)}`)
    .join(' ');
  const cm2Path = points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(p.units).toFixed(1)} ${toY(p.profitCm2).toFixed(1)}`)
    .join(' ');

  // Build shaded loss / profit polygons along CM3 line relative to $0
  const y0Start = toY(-result.monthlyFixedOverhead);
  const yEnd = toY(maxUnits * result.cm3 - result.monthlyFixedOverhead);
  const beExact = result.breakEvenUnitsExact;
  const beInRange = beExact !== null && beExact >= 0 && beExact <= maxUnits;

  let lossPoly = '';
  let profitPoly = '';
  if (beInRange && beExact !== null) {
    const beX = toX(beExact);
    if (result.monthlyFixedOverhead > 0) {
      lossPoly = `${toX(0).toFixed(1)},${zeroY.toFixed(1)} ${toX(0).toFixed(1)},${y0Start.toFixed(1)} ${beX.toFixed(1)},${zeroY.toFixed(1)}`;
    }
    profitPoly = `${beX.toFixed(1)},${zeroY.toFixed(1)} ${toX(maxUnits).toFixed(1)},${yEnd.toFixed(1)} ${toX(maxUnits).toFixed(1)},${zeroY.toFixed(1)}`;
  } else if (result.cm3 < 0) {
    lossPoly = `${toX(0).toFixed(1)},${zeroY.toFixed(1)} ${toX(0).toFixed(1)},${y0Start.toFixed(1)} ${toX(maxUnits).toFixed(1)},${yEnd.toFixed(1)} ${toX(maxUnits).toFixed(1)},${zeroY.toFixed(1)}`;
  } else if (result.cm3 >= 0 && result.monthlyFixedOverhead === 0) {
    profitPoly = `${toX(0).toFixed(1)},${zeroY.toFixed(1)} ${toX(maxUnits).toFixed(1)},${yEnd.toFixed(1)} ${toX(maxUnits).toFixed(1)},${zeroY.toFixed(1)}`;
  }

  const xTicks: number[] = [];
  for (let i = 0; i <= 5; i++) {
    xTicks.push(Math.round((maxUnits * i) / 5));
  }
  const yTicks: number[] = [];
  for (let i = 0; i <= 4; i++) {
    yTicks.push(minY + (rangeY * i) / 4);
  }

  const currentInRange = result.monthlyUnits >= 0 && result.monthlyUnits <= maxUnits;
  const currentX = toX(Math.min(maxUnits, Math.max(0, result.monthlyUnits)));
  const currentY = toY(result.monthlyOperatingProfit);

  const inspectX = toX(activeUnits);
  const inspectY = toY(activeCm3Profit);

  return (
    <div className="stack" style={{ gap: '0.6rem' }}>
      <div style={{ width: '100%', overflow: 'hidden' }}>
        <svg
          viewBox={`0 0 ${width} ${height}`}
          width="100%"
          role="img"
          aria-label={ui.curveAriaLabel}
          style={{
            display: 'block',
            maxWidth: '100%',
            height: 'auto',
            direction: 'ltr',
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {/* Profit / loss shaded regions */}
          {lossPoly && <polygon points={lossPoly} fill="#dc2626" fillOpacity={0.11} />}
          {profitPoly && <polygon points={profitPoly} fill="#16a34a" fillOpacity={0.12} />}

          {/* Horizontal grid */}
          {yTicks.map((tick, idx) => {
            const y = toY(tick);
            return (
              <g key={idx}>
                <line
                  x1={padLeft}
                  x2={width - padRight}
                  y1={y}
                  y2={y}
                  stroke="currentColor"
                  strokeOpacity={0.12}
                  strokeDasharray="3 4"
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="11"
                  fill="currentColor"
                  fillOpacity={0.72}
                  style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
                >
                  {fmtMoneyCompact(lang, tick, currency)}
                </text>
              </g>
            );
          })}

          {/* Vertical grid + X ticks */}
          {xTicks.map((tick, idx) => {
            const x = toX(tick);
            return (
              <g key={idx}>
                <line
                  x1={x}
                  x2={x}
                  y1={padTop}
                  y2={height - padBottom}
                  stroke="currentColor"
                  strokeOpacity={0.08}
                />
                <text
                  x={x}
                  y={height - padBottom + 18}
                  textAnchor="middle"
                  fontSize="11"
                  fill="currentColor"
                  fillOpacity={0.72}
                  style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
                >
                  {fmtInt(lang, tick)}
                </text>
              </g>
            );
          })}

          {/* X-axis label */}
          <text
            x={padLeft + plotW / 2}
            y={height - 8}
            textAnchor="middle"
            fontSize="11.5"
            fill="currentColor"
            fillOpacity={0.75}
          >
            {ui.curveXAxisLabel}
          </text>

          {/* Bold $0 break-even axis */}
          {zeroY >= padTop && zeroY <= height - padBottom && (
            <g>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={zeroY}
                y2={zeroY}
                stroke="currentColor"
                strokeOpacity={0.65}
                strokeWidth={1.6}
                strokeDasharray="5 3"
              />
              <text
                x={width - padRight - 4}
                y={zeroY - 5}
                textAnchor="end"
                fontSize="10.5"
                fontWeight={600}
                fill="currentColor"
                fillOpacity={0.72}
              >
                {ui.curveZeroLine}
              </text>
            </g>
          )}

          {/* Optional pre-CAC CM2 curve */}
          {showPreCac && (
            <path
              d={cm2Path}
              fill="none"
              stroke="#0f766e"
              strokeWidth={2}
              strokeDasharray="6 4"
            />
          )}

          {/* Primary CM3 operating profit line */}
          <path d={cm3Path} fill="none" stroke="#2563eb" strokeWidth={2.75} />

          {/* Vertical inspection guide */}
          <line
            x1={inspectX}
            x2={inspectX}
            y1={padTop}
            y2={height - padBottom}
            stroke="#2563eb"
            strokeOpacity={0.35}
            strokeDasharray="2 3"
          />

          {/* Break-even marker */}
          {beInRange && result.breakEvenUnits !== null && beExact !== null && (
            <g>
              <line
                x1={toX(beExact)}
                x2={toX(beExact)}
                y1={zeroY}
                y2={height - padBottom}
                stroke="#16a34a"
                strokeOpacity={0.5}
                strokeDasharray="3 3"
              />
              <circle
                cx={toX(beExact)}
                cy={zeroY}
                r={5.5}
                fill="#16a34a"
                stroke="#ffffff"
                strokeWidth={2}
              />
              <text
                x={Math.min(width - padRight - 36, Math.max(padLeft + 36, toX(beExact)))}
                y={Math.max(padTop + 14, zeroY - 12)}
                textAnchor="middle"
                fontSize="11"
                fontWeight={700}
                fill="#15803d"
                style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
              >
                {ui.curveBreakEvenTag}: {fmtInt(lang, result.breakEvenUnits)}
              </text>
            </g>
          )}

          {/* Current monthly volume dot */}
          {currentInRange && (
            <g>
              <circle
                cx={currentX}
                cy={currentY}
                r={5.5}
                fill={result.monthlyOperatingProfit >= 0 ? '#2563eb' : '#dc2626'}
                stroke="#ffffff"
                strokeWidth={2}
              />
            </g>
          )}

          {/* Active scrubbed inspection dot */}
          <circle
            cx={inspectX}
            cy={inspectY}
            r={4.5}
            fill="#1d4ed8"
            stroke="#ffffff"
            strokeWidth={1.5}
          />
        </svg>
      </div>

      {/* Scrub slider + readout */}
      <div className="stack" style={{ gap: '0.45rem' }}>
        <label className="range" style={{ margin: 0 }}>
          <span className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="meta">{ui.curveInspectLabel}</span>
            <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
              {fmtInt(lang, activeUnits)} {ui.unitSuffix}
            </strong>
          </span>
          <input
            type="range"
            aria-label={ui.curveInspectLabel}
            min={0}
            max={maxUnits}
            step={Math.max(1, Math.round(maxUnits / 200))}
            value={activeUnits}
            onChange={(e) => setInspectUnits(Number(e.target.value))}
          />
        </label>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
            gap: '0.5rem',
          }}
        >
          <div className="stat" style={{ padding: '0.5rem 0.7rem' }}>
            <span className="meta">{ui.curveCm3Profit}</span>
            <strong
              style={{
                display: 'block',
                direction: 'ltr',
                fontVariantNumeric: 'tabular-nums',
                color: activeCm3Profit >= 0 ? '#15803d' : '#b91c1c',
              }}
            >
              {fmtMoney(lang, activeCm3Profit, currency, CURRENCIES[currency].decimals)}
            </strong>
          </div>
          {showPreCac && (
            <div className="stat" style={{ padding: '0.5rem 0.7rem' }}>
              <span className="meta">{ui.curveCm2Profit}</span>
              <strong
                style={{
                  display: 'block',
                  direction: 'ltr',
                  fontVariantNumeric: 'tabular-nums',
                  color: activeCm2Profit >= 0 ? '#0f766e' : '#b91c1c',
                }}
              >
                {fmtMoney(lang, activeCm2Profit, currency, CURRENCIES[currency].decimals)}
              </strong>
            </div>
          )}
          <div className="stat" style={{ padding: '0.5rem 0.7rem' }}>
            <span className="meta">{ui.curveFixedLine}</span>
            <strong style={{ display: 'block', direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
              {fmtMoney(lang, result.monthlyFixedOverhead, currency, CURRENCIES[currency].decimals)}
            </strong>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const formId = useId();

  const [activePreset, setActivePreset] = useState<PresetId>(DEFAULT_PRESET);
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [ltvMode, setLtvMode] = useState<LtvMode>(DEFAULT_INPUT.ltvMode);
  const [form, setForm] = useState<FormState>(() => inputToForm(DEFAULT_INPUT));
  const [showPreCacCurve, setShowPreCacCurve] = useState<boolean>(true);

  const parsedInput = useMemo<UnitEconomicsInput>(
    () => ({
      sellingPrice: parseFinite(form.sellingPrice),
      discountPct: parseFinite(form.discountPct),
      returnRatePct: parseFinite(form.returnRatePct),
      cogs: parseFinite(form.cogs),
      inboundFreight: parseFinite(form.inboundFreight),
      outboundShipping: parseFinite(form.outboundShipping),
      packaging: parseFinite(form.packaging),
      paymentProcessingPct: parseFinite(form.paymentProcessingPct),
      paymentFixedFee: parseFinite(form.paymentFixedFee),
      marketplaceCommissionPct: parseFinite(form.marketplaceCommissionPct),
      variableSupport: parseFinite(form.variableSupport),
      cac: parseFinite(form.cac),
      monthlyFixedOverhead: parseFinite(form.monthlyFixedOverhead),
      monthlyUnits: parseFinite(form.monthlyUnits),
      ltvMode,
      expectedLifetimeOrders: parseFinite(form.expectedLifetimeOrders),
      monthlyChurnPct: parseFinite(form.monthlyChurnPct),
    }),
    [form, ltvMode],
  );

  const validation = useMemo(() => validateInput(parsedInput), [parsedInput]);

  const result = useMemo<UnitEconomicsResult | null>(() => {
    if (!validation.valid) return null;
    return calculateUnitEconomics(parsedInput);
  }, [parsedInput, validation.valid]);

  const reportLabels = useMemo<ReportLabels>(
    () => ({
      title: ui.reportTitle,
      colLineItem: ui.colLineItem,
      colPerUnit: ui.colPerUnit,
      colPctNet: ui.colPctNet,
      colMonthly: ui.colMonthly,
      grossPrice: ui.rowGrossPrice,
      discount: ui.rowDiscount,
      returns: ui.rowReturns,
      netRevenue: ui.rowNetRevenue,
      cogs: ui.rowCogs,
      inboundFreight: ui.rowInboundFreight,
      cm1: ui.rowCm1,
      outboundShipping: ui.rowOutboundShipping,
      packaging: ui.rowPackaging,
      paymentFees: ui.rowPaymentFees,
      marketplaceCommission: ui.rowMarketplaceCommission,
      variableSupport: ui.rowVariableSupport,
      cm2: ui.rowCm2,
      cac: ui.rowCac,
      cm3: ui.rowCm3,
      monthlyFixedOverhead: ui.rowFixedOverhead,
      monthlyOperatingProfit: ui.rowOperatingProfit,
      breakEvenUnits: ui.kpiBreakEvenUnits,
      breakEvenNetRevenue: ui.kpiBreakEvenRevenue,
      breakEvenUnitsPreCac: ui.preCacBreakEvenPrefix,
      expectedLifetimeOrders: ui.expectedLifetimeOrdersLabel,
      grossProfitLtv: ui.kpiLtvGross,
      contributionLtv: ui.kpiLtvContribution,
      netLifetimeProfit: ui.kpiNetLifetimeProfit,
      ltvToCac: ui.kpiLtvCac,
      cacPaybackOrders: ui.kpiCacPayback,
      notApplicable: ui.reportNotApplicable,
      unitsLabel: ui.unitSuffix,
    }),
    [ui],
  );

  const summaryText = useMemo(
    () => (result ? buildSummaryText(result, currency, reportLabels) : ''),
    [result, currency, reportLabels],
  );

  const csvText = useMemo(
    () => (result ? buildCsvReport(result, currency, reportLabels) : ''),
    [result, currency, reportLabels],
  );

  const applyPreset = (presetId: PresetId) => {
    const preset = PRESETS[presetId];
    setActivePreset(presetId);
    setLtvMode(preset.ltvMode);
    setForm(inputToForm(preset));
  };

  const setField = (key: NumericFieldKey, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const renderNumericField = (
    key: NumericFieldKey,
    label: string,
    step = 'any',
    min = '0',
  ) => {
    const id = `${formId}-${key}`;
    return (
      <label htmlFor={id} className="stack" style={{ gap: '0.25rem', minWidth: 0 }}>
        <span className="meta" style={{ fontWeight: 600 }}>
          {label}
        </span>
        <input
          id={id}
          type="number"
          inputMode="decimal"
          step={step}
          min={min}
          value={form[key]}
          onChange={(e) => setField(key, e.target.value)}
          style={{ width: '100%', minWidth: 0, fontVariantNumeric: 'tabular-nums' }}
        />
      </label>
    );
  };

  const healthMeta = useMemo(() => {
    if (!result) return null;
    if (!result.unitProfitablePreCac) {
      return { label: ui.healthPreCacLoss, color: '#b91c1c', ok: false };
    }
    if (!result.unitProfitablePostCac) {
      return { label: ui.healthUnprofitable, color: '#b91c1c', ok: false };
    }
    if (result.ltvToCacContribution !== null && result.ltvToCacContribution < 3) {
      return { label: ui.healthTight, color: '#b45309', ok: false };
    }
    return { label: ui.healthHealthy, color: '#15803d', ok: true };
  }, [result, ui]);

  const tableRows = useMemo(() => {
    if (!result) return [];
    const safePct = (val: number) => (result.netRevenue > 0 ? val / result.netRevenue : 0);
    return [
      { key: 'gross', label: ui.rowGrossPrice, unit: result.sellingPrice, pct: safePct(result.sellingPrice), monthly: result.monthlyGrossRevenue, strong: false },
      { key: 'disc', label: ui.rowDiscount, unit: -result.discountAmount, pct: safePct(-result.discountAmount), monthly: -result.discountAmount * result.monthlyUnits, strong: false },
      { key: 'ret', label: ui.rowReturns, unit: -result.returnAllowance, pct: safePct(-result.returnAllowance), monthly: -result.returnAllowance * result.monthlyUnits, strong: false },
      { key: 'net', label: ui.rowNetRevenue, unit: result.netRevenue, pct: 1, monthly: result.monthlyNetRevenue, strong: true },
      { key: 'cogs', label: ui.rowCogs, unit: -result.cogs, pct: safePct(-result.cogs), monthly: -result.cogs * result.monthlyUnits, strong: false },
      { key: 'inb', label: ui.rowInboundFreight, unit: -result.inboundFreight, pct: safePct(-result.inboundFreight), monthly: -result.inboundFreight * result.monthlyUnits, strong: false },
      { key: 'cm1', label: ui.rowCm1, unit: result.cm1, pct: result.cm1MarginFraction, monthly: result.monthlyGrossProfit, strong: true },
      { key: 'ship', label: ui.rowOutboundShipping, unit: -result.outboundShipping, pct: safePct(-result.outboundShipping), monthly: -result.outboundShipping * result.monthlyUnits, strong: false },
      { key: 'pack', label: ui.rowPackaging, unit: -result.packaging, pct: safePct(-result.packaging), monthly: -result.packaging * result.monthlyUnits, strong: false },
      { key: 'pay', label: ui.rowPaymentFees, unit: -result.totalPaymentFees, pct: safePct(-result.totalPaymentFees), monthly: -result.totalPaymentFees * result.monthlyUnits, strong: false },
      { key: 'mkt', label: ui.rowMarketplaceCommission, unit: -result.marketplaceCommission, pct: safePct(-result.marketplaceCommission), monthly: -result.marketplaceCommission * result.monthlyUnits, strong: false },
      { key: 'sup', label: ui.rowVariableSupport, unit: -result.variableSupport, pct: safePct(-result.variableSupport), monthly: -result.variableSupport * result.monthlyUnits, strong: false },
      { key: 'cm2', label: ui.rowCm2, unit: result.cm2, pct: result.cm2MarginFraction, monthly: result.monthlyCm2, strong: true },
      { key: 'cac', label: ui.rowCac, unit: -result.cac, pct: safePct(-result.cac), monthly: -result.cac * result.monthlyUnits, strong: false },
      { key: 'cm3', label: ui.rowCm3, unit: result.cm3, pct: result.cm3MarginFraction, monthly: result.monthlyCm3, strong: true },
      { key: 'ovh', label: ui.rowFixedOverhead, unit: null, pct: null, monthly: -result.monthlyFixedOverhead, strong: false },
      { key: 'op', label: ui.rowOperatingProfit, unit: null, pct: null, monthly: result.monthlyOperatingProfit, strong: true },
    ];
  }, [result, ui]);

  return (
    <div dir={dir} className="stack" style={{ gap: '1.1rem' }}>
      {/* Top preset & currency bar */}
      <section className="panel stack" style={{ gap: '0.75rem' }}>
        <div
          className="row"
          style={{
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.65rem',
          }}
        >
          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }} role="group" aria-label={ui.presetSectionLabel}>
            <span
              className="meta"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontWeight: 600 }}
            >
              <IconSparkles size={16} aria-hidden />
              {ui.presetSectionLabel}:
            </span>
            {PRESET_ORDER.map((presetId) => (
              <button
                key={presetId}
                type="button"
                className={`btn ${activePreset === presetId ? 'primary' : ''}`}
                aria-pressed={activePreset === presetId}
                onClick={() => applyPreset(presetId)}
              >
                {ui[PRESET_LABEL_KEYS[presetId]]}
              </button>
            ))}
          </div>

          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <span className="meta" style={{ fontWeight: 600 }}>
                {ui.currencyLabel}
              </span>
              <select
                aria-label={ui.currencyLabel}
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              >
                {CURRENCY_ORDER.map((code) => (
                  <option key={code} value={code}>
                    {code} ({CURRENCIES[code].symbol})
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="btn"
              onClick={() => applyPreset(activePreset)}
            >
              <IconRefresh size={16} aria-hidden />
              {ui.resetDefaults}
            </button>
          </div>
        </div>
      </section>

      {/* Main split workbench */}
      <div className="split" style={{ alignItems: 'start' }}>
        {/* Left: Input controls */}
        <section className="panel stack" style={{ gap: '0.9rem' }}>
          <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
            <IconAdjustments size={19} aria-hidden />
            {ui.inputsHeading}
          </h2>

          {/* Revenue */}
          <div className="stack" style={{ gap: '0.5rem' }}>
            <strong style={{ fontSize: '0.9rem' }}>{ui.groupRevenue}</strong>
            {renderNumericField('sellingPrice', ui.sellingPriceLabel, '0.01', '0.01')}
            <div className="pair">
              {renderNumericField('discountPct', ui.discountPctLabel, '0.1', '0')}
              {renderNumericField('returnRatePct', ui.returnRatePctLabel, '0.1', '0')}
            </div>
          </div>

          {/* Direct product costs */}
          <div className="stack" style={{ gap: '0.5rem' }}>
            <strong style={{ fontSize: '0.9rem' }}>{ui.groupDirectCosts}</strong>
            <div className="pair">
              {renderNumericField('cogs', ui.cogsLabel, '0.01', '0')}
              {renderNumericField('inboundFreight', ui.inboundFreightLabel, '0.01', '0')}
            </div>
          </div>

          {/* Fulfillment & Fees */}
          <div className="stack" style={{ gap: '0.5rem' }}>
            <strong style={{ fontSize: '0.9rem' }}>{ui.groupFulfillmentFees}</strong>
            <div className="pair">
              {renderNumericField('outboundShipping', ui.outboundShippingLabel, '0.01', '0')}
              {renderNumericField('packaging', ui.packagingLabel, '0.01', '0')}
            </div>
            <div className="pair">
              {renderNumericField('paymentProcessingPct', ui.paymentProcessingPctLabel, '0.1', '0')}
              {renderNumericField('paymentFixedFee', ui.paymentFixedFeeLabel, '0.01', '0')}
            </div>
            <div className="pair">
              {renderNumericField('marketplaceCommissionPct', ui.marketplaceCommissionPctLabel, '0.1', '0')}
              {renderNumericField('variableSupport', ui.variableSupportLabel, '0.01', '0')}
            </div>
          </div>

          {/* Acquisition & Overhead */}
          <div className="stack" style={{ gap: '0.5rem' }}>
            <strong style={{ fontSize: '0.9rem' }}>{ui.groupAcquisition}</strong>
            <div className="pair">
              {renderNumericField('cac', ui.cacLabel, '0.01', '0')}
              {renderNumericField('monthlyFixedOverhead', ui.monthlyFixedOverheadLabel, '1', '0')}
            </div>
            {renderNumericField('monthlyUnits', ui.monthlyUnitsLabel, '1', '0')}
          </div>

          {/* Retention & LTV */}
          <div className="stack" style={{ gap: '0.5rem' }}>
            <strong style={{ fontSize: '0.9rem' }}>{ui.groupRetention}</strong>
            <div className="actions" style={{ gap: '0.35rem', flexWrap: 'wrap' }} role="tablist" aria-label={ui.ltvModeLabel}>
              <button
                type="button"
                role="tab"
                aria-selected={ltvMode === 'repeats'}
                className={`btn ${ltvMode === 'repeats' ? 'primary' : ''}`}
                onClick={() => setLtvMode('repeats')}
              >
                {ui.ltvModeRepeats}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={ltvMode === 'churn'}
                className={`btn ${ltvMode === 'churn' ? 'primary' : ''}`}
                onClick={() => setLtvMode('churn')}
              >
                {ui.ltvModeChurn}
              </button>
            </div>
            {ltvMode === 'repeats'
              ? renderNumericField('expectedLifetimeOrders', ui.expectedLifetimeOrdersLabel, '0.1', '1')
              : renderNumericField('monthlyChurnPct', ui.monthlyChurnPctLabel, '0.1', '0.1')}
            {ltvMode === 'churn' && (
              <p className="meta" style={{ margin: 0 }}>
                {ui.churnNote}
              </p>
            )}
          </div>

          <p className="meta" style={{ margin: 0, display: 'flex', gap: '0.35rem', alignItems: 'flex-start' }}>
            <IconInfoCircle size={15} aria-hidden style={{ flexShrink: 0, marginTop: '0.15rem' }} />
            <span>{ui.formulaNote}</span>
          </p>
        </section>

        {/* Right: KPIs & Charts */}
        <div className="stack" style={{ gap: '1rem', minWidth: 0 }}>
          {!validation.valid && (
            <section className="panel stack" role="alert" style={{ borderColor: '#dc2626' }}>
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', color: '#b91c1c' }}>
                <IconAlertTriangle size={18} aria-hidden />
                {ui.validationHeading}
              </strong>
              <ul style={{ margin: 0, paddingInlineStart: '1.2rem' }}>
                {validation.errors.map((errKey) => (
                  <li key={errKey}>{ui[errKey]}</li>
                ))}
              </ul>
            </section>
          )}

          {result && healthMeta && (
            <>
              {/* Status & Export actions */}
              <section className="panel stack" style={{ gap: '0.85rem' }}>
                <div
                  className="row"
                  style={{
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '0.6rem',
                  }}
                >
                  <strong
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      color: healthMeta.color,
                    }}
                  >
                    {healthMeta.ok ? (
                      <IconCircleCheck size={19} aria-hidden />
                    ) : (
                      <IconAlertTriangle size={19} aria-hidden />
                    )}
                    {healthMeta.label}
                  </strong>
                  <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
                    <Copy text={summaryText} common={common}>
                      {ui.exportSummaryButton}
                    </Copy>
                    <Download
                      common={common}
                      text={csvText}
                      name="unit-economics-report.csv"
                      type="text/csv"
                    />
                  </div>
                </div>

                {/* Tier 1: Per-unit CM1 / CM2 / CM3 KPIs */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                    gap: '0.6rem',
                  }}
                >
                  <div className="stat" style={{ padding: '0.65rem 0.8rem' }}>
                    <span className="meta">{ui.kpiNetRevenue}</span>
                    <strong style={{ display: 'block', fontSize: '1.2rem', direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {fmtMoney(lang, result.netRevenue, currency)}
                    </strong>
                    <span className="meta" style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {formatPercent(lang, result.sellingPrice > 0 ? result.netRevenue / result.sellingPrice : 0)} {ui.ofGrossPrice}
                    </span>
                  </div>

                  <div className="stat" style={{ padding: '0.65rem 0.8rem' }}>
                    <span className="meta">{ui.kpiGrossProfit}</span>
                    <strong style={{ display: 'block', fontSize: '1.2rem', direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {fmtMoney(lang, result.grossProfit, currency)}
                    </strong>
                    <span className="meta" style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {fmtPctExact(lang, result.grossMarginFraction, 2)} {ui.marginSuffix}
                    </span>
                  </div>

                  <div className="stat" style={{ padding: '0.65rem 0.8rem' }}>
                    <span className="meta">{ui.kpiCm2}</span>
                    <strong style={{ display: 'block', fontSize: '1.2rem', direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {fmtMoney(lang, result.cm2, currency)}
                    </strong>
                    <span className="meta" style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {fmtPctExact(lang, result.cm2MarginFraction, 2)} {ui.marginSuffix}
                    </span>
                  </div>

                  <div className="stat" style={{ padding: '0.65rem 0.8rem' }}>
                    <span className="meta">{ui.kpiCm3}</span>
                    <strong
                      style={{
                        display: 'block',
                        fontSize: '1.2rem',
                        direction: 'ltr',
                        fontVariantNumeric: 'tabular-nums',
                        color: result.cm3 >= 0 ? '#15803d' : '#b91c1c',
                      }}
                    >
                      {fmtMoney(lang, result.cm3, currency)}
                    </strong>
                    <span className="meta" style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {fmtPctExact(lang, result.cm3MarginFraction, 2)} {ui.marginSuffix}
                    </span>
                  </div>
                </div>

                {/* Tier 2: Break-Even & Monthly Operating Profit */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
                    gap: '0.6rem',
                  }}
                >
                  <div className="stat" style={{ padding: '0.65rem 0.8rem' }}>
                    <span className="meta">{ui.kpiBreakEvenUnits}</span>
                    <strong style={{ display: 'block', fontSize: '1.1rem', direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {result.breakEvenUnits !== null
                        ? `${fmtInt(lang, result.breakEvenUnits)} ${ui.unitSuffix}`
                        : ui.cannotBreakEven}
                    </strong>
                    <span className="meta" style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {ui.preCacBreakEvenPrefix}{' '}
                      {result.breakEvenUnitsPreCac !== null
                        ? `${fmtInt(lang, result.breakEvenUnitsPreCac)} ${ui.unitSuffix}`
                        : ui.neverPaysBack}
                    </span>
                  </div>

                  <div className="stat" style={{ padding: '0.65rem 0.8rem' }}>
                    <span className="meta">{ui.kpiBreakEvenRevenue}</span>
                    <strong style={{ display: 'block', fontSize: '1.1rem', direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {result.breakEvenNetRevenue !== null
                        ? fmtMoney(lang, result.breakEvenNetRevenue, currency)
                        : ui.cannotBreakEven}
                    </strong>
                    {result.aboveBreakEven !== null && (
                      <span
                        className="meta"
                        style={{
                          fontWeight: 600,
                          color: result.aboveBreakEven ? '#15803d' : '#b45309',
                        }}
                      >
                        {result.aboveBreakEven ? ui.aboveBreakEvenBadge : ui.belowBreakEvenBadge}
                      </span>
                    )}
                  </div>

                  <div className="stat" style={{ padding: '0.65rem 0.8rem' }}>
                    <span className="meta">{ui.kpiMonthlyProfit}</span>
                    <strong
                      style={{
                        display: 'block',
                        fontSize: '1.1rem',
                        direction: 'ltr',
                        fontVariantNumeric: 'tabular-nums',
                        color: result.monthlyOperatingProfit >= 0 ? '#15803d' : '#b91c1c',
                      }}
                    >
                      {fmtMoney(lang, result.monthlyOperatingProfit, currency)}
                    </strong>
                    {result.marginOfSafetyUnits !== null && (
                      <span className="meta" style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                        {ui.marginOfSafetyLabel}: {result.marginOfSafetyUnits >= 0 ? '+' : ''}
                        {fmtInt(lang, result.marginOfSafetyUnits)} {ui.unitSuffix}
                      </span>
                    )}
                  </div>
                </div>

                {/* Tier 3: LTV & CAC Payback */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                    gap: '0.6rem',
                  }}
                >
                  <div className="stat" style={{ padding: '0.65rem 0.8rem' }}>
                    <span className="meta">{ui.kpiLtvContribution}</span>
                    <strong style={{ display: 'block', fontSize: '1.08rem', direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {fmtMoney(lang, result.contributionLtv, currency)}
                    </strong>
                    <span className="meta" style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {ui.expectedOrdersPrefix} {fmtDec(lang, result.expectedLifetimeOrders, 2)}
                    </span>
                  </div>

                  <div className="stat" style={{ padding: '0.65rem 0.8rem' }}>
                    <span className="meta">{ui.kpiLtvGross}</span>
                    <strong style={{ display: 'block', fontSize: '1.08rem', direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {fmtMoney(lang, result.grossProfitLtv, currency)}
                    </strong>
                    <span className="meta" style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {ui.kpiNetLifetimeProfit}: {fmtMoney(lang, result.netLifetimeProfit, currency)}
                    </span>
                  </div>

                  <div className="stat" style={{ padding: '0.65rem 0.8rem' }}>
                    <span className="meta">{ui.kpiLtvCac}</span>
                    <strong
                      style={{
                        display: 'block',
                        fontSize: '1.08rem',
                        direction: 'ltr',
                        fontVariantNumeric: 'tabular-nums',
                        color:
                          result.ltvToCacContribution === null
                            ? undefined
                            : result.ltvToCacContribution >= 3
                              ? '#15803d'
                              : '#b45309',
                      }}
                    >
                      {result.ltvToCacContribution !== null
                        ? `${fmtDec(lang, result.ltvToCacContribution, 2)}x`
                        : ui.organicZeroCac}
                    </strong>
                    {result.ltvToCacGross !== null && (
                      <span className="meta" style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                        {ui.grossLtvCacPrefix} {fmtDec(lang, result.ltvToCacGross, 2)}x
                      </span>
                    )}
                  </div>

                  <div className="stat" style={{ padding: '0.65rem 0.8rem' }}>
                    <span className="meta">{ui.kpiCacPayback}</span>
                    <strong style={{ display: 'block', fontSize: '1.08rem', direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {result.cacPaybackOrders !== null
                        ? `${fmtDec(lang, result.cacPaybackOrders, 2)} ${ui.ordersSuffix}`
                        : ui.neverPaysBack}
                    </strong>
                    {result.cacPaybackMonths !== null && (
                      <span className="meta" style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                        {fmtDec(lang, result.cacPaybackMonths, 2)} {ui.monthsSuffix}
                      </span>
                    )}
                  </div>
                </div>
              </section>

              {/* Waterfall SVG */}
              <section className="panel stack" style={{ gap: '0.65rem' }}>
                <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                  <IconCalculator size={19} aria-hidden />
                  {ui.waterfallHeading}
                </h2>
                <WaterfallChart lang={lang} result={result} currency={currency} ui={ui} />
              </section>

              {/* Break-Even Curve SVG */}
              <section className="panel stack" style={{ gap: '0.65rem' }}>
                <div
                  className="row"
                  style={{
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '0.5rem',
                  }}
                >
                  <h2 style={{ margin: 0 }}>{ui.curveHeading}</h2>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={showPreCacCurve}
                      onChange={(e) => setShowPreCacCurve(e.target.checked)}
                    />
                    <span className="meta" style={{ fontWeight: 600 }}>
                      {ui.showPreCacCurve}
                    </span>
                  </label>
                </div>

                <div className="actions" style={{ gap: '0.85rem', flexWrap: 'wrap' }}>
                  <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontWeight: 600 }}>
                    <span
                      aria-hidden="true"
                      style={{ width: 14, height: 3, backgroundColor: '#2563eb', display: 'inline-block', borderRadius: 2 }}
                    />
                    {ui.curveLegendCm3}
                  </span>
                  {showPreCacCurve && (
                    <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontWeight: 600 }}>
                      <span
                        aria-hidden="true"
                        style={{
                          width: 14,
                          height: 0,
                          borderTop: '2.5px dashed #0f766e',
                          display: 'inline-block',
                        }}
                      />
                      {ui.curveLegendCm2}
                    </span>
                  )}
                  <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                    <span
                      aria-hidden="true"
                      style={{ width: 10, height: 10, backgroundColor: 'rgba(22,163,74,0.28)', display: 'inline-block', borderRadius: 2 }}
                    />
                    {ui.curveProfitZone}
                  </span>
                  <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                    <span
                      aria-hidden="true"
                      style={{ width: 10, height: 10, backgroundColor: 'rgba(220,38,38,0.25)', display: 'inline-block', borderRadius: 2 }}
                    />
                    {ui.curveLossZone}
                  </span>
                </div>

                <BreakEvenCurveChart
                  lang={lang}
                  result={result}
                  currency={currency}
                  showPreCac={showPreCacCurve}
                  ui={ui}
                />
              </section>
            </>
          )}
        </div>
      </div>

      {/* Detailed P&L table */}
      {result && (
        <section className="panel stack" style={{ gap: '0.65rem' }}>
          <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
            <IconTable size={19} aria-hidden />
            {ui.tableHeading}
          </h2>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colLineItem}</th>
                  <th style={{ textAlign: 'end' }}>{ui.colPerUnit}</th>
                  <th style={{ textAlign: 'end' }}>{ui.colPctNet}</th>
                  <th style={{ textAlign: 'end' }}>{ui.colMonthly}</th>
                </tr>
              </thead>
              <tbody style={{ fontVariantNumeric: 'tabular-nums' }}>
                {tableRows.map((row) => (
                  <tr key={row.key} style={row.strong ? { fontWeight: 700 } : undefined}>
                    <td>{row.label}</td>
                    <td style={{ textAlign: 'end', direction: 'ltr' }}>
                      {row.unit !== null ? fmtMoney(lang, row.unit, currency) : '—'}
                    </td>
                    <td style={{ textAlign: 'end', direction: 'ltr' }}>
                      {row.pct !== null ? fmtPctExact(lang, row.pct, 2) : '—'}
                    </td>
                    <td
                      style={{
                        textAlign: 'end',
                        direction: 'ltr',
                        color:
                          row.key === 'op' || row.key === 'cm3'
                            ? row.monthly >= 0
                              ? '#15803d'
                              : '#b91c1c'
                            : undefined,
                      }}
                    >
                      {fmtMoney(lang, row.monthly, currency)}
                    </td>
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
