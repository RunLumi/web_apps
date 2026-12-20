import { useMemo, useState } from 'react';
import { IconRestore } from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps, LocaleId } from '../../lib/model';
import {
  DEFAULT_CONFIDENCE_PCT,
  DEFAULT_MEAN,
  DEFAULT_MEAN_1,
  DEFAULT_MEAN_2,
  DEFAULT_MEAN_DIST,
  DEFAULT_MODE,
  DEFAULT_N,
  DEFAULT_N_1,
  DEFAULT_N_2,
  DEFAULT_PROP_METHOD,
  DEFAULT_SD,
  DEFAULT_SD_1,
  DEFAULT_SD_2,
  DEFAULT_SS_KIND,
  DEFAULT_SS_MOE_MEAN,
  DEFAULT_SS_MOE_PROP_PCT,
  DEFAULT_SS_POPULATION,
  DEFAULT_SS_P_EXPECTED,
  DEFAULT_SS_RESPONSE_RATE_PCT,
  DEFAULT_SS_SIGMA,
  DEFAULT_SUCCESSES,
  DEFAULT_TRIALS,
  STANDARD_CONFIDENCE_LEVELS,
  buildComparisonCsv,
  buildIntervalChartGeometry,
  buildSampleSizeChartGeometry,
  calculateOneMeanCI,
  calculateOneProportionCI,
  calculateSampleSize,
  calculateTwoMeanCI,
  formatPlainNumber,
  type CiMode,
  type CiResult,
  type MeanDist,
  type OneMeanResult,
  type OneProportionResult,
  type PropMethod,
  type SampleSizeKind,
  type SampleSizeResult,
  type TwoMeanResult,
  type ValidationErrorCode,
  type ValidationField,
} from './ci';

