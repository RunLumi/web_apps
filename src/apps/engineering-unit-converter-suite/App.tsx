import { useEffect, useMemo, useState } from 'react';
import {
  IconAlertTriangle,
  IconArrowsExchange,
  IconCalculator,
  IconCheck,
  IconCopy,
  IconInfoCircle,
  IconRestore,
  IconTable,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import { getLocale, type AppProps } from '../../lib/model';
import {
  CATEGORIES,
  DEFAULT_SIG_DIGITS,
  ENGINEERING_BENCHMARKS,
  MAX_SIG_DIGITS,
  MIN_SIG_DIGITS,
  TEMP_REFERENCE_POINTS,
  buildMatrixCsv,
  buildMatrixPlainText,
  computeLogScaleItems,
  convertAllInCategory,
  convertValue,
  formatEngineeringValue,
  formatExactPowerLabel,
  getCategoryDef,
  getConversionFactor,
  getTemperatureFormula,
  getUnitDef,
  toBaseValue,
  validateInput,
  type BenchmarkPreset,
  type CategoryDef,
  type CategoryId,
  type ConversionErrorCode,
  type UnitId,
  type UnitSystemTag,
} from './units';

function formatTpl(template: string, values: Record<string, string | number>): string {
  let out = template;
  for (const [k, v] of Object.entries(values)) {
    out = out.replaceAll(`{${k}}`, String(v));
  }
  return out;
}

function getErrorText(ui: Record<string, string>, code: ConversionErrorCode): string {
  switch (code) {
    case 'empty':
      return ui.errEmpty;
    case 'invalid-number':
      return ui.errInvalidNumber;
    case 'out-of-range':
      return ui.errOutOfRange;
    case 'below-absolute-zero':
      return ui.errBelowAbsZero;
  }
}

function getSystemLabel(ui: Record<string, string>, system: UnitSystemTag): string {
  switch (system) {
    case 'si':
      return ui.sysSi;
    case 'imperial':
      return ui.sysImperial;
    case 'other':
      return ui.sysOther;
  }
}

function RowCopyButton({
  value,
  unitName,
  ui,
}: {
  value: string;
  unitName: string;
  ui: Record<string, string>;
}) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');

  useEffect(() => {
    setState('idle');
  }, [value]);

  useEffect(() => {
    if (state !== 'copied') return;
    const id = setTimeout(() => setState('idle'), 1600);
    return () => clearTimeout(id);
  }, [state]);

  const label =
    state === 'copied'
      ? ui.copiedRow
      : state === 'failed'
        ? ui.copyFailed
        : ui.copyRow;

  const Icon = state === 'copied' ? IconCheck : IconCopy;

  return (
    <button
      type="button"
      className="btn"
      disabled={!value}
      aria-label={formatTpl(ui.copyRowAria, { unit: unitName })}
      aria-live="polite"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setState('copied');
        } catch {
          setState('failed');
        }
      }}
      style={{ padding: '0.3rem 0.6rem', fontSize: '0.82rem', minWidth: '4.5rem' }}
    >
      <Icon size={14} aria-hidden />
      <span>{label}</span>
    </button>
  );
}

