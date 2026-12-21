import { useMemo, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCalculator,
  IconInfoCircle,
  IconRefresh,
  IconTable,
  IconTrash,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DATASET_PRESETS,
  DEFAULT_MODE,
  DEFAULT_PRESET,
  MAX_TABLE_ROWS_DISPLAY,
  buildDeviationsCsv,
  computeStatistics,
  computeValueFromZScore,
  computeZScoreFromValue,
  normalPdf,
  parseDataset,
  parseSingleNumber,
  type EmpiricalBand,
  type ParseResult,
  type PresetId,
  type StatMode,
  type StatsSummary,
  type ZScoreProbeResult,
} from './stats';

type ProbeDirection = 'x-to-z' | 'z-to-x';

function fmt(lang: AppProps['lang'], value: number | null, decimals: number): string {
  if (value === null || !Number.isFinite(value)) return '—';
  const normalized = Math.abs(value) < Math.pow(10, -(decimals + 4)) ? 0 : value;
  return formatNumber(lang, normalized, {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  });
}

function fmtPct(lang: AppProps['lang'], fraction: number, decimals = 2): string {
  return (
    formatNumber(lang, fraction * 100, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }) + '%'
  );
}

function fmtSigned(lang: AppProps['lang'], value: number | null, decimals: number): string {
  if (value === null || !Number.isFinite(value)) return '—';
  const normalized = Math.abs(value) < Math.pow(10, -(decimals + 4)) ? 0 : value;
  const formatted = formatNumber(lang, Math.abs(normalized), {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  });
  if (normalized > 0) return `+${formatted}`;
  if (normalized < 0) return `−${formatted}`;
  return formatted;
}

function getParseErrorText(
  ui: Record<string, string>,
  parsed: Extract<ParseResult, { ok: false }>,
): string {
  switch (parsed.code) {
    case 'empty':
      return ui.errEmpty;
    case 'input_too_long':
      return ui.errInputTooLong;
    case 'too_many_points':
      return `${ui.errTooManyPoints} (${parsed.count ?? ''})`;
    case 'invalid_tokens':
      return `${ui.errInvalidTokens} ${(parsed.badTokens ?? []).join(', ')}`;
    case 'out_of_bounds':
      return `${ui.errOutOfBounds} ${(parsed.badTokens ?? []).join(', ')}`;
  }
}

function getBandLabel(ui: Record<string, string>, band: EmpiricalBand): string {
  switch (band) {
    case '1sigma':
      return ui.band1Sigma;
    case '2sigma':
      return ui.band2Sigma;
    case '3sigma':
      return ui.band3Sigma;
    case 'beyond3':
      return ui.bandBeyond3;
  }
}

