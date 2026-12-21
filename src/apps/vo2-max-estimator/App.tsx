import { useId, useMemo, useState } from 'react';
import {
  IconActivity,
  IconAdjustments,
  IconAlertTriangle,
  IconArrowsExchange,
  IconCalculator,
  IconCircleCheck,
  IconClock,
  IconInfoCircle,
  IconRefresh,
  IconSparkles,
  IconStar,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  AGE_BAND_ORDER,
  BOUNDS,
  buildCsvExport,
  buildTextSummary,
  DEFAULT_INPUT,
  formatDuration,
  formatPace,
  getNormSet,
  kgToLb,
  lbToKg,
  metersToMiles,
  milesToMeters,
  PROTOCOL_ORDER,
  roundTo,
  tanakaHrMax,
  TIER_COLORS,
  TIER_ORDER,
  validateAndCompute,
  type AgeBandId,
  type FitnessTier,
  type HrMaxMode,
  type ProtocolId,
  type RaceDistanceId,
  type Sex,
  type TrainingZoneId,
  type UnitSystem,
  type ValidationIssue,
  type Vo2Result,
} from './vo2';

const PROTOCOL_LABEL_KEY: Record<ProtocolId, string> = {
  cooper: 'protocolCooper',
  run15: 'protocolRun15',
  rockport: 'protocolRockport',
  'hr-ratio': 'protocolHrRatio',
};

const PROTOCOL_HINT_KEY: Record<ProtocolId, string> = {
  cooper: 'protocolCooperHint',
  run15: 'protocolRun15Hint',
  rockport: 'protocolRockportHint',
  'hr-ratio': 'protocolHrRatioHint',
};

const PROTOCOL_FORMULA_KEY: Record<ProtocolId, string> = {
  cooper: 'protocolCooperFormula',
  run15: 'protocolRun15Formula',
  rockport: 'protocolRockportFormula',
  'hr-ratio': 'protocolHrRatioFormula',
};

const TIER_LABEL_KEY: Record<FitnessTier, string> = {
  'very-poor': 'tierVeryPoor',
  poor: 'tierPoor',
  fair: 'tierFair',
  good: 'tierGood',
  excellent: 'tierExcellent',
  superior: 'tierSuperior',
};

const RACE_LABEL_KEY: Record<RaceDistanceId, string> = {
  '5k': 'race5k',
  '10k': 'race10k',
  half: 'raceHalf',
  marathon: 'raceMarathon',
};

const ZONE_LABEL_KEY: Record<TrainingZoneId, string> = {
  easy: 'zoneEasy',
  aerobic: 'zoneAerobic',
  threshold: 'zoneThreshold',
  interval: 'zoneInterval',
  repetition: 'zoneRepetition',
};

const ZONE_DESC_KEY: Record<TrainingZoneId, string> = {
  easy: 'zoneEasyDesc',
  aerobic: 'zoneAerobicDesc',
  threshold: 'zoneThresholdDesc',
  interval: 'zoneIntervalDesc',
  repetition: 'zoneRepetitionDesc',
};

const ZONE_COLORS: Record<TrainingZoneId, string> = {
  easy: '#16a34a',
  aerobic: '#0284c7',
  threshold: '#ca8a04',
  interval: '#ea580c',
  repetition: '#dc2626',
};

const FIELD_LABEL_KEY: Record<ValidationIssue['field'], string> = {
  age: 'fieldAge',
  cooperDistanceMeters: 'fieldCooperDistance',
  run15Time: 'fieldRun15Time',
  weightKg: 'fieldWeight',
  rockportTime: 'fieldRockportTime',
  rockportHrBpm: 'fieldRockportHr',
  measuredHrMax: 'fieldMeasuredHrMax',
  hrRest: 'fieldHrRest',
  vo2Range: 'fieldVo2Range',
};

function interpolate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => String(vars[key] ?? ''));
}

function parseFinite(raw: string): number {
  const trimmed = raw.trim().replace(',', '.');
  if (!trimmed) return Number.NaN;
  return Number(trimmed);
}

