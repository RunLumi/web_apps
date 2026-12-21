import { useId, useMemo, useState } from 'react';
import {
  IconAlertTriangle,
  IconCircleCheck,
  IconInfoCircle,
  IconPlus,
  IconRefresh,
  IconTrash,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  buildSensitivityCsv,
  calculateBreakEven,
  clonePresetInput,
  compactNumberLabel,
  computeCrossoverBounds,
  DEFAULT_PRESET_ID,
  LIMITS,
  PRESETS,
  sumCostTotals,
  type BreakEvenResult,
  type FixedCostItem,
  type PresetId,
  type ScenarioId,
  type VariableCostItem,
  type VariableCostMode,
} from './breakEven';

type FixedCostForm = {
  id: string;
  labelKey?: string;
  customLabel: string;
  amount: string;
};

type VariableCostForm = {
  id: string;
  labelKey?: string;
  customLabel: string;
  mode: VariableCostMode;
  value: string;
};

type FormState = {
  sellingPrice: string;
  expectedUnits: string;
  targetProfit: string;
  fixedCosts: FixedCostForm[];
  variableCosts: VariableCostForm[];
};

function interpolate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : '',
  );
}

function parseField(raw: string): number {
  return raw.trim() === '' ? Number.NaN : Number(raw);
}

function presetToForm(presetId: PresetId): FormState {
  const input = clonePresetInput(presetId);
  return {
    sellingPrice: String(input.sellingPrice),
    expectedUnits: String(input.expectedUnits),
    targetProfit: String(input.targetProfit),
    fixedCosts: input.fixedCosts.map((item) => ({
      id: item.id,
      labelKey: item.labelKey,
      customLabel: item.customLabel ?? '',
      amount: String(item.amount),
    })),
    variableCosts: input.variableCosts.map((item) => ({
      id: item.id,
      labelKey: item.labelKey,
      customLabel: item.customLabel ?? '',
      mode: item.mode,
      value: String(item.value),
    })),
  };
}

function resolveItemLabel(
  item: { labelKey?: string; customLabel: string },
  ui: Record<string, string>,
  fallback: string,
): string {
  if (item.customLabel.trim()) return item.customLabel;
  if (item.labelKey && ui[item.labelKey]) return ui[item.labelKey];
  return fallback;
}

