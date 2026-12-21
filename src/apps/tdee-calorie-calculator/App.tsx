import { useEffect, useRef, useState } from 'react';
import {
  IconActivity,
  IconAdjustments,
  IconAlertTriangle,
  IconCalculator,
  IconCalendar,
  IconCircleCheck,
  IconInfoCircle,
  IconRefresh,
  IconSparkles,
  IconTable,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  ACTIVITY_LEVEL_LIST,
  BMR_FORMULA_LIST,
  buildPlanSummaryText,
  buildProjectionCsv,
  calculateTdee,
  cmToFtIn,
  DEFAULT_INPUT,
  ftInToCm,
  GOAL_LIST,
  kgToLb,
  lbToKg,
  LIMITS,
  MACRO_COLORS,
  MACRO_PRESET_LIST,
  MACRO_PRESETS,
  PRESET_LIST,
  PRESET_PROFILES,
  rebalanceMacros,
  type ActivityLevel,
  type BmrFormula,
  type GoalId,
  type MacroKey,
  type MacroPresetId,
  type MacroSplit,
  type PresetId,
  type Sex,
  type TdeeInput,
  type TdeeResult,
  type UnitSystem,
} from './tdee';

interface FormState {
  unit: UnitSystem;
  sex: Sex;
  age: string;
  weight: string;
  heightCm: string;
  heightFt: string;
  heightIn: string;
  bodyFat: string;
  goalWeight: string;
  formula: BmrFormula;
  activity: ActivityLevel;
  customMultiplier: string;
  goal: GoalId;
  macroPreset: MacroPresetId;
  macroSplit: MacroSplit;
}

interface CanonicalMetrics {
  weightKg: number | null;
  heightCm: number | null;
  goalWeightKg: number | null;
}

const MACRO_KEYS: readonly MacroKey[] = ['protein', 'carbs', 'fat'] as const;

function roundDec(val: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(val * factor) / factor;
}

function toFormState(input: TdeeInput, unit: UnitSystem): FormState {
  const { feet, inches } = cmToFtIn(input.heightCm);
  return {
    unit,
    sex: input.sex,
    age: String(input.age),
    weight:
      unit === 'metric'
        ? String(roundDec(input.weightKg, 1))
        : String(roundDec(kgToLb(input.weightKg), 1)),
    heightCm: String(roundDec(input.heightCm, 1)),
    heightFt: String(feet),
    heightIn: String(inches),
    bodyFat: input.bodyFatPct === null ? '' : String(input.bodyFatPct),
    goalWeight:
      input.goalWeightKg === null
        ? ''
        : unit === 'metric'
          ? String(roundDec(input.goalWeightKg, 1))
          : String(roundDec(kgToLb(input.goalWeightKg), 1)),
    formula: input.formula,
    activity: input.activity,
    customMultiplier: String(input.customMultiplier),
    goal: input.goal,
    macroPreset: input.macroPreset,
    macroSplit: { ...input.macroSplit },
  };
}

function parseRequiredNum(raw: string): number {
  const trimmed = raw.trim();
  if (trimmed === '') return Number.NaN;
  return Number(trimmed);
}

function parseOptionalNum(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  return Number(trimmed);
}