function fmtNum(lang: AppProps['lang'], value: number, digits = 1): string {
  return formatNumber(lang, value, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function fmtInt(lang: AppProps['lang'], value: number): string {
  return formatNumber(lang, Math.round(value), { maximumFractionDigits: 0 });
}

function Vo2GaugeSvg({
  result,
  ui,
  lang,
}: {
  result: Vo2Result;
  ui: Record<string, string>;
  lang: AppProps['lang'];
}) {
  const { normSet } = result.classification;
  const width = 560;
  const height = 104;
  const padX = 24;
  const barY = 38;
  const barH = 22;
  const barW = width - padX * 2;
  const range = Math.max(1, normSet.chartMax - normSet.chartMin);
  const toX = (val: number) => {
    const clamped = Math.max(normSet.chartMin, Math.min(normSet.chartMax, val));
    return padX + ((clamped - normSet.chartMin) / range) * barW;
  };
  const markerX = toX(result.vo2Max);

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={ui.gaugeAriaLabel}
      style={{
        width: '100%',
        height: 'auto',
        display: 'block',
        direction: 'ltr',
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      {normSet.bands.map((band, idx) => {
        const x1 = toX(band.min);
        const x2 = toX(band.max);
        const segW = Math.max(0, x2 - x1);
        const isFirst = idx === 0;
        const isLast = idx === normSet.bands.length - 1;
        return (
          <g key={band.tier}>
            <rect
              x={x1}
              y={barY}
              width={segW}
              height={barH}
              rx={isFirst || isLast ? 6 : 0}
              fill={TIER_COLORS[band.tier]}
              opacity={band.tier === result.classification.tier ? 1 : 0.72}
            />
            {idx > 0 && (
              <line
                x1={x1}
                y1={barY}
                x2={x1}
                y2={barY + barH + 5}
                stroke="currentColor"
                strokeOpacity={0.35}
                strokeWidth={1}
              />
            )}
            {idx > 0 && (
              <text
                x={x1}
                y={barY + barH + 20}
                textAnchor="middle"
                fontSize={11}
                fill="currentColor"
                fillOpacity={0.78}
              >
                {fmtNum(lang, band.min, 1)}
              </text>
            )}
          </g>
        );
      })}
      <text
        x={padX}
        y={barY + barH + 20}
        textAnchor="start"
        fontSize={10}
        fill="currentColor"
        fillOpacity={0.55}
      >
        {fmtInt(lang, normSet.chartMin)}
      </text>
      <text
        x={width - padX}
        y={barY + barH + 20}
        textAnchor="end"
        fontSize={10}
        fill="currentColor"
        fillOpacity={0.55}
      >
        {fmtInt(lang, normSet.chartMax)}
      </text>
      {/* Score marker */}
      <g>
        <line
          x1={markerX}
          y1={24}
          x2={markerX}
          y2={barY + barH + 4}
          stroke="#111827"
          strokeWidth={3}
          strokeLinecap="round"
        />
        <polygon
          points={`${markerX - 6},22 ${markerX + 6},22 ${markerX},31`}
          fill="#111827"
        />
        <rect
          x={Math.max(4, Math.min(width - 68, markerX - 32))}
          y={2}
          width={64}
          height={20}
          rx={10}
          fill="#111827"
        />
        <text
          x={Math.max(36, Math.min(width - 36, markerX))}
          y={16}
          textAnchor="middle"
          fontSize={11.5}
          fontWeight={700}
          fill="#ffffff"
        >
          {fmtNum(lang, result.vo2Max, 1)}
        </text>
      </g>
    </svg>
  );
}

function AgeBandChartSvg({
  result,
  sex,
  ui,
  lang,
}: {
  result: Vo2Result;
  sex: Sex;
  ui: Record<string, string>;
  lang: AppProps['lang'];
}) {
  const width = 560;
  const height = 228;
  const padL = 40;
  const padR = 16;
  const padT = 18;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const yMin = 10;
  const yMax = sex === 'male' ? 64 : 52;
  const yToPx = (val: number) => {
    const clamped = Math.max(yMin, Math.min(yMax, val));
    return padT + plotH - ((clamped - yMin) / (yMax - yMin)) * plotH;
  };

  const slotW = plotW / AGE_BAND_ORDER.length;
  const barW = Math.min(54, slotW * 0.56);
  const ticks: number[] = [];
  for (let t = yMin; t <= yMax; t += 10) ticks.push(t);

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={ui.ageChartAriaLabel}
      style={{
        width: '100%',
        height: 'auto',
        display: 'block',
        direction: 'ltr',
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      {ticks.map((tick) => {
        const y = yToPx(tick);
        return (
          <g key={tick}>
            <line
              x1={padL}
              y1={y}
              x2={width - padR}
              y2={y}
              stroke="currentColor"
              strokeOpacity={0.12}
              strokeDasharray="3 3"
            />
            <text
              x={padL - 8}
              y={y + 4}
              textAnchor="end"
              fontSize={10.5}
              fill="currentColor"
              fillOpacity={0.65}
            >
              {tick}
            </text>
          </g>
        );
      })}

      {AGE_BAND_ORDER.map((bandId, idx) => {
        const norm = getNormSet(sex, bandId);
        const cx = padL + slotW * idx + slotW / 2;
        const x = cx - barW / 2;
        const isCurrent = bandId === result.classification.ageBand;

        return (
          <g key={bandId}>
            {norm.bands.map((seg) => {
              const segMin = Math.max(yMin, seg.min);
              const segMax = Math.min(yMax, seg.tier === 'superior' ? yMax : seg.max);
              if (segMax <= segMin) return null;
              const yTop = yToPx(segMax);
              const yBot = yToPx(segMin);
              return (
                <rect
                  key={seg.tier}
                  x={x}
                  y={yTop}
                  width={barW}
                  height={Math.max(1, yBot - yTop)}
                  fill={TIER_COLORS[seg.tier]}
                  opacity={isCurrent ? 0.96 : 0.48}
                />
              );
            })}
            {isCurrent && (
              <rect
                x={x - 2}
                y={yToPx(yMax) - 2}
                width={barW + 4}
                height={yToPx(yMin) - yToPx(yMax) + 4}
                rx={4}
                fill="none"
                stroke="#111827"
                strokeWidth={2}
              />
            )}
            <text
              x={cx}
              y={height - 12}
              textAnchor="middle"
              fontSize={11.5}
              fontWeight={isCurrent ? 700 : 500}
              fill="currentColor"
              fillOpacity={isCurrent ? 1 : 0.72}
            >
              {bandId}
            </text>
            {isCurrent && (
              <g>
                <circle
                  cx={cx}
                  cy={yToPx(result.vo2Max)}
                  r={7}
                  fill="#111827"
                  stroke="#ffffff"
                  strokeWidth={2.5}
                />
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const baseId = useId();
  const dir = getLocale(lang).dir;

  const [protocol, setProtocol] = useState<ProtocolId>(DEFAULT_INPUT.protocol);
  const [unitSystem, setUnitSystem] = useState<UnitSystem>(DEFAULT_INPUT.unitSystem);
  const [sex, setSex] = useState<Sex>(DEFAULT_INPUT.sex);
  const [ageRaw, setAgeRaw] = useState<string>(String(DEFAULT_INPUT.age));
  const [cooperRaw, setCooperRaw] = useState<string>(String(DEFAULT_INPUT.cooperDistanceMeters));
  const [run15MinRaw, setRun15MinRaw] = useState<string>(String(DEFAULT_INPUT.run15Minutes));
  const [run15SecRaw, setRun15SecRaw] = useState<string>(String(DEFAULT_INPUT.run15Seconds));
  const [weightRaw, setWeightRaw] = useState<string>(String(DEFAULT_INPUT.weightKg));
  const [rockportMinRaw, setRockportMinRaw] = useState<string>(String(DEFAULT_INPUT.rockportMinutes));
  const [rockportSecRaw, setRockportSecRaw] = useState<string>(String(DEFAULT_INPUT.rockportSeconds));
  const [rockportHrRaw, setRockportHrRaw] = useState<string>(String(DEFAULT_INPUT.rockportHrBpm));
  const [hrMaxMode, setHrMaxMode] = useState<HrMaxMode>(DEFAULT_INPUT.hrMaxMode);
  const [measuredHrMaxRaw, setMeasuredHrMaxRaw] = useState<string>(String(DEFAULT_INPUT.measuredHrMax));
  const [hrRestRaw, setHrRestRaw] = useState<string>(String(DEFAULT_INPUT.hrRest));

  const handleUnitChange = (nextUnit: UnitSystem) => {
    if (nextUnit === unitSystem) return;
    const cVal = parseFinite(cooperRaw);
    if (Number.isFinite(cVal)) {
      if (nextUnit === 'imperial') {
        setCooperRaw(String(roundTo(metersToMiles(cVal), 2)));
      } else {
        setCooperRaw(String(Math.round(milesToMeters(cVal))));
      }
    }
    const wVal = parseFinite(weightRaw);
    if (Number.isFinite(wVal)) {
      if (nextUnit === 'imperial') {
        setWeightRaw(String(roundTo(kgToLb(wVal), 1)));
      } else {
        setWeightRaw(String(roundTo(lbToKg(wVal), 1)));
      }
    }
    setUnitSystem(nextUnit);
  };

  const handleReset = () => {
    setProtocol(DEFAULT_INPUT.protocol);
    setUnitSystem(DEFAULT_INPUT.unitSystem);
    setSex(DEFAULT_INPUT.sex);
    setAgeRaw(String(DEFAULT_INPUT.age));
    setCooperRaw(String(DEFAULT_INPUT.cooperDistanceMeters));
    setRun15MinRaw(String(DEFAULT_INPUT.run15Minutes));
    setRun15SecRaw(String(DEFAULT_INPUT.run15Seconds));
    setWeightRaw(String(DEFAULT_INPUT.weightKg));
    setRockportMinRaw(String(DEFAULT_INPUT.rockportMinutes));
    setRockportSecRaw(String(DEFAULT_INPUT.rockportSeconds));
    setRockportHrRaw(String(DEFAULT_INPUT.rockportHrBpm));
    setHrMaxMode(DEFAULT_INPUT.hrMaxMode);
    setMeasuredHrMaxRaw(String(DEFAULT_INPUT.measuredHrMax));
    setHrRestRaw(String(DEFAULT_INPUT.hrRest));
  };

  const outcome = useMemo(() => {
    const rawCooper = parseFinite(cooperRaw);
    const cooperDistanceMeters = Number.isFinite(rawCooper)
      ? unitSystem === 'imperial'
        ? milesToMeters(rawCooper)
        : rawCooper
      : Number.NaN;

    const rawWeight = parseFinite(weightRaw);
    const weightKg = Number.isFinite(rawWeight)
      ? unitSystem === 'imperial'
        ? lbToKg(rawWeight)
        : rawWeight
      : Number.NaN;

    return validateAndCompute({
      protocol,
      unitSystem,
      sex,
      age: parseFinite(ageRaw),
      cooperDistanceMeters,
      run15Minutes: parseFinite(run15MinRaw),
      run15Seconds: parseFinite(run15SecRaw),
      weightKg,
      rockportMinutes: parseFinite(rockportMinRaw),
      rockportSeconds: parseFinite(rockportSecRaw),
      rockportHrBpm: parseFinite(rockportHrRaw),
      hrMaxMode,
      measuredHrMax: parseFinite(measuredHrMaxRaw),
      hrRest: parseFinite(hrRestRaw),
    });
  }, [
    protocol,
    unitSystem,
    sex,
    ageRaw,
    cooperRaw,
    run15MinRaw,
    run15SecRaw,
    weightRaw,
    rockportMinRaw,
    rockportSecRaw,
    rockportHrRaw,
    hrMaxMode,
    measuredHrMaxRaw,
    hrRestRaw,
  ]);

  const paceUnit = unitSystem === 'metric' ? ui.paceUnitKm : ui.paceUnitMi;

  const formatIssue = (issue: ValidationIssue): string => {
    const fieldName = ui[FIELD_LABEL_KEY[issue.field]];
    if (issue.code === 'invalidNumber') {
      return `${fieldName}: ${ui.errInvalidNumber}`;
    }
    if (issue.code === 'hrRestMustBeLower') {
      return ui.errHrRestMustBeLower;
    }
    if (issue.code === 'vo2OutOfRange') {
      return interpolate(ui.errVo2OutOfRange, {
        min: issue.min ?? BOUNDS.vo2Plausible.min,
        max: issue.max ?? BOUNDS.vo2Plausible.max,
      });
    }
    let minVal = issue.min ?? 0;
    let maxVal = issue.max ?? 0;
    if (issue.field === 'cooperDistanceMeters' && unitSystem === 'imperial') {
      minVal = roundTo(metersToMiles(minVal), 2);
      maxVal = roundTo(metersToMiles(maxVal), 2);
    } else if (issue.field === 'weightKg' && unitSystem === 'imperial') {
      minVal = Math.round(kgToLb(minVal));
      maxVal = Math.round(kgToLb(maxVal));
    }
    return `${fieldName}: ${interpolate(ui.errOutOfRange, {
      min: fmtNum(lang, minVal, Number.isInteger(minVal) ? 0 : 2),
      max: fmtNum(lang, maxVal, Number.isInteger(maxVal) ? 0 : 2),
    })}`;
  };

  const exportTexts = useMemo(() => {
    if (!outcome.ok) return { summary: '', csv: '' };
    const r = outcome.result;
    const labels = {
      protocolName: ui[PROTOCOL_LABEL_KEY[r.protocol]],
      tierName: ui[TIER_LABEL_KEY[r.classification.tier]],
      sexName: sex === 'male' ? ui.sexMale : ui.sexFemale,
      summaryTitle: ui.summaryTitle,
      vo2Label: ui.estimatedVo2Label,
      unitVo2: ui.vo2Unit,
      tierLabel: ui.fitnessTierLabel,
      percentileLabel: ui.percentileLabel,
      fitnessAgeLabel: ui.fitnessAgeLabel,
      ageBandLabel: ui.ageGroupLabel,
      raceHeading: ui.racesHeading,
      zoneHeading: ui.zonesHeading,
      distanceNames: {
        '5k': ui.race5k,
        '10k': ui.race10k,
        half: ui.raceHalf,
        marathon: ui.raceMarathon,
      } satisfies Record<RaceDistanceId, string>,
      zoneNames: {
        easy: ui.zoneEasy,
        aerobic: ui.zoneAerobic,
        threshold: ui.zoneThreshold,
        interval: ui.zoneInterval,
        repetition: ui.zoneRepetition,
      } satisfies Record<TrainingZoneId, string>,
      paceUnit,
      disclaimer: ui.disclaimerText,
      colSection: ui.csvColSection,
      colMetric: ui.csvColMetric,
      colValue: ui.csvColValue,
      colDetail: ui.csvColDetail,
    };
    return {
      summary: buildTextSummary(r, unitSystem, labels),
      csv: buildCsvExport(r, unitSystem, labels),
    };
  }, [outcome, sex, ui, unitSystem, paceUnit]);

  const parsedAge = parseFinite(ageRaw);
  const previewTanaka =
    Number.isFinite(parsedAge) && parsedAge >= BOUNDS.age.min && parsedAge <= BOUNDS.age.max
      ? roundTo(tanakaHrMax(parsedAge), 1)
      : null;

  const currentNormAgeBand: AgeBandId = outcome.ok ? outcome.result.classification.ageBand : '30-39';

  return (
    <div className="stack" dir={dir}>
      {/* Protocol tabs & unit switcher */}
      <div className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem', justifyContent: 'space-between' }}>
          <div className="row" style={{ gap: '0.5rem', alignItems: 'center' }}>
            <IconActivity size={18} aria-hidden="true" />
            <strong>{ui.protocolsLabel}</strong>
          </div>
          <div className="row" style={{ gap: '0.4rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <IconArrowsExchange size={16} aria-hidden="true" />
            <span className="meta">{ui.unitLabel}:</span>
            <button
              type="button"
              className={`btn${unitSystem === 'metric' ? ' primary' : ''}`}
              aria-pressed={unitSystem === 'metric'}
              onClick={() => handleUnitChange('metric')}
            >
              {ui.unitMetric}
            </button>
            <button
              type="button"
              className={`btn${unitSystem === 'imperial' ? ' primary' : ''}`}
              aria-pressed={unitSystem === 'imperial'}
              onClick={() => handleUnitChange('imperial')}
            >
              {ui.unitImperial}
            </button>
          </div>
        </div>

        <div
          role="tablist"
          aria-label={ui.protocolsLabel}
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
            gap: '0.5rem',
          }}
        >
          {PROTOCOL_ORDER.map((id) => {
            const active = protocol === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`btn${active ? ' primary' : ''}`}
                style={{ justifyContent: 'center', textAlign: 'center' }}
                onClick={() => setProtocol(id)}
              >
                {ui[PROTOCOL_LABEL_KEY[id]]}
              </button>
            );
          })}
        </div>

        <div className="meta" style={{ display: 'flex', gap: '0.45rem', alignItems: 'flex-start' }}>
          <IconInfoCircle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: '0.15rem' }} />
          <span>{ui[PROTOCOL_HINT_KEY[protocol]]}</span>
        </div>
      </div>

      {/* Main split layout: Inputs | Results */}
      <div className="split">
        {/* Input Panel */}
        <section className="panel stack" aria-label={ui.inputsHeading}>
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
            <div className="row" style={{ gap: '0.45rem', alignItems: 'center' }}>
              <IconAdjustments size={18} aria-hidden="true" />
              <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.profileHeading}</h2>
            </div>
            <button type="button" className="btn" onClick={handleReset}>
              <IconRefresh size={16} aria-hidden="true" />
              {ui.resetBtn}
            </button>
          </div>

          <div className="pair">
            <div className="stack" style={{ gap: '0.35rem' }}>
              <span className="meta">{ui.sexLabel}</span>
              <div className="row" style={{ gap: '0.4rem' }}>
                <button
                  type="button"
                  className={`btn${sex === 'male' ? ' primary' : ''}`}
                  aria-pressed={sex === 'male'}
                  onClick={() => setSex('male')}
                  style={{ flex: 1, justifyContent: 'center' }}
                >
                  {ui.sexMale}
                </button>
                <button
                  type="button"
                  className={`btn${sex === 'female' ? ' primary' : ''}`}
                  aria-pressed={sex === 'female'}
                  onClick={() => setSex('female')}
                  style={{ flex: 1, justifyContent: 'center' }}
                >
                  {ui.sexFemale}
                </button>
              </div>
            </div>

            <label htmlFor={`${baseId}-age`}>
              <span>
                {ui.ageLabel} ({ui.ageUnit})
              </span>
              <input
                id={`${baseId}-age`}
                type="number"
                inputMode="numeric"
                min={BOUNDS.age.min}
                max={BOUNDS.age.max}
                step={1}
                value={ageRaw}
                onChange={(e) => setAgeRaw(e.target.value)}
                dir="ltr"
              />
            </label>
          </div>

          <hr style={{ border: 0, borderTop: '1px solid var(--border, #e5e7eb)', margin: '0.25rem 0' }} />

          <div className="row" style={{ gap: '0.45rem', alignItems: 'center' }}>
            <IconCalculator size={18} aria-hidden="true" />
            <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.inputsHeading}</h2>
          </div>

          {protocol === 'cooper' && (
            <label htmlFor={`${baseId}-cooper`}>
              <span>
                {ui.distanceLabel} ({unitSystem === 'metric' ? ui.distanceUnitMeters : ui.distanceUnitMiles})
              </span>
              <input
                id={`${baseId}-cooper`}
                type="number"
                inputMode="decimal"
                step={unitSystem === 'metric' ? 50 : 0.05}
                value={cooperRaw}
                onChange={(e) => setCooperRaw(e.target.value)}
                dir="ltr"
              />
            </label>
          )}

          {protocol === 'run15' && (
            <div className="stack" style={{ gap: '0.4rem' }}>
              <span className="meta">{ui.run15TimeLabel}</span>
              <div className="pair">
                <label htmlFor={`${baseId}-r15m`}>
                  <span>{ui.minutesLabel}</span>
                  <input
                    id={`${baseId}-r15m`}
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={30}
                    step={1}
                    value={run15MinRaw}
                    onChange={(e) => setRun15MinRaw(e.target.value)}
                    dir="ltr"
                  />
                </label>
                <label htmlFor={`${baseId}-r15s`}>
                  <span>{ui.secondsLabel}</span>
                  <input
                    id={`${baseId}-r15s`}
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={59}
                    step={1}
                    value={run15SecRaw}
                    onChange={(e) => setRun15SecRaw(e.target.value)}
                    dir="ltr"
                  />
                </label>
              </div>
            </div>
          )}

          {protocol === 'rockport' && (
            <div className="stack" style={{ gap: '0.75rem' }}>
              <div className="pair">
                <label htmlFor={`${baseId}-weight`}>
                  <span>
                    {ui.weightLabel} ({unitSystem === 'metric' ? ui.weightUnitKg : ui.weightUnitLb})
                  </span>
                  <input
                    id={`${baseId}-weight`}
                    type="number"
                    inputMode="decimal"
                    step={unitSystem === 'metric' ? 0.5 : 1}
                    value={weightRaw}
                    onChange={(e) => setWeightRaw(e.target.value)}
                    dir="ltr"
                  />
                </label>
                <label htmlFor={`${baseId}-rock-hr`}>
                  <span>
                    {ui.rockportHrLabel} ({ui.bpmUnit})
                  </span>
                  <input
                    id={`${baseId}-rock-hr`}
                    type="number"
                    inputMode="numeric"
                    min={BOUNDS.rockportHrBpm.min}
                    max={BOUNDS.rockportHrBpm.max}
                    step={1}
                    value={rockportHrRaw}
                    onChange={(e) => setRockportHrRaw(e.target.value)}
                    dir="ltr"
                  />
                </label>
              </div>

              <div className="stack" style={{ gap: '0.4rem' }}>
                <span className="meta">{ui.rockportTimeLabel}</span>
                <div className="pair">
                  <label htmlFor={`${baseId}-rock-m`}>
                    <span>{ui.minutesLabel}</span>
                    <input
                      id={`${baseId}-rock-m`}
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={35}
                      step={1}
                      value={rockportMinRaw}
                      onChange={(e) => setRockportMinRaw(e.target.value)}
                      dir="ltr"
                    />
                  </label>
                  <label htmlFor={`${baseId}-rock-s`}>
                    <span>{ui.secondsLabel}</span>
                    <input
                      id={`${baseId}-rock-s`}
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={59}
                      step={1}
                      value={rockportSecRaw}
                      onChange={(e) => setRockportSecRaw(e.target.value)}
                      dir="ltr"
                    />
                  </label>
                </div>
              </div>
            </div>
          )}

          {protocol === 'hr-ratio' && (
            <div className="stack" style={{ gap: '0.75rem' }}>
              <label htmlFor={`${baseId}-hrmode`}>
                <span>{ui.hrMaxModeLabel}</span>
                <select
                  id={`${baseId}-hrmode`}
                  value={hrMaxMode}
                  onChange={(e) => setHrMaxMode(e.target.value as HrMaxMode)}
                >
                  <option value="tanaka">{ui.hrMaxTanaka}</option>
                  <option value="measured">{ui.hrMaxMeasured}</option>
                </select>
              </label>

              <div className="pair">
                {hrMaxMode === 'measured' ? (
                  <label htmlFor={`${baseId}-hrmax`}>
                    <span>
                      {ui.measuredHrMaxLabel} ({ui.bpmUnit})
                    </span>
                    <input
                      id={`${baseId}-hrmax`}
                      type="number"
                      inputMode="numeric"
                      min={BOUNDS.measuredHrMax.min}
                      max={BOUNDS.measuredHrMax.max}
                      step={1}
                      value={measuredHrMaxRaw}
                      onChange={(e) => setMeasuredHrMaxRaw(e.target.value)}
                      dir="ltr"
                    />
                  </label>
                ) : (
                  <div className="stat" style={{ justifyContent: 'center' }}>
                    <span className="meta">{ui.estimatedHrMaxNote}</span>
                    <strong dir="ltr">
                      {previewTanaka !== null ? `${fmtNum(lang, previewTanaka, 1)} ${ui.bpmUnit}` : '—'}
                    </strong>
                  </div>
                )}

                <label htmlFor={`${baseId}-hrrest`}>
                  <span>
                    {ui.hrRestLabel} ({ui.bpmUnit})
                  </span>
                  <input
                    id={`${baseId}-hrrest`}
                    type="number"
                    inputMode="numeric"
                    min={BOUNDS.hrRest.min}
                    max={BOUNDS.hrRest.max}
                    step={1}
                    value={hrRestRaw}
                    onChange={(e) => setHrRestRaw(e.target.value)}
                    dir="ltr"
                  />
                </label>
              </div>
            </div>
          )}

          {/* Equation reference box */}
          <div className="stack" style={{ gap: '0.25rem', marginTop: '0.25rem' }}>
            <span className="meta">{ui.formulaLabel}</span>
            <code className="output" dir="ltr" style={{ fontSize: '0.84rem', overflowWrap: 'anywhere' }}>
              {ui[PROTOCOL_FORMULA_KEY[protocol]]}
            </code>
          </div>

          {!outcome.ok && (
            <div
              role="alert"
              className="panel stack"
              style={{
                borderColor: '#dc2626',
                background: 'rgba(220, 38, 38, 0.06)',
                gap: '0.35rem',
              }}
            >
              <div className="row" style={{ gap: '0.45rem', alignItems: 'center', color: '#b91c1c' }}>
                <IconAlertTriangle size={18} aria-hidden="true" />
                <strong>{ui.errorHeading}</strong>
              </div>
              <ul style={{ margin: 0, paddingInlineStart: '1.2rem' }}>
                {outcome.issues.map((issue, idx) => (
                  <li key={`${issue.field}-${issue.code}-${idx}`}>{formatIssue(issue)}</li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {/* Results Panel */}
        <section className="panel stack" aria-label={ui.resultHeading}>
          <div className="row" style={{ gap: '0.45rem', alignItems: 'center' }}>
            <IconSparkles size={18} aria-hidden="true" />
            <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.resultHeading}</h2>
          </div>

          {outcome.ok ? (
            <>
              {/* Hero score + tier badge */}
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'baseline',
                  justifyContent: 'space-between',
                  gap: '0.75rem',
                }}
              >
                <div>
                  <div className="meta">{ui.estimatedVo2Label}</div>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.45rem' }}>
                    <strong
                      dir="ltr"
                      style={{
                        fontSize: '2.5rem',
                        lineHeight: 1.05,
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {fmtNum(lang, outcome.result.vo2Max, 1)}
                    </strong>
                    <span className="meta">{ui.vo2Unit}</span>
                  </div>
                </div>
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    padding: '0.35rem 0.85rem',
                    borderRadius: '999px',
                    background: TIER_COLORS[outcome.result.classification.tier],
                    color: '#ffffff',
                    fontWeight: 700,
                    fontSize: '0.95rem',
                  }}
                >
                  <IconStar size={16} aria-hidden="true" />
                  <span>{ui[TIER_LABEL_KEY[outcome.result.classification.tier]]}</span>
                </div>
              </div>

              {/* Next tier hint */}
              <div className="meta" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <IconCircleCheck size={16} aria-hidden="true" />
                <span>
                  {outcome.result.classification.nextTier &&
                  outcome.result.classification.deltaToNextTier !== null
                    ? interpolate(ui.nextTierNote, {
                        delta: fmtNum(lang, outcome.result.classification.deltaToNextTier, 1),
                        tier: ui[TIER_LABEL_KEY[outcome.result.classification.nextTier]],
                      })
                    : ui.topTierNote}
                </span>
              </div>

              {/* Secondary KPI grid */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(125px, 1fr))',
                  gap: '0.6rem',
                }}
              >
                <div className="stat">
                  <span className="meta">{ui.percentileLabel}</span>
                  <strong dir="ltr">
                    {formatPercent(lang, outcome.result.classification.percentile / 100)}
                  </strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.fitnessAgeLabel}</span>
                  <strong dir="ltr">
                    {outcome.result.classification.fitnessAgeBound === 'low'
                      ? interpolate(ui.fitnessAgeBelow, {
                          age: fmtInt(lang, outcome.result.classification.fitnessAge),
                        })
                      : outcome.result.classification.fitnessAgeBound === 'high'
                        ? interpolate(ui.fitnessAgeAbove, {
                            age: fmtInt(lang, outcome.result.classification.fitnessAge),
                          })
                        : `${fmtInt(lang, outcome.result.classification.fitnessAge)} ${ui.ageUnit}`}
                  </strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.ageGroupLabel}</span>
                  <strong dir="ltr">
                    {sex === 'male' ? ui.sexMale : ui.sexFemale} · {outcome.result.classification.ageBand}
                  </strong>
                </div>
                {outcome.result.effectiveHrMax !== null && outcome.result.hrReserve !== null && (
                  <>
                    <div className="stat">
                      <span className="meta">{ui.hrMaxStatLabel}</span>
                      <strong dir="ltr">
                        {fmtNum(lang, outcome.result.effectiveHrMax, 1)} {ui.bpmUnit}
                      </strong>
                    </div>
                    <div className="stat">
                      <span className="meta">{ui.hrReserveStatLabel}</span>
                      <strong dir="ltr">
                        {fmtNum(lang, outcome.result.hrReserve, 1)} {ui.bpmUnit}
                      </strong>
                    </div>
                  </>
                )}
              </div>

              {/* Gauge SVG */}
              <div className="stack" style={{ gap: '0.35rem', marginTop: '0.25rem' }}>
                <strong style={{ fontSize: '0.92rem' }}>{ui.gaugeHeading}</strong>
                <Vo2GaugeSvg result={outcome.result} ui={ui} lang={lang} />
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '0.5rem 0.9rem',
                    fontSize: '0.8rem',
                  }}
                >
                  {TIER_ORDER.map((tier) => (
                    <span
                      key={tier}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                    >
                      <span
                        aria-hidden="true"
                        style={{
                          width: 10,
                          height: 10,
                          borderRadius: 3,
                          background: TIER_COLORS[tier],
                          display: 'inline-block',
                        }}
                      />
                      <span>{ui[TIER_LABEL_KEY[tier]]}</span>
                    </span>
                  ))}
                </div>
              </div>

              {/* Contextual warnings */}
              {outcome.result.warnings.length > 0 && (
                <div
                  className="stack"
                  style={{
                    gap: '0.3rem',
                    padding: '0.65rem 0.85rem',
                    borderRadius: '8px',
                    background: 'rgba(202, 138, 4, 0.1)',
                    border: '1px solid rgba(202, 138, 4, 0.35)',
                    fontSize: '0.88rem',
                  }}
                >
                  {outcome.result.warnings.map((w) => (
                    <div key={w} className="row" style={{ gap: '0.4rem', alignItems: 'flex-start' }}>
                      <IconInfoCircle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: '0.15rem' }} />
                      <span>{w === 'ageUnder20' ? ui.warnAgeUnder20 : ui.warnHrRatioNote}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Export actions */}
              <div className="actions" style={{ marginTop: '0.25rem' }}>
                <Copy text={exportTexts.summary} common={common}>
                  {ui.copySummary}
                </Copy>
                <Download
                  common={common}
                  text={exportTexts.csv}
                  name="vo2-max-estimate.csv"
                  type="text/csv"
                />
              </div>
            </>
          ) : (
            <p className="meta">{ui.errorHeading}</p>
          )}
        </section>
      </div>

      {/* Charts + Race Predictions + Pace Zones */}
      {outcome.ok && (
        <>
          <div className="split">
            {/* Race predictions */}
            <section className="panel stack" aria-label={ui.racesHeading}>
              <div className="row" style={{ gap: '0.45rem', alignItems: 'center' }}>
                <IconClock size={18} aria-hidden="true" />
                <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.racesHeading}</h2>
              </div>
              <p className="meta" style={{ margin: 0 }}>
                {ui.racesSub}
              </p>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.raceColDistance}</th>
                      <th>{ui.raceColTime}</th>
                      <th>{ui.raceColPace}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {outcome.result.racePredictions.map((race) => {
                      const paceSec =
                        unitSystem === 'metric' ? race.pacePerKmSeconds : race.pacePerMileSeconds;
                      return (
                        <tr key={race.id}>
                          <td>
                            <strong>{ui[RACE_LABEL_KEY[race.id]]}</strong>
                          </td>
                          <td dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                            <strong>{formatDuration(race.timeSeconds)}</strong>
                          </td>
                          <td dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                            {formatPace(paceSec)} {paceUnit}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Age-band comparison chart */}
            <section className="panel stack" aria-label={ui.ageChartHeading}>
              <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem' }}>
                <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.ageChartHeading}</h2>
                <span
                  className="meta"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                >
                  <span
                    aria-hidden="true"
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: '50%',
                      background: '#111827',
                      display: 'inline-block',
                    }}
                  />
                  {ui.yourScoreLabel}:{' '}
                  <strong dir="ltr">{fmtNum(lang, outcome.result.vo2Max, 1)}</strong>
                </span>
              </div>
              <AgeBandChartSvg result={outcome.result} sex={sex} ui={ui} lang={lang} />
              <p className="meta" style={{ margin: 0 }}>
                {ui.ageChartNote}
              </p>
            </section>
          </div>

          {/* Training Pace Zones */}
          <section className="panel stack" aria-label={ui.zonesHeading}>
            <div className="row" style={{ gap: '0.45rem', alignItems: 'center' }}>
              <IconActivity size={18} aria-hidden="true" />
              <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.zonesHeading}</h2>
            </div>
            <p className="meta" style={{ margin: 0 }}>
              {ui.zonesSub}
            </p>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.zoneColName}</th>
                    <th>{ui.zoneColIntensity}</th>
                    <th>{ui.zoneColPace}</th>
                    <th>{ui.zoneColPurpose}</th>
                  </tr>
                </thead>
                <tbody>
                  {outcome.result.trainingZones.map((zone) => {
                    const fast =
                      unitSystem === 'metric'
                        ? zone.fastPacePerKmSeconds
                        : zone.fastPacePerMileSeconds;
                    const slow =
                      unitSystem === 'metric'
                        ? zone.slowPacePerKmSeconds
                        : zone.slowPacePerMileSeconds;
                    return (
                      <tr key={zone.id}>
                        <td>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                            <span
                              aria-hidden="true"
                              style={{
                                width: 10,
                                height: 10,
                                borderRadius: 3,
                                background: ZONE_COLORS[zone.id],
                                display: 'inline-block',
                                flexShrink: 0,
                              }}
                            />
                            <strong>{ui[ZONE_LABEL_KEY[zone.id]]}</strong>
                          </span>
                        </td>
                        <td dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                          {formatPercent(lang, zone.minPct)} – {formatPercent(lang, zone.maxPct)}
                        </td>
                        <td dir="ltr" style={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                          <strong>
                            {formatPace(fast)} – {formatPace(slow)}
                          </strong>{' '}
                          <span className="meta">{paceUnit}</span>
                        </td>
                        <td>{ui[ZONE_DESC_KEY[zone.id]]}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {/* Reference Norms Table */}
      <section className="panel stack" aria-label={ui.normsHeading}>
        <h2 style={{ margin: 0, fontSize: '1.05rem' }}>
          {ui.normsHeading} — {sex === 'male' ? ui.sexMale : ui.sexFemale}
        </h2>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{ui.normsColAge}</th>
                {TIER_ORDER.map((tier) => (
                  <th key={tier}>{ui[TIER_LABEL_KEY[tier]]}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {AGE_BAND_ORDER.map((bandId) => {
                const norm = getNormSet(sex, bandId);
                const [poor, fair, good, excellent, superior] = norm.thresholds;
                const isActive = outcome.ok && bandId === currentNormAgeBand;
                return (
                  <tr
                    key={bandId}
                    style={
                      isActive
                        ? { background: 'rgba(2, 132, 199, 0.08)', fontWeight: 700 }
                        : undefined
                    }
                  >
                    <td dir="ltr">{bandId}</td>
                    <td dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      &lt; {fmtNum(lang, poor, 1)}
                    </td>
                    <td dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {fmtNum(lang, poor, 1)} – {fmtNum(lang, roundTo(fair - 0.1, 1), 1)}
                    </td>
                    <td dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {fmtNum(lang, fair, 1)} – {fmtNum(lang, roundTo(good - 0.1, 1), 1)}
                    </td>
                    <td dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {fmtNum(lang, good, 1)} – {fmtNum(lang, roundTo(excellent - 0.1, 1), 1)}
                    </td>
                    <td dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {fmtNum(lang, excellent, 1)} – {fmtNum(lang, roundTo(superior - 0.1, 1), 1)}
                    </td>
                    <td dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      ≥ {fmtNum(lang, superior, 1)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="meta" style={{ margin: 0 }}>
          {ui.normsSourceNote}
        </p>
      </section>

      {/* Non-medical educational disclaimer */}
      <aside
        className="panel stack"
        style={{ gap: '0.3rem', borderInlineStart: '3px solid #64748b' }}
      >
        <div className="row" style={{ gap: '0.4rem', alignItems: 'center' }}>
          <IconAlertTriangle size={16} aria-hidden="true" />
          <strong style={{ fontSize: '0.92rem' }}>{ui.disclaimerHeading}</strong>
        </div>
        <p className="meta" style={{ margin: 0 }}>
          {ui.disclaimerText}
        </p>
      </aside>
    </div>
  );
}