function MagnitudeLogSvg({
  category,
  fromId,
  toId,
  ui,
}: {
  category: CategoryDef;
  fromId: UnitId;
  toId: UnitId;
  ui: Record<string, string>;
}) {
  const items = useMemo(
    () => computeLogScaleItems(category, fromId, toId),
    [category, fromId, toId],
  );

  if (items.length === 0) return null;

  const minLog = items[0].log10Factor;
  const maxLog = items[items.length - 1].log10Factor;
  const span = Math.max(maxLog - minLog, 1);

  const plotX = 114;
  const plotW = 416;
  const plotEnd = plotX + plotW;
  const rowH = 26;
  const topPad = 28;
  const bottomPad = 42;
  const height = topPad + items.length * rowH + bottomPad;

  const xForLog = (logVal: number) => plotX + ((logVal - minLog) / span) * plotW;
  const baseX = xForLog(0);

  // Choose clean integer tick spacing so axis ticks don't crowd
  const stepOptions: number[] = [1, 2, 3, 4, 5, 6];
  const tickStep = stepOptions.find((s) => span / s <= 9) ?? Math.ceil(span / 6);
  const firstTick = Math.ceil(minLog / tickStep) * tickStep;
  const ticks: number[] = [];
  for (let t = firstTick; t <= maxLog + 1e-6; t += tickStep) {
    ticks.push(Math.round(t));
  }
  if (!ticks.includes(0) && minLog <= 0 && maxLog >= 0) {
    ticks.push(0);
    ticks.sort((a, b) => a - b);
  }

  return (
    <svg
      viewBox={`0 0 640 ${height}`}
      width="100%"
      role="img"
      aria-label={formatTpl(ui.chartAriaLog, { category: ui[category.nameKey] })}
      style={{ display: 'block', maxWidth: '100%', height: 'auto' }}
    >
      <rect
        x={1}
        y={1}
        width={638}
        height={height - 2}
        rx={12}
        fill="var(--surface-2, #f8fafc)"
        stroke="var(--border, #e2e8f0)"
      />

      {/* Vertical gridlines */}
      {ticks.map((tick) => {
        const tx = xForLog(tick);
        const isZero = tick === 0;
        return (
          <g key={`tick-${tick}`}>
            <line
              x1={tx}
              y1={topPad - 6}
              x2={tx}
              y2={topPad + items.length * rowH - 4}
              stroke={isZero ? '#d97706' : 'var(--border, #cbd5e1)'}
              strokeWidth={isZero ? 1.5 : 1}
              strokeDasharray={isZero ? '4 2' : '2 3'}
            />
            <text
              x={tx}
              y={topPad + items.length * rowH + 14}
              textAnchor="middle"
              fontSize={10}
              fill={isZero ? '#b45309' : 'var(--muted, #64748b)'}
              fontWeight={isZero ? 600 : 400}
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {tick === 0 ? '10⁰' : `10^${tick}`}
            </text>
          </g>
        );
      })}

      {/* Unit rows */}
      {items.map((item, idx) => {
        const cy = topPad + idx * rowH + rowH / 2 - 2;
        const cx = xForLog(item.log10Factor);
        const barLeft = Math.min(baseX, cx);
        const barW = Math.max(2, Math.abs(cx - baseX));

        const color = item.isFrom
          ? '#2563eb'
          : item.isTo
            ? '#059669'
            : item.isBase
              ? '#d97706'
              : '#64748b';

        const expText =
          Math.abs(item.log10Factor) < 1e-6
            ? '0'
            : item.log10Factor > 0
              ? `+${item.log10Factor.toFixed(2)}`
              : item.log10Factor.toFixed(2);

        return (
          <g key={item.id}>
            <text
              x={plotX - 10}
              y={cy + 4}
              textAnchor="end"
              fontSize={11}
              fontWeight={item.isFrom || item.isTo || item.isBase ? 700 : 500}
              fill={item.isFrom || item.isTo ? color : 'var(--ink, #0f172a)'}
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {item.symbol}
            </text>

            <line
              x1={plotX}
              y1={cy}
              x2={plotEnd}
              y2={cy}
              stroke="var(--border, #e2e8f0)"
              strokeWidth={1}
              opacity={0.55}
            />

            <rect
              x={barLeft}
              y={cy - 3}
              width={barW}
              height={6}
              rx={3}
              fill={color}
              opacity={item.isFrom || item.isTo ? 0.85 : 0.45}
            />

            <circle
              cx={cx}
              cy={cy}
              r={item.isFrom || item.isTo ? 5.5 : 4}
              fill={color}
              stroke="var(--surface, #ffffff)"
              strokeWidth={1.5}
            />

            <text
              x={plotEnd + 12}
              y={cy + 4}
              textAnchor="start"
              fontSize={10.5}
              fill="var(--muted, #475569)"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {`log ${expText}`}
            </text>
          </g>
        );
      })}

      {/* Legend */}
      <g transform={`translate(${plotX}, ${height - 16})`}>
        <circle cx={4} cy={-3} r={4} fill="#2563eb" />
        <text x={13} y={1} fontSize={10} fill="var(--muted, #475569)">
          {ui.chartFromLegend}
        </text>

        <circle cx={124} cy={-3} r={4} fill="#059669" />
        <text x={133} y={1} fontSize={10} fill="var(--muted, #475569)">
          {ui.chartToLegend}
        </text>

        <circle cx={244} cy={-3} r={4} fill="#d97706" />
        <text x={253} y={1} fontSize={10} fill="var(--muted, #475569)">
          {ui.chartBaseLegend}
        </text>
      </g>
    </svg>
  );
}

