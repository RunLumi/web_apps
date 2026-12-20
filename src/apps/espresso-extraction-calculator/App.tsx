import { useMemo, useState, type MouseEvent } from 'react';
import { Copy } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  CHART_BOUNDS,
  ISO_RATIOS,
  LIMITS,
  STYLE_PRESETS,
  calculateEspresso,
  clamp,
  computeIsoRatioSegment,
  roundTo,
  type AdviceItem,
  type DialInStatus,
  type EspressoResult,
  type ExtractionZone,
  type PresetId,
  type ShotStyle,
  type SolverMode,
  type StylePreset,
  type TasteTag,
  type ValidationError,
} from './espresso';

function formatDecimal(value: number, lang: AppProps['lang'], digits = 1): string {
  return new Intl.NumberFormat(lang, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

function parseInputNumber(raw: string): number {
  const cleaned = raw.trim().replace(',', '.');
  if (!cleaned) return Number.NaN;
  return Number(cleaned);
}

function formatTemplate(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? ''));
}

function getErrorText(error: ValidationError, ui: Record<string, string>): string {
  switch (error) {
    case 'doseRange':
      return ui.errorDoseRange;
    case 'yieldRange':
      return ui.errorYieldRange;
    case 'shotTimeRange':
      return ui.errorShotTimeRange;
    case 'tdsRange':
      return ui.errorTdsRange;
    case 'targetEyRange':
      return ui.errorTargetEyRange;
    case 'bypassRange':
      return ui.errorBypassRange;
  }
}

function getPresetLabel(id: PresetId, ui: Record<string, string>): string {
  switch (id) {
    case 'classic':
      return ui.presetClassic;
    case 'ristretto':
      return ui.presetRistretto;
    case 'modernLight':
      return ui.presetModernLight;
    case 'turbo':
      return ui.presetTurbo;
    case 'lungo':
      return ui.presetLungo;
  }
}

function getZoneLabel(zone: ExtractionZone, ui: Record<string, string>): string {
  switch (zone) {
    case 'under':
      return ui.zoneUnder;
    case 'ideal':
      return ui.zoneIdeal;
    case 'over':
      return ui.zoneOver;
  }
}

function getStyleLabel(style: ShotStyle, ui: Record<string, string>): string {
  switch (style) {
    case 'ristretto':
      return ui.styleRistretto;
    case 'espresso':
      return ui.styleEspresso;
    case 'lungo':
      return ui.styleLungo;
  }
}

function getStatusLabel(status: DialInStatus, ui: Record<string, string>): string {
  switch (status) {
    case 'dialed':
      return ui.statusDialed;
    case 'turboOk':
      return ui.statusTurboOk;
    case 'under':
      return ui.statusUnder;
    case 'over':
      return ui.statusOver;
    case 'fast':
      return ui.statusFast;
    case 'slow':
      return ui.statusSlow;
    case 'adjust':
      return ui.statusAdjust;
  }
}

function getAdviceText(item: AdviceItem, ui: Record<string, string>): string {
  const vars = {
    yield: item.suggestedYieldG ?? '',
    dose: item.suggestedDoseG ?? '',
    bypass: item.suggestedBypassG ?? '',
  };
  switch (item.code) {
    case 'timeIdeal':
      return ui.adviceTimeIdeal;
    case 'timeFastGrindFiner':
      return formatTemplate(ui.adviceTimeFast, vars);
    case 'timeSlightlyFast':
      return ui.adviceTimeSlightlyFast;
    case 'timeSlightlySlow':
      return ui.adviceTimeSlightlySlow;
    case 'timeChokedGrindCoarser':
      return formatTemplate(ui.adviceTimeChoked, vars);
    case 'turboProfile':
      return ui.adviceTurboProfile;
    case 'eySweetSpot':
      return ui.adviceEySweetSpot;
    case 'eyLowPush':
      return formatTemplate(ui.adviceEyLow, vars);
    case 'eyHighPullBack':
      return formatTemplate(ui.adviceEyHigh, vars);
    case 'tasteSour':
      return formatTemplate(ui.adviceTasteSour, vars);
    case 'tasteBalanced':
      return ui.adviceTasteBalanced;
    case 'tasteBitter':
      return formatTemplate(ui.adviceTasteBitter, vars);
    case 'tasteWatery':
      return formatTemplate(ui.adviceTasteWatery, vars);
    case 'tasteHeavy':
      return formatTemplate(ui.adviceTasteHeavy, vars);
  }
}