function getTodayIsoLocal(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function fmtInt(lang: AppProps['lang'], value: number): string {
  return formatNumber(lang, value, { maximumFractionDigits: 0 });
}

function fmtDec1(lang: AppProps['lang'], value: number): string {
  return formatNumber(lang, value, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

function fmtDec2(lang: AppProps['lang'], value: number): string {
  return formatNumber(lang, value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function fmtSignedInt(lang: AppProps['lang'], value: number): string {
  if (value > 0) return `+${fmtInt(lang, value)}`;
  return fmtInt(lang, value);
}

function fmtSignedDec(lang: AppProps['lang'], value: number, digits = 1): string {
  const formatted = formatNumber(lang, Math.abs(value), {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  if (value > 0.005) return `+${formatted}`;
  if (value < -0.005) return `−${formatted}`;
  return formatted;
}

function buildInputFromForm(
  form: FormState,
  canonical: CanonicalMetrics,
  startDateIso?: string,
): TdeeInput {
  let weightKg: number;
  if (canonical.weightKg !== null) {
    weightKg = canonical.weightKg;
  } else {
    const rawW = parseRequiredNum(form.weight);
    weightKg = form.unit === 'metric' ? rawW : lbToKg(rawW);
  }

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

  let goalWeightKg: number | null;
  if (form.goalWeight.trim() === '') {
    goalWeightKg = null;
  } else if (canonical.goalWeightKg !== null) {
    goalWeightKg = canonical.goalWeightKg;
  } else {
    const rawG = parseRequiredNum(form.goalWeight);
    goalWeightKg = form.unit === 'metric' ? rawG : lbToKg(rawG);
  }

  return {
    sex: form.sex,
    age: parseRequiredNum(form.age),
    weightKg,
    heightCm,
    bodyFatPct: parseOptionalNum(form.bodyFat),
    formula: form.formula,
    activity: form.activity,
    customMultiplier: parseRequiredNum(form.customMultiplier),
    goal: form.goal,
    macroPreset: form.macroPreset,
    macroSplit: form.macroSplit,
    goalWeightKg,
    startDateIso,
  };
}

function MacroDonutSvg({
  data,
  ui,
  lang,
}: {
  data: TdeeResult;
  ui: Record<string, string>;
  lang: AppProps['lang'];
}) {
  const size = 188;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 68;
  const strokeWidth = 22;
  const circumference = 2 * Math.PI * radius;

  let cumulativeOffset = 0;
  const segments = data.macros.map((m) => {
    const segLen = (m.pct / 100) * circumference;
    const dashOffset = -cumulativeOffset;
    cumulativeOffset += segLen;
    return {
      key: m.key,
      color: MACRO_COLORS[m.key],
      dashArray: `${Math.max(0, segLen - 1.5)} ${circumference}`,
      dashOffset,
    };
  });

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={ui.donutAriaLabel}
      style={{ width: '100%', maxWidth: '188px', height: 'auto', display: 'block' }}
    >
      <circle
        cx={cx}
        cy={cy}
        r={radius}
        fill="none"
        stroke="currentColor"
        strokeOpacity={0.1}
        strokeWidth={strokeWidth}
      />
      {segments.map((seg) => (
        <circle
          key={seg.key}
          cx={cx}
          cy={cy}
          r={radius}
          fill="none"
          stroke={seg.color}
          strokeWidth={strokeWidth}
          strokeDasharray={seg.dashArray}
          strokeDashoffset={seg.dashOffset}
          transform={`rotate(-90 ${cx} ${cy})`}
        />
      ))}
      <text
        x={cx}
        y={cy - 4}
        textAnchor="middle"
        fill="currentColor"
        fontSize={22}
        fontWeight={700}
      >
        {fmtInt(lang, data.targetCalories)}
      </text>
      <text
        x={cx}
        y={cy + 16}
        textAnchor="middle"
        fill="currentColor"
        fillOpacity={0.7}
        fontSize={12}
      >
        {ui.kcalUnit}
      </text>
    </svg>
  );
}

function MacroStackedBarSvg({
  data,
  ui,
  lang,
}: {
  data: TdeeResult;
  ui: Record<string, string>;
  lang: AppProps['lang'];
}) {
  const width = 640;
  const height = 44;
  let cursor = 0;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={ui.macroBarAriaLabel}
      style={{ width: '100%', height: 'auto', display: 'block' }}
    >
      <rect x={0} y={4} width={width} height={36} rx={6} fill="currentColor" fillOpacity={0.08} />
      {data.macros.map((m, idx) => {
        const w = (m.pct / 100) * width;
        const x = cursor;
        cursor += w;
        if (w <= 0.5) return null;
        return (
          <g key={m.key}>
            <rect
              x={x}
              y={4}
              width={w}
              height={36}
              fill={MACRO_COLORS[m.key]}
              rx={idx === 0 || idx === data.macros.length - 1 ? 6 : 0}
              stroke="#ffffff"
              strokeOpacity={0.5}
              strokeWidth={1}
            />
            {w >= 72 && (
              <text
                x={x + w / 2}
                y={26}
                textAnchor="middle"
                fill="#ffffff"
                fontSize={12}
                fontWeight={700}
              >
                {`${fmtInt(lang, m.grams)}${ui.gramUnit} · ${formatPercent(lang, m.pct / 100)}`}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

function ProjectionChartSvg({
  data,
  unit,
  ui,
  lang,
}: {
  data: TdeeResult;
  unit: UnitSystem;
  ui: Record<string, string>;
  lang: AppProps['lang'];
}) {
  const proj = data.projection;
  if (!proj) return null;

  const width = 680;
  const height = 250;
  const padLeft = 56;
  const padRight = 24;
  const padTop = 20;
  const padBottom = 40;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const unitLabel = unit === 'metric' ? ui.kgUnit : ui.lbUnit;
  const pts = proj.timeline.map((pt) => ({
    week: pt.week,
    linear: unit === 'metric' ? pt.linearWeightKg : pt.linearWeightLb,
    adapted: unit === 'metric' ? pt.adaptedWeightKg : pt.adaptedWeightLb,
  }));
  const goalVal = unit === 'metric' ? proj.goalWeightKg : proj.goalWeightLb;

  const allVals = pts.flatMap((p) => [p.linear, p.adapted]);
  allVals.push(goalVal);
  const rawMin = Math.min(...allVals);
  const rawMax = Math.max(...allVals);
  const padVal = Math.max(unit === 'metric' ? 1.5 : 3, (rawMax - rawMin) * 0.14);
  const minY = Math.floor((rawMin - padVal) * 2) / 2;
  const maxY = Math.ceil((rawMax + padVal) * 2) / 2;
  const spanY = Math.max(1, maxY - minY);

  const xOf = (week: number) => padLeft + (week / LIMITS.projectionWeeks) * plotW;
  const yOf = (val: number) => padTop + (1 - (val - minY) / spanY) * plotH;

  const yTickCount = 4;
  const yTicks: number[] = [];
  for (let i = 0; i <= yTickCount; i++) {
    yTicks.push(minY + (spanY * i) / yTickCount);
  }
  const xTicks = [0, 2, 4, 6, 8, 10, 12];

  const linearPath = pts
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xOf(p.week).toFixed(1)} ${yOf(p.linear).toFixed(1)}`)
    .join(' ');
  const adaptedPath = pts
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xOf(p.week).toFixed(1)} ${yOf(p.adapted).toFixed(1)}`)
    .join(' ');

  const goalY = yOf(goalVal);
  const lastPt = pts[pts.length - 1];

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={ui.projectionAriaLabel}
      style={{ width: '100%', height: 'auto', display: 'block' }}
    >
      {/* Horizontal gridlines */}
      {yTicks.map((val, idx) => {
        const y = yOf(val);
        return (
          <g key={idx}>
            <line
              x1={padLeft}
              y1={y}
              x2={width - padRight}
              y2={y}
              stroke="currentColor"
              strokeOpacity={0.12}
            />
            <text
              x={padLeft - 8}
              y={y + 4}
              textAnchor="end"
              fill="currentColor"
              fillOpacity={0.72}
              fontSize={11}
            >
              {fmtDec1(lang, val)}
            </text>
          </g>
        );
      })}

      {/* Vertical week ticks */}
      {xTicks.map((wk) => {
        const x = xOf(wk);
        return (
          <g key={wk}>
            <line
              x1={x}
              y1={padTop}
              x2={x}
              y2={padTop + plotH}
              stroke="currentColor"
              strokeOpacity={0.07}
            />
            <text
              x={x}
              y={height - 18}
              textAnchor="middle"
              fill="currentColor"
              fillOpacity={0.72}
              fontSize={11}
            >
              {fmtInt(lang, wk)}
            </text>
          </g>
        );
      })}

      <text
        x={padLeft + plotW / 2}
        y={height - 2}
        textAnchor="middle"
        fill="currentColor"
        fillOpacity={0.65}
        fontSize={11}
      >
        {ui.axisWeek}
      </text>

      {/* Goal weight reference line */}
      <line
        x1={padLeft}
        y1={goalY}
        x2={width - padRight}
        y2={goalY}
        stroke="#059669"
        strokeWidth={1.5}
        strokeDasharray="6 4"
        strokeOpacity={0.85}
      />
      <text
        x={padLeft + 6}
        y={Math.max(padTop + 12, goalY - 6)}
        fill="#059669"
        fontSize={11}
        fontWeight={600}
      >
        {`${ui.legendGoal}: ${fmtDec1(lang, goalVal)} ${unitLabel}`}
      </text>

      {/* Adapted curve */}
      <path
        d={adaptedPath}
        fill="none"
        stroke="#d97706"
        strokeWidth={2}
        strokeDasharray="5 4"
      />

      {/* Linear rule curve */}
      <path d={linearPath} fill="none" stroke="#2563eb" strokeWidth={2.5} />

      {/* Start and end markers */}
      <circle cx={xOf(0)} cy={yOf(pts[0].linear)} r={4.5} fill="#2563eb" stroke="#ffffff" strokeWidth={1.5} />
      <circle
        cx={xOf(LIMITS.projectionWeeks)}
        cy={yOf(lastPt.linear)}
        r={4.5}
        fill="#2563eb"
        stroke="#ffffff"
        strokeWidth={1.5}
      />
      <circle
        cx={xOf(LIMITS.projectionWeeks)}
        cy={yOf(lastPt.adapted)}
        r={4}
        fill="#d97706"
        stroke="#ffffff"
        strokeWidth={1.5}
      />
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [form, setForm] = useState<FormState>(() => toFormState(DEFAULT_INPUT, 'metric'));
  const [todayIso, setTodayIso] = useState<string | undefined>(undefined);
  const canonicalRef = useRef<CanonicalMetrics>({
    weightKg: DEFAULT_INPUT.weightKg,
    heightCm: DEFAULT_INPUT.heightCm,
    goalWeightKg: DEFAULT_INPUT.goalWeightKg,
  });

  useEffect(() => {
    setTodayIso(getTodayIsoLocal());
  }, []);

  const input = buildInputFromForm(form, canonicalRef.current, todayIso);
  const calc = calculateTdee(input);

  const switchUnit = (nextUnit: UnitSystem) => {
    if (nextUnit === form.unit) return;
    const current = buildInputFromForm(form, canonicalRef.current, todayIso);
    const weightKg = Number.isFinite(current.weightKg) ? current.weightKg : null;
    const heightCm = Number.isFinite(current.heightCm) ? current.heightCm : null;
    const goalWeightKg =
      current.goalWeightKg !== null && Number.isFinite(current.goalWeightKg)
        ? current.goalWeightKg
        : null;

    canonicalRef.current = { weightKg, heightCm, goalWeightKg };

    setForm((prev) => {
      const nextWeight =
        weightKg === null
          ? prev.weight
          : nextUnit === 'metric'
            ? String(roundDec(weightKg, 1))
            : String(roundDec(kgToLb(weightKg), 1));
      const ftIn = heightCm === null ? null : cmToFtIn(heightCm);
      const nextGoalWeight =
        goalWeightKg === null
          ? ''
          : nextUnit === 'metric'
            ? String(roundDec(goalWeightKg, 1))
            : String(roundDec(kgToLb(goalWeightKg), 1));

      return {
        ...prev,
        unit: nextUnit,
        weight: nextWeight,
        heightCm: heightCm === null ? prev.heightCm : String(roundDec(heightCm, 1)),
        heightFt: ftIn === null ? prev.heightFt : String(ftIn.feet),
        heightIn: ftIn === null ? prev.heightIn : String(ftIn.inches),
        goalWeight: nextGoalWeight,
      };
    });
  };

  const applyPreset = (presetId: PresetId) => {
    const preset = PRESET_PROFILES[presetId];
    canonicalRef.current = {
      weightKg: preset.weightKg,
      heightCm: preset.heightCm,
      goalWeightKg: preset.goalWeightKg,
    };
    setForm(toFormState(preset, form.unit));
  };

  const reset = () => {
    canonicalRef.current = {
      weightKg: DEFAULT_INPUT.weightKg,
      heightCm: DEFAULT_INPUT.heightCm,
      goalWeightKg: DEFAULT_INPUT.goalWeightKg,
    };
    setForm(toFormState(DEFAULT_INPUT, form.unit));
  };

  const handleMacroPresetChange = (nextPreset: MacroPresetId) => {
    if (nextPreset === 'custom') {
      setForm((prev) => ({ ...prev, macroPreset: 'custom' }));
      return;
    }
    setForm((prev) => ({
      ...prev,
      macroPreset: nextPreset,
      macroSplit: { ...MACRO_PRESETS[nextPreset] },
    }));
  };

  const handleMacroSlider = (key: MacroKey, val: number) => {
    setForm((prev) => ({
      ...prev,
      macroPreset: 'custom',
      macroSplit: rebalanceMacros(prev.macroSplit, key, val),
    }));
  };

  const pickSaferGoal = () => {
    if (!calc.ok) return;
    const safeOption =
      calc.data.goalOptions.find((g) => !g.belowSafetyFloor) ??
      calc.data.goalOptions[calc.data.goalOptions.length - 1];
    setForm((prev) => ({ ...prev, goal: safeOption.id }));
  };

  const unitLabel = form.unit === 'metric' ? ui.kgUnit : ui.lbUnit;

  const summaryText = calc.ok
    ? buildPlanSummaryText(calc.data, {
        title: ui.planTitle,
        bmrLabel: ui.bmrStat,
        tdeeLabel: ui.tdeeStat,
        targetLabel: ui.heroTargetLabel,
        formulaLabel: ui.formulaLabel,
        activityLabel: ui.activityLabel,
        goalLabel: ui.goalLabel,
        macrosLabel: ui.macroCol,
        proteinName: ui.macro_protein,
        carbsName: ui.macro_carbs,
        fatName: ui.macro_fat,
        kcalUnit: ui.kcalUnit,
        gramUnit: ui.gramUnit,
        perDay: ui.perDay,
        etaLabel: ui.etaLabel,
        weeksUnit: ui.weeksUnit,
        formulaName: ui[`formula_${calc.data.formula}`],
        activityName: ui[`activityShort_${calc.data.activity}`],
        goalName: ui[`goalShort_${calc.data.goal}`],
      })
    : '';

  const csvText = calc.ok && calc.data.projection
    ? buildProjectionCsv(calc.data, form.unit, {
        week: ui.weekCol,
        date: ui.dateCol,
        linearWeight: ui.linearCol,
        adaptedWeight: ui.adaptedCol,
        cumulativeChange: ui.changeCol,
        dailyTdee: ui.weekTdeeCol,
        dailyBalance: ui.weekBalanceCol,
        kcalUnit: ui.kcalUnit,
      })
    : '';

  const formulaLabels: Record<BmrFormula, string> = {
    mifflin: ui.formula_mifflin,
    harris: ui.formula_harris,
    katch: ui.formula_katch,
  };

  const mealLabelMap: Record<3 | 4 | 5, string> = {
    3: ui.mealsLabel3,
    4: ui.mealsLabel4,
    5: ui.mealsLabel5,
  };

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

          <div className="pair">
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
          </div>

          <div className="pair">
            <label>
              {form.unit === 'metric' ? ui.weightLabelMetric : ui.weightLabelImperial}
              <input
                type="number"
                min={form.unit === 'metric' ? LIMITS.minWeightKg : 66}
                max={form.unit === 'metric' ? LIMITS.maxWeightKg : 661}
                step={0.1}
                value={form.weight}
                onChange={(e) => {
                  canonicalRef.current = { ...canonicalRef.current, weightKg: null };
                  setForm((prev) => ({ ...prev, weight: e.target.value }));
                }}
              />
            </label>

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
                    step={0.5}
                    value={form.heightIn}
                    onChange={(e) => {
                      canonicalRef.current = { ...canonicalRef.current, heightCm: null };
                      setForm((prev) => ({ ...prev, heightIn: e.target.value }));
                    }}
                  />
                </label>
              </div>
            )}
          </div>

          <div className="pair">
            <label>
              {ui.bodyFatLabel}
              <input
                type="number"
                min={LIMITS.minBodyFatPct}
                max={LIMITS.maxBodyFatPct}
                step={0.5}
                placeholder={ui.bodyFatPlaceholder}
                value={form.bodyFat}
                onChange={(e) => setForm((prev) => ({ ...prev, bodyFat: e.target.value }))}
              />
            </label>
            <label>
              {form.unit === 'metric' ? ui.goalWeightLabelMetric : ui.goalWeightLabelImperial}
              <input
                type="number"
                min={form.unit === 'metric' ? LIMITS.minGoalWeightKg : 66}
                max={form.unit === 'metric' ? LIMITS.maxGoalWeightKg : 661}
                step={0.1}
                placeholder={ui.goalWeightPlaceholder}
                value={form.goalWeight}
                onChange={(e) => {
                  canonicalRef.current = { ...canonicalRef.current, goalWeightKg: null };
                  setForm((prev) => ({ ...prev, goalWeight: e.target.value }));
                }}
              />
            </label>
          </div>

          <label>
            {ui.formulaLabel}
            <select
              value={form.formula}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, formula: e.target.value as BmrFormula }))
              }
            >
              {BMR_FORMULA_LIST.map((f) => (
                <option key={f} value={f}>
                  {ui[`formula_${f}`]}
                </option>
              ))}
            </select>
          </label>

          <label>
            {ui.activityLabel}
            <select
              value={form.activity}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, activity: e.target.value as ActivityLevel }))
              }
            >
              {ACTIVITY_LEVEL_LIST.map((act) => (
                <option key={act} value={act}>
                  {ui[`activity_${act}`]}
                </option>
              ))}
            </select>
          </label>

          {form.activity === 'custom' && (
            <label>
              {ui.customMultiplierLabel}
              <input
                type="number"
                min={LIMITS.minCustomActivity}
                max={LIMITS.maxCustomActivity}
                step={0.05}
                value={form.customMultiplier}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, customMultiplier: e.target.value }))
                }
              />
            </label>
          )}

          <label>
            {ui.goalLabel}
            <select
              value={form.goal}
              onChange={(e) => setForm((prev) => ({ ...prev, goal: e.target.value as GoalId }))}
            >
              {GOAL_LIST.map((g) => (
                <option key={g} value={g}>
                  {ui[`goal_${g}`]}
                </option>
              ))}
            </select>
          </label>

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
              <div
                className="row"
                style={{ alignItems: 'center', gap: '1.25rem', flexWrap: 'wrap' }}
              >
                <div className="stack" style={{ flex: '1 1 180px' }}>
                  <span className="meta">
                    {ui.heroTargetLabel} · {ui[`goalShort_${calc.data.goal}`]}
                  </span>
                  <span className="stat" dir="ltr">
                    {fmtInt(lang, calc.data.targetCalories)} {ui.kcalUnit}
                    {ui.perDay}
                  </span>
                  <div className="stack" style={{ gap: '0.35rem' }}>
                    {calc.data.macros.map((m) => (
                      <div key={m.key} className="row">
                        <span
                          className="row"
                          style={{ justifyContent: 'flex-start', gap: '0.4rem' }}
                        >
                          <span
                            aria-hidden="true"
                            style={{
                              width: '10px',
                              height: '10px',
                              borderRadius: '2px',
                              background: MACRO_COLORS[m.key],
                              display: 'inline-block',
                            }}
                          />
                          {ui[`macro_${m.key}`]}
                        </span>
                        <strong dir="ltr">
                          {fmtInt(lang, m.grams)}
                          {ui.gramUnit} ({formatPercent(lang, m.pct / 100)})
                        </strong>
                      </div>
                    ))}
                  </div>
                </div>

                <MacroDonutSvg data={calc.data} ui={ui} lang={lang} />
              </div>

              {calc.data.belowSafetyFloor && (
                <div role="alert" className="panel stack" style={{ borderColor: '#d97706' }}>
                  <p
                    className="row"
                    style={{ justifyContent: 'flex-start', gap: '0.5rem', color: '#b45309' }}
                  >
                    <IconAlertTriangle size={18} aria-hidden />
                    <span>
                      <strong>{ui.safetyFloorWarningPrefix}</strong>{' '}
                      <span dir="ltr">
                        {fmtInt(lang, calc.data.safetyFloorCalories)} {ui.kcalUnit}
                      </span>{' '}
                      {ui.safetyFloorWarningBody}
                    </span>
                  </p>
                  <div className="actions">
                    <button type="button" className="btn" onClick={pickSaferGoal}>
                      {ui.useSafeFloorBtn}
                    </button>
                  </div>
                </div>
              )}

              {!calc.data.belowSafetyFloor && calc.data.highDeficitPctWarning && (
                <p
                  role="alert"
                  className="row"
                  style={{ justifyContent: 'flex-start', gap: '0.5rem', color: '#b45309' }}
                >
                  <IconAlertTriangle size={18} aria-hidden />
                  <span>{ui.highDeficitWarning}</span>
                </p>
              )}

              <div className="stack">
                <div className="row">
                  <span>{ui.tdeeStat}</span>
                  <strong dir="ltr">
                    {fmtInt(lang, calc.data.tdee)} {ui.kcalUnit}
                    {ui.perDay}
                  </strong>
                </div>
                <div className="row">
                  <span>{ui.bmrStat}</span>
                  <strong dir="ltr">
                    {fmtInt(lang, calc.data.bmr)} {ui.kcalUnit}
                    {ui.perDay}
                  </strong>
                </div>
                <div className="row">
                  <span>{ui.multiplierStat}</span>
                  <strong dir="ltr">×{fmtDec2(lang, calc.data.activityMultiplier)}</strong>
                </div>
                <div className="row">
                  <span>{ui.bmiStat}</span>
                  <strong dir="ltr">{fmtDec1(lang, calc.data.bmi)}</strong>
                </div>
                {calc.data.leanBodyMassKg !== null && calc.data.leanBodyMassLb !== null && (
                  <div className="row">
                    <span>{ui.lbmStat}</span>
                    <strong dir="ltr">
                      {fmtDec1(
                        lang,
                        form.unit === 'metric'
                          ? calc.data.leanBodyMassKg
                          : calc.data.leanBodyMassLb,
                      )}{' '}
                      {unitLabel}
                    </strong>
                  </div>
                )}
              </div>

              <div className="actions">
                <Copy common={common} text={summaryText}>
                  {ui.copySummary}
                </Copy>
                {csvText && (
                  <Download
                    common={common}
                    text={'\ufeff' + csvText}
                    name="tdee-12-week-projection.csv"
                    type="text/csv"
                  />
                )}
              </div>

              <p className="meta row" style={{ justifyContent: 'flex-start', gap: '0.4rem' }}>
                <IconInfoCircle size={16} aria-hidden />
                <span>{ui.disclaimer}</span>
              </p>
            </div>
          ) : (
            !calc.ok && <p role="alert">{ui[`err_${calc.error}`] ?? ui.err_invalidNumber}</p>
          )}
        </div>
      </div>

      {calc.ok && (
        <>
          <section className="panel stack">
            <h3 className="row" style={{ justifyContent: 'flex-start', gap: '0.45rem' }}>
              <IconActivity size={18} aria-hidden />
              {ui.macroSectionTitle}
            </h3>

            <label>
              {ui.macroPresetLabel}
              <select
                value={form.macroPreset}
                onChange={(e) => handleMacroPresetChange(e.target.value as MacroPresetId)}
              >
                {MACRO_PRESET_LIST.map((preset) => (
                  <option key={preset} value={preset}>
                    {ui[`macroPreset_${preset}`]}
                  </option>
                ))}
              </select>
            </label>

            <MacroStackedBarSvg data={calc.data} ui={ui} lang={lang} />

            <div className="stack">
              {MACRO_KEYS.map((key) => (
                <Range
                  key={key}
                  label={ui[`macro_${key}`]}
                  value={calc.data.macroSplit[key]}
                  min={5}
                  max={80}
                  step={1}
                  unit="%"
                  onChange={(val) => handleMacroSlider(key, val)}
                />
              ))}
            </div>

            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.macroCol}</th>
                    <th>{ui.macroShareCol}</th>
                    <th>{ui.macroKcalCol}</th>
                    <th>{ui.macroGramsCol}</th>
                    <th>{ui.macroPerKgCol}</th>
                  </tr>
                </thead>
                <tbody>
                  {calc.data.macros.map((m) => (
                    <tr key={m.key}>
                      <td>
                        <span
                          className="row"
                          style={{ justifyContent: 'flex-start', gap: '0.45rem' }}
                        >
                          <span
                            aria-hidden="true"
                            style={{
                              width: '10px',
                              height: '10px',
                              borderRadius: '2px',
                              background: MACRO_COLORS[m.key],
                              display: 'inline-block',
                            }}
                          />
                          {ui[`macro_${m.key}`]}
                        </span>
                      </td>
                      <td dir="ltr">{formatPercent(lang, m.pct / 100)}</td>
                      <td dir="ltr">
                        {fmtInt(lang, m.calories)} {ui.kcalUnit}
                      </td>
                      <td dir="ltr">
                        <strong>
                          {fmtInt(lang, m.grams)} {ui.gramUnit}
                        </strong>
                      </td>
                      <td dir="ltr">{fmtDec2(lang, m.gramsPerKg)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="stack">
              <span className="meta">{ui.proteinMealsTitle}</span>
              <div className="actions" style={{ gap: '1rem' }}>
                {calc.data.mealProtein.map((row) => (
                  <div key={row.meals} className="panel" style={{ padding: '0.65rem 0.9rem' }}>
                    <div className="meta">{mealLabelMap[row.meals]}</div>
                    <strong dir="ltr">
                      {fmtDec1(lang, row.gramsPerMeal)} {ui.gramUnit} {ui.perMealSuffix}
                    </strong>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <div className="split">
            <section className="panel stack">
              <h3 className="row" style={{ justifyContent: 'flex-start', gap: '0.45rem' }}>
                <IconTable size={18} aria-hidden />
                {ui.formulaCompareTitle}
              </h3>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.formulaCol}</th>
                      <th>{ui.bmrCol}</th>
                      <th>{ui.tdeeCol}</th>
                      <th>{ui.deltaCol}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {calc.data.estimates.map((est) => {
                      const isActive = est.formula === calc.data.formula;
                      return (
                        <tr key={est.formula}>
                          <td>
                            {formulaLabels[est.formula]}
                            {isActive ? ` (${ui.activeBadge})` : ''}
                          </td>
                          <td dir="ltr">
                            {est.available && est.bmr !== null
                              ? `${fmtInt(lang, est.bmr)} ${ui.kcalUnit}`
                              : ui.needsBodyFat}
                          </td>
                          <td dir="ltr">
                            {est.available && est.tdee !== null ? (
                              <strong>
                                {fmtInt(lang, est.tdee)} {ui.kcalUnit}
                              </strong>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td dir="ltr">
                            {est.available && est.deltaFromActive !== null
                              ? est.deltaFromActive === 0
                                ? '0'
                                : `${fmtSignedInt(lang, est.deltaFromActive)} ${ui.kcalUnit}`
                              : '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="panel stack">
              <h3>{ui.goalPlannerTitle}</h3>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.goalCol}</th>
                      <th>{ui.goalDeltaCol}</th>
                      <th>{ui.goalCaloriesCol}</th>
                      <th>{ui.goalRateCol}</th>
                      <th>{ui.goalStatusCol}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {calc.data.goalOptions.map((g) => {
                      const isActive = g.id === calc.data.goal;
                      const rateVal = form.unit === 'metric' ? g.weeklyKg : g.weeklyLb;
                      return (
                        <tr key={g.id}>
                          <td>
                            {isActive ? (
                              <strong>{ui[`goalShort_${g.id}`]}</strong>
                            ) : (
                              ui[`goalShort_${g.id}`]
                            )}
                          </td>
                          <td dir="ltr">{fmtSignedInt(lang, g.deltaKcal)}</td>
                          <td dir="ltr">
                            <strong>{fmtInt(lang, g.calories)}</strong>
                          </td>
                          <td dir="ltr">
                            {fmtSignedDec(lang, rateVal, 2)} {unitLabel}
                            {ui.perWeek}
                          </td>
                          <td>
                            {g.belowSafetyFloor ? (
                              <span
                                className="row"
                                style={{
                                  justifyContent: 'flex-start',
                                  gap: '0.25rem',
                                  color: '#b45309',
                                }}
                              >
                                <IconAlertTriangle size={14} aria-hidden />
                                {ui.statusBelowFloor}
                              </span>
                            ) : (
                              <span
                                className="row"
                                style={{
                                  justifyContent: 'flex-start',
                                  gap: '0.25rem',
                                  color: '#059669',
                                }}
                              >
                                <IconCircleCheck size={14} aria-hidden />
                                {ui.statusSafe}
                              </span>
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

          {calc.data.projection && (
            <section className="panel stack">
              <div className="stack">
                <h3 className="row" style={{ justifyContent: 'flex-start', gap: '0.45rem' }}>
                  <IconCalendar size={18} aria-hidden />
                  {ui.projectionTitle}
                </h3>
                <p className="meta">{ui.projectionSubtitle}</p>
              </div>

              <div className="actions" style={{ gap: '1rem' }}>
                <div className="panel" style={{ padding: '0.65rem 0.9rem' }}>
                  <div className="meta">{ui.totalChangeLabel}</div>
                  <strong dir="ltr">
                    {fmtSignedDec(
                      lang,
                      form.unit === 'metric'
                        ? calc.data.projection.deltaToGoalKg
                        : calc.data.projection.deltaToGoalLb,
                      1,
                    )}{' '}
                    {unitLabel}
                  </strong>
                </div>
                <div className="panel" style={{ padding: '0.65rem 0.9rem' }}>
                  <div className="meta">{ui.weeklyPaceLabel}</div>
                  <strong dir="ltr">
                    {fmtSignedDec(
                      lang,
                      form.unit === 'metric'
                        ? calc.data.projection.weeklyRateKg
                        : calc.data.projection.weeklyRateLb,
                      2,
                    )}{' '}
                    {unitLabel}
                    {ui.perWeek}
                  </strong>
                </div>
                {calc.data.projection.directionStatus === 'onTrack' &&
                  calc.data.projection.estimatedWeeks !== null &&
                  calc.data.projection.estimatedDays !== null && (
                    <div className="panel" style={{ padding: '0.65rem 0.9rem' }}>
                      <div className="meta">{ui.etaLabel}</div>
                      <strong dir="ltr">
                        {fmtDec1(lang, calc.data.projection.estimatedWeeks)} {ui.weeksUnit} (
                        {fmtInt(lang, calc.data.projection.estimatedDays)} {ui.daysUnit})
                      </strong>
                    </div>
                  )}
                {calc.data.projection.directionStatus === 'onTrack' &&
                  calc.data.projection.targetDateIso !== null &&
                  todayIso !== undefined && (
                    <div className="panel" style={{ padding: '0.65rem 0.9rem' }}>
                      <div className="meta">{ui.targetDateLabel}</div>
                      <strong dir="ltr">{calc.data.projection.targetDateIso}</strong>
                    </div>
                  )}
              </div>

              {calc.data.projection.directionStatus === 'atGoal' && (
                <p className="meta">{ui.atGoalNote}</p>
              )}
              {calc.data.projection.directionStatus === 'mismatch' && (
                <p
                  role="alert"
                  className="row"
                  style={{ justifyContent: 'flex-start', gap: '0.5rem', color: '#b45309' }}
                >
                  <IconAlertTriangle size={18} aria-hidden />
                  <span>{ui.mismatchNote}</span>
                </p>
              )}

              <ProjectionChartSvg data={calc.data} unit={form.unit} ui={ui} lang={lang} />

              <div className="actions" style={{ gap: '1rem' }}>
                <span className="row meta" style={{ justifyContent: 'flex-start', gap: '0.35rem' }}>
                  <span
                    aria-hidden="true"
                    style={{
                      width: '14px',
                      height: '3px',
                      background: '#2563eb',
                      display: 'inline-block',
                    }}
                  />
                  {ui.legendLinear}
                </span>
                <span className="row meta" style={{ justifyContent: 'flex-start', gap: '0.35rem' }}>
                  <span
                    aria-hidden="true"
                    style={{
                      width: '14px',
                      height: '3px',
                      borderTop: '2px dashed #d97706',
                      display: 'inline-block',
                    }}
                  />
                  {ui.legendAdapted}
                </span>
                <span className="row meta" style={{ justifyContent: 'flex-start', gap: '0.35rem' }}>
                  <span
                    aria-hidden="true"
                    style={{
                      width: '14px',
                      height: '3px',
                      borderTop: '2px dashed #059669',
                      display: 'inline-block',
                    }}
                  />
                  {ui.legendGoal}
                </span>
              </div>

              <p className="meta">{ui.adaptationNote}</p>

              <details>
                <summary>{ui.timelineTableTitle}</summary>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>{ui.weekCol}</th>
                        <th>{ui.dateCol}</th>
                        <th>
                          {ui.linearCol} ({unitLabel})
                        </th>
                        <th>
                          {ui.adaptedCol} ({unitLabel})
                        </th>
                        <th>
                          {ui.changeCol} ({unitLabel})
                        </th>
                        <th>{ui.weekTdeeCol}</th>
                        <th>{ui.weekBalanceCol}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {calc.data.projection.timeline.map((pt) => {
                        const lin = form.unit === 'metric' ? pt.linearWeightKg : pt.linearWeightLb;
                        const adp =
                          form.unit === 'metric' ? pt.adaptedWeightKg : pt.adaptedWeightLb;
                        const chg =
                          form.unit === 'metric' ? pt.cumulativeDeltaKg : pt.cumulativeDeltaLb;
                        return (
                          <tr key={pt.week}>
                            <td dir="ltr">{fmtInt(lang, pt.week)}</td>
                            <td dir="ltr">{pt.dateIso}</td>
                            <td dir="ltr">{fmtDec1(lang, lin)}</td>
                            <td dir="ltr">{fmtDec1(lang, adp)}</td>
                            <td dir="ltr">{fmtSignedDec(lang, chg, 1)}</td>
                            <td dir="ltr">
                              {fmtInt(lang, pt.dailyTdeeAtWeek)} {ui.kcalUnit}
                            </td>
                            <td dir="ltr">
                              {fmtSignedInt(lang, pt.dailyBalanceKcal)} {ui.kcalUnit}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </details>
            </section>
          )}
        </>
      )}
    </div>
  );
}
