import { useMemo, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCalculator,
  IconInfoCircle,
  IconPlus,
  IconRefresh,
  IconTable,
  IconTrash,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  buildPositionCsv,
  buildTargetCurve,
  calculatePosition,
  CURRENCIES,
  DEFAULT_PRESET,
  getCurrencySpec,
  LIMITS,
  PRESETS,
  simulateSale,
  solveTargetAverage,
  type CurrencyCode,
  type ErrorCode,
  type LotInput,
  type PositionPreset,
  type PositionSummary,
  type PresetId,
  type SolverResult,
  type TargetCurvePoint,
  type TaxMethod,
} from './basis';

type LotForm = {
  id: string;
  date: string;
  shares: string;
  price: string;
  fee: string;
  isDrip: boolean;
};

type FormState = {
  ticker: string;
  currency: CurrencyCode;
  currentPrice: string;
  includeDripInBasis: boolean;
  lots: LotForm[];
  targetAvgPrice: string;
  solverBuyPrice: string;
  solverBuyFee: string;
  sellShares: string;
  sellPrice: string;
  sellFee: string;
};

function parseField(raw: string): number {
  const trimmed = raw.trim();
  if (trimmed === '') return Number.NaN;
  return Number(trimmed);
}

function lotToForm(lot: LotInput): LotForm {
  return {
    id: lot.id,
    date: lot.date,
    shares: String(lot.shares),
    price: String(lot.price),
    fee: String(lot.fee),
    isDrip: lot.isDrip,
  };
}

function presetToForm(preset: PositionPreset): FormState {
  return {
    ticker: preset.position.ticker,
    currency: preset.position.currency,
    currentPrice: String(preset.position.currentPrice),
    includeDripInBasis: preset.position.includeDripInBasis,
    lots: preset.position.lots.map(lotToForm),
    targetAvgPrice: String(preset.solver.targetAvgPrice),
    solverBuyPrice: String(preset.solver.buyPrice),
    solverBuyFee: String(preset.solver.buyFee),
    sellShares: String(preset.sale.sellShares),
    sellPrice: String(preset.sale.sellPrice),
    sellFee: String(preset.sale.sellFee),
  };
}

