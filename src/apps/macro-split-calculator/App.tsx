import { useId, useMemo, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconArrowsExchange,
  IconCalculator,
  IconCircleCheck,
  IconInfoCircle,
  IconRefresh,
  IconSparkles,
  IconTable,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  ACTIVITY_MULTIPLIERS,
  ACTIVITY_ORDER,
  adjustMacroSplit,
  BOUNDS,
  buildCsvReport,
  buildMealPlanSummary,
  calculateMacros,
  cmToFeetInches,
  DEFAULT_INPUT,
  DIET_ORDER,
  DIET_TEMPLATES,
  feetInchesToCm,
  GOAL_ORDER,
  kgToLb,
  lbToKg,
  validateInput,
  type ActivityId,
  type BmrEquation,
  type DietTemplateId,
  type GoalId,
  type MacroInput,
  type MacroKey,
  type MacroResult,
  type PresetDietId,
  type PresetGoalId,
  type Sex,
  type UnitSystem,
} from './macros';

const MACRO_ORDER: MacroKey[] = ['protein', 'carbs', 'fat'];

const MACRO_COLORS: Record<MacroKey, string> = {
  protein: '#2563eb',
  carbs: '#16a34a',
  fat: '#f59e0b',
};

const MACRO_LABEL_KEYS: Record<MacroKey, string> = {
  protein: 'proteinLabel',
  carbs: 'carbsLabel',
  fat: 'fatLabel',
};

const MACRO_RATE_KEYS: Record<MacroKey, string> = {
  protein: 'proteinKcalRate',
  carbs: 'carbsKcalRate',
  fat: 'fatKcalRate',
};

const ACTIVITY_LABEL_KEYS: Record<ActivityId, { label: string; desc: string }> = {
  sedentary: { label: 'actSedentary', desc: 'actSedentaryDesc' },
  light: { label: 'actLight', desc: 'actLightDesc' },
  moderate: { label: 'actModerate', desc: 'actModerateDesc' },
  'very-active': { label: 'actVeryActive', desc: 'actVeryActiveDesc' },
  athlete: { label: 'actAthlete', desc: 'actAthleteDesc' },
};

const GOAL_LABEL_KEYS: Record<PresetGoalId, string> = {
  'aggressive-cut': 'goalAggressiveCut',
  'moderate-cut': 'goalModerateCut',
  recomp: 'goalRecomp',
  maintain: 'goalMaintain',
  'lean-bulk': 'goalLeanBulk',
  bulk: 'goalBulk',
};

const DIET_LABEL_KEYS: Record<PresetDietId, string> = {
  balanced: 'dietBalanced',
  'high-protein': 'dietHighProtein',
  'lower-carb': 'dietLowerCarb',
  keto: 'dietKeto',
  endurance: 'dietEndurance',
  'plant-based': 'dietPlantBased',
};

