import { useRef, useState } from 'react';
import {
  IconActivity,
  IconAdjustments,
  IconAlertTriangle,
  IconArrowRight,
  IconCalculator,
  IconChevronDown,
  IconChevronUp,
  IconCircleCheck,
  IconInfoCircle,
  IconRefresh,
  IconShieldCheck,
  IconSparkles,
  IconTable,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  buildSummaryText,
  calculateBodyFat,
  clamp,
  cmToIn,
  DEFAULT_INPUT,
  getAceColor,
  GOAL_RANGES,
  inToCm,
  kgToLb,
  lbToKg,
  LIMITS,
  PRESET_LIST,
  PRESET_PROFILES,
  type AceCategory,
  type BodyFatInput,
  type BodyFatResult,
  type PresetId,
  type Sex,
  type UnitSystem,
} from './bodyFat';

interface FormState {
  unit: UnitSystem;
  sex: Sex;
  age: string;
  height: string;
  weight: string;
  neck: string;
  waist: string;
  hip: string;
  targetBfPct: number;
}

interface CanonicalMeasures {
  heightCm: number | null;
  weightKg: number | null;
  neckCm: number | null;
  waistCm: number | null;
  hipCm: number | null;
}

function roundDec(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function parseRequiredNum(raw: string): number {
  const trimmed = raw.trim();
  if (trimmed === '') return Number.NaN;
  return Number(trimmed);
}

function fmtDec1(lang: AppProps['lang'], value: number): string {
  return formatNumber(lang, value, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

function fmtInt(lang: AppProps['lang'], value: number): string {
  return formatNumber(lang, value, { maximumFractionDigits: 0 });
}

function fmtPct1(lang: AppProps['lang'], valuePct: number): string {
  return formatNumber(lang, valuePct / 100, {
    style: 'percent',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

function fmtSignedDec1(lang: AppProps['lang'], value: number): string {
  const absFormatted = fmtDec1(lang, Math.abs(value));
  if (value > 0.05) return `+${absFormatted}`;
  if (value < -0.05) return `−${absFormatted}`;
  return absFormatted;
}

function fmtSignedPct1(lang: AppProps['lang'], valuePct: number): string {
  const absFormatted = fmtPct1(lang, Math.abs(valuePct));
  if (valuePct > 0.05) return `+${absFormatted}`;
  if (valuePct < -0.05) return `−${absFormatted}`;
  return absFormatted;
}

function toFormState(input: BodyFatInput, unit: UnitSystem): FormState {
  const convLen = (cm: number) =>
    unit === 'metric' ? String(roundDec(cm, 1)) : String(roundDec(cmToIn(cm), 1));
  const convWt = (kg: number) =>
    unit === 'metric' ? String(roundDec(kg, 1)) : String(roundDec(kgToLb(kg), 1));

  return {
    unit,
    sex: input.sex,
    age: String(Math.round(input.age)),
    height: convLen(input.heightCm),
    weight: convWt(input.weightKg),
    neck: convLen(input.neckCm),
    waist: convLen(input.waistCm),
    hip: input.hipCm === null ? convLen(input.sex === 'female' ? 96 : 98) : convLen(input.hipCm),
    targetBfPct: input.targetBfPct,
  };
}

function buildInputFromForm(form: FormState, canonical: CanonicalMeasures): BodyFatInput {
  const resolveLen = (raw: string, canon: number | null) => {
    if (canon !== null) return canon;
    const val = parseRequiredNum(raw);
    return form.unit === 'metric' ? val : inToCm(val);
  };
  const resolveWt = (raw: string, canon: number | null) => {
    if (canon !== null) return canon;
    const val = parseRequiredNum(raw);
    return form.unit === 'metric' ? val : lbToKg(val);
  };

  return {
    sex: form.sex,
    age: parseRequiredNum(form.age),
    heightCm: resolveLen(form.height, canonical.heightCm),
    weightKg: resolveWt(form.weight, canonical.weightKg),
    neckCm: resolveLen(form.neck, canonical.neckCm),
    waistCm: resolveLen(form.waist, canonical.waistCm),
    hipCm: form.sex === 'female' ? resolveLen(form.hip, canonical.hipCm) : null,
    targetBfPct: form.targetBfPct,
  };
}

function AceSpectrumGaugeSvg({
  data,
  ui,
  lang,
}: {
  data: BodyFatResult;
  ui: Record<string, string>;
  lang: AppProps['lang'];
}) {
  const width = 640;
  const height = 118;
  const padLeft = 24;
  const padRight = 24;
  const barW = width - padLeft - padRight;
  const barY = 50;
  const barH = 24;
  const bands = data.aceBands;
  const minVal = bands[0].min;
  const maxVal = bands[bands.length - 1].max;
  const span = maxVal - minVal;

  const xOf = (val: number) => {
    const clamped = clamp(val, minVal, maxVal);
    return padLeft + ((clamped - minVal) / span) * barW;
  };

  const markerX = xOf(data.navyBodyFatPct);
  const pillHalfW = 30;
  const pillX = clamp(markerX, padLeft + pillHalfW, width - padRight - pillHalfW);
  const markerColor = getAceColor(data.aceCategory);
  const ticks = Array.from(new Set([minVal, ...bands.map((b) => b.max)]));

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={ui.gaugeAriaLabel}
      style={{ width: '100%', height: 'auto', display: 'block' }}
    >
      {bands.map((band, idx) => {
        const segX = xOf(band.min);
        const segW = Math.max(0, xOf(band.max) - segX);
        const isHealthy = band.category === 'athletes' || band.category === 'fitness';
        return (
          <g key={band.category}>
            <rect
              x={segX}
              y={barY}
              width={segW}
              height={barH}
              fill={band.color}
              fillOpacity={isHealthy ? 0.88 : 0.68}
              stroke={isHealthy ? '#065f46' : '#ffffff'}
              strokeWidth={isHealthy ? 1.8 : 1}
              rx={idx === 0 || idx === bands.length - 1 ? 4 : 0}
            />
          </g>
        );
      })}

      {/* Tick marks and whole-percentage labels */}
      {ticks.map((tick, idx) => {
        const tx = xOf(tick);
        const isLast = idx === ticks.length - 1;
        const anchor = idx === 0 ? 'start' : isLast ? 'end' : 'middle';
        return (
          <g key={tick}>
            <line
              x1={tx}
              y1={barY + barH}
              x2={tx}
              y2={barY + barH + 7}
              stroke="currentColor"
              strokeOpacity={0.5}
              strokeWidth={1}
            />
            <text
              x={tx}
              y={96}
              textAnchor={anchor}
              fill="currentColor"
              fillOpacity={0.78}
              fontSize={11}
              fontWeight={idx > 0 && !isLast ? 600 : 400}
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {isLast ? `${formatPercent(lang, tick / 100)}+` : formatPercent(lang, tick / 100)}
            </text>
          </g>
        );
      })}

      {/* Needle and pill callout */}
      <line
        x1={markerX}
        y1={30}
        x2={markerX}
        y2={barY + barH + 3}
        stroke="#111827"
        strokeWidth={2.4}
      />
      <rect
        x={pillX - pillHalfW}
        y={7}
        width={pillHalfW * 2}
        height={23}
        rx={11.5}
        fill={markerColor}
      />
      <text
        x={pillX}
        y={22.5}
        textAnchor="middle"
        fill="#ffffff"
        fontSize={12}
        fontWeight={700}
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {fmtPct1(lang, data.navyBodyFatPct)}
      </text>
      <circle
        cx={markerX}
        cy={barY + barH / 2}
        r={6.5}
        fill={markerColor}
        stroke="#ffffff"
        strokeWidth={2}
      />
    </svg>
  );
}

function CompositionBarSvg({
  data,
  unit,
  ui,
  lang,
}: {
  data: BodyFatResult;
  unit: UnitSystem;
  ui: Record<string, string>;
  lang: AppProps['lang'];
}) {
  const width = 640;
  const height = 148;
  const labelW = 92;
  const rightPad = 94;
  const trackW = width - labelW - rightPad;
  const barH = 34;

  const weightUnit = unit === 'metric' ? ui.kgUnit : ui.lbUnit;
  const curTotal = unit === 'metric' ? data.weightKg : data.weightLb;
  const curLean = unit === 'metric' ? data.leanBodyMassKg : data.leanBodyMassLb;
  const curFat = unit === 'metric' ? data.fatMassKg : data.fatMassLb;

  const goalTotal = unit === 'metric' ? data.goal.targetWeightKg : data.goal.targetWeightLb;
  const goalLean = curLean;
  const goalFat = unit === 'metric' ? data.goal.targetFatMassKg : data.goal.targetFatMassLb;

  const maxTotal = Math.max(curTotal, goalTotal, 1);

  const rows = [
    {
      key: 'current',
      label: ui.compCurrentBar,
      y: 24,
      lean: curLean,
      fat: curFat,
      total: curTotal,
      bfPct: data.navyBodyFatPct,
    },
    {
      key: 'goal',
      label: ui.compGoalBar,
      y: 86,
      lean: goalLean,
      fat: goalFat,
      total: goalTotal,
      bfPct: data.goal.targetBfPct,
    },
  ];

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={ui.compositionAriaLabel}
      style={{ width: '100%', height: 'auto', display: 'block' }}
    >
      {rows.map((row) => {
        const leanW = (row.lean / maxTotal) * trackW;
        const fatW = Math.max(0, (row.fat / maxTotal) * trackW);
        const totalEndX = labelW + leanW + fatW;
        return (
          <g key={row.key}>
            <text
              x={labelW - 12}
              y={row.y + barH / 2 + 4}
              textAnchor="end"
              fill="currentColor"
              fontSize={12.5}
              fontWeight={600}
            >
              {row.label}
            </text>

            {/* Full track baseline */}
            <rect
              x={labelW}
              y={row.y}
              width={trackW}
              height={barH}
              rx={6}
              fill="currentColor"
              fillOpacity={0.07}
            />

            {/* Lean mass bar */}
            <rect
              x={labelW}
              y={row.y}
              width={leanW}
              height={barH}
              rx={6}
              fill="#0d9488"
              fillOpacity={row.key === 'goal' ? 0.96 : 0.85}
            />

            {/* Fat mass bar */}
            <rect
              x={labelW + leanW}
              y={row.y}
              width={fatW}
              height={barH}
              rx={4}
              fill="#f59e0b"
              fillOpacity={row.key === 'goal' ? 0.96 : 0.84}
            />

            {leanW >= 70 && (
              <text
                x={labelW + leanW / 2}
                y={row.y + barH / 2 + 4}
                textAnchor="middle"
                fill="#ffffff"
                fontSize={11.5}
                fontWeight={700}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {`${fmtDec1(lang, row.lean)} ${weightUnit}`}
              </text>
            )}

            {fatW >= 54 && (
              <text
                x={labelW + leanW + fatW / 2}
                y={row.y + barH / 2 + 4}
                textAnchor="middle"
                fill="#111827"
                fontSize={11.5}
                fontWeight={700}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {`${fmtDec1(lang, row.fat)} ${weightUnit}`}
              </text>
            )}

            {/* Total weight & BF% readout */}
            <text
              x={Math.min(width - 4, totalEndX + 10)}
              y={row.y + 14}
              textAnchor="start"
              fill="currentColor"
              fontSize={12}
              fontWeight={700}
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {`${fmtDec1(lang, row.total)} ${weightUnit}`}
            </text>
            <text
              x={Math.min(width - 4, totalEndX + 10)}
              y={row.y + 29}
              textAnchor="start"
              fill="currentColor"
              fillOpacity={0.68}
              fontSize={11}
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {fmtPct1(lang, row.bfPct)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

const ACE_ORDER: AceCategory[] = ['essential', 'athletes', 'fitness', 'average', 'aboveAverage'];

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const [form, setForm] = useState<FormState>(() => toFormState(DEFAULT_INPUT, 'metric'));
  const [guideOpen, setGuideOpen] = useState(false);

  const canonicalRef = useRef<CanonicalMeasures>({
    heightCm: DEFAULT_INPUT.heightCm,
    weightKg: DEFAULT_INPUT.weightKg,
    neckCm: DEFAULT_INPUT.neckCm,
    waistCm: DEFAULT_INPUT.waistCm,
    hipCm: DEFAULT_INPUT.hipCm,
  });

  const input = buildInputFromForm(form, canonicalRef.current);
  const calc = calculateBodyFat(input);

  const switchUnit = (nextUnit: UnitSystem) => {
    if (nextUnit === form.unit) return;
    const current = buildInputFromForm(form, canonicalRef.current);
    const heightCm = Number.isFinite(current.heightCm) ? current.heightCm : null;
    const weightKg = Number.isFinite(current.weightKg) ? current.weightKg : null;
    const neckCm = Number.isFinite(current.neckCm) ? current.neckCm : null;
    const waistCm = Number.isFinite(current.waistCm) ? current.waistCm : null;
    const hipCm =
      form.sex === 'female' && current.hipCm !== null && Number.isFinite(current.hipCm)
        ? current.hipCm
        : canonicalRef.current.hipCm;

    canonicalRef.current = { heightCm, weightKg, neckCm, waistCm, hipCm };

    const fmtLen = (cm: number | null, fallback: string) =>
      cm === null
        ? fallback
        : nextUnit === 'metric'
          ? String(roundDec(cm, 1))
          : String(roundDec(cmToIn(cm), 1));
    const fmtWt = (kg: number | null, fallback: string) =>
      kg === null
        ? fallback
        : nextUnit === 'metric'
          ? String(roundDec(kg, 1))
          : String(roundDec(kgToLb(kg), 1));

    setForm((prev) => ({
      ...prev,
      unit: nextUnit,
      height: fmtLen(heightCm, prev.height),
      weight: fmtWt(weightKg, prev.weight),
      neck: fmtLen(neckCm, prev.neck),
      waist: fmtLen(waistCm, prev.waist),
      hip: fmtLen(hipCm, prev.hip),
    }));
  };

  const switchSex = (nextSex: Sex) => {
    if (nextSex === form.sex) return;
    const range = GOAL_RANGES[nextSex];
    if (nextSex === 'female' && canonicalRef.current.hipCm === null) {
      canonicalRef.current = { ...canonicalRef.current, hipCm: 96 };
    }
    setForm((prev) => ({
      ...prev,
      sex: nextSex,
      hip:
        nextSex === 'female' && prev.hip.trim() === ''
          ? prev.unit === 'metric'
            ? '96'
            : String(roundDec(cmToIn(96), 1))
          : prev.hip,
      targetBfPct: range.defaultPct,
    }));
  };

  const applyPreset = (presetId: PresetId) => {
    const preset = PRESET_PROFILES[presetId];
    canonicalRef.current = {
      heightCm: preset.heightCm,
      weightKg: preset.weightKg,
      neckCm: preset.neckCm,
      waistCm: preset.waistCm,
      hipCm: preset.hipCm,
    };
    setForm(toFormState(preset, form.unit));
  };

  const reset = () => {
    canonicalRef.current = {
      heightCm: DEFAULT_INPUT.heightCm,
      weightKg: DEFAULT_INPUT.weightKg,
      neckCm: DEFAULT_INPUT.neckCm,
      waistCm: DEFAULT_INPUT.waistCm,
      hipCm: DEFAULT_INPUT.hipCm,
    };
    setForm(toFormState(DEFAULT_INPUT, form.unit));
  };

  const lengthUnit = form.unit === 'metric' ? ui.cmUnit : ui.inUnit;
  const weightUnit = form.unit === 'metric' ? ui.kgUnit : ui.lbUnit;
  const goalBounds = GOAL_RANGES[form.sex];

  const summaryText = calc.ok
    ? (() => {
        const d = calc.data;
        const hVal = form.unit === 'metric' ? d.heightCm : d.heightIn;
        const wVal = form.unit === 'metric' ? d.weightKg : d.weightLb;
        const nVal = form.unit === 'metric' ? d.neckCm : d.neckIn;
        const waVal = form.unit === 'metric' ? d.waistCm : d.waistIn;
        const fatVal = form.unit === 'metric' ? d.fatMassKg : d.fatMassLb;
        const lbmVal = form.unit === 'metric' ? d.leanBodyMassKg : d.leanBodyMassLb;
        const goalWVal = form.unit === 'metric' ? d.goal.targetWeightKg : d.goal.targetWeightLb;
        const goalDeltaVal = form.unit === 'metric' ? d.goal.weightDeltaKg : d.goal.weightDeltaLb;

        const hipPart =
          d.hipCm !== null && d.hipIn !== null
            ? `, ${ui.hipShort} ${fmtDec1(lang, form.unit === 'metric' ? d.hipCm : d.hipIn)} ${lengthUnit}`
            : '';

        const measurementsFormatted = `${fmtDec1(lang, hVal)} ${lengthUnit}, ${fmtDec1(lang, wVal)} ${weightUnit}, ${ui.neckShort} ${fmtDec1(lang, nVal)} ${lengthUnit}, ${ui.waistShort} ${fmtDec1(lang, waVal)} ${lengthUnit}${hipPart}`;

        return buildSummaryText({
          title: ui.summaryDocTitle,
          profileLabel: ui.profileLabel,
          sexName: ui[`sex_${d.sex}`],
          ageFormatted: `${fmtInt(lang, d.age)} ${ui.yearsUnit}`,
          measurementsFormatted,
          navyLabel: ui.heroBfLabel,
          navyValueFormatted: fmtPct1(lang, d.navyBodyFatPct),
          aceCategoryName: ui[`ace_${d.aceCategory}`],
          fatMassLabel: ui.fatMassLabel,
          fatMassFormatted: `${fmtDec1(lang, fatVal)} ${weightUnit}`,
          lbmLabel: ui.lbmLabel,
          lbmFormatted: `${fmtDec1(lang, lbmVal)} ${weightUnit}`,
          ffmiLabel: ui.ffmiLabel,
          ffmiFormatted: `${fmtDec1(lang, d.ffmi)} / ${fmtDec1(lang, d.normalizedFfmi)} (${ui[`ffmi_${d.ffmiCategory}`]})`,
          navyStandardLabel: ui.navyStandardSummaryLabel,
          navyStandardValueFormatted: `${ui[`navyStatus_${d.navyStandard.status}`]} (${d.navyStandard.bracket}: ≤ ${formatPercent(lang, d.navyStandard.ageMaxPct / 100)})`,
          comparisonLabel: ui.comparisonSummaryLabel,
          armyLabel: ui.method_army2023,
          armyValueFormatted: fmtPct1(lang, d.army2023BodyFatPct),
          ymcaLabel: ui.method_ymca,
          ymcaValueFormatted: fmtPct1(lang, d.ymcaBodyFatPct),
          deurenbergLabel: ui.method_deurenberg,
          deurenbergValueFormatted: fmtPct1(lang, d.deurenbergBodyFatPct),
          goalLabel: ui.goalSummaryLabel,
          goalValueFormatted: `${fmtPct1(lang, d.goal.targetBfPct)} -> ${fmtDec1(lang, goalWVal)} ${weightUnit} (${fmtSignedDec1(lang, goalDeltaVal)} ${weightUnit})`,
        });
      })()
    : '';

  return (
    <div className="stack" dir={dir}>
      <div className="panel stack">
        <span className="meta row" style={{ justifyContent: 'flex-start', gap: '0.4rem' }}>
          <IconSparkles size={16} aria-hidden />
          {ui.presetsLabel}
        </span>
        <div className="actions">
          {PRESET_LIST.map((presetId) => (
            <button
              key={presetId}
              type="button"
              className="btn"
              onClick={() => applyPreset(presetId)}
            >
              {ui[`preset_${presetId}`]}
            </button>
          ))}
        </div>
      </div>

      <div className="split">
        {/* Inputs Column */}
        <div className="stack">
          <h2 className="row" style={{ justifyContent: 'flex-start', gap: '0.45rem' }}>
            <IconAdjustments size={20} aria-hidden />
            {ui.inputsTitle}
          </h2>

          <div className="pair">
            <div className="stack" style={{ gap: '0.35rem' }}>
              <span className="meta">{ui.unitLabel}</span>
              <div className="actions">
                <button
                  type="button"
                  className={form.unit === 'metric' ? 'btn primary' : 'btn'}
                  aria-pressed={form.unit === 'metric'}
                  onClick={() => switchUnit('metric')}
                >
                  {ui.unit_metric}
                </button>
                <button
                  type="button"
                  className={form.unit === 'imperial' ? 'btn primary' : 'btn'}
                  aria-pressed={form.unit === 'imperial'}
                  onClick={() => switchUnit('imperial')}
                >
                  {ui.unit_imperial}
                </button>
              </div>
            </div>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <span className="meta">{ui.sexLabel}</span>
              <div className="actions">
                <button
                  type="button"
                  className={form.sex === 'male' ? 'btn primary' : 'btn'}
                  aria-pressed={form.sex === 'male'}
                  onClick={() => switchSex('male')}
                >
                  {ui.sex_male}
                </button>
                <button
                  type="button"
                  className={form.sex === 'female' ? 'btn primary' : 'btn'}
                  aria-pressed={form.sex === 'female'}
                  onClick={() => switchSex('female')}
                >
                  {ui.sex_female}
                </button>
              </div>
            </div>
          </div>

          <div className="pair">
            <label>
              {ui.ageLabel}
              <input
                type="number"
                min={LIMITS.minAge}
                max={LIMITS.maxAge}
                step={1}
                value={form.age}
                onChange={(e) => setForm((prev) => ({ ...prev, age: e.target.value }))}
              />
            </label>

            <label>
              {form.unit === 'metric' ? ui.heightLabelMetric : ui.heightLabelImperial}
              <input
                type="number"
                min={form.unit === 'metric' ? LIMITS.minHeightCm : 47.2}
                max={form.unit === 'metric' ? LIMITS.maxHeightCm : 90.6}
                step={0.1}
                value={form.height}
                onChange={(e) => {
                  canonicalRef.current = { ...canonicalRef.current, heightCm: null };
                  setForm((prev) => ({ ...prev, height: e.target.value }));
                }}
              />
            </label>
          </div>

          <div className="pair">
            <label>
              {form.unit === 'metric' ? ui.weightLabelMetric : ui.weightLabelImperial}
              <input
                type="number"
                min={form.unit === 'metric' ? LIMITS.minWeightKg : 66}
                max={form.unit === 'metric' ? LIMITS.maxWeightKg : 551}
                step={0.1}
                value={form.weight}
                onChange={(e) => {
                  canonicalRef.current = { ...canonicalRef.current, weightKg: null };
                  setForm((prev) => ({ ...prev, weight: e.target.value }));
                }}
              />
            </label>

            <label>
              {form.unit === 'metric' ? ui.neckLabelMetric : ui.neckLabelImperial}
              <input
                type="number"
                min={form.unit === 'metric' ? LIMITS.minNeckCm : 7.9}
                max={form.unit === 'metric' ? LIMITS.maxNeckCm : 25.6}
                step={0.1}
                value={form.neck}
                onChange={(e) => {
                  canonicalRef.current = { ...canonicalRef.current, neckCm: null };
                  setForm((prev) => ({ ...prev, neck: e.target.value }));
                }}
              />
              <span className="meta">{ui.neckHint}</span>
            </label>
          </div>

          <div className={form.sex === 'female' ? 'pair' : 'stack'}>
            <label>
              {form.sex === 'male'
                ? form.unit === 'metric'
                  ? ui.waistLabelMaleMetric
                  : ui.waistLabelMaleImperial
                : form.unit === 'metric'
                  ? ui.waistLabelFemaleMetric
                  : ui.waistLabelFemaleImperial}
              <input
                type="number"
                min={form.unit === 'metric' ? LIMITS.minWaistCm : 17.7}
                max={form.unit === 'metric' ? LIMITS.maxWaistCm : 78.7}
                step={0.1}
                value={form.waist}
                onChange={(e) => {
                  canonicalRef.current = { ...canonicalRef.current, waistCm: null };
                  setForm((prev) => ({ ...prev, waist: e.target.value }));
                }}
              />
              <span className="meta">
                {form.sex === 'male' ? ui.waistHintMale : ui.waistHintFemale}
              </span>
            </label>

            {form.sex === 'female' && (
              <label>
                {form.unit === 'metric' ? ui.hipLabelMetric : ui.hipLabelImperial}
                <input
                  type="number"
                  min={form.unit === 'metric' ? LIMITS.minHipCm : 23.6}
                  max={form.unit === 'metric' ? LIMITS.maxHipCm : 78.7}
                  step={0.1}
                  value={form.hip}
                  onChange={(e) => {
                    canonicalRef.current = { ...canonicalRef.current, hipCm: null };
                    setForm((prev) => ({ ...prev, hip: e.target.value }));
                  }}
                />
                <span className="meta">{ui.hipHint}</span>
              </label>
            )}
          </div>

          <div className="actions">
            <button type="button" className="btn" onClick={reset}>
              <IconRefresh size={16} aria-hidden />
              {ui.resetDefaults}
            </button>
            <button
              type="button"
              className="btn"
              aria-expanded={guideOpen}
              onClick={() => setGuideOpen((prev) => !prev)}
            >
              {guideOpen ? (
                <IconChevronUp size={16} aria-hidden />
              ) : (
                <IconChevronDown size={16} aria-hidden />
              )}
              {guideOpen ? ui.guideHide : ui.guideToggle}
            </button>
          </div>

          {guideOpen && (
            <div className="panel stack" style={{ padding: '0.9rem 1rem' }}>
              <div className="pair">
                <div className="stack" style={{ gap: '0.2rem' }}>
                  <strong>{ui.guideTip1Title}</strong>
                  <span className="meta">{ui.guideTip1Body}</span>
                </div>
                <div className="stack" style={{ gap: '0.2rem' }}>
                  <strong>{ui.guideTip2Title}</strong>
                  <span className="meta">{ui.guideTip2Body}</span>
                </div>
                <div className="stack" style={{ gap: '0.2rem' }}>
                  <strong>{ui.guideTip3Title}</strong>
                  <span className="meta">{ui.guideTip3Body}</span>
                </div>
                <div className="stack" style={{ gap: '0.2rem' }}>
                  <strong>{ui.guideTip4Title}</strong>
                  <span className="meta">{ui.guideTip4Body}</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Summary Output Column */}
        <div className="panel stack">
          <h2 className="row" style={{ justifyContent: 'flex-start', gap: '0.45rem' }}>
            <IconCalculator size={20} aria-hidden />
            {ui.heroTitle}
          </h2>

          {calc.ok ? (
            <div className="stack" aria-live="polite">
              <div className="pair" style={{ alignItems: 'center' }}>
                <div className="stack" style={{ gap: '0.2rem' }}>
                  <span className="meta">{ui.heroBfLabel}</span>
                  <span
                    className="stat"
                    dir="ltr"
                    style={{ color: getAceColor(calc.data.aceCategory) }}
                  >
                    {fmtPct1(lang, calc.data.navyBodyFatPct)}
                  </span>
                  <strong style={{ color: getAceColor(calc.data.aceCategory) }}>
                    {ui.aceLabel}: {ui[`ace_${calc.data.aceCategory}`]}
                  </strong>
                </div>

                <div className="stack" style={{ gap: '0.35rem' }}>
                  <div className="row">
                    <span>{ui.fatMassLabel}</span>
                    <strong dir="ltr">
                      {fmtDec1(
                        lang,
                        form.unit === 'metric' ? calc.data.fatMassKg : calc.data.fatMassLb,
                      )}{' '}
                      {weightUnit}
                    </strong>
                  </div>
                  <div className="row">
                    <span>{ui.lbmLabel}</span>
                    <strong dir="ltr">
                      {fmtDec1(
                        lang,
                        form.unit === 'metric'
                          ? calc.data.leanBodyMassKg
                          : calc.data.leanBodyMassLb,
                      )}{' '}
                      {weightUnit}
                    </strong>
                  </div>
                  <div className="row">
                    <span>{ui.ffmiLabel}</span>
                    <strong dir="ltr">
                      {fmtDec1(lang, calc.data.ffmi)} / {fmtDec1(lang, calc.data.normalizedFfmi)}
                    </strong>
                  </div>
                  <div className="meta">
                    {ui[`ffmi_${calc.data.ffmiCategory}`]} · {ui.bmiLabel}{' '}
                    <span dir="ltr">{fmtDec1(lang, calc.data.bmi)}</span>
                  </div>
                </div>
              </div>

              {/* US Navy Guide-4 standard check */}
              <div
                className="panel stack"
                style={{
                  padding: '0.85rem 1rem',
                  gap: '0.35rem',
                  borderColor:
                    calc.data.navyStandard.status === 'withinAgeStandard'
                      ? '#059669'
                      : calc.data.navyStandard.status === 'exceedsAgeStandardWithinCap'
                        ? '#d97706'
                        : '#dc2626',
                }}
              >
                <span className="row meta" style={{ justifyContent: 'flex-start', gap: '0.4rem' }}>
                  <IconShieldCheck size={16} aria-hidden />
                  <strong>{ui.navyStandardTitle}</strong>
                </span>
                <div className="row">
                  <span>
                    {ui.navyBracketPrefix} <span dir="ltr">{calc.data.navyStandard.bracket}</span> (
                    {ui.navyAgeMaxLabel}{' '}
                    <span dir="ltr">
                      {formatPercent(lang, calc.data.navyStandard.ageMaxPct / 100)}
                    </span>
                    , {ui.navyHardCapLabel}{' '}
                    <span dir="ltr">
                      {formatPercent(lang, calc.data.navyStandard.hardCapPct / 100)}
                    </span>
                    )
                  </span>
                </div>
                <div
                  className="row"
                  style={{
                    justifyContent: 'flex-start',
                    gap: '0.45rem',
                    color:
                      calc.data.navyStandard.status === 'withinAgeStandard'
                        ? '#047857'
                        : calc.data.navyStandard.status === 'exceedsAgeStandardWithinCap'
                          ? '#b45309'
                          : '#b91c1c',
                  }}
                >
                  {calc.data.navyStandard.status === 'withinAgeStandard' ? (
                    <IconCircleCheck size={17} aria-hidden />
                  ) : (
                    <IconAlertTriangle size={17} aria-hidden />
                  )}
                  <strong>{ui[`navyStatus_${calc.data.navyStandard.status}`]}</strong>
                  <span className="meta" dir="ltr">
                    ({fmtDec1(lang, Math.abs(calc.data.navyStandard.marginPct))} {ui.ppUnit}{' '}
                    {calc.data.navyStandard.marginPct <= 0
                      ? ui.navyMarginBelow
                      : ui.navyMarginAbove}
                    )
                  </span>
                </div>
              </div>

              <div className="actions">
                <Copy common={common} text={summaryText}>
                  {ui.copySummary}
                </Copy>
              </div>
            </div>
          ) : (
            <p role="alert">{ui[`err_${calc.error}`] ?? ui.err_invalidNumber}</p>
          )}
        </div>
      </div>

      {calc.ok && (
        <>
          {/* Goal Body Fat Solver */}
          <section className="panel stack">
            <div className="stack" style={{ gap: '0.2rem' }}>
              <h3 className="row" style={{ justifyContent: 'flex-start', gap: '0.45rem' }}>
                <IconArrowRight size={18} aria-hidden />
                {ui.goalTitle}
              </h3>
              <p className="meta">{ui.goalSubtitle}</p>
            </div>

            <div className="split" style={{ alignItems: 'center' }}>
              <label className="range">
                <span className="row">
                  <span>{ui.goalSliderLabel}</span>
                  <strong dir="ltr">{fmtPct1(lang, calc.data.goal.targetBfPct)}</strong>
                </span>
                <input
                  type="range"
                  aria-label={ui.goalSliderLabel}
                  min={goalBounds.min}
                  max={goalBounds.max}
                  step={0.5}
                  value={calc.data.goal.targetBfPct}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, targetBfPct: Number(e.target.value) }))
                  }
                />
                <div className="row meta" dir="ltr">
                  <span>{formatPercent(lang, goalBounds.min / 100)}</span>
                  <span>
                    {ui.gaugeCurrentLabel}: {fmtPct1(lang, calc.data.navyBodyFatPct)}
                  </span>
                  <span>{formatPercent(lang, goalBounds.max / 100)}</span>
                </div>
              </label>

              <div className="pair">
                <div className="stack" style={{ gap: '0.15rem' }}>
                  <span className="meta">{ui.goalTargetWeightLabel}</span>
                  <span className="stat" dir="ltr">
                    {fmtDec1(
                      lang,
                      form.unit === 'metric'
                        ? calc.data.goal.targetWeightKg
                        : calc.data.goal.targetWeightLb,
                    )}{' '}
                    {weightUnit}
                  </span>
                </div>
                <div className="stack" style={{ gap: '0.15rem' }}>
                  <span className="meta">{ui.goalFatChangeLabel}</span>
                  <strong dir="ltr" style={{ fontSize: '1.35rem' }}>
                    {calc.data.goal.direction === 'maintain'
                      ? ui.goalMaintain
                      : `${fmtSignedDec1(
                          lang,
                          form.unit === 'metric'
                            ? calc.data.goal.weightDeltaKg
                            : calc.data.goal.weightDeltaLb,
                        )} ${weightUnit}`}
                  </strong>
                  {calc.data.goal.direction !== 'maintain' && (
                    <span className="meta">
                      {calc.data.goal.direction === 'lose' ? ui.goalLose : ui.goalGain}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* SVG 1: ACE Spectrum Gauge */}
          <section className="panel stack">
            <div className="stack" style={{ gap: '0.2rem' }}>
              <h3 className="row" style={{ justifyContent: 'flex-start', gap: '0.45rem' }}>
                <IconActivity size={18} aria-hidden />
                {ui.gaugeTitle}
              </h3>
              <p className="meta">{ui.gaugeSubtitle}</p>
            </div>

            <AceSpectrumGaugeSvg data={calc.data} ui={ui} lang={lang} />

            <div className="actions" style={{ gap: '0.9rem' }}>
              {calc.data.aceBands.map((band) => (
                <span
                  key={band.category}
                  className="row meta"
                  style={{ justifyContent: 'flex-start', gap: '0.35rem' }}
                >
                  <span
                    aria-hidden="true"
                    style={{
                      width: '10px',
                      height: '10px',
                      borderRadius: '2px',
                      background: band.color,
                      display: 'inline-block',
                    }}
                  />
                  {ui[`ace_${band.category}`]} (
                  <span dir="ltr">{ui[`aceRange_${band.category}_${calc.data.sex}`]}</span>)
                </span>
              ))}
            </div>
          </section>

          {/* SVG 2: Lean Mass vs Fat Mass Current vs Goal */}
          <section className="panel stack">
            <div className="stack" style={{ gap: '0.2rem' }}>
              <h3 className="row" style={{ justifyContent: 'flex-start', gap: '0.45rem' }}>
                <IconActivity size={18} aria-hidden />
                {ui.compositionTitle}
              </h3>
              <p className="meta">{ui.compositionSubtitle}</p>
            </div>

            <CompositionBarSvg data={calc.data} unit={form.unit} ui={ui} lang={lang} />

            <div className="actions" style={{ gap: '1rem' }}>
              <span className="row meta" style={{ justifyContent: 'flex-start', gap: '0.4rem' }}>
                <span
                  aria-hidden="true"
                  style={{
                    width: '12px',
                    height: '12px',
                    borderRadius: '3px',
                    background: '#0d9488',
                    display: 'inline-block',
                  }}
                />
                {ui.compLeanLegend}
              </span>
              <span className="row meta" style={{ justifyContent: 'flex-start', gap: '0.4rem' }}>
                <span
                  aria-hidden="true"
                  style={{
                    width: '12px',
                    height: '12px',
                    borderRadius: '3px',
                    background: '#f59e0b',
                    display: 'inline-block',
                  }}
                />
                {ui.compFatLegend}
              </span>
            </div>
          </section>

          {/* Comparison & ACE Reference Tables */}
          <div className="split">
            <section className="panel stack">
              <div className="stack" style={{ gap: '0.2rem' }}>
                <h3 className="row" style={{ justifyContent: 'flex-start', gap: '0.45rem' }}>
                  <IconTable size={18} aria-hidden />
                  {ui.compareTitle}
                </h3>
                <p className="meta">{ui.compareSubtitle}</p>
              </div>

              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.methodCol}</th>
                      <th>{ui.inputsCol}</th>
                      <th>{ui.estimateCol}</th>
                      <th>{ui.deltaCol}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {calc.data.methods.map((method) => {
                      const inputKey =
                        method.id === 'navy'
                          ? `inputs_navy_${calc.data.sex}`
                          : `inputs_${method.id}`;
                      return (
                        <tr key={method.id}>
                          <td>
                            <strong>{ui[`method_${method.id}`]}</strong>
                            {method.id === 'navy' && (
                              <span className="meta"> ({ui.baselineBadge})</span>
                            )}
                            {method.clamped && (
                              <span className="meta"> ({ui.clampedBadge})</span>
                            )}
                          </td>
                          <td>{ui[inputKey]}</td>
                          <td dir="ltr">
                            <strong>{fmtPct1(lang, method.bodyFatPct)}</strong>
                          </td>
                          <td dir="ltr">
                            {method.id === 'navy'
                              ? '—'
                              : fmtSignedPct1(lang, method.deltaFromNavy)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="row meta" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                <span>
                  {ui.spreadLabel}:{' '}
                  <strong dir="ltr">
                    {fmtDec1(lang, calc.data.methodSpreadPct)} {ui.ppUnit}
                  </strong>{' '}
                  · {ui[`confidence_${calc.data.confidence}`]}
                </span>
                <span>
                  {ui.averageLabel}:{' '}
                  <strong dir="ltr">{fmtPct1(lang, calc.data.methodAveragePct)}</strong>
                </span>
              </div>

              {calc.data.sex === 'female' && (
                <p
                  className="row meta"
                  style={{ justifyContent: 'flex-start', alignItems: 'flex-start', gap: '0.45rem' }}
                >
                  <IconInfoCircle size={16} aria-hidden />
                  <span>{ui.femaleArmyNote}</span>
                </p>
              )}
            </section>

            <section className="panel stack">
              <h3 className="row" style={{ justifyContent: 'flex-start', gap: '0.45rem' }}>
                <IconTable size={18} aria-hidden />
                {ui.aceTableTitle}
              </h3>

              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.categoryCol}</th>
                      <th>{ui.menCol}</th>
                      <th>{ui.womenCol}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ACE_ORDER.map((category) => {
                      const isActive = calc.data.aceCategory === category;
                      return (
                        <tr key={category}>
                          <td>
                            <span
                              className="row"
                              style={{ justifyContent: 'flex-start', gap: '0.4rem' }}
                            >
                              <span
                                aria-hidden="true"
                                style={{
                                  width: '9px',
                                  height: '9px',
                                  borderRadius: '999px',
                                  background: getAceColor(category),
                                  display: 'inline-block',
                                }}
                              />
                              {isActive ? (
                                <strong>
                                  {ui[`ace_${category}`]} ({ui.activeBadge})
                                </strong>
                              ) : (
                                ui[`ace_${category}`]
                              )}
                            </span>
                          </td>
                          <td dir="ltr">
                            {isActive && calc.data.sex === 'male' ? (
                              <strong>{ui[`aceRange_${category}_male`]}</strong>
                            ) : (
                              ui[`aceRange_${category}_male`]
                            )}
                          </td>
                          <td dir="ltr">
                            {isActive && calc.data.sex === 'female' ? (
                              <strong>{ui[`aceRange_${category}_female`]}</strong>
                            ) : (
                              ui[`aceRange_${category}_female`]
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </>
      )}

      <div className="panel stack">
        <span className="meta row" style={{ justifyContent: 'flex-start', gap: '0.45rem' }}>
          <IconInfoCircle size={16} aria-hidden />
          <strong>{ui.disclaimerTitle}</strong>
        </span>
        <p className="meta">{ui.disclaimerBody}</p>
      </div>
    </div>
  );
}
