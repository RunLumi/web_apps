import { useState } from 'react';
import {
  IconActivity,
  IconAdjustments,
  IconAlertTriangle,
  IconCalendar,
  IconCheck,
  IconCircleCheck,
  IconClock,
  IconInfoCircle,
  IconRestore,
  IconSparkles,
} from '@tabler/icons-react';
import { Copy, Range } from '../../components/Controls';
import { formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  CONTAINER_PRESETS_ML,
  DEFAULT_RATE_ML_PER_KG,
  HYDRATION_PRESETS,
  MAX_ALCOHOL_DRINKS,
  MAX_COFFEE_CUPS,
  MAX_CONTAINER_ML,
  MAX_EXERCISE_MINUTES,
  MAX_RATE_ML_PER_KG,
  MAX_WEIGHT_KG,
  MIN_ALCOHOL_DRINKS,
  MIN_COFFEE_CUPS,
  MIN_CONTAINER_ML,
  MIN_EXERCISE_MINUTES,
  MIN_RATE_ML_PER_KG,
  MIN_WEIGHT_KG,
  buildHourlySchedule,
  buildStackChartSegments,
  calculateHydration,
  flOzToMl,
  formatSlotVolume,
  formatTime,
  formatVolume,
  getContainerPresetMl,
  getProgressFraction,
  kgToLb,
  lbToKg,
  mlToFlOz,
  parseTimeInput,
  validateHydrationInput,
  type ClimateId,
  type ClockFormat,
  type ContainerPresetId,
  type ExerciseIntensity,
  type HydrationPreset,
  type HydrationValidationError,
  type LifeStageId,
  type PresetId,
  type SlotPhase,
  type StackSegment,
  type UnitSystem,
} from './hydration';

const DEFAULT_PRESET: HydrationPreset = HYDRATION_PRESETS[0];

function fillTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => String(vars[key] ?? ''));
}

function formatWeightDraft(kg: number, unitSystem: UnitSystem): string {
  if (unitSystem === 'imperial') {
    return kgToLb(kg).toFixed(1).replace(/\.0$/, '');
  }
  return Number(kg.toFixed(1)).toString();
}

function formatContainerDraft(ml: number, unitSystem: UnitSystem): string {
  if (unitSystem === 'imperial') {
    return mlToFlOz(ml).toFixed(1).replace(/\.0$/, '');
  }
  return String(Math.round(ml));
}

function presetLabel(id: PresetId, ui: Record<string, string>): string {
  switch (id) {
    case 'desk':
      return ui.presetDesk;
    case 'runner':
      return ui.presetRunner;
    case 'hike':
      return ui.presetHike;
    case 'nursing':
      return ui.presetNursing;
  }
}

function segmentLabel(key: StackSegment['key'], ui: Record<string, string>): string {
  switch (key) {
    case 'baseline':
      return ui.legendBaseline;
    case 'exercise':
      return ui.legendExercise;
    case 'addons':
      return ui.legendAddons;
    case 'food':
      return ui.legendFood;
  }
}

function segmentColor(key: StackSegment['key']): string {
  switch (key) {
    case 'baseline':
      return 'var(--blue)';
    case 'exercise':
      return 'var(--green)';
    case 'addons':
      return 'var(--risk)';
    case 'food':
      return 'var(--slate)';
  }
}

function phaseLabel(phase: SlotPhase, ui: Record<string, string>): string {
  switch (phase) {
    case 'wake':
      return ui.phaseWake;
    case 'taper':
      return ui.phaseTaper;
    default:
      return ui.phaseDay;
  }
}

function errorText(
  err: HydrationValidationError,
  unitSystem: UnitSystem,
  ui: Record<string, string>,
): string {
  switch (err) {
    case 'weight':
      return unitSystem === 'imperial'
        ? fillTemplate(ui.errorWeight, {
            min: `${Math.ceil(kgToLb(MIN_WEIGHT_KG))} lb`,
            max: `${Math.floor(kgToLb(MAX_WEIGHT_KG))} lb`,
          })
        : fillTemplate(ui.errorWeight, {
            min: `${MIN_WEIGHT_KG} kg`,
            max: `${MAX_WEIGHT_KG} kg`,
          });
    case 'rate':
      return ui.errorRate;
    case 'exercise':
      return ui.errorExercise;
    case 'container':
      return unitSystem === 'imperial'
        ? fillTemplate(ui.errorContainer, {
            min: `${mlToFlOz(MIN_CONTAINER_ML).toFixed(1)} fl oz`,
            max: `${mlToFlOz(MAX_CONTAINER_ML).toFixed(1)} fl oz`,
          })
        : fillTemplate(ui.errorContainer, {
            min: `${MIN_CONTAINER_ML} mL`,
            max: `${MAX_CONTAINER_ML} mL`,
          });
    case 'beverages':
      return ui.errorBeverages;
    case 'time':
      return ui.errorTime;
    case 'awake-window':
      return ui.errorAwakeWindow;
  }
}

function formatRatio(lang: AppProps['lang'], fraction: number): string {
  return formatPercent(lang, fraction);
}