function fmtNum(lang: AppProps['lang'], value: number, digits = 0): string {
  return formatNumber(lang, value, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function fmtSignedNum(lang: AppProps['lang'], value: number, digits = 0): string {
  const absFormatted = fmtNum(lang, Math.abs(value), digits);
  if (Math.round(value * Math.pow(10, digits)) === 0) return absFormatted;
  return value > 0 ? `+${absFormatted}` : `-${absFormatted}`;
}

function parseFinite(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return Number.NaN;
  return Number(trimmed);
}

type FormStrings = {
  age: string;
  heightCm: string;
  heightFt: string;
  heightIn: string;
  weightKg: string;
  weightLb: string;
  bodyFatPct: string;
  customOffsetKcal: string;
};

function toFormStrings(input: MacroInput): FormStrings {
  const fi = cmToFeetInches(input.heightCm);
  return {
    age: String(input.age),
    heightCm: String(Math.round(input.heightCm * 10) / 10),
    heightFt: String(fi.feet),
    heightIn: String(fi.inches),
    weightKg: String(Math.round(input.weightKg * 10) / 10),
    weightLb: String(Math.round(kgToLb(input.weightKg) * 10) / 10),
    bodyFatPct: input.bodyFatPct === null ? '' : String(input.bodyFatPct),
    customOffsetKcal: String(input.customOffsetKcal),
  };
}

function MacroDonutSvg({
  lang,
  result,
  activeMacro,
  onSelect,
  ui,
}: {
  lang: AppProps['lang'];
  result: MacroResult;
  activeMacro: MacroKey | null;
  onSelect: (key: MacroKey | null) => void;
  ui: Record<string, string>;
}) {
  const size = 230;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 82;
  const strokeWidth = 28;
  const circumference = 2 * Math.PI * radius;

  const segments: Array<{
    key: MacroKey;
    pct: number;
    dashLen: number;
    dashOffset: number;
    color: string;
  }> = [];

  const cursor = { offset: 0 };
  for (const key of MACRO_ORDER) {
    const pct = result.macros[key].pct;
    const dashLen = (Math.max(0, pct) / 100) * circumference;
    segments.push({
      key,
      pct,
      dashLen,
      dashOffset: -cursor.offset,
      color: MACRO_COLORS[key],
    });
    cursor.offset += dashLen;
  }

  const focused = activeMacro ? result.macros[activeMacro] : null;

  return (
    <svg
      role="img"
      aria-label={ui.donutSvgAria}
      viewBox={`0 0 ${size} ${size}`}
      style={{
        width: '100%',
        maxWidth: '240px',
        height: 'auto',
        display: 'block',
        margin: '0 auto',
        direction: 'ltr',
      }}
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
      <g transform={`rotate(-90 ${cx} ${cy})`}>
        {segments.map((seg) => {
          const isSelected = activeMacro === seg.key;
          const isDimmed = activeMacro !== null && !isSelected;
          return (
            <circle
              key={seg.key}
              cx={cx}
              cy={cy}
              r={radius}
              fill="none"
              stroke={seg.color}
              strokeWidth={isSelected ? strokeWidth + 5 : strokeWidth}
              strokeOpacity={isDimmed ? 0.35 : 0.94}
              strokeDasharray={`${seg.dashLen} ${circumference}`}
              strokeDashoffset={seg.dashOffset}
              style={{ cursor: 'pointer', transition: 'stroke-width 0.16s ease, stroke-opacity 0.16s ease' }}
              onClick={() => onSelect(isSelected ? null : seg.key)}
            />
          );
        })}
      </g>
      <text
        x={cx}
        y={cy - 18}
        textAnchor="middle"
        fontSize={12}
        fill="currentColor"
        opacity={0.72}
      >
        {focused ? ui[MACRO_LABEL_KEYS[focused.key]] : ui.donutTotalLabel}
      </text>
      <text
        x={cx}
        y={cy + 10}
        textAnchor="middle"
        fontSize={26}
        fontWeight={700}
        fill="currentColor"
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {focused
          ? `${fmtNum(lang, focused.grams, 0)}${ui.gramsUnit}`
          : fmtNum(lang, result.targetCalories, 0)}
      </text>
      <text
        x={cx}
        y={cy + 30}
        textAnchor="middle"
        fontSize={12}
        fill="currentColor"
        opacity={0.75}
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {focused
          ? `${fmtNum(lang, focused.kcal, 0)} ${ui.kcalUnit} · ${formatPercent(lang, focused.pct / 100)}`
          : ui.perDayUnit}
      </text>
    </svg>
  );
}

function StackedComparisonSvg({
  lang,
  result,
  ui,
}: {
  lang: AppProps['lang'];
  result: MacroResult;
  ui: Record<string, string>;
}) {
  const width = 560;
  const height = 138;
  const padX = 12;
  const barW = width - padX * 2;
  const barH = 26;

  const rows: Array<{
    key: string;
    label: string;
    yLabel: number;
    yBar: number;
    shares: Record<MacroKey, number>;
  }> = [
    {
      key: 'kcal',
      label: ui.barCalorieShare,
      yLabel: 20,
      yBar: 28,
      shares: {
        protein: result.macros.protein.pct,
        carbs: result.macros.carbs.pct,
        fat: result.macros.fat.pct,
      },
    },
    {
      key: 'grams',
      label: ui.barGramShare,
      yLabel: 84,
      yBar: 92,
      shares: {
        protein: result.macros.protein.gramSharePct,
        carbs: result.macros.carbs.gramSharePct,
        fat: result.macros.fat.gramSharePct,
      },
    },
  ];

  return (
    <svg
      role="img"
      aria-label={ui.stackedSvgAria}
      viewBox={`0 0 ${width} ${height}`}
      style={{ width: '100%', height: 'auto', display: 'block', direction: 'ltr' }}
    >
      {rows.map((row) => {
        const cursor = { x: padX };
        return (
          <g key={row.key}>
            <text
              x={padX}
              y={row.yLabel}
              fontSize={12}
              fontWeight={600}
              fill="currentColor"
              opacity={0.85}
            >
              {row.label}
            </text>
            <rect
              x={padX}
              y={row.yBar}
              width={barW}
              height={barH}
              rx={6}
              fill="currentColor"
              fillOpacity={0.08}
            />
            {MACRO_ORDER.map((mKey) => {
              const pct = Math.max(0, row.shares[mKey]);
              const segW = (pct / 100) * barW;
              const segX = cursor.x;
              cursor.x += segW;
              if (segW <= 0.5) return null;
              return (
                <g key={mKey}>
                  <rect
                    x={segX}
                    y={row.yBar}
                    width={segW}
                    height={barH}
                    rx={segW === barW ? 6 : 0}
                    fill={MACRO_COLORS[mKey]}
                    fillOpacity={0.9}
                  />
                  {segW >= 48 && (
                    <text
                      x={segX + segW / 2}
                      y={row.yBar + barH / 2 + 4}
                      textAnchor="middle"
                      fontSize={11}
                      fontWeight={700}
                      fill="#ffffff"
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {formatPercent(lang, pct / 100)}
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        );
      })}
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps<Record<string, string>>) {
  const uid = useId();
  const dir = getLocale(lang).dir;

  const [input, setInput] = useState<MacroInput>(DEFAULT_INPUT);
  const [form, setForm] = useState<FormStrings>(() => toFormStrings(DEFAULT_INPUT));
  const [activeMacro, setActiveMacro] = useState<MacroKey | null>(null);

  const errors = useMemo(() => validateInput(input), [input]);
  const isValid = errors.length === 0;
  const result = useMemo(() => (isValid ? calculateMacros(input) : null), [input, isValid]);

  const switchUnitSystem = (nextUnit: UnitSystem) => {
    if (nextUnit === input.unitSystem) return;
    setInput((prev) => ({ ...prev, unitSystem: nextUnit }));
    setForm((prev) => {
      if (nextUnit === 'imperial') {
        const fi = cmToFeetInches(input.heightCm);
        const lb = Number.isFinite(input.weightKg)
          ? String(Math.round(kgToLb(input.weightKg) * 10) / 10)
          : '';
        return {
          ...prev,
          heightFt: Number.isFinite(input.heightCm) ? String(fi.feet) : '',
          heightIn: Number.isFinite(input.heightCm) ? String(fi.inches) : '',
          weightLb: lb,
        };
      }
      return {
        ...prev,
        heightCm: Number.isFinite(input.heightCm)
          ? String(Math.round(input.heightCm * 10) / 10)
          : '',
        weightKg: Number.isFinite(input.weightKg)
          ? String(Math.round(input.weightKg * 10) / 10)
          : '',
      };
    });
  };

  const resetDefaults = () => {
    setInput(DEFAULT_INPUT);
    setForm(toFormStrings(DEFAULT_INPUT));
    setActiveMacro(null);
  };

  const updateAge = (raw: string) => {
    setForm((prev) => ({ ...prev, age: raw }));
    setInput((prev) => ({ ...prev, age: parseFinite(raw) }));
  };

  const updateHeightCm = (raw: string) => {
    setForm((prev) => ({ ...prev, heightCm: raw }));
    setInput((prev) => ({ ...prev, heightCm: parseFinite(raw) }));
  };

  const updateHeightImperial = (feetRaw: string, inchesRaw: string) => {
    setForm((prev) => ({ ...prev, heightFt: feetRaw, heightIn: inchesRaw }));
    const ft = parseFinite(feetRaw);
    const inc = inchesRaw.trim() === '' ? 0 : parseFinite(inchesRaw);
    const cm = Number.isFinite(ft) && Number.isFinite(inc) ? feetInchesToCm(ft, inc) : Number.NaN;
    setInput((prev) => ({ ...prev, heightCm: cm }));
  };

  const updateWeightKg = (raw: string) => {
    setForm((prev) => ({ ...prev, weightKg: raw }));
    setInput((prev) => ({ ...prev, weightKg: parseFinite(raw) }));
  };

  const updateWeightLb = (raw: string) => {
    setForm((prev) => ({ ...prev, weightLb: raw }));
    const lb = parseFinite(raw);
    setInput((prev) => ({ ...prev, weightKg: Number.isFinite(lb) ? lbToKg(lb) : Number.NaN }));
  };

  const updateBodyFat = (raw: string) => {
    setForm((prev) => ({ ...prev, bodyFatPct: raw }));
    const trimmed = raw.trim();
    setInput((prev) => ({
      ...prev,
      bodyFatPct: trimmed === '' ? null : Number(trimmed),
    }));
  };

  const updateCustomOffset = (raw: string) => {
    setForm((prev) => ({ ...prev, customOffsetKcal: raw }));
    setInput((prev) => ({
      ...prev,
      goal: 'custom',
      customOffsetKcal: parseFinite(raw),
    }));
  };

  const selectGoal = (goalId: GoalId) => {
    setInput((prev) => ({ ...prev, goal: goalId }));
  };

  const selectDietTemplate = (dietId: DietTemplateId) => {
    if (dietId === 'custom') {
      setInput((prev) => ({ ...prev, dietTemplate: 'custom' }));
      return;
    }
    const preset = DIET_TEMPLATES[dietId];
    setInput((prev) => ({
      ...prev,
      dietTemplate: dietId,
      macroSplit: { ...preset },
    }));
  };

  const handleMacroSlider = (key: MacroKey, value: number) => {
    setInput((prev) => ({
      ...prev,
      dietTemplate: 'custom',
      macroSplit: adjustMacroSplit(prev.macroSplit, key, value),
    }));
  };

  const summaryText = useMemo(() => {
    if (!result) return '';
    return buildMealPlanSummary(result, {
      title: ui.summaryTitle,
      equationLabel: ui.summaryEquationLabel,
      bmrLabel: ui.bmrLabel,
      tdeeLabel: ui.tdeeLabel,
      targetLabel: ui.dailyCaloriesLabel,
      deltaLabel: ui.deltaLabel,
      weeklyLabel: ui.weeklyChangeLabel,
      proteinLabel: ui.proteinLabel,
      carbsLabel: ui.carbsLabel,
      fatLabel: ui.fatLabel,
      fiberLabel: ui.fiberLabel,
      hydrationLabel: ui.hydrationLabel,
      perMealHeading: ui.perMealHeading,
      mealLabel: ui.mealLabel,
      disclaimer: ui.summaryDisclaimer,
    });
  }, [result, ui]);

  const csvText = useMemo(() => (result ? buildCsvReport(result) : ''), [result]);

  return (
    <div className="stack" dir={dir}>
      {/* Top unit toggle & reset bar */}
      <section className="panel">
        <div
          className="row"
          style={{ flexWrap: 'wrap', gap: '0.75rem', justifyContent: 'space-between', alignItems: 'center' }}
        >
          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
            <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <IconArrowsExchange size={16} aria-hidden />
              {ui.unitSystemLabel}
            </span>
            <div role="tablist" aria-label={ui.unitSystemLabel} className="actions" style={{ gap: '0.35rem' }}>
              <button
                type="button"
                role="tab"
                aria-selected={input.unitSystem === 'metric'}
                className={`btn ${input.unitSystem === 'metric' ? 'primary' : ''}`}
                onClick={() => switchUnitSystem('metric')}
              >
                {ui.unitMetric}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={input.unitSystem === 'imperial'}
                className={`btn ${input.unitSystem === 'imperial' ? 'primary' : ''}`}
                onClick={() => switchUnitSystem('imperial')}
              >
                {ui.unitImperial}
              </button>
            </div>
          </div>

          <button type="button" className="btn" onClick={resetDefaults}>
            <IconRefresh size={16} aria-hidden />
            {ui.resetDefaults}
          </button>
        </div>
      </section>

      {/* Validation error banner */}
      {errors.length > 0 && (
        <div className="panel" role="alert" style={{ borderColor: 'var(--bad, #dc2626)' }}>
          <div className="row" style={{ gap: '0.5rem', justifyContent: 'flex-start', alignItems: 'center' }}>
            <IconAlertTriangle size={18} aria-hidden />
            <strong>{ui.fixErrorsTitle}</strong>
          </div>
          <ul style={{ margin: '0.5rem 0 0', paddingInlineStart: '1.25rem' }}>
            {errors.map((errKey) => (
              <li key={errKey}>{ui[errKey]}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Main split workbench */}
      <div className="split">
        {/* Left column: Inputs */}
        <div className="stack">
          {/* Body metrics & BMR equation */}
          <section className="panel stack">
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconAdjustments size={19} aria-hidden />
              {ui.inputsHeading}
            </h2>

            <div className="pair">
              <label htmlFor={`${uid}-sex`}>
                <span>{ui.sexLabel}</span>
                <select
                  id={`${uid}-sex`}
                  value={input.sex}
                  onChange={(e) => setInput((prev) => ({ ...prev, sex: e.target.value as Sex }))}
                >
                  <option value="male">{ui.sexMale}</option>
                  <option value="female">{ui.sexFemale}</option>
                </select>
              </label>

              <label htmlFor={`${uid}-age`}>
                <span>{ui.ageLabel}</span>
                <input
                  id={`${uid}-age`}
                  type="number"
                  min={BOUNDS.minAge}
                  max={BOUNDS.maxAge}
                  step={1}
                  value={form.age}
                  onChange={(e) => updateAge(e.target.value)}
                />
              </label>
            </div>

            {input.unitSystem === 'metric' ? (
              <div className="pair">
                <label htmlFor={`${uid}-height-cm`}>
                  <span>{ui.heightCmLabel}</span>
                  <input
                    id={`${uid}-height-cm`}
                    type="number"
                    min={BOUNDS.minHeightCm}
                    max={BOUNDS.maxHeightCm}
                    step="0.5"
                    value={form.heightCm}
                    onChange={(e) => updateHeightCm(e.target.value)}
                  />
                </label>

                <label htmlFor={`${uid}-weight-kg`}>
                  <span>{ui.weightKgLabel}</span>
                  <input
                    id={`${uid}-weight-kg`}
                    type="number"
                    min={BOUNDS.minWeightKg}
                    max={BOUNDS.maxWeightKg}
                    step="0.1"
                    value={form.weightKg}
                    onChange={(e) => updateWeightKg(e.target.value)}
                  />
                </label>
              </div>
            ) : (
              <div className="stack" style={{ gap: '0.65rem' }}>
                <div className="pair">
                  <label htmlFor={`${uid}-height-ft`}>
                    <span>{ui.heightFtLabel}</span>
                    <input
                      id={`${uid}-height-ft`}
                      type="number"
                      min={3}
                      max={7}
                      step={1}
                      value={form.heightFt}
                      onChange={(e) => updateHeightImperial(e.target.value, form.heightIn)}
                    />
                  </label>
                  <label htmlFor={`${uid}-height-in`}>
                    <span>{ui.heightInLabel}</span>
                    <input
                      id={`${uid}-height-in`}
                      type="number"
                      min={0}
                      max={11.9}
                      step="0.5"
                      value={form.heightIn}
                      onChange={(e) => updateHeightImperial(form.heightFt, e.target.value)}
                    />
                  </label>
                </div>
                <label htmlFor={`${uid}-weight-lb`}>
                  <span>{ui.weightLbLabel}</span>
                  <input
                    id={`${uid}-weight-lb`}
                    type="number"
                    min={66}
                    max={661}
                    step="0.5"
                    value={form.weightLb}
                    onChange={(e) => updateWeightLb(e.target.value)}
                  />
                </label>
              </div>
            )}

            <div className="pair">
              <label htmlFor={`${uid}-equation`}>
                <span>{ui.equationLabel}</span>
                <select
                  id={`${uid}-equation`}
                  value={input.equation}
                  onChange={(e) =>
                    setInput((prev) => ({ ...prev, equation: e.target.value as BmrEquation }))
                  }
                >
                  <option value="mifflin">{ui.eqMifflin}</option>
                  <option value="katch">{ui.eqKatch}</option>
                </select>
              </label>

              <label htmlFor={`${uid}-bf`}>
                <span>{ui.bodyFatLabel}</span>
                <input
                  id={`${uid}-bf`}
                  type="number"
                  min={BOUNDS.minBodyFatPct}
                  max={BOUNDS.maxBodyFatPct}
                  step="0.5"
                  placeholder={ui.bodyFatPlaceholder}
                  value={form.bodyFatPct}
                  onChange={(e) => updateBodyFat(e.target.value)}
                />
              </label>
            </div>

            <div className="meta">
              {input.equation === 'mifflin' ? ui.eqMifflinHint : ui.eqKatchHint} {ui.bodyFatOptionalHint}
            </div>

            {result && result.lbmKg !== null && result.fatMassKg !== null && (
              <div
                className="meta"
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '0.75rem',
                  paddingTop: '0.25rem',
                  borderTop: '1px solid var(--border, rgba(125,125,125,0.2))',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                <span>
                  {ui.lbmLabel}:{' '}
                  <strong>
                    {input.unitSystem === 'metric'
                      ? `${fmtNum(lang, result.lbmKg, 1)} kg`
                      : `${fmtNum(lang, kgToLb(result.lbmKg), 1)} lb`}
                  </strong>
                </span>
                <span>
                  {ui.fatMassLabel}:{' '}
                  <strong>
                    {input.unitSystem === 'metric'
                      ? `${fmtNum(lang, result.fatMassKg, 1)} kg`
                      : `${fmtNum(lang, kgToLb(result.fatMassKg), 1)} lb`}
                  </strong>
                </span>
                {result.katchBmr !== null && (
                  <span>
                    {ui.equationComparisonLabel}:{' '}
                    <strong>
                      {fmtNum(
                        lang,
                        result.equationUsed === 'mifflin' ? result.katchBmr : result.mifflinBmr,
                        0,
                      )}{' '}
                      {ui.kcalUnit}
                    </strong>
                  </span>
                )}
              </div>
            )}
          </section>

          {/* Activity multiplier */}
          <section className="panel stack">
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconCalculator size={19} aria-hidden />
              {ui.activityHeading}
            </h2>
            <div className="stack" style={{ gap: '0.4rem' }}>
              {ACTIVITY_ORDER.map((actId) => {
                const selected = input.activity === actId;
                return (
                  <button
                    key={actId}
                    type="button"
                    className={`btn ${selected ? 'primary' : ''}`}
                    aria-pressed={selected}
                    style={{
                      width: '100%',
                      justifyContent: 'space-between',
                      textAlign: 'start',
                      flexWrap: 'wrap',
                      gap: '0.35rem',
                    }}
                    onClick={() => setInput((prev) => ({ ...prev, activity: actId }))}
                  >
                    <strong>{ui[ACTIVITY_LABEL_KEYS[actId].label]}</strong>
                    <span style={{ opacity: selected ? 0.92 : 0.72, fontSize: '0.85em' }}>
                      {ui[ACTIVITY_LABEL_KEYS[actId].desc]}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Goal presets */}
          <section className="panel stack">
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconSparkles size={19} aria-hidden />
              {ui.goalHeading}
            </h2>
            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
              {GOAL_ORDER.map((goalId) => (
                <button
                  key={goalId}
                  type="button"
                  className={`btn ${input.goal === goalId ? 'primary' : ''}`}
                  aria-pressed={input.goal === goalId}
                  onClick={() => selectGoal(goalId)}
                >
                  {ui[GOAL_LABEL_KEYS[goalId]]}
                </button>
              ))}
              <button
                type="button"
                className={`btn ${input.goal === 'custom' ? 'primary' : ''}`}
                aria-pressed={input.goal === 'custom'}
                onClick={() => selectGoal('custom')}
              >
                {ui.goalCustom}
              </button>
            </div>

            {input.goal === 'custom' && (
              <label htmlFor={`${uid}-custom-offset`}>
                <span>{ui.customOffsetLabel}</span>
                <input
                  id={`${uid}-custom-offset`}
                  type="number"
                  min={BOUNDS.minCustomOffset}
                  max={BOUNDS.maxCustomOffset}
                  step={25}
                  value={form.customOffsetKcal}
                  onChange={(e) => updateCustomOffset(e.target.value)}
                />
                <span className="meta">{ui.customOffsetHint}</span>
              </label>
            )}
          </section>

          {/* Diet macro templates & sum-locked sliders */}
          <section className="panel stack">
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconCircleCheck size={19} aria-hidden />
              {ui.macroHeading}
            </h2>
            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
              {DIET_ORDER.map((dietId) => (
                <button
                  key={dietId}
                  type="button"
                  className={`btn ${input.dietTemplate === dietId ? 'primary' : ''}`}
                  aria-pressed={input.dietTemplate === dietId}
                  onClick={() => selectDietTemplate(dietId)}
                >
                  {ui[DIET_LABEL_KEYS[dietId]]}
                </button>
              ))}
              <button
                type="button"
                className={`btn ${input.dietTemplate === 'custom' ? 'primary' : ''}`}
                aria-pressed={input.dietTemplate === 'custom'}
                onClick={() => selectDietTemplate('custom')}
              >
                {ui.dietCustom}
              </button>
            </div>

            <div className="meta">{ui.macroSumLockedNote}</div>

            <div className="stack" style={{ gap: '0.6rem' }}>
              {MACRO_ORDER.map((mKey) => (
                <div key={mKey} className="stack" style={{ gap: '0.15rem' }}>
                  <Range
                    label={`${ui[MACRO_LABEL_KEYS[mKey]]} (${ui[MACRO_RATE_KEYS[mKey]]})`}
                    value={input.macroSplit[mKey]}
                    min={0}
                    max={100}
                    step={1}
                    unit="%"
                    onChange={(val) => handleMacroSlider(mKey, val)}
                  />
                  <div
                    style={{
                      height: '4px',
                      borderRadius: '999px',
                      backgroundColor: MACRO_COLORS[mKey],
                      width: `${Math.max(2, input.macroSplit[mKey])}%`,
                      opacity: 0.75,
                    }}
                  />
                </div>
              ))}
            </div>

            <div style={{ paddingTop: '0.35rem' }}>
              <Range
                label={ui.mealsPerDayLabel}
                value={input.mealsPerDay}
                min={BOUNDS.minMeals}
                max={BOUNDS.maxMeals}
                step={1}
                unit={` ${ui.mealsUnit}`}
                onChange={(val) => setInput((prev) => ({ ...prev, mealsPerDay: val }))}
              />
            </div>
          </section>
        </div>

        {/* Right column: Results & Visualizations */}
        <div className="stack">
          {result && (
            <>
              {/* Top KPI stats */}
              <section className="panel stack">
                <h2 style={{ margin: 0 }}>{ui.resultsHeading}</h2>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                    gap: '0.65rem',
                  }}
                >
                  <div className="stat">
                    <span>{ui.dailyCaloriesLabel}</span>
                    <strong style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>
                      {fmtNum(lang, result.targetCalories, 0)} {ui.kcalUnit}
                    </strong>
                    <span className="meta" style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>
                      {fmtSignedNum(lang, result.dailyDeltaKcal, 0)} {ui.perDayUnit}
                    </span>
                  </div>

                  <div className="stat">
                    <span>{ui.bmrLabel}</span>
                    <strong style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>
                      {fmtNum(lang, result.bmr, 0)} {ui.kcalUnit}
                    </strong>
                    <span className="meta">
                      {result.equationUsed === 'katch' ? ui.eqKatch : ui.eqMifflin}
                    </span>
                  </div>

                  <div className="stat">
                    <span>{ui.tdeeLabel}</span>
                    <strong style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>
                      {fmtNum(lang, result.tdee, 0)} {ui.kcalUnit}
                    </strong>
                    <span className="meta" style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>
                      {fmtNum(lang, ACTIVITY_MULTIPLIERS[input.activity], 3)}×
                    </span>
                  </div>

                  <div className="stat">
                    <span>{ui.weeklyChangeLabel}</span>
                    <strong style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>
                      {fmtSignedNum(lang, result.weeklyWeightChangeKg, 2)} {ui.perWeekKgUnit}
                    </strong>
                    <span className="meta" style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>
                      {fmtSignedNum(lang, result.weeklyWeightChangeLb, 2)} {ui.perWeekLbUnit} ·{' '}
                      {fmtSignedNum(lang, result.weeklyPctBodyWeight, 2)} {ui.ofBodyWeightUnit}
                    </span>
                  </div>
                </div>

                {/* Fiber & Hydration strip */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                    gap: '0.65rem',
                    paddingTop: '0.25rem',
                  }}
                >
                  <div className="stat">
                    <span>{ui.fiberLabel}</span>
                    <strong style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>
                      {fmtNum(lang, result.fiberGrams, 0)} {ui.gramsUnit}
                    </strong>
                    <span className="meta">{ui.fiberRuleHint}</span>
                  </div>

                  <div className="stat">
                    <span>{ui.hydrationLabel}</span>
                    <strong style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>
                      {fmtNum(lang, result.hydrationTotalL, 2)} L ({fmtNum(lang, result.hydrationTotalFlOz, 1)} fl oz)
                    </strong>
                    <span className="meta" style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>
                      {fmtNum(lang, result.hydrationBaseMl, 0)} mL {ui.hydrationBaseHint} +{' '}
                      {fmtNum(lang, result.hydrationActivityMl, 0)} mL {ui.hydrationActivityHint}
                    </span>
                  </div>
                </div>

                <div className="meta" style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>
                  {ui.roundedCheckNote}: {fmtNum(lang, result.roundedCaloriesCheck, 0)} {ui.kcalUnit}
                </div>
              </section>

              {/* Safety / evidence advisories */}
              {result.advisories.length > 0 && (
                <section
                  className="panel stack"
                  role="status"
                  style={{ borderColor: 'var(--warn, #d97706)', gap: '0.4rem' }}
                >
                  <div className="row" style={{ gap: '0.45rem', justifyContent: 'flex-start', alignItems: 'center' }}>
                    <IconAlertTriangle size={18} aria-hidden />
                    <strong>{ui.advisoryHeading}</strong>
                  </div>
                  <ul style={{ margin: 0, paddingInlineStart: '1.25rem' }}>
                    {result.advisories.map((advKey) => (
                      <li key={advKey}>{ui[advKey]}</li>
                    ))}
                  </ul>
                </section>
              )}

              {/* Interactive Donut Chart */}
              <section className="panel stack">
                <h2 style={{ margin: 0 }}>{ui.donutHeading}</h2>
                <div className="meta">{ui.donutHint}</div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
                    gap: '1rem',
                    alignItems: 'center',
                  }}
                >
                  <MacroDonutSvg
                    lang={lang}
                    result={result}
                    activeMacro={activeMacro}
                    onSelect={setActiveMacro}
                    ui={ui}
                  />
                  <div className="stack" style={{ gap: '0.5rem' }}>
                    {MACRO_ORDER.map((mKey) => {
                      const detail = result.macros[mKey];
                      const isSelected = activeMacro === mKey;
                      return (
                        <button
                          key={mKey}
                          type="button"
                          className={`btn ${isSelected ? 'primary' : ''}`}
                          aria-pressed={isSelected}
                          style={{
                            width: '100%',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            borderInlineStartWidth: '5px',
                            borderInlineStartColor: MACRO_COLORS[mKey],
                          }}
                          onClick={() => setActiveMacro(isSelected ? null : mKey)}
                        >
                          <span>{ui[MACRO_LABEL_KEYS[mKey]]}</span>
                          <span style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>
                            <strong>{fmtNum(lang, detail.grams, 0)} g</strong> ·{' '}
                            {formatPercent(lang, detail.pct / 100)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </section>

              {/* Stacked Calorie % vs Gram % Bar Chart */}
              <section className="panel stack">
                <h2 style={{ margin: 0 }}>{ui.stackedBarHeading}</h2>
                <StackedComparisonSvg lang={lang} result={result} ui={ui} />
                <div className="actions" style={{ flexWrap: 'wrap', gap: '0.85rem' }}>
                  {MACRO_ORDER.map((mKey) => (
                    <span
                      key={mKey}
                      className="meta"
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                    >
                      <span
                        aria-hidden="true"
                        style={{
                          width: '10px',
                          height: '10px',
                          borderRadius: '3px',
                          backgroundColor: MACRO_COLORS[mKey],
                          display: 'inline-block',
                        }}
                      />
                      {ui[MACRO_LABEL_KEYS[mKey]]} ({ui[MACRO_RATE_KEYS[mKey]]})
                    </span>
                  ))}
                </div>
              </section>

              {/* Detailed daily macro table */}
              <section className="panel stack">
                <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                  <IconTable size={19} aria-hidden />
                  {ui.macroTableHeading}
                </h2>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>{ui.colMacro}</th>
                        <th>{ui.colShare}</th>
                        <th>{ui.colGrams}</th>
                        <th>{ui.colCalories}</th>
                        <th>{ui.colPerKg}</th>
                        <th>{ui.colPerLb}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {MACRO_ORDER.map((mKey) => {
                        const d = result.macros[mKey];
                        return (
                          <tr key={mKey}>
                            <td>
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                                <span
                                  aria-hidden="true"
                                  style={{
                                    width: '9px',
                                    height: '9px',
                                    borderRadius: '50%',
                                    backgroundColor: MACRO_COLORS[mKey],
                                    display: 'inline-block',
                                  }}
                                />
                                <strong>{ui[MACRO_LABEL_KEYS[mKey]]}</strong>
                              </span>
                            </td>
                            <td style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>
                              {formatPercent(lang, d.pct / 100)}
                            </td>
                            <td style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>
                              <strong>{fmtNum(lang, d.grams, 0)} g</strong>
                            </td>
                            <td style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>
                              {fmtNum(lang, d.kcal, 0)} {ui.kcalUnit}
                            </td>
                            <td style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>
                              {fmtNum(lang, d.gPerKg, 2)}
                            </td>
                            <td style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>
                              {fmtNum(lang, d.gPerLb, 2)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Per-meal split table */}
              <section className="panel stack">
                <div className="stack" style={{ gap: '0.2rem' }}>
                  <h2 style={{ margin: 0 }}>{ui.perMealHeading}</h2>
                  <span className="meta">{ui.perMealSub}</span>
                </div>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>{ui.colMeal}</th>
                        <th>{ui.colCalories}</th>
                        <th>{ui.proteinLabel}</th>
                        <th>{ui.carbsLabel}</th>
                        <th>{ui.fatLabel}</th>
                        <th>{ui.colFiber}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.meals.map((meal) => (
                        <tr key={meal.mealIndex}>
                          <td>
                            <strong>
                              {ui.mealLabel} {meal.mealIndex}
                            </strong>
                          </td>
                          <td style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>
                            {fmtNum(lang, meal.kcal, 0)} {ui.kcalUnit}
                          </td>
                          <td style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>
                            {fmtNum(lang, meal.proteinG, 1)} g
                          </td>
                          <td style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>
                            {fmtNum(lang, meal.carbsG, 1)} g
                          </td>
                          <td style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>
                            {fmtNum(lang, meal.fatG, 1)} g
                          </td>
                          <td style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>
                            {fmtNum(lang, meal.fiberG, 1)} g
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Copy summary & CSV export */}
              <section className="panel stack">
                <h2 style={{ margin: 0 }}>{ui.exportHeading}</h2>
                <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                  <Copy text={summaryText} common={common}>
                    {ui.copySummaryLabel}
                  </Copy>
                  <Download
                    common={common}
                    text={csvText}
                    name={ui.csvFileName}
                    type="text/csv"
                  />
                </div>
                <pre
                  className="output"
                  dir="ltr"
                  aria-label={ui.summaryPreviewLabel}
                  style={{
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word',
                    fontSize: '0.84rem',
                    margin: 0,
                  }}
                >
                  {summaryText}
                </pre>
              </section>
            </>
          )}

          {/* Non-medical educational disclaimer */}
          <section className="panel stack" style={{ gap: '0.35rem' }}>
            <div className="row" style={{ gap: '0.45rem', justifyContent: 'flex-start', alignItems: 'center' }}>
              <IconInfoCircle size={17} aria-hidden />
              <strong>{ui.disclaimerHeading}</strong>
            </div>
            <p className="meta" style={{ margin: 0, lineHeight: 1.55 }}>
              {ui.disclaimerBody}
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