function NormalBellCurveSvg({
  lang,
  ui,
  mean,
  stddev,
  probe,
  decimals,
}: {
  lang: AppProps['lang'];
  ui: Record<string, string>;
  mean: number;
  stddev: number;
  probe: ZScoreProbeResult | null;
  decimals: number;
}) {
  const width = 420;
  const height = 204;
  const padL = 22;
  const padR = 22;
  const padT = 22;
  const padB = 48;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const zMin = -4;
  const zMax = 4;
  const maxPdf = normalPdf(0);

  const mapX = (z: number) => padL + ((z - zMin) / (zMax - zMin)) * plotW;
  const mapY = (pdf: number) => padT + plotH - (pdf / maxPdf) * plotH;
  const baseY = padT + plotH;

  const buildBandPath = (fromZ: number, toZ: number, steps = 40): string => {
    const start = Math.max(zMin, Math.min(zMax, fromZ));
    const end = Math.max(zMin, Math.min(zMax, toZ));
    if (end <= start) return '';
    const pts: string[] = [`M ${mapX(start).toFixed(2)} ${baseY.toFixed(2)}`];
    for (let i = 0; i <= steps; i++) {
      const z = start + ((end - start) * i) / steps;
      pts.push(`L ${mapX(z).toFixed(2)} ${mapY(normalPdf(z)).toFixed(2)}`);
    }
    pts.push(`L ${mapX(end).toFixed(2)} ${baseY.toFixed(2)} Z`);
    return pts.join(' ');
  };

  const curvePts: string[] = [];
  const totalSteps = 120;
  for (let i = 0; i <= totalSteps; i++) {
    const z = zMin + ((zMax - zMin) * i) / totalSteps;
    const prefix = i === 0 ? 'M' : 'L';
    curvePts.push(`${prefix} ${mapX(z).toFixed(2)} ${mapY(normalPdf(z)).toFixed(2)}`);
  }
  const curvePath = curvePts.join(' ');

  const clampedProbeZ = probe ? Math.max(zMin, Math.min(zMax, probe.z)) : null;
  const ticks = [-3, -2, -1, 0, 1, 2, 3];
  const tickDec = Math.min(decimals, 2);

  return (
    <div className="stack" style={{ gap: '0.5rem' }}>
      <svg
        role="img"
        aria-label={ui.bellChartAria}
        viewBox={`0 0 ${width} ${height}`}
        style={{ display: 'block', width: '100%', height: 'auto' }}
      >
        {/* 3σ, 2σ, 1σ empirical zones */}
        <path d={buildBandPath(-3, 3, 72)} fill="#0f766e" fillOpacity="0.09" />
        <path d={buildBandPath(-2, 2, 56)} fill="#0f766e" fillOpacity="0.14" />
        <path d={buildBandPath(-1, 1, 40)} fill="#0f766e" fillOpacity="0.18" />

        {/* Cumulative area P(Z <= z) for active probe */}
        {clampedProbeZ !== null && clampedProbeZ > zMin && (
          <path d={buildBandPath(zMin, clampedProbeZ, 72)} fill="#2563eb" fillOpacity="0.22" />
        )}

        {/* Bell curve outline */}
        <path d={curvePath} fill="none" stroke="#0f766e" strokeWidth="2.2" />

        {/* Mean dashed center line */}
        <line
          x1={mapX(0)}
          y1={padT}
          x2={mapX(0)}
          y2={baseY}
          stroke="currentColor"
          strokeOpacity="0.4"
          strokeWidth="1"
          strokeDasharray="3 3"
        />

        {/* Baseline axis */}
        <line
          x1={padL}
          y1={baseY}
          x2={width - padR}
          y2={baseY}
          stroke="currentColor"
          strokeOpacity="0.5"
          strokeWidth="1.2"
        />

        {/* Sigma ticks and raw values */}
        {ticks.map((k) => {
          const x = mapX(k);
          const rawVal = mean + k * stddev;
          const sigmaLabel = k === 0 ? 'μ' : k > 0 ? `+${k}σ` : `${k}σ`;
          return (
            <g key={k}>
              <line
                x1={x}
                y1={baseY}
                x2={x}
                y2={baseY + 5}
                stroke="currentColor"
                strokeOpacity="0.5"
                strokeWidth="1"
              />
              <text
                x={x}
                y={baseY + 18}
                textAnchor="middle"
                fontSize="10"
                fontWeight={k === 0 ? '700' : '500'}
                fill="currentColor"
              >
                {sigmaLabel}
              </text>
              <text
                x={x}
                y={baseY + 32}
                textAnchor="middle"
                fontSize="9"
                fill="currentColor"
                fillOpacity="0.72"
              >
                {fmt(lang, rawVal, tickDec)}
              </text>
            </g>
          );
        })}

        {/* Active Z-score probe marker */}
        {probe && clampedProbeZ !== null && (
          <g>
            <line
              x1={mapX(clampedProbeZ)}
              y1={padT - 2}
              x2={mapX(clampedProbeZ)}
              y2={baseY}
              stroke="#2563eb"
              strokeWidth="2"
            />
            <circle
              cx={mapX(clampedProbeZ)}
              cy={mapY(normalPdf(clampedProbeZ))}
              r="4.5"
              fill="#2563eb"
              stroke="#ffffff"
              strokeWidth="1.5"
            />
            <text
              x={
                clampedProbeZ > 2.2
                  ? mapX(clampedProbeZ) - 6
                  : clampedProbeZ < -2.2
                    ? mapX(clampedProbeZ) + 6
                    : mapX(clampedProbeZ)
              }
              y={padT - 7}
              textAnchor={
                clampedProbeZ > 2.2 ? 'end' : clampedProbeZ < -2.2 ? 'start' : 'middle'
              }
              fontSize="10.5"
              fontWeight="700"
              fill="#2563eb"
            >
              z = {fmtSigned(lang, probe.z, 2)}
            </text>
          </g>
        )}
      </svg>

      <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
        <span className="meta row" style={{ gap: '0.35rem' }}>
          <span
            aria-hidden
            style={{
              display: 'inline-block',
              width: '0.75rem',
              height: '0.75rem',
              borderRadius: '2px',
              background: 'rgba(15, 118, 110, 0.35)',
              border: '1px solid #0f766e',
            }}
          />
          {ui.bellLegendBands}
        </span>
        {probe && (
          <span className="meta row" style={{ gap: '0.35rem' }}>
            <span
              aria-hidden
              style={{
                display: 'inline-block',
                width: '0.75rem',
                height: '0.75rem',
                borderRadius: '2px',
                background: 'rgba(37, 99, 235, 0.3)',
                border: '1px solid #2563eb',
              }}
            />
            {ui.bellLegendCdf}: {fmtPct(lang, probe.cdfLower)}
          </span>
        )}
      </div>
    </div>
  );
}

