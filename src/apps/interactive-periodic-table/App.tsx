import { useMemo, useState, type CSSProperties } from 'react';
import { Copy } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  CATEGORY_COLORS,
  clampTemperatureK,
  DEFAULT_ELEMENT_Z,
  ELEMENT_BY_Z,
  ELEMENT_CATEGORIES,
  formatShellDistribution,
  getHeatmapColors,
  getPhaseAtTemperature,
  getPhaseCounts,
  getValenceElectrons,
  HEATMAP_MODES,
  kelvinToCelsius,
  kelvinToFahrenheit,
  MAX_TEMP_K,
  MIN_TEMP_K,
  PERIODIC_ELEMENTS,
  PHASE_COLORS,
  ROOM_TEMP_K,
  searchElements,
  SHELL_LETTERS,
  TEMP_PRESETS_K,
  type ElementCategory,
  type HeatmapMode,
  type MatterPhase,
  type PeriodicElement,
} from './elements';

function getCategoryLabel(ui: Record<string, string>, category: ElementCategory): string {
  switch (category) {
    case 'alkali-metal':
      return ui.catAlkaliMetal;
    case 'alkaline-earth':
      return ui.catAlkalineEarth;
    case 'transition-metal':
      return ui.catTransitionMetal;
    case 'post-transition':
      return ui.catPostTransition;
    case 'metalloid':
      return ui.catMetalloid;
    case 'reactive-nonmetal':
      return ui.catReactiveNonmetal;
    case 'halogen':
      return ui.catHalogen;
    case 'noble-gas':
      return ui.catNobleGas;
    case 'lanthanide':
      return ui.catLanthanide;
    case 'actinide':
      return ui.catActinide;
  }
}

function getPhaseLabel(ui: Record<string, string>, phase: MatterPhase): string {
  switch (phase) {
    case 'solid':
      return ui.phaseSolid;
    case 'liquid':
      return ui.phaseLiquid;
    case 'gas':
      return ui.phaseGas;
    case 'unknown':
      return ui.phaseUnknown;
  }
}

function getHeatmapLabel(ui: Record<string, string>, mode: HeatmapMode): string {
  switch (mode) {
    case 'category':
      return ui.modeCategory;
    case 'electronegativity':
      return ui.modeElectronegativity;
    case 'mass':
      return ui.modeMass;
    case 'phase':
      return ui.modePhase;
  }
}

function getTempPresetLabel(ui: Record<string, string>, kelvin: number): string {
  switch (kelvin) {
    case 0:
      return ui.tempPresetZero;
    case 298:
      return ui.tempPresetRoom;
    case 373:
      return ui.tempPresetWaterBoil;
    case 1811:
      return ui.tempPresetIronMelt;
    case 5778:
      return ui.tempPresetSun;
    default:
      return `${kelvin} K`;
  }
}

function formatTempReadout(lang: AppProps['lang'], kelvin: number | null, notAvailable: string): string {
  if (kelvin === null) return notAvailable;
  const k = formatNumber(lang, kelvin, { maximumFractionDigits: 2 });
  const c = formatNumber(lang, kelvinToCelsius(kelvin), { maximumFractionDigits: 2 });
  const f = formatNumber(lang, kelvinToFahrenheit(kelvin), { maximumFractionDigits: 2 });
  return `${k} K (${c} °C / ${f} °F)`;
}