function makeMoneyFormatter(lang: AppProps['lang'], currency: CurrencyCode) {
  const spec = getCurrencySpec(currency);
  const digits = spec.zeroDecimal ? 0 : 2;
  return (value: number): string => {
    const sign = value < 0 ? '−' : '';
    const formatted = formatNumber(lang, Math.abs(value), {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
    return currency === 'VND' ? `${sign}${formatted} ${spec.symbol}` : `${sign}${spec.symbol}${formatted}`;
  };
}

function makePriceFormatter(lang: AppProps['lang'], currency: CurrencyCode) {
  const spec = getCurrencySpec(currency);
  return (value: number): string => {
    const sign = value < 0 ? '−' : '';
    const abs = Math.abs(value);
    const digits = spec.zeroDecimal ? 0 : abs > 0 && abs < 1 ? 4 : 2;
    const formatted = formatNumber(lang, abs, {
      minimumFractionDigits: digits,
      maximumFractionDigits: spec.zeroDecimal ? 0 : 4,
    });
    return currency === 'VND' ? `${sign}${formatted} ${spec.symbol}` : `${sign}${spec.symbol}${formatted}`;
  };
}

function formatSignedMoney(
  value: number,
  moneyFmt: (v: number) => string,
): string {
  if (value > 0) return `+${moneyFmt(value)}`;
  return moneyFmt(value);
}

function formatShares(lang: AppProps['lang'], shares: number): string {
  return formatNumber(lang, shares, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 6,
  });
}

function formatPct2(lang: AppProps['lang'], fraction: number, signed = false): string {
  const formatted = formatNumber(lang, Math.abs(fraction), {
    style: 'percent',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (fraction < 0) return `−${formatted}`;
  if (signed && fraction > 0) return `+${formatted}`;
  return formatted;
}

function presetLabel(ui: Record<string, string>, id: PresetId): string {
  switch (id) {
    case 'tech-pullback':
      return ui.presetTechPullback;
    case 'etf-dca':
      return ui.presetEtfDca;
    case 'growth-dip':
      return ui.presetGrowthDip;
    case 'multi-rebalance':
      return ui.presetMultiRebalance;
  }
}

function methodLabel(ui: Record<string, string>, method: TaxMethod): string {
  switch (method) {
    case 'fifo':
      return ui.methodFifo;
    case 'lifo':
      return ui.methodLifo;
    case 'avg':
      return ui.methodAvg;
  }
}

function methodDesc(ui: Record<string, string>, method: TaxMethod): string {
  switch (method) {
    case 'fifo':
      return ui.methodFifoDesc;
    case 'lifo':
      return ui.methodLifoDesc;
    case 'avg':
      return ui.methodAvgDesc;
  }
}

function formatError(
  ui: Record<string, string>,
  code: ErrorCode,
  lotIndex?: number,
): string {
  const base = ui[code] ?? code;
  if (typeof lotIndex === 'number') {
    return `${ui.errLotPrefix} #${lotIndex + 1}: ${base}`;
  }
  return base;
}

function LotPriceChart({
  summary,
  ui,
  priceFmt,
}: {
  summary: PositionSummary;
  ui: Record<string, string>;
  priceFmt: (v: number) => string;
}) {
  const width = 640;
  const height = 240;
  const padLeft = 66;
  const padRight = 22;
  const padTop = 22;
  const padBottom = 38;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const lots = summary.lots;
  const maxValRaw = Math.max(
    summary.currentPrice,
    summary.avgCostBasis,
    ...lots.map((l) => Math.max(l.effectiveUnitCost, l.runningAvgCost)),
    1,
  );
  const yMax = maxValRaw * 1.15;
  const yMin = 0;
  const toY = (v: number) => padTop + plotH - ((v - yMin) / (yMax - yMin)) * plotH;

  const slotW = plotW / Math.max(lots.length, 1);
  const barW = Math.min(44, Math.max(6, slotW * 0.56));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => yMin + (yMax - yMin) * f);

  const avgPoints = lots
    .map((lot, i) => {
      const cx = padLeft + slotW * i + slotW / 2;
      return `${cx.toFixed(1)},${toY(lot.runningAvgCost).toFixed(1)}`;
    })
    .join(' ');

  const spotY = toY(summary.currentPrice);
  const spotColor = summary.unrealizedPL >= 0 ? '#16a34a' : '#dc2626';
  const showEvery = lots.length > 12 ? Math.ceil(lots.length / 8) : 1;

  return (
    <div className="stack" style={{ gap: '0.5rem' }}>
      <h3>{ui.chartLotTitle}</h3>
      <svg
        role="img"
        aria-label={ui.chartLotAria}
        viewBox={`0 0 ${width} ${height}`}
        width="100%"
        style={{ display: 'block', maxWidth: '100%', height: 'auto' }}
      >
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
                strokeWidth={1}
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                fontSize={11}
                fill="currentColor"
                fillOpacity={0.7}
              >
                {priceFmt(tick)}
              </text>
            </g>
          );
        })}

        {lots.map((lot, i) => {
          const cx = padLeft + slotW * i + slotW / 2;
          const x = cx - barW / 2;
          const y = toY(lot.effectiveUnitCost);
          const h = Math.max(2, padTop + plotH - y);
          const fill = lot.isDrip ? '#0d9488' : '#2563eb';
          const shortLabel = lot.date ? lot.date.slice(2, 10) : `#${i + 1}`;
          return (
            <g key={lot.id}>
              <rect
                x={x}
                y={y}
                width={barW}
                height={h}
                rx={Math.min(4, barW / 3)}
                fill={fill}
                fillOpacity={lot.includedInBasis ? 0.78 : 0.35}
              />
              {i % showEvery === 0 && (
                <text
                  x={cx}
                  y={height - 14}
                  textAnchor="middle"
                  fontSize={10}
                  fill="currentColor"
                  fillOpacity={0.72}
                >
                  {shortLabel}
                </text>
              )}
            </g>
          );
        })}

        <line
          x1={padLeft}
          x2={width - padRight}
          y1={spotY}
          y2={spotY}
          stroke={spotColor}
          strokeWidth={2}
          strokeDasharray="6 4"
        />

        {lots.length >= 2 && (
          <polyline
            fill="none"
            stroke="#d97706"
            strokeWidth={2.5}
            strokeLinejoin="round"
            strokeLinecap="round"
            points={avgPoints}
          />
        )}

        {lots.map((lot, i) => {
          const cx = padLeft + slotW * i + slotW / 2;
          const cy = toY(lot.runningAvgCost);
          return (
            <circle
              key={`dot-${lot.id}`}
              cx={cx}
              cy={cy}
              r={lots.length > 20 ? 2.5 : 4}
              fill="#d97706"
              stroke="#ffffff"
              strokeWidth={1.5}
            />
          );
        })}
      </svg>

      <div
        className="row"
        style={{ flexWrap: 'wrap', justifyContent: 'flex-start', gap: '0.9rem', fontSize: '0.82rem' }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
          <span
            aria-hidden="true"
            style={{ width: 10, height: 10, borderRadius: 2, background: '#2563eb', display: 'inline-block' }}
          />
          {ui.chartLotLegendLot}
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
          <span
            aria-hidden="true"
            style={{ width: 10, height: 10, borderRadius: 2, background: '#0d9488', display: 'inline-block' }}
          />
          {ui.chartLotLegendDrip}
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
          <span
            aria-hidden="true"
            style={{ width: 12, height: 3, borderRadius: 2, background: '#d97706', display: 'inline-block' }}
          />
          {ui.chartLotLegendAvg}
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
          <span
            aria-hidden="true"
            style={{
              width: 14,
              height: 0,
              borderTop: `2px dashed ${spotColor}`,
              display: 'inline-block',
            }}
          />
          {ui.chartLotLegendSpot} (<span dir="ltr">{priceFmt(summary.currentPrice)}</span>)
        </span>
      </div>
    </div>
  );
}