export default function App({ lang, ui, common }: AppProps) {
  const textDir = getLocale(lang).dir;
  const isRtl = textDir === 'rtl';

  const [activePreset, setActivePreset] = useState<PresetId | null>(DEFAULT_PRESET.id);
  const [unitSystem, setUnitSystem] = useState<UnitSystem>('metric');
  const [clockFormat, setClockFormat] = useState<ClockFormat>('24h');

  const [weightKg, setWeightKg] = useState<number>(DEFAULT_PRESET.weightKg);
  const [weightDraft, setWeightDraft] = useState<string>(
    formatWeightDraft(DEFAULT_PRESET.weightKg, 'metric'),
  );
  const [baselineRate, setBaselineRate] = useState<number>(DEFAULT_RATE_ML_PER_KG);
  const [includeFoodOffset, setIncludeFoodOffset] = useState<boolean>(
    DEFAULT_PRESET.includeFoodOffset,
  );
  const [exerciseMinutes, setExerciseMinutes] = useState<number>(DEFAULT_PRESET.exerciseMinutes);
  const [exerciseIntensity, setExerciseIntensity] = useState<ExerciseIntensity>(
    DEFAULT_PRESET.exerciseIntensity,
  );
  const [climate, setClimate] = useState<ClimateId>(DEFAULT_PRESET.climate);
  const [lifeStage, setLifeStage] = useState<LifeStageId>(DEFAULT_PRESET.lifeStage);
  const [coffeeCups, setCoffeeCups] = useState<number>(DEFAULT_PRESET.coffeeCups);
  const [alcoholDrinks, setAlcoholDrinks] = useState<number>(DEFAULT_PRESET.alcoholDrinks);

  const [containerPreset, setContainerPreset] = useState<ContainerPresetId>(
    DEFAULT_PRESET.containerPreset,
  );
  const [customContainerMl, setCustomContainerMl] = useState<number>(600);
  const [customContainerDraft, setCustomContainerDraft] = useState<string>('600');

  const [wakeTime, setWakeTime] = useState<string>(DEFAULT_PRESET.wakeTime);
  const [bedTime, setBedTime] = useState<string>(DEFAULT_PRESET.bedTime);
  const [checkedSlots, setCheckedSlots] = useState<Record<string, boolean>>({});

  const applyPreset = (preset: HydrationPreset) => {
    setActivePreset(preset.id);
    setWeightKg(preset.weightKg);
    setWeightDraft(formatWeightDraft(preset.weightKg, unitSystem));
    setBaselineRate(preset.baselineRateMlPerKg);
    setIncludeFoodOffset(preset.includeFoodOffset);
    setExerciseMinutes(preset.exerciseMinutes);
    setExerciseIntensity(preset.exerciseIntensity);
    setClimate(preset.climate);
    setLifeStage(preset.lifeStage);
    setContainerPreset(preset.containerPreset);
    setWakeTime(preset.wakeTime);
    setBedTime(preset.bedTime);
    setCoffeeCups(preset.coffeeCups);
    setAlcoholDrinks(preset.alcoholDrinks);
    setCheckedSlots({});
  };

  const handleReset = () => {
    setUnitSystem('metric');
    setClockFormat('24h');
    setCustomContainerMl(600);
    setCustomContainerDraft('600');
    setActivePreset(DEFAULT_PRESET.id);
    setWeightKg(DEFAULT_PRESET.weightKg);
    setWeightDraft(formatWeightDraft(DEFAULT_PRESET.weightKg, 'metric'));
    setBaselineRate(DEFAULT_PRESET.baselineRateMlPerKg);
    setIncludeFoodOffset(DEFAULT_PRESET.includeFoodOffset);
    setExerciseMinutes(DEFAULT_PRESET.exerciseMinutes);
    setExerciseIntensity(DEFAULT_PRESET.exerciseIntensity);
    setClimate(DEFAULT_PRESET.climate);
    setLifeStage(DEFAULT_PRESET.lifeStage);
    setContainerPreset(DEFAULT_PRESET.containerPreset);
    setWakeTime(DEFAULT_PRESET.wakeTime);
    setBedTime(DEFAULT_PRESET.bedTime);
    setCoffeeCups(DEFAULT_PRESET.coffeeCups);
    setAlcoholDrinks(DEFAULT_PRESET.alcoholDrinks);
    setCheckedSlots({});
  };

  const handleUnitChange = (nextUnit: UnitSystem) => {
    if (nextUnit === unitSystem) return;
    setUnitSystem(nextUnit);
    if (Number.isFinite(weightKg)) {
      setWeightDraft(formatWeightDraft(weightKg, nextUnit));
    }
    if (Number.isFinite(customContainerMl)) {
      setCustomContainerDraft(formatContainerDraft(customContainerMl, nextUnit));
    }
  };

  const handleWeightChange = (raw: string) => {
    setActivePreset(null);
    setWeightDraft(raw);
    const parsed = Number(raw);
    if (raw.trim() === '' || !Number.isFinite(parsed)) {
      setWeightKg(Number.NaN);
      return;
    }
    setWeightKg(unitSystem === 'imperial' ? lbToKg(parsed) : parsed);
  };

  const handleCustomContainerChange = (raw: string) => {
    setActivePreset(null);
    setCustomContainerDraft(raw);
    const parsed = Number(raw);
    if (raw.trim() === '' || !Number.isFinite(parsed)) {
      setCustomContainerMl(Number.NaN);
      return;
    }
    setCustomContainerMl(unitSystem === 'imperial' ? flOzToMl(parsed) : parsed);
  };

  const wakeMinutes = parseTimeInput(wakeTime);
  const bedMinutes = parseTimeInput(bedTime);
  const containerMl = getContainerPresetMl(containerPreset, customContainerMl);

  const inputObj = {
    weightKg,
    baselineRateMlPerKg: baselineRate,
    includeFoodOffset,
    exerciseMinutes,
    exerciseIntensity,
    climate,
    lifeStage,
    containerMl,
    coffeeCups,
    alcoholDrinks,
    wakeMinutesOfDay: wakeMinutes ?? -1,
    bedMinutesOfDay: bedMinutes ?? -1,
  };

  const validationError: HydrationValidationError | null =
    wakeMinutes === null || bedMinutes === null ? 'time' : validateHydrationInput(inputObj);

  const breakdown = validationError ? null : calculateHydration(inputObj);
  const schedule =
    breakdown && wakeMinutes !== null && bedMinutes !== null
      ? buildHourlySchedule(breakdown.drinkingGoalMl, wakeMinutes, bedMinutes)
      : [];

  const completedMl = schedule.reduce(
    (sum, slot) => (checkedSlots[slot.id] ? sum + slot.amountMl : sum),
    0,
  );
  const progressFraction = breakdown ? getProgressFraction(completedMl, breakdown.drinkingGoalMl) : 0;
  const remainingMl = breakdown ? Math.max(0, breakdown.drinkingGoalMl - completedMl) : 0;
  const progressPercentText = formatRatio(lang, progressFraction);

  const toggleSlot = (id: string) => {
    setCheckedSlots((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const checkAll = () => {
    const next: Record<string, boolean> = {};
    for (const slot of schedule) {
      next[slot.id] = true;
    }
    setCheckedSlots(next);
  };

  const clearAll = () => {
    setCheckedSlots({});
  };

  const stackSvgWidth = 560;
  const stackBarX = 16;
  const stackBarWidth = stackSvgWidth - 32;
  const stackSegments = breakdown
    ? buildStackChartSegments(breakdown, stackBarX, stackBarWidth)
    : [];

  // Bottle gauge geometry
  const bottleTopY = 58;
  const bottleBottomY = 232;
  const bottleHeight = bottleBottomY - bottleTopY;
  const fillHeight = Math.max(0, Math.min(bottleHeight, progressFraction * bottleHeight));
  const fillY = bottleBottomY - fillHeight;
  const bottleBodyPath =
    'M 72 44 L 128 44 L 128 58 C 146 64 156 76 156 96 L 156 214 C 156 226 146 234 134 234 L 66 234 C 54 234 44 226 44 214 L 44 96 C 44 76 54 64 72 58 Z';

  const summaryText =
    breakdown && schedule.length > 0
      ? [
          ui.summaryTitle,
          `${ui.summaryDrinking}: ${formatVolume(breakdown.drinkingGoalMl, unitSystem)}`,
          `${ui.summaryTotal}: ${formatVolume(breakdown.totalWaterMl, unitSystem)}`,
          `${ui.summaryBottles}: ${breakdown.containersExact.toFixed(1)} × ${formatSlotVolume(containerMl, unitSystem)}`,
          '',
          ui.summarySchedule,
          ...schedule.map(
            (slot) =>
              `${formatTime(slot.minutesOfDay, clockFormat)} — ${formatSlotVolume(slot.amountMl, unitSystem)} (${phaseLabel(slot.phase, ui)})`,
          ),
        ].join('\n')
      : '';

  return (
    <div className="split" dir={textDir}>
      <div className="stack">
        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <span className="meta" style={{ fontWeight: 600 }}>
              {ui.presetsLabel}
            </span>
            <button type="button" className="btn" onClick={handleReset}>
              <IconRestore size={16} aria-hidden />
              {ui.resetAll}
            </button>
          </div>
          <div className="actions" role="group" aria-label={ui.presetsLabel}>
            {HYDRATION_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="btn"
                aria-pressed={activePreset === preset.id}
                onClick={() => applyPreset(preset)}
              >
                {presetLabel(preset.id, ui)}
              </button>
            ))}
          </div>

          <div className="pair" style={{ gap: 10 }}>
            <div className="stack" style={{ gap: 6 }}>
              <span className="meta">{ui.unitSystemLabel}</span>
              <div className="actions" role="group" aria-label={ui.unitSystemLabel}>
                <button
                  type="button"
                  className="btn"
                  aria-pressed={unitSystem === 'metric'}
                  onClick={() => handleUnitChange('metric')}
                >
                  {ui.unitMetric}
                </button>
                <button
                  type="button"
                  className="btn"
                  aria-pressed={unitSystem === 'imperial'}
                  onClick={() => handleUnitChange('imperial')}
                >
                  {ui.unitImperial}
                </button>
              </div>
            </div>

            <div className="stack" style={{ gap: 6 }}>
              <span className="meta">{ui.clockFormatLabel}</span>
              <div className="actions" role="group" aria-label={ui.clockFormatLabel}>
                <button
                  type="button"
                  className="btn"
                  aria-pressed={clockFormat === '24h'}
                  onClick={() => setClockFormat('24h')}
                >
                  {ui.format24h}
                </button>
                <button
                  type="button"
                  className="btn"
                  aria-pressed={clockFormat === '12h'}
                  onClick={() => setClockFormat('12h')}
                >
                  {ui.format12h}
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="panel stack">
          <div className="row" style={{ gap: 8, justifyContent: 'flex-start' }}>
            <IconAdjustments size={18} aria-hidden />
            <h2>{ui.inputsHeading}</h2>
          </div>

          <label>
            {unitSystem === 'imperial' ? ui.weightLabelImperial : ui.weightLabelMetric}
            <input
              type="number"
              dir="ltr"
              step="0.1"
              inputMode="decimal"
              value={weightDraft}
              onChange={(e) => handleWeightChange(e.target.value)}
            />
          </label>

          <Range
            label={ui.baselineRateLabel}
            value={baselineRate}
            min={MIN_RATE_ML_PER_KG}
            max={MAX_RATE_ML_PER_KG}
            step={1}
            unit={` ${ui.unitMlPerKg}`}
            onChange={(val) => {
              setActivePreset(null);
              setBaselineRate(val);
            }}
          />
          <p className="meta">{ui.baselineRateHint}</p>

          <label className="row" style={{ gap: 10 }}>
            <span>{ui.foodOffsetLabel}</span>
            <input
              type="checkbox"
              checked={includeFoodOffset}
              onChange={(e) => {
                setActivePreset(null);
                setIncludeFoodOffset(e.target.checked);
              }}
            />
          </label>
          <p className="meta">{ui.foodOffsetHint}</p>
        </div>

        <div className="panel stack">
          <div className="row" style={{ gap: 8, justifyContent: 'flex-start' }}>
            <IconActivity size={18} aria-hidden />
            <h2>{ui.exerciseHeading}</h2>
          </div>

          <Range
            label={ui.exerciseMinutesLabel}
            value={exerciseMinutes}
            min={MIN_EXERCISE_MINUTES}
            max={MAX_EXERCISE_MINUTES}
            step={5}
            unit={` ${ui.unitMin}`}
            onChange={(val) => {
              setActivePreset(null);
              setExerciseMinutes(val);
            }}
          />

          <label>
            {ui.exerciseIntensityLabel}
            <select
              value={exerciseIntensity}
              onChange={(e) => {
                setActivePreset(null);
                setExerciseIntensity(e.target.value as ExerciseIntensity);
              }}
            >
              <option value="light">{ui.intensityLight}</option>
              <option value="moderate">{ui.intensityModerate}</option>
              <option value="vigorous">{ui.intensityVigorous}</option>
              <option value="heavy">{ui.intensityHeavy}</option>
            </select>
          </label>

          <label>
            {ui.climateLabel}
            <select
              value={climate}
              onChange={(e) => {
                setActivePreset(null);
                setClimate(e.target.value as ClimateId);
              }}
            >
              <option value="temperate">{ui.climateTemperate}</option>
              <option value="warm">{ui.climateWarm}</option>
              <option value="hot-humid">{ui.climateHotHumid}</option>
              <option value="dry-altitude">{ui.climateDryAltitude}</option>
            </select>
          </label>

          <label>
            {ui.lifeStageLabel}
            <select
              value={lifeStage}
              onChange={(e) => {
                setActivePreset(null);
                setLifeStage(e.target.value as LifeStageId);
              }}
            >
              <option value="none">{ui.lifeStageNone}</option>
              <option value="pregnancy">{ui.lifeStagePregnancy}</option>
              <option value="breastfeeding">{ui.lifeStageBreastfeeding}</option>
            </select>
          </label>
        </div>

        <div className="panel stack">
          <div className="row" style={{ gap: 8, justifyContent: 'flex-start' }}>
            <IconSparkles size={18} aria-hidden />
            <h2>{ui.beveragesHeading}</h2>
          </div>

          <div className="pair" style={{ gap: 10 }}>
            <label>
              {ui.coffeeLabel}
              <input
                type="number"
                dir="ltr"
                min={MIN_COFFEE_CUPS}
                max={MAX_COFFEE_CUPS}
                step={1}
                value={coffeeCups}
                onChange={(e) => {
                  setActivePreset(null);
                  setCoffeeCups(Number(e.target.value));
                }}
              />
            </label>
            <label>
              {ui.alcoholLabel}
              <input
                type="number"
                dir="ltr"
                min={MIN_ALCOHOL_DRINKS}
                max={MAX_ALCOHOL_DRINKS}
                step={1}
                value={alcoholDrinks}
                onChange={(e) => {
                  setActivePreset(null);
                  setAlcoholDrinks(Number(e.target.value));
                }}
              />
            </label>
          </div>
          <p className="meta">{ui.beverageHint}</p>
        </div>

        <div className="panel stack">
          <div className="row" style={{ gap: 8, justifyContent: 'flex-start' }}>
            <IconClock size={18} aria-hidden />
            <h2>{ui.plannerHeading}</h2>
          </div>

          <label>
            {ui.containerLabel}
            <select
              value={containerPreset}
              onChange={(e) => {
                const next = e.target.value as ContainerPresetId;
                setActivePreset(null);
                setContainerPreset(next);
                if (next !== 'custom') {
                  const ml = CONTAINER_PRESETS_ML[next];
                  setCustomContainerMl(ml);
                  setCustomContainerDraft(formatContainerDraft(ml, unitSystem));
                }
              }}
            >
              <option value="glass">{ui.containerGlass}</option>
              <option value="standard">{ui.containerStandard}</option>
              <option value="sport">{ui.containerSport}</option>
              <option value="liter">{ui.containerLiter}</option>
              <option value="custom">{ui.containerCustom}</option>
            </select>
          </label>

          {containerPreset === 'custom' && (
            <label>
              {unitSystem === 'imperial' ? ui.customContainerImperial : ui.customContainerMetric}
              <input
                type="number"
                dir="ltr"
                step="any"
                inputMode="decimal"
                value={customContainerDraft}
                onChange={(e) => handleCustomContainerChange(e.target.value)}
              />
            </label>
          )}

          <div className="pair" style={{ gap: 10 }}>
            <label>
              {ui.wakeTimeLabel}
              <input
                type="time"
                dir="ltr"
                value={wakeTime}
                onChange={(e) => {
                  setActivePreset(null);
                  setWakeTime(e.target.value);
                  setCheckedSlots({});
                }}
              />
            </label>
            <label>
              {ui.bedTimeLabel}
              <input
                type="time"
                dir="ltr"
                value={bedTime}
                onChange={(e) => {
                  setActivePreset(null);
                  setBedTime(e.target.value);
                  setCheckedSlots({});
                }}
              />
            </label>
          </div>
          <p className="meta">{ui.scheduleWindowHint}</p>
        </div>
      </div>

      <div className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: 10 }}>
          <h2>{ui.resultsHeading}</h2>
          {breakdown && (
            <Copy common={common} text={summaryText}>
              {ui.copySchedule}
            </Copy>
          )}
        </div>

        {validationError ? (
          <div
            className="row"
            role="alert"
            style={{ gap: 8, justifyContent: 'flex-start', color: 'var(--risk)' }}
          >
            <IconAlertTriangle size={18} aria-hidden />
            <span>{errorText(validationError, unitSystem, ui)}</span>
          </div>
        ) : (
          breakdown && (
            <div className="stack" aria-live="polite">
              <div className="pair" style={{ gap: 12 }}>
                <div
                  style={{
                    padding: 14,
                    borderRadius: 10,
                    border: '2px solid var(--blue)',
                    background: 'var(--soft)',
                  }}
                >
                  <p className="meta">{ui.drinkingGoalLabel}</p>
                  <div className="stat" dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatVolume(breakdown.drinkingGoalMl, unitSystem)}
                  </div>
                  <p className="meta" dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {unitSystem === 'metric'
                      ? `${breakdown.flOzExact.toFixed(1)} fl oz · ${breakdown.usCupsExact.toFixed(1)} ${ui.cupsUnit}`
                      : `${(breakdown.drinkingGoalMl / 1000).toFixed(2)} L · ${breakdown.usCupsExact.toFixed(1)} ${ui.cupsUnit}`}
                  </p>
                </div>

                <div
                  style={{
                    padding: 14,
                    borderRadius: 10,
                    border: '1px solid var(--border)',
                    background: 'var(--white)',
                  }}
                >
                  <p className="meta">{ui.totalWaterLabel}</p>
                  <div className="stat" dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatVolume(breakdown.totalWaterMl, unitSystem)}
                  </div>
                  <p className="meta" dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {ui.foodMoistureSub}: −{formatVolume(breakdown.foodOffsetMl, unitSystem)}
                  </p>
                </div>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                  gap: 10,
                }}
              >
                <div
                  style={{
                    padding: 12,
                    borderRadius: 8,
                    border: '1px solid var(--border)',
                    background: 'var(--white)',
                  }}
                >
                  <p className="meta">{ui.bottlesNeededLabel}</p>
                  <strong dir="ltr" style={{ fontSize: 18, fontVariantNumeric: 'tabular-nums' }}>
                    {fillTemplate(ui.bottlesValue, { exact: breakdown.containersExact.toFixed(1) })}
                  </strong>
                  <p className="meta" dir="ltr">
                    {fillTemplate(ui.bottlesRoundNote, {
                      full: breakdown.fullContainersCount,
                      size: formatSlotVolume(containerMl, unitSystem),
                    })}
                  </p>
                </div>

                <div
                  style={{
                    padding: 12,
                    borderRadius: 8,
                    border: '1px solid var(--border)',
                    background: 'var(--white)',
                  }}
                >
                  <p className="meta">{ui.cupsEquivalentLabel}</p>
                  <strong dir="ltr" style={{ fontSize: 18, fontVariantNumeric: 'tabular-nums' }}>
                    {breakdown.usCupsExact.toFixed(1)}
                  </strong>
                </div>

                <div
                  style={{
                    padding: 12,
                    borderRadius: 8,
                    border: '1px solid var(--border)',
                    background: 'var(--white)',
                  }}
                >
                  <p className="meta">
                    {unitSystem === 'metric' ? ui.flOzEquivalentLabel : ui.litersEquivalentLabel}
                  </p>
                  <strong dir="ltr" style={{ fontSize: 18, fontVariantNumeric: 'tabular-nums' }}>
                    {unitSystem === 'metric'
                      ? `${breakdown.flOzExact.toFixed(1)} fl oz`
                      : `${(breakdown.drinkingGoalMl / 1000).toFixed(2)} L`}
                  </strong>
                </div>
              </div>

              {(breakdown.overhydrationLevel !== 'normal' ||
                breakdown.electrolyteReminder ||
                breakdown.highCaffeineNote ||
                breakdown.suggestedAlcoholWaterMl > 0) && (
                <div className="stack" style={{ gap: 8 }}>
                  {breakdown.overhydrationLevel === 'high' && (
                    <div
                      role="alert"
                      style={{
                        padding: 12,
                        borderRadius: 8,
                        border: '1px solid var(--risk)',
                        background: 'var(--white)',
                        color: 'var(--risk)',
                        display: 'flex',
                        gap: 8,
                        alignItems: 'flex-start',
                      }}
                    >
                      <IconAlertTriangle size={18} aria-hidden style={{ flexShrink: 0, marginTop: 2 }} />
                      <div>
                        <strong style={{ display: 'block' }}>{ui.safetyHighTitle}</strong>
                        <span className="meta" style={{ color: 'var(--ink)' }}>
                          {ui.safetyHighBody}
                        </span>
                      </div>
                    </div>
                  )}

                  {breakdown.overhydrationLevel === 'caution' && (
                    <div
                      style={{
                        padding: 12,
                        borderRadius: 8,
                        border: '1px solid var(--risk)',
                        background: 'var(--white)',
                        display: 'flex',
                        gap: 8,
                        alignItems: 'flex-start',
                      }}
                    >
                      <IconAlertTriangle size={18} aria-hidden style={{ flexShrink: 0, marginTop: 2, color: 'var(--risk)' }} />
                      <div>
                        <strong style={{ display: 'block' }}>{ui.safetyCautionTitle}</strong>
                        <span className="meta">{ui.safetyCautionBody}</span>
                      </div>
                    </div>
                  )}

                  {breakdown.electrolyteReminder && (
                    <p className="meta" style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      <IconInfoCircle size={16} aria-hidden style={{ flexShrink: 0 }} />
                      <span>{ui.electrolyteNote}</span>
                    </p>
                  )}

                  {breakdown.highCaffeineNote && (
                    <p className="meta" style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      <IconInfoCircle size={16} aria-hidden style={{ flexShrink: 0 }} />
                      <span>{ui.highCaffeineNote}</span>
                    </p>
                  )}

                  {breakdown.suggestedAlcoholWaterMl > 0 && (
                    <p className="meta" style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      <IconInfoCircle size={16} aria-hidden style={{ flexShrink: 0 }} />
                      <span>
                        {fillTemplate(ui.alcoholNote, {
                          amount: formatSlotVolume(breakdown.suggestedAlcoholWaterMl, unitSystem),
                        })}
                      </span>
                    </p>
                  )}
                </div>
              )}

              {/* Visualization 1: Daily Hydration Stack Breakdown SVG */}
              <div className="stack" style={{ gap: 8 }}>
                <h3>{ui.breakdownHeading}</h3>
                <div
                  style={{
                    border: '1px solid var(--border)',
                    borderRadius: 10,
                    background: 'var(--white)',
                    padding: 12,
                  }}
                >
                  <svg
                    viewBox={`0 0 ${stackSvgWidth} 112`}
                    role="img"
                    aria-label={ui.breakdownAriaLabel}
                    style={{ width: '100%', height: 'auto', display: 'block' }}
                  >
                    <defs>
                      <clipPath id="hydration-stack-clip">
                        <rect x={stackBarX} y={32} width={stackBarWidth} height={36} rx={10} />
                      </clipPath>
                      <pattern
                        id="food-hatch"
                        width={8}
                        height={8}
                        patternUnits="userSpaceOnUse"
                        patternTransform="rotate(45)"
                      >
                        <rect width={8} height={8} fill="var(--soft)" />
                        <line x1={0} y1={0} x2={0} y2={8} stroke="var(--slate)" strokeWidth={2.5} opacity={0.45} />
                      </pattern>
                    </defs>

                    <text
                      x={isRtl ? stackSvgWidth - stackBarX : stackBarX}
                      y={18}
                      textAnchor={isRtl ? 'end' : 'start'}
                      fill="var(--ink)"
                      fontSize={12}
                      fontWeight={700}
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {`${ui.totalWaterLabel}: ${formatVolume(breakdown.totalWaterMl, unitSystem)}`}
                    </text>

                    <g clipPath="url(#hydration-stack-clip)">
                      {stackSegments.map((seg) => (
                        <g key={seg.key}>
                          <rect
                            x={seg.x}
                            y={32}
                            width={seg.width}
                            height={36}
                            fill={seg.key === 'food' ? 'url(#food-hatch)' : segmentColor(seg.key)}
                            stroke="var(--white)"
                            strokeWidth={1.5}
                          />
                          {seg.width >= 58 && (
                            <text
                              x={seg.x + seg.width / 2}
                              y={54}
                              textAnchor="middle"
                              fill={seg.key === 'food' ? 'var(--ink)' : 'var(--white)'}
                              fontSize={11}
                              fontWeight={700}
                              style={{ fontVariantNumeric: 'tabular-nums' }}
                            >
                              {formatRatio(lang, seg.fraction)}
                            </text>
                          )}
                        </g>
                      ))}
                    </g>

                    <rect
                      x={stackBarX}
                      y={32}
                      width={stackBarWidth}
                      height={36}
                      rx={10}
                      fill="none"
                      stroke="var(--border)"
                      strokeWidth={1}
                    />

                    {/* Subtle scale axis */}
                    {[0, 0.25, 0.5, 0.75, 1].map((tick) => {
                      const tx = stackBarX + tick * stackBarWidth;
                      const anchor = tick === 0 ? 'start' : tick === 1 ? 'end' : 'middle';
                      return (
                        <g key={tick}>
                          <line x1={tx} x2={tx} y1={72} y2={78} stroke="var(--slate)" strokeWidth={1} />
                          <text
                            x={tx}
                            y={94}
                            textAnchor={anchor}
                            fill="var(--slate)"
                            fontSize={10.5}
                            style={{ fontVariantNumeric: 'tabular-nums' }}
                          >
                            {formatVolume(breakdown.totalWaterMl * tick, unitSystem)}
                          </text>
                        </g>
                      );
                    })}
                  </svg>

                  <div
                    className="row"
                    style={{ gap: 14, flexWrap: 'wrap', justifyContent: 'flex-start', marginTop: 8 }}
                  >
                    {stackSegments.map((seg) => (
                      <span
                        key={seg.key}
                        className="meta"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                      >
                        <span
                          style={{
                            width: 12,
                            height: 12,
                            borderRadius: 3,
                            background: seg.key === 'food' ? 'var(--soft)' : segmentColor(seg.key),
                            border: seg.key === 'food' ? '1px dashed var(--slate)' : 'none',
                            display: 'inline-block',
                          }}
                        />
                        <span>{segmentLabel(seg.key, ui)}</span>
                        <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                          {formatVolume(seg.ml, unitSystem)}
                        </strong>
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Visualization 2: Interactive Bottle Fill Progress Gauge SVG */}
              <div className="pair" style={{ gap: 12, alignItems: 'stretch' }}>
                <div
                  className="stack"
                  style={{
                    border: '1px solid var(--border)',
                    borderRadius: 10,
                    background: 'var(--white)',
                    padding: 12,
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                  }}
                >
                  <h3>{ui.gaugeHeading}</h3>
                  <svg
                    viewBox="0 0 200 260"
                    role="img"
                    aria-label={ui.gaugeAriaLabel}
                    style={{ width: '100%', maxWidth: 190, height: 'auto', display: 'block' }}
                  >
                    <defs>
                      <clipPath id="bottle-fill-clip">
                        <path d={bottleBodyPath} />
                      </clipPath>
                    </defs>

                    {/* Cap */}
                    <rect
                      x={68}
                      y={18}
                      width={64}
                      height={22}
                      rx={6}
                      fill="var(--strong)"
                      opacity={0.85}
                    />
                    <rect x={76} y={40} width={48} height={6} fill="var(--slate)" opacity={0.4} />

                    {/* Bottle interior background */}
                    <path d={bottleBodyPath} fill="var(--soft)" />

                    {/* Live water fill */}
                    <g clipPath="url(#bottle-fill-clip)">
                      <rect
                        x={40}
                        y={fillY}
                        width={120}
                        height={fillHeight + 8}
                        fill={progressFraction >= 1 ? 'var(--green)' : 'var(--blue)'}
                        opacity={0.82}
                        style={{ transition: 'y 240ms ease, height 240ms ease' }}
                      />
                      {fillHeight > 4 && (
                        <path
                          d={`M 44 ${fillY} Q 72 ${fillY - 5}, 100 ${fillY} T 156 ${fillY}`}
                          fill="none"
                          stroke="var(--white)"
                          strokeWidth={2.5}
                          opacity={0.75}
                        />
                      )}
                    </g>

                    {/* Bottle outline */}
                    <path
                      d={bottleBodyPath}
                      fill="none"
                      stroke="var(--ink)"
                      strokeWidth={2.5}
                      strokeLinejoin="round"
                    />

                    {/* Volume ticks */}
                    {[0.25, 0.5, 0.75].map((lvl) => {
                      const ty = bottleBottomY - lvl * bottleHeight;
                      return (
                        <g key={lvl}>
                          <line x1={138} x2={150} y1={ty} y2={ty} stroke="var(--ink)" strokeWidth={1.2} opacity={0.55} />
                          <text
                            x={163}
                            y={ty + 3.5}
                            textAnchor="start"
                            fill="var(--slate)"
                            fontSize={10}
                            style={{ fontVariantNumeric: 'tabular-nums' }}
                          >
                            {formatRatio(lang, lvl)}
                          </text>
                        </g>
                      );
                    })}

                    {/* Live percent readout */}
                    <text
                      x={100}
                      y={148}
                      textAnchor="middle"
                      fill={progressFraction >= 0.55 ? 'var(--white)' : 'var(--ink)'}
                      fontSize={28}
                      fontWeight={800}
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {progressPercentText}
                    </text>

                    {/* Bottle base shadow */}
                    <ellipse cx={100} cy={244} rx={48} ry={5} fill="var(--slate)" opacity={0.18} />
                  </svg>

                  <p className="meta" dir="ltr" style={{ fontVariantNumeric: 'tabular-nums', textAlign: 'center' }}>
                    {fillTemplate(ui.gaugeCheckedOf, {
                      done: formatVolume(completedMl, unitSystem),
                      goal: formatVolume(breakdown.drinkingGoalMl, unitSystem),
                    })}
                  </p>
                  <p
                    className="meta"
                    style={{
                      fontWeight: 600,
                      color: progressFraction >= 1 ? 'var(--green)' : 'var(--slate)',
                      textAlign: 'center',
                    }}
                  >
                    {progressFraction >= 1
                      ? ui.gaugeComplete
                      : fillTemplate(ui.gaugeRemaining, {
                          left: formatVolume(remainingMl, unitSystem),
                        })}
                  </p>
                  <div className="actions">
                    <button type="button" className="btn" onClick={checkAll}>
                      <IconCheck size={16} aria-hidden />
                      {ui.checkAllSlots}
                    </button>
                    <button type="button" className="btn" onClick={clearAll}>
                      <IconRestore size={16} aria-hidden />
                      {ui.clearChecks}
                    </button>
                  </div>
                </div>

                <div className="stack" style={{ justifyContent: 'space-between', gap: 10 }}>
                  <div className="stack" style={{ gap: 8 }}>
                    <div className="row" style={{ gap: 8, justifyContent: 'flex-start' }}>
                      <IconCalendar size={18} aria-hidden />
                      <h3>{ui.scheduleHeading}</h3>
                    </div>
                    <p className="meta">{ui.scheduleHint}</p>
                  </div>

                  <div className="table-scroll" style={{ maxHeight: 340, overflowY: 'auto' }}>
                    <table>
                      <thead>
                        <tr>
                          <th scope="col">{ui.colDone}</th>
                          <th scope="col">{ui.colTime}</th>
                          <th scope="col">{ui.colAmount}</th>
                          <th scope="col">{ui.colCumulative}</th>
                          <th scope="col">{ui.colPhase}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {schedule.map((slot) => {
                          const checked = Boolean(checkedSlots[slot.id]);
                          return (
                            <tr
                              key={slot.id}
                              onClick={() => toggleSlot(slot.id)}
                              style={{
                                cursor: 'pointer',
                                background: checked ? 'var(--soft)' : undefined,
                              }}
                            >
                              <td>
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  aria-label={`${formatTime(slot.minutesOfDay, clockFormat)} ${formatSlotVolume(slot.amountMl, unitSystem)}`}
                                  onClick={(e) => e.stopPropagation()}
                                  onChange={() => toggleSlot(slot.id)}
                                />
                              </td>
                              <td>
                                <code className="output" dir="ltr">
                                  {formatTime(slot.minutesOfDay, clockFormat)}
                                </code>
                              </td>
                              <td dir="ltr" style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>
                                {formatSlotVolume(slot.amountMl, unitSystem)}
                              </td>
                              <td dir="ltr" className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                                {formatVolume(slot.cumulativeMl, unitSystem)}
                              </td>
                              <td className="meta">
                                {checked ? (
                                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--green)' }}>
                                    <IconCircleCheck size={14} aria-hidden />
                                    {phaseLabel(slot.phase, ui)}
                                  </span>
                                ) : (
                                  phaseLabel(slot.phase, ui)
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              <p className="meta" style={{ display: 'flex', alignItems: 'flex-start', gap: 6 }}>
                <IconInfoCircle size={16} aria-hidden style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{ui.disclaimerNote}</span>
              </p>
            </div>
          )
        )}
      </div>
    </div>
  );
}