function HistogramBoxPlotSvg({
  lang,
  ui,
  stats,
  decimals,
}: {
  lang: AppProps['lang'];
  ui: Record<string, string>;
  stats: StatsSummary;
  decimals: number;
}) {
  const width = 420;
  const height = 224;
  const padL = 26;
  const padR = 26;
  const histTop = 20;
  const histH = 112;
  const histBase = histTop + histH;
  const boxCenterY = 166;
  const boxH = 24;
  const plotW = width - padL - padR;

  const domainMin = stats.range === 0 ? stats.min - 0.5 : stats.min;
  const domainMax = stats.range === 0 ? stats.max + 0.5 : stats.max;
  const domainSpan = Math.max(1e-9, domainMax - domainMin);
  const mapX = (v: number) => padL + ((v - domainMin) / domainSpan) * plotW;

  const maxCount = Math.max(1, ...stats.bins.map((b) => b.count));
  const axisDec = Math.min(decimals, 2);

  return (
    <div className="stack" style={{ gap: '0.5rem' }}>
      <svg
        role="img"
        aria-label={ui.distChartAria}
        viewBox={`0 0 ${width} ${height}`}
        style={{ display: 'block', width: '100%', height: 'auto' }}
      >
        {/* Histogram bars */}
        {stats.bins.map((bin, i) => {
          const x1 = mapX(bin.start);
          const x2 = mapX(bin.end);
          const bw = Math.max(2, x2 - x1 - 2);
          const bh = (bin.count / maxCount) * histH;
          const by = histBase - bh;
          return (
            <g key={i}>
              <rect
                x={x1 + 1}
                y={by}
                width={bw}
                height={bh}
                rx="2"
                fill={bin.hasOutlier ? '#d97706' : '#0f766e'}
                fillOpacity={bin.count === 0 ? 0 : 0.78}
              />
              {bin.count > 0 && bw >= 16 && (
                <text
                  x={x1 + 1 + bw / 2}
                  y={Math.max(12, by - 4)}
                  textAnchor="middle"
                  fontSize="9.5"
                  fill="currentColor"
                  fillOpacity="0.82"
                >
                  {bin.count}
                </text>
              )}
            </g>
          );
        })}

        {/* Histogram baseline */}
        <line
          x1={padL}
          y1={histBase}
          x2={width - padR}
          y2={histBase}
          stroke="currentColor"
          strokeOpacity="0.45"
          strokeWidth="1"
        />

        {/* Mean vertical dashed line across histogram */}
        <line
          x1={mapX(stats.mean)}
          y1={histTop - 4}
          x2={mapX(stats.mean)}
          y2={boxCenterY + boxH / 2 + 4}
          stroke="#2563eb"
          strokeWidth="1.5"
          strokeDasharray="4 3"
          strokeOpacity="0.8"
        />

        {/* Box plot whiskers */}
        <line
          x1={mapX(stats.whiskerLow)}
          y1={boxCenterY}
          x2={mapX(stats.q1)}
          y2={boxCenterY}
          stroke="currentColor"
          strokeWidth="1.6"
        />
        <line
          x1={mapX(stats.q3)}
          y1={boxCenterY}
          x2={mapX(stats.whiskerHigh)}
          y2={boxCenterY}
          stroke="currentColor"
          strokeWidth="1.6"
        />
        {/* Whisker end caps */}
        <line
          x1={mapX(stats.whiskerLow)}
          y1={boxCenterY - 7}
          x2={mapX(stats.whiskerLow)}
          y2={boxCenterY + 7}
          stroke="currentColor"
          strokeWidth="1.6"
        />
        <line
          x1={mapX(stats.whiskerHigh)}
          y1={boxCenterY - 7}
          x2={mapX(stats.whiskerHigh)}
          y2={boxCenterY + 7}
          stroke="currentColor"
          strokeWidth="1.6"
        />

        {/* IQR box */}
        <rect
          x={mapX(stats.q1)}
          y={boxCenterY - boxH / 2}
          width={Math.max(2, mapX(stats.q3) - mapX(stats.q1))}
          height={boxH}
          rx="3"
          fill="#0f766e"
          fillOpacity="0.22"
          stroke="#0f766e"
          strokeWidth="1.8"
        />

        {/* Median line inside box */}
        <line
          x1={mapX(stats.median)}
          y1={boxCenterY - boxH / 2}
          x2={mapX(stats.median)}
          y2={boxCenterY + boxH / 2}
          stroke="#0f766e"
          strokeWidth="2.8"
        />

        {/* Tukey outlier markers */}
        {stats.outliers.map((val, idx) => {
          const isExtreme =
            val < stats.extremeLowerFence || val > stats.extremeUpperFence;
          return (
            <circle
              key={`${val}-${idx}`}
              cx={mapX(val)}
              cy={boxCenterY}
              r={isExtreme ? 4.5 : 3.8}
              fill={isExtreme ? '#dc2626' : '#d97706'}
              stroke="#ffffff"
              strokeWidth="1.2"
            />
          );
        })}

        {/* Axis labels below box plot */}
        <text
          x={padL}
          y={height - 12}
          textAnchor="start"
          fontSize="10"
          fill="currentColor"
          fillOpacity="0.78"
        >
          {ui.distAxisMin}: {fmt(lang, stats.min, axisDec)}
        </text>
        <text
          x={mapX(stats.median)}
          y={boxCenterY + boxH / 2 + 16}
          textAnchor="middle"
          fontSize="9.5"
          fontWeight="600"
          fill="#0f766e"
        >
          {ui.distAxisMedian}: {fmt(lang, stats.median, axisDec)}
        </text>
        <text
          x={width - padR}
          y={height - 12}
          textAnchor="end"
          fontSize="10"
          fill="currentColor"
          fillOpacity="0.78"
        >
          {ui.distAxisMax}: {fmt(lang, stats.max, axisDec)}
        </text>
      </svg>

      <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
        <span className="meta row" style={{ gap: '0.35rem' }}>
          <span
            aria-hidden
            style={{
              display: 'inline-block',
              width: '0.75rem',
              height: '0.75rem',
              borderRadius: '2px',
              background: '#0f766e',
            }}
          />
          {ui.distLegendNormal}
        </span>
        <span className="meta row" style={{ gap: '0.35rem' }}>
          <span
            aria-hidden
            style={{
              display: 'inline-block',
              width: '0.75rem',
              height: '0.75rem',
              borderRadius: '50%',
              background: '#d97706',
            }}
          />
          {ui.distLegendOutlier} ({stats.outliers.length})
        </span>
        <span className="meta row" style={{ gap: '0.35rem' }}>
          <span
            aria-hidden
            style={{
              display: 'inline-block',
              width: '0.9rem',
              height: '2px',
              background: '#2563eb',
            }}
          />
          {ui.distLegendMean}: {fmt(lang, stats.mean, axisDec)}
        </span>
      </div>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [rawInput, setRawInput] = useState<string>(DEFAULT_PRESET.raw);
  const [mode, setMode] = useState<StatMode>(DEFAULT_MODE);
  const [decimals, setDecimals] = useState<number>(4);
  const [probeDirection, setProbeDirection] = useState<ProbeDirection>('x-to-z');
  const [probeInput, setProbeInput] = useState<string>(String(DEFAULT_PRESET.defaultProbeX));

  const parsed = useMemo(() => parseDataset(rawInput), [rawInput]);

  const stats = useMemo<StatsSummary | null>(() => {
    if (!parsed.ok) return null;
    return computeStatistics(parsed.values);
  }, [parsed]);

  const activeStdDev = stats
    ? mode === 'sample'
      ? stats.stddevSample
      : stats.stddevPopulation
    : null;
  const activeVariance = stats
    ? mode === 'sample'
      ? stats.varianceSample
      : stats.variancePopulation
    : null;
  const activeSem = stats
    ? mode === 'sample'
      ? stats.semSample
      : stats.semPopulation
    : null;
  const activeCv = stats
    ? mode === 'sample'
      ? stats.cvSample
      : stats.cvPopulation
    : null;
  const activeSkew = stats
    ? mode === 'sample'
      ? stats.skewnessSample
      : stats.skewnessPopulation
    : null;
  const activeKurt = stats
    ? mode === 'sample'
      ? stats.excessKurtosisSample
      : stats.excessKurtosisPopulation
    : null;

  const probeState = useMemo<{
    result: ZScoreProbeResult | null;
    error: string | null;
  }>(() => {
    if (!stats) return { result: null, error: null };
    if (mode === 'sample' && stats.stddevSample === null) {
      return { result: null, error: ui.errNeedTwoPoints };
    }
    if (activeStdDev === null || activeStdDev === 0) {
      return { result: null, error: ui.errZeroStdDev };
    }
    const num = parseSingleNumber(probeInput);
    if (num === null) {
      return { result: null, error: ui.errProbeInvalid };
    }
    const res =
      probeDirection === 'x-to-z'
        ? computeZScoreFromValue(num, stats.mean, activeStdDev)
        : computeValueFromZScore(num, stats.mean, activeStdDev);
    return { result: res, error: res ? null : ui.errProbeInvalid };
  }, [stats, mode, activeStdDev, probeInput, probeDirection, ui]);

  const activePresetId = useMemo<PresetId | undefined>(() => {
    const normalized = rawInput.trim().replace(/\s+/g, ' ');
    return DATASET_PRESETS.find((p) => p.raw === normalized)?.id;
  }, [rawInput]);

  function handlePreset(presetId: PresetId) {
    const preset = DATASET_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setRawInput(preset.raw);
    setProbeDirection('x-to-z');
    setProbeInput(String(preset.defaultProbeX));
  }

  function handleReset() {
    setRawInput(DEFAULT_PRESET.raw);
    setMode(DEFAULT_MODE);
    setDecimals(4);
    setProbeDirection('x-to-z');
    setProbeInput(String(DEFAULT_PRESET.defaultProbeX));
  }

  function handleProbeDirectionChange(next: ProbeDirection) {
    if (next === probeDirection) return;
    if (probeState.result) {
      setProbeInput(
        next === 'z-to-x'
          ? String(Number(probeState.result.z.toFixed(4)))
          : String(Number(probeState.result.x.toFixed(4))),
      );
    }
    setProbeDirection(next);
  }

  const csvContent = useMemo(
    () => (stats ? buildDeviationsCsv(stats, mode) : ''),
    [stats, mode],
  );

  const summaryText = useMemo(() => {
    if (!stats) return '';
    const lines = [
      `${ui.statCount}: ${stats.count}`,
      `${ui.statSum}: ${fmt(lang, stats.sum, decimals)}`,
      `${ui.statMean}: ${fmt(lang, stats.mean, decimals)}`,
      `${ui.statMedian}: ${fmt(lang, stats.median, decimals)}`,
      `${ui.statStdDevSample}: ${stats.stddevSample === null ? ui.statUndefined : fmt(lang, stats.stddevSample, decimals)}`,
      `${ui.statVarianceSample}: ${stats.varianceSample === null ? ui.statUndefined : fmt(lang, stats.varianceSample, decimals)}`,
      `${ui.statStdDevPopulation}: ${fmt(lang, stats.stddevPopulation, decimals)}`,
      `${ui.statVariancePopulation}: ${fmt(lang, stats.variancePopulation, decimals)}`,
      `${ui.statQ1}: ${fmt(lang, stats.q1, decimals)} | ${ui.statQ3}: ${fmt(lang, stats.q3, decimals)} | ${ui.statIqr}: ${fmt(lang, stats.iqr, decimals)}`,
    ];
    if (stats.outliers.length > 0) {
      lines.push(
        `${ui.outliersFound}: ${stats.outliers.map((v) => fmt(lang, v, decimals)).join(', ')}`,
      );
    }
    if (probeState.result) {
      lines.push(
        `${ui.probeResultZ}: x=${fmt(lang, probeState.result.x, decimals)}, z=${fmtSigned(lang, probeState.result.z, decimals)}, P(Z≤z)=${fmtPct(lang, probeState.result.cdfLower)}`,
      );
    }
    return lines.join('\n');
  }, [stats, lang, decimals, ui, probeState.result]);

  const previewRows = stats ? stats.rows.slice(0, MAX_TABLE_ROWS_DISPLAY) : [];
  const isTruncated = stats ? stats.rows.length > MAX_TABLE_ROWS_DISPLAY : false;

  return (
    <div className="stack" style={{ gap: '1.25rem' }}>
      {/* Input & Controls Panel */}
      <div className="panel stack">
        <div
          className="row"
          style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}
        >
          <span className="meta row" style={{ gap: '0.35rem' }}>
            <IconCalculator size={16} aria-hidden />
            {ui.modeLabel}
          </span>
          <div className="actions" role="group" aria-label={ui.modeLabel}>
            <button
              type="button"
              className={mode === 'sample' ? 'btn primary' : 'btn'}
              aria-pressed={mode === 'sample'}
              onClick={() => setMode('sample')}
            >
              {ui.modeSample}
            </button>
            <button
              type="button"
              className={mode === 'population' ? 'btn primary' : 'btn'}
              aria-pressed={mode === 'population'}
              onClick={() => setMode('population')}
            >
              {ui.modePopulation}
            </button>
          </div>
        </div>

        <label>
          {ui.dataInputLabel}
          <textarea
            dir="ltr"
            rows={4}
            value={rawInput}
            placeholder={ui.dataInputPlaceholder}
            onChange={(e) => setRawInput(e.target.value)}
            style={{ width: '100%', fontFamily: 'monospace' }}
          />
          <span className="meta">{ui.dataInputHint}</span>
        </label>

        {!parsed.ok && (
          <p role="alert" className="row" style={{ gap: '0.4rem', margin: 0 }}>
            <IconAlertTriangle size={18} aria-hidden />
            <span>{getParseErrorText(ui, parsed)}</span>
          </p>
        )}

        <div className="stack" style={{ gap: '0.5rem' }}>
          <span className="meta">{ui.presetsHeading}</span>
          <div className="actions" style={{ flexWrap: 'wrap' }}>
            {DATASET_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={activePresetId === preset.id ? 'btn primary' : 'btn'}
                onClick={() => handlePreset(preset.id)}
              >
                {ui[preset.labelKey]}
              </button>
            ))}
          </div>
        </div>

        <div
          className="row"
          style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}
        >
          <div className="actions" style={{ flexWrap: 'wrap' }}>
            {stats && (
              <>
                <Copy common={common} text={summaryText}>
                  {ui.copySummary}
                </Copy>
                <Download
                  common={common}
                  text={csvContent}
                  name={`statistics-${mode}.csv`}
                  type="text/csv"
                />
              </>
            )}
            <button
              type="button"
              className="btn"
              onClick={() => setRawInput('')}
              disabled={!rawInput}
            >
              <IconTrash size={17} aria-hidden />
              {ui.clearData}
            </button>
            <button type="button" className="btn" onClick={handleReset}>
              <IconRefresh size={17} aria-hidden />
              {common.reset}
            </button>
          </div>

          <label className="row" style={{ gap: '0.45rem', flexDirection: 'row', alignItems: 'center' }}>
            <span className="meta row" style={{ gap: '0.25rem' }}>
              <IconAdjustments size={15} aria-hidden />
              {ui.decimalsLabel}
            </span>
            <select
              aria-label={ui.decimalsLabel}
              value={decimals}
              onChange={(e) => setDecimals(Number(e.target.value))}
              style={{ width: 'auto' }}
            >
              <option value={2}>2</option>
              <option value={3}>3</option>
              <option value={4}>4</option>
              <option value={6}>6</option>
            </select>
          </label>
        </div>
      </div>

      {stats && (
        <>
          {mode === 'sample' && stats.count < 2 && (
            <div className="panel" role="alert">
              <p className="row" style={{ gap: '0.4rem', margin: 0 }}>
                <IconInfoCircle size={18} aria-hidden />
                <span>{ui.errNeedTwoPoints}</span>
              </p>
            </div>
          )}

          {/* Side-by-side Sample vs Population Highlight + Comparison Table */}
          <div className="split">
            <div className="panel stack" style={{ gap: '0.75rem' }}>
              <div className="pair">
                <div className="stat">
                  <span className="meta">
                    {mode === 'sample' ? ui.statStdDevSample : ui.statStdDevPopulation}
                  </span>
                  <strong dir="ltr" style={{ fontSize: '1.75rem' }}>
                    {activeStdDev === null
                      ? ui.statUndefined
                      : fmt(lang, activeStdDev, decimals)}
                  </strong>
                  <span className="meta" dir="ltr">
                    {mode === 'sample' ? 's = √[SS / (n − 1)]' : 'σ = √(SS / N)'}
                  </span>
                </div>
                <div className="stat">
                  <span className="meta">
                    {mode === 'sample' ? ui.statVarianceSample : ui.statVariancePopulation}
                  </span>
                  <strong dir="ltr" style={{ fontSize: '1.75rem' }}>
                    {activeVariance === null
                      ? ui.statUndefined
                      : fmt(lang, activeVariance, decimals)}
                  </strong>
                  <span className="meta" dir="ltr">
                    {mode === 'sample' ? 's² = SS / (n − 1)' : 'σ² = SS / N'}
                  </span>
                </div>
              </div>

              <div className="pair">
                <div className="stat">
                  <span className="meta">{ui.statMean}</span>
                  <strong dir="ltr">{fmt(lang, stats.mean, decimals)}</strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.statMedian}</span>
                  <strong dir="ltr">{fmt(lang, stats.median, decimals)}</strong>
                </div>
              </div>

              <div className="pair">
                <div className="stat">
                  <span className="meta">{ui.statCount}</span>
                  <strong dir="ltr">{formatNumber(lang, stats.count)}</strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.statSem}</span>
                  <strong dir="ltr">
                    {activeSem === null ? ui.statUndefined : fmt(lang, activeSem, decimals)}
                  </strong>
                </div>
              </div>
            </div>

            <div className="panel stack" style={{ gap: '0.6rem' }}>
              <strong>{ui.modeCompareHeading}</strong>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.statCompareColMetric}</th>
                      <th>
                        {ui.statCompareColSample}
                        {mode === 'sample' && (
                          <span className="meta"> ({ui.statActiveBadge})</span>
                        )}
                      </th>
                      <th>
                        {ui.statCompareColPopulation}
                        {mode === 'population' && (
                          <span className="meta"> ({ui.statActiveBadge})</span>
                        )}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <th>{ui.statCompareStdDev}</th>
                      <td dir="ltr">
                        <strong>
                          {stats.stddevSample === null
                            ? ui.statUndefined
                            : fmt(lang, stats.stddevSample, decimals)}
                        </strong>
                      </td>
                      <td dir="ltr">
                        <strong>{fmt(lang, stats.stddevPopulation, decimals)}</strong>
                      </td>
                    </tr>
                    <tr>
                      <th>{ui.statCompareVariance}</th>
                      <td dir="ltr">
                        {stats.varianceSample === null
                          ? ui.statUndefined
                          : fmt(lang, stats.varianceSample, decimals)}
                      </td>
                      <td dir="ltr">{fmt(lang, stats.variancePopulation, decimals)}</td>
                    </tr>
                    <tr>
                      <th>{ui.statSem}</th>
                      <td dir="ltr">
                        {stats.semSample === null
                          ? ui.statUndefined
                          : fmt(lang, stats.semSample, decimals)}
                      </td>
                      <td dir="ltr">{fmt(lang, stats.semPopulation, decimals)}</td>
                    </tr>
                    <tr>
                      <th>{ui.statCv}</th>
                      <td dir="ltr">
                        {stats.cvSample === null
                          ? ui.statUndefined
                          : fmtPct(lang, stats.cvSample, 2)}
                      </td>
                      <td dir="ltr">
                        {stats.cvPopulation === null
                          ? ui.statUndefined
                          : fmtPct(lang, stats.cvPopulation, 2)}
                      </td>
                    </tr>
                    <tr>
                      <th>{ui.statSkewness}</th>
                      <td dir="ltr">
                        {stats.skewnessSample === null
                          ? ui.statUndefined
                          : fmt(lang, stats.skewnessSample, decimals)}
                      </td>
                      <td dir="ltr">
                        {stats.skewnessPopulation === null
                          ? ui.statUndefined
                          : fmt(lang, stats.skewnessPopulation, decimals)}
                      </td>
                    </tr>
                    <tr>
                      <th>{ui.statKurtosis}</th>
                      <td dir="ltr">
                        {stats.excessKurtosisSample === null
                          ? ui.statUndefined
                          : fmt(lang, stats.excessKurtosisSample, decimals)}
                      </td>
                      <td dir="ltr">
                        {stats.excessKurtosisPopulation === null
                          ? ui.statUndefined
                          : fmt(lang, stats.excessKurtosisPopulation, decimals)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Interactive Z-Score & Normal Percentile Probe */}
          <div className="panel stack" style={{ gap: '0.85rem' }}>
            <div
              className="row"
              style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.6rem' }}
            >
              <div className="stack" style={{ gap: '0.15rem' }}>
                <strong>{ui.probeHeading}</strong>
                <span className="meta">
                  {mode === 'sample' ? ui.probeUsingSample : ui.probeUsingPopulation}
                </span>
              </div>
              <div className="actions" role="group" aria-label={ui.probeHeading}>
                <button
                  type="button"
                  className={probeDirection === 'x-to-z' ? 'btn primary' : 'btn'}
                  aria-pressed={probeDirection === 'x-to-z'}
                  onClick={() => handleProbeDirectionChange('x-to-z')}
                >
                  {ui.probeDirValueToZ}
                </button>
                <button
                  type="button"
                  className={probeDirection === 'z-to-x' ? 'btn primary' : 'btn'}
                  aria-pressed={probeDirection === 'z-to-x'}
                  onClick={() => handleProbeDirectionChange('z-to-x')}
                >
                  {ui.probeDirZToValue}
                </button>
              </div>
            </div>

            <div className="split">
              <div className="stack" style={{ gap: '0.65rem' }}>
                <label>
                  {probeDirection === 'x-to-z' ? ui.probeInputXLabel : ui.probeInputZLabel}
                  <input
                    type="text"
                    inputMode="decimal"
                    dir="ltr"
                    value={probeInput}
                    onChange={(e) => setProbeInput(e.target.value)}
                  />
                </label>

                {probeState.error && (
                  <p role="alert" style={{ margin: 0 }}>
                    {probeState.error}
                  </p>
                )}

                {probeState.result && (
                  <div className="stack" style={{ gap: '0.55rem' }}>
                    <div className="pair">
                      <div className="stat">
                        <span className="meta">
                          {probeDirection === 'x-to-z' ? ui.probeResultZ : ui.probeResultX}
                        </span>
                        <strong dir="ltr" style={{ fontSize: '1.45rem' }}>
                          {probeDirection === 'x-to-z'
                            ? fmtSigned(lang, probeState.result.z, decimals)
                            : fmt(lang, probeState.result.x, decimals)}
                        </strong>
                      </div>
                      <div className="stat">
                        <span className="meta">{ui.probePercentile}</span>
                        <strong dir="ltr" style={{ fontSize: '1.45rem' }}>
                          {fmtPct(lang, probeState.result.cdfLower, 2)}
                        </strong>
                      </div>
                    </div>

                    <div className="pair">
                      <div className="stat">
                        <span className="meta">{ui.probeCdfLower}</span>
                        <strong dir="ltr">{fmtPct(lang, probeState.result.cdfLower, 3)}</strong>
                      </div>
                      <div className="stat">
                        <span className="meta">{ui.probeCdfUpper}</span>
                        <strong dir="ltr">{fmtPct(lang, probeState.result.cdfUpper, 3)}</strong>
                      </div>
                    </div>

                    <div className="pair">
                      <div className="stat">
                        <span className="meta">{ui.probeBetween}</span>
                        <strong dir="ltr">
                          {fmtPct(lang, probeState.result.betweenCenter, 3)}
                        </strong>
                      </div>
                      <div className="stat">
                        <span className="meta">{ui.probeTwoTail}</span>
                        <strong dir="ltr">{fmtPct(lang, probeState.result.twoTail, 3)}</strong>
                      </div>
                    </div>

                    <p className="meta" style={{ margin: 0 }}>
                      {ui.probeBandLabel}:{' '}
                      <strong>{getBandLabel(ui, probeState.result.band)}</strong>
                    </p>
                  </div>
                )}
              </div>

              <div className="stack" style={{ gap: '0.5rem' }}>
                <strong>{ui.bellChartHeading}</strong>
                {activeStdDev !== null && activeStdDev > 0 ? (
                  <NormalBellCurveSvg
                    lang={lang}
                    ui={ui}
                    mean={stats.mean}
                    stddev={activeStdDev}
                    probe={probeState.result}
                    decimals={decimals}
                  />
                ) : (
                  <p className="meta" style={{ margin: 0 }}>
                    {mode === 'sample' && stats.count < 2
                      ? ui.errNeedTwoPoints
                      : ui.errZeroStdDev}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Distribution Histogram + Box Plot & Descriptive Details */}
          <div className="split">
            <div className="panel stack" style={{ gap: '0.6rem' }}>
              <strong>{ui.distChartHeading}</strong>
              <HistogramBoxPlotSvg lang={lang} ui={ui} stats={stats} decimals={decimals} />
            </div>

            <div className="panel stack" style={{ gap: '0.75rem' }}>
              <strong>{ui.descriptiveHeading}</strong>
              <div className="table-scroll">
                <table>
                  <tbody>
                    <tr>
                      <th>{ui.statSum}</th>
                      <td dir="ltr">{fmt(lang, stats.sum, decimals)}</td>
                      <th>{ui.statSumSq}</th>
                      <td dir="ltr">{fmt(lang, stats.sumSquaredDeviations, decimals)}</td>
                    </tr>
                    <tr>
                      <th>{ui.statMin}</th>
                      <td dir="ltr">{fmt(lang, stats.min, decimals)}</td>
                      <th>{ui.statMax}</th>
                      <td dir="ltr">{fmt(lang, stats.max, decimals)}</td>
                    </tr>
                    <tr>
                      <th>{ui.statRange}</th>
                      <td dir="ltr">{fmt(lang, stats.range, decimals)}</td>
                      <th>{ui.statMode}</th>
                      <td dir="ltr">
                        {stats.modes.length === 0
                          ? ui.statNoMode
                          : `${stats.modes.map((m) => fmt(lang, m, decimals)).join(', ')} (${stats.modeFrequency}${ui.statModeTimes})`}
                      </td>
                    </tr>
                    <tr>
                      <th>{ui.statQ1}</th>
                      <td dir="ltr">{fmt(lang, stats.q1, decimals)}</td>
                      <th>{ui.statQ3}</th>
                      <td dir="ltr">{fmt(lang, stats.q3, decimals)}</td>
                    </tr>
                    <tr>
                      <th>{ui.statIqr}</th>
                      <td dir="ltr">{fmt(lang, stats.iqr, decimals)}</td>
                      <th>{ui.statCv}</th>
                      <td dir="ltr">
                        {activeCv === null ? ui.statUndefined : fmtPct(lang, activeCv, 2)}
                      </td>
                    </tr>
                    <tr>
                      <th>{ui.statSkewness}</th>
                      <td dir="ltr">
                        {activeSkew === null
                          ? ui.statUndefined
                          : fmt(lang, activeSkew, decimals)}
                      </td>
                      <th>{ui.statKurtosis}</th>
                      <td dir="ltr">
                        {activeKurt === null
                          ? ui.statUndefined
                          : fmt(lang, activeKurt, decimals)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="stack" style={{ gap: '0.3rem' }}>
                <strong>{ui.outliersHeading}</strong>
                <span className="meta" dir="ltr">
                  {ui.fencesLabel}: [{fmt(lang, stats.lowerFence, decimals)},{' '}
                  {fmt(lang, stats.upperFence, decimals)}]
                </span>
                {stats.outliers.length === 0 ? (
                  <p className="meta" style={{ margin: 0 }}>
                    {ui.outliersNone}
                  </p>
                ) : (
                  <p className="meta" style={{ margin: 0 }}>
                    <strong>{ui.outliersFound}:</strong>{' '}
                    <span dir="ltr">
                      {stats.outliers
                        .map((v) => {
                          const isExt =
                            v < stats.extremeLowerFence || v > stats.extremeUpperFence;
                          return `${fmt(lang, v, decimals)} (${isExt ? ui.outliersExtremeBadge : ui.outliersBadge})`;
                        })
                        .join(', ')}
                    </span>
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Step-by-Step Mathematical Derivation */}
          <div className="panel stack" style={{ gap: '0.6rem' }}>
            <strong>{ui.formulaHeading}</strong>
            <div className="stack" style={{ gap: '0.25rem' }}>
              <span className="meta">{ui.formulaStepMean}</span>
              <code
                className="output"
                dir="ltr"
                style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}
              >
                {`${mode === 'sample' ? 'x̄' : 'μ'} = Σxᵢ / ${mode === 'sample' ? 'n' : 'N'} = ${fmt(lang, stats.sum, decimals)} / ${stats.count} = ${fmt(lang, stats.mean, decimals)}`}
              </code>
            </div>

            <div className="stack" style={{ gap: '0.25rem' }}>
              <span className="meta">{ui.formulaStepVariance}</span>
              <code
                className="output"
                dir="ltr"
                style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}
              >
                {mode === 'sample'
                  ? stats.varianceSample === null
                    ? `s² = Σ(xᵢ − x̄)² / (n − 1) = ${fmt(lang, stats.sumSquaredDeviations, decimals)} / (${stats.count} − 1) = ${ui.statUndefined}`
                    : `s² = Σ(xᵢ − x̄)² / (n − 1) = ${fmt(lang, stats.sumSquaredDeviations, decimals)} / ${stats.count - 1} = ${fmt(lang, stats.varianceSample, decimals)}`
                  : `σ² = Σ(xᵢ − μ)² / N = ${fmt(lang, stats.sumSquaredDeviations, decimals)} / ${stats.count} = ${fmt(lang, stats.variancePopulation, decimals)}`}
              </code>
            </div>

            <div className="stack" style={{ gap: '0.25rem' }}>
              <span className="meta">{ui.formulaStepStdDev}</span>
              <code
                className="output"
                dir="ltr"
                style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}
              >
                {mode === 'sample'
                  ? stats.stddevSample === null
                    ? `s = √s² = ${ui.statUndefined}`
                    : `s = √s² = √(${fmt(lang, stats.varianceSample, decimals)}) = ${fmt(lang, stats.stddevSample, decimals)}`
                  : `σ = √σ² = √(${fmt(lang, stats.variancePopulation, decimals)}) = ${fmt(lang, stats.stddevPopulation, decimals)}`}
              </code>
            </div>

            {probeState.result && activeStdDev !== null && activeStdDev > 0 && (
              <div className="stack" style={{ gap: '0.25rem' }}>
                <span className="meta">{ui.formulaStepZ}</span>
                <code
                  className="output"
                  dir="ltr"
                  style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}
                >
                  {probeDirection === 'x-to-z'
                    ? `z = (x − ${mode === 'sample' ? 'x̄' : 'μ'}) / ${mode === 'sample' ? 's' : 'σ'} = (${fmt(lang, probeState.result.x, decimals)} − ${fmt(lang, stats.mean, decimals)}) / ${fmt(lang, activeStdDev, decimals)} = ${fmtSigned(lang, probeState.result.z, decimals)}`
                    : `x = ${mode === 'sample' ? 'x̄' : 'μ'} + z·${mode === 'sample' ? 's' : 'σ'} = ${fmt(lang, stats.mean, decimals)} + (${fmtSigned(lang, probeState.result.z, decimals)}) × ${fmt(lang, activeStdDev, decimals)} = ${fmt(lang, probeState.result.x, decimals)}`}
                </code>
              </div>
            )}
          </div>

          {/* Step-by-Step Deviations Table */}
          <div className="panel stack" style={{ gap: '0.6rem' }}>
            <div
              className="row"
              style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}
            >
              <strong className="row" style={{ gap: '0.35rem' }}>
                <IconTable size={17} aria-hidden />
                {ui.tableHeading}
              </strong>
              <span className="meta" dir="ltr">
                n = {formatNumber(lang, stats.count)}
              </span>
            </div>

            {isTruncated && (
              <p className="meta" style={{ margin: 0 }}>
                {ui.tableShowingSubset}
              </p>
            )}

            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colIndex}</th>
                    <th>{ui.colValue}</th>
                    <th>{ui.colDeviation}</th>
                    <th>{ui.colSquaredDev}</th>
                    <th>{ui.colZScore}</th>
                    <th>{ui.colStatus}</th>
                  </tr>
                </thead>
                <tbody>
                  {previewRows.map((row) => {
                    const activeZ = mode === 'sample' ? row.zSample : row.zPopulation;
                    return (
                      <tr key={row.index}>
                        <td dir="ltr">{row.index}</td>
                        <td dir="ltr">
                          <strong>{fmt(lang, row.value, decimals)}</strong>
                        </td>
                        <td dir="ltr">{fmtSigned(lang, row.deviation, decimals)}</td>
                        <td dir="ltr">{fmt(lang, row.squaredDeviation, decimals)}</td>
                        <td dir="ltr">
                          {activeZ === null
                            ? ui.statUndefined
                            : fmtSigned(lang, activeZ, decimals)}
                        </td>
                        <td>
                          {row.isExtremeOutlier ? (
                            <span style={{ color: '#dc2626', fontWeight: 600 }}>
                              {ui.statusExtreme}
                            </span>
                          ) : row.isOutlier ? (
                            <span style={{ color: '#d97706', fontWeight: 600 }}>
                              {ui.statusOutlier}
                            </span>
                          ) : (
                            <span className="meta">{ui.statusNormal}</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr>
                    <th>{ui.tableFooterTotals}</th>
                    <td dir="ltr">
                      <strong>{fmt(lang, stats.sum, decimals)}</strong>
                    </td>
                    <td dir="ltr">0</td>
                    <td dir="ltr">
                      <strong>{fmt(lang, stats.sumSquaredDeviations, decimals)}</strong>
                    </td>
                    <td dir="ltr">0</td>
                    <td dir="ltr">{stats.outliers.length}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          <p className="meta" style={{ margin: 0 }}>
            {ui.disclaimerNote}
          </p>
        </>
      )}
    </div>
  );
}
