import { useRef, useState } from 'react';
import {
  IconActivity,
  IconAdjustments,
  IconAlertTriangle,
  IconCalculator,
  IconCircleCheck,
  IconInfoCircle,
  IconRefresh,
  IconSparkles,
  IconTable,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  buildSummaryText,
  calculateBodyMetrics,
  cmToFtIn,
  cmToIn,
  DEFAULT_INPUT,
  ftInToCm,
  getBmiColor,
  getWhtrColor,
  inToCm,
  kgToLb,
  lbToKg,
  LIMITS,
  PRESET_LIST,
  PRESET_PROFILES,
  type BmiStandard,
  type BodyMetricsInput,
  type BodyMetricsResult,
  type PresetId,
  type Sex,
  type UnitSystem,
} from './bodyMetrics';

interface FormState {
  unit: UnitSystem;
  standard: BmiStandard;
  sex: Sex;
  heightCm: string;
  heightFt: string;
  heightIn: string;
  weight: string;
  waist: string;
  hip: string;
}

interface CanonicalMetrics {
  heightCm: number | null;
  weightKg: number | null;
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

function fmtDec2(lang: AppProps['lang'], value: number): string {
  return formatNumber(lang, value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function fmtInt(lang: AppProps['lang'], value: number): string {
  return formatNumber(lang, value, { maximumFractionDigits: 0 });
}

function fmtSignedDec1(lang: AppProps['lang'], value: number): string {
  const absFormatted = fmtDec1(lang, Math.abs(value));
  if (value > 0.05) return `+${absFormatted}`;
  if (value < -0.05) return `−${absFormatted}`;
  return absFormatted;
}

function fmtRange(lang: AppProps['lang'], min: number, max: number, digits = 1): string {
  const opts: Intl.NumberFormatOptions = {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  };
  return `${formatNumber(lang, min, opts)}–${formatNumber(lang, max, opts)}`;
}

function toFormState(input: BodyMetricsInput, unit: UnitSystem): FormState {
  const ftIn = cmToFtIn(input.heightCm);
  return {
    unit,
    standard: input.standard,
    sex: input.sex,
    heightCm: String(roundDec(input.heightCm, 1)),
    heightFt: String(ftIn.feet),
    heightIn: String(ftIn.inches),
    weight:
      unit === 'metric'
        ? String(roundDec(input.weightKg, 1))
        : String(roundDec(kgToLb(input.weightKg), 1)),
    waist:
      unit === 'metric'
        ? String(roundDec(input.waistCm, 1))
        : String(roundDec(cmToIn(input.waistCm), 1)),
    hip:
      input.hipCm === null
        ? ''
        : unit === 'metric'
          ? String(roundDec(input.hipCm, 1))
          : String(roundDec(cmToIn(input.hipCm), 1)),
  };
}

function buildInputFromForm(form: FormState, canonical: CanonicalMetrics): BodyMetricsInput {
  let heightCm: number;
  if (canonical.heightCm !== null) {
    heightCm = canonical.heightCm;
  } else if (form.unit === 'metric') {
    heightCm = parseRequiredNum(form.heightCm);
  } else {
    const ft = parseRequiredNum(form.heightFt);
    const inches = form.heightIn.trim() === '' ? 0 : parseRequiredNum(form.heightIn);
    heightCm = ftInToCm(ft, inches);
  }

  let weightKg: number;
  if (canonical.weightKg !== null) {
    weightKg = canonical.weightKg;
  } else {
    const rawW = parseRequiredNum(form.weight);
    weightKg = form.unit === 'metric' ? rawW : lbToKg(rawW);
  }

  let waistCm: number;
  if (canonical.waistCm !== null) {
    waistCm = canonical.waistCm;
  } else {
    const rawWaist = parseRequiredNum(form.waist);
    waistCm = form.unit === 'metric' ? rawWaist : inToCm(rawWaist);
  }

  let hipCm: number | null;
  if (form.hip.trim() === '') {
    hipCm = null;
  } else if (canonical.hipCm !== null) {
    hipCm = canonical.hipCm;
  } else {
    const rawHip = parseRequiredNum(form.hip);
    hipCm = form.unit === 'metric' ? rawHip : inToCm(rawHip);
  }

  return {
    heightCm,
    weightKg,
    waistCm,
    hipCm,
    sex: form.sex,
    standard: form.standard,
  };
}

function BmiSpectrumSvg({
  data,
  ui,
  lang,
}: {
  data: BodyMetricsResult;
  ui: Record<string, string>;
  lang: AppProps['lang'];
}) {
  const width = 640;
  const height = 114;
  const padLeft = 24;
  const padRight = 24;
  const barW = width - padLeft - padRight;
  const barY = 50;
  const barH = 22;
  const minBmi = 14;
  const maxBmi = 42;
  const span = maxBmi - minBmi;

  const xOf = (val: number) => {
    const clamped = Math.max(minBmi, Math.min(maxBmi, val));
    return padLeft + ((clamped - minBmi) / span) * barW;
  };

  const segments = data.bmiBands.map((band) => {
    const startVal = Math.max(minBmi, band.min);
    const endVal = band.max === null ? maxBmi : Math.min(maxBmi, band.max);
    return {
      category: band.category,
      color: band.color,
      x: xOf(startVal),
      w: Math.max(0, xOf(endVal) - xOf(startVal)),
    };
  });

  const ticks = Array.from(
    new Set(
      data.bmiBands
        .map((b) => b.max)
        .filter((v): v is number => v !== null && v > minBmi && v < maxBmi),
    ),
  );

  const bmiX = xOf(data.bmi);
  const newBmiX = xOf(data.newBmi);
  const pillX = Math.max(padLeft + 28, Math.min(width - padRight - 28, bmiX));
  const dotColor = getBmiColor(data.bmiCategory);
  const diamondY = barY + barH / 2;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={ui.bmiSpectrumAriaLabel}
      style={{ width: '100%', height: 'auto', display: 'block' }}
    >
      {/* Spectrum track */}
      {segments.map((seg, idx) => {
        const isHealthy = seg.category === 'normal';
        return (
          <rect
            key={seg.category}
            x={seg.x}
            y={barY}
            width={seg.w}
            height={barH}
            fill={seg.color}
            fillOpacity={isHealthy ? 0.92 : 0.72}
            stroke={isHealthy ? '#065f46' : '#ffffff'}
            strokeWidth={isHealthy ? 2 : 1}
            rx={idx === 0 || idx === segments.length - 1 ? 4 : 0}
          />
        );
      })}

      {/* Domain endpoint ticks */}
      <text
        x={padLeft}
        y={94}
        textAnchor="start"
        fill="currentColor"
        fillOpacity={0.62}
        fontSize={11}
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {fmtInt(lang, minBmi)}
      </text>
      <text
        x={width - padRight}
        y={94}
        textAnchor="end"
        fill="currentColor"
        fillOpacity={0.62}
        fontSize={11}
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {`${fmtInt(lang, maxBmi)}+`}
      </text>

      {/* Cutoff tick lines & labels */}
      {ticks.map((t) => {
        const tx = xOf(t);
        return (
          <g key={t}>
            <line
              x1={tx}
              y1={barY + barH}
              x2={tx}
              y2={barY + barH + 7}
              stroke="currentColor"
              strokeOpacity={0.55}
              strokeWidth={1}
            />
            <text
              x={tx}
              y={94}
              textAnchor="middle"
              fill="currentColor"
              fillOpacity={0.82}
              fontSize={11}
              fontWeight={600}
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {Number.isInteger(t) ? fmtInt(lang, t) : fmtDec1(lang, t)}
            </text>
          </g>
        );
      })}

      {/* Connector between New BMI and Standard BMI */}
      {Math.abs(newBmiX - bmiX) > 2 && (
        <line
          x1={newBmiX}
          y1={diamondY}
          x2={bmiX}
          y2={diamondY}
          stroke="#111827"
          strokeWidth={1.5}
          strokeDasharray="3 2"
        />
      )}

      {/* Trefethen New BMI diamond marker */}
      <polygon
        points={`${newBmiX},${diamondY - 8} ${newBmiX + 8},${diamondY} ${newBmiX},${diamondY + 8} ${newBmiX - 8},${diamondY}`}
        fill="#ffffff"
        stroke="#111827"
        strokeWidth={2}
      />

      {/* Standard BMI needle & value callout */}
      <line
        x1={bmiX}
        y1={30}
        x2={bmiX}
        y2={barY + barH + 2}
        stroke="#111827"
        strokeWidth={2.2}
      />
      <rect
        x={pillX - 24}
        y={8}
        width={48}
        height={22}
        rx={11}
        fill={dotColor}
      />
      <text
        x={pillX}
        y={23}
        textAnchor="middle"
        fill="#ffffff"
        fontSize={12}
        fontWeight={700}
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {fmtDec1(lang, data.bmi)}
      </text>
      <circle
        cx={bmiX}
        cy={barY + barH / 2}
        r={6}
        fill={dotColor}
        stroke="#ffffff"
        strokeWidth={2}
      />
    </svg>
  );
}

function WaistHeightMatrixSvg({
  data,
  unit,
  ui,
  lang,
}: {
  data: BodyMetricsResult;
  unit: UnitSystem;
  ui: Record<string, string>;
  lang: AppProps['lang'];
}) {
  const width = 640;
  const height = 310;
  const padLeft = 58;
  const padRight = 56;
  const padTop = 20;
  const padBottom = 46;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const minH = Math.max(
    LIMITS.minHeightCm,
    Math.min(140, Math.floor((data.heightCm - 10) / 10) * 10),
  );
  const maxH = Math.min(
    LIMITS.maxHeightCm,
    Math.max(210, Math.ceil((data.heightCm + 10) / 10) * 10),
  );
  const minW = Math.max(
    LIMITS.minWaistCm,
    Math.min(50, Math.floor((data.waistCm - 10) / 10) * 10),
  );
  const maxW = Math.min(
    LIMITS.maxWaistCm,
    Math.max(130, Math.ceil((data.waistCm + 10) / 10) * 10),
  );

  const spanH = Math.max(10, maxH - minH);
  const spanW = Math.max(10, maxW - minW);

  const xOf = (hCm: number) => padLeft + ((hCm - minH) / spanH) * plotW;
  const yOf = (wCm: number) => padTop + (1 - (wCm - minW) / spanW) * plotH;

  const polyPoints = (ratioLow: number, ratioHigh: number | null): string => {
    const x1 = xOf(minH);
    const x2 = xOf(maxH);
    const yLow1 = yOf(minH * ratioLow);
    const yLow2 = yOf(maxH * ratioLow);
    const yHigh1 = ratioHigh === null ? padTop - 400 : yOf(minH * ratioHigh);
    const yHigh2 = ratioHigh === null ? padTop - 400 : yOf(maxH * ratioHigh);
    return `${x1},${yLow1} ${x2},${yLow2} ${x2},${yHigh2} ${x1},${yHigh1}`;
  };

  const xTickCount = 5;
  const xTicks: number[] = [];
  for (let i = 0; i <= xTickCount; i++) {
    xTicks.push(minH + (spanH * i) / xTickCount);
  }
  const yTickCount = 4;
  const yTicks: number[] = [];
  for (let i = 0; i <= yTickCount; i++) {
    yTicks.push(minW + (spanW * i) / yTickCount);
  }

  const ratioLines = [
    { ratio: 0.4, color: '#2563eb', dash: '5 4', strokeW: 1.5 },
    { ratio: 0.5, color: '#047857', dash: '6 3', strokeW: 2.2 },
    { ratio: 0.6, color: '#dc2626', dash: '5 4', strokeW: 1.5 },
  ];

  const ux = xOf(data.heightCm);
  const uy = yOf(data.waistCm);
  const dotColor = getWhtrColor(data.whtrCategory);
  const lengthUnit = unit === 'metric' ? ui.cmUnit : ui.inUnit;

  const userDisplayH = unit === 'metric' ? fmtDec1(lang, data.heightCm) : fmtDec1(lang, data.heightIn);
  const userDisplayW = unit === 'metric' ? fmtDec1(lang, data.waistCm) : fmtDec1(lang, data.waistIn);
  const calloutText = `${fmtDec2(lang, data.whtr)} (${userDisplayW})`;
  const calloutW = 92;
  const calloutX = ux + 12 + calloutW > width - padRight ? ux - calloutW - 12 : ux + 12;
  const calloutY = uy - 26 < padTop ? uy + 8 : uy - 28;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={ui.matrixAriaLabel}
      style={{ width: '100%', height: 'auto', display: 'block' }}
    >
      <defs>
        <clipPath id="whtr-matrix-clip">
          <rect x={padLeft} y={padTop} width={plotW} height={plotH} />
        </clipPath>
      </defs>

      {/* Clipped diagonal iso-ratio zones */}
      <g clipPath="url(#whtr-matrix-clip)">
        <polygon points={polyPoints(0, 0.4)} fill="#3b82f6" fillOpacity={0.14} />
        <polygon points={polyPoints(0.4, 0.5)} fill="#10b981" fillOpacity={0.24} />
        <polygon points={polyPoints(0.5, 0.6)} fill="#f59e0b" fillOpacity={0.22} />
        <polygon points={polyPoints(0.6, null)} fill="#ef4444" fillOpacity={0.18} />

        {/* Subtle gridlines */}
        {yTicks.map((val, idx) => (
          <line
            key={`yg-${idx}`}
            x1={padLeft}
            y1={yOf(val)}
            x2={width - padRight}
            y2={yOf(val)}
            stroke="currentColor"
            strokeOpacity={0.12}
          />
        ))}
        {xTicks.map((val, idx) => (
          <line
            key={`xg-${idx}`}
            x1={xOf(val)}
            y1={padTop}
            x2={xOf(val)}
            y2={padTop + plotH}
            stroke="currentColor"
            strokeOpacity={0.1}
          />
        ))}

        {/* Iso-ratio boundary lines */}
        {ratioLines.map((rl) => (
          <line
            key={rl.ratio}
            x1={xOf(minH)}
            y1={yOf(minH * rl.ratio)}
            x2={xOf(maxH)}
            y2={yOf(maxH * rl.ratio)}
            stroke={rl.color}
            strokeWidth={rl.strokeW}
            strokeDasharray={rl.dash}
          />
        ))}

        {/* Crosshair guides */}
        <line
          x1={ux}
          y1={uy}
          x2={ux}
          y2={padTop + plotH}
          stroke={dotColor}
          strokeOpacity={0.55}
          strokeWidth={1.3}
          strokeDasharray="3 3"
        />
        <line
          x1={padLeft}
          y1={uy}
          x2={ux}
          y2={uy}
          stroke={dotColor}
          strokeOpacity={0.55}
          strokeWidth={1.3}
          strokeDasharray="3 3"
        />
      </g>

      {/* Plot border */}
      <rect
        x={padLeft}
        y={padTop}
        width={plotW}
        height={plotH}
        fill="none"
        stroke="currentColor"
        strokeOpacity={0.28}
        strokeWidth={1}
      />

      {/* Right-edge iso-ratio labels */}
      {ratioLines.map((rl) => {
        const rawY = yOf(maxH * rl.ratio);
        const clampedY = Math.max(padTop + 10, Math.min(padTop + plotH - 4, rawY + 4));
        return (
          <text
            key={`lbl-${rl.ratio}`}
            x={width - padRight + 6}
            y={clampedY}
            fill={rl.color}
            fontSize={11}
            fontWeight={700}
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {fmtDec2(lang, rl.ratio)}
          </text>
        );
      })}

      {/* Y-axis ticks */}
      {yTicks.map((val, idx) => {
        const displayVal = unit === 'metric' ? fmtInt(lang, val) : fmtDec1(lang, cmToIn(val));
        return (
          <text
            key={`yt-${idx}`}
            x={padLeft - 8}
            y={yOf(val) + 4}
            textAnchor="end"
            fill="currentColor"
            fillOpacity={0.75}
            fontSize={11}
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {displayVal}
          </text>
        );
      })}

      {/* X-axis ticks */}
      {xTicks.map((val, idx) => {
        const displayVal = unit === 'metric' ? fmtInt(lang, val) : fmtDec1(lang, cmToIn(val));
        return (
          <text
            key={`xt-${idx}`}
            x={xOf(val)}
            y={padTop + plotH + 18}
            textAnchor="middle"
            fill="currentColor"
            fillOpacity={0.75}
            fontSize={11}
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {displayVal}
          </text>
        );
      })}

      {/* Axis titles */}
      <text
        x={padLeft + plotW / 2}
        y={height - 6}
        textAnchor="middle"
        fill="currentColor"
        fillOpacity={0.72}
        fontSize={12}
        fontWeight={600}
      >
        {`${ui.axisHeight} (${lengthUnit})`}
      </text>
      <text
        x={16}
        y={padTop + plotH / 2}
        textAnchor="middle"
        fill="currentColor"
        fillOpacity={0.72}
        fontSize={12}
        fontWeight={600}
        transform={`rotate(-90 16 ${padTop + plotH / 2})`}
      >
        {`${ui.axisWaist} (${lengthUnit})`}
      </text>

      {/* User coordinate dot */}
      <circle cx={ux} cy={uy} r={11} fill={dotColor} fillOpacity={0.2} />
      <circle cx={ux} cy={uy} r={6} fill={dotColor} stroke="#ffffff" strokeWidth={2} />

      {/* Callout pill */}
      <rect
        x={calloutX}
        y={calloutY}
        width={calloutW}
        height={22}
        rx={6}
        fill="#111827"
        fillOpacity={0.88}
      />
      <text
        x={calloutX + calloutW / 2}
        y={calloutY + 15}
        textAnchor="middle"
        fill="#ffffff"
        fontSize={11}
        fontWeight={700}
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {calloutText}
      </text>

      {/* Subtle screen-reader friendly height marker value */}
      <text
        x={width - padRight + 6}
        y={padTop + plotH + 18}
        textAnchor="start"
        fill="currentColor"
        fillOpacity={0.55}
        fontSize={10}
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {userDisplayH}
      </text>
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [form, setForm] = useState<FormState>(() => toFormState(DEFAULT_INPUT, 'metric'));
  const canonicalRef = useRef<CanonicalMetrics>({
    heightCm: DEFAULT_INPUT.heightCm,
    weightKg: DEFAULT_INPUT.weightKg,
    waistCm: DEFAULT_INPUT.waistCm,
    hipCm: DEFAULT_INPUT.hipCm,
  });

  const input = buildInputFromForm(form, canonicalRef.current);
  const calc = calculateBodyMetrics(input);

  const switchUnit = (nextUnit: UnitSystem) => {
    if (nextUnit === form.unit) return;
    const current = buildInputFromForm(form, canonicalRef.current);
    const heightCm = Number.isFinite(current.heightCm) ? current.heightCm : null;
    const weightKg = Number.isFinite(current.weightKg) ? current.weightKg : null;
    const waistCm = Number.isFinite(current.waistCm) ? current.waistCm : null;
    const hipCm =
      current.hipCm !== null && Number.isFinite(current.hipCm) ? current.hipCm : null;

    canonicalRef.current = { heightCm, weightKg, waistCm, hipCm };

    setForm((prev) => {
      const ftIn = heightCm === null ? null : cmToFtIn(heightCm);
      return {
        ...prev,
        unit: nextUnit,
        heightCm: heightCm === null ? prev.heightCm : String(roundDec(heightCm, 1)),
        heightFt: ftIn === null ? prev.heightFt : String(ftIn.feet),
        heightIn: ftIn === null ? prev.heightIn : String(ftIn.inches),
        weight:
          weightKg === null
            ? prev.weight
            : nextUnit === 'metric'
              ? String(roundDec(weightKg, 1))
              : String(roundDec(kgToLb(weightKg), 1)),
        waist:
          waistCm === null
            ? prev.waist
            : nextUnit === 'metric'
              ? String(roundDec(waistCm, 1))
              : String(roundDec(cmToIn(waistCm), 1)),
        hip:
          hipCm === null
            ? ''
            : nextUnit === 'metric'
              ? String(roundDec(hipCm, 1))
              : String(roundDec(cmToIn(hipCm), 1)),
      };
    });
  };

  const applyPreset = (presetId: PresetId) => {
    const preset = PRESET_PROFILES[presetId];
    canonicalRef.current = {
      heightCm: preset.heightCm,
      weightKg: preset.weightKg,
      waistCm: preset.waistCm,
      hipCm: preset.hipCm,
    };
    setForm(toFormState(preset, form.unit));
  };

  const reset = () => {
    canonicalRef.current = {
      heightCm: DEFAULT_INPUT.heightCm,
      weightKg: DEFAULT_INPUT.weightKg,
      waistCm: DEFAULT_INPUT.waistCm,
      hipCm: DEFAULT_INPUT.hipCm,
    };
    setForm(toFormState(DEFAULT_INPUT, form.unit));
  };

  const lengthUnit = form.unit === 'metric' ? ui.cmUnit : ui.inUnit;
  const weightUnit = form.unit === 'metric' ? ui.kgUnit : ui.lbUnit;

  const summaryText = calc.ok
    ? (() => {
        const d = calc.data;
        const ftIn = cmToFtIn(d.heightCm);
        const heightFormatted =
          form.unit === 'metric'
            ? `${fmtDec1(lang, d.heightCm)} ${ui.cmUnit}`
            : `${fmtInt(lang, ftIn.feet)} ${ui.ftUnit} ${fmtDec1(lang, ftIn.inches)} ${ui.inUnit}`;
        const weightFormatted =
          form.unit === 'metric'
            ? `${fmtDec1(lang, d.weightKg)} ${ui.kgUnit}`
            : `${fmtDec1(lang, d.weightLb)} ${ui.lbUnit}`;
        const waistFormatted = `${ui.waistShort} ${fmtDec1(lang, form.unit === 'metric' ? d.waistCm : d.waistIn)} ${lengthUnit}`;
        const hipFormatted =
          d.hipCm !== null && d.hipIn !== null
            ? `${ui.hipShort} ${fmtDec1(lang, form.unit === 'metric' ? d.hipCm : d.hipIn)} ${lengthUnit}`
            : null;
        const healthyWeightRangeFormatted =
          form.unit === 'metric'
            ? fmtRange(lang, d.healthyWeightMinKg, d.healthyWeightMaxKg, 1)
            : fmtRange(lang, d.healthyWeightMinLb, d.healthyWeightMaxLb, 1);
        const targetWaistRangeFormatted =
          form.unit === 'metric'
            ? fmtRange(lang, d.targetWaistMinCm, d.targetWaistMaxCm, 1)
            : fmtRange(lang, d.targetWaistMinIn, d.targetWaistMaxIn, 1);
        const halfHeightFormatted =
          form.unit === 'metric'
            ? fmtDec1(lang, d.halfHeightCm)
            : fmtDec1(lang, d.halfHeightIn);

        return buildSummaryText({
          title: ui.summaryDocTitle,
          standardLabel: ui.standardLabel,
          standardName: ui[`standard_${d.standard}`],
          measurementsLabel: ui.measurementsLabel,
          bmiLabel: ui.heroBmiLabel,
          bmiCategoryName: ui[`bmiCat_${d.bmiCategory}`],
          newBmiLabel: ui.newBmiLabel,
          whtrLabel: ui.heroWhtrLabel,
          whtrCategoryName: ui[`whtrCat_${d.whtrCategory}`],
          ponderalLabel: ui.ponderalLabel,
          briLabel: ui.briLabel,
          whrLabel: ui.whrLabel,
          whrCategoryName: d.whrCategory ? ui[`whrCat_${d.whrCategory}`] : '',
          healthyWeightLabel: ui.healthyWeightLabel,
          targetWaistLabel: ui.targetWaistLabel,
          halfHeightLabel: ui.halfHeightLabel,
          weightUnit,
          lengthUnit,
          heightFormatted,
          weightFormatted,
          waistFormatted,
          hipFormatted,
          healthyWeightRangeFormatted,
          targetWaistRangeFormatted,
          halfHeightFormatted,
          bmiFormatted: fmtDec1(lang, d.bmi),
          newBmiFormatted: fmtDec1(lang, d.newBmi),
          whtrFormatted: fmtDec2(lang, d.whtr),
          ponderalFormatted: fmtDec1(lang, d.ponderalIndex),
          briFormatted: fmtDec2(lang, d.bri),
          whrFormatted: d.whr !== null ? fmtDec2(lang, d.whr) : null,
        });
      })()
    : '';

  const cutoffShift = calc.ok && calc.data.bmiGlobalCategory !== calc.data.bmiAsianCategory;

  const refRows: {
    key: string;
    globalRange: string;
    asianRange: string;
  }[] = [
    {
      key: 'underweight',
      globalRange: `< ${fmtDec1(lang, 18.5)}`,
      asianRange: `< ${fmtDec1(lang, 18.5)}`,
    },
    {
      key: 'normal',
      globalRange: fmtRange(lang, 18.5, 24.9, 1),
      asianRange: fmtRange(lang, 18.5, 22.9, 1),
    },
    {
      key: 'overweight',
      globalRange: fmtRange(lang, 25.0, 29.9, 1),
      asianRange: fmtRange(lang, 23.0, 24.9, 1),
    },
    {
      key: 'obese1',
      globalRange: fmtRange(lang, 30.0, 34.9, 1),
      asianRange: fmtRange(lang, 25.0, 29.9, 1),
    },
    {
      key: 'obese2',
      globalRange: fmtRange(lang, 35.0, 39.9, 1),
      asianRange: `≥ ${fmtDec1(lang, 30.0)}`,
    },
    {
      key: 'obese3',
      globalRange: `≥ ${fmtDec1(lang, 40.0)}`,
      asianRange: ui.notSeparate,
    },
  ];

  return (
    <div className="stack">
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
        <div className="stack">
          <h2 className="row" style={{ justifyContent: 'flex-start', gap: '0.45rem' }}>
            <IconAdjustments size={20} aria-hidden />
            {ui.inputsTitle}
          </h2>

          <div className="stack">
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

          <div className="stack">
            <span className="meta">{ui.standardLabel}</span>
            <div className="actions">
              <button
                type="button"
                className={form.standard === 'global' ? 'btn primary' : 'btn'}
                aria-pressed={form.standard === 'global'}
                onClick={() => setForm((prev) => ({ ...prev, standard: 'global' }))}
              >
                {ui.standard_global}
              </button>
              <button
                type="button"
                className={form.standard === 'asian' ? 'btn primary' : 'btn'}
                aria-pressed={form.standard === 'asian'}
                onClick={() => setForm((prev) => ({ ...prev, standard: 'asian' }))}
              >
                {ui.standard_asian}
              </button>
            </div>
          </div>

          <div className="pair">
            {form.unit === 'metric' ? (
              <label>
                {ui.heightLabelCm}
                <input
                  type="number"
                  min={LIMITS.minHeightCm}
                  max={LIMITS.maxHeightCm}
                  step={0.5}
                  value={form.heightCm}
                  onChange={(e) => {
                    canonicalRef.current = { ...canonicalRef.current, heightCm: null };
                    setForm((prev) => ({ ...prev, heightCm: e.target.value }));
                  }}
                />
              </label>
            ) : (
              <div className="pair">
                <label>
                  {ui.heightLabelFt}
                  <input
                    type="number"
                    min={3}
                    max={8}
                    step={1}
                    value={form.heightFt}
                    onChange={(e) => {
                      canonicalRef.current = { ...canonicalRef.current, heightCm: null };
                      setForm((prev) => ({ ...prev, heightFt: e.target.value }));
                    }}
                  />
                </label>
                <label>
                  {ui.heightLabelIn}
                  <input
                    type="number"
                    min={0}
                    max={11.9}
                    step={0.1}
                    value={form.heightIn}
                    onChange={(e) => {
                      canonicalRef.current = { ...canonicalRef.current, heightCm: null };
                      setForm((prev) => ({ ...prev, heightIn: e.target.value }));
                    }}
                  />
                </label>
              </div>
            )}

            <label>
              {form.unit === 'metric' ? ui.weightLabelMetric : ui.weightLabelImperial}
              <input
                type="number"
                min={form.unit === 'metric' ? LIMITS.minWeightKg : 55}
                max={form.unit === 'metric' ? LIMITS.maxWeightKg : 771}
                step={0.1}
                value={form.weight}
                onChange={(e) => {
                  canonicalRef.current = { ...canonicalRef.current, weightKg: null };
                  setForm((prev) => ({ ...prev, weight: e.target.value }));
                }}
              />
            </label>
          </div>

          <label>
            {form.unit === 'metric' ? ui.waistLabelMetric : ui.waistLabelImperial}
            <input
              type="number"
              min={form.unit === 'metric' ? LIMITS.minWaistCm : 15.7}
              max={form.unit === 'metric' ? LIMITS.maxWaistCm : 78.7}
              step={0.1}
              value={form.waist}
              onChange={(e) => {
                canonicalRef.current = { ...canonicalRef.current, waistCm: null };
                setForm((prev) => ({ ...prev, waist: e.target.value }));
              }}
            />
            <span className="meta">{ui.waistHint}</span>
          </label>

          <div className="pair">
            <label>
              {form.unit === 'metric' ? ui.hipLabelMetric : ui.hipLabelImperial}
              <input
                type="number"
                min={form.unit === 'metric' ? LIMITS.minHipCm : 19.7}
                max={form.unit === 'metric' ? LIMITS.maxHipCm : 86.6}
                step={0.1}
                placeholder={ui.hipPlaceholder}
                value={form.hip}
                onChange={(e) => {
                  canonicalRef.current = { ...canonicalRef.current, hipCm: null };
                  setForm((prev) => ({ ...prev, hip: e.target.value }));
                }}
              />
            </label>

            <label>
              {ui.sexLabel}
              <select
                value={form.sex}
                onChange={(e) => setForm((prev) => ({ ...prev, sex: e.target.value as Sex }))}
              >
                <option value="male">{ui.sex_male}</option>
                <option value="female">{ui.sex_female}</option>
              </select>
            </label>
          </div>

          <div className="actions">
            <button type="button" className="btn" onClick={reset}>
              <IconRefresh size={16} aria-hidden />
              {ui.resetDefaults}
            </button>
          </div>
        </div>

        <div className="panel stack">
          <h2 className="row" style={{ justifyContent: 'flex-start', gap: '0.45rem' }}>
            <IconCalculator size={20} aria-hidden />
            {ui.summaryTitle}
          </h2>

          {calc.ok ? (
            <div className="stack" aria-live="polite">
              <div className="pair">
                <div className="stack" style={{ gap: '0.2rem' }}>
                  <span className="meta">
                    {ui.heroBmiLabel} · {ui[`standardShort_${calc.data.standard}`]}
                  </span>
                  <span
                    className="stat"
                    dir="ltr"
                    style={{ color: getBmiColor(calc.data.bmiCategory) }}
                  >
                    {fmtDec1(lang, calc.data.bmi)}
                  </span>
                  <strong style={{ color: getBmiColor(calc.data.bmiCategory) }}>
                    {ui[`bmiCat_${calc.data.bmiCategory}`]}
                  </strong>
                </div>

                <div className="stack" style={{ gap: '0.2rem' }}>
                  <span className="meta">{ui.heroWhtrLabel}</span>
                  <span
                    className="stat"
                    dir="ltr"
                    style={{ color: getWhtrColor(calc.data.whtrCategory) }}
                  >
                    {fmtDec2(lang, calc.data.whtr)}
                  </span>
                  <strong style={{ color: getWhtrColor(calc.data.whtrCategory) }}>
                    {ui[`whtrCat_${calc.data.whtrCategory}`]}
                  </strong>
                </div>
              </div>

              {calc.data.disagreementFlag && (
                <div
                  role="alert"
                  className="panel row"
                  style={{
                    justifyContent: 'flex-start',
                    alignItems: 'flex-start',
                    gap: '0.5rem',
                    borderColor: '#d97706',
                    color: '#b45309',
                  }}
                >
                  <IconAlertTriangle size={18} aria-hidden />
                  <span>{ui.disagreementNote}</span>
                </div>
              )}

              {cutoffShift && (
                <p
                  className="row meta"
                  style={{ justifyContent: 'flex-start', gap: '0.45rem', color: '#b45309' }}
                >
                  <IconInfoCircle size={16} aria-hidden />
                  <span>{ui.cutoffShiftNote}</span>
                </p>
              )}

              <div className="stack">
                <div className="row">
                  <span>{ui.newBmiLabel}</span>
                  <strong dir="ltr">
                    {fmtDec1(lang, calc.data.newBmi)} ({fmtSignedDec1(lang, calc.data.newBmiDelta)}{' '}
                    {ui.vsStandard})
                  </strong>
                </div>
                <div className="row">
                  <span>{ui.ponderalLabel}</span>
                  <strong dir="ltr">
                    {fmtDec1(lang, calc.data.ponderalIndex)} {ui.ponderalUnit}
                  </strong>
                </div>
                <div className="row">
                  <span>{ui.briLabel}</span>
                  <strong dir="ltr">{fmtDec2(lang, calc.data.bri)}</strong>
                </div>
                {calc.data.whr !== null && calc.data.whrCategory !== null && (
                  <div className="row">
                    <span>{ui.whrLabel}</span>
                    <strong dir="ltr">
                      {fmtDec2(lang, calc.data.whr)} · {ui[`whrCat_${calc.data.whrCategory}`]}
                    </strong>
                  </div>
                )}
              </div>

              <div className="panel stack" style={{ padding: '0.85rem 1rem' }}>
                <span className="meta">{ui.targetsTitle}</span>
                <div className="row">
                  <span>{ui.healthyWeightLabel}</span>
                  <strong dir="ltr">
                    {form.unit === 'metric'
                      ? fmtRange(lang, calc.data.healthyWeightMinKg, calc.data.healthyWeightMaxKg, 1)
                      : fmtRange(
                          lang,
                          calc.data.healthyWeightMinLb,
                          calc.data.healthyWeightMaxLb,
                          1,
                        )}{' '}
                    {weightUnit}
                  </strong>
                </div>
                <div className="meta" dir="ltr">
                  {calc.data.weightDeltaToHealthyKg === 0 ? (
                    <span
                      className="row"
                      style={{ justifyContent: 'flex-start', gap: '0.35rem', color: '#059669' }}
                    >
                      <IconCircleCheck size={15} aria-hidden />
                      {ui.withinRange}
                    </span>
                  ) : calc.data.weightDeltaToHealthyKg < 0 ? (
                    `${fmtSignedDec1(
                      lang,
                      form.unit === 'metric'
                        ? calc.data.weightDeltaToHealthyKg
                        : calc.data.weightDeltaToHealthyLb,
                    )} ${weightUnit} ${ui.toUpperRange}`
                  ) : (
                    `${fmtSignedDec1(
                      lang,
                      form.unit === 'metric'
                        ? calc.data.weightDeltaToHealthyKg
                        : calc.data.weightDeltaToHealthyLb,
                    )} ${weightUnit} ${ui.toLowerRange}`
                  )}
                </div>

                <div className="row">
                  <span>{ui.targetWaistLabel}</span>
                  <strong dir="ltr">
                    {form.unit === 'metric'
                      ? fmtRange(lang, calc.data.targetWaistMinCm, calc.data.targetWaistMaxCm, 1)
                      : fmtRange(
                          lang,
                          calc.data.targetWaistMinIn,
                          calc.data.targetWaistMaxIn,
                          1,
                        )}{' '}
                    {lengthUnit}
                  </strong>
                </div>
                <div className="row">
                  <span>{ui.halfHeightLabel}</span>
                  <strong dir="ltr">
                    {ui.keepWaistUnder}{' '}
                    {fmtDec1(
                      lang,
                      form.unit === 'metric' ? calc.data.halfHeightCm : calc.data.halfHeightIn,
                    )}{' '}
                    {lengthUnit}
                  </strong>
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
          <section className="panel stack">
            <div className="stack" style={{ gap: '0.2rem' }}>
              <h3 className="row" style={{ justifyContent: 'flex-start', gap: '0.45rem' }}>
                <IconActivity size={18} aria-hidden />
                {ui.bmiSpectrumTitle}
              </h3>
              <p className="meta">{ui.bmiSpectrumSubtitle}</p>
            </div>

            <BmiSpectrumSvg data={calc.data} ui={ui} lang={lang} />

            <div className="actions" style={{ gap: '1rem' }}>
              <span className="row meta" style={{ justifyContent: 'flex-start', gap: '0.4rem' }}>
                <span
                  aria-hidden="true"
                  style={{
                    width: '10px',
                    height: '10px',
                    borderRadius: '999px',
                    background: getBmiColor(calc.data.bmiCategory),
                    display: 'inline-block',
                  }}
                />
                {ui.legendStandardBmi}:{' '}
                <strong dir="ltr">{fmtDec1(lang, calc.data.bmi)}</strong>
              </span>
              <span className="row meta" style={{ justifyContent: 'flex-start', gap: '0.4rem' }}>
                <span
                  aria-hidden="true"
                  style={{
                    width: '10px',
                    height: '10px',
                    transform: 'rotate(45deg)',
                    border: '2px solid #111827',
                    background: '#ffffff',
                    display: 'inline-block',
                  }}
                />
                {ui.legendNewBmi}:{' '}
                <strong dir="ltr">{fmtDec1(lang, calc.data.newBmi)}</strong>
              </span>
            </div>
          </section>

          <section className="panel stack">
            <div className="stack" style={{ gap: '0.2rem' }}>
              <h3 className="row" style={{ justifyContent: 'flex-start', gap: '0.45rem' }}>
                <IconActivity size={18} aria-hidden />
                {ui.matrixTitle}
              </h3>
              <p className="meta">{ui.matrixSubtitle}</p>
            </div>

            <WaistHeightMatrixSvg data={calc.data} unit={form.unit} ui={ui} lang={lang} />

            <div className="actions" style={{ gap: '1rem' }}>
              {calc.data.whtrBands.map((band) => (
                <span
                  key={band.category}
                  className="row meta"
                  style={{ justifyContent: 'flex-start', gap: '0.35rem' }}
                >
                  <span
                    aria-hidden="true"
                    style={{
                      width: '12px',
                      height: '12px',
                      borderRadius: '2px',
                      background: band.color,
                      opacity: 0.45,
                      border: `1px solid ${band.color}`,
                      display: 'inline-block',
                    }}
                  />
                  {ui[`zone_${band.category}`]}
                </span>
              ))}
            </div>
          </section>

          <div className="split">
            <section className="panel stack">
              <h3 className="row" style={{ justifyContent: 'flex-start', gap: '0.45rem' }}>
                <IconTable size={18} aria-hidden />
                {ui.compareTableTitle}
              </h3>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.indexCol}</th>
                      <th>{ui.formulaCol}</th>
                      <th>{ui.valueCol}</th>
                      <th>{ui.statusCol}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>
                        <strong>{ui.heroBmiLabel}</strong>
                      </td>
                      <td dir="ltr">{ui.formulaBmi}</td>
                      <td dir="ltr">
                        <strong>{fmtDec1(lang, calc.data.bmi)}</strong>
                      </td>
                      <td style={{ color: getBmiColor(calc.data.bmiCategory) }}>
                        {ui[`bmiCat_${calc.data.bmiCategory}`]}
                      </td>
                    </tr>
                    <tr>
                      <td>
                        <strong>{ui.newBmiLabel}</strong>
                      </td>
                      <td dir="ltr">{ui.formulaNewBmi}</td>
                      <td dir="ltr">
                        <strong>{fmtDec1(lang, calc.data.newBmi)}</strong>
                      </td>
                      <td style={{ color: getBmiColor(calc.data.newBmiCategory) }}>
                        {ui[`bmiCat_${calc.data.newBmiCategory}`]}
                      </td>
                    </tr>
                    <tr>
                      <td>
                        <strong>{ui.heroWhtrLabel}</strong>
                      </td>
                      <td dir="ltr">{ui.formulaWhtr}</td>
                      <td dir="ltr">
                        <strong>{fmtDec2(lang, calc.data.whtr)}</strong>
                      </td>
                      <td style={{ color: getWhtrColor(calc.data.whtrCategory) }}>
                        {ui[`whtrCat_${calc.data.whtrCategory}`]}
                      </td>
                    </tr>
                    <tr>
                      <td>
                        <strong>{ui.ponderalLabel}</strong>
                      </td>
                      <td dir="ltr">{ui.formulaPonderal}</td>
                      <td dir="ltr">
                        <strong>
                          {fmtDec1(lang, calc.data.ponderalIndex)} {ui.ponderalUnit}
                        </strong>
                      </td>
                      <td>{ui[`ponderalCat_${calc.data.ponderalCategory}`]}</td>
                    </tr>
                    <tr>
                      <td>
                        <strong>{ui.briLabel}</strong>
                      </td>
                      <td dir="ltr">{ui.formulaBri}</td>
                      <td dir="ltr">
                        <strong>{fmtDec2(lang, calc.data.bri)}</strong>
                      </td>
                      <td>{ui[`briCat_${calc.data.briCategory}`]}</td>
                    </tr>
                    {calc.data.whr !== null && calc.data.whrCategory !== null && (
                      <tr>
                        <td>
                          <strong>{ui.whrLabel}</strong>
                        </td>
                        <td dir="ltr">{ui.formulaWhr}</td>
                        <td dir="ltr">
                          <strong>{fmtDec2(lang, calc.data.whr)}</strong>
                        </td>
                        <td>{ui[`whrCat_${calc.data.whrCategory}`]}</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="panel stack">
              <h3 className="row" style={{ justifyContent: 'flex-start', gap: '0.45rem' }}>
                <IconTable size={18} aria-hidden />
                {ui.refTableTitle}
              </h3>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.categoryCol}</th>
                      <th>
                        {ui.globalCol}
                        {form.standard === 'global' ? ` (${ui.activeBadge})` : ''}
                      </th>
                      <th>
                        {ui.asianCol}
                        {form.standard === 'asian' ? ` (${ui.activeBadge})` : ''}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {refRows.map((row) => {
                      const isActiveGlobal =
                        form.standard === 'global' && calc.data.bmiGlobalCategory === row.key;
                      const isActiveAsian =
                        form.standard === 'asian' && calc.data.bmiAsianCategory === row.key;
                      return (
                        <tr key={row.key}>
                          <td>{ui[`bmiCat_${row.key}`]}</td>
                          <td dir="ltr">
                            {isActiveGlobal ? <strong>{row.globalRange}</strong> : row.globalRange}
                          </td>
                          <td dir="ltr">
                            {isActiveAsian ? <strong>{row.asianRange}</strong> : row.asianRange}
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
