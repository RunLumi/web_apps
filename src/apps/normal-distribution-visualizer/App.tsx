import { useMemo, useState } from 'react';
import { IconRestore } from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps, LocaleId } from '../../lib/model';
import {
  DEFAULT_A,
  DEFAULT_B,
  DEFAULT_INV_REGION,
  DEFAULT_MEAN,
  DEFAULT_MODE,
  DEFAULT_PROBABILITY,
  DEFAULT_PROB_REGION,
  DEFAULT_SD,
  DEFAULT_X,
  NORMAL_PRESETS,
  buildCurveCsv,
  buildCurveGeometry,
  buildEmpiricalRuleRows,
  calculateNormal,
  formatPlainNumber,
  type CalcMode,
  type InvRegion,
  type NormalPreset,
  type NormalResult,
  type ProbRegion,
  type ValidationErrorCode,
  type ValidationField,
} from './normal';

function fmtPct(lang: LocaleId, ratio: number): string {
  return formatNumber(lang, ratio, {
    style: 'percent',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function fmtVal(lang: LocaleId, value: number, maxDecimals = 2): string {
  return formatNumber(lang, value, {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  });
}

function fmtZ(lang: LocaleId, value: number): string {
  const rounded = Object.is(Number(value.toFixed(4)), -0) ? 0 : value;
  return formatNumber(lang, rounded, {
    minimumFractionDigits: 4,
    maximumFractionDigits: 4,
    signDisplay: 'exceptZero',
  });
}

function fmtDensity(lang: LocaleId, value: number): string {
  if (value === 0) return formatNumber(lang, 0);
  if (Math.abs(value) < 0.0001) {
    return value.toExponential(4);
  }
  return formatNumber(lang, value, {
    minimumFractionDigits: 4,
    maximumFractionDigits: 6,
  });
}

function getRegionName(
  ui: Record<string, string>,
  region: ProbRegion | InvRegion,
): string {
  switch (region) {
    case 'left':
      return ui.regionNameLeft;
    case 'right':
      return ui.regionNameRight;
    case 'between':
      return ui.regionNameBetween;
    case 'outside':
      return ui.regionNameOutside;
    case 'center':
      return ui.regionNameCenter;
    case 'twoTailed':
      return ui.regionNameTwoTailed;
    default:
      return ui.regionNameBetween;
  }
}

function getErrorMessage(
  ui: Record<string, string>,
  field: ValidationField,
  code: ValidationErrorCode,
): string {
  let fieldLabel: string;
  switch (field) {
    case 'mean':
      fieldLabel = ui.errFieldMean;
      break;
    case 'sd':
      fieldLabel = ui.errFieldSd;
      break;
    case 'x':
      fieldLabel = ui.errFieldX;
      break;
    case 'a':
      fieldLabel = ui.errFieldA;
      break;
    case 'b':
      fieldLabel = ui.errFieldB;
      break;
    case 'probability':
      fieldLabel = ui.errFieldProbability;
      break;
    default:
      fieldLabel = ui.errFieldMean;
  }

  let detail: string;
  switch (code) {
    case 'empty':
      detail = ui.errEmpty;
      break;
    case 'invalid_number':
      detail = ui.errInvalidNumber;
      break;
    case 'mean_out_of_range':
      detail = ui.errMeanRange;
      break;
    case 'sd_out_of_range':
      detail = ui.errSdRange;
      break;
    case 'x_out_of_range':
      detail = ui.errXRange;
      break;
    case 'bounds_order':
      detail = ui.errBoundsOrder;
      break;
    case 'prob_out_of_range':
      detail = ui.errProbRange;
      break;
    default:
      detail = ui.errInvalidNumber;
  }

  return `${fieldLabel} ${detail}`;
}

function BellCurveSvg({
  result,
  lang,
  ui,
}: {
  result: NormalResult;
  lang: LocaleId;
  ui: Record<string, string>;
}) {
  const geo = useMemo(() => buildCurveGeometry(result), [result]);

  return (
    <div className="stack" style={{ gap: '0.5rem' }}>
      <svg
        role="img"
        aria-label={ui.diagramAriaLabel}
        viewBox={`0 0 ${geo.width} ${geo.height}`}
        style={{
          display: 'block',
          width: '100%',
          maxWidth: '100%',
          height: 'auto',
          direction: 'ltr',
        }}
      >
        <defs>
          <linearGradient id="ndv-area-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0f766e" stopOpacity="0.48" />
            <stop offset="100%" stopColor="#0f766e" stopOpacity="0.16" />
          </linearGradient>
        </defs>

        {/* Subtle vertical sigma gridlines */}
        {geo.ticks.map((tick) => (
          <line
            key={`grid-${tick.z}`}
            x1={tick.svgX}
            y1={geo.padTop}
            x2={tick.svgX}
            y2={geo.baselineY}
            stroke="currentColor"
            strokeOpacity={tick.isMean ? 0.28 : 0.1}
            strokeDasharray={tick.isMean ? '4 3' : '2 4'}
            strokeWidth={tick.isMean ? 1.25 : 1}
          />
        ))}

        {/* Shaded probability areas */}
        {geo.shadedPaths.map((d, idx) => (
          <path
            key={`shade-${idx}`}
            d={d}
            fill="url(#ndv-area-grad)"
          />
        ))}

        {/* Baseline X axis */}
        <line
          x1={geo.padLeft}
          y1={geo.baselineY}
          x2={geo.width - geo.padRight}
          y2={geo.baselineY}
          stroke="currentColor"
          strokeOpacity="0.45"
          strokeWidth="1.25"
        />

        {/* Bell curve outline */}
        <path
          d={geo.curvePath}
          fill="none"
          stroke="#0f766e"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Boundary vertical lines and value labels */}
        {geo.markers.map((m, idx) => (
          <g key={`marker-${idx}`}>
            <line
              x1={m.svgX}
              y1={m.topSvgY}
              x2={m.svgX}
              y2={geo.baselineY}
              stroke="#0f766e"
              strokeWidth="2"
              strokeDasharray="4 2"
            />
            <circle
              cx={m.svgX}
              cy={m.topSvgY}
              r="3.5"
              fill="#0f766e"
            />
            <text
              x={m.labelSvgX}
              y={m.labelSvgY}
              textAnchor="middle"
              fontSize="11"
              fontWeight="700"
              fill="currentColor"
            >
              {fmtVal(lang, m.xValue, 2)}
            </text>
          </g>
        ))}

        {/* Sigma ticks and labels */}
        {geo.ticks.map((tick) => {
          const sigmaText = tick.z === 0 ? 'μ' : `${tick.z > 0 ? '+' : '−'}${Math.abs(tick.z)}σ`;
          return (
            <g key={`tick-${tick.z}`}>
              <line
                x1={tick.svgX}
                y1={geo.baselineY}
                x2={tick.svgX}
                y2={geo.baselineY + 5}
                stroke="currentColor"
                strokeOpacity="0.55"
                strokeWidth="1.25"
              />
              <text
                x={tick.svgX}
                y={geo.baselineY + 20}
                textAnchor="middle"
                fontSize="11"
                fontWeight={tick.isMean ? '700' : '500'}
                fill="currentColor"
              >
                {fmtVal(lang, tick.xValue, 2)}
              </text>
              <text
                x={tick.svgX}
                y={geo.baselineY + 35}
                textAnchor="middle"
                fontSize="10"
                fill="currentColor"
                fillOpacity="0.68"
              >
                {sigmaText}
              </text>
            </g>
          );
        })}

        {/* Centered probability badge near peak */}
        <text
          x={geo.width / 2}
          y={20}
          textAnchor="middle"
          fontSize="13"
          fontWeight="700"
          fill="#0f766e"
        >
          {fmtPct(lang, result.probability)}
        </text>
      </svg>

      <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
        <span className="meta">{ui.diagramXAxisLabel}</span>
        <div className="row" style={{ gap: '0.9rem', flexWrap: 'wrap' }}>
          <span className="meta row" style={{ gap: '0.35rem' }}>
            <span
              aria-hidden
              style={{
                display: 'inline-block',
                width: '0.8rem',
                height: '0.8rem',
                borderRadius: '2px',
                background: 'rgba(15, 118, 110, 0.35)',
                border: '1px solid rgba(15, 118, 110, 0.6)',
              }}
            />
            {ui.diagramShadedLegend}
          </span>
          <span className="meta row" style={{ gap: '0.35rem' }}>
            <span
              aria-hidden
              style={{
                display: 'inline-block',
                width: '0.95rem',
                height: '2.5px',
                borderRadius: '2px',
                background: '#0f766e',
              }}
            />
            {ui.diagramPdfLegend}
          </span>
        </div>
      </div>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [mode, setMode] = useState<CalcMode>(DEFAULT_MODE);
  const [probRegion, setProbRegion] = useState<ProbRegion>(DEFAULT_PROB_REGION);
  const [invRegion, setInvRegion] = useState<InvRegion>(DEFAULT_INV_REGION);
  const [meanInput, setMeanInput] = useState(String(DEFAULT_MEAN));
  const [sdInput, setSdInput] = useState(String(DEFAULT_SD));
  const [xInput, setXInput] = useState(String(DEFAULT_X));
  const [aInput, setAInput] = useState(String(DEFAULT_A));
  const [bInput, setBInput] = useState(String(DEFAULT_B));
  const [probInput, setProbInput] = useState(String(DEFAULT_PROBABILITY));

  const calculation = useMemo(
    () =>
      calculateNormal({
        mode,
        probRegion,
        invRegion,
        meanRaw: meanInput,
        sdRaw: sdInput,
        xRaw: xInput,
        aRaw: aInput,
        bRaw: bInput,
        probRaw: probInput,
      }),
    [mode, probRegion, invRegion, meanInput, sdInput, xInput, aInput, bInput, probInput],
  );

  const result = calculation.ok ? calculation.value : null;

  const empiricalRows = useMemo(
    () => (result ? buildEmpiricalRuleRows(result.mean, result.sd) : []),
    [result],
  );

  const csvData = useMemo(
    () => (result ? buildCurveCsv(result.mean, result.sd, 160) : ''),
    [result],
  );

  const activePresetId = useMemo(() => {
    if (!result) return undefined;
    return NORMAL_PRESETS.find((preset) => {
      if (preset.mode !== result.mode || preset.region !== result.region) return false;
      if (preset.mean !== undefined && Math.abs(result.mean - preset.mean) > 1e-9) return false;
      if (preset.sd !== undefined && Math.abs(result.sd - preset.sd) > 1e-9) return false;
      if (preset.sigmaSpan !== undefined) {
        const expectedA = result.mean - preset.sigmaSpan * result.sd;
        const expectedB = result.mean + preset.sigmaSpan * result.sd;
        return (
          result.x2 !== null &&
          Math.abs(result.x1 - expectedA) < 1e-6 &&
          Math.abs(result.x2 - expectedB) < 1e-6
        );
      }
      if (preset.mode === 'probability') {
        if (preset.region === 'left' || preset.region === 'right') {
          return preset.x !== undefined && Math.abs(result.x1 - preset.x) < 1e-6;
        }
        return (
          preset.a !== undefined &&
          preset.b !== undefined &&
          result.x2 !== null &&
          Math.abs(result.x1 - preset.a) < 1e-6 &&
          Math.abs(result.x2 - preset.b) < 1e-6
        );
      }
      return (
        preset.probability !== undefined &&
        Math.abs(result.probability - preset.probability) < 1e-6
      );
    })?.id;
  }, [result]);

  function applyPreset(preset: NormalPreset) {
    const nextMean = preset.mean ?? (result ? result.mean : DEFAULT_MEAN);
    const nextSd = preset.sd ?? (result ? result.sd : DEFAULT_SD);
    setMode(preset.mode);
    setMeanInput(formatPlainNumber(nextMean, 6));
    setSdInput(formatPlainNumber(nextSd, 6));

    if (preset.mode === 'probability') {
      const region = preset.region as ProbRegion;
      setProbRegion(region);
      if (preset.sigmaSpan !== undefined) {
        setAInput(formatPlainNumber(nextMean - preset.sigmaSpan * nextSd, 6));
        setBInput(formatPlainNumber(nextMean + preset.sigmaSpan * nextSd, 6));
      } else if (region === 'left' || region === 'right') {
        if (preset.x !== undefined) setXInput(formatPlainNumber(preset.x, 6));
      } else {
        if (preset.a !== undefined) setAInput(formatPlainNumber(preset.a, 6));
        if (preset.b !== undefined) setBInput(formatPlainNumber(preset.b, 6));
      }
    } else {
      setInvRegion(preset.region as InvRegion);
      if (preset.probability !== undefined) {
        setProbInput(formatPlainNumber(preset.probability, 6));
      }
    }
  }

  function handleReset() {
    setMode(DEFAULT_MODE);
    setProbRegion(DEFAULT_PROB_REGION);
    setInvRegion(DEFAULT_INV_REGION);
    setMeanInput(String(DEFAULT_MEAN));
    setSdInput(String(DEFAULT_SD));
    setXInput(String(DEFAULT_X));
    setAInput(String(DEFAULT_A));
    setBInput(String(DEFAULT_B));
    setProbInput(String(DEFAULT_PROBABILITY));
  }

  const summaryText = useMemo(() => {
    if (!result) return '';
    const regionLabel = getRegionName(ui, result.region);
    const zDisplay =
      result.z2 === null
        ? fmtZ(lang, result.z1)
        : result.isSymmetric
          ? `±${formatNumber(lang, Math.abs(result.z2), { minimumFractionDigits: 4, maximumFractionDigits: 4 })}`
          : `${fmtZ(lang, result.z1)}, ${fmtZ(lang, result.z2)}`;
    const xDisplay =
      result.x2 === null
        ? fmtVal(lang, result.x1, 4)
        : `${fmtVal(lang, result.x1, 4)}, ${fmtVal(lang, result.x2, 4)}`;
    return [
      `${ui.statMeanSdLabel}: μ = ${fmtVal(lang, result.mean, 4)}, σ = ${fmtVal(lang, result.sd, 4)}`,
      `${ui.statRegionLabel}: ${regionLabel}`,
      `${ui.statProbabilityLabel}: ${fmtPct(lang, result.probability)} (${formatNumber(lang, result.probability, { minimumFractionDigits: 6, maximumFractionDigits: 6 })})`,
      `${ui.statComplementLabel}: ${fmtPct(lang, result.complementProbability)}`,
      `${result.z2 === null ? ui.statZScoreLabel : ui.statZScoresLabel}: ${zDisplay}`,
      `${result.x2 === null ? ui.statCutoffXLabel : ui.statBoundsXLabel}: ${xDisplay}`,
      result.percentile !== null
        ? `${ui.statPercentileLabel}: ${fmtPct(lang, result.percentile)}`
        : `${ui.statPercentileLabel}: ${ui.statPercentileRangeNote}`,
    ].join('\n');
  }, [lang, result, ui]);

  const zStatText = useMemo(() => {
    if (!result) return '';
    if (result.z2 === null) return fmtZ(lang, result.z1);
    if (result.isSymmetric) {
      return `±${formatNumber(lang, Math.abs(result.z2), { minimumFractionDigits: 4, maximumFractionDigits: 4 })}`;
    }
    return `${fmtZ(lang, result.z1)} / ${fmtZ(lang, result.z2)}`;
  }, [lang, result]);

  const xStatText = useMemo(() => {
    if (!result) return '';
    if (result.x2 === null) return fmtVal(lang, result.x1, 4);
    return `${fmtVal(lang, result.x1, 3)} … ${fmtVal(lang, result.x2, 3)}`;
  }, [lang, result]);

  const isSingleBoundProb =
    mode === 'probability' && (probRegion === 'left' || probRegion === 'right');

  return (
    <div className="stack" style={{ gap: '1.25rem' }}>
      <div className="panel stack">
        <div
          className="row"
          style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}
        >
          <span className="meta">{ui.modeLabel}</span>
          <div className="actions" role="group" aria-label={ui.modeLabel} style={{ flexWrap: 'wrap' }}>
            <button
              type="button"
              className={mode === 'probability' ? 'btn primary' : 'btn'}
              aria-pressed={mode === 'probability'}
              onClick={() => setMode('probability')}
            >
              {ui.modeProbability}
            </button>
            <button
              type="button"
              className={mode === 'quantile' ? 'btn primary' : 'btn'}
              aria-pressed={mode === 'quantile'}
              onClick={() => setMode('quantile')}
            >
              {ui.modeQuantile}
            </button>
          </div>
        </div>

        <div className="pair">
          <label>
            {ui.inputMeanLabel}
            <input
              type="text"
              inputMode="decimal"
              dir="ltr"
              value={meanInput}
              placeholder={ui.placeholderMean}
              onChange={(e) => setMeanInput(e.target.value)}
            />
          </label>
          <label>
            {ui.inputSdLabel}
            <input
              type="text"
              inputMode="decimal"
              dir="ltr"
              value={sdInput}
              placeholder={ui.placeholderSd}
              onChange={(e) => setSdInput(e.target.value)}
            />
          </label>
        </div>

        {mode === 'probability' ? (
          <>
            <label>
              {ui.regionLabel}
              <select
                value={probRegion}
                onChange={(e) => setProbRegion(e.target.value as ProbRegion)}
              >
                <option value="between">{ui.probRegionBetween}</option>
                <option value="left">{ui.probRegionLeft}</option>
                <option value="right">{ui.probRegionRight}</option>
                <option value="outside">{ui.probRegionOutside}</option>
              </select>
            </label>

            {isSingleBoundProb ? (
              <label>
                {ui.inputXLabel}
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={xInput}
                  placeholder={ui.placeholderX}
                  onChange={(e) => setXInput(e.target.value)}
                />
              </label>
            ) : (
              <div className="pair">
                <label>
                  {ui.inputALabel}
                  <input
                    type="text"
                    inputMode="decimal"
                    dir="ltr"
                    value={aInput}
                    placeholder={ui.placeholderA}
                    onChange={(e) => setAInput(e.target.value)}
                  />
                </label>
                <label>
                  {ui.inputBLabel}
                  <input
                    type="text"
                    inputMode="decimal"
                    dir="ltr"
                    value={bInput}
                    placeholder={ui.placeholderB}
                    onChange={(e) => setBInput(e.target.value)}
                  />
                </label>
              </div>
            )}
          </>
        ) : (
          <div className="pair">
            <label>
              {ui.regionLabel}
              <select
                value={invRegion}
                onChange={(e) => setInvRegion(e.target.value as InvRegion)}
              >
                <option value="center">{ui.invRegionCenter}</option>
                <option value="twoTailed">{ui.invRegionTwoTailed}</option>
                <option value="left">{ui.invRegionLeft}</option>
                <option value="right">{ui.invRegionRight}</option>
              </select>
            </label>
            <label>
              {ui.inputProbLabel}
              <input
                type="text"
                inputMode="decimal"
                dir="ltr"
                value={probInput}
                placeholder={ui.placeholderProb}
                onChange={(e) => setProbInput(e.target.value)}
              />
              <span className="meta">{ui.probHint}</span>
            </label>
          </div>
        )}

        {!calculation.ok && (
          <p role="alert">{getErrorMessage(ui, calculation.field, calculation.error)}</p>
        )}

        <div className="stack" style={{ gap: '0.5rem' }}>
          <span className="meta">{ui.presetsHeading}</span>
          <div className="actions" style={{ flexWrap: 'wrap' }}>
            {NORMAL_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={activePresetId === preset.id ? 'btn primary' : 'btn'}
                onClick={() => applyPreset(preset)}
              >
                {ui[preset.labelKey]}
              </button>
            ))}
          </div>
        </div>

        <div className="actions" style={{ flexWrap: 'wrap' }}>
          {result && (
            <>
              <Copy common={common} text={summaryText}>
                {ui.copySummary}
              </Copy>
              <Download
                common={common}
                text={csvData}
                name="normal-distribution-curve.csv"
                type="text/csv"
              />
            </>
          )}
          <button type="button" className="btn" onClick={handleReset}>
            <IconRestore size={18} aria-hidden />
            {common.reset}
          </button>
        </div>
      </div>

      {result && (
        <>
          <div className="split">
            <div className="panel stack" style={{ gap: '0.75rem' }}>
              <div className="stat">
                <span className="meta">{ui.statProbabilityLabel}</span>
                <strong dir="ltr" style={{ fontSize: '1.75rem' }}>
                  {fmtPct(lang, result.probability)}
                </strong>
                <span className="meta" dir="ltr">
                  {formatNumber(lang, result.probability, {
                    minimumFractionDigits: 6,
                    maximumFractionDigits: 6,
                  })}
                  {' · '}
                  {ui.statComplementLabel}: {fmtPct(lang, result.complementProbability)}
                </span>
              </div>

              <div className="pair">
                <div className="stat">
                  <span className="meta">
                    {result.z2 === null ? ui.statZScoreLabel : ui.statZScoresLabel}
                  </span>
                  <strong dir="ltr">{zStatText}</strong>
                  <span className="meta" dir="ltr">
                    {result.x2 === null ? ui.statCutoffXLabel : ui.statBoundsXLabel}: {xStatText}
                  </span>
                </div>
                <div className="stat">
                  <span className="meta">{ui.statPercentileLabel}</span>
                  <strong dir="ltr">
                    {result.percentile !== null
                      ? fmtPct(lang, result.percentile)
                      : fmtPct(lang, result.probability)}
                  </strong>
                  <span className="meta">
                    {result.percentile !== null
                      ? getRegionName(ui, result.region)
                      : ui.statPercentileRangeNote}
                  </span>
                </div>
              </div>

              <div className="pair">
                <div className="stat">
                  <span className="meta">{ui.statRegionLabel}</span>
                  <strong>{getRegionName(ui, result.region)}</strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.statPdfAtXLabel}</span>
                  <strong dir="ltr">
                    {fmtDensity(lang, result.markersInfo[0].pdf)}
                  </strong>
                  <span className="meta" dir="ltr">
                    N({fmtVal(lang, result.mean, 2)}, {fmtVal(lang, result.sd, 2)}²)
                  </span>
                </div>
              </div>
            </div>

            <div className="panel stack" style={{ gap: '0.75rem' }}>
              <strong>{ui.diagramHeading}</strong>
              <BellCurveSvg result={result} lang={lang} ui={ui} />
            </div>
          </div>

          <div className="panel stack">
            <strong>{ui.empiricalHeading}</strong>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colBand}</th>
                    <th>{ui.colRange}</th>
                    <th>{ui.colInside}</th>
                    <th>{ui.colOutside}</th>
                  </tr>
                </thead>
                <tbody>
                  {empiricalRows.map((row) => (
                    <tr key={row.sigma}>
                      <th dir="ltr">μ ± {row.sigma}σ</th>
                      <td dir="ltr">
                        {fmtVal(lang, row.lower, 3)} … {fmtVal(lang, row.upper, 3)}
                      </td>
                      <td dir="ltr">
                        <strong>{fmtPct(lang, row.insideProb)}</strong>
                      </td>
                      <td dir="ltr">{fmtPct(lang, row.outsideProb)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="panel stack" style={{ gap: '0.6rem' }}>
            <strong>{ui.formulaHeading}</strong>
            <div className="stack" style={{ gap: '0.3rem' }}>
              <span className="meta">{ui.formulaZScore}</span>
              <code className="output" dir="ltr" style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                {result.z2 === null
                  ? `z = (${formatPlainNumber(result.x1, 4)} − ${formatPlainNumber(result.mean, 4)}) / ${formatPlainNumber(result.sd, 4)} = ${result.z1.toFixed(4)}`
                  : `z₁ = (${formatPlainNumber(result.x1, 4)} − ${formatPlainNumber(result.mean, 4)}) / ${formatPlainNumber(result.sd, 4)} = ${result.z1.toFixed(4)}\nz₂ = (${formatPlainNumber(result.x2 ?? 0, 4)} − ${formatPlainNumber(result.mean, 4)}) / ${formatPlainNumber(result.sd, 4)} = ${result.z2.toFixed(4)}`}
              </code>
            </div>
            <div className="stack" style={{ gap: '0.3rem' }}>
              <span className="meta">
                {result.mode === 'probability' ? ui.formulaProbability : ui.formulaQuantile}
              </span>
              <code className="output" dir="ltr" style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                {result.region === 'left'
                  ? `P(X ≤ ${formatPlainNumber(result.x1, 4)}) = Φ(${result.z1.toFixed(4)}) = ${result.probability.toFixed(6)}`
                  : result.region === 'right'
                    ? `P(X ≥ ${formatPlainNumber(result.x1, 4)}) = 1 − Φ(${result.z1.toFixed(4)}) = ${result.probability.toFixed(6)}`
                    : result.region === 'between' || result.region === 'center'
                      ? `P(${formatPlainNumber(result.x1, 4)} ≤ X ≤ ${formatPlainNumber(result.x2 ?? 0, 4)}) = Φ(${(result.z2 ?? 0).toFixed(4)}) − Φ(${result.z1.toFixed(4)}) = ${result.probability.toFixed(6)}`
                      : `P(X ≤ ${formatPlainNumber(result.x1, 4)} ∪ X ≥ ${formatPlainNumber(result.x2 ?? 0, 4)}) = 1 − [Φ(${(result.z2 ?? 0).toFixed(4)}) − Φ(${result.z1.toFixed(4)})] = ${result.probability.toFixed(6)}`}
              </code>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
