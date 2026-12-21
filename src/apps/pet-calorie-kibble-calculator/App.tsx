import { useId, useMemo, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconArrowsExchange,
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
import { getLocale, type AppProps } from '../../lib/model';
import {
  BOUNDS,
  buildCsvReport,
  buildFeedingSummary,
  calculatePetCalories,
  convertDryEnergyValue,
  DEFAULT_INPUT,
  fromKg,
  getDryKcalBounds,
  getLifeStageFactor,
  getLifeStages,
  kgToLb,
  lbToKg,
  PRESET_ORDER,
  PRESETS,
  validateInput,
  type CalculationResult,
  type CalculatorInput,
  type DryEnergyUnit,
  type ExportLabels,
  type LifeStageId,
  type MealsPerDay,
  type PresetId,
  type Species,
  type WeightUnit,
  type WetUnitType,
} from './petCalories';

const PRESET_LABEL_KEYS: Record<PresetId, string> = {
  'dog-medium-neutered': 'presetDogMedium',
  'dog-weight-loss': 'presetDogWeightLoss',
  'dog-active-sport': 'presetDogActive',
  'cat-indoor-neutered': 'presetCatIndoor',
  'cat-weight-loss': 'presetCatWeightLoss',
};

const DOG_STAGE_KEYS: Record<string, string> = {
  neutered_adult: 'stageDogNeutered',
  intact_adult: 'stageDogIntact',
  weight_loss: 'stageDogWeightLoss',
  inactive: 'stageDogInactive',
  senior: 'stageDogSenior',
  puppy_under_4m: 'stageDogPuppyUnder4m',
  puppy_4_12m: 'stageDogPuppy4to12m',
  active: 'stageDogActive',
  working: 'stageDogWorking',
};

const CAT_STAGE_KEYS: Record<string, string> = {
  neutered_adult: 'stageCatNeutered',
  intact_adult: 'stageCatIntact',
  weight_loss: 'stageCatWeightLoss',
  senior: 'stageCatSenior',
  kitten: 'stageCatKitten',
  active: 'stageCatActive',
};

const COLORS = {
  dry: '#2563eb',
  wet: '#0d9488',
  treat: '#f59e0b',
} as const;

interface FormStrings {
  currentWeight: string;
  targetWeight: string;
  dryKcalValue: string;
  gramsPerCup: string;
  wetKcalPerUnit: string;
  wetUnitsPerDay: string;
  wetPricePerUnit: string;
  bagWeight: string;
  bagPrice: string;
}

function toFormStrings(input: CalculatorInput): FormStrings {
  return {
    currentWeight: String(input.currentWeight),
    targetWeight: String(input.targetWeight),
    dryKcalValue: String(input.dryKcalValue),
    gramsPerCup: String(input.gramsPerCup),
    wetKcalPerUnit: String(input.wetKcalPerUnit),
    wetUnitsPerDay: String(input.wetUnitsPerDay),
    wetPricePerUnit: String(input.wetPricePerUnit),
    bagWeight: String(input.bagWeight),
    bagPrice: String(input.bagPrice),
  };
}

function parseFinite(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return Number.NaN;
  return Number(trimmed);
}

function roundDisp(val: number, digits = 1): string {
  const factor = Math.pow(10, digits);
  return String(Math.round(val * factor) / factor);
}

function fmtNum(lang: AppProps['lang'], val: number, digits = 1): string {
  return formatNumber(lang, val, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function fmtInt(lang: AppProps['lang'], val: number): string {
  return formatNumber(lang, Math.round(val), { maximumFractionDigits: 0 });
}

function stageLabelKey(species: Species, stageId: LifeStageId): string {
  return species === 'dog' ? DOG_STAGE_KEYS[stageId] ?? 'stageDogNeutered' : CAT_STAGE_KEYS[stageId] ?? 'stageCatNeutered';
}

function AllocationBarSvg({
  lang,
  result,
  ui,
}: {
  lang: AppProps['lang'];
  result: CalculationResult;
  ui: Record<string, string>;
}) {
  const width = 600;
  const height = 84;
  const barX = 4;
  const barY = 10;
  const barW = width - 8;
  const barH = 38;

  const total = Math.max(1, result.totalAllocatedKcal);
  const dryW = (result.dryKcalRemaining / total) * barW;
  const wetW = (result.wetKcalTotal / total) * barW;
  const treatW = Math.max(0, barW - dryW - wetW);

  const segments: Array<{
    key: string;
    x: number;
    w: number;
    color: string;
    pct: number;
    label: string;
    kcal: number;
  }> = [
    {
      key: 'dry',
      x: barX,
      w: dryW,
      color: COLORS.dry,
      pct: result.shareDryPct,
      label: ui.legendDry,
      kcal: result.dryKcalRemaining,
    },
    {
      key: 'wet',
      x: barX + dryW,
      w: wetW,
      color: COLORS.wet,
      pct: result.shareWetPct,
      label: ui.legendWet,
      kcal: result.wetKcalTotal,
    },
    {
      key: 'treat',
      x: barX + dryW + wetW,
      w: treatW,
      color: COLORS.treat,
      pct: result.shareTreatPct,
      label: ui.legendTreats,
      kcal: result.treatKcal,
    },
  ];

  const activeSegments = segments.filter((s) => s.w > 0.5);

  return (
    <div className="stack" style={{ gap: '0.6rem' }}>
      <svg
        role="img"
        aria-label={ui.allocationAria}
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', height: 'auto', display: 'block', direction: 'ltr' }}
      >
        <defs>
          <clipPath id="pet-alloc-bar-clip">
            <rect x={barX} y={barY} width={barW} height={barH} rx={10} ry={10} />
          </clipPath>
        </defs>
        <rect
          x={barX}
          y={barY}
          width={barW}
          height={barH}
          rx={10}
          ry={10}
          fill="currentColor"
          fillOpacity={0.08}
        />
        <g clipPath="url(#pet-alloc-bar-clip)">
          {activeSegments.map((seg) => (
            <rect
              key={seg.key}
              x={seg.x}
              y={barY}
              width={seg.w}
              height={barH}
              fill={seg.color}
              fillOpacity={0.92}
            />
          ))}
        </g>
        {activeSegments.map((seg) => {
          const canFitText = seg.w >= 58;
          const cx = seg.x + seg.w / 2;
          return canFitText ? (
            <text
              key={`${seg.key}-txt`}
              x={cx}
              y={barY + barH / 2 + 5}
              textAnchor="middle"
              fontSize={13}
              fontWeight={700}
              fill="#ffffff"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {formatPercent(lang, seg.pct / 100)}
            </text>
          ) : null;
        })}
        <text
          x={barX}
          y={height - 10}
          textAnchor="start"
          fontSize={12}
          fill="currentColor"
          opacity={0.75}
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {`${fmtInt(lang, result.totalAllocatedKcal)} ${ui.unitKcalDay}`}
        </text>
        <text
          x={barX + barW}
          y={height - 10}
          textAnchor="end"
          fontSize={12}
          fill="currentColor"
          opacity={0.75}
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {`${ui.statMerLabel}: ${fmtInt(lang, result.merKcal)} ${ui.unitKcalDay}`}
        </text>
      </svg>

      <div
        className="row"
        style={{ flexWrap: 'wrap', gap: '0.85rem', justifyContent: 'flex-start', fontSize: '0.88rem' }}
      >
        {segments.map((seg) => (
          <span
            key={`${seg.key}-legend`}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              opacity: seg.kcal > 0 ? 1 : 0.5,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            <span
              aria-hidden="true"
              style={{
                width: '10px',
                height: '10px',
                borderRadius: '3px',
                backgroundColor: seg.color,
                display: 'inline-block',
              }}
            />
            <span>{seg.label}:</span>
            <strong>{`${fmtInt(lang, seg.kcal)} kcal (${formatPercent(lang, seg.pct / 100)})`}</strong>
          </span>
        ))}
      </div>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps<Record<string, string>>) {
  const uid = useId();
  const dir = getLocale(lang).dir;

  const [activePreset, setActivePreset] = useState<PresetId | null>('dog-medium-neutered');
  const [input, setInput] = useState<CalculatorInput>(DEFAULT_INPUT);
  const [form, setForm] = useState<FormStrings>(() => toFormStrings(DEFAULT_INPUT));

  const errors = useMemo(() => validateInput(input), [input]);
  const isValid = errors.length === 0;

  const result = useMemo(
    () => (isValid ? calculatePetCalories(input) : null),
    [input, isValid],
  );

  const stageList = useMemo(() => getLifeStages(input.species), [input.species]);
  const matchedStageFactor = getLifeStageFactor(input.species, input.lifeStage);
  const isCustomMer = Math.abs(input.merFactor - matchedStageFactor) > 0.01;
  const dryBounds = getDryKcalBounds(input.dryEnergyUnit);
  const weightMin = input.weightUnit === 'lb' ? BOUNDS.minWeightLb : BOUNDS.minWeightKg;
  const weightMax = input.weightUnit === 'lb' ? BOUNDS.maxWeightLb : BOUNDS.maxWeightKg;
  const bagMin = input.weightUnit === 'lb' ? BOUNDS.minBagWeightLb : BOUNDS.minBagWeightKg;
  const bagMax = input.weightUnit === 'lb' ? BOUNDS.maxBagWeightLb : BOUNDS.maxBagWeightKg;

  const applyPreset = (presetId: PresetId) => {
    const next: CalculatorInput = { ...DEFAULT_INPUT, ...PRESETS[presetId] };
    setActivePreset(presetId);
    setInput(next);
    setForm(toFormStrings(next));
  };

  const resetCurrent = () => {
    applyPreset(activePreset ?? 'dog-medium-neutered');
  };

  const handleNumericChange = (key: keyof FormStrings, raw: string) => {
    setActivePreset(null);
    setForm((prev) => ({ ...prev, [key]: raw }));
    setInput((prev) => ({ ...prev, [key]: parseFinite(raw) }));
  };

  const handleSpeciesChange = (species: Species) => {
    if (species === input.species) return;
    setActivePreset(null);
    const defaultStage: LifeStageId = 'neutered_adult';
    const nextFactor = getLifeStageFactor(species, defaultStage);
    const nextCurWeight = species === 'cat' ? (input.weightUnit === 'lb' ? 9.9 : 4.5) : (input.weightUnit === 'lb' ? 22 : 10);
    setInput((prev) => ({
      ...prev,
      species,
      lifeStage: defaultStage,
      merFactor: nextFactor,
      currentWeight: nextCurWeight,
      targetWeight: nextCurWeight,
    }));
    setForm((prev) => ({
      ...prev,
      currentWeight: String(nextCurWeight),
      targetWeight: String(nextCurWeight),
    }));
  };

  const handleUnitToggle = (nextUnit: WeightUnit) => {
    if (nextUnit === input.weightUnit) return;
    setActivePreset(null);
    const convert = (v: number) => {
      if (!Number.isFinite(v)) return v;
      const converted = nextUnit === 'lb' ? kgToLb(v) : lbToKg(v);
      return Number(roundDisp(converted, 1));
    };
    const nextCur = convert(input.currentWeight);
    const nextTarget = convert(input.targetWeight);
    const nextBag = convert(input.bagWeight);
    setInput((prev) => ({
      ...prev,
      weightUnit: nextUnit,
      currentWeight: nextCur,
      targetWeight: nextTarget,
      bagWeight: nextBag,
    }));
    setForm((prev) => ({
      ...prev,
      currentWeight: Number.isFinite(nextCur) ? String(nextCur) : prev.currentWeight,
      targetWeight: Number.isFinite(nextTarget) ? String(nextTarget) : prev.targetWeight,
      bagWeight: Number.isFinite(nextBag) ? String(nextBag) : prev.bagWeight,
    }));
  };

  const handleLifeStageChange = (stageId: LifeStageId) => {
    setActivePreset(null);
    const factor = getLifeStageFactor(input.species, stageId);
    setInput((prev) => ({
      ...prev,
      lifeStage: stageId,
      merFactor: factor,
    }));
  };

  const handleDryUnitChange = (nextUnit: DryEnergyUnit) => {
    if (nextUnit === input.dryEnergyUnit) return;
    setActivePreset(null);
    const gPerCup = Number.isFinite(input.gramsPerCup) && input.gramsPerCup > 0 ? input.gramsPerCup : 100;
    const converted = convertDryEnergyValue(input.dryKcalValue, input.dryEnergyUnit, nextUnit, gPerCup);
    setInput((prev) => ({
      ...prev,
      dryEnergyUnit: nextUnit,
      dryKcalValue: converted,
    }));
    setForm((prev) => ({
      ...prev,
      dryKcalValue: Number.isFinite(converted) ? String(converted) : prev.dryKcalValue,
    }));
  };

  const exportLabels = useMemo<ExportLabels>(
    () => ({
      title: ui.exportPlanTitle,
      speciesLabel: ui.speciesLabel,
      speciesValue: input.species === 'dog' ? ui.speciesDog : ui.speciesCat,
      weightLabel: ui.currentWeightLabel,
      targetWeightLabel: ui.targetWeightLabel,
      lifeStageLabel: ui.lifeStageLabel,
      lifeStageValue: ui[stageLabelKey(input.species, input.lifeStage)],
      rerLabel: ui.statRerLabel,
      merLabel: ui.statMerLabel,
      treatBudgetLabel: ui.treatBudgetLabel,
      wetCaloriesLabel: ui.rowWetFood,
      dryDailyLabel: ui.statDryPerDay,
      dryPerMealLabel: ui.statDryPerMeal,
      bagDurationLabel: ui.statBagDuration,
      monthlyCostLabel: ui.statMonthlyCost,
      mealsPerDayLabel: ui.mealsPerDayLabel,
      transitionHeading: ui.transitionHeading,
      colDayRange: ui.colDayRange,
      colNewPct: ui.colNewPct,
      colOldPct: ui.colOldPct,
      colNewGramsMeal: ui.colNewPerMeal,
      colOldGramsMeal: ui.colOldPerMeal,
      dayRangeLabels: {
        transDays12: ui.transDays12,
        transDays34: ui.transDays34,
        transDays56: ui.transDays56,
        transDay7Plus: ui.transDay7Plus,
      },
      daysUnit: ui.unitDays,
    }),
    [ui, input.species, input.lifeStage],
  );

  const summaryText = useMemo(
    () => (result ? buildFeedingSummary(result, input, exportLabels) : ''),
    [result, input, exportLabels],
  );

  const csvText = useMemo(
    () => (result ? buildCsvReport(result, input, exportLabels) : ''),
    [result, input, exportLabels],
  );

  const mealOptions: MealsPerDay[] = [1, 2, 3, 4];

  return (
    <div className="stack" dir={dir}>
      {/* Preset bar */}
      <section className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem', justifyContent: 'space-between', alignItems: 'center' }}>
          <div className="stack" style={{ gap: '0.35rem' }}>
            <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <IconSparkles size={15} aria-hidden />
              {ui.presetsLabel}
            </span>
            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
              {PRESET_ORDER.map((presetId) => (
                <button
                  key={presetId}
                  type="button"
                  className={`btn ${activePreset === presetId ? 'primary' : ''}`}
                  aria-pressed={activePreset === presetId}
                  onClick={() => applyPreset(presetId)}
                >
                  {ui[PRESET_LABEL_KEYS[presetId]]}
                </button>
              ))}
            </div>
          </div>

          <button type="button" className="btn" onClick={resetCurrent}>
            <IconRefresh size={16} aria-hidden />
            {ui.resetDefaults}
          </button>
        </div>
      </section>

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

      {/* Main split layout */}
      <div className="split">
        {/* Left column: inputs */}
        <div className="stack">
          <section className="panel stack">
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconAdjustments size={19} aria-hidden />
              {ui.petProfileHeading}
            </h2>

            <div className="pair">
              <div className="stack" style={{ gap: '0.35rem' }}>
                <span className="meta">{ui.speciesLabel}</span>
                <div className="actions" style={{ gap: '0.4rem' }}>
                  <button
                    type="button"
                    className={`btn ${input.species === 'dog' ? 'primary' : ''}`}
                    aria-pressed={input.species === 'dog'}
                    onClick={() => handleSpeciesChange('dog')}
                  >
                    {ui.speciesDog}
                  </button>
                  <button
                    type="button"
                    className={`btn ${input.species === 'cat' ? 'primary' : ''}`}
                    aria-pressed={input.species === 'cat'}
                    onClick={() => handleSpeciesChange('cat')}
                  >
                    {ui.speciesCat}
                  </button>
                </div>
              </div>

              <div className="stack" style={{ gap: '0.35rem' }}>
                <span className="meta">{ui.unitLabel}</span>
                <div className="actions" style={{ gap: '0.4rem' }}>
                  <button
                    type="button"
                    className={`btn ${input.weightUnit === 'kg' ? 'primary' : ''}`}
                    aria-pressed={input.weightUnit === 'kg'}
                    onClick={() => handleUnitToggle('kg')}
                  >
                    {ui.unitKg}
                  </button>
                  <button
                    type="button"
                    className={`btn ${input.weightUnit === 'lb' ? 'primary' : ''}`}
                    aria-pressed={input.weightUnit === 'lb'}
                    onClick={() => handleUnitToggle('lb')}
                  >
                    {ui.unitLb}
                  </button>
                </div>
              </div>
            </div>

            <div className="pair">
              <label htmlFor={`${uid}-cur-weight`}>
                <span>{`${ui.currentWeightLabel} (${input.weightUnit})`}</span>
                <input
                  id={`${uid}-cur-weight`}
                  type="number"
                  min={weightMin}
                  max={weightMax}
                  step="0.1"
                  value={form.currentWeight}
                  onChange={(e) => handleNumericChange('currentWeight', e.target.value)}
                />
              </label>

              {input.useTargetWeight && (
                <label htmlFor={`${uid}-target-weight`}>
                  <span>{`${ui.targetWeightLabel} (${input.weightUnit})`}</span>
                  <input
                    id={`${uid}-target-weight`}
                    type="number"
                    min={weightMin}
                    max={weightMax}
                    step="0.1"
                    value={form.targetWeight}
                    onChange={(e) => handleNumericChange('targetWeight', e.target.value)}
                  />
                </label>
              )}
            </div>

            <label
              htmlFor={`${uid}-use-target`}
              style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: '0.55rem', cursor: 'pointer' }}
            >
              <input
                id={`${uid}-use-target`}
                type="checkbox"
                checked={input.useTargetWeight}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setActivePreset(null);
                  setInput((prev) => ({
                    ...prev,
                    useTargetWeight: checked,
                    targetWeight: checked && !Number.isFinite(prev.targetWeight) ? prev.currentWeight : prev.targetWeight,
                  }));
                }}
              />
              <span>{ui.useTargetWeightLabel}</span>
            </label>
            {input.useTargetWeight && <p className="meta" style={{ margin: 0 }}>{ui.targetWeightHint}</p>}

            <label htmlFor={`${uid}-life-stage`}>
              <span>{ui.lifeStageLabel}</span>
              <select
                id={`${uid}-life-stage`}
                value={input.lifeStage}
                onChange={(e) => handleLifeStageChange(e.target.value as LifeStageId)}
              >
                {stageList.map((stage) => (
                  <option key={stage.id} value={stage.id}>
                    {ui[stageLabelKey(input.species, stage.id)]}
                  </option>
                ))}
              </select>
            </label>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <Range
                label={ui.merSliderLabel}
                value={Number(input.merFactor.toFixed(1))}
                min={BOUNDS.minMerFactor}
                max={BOUNDS.maxMerFactor}
                step={0.1}
                unit="×"
                onChange={(val) => {
                  setActivePreset(null);
                  setInput((prev) => ({ ...prev, merFactor: val }));
                }}
              />
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="meta">{ui.merFormulaNote}</span>
                {isCustomMer && (
                  <span
                    className="meta"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.25rem',
                      fontWeight: 600,
                      color: COLORS.dry,
                    }}
                  >
                    <IconCircleCheck size={14} aria-hidden />
                    {ui.merCustomBadge}
                  </span>
                )}
              </div>
            </div>
          </section>

          <section className="panel stack">
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconCalculator size={19} aria-hidden />
              {ui.foodSetupHeading}
            </h2>

            <div className="pair">
              <label htmlFor={`${uid}-dry-unit`}>
                <span>{ui.dryEnergyUnitLabel}</span>
                <select
                  id={`${uid}-dry-unit`}
                  value={input.dryEnergyUnit}
                  onChange={(e) => handleDryUnitChange(e.target.value as DryEnergyUnit)}
                >
                  <option value="kcal_per_cup">{ui.energyUnitCup}</option>
                  <option value="kcal_per_100g">{ui.energyUnit100g}</option>
                  <option value="kcal_per_kg">{ui.energyUnitKg}</option>
                </select>
              </label>

              <label htmlFor={`${uid}-dry-kcal`}>
                <span>{ui.dryKcalLabel}</span>
                <input
                  id={`${uid}-dry-kcal`}
                  type="number"
                  min={dryBounds.min}
                  max={dryBounds.max}
                  step="1"
                  value={form.dryKcalValue}
                  onChange={(e) => handleNumericChange('dryKcalValue', e.target.value)}
                />
              </label>
            </div>

            <div className="pair">
              <label htmlFor={`${uid}-g-per-cup`}>
                <span>{ui.gramsPerCupLabel}</span>
                <input
                  id={`${uid}-g-per-cup`}
                  type="number"
                  min={BOUNDS.minGramsPerCup}
                  max={BOUNDS.maxGramsPerCup}
                  step="1"
                  value={form.gramsPerCup}
                  onChange={(e) => handleNumericChange('gramsPerCup', e.target.value)}
                />
              </label>

              <div className="stack" style={{ gap: '0.35rem', justifyContent: 'center' }}>
                <span className="meta">{ui.dryEquivLabel}</span>
                <strong style={{ fontSize: '0.92rem', fontVariantNumeric: 'tabular-nums' }}>
                  {result
                    ? `${fmtNum(lang, result.dryKcalPer100g, 0)} ${ui.energyUnit100g} · ${fmtInt(lang, result.dryKcalPerCup)} ${ui.energyUnitCup} · ${fmtInt(lang, result.dryKcalPerKg)} ${ui.energyUnitKg}`
                    : '—'}
                </strong>
              </div>
            </div>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <Range
                label={ui.treatBudgetLabel}
                value={input.treatBudgetPct}
                min={BOUNDS.minTreatPct}
                max={BOUNDS.maxTreatPct}
                step={1}
                unit="%"
                onChange={(val) => {
                  setActivePreset(null);
                  setInput((prev) => ({ ...prev, treatBudgetPct: val }));
                }}
              />
              <span className="meta">{ui.treatBudgetHint}</span>
            </div>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <span className="meta">{ui.mealsPerDayLabel}</span>
              <div className="actions" style={{ gap: '0.4rem', flexWrap: 'wrap' }}>
                {mealOptions.map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={`btn ${input.mealsPerDay === m ? 'primary' : ''}`}
                    aria-pressed={input.mealsPerDay === m}
                    onClick={() => {
                      setActivePreset(null);
                      setInput((prev) => ({ ...prev, mealsPerDay: m }));
                    }}
                  >
                    {`${m} ${m === 1 ? ui.mealSuffix : ui.mealsSuffix}`}
                  </button>
                ))}
              </div>
            </div>

            <div
              className="stack"
              style={{
                gap: '0.65rem',
                padding: '0.75rem',
                borderRadius: '0.6rem',
                border: '1px solid var(--border, rgba(125,125,125,0.25))',
              }}
            >
              <label
                htmlFor={`${uid}-wet-toggle`}
                style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: '0.55rem', cursor: 'pointer', fontWeight: 600 }}
              >
                <input
                  id={`${uid}-wet-toggle`}
                  type="checkbox"
                  checked={input.wetEnabled}
                  onChange={(e) => {
                    setActivePreset(null);
                    setInput((prev) => ({ ...prev, wetEnabled: e.target.checked }));
                  }}
                />
                <span>{ui.wetToggleLabel}</span>
              </label>

              {input.wetEnabled && (
                <div className="stack" style={{ gap: '0.65rem' }}>
                  <div className="pair">
                    <label htmlFor={`${uid}-wet-type`}>
                      <span>{ui.wetUnitTypeLabel}</span>
                      <select
                        id={`${uid}-wet-type`}
                        value={input.wetUnitType}
                        onChange={(e) => {
                          setActivePreset(null);
                          setInput((prev) => ({ ...prev, wetUnitType: e.target.value as WetUnitType }));
                        }}
                      >
                        <option value="can">{ui.wetUnitCan}</option>
                        <option value="pouch">{ui.wetUnitPouch}</option>
                      </select>
                    </label>

                    <label htmlFor={`${uid}-wet-kcal`}>
                      <span>{ui.wetKcalLabel}</span>
                      <input
                        id={`${uid}-wet-kcal`}
                        type="number"
                        min={BOUNDS.minWetKcalUnit}
                        max={BOUNDS.maxWetKcalUnit}
                        step="1"
                        value={form.wetKcalPerUnit}
                        onChange={(e) => handleNumericChange('wetKcalPerUnit', e.target.value)}
                      />
                    </label>
                  </div>

                  <div className="pair">
                    <label htmlFor={`${uid}-wet-qty`}>
                      <span>{ui.wetQtyLabel}</span>
                      <input
                        id={`${uid}-wet-qty`}
                        type="number"
                        min={BOUNDS.minWetUnitsPerDay}
                        max={BOUNDS.maxWetUnitsPerDay}
                        step="0.25"
                        value={form.wetUnitsPerDay}
                        onChange={(e) => handleNumericChange('wetUnitsPerDay', e.target.value)}
                      />
                    </label>

                    <label htmlFor={`${uid}-wet-price`}>
                      <span>{ui.wetPriceLabel}</span>
                      <input
                        id={`${uid}-wet-price`}
                        type="number"
                        min={BOUNDS.minPrice}
                        max={BOUNDS.maxPrice}
                        step="0.1"
                        value={form.wetPricePerUnit}
                        onChange={(e) => handleNumericChange('wetPricePerUnit', e.target.value)}
                      />
                    </label>
                  </div>

                  <p className="meta" style={{ margin: 0 }}>{ui.wetDeductionNote}</p>
                </div>
              )}
            </div>
          </section>

          <section className="panel stack">
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconArrowsExchange size={19} aria-hidden />
              {ui.bagEstimatorHeading}
            </h2>

            <div className="pair">
              <label htmlFor={`${uid}-bag-weight`}>
                <span>{`${ui.bagWeightLabel} (${input.weightUnit})`}</span>
                <input
                  id={`${uid}-bag-weight`}
                  type="number"
                  min={bagMin}
                  max={bagMax}
                  step="0.1"
                  value={form.bagWeight}
                  onChange={(e) => handleNumericChange('bagWeight', e.target.value)}
                />
              </label>

              <label htmlFor={`${uid}-bag-price`}>
                <span>{ui.bagPriceLabel}</span>
                <input
                  id={`${uid}-bag-price`}
                  type="number"
                  min={BOUNDS.minPrice}
                  max={BOUNDS.maxPrice}
                  step="0.1"
                  value={form.bagPrice}
                  onChange={(e) => handleNumericChange('bagPrice', e.target.value)}
                />
              </label>
            </div>
            <p className="meta" style={{ margin: 0 }}>{ui.costCurrencyNote}</p>
          </section>
        </div>

        {/* Right column: outputs */}
        <div className="stack">
          {result && (
            <>
              <section className="panel stack">
                <h2 style={{ margin: 0 }}>{ui.resultsHeading}</h2>

                {result.isLargeWeightShift && (
                  <div className="panel" role="alert" style={{ borderColor: '#d97706', padding: '0.75rem' }}>
                    <div className="row" style={{ gap: '0.45rem', justifyContent: 'flex-start', alignItems: 'center' }}>
                      <IconAlertTriangle size={17} aria-hidden />
                      <strong>{ui.largeShiftWarningTitle}</strong>
                    </div>
                    <p className="meta" style={{ margin: '0.35rem 0 0' }}>{ui.largeShiftWarningBody}</p>
                  </div>
                )}

                {result.wetExceedsBudget && (
                  <div className="panel" role="alert" style={{ borderColor: 'var(--bad, #dc2626)', padding: '0.75rem' }}>
                    <div className="row" style={{ gap: '0.45rem', justifyContent: 'flex-start', alignItems: 'center' }}>
                      <IconAlertTriangle size={17} aria-hidden />
                      <strong>{ui.wetExcessWarningTitle}</strong>
                    </div>
                    <p className="meta" style={{ margin: '0.35rem 0 0' }}>
                      {`${ui.wetExcessWarningBody} (${ui.wetExcessAmountLabel}: +${fmtInt(lang, result.wetExcessKcal)} ${ui.unitKcalDay})`}
                    </p>
                  </div>
                )}

                <div className="pair">
                  <div className="stat">
                    <span className="meta">{ui.statMerLabel}</span>
                    <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {`${fmtInt(lang, result.merKcal)} ${ui.unitKcalDay}`}
                    </strong>
                    <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {`${ui.statRerLabel}: ${fmtInt(lang, result.rerKcal)} × ${fmtNum(lang, result.merFactor, 1)}`}
                    </span>
                  </div>

                  <div className="stat">
                    <span className="meta">{ui.statDryPerMeal}</span>
                    <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {result.dryGramsPerDay > 0
                        ? `${fmtNum(lang, result.dryGramsPerMeal, 1)} ${ui.unitGrams}`
                        : `0 ${ui.unitGrams}`}
                    </strong>
                    <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {result.dryGramsPerDay > 0
                        ? `${fmtNum(lang, result.dryCupsPerMeal, 2)} ${ui.unitCups} · ${fmtNum(lang, result.dryGramsPerDay, 1)} ${ui.unitGrams} (${fmtNum(lang, result.dryCupsPerDay, 2)} ${ui.unitCups}) ${ui.unitPerDay}`
                        : ui.wetOnlyBadge}
                    </span>
                  </div>
                </div>

                <div className="pair">
                  <div className="stat">
                    <span className="meta">{ui.statBagDuration}</span>
                    <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {result.bagDays !== null ? `${fmtNum(lang, result.bagDays, 1)} ${ui.unitDays}` : '—'}
                    </strong>
                    <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {result.bagsPerMonth !== null
                        ? `${ui.bagsPerMonthLabel}: ${fmtNum(lang, result.bagsPerMonth, 2)}`
                        : ui.wetOnlyBadge}
                    </span>
                  </div>

                  <div className="stat">
                    <span className="meta">{ui.statMonthlyCost}</span>
                    <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {`${fmtNum(lang, result.totalMonthlyCost, 2)} ${ui.unitPerMonth}`}
                    </strong>
                    <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {`${ui.costBreakdownDry}: ${fmtNum(lang, result.dryMonthlyCost, 2)}` +
                        (result.wetMonthlyCost > 0
                          ? ` · ${ui.costBreakdownWet}: ${fmtNum(lang, result.wetMonthlyCost, 2)}`
                          : '')}
                    </span>
                  </div>
                </div>

                <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem', justifyContent: 'space-between', fontSize: '0.88rem' }}>
                  <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {`${ui.effectiveWeightLabel}: `}
                    <strong>{`${fmtNum(lang, fromKg(result.effectiveWeightKg, input.weightUnit), 1)} ${input.weightUnit}`}</strong>
                  </span>
                  {result.targetWeightKg !== null && (
                    <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {`${ui.rerCompareLabel}: `}
                      <strong>{`${fmtInt(lang, result.rerCurrentKcal)} ${ui.unitKcalDay}`}</strong>
                    </span>
                  )}
                </div>
              </section>

              <section className="panel stack">
                <h2 style={{ margin: 0 }}>{ui.allocationHeading}</h2>
                <AllocationBarSvg lang={lang} result={result} ui={ui} />
              </section>

              <section className="panel stack">
                <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                  <IconTable size={19} aria-hidden />
                  {ui.breakdownHeading}
                </h2>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>{ui.colComponent}</th>
                        <th>{ui.colPerDay}</th>
                        <th>{ui.colPerMeal}</th>
                        <th>{ui.colShare}</th>
                      </tr>
                    </thead>
                    <tbody style={{ fontVariantNumeric: 'tabular-nums' }}>
                      <tr>
                        <td>{ui.rowDryKibble}</td>
                        <td>{`${fmtInt(lang, result.dryKcalRemaining)} kcal · ${fmtNum(lang, result.dryGramsPerDay, 1)} ${ui.unitGrams} (${fmtNum(lang, result.dryCupsPerDay, 2)} ${ui.unitCups})`}</td>
                        <td>{`${fmtInt(lang, result.dryKcalPerMeal)} kcal · ${fmtNum(lang, result.dryGramsPerMeal, 1)} ${ui.unitGrams} (${fmtNum(lang, result.dryCupsPerMeal, 2)} ${ui.unitCups})`}</td>
                        <td>{formatPercent(lang, result.shareDryPct / 100)}</td>
                      </tr>
                      <tr>
                        <td>{ui.rowWetFood}</td>
                        <td>
                          {input.wetEnabled
                            ? `${fmtInt(lang, result.wetKcalTotal)} kcal · ${fmtNum(lang, input.wetUnitsPerDay, 2)} ${input.wetUnitType === 'can' ? ui.wetUnitCan : ui.wetUnitPouch}`
                            : '0 kcal'}
                        </td>
                        <td>
                          {input.wetEnabled
                            ? `${fmtInt(lang, result.wetKcalPerMeal)} kcal · ${fmtNum(lang, result.wetUnitsPerMeal, 2)} ${input.wetUnitType === 'can' ? ui.wetUnitCan : ui.wetUnitPouch}`
                            : '0 kcal'}
                        </td>
                        <td>{formatPercent(lang, result.shareWetPct / 100)}</td>
                      </tr>
                      <tr>
                        <td>{ui.rowTreats}</td>
                        <td>{`${fmtInt(lang, result.treatKcal)} kcal`}</td>
                        <td>—</td>
                        <td>{formatPercent(lang, result.shareTreatPct / 100)}</td>
                      </tr>
                      <tr>
                        <td><strong>{ui.rowTotal}</strong></td>
                        <td><strong>{`${fmtInt(lang, result.totalAllocatedKcal)} kcal`}</strong></td>
                        <td><strong>{`${fmtInt(lang, result.totalKcalPerMeal)} kcal`}</strong></td>
                        <td><strong>{formatPercent(lang, 1)}</strong></td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="panel stack">
                <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                  <IconCalendar size={19} aria-hidden />
                  {ui.transitionHeading}
                </h2>
                <p className="meta" style={{ margin: 0 }}>{ui.transitionIntro}</p>
                {result.dryGramsPerDay > 0 ? (
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>{ui.colDayRange}</th>
                          <th>{ui.colRatio}</th>
                          <th>{ui.colNewPerMeal}</th>
                          <th>{ui.colOldPerMeal}</th>
                          <th>{ui.colTotalPerDay}</th>
                        </tr>
                      </thead>
                      <tbody style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {result.transitionSchedule.map((row) => (
                          <tr key={row.dayRangeKey}>
                            <td><strong>{ui[row.dayRangeKey]}</strong></td>
                            <td>{`${row.newPct}% / ${row.oldPct}%`}</td>
                            <td>{`${fmtNum(lang, row.newGramsPerMeal, 1)} ${ui.unitGrams} (${fmtNum(lang, row.newCupsPerMeal, 2)} ${ui.unitCups})`}</td>
                            <td>{`${fmtNum(lang, row.oldGramsPerMeal, 1)} ${ui.unitGrams} (${fmtNum(lang, row.oldCupsPerMeal, 2)} ${ui.unitCups})`}</td>
                            <td>{`${fmtNum(lang, result.dryGramsPerDay, 1)} ${ui.unitGrams}`}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="meta" style={{ margin: 0 }}>{ui.transitionNoDryNote}</p>
                )}
              </section>

              <section className="panel stack">
                <h2 style={{ margin: 0 }}>{ui.exportHeading}</h2>
                <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                  <Copy text={summaryText} common={common} />
                  <Download
                    common={common}
                    text={csvText}
                    name="pet-feeding-plan.csv"
                    type="text/csv"
                  />
                </div>
              </section>
            </>
          )}

          <section className="panel stack" style={{ gap: '0.45rem' }}>
            <div className="row" style={{ gap: '0.45rem', justifyContent: 'flex-start', alignItems: 'center' }}>
              <IconInfoCircle size={18} aria-hidden />
              <strong>{ui.disclaimerTitle}</strong>
            </div>
            <p className="meta" style={{ margin: 0 }}>{ui.disclaimerBody}</p>
          </section>
        </div>
      </div>
    </div>
  );
}
