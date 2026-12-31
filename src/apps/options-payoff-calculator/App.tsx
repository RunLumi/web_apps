import { useMemo, useRef, useState, type MouseEvent } from 'react';
import { Copy, Download } from '../../components/Controls';
import { csvLayoutFor, formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  buildChartGeometry,
  buildPayoffSummaryText,
  buildScenarioCsv,
  calculatePayoff,
  DEFAULT_CHART_LAYOUT,
  DEFAULT_PRESET_ID,
  getPreset,
  LIMITS,
  PRESET_IDS,
  type Breakeven,
  type LegSide,
  type LegType,
  type OptionLeg,
  type PresetId,
  type ScenarioTag,
} from './options';

type EditableLeg = {
  id: string;
  side: LegSide;
  type: LegType;
  strike: string;
  premium: string;
  contracts: string;
};

function toEditableLegs(legs: readonly OptionLeg[]): EditableLeg[] {
  return legs.map((leg) => ({
    id: leg.id,
    side: leg.side,
    type: leg.type,
    strike: String(leg.strike),
    premium: String(leg.premium),
    contracts: String(leg.contracts),
  }));
}

function parseField(raw: string): number {
  return raw.trim() === '' ? Number.NaN : Number(raw);
}

function toLegInputs(rows: readonly EditableLeg[]): OptionLeg[] {
  return rows.map((row) => ({
    id: row.id,
    side: row.side,
    type: row.type,
    strike: parseField(row.strike),
    premium: row.type === 'stock' ? 0 : parseField(row.premium),
    contracts: parseField(row.contracts),
  }));
}

function computeAutoRange(
  currentPriceRaw: string,
  legs: readonly EditableLeg[],
): { min: number; max: number } {
  const current = parseField(currentPriceRaw);
  const points: number[] = [];
  if (Number.isFinite(current) && current > 0) points.push(current);
  for (const leg of legs) {
    const k = parseField(leg.strike);
    if (Number.isFinite(k) && k > 0) points.push(k);
  }
  const anchor = points.length > 0 ? points[0] : 100;
  const lo = points.length > 0 ? Math.min(...points) : anchor;
  const hi = points.length > 0 ? Math.max(...points) : anchor;
  const span = Math.max(hi - lo, anchor * 0.3);
  const pad = span * 0.45;
  const min = Math.max(0, Math.floor((lo - pad) * 100) / 100);
  const max = Math.max(min + 1, Math.ceil((hi + pad) * 100) / 100);
  return { min, max };
}