function formatElementMetric(
  lang: AppProps['lang'],
  element: PeriodicElement,
  heatmapMode: HeatmapMode,
  phase: MatterPhase,
  ui: Record<string, string>,
): string {
  if (heatmapMode === 'electronegativity') {
    return element.electronegativity === null
      ? ui.noneValue
      : formatNumber(lang, element.electronegativity, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  if (heatmapMode === 'phase') {
    return getPhaseLabel(ui, phase).slice(0, 1).toUpperCase();
  }
  return formatNumber(lang, element.mass, {
    maximumFractionDigits: element.mass < 20 ? 2 : 1,
  });
}

function getPhaseDotColor(phase: MatterPhase): string {
  switch (phase) {
    case 'solid':
      return '#334155';
    case 'liquid':
      return '#0284c7';
    case 'gas':
      return '#dc2626';
    case 'unknown':
      return '#94a3b8';
  }
}

function BohrDiagram({
  element,
  animate,
  ariaLabel,
}: {
  element: PeriodicElement;
  animate: boolean;
  ariaLabel: string;
}) {
  const size = 280;
  const center = size / 2;
  const shellCount = element.shells.length;
  const innerRadius = 38;
  const outerRadius = 124;
  const step = shellCount > 1 ? (outerRadius - innerRadius) / (shellCount - 1) : 0;
  const colors = CATEGORY_COLORS[element.category];

  return (
    <svg
      viewBox="0 0 280 280"
      role="img"
      aria-label={ariaLabel}
      className="pt-bohr-svg"
    >
      {element.shells.map((electronCount, shellIdx) => {
        const radius = shellCount === 1 ? 66 : innerRadius + shellIdx * step;
        const durationSec = 10 + shellIdx * 5;
        const direction = shellIdx % 2 === 0 ? 'normal' : 'reverse';
        const ringStyle: CSSProperties | undefined = animate
          ? {
              transformOrigin: `${center}px ${center}px`,
              animation: `pt-spin ${durationSec}s linear infinite ${direction}`,
            }
          : undefined;

        const electrons = Array.from({ length: electronCount }, (_, idx) => {
          const angle = (2 * Math.PI * idx) / electronCount - Math.PI / 2;
          const cx = center + radius * Math.cos(angle);
          const cy = center + radius * Math.sin(angle);
          return { cx, cy, key: `${shellIdx}-${idx}` };
        });

        const dotRadius = electronCount > 24 ? 2.6 : electronCount > 14 ? 3.1 : 3.7;

        return (
          <g key={`shell-${shellIdx}`}>
            <circle
              cx={center}
              cy={center}
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeOpacity="0.24"
              strokeWidth="1.2"
            />
            <text
              x={center + 3}
              y={center - radius + 3.5}
              fontSize="8.5"
              fontWeight="600"
              fill="currentColor"
              fillOpacity="0.55"
            >
              {SHELL_LETTERS[shellIdx] ?? String(shellIdx + 1)}
            </text>
            <g style={ringStyle}>
              {electrons.map((dot) => (
                <circle
                  key={dot.key}
                  cx={dot.cx}
                  cy={dot.cy}
                  r={dotRadius}
                  fill={colors.border}
                  stroke="#ffffff"
                  strokeWidth="0.9"
                />
              ))}
            </g>
          </g>
        );
      })}

      <circle
        cx={center}
        cy={center}
        r={24}
        fill={colors.bg}
        stroke={colors.border}
        strokeWidth="2.2"
      />
      <text
        x={center}
        y={center + 2}
        textAnchor="middle"
        fontSize="16"
        fontWeight="700"
        fill={colors.text}
      >
        {element.symbol}
      </text>
      <text
        x={center}
        y={center + 14}
        textAnchor="middle"
        fontSize="8.5"
        fontWeight="600"
        fill={colors.text}
        fillOpacity="0.85"
      >
        {element.z}
      </text>
    </svg>
  );
}

const PT_CSS = `
.pt-grid-wrap {
  padding-bottom: 0.4rem;
}
.pt-grid {
  display: grid;
  grid-template-columns: repeat(18, minmax(44px, 1fr));
  grid-template-rows: repeat(7, auto) 12px repeat(2, auto);
  gap: 3px;
  min-width: 830px;
}
.pt-cell {
  appearance: none;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  min-height: 56px;
  padding: 3px 2px 4px;
  border-radius: 6px;
  border: 1.5px solid transparent;
  cursor: pointer;
  font: inherit;
  line-height: 1.1;
  transition: transform 120ms ease, opacity 140ms ease, box-shadow 120ms ease;
  position: relative;
  text-align: center;
}
.pt-cell:hover {
  transform: translateY(-1px) scale(1.04);
  z-index: 2;
  box-shadow: 0 4px 12px rgba(15, 23, 42, 0.16);
}
.pt-cell:focus-visible {
  outline: 2.5px solid currentColor;
  outline-offset: 2px;
  z-index: 3;
}
.pt-cell-selected {
  box-shadow: 0 0 0 2.5px #0f172a, 0 4px 14px rgba(15, 23, 42, 0.22);
  z-index: 4;
}
.pt-cell-dimmed {
  opacity: 0.2;
}
.pt-cell-top {
  display: flex;
  width: 100%;
  align-items: center;
  justify-content: space-between;
  padding: 0 2px;
  font-size: 0.62rem;
  font-weight: 600;
}
.pt-phase-dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.8);
  flex-shrink: 0;
}
.pt-cell-symbol {
  font-size: 0.98rem;
  font-weight: 700;
  letter-spacing: -0.02em;
}
.pt-cell-metric {
  font-size: 0.56rem;
  opacity: 0.86;
  font-variant-numeric: tabular-nums;
}
.pt-series-marker {
  appearance: none;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  border: 1.5px dashed;
  padding: 4px 2px;
  font-size: 0.62rem;
  font-weight: 700;
  cursor: pointer;
  min-height: 56px;
  line-height: 1.2;
}
.pt-series-label {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  padding-inline-end: 6px;
  font-size: 0.68rem;
  font-weight: 600;
  opacity: 0.78;
}
.pt-bohr-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
}
.pt-bohr-svg {
  width: 100%;
  max-width: 280px;
  height: auto;
  display: block;
}
.pt-chip-active {
  font-weight: 700;
  box-shadow: inset 0 0 0 2px currentColor;
}
.pt-phase-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.28rem 0.62rem;
  border-radius: 999px;
  border: 1px solid rgba(15, 23, 42, 0.14);
  font-size: 0.84rem;
  font-weight: 600;
}
.pt-inspector-grid {
  display: grid;
  grid-template-columns: minmax(220px, 280px) minmax(0, 1fr);
  gap: 1.25rem;
  align-items: start;
}
@media (max-width: 720px) {
  .pt-inspector-grid {
    grid-template-columns: 1fr;
  }
}
@keyframes pt-spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
@media (prefers-reduced-motion: reduce) {
  .pt-cell {
    transition: none;
  }
  .pt-bohr-svg g {
    animation: none !important;
  }
}
`;

export default function App({ lang, ui, common }: AppProps) {
  const [selectedZ, setSelectedZ] = useState<number>(DEFAULT_ELEMENT_Z);
  const [temperatureK, setTemperatureK] = useState<number>(ROOM_TEMP_K);
  const [tempInput, setTempInput] = useState<string>(String(ROOM_TEMP_K));
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<ElementCategory | 'all'>('all');
  const [heatmapMode, setHeatmapMode] = useState<HeatmapMode>('category');
  const [animateOrbit, setAnimateOrbit] = useState<boolean>(true);

  const parsedTemp = tempInput.trim() === '' ? Number.NaN : Number(tempInput);
  const tempError =
    tempInput.trim() !== '' &&
    (!Number.isFinite(parsedTemp) || parsedTemp < MIN_TEMP_K || parsedTemp > MAX_TEMP_K);

  const handleSliderChange = (value: number) => {
    const clamped = clampTemperatureK(value);
    setTemperatureK(clamped);
    setTempInput(String(clamped));
  };

  const handleTempInputChange = (raw: string) => {
    setTempInput(raw);
    if (raw.trim() === '') return;
    const n = Number(raw);
    if (Number.isFinite(n) && n >= MIN_TEMP_K && n <= MAX_TEMP_K) {
      setTemperatureK(Math.round(n));
    }
  };

  const handleReset = () => {
    setSelectedZ(DEFAULT_ELEMENT_Z);
    setTemperatureK(ROOM_TEMP_K);
    setTempInput(String(ROOM_TEMP_K));
    setSearchQuery('');
    setCategoryFilter('all');
    setHeatmapMode('category');
    setAnimateOrbit(true);
  };

  const selectedElement = ELEMENT_BY_Z.get(selectedZ) ?? PERIODIC_ELEMENTS[0];
  const selectedPhase = getPhaseAtTemperature(selectedElement, temperatureK);
  const selectedColors = CATEGORY_COLORS[selectedElement.category];
  const selectedPhaseColors = PHASE_COLORS[selectedPhase];

  const searchMatches = useMemo(
    () => searchElements(PERIODIC_ELEMENTS, searchQuery),
    [searchQuery],
  );

  const matchingCount = useMemo(() => {
    let count = 0;
    for (const el of PERIODIC_ELEMENTS) {
      const catMatch = categoryFilter === 'all' || el.category === categoryFilter;
      if (catMatch && searchMatches.has(el.z)) count += 1;
    }
    return count;
  }, [categoryFilter, searchMatches]);

  const phaseCounts = useMemo(
    () => getPhaseCounts(PERIODIC_ELEMENTS, temperatureK),
    [temperatureK],
  );

  const fmtInt = (val: number) => formatNumber(lang, val, { maximumFractionDigits: 0 });
  const fmtMass = (val: number) => formatNumber(lang, val, { maximumFractionDigits: 4 });
  const fmtTempSingle = (val: number) => formatNumber(lang, val, { maximumFractionDigits: 1 });
  const fmtTempInt = (val: number) => formatNumber(lang, val, { maximumFractionDigits: 0 });

  const shellDistText = formatShellDistribution(selectedElement.shells);
  const currentPhaseHeading = ui.currentPhaseLabel.replace('{temp}', fmtTempInt(temperatureK));
  const bohrAria = ui.bohrAriaTemplate
    .replace('{name}', selectedElement.name)
    .replace('{symbol}', selectedElement.symbol)
    .replace('{z}', String(selectedElement.z))
    .replace('{shells}', shellDistText);

  const summaryText = [
    `${ui.summaryHeader}: ${selectedElement.name} (${selectedElement.symbol}, Z = ${selectedElement.z})`,
    `${ui.categoryFilterLabel}: ${getCategoryLabel(ui, selectedElement.category)}`,
    `${ui.atomicMassLabel}: ${fmtMass(selectedElement.mass)} ${ui.unitGPerMol}`,
    `${ui.electronegativityLabel}: ${
      selectedElement.electronegativity === null
        ? ui.notAvailable
        : formatNumber(lang, selectedElement.electronegativity, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    }`,
    `${ui.shellsLabel}: ${shellDistText}`,
    `${ui.configShortLabel}: ${selectedElement.configShortUnicode}`,
    `${ui.configFullLabel}: ${selectedElement.configUnicode}`,
    `${ui.meltingPointLabel}: ${formatTempReadout(lang, selectedElement.meltingPointK, ui.notAvailable)}`,
    `${ui.boilingPointLabel}: ${formatTempReadout(lang, selectedElement.boilingPointK, ui.notAvailable)}`,
    `${currentPhaseHeading}: ${getPhaseLabel(ui, selectedPhase)}`,
  ].join('\n');

  const heatmapGradient =
    heatmapMode === 'electronegativity'
      ? 'linear-gradient(90deg, hsl(215, 82%, 92%), hsl(115, 82%, 79%), hsl(15, 82%, 66%))'
      : 'linear-gradient(90deg, hsl(165, 72%, 92%), hsl(92, 72%, 78%), hsl(20, 72%, 64%))';

  return (
    <div className="stack">
      <style>{PT_CSS}</style>

      {/* Controls panel */}
      <div className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
          <h2 style={{ margin: 0 }}>{ui.controlsHeading}</h2>
          <button type="button" className="btn" onClick={handleReset}>
            {ui.resetView}
          </button>
        </div>

        <div className="pair">
          <div className="stack">
            <label>
              {ui.searchLabel}
              <input
                type="search"
                autoComplete="off"
                spellCheck={false}
                placeholder={ui.searchPlaceholder}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </label>
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <span className="meta">
                {`${ui.matchCountLabel}: ${fmtInt(matchingCount)} / ${fmtInt(PERIODIC_ELEMENTS.length)}`}
              </span>
              {searchQuery && (
                <button type="button" className="btn" onClick={() => setSearchQuery('')}>
                  {ui.clearSearch}
                </button>
              )}
            </div>
          </div>

          <div className="stack">
            <span>{ui.heatmapLabel}</span>
            <div className="actions" role="group" aria-label={ui.heatmapLabel}>
              {HEATMAP_MODES.map((mode) => (
                <button
                  key={mode}
                  type="button"
                  className={`btn${heatmapMode === mode ? ' primary' : ''}`}
                  aria-pressed={heatmapMode === mode}
                  onClick={() => setHeatmapMode(mode)}
                >
                  {getHeatmapLabel(ui, mode)}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Temperature slider & live phase counters */}
        <div className="stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem', alignItems: 'flex-end' }}>
            <div style={{ flex: '1 1 260px' }}>
              <label className="range">
                <span className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                  <span>{ui.temperatureLabel}</span>
                  <strong dir="ltr">
                    {`${fmtTempInt(temperatureK)} K · ${fmtTempSingle(kelvinToCelsius(temperatureK))} °C · ${fmtTempSingle(kelvinToFahrenheit(temperatureK))} °F`}
                  </strong>
                </span>
                <input
                  type="range"
                  aria-label={ui.temperatureLabel}
                  min={MIN_TEMP_K}
                  max={MAX_TEMP_K}
                  step={1}
                  value={temperatureK}
                  onChange={(e) => handleSliderChange(Number(e.target.value))}
                />
              </label>
            </div>
            <label style={{ width: '8.5rem', flexShrink: 0 }}>
              {ui.temperatureInputLabel}
              <input
                type="number"
                dir="ltr"
                min={MIN_TEMP_K}
                max={MAX_TEMP_K}
                step={1}
                value={tempInput}
                onChange={(e) => handleTempInputChange(e.target.value)}
              />
            </label>
          </div>
          {tempError && <p role="alert">{ui.temperatureError}</p>}

          <div className="actions" role="group" aria-label={ui.tempPresetsLabel}>
            {TEMP_PRESETS_K.map((presetK) => (
              <button
                key={presetK}
                type="button"
                className={`btn${temperatureK === presetK ? ' pt-chip-active' : ''}`}
                aria-pressed={temperatureK === presetK}
                onClick={() => handleSliderChange(presetK)}
              >
                {getTempPresetLabel(ui, presetK)}
              </button>
            ))}
          </div>

          <div
            className="actions"
            aria-live="polite"
            aria-label={ui.phaseSummaryLabel}
          >
            {(['solid', 'liquid', 'gas', 'unknown'] as const).map((phase) => {
              const pColors = PHASE_COLORS[phase];
              return (
                <span
                  key={phase}
                  className="pt-phase-pill"
                  style={{
                    background: pColors.bg,
                    borderColor: pColors.border,
                    color: pColors.text,
                  }}
                >
                  <span
                    className="pt-phase-dot"
                    aria-hidden="true"
                    style={{ background: getPhaseDotColor(phase) }}
                  />
                  <span>{`${getPhaseLabel(ui, phase)}: ${fmtInt(phaseCounts[phase])}`}</span>
                </span>
              );
            })}
          </div>
        </div>

        {/* Category highlight filter */}
        <div className="stack">
          <span>{ui.categoryFilterLabel}</span>
          <div className="actions" role="group" aria-label={ui.categoryFilterLabel}>
            <button
              type="button"
              className={`btn${categoryFilter === 'all' ? ' pt-chip-active' : ''}`}
              aria-pressed={categoryFilter === 'all'}
              onClick={() => setCategoryFilter('all')}
            >
              {ui.categoryAll}
            </button>
            {ELEMENT_CATEGORIES.map((category) => {
              const c = CATEGORY_COLORS[category];
              const active = categoryFilter === category;
              return (
                <button
                  key={category}
                  type="button"
                  className={`btn${active ? ' pt-chip-active' : ''}`}
                  aria-pressed={active}
                  style={{
                    background: c.bg,
                    borderColor: c.border,
                    color: c.text,
                  }}
                  onClick={() => setCategoryFilter(active ? 'all' : category)}
                >
                  {getCategoryLabel(ui, category)}
                </button>
              );
            })}
          </div>
        </div>

        {(heatmapMode === 'electronegativity' || heatmapMode === 'mass') && (
          <div className="stack">
            <div className="row" style={{ gap: '0.75rem', flexWrap: 'wrap' }}>
              <span className="meta">
                {heatmapMode === 'electronegativity' ? ui.heatmapENNote : ui.heatmapMassNote}
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <span className="meta">{ui.heatmapLow}</span>
                <span
                  aria-hidden="true"
                  style={{
                    width: '120px',
                    height: '10px',
                    borderRadius: '999px',
                    background: heatmapGradient,
                    border: '1px solid rgba(15, 23, 42, 0.16)',
                  }}
                />
                <span className="meta">{ui.heatmapHigh}</span>
                {heatmapMode === 'electronegativity' && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', marginInlineStart: '0.5rem' }}>
                    <span
                      aria-hidden="true"
                      style={{
                        width: '12px',
                        height: '12px',
                        borderRadius: '3px',
                        background: '#f1f5f9',
                        border: '1px solid #94a3b8',
                      }}
                    />
                    <span className="meta">{ui.heatmapNoData}</span>
                  </span>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {matchingCount === 0 && <p role="alert">{ui.noMatchesAlert}</p>}

      {/* Main 18-column Periodic Table Grid */}
      <div className="stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <h2 style={{ margin: 0 }}>{ui.tableHeading}</h2>
          <span className="meta">{ui.tableScrollHint}</span>
        </div>

        <div className="table-scroll pt-grid-wrap">
          <div className="pt-grid" role="grid" aria-label={ui.tableHeading}>
            {/* Range placeholders for f-block series */}
            <button
              type="button"
              className="pt-series-marker"
              style={{
                gridRow: 6,
                gridColumn: 3,
                background: CATEGORY_COLORS.lanthanide.bg,
                borderColor: CATEGORY_COLORS.lanthanide.border,
                color: CATEGORY_COLORS.lanthanide.text,
              }}
              aria-pressed={categoryFilter === 'lanthanide'}
              onClick={() =>
                setCategoryFilter(categoryFilter === 'lanthanide' ? 'all' : 'lanthanide')
              }
            >
              <span dir="ltr">{ui.lanthanideRangeLabel}</span>
            </button>
            <button
              type="button"
              className="pt-series-marker"
              style={{
                gridRow: 7,
                gridColumn: 3,
                background: CATEGORY_COLORS.actinide.bg,
                borderColor: CATEGORY_COLORS.actinide.border,
                color: CATEGORY_COLORS.actinide.text,
              }}
              aria-pressed={categoryFilter === 'actinide'}
              onClick={() =>
                setCategoryFilter(categoryFilter === 'actinide' ? 'all' : 'actinide')
              }
            >
              <span dir="ltr">{ui.actinideRangeLabel}</span>
            </button>

            <div className="pt-series-label" style={{ gridRow: 9, gridColumn: '1 / span 3' }}>
              {ui.lanthanideRowLabel}
            </div>
            <div className="pt-series-label" style={{ gridRow: 10, gridColumn: '1 / span 3' }}>
              {ui.actinideRowLabel}
            </div>

            {PERIODIC_ELEMENTS.map((el) => {
              const phase = getPhaseAtTemperature(el, temperatureK);
              const colors = getHeatmapColors(el, heatmapMode, temperatureK);
              const isSelected = el.z === selectedZ;
              const matchesCategory = categoryFilter === 'all' || el.category === categoryFilter;
              const matchesSearch = searchMatches.has(el.z);
              const dimmed = !(matchesCategory && matchesSearch);
              const ariaLabel = ui.elementAriaTemplate
                .replace('{z}', String(el.z))
                .replace('{name}', el.name)
                .replace('{symbol}', el.symbol)
                .replace('{category}', getCategoryLabel(ui, el.category))
                .replace('{phase}', getPhaseLabel(ui, phase));

              return (
                <button
                  key={el.z}
                  type="button"
                  className={`pt-cell${isSelected ? ' pt-cell-selected' : ''}${dimmed ? ' pt-cell-dimmed' : ''}`}
                  style={{
                    gridRow: el.gridRow,
                    gridColumn: el.gridCol,
                    background: colors.bg,
                    borderColor: colors.border,
                    color: colors.text,
                  }}
                  aria-pressed={isSelected}
                  aria-label={ariaLabel}
                  onClick={() => setSelectedZ(el.z)}
                >
                  <span className="pt-cell-top" dir="ltr">
                    <span>{el.z}</span>
                    <span
                      className="pt-phase-dot"
                      aria-hidden="true"
                      style={{ background: getPhaseDotColor(phase) }}
                    />
                  </span>
                  <span className="pt-cell-symbol" dir="ltr">
                    {el.symbol}
                  </span>
                  <span className="pt-cell-metric" dir="ltr">
                    {formatElementMetric(lang, el, heatmapMode, phase, ui)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Rich Element Inspector Panel */}
      <div className="panel stack" aria-live="polite">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
          <h2 style={{ margin: 0 }}>{ui.inspectorHeading}</h2>
          <Copy common={common} text={summaryText}>
            {ui.copySummary}
          </Copy>
        </div>

        <div className="pt-inspector-grid">
          <div className="pt-bohr-wrap">
            <h3>{ui.bohrHeading}</h3>
            <BohrDiagram element={selectedElement} animate={animateOrbit} ariaLabel={bohrAria} />
            <div className="actions">
              <button
                type="button"
                className="btn"
                aria-pressed={animateOrbit}
                onClick={() => setAnimateOrbit((prev) => !prev)}
              >
                {animateOrbit ? ui.pauseOrbit : ui.playOrbit}
              </button>
            </div>
            <p className="meta" dir="ltr">
              {selectedElement.shells
                .map((count, i) => `${SHELL_LETTERS[i] ?? i + 1}:${count}`)
                .join('  ')}
            </p>
          </div>

          <div className="stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <span
                  style={{
                    display: 'inline-flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: '68px',
                    height: '68px',
                    borderRadius: '10px',
                    background: selectedColors.bg,
                    border: `2px solid ${selectedColors.border}`,
                    color: selectedColors.text,
                    flexShrink: 0,
                  }}
                >
                  <span style={{ fontSize: '0.7rem', fontWeight: 700 }} dir="ltr">
                    {selectedElement.z}
                  </span>
                  <span style={{ fontSize: '1.6rem', fontWeight: 800, lineHeight: 1 }} dir="ltr">
                    {selectedElement.symbol}
                  </span>
                </span>
                <div className="stack" style={{ gap: '0.2rem' }}>
                  <span className="stat" style={{ fontSize: '1.65rem', lineHeight: 1.15 }}>
                    {selectedElement.name}
                  </span>
                  <div className="actions" style={{ gap: '0.4rem' }}>
                    <span
                      className="pt-phase-pill"
                      style={{
                        background: selectedColors.bg,
                        borderColor: selectedColors.border,
                        color: selectedColors.text,
                      }}
                    >
                      {getCategoryLabel(ui, selectedElement.category)}
                    </span>
                    <span
                      className="pt-phase-pill"
                      style={{
                        background: selectedPhaseColors.bg,
                        borderColor: selectedPhaseColors.border,
                        color: selectedPhaseColors.text,
                      }}
                    >
                      {getPhaseLabel(ui, selectedPhase)}
                    </span>
                    {selectedElement.isAufbauException && (
                      <span
                        className="pt-phase-pill"
                        style={{
                          background: '#fef3c7',
                          borderColor: '#d97706',
                          color: '#78350f',
                        }}
                      >
                        {ui.exceptionBadge}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="stack">
              <span>{ui.configShortLabel}</span>
              <code className="output" dir="ltr">
                {selectedElement.configShortUnicode}
              </code>
            </div>

            <div className="stack">
              <span>{ui.configFullLabel}</span>
              <code className="output" dir="ltr">
                {selectedElement.configUnicode}
              </code>
            </div>

            <div className="table-scroll">
              <table>
                <tbody>
                  <tr>
                    <th scope="row">{ui.atomicNumberLabel}</th>
                    <td dir="ltr">{fmtInt(selectedElement.z)}</td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.atomicMassLabel}</th>
                    <td dir="ltr">{`${fmtMass(selectedElement.mass)} ${ui.unitGPerMol}`}</td>
                  </tr>
                  <tr>
                    <th scope="row">{`${ui.periodLabel} / ${ui.groupLabel} / ${ui.blockLabel}`}</th>
                    <td dir="ltr">
                      {`${fmtInt(selectedElement.period)} / ${
                        selectedElement.group === null ? ui.noneValue : fmtInt(selectedElement.group)
                      } / ${selectedElement.block}`}
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.shellsLabel}</th>
                    <td dir="ltr">
                      {`${shellDistText} (${fmtInt(selectedElement.shells.length)} ${ui.shellCountUnit})`}
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.valenceLabel}</th>
                    <td dir="ltr">{fmtInt(getValenceElectrons(selectedElement))}</td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.electronegativityLabel}</th>
                    <td dir="ltr">
                      {selectedElement.electronegativity === null
                        ? ui.notAvailable
                        : formatNumber(lang, selectedElement.electronegativity, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">{currentPhaseHeading}</th>
                    <td>{getPhaseLabel(ui, selectedPhase)}</td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.roomPhaseLabel}</th>
                    <td>{getPhaseLabel(ui, selectedElement.phaseAt298K)}</td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.meltingPointLabel}</th>
                    <td dir="ltr">
                      {formatTempReadout(lang, selectedElement.meltingPointK, ui.notAvailable)}
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.boilingPointLabel}</th>
                    <td dir="ltr">
                      {formatTempReadout(lang, selectedElement.boilingPointK, ui.notAvailable)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