function CrossoverChart({
  data,
  ui,
  lang,
}: {
  data: BreakEvenResult;
  ui: Record<string, string>;
  lang: AppProps['lang'];
}) {
  const width = 640;
  const height = 340;
  const padL = 64;
  const padR = 26;
  const padT = 30;
  const padB = 52;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const bounds = useMemo(() => computeCrossoverBounds(data), [data]);
  const xToPx = (u: number) => padL + (u / bounds.xMax) * plotW;
  const yToPx = (dollars: number) => padT + plotH - (dollars / bounds.yMax) * plotH;

  const xTicks: number[] = [];
  for (let v = 0; v <= bounds.xMax + 1e-9; v += bounds.xStep) {
    xTicks.push(Math.round(v * 100) / 100);
  }
  const yTicks: number[] = [];
  for (let v = 0; v <= bounds.yMax + 1e-9; v += bounds.yStep) {
    yTicks.push(Math.round(v * 100) / 100);
  }

  const bepClampedX = Math.min(data.breakEvenUnitsExact, bounds.xMax);
  const bepX = xToPx(bepClampedX);
  const bepY = yToPx(bepClampedX * data.sellingPrice);
  const revEndY = yToPx(bounds.xMax * data.sellingPrice);
  const costStartY = yToPx(data.totalFixedCosts);
  const costEndY = yToPx(data.totalFixedCosts + bounds.xMax * data.variableCostPerUnit);
  const baseY = yToPx(0);
  const fixedY = yToPx(data.totalFixedCosts);

  const lossPoints = [
    `${xToPx(0)},${costStartY}`,
    `${bepX},${bepY}`,
    `${xToPx(0)},${baseY}`,
  ].join(' ');

  const hasProfitWedge = data.breakEvenUnitsExact < bounds.xMax;
  const profitPoints = hasProfitWedge
    ? [`${bepX},${bepY}`, `${xToPx(bounds.xMax)},${revEndY}`, `${xToPx(bounds.xMax)},${costEndY}`].join(' ')
    : '';

  const showExpectedLine =
    data.expectedUnits > 0 && data.expectedUnits <= bounds.xMax;
  const expX = xToPx(data.expectedUnits);

  const bepLabel = interpolate(ui.chartBepCallout, {
    units: formatNumber(lang, data.breakEvenUnitsRounded, { maximumFractionDigits: 0 }),
    rev: compactNumberLabel(data.breakEvenRevenue),
  });
  const labelWidth = Math.max(118, Math.min(185, bepLabel.length * 6.8 + 16));
  const placeLeft = bepX + labelWidth + 14 > width - padR;
  const calloutX = placeLeft
    ? Math.max(padL + 6, bepX - labelWidth - 10)
    : Math.min(width - padR - labelWidth, bepX + 10);
  const calloutY = bepY - 34 < padT ? bepY + 12 : bepY - 32;

  return (
    <div className="panel stack">
      <div className="row">
        <h3>{ui.crossoverChartTitle}</h3>
        <span className="meta">{ui.chartUnitNote}</span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={ui.crossoverChartAria}
        style={{ width: '100%', height: 'auto', display: 'block' }}
      >
        {/* Horizontal gridlines */}
        {yTicks.map((tick) => {
          const y = yToPx(tick);
          return (
            <g key={`y-${tick}`}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                stroke="currentColor"
                strokeOpacity={tick === 0 ? 0.28 : 0.1}
                strokeWidth={tick === 0 ? 1.2 : 1}
              />
              <text
                x={padL - 8}
                y={y + 4}
                textAnchor="end"
                fontSize={11}
                fill="currentColor"
                fillOpacity={0.68}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {tick === 0 ? '$0' : `$${compactNumberLabel(tick)}`}
              </text>
            </g>
          );
        })}

        {/* Vertical ticks */}
        {xTicks.map((tick) => {
          const x = xToPx(tick);
          return (
            <g key={`x-${tick}`}>
              <line
                x1={x}
                y1={padT}
                x2={x}
                y2={baseY}
                stroke="currentColor"
                strokeOpacity={tick === 0 ? 0.25 : 0.06}
                strokeWidth={1}
              />
              <text
                x={x}
                y={baseY + 18}
                textAnchor="middle"
                fontSize={11}
                fill="currentColor"
                fillOpacity={0.68}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {compactNumberLabel(tick)}
              </text>
            </g>
          );
        })}

        {/* Shaded Loss Wedge */}
        {data.totalFixedCosts > 0 && (
          <polygon points={lossPoints} fill="#ef4444" fillOpacity={0.11} />
        )}

        {/* Shaded Profit Wedge */}
        {hasProfitWedge && (
          <polygon points={profitPoints} fill="#10b981" fillOpacity={0.14} />
        )}

        {/* Fixed Cost Floor */}
        <line
          x1={padL}
          y1={fixedY}
          x2={width - padR}
          y2={fixedY}
          stroke="#64748b"
          strokeWidth={1.6}
          strokeDasharray="6 5"
        />

        {/* Expected Volume Marker */}
        {showExpectedLine && (
          <g>
            <line
              x1={expX}
              y1={padT}
              x2={expX}
              y2={baseY}
              stroke="#0ea5e9"
              strokeWidth={1.4}
              strokeDasharray="3 4"
              strokeOpacity={0.85}
            />
            <text
              x={expX}
              y={padT - 8}
              textAnchor={expX > width - 110 ? 'end' : expX < padL + 50 ? 'start' : 'middle'}
              fontSize={10.5}
              fontWeight={600}
              fill="#0284c7"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {ui.chartExpectedShort} ({compactNumberLabel(data.expectedUnits)})
            </text>
          </g>
        )}

        {/* Total Cost Line */}
        <line
          x1={xToPx(0)}
          y1={costStartY}
          x2={xToPx(bounds.xMax)}
          y2={costEndY}
          stroke="#dc2626"
          strokeWidth={2.5}
          strokeLinecap="round"
        />

        {/* Total Revenue Line */}
        <line
          x1={xToPx(0)}
          y1={baseY}
          x2={xToPx(bounds.xMax)}
          y2={revEndY}
          stroke="#2563eb"
          strokeWidth={2.5}
          strokeLinecap="round"
        />

        {/* Zone labels */}
        {bepX - padL > 56 && costStartY - padT > 16 && (
          <text
            x={padL + Math.min((bepX - padL) * 0.34, 60)}
            y={Math.min(baseY - 12, (costStartY + bepY) / 2 + 12)}
            fontSize={11}
            fontWeight={600}
            fill="#b91c1c"
            fillOpacity={0.85}
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {ui.chartLossZone}
          </text>
        )}
        {hasProfitWedge && width - padR - bepX > 70 && (
          <text
            x={width - padR - 12}
            y={(revEndY + costEndY) / 2 + 4}
            textAnchor="end"
            fontSize={11}
            fontWeight={600}
            fill="#047857"
            fillOpacity={0.9}
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {ui.chartProfitZone}
          </text>
        )}

        {/* Intersection Dot & Halo */}
        <circle cx={bepX} cy={bepY} r={10} fill="#f59e0b" fillOpacity={0.22} />
        <circle cx={bepX} cy={bepY} r={5} fill="#d97706" stroke="#ffffff" strokeWidth={2} />

        {/* Callout Box */}
        <g>
          <rect
            x={calloutX}
            y={calloutY}
            width={labelWidth}
            height={24}
            rx={6}
            fill="#0f172a"
            fillOpacity={0.9}
          />
          <text
            x={calloutX + labelWidth / 2}
            y={calloutY + 15.5}
            textAnchor="middle"
            fontSize={10.5}
            fontWeight={600}
            fill="#f8fafc"
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {bepLabel}
          </text>
        </g>

        {/* X Axis Title */}
        <text
          x={padL + plotW / 2}
          y={height - 10}
          textAnchor="middle"
          fontSize={11.5}
          fill="currentColor"
          fillOpacity={0.75}
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {ui.chartXAxisUnits}
        </text>
      </svg>

      <div className="actions" style={{ gap: '0.85rem', flexWrap: 'wrap' }}>
        <span className="row" style={{ gap: '0.35rem', fontSize: '0.84rem' }}>
          <span
            aria-hidden="true"
            style={{ width: 14, height: 3, background: '#2563eb', borderRadius: 2, display: 'inline-block' }}
          />
          {ui.legendRevenue}
        </span>
        <span className="row" style={{ gap: '0.35rem', fontSize: '0.84rem' }}>
          <span
            aria-hidden="true"
            style={{ width: 14, height: 3, background: '#dc2626', borderRadius: 2, display: 'inline-block' }}
          />
          {ui.legendTotalCost}
        </span>
        <span className="row" style={{ gap: '0.35rem', fontSize: '0.84rem' }}>
          <span
            aria-hidden="true"
            style={{
              width: 14,
              height: 0,
              borderTop: '2px dashed #64748b',
              display: 'inline-block',
            }}
          />
          {ui.legendFixedCost}
        </span>
        <span className="row" style={{ gap: '0.35rem', fontSize: '0.84rem' }}>
          <span
            aria-hidden="true"
            style={{ width: 9, height: 9, borderRadius: '50%', background: '#d97706', display: 'inline-block' }}
          />
          {ui.legendBep}
        </span>
      </div>
    </div>
  );
}