function TargetCurveChart({
  curve,
  solver,
  ui,
  lang,
  priceFmt,
}: {
  curve: TargetCurvePoint[];
  solver: SolverResult | null;
  ui: Record<string, string>;
  lang: AppProps['lang'];
  priceFmt: (v: number) => string;
}) {
  if (curve.length < 2) return null;

  const width = 640;
  const height = 220;
  const padLeft = 64;
  const padRight = 22;
  const padTop = 20;
  const padBottom = 42;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxTarget = curve[0].targetAvgPrice;
  const minTarget = curve[curve.length - 1].targetAvgPrice;
  const targetSpan = Math.max(maxTarget - minTarget, 1e-6);

  const maxSharesCurve = Math.max(...curve.map((p) => p.sharesNeeded), 1);
  const yMax = maxSharesCurve * 1.1;

  // Higher target on left, lower target approaching buy price on right
  const toX = (target: number) => padLeft + ((maxTarget - target) / targetSpan) * plotW;
  const toY = (shares: number) => padTop + plotH - (shares / yMax) * plotH;

  const linePoints = curve
    .map((p) => `${toX(p.targetAvgPrice).toFixed(1)},${toY(p.sharesNeeded).toFixed(1)}`)
    .join(' ');
  const areaPoints = [
    `${toX(curve[0].targetAvgPrice).toFixed(1)},${(padTop + plotH).toFixed(1)}`,
    linePoints,
    `${toX(curve[curve.length - 1].targetAvgPrice).toFixed(1)},${(padTop + plotH).toFixed(1)}`,
  ].join(' ');

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => yMax * f);
  const xTickIndices = [0, Math.floor((curve.length - 1) / 3), Math.floor(((curve.length - 1) * 2) / 3), curve.length - 1];

  const showMarker =
    solver &&
    solver.status === 'solved' &&
    solver.targetAvgPrice <= maxTarget &&
    solver.targetAvgPrice >= minTarget &&
    solver.sharesNeeded <= yMax;

  return (
    <div className="stack" style={{ gap: '0.45rem' }}>
      <h3>{ui.chartCurveTitle}</h3>
      <svg
        role="img"
        aria-label={ui.chartCurveAria}
        viewBox={`0 0 ${width} ${height}`}
        width="100%"
        style={{ display: 'block', maxWidth: '100%', height: 'auto' }}
      >
        {yTicks.map((val, idx) => {
          const y = toY(val);
          return (
            <g key={idx}>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={y}
                y2={y}
                stroke="currentColor"
                strokeOpacity={0.12}
                strokeWidth={1}
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                fontSize={11}
                fill="currentColor"
                fillOpacity={0.7}
              >
                {formatNumber(lang, val, { maximumFractionDigits: val < 10 ? 1 : 0 })}
              </text>
            </g>
          );
        })}

        {xTickIndices.map((ci) => {
          const pt = curve[ci];
          const x = toX(pt.targetAvgPrice);
          return (
            <text
              key={ci}
              x={x}
              y={height - 20}
              textAnchor="middle"
              fontSize={10.5}
              fill="currentColor"
              fillOpacity={0.72}
            >
              {priceFmt(pt.targetAvgPrice)}
            </text>
          );
        })}

        <text
          x={padLeft + plotW / 2}
          y={height - 4}
          textAnchor="middle"
          fontSize={10.5}
          fill="currentColor"
          fillOpacity={0.62}
        >
          {ui.chartCurveXAxis}
        </text>

        <polygon points={areaPoints} fill="#2563eb" fillOpacity={0.14} />
        <polyline
          points={linePoints}
          fill="none"
          stroke="#2563eb"
          strokeWidth={2.5}
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {showMarker && solver && (
          <g>
            <line
              x1={toX(solver.targetAvgPrice)}
              x2={toX(solver.targetAvgPrice)}
              y1={toY(solver.sharesNeeded)}
              y2={padTop + plotH}
              stroke="#d97706"
              strokeWidth={1.5}
              strokeDasharray="4 3"
            />
            <line
              x1={padLeft}
              x2={toX(solver.targetAvgPrice)}
              y1={toY(solver.sharesNeeded)}
              y2={toY(solver.sharesNeeded)}
              stroke="#d97706"
              strokeWidth={1.5}
              strokeDasharray="4 3"
            />
            <circle
              cx={toX(solver.targetAvgPrice)}
              cy={toY(solver.sharesNeeded)}
              r={5.5}
              fill="#d97706"
              stroke="#ffffff"
              strokeWidth={2}
            />
          </g>
        )}
      </svg>
      {showMarker && solver && (
        <span className="meta">
          {ui.chartCurveSelected}:{' '}
          <span dir="ltr">
            {priceFmt(solver.targetAvgPrice)} →{' '}
            {formatShares(lang, Number(solver.sharesNeeded.toFixed(4)))}
          </span>{' '}
          ({ui.chartCurveYAxis})
        </span>
      )}
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [activePreset, setActivePreset] = useState<PresetId>(DEFAULT_PRESET.id);
  const [form, setForm] = useState<FormState>(() => presetToForm(DEFAULT_PRESET));
  const [nextId, setNextId] = useState(10);

  const applyPreset = (preset: PositionPreset) => {
    setActivePreset(preset.id);
    setForm(presetToForm(preset));
  };

  const reset = () => {
    applyPreset(DEFAULT_PRESET);
  };

  const updateLot = (id: string, patch: Partial<LotForm>) => {
    setForm((prev) => ({
      ...prev,
      lots: prev.lots.map((l) => (l.id === id ? { ...l, ...patch } : l)),
    }));
  };

  const addLot = () => {
    const fallbackPrice = form.currentPrice || '100';
    const newLot: LotForm = {
      id: `custom-${nextId}`,
      date: '',
      shares: '10',
      price: fallbackPrice,
      fee: '0',
      isDrip: false,
    };
    setNextId((n) => n + 1);
    setForm((prev) => ({ ...prev, lots: [...prev.lots, newLot] }));
  };

  const removeLot = (id: string) => {
    setForm((prev) => ({
      ...prev,
      lots: prev.lots.filter((l) => l.id !== id),
    }));
  };

  const moneyFmt = useMemo(() => makeMoneyFormatter(lang, form.currency), [lang, form.currency]);
  const priceFmt = useMemo(() => makePriceFormatter(lang, form.currency), [lang, form.currency]);

  const positionCalc = useMemo(() => {
    return calculatePosition({
      ticker: form.ticker,
      currency: form.currency,
      currentPrice: parseField(form.currentPrice),
      includeDripInBasis: form.includeDripInBasis,
      lots: form.lots.map((l) => ({
        id: l.id,
        date: l.date,
        shares: parseField(l.shares),
        price: parseField(l.price),
        fee: l.fee.trim() === '' ? 0 : parseField(l.fee),
        isDrip: l.isDrip,
      })),
    });
  }, [form.ticker, form.currency, form.currentPrice, form.includeDripInBasis, form.lots]);

  const solverCalc = useMemo(() => {
    if (!positionCalc.ok) return null;
    return solveTargetAverage(positionCalc.data, {
      targetAvgPrice: parseField(form.targetAvgPrice),
      buyPrice: parseField(form.solverBuyPrice),
      buyFee: form.solverBuyFee.trim() === '' ? 0 : parseField(form.solverBuyFee),
    });
  }, [positionCalc, form.targetAvgPrice, form.solverBuyPrice, form.solverBuyFee]);

  const targetCurve = useMemo(() => {
    if (!positionCalc.ok) return [];
    const buyPrice = parseField(form.solverBuyPrice);
    const buyFee = form.solverBuyFee.trim() === '' ? 0 : parseField(form.solverBuyFee);
    if (!Number.isFinite(buyPrice) || buyPrice <= 0 || !Number.isFinite(buyFee) || buyFee < 0) {
      return [];
    }
    return buildTargetCurve(positionCalc.data, buyPrice, buyFee, 26);
  }, [positionCalc, form.solverBuyPrice, form.solverBuyFee]);

  const saleCalc = useMemo(() => {
    if (!positionCalc.ok) return null;
    return simulateSale(positionCalc.data, {
      sellShares: parseField(form.sellShares),
      sellPrice: parseField(form.sellPrice),
      sellFee: form.sellFee.trim() === '' ? 0 : parseField(form.sellFee),
    });
  }, [positionCalc, form.sellShares, form.sellPrice, form.sellFee]);

  const lotAnalysisMap = useMemo(() => {
    const map = new Map<string, PositionSummary['lots'][number]>();
    if (positionCalc.ok) {
      for (const lot of positionCalc.data.lots) {
        map.set(lot.id, lot);
      }
    }
    return map;
  }, [positionCalc]);

  const csvText = useMemo(() => {
    if (!positionCalc.ok) return '';
    return buildPositionCsv(
      positionCalc.data,
      saleCalc && saleCalc.ok ? saleCalc.data : null,
      {
        date: ui.csvDate,
        type: ui.csvType,
        typeRegular: ui.lotTypeRegular,
        typeDrip: ui.lotTypeDrip,
        shares: ui.csvShares,
        price: ui.csvPrice,
        fee: ui.csvFee,
        totalCost: ui.csvTotalCost,
        runningAvg: ui.csvRunningAvg,
        unrealizedPL: ui.csvUnrealizedPL,
        summarySection: ui.csvSectionSummary,
        ticker: ui.csvTicker,
        currency: ui.csvCurrency,
        totalShares: ui.csvTotalShares,
        totalInvested: ui.csvTotalInvested,
        avgCostBasis: ui.csvAvgCost,
        currentPrice: ui.csvCurrentPrice,
        marketValue: ui.csvMarketValue,
        breakEvenMove: ui.csvBreakEvenMove,
        taxSection: ui.csvSectionTax,
        method: ui.csvMethod,
        costBasisSold: ui.csvBasisSold,
        netProceeds: ui.csvNetProceeds,
        realizedGain: ui.csvRealizedGain,
        remainingAvg: ui.csvRemainingAvg,
        fifo: ui.methodFifo,
        lifo: ui.methodLifo,
        avg: ui.methodAvg,
      },
    );
  }, [positionCalc, saleCalc, ui]);

  const summaryText = useMemo(() => {
    if (!positionCalc.ok) return '';
    const d = positionCalc.data;
    const lines = [
      `${ui.summaryHeader}${d.ticker ? ` (${d.ticker})` : ''} [${d.currency}]`,
      `${ui.totalSharesLabel}: ${formatShares(lang, d.totalShares)}`,
      `${ui.totalInvestedLabel}: ${moneyFmt(d.totalInvested)}`,
      `${ui.avgCostLabel}: ${priceFmt(d.avgCostBasis)}`,
      `${ui.currentPriceLabel}: ${priceFmt(d.currentPrice)}`,
      `${ui.marketValueLabel}: ${moneyFmt(d.currentMarketValue)}`,
      `${ui.unrealizedPlLabel}: ${formatSignedMoney(d.unrealizedPL, moneyFmt)} (${formatPct2(lang, d.unrealizedPLPct, true)})`,
      `${ui.moveToBreakEvenLabel}: ${formatPct2(lang, d.moveToBreakEvenPct, true)}`,
    ];
    if (solverCalc && solverCalc.ok && solverCalc.data.status === 'solved') {
      const s = solverCalc.data;
      lines.push(
        `${ui.targetAvgLabel} (${priceFmt(s.targetAvgPrice)}): +${formatShares(lang, Number(s.sharesNeeded.toFixed(4)))} / ${moneyFmt(s.totalCashNeeded)}`,
      );
    }
    if (saleCalc && saleCalc.ok) {
      const sc = saleCalc.data;
      lines.push(
        `${ui.saleSectionTitle} (${formatShares(lang, sc.sellShares)} @ ${priceFmt(sc.sellPrice)}):`,
        `  ${ui.methodFifo}: ${formatSignedMoney(sc.methods.fifo.realizedGain, moneyFmt)}`,
        `  ${ui.methodLifo}: ${formatSignedMoney(sc.methods.lifo.realizedGain, moneyFmt)}`,
        `  ${ui.methodAvg}: ${formatSignedMoney(sc.methods.avg.realizedGain, moneyFmt)}`,
      );
    }
    return lines.join('\n');
  }, [positionCalc, solverCalc, saleCalc, ui, lang, moneyFmt, priceFmt]);

  return (
    <div className="stack">
      <div className="panel stack" style={{ gap: '0.6rem' }}>
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <span className="meta" style={{ fontWeight: 600 }}>
            {ui.presetsLabel}
          </span>
          <button type="button" className="btn" onClick={reset}>
            <IconRefresh size={16} aria-hidden />
            {ui.resetDefaultsBtn}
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
                onClick={() => applyPreset(preset)}
              >
                {presetLabel(ui, preset.id)}
              </button>
            );
          })}
        </div>
      </div>

      <div className="split">
        <div className="stack">
          <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <IconTable size={20} aria-hidden />
            {ui.positionSectionTitle}
          </h2>

          <div className="pair">
            <label>
              {ui.tickerLabel}
              <input
                type="text"
                dir="ltr"
                maxLength={16}
                placeholder={ui.tickerPlaceholder}
                value={form.ticker}
                onChange={(e) => setForm((prev) => ({ ...prev, ticker: e.target.value }))}
              />
            </label>
            <label>
              {ui.currencyLabel}
              <select
                value={form.currency}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, currency: e.target.value as CurrencyCode }))
                }
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} ({c.symbol})
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label>
            {ui.currentPriceLabel}
            <input
              type="number"
              dir="ltr"
              min={LIMITS.minPrice}
              max={LIMITS.maxPrice}
              step="any"
              value={form.currentPrice}
              onChange={(e) => setForm((prev) => ({ ...prev, currentPrice: e.target.value }))}
            />
          </label>

          <div className="stack" style={{ gap: '0.25rem' }}>
            <label className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem' }}>
              <input
                type="checkbox"
                checked={form.includeDripInBasis}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, includeDripInBasis: e.target.checked }))
                }
              />
              <span>{ui.includeDripLabel}</span>
            </label>
            <span className="meta">{ui.includeDripHint}</span>
          </div>
        </div>

        <div className="panel stack" aria-live="polite">
          <h2>{ui.summaryTitle}</h2>
          {positionCalc.ok ? (
            <div className="stack">
              <div className="stack" style={{ gap: '0.2rem' }}>
                <span className="meta">{ui.avgCostLabel}</span>
                <span className="stat" dir="ltr">
                  {priceFmt(positionCalc.data.avgCostBasis)}
                </span>
                <span className="meta">
                  {positionCalc.data.ticker ? (
                    <strong dir="ltr">{positionCalc.data.ticker} · </strong>
                  ) : null}
                  <strong dir="ltr">{formatShares(lang, positionCalc.data.totalShares)}</strong>{' '}
                  {ui.totalSharesLabel.toLowerCase()}
                </span>
              </div>

              <div className="stack" style={{ gap: '0.45rem' }}>
                <div className="row">
                  <span>{ui.totalInvestedLabel}</span>
                  <strong dir="ltr">{moneyFmt(positionCalc.data.totalInvested)}</strong>
                </div>
                <div className="row">
                  <span>{ui.totalFeesLabel}</span>
                  <strong dir="ltr">{moneyFmt(positionCalc.data.totalFees)}</strong>
                </div>
                <div className="row">
                  <span>{ui.marketValueLabel}</span>
                  <strong dir="ltr">{moneyFmt(positionCalc.data.currentMarketValue)}</strong>
                </div>
                <div className="row">
                  <span>{ui.unrealizedPlLabel}</span>
                  <strong
                    dir="ltr"
                    style={{
                      color:
                        positionCalc.data.unrealizedPL > 0
                          ? '#15803d'
                          : positionCalc.data.unrealizedPL < 0
                            ? '#b91c1c'
                            : undefined,
                    }}
                  >
                    {formatSignedMoney(positionCalc.data.unrealizedPL, moneyFmt)} (
                    {formatPct2(lang, positionCalc.data.unrealizedPLPct, true)})
                  </strong>
                </div>
                <div className="row">
                  <span>{ui.breakEvenLabel}</span>
                  <strong dir="ltr">{priceFmt(positionCalc.data.breakEvenPrice)}</strong>
                </div>
                <div className="row">
                  <span>{ui.moveToBreakEvenLabel}</span>
                  <strong
                    dir="ltr"
                    style={{
                      color: positionCalc.data.moveToBreakEvenPct > 0 ? '#b45309' : '#15803d',
                    }}
                  >
                    {positionCalc.data.moveToBreakEvenPct > 1e-9
                      ? formatPct2(lang, positionCalc.data.moveToBreakEvenPct, true)
                      : positionCalc.data.moveToBreakEvenPct < -1e-9
                        ? ui.inProfitStatus
                        : ui.atEvenStatus}
                  </strong>
                </div>
              </div>

              {positionCalc.data.dripShares > 0 && (
                <div
                  className="stack"
                  style={{
                    gap: '0.3rem',
                    paddingTop: '0.6rem',
                    borderTop: '1px solid var(--line, rgba(128,128,128,0.22))',
                    fontSize: '0.9rem',
                  }}
                >
                  <div className="row">
                    <span className="meta">{ui.dripSharesNote}</span>
                    <strong dir="ltr">{formatShares(lang, positionCalc.data.dripShares)}</strong>
                  </div>
                  <div className="row">
                    <span className="meta">{ui.taxVsCashNote}</span>
                    <strong dir="ltr">{priceFmt(positionCalc.data.taxAvgCostBasis)}</strong>
                  </div>
                  <div className="row">
                    <span className="meta">{ui.cashBasisNote}</span>
                    <strong dir="ltr">{priceFmt(positionCalc.data.cashAvgCostBasis)}</strong>
                  </div>
                </div>
              )}

              {positionCalc.data.drawdownFromAvgPct < -0.05 && (
                <div
                  className="stack"
                  style={{
                    gap: '0.25rem',
                    padding: '0.7rem 0.85rem',
                    borderRadius: '8px',
                    border: '1px solid rgba(217, 119, 6, 0.35)',
                    background: 'rgba(245, 158, 11, 0.08)',
                  }}
                >
                  <strong style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.9rem' }}>
                    <IconAlertTriangle size={16} aria-hidden />
                    {ui.asymmetryCalloutTitle}
                  </strong>
                  <span className="meta">
                    <strong dir="ltr">{formatPct2(lang, positionCalc.data.drawdownFromAvgPct, true)}</strong>{' '}
                    {ui.drawdownLabel} →{' '}
                    <strong dir="ltr">{formatPct2(lang, positionCalc.data.moveToBreakEvenPct, true)}</strong>.{' '}
                    {ui.asymmetryCalloutBody}
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div role="alert" className="meta" style={{ color: '#b91c1c', fontWeight: 600 }}>
              {formatError(ui, positionCalc.error, positionCalc.lotIndex)}
            </div>
          )}
        </div>
      </div>

      <div className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <h3>{ui.lotsTableTitle}</h3>
          <button
            type="button"
            className="btn primary"
            disabled={form.lots.length >= LIMITS.maxLots}
            onClick={addLot}
          >
            <IconPlus size={16} aria-hidden />
            {ui.addLotBtn}
          </button>
        </div>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{ui.lotDateCol}</th>
                <th>{ui.lotSharesCol}</th>
                <th>{ui.lotPriceCol}</th>
                <th>{ui.lotFeeCol}</th>
                <th>{ui.lotDripCol}</th>
                <th>{ui.lotTotalCol}</th>
                <th>{ui.lotUnitCol}</th>
                <th>{ui.lotAvgCol}</th>
                <th>{ui.lotPlCol}</th>
                <th>{ui.lotActionsCol}</th>
              </tr>
            </thead>
            <tbody>
              {form.lots.map((lot, idx) => {
                const analyzed = lotAnalysisMap.get(lot.id);
                return (
                  <tr key={lot.id}>
                    <td>
                      <input
                        type="date"
                        dir="ltr"
                        aria-label={`${ui.lotDateCol} #${idx + 1}`}
                        value={lot.date}
                        onChange={(e) => updateLot(lot.id, { date: e.target.value })}
                        style={{ minWidth: '8.2rem' }}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        dir="ltr"
                        aria-label={`${ui.lotSharesCol} #${idx + 1}`}
                        min={LIMITS.minShares}
                        max={LIMITS.maxShares}
                        step="any"
                        value={lot.shares}
                        onChange={(e) => updateLot(lot.id, { shares: e.target.value })}
                        style={{ minWidth: '5.5rem' }}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        dir="ltr"
                        aria-label={`${ui.lotPriceCol} #${idx + 1}`}
                        min={LIMITS.minPrice}
                        max={LIMITS.maxPrice}
                        step="any"
                        value={lot.price}
                        onChange={(e) => updateLot(lot.id, { price: e.target.value })}
                        style={{ minWidth: '6rem' }}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        dir="ltr"
                        aria-label={`${ui.lotFeeCol} #${idx + 1}`}
                        min={LIMITS.minFee}
                        max={LIMITS.maxFee}
                        step="any"
                        value={lot.fee}
                        onChange={(e) => updateLot(lot.id, { fee: e.target.value })}
                        style={{ minWidth: '4.8rem' }}
                      />
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <input
                        type="checkbox"
                        aria-label={`${ui.lotDripCol} #${idx + 1}`}
                        checked={lot.isDrip}
                        onChange={(e) => updateLot(lot.id, { isDrip: e.target.checked })}
                      />
                    </td>
                    <td dir="ltr">{analyzed ? moneyFmt(analyzed.totalCost) : '—'}</td>
                    <td dir="ltr">{analyzed ? priceFmt(analyzed.effectiveUnitCost) : '—'}</td>
                    <td dir="ltr">{analyzed ? priceFmt(analyzed.runningAvgCost) : '—'}</td>
                    <td
                      dir="ltr"
                      style={{
                        color: analyzed
                          ? analyzed.unrealizedPL > 0
                            ? '#15803d'
                            : analyzed.unrealizedPL < 0
                              ? '#b91c1c'
                              : undefined
                          : undefined,
                      }}
                    >
                      {analyzed ? formatSignedMoney(analyzed.unrealizedPL, moneyFmt) : '—'}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn"
                        aria-label={`${ui.removeLotAria} #${idx + 1}`}
                        disabled={form.lots.length <= 1}
                        onClick={() => removeLot(lot.id)}
                      >
                        <IconTrash size={15} aria-hidden />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {positionCalc.ok && (
        <div className="panel">
          <LotPriceChart summary={positionCalc.data} ui={ui} priceFmt={priceFmt} />
        </div>
      )}

      <div className="panel stack">
        <div className="stack" style={{ gap: '0.25rem' }}>
          <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <IconCalculator size={20} aria-hidden />
            {ui.solverSectionTitle}
          </h2>
          <span className="meta">{ui.solverSubtitle}</span>
        </div>

        <div className="split">
          <div className="stack">
            <div className="pair">
              <label>
                {ui.targetAvgLabel}
                <input
                  type="number"
                  dir="ltr"
                  min={LIMITS.minPrice}
                  max={LIMITS.maxPrice}
                  step="any"
                  value={form.targetAvgPrice}
                  onChange={(e) => setForm((prev) => ({ ...prev, targetAvgPrice: e.target.value }))}
                />
              </label>
              <label>
                {ui.solverBuyPriceLabel}
                <input
                  type="number"
                  dir="ltr"
                  min={LIMITS.minPrice}
                  max={LIMITS.maxPrice}
                  step="any"
                  value={form.solverBuyPrice}
                  onChange={(e) => setForm((prev) => ({ ...prev, solverBuyPrice: e.target.value }))}
                />
              </label>
            </div>
            <div className="pair">
              <label>
                {ui.solverBuyFeeLabel}
                <input
                  type="number"
                  dir="ltr"
                  min={LIMITS.minFee}
                  max={LIMITS.maxFee}
                  step="any"
                  value={form.solverBuyFee}
                  onChange={(e) => setForm((prev) => ({ ...prev, solverBuyFee: e.target.value }))}
                />
              </label>
              <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                <button
                  type="button"
                  className="btn"
                  onClick={() =>
                    setForm((prev) => ({ ...prev, solverBuyPrice: prev.currentPrice }))
                  }
                >
                  {ui.useCurrentPriceBtn}
                </button>
              </div>
            </div>
          </div>

          <div className="stack" aria-live="polite">
            {!solverCalc ? null : !solverCalc.ok ? (
              <div role="alert" className="meta" style={{ color: '#b91c1c', fontWeight: 600 }}>
                {formatError(ui, solverCalc.error)}
              </div>
            ) : solverCalc.data.status === 'already_at_or_below' ? (
              <div className="meta" style={{ display: 'flex', gap: '0.45rem', alignItems: 'flex-start' }}>
                <IconInfoCircle size={18} aria-hidden />
                <span>{ui.solverAlreadyAtTarget}</span>
              </div>
            ) : solverCalc.data.status === 'buy_above_avg' ? (
              <div
                role="alert"
                className="meta"
                style={{ color: '#b45309', display: 'flex', gap: '0.45rem', alignItems: 'flex-start' }}
              >
                <IconAlertTriangle size={18} aria-hidden />
                <span>{ui.solverBuyAboveAvg}</span>
              </div>
            ) : solverCalc.data.status === 'unreachable_below_buy' ? (
              <div
                role="alert"
                className="meta"
                style={{ color: '#b91c1c', display: 'flex', gap: '0.45rem', alignItems: 'flex-start' }}
              >
                <IconAlertTriangle size={18} aria-hidden />
                <span>{ui.solverUnreachable}</span>
              </div>
            ) : (
              <div className="stack" style={{ gap: '0.4rem' }}>
                <span className="meta">{ui.solverSharesNeeded}</span>
                <span className="stat" dir="ltr">
                  {formatShares(lang, Number(solverCalc.data.sharesNeeded.toFixed(4)))}
                </span>
                <div className="row">
                  <span>{ui.solverWholeShares}</span>
                  <strong dir="ltr">{formatShares(lang, solverCalc.data.wholeSharesNeeded)}</strong>
                </div>
                <div className="row">
                  <span>{ui.solverCashForShares}</span>
                  <strong dir="ltr">{moneyFmt(solverCalc.data.cashForShares)}</strong>
                </div>
                <div className="row">
                  <span>{ui.solverTotalCash}</span>
                  <strong dir="ltr">{moneyFmt(solverCalc.data.totalCashNeeded)}</strong>
                </div>
                <div className="row">
                  <span>{ui.solverNewTotalShares}</span>
                  <strong dir="ltr">
                    {formatShares(lang, Number(solverCalc.data.newTotalShares.toFixed(4)))}
                  </strong>
                </div>
                <div className="row">
                  <span>{ui.solverNewInvested}</span>
                  <strong dir="ltr">{moneyFmt(solverCalc.data.newTotalInvested)}</strong>
                </div>
                <div className="row">
                  <span>{ui.solverNewAvg}</span>
                  <strong dir="ltr">{priceFmt(solverCalc.data.newAvgCost)}</strong>
                </div>
              </div>
            )}
          </div>
        </div>

        {targetCurve.length >= 2 && (
          <div style={{ paddingTop: '0.5rem' }}>
            <TargetCurveChart
              curve={targetCurve}
              solver={solverCalc && solverCalc.ok ? solverCalc.data : null}
              ui={ui}
              lang={lang}
              priceFmt={priceFmt}
            />
          </div>
        )}
      </div>

      <div className="panel stack">
        <div className="stack" style={{ gap: '0.25rem' }}>
          <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <IconAdjustments size={20} aria-hidden />
            {ui.saleSectionTitle}
          </h2>
          <span className="meta">{ui.saleSubtitle}</span>
        </div>

        {positionCalc.ok && !positionCalc.data.includeDripInBasis && positionCalc.data.dripShares > 0 && (
          <div className="meta" style={{ color: '#b45309' }}>
            {ui.noSaleBasisWarning}
          </div>
        )}

        <div className="pair">
          <label>
            {ui.sellSharesLabel}
            <input
              type="number"
              dir="ltr"
              min={LIMITS.minShares}
              step="any"
              value={form.sellShares}
              onChange={(e) => setForm((prev) => ({ ...prev, sellShares: e.target.value }))}
            />
          </label>
          <label>
            {ui.sellPriceLabel}
            <input
              type="number"
              dir="ltr"
              min={LIMITS.minPrice}
              max={LIMITS.maxPrice}
              step="any"
              value={form.sellPrice}
              onChange={(e) => setForm((prev) => ({ ...prev, sellPrice: e.target.value }))}
            />
          </label>
        </div>

        <div className="pair">
          <label>
            {ui.sellFeeLabel}
            <input
              type="number"
              dir="ltr"
              min={LIMITS.minFee}
              max={LIMITS.maxFee}
              step="any"
              value={form.sellFee}
              onChange={(e) => setForm((prev) => ({ ...prev, sellFee: e.target.value }))}
            />
          </label>
          <div style={{ display: 'flex', alignItems: 'flex-end' }}>
            <button
              type="button"
              className="btn"
              disabled={!positionCalc.ok}
              onClick={() => {
                if (positionCalc.ok) {
                  setForm((prev) => ({
                    ...prev,
                    sellShares: String(Number(positionCalc.data.totalShares.toFixed(6))),
                  }));
                }
              }}
            >
              {ui.sellAllBtn}
            </button>
          </div>
        </div>

        {!saleCalc ? null : !saleCalc.ok ? (
          <div role="alert" className="meta" style={{ color: '#b91c1c', fontWeight: 600 }}>
            {formatError(ui, saleCalc.error)}
          </div>
        ) : (
          <div className="stack" aria-live="polite">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
              <span className="meta">
                {ui.netProceedsLabel}: <strong dir="ltr">{moneyFmt(saleCalc.data.netProceeds)}</strong>
              </span>
              <span className="meta">
                {ui.gainSpreadLabel}: <strong dir="ltr">{moneyFmt(saleCalc.data.gainSpread)}</strong>
              </span>
            </div>

            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.methodCol}</th>
                    <th>{ui.costBasisSoldCol}</th>
                    <th>{ui.realizedGainCol}</th>
                    <th>{ui.realizedPctCol}</th>
                    <th>{ui.remainingSharesCol}</th>
                    <th>{ui.remainingAvgCol}</th>
                  </tr>
                </thead>
                <tbody>
                  {(['fifo', 'lifo', 'avg'] as const).map((method) => {
                    const row = saleCalc.data.methods[method];
                    const isLowest =
                      saleCalc.data.lowestTaxMethod === method && saleCalc.data.gainSpread > 0.005;
                    return (
                      <tr key={method}>
                        <td>
                          <div className="stack" style={{ gap: '0.15rem' }}>
                            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                              {methodLabel(ui, method)}
                              {isLowest && (
                                <span
                                  style={{
                                    fontSize: '0.72rem',
                                    padding: '0.1rem 0.45rem',
                                    borderRadius: '999px',
                                    background: 'rgba(22, 163, 74, 0.14)',
                                    color: '#15803d',
                                    fontWeight: 600,
                                  }}
                                >
                                  {ui.lowestGainBadge}
                                </span>
                              )}
                            </strong>
                            <span className="meta" style={{ fontSize: '0.78rem' }}>
                              {methodDesc(ui, method)}
                            </span>
                            {row.consumedLots.length > 0 && (
                              <span className="meta" style={{ fontSize: '0.74rem' }}>
                                {ui.consumedLotsLabel}:{' '}
                                <span dir="ltr">
                                  {row.consumedLots
                                    .map(
                                      (c) =>
                                        `${formatShares(lang, Number(c.sharesSold.toFixed(4)))} @ ${priceFmt(c.unitCost)}`,
                                    )
                                    .join(' + ')}
                                </span>
                              </span>
                            )}
                          </div>
                        </td>
                        <td dir="ltr">{moneyFmt(row.costBasisSold)}</td>
                        <td
                          dir="ltr"
                          style={{
                            fontWeight: 700,
                            color:
                              row.realizedGain > 0
                                ? '#15803d'
                                : row.realizedGain < 0
                                  ? '#b91c1c'
                                  : undefined,
                          }}
                        >
                          {formatSignedMoney(row.realizedGain, moneyFmt)}
                        </td>
                        <td dir="ltr">{formatPct2(lang, row.realizedGainPct, true)}</td>
                        <td dir="ltr">{formatShares(lang, Number(row.remainingShares.toFixed(6)))}</td>
                        <td dir="ltr">
                          {row.remainingShares > 1e-9 ? priceFmt(row.remainingAvgCost) : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      <div className="panel stack">
        <h3>{ui.exportTitle}</h3>
        <div className="actions" style={{ flexWrap: 'wrap' }}>
          <Copy text={summaryText} common={common}>
            {ui.copySummaryBtn}
          </Copy>
          <Download
            common={common}
            text={csvText}
            name="stock-cost-basis.csv"
            type="text/csv"
          />
        </div>
        {summaryText && (
          <pre className="output" dir="ltr" style={{ whiteSpace: 'pre-wrap', overflowX: 'auto' }}>
            <code className="output" dir="ltr">
              {summaryText}
            </code>
          </pre>
        )}
        <p className="meta" style={{ display: 'flex', gap: '0.4rem', alignItems: 'flex-start', margin: 0 }}>
          <IconInfoCircle size={16} aria-hidden />
          <span>{ui.disclaimer}</span>
        </p>
      </div>
    </div>
  );
}