function getZoneColor(zone: ExtractionZone): string {
  switch (zone) {
    case 'ideal':
      return '#0f766e';
    case 'under':
      return '#d97706';
    case 'over':
      return '#b91c1c';
  }
}

function ControlChart({
  result,
  lang,
  ui,
  onChartPick,
}: {
  result: EspressoResult;
  lang: AppProps['lang'];
  ui: Record<string, string>;
  onChartPick: (eyPct: number, tdsPct: number) => void;
}) {
  const width = 560;
  const height = 320;
  const padLeft = 58;
  const padRight = 24;
  const padTop = 26;
  const padBottom = 46;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const { eyMin, eyMax, tdsMin, tdsMax, sweetEyMin, sweetEyMax } = CHART_BOUNDS;

  const xPos = (ey: number): number => padLeft + ((ey - eyMin) / (eyMax - eyMin)) * plotW;
  const yPos = (tds: number): number => padTop + plotH - ((tds - tdsMin) / (tdsMax - tdsMin)) * plotH;

  const eyTicks = [14, 16, 18, 20, 22, 24, 26];
  const tdsTicks = [6, 8, 10, 12, 14, 16];

  const sweetX = xPos(sweetEyMin);
  const sweetW = xPos(sweetEyMax) - sweetX;

  const dotX = xPos(result.chartPoint.clampedEy);
  const dotY = yPos(result.chartPoint.clampedTds);
  const dotColor = getZoneColor(result.extractionZone);

  const labelOnLeft = dotX > padLeft + plotW * 0.68;
  const labelAnchor = labelOnLeft ? 'end' : 'start';
  const labelX = labelOnLeft ? dotX - 10 : dotX + 10;
  const labelY = Math.max(padTop + 14, Math.min(padTop + plotH - 8, dotY - 10));

  const isoSegments = ISO_RATIOS.map((r) => computeIsoRatioSegment(r)).filter(
    (seg): seg is NonNullable<typeof seg> => seg !== null,
  );

  const handleSvgClick = (event: MouseEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const svgX = ((event.clientX - rect.left) / rect.width) * width;
    const svgY = ((event.clientY - rect.top) / rect.height) * height;
    if (svgX < padLeft || svgX > width - padRight || svgY < padTop || svgY > padTop + plotH) return;
    const pickedEy = eyMin + ((svgX - padLeft) / plotW) * (eyMax - eyMin);
    const pickedTds = tdsMax - ((svgY - padTop) / plotH) * (tdsMax - tdsMin);
    onChartPick(
      roundTo(clamp(pickedEy, LIMITS.targetEyMin, LIMITS.targetEyMax), 1),
      roundTo(clamp(pickedTds, LIMITS.tdsMin, LIMITS.tdsMax), 1),
    );
  };

  return (
    <div className="stack">
      <div style={{ width: '100%', overflowX: 'auto' }}>
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={ui.chartAriaLabel}
          onClick={handleSvgClick}
          style={{
            width: '100%',
            height: 'auto',
            display: 'block',
            maxWidth: '100%',
            cursor: 'crosshair',
          }}
        >
          {/* Base plot border background */}
          <rect
            x={padLeft}
            y={padTop}
            width={plotW}
            height={plotH}
            fill="currentColor"
            fillOpacity={0.03}
            stroke="currentColor"
            strokeOpacity={0.22}
            strokeWidth={1}
          />

          {/* Subtle horizontal strength bands: Ristretto / Espresso / Lungo */}
          <rect
            x={padLeft}
            y={yPos(16)}
            width={plotW}
            height={yPos(12) - yPos(16)}
            fill="#7c2d12"
            fillOpacity={0.04}
          />
          <rect
            x={padLeft}
            y={yPos(12)}
            width={plotW}
            height={yPos(8) - yPos(12)}
            fill="#0f766e"
            fillOpacity={0.03}
          />
          <rect
            x={padLeft}
            y={yPos(8)}
            width={plotW}
            height={yPos(6) - yPos(8)}
            fill="#2563eb"
            fillOpacity={0.04}
          />

          {/* Golden 18–22% EY Sweet-Spot Zone */}
          <rect
            x={sweetX}
            y={padTop}
            width={sweetW}
            height={plotH}
            fill="#eab308"
            fillOpacity={0.14}
            stroke="#ca8a04"
            strokeOpacity={0.55}
            strokeWidth={1.25}
            strokeDasharray="4 3"
          />

          {/* Grid lines & Y-axis ticks */}
          {tdsTicks.map((tick) => {
            const y = yPos(tick);
            return (
              <g key={`y-${tick}`}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="currentColor"
                  strokeOpacity={0.13}
                  strokeWidth={1}
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="11"
                  fill="currentColor"
                  fillOpacity={0.78}
                >
                  {tick}
                  {ui.percentUnit}
                </text>
              </g>
            );
          })}

          {/* Grid lines & X-axis ticks */}
          {eyTicks.map((tick) => {
            const x = xPos(tick);
            return (
              <g key={`x-${tick}`}>
                <line
                  x1={x}
                  y1={padTop}
                  x2={x}
                  y2={padTop + plotH}
                  stroke="currentColor"
                  strokeOpacity={0.13}
                  strokeWidth={1}
                />
                <text
                  x={x}
                  y={height - 24}
                  textAnchor="middle"
                  fontSize="11"
                  fill="currentColor"
                  fillOpacity={0.78}
                >
                  {tick}
                  {ui.percentUnit}
                </text>
              </g>
            );
          })}

          {/* Constant brew-ratio iso-lines */}
          {isoSegments.map((seg) => {
            const sx1 = xPos(seg.x1);
            const sy1 = yPos(seg.y1);
            const sx2 = xPos(seg.x2);
            const sy2 = yPos(seg.y2);
            return (
              <g key={`iso-${seg.ratio}`}>
                <line
                  x1={sx1}
                  y1={sy1}
                  x2={sx2}
                  y2={sy2}
                  stroke="currentColor"
                  strokeOpacity={0.32}
                  strokeWidth={1}
                  strokeDasharray="3 4"
                />
                <text
                  x={sx2 - 4}
                  y={Math.max(padTop + 12, sy2 - 4)}
                  textAnchor="end"
                  fontSize="10"
                  fill="currentColor"
                  fillOpacity={0.62}
                >
                  {ui.chartIsoPrefix}
                  {seg.ratio.toFixed(1)}
                </text>
              </g>
            );
          })}

          {/* Region labels */}
          <text
            x={padLeft + 8}
            y={yPos(14.8)}
            fontSize="11"
            fontWeight={600}
            fill="currentColor"
            fillOpacity={0.62}
          >
            {ui.chartRegionRistretto}
          </text>
          <text
            x={padLeft + 8}
            y={yPos(10.0)}
            fontSize="11"
            fontWeight={600}
            fill="currentColor"
            fillOpacity={0.62}
          >
            {ui.chartRegionEspresso}
          </text>
          <text
            x={padLeft + 8}
            y={yPos(6.7)}
            fontSize="11"
            fontWeight={600}
            fill="currentColor"
            fillOpacity={0.62}
          >
            {ui.chartRegionLungo}
          </text>

          {/* Sweet spot header badge */}
          <text
            x={sweetX + sweetW / 2}
            y={padTop - 8}
            textAnchor="middle"
            fontSize="11"
            fontWeight={700}
            fill="#92400e"
          >
            {ui.chartSweetSpotLabel}
          </text>

          {/* Active shot crosshairs */}
          <line
            x1={dotX}
            y1={dotY}
            x2={dotX}
            y2={padTop + plotH}
            stroke={dotColor}
            strokeOpacity={0.5}
            strokeWidth={1}
            strokeDasharray="2 3"
          />
          <line
            x1={padLeft}
            y1={dotY}
            x2={dotX}
            y2={dotY}
            stroke={dotColor}
            strokeOpacity={0.5}
            strokeWidth={1}
            strokeDasharray="2 3"
          />

          {/* Live shot marker */}
          <circle cx={dotX} cy={dotY} r={11} fill={dotColor} fillOpacity={0.2} />
          <circle cx={dotX} cy={dotY} r={6} fill={dotColor} stroke="Canvas" strokeWidth={2} />
          <text
            x={labelX}
            y={labelY}
            textAnchor={labelAnchor}
            fontSize="11"
            fontWeight={700}
            fill={dotColor}
          >
            {formatDecimal(result.eyPct, lang, 1)}
            {ui.percentUnit} / {formatDecimal(result.tdsPct, lang, 1)}
            {ui.percentUnit}
          </text>

          {/* Axis titles */}
          <text
            x={padLeft + plotW / 2}
            y={height - 6}
            textAnchor="middle"
            fontSize="12"
            fontWeight={600}
            fill="currentColor"
            fillOpacity={0.85}
          >
            {ui.chartXAxis}
          </text>
          <text
            x={16}
            y={padTop + plotH / 2}
            textAnchor="middle"
            fontSize="12"
            fontWeight={600}
            fill="currentColor"
            fillOpacity={0.85}
            transform={`rotate(-90 16 ${padTop + plotH / 2})`}
          >
            {ui.chartYAxis}
          </text>
        </svg>
      </div>

      <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
        <span className="meta">
          <span
            aria-hidden="true"
            style={{
              display: 'inline-block',
              width: '0.75rem',
              height: '0.75rem',
              borderRadius: '2px',
              background: 'rgba(234, 179, 8, 0.28)',
              border: '1px dashed #ca8a04',
              marginInlineEnd: '0.35rem',
              verticalAlign: 'middle',
            }}
          />
          {ui.chartLegendSweet}
        </span>
        <span className="meta">{ui.chartLegendIso}</span>
      </div>

      {result.chartPoint.isOutOfBounds && (
        <p className="meta" role="status">
          {ui.chartOutOfBounds}
        </p>
      )}
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [mode, setMode] = useState<SolverMode>('solveEy');
  const [doseInput, setDoseInput] = useState('18');
  const [yieldInput, setYieldInput] = useState('36');
  const [shotTimeInput, setShotTimeInput] = useState('28');
  const [tdsInput, setTdsInput] = useState('10.0');
  const [targetEyInput, setTargetEyInput] = useState('20.0');
  const [bypassInput, setBypassInput] = useState('0');
  const [tasteTag, setTasteTag] = useState<TasteTag>('none');

  const applyPreset = (preset: StylePreset) => {
    setDoseInput(String(preset.doseG));
    setYieldInput(String(preset.yieldG));
    setShotTimeInput(String(preset.shotTimeS));
    setTdsInput(preset.tdsPct.toFixed(1));
    setTargetEyInput(preset.targetEyPct.toFixed(1));
    setBypassInput('0');
    setTasteTag('none');
  };

  const handleChartPick = (pickedEy: number, pickedTds: number) => {
    if (mode === 'solveEy') {
      setTdsInput(pickedTds.toFixed(1));
    } else {
      setTargetEyInput(pickedEy.toFixed(1));
    }
  };

  const calculation = useMemo(
    () =>
      calculateEspresso({
        mode,
        doseG: parseInputNumber(doseInput),
        yieldG: parseInputNumber(yieldInput),
        shotTimeS: parseInputNumber(shotTimeInput),
        tdsPct: parseInputNumber(tdsInput),
        targetEyPct: parseInputNumber(targetEyInput),
        bypassWaterG: bypassInput.trim() === '' ? 0 : parseInputNumber(bypassInput),
        tasteTag,
      }),
    [mode, doseInput, yieldInput, shotTimeInput, tdsInput, targetEyInput, bypassInput, tasteTag],
  );

  const summaryText = useMemo(() => {
    if (!calculation.ok) return '';
    const r = calculation.value;
    const lines = [
      `${ui.doseLabel}: ${formatDecimal(r.doseG, lang, 1)} ${ui.gramUnit}`,
      `${ui.yieldLabel}: ${formatDecimal(r.yieldG, lang, 1)} ${ui.gramUnit} (${r.shotTimeS} ${ui.secUnit})`,
      `${ui.brewRatioLabel}: ${ui.ratioPrefix}${formatDecimal(r.brewRatio, lang, 2)}`,
      `${ui.eyLabel}: ${formatDecimal(r.eyPct, lang, 1)}${ui.percentUnit}`,
      `${ui.tdsResultLabel}: ${formatDecimal(r.tdsPct, lang, 2)}${ui.percentUnit}`,
      `${ui.flowRateLabel}: ${formatDecimal(r.flowRateGps, lang, 2)} ${ui.gpsUnit}`,
      `${ui.zoneLabel}: ${getZoneLabel(r.extractionZone, ui)}`,
    ];
    if (r.bypassWaterG > 0) {
      lines.push(
        `${ui.bypassHeading}: +${formatDecimal(r.bypassWaterG, lang, 0)} ${ui.gramUnit} -> ${formatDecimal(r.finalBeverageG, lang, 0)} ${ui.gramUnit} (${formatDecimal(r.dilutedTdsPct, lang, 2)}${ui.percentUnit})`,
      );
    }
    return lines.join('\n');
  }, [calculation, lang, ui]);

  return (
    <div className="stack">
      <div className="split">
        <div className="stack">
          <h2>{ui.inputsHeading}</h2>

          <div role="group" aria-label={ui.modeLabel} className="actions">
            <button
              type="button"
              className={mode === 'solveEy' ? 'btn primary' : 'btn'}
              aria-pressed={mode === 'solveEy'}
              onClick={() => setMode('solveEy')}
            >
              {ui.modeSolveEy}
            </button>
            <button
              type="button"
              className={mode === 'solveTds' ? 'btn primary' : 'btn'}
              aria-pressed={mode === 'solveTds'}
              onClick={() => setMode('solveTds')}
            >
              {ui.modeSolveTds}
            </button>
          </div>

          <div className="stack">
            <p className="meta">{ui.presetsLabel}</p>
            <div className="actions">
              {STYLE_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className="btn"
                  onClick={() => applyPreset(preset)}
                >
                  {getPresetLabel(preset.id, ui)}
                </button>
              ))}
            </div>
          </div>

          <div className="pair">
            <label>
              {ui.doseLabel}
              <input
                type="number"
                min={LIMITS.doseMin}
                max={LIMITS.doseMax}
                step="0.5"
                value={doseInput}
                onChange={(e) => setDoseInput(e.target.value)}
              />
            </label>
            <label>
              {ui.yieldLabel}
              <input
                type="number"
                min={LIMITS.yieldMin}
                max={LIMITS.yieldMax}
                step="1"
                value={yieldInput}
                onChange={(e) => setYieldInput(e.target.value)}
              />
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.shotTimeLabel}
              <input
                type="number"
                min={LIMITS.shotTimeMin}
                max={LIMITS.shotTimeMax}
                step="1"
                value={shotTimeInput}
                onChange={(e) => setShotTimeInput(e.target.value)}
              />
            </label>

            {mode === 'solveEy' ? (
              <label>
                {ui.tdsLabel}
                <input
                  type="number"
                  min={LIMITS.tdsMin}
                  max={LIMITS.tdsMax}
                  step="0.1"
                  value={tdsInput}
                  onChange={(e) => setTdsInput(e.target.value)}
                />
              </label>
            ) : (
              <label>
                {ui.targetEyLabel}
                <input
                  type="number"
                  min={LIMITS.targetEyMin}
                  max={LIMITS.targetEyMax}
                  step="0.5"
                  value={targetEyInput}
                  onChange={(e) => setTargetEyInput(e.target.value)}
                />
              </label>
            )}
          </div>

          <div className="pair">
            <label>
              {ui.bypassLabel}
              <input
                type="number"
                min={LIMITS.bypassMin}
                max={LIMITS.bypassMax}
                step="5"
                value={bypassInput}
                onChange={(e) => setBypassInput(e.target.value)}
              />
              <span className="meta">{ui.bypassHint}</span>
            </label>

            <label>
              {ui.tasteLabel}
              <select value={tasteTag} onChange={(e) => setTasteTag(e.target.value as TasteTag)}>
                <option value="none">{ui.tasteNone}</option>
                <option value="sour">{ui.tasteSour}</option>
                <option value="balanced">{ui.tasteBalanced}</option>
                <option value="bitter">{ui.tasteBitter}</option>
                <option value="watery">{ui.tasteWatery}</option>
                <option value="heavy">{ui.tasteHeavy}</option>
              </select>
            </label>
          </div>

          {!calculation.ok && <p role="alert">{getErrorText(calculation.error, ui)}</p>}
        </div>

        <div className="stack panel" aria-live="polite">
          <h2>{ui.resultsHeading}</h2>

          {calculation.ok && (
            <div className="stack">
              <div className="pair">
                <div className="stack">
                  <span className="meta">{ui.brewRatioLabel}</span>
                  <span className="stat" dir="ltr">
                    {ui.ratioPrefix}
                    {formatDecimal(calculation.value.brewRatio, lang, 2)}
                  </span>
                </div>
                <div className="stack">
                  <span className="meta">
                    {mode === 'solveEy' ? ui.eyLabel : ui.tdsResultLabel}
                  </span>
                  <span className="stat" dir="ltr">
                    {mode === 'solveEy'
                      ? `${formatDecimal(calculation.value.eyPct, lang, 1)}${ui.percentUnit}`
                      : `${formatDecimal(calculation.value.tdsPct, lang, 2)}${ui.percentUnit}`}
                  </span>
                </div>
              </div>

              <div className="pair">
                <div>
                  <p className="meta">
                    {mode === 'solveEy' ? ui.tdsResultLabel : ui.eyLabel}
                  </p>
                  <code className="output" dir="ltr">
                    {mode === 'solveEy'
                      ? `${formatDecimal(calculation.value.tdsPct, lang, 2)}${ui.percentUnit}`
                      : `${formatDecimal(calculation.value.eyPct, lang, 1)}${ui.percentUnit}`}
                  </code>
                </div>
                <div>
                  <p className="meta">{ui.flowRateLabel}</p>
                  <code className="output" dir="ltr">
                    {formatDecimal(calculation.value.flowRateGps, lang, 2)} {ui.gpsUnit}
                  </code>
                </div>
              </div>

              <div className="pair">
                <div>
                  <p className="meta">{ui.solidsLabel}</p>
                  <code className="output" dir="ltr">
                    {formatDecimal(calculation.value.dissolvedSolidsG, lang, 2)} {ui.gramUnit}
                  </code>
                </div>
                <div>
                  <p className="meta">{ui.sweetSpotYieldLabel}</p>
                  <code className="output" dir="ltr">
                    {formatDecimal(calculation.value.suggestedYieldLowG, lang, 1)}–
                    {formatDecimal(calculation.value.suggestedYieldHighG, lang, 1)} {ui.gramUnit}
                  </code>
                </div>
              </div>

              <div className="pair">
                <div>
                  <p className="meta">{ui.zoneLabel}</p>
                  <strong style={{ color: getZoneColor(calculation.value.extractionZone) }}>
                    {getZoneLabel(calculation.value.extractionZone, ui)}
                  </strong>
                </div>
                <div>
                  <p className="meta">{ui.styleLabel}</p>
                  <strong>{getStyleLabel(calculation.value.shotStyle, ui)}</strong>
                </div>
              </div>

              {calculation.value.bypassWaterG > 0 && (
                <div className="panel stack">
                  <h3>{ui.bypassHeading}</h3>
                  <div className="pair">
                    <div>
                      <p className="meta">{ui.finalBeverageLabel}</p>
                      <code className="output" dir="ltr">
                        {formatDecimal(calculation.value.finalBeverageG, lang, 0)} {ui.gramUnit}
                      </code>
                    </div>
                    <div>
                      <p className="meta">{ui.dilutedTdsLabel}</p>
                      <code className="output" dir="ltr">
                        {formatDecimal(calculation.value.dilutedTdsPct, lang, 2)}
                        {ui.percentUnit}
                      </code>
                    </div>
                  </div>
                  <p className="meta">
                    {ui.totalRatioLabel}:{' '}
                    <code className="output" dir="ltr">
                      {ui.ratioPrefix}
                      {formatDecimal(calculation.value.totalWaterRatio, lang, 2)}
                    </code>
                  </p>
                  <p className="meta">{ui.dilutionNote}</p>
                </div>
              )}

              <div className="actions">
                <Copy common={common} text={summaryText}>
                  {ui.copySummary}
                </Copy>
              </div>
            </div>
          )}
        </div>
      </div>

      {calculation.ok && (
        <div className="split">
          <div className="stack panel">
            <h2>{ui.chartHeading}</h2>
            <ControlChart
              result={calculation.value}
              lang={lang}
              ui={ui}
              onChartPick={handleChartPick}
            />
          </div>

          <div className="stack panel" aria-live="polite">
            <h2>{ui.coachHeading}</h2>
            <p>
              <strong
                style={{
                  color:
                    calculation.value.dialInStatus === 'dialed' ||
                    calculation.value.dialInStatus === 'turboOk'
                      ? '#0f766e'
                      : calculation.value.dialInStatus === 'over'
                        ? '#b91c1c'
                        : '#b45309',
                }}
              >
                {getStatusLabel(calculation.value.dialInStatus, ui)}
              </strong>
            </p>
            <ul className="stack" style={{ paddingInlineStart: '1.25rem', margin: 0 }}>
              {calculation.value.advice.map((item) => (
                <li key={item.code}>{getAdviceText(item, ui)}</li>
              ))}
            </ul>

            <div className="stack" style={{ marginTop: '0.5rem' }}>
              <h3>{ui.formulaHeading}</h3>
              <p className="meta">
                <code className="output" dir="ltr">
                  {ui.formulaEy}
                </code>
              </p>
              <p className="meta">
                <code className="output" dir="ltr">
                  {ui.formulaTds}
                </code>
              </p>
              <p className="meta">
                <code className="output" dir="ltr">
                  {ui.formulaDilution}
                </code>
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