function fmtNum(lang: LocaleId, value: number, digits = 4): string {
  const safe = Object.is(Number(value.toFixed(digits)), -0) ? 0 : value;
  return formatNumber(lang, safe, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function fmtCompact(lang: LocaleId, value: number, maxDigits = 3): string {
  const safe = Object.is(Number(value.toFixed(maxDigits)), -0) ? 0 : value;
  return formatNumber(lang, safe, {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDigits,
  });
}

function fmtInt(lang: LocaleId, value: number): string {
  return formatNumber(lang, value, {
    maximumFractionDigits: 0,
  });
}

function fmtPct(lang: LocaleId, ratio: number, digits = 2): string {
  return formatNumber(lang, ratio, {
    style: 'percent',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function fmtConfLevel(lang: LocaleId, fraction: number): string {
  const pct = fraction * 100;
  if (Math.abs(pct - Math.round(pct)) < 1e-6) {
    return formatPercent(lang, fraction);
  }
  return formatNumber(lang, fraction, {
    style: 'percent',
    minimumFractionDigits: 1,
    maximumFractionDigits: 2,
  });
}

function interpolateTemplate(template: string, vars: Record<string, string>): string {
  let out = template;
  for (const [k, v] of Object.entries(vars)) {
    out = out.replaceAll(`{${k}}`, v);
  }
  return out;
}

function getPropMethodLabel(ui: Record<string, string>, method: PropMethod): string {
  switch (method) {
    case 'wilson':
      return ui.methodWilson;
    case 'agrestiCoull':
      return ui.methodAgrestiCoull;
    case 'wald':
      return ui.methodWald;
    default:
      return ui.methodWilson;
  }
}

function getErrorMessage(
  ui: Record<string, string>,
  field: ValidationField,
  code: ValidationErrorCode,
): string {
  let fieldLabel: string;
  switch (field) {
    case 'confidence':
      fieldLabel = ui.errFieldConfidence;
      break;
    case 'mean':
      fieldLabel = ui.errFieldMean;
      break;
    case 'sd':
      fieldLabel = ui.errFieldSd;
      break;
    case 'n':
      fieldLabel = ui.errFieldN;
      break;
    case 'successes':
      fieldLabel = ui.errFieldSuccesses;
      break;
    case 'trials':
      fieldLabel = ui.errFieldTrials;
      break;
    case 'mean1':
      fieldLabel = ui.errFieldMean1;
      break;
    case 'sd1':
      fieldLabel = ui.errFieldSd1;
      break;
    case 'n1':
      fieldLabel = ui.errFieldN1;
      break;
    case 'mean2':
      fieldLabel = ui.errFieldMean2;
      break;
    case 'sd2':
      fieldLabel = ui.errFieldSd2;
      break;
    case 'n2':
      fieldLabel = ui.errFieldN2;
      break;
    case 'pExpected':
      fieldLabel = ui.errFieldPExpected;
      break;
    case 'sigma':
      fieldLabel = ui.errFieldSigma;
      break;
    case 'moe':
      fieldLabel = ui.errFieldMoe;
      break;
    case 'population':
      fieldLabel = ui.errFieldPopulation;
      break;
    case 'responseRate':
      fieldLabel = ui.errFieldResponseRate;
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
    case 'confidence_out_of_range':
      detail = ui.errConfidenceRange;
      break;
    case 'mean_out_of_range':
      detail = ui.errMeanRange;
      break;
    case 'sd_out_of_range':
      detail = ui.errSdRange;
      break;
    case 'n_invalid_integer':
      detail = ui.errNInvalidInteger;
      break;
    case 'n_min_one':
      detail = ui.errNMinOne;
      break;
    case 'n_min_two':
      detail = ui.errNMinTwo;
      break;
    case 'n_out_of_range':
      detail = ui.errNOutOfRange;
      break;
    case 'successes_invalid_integer':
      detail = ui.errSuccessesInteger;
      break;
    case 'successes_out_of_range':
      detail = ui.errSuccessesRange;
      break;
    case 'p_out_of_range':
      detail = ui.errPRange;
      break;
    case 'moe_prop_out_of_range':
      detail = ui.errMoePropRange;
      break;
    case 'moe_mean_out_of_range':
      detail = ui.errMoeMeanRange;
      break;
    case 'population_invalid':
      detail = ui.errPopulationInvalid;
      break;
    case 'response_rate_out_of_range':
      detail = ui.errResponseRateRange;
      break;
    default:
      detail = ui.errInvalidNumber;
  }

  return `${fieldLabel} ${detail}`;
}

function IntervalChartSvg({
  result,
  lang,
  ui,
}: {
  result: OneMeanResult | OneProportionResult | TwoMeanResult;
  lang: LocaleId;
  ui: Record<string, string>;
}) {
  const geo = useMemo(() => buildIntervalChartGeometry(result), [result]);
  const isProp = result.mode === 'oneProportion';

  return (
    <div className="stack" style={{ gap: '0.5rem' }}>
      <svg
        role="img"
        aria-label={ui.chartAriaInterval}
        viewBox={`0 0 ${geo.width} ${geo.height}`}
        style={{
          display: 'block',
          width: '100%',
          maxWidth: '100%',
          height: 'auto',
          direction: 'ltr',
        }}
      >
        {/* Vertical grid lines */}
        {geo.ticks.map((tick, idx) => (
          <line
            key={`grid-${idx}`}
            x1={tick.svgX}
            y1={16}
            x2={tick.svgX}
            y2={geo.axisY}
            stroke="currentColor"
            strokeOpacity="0.1"
            strokeDasharray="2 4"
            strokeWidth="1"
          />
        ))}

        {/* Null difference 0 reference line for two-sample mean */}
        {geo.zeroLineX !== null && (
          <g>
            <line
              x1={geo.zeroLineX}
              y1={16}
              x2={geo.zeroLineX}
              y2={geo.axisY}
              stroke="#b45309"
              strokeWidth="1.5"
              strokeDasharray="5 3"
            />
            <text
              x={geo.zeroLineX}
              y={13}
              textAnchor="middle"
              fontSize="10"
              fontWeight="700"
              fill="#b45309"
            >
              0
            </text>
          </g>
        )}

        {/* Vertical dashed guide at point estimate */}
        <line
          x1={geo.estimateX}
          y1={20}
          x2={geo.estimateX}
          y2={geo.axisY}
          stroke="#0f766e"
          strokeOpacity="0.45"
          strokeDasharray="3 3"
          strokeWidth="1.25"
        />

        {/* Nested confidence level bands (99%, 95%, 90%, 80%) */}
        {geo.bars.map((bar, idx) => {
          const opacity = bar.isCurrent ? 0.85 : 0.16 + idx * 0.08;
          const barW = Math.max(2, bar.x2 - bar.x1);
          return (
            <g key={`nested-${idx}`}>
              <text
                x={geo.padLeft - 8}
                y={bar.y + 4}
                textAnchor="end"
                fontSize="10"
                fontWeight={bar.isCurrent ? '700' : '500'}
                fill="currentColor"
                fillOpacity={bar.isCurrent ? 1 : 0.72}
              >
                {fmtConfLevel(lang, bar.confidence)}
              </text>
              <rect
                x={bar.x1}
                y={bar.y - bar.height / 2}
                width={barW}
                height={bar.height}
                rx={bar.height / 2}
                fill="#0f766e"
                fillOpacity={opacity}
              />
            </g>
          );
        })}

        {/* Primary active interval error bar with end caps */}
        <line
          x1={geo.activeLowerX}
          y1={geo.activeY}
          x2={geo.activeUpperX}
          y2={geo.activeY}
          stroke="#0f766e"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <line
          x1={geo.activeLowerX}
          y1={geo.activeY - 8}
          x2={geo.activeLowerX}
          y2={geo.activeY + 8}
          stroke="#0f766e"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <line
          x1={geo.activeUpperX}
          y1={geo.activeY - 8}
          x2={geo.activeUpperX}
          y2={geo.activeY + 8}
          stroke="#0f766e"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <circle
          cx={geo.estimateX}
          cy={geo.activeY}
          r="5"
          fill="#0f766e"
          stroke="white"
          strokeWidth="1.5"
        />

        {/* Lower, estimate, and upper numeric badges */}
        <text
          x={Math.max(geo.padLeft + 24, geo.activeLowerX)}
          y={geo.activeY - 12}
          textAnchor="middle"
          fontSize="10"
          fontWeight="600"
          fill="currentColor"
        >
          {isProp ? fmtPct(lang, result.lower, 1) : fmtCompact(lang, result.lower, 2)}
        </text>
        <text
          x={Math.min(geo.width - geo.padRight - 24, geo.activeUpperX)}
          y={geo.activeY - 12}
          textAnchor="middle"
          fontSize="10"
          fontWeight="600"
          fill="currentColor"
        >
          {isProp ? fmtPct(lang, result.upper, 1) : fmtCompact(lang, result.upper, 2)}
        </text>

        {/* Baseline axis */}
        <line
          x1={geo.padLeft}
          y1={geo.axisY}
          x2={geo.width - geo.padRight}
          y2={geo.axisY}
          stroke="currentColor"
          strokeOpacity="0.45"
          strokeWidth="1.25"
        />

        {/* Axis ticks */}
        {geo.ticks.map((tick, idx) => (
          <g key={`tick-${idx}`}>
            <line
              x1={tick.svgX}
              y1={geo.axisY}
              x2={tick.svgX}
              y2={geo.axisY + 5}
              stroke="currentColor"
              strokeOpacity="0.55"
              strokeWidth="1.2"
            />
            <text
              x={tick.svgX}
              y={geo.axisY + 19}
              textAnchor="middle"
              fontSize="10.5"
              fill="currentColor"
              fillOpacity="0.8"
            >
              {isProp ? fmtPct(lang, tick.value, 0) : fmtCompact(lang, tick.value, 2)}
            </text>
          </g>
        ))}

        {/* Active confidence level label at left of error bar row */}
        <text
          x={geo.padLeft - 8}
          y={geo.activeY + 4}
          textAnchor="end"
          fontSize="10"
          fontWeight="700"
          fill="#0f766e"
        >
          {fmtConfLevel(lang, result.confidence)}
        </text>
      </svg>

      <div className="row" style={{ gap: '0.9rem', flexWrap: 'wrap' }}>
        <span className="meta row" style={{ gap: '0.35rem' }}>
          <span
            aria-hidden
            style={{
              display: 'inline-block',
              width: '0.65rem',
              height: '0.65rem',
              borderRadius: '999px',
              background: '#0f766e',
            }}
          />
          {ui.chartLegendEstimate}
        </span>
        <span className="meta row" style={{ gap: '0.35rem' }}>
          <span
            aria-hidden
            style={{
              display: 'inline-block',
              width: '1rem',
              height: '3px',
              borderRadius: '2px',
              background: '#0f766e',
            }}
          />
          {ui.chartLegendActive}
        </span>
        <span className="meta row" style={{ gap: '0.35rem' }}>
          <span
            aria-hidden
            style={{
              display: 'inline-block',
              width: '0.9rem',
              height: '0.55rem',
              borderRadius: '999px',
              background: 'rgba(15, 118, 110, 0.28)',
            }}
          />
          {ui.chartLegendNested}
        </span>
        {geo.zeroLineX !== null && (
          <span className="meta row" style={{ gap: '0.35rem' }}>
            <span
              aria-hidden
              style={{
                display: 'inline-block',
                width: '0.9rem',
                height: '0',
                borderTop: '2px dashed #b45309',
              }}
            />
            {ui.chartLegendZero}
          </span>
        )}
      </div>
    </div>
  );
}

function SampleSizeChartSvg({
  result,
  lang,
  ui,
}: {
  result: SampleSizeResult;
  lang: LocaleId;
  ui: Record<string, string>;
}) {
  const geo = useMemo(() => buildSampleSizeChartGeometry(result), [result]);
  const showInvite = result.responseRate < 1;

  return (
    <div className="stack" style={{ gap: '0.5rem' }}>
      <svg
        role="img"
        aria-label={ui.chartAriaSampleSize}
        viewBox={`0 0 ${geo.width} ${geo.height}`}
        style={{
          display: 'block',
          width: '100%',
          maxWidth: '100%',
          height: 'auto',
          direction: 'ltr',
        }}
      >
        {geo.bars.map((bar, idx) => {
          const labelVal = showInvite ? bar.nToInvite : bar.nRequired;
          const labelX = geo.padLeft + (showInvite ? bar.inviteBarWidth : bar.barWidth) + 8;
          return (
            <g key={`ssbar-${idx}`}>
              <text
                x={geo.padLeft - 10}
                y={bar.y + geo.barHeight / 2 + 4}
                textAnchor="end"
                fontSize="11"
                fontWeight={bar.isCurrent ? '700' : '500'}
                fill="currentColor"
              >
                {fmtConfLevel(lang, bar.confidence)}
              </text>
              {showInvite && (
                <rect
                  x={geo.padLeft}
                  y={bar.y}
                  width={bar.inviteBarWidth}
                  height={geo.barHeight}
                  rx="4"
                  fill="#0f766e"
                  fillOpacity={bar.isCurrent ? 0.34 : 0.16}
                />
              )}
              <rect
                x={geo.padLeft}
                y={bar.y}
                width={bar.barWidth}
                height={geo.barHeight}
                rx="4"
                fill="#0f766e"
                fillOpacity={bar.isCurrent ? 0.95 : 0.55}
              />
              <text
                x={labelX}
                y={bar.y + geo.barHeight / 2 + 4}
                textAnchor="start"
                fontSize="11"
                fontWeight={bar.isCurrent ? '700' : '500'}
                fill="currentColor"
              >
                {fmtInt(lang, labelVal)}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="row" style={{ gap: '0.9rem', flexWrap: 'wrap' }}>
        <span className="meta row" style={{ gap: '0.35rem' }}>
          <span
            aria-hidden
            style={{
              display: 'inline-block',
              width: '0.85rem',
              height: '0.65rem',
              borderRadius: '2px',
              background: '#0f766e',
            }}
          />
          {ui.chartLegendRequired}
        </span>
        {showInvite && (
          <span className="meta row" style={{ gap: '0.35rem' }}>
            <span
              aria-hidden
              style={{
                display: 'inline-block',
                width: '0.85rem',
                height: '0.65rem',
                borderRadius: '2px',
                background: 'rgba(15, 118, 110, 0.34)',
              }}
            />
            {ui.chartLegendInvite}
          </span>
        )}
      </div>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [mode, setMode] = useState<CiMode>(DEFAULT_MODE);
  const [confidencePctRaw, setConfidencePctRaw] = useState(String(DEFAULT_CONFIDENCE_PCT));

  // One-sample mean
  const [meanRaw, setMeanRaw] = useState(String(DEFAULT_MEAN));
  const [sdRaw, setSdRaw] = useState(String(DEFAULT_SD));
  const [nRaw, setNRaw] = useState(String(DEFAULT_N));
  const [meanDist, setMeanDist] = useState<MeanDist>(DEFAULT_MEAN_DIST);

  // One-sample proportion
  const [successesRaw, setSuccessesRaw] = useState(String(DEFAULT_SUCCESSES));
  const [trialsRaw, setTrialsRaw] = useState(String(DEFAULT_TRIALS));
  const [propMethod, setPropMethod] = useState<PropMethod>(DEFAULT_PROP_METHOD);

  // Two-sample mean (Welch's t)
  const [mean1Raw, setMean1Raw] = useState(String(DEFAULT_MEAN_1));
  const [sd1Raw, setSd1Raw] = useState(String(DEFAULT_SD_1));
  const [n1Raw, setN1Raw] = useState(String(DEFAULT_N_1));
  const [mean2Raw, setMean2Raw] = useState(String(DEFAULT_MEAN_2));
  const [sd2Raw, setSd2Raw] = useState(String(DEFAULT_SD_2));
  const [n2Raw, setN2Raw] = useState(String(DEFAULT_N_2));

  // Sample size planner
  const [ssKind, setSsKind] = useState<SampleSizeKind>(DEFAULT_SS_KIND);
  const [pExpectedRaw, setPExpectedRaw] = useState(String(DEFAULT_SS_P_EXPECTED));
  const [sigmaRaw, setSigmaRaw] = useState(String(DEFAULT_SS_SIGMA));
  const [moePropRaw, setMoePropRaw] = useState(String(DEFAULT_SS_MOE_PROP_PCT));
  const [moeMeanRaw, setMoeMeanRaw] = useState(String(DEFAULT_SS_MOE_MEAN));
  const [populationRaw, setPopulationRaw] = useState(DEFAULT_SS_POPULATION);
  const [responseRateRaw, setResponseRateRaw] = useState(String(DEFAULT_SS_RESPONSE_RATE_PCT));

  const calculation = useMemo(() => {
    if (mode === 'oneMean') {
      return calculateOneMeanCI({ meanRaw, sdRaw, nRaw, dist: meanDist, confidencePctRaw });
    }
    if (mode === 'oneProportion') {
      return calculateOneProportionCI({
        successesRaw,
        trialsRaw,
        method: propMethod,
        confidencePctRaw,
      });
    }
    if (mode === 'twoMean') {
      return calculateTwoMeanCI({
        mean1Raw,
        sd1Raw,
        n1Raw,
        mean2Raw,
        sd2Raw,
        n2Raw,
        confidencePctRaw,
      });
    }
    return calculateSampleSize({
      kind: ssKind,
      confidencePctRaw,
      pExpectedRaw,
      sigmaRaw,
      moeRaw: ssKind === 'proportion' ? moePropRaw : moeMeanRaw,
      populationRaw,
      responseRatePctRaw: responseRateRaw,
    });
  }, [
    mode,
    confidencePctRaw,
    meanRaw,
    sdRaw,
    nRaw,
    meanDist,
    successesRaw,
    trialsRaw,
    propMethod,
    mean1Raw,
    sd1Raw,
    n1Raw,
    mean2Raw,
    sd2Raw,
    n2Raw,
    ssKind,
    pExpectedRaw,
    sigmaRaw,
    moePropRaw,
    moeMeanRaw,
    populationRaw,
    responseRateRaw,
  ]);

  const result: CiResult | null = calculation.ok ? calculation.value : null;

  const csvData = useMemo(() => (result ? buildComparisonCsv(result) : ''), [result]);

  const summaryText = useMemo(() => {
    if (!result) return '';
    const confStr = fmtConfLevel(lang, result.confidence);
    if (result.mode === 'oneMean') {
      return [
        ui.summaryHeaderOneMean,
        `${ui.confidenceLabel}: ${confStr} (${ui.statAlphaLabel} = ${fmtNum(lang, result.alpha, 4)})`,
        `${ui.statEstimateLabel}: x̄ = ${fmtNum(lang, result.mean, 4)}, n = ${fmtInt(lang, result.n)}${result.df !== null ? `, ${ui.statDfLabel} = ${fmtInt(lang, result.df)}` : ''}`,
        `${ui.statCiLabel}: [${fmtNum(lang, result.lower, 4)}, ${fmtNum(lang, result.upper, 4)}]`,
        `${ui.statMoeLabel}: ±${fmtNum(lang, result.marginOfError, 4)}`,
        `${ui.statSeLabel}: ${fmtNum(lang, result.standardError, 4)}`,
        `${result.dist === 't' ? ui.statCritTLabel : ui.statCritZLabel}: ${fmtNum(lang, result.criticalValue, 4)}`,
      ].join('\n');
    }
    if (result.mode === 'oneProportion') {
      return [
        ui.summaryHeaderOneProp,
        `${ui.inputPropMethodLabel}: ${getPropMethodLabel(ui, result.method)}`,
        `${ui.confidenceLabel}: ${confStr}`,
        `${ui.statEstimateLabel}: p̂ = ${fmtPct(lang, result.pHat, 2)} (${fmtInt(lang, result.successes)} / ${fmtInt(lang, result.trials)})`,
        `${ui.statCiLabel}: [${fmtPct(lang, result.lower, 2)}, ${fmtPct(lang, result.upper, 2)}]`,
        `${ui.statMoeLabel}: ±${fmtPct(lang, result.marginOfError, 2)}`,
        `${ui.statSeLabel}: ${fmtNum(lang, result.standardError, 4)}`,
        `${ui.statCritZLabel}: ${fmtNum(lang, result.criticalValue, 4)}`,
      ].join('\n');
    }
    if (result.mode === 'twoMean') {
      return [
        ui.summaryHeaderTwoMean,
        `${ui.confidenceLabel}: ${confStr} (${ui.statAlphaLabel} = ${fmtNum(lang, result.alpha, 4)})`,
        `${ui.statDiffLabel}: ${fmtNum(lang, result.diff, 4)} (${ui.statDfLabel} = ${fmtNum(lang, result.df, 2)})`,
        `${ui.statCiLabel}: [${fmtNum(lang, result.lower, 4)}, ${fmtNum(lang, result.upper, 4)}]`,
        `${ui.statMoeLabel}: ±${fmtNum(lang, result.marginOfError, 4)}`,
        `${ui.statSeLabel}: ${fmtNum(lang, result.standardError, 4)}`,
        `${ui.statCritTLabel}: ${fmtNum(lang, result.criticalValue, 4)}`,
        result.containsZero ? ui.statContainsZeroYes : ui.statContainsZeroNo,
      ].join('\n');
    }
    return [
      ui.summaryHeaderSampleSize,
      `${ui.confidenceLabel}: ${confStr}`,
      `${ui.statSampleRequiredLabel}: ${fmtInt(lang, result.nRequired)}`,
      `${ui.statSampleInviteLabel}: ${fmtInt(lang, result.nToInvite)} (${fmtPct(lang, result.responseRate, 1)})`,
      `${ui.statSampleInfiniteLabel}: ${fmtInt(lang, result.nInfinite)}`,
      `${ui.statFpcLabel}: ${result.fpcApplied && result.population !== null ? `${ui.fpcApplied} (N = ${fmtInt(lang, result.population)})` : ui.fpcNotApplied}`,
      `${ui.statCritZLabel}: ${fmtNum(lang, result.zCritical, 4)}`,
    ].join('\n');
  }, [lang, result, ui]);

  function handleReset() {
    setMode(DEFAULT_MODE);
    setConfidencePctRaw(String(DEFAULT_CONFIDENCE_PCT));
    setMeanRaw(String(DEFAULT_MEAN));
    setSdRaw(String(DEFAULT_SD));
    setNRaw(String(DEFAULT_N));
    setMeanDist(DEFAULT_MEAN_DIST);
    setSuccessesRaw(String(DEFAULT_SUCCESSES));
    setTrialsRaw(String(DEFAULT_TRIALS));
    setPropMethod(DEFAULT_PROP_METHOD);
    setMean1Raw(String(DEFAULT_MEAN_1));
    setSd1Raw(String(DEFAULT_SD_1));
    setN1Raw(String(DEFAULT_N_1));
    setMean2Raw(String(DEFAULT_MEAN_2));
    setSd2Raw(String(DEFAULT_SD_2));
    setN2Raw(String(DEFAULT_N_2));
    setSsKind(DEFAULT_SS_KIND);
    setPExpectedRaw(String(DEFAULT_SS_P_EXPECTED));
    setSigmaRaw(String(DEFAULT_SS_SIGMA));
    setMoePropRaw(String(DEFAULT_SS_MOE_PROP_PCT));
    setMoeMeanRaw(String(DEFAULT_SS_MOE_MEAN));
    setPopulationRaw(DEFAULT_SS_POPULATION);
    setResponseRateRaw(String(DEFAULT_SS_RESPONSE_RATE_PCT));
  }

  const interpretationText = useMemo(() => {
    if (!result) return '';
    const conf = fmtConfLevel(lang, result.confidence);
    if (result.mode === 'oneMean') {
      return interpolateTemplate(ui.interpretMean, {
        conf,
        lo: fmtNum(lang, result.lower, 4),
        hi: fmtNum(lang, result.upper, 4),
      });
    }
    if (result.mode === 'oneProportion') {
      return interpolateTemplate(ui.interpretProportion, {
        method: getPropMethodLabel(ui, result.method),
        conf,
        phat: fmtPct(lang, result.pHat, 2),
      });
    }
    if (result.mode === 'twoMean') {
      return interpolateTemplate(
        result.containsZero ? ui.interpretTwoMeanYes : ui.interpretTwoMeanNo,
        {
          conf,
          alpha: fmtNum(lang, result.alpha, 4),
          lo: fmtNum(lang, result.lower, 4),
          hi: fmtNum(lang, result.upper, 4),
        },
      );
    }
    const moeStr =
      result.kind === 'proportion'
        ? fmtPct(lang, result.marginOfError, 2)
        : fmtCompact(lang, result.marginOfError, 4);
    return interpolateTemplate(ui.interpretSampleSize, {
      moe: moeStr,
      conf,
      nReq: fmtInt(lang, result.nRequired),
      rate: fmtPct(lang, result.responseRate, 1),
      nInv: fmtInt(lang, result.nToInvite),
    });
  }, [lang, result, ui]);

  const activeConfidenceFraction = Number(confidencePctRaw) / 100;

  return (
    <div className="stack" style={{ gap: '1.25rem' }}>
      <div className="panel stack">
        {/* Mode Tabs */}
        <div className="stack" style={{ gap: '0.45rem' }}>
          <span className="meta">{ui.modeLabel}</span>
          <div className="actions" role="group" aria-label={ui.modeLabel} style={{ flexWrap: 'wrap' }}>
            {(
              [
                ['oneMean', ui.modeOneMean],
                ['oneProportion', ui.modeOneProportion],
                ['twoMean', ui.modeTwoMean],
                ['sampleSize', ui.modeSampleSize],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={mode === id ? 'btn primary' : 'btn'}
                aria-pressed={mode === id}
                onClick={() => setMode(id)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Confidence Level Presets + Custom Input */}
        <div className="stack" style={{ gap: '0.45rem' }}>
          <span className="meta">{ui.confidenceLabel}</span>
          <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              {STANDARD_CONFIDENCE_LEVELS.map((lvl) => {
                const pctStr = formatPlainNumber(lvl * 100, 2);
                const isSelected =
                  Number.isFinite(activeConfidenceFraction) &&
                  Math.abs(activeConfidenceFraction - lvl) < 1e-6;
                return (
                  <button
                    key={pctStr}
                    type="button"
                    className={isSelected ? 'btn primary' : 'btn'}
                    aria-pressed={isSelected}
                    onClick={() => setConfidencePctRaw(pctStr)}
                  >
                    {fmtConfLevel(lang, lvl)}
                  </button>
                );
              })}
            </div>
            <input
              type="text"
              inputMode="decimal"
              dir="ltr"
              aria-label={ui.confidenceLabel}
              value={confidencePctRaw}
              placeholder={ui.confidenceCustomPlaceholder}
              onChange={(e) => setConfidencePctRaw(e.target.value)}
              style={{ width: '6.5rem' }}
            />
          </div>
          <span className="meta">{ui.confidenceHint}</span>
        </div>

        {/* Mode-specific inputs */}
        {mode === 'oneMean' && (
          <>
            <div className="pair">
              <label>
                {ui.inputMeanLabel}
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={meanRaw}
                  placeholder={ui.placeholderMean}
                  onChange={(e) => setMeanRaw(e.target.value)}
                />
              </label>
              <label>
                {meanDist === 't' ? ui.inputSdLabelT : ui.inputSdLabelZ}
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={sdRaw}
                  placeholder={ui.placeholderSd}
                  onChange={(e) => setSdRaw(e.target.value)}
                />
              </label>
            </div>
            <div className="pair">
              <label>
                {ui.inputNLabel}
                <input
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  value={nRaw}
                  placeholder={ui.placeholderN}
                  onChange={(e) => setNRaw(e.target.value)}
                />
              </label>
              <label>
                {ui.inputDistLabel}
                <select
                  value={meanDist}
                  onChange={(e) => setMeanDist(e.target.value as MeanDist)}
                >
                  <option value="t">{ui.distT}</option>
                  <option value="z">{ui.distZ}</option>
                </select>
              </label>
            </div>
          </>
        )}

        {mode === 'oneProportion' && (
          <>
            <div className="pair">
              <label>
                {ui.inputSuccessesLabel}
                <input
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  value={successesRaw}
                  placeholder={ui.placeholderSuccesses}
                  onChange={(e) => setSuccessesRaw(e.target.value)}
                />
              </label>
              <label>
                {ui.inputTrialsLabel}
                <input
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  value={trialsRaw}
                  placeholder={ui.placeholderTrials}
                  onChange={(e) => setTrialsRaw(e.target.value)}
                />
              </label>
            </div>
            <label>
              {ui.inputPropMethodLabel}
              <select
                value={propMethod}
                onChange={(e) => setPropMethod(e.target.value as PropMethod)}
              >
                <option value="wilson">{ui.methodWilson}</option>
                <option value="agrestiCoull">{ui.methodAgrestiCoull}</option>
                <option value="wald">{ui.methodWald}</option>
              </select>
            </label>
          </>
        )}

        {mode === 'twoMean' && (
          <div className="split">
            <div className="stack" style={{ gap: '0.6rem' }}>
              <strong>{ui.group1Heading}</strong>
              <label>
                {ui.inputMean1Label}
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={mean1Raw}
                  onChange={(e) => setMean1Raw(e.target.value)}
                />
              </label>
              <div className="pair">
                <label>
                  {ui.inputSd1Label}
                  <input
                    type="text"
                    inputMode="decimal"
                    dir="ltr"
                    value={sd1Raw}
                    onChange={(e) => setSd1Raw(e.target.value)}
                  />
                </label>
                <label>
                  {ui.inputN1Label}
                  <input
                    type="text"
                    inputMode="numeric"
                    dir="ltr"
                    value={n1Raw}
                    onChange={(e) => setN1Raw(e.target.value)}
                  />
                </label>
              </div>
            </div>
            <div className="stack" style={{ gap: '0.6rem' }}>
              <strong>{ui.group2Heading}</strong>
              <label>
                {ui.inputMean2Label}
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={mean2Raw}
                  onChange={(e) => setMean2Raw(e.target.value)}
                />
              </label>
              <div className="pair">
                <label>
                  {ui.inputSd2Label}
                  <input
                    type="text"
                    inputMode="decimal"
                    dir="ltr"
                    value={sd2Raw}
                    onChange={(e) => setSd2Raw(e.target.value)}
                  />
                </label>
                <label>
                  {ui.inputN2Label}
                  <input
                    type="text"
                    inputMode="numeric"
                    dir="ltr"
                    value={n2Raw}
                    onChange={(e) => setN2Raw(e.target.value)}
                  />
                </label>
              </div>
            </div>
          </div>
        )}

        {mode === 'sampleSize' && (
          <>
            <label>
              {ui.ssKindLabel}
              <select
                value={ssKind}
                onChange={(e) => setSsKind(e.target.value as SampleSizeKind)}
              >
                <option value="proportion">{ui.ssKindProportion}</option>
                <option value="mean">{ui.ssKindMean}</option>
              </select>
            </label>
            <div className="pair">
              {ssKind === 'proportion' ? (
                <>
                  <label>
                    {ui.inputPExpectedLabel}
                    <input
                      type="text"
                      inputMode="decimal"
                      dir="ltr"
                      value={pExpectedRaw}
                      placeholder={ui.placeholderPExpected}
                      onChange={(e) => setPExpectedRaw(e.target.value)}
                    />
                    <span className="meta">{ui.pExpectedHint}</span>
                  </label>
                  <label>
                    {ui.inputMoePropLabel}
                    <input
                      type="text"
                      inputMode="decimal"
                      dir="ltr"
                      value={moePropRaw}
                      placeholder={ui.placeholderMoeProp}
                      onChange={(e) => setMoePropRaw(e.target.value)}
                    />
                  </label>
                </>
              ) : (
                <>
                  <label>
                    {ui.inputSigmaLabel}
                    <input
                      type="text"
                      inputMode="decimal"
                      dir="ltr"
                      value={sigmaRaw}
                      placeholder={ui.placeholderSd}
                      onChange={(e) => setSigmaRaw(e.target.value)}
                    />
                  </label>
                  <label>
                    {ui.inputMoeMeanLabel}
                    <input
                      type="text"
                      inputMode="decimal"
                      dir="ltr"
                      value={moeMeanRaw}
                      placeholder={ui.placeholderMoeMean}
                      onChange={(e) => setMoeMeanRaw(e.target.value)}
                    />
                  </label>
                </>
              )}
            </div>
            <div className="pair">
              <label>
                {ui.inputPopulationLabel}
                <input
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  value={populationRaw}
                  placeholder={ui.placeholderPopulation}
                  onChange={(e) => setPopulationRaw(e.target.value)}
                />
                <span className="meta">{ui.populationHint}</span>
              </label>
              <label>
                {ui.inputResponseRateLabel}
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={responseRateRaw}
                  placeholder={ui.placeholderResponseRate}
                  onChange={(e) => setResponseRateRaw(e.target.value)}
                />
                <span className="meta">{ui.responseRateHint}</span>
              </label>
            </div>
          </>
        )}

        {!calculation.ok && (
          <p role="alert">{getErrorMessage(ui, calculation.field, calculation.error)}</p>
        )}

        {/* Contextual statistical advisories */}
        {result && result.mode === 'oneMean' && result.isSmallSampleZWarning && (
          <p className="meta" role="status">
            {ui.warnSmallSampleZ}
          </p>
        )}
        {result && result.mode === 'oneProportion' && result.isBoundary && result.method === 'wald' && (
          <p className="meta" role="status">
            {ui.warnBoundaryCount}
          </p>
        )}
        {result &&
          result.mode === 'oneProportion' &&
          !result.isBoundary &&
          result.isSmallCountWarning &&
          result.method === 'wald' && (
            <p className="meta" role="status">
              {ui.warnWaldSmallCount}
            </p>
          )}

        <div className="actions" style={{ flexWrap: 'wrap' }}>
          {result && (
            <>
              <Copy common={common} text={summaryText}>
                {ui.copySummary}
              </Copy>
              <Download
                common={common}
                text={csvData}
                name="confidence-intervals.csv"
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

      {/* Results & Charts */}
      {result && result.mode !== 'sampleSize' && (
        <>
          <div className="split">
            <div className="panel stack" style={{ gap: '0.75rem' }}>
              <div className="stat">
                <span className="meta">{ui.statCiLabel}</span>
                <strong dir="ltr" style={{ fontSize: '1.5rem' }}>
                  {result.mode === 'oneProportion'
                    ? `[${fmtPct(lang, result.lower, 2)}, ${fmtPct(lang, result.upper, 2)}]`
                    : `[${fmtNum(lang, result.lower, 4)}, ${fmtNum(lang, result.upper, 4)}]`}
                </strong>
                <span className="meta" dir="ltr">
                  {result.mode === 'twoMean'
                    ? result.containsZero
                      ? ui.statContainsZeroYes
                      : ui.statContainsZeroNo
                    : `${ui.statWidthLabel}: ${
                        result.mode === 'oneProportion'
                          ? fmtPct(lang, result.width, 2)
                          : fmtNum(lang, result.width, 4)
                      }`}
                </span>
              </div>

              <div className="pair">
                <div className="stat">
                  <span className="meta">{ui.statMoeLabel}</span>
                  <strong dir="ltr">
                    ±
                    {result.mode === 'oneProportion'
                      ? fmtPct(lang, result.marginOfError, 2)
                      : fmtNum(lang, result.marginOfError, 4)}
                  </strong>
                  <span className="meta" dir="ltr">
                    {result.mode === 'oneMean'
                      ? `${ui.statEstimateLabel}: ${fmtCompact(lang, result.mean, 4)}`
                      : result.mode === 'oneProportion'
                        ? `p̂ = ${fmtPct(lang, result.pHat, 2)}`
                        : `${ui.statDiffLabel}: ${fmtNum(lang, result.diff, 4)}`}
                  </span>
                </div>
                <div className="stat">
                  <span className="meta">{ui.statSeLabel}</span>
                  <strong dir="ltr">{fmtNum(lang, result.standardError, 4)}</strong>
                  <span className="meta" dir="ltr">
                    {result.mode === 'oneProportion' && result.method === 'wilson'
                      ? `${ui.statWilsonCenterLabel}: ${fmtPct(lang, result.center, 2)}`
                      : result.mode === 'oneProportion' && result.adjustedN !== null
                        ? `${ui.statAdjustedNLabel}: ${fmtNum(lang, result.adjustedN, 2)}`
                        : `${ui.statAlphaLabel} = ${fmtNum(lang, result.alpha, 4)}`}
                  </span>
                </div>
              </div>

              <div className="pair">
                <div className="stat">
                  <span className="meta">
                    {(result.mode === 'oneMean' && result.dist === 't') ||
                    result.mode === 'twoMean'
                      ? ui.statCritTLabel
                      : ui.statCritZLabel}
                  </span>
                  <strong dir="ltr">{fmtNum(lang, result.criticalValue, 4)}</strong>
                  <span className="meta" dir="ltr">
                    {result.mode === 'oneMean' && result.df !== null
                      ? `${ui.statDfLabel} = ${fmtInt(lang, result.df)}`
                      : result.mode === 'twoMean'
                        ? `${ui.statDfLabel} = ${fmtNum(lang, result.df, 2)}`
                        : fmtConfLevel(lang, result.confidence)}
                  </span>
                </div>
                <div className="stat">
                  <span className="meta">{ui.statEstimateLabel}</span>
                  <strong dir="ltr">
                    {result.mode === 'oneMean'
                      ? fmtNum(lang, result.mean, 4)
                      : result.mode === 'oneProportion'
                        ? fmtPct(lang, result.pHat, 2)
                        : fmtNum(lang, result.diff, 4)}
                  </strong>
                  <span className="meta">
                    {result.mode === 'oneProportion'
                      ? getPropMethodLabel(ui, result.method)
                      : fmtConfLevel(lang, result.confidence)}
                  </span>
                </div>
              </div>
            </div>

            <div className="panel stack" style={{ gap: '0.75rem' }}>
              <strong>{ui.chartHeading}</strong>
              <IntervalChartSvg result={result} lang={lang} ui={ui} />
            </div>
          </div>

          <div className="panel stack">
            <strong>{ui.comparisonHeading}</strong>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colConfidence}</th>
                    <th>{ui.colCritical}</th>
                    <th>{ui.colMoe}</th>
                    <th>{ui.colLower}</th>
                    <th>{ui.colUpper}</th>
                    <th>{ui.colWidth}</th>
                  </tr>
                </thead>
                <tbody>
                  {result.comparison.map((row) => (
                    <tr
                      key={row.confidence}
                      style={
                        row.isCurrent
                          ? { fontWeight: 700, background: 'rgba(15, 118, 110, 0.08)' }
                          : undefined
                      }
                    >
                      <th dir="ltr">
                        {fmtConfLevel(lang, row.confidence)}
                        {row.isCurrent ? ` (${ui.currentTag})` : ''}
                      </th>
                      <td dir="ltr">{fmtNum(lang, row.criticalValue, 4)}</td>
                      <td dir="ltr">
                        ±
                        {result.mode === 'oneProportion'
                          ? fmtPct(lang, row.marginOfError, 2)
                          : fmtNum(lang, row.marginOfError, 4)}
                      </td>
                      <td dir="ltr">
                        {result.mode === 'oneProportion'
                          ? fmtPct(lang, row.lower, 2)
                          : fmtNum(lang, row.lower, 4)}
                      </td>
                      <td dir="ltr">
                        {result.mode === 'oneProportion'
                          ? fmtPct(lang, row.upper, 2)
                          : fmtNum(lang, row.upper, 4)}
                      </td>
                      <td dir="ltr">
                        {result.mode === 'oneProportion'
                          ? fmtPct(lang, row.width, 2)
                          : fmtNum(lang, row.width, 4)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {result && result.mode === 'sampleSize' && (
        <>
          <div className="split">
            <div className="panel stack" style={{ gap: '0.75rem' }}>
              <div className="stat">
                <span className="meta">{ui.statSampleRequiredLabel}</span>
                <strong dir="ltr" style={{ fontSize: '1.75rem' }}>
                  {fmtInt(lang, result.nRequired)}
                </strong>
                <span className="meta">
                  {result.fpcApplied && result.population !== null
                    ? `${ui.statFpcLabel}: ${ui.fpcApplied} (N = ${fmtInt(lang, result.population)})`
                    : `${ui.statFpcLabel}: ${ui.fpcNotApplied}`}
                </span>
              </div>

              <div className="pair">
                <div className="stat">
                  <span className="meta">{ui.statSampleInviteLabel}</span>
                  <strong dir="ltr">{fmtInt(lang, result.nToInvite)}</strong>
                  <span className="meta" dir="ltr">
                    {fmtPct(lang, result.responseRate, 1)}
                  </span>
                </div>
                <div className="stat">
                  <span className="meta">{ui.statSampleInfiniteLabel}</span>
                  <strong dir="ltr">{fmtInt(lang, result.nInfinite)}</strong>
                  <span className="meta" dir="ltr">
                    {fmtNum(lang, result.nInfiniteExact, 2)}
                  </span>
                </div>
              </div>

              <div className="pair">
                <div className="stat">
                  <span className="meta">{ui.statCritZLabel}</span>
                  <strong dir="ltr">{fmtNum(lang, result.zCritical, 4)}</strong>
                  <span className="meta" dir="ltr">
                    {fmtConfLevel(lang, result.confidence)}
                  </span>
                </div>
                <div className="stat">
                  <span className="meta">{ui.statMoeLabel}</span>
                  <strong dir="ltr">
                    ±
                    {result.kind === 'proportion'
                      ? fmtPct(lang, result.marginOfError, 2)
                      : fmtCompact(lang, result.marginOfError, 4)}
                  </strong>
                  <span className="meta" dir="ltr">
                    {result.kind === 'proportion' && result.pExpected !== null
                      ? `p = ${fmtNum(lang, result.pExpected, 3)}`
                      : `σ = ${fmtCompact(lang, result.sigma ?? 0, 4)}`}
                  </span>
                </div>
              </div>
            </div>

            <div className="panel stack" style={{ gap: '0.75rem' }}>
              <strong>{ui.chartHeadingSampleSize}</strong>
              <SampleSizeChartSvg result={result} lang={lang} ui={ui} />
            </div>
          </div>

          <div className="panel stack">
            <strong>{ui.comparisonHeading}</strong>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colConfidence}</th>
                    <th>{ui.colCritical}</th>
                    <th>{ui.colNInfinite}</th>
                    <th>{ui.colNRequired}</th>
                    <th>{ui.colNToInvite}</th>
                  </tr>
                </thead>
                <tbody>
                  {result.comparison.map((row) => (
                    <tr
                      key={row.confidence}
                      style={
                        row.isCurrent
                          ? { fontWeight: 700, background: 'rgba(15, 118, 110, 0.08)' }
                          : undefined
                      }
                    >
                      <th dir="ltr">
                        {fmtConfLevel(lang, row.confidence)}
                        {row.isCurrent ? ` (${ui.currentTag})` : ''}
                      </th>
                      <td dir="ltr">{fmtNum(lang, row.zCritical, 4)}</td>
                      <td dir="ltr">{fmtInt(lang, row.nInfinite)}</td>
                      <td dir="ltr">{fmtInt(lang, row.nRequired)}</td>
                      <td dir="ltr">{fmtInt(lang, row.nToInvite)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Formula Breakdown & Plain-Language Interpretation */}
      {result && (
        <div className="split">
          <div className="panel stack" style={{ gap: '0.6rem' }}>
            <strong>{ui.formulaHeading}</strong>
            {result.mode === 'oneMean' && (
              <>
                <span className="meta">{ui.formulaStandardError}</span>
                <code className="output" dir="ltr" style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                  {`SE = ${formatPlainNumber(result.sd, 4)} / √${result.n} = ${result.standardError.toFixed(4)}`}
                </code>
                <span className="meta">{ui.formulaInterval}</span>
                <code className="output" dir="ltr" style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                  {`MOE = ${result.dist}* × SE = ${result.criticalValue.toFixed(4)} × ${result.standardError.toFixed(4)} = ±${result.marginOfError.toFixed(4)}\nCI = ${formatPlainNumber(result.mean, 4)} ± ${result.marginOfError.toFixed(4)} = [${result.lower.toFixed(4)}, ${result.upper.toFixed(4)}]`}
                </code>
              </>
            )}
            {result.mode === 'oneProportion' && (
              <>
                <span className="meta">{ui.formulaStandardError}</span>
                <code className="output" dir="ltr" style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                  {`p̂ = ${result.successes} / ${result.trials} = ${result.pHat.toFixed(4)}, z* = ${result.criticalValue.toFixed(4)}\nSE = ${result.standardError.toFixed(4)}`}
                </code>
                <span className="meta">{ui.formulaInterval}</span>
                <code className="output" dir="ltr" style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                  {result.method === 'wilson'
                    ? `center = ${result.center.toFixed(4)}, half-width = ${result.marginOfError.toFixed(4)}\nCI = [${result.lower.toFixed(4)}, ${result.upper.toFixed(4)}]`
                    : result.method === 'agrestiCoull'
                      ? `ñ = ${result.trials} + z² = ${(result.adjustedN ?? result.trials).toFixed(4)}, p̃ = ${(result.adjustedP ?? result.pHat).toFixed(4)}\nCI = [${result.lower.toFixed(4)}, ${result.upper.toFixed(4)}]`
                      : `MOE = z* × SE = ±${result.marginOfError.toFixed(4)}\nCI = [${result.lower.toFixed(4)}, ${result.upper.toFixed(4)}]`}
                </code>
              </>
            )}
            {result.mode === 'twoMean' && (
              <>
                <span className="meta">{ui.formulaDf}</span>
                <code className="output" dir="ltr" style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                  {`SE = √(${formatPlainNumber(result.sd1, 3)}²/${result.n1} + ${formatPlainNumber(result.sd2, 3)}²/${result.n2}) = ${result.standardError.toFixed(4)}\ndf (Welch–Satterthwaite) = ${result.df.toFixed(4)}, t* = ${result.criticalValue.toFixed(4)}`}
                </code>
                <span className="meta">{ui.formulaInterval}</span>
                <code className="output" dir="ltr" style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                  {`Δ = ${formatPlainNumber(result.mean1, 4)} − ${formatPlainNumber(result.mean2, 4)} = ${result.diff.toFixed(4)}\nCI = ${result.diff.toFixed(4)} ± ${result.marginOfError.toFixed(4)} = [${result.lower.toFixed(4)}, ${result.upper.toFixed(4)}]`}
                </code>
              </>
            )}
            {result.mode === 'sampleSize' && (
              <>
                <span className="meta">{ui.formulaSampleSize}</span>
                <code className="output" dir="ltr" style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                  {result.kind === 'proportion'
                    ? `n₀ = (${result.zCritical.toFixed(4)}² × ${formatPlainNumber(result.pExpected ?? 0.5, 4)} × ${formatPlainNumber(1 - (result.pExpected ?? 0.5), 4)}) / ${formatPlainNumber(result.marginOfError, 4)}² = ${result.nInfiniteExact.toFixed(2)}`
                    : `n₀ = (${result.zCritical.toFixed(4)} × ${formatPlainNumber(result.sigma ?? 0, 4)} / ${formatPlainNumber(result.marginOfError, 4)})² = ${result.nInfiniteExact.toFixed(2)}`}
                  {result.fpcApplied && result.population !== null
                    ? `\nFPC: n = n₀ / (1 + (n₀ − 1)/${result.population}) = ${result.nAdjustedExact.toFixed(2)} → ⌈${result.nRequired}⌉`
                    : `\nn = ⌈${result.nRequired}⌉`}
                  {result.responseRate < 1
                    ? `\ninvites = ⌈${result.nRequired} / ${result.responseRate.toFixed(4)}⌉ = ${result.nToInvite}`
                    : ''}
                </code>
              </>
            )}
          </div>

          <div className="panel stack" style={{ gap: '0.6rem' }}>
            <strong>{ui.interpretationHeading}</strong>
            <p className="meta" style={{ lineHeight: 1.55, margin: 0 }}>
              {interpretationText}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