export default function App({ lang, ui, common }: AppProps) {
  const initialPreset = getPreset(DEFAULT_PRESET_ID);
  const nextIdRef = useRef(initialPreset.legs.length + 1);
  const [activePreset, setActivePreset] = useState<PresetId | 'custom'>(DEFAULT_PRESET_ID);
  const [legs, setLegs] = useState<EditableLeg[]>(() => toEditableLegs(initialPreset.legs));
  const [currentPrice, setCurrentPrice] = useState<string>(() => String(initialPreset.currentPrice));
  const [multiplier, setMultiplier] = useState<string>(() => String(initialPreset.multiplier));
  const [minPrice, setMinPrice] = useState<string>(() => String(initialPreset.minPrice));
  const [maxPrice, setMaxPrice] = useState<string>(() => String(initialPreset.maxPrice));
  const [inspectPrice, setInspectPrice] = useState<number>(initialPreset.currentPrice);
  const [isHoveringChart, setIsHoveringChart] = useState<boolean>(false);

  const formatMoney = (value: number) =>
    formatNumber(lang, value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const formatSignedMoney = (value: number) => {
    const clean = Math.abs(value) < 0.005 ? 0 : value;
    const formatted = formatMoney(clean);
    return clean > 0 ? `+${formatted}` : formatted;
  };

  const formatPrice = (value: number) =>
    formatNumber(lang, value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const formatCompact = (value: number) =>
    formatNumber(lang, value, { maximumFractionDigits: Math.abs(value) >= 100 ? 0 : 2 });

  const formatPct = (pct: number) => {
    const clean = Math.abs(pct) < 0.005 ? 0 : pct;
    const num = formatNumber(lang, clean, { minimumFractionDigits: 1, maximumFractionDigits: 2 });
    return `${clean > 0 ? '+' : ''}${num}%`;
  };

  const applyPreset = (id: PresetId) => {
    const preset = getPreset(id);
    nextIdRef.current = preset.legs.length + 1;
    setActivePreset(id);
    setLegs(toEditableLegs(preset.legs));
    setCurrentPrice(String(preset.currentPrice));
    setMultiplier(String(preset.multiplier));
    setMinPrice(String(preset.minPrice));
    setMaxPrice(String(preset.maxPrice));
    setInspectPrice(preset.currentPrice);
  };

  const resetCurrentPreset = () => {
    const target: PresetId = activePreset === 'custom' ? DEFAULT_PRESET_ID : activePreset;
    applyPreset(target);
  };

  const updateLeg = (
    id: string,
    field: keyof Omit<EditableLeg, 'id'>,
    value: string,
  ) => {
    setActivePreset('custom');
    setLegs((prev) =>
      prev.map((row) => {
        if (row.id !== id) return row;
        if (field === 'type' && value === 'stock') {
          return { ...row, type: 'stock', premium: '0' };
        }
        return { ...row, [field]: value };
      }),
    );
  };

  const addLeg = () => {
    if (legs.length >= LIMITS.maxLegs) return;
    const idNum = nextIdRef.current++;
    const baseStrike = parseField(currentPrice);
    const strikeVal = Number.isFinite(baseStrike) && baseStrike > 0 ? baseStrike : 100;
    setActivePreset('custom');
    setLegs((prev) => [
      ...prev,
      {
        id: `leg-${idNum}`,
        side: 'long',
        type: 'call',
        strike: String(strikeVal),
        premium: '2.5',
        contracts: '1',
      },
    ]);
  };

  const removeLeg = (id: string) => {
    if (legs.length <= LIMITS.minLegs) return;
    setActivePreset('custom');
    setLegs((prev) => prev.filter((row) => row.id !== id));
  };

  const handleAutoRange = () => {
    const next = computeAutoRange(currentPrice, legs);
    setMinPrice(String(next.min));
    setMaxPrice(String(next.max));
  };

  const calc = useMemo(
    () =>
      calculatePayoff({
        legs: toLegInputs(legs),
        currentPrice: parseField(currentPrice),
        minPrice: parseField(minPrice),
        maxPrice: parseField(maxPrice),
        multiplier: parseField(multiplier),
      }),
    [legs, currentPrice, minPrice, maxPrice, multiplier],
  );

  const chart = useMemo(
    () => (calc.ok ? buildChartGeometry(calc.data, DEFAULT_CHART_LAYOUT) : null),
    [calc],
  );

  const formatBreakevenItem = (be: Breakeven): string => {
    if (be.kind === 'point') return formatPrice(be.price);
    if (be.end === null) return `${formatPrice(be.start)} ${ui.breakevenAndAbove}`;
    return `${formatPrice(be.start)} – ${formatPrice(be.end)}`;
  };

  const formatTags = (tags: readonly ScenarioTag[]): string =>
    tags.map((tag) => ui[`tag_${tag}`] ?? tag).join(', ');

  const activeStrategyLabel =
    activePreset === 'custom'
      ? ui.customStrategyLabel
      : (ui[`preset_${activePreset}`] ?? activePreset);

  const csv = useMemo(() => {
    if (!calc.ok) return '';
    return buildScenarioCsv(
      calc.data.scenarioRows,
      {
        price: ui.csvPrice,
        changePct: ui.csvChangePct,
        pnl: ui.csvPnl,
        returnOnRiskPct: ui.csvReturnOnRiskPct,
        markers: ui.csvMarkers,
      },
      formatTags,
      csvLayoutFor(lang),
    );
  }, [calc, lang, ui]);

  const summaryText = useMemo(() => {
    if (!calc.ok) return '';
    return buildPayoffSummaryText(
      calc.data,
      {
        title: ui.summaryTitle,
        strategyLabel: ui.summaryStrategyLabel,
        strategyName: activeStrategyLabel,
        underlyingLabel: ui.summaryUnderlyingLabel,
        multiplierLabel: ui.summaryMultiplierLabel,
        legsHeading: ui.summaryLegsHeading,
        sideLong: ui.sideLong,
        sideShort: ui.sideShort,
        typeCall: ui.typeCall,
        typePut: ui.typePut,
        typeStock: ui.typeStock,
        strikeLabel: ui.summaryStrikeLabel,
        entryLabel: ui.summaryEntryLabel,
        premiumLabel: ui.summaryPremiumLabel,
        netOptionLabel: ui.netOptionLabel,
        netEntryLabel: ui.netEntryLabel,
        netDebitTag: ui.netDebitTag,
        netCreditTag: ui.netCreditTag,
        evenTag: ui.evenTag,
        maxProfitLabel: ui.maxProfitLabel,
        maxLossLabel: ui.maxLossLabel,
        unlimitedLabel: ui.unlimitedLabel,
        riskRewardLabel: ui.riskRewardLabel,
        breakevenLabel: ui.breakevenLabel,
        breakevenNone: ui.breakevenNone,
        breakevenAndAbove: ui.breakevenAndAbove,
        currentPnlLabel: ui.currentPnlLabel,
        disclaimer: ui.disclaimer,
      },
      formatSignedMoney,
      formatPrice,
      (value) => formatNumber(lang, value, { maximumFractionDigits: 20 }),
    );
  }, [calc, activeStrategyLabel, lang, ui]);

  const clampedInspectPrice = calc.ok
    ? Math.min(calc.data.maxPrice, Math.max(calc.data.minPrice, inspectPrice))
    : 0;
  const inspectPnl = calc.ok ? calc.data.evalPayoff(clampedInspectPrice) : 0;
  const inspectChangePct =
    calc.ok && calc.data.currentPrice > 0
      ? ((clampedInspectPrice - calc.data.currentPrice) / calc.data.currentPrice) * 100
      : 0;

  const inspectStep = calc.ok
    ? Math.max(0.01, Number(((calc.data.maxPrice - calc.data.minPrice) / 200).toFixed(2)))
    : 0.5;

  const handleChartPointerMove = (e: MouseEvent<SVGSVGElement>) => {
    if (!calc.ok || !chart) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const svgX = ((e.clientX - rect.left) / rect.width) * chart.width;
    const frac = Math.min(1, Math.max(0, (svgX - chart.padLeft) / chart.plotW));
    const price = chart.minPrice + frac * (chart.maxPrice - chart.minPrice);
    setIsHoveringChart(true);
    setInspectPrice(Number(price.toFixed(2)));
  };

  const renderEntryCashFlow = (cashFlow: number) => {
    if (cashFlow > 0) {
      return (
        <>
          <strong dir="ltr" style={{ color: '#15803d' }}>
            +{formatMoney(cashFlow)}
          </strong>{' '}
          <span className="meta">({ui.netCreditTag})</span>
        </>
      );
    }
    if (cashFlow < 0) {
      return (
        <>
          <strong dir="ltr" style={{ color: '#b91c1c' }}>
            {formatMoney(Math.abs(cashFlow))}
          </strong>{' '}
          <span className="meta">({ui.netDebitTag})</span>
        </>
      );
    }
    return (
      <>
        <strong dir="ltr">{formatMoney(0)}</strong>{' '}
        <span className="meta">({ui.evenTag})</span>
      </>
    );
  };

  const errorMessage = !calc.ok
    ? `${calc.legIndex !== undefined ? `${ui.err_legPrefix} ${calc.legIndex + 1}: ` : ''}${
        ui['err_' + calc.error] ?? ui.err_invalidNumber
      }`
    : null;

  const inspectX =
    calc.ok && chart
      ? chart.padLeft +
        ((clampedInspectPrice - chart.minPrice) / Math.max(1e-6, chart.maxPrice - chart.minPrice)) *
          chart.plotW
      : 0;
  const inspectY =
    calc.ok && chart
      ? chart.padTop +
        chart.plotH -
        ((inspectPnl - chart.yMin) / Math.max(1e-6, chart.yMax - chart.yMin)) * chart.plotH
      : 0;

  return (
    <div className="stack">
      <div
        className="panel"
        style={{
          borderInlineStart: '3px solid #d97706',
          background: 'rgba(217, 119, 6, 0.06)',
        }}
      >
        <p className="meta" style={{ margin: 0 }}>
          {ui.disclaimer}
        </p>
      </div>

      <section className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <h2>{ui.presetsTitle}</h2>
          <span className="meta">{activeStrategyLabel}</span>
        </div>
        <div className="actions" style={{ flexWrap: 'wrap' }}>
          {PRESET_IDS.map((id) => (
            <button
              key={id}
              type="button"
              className={activePreset === id ? 'btn primary' : 'btn'}
              aria-pressed={activePreset === id}
              onClick={() => applyPreset(id)}
            >
              {ui[`preset_${id}`] ?? id}
            </button>
          ))}
        </div>
      </section>

      <section className="panel stack">
        <h2>{ui.settingsTitle}</h2>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
            gap: '0.9rem',
            alignItems: 'end',
          }}
        >
          <label>
            {ui.currentPriceLabel}
            <input
              type="number"
              min={LIMITS.minCurrentPrice}
              max={LIMITS.maxStrike}
              step="any"
              value={currentPrice}
              onChange={(e) => setCurrentPrice(e.target.value)}
            />
          </label>

          <label>
            {ui.multiplierLabel}
            <input
              type="number"
              min={LIMITS.minMultiplier}
              max={LIMITS.maxMultiplier}
              step="any"
              value={multiplier}
              onChange={(e) => setMultiplier(e.target.value)}
            />
          </label>

          <label>
            {ui.minPriceLabel}
            <input
              type="number"
              min={LIMITS.minPriceBound}
              max={LIMITS.maxPriceBound}
              step="any"
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value)}
            />
          </label>

          <label>
            {ui.maxPriceLabel}
            <input
              type="number"
              min={LIMITS.minPriceBound}
              max={LIMITS.maxPriceBound}
              step="any"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
            />
          </label>

          <button type="button" className="btn" onClick={handleAutoRange}>
            {ui.autoRangeBtn}
          </button>
        </div>
        <p className="meta" style={{ margin: 0 }}>
          {ui.multiplierHint}
        </p>
      </section>

      <section className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <div className="row" style={{ gap: '0.6rem', flexWrap: 'wrap' }}>
            <h2>{ui.legsTitle}</h2>
            <span className="meta" dir="ltr">
              {legs.length} {ui.legsCountNote} {LIMITS.maxLegs} {ui.legsLimitSuffix}
            </span>
          </div>
          <div className="actions">
            <button
              type="button"
              className="btn"
              disabled={legs.length >= LIMITS.maxLegs}
              onClick={addLeg}
            >
              {ui.addLeg}
            </button>
            <button type="button" className="btn" onClick={resetCurrentPreset}>
              {ui.resetPreset}
            </button>
          </div>
        </div>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{ui.sideCol}</th>
                <th>{ui.typeCol}</th>
                <th>{ui.strikeCol}</th>
                <th>{ui.premiumCol}</th>
                <th>{ui.contractsCol}</th>
                <th>{ui.actionsCol}</th>
              </tr>
            </thead>
            <tbody>
              {legs.map((leg, index) => {
                const isStock = leg.type === 'stock';
                return (
                  <tr key={leg.id}>
                    <td>
                      <select
                        aria-label={`${ui.sideCol} ${index + 1}`}
                        value={leg.side}
                        onChange={(e) => updateLeg(leg.id, 'side', e.target.value)}
                        style={{ minWidth: '6.8rem' }}
                      >
                        <option value="long">{ui.sideLong}</option>
                        <option value="short">{ui.sideShort}</option>
                      </select>
                    </td>
                    <td>
                      <select
                        aria-label={`${ui.typeCol} ${index + 1}`}
                        value={leg.type}
                        onChange={(e) => updateLeg(leg.id, 'type', e.target.value)}
                        style={{ minWidth: '7.5rem' }}
                      >
                        <option value="call">{ui.typeCall}</option>
                        <option value="put">{ui.typePut}</option>
                        <option value="stock">{ui.typeStock}</option>
                      </select>
                    </td>
                    <td>
                      <input
                        type="number"
                        aria-label={`${ui.strikeCol} ${index + 1}`}
                        min={LIMITS.minStrike}
                        max={LIMITS.maxStrike}
                        step="any"
                        value={leg.strike}
                        onChange={(e) => updateLeg(leg.id, 'strike', e.target.value)}
                        style={{ minWidth: '6rem' }}
                      />
                    </td>
                    <td>
                      {isStock ? (
                        <span className="meta">{ui.notApplicable}</span>
                      ) : (
                        <input
                          type="number"
                          aria-label={`${ui.premiumCol} ${index + 1}`}
                          min={LIMITS.minPremium}
                          max={LIMITS.maxPremium}
                          step="any"
                          value={leg.premium}
                          onChange={(e) => updateLeg(leg.id, 'premium', e.target.value)}
                          style={{ minWidth: '5.5rem' }}
                        />
                      )}
                    </td>
                    <td>
                      <input
                        type="number"
                        aria-label={`${ui.contractsCol} ${index + 1}`}
                        min={LIMITS.minContracts}
                        max={LIMITS.maxContracts}
                        step="1"
                        value={leg.contracts}
                        onChange={(e) => updateLeg(leg.id, 'contracts', e.target.value)}
                        style={{ minWidth: '4.5rem' }}
                      />
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn"
                        aria-label={`${ui.removeLeg} ${index + 1}`}
                        disabled={legs.length <= LIMITS.minLegs}
                        onClick={() => removeLeg(leg.id)}
                      >
                        {ui.removeLeg}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {errorMessage && <p role="alert">{errorMessage}</p>}
      </section>

      {calc.ok && chart && (
        <>
          <section className="stack" aria-live="polite">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <h2>{ui.statsTitle}</h2>
              <div className="actions" style={{ flexWrap: 'wrap' }}>
                <Copy common={common} text={summaryText}>
                  {ui.copySummary}
                </Copy>
                <Download
                  common={common}
                  text={'\ufeff' + csv}
                  name="options-payoff-scenarios.csv"
                  type="text/csv"
                />
                <Copy common={common} text={csv}>
                  {ui.copyCsv}
                </Copy>
              </div>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))',
                gap: '0.85rem',
              }}
            >
              <div className="panel stack" style={{ gap: '0.2rem' }}>
                <span className="meta">{ui.maxProfitLabel}</span>
                <span
                  className="stat"
                  dir="ltr"
                  style={{
                    color:
                      calc.data.maxProfit.unlimited || (calc.data.maxProfit.value ?? 0) > 0
                        ? '#15803d'
                        : (calc.data.maxProfit.value ?? 0) < 0
                          ? '#b91c1c'
                          : undefined,
                  }}
                >
                  {calc.data.maxProfit.unlimited
                    ? ui.unlimitedLabel
                    : formatSignedMoney(calc.data.maxProfit.value ?? 0)}
                </span>
              </div>

              <div className="panel stack" style={{ gap: '0.2rem' }}>
                <span className="meta">{ui.maxLossLabel}</span>
                <span
                  className="stat"
                  dir="ltr"
                  style={{
                    color:
                      calc.data.maxLoss.unlimited || (calc.data.maxLoss.value ?? 0) < 0
                        ? '#b91c1c'
                        : (calc.data.maxLoss.value ?? 0) > 0
                          ? '#15803d'
                          : undefined,
                  }}
                >
                  {calc.data.maxLoss.unlimited
                    ? ui.unlimitedLabel
                    : formatSignedMoney(calc.data.maxLoss.value ?? 0)}
                </span>
              </div>

              <div className="panel stack" style={{ gap: '0.2rem' }}>
                <span className="meta">{ui.breakevenLabel}</span>
                <span className="stat" dir="ltr">
                  {calc.data.breakevens.length === 0
                    ? ui.breakevenNone
                    : calc.data.breakevens.map(formatBreakevenItem).join(', ')}
                </span>
              </div>

              <div className="panel stack" style={{ gap: '0.2rem' }}>
                <span className="meta">{ui.currentPnlLabel}</span>
                <span
                  className="stat"
                  dir="ltr"
                  style={{
                    color:
                      calc.data.currentPnl > 0
                        ? '#15803d'
                        : calc.data.currentPnl < 0
                          ? '#b91c1c'
                          : undefined,
                  }}
                >
                  {formatSignedMoney(calc.data.currentPnl)}
                </span>
              </div>

              <div className="panel stack" style={{ gap: '0.2rem' }}>
                <span className="meta">{ui.riskRewardLabel}</span>
                <span className="stat" dir="ltr">
                  {calc.data.riskRewardRatio !== null
                    ? `${formatNumber(lang, calc.data.riskRewardRatio, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })} : 1`
                    : ui.ratioNa}
                </span>
              </div>

              <div className="panel stack" style={{ gap: '0.3rem' }}>
                <span className="meta">{ui.netOptionLabel}</span>
                <div>{renderEntryCashFlow(calc.data.netOptionCashFlow)}</div>
                {calc.data.hasStockLegs && (
                  <div className="stack" style={{ gap: '0.1rem', marginTop: '0.25rem' }}>
                    <span className="meta">{ui.netEntryLabel}</span>
                    <div>{renderEntryCashFlow(calc.data.netEntryCashFlow)}</div>
                  </div>
                )}
              </div>
            </div>
          </section>

          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <h3>{ui.chartTitle}</h3>
              <div
                className="actions"
                style={{ gap: '0.9rem', fontSize: '0.88rem', flexWrap: 'wrap' }}
              >
                <span className="row" style={{ gap: '0.35rem' }}>
                  <span
                    aria-hidden="true"
                    style={{
                      width: '14px',
                      height: '10px',
                      background: 'rgba(22, 163, 74, 0.28)',
                      border: '1px solid #16a34a',
                      display: 'inline-block',
                    }}
                  />
                  {ui.chartLegendProfit}
                </span>
                <span className="row" style={{ gap: '0.35rem' }}>
                  <span
                    aria-hidden="true"
                    style={{
                      width: '14px',
                      height: '10px',
                      background: 'rgba(220, 38, 38, 0.26)',
                      border: '1px solid #dc2626',
                      display: 'inline-block',
                    }}
                  />
                  {ui.chartLegendLoss}
                </span>
                <span className="row" style={{ gap: '0.35rem' }}>
                  <span
                    aria-hidden="true"
                    style={{
                      width: '16px',
                      height: '0px',
                      borderTop: '2px dashed #2563eb',
                      display: 'inline-block',
                    }}
                  />
                  {ui.chartLegendCurrent}
                </span>
                <span className="row" style={{ gap: '0.35rem' }}>
                  <span
                    aria-hidden="true"
                    style={{
                      width: '16px',
                      height: '0px',
                      borderTop: '2px dashed #d97706',
                      display: 'inline-block',
                    }}
                  />
                  {ui.chartLegendBreakeven}
                </span>
              </div>
            </div>

            <svg
              role="img"
              aria-label={ui.chartAriaLabel}
              viewBox={`0 0 ${chart.width} ${chart.height}`}
              width="100%"
              onMouseMove={handleChartPointerMove}
              onMouseLeave={() => setIsHoveringChart(false)}
              style={{
                direction: 'ltr',
                display: 'block',
                height: 'auto',
                maxWidth: '100%',
                cursor: 'crosshair',
              }}
            >
              {/* Horizontal grid lines & Y axis labels */}
              {chart.yTicks.map((tick, idx) => (
                <g key={`y-${idx}`}>
                  <line
                    x1={chart.padLeft}
                    y1={tick.pos}
                    x2={chart.padLeft + chart.plotW}
                    y2={tick.pos}
                    stroke="currentColor"
                    strokeOpacity="0.12"
                    strokeWidth="1"
                  />
                  <text
                    x={chart.padLeft - 8}
                    y={tick.pos + 4}
                    textAnchor="end"
                    fontSize="11"
                    fill="currentColor"
                    fillOpacity="0.72"
                  >
                    {formatCompact(tick.value)}
                  </text>
                </g>
              ))}

              {/* Vertical X ticks & labels */}
              {chart.xTicks.map((tick, idx) => (
                <g key={`x-${idx}`}>
                  <line
                    x1={tick.pos}
                    y1={chart.padTop + chart.plotH}
                    x2={tick.pos}
                    y2={chart.padTop + chart.plotH + 5}
                    stroke="currentColor"
                    strokeOpacity="0.3"
                    strokeWidth="1"
                  />
                  <text
                    x={tick.pos}
                    y={chart.padTop + chart.plotH + 20}
                    textAnchor="middle"
                    fontSize="11"
                    fill="currentColor"
                    fillOpacity="0.72"
                  >
                    {formatCompact(tick.value)}
                  </text>
                </g>
              ))}

              {/* Flat zero breakeven bands */}
              {chart.breakevenBands.map((band, idx) => (
                <rect
                  key={`band-${idx}`}
                  x={band.x}
                  y={chart.padTop}
                  width={band.width}
                  height={chart.plotH}
                  fill="#d97706"
                  fillOpacity="0.12"
                />
              ))}

              {/* Profit filled zones (> 0) */}
              {chart.profitAreaPaths.map((d, idx) => (
                <path key={`p-${idx}`} d={d} fill="#16a34a" fillOpacity="0.22" />
              ))}

              {/* Loss filled zones (< 0) */}
              {chart.lossAreaPaths.map((d, idx) => (
                <path key={`l-${idx}`} d={d} fill="#dc2626" fillOpacity="0.22" />
              ))}

              {/* Zero P/L line */}
              <line
                x1={chart.padLeft}
                y1={chart.zeroY}
                x2={chart.padLeft + chart.plotW}
                y2={chart.zeroY}
                stroke="currentColor"
                strokeOpacity="0.55"
                strokeWidth="1.25"
              />

              {/* Axes border */}
              <line
                x1={chart.padLeft}
                y1={chart.padTop}
                x2={chart.padLeft}
                y2={chart.padTop + chart.plotH}
                stroke="currentColor"
                strokeOpacity="0.32"
                strokeWidth="1"
              />
              <line
                x1={chart.padLeft}
                y1={chart.padTop + chart.plotH}
                x2={chart.padLeft + chart.plotW}
                y2={chart.padTop + chart.plotH}
                stroke="currentColor"
                strokeOpacity="0.32"
                strokeWidth="1"
              />

              {/* Current underlying price vertical marker */}
              {chart.currentPriceX !== null && (
                <g>
                  <line
                    x1={chart.currentPriceX}
                    y1={chart.padTop}
                    x2={chart.currentPriceX}
                    y2={chart.padTop + chart.plotH}
                    stroke="#2563eb"
                    strokeWidth="1.5"
                    strokeDasharray="5 4"
                  />
                  <text
                    x={chart.currentPriceX}
                    y={chart.padTop - 6}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight="600"
                    fill="#2563eb"
                  >
                    {ui.chartCurrentShort}
                  </text>
                </g>
              )}

              {/* Breakeven dashed vertical markers */}
              {chart.breakevenMarkers.map((be, idx) => (
                <g key={`be-${idx}`}>
                  <line
                    x1={be.x}
                    y1={chart.padTop}
                    x2={be.x}
                    y2={chart.padTop + chart.plotH}
                    stroke="#d97706"
                    strokeWidth="1.5"
                    strokeDasharray="4 3"
                  />
                  <circle
                    cx={be.x}
                    cy={chart.zeroY}
                    r="4"
                    fill="#d97706"
                    stroke="#ffffff"
                    strokeWidth="1.5"
                  />
                  <text
                    x={be.x}
                    y={chart.padTop + 12}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight="600"
                    fill="#b45309"
                  >
                    {`${ui.chartBeShort} ${formatCompact(be.price)}`}
                  </text>
                </g>
              ))}

              {/* Exact payoff polyline */}
              <polyline
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinejoin="round"
                points={chart.curvePoints}
              />

              {/* Interactive inspect crosshair & dot */}
              <g opacity={isHoveringChart ? 1 : 0.72}>
                <line
                  x1={inspectX}
                  y1={chart.padTop}
                  x2={inspectX}
                  y2={chart.padTop + chart.plotH}
                  stroke="#0f172a"
                  strokeOpacity="0.45"
                  strokeWidth="1"
                  strokeDasharray="2 2"
                />
                <circle
                  cx={inspectX}
                  cy={inspectY}
                  r="5"
                  fill={inspectPnl > 0 ? '#16a34a' : inspectPnl < 0 ? '#dc2626' : '#64748b'}
                  stroke="#ffffff"
                  strokeWidth="2"
                />
              </g>

              {/* Axis label */}
              <text
                x={chart.padLeft + chart.plotW / 2}
                y={chart.height - 6}
                textAnchor="middle"
                fontSize="11"
                fill="currentColor"
                fillOpacity="0.78"
              >
                {ui.chartPriceAxis}
              </text>
            </svg>

            <div className="stack" style={{ gap: '0.5rem' }}>
              <label className="range">
                <span className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                  <span>{ui.inspectSliderLabel}</span>
                  <strong dir="ltr">{formatPrice(clampedInspectPrice)}</strong>
                </span>
                <input
                  type="range"
                  aria-label={ui.inspectSliderLabel}
                  min={calc.data.minPrice}
                  max={calc.data.maxPrice}
                  step={inspectStep}
                  value={clampedInspectPrice}
                  onChange={(e) => setInspectPrice(Number(e.target.value))}
                />
              </label>

              <div
                className="pair"
                style={{
                  padding: '0.6rem 0.85rem',
                  borderRadius: '8px',
                  background: 'rgba(100, 116, 139, 0.08)',
                }}
              >
                <div className="row">
                  <span className="meta">{ui.inspectPnlLabel}</span>
                  <strong
                    dir="ltr"
                    style={{
                      color: inspectPnl > 0 ? '#15803d' : inspectPnl < 0 ? '#b91c1c' : undefined,
                    }}
                  >
                    {formatSignedMoney(inspectPnl)}
                  </strong>
                </div>
                <div className="row">
                  <span className="meta">{ui.inspectChangeLabel}</span>
                  <strong dir="ltr">{formatPct(inspectChangePct)}</strong>
                </div>
              </div>
            </div>
          </section>

          <section className="panel stack">
            <h3>{ui.scenarioTitle}</h3>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.scenarioPriceCol}</th>
                    <th>{ui.scenarioChangeCol}</th>
                    <th>{ui.scenarioPnlCol}</th>
                    <th>{ui.scenarioReturnCol}</th>
                    <th>{ui.scenarioMarkersCol}</th>
                  </tr>
                </thead>
                <tbody>
                  {calc.data.scenarioRows.map((row) => (
                    <tr key={row.price}>
                      <td dir="ltr">
                        <strong>{formatPrice(row.price)}</strong>
                      </td>
                      <td dir="ltr">{formatPct(row.changePct)}</td>
                      <td
                        dir="ltr"
                        style={{
                          fontWeight: 600,
                          color: row.pnl > 0 ? '#15803d' : row.pnl < 0 ? '#b91c1c' : undefined,
                        }}
                      >
                        {formatSignedMoney(row.pnl)}
                      </td>
                      <td dir="ltr">
                        {row.returnOnRiskPct !== null ? formatPct(row.returnOnRiskPct) : ui.ratioNa}
                      </td>
                      <td>
                        <div className="actions" style={{ gap: '0.3rem', flexWrap: 'wrap' }}>
                          {row.tags.map((tag) => (
                            <span
                              key={tag}
                              className="meta"
                              style={{
                                padding: '0.1rem 0.45rem',
                                borderRadius: '999px',
                                background:
                                  tag === 'breakeven'
                                    ? 'rgba(217, 119, 6, 0.16)'
                                    : tag === 'current'
                                      ? 'rgba(37, 99, 235, 0.14)'
                                      : 'rgba(100, 116, 139, 0.14)',
                                color:
                                  tag === 'breakeven'
                                    ? '#b45309'
                                    : tag === 'current'
                                      ? '#1d4ed8'
                                      : undefined,
                                fontWeight: 600,
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {ui[`tag_${tag}`] ?? tag}
                            </span>
                          ))}
                        </div>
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