function PriceSensitivityChart({
  data,
  ui,
  lang,
}: {
  data: BreakEvenResult;
  ui: Record<string, string>;
  lang: AppProps['lang'];
}) {
  const width = 640;
  const height = 340;
  const padL = 70;
  const padR = 26;
  const padT = 30;
  const padB = 52;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const curve = data.priceCurve;
  const minP = curve[0].price;
  const maxP = curve[curve.length - 1].price;
  const rawMinY = Math.min(0, ...curve.map((pt) => pt.profit));
  const rawMaxY = Math.max(0, ...curve.map((pt) => pt.profit));
  const span = Math.max(rawMaxY - rawMinY, 100);
  const yMin = rawMinY - span * 0.12;
  const yMax = rawMaxY + span * 0.14;

  const xToPx = (p: number) => padL + ((p - minP) / (maxP - minP || 1)) * plotW;
  const yToPx = (val: number) => padT + plotH - ((val - yMin) / (yMax - yMin || 1)) * plotH;
  const zeroY = yToPx(0);

  const linePath = curve
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${xToPx(pt.price).toFixed(1)} ${yToPx(pt.profit).toFixed(1)}`)
    .join(' ');

  const first = curve[0];
  const last = curve[curve.length - 1];
  const areaPoints = [
    `${xToPx(first.price).toFixed(1)},${zeroY.toFixed(1)}`,
    ...curve.map((pt) => `${xToPx(pt.price).toFixed(1)},${yToPx(pt.profit).toFixed(1)}`),
    `${xToPx(last.price).toFixed(1)},${zeroY.toFixed(1)}`,
  ].join(' ');

  // Zero-crossing price (exact break-even price at curveVolume)
  const pctShare = data.variablePercentTotal / 100;
  const bepPrice =
    pctShare < 1
      ? (data.totalFixedCosts / data.curveVolume + data.variableDollarPerUnit) / (1 - pctShare)
      : null;
  const bepInRange = bepPrice !== null && bepPrice >= minP && bepPrice <= maxP;

  const yTickCount = 4;
  const yTicks = Array.from({ length: yTickCount + 1 }, (_, i) => yMin + (i / yTickCount) * (yMax - yMin));
  const keyFactors = [0.8, 1.0, 1.2];
  const keyPoints = keyFactors
    .map((factor) => curve.find((pt) => Math.abs(pt.priceFactor - factor) < 0.001))
    .filter((pt): pt is NonNullable<typeof pt> => Boolean(pt));

  const formatMoneyTick = (v: number) => {
    const abs = compactNumberLabel(Math.abs(v));
    if (Math.abs(v) < 0.5) return '$0';
    return v < 0 ? `-$${abs}` : `$${abs}`;
  };

  return (
    <div className="panel stack">
      <div className="row">
        <h3>{ui.priceCurveTitle}</h3>
        <span className="meta">
          {interpolate(ui.priceCurveVolumeNote, {
            units: formatNumber(lang, data.curveVolume, { maximumFractionDigits: 0 }),
          })}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={ui.priceCurveAria}
        style={{ width: '100%', height: 'auto', display: 'block' }}
      >
        <defs>
          <clipPath id="bep-pos-clip">
            <rect x={padL} y={padT} width={plotW} height={Math.max(0, zeroY - padT)} />
          </clipPath>
          <clipPath id="bep-neg-clip">
            <rect
              x={padL}
              y={zeroY}
              width={plotW}
              height={Math.max(0, padT + plotH - zeroY)}
            />
          </clipPath>
        </defs>

        {/* Horizontal gridlines */}
        {yTicks.map((tick, i) => {
          const y = yToPx(tick);
          return (
            <g key={`py-${i}`}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                stroke="currentColor"
                strokeOpacity={0.09}
                strokeWidth={1}
              />
              <text
                x={padL - 8}
                y={y + 4}
                textAnchor="end"
                fontSize={11}
                fill="currentColor"
                fillOpacity={0.68}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {formatMoneyTick(tick)}
              </text>
            </g>
          );
        })}

        {/* Zero-profit axis */}
        <line
          x1={padL}
          y1={zeroY}
          x2={width - padR}
          y2={zeroY}
          stroke="currentColor"
          strokeOpacity={0.4}
          strokeWidth={1.5}
          strokeDasharray="5 4"
        />

        {/* Shaded profit (green) & loss (red) areas */}
        <polygon points={areaPoints} fill="#10b981" fillOpacity={0.16} clipPath="url(#bep-pos-clip)" />
        <polygon points={areaPoints} fill="#ef4444" fillOpacity={0.14} clipPath="url(#bep-neg-clip)" />

        {/* Profit Curve */}
        <path
          d={linePath}
          fill="none"
          stroke="#2563eb"
          strokeWidth={2.6}
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {/* Break-Even Price dot */}
        {bepInRange && bepPrice !== null && (
          <g>
            <circle cx={xToPx(bepPrice)} cy={zeroY} r={8} fill="#f59e0b" fillOpacity={0.25} />
            <circle cx={xToPx(bepPrice)} cy={zeroY} r={4.5} fill="#d97706" stroke="#ffffff" strokeWidth={1.8} />
            <text
              x={xToPx(bepPrice)}
              y={zeroY + 18}
              textAnchor="middle"
              fontSize={10.5}
              fontWeight={600}
              fill="#b45309"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {ui.chartBepPriceShort} ${bepPrice.toFixed(2)}
            </text>
          </g>
        )}

        {/* -20%, Base, +20% Marker Dots */}
        {keyPoints.map((pt) => {
          const isBase = Math.abs(pt.priceFactor - 1.0) < 0.001;
          const x = xToPx(pt.price);
          const y = yToPx(pt.profit);
          const tag = isBase
            ? ui.scenarioShortBase
            : pt.priceFactor < 1
              ? '-20%'
              : '+20%';
          return (
            <g key={`kp-${pt.priceFactor}`}>
              <line
                x1={x}
                y1={padT + plotH}
                x2={x}
                y2={y}
                stroke={isBase ? '#2563eb' : 'currentColor'}
                strokeOpacity={isBase ? 0.35 : 0.14}
                strokeDasharray="3 3"
              />
              <circle
                cx={x}
                cy={y}
                r={isBase ? 6 : 4.5}
                fill={pt.profit >= 0 ? (isBase ? '#2563eb' : '#10b981') : '#dc2626'}
                stroke="#ffffff"
                strokeWidth={2}
              />
              <text
                x={x}
                y={y - 11}
                textAnchor="middle"
                fontSize={10.5}
                fontWeight={isBase ? 700 : 600}
                fill="currentColor"
                fillOpacity={0.9}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {tag}: {formatMoneyTick(pt.profit)}
              </text>
              <text
                x={x}
                y={padT + plotH + 18}
                textAnchor="middle"
                fontSize={11}
                fontWeight={isBase ? 700 : 400}
                fill="currentColor"
                fillOpacity={0.76}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                ${pt.price.toFixed(2)}
              </text>
            </g>
          );
        })}

        {/* Edge price ticks */}
        <text
          x={padL}
          y={padT + plotH + 18}
          textAnchor="start"
          fontSize={10.5}
          fill="currentColor"
          fillOpacity={0.55}
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          ${minP.toFixed(2)}
        </text>
        <text
          x={width - padR}
          y={padT + plotH + 18}
          textAnchor="end"
          fontSize={10.5}
          fill="currentColor"
          fillOpacity={0.55}
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          ${maxP.toFixed(2)}
        </text>

        {/* X Axis Label */}
        <text
          x={padL + plotW / 2}
          y={height - 10}
          textAnchor="middle"
          fontSize={11.5}
          fill="currentColor"
          fillOpacity={0.75}
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {ui.chartXAxisPrice}
        </text>
      </svg>

      <div className="actions" style={{ gap: '0.85rem', flexWrap: 'wrap' }}>
        <span className="row" style={{ gap: '0.35rem', fontSize: '0.84rem' }}>
          <span
            aria-hidden="true"
            style={{ width: 14, height: 3, background: '#2563eb', borderRadius: 2, display: 'inline-block' }}
          />
          {ui.legendProfitCurve}
        </span>
        <span className="row" style={{ gap: '0.35rem', fontSize: '0.84rem' }}>
          <span
            aria-hidden="true"
            style={{ width: 9, height: 9, borderRadius: '50%', background: '#d97706', display: 'inline-block' }}
          />
          {ui.legendBepPrice}
        </span>
      </div>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [activePreset, setActivePreset] = useState<PresetId | null>(DEFAULT_PRESET_ID);
  const [form, setForm] = useState<FormState>(() => presetToForm(DEFAULT_PRESET_ID));
  const [nextItemId, setNextItemId] = useState<number>(100);
  const priceInputId = useId();
  const dir = getLocale(lang).dir;

  const formatMoney = (value: number, decimals = 2) =>
    '$' +
    formatNumber(lang, value, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });

  const formatSignedMoney = (value: number, decimals = 2) => {
    const abs = formatMoney(Math.abs(value), decimals);
    if (Math.abs(value) < 0.005) return formatMoney(0, decimals);
    return value < 0 ? `-${abs}` : `+${abs}`;
  };

  const formatInt = (value: number) =>
    formatNumber(lang, value, { maximumFractionDigits: 0 });

  const formatDec = (value: number, maxDigits = 2) =>
    formatNumber(lang, value, { minimumFractionDigits: maxDigits, maximumFractionDigits: maxDigits });

  const formatPct = (fraction: number) =>
    formatNumber(lang, fraction, {
      style: 'percent',
      minimumFractionDigits: 1,
      maximumFractionDigits: 2,
    });

  const parsedFixedCosts: FixedCostItem[] = form.fixedCosts.map((item) => ({
    id: item.id,
    labelKey: item.labelKey,
    customLabel: item.customLabel,
    amount: parseField(item.amount),
  }));

  const parsedVariableCosts: VariableCostItem[] = form.variableCosts.map((item) => ({
    id: item.id,
    labelKey: item.labelKey,
    customLabel: item.customLabel,
    mode: item.mode,
    value: parseField(item.value),
  }));

  const parsedSellingPrice = parseField(form.sellingPrice);
  const liveTotals = sumCostTotals(parsedSellingPrice, parsedFixedCosts, parsedVariableCosts);

  const calc = calculateBreakEven({
    sellingPrice: parsedSellingPrice,
    fixedCosts: parsedFixedCosts,
    variableCosts: parsedVariableCosts,
    expectedUnits: parseField(form.expectedUnits),
    targetProfit: parseField(form.targetProfit),
    daysInMonth: LIMITS.defaultDaysInMonth,
  });

  const selectPreset = (presetId: PresetId) => {
    setActivePreset(presetId);
    setForm(presetToForm(presetId));
  };

  const resetDefaults = () => {
    selectPreset(DEFAULT_PRESET_ID);
  };

  const updateFixedCost = (id: string, patch: Partial<FixedCostForm>) => {
    setActivePreset(null);
    setForm((prev) => ({
      ...prev,
      fixedCosts: prev.fixedCosts.map((item) =>
        item.id === id ? { ...item, ...patch, ...(patch.customLabel !== undefined ? { labelKey: undefined } : {}) } : item,
      ),
    }));
  };

  const addFixedCost = () => {
    if (form.fixedCosts.length >= LIMITS.maxItemsPerGroup) return;
    setActivePreset(null);
    const id = `fx-custom-${nextItemId}`;
    setNextItemId((n) => n + 1);
    setForm((prev) => ({
      ...prev,
      fixedCosts: [
        ...prev.fixedCosts,
        { id, customLabel: ui.defaultFixedItemName, amount: '0' },
      ],
    }));
  };

  const removeFixedCost = (id: string) => {
    setActivePreset(null);
    setForm((prev) => ({
      ...prev,
      fixedCosts: prev.fixedCosts.filter((item) => item.id !== id),
    }));
  };

  const updateVariableCost = (id: string, patch: Partial<VariableCostForm>) => {
    setActivePreset(null);
    setForm((prev) => ({
      ...prev,
      variableCosts: prev.variableCosts.map((item) =>
        item.id === id
          ? {
              ...item,
              ...patch,
              ...(patch.customLabel !== undefined ? { labelKey: undefined } : {}),
            }
          : item,
      ),
    }));
  };

  const addVariableCost = () => {
    if (form.variableCosts.length >= LIMITS.maxItemsPerGroup) return;
    setActivePreset(null);
    const id = `vc-custom-${nextItemId}`;
    setNextItemId((n) => n + 1);
    setForm((prev) => ({
      ...prev,
      variableCosts: [
        ...prev.variableCosts,
        { id, customLabel: ui.defaultVariableItemName, mode: 'perUnit', value: '0' },
      ],
    }));
  };

  const removeVariableCost = (id: string) => {
    setActivePreset(null);
    setForm((prev) => ({
      ...prev,
      variableCosts: prev.variableCosts.filter((item) => item.id !== id),
    }));
  };

  const scenarioLabel = (id: ScenarioId) => ui[`scenario_${id}`] ?? id;

  const csvText = calc.ok
    ? buildSensitivityCsv(
        calc.data.scenarios,
        {
          scenario: ui.colScenario,
          sellingPrice: ui.colPrice,
          fixedCosts: ui.colFixedCosts,
          variableCostPerUnit: ui.colVarPerUnit,
          contributionMargin: ui.colCm,
          cmRatioPct: ui.colCmRatio,
          breakEvenUnits: ui.colBepUnits,
          breakEvenRevenue: ui.colBepRevenue,
          profitAtExpected: ui.colExpectedProfit,
          deltaUnitsVsBase: ui.colDeltaBep,
        },
        scenarioLabel,
        ui.notProfitableLabel,
      )
    : '';

  const executiveSummary = calc.ok
    ? [
        ui.summaryCopyHeader,
        `${ui.sellingPriceLabel}: ${formatMoney(calc.data.sellingPrice)}`,
        `${ui.totalFixedCostsLabel}: ${formatMoney(calc.data.totalFixedCosts)}`,
        `${ui.totalVariablePerUnitLabel}: ${formatMoney(calc.data.variableCostPerUnit, 4)}`,
        `${ui.contributionMarginLabel}: ${formatMoney(calc.data.contributionMargin, 4)} (${formatPct(calc.data.contributionMarginRatio)})`,
        `${ui.bepHeadlineLabel}: ${formatInt(calc.data.breakEvenUnitsRounded)} ${ui.unitsWord} (${formatMoney(calc.data.breakEvenRevenue)})`,
        `${ui.targetProfitLabel}: ${formatMoney(calc.data.targetProfit)} -> ${formatInt(calc.data.targetProfitUnitsRounded)} ${ui.unitsWord} (${formatMoney(calc.data.targetProfitRevenueRounded)})`,
        `${ui.expectedProfitLabel} (${formatInt(calc.data.expectedUnits)} ${ui.unitsWord}): ${formatSignedMoney(calc.data.expectedProfit)}`,
        `${ui.marginOfSafetyLabel}: ${formatDec(calc.data.marginOfSafetyUnits, 0)} ${ui.unitsWord} (${calc.data.marginOfSafetyPct !== null ? formatPct(calc.data.marginOfSafetyPct / 100) : ui.naLabel})`,
        `${ui.dolLabel}: ${calc.data.dol !== null ? `${formatDec(calc.data.dol, 2)}x` : ui.naLabel}`,
        `${ui.daysToBreakEvenLabel}: ${calc.data.daysToBreakEven !== null ? `${formatDec(calc.data.daysToBreakEven, 1)} ${ui.daysWord}` : ui.naLabel}`,
      ].join('\n')
    : '';

  const safetyFillPct =
    calc.ok && calc.data.expectedUnits > 0
      ? Math.max(0, Math.min(100, (calc.data.breakEvenUnitsExact / calc.data.expectedUnits) * 100))
      : 100;

  return (
    <div className="stack" data-dir={dir}>
      {/* Preset Bar */}
      <section className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <strong>{ui.presetsTitle}</strong>
          <button type="button" className="btn" onClick={resetDefaults}>
            <IconRefresh size={16} aria-hidden />
            {ui.resetDefaults}
          </button>
        </div>
        <div className="actions" style={{ flexWrap: 'wrap' }}>
          {PRESETS.map((preset) => {
            const active = activePreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                className={active ? 'btn primary' : 'btn'}
                aria-pressed={active}
                onClick={() => selectPreset(preset.id)}
              >
                {ui[`preset_${preset.id}`]}
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Split Workspace */}
      <div className="split">
        {/* Left: Inputs & Cost Builders */}
        <div className="stack">
          <section className="panel stack">
            <h2>{ui.pricingVolumeTitle}</h2>
            <div className="pair">
              <label htmlFor={priceInputId}>
                {ui.sellingPriceLabel}
                <input
                  id={priceInputId}
                  type="number"
                  min={LIMITS.minSellingPrice}
                  max={LIMITS.maxSellingPrice}
                  step="0.01"
                  value={form.sellingPrice}
                  onChange={(e) => {
                    setActivePreset(null);
                    setForm((prev) => ({ ...prev, sellingPrice: e.target.value }));
                  }}
                />
              </label>
              <label>
                {ui.expectedUnitsLabel}
                <input
                  type="number"
                  min={0}
                  max={LIMITS.maxExpectedUnits}
                  step={1}
                  value={form.expectedUnits}
                  onChange={(e) => {
                    setActivePreset(null);
                    setForm((prev) => ({ ...prev, expectedUnits: e.target.value }));
                  }}
                />
              </label>
            </div>
            <label>
              {ui.targetProfitLabel}
              <input
                type="number"
                min={0}
                max={LIMITS.maxTargetProfit}
                step="100"
                value={form.targetProfit}
                onChange={(e) => {
                  setActivePreset(null);
                  setForm((prev) => ({ ...prev, targetProfit: e.target.value }));
                }}
              />
            </label>
          </section>

          {/* Itemized Fixed Costs Builder */}
          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <div className="stack" style={{ gap: '0.1rem' }}>
                <h3>{ui.fixedCostsTitle}</h3>
                <span className="meta">{ui.fixedCostsHint}</span>
              </div>
              <strong dir="ltr">{formatMoney(liveTotals.totalFixedCosts)}</strong>
            </div>

            <div className="stack" style={{ gap: '0.5rem' }}>
              {form.fixedCosts.map((item, index) => {
                const displayName = resolveItemLabel(item, ui, `${ui.defaultFixedItemName} ${index + 1}`);
                return (
                  <div
                    key={item.id}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'minmax(0, 1.5fr) minmax(88px, 1fr) auto',
                      gap: '0.45rem',
                      alignItems: 'center',
                    }}
                  >
                    <input
                      type="text"
                      aria-label={ui.itemNameAria}
                      placeholder={ui.defaultFixedItemName}
                      value={displayName}
                      onChange={(e) => updateFixedCost(item.id, { customLabel: e.target.value })}
                    />
                    <input
                      type="number"
                      aria-label={interpolate(ui.fixedAmountAria, { name: displayName })}
                      min={0}
                      max={LIMITS.maxFixedCostItem}
                      step="any"
                      value={item.amount}
                      onChange={(e) => updateFixedCost(item.id, { amount: e.target.value })}
                    />
                    <button
                      type="button"
                      className="btn"
                      aria-label={interpolate(ui.removeItemAria, { name: displayName })}
                      onClick={() => removeFixedCost(item.id)}
                      style={{ paddingInline: '0.6rem' }}
                    >
                      <IconTrash size={16} aria-hidden />
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="actions">
              <button
                type="button"
                className="btn"
                disabled={form.fixedCosts.length >= LIMITS.maxItemsPerGroup}
                onClick={addFixedCost}
              >
                <IconPlus size={16} aria-hidden />
                {ui.addFixedCost}
              </button>
            </div>
          </section>

          {/* Itemized Variable Costs Builder */}
          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <div className="stack" style={{ gap: '0.1rem' }}>
                <h3>{ui.variableCostsTitle}</h3>
                <span className="meta">{ui.variableCostsHint}</span>
              </div>
              <strong dir="ltr">{formatMoney(liveTotals.variableCostPerUnit, 4)}</strong>
            </div>

            <div className="stack" style={{ gap: '0.55rem' }}>
              {form.variableCosts.map((item, index) => {
                const displayName = resolveItemLabel(
                  item,
                  ui,
                  `${ui.defaultVariableItemName} ${index + 1}`,
                );
                const rawVal = parseField(item.value);
                const unitEq =
                  Number.isFinite(rawVal) && rawVal >= 0
                    ? item.mode === 'percentOfPrice'
                      ? (Number.isFinite(parsedSellingPrice) && parsedSellingPrice > 0
                          ? parsedSellingPrice
                          : 0) *
                        (rawVal / 100)
                      : rawVal
                    : 0;

                return (
                  <div key={item.id} className="stack" style={{ gap: '0.2rem' }}>
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'minmax(0, 1.3fr) minmax(92px, 0.9fr) minmax(76px, 0.75fr) auto',
                        gap: '0.4rem',
                        alignItems: 'center',
                      }}
                    >
                      <input
                        type="text"
                        aria-label={ui.itemNameAria}
                        placeholder={ui.defaultVariableItemName}
                        value={displayName}
                        onChange={(e) =>
                          updateVariableCost(item.id, { customLabel: e.target.value })
                        }
                      />
                      <select
                        aria-label={interpolate(ui.variableModeAria, { name: displayName })}
                        value={item.mode}
                        onChange={(e) =>
                          updateVariableCost(item.id, {
                            mode: e.target.value as VariableCostMode,
                          })
                        }
                      >
                        <option value="perUnit">{ui.modePerUnit}</option>
                        <option value="percentOfPrice">{ui.modePercentOfPrice}</option>
                      </select>
                      <input
                        type="number"
                        aria-label={interpolate(ui.variableValueAria, { name: displayName })}
                        min={0}
                        max={
                          item.mode === 'percentOfPrice'
                            ? LIMITS.maxVariablePercentItem
                            : LIMITS.maxVariableDollarItem
                        }
                        step="any"
                        value={item.value}
                        onChange={(e) => updateVariableCost(item.id, { value: e.target.value })}
                      />
                      <button
                        type="button"
                        className="btn"
                        aria-label={interpolate(ui.removeItemAria, { name: displayName })}
                        onClick={() => removeVariableCost(item.id)}
                        style={{ paddingInline: '0.6rem' }}
                      >
                        <IconTrash size={16} aria-hidden />
                      </button>
                    </div>
                    {item.mode === 'percentOfPrice' && (
                      <span className="meta" dir="ltr">
                        {formatMoney(unitEq, 4)} / {ui.unitSingular}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="actions">
              <button
                type="button"
                className="btn"
                disabled={form.variableCosts.length >= LIMITS.maxItemsPerGroup}
                onClick={addVariableCost}
              >
                <IconPlus size={16} aria-hidden />
                {ui.addVariableCost}
              </button>
            </div>
          </section>
        </div>

        {/* Right: Break-Even Analytics & Executive Readout */}
        <div className="panel stack">
          <h2>{ui.resultsTitle}</h2>

          {calc.ok ? (
            <div className="stack" aria-live="polite">
              <div className="stack" style={{ gap: '0.2rem' }}>
                <span>{ui.bepHeadlineLabel}</span>
                <span className="stat" dir="ltr">
                  {formatInt(calc.data.breakEvenUnitsRounded)}
                </span>
                <span className="meta">
                  {ui.exactLabel}:{' '}
                  <strong dir="ltr">{formatDec(calc.data.breakEvenUnitsExact, 2)}</strong>{' '}
                  {ui.unitsWord} · {ui.bepRevenueLabel}:{' '}
                  <strong dir="ltr">{formatMoney(calc.data.breakEvenRevenue)}</strong>
                </span>
              </div>

              {/* Unit Economics Rows */}
              <div className="stack" style={{ gap: '0.4rem' }}>
                <h3>{ui.unitEconomicsTitle}</h3>
                <div className="row">
                  <span>{ui.contributionMarginLabel}</span>
                  <strong dir="ltr">
                    {formatMoney(calc.data.contributionMargin, 2)} ({formatPct(calc.data.contributionMarginRatio)})
                  </strong>
                </div>
                <div className="row">
                  <span>{ui.totalVariablePerUnitLabel}</span>
                  <strong dir="ltr">{formatMoney(calc.data.variableCostPerUnit, 4)}</strong>
                </div>
                <div className="row">
                  <span>{ui.totalFixedCostsLabel}</span>
                  <strong dir="ltr">{formatMoney(calc.data.totalFixedCosts)}</strong>
                </div>
                <div className="row">
                  <span>{ui.bepRevenueRoundedLabel}</span>
                  <strong dir="ltr">{formatMoney(calc.data.breakEvenRevenueRounded)}</strong>
                </div>
              </div>

              {/* Target Profit Mode */}
              <div
                className="stack"
                style={{
                  gap: '0.35rem',
                  padding: '0.75rem',
                  borderRadius: '10px',
                  background: 'rgba(37, 99, 235, 0.06)',
                  border: '1px solid rgba(37, 99, 235, 0.16)',
                }}
              >
                <div className="row">
                  <strong>{ui.targetProfitSectionTitle}</strong>
                  <span className="meta" dir="ltr">
                    {formatMoney(calc.data.targetProfit)}
                  </span>
                </div>
                <div className="row">
                  <span>{ui.targetUnitsNeededLabel}</span>
                  <strong dir="ltr">
                    {formatInt(calc.data.targetProfitUnitsRounded)} {ui.unitsWord}
                  </strong>
                </div>
                <div className="row">
                  <span>{ui.targetRevenueNeededLabel}</span>
                  <strong dir="ltr">{formatMoney(calc.data.targetProfitRevenueRounded)}</strong>
                </div>
              </div>

              {/* Risk, Margin of Safety & Operating Leverage */}
              <div className="stack" style={{ gap: '0.45rem' }}>
                <h3>{ui.riskAnalyticsTitle}</h3>

                <div className="row">
                  <span className="row" style={{ gap: '0.35rem' }}>
                    {calc.data.expectedProfit >= 0 ? (
                      <IconCircleCheck size={17} aria-hidden style={{ color: '#059669' }} />
                    ) : (
                      <IconAlertTriangle size={17} aria-hidden style={{ color: '#dc2626' }} />
                    )}
                    {ui.expectedProfitLabel}
                  </span>
                  <strong
                    dir="ltr"
                    style={{
                      color: calc.data.expectedProfit >= 0 ? '#047857' : '#b91c1c',
                    }}
                  >
                    {formatSignedMoney(calc.data.expectedProfit)}
                  </strong>
                </div>

                {/* Volume Progress Bar */}
                {calc.data.expectedUnits > 0 && (
                  <div className="stack" style={{ gap: '0.2rem' }}>
                    <div
                      role="presentation"
                      style={{
                        position: 'relative',
                        width: '100%',
                        height: 12,
                        borderRadius: 6,
                        overflow: 'hidden',
                        background:
                          calc.data.marginOfSafetyUnits >= 0
                            ? 'rgba(16, 185, 129, 0.22)'
                            : 'rgba(239, 68, 68, 0.22)',
                      }}
                    >
                      <div
                        style={{
                          width: `${safetyFillPct}%`,
                          height: '100%',
                          background:
                            calc.data.marginOfSafetyUnits >= 0 ? '#2563eb' : '#dc2626',
                        }}
                      />
                    </div>
                    <span className="meta">
                      {calc.data.marginOfSafetyUnits >= 0
                        ? interpolate(ui.safetyStatusAbove, {
                            pct: formatPercent(lang, Math.max(0, (calc.data.marginOfSafetyPct ?? 0) / 100)),
                          })
                        : interpolate(ui.safetyStatusBelow, {
                            units: formatInt(Math.ceil(Math.abs(calc.data.marginOfSafetyUnits))),
                          })}
                    </span>
                  </div>
                )}

                <div className="row">
                  <span>{ui.expectedRevenueLabel}</span>
                  <strong dir="ltr">{formatMoney(calc.data.expectedRevenue)}</strong>
                </div>
                <div className="row">
                  <span>{ui.marginOfSafetyLabel}</span>
                  <strong dir="ltr">
                    {formatDec(calc.data.marginOfSafetyUnits, 0)} {ui.unitsWord}
                    {calc.data.marginOfSafetyPct !== null
                      ? ` (${formatPct(calc.data.marginOfSafetyPct / 100)})`
                      : ''}
                  </strong>
                </div>
                <div className="row">
                  <span>{ui.marginOfSafetyRevLabel}</span>
                  <strong dir="ltr">{formatSignedMoney(calc.data.marginOfSafetyRevenue)}</strong>
                </div>
                <div className="row">
                  <span>{ui.dolLabel}</span>
                  <strong dir="ltr">
                    {calc.data.dol !== null ? `${formatDec(calc.data.dol, 2)}x` : ui.naLabel}
                  </strong>
                </div>
                <div className="row">
                  <span>{ui.daysToBreakEvenLabel}</span>
                  <strong dir="ltr">
                    {calc.data.daysToBreakEven !== null
                      ? `${formatDec(calc.data.daysToBreakEven, 1)} ${ui.daysWord}`
                      : ui.naLabel}
                  </strong>
                </div>
                {calc.data.breakEvenPriceAtExpectedVolume !== null && (
                  <div className="row">
                    <span>{ui.breakEvenPriceLabel}</span>
                    <strong dir="ltr">
                      {formatMoney(calc.data.breakEvenPriceAtExpectedVolume)}
                    </strong>
                  </div>
                )}
              </div>

              {/* Actions */}
              <div className="actions" style={{ flexWrap: 'wrap' }}>
                <Download
                  common={common}
                  text={'\ufeff' + csvText}
                  name="break-even-sensitivity.csv"
                  type="text/csv"
                />
                <Copy common={common} text={executiveSummary}>
                  {ui.copyExecutiveSummary}
                </Copy>
              </div>

              <div className="row" style={{ alignItems: 'flex-start', gap: '0.4rem' }}>
                <IconInfoCircle size={16} aria-hidden style={{ flexShrink: 0, marginTop: 2 }} />
                <p className="meta" style={{ margin: 0 }}>
                  {ui.formulaNote}
                </p>
              </div>
              <p className="meta" style={{ margin: 0 }}>
                {ui.disclaimer}
              </p>
            </div>
          ) : (
            <div className="stack" role="alert">
              <div className="row" style={{ justifyContent: 'flex-start', gap: '0.45rem' }}>
                <IconAlertTriangle size={18} aria-hidden style={{ color: '#dc2626' }} />
                <strong>{ui[`err_${calc.error}`] ?? ui.err_invalidNumber}</strong>
              </div>
              {calc.error === 'nonPositiveMargin' && (
                <p className="meta" style={{ margin: 0 }} dir="ltr">
                  {interpolate(ui.errMarginDetail, {
                    price: formatMoney(parsedSellingPrice),
                    cost: formatMoney(liveTotals.variableCostPerUnit, 4),
                  })}
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Visualizations */}
      {calc.ok && (
        <>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 420px), 1fr))',
              gap: '1rem',
            }}
          >
            <CrossoverChart data={calc.data} ui={ui} lang={lang} />
            <PriceSensitivityChart data={calc.data} ui={ui} lang={lang} />
          </div>

          {/* Multi-Scenario Sensitivity Table */}
          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <h3>{ui.scenarioTableTitle}</h3>
              <span className="meta">
                {interpolate(ui.scenarioVolumeNote, {
                  units: formatInt(calc.data.expectedUnits),
                })}
              </span>
            </div>

            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colScenario}</th>
                    <th>{ui.colPrice}</th>
                    <th>{ui.colFixedCosts}</th>
                    <th>{ui.colVarPerUnit}</th>
                    <th>{ui.colCm}</th>
                    <th>{ui.colCmRatio}</th>
                    <th>{ui.colBepUnits}</th>
                    <th>{ui.colDeltaBep}</th>
                    <th>{ui.colBepRevenue}</th>
                    <th>{ui.colExpectedProfit}</th>
                  </tr>
                </thead>
                <tbody>
                  {calc.data.scenarios.map((row) => (
                    <tr
                      key={row.id}
                      aria-current={row.isBase ? 'true' : undefined}
                      style={
                        row.isBase
                          ? { fontWeight: 600, background: 'rgba(37, 99, 235, 0.08)' }
                          : undefined
                      }
                    >
                      <td>
                        {scenarioLabel(row.id)}
                        {row.isBase ? ` · ${ui.baseBadge}` : ''}
                      </td>
                      <td dir="ltr">{formatMoney(row.sellingPrice)}</td>
                      <td dir="ltr">{formatMoney(row.fixedCosts)}</td>
                      <td dir="ltr">{formatMoney(row.variableCostPerUnit, 4)}</td>
                      <td dir="ltr">{formatMoney(row.contributionMargin, 2)}</td>
                      <td dir="ltr">{formatPct(row.contributionMarginRatio)}</td>
                      <td dir="ltr">
                        {row.profitable && row.breakEvenUnitsRounded !== null
                          ? formatInt(row.breakEvenUnitsRounded)
                          : ui.notProfitableLabel}
                      </td>
                      <td dir="ltr">
                        {row.isBase
                          ? '—'
                          : row.deltaVsBaseUnits !== null
                            ? `${row.deltaVsBaseUnits > 0 ? '+' : ''}${formatDec(row.deltaVsBaseUnits, 0)}`
                            : ui.notProfitableLabel}
                      </td>
                      <td dir="ltr">
                        {row.profitable && row.breakEvenRevenue !== null
                          ? formatMoney(row.breakEvenRevenue)
                          : ui.notProfitableLabel}
                      </td>
                      <td
                        dir="ltr"
                        style={{
                          color: row.profitAtExpectedVolume >= 0 ? '#047857' : '#b91c1c',
                        }}
                      >
                        {formatSignedMoney(row.profitAtExpectedVolume)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