function TemperatureScaleSvg({
  kelvin,
  ui,
}: {
  kelvin: number | null;
  ui: Record<string, string>;
}) {
  const minK = 0;
  const maxK = 400;
  const leftX = 48;
  const rightX = 592;
  const trackW = rightX - leftX;
  const trackY = 82;

  const xForK = (k: number) => {
    const clamped = Math.min(maxK, Math.max(minK, k));
    return leftX + ((clamped - minK) / (maxK - minK)) * trackW;
  };

  const markerOutOfRange = kelvin !== null && (kelvin < minK || kelvin > maxK);
  const markerX = kelvin !== null ? xForK(kelvin) : null;

  return (
    <div className="stack" style={{ gap: '0.4rem' }}>
      <svg
        viewBox="0 0 640 162"
        width="100%"
        role="img"
        aria-label={ui.chartAriaTemp}
        style={{ display: 'block', maxWidth: '100%', height: 'auto' }}
      >
        <defs>
          <linearGradient id="lumi-temp-grad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#1d4ed8" />
            <stop offset="55%" stopColor="#0ea5e9" />
            <stop offset="75%" stopColor="#f59e0b" />
            <stop offset="100%" stopColor="#dc2626" />
          </linearGradient>
        </defs>

        <rect
          x={1}
          y={1}
          width={638}
          height={160}
          rx={12}
          fill="var(--surface-2, #f8fafc)"
          stroke="var(--border, #e2e8f0)"
        />

        {/* Gradient track */}
        <rect
          x={leftX}
          y={trackY - 7}
          width={trackW}
          height={14}
          rx={7}
          fill="url(#lumi-temp-grad)"
          opacity={0.85}
        />

        {/* Reference points */}
        {TEMP_REFERENCE_POINTS.map((pt, i) => {
          const px = xForK(pt.kelvin);
          const staggerY = i % 2 === 0 ? trackY + 26 : trackY + 44;
          const anchor = i === 0 ? 'start' : i === TEMP_REFERENCE_POINTS.length - 1 ? 'end' : 'middle';
          return (
            <g key={pt.labelKey}>
              <line
                x1={px}
                y1={trackY + 8}
                x2={px}
                y2={staggerY - 11}
                stroke="var(--muted, #64748b)"
                strokeWidth={1}
              />
              <circle cx={px} cy={trackY} r={3.5} fill="#ffffff" stroke="#334155" strokeWidth={1.5} />
              <text
                x={px}
                y={staggerY}
                textAnchor={anchor}
                fontSize={10}
                fill="var(--ink, #0f172a)"
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {ui[pt.labelKey]}
              </text>
            </g>
          );
        })}

        {/* Current value marker */}
        {markerX !== null && kelvin !== null && (
          <g>
            <line
              x1={markerX}
              y1={trackY - 30}
              x2={markerX}
              y2={trackY + 10}
              stroke="var(--ink, #0f172a)"
              strokeWidth={2.5}
            />
            <circle
              cx={markerX}
              cy={trackY}
              r={6.5}
              fill="var(--ink, #0f172a)"
              stroke="#ffffff"
              strokeWidth={2}
            />
            <rect
              x={Math.min(516, Math.max(18, markerX - 52))}
              y={22}
              width={104}
              height={24}
              rx={12}
              fill="var(--ink, #0f172a)"
            />
            <text
              x={Math.min(568, Math.max(70, markerX))}
              y={38}
              textAnchor="middle"
              fontSize={11}
              fontWeight={700}
              fill="#ffffff"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {`${ui.chartCurrentLabel}: ${formatEngineeringValue(kelvin, 5, false)} K`}
            </text>
          </g>
        )}
      </svg>
      {markerOutOfRange && <p className="meta">{ui.chartOutOfRangeNote}</p>}
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const initialCategory = getCategoryDef('torque');

  const [categoryId, setCategoryId] = useState<CategoryId>(initialCategory.id);
  const [fromUnitId, setFromUnitId] = useState<UnitId>(initialCategory.defaultFrom);
  const [toUnitId, setToUnitId] = useState<UnitId>(initialCategory.defaultTo);
  const [rawValue, setRawValue] = useState<string>(initialCategory.defaultValue);
  const [sigDigits, setSigDigits] = useState<number>(DEFAULT_SIG_DIGITS);
  const [scientific, setScientific] = useState<boolean>(false);
  const [filterQuery, setFilterQuery] = useState<string>('');

  const category = useMemo(() => getCategoryDef(categoryId), [categoryId]);
  const fromUnit = useMemo(() => getUnitDef(category, fromUnitId), [category, fromUnitId]);
  const toUnit = useMemo(() => getUnitDef(category, toUnitId), [category, toUnitId]);
  const baseUnit = useMemo(
    () => getUnitDef(category, category.baseUnitId),
    [category],
  );

  const validation = useMemo(
    () => validateInput(rawValue, category, fromUnit),
    [rawValue, category, fromUnit],
  );

  const primaryResult = useMemo(() => {
    if (!validation.ok) return null;
    return convertValue(validation.value, category, fromUnit, toUnit);
  }, [validation, category, fromUnit, toUnit]);

  const primaryFormatted = useMemo(() => {
    if (primaryResult === null) return '';
    return formatEngineeringValue(primaryResult, sigDigits, scientific);
  }, [primaryResult, sigDigits, scientific]);

  const directFactor = useMemo(
    () => getConversionFactor(category, fromUnit, toUnit),
    [category, fromUnit, toUnit],
  );

  const reverseFactor = useMemo(
    () => getConversionFactor(category, toUnit, fromUnit),
    [category, fromUnit, toUnit],
  );

  const tempFormula = useMemo(
    () => (category.isAffine ? getTemperatureFormula(fromUnit.id, toUnit.id) : ''),
    [category.isAffine, fromUnit.id, toUnit.id],
  );

  const currentKelvin = useMemo(() => {
    if (category.id !== 'temperature' || !validation.ok) return null;
    return toBaseValue(fromUnit, validation.value);
  }, [category.id, validation, fromUnit]);

  const matrixRows = useMemo(() => {
    if (!validation.ok) {
      return category.units.map((unit) => ({
        unit,
        value: null as number | null,
        formatted: '',
        factorFromSource: getConversionFactor(category, fromUnit, unit),
      }));
    }
    return convertAllInCategory(validation.value, category, fromUnit, sigDigits, scientific);
  }, [validation, category, fromUnit, sigDigits, scientific]);

  const filteredRows = useMemo(() => {
    const q = filterQuery.trim().toLowerCase();
    if (!q) return matrixRows;
    return matrixRows.filter((row) => {
      const name = (ui[row.unit.nameKey] ?? '').toLowerCase();
      const sym = row.unit.symbol.toLowerCase();
      return name.includes(q) || sym.includes(q) || row.unit.id.toLowerCase().includes(q);
    });
  }, [matrixRows, filterQuery, ui]);

  const csvText = useMemo(() => {
    if (!validation.ok) return '';
    return buildMatrixCsv(
      ui[category.nameKey],
      fromUnit.symbol,
      rawValue,
      {
        unit: ui.csvUnitHeader,
        symbol: ui.csvSymbolHeader,
        value: ui.csvValueHeader,
        factor: ui.csvFactorHeader,
        system: ui.csvSystemHeader,
      },
      matrixRows.map((row) => ({
        name: ui[row.unit.nameKey],
        symbol: row.unit.symbol,
        formatted: row.formatted,
        factorFormatted:
          row.factorFromSource === null
            ? getTemperatureFormula(fromUnit.id, row.unit.id)
            : formatEngineeringValue(row.factorFromSource, Math.max(sigDigits, 6), scientific),
        systemLabel: getSystemLabel(ui, row.unit.system),
      })),
    );
  }, [validation.ok, ui, category.nameKey, fromUnit, rawValue, matrixRows, sigDigits, scientific]);

  const plainMatrixText = useMemo(() => {
    if (!validation.ok) return '';
    const heading = formatTpl(ui.matrixPlainHeading, {
      category: ui[category.nameKey],
      value: rawValue.trim(),
      symbol: fromUnit.symbol,
    });
    return buildMatrixPlainText(
      heading,
      matrixRows.map((r) => ({ symbol: r.unit.symbol, formatted: r.formatted })),
    );
  }, [validation.ok, ui, category.nameKey, rawValue, fromUnit.symbol, matrixRows]);

  const selectCategory = (id: CategoryId) => {
    const next = getCategoryDef(id);
    setCategoryId(next.id);
    setFromUnitId(next.defaultFrom);
    setToUnitId(next.defaultTo);
    setRawValue(next.defaultValue);
    setFilterQuery('');
  };

  const applyBenchmark = (bm: BenchmarkPreset) => {
    setCategoryId(bm.category);
    setFromUnitId(bm.unitId);
    setToUnitId(bm.targetUnitId);
    setRawValue(String(bm.value));
    setFilterQuery('');
  };

  const swapUnits = () => {
    setFromUnitId(toUnitId);
    setToUnitId(fromUnitId);
  };

  const resetActive = () => {
    setFromUnitId(category.defaultFrom);
    setToUnitId(category.defaultTo);
    setRawValue(category.defaultValue);
    setSigDigits(DEFAULT_SIG_DIGITS);
    setScientific(false);
    setFilterQuery('');
  };

  const isExactPair = !category.isAffine && fromUnit.exact && toUnit.exact;
  const usesMach = fromUnit.id === 'Mach' || toUnit.id === 'Mach';

  return (
    <div className="stack" dir={dir}>
      {/* Category Selector Strip */}
      <nav aria-label={ui.categoriesAria} className="panel">
        <div
          className="actions"
          style={{ flexWrap: 'wrap', gap: '0.45rem' }}
        >
          {CATEGORIES.map((cat) => {
            const active = cat.id === categoryId;
            return (
              <button
                key={cat.id}
                type="button"
                className={active ? 'btn primary' : 'btn'}
                aria-pressed={active}
                onClick={() => selectCategory(cat.id)}
              >
                {ui[cat.nameKey]}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Main Split: Primary Converter + Exact Formula Card */}
      <div className="split">
        <section className="panel stack">
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconCalculator size={20} aria-hidden />
              <span>{ui.converterHeading}</span>
            </h2>
            <button type="button" className="btn" onClick={resetActive}>
              <IconRestore size={16} aria-hidden />
              <span>{ui.resetLabel}</span>
            </button>
          </div>

          <label>
            {ui.valueLabel}
            <input
              id="unit-value-input"
              type="text"
              inputMode="decimal"
              dir="ltr"
              placeholder={ui.valuePlaceholder}
              value={rawValue}
              onChange={(e) => setRawValue(e.target.value)}
              style={{ fontVariantNumeric: 'tabular-nums', fontSize: '1.1rem', fontWeight: 600 }}
            />
          </label>

          <div className="pair" style={{ alignItems: 'end' }}>
            <label>
              {ui.fromUnitLabel}
              <select
                id="unit-from-select"
                value={fromUnitId}
                onChange={(e) => setFromUnitId(e.target.value as UnitId)}
              >
                {category.units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {`${ui[u.nameKey]} (${u.symbol})`}
                  </option>
                ))}
              </select>
            </label>

            <label>
              {ui.toUnitLabel}
              <select
                id="unit-to-select"
                value={toUnitId}
                onChange={(e) => setToUnitId(e.target.value as UnitId)}
              >
                {category.units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {`${ui[u.nameKey]} (${u.symbol})`}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <button type="button" className="btn" onClick={swapUnits}>
              <IconArrowsExchange size={18} aria-hidden />
              <span>{ui.swapLabel}</span>
            </button>

            <Copy
              text={primaryFormatted ? `${primaryFormatted} ${toUnit.symbol}` : ''}
              common={common}
            />
          </div>

          {!validation.ok && (
            <div
              role="alert"
              className="row"
              style={{
                gap: '0.45rem',
                padding: '0.65rem 0.85rem',
                borderRadius: '0.6rem',
                background: 'rgba(220, 38, 38, 0.1)',
                color: '#b91c1c',
                fontSize: '0.92rem',
              }}
            >
              <IconAlertTriangle size={18} aria-hidden style={{ flexShrink: 0 }} />
              <span>{getErrorText(ui, validation.code)}</span>
            </div>
          )}

          {/* Primary Readout */}
          <div className="stat" style={{ marginTop: '0.25rem' }}>
            <span className="meta">{ui.resultLabel}</span>
            <output
              htmlFor="unit-value-input unit-from-select unit-to-select"
              dir="ltr"
              style={{
                display: 'block',
                fontSize: 'clamp(1.45rem, 3.2vw, 2.05rem)',
                fontWeight: 700,
                fontVariantNumeric: 'tabular-nums',
                overflowWrap: 'anywhere',
              }}
            >
              {primaryFormatted ? `${primaryFormatted} ${toUnit.symbol}` : '—'}
            </output>
            {validation.ok && (
              <span className="meta" dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {`${rawValue.trim()} ${fromUnit.symbol} = ${primaryFormatted} ${toUnit.symbol}`}
              </span>
            )}
          </div>

          {/* Precision controls */}
          <div className="stack" style={{ gap: '0.6rem' }}>
            <Range
              label={ui.sigDigitsLabel}
              value={sigDigits}
              min={MIN_SIG_DIGITS}
              max={MAX_SIG_DIGITS}
              step={1}
              onChange={setSigDigits}
            />
            <label
              className="row"
              style={{ gap: '0.5rem', alignItems: 'center', cursor: 'pointer', width: 'fit-content' }}
            >
              <input
                type="checkbox"
                checked={scientific}
                onChange={(e) => setScientific(e.target.checked)}
              />
              <span>{ui.scientificLabel}</span>
            </label>
          </div>
        </section>

        {/* Exact Formula & Factor Card */}
        <section className="panel stack">
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconInfoCircle size={20} aria-hidden />
              <span>{ui.formulaHeading}</span>
            </h2>
            <span
              className="meta"
              style={{
                padding: '0.2rem 0.55rem',
                borderRadius: '999px',
                background: isExactPair || category.isAffine ? 'rgba(5, 150, 105, 0.12)' : 'rgba(37, 99, 235, 0.12)',
                color: isExactPair || category.isAffine ? '#047857' : '#1d4ed8',
                fontWeight: 600,
              }}
            >
              {isExactPair || category.isAffine ? ui.formulaExactBadge : ui.formulaRefBadge}
            </span>
          </div>

          {category.isAffine ? (
            <div className="stack" style={{ gap: '0.65rem' }}>
              <span className="meta">{ui.formulaTempNote}</span>
              <code
                className="output"
                dir="ltr"
                style={{ fontVariantNumeric: 'tabular-nums', fontSize: '1rem' }}
              >
                {tempFormula}
              </code>
              <span className="meta" dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {`${ui.formulaBaseLabel}: K (${ui[baseUnit.nameKey]})`}
              </span>
            </div>
          ) : (
            <div className="stack" style={{ gap: '0.75rem' }}>
              <div>
                <span className="meta" style={{ display: 'block', marginBottom: '0.25rem' }}>
                  {ui.formulaDirectNote}
                </span>
                <code
                  className="output"
                  dir="ltr"
                  style={{ display: 'block', fontVariantNumeric: 'tabular-nums' }}
                >
                  {`1 ${fromUnit.symbol} = ${formatEngineeringValue(directFactor ?? 1, Math.max(sigDigits, 6), scientific)} ${toUnit.symbol}`}
                </code>
              </div>

              <div>
                <span className="meta" style={{ display: 'block', marginBottom: '0.25rem' }}>
                  {ui.formulaReverseNote}
                </span>
                <code
                  className="output"
                  dir="ltr"
                  style={{ display: 'block', fontVariantNumeric: 'tabular-nums' }}
                >
                  {`1 ${toUnit.symbol} = ${formatEngineeringValue(reverseFactor ?? 1, Math.max(sigDigits, 6), scientific)} ${fromUnit.symbol}`}
                </code>
              </div>

              <div className="meta" dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {`${ui.formulaBaseLabel}: 1 ${fromUnit.symbol} = ${formatExactPowerLabel(fromUnit.toBase ?? 1)} ${baseUnit.symbol}`}
              </div>
            </div>
          )}

          {usesMach && (
            <p className="meta" style={{ margin: 0 }}>
              {ui.formulaMachNote}
            </p>
          )}

          {/* Quick Engineering Benchmarks inside right column */}
          <hr style={{ border: 0, borderTop: '1px solid var(--border, #e2e8f0)', margin: '0.25rem 0' }} />
          <div className="stack" style={{ gap: '0.5rem' }}>
            <h3 style={{ margin: 0, fontSize: '1rem' }}>{ui.benchmarksHeading}</h3>
            <p className="meta" style={{ margin: 0 }}>{ui.benchmarksSubtitle}</p>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
                gap: '0.45rem',
              }}
            >
              {ENGINEERING_BENCHMARKS.map((bm) => {
                const isActive =
                  categoryId === bm.category &&
                  fromUnitId === bm.unitId &&
                  Number(rawValue) === bm.value;
                return (
                  <button
                    key={bm.id}
                    type="button"
                    className={isActive ? 'btn primary' : 'btn'}
                    onClick={() => applyBenchmark(bm)}
                    style={{
                      flexDirection: 'column',
                      alignItems: 'flex-start',
                      textAlign: 'start',
                      padding: '0.5rem 0.65rem',
                      gap: '0.15rem',
                    }}
                  >
                    <strong style={{ fontSize: '0.88rem', fontVariantNumeric: 'tabular-nums' }}>
                      {ui[bm.labelKey]}
                    </strong>
                    <span
                      style={{
                        fontSize: '0.76rem',
                        opacity: isActive ? 0.92 : 0.78,
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {ui[bm.summaryKey]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      </div>

      {/* All-Units Instant Matrix */}
      <section className="panel stack">
        <div
          className="row"
          style={{
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            flexWrap: 'wrap',
            gap: '0.75rem',
          }}
        >
          <div className="stack" style={{ gap: '0.2rem' }}>
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconTable size={20} aria-hidden />
              <span>{ui.matrixHeading}</span>
            </h2>
            <p className="meta" style={{ margin: 0 }}>{ui.matrixSubtitle}</p>
          </div>

          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <Copy text={plainMatrixText} common={common}>
              {ui.copyMatrix}
            </Copy>
            <Download
              common={common}
              text={csvText}
              name={`${category.id}-units.csv`}
              type="text/csv"
            />
          </div>
        </div>

        <label style={{ maxWidth: '22rem' }}>
          {ui.filterLabel}
          <input
            id="unit-filter-input"
            type="search"
            placeholder={ui.filterPlaceholder}
            value={filterQuery}
            onChange={(e) => setFilterQuery(e.target.value)}
          />
        </label>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{ui.colUnit}</th>
                <th>{ui.colValue}</th>
                <th>{ui.colFactor}</th>
                <th>{ui.colSystem}</th>
                <th>{ui.colAction}</th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="meta">
                    {ui.noFilterMatches}
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => {
                  const isFrom = row.unit.id === fromUnitId;
                  const isTo = row.unit.id === toUnitId;
                  const displayVal = isFrom ? rawValue : row.formatted;
                  const factorDisplay =
                    row.factorFromSource === null
                      ? getTemperatureFormula(fromUnit.id, row.unit.id)
                      : formatEngineeringValue(row.factorFromSource, Math.min(sigDigits, 6), scientific);

                  return (
                    <tr
                      key={row.unit.id}
                      style={
                        isFrom
                          ? { background: 'rgba(37, 99, 235, 0.06)' }
                          : isTo
                            ? { background: 'rgba(5, 150, 105, 0.06)' }
                            : undefined
                      }
                    >
                      <td>
                        <div className="stack" style={{ gap: '0.15rem' }}>
                          <div className="row" style={{ gap: '0.35rem', alignItems: 'center', flexWrap: 'wrap' }}>
                            <strong dir="ltr">{row.unit.symbol}</strong>
                            {isFrom && (
                              <span
                                className="meta"
                                style={{
                                  padding: '0.05rem 0.4rem',
                                  borderRadius: '999px',
                                  background: 'rgba(37, 99, 235, 0.14)',
                                  color: '#1d4ed8',
                                  fontWeight: 600,
                                  fontSize: '0.72rem',
                                }}
                              >
                                {ui.activeBadge}
                              </span>
                            )}
                            {isTo && !isFrom && (
                              <span
                                className="meta"
                                style={{
                                  padding: '0.05rem 0.4rem',
                                  borderRadius: '999px',
                                  background: 'rgba(5, 150, 105, 0.14)',
                                  color: '#047857',
                                  fontWeight: 600,
                                  fontSize: '0.72rem',
                                }}
                              >
                                {ui.targetBadge}
                              </span>
                            )}
                          </div>
                          <span className="meta" style={{ fontSize: '0.82rem' }}>
                            {ui[row.unit.nameKey]}
                          </span>
                        </div>
                      </td>

                      <td style={{ minWidth: '9.5rem' }}>
                        <input
                          type="text"
                          inputMode="decimal"
                          dir="ltr"
                          aria-label={`${ui[row.unit.nameKey]} (${row.unit.symbol})`}
                          title={ui.setSourceHint}
                          value={displayVal}
                          onChange={(e) => {
                            if (row.unit.id !== fromUnitId) {
                              setFromUnitId(row.unit.id);
                            }
                            setRawValue(e.target.value);
                          }}
                          style={{
                            width: '100%',
                            fontVariantNumeric: 'tabular-nums',
                            fontWeight: isFrom || isTo ? 600 : 400,
                          }}
                        />
                      </td>

                      <td dir="ltr" style={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                        {factorDisplay}
                      </td>

                      <td>
                        <span className="meta">{getSystemLabel(ui, row.unit.system)}</span>
                      </td>

                      <td>
                        <RowCopyButton
                          value={row.formatted}
                          unitName={ui[row.unit.nameKey]}
                          ui={ui}
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Logarithmic Magnitude Comparison / Temperature Reference Scale SVG */}
      <section className="panel stack">
        <div className="stack" style={{ gap: '0.2rem' }}>
          <h2 style={{ margin: 0 }}>
            {category.isAffine ? ui.chartHeadingTemp : ui.chartHeadingLog}
          </h2>
          <p className="meta" style={{ margin: 0 }}>
            {category.isAffine ? ui.chartSubtitleTemp : ui.chartSubtitleLog}
          </p>
        </div>

        {category.isAffine ? (
          <TemperatureScaleSvg kelvin={currentKelvin} ui={ui} />
        ) : (
          <MagnitudeLogSvg
            category={category}
            fromId={fromUnitId}
            toId={toUnitId}
            ui={ui}
          />
        )}
      </section>
    </div>
  );
}
