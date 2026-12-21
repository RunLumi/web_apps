import { useState } from 'react';
import {
  IconActivity,
  IconAdjustments,
  IconAlertTriangle,
  IconClock,
  IconEdit,
  IconInfoCircle,
  IconListDetails,
  IconPlus,
  IconRestore,
  IconShieldExclamation,
  IconTable,
  IconTrash,
  IconX,
} from '@tabler/icons-react';
import { Copy, Range } from '../../components/Controls';
import { formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  DEFAULT_ELIMINATION_RATE,
  DRINK_PRESETS,
  IMPAIRMENT_BANDS,
  MAX_CUSTOM_R,
  MAX_DRINK_VOLUME_ML,
  MAX_DRINKS,
  MAX_ELIMINATION_RATE,
  MAX_HEIGHT_CM,
  MAX_WEIGHT_KG,
  MIN_CUSTOM_R,
  MIN_DRINK_VOLUME_ML,
  MIN_ELIMINATION_RATE,
  MIN_HEIGHT_CM,
  MIN_WEIGHT_KG,
  SCENARIO_PRESETS,
  WIDMARK_R,
  calculateBac,
  cmToIn,
  flOzToMl,
  formatBac,
  formatClockOffset,
  formatDurationHours,
  formatVolumeValue,
  getDrinkPreset,
  inToCm,
  kgToLb,
  lbToKg,
  mlToFlOz,
  validateBacInput,
  type BacValidationError,
  type DistributionModel,
  type DrinkEntry,
  type DrinkPresetId,
  type ImpairmentLevel,
  type MealState,
  type ScenarioPreset,
  type ScenarioPresetId,
  type SexId,
  type UnitSystem,
} from './bac';

const DEFAULT_PRESET: ScenarioPreset = SCENARIO_PRESETS[0];

function fillTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => String(vars[key] ?? ''));
}

function formatWeightDraft(kg: number, unitSystem: UnitSystem): string {
  if (!Number.isFinite(kg)) return '';
  if (unitSystem === 'imperial') {
    return kgToLb(kg).toFixed(1).replace(/\.0$/, '');
  }
  return Number(kg.toFixed(1)).toString();
}

function formatHeightDraft(cm: number, unitSystem: UnitSystem): string {
  if (!Number.isFinite(cm)) return '';
  if (unitSystem === 'imperial') {
    return cmToIn(cm).toFixed(1).replace(/\.0$/, '');
  }
  return Number(cm.toFixed(1)).toString();
}

function formatVolumeInput(volumeMl: number, unitSystem: UnitSystem): string {
  if (!Number.isFinite(volumeMl)) return '';
  if (unitSystem === 'imperial') {
    return mlToFlOz(volumeMl).toFixed(1).replace(/\.0$/, '');
  }
  return String(Math.round(volumeMl));
}

function scenarioLabel(id: ScenarioPresetId, ui: Record<string, string>): string {
  switch (id) {
    case 'dinner-wine':
      return ui.presetDinnerWine;
    case 'evening-beers':
      return ui.presetEveningBeers;
    case 'zero-baseline':
      return ui.presetZeroBaseline;
  }
}

function drinkPresetLabel(
  id: DrinkPresetId | 'custom',
  ui: Record<string, string>,
): string {
  switch (id) {
    case 'light-beer':
      return ui.drinkLightBeer;
    case 'ipa':
      return ui.drinkIpa;
    case 'wine':
      return ui.drinkWine;
    case 'shot':
      return ui.drinkShot;
    case 'cocktail':
      return ui.drinkCocktail;
    case 'custom':
      return ui.drinkCustomName;
  }
}

function bandLabel(level: ImpairmentLevel, ui: Record<string, string>): string {
  switch (level) {
    case 'minimal':
      return ui.bandMinimal;
    case 'mild':
      return ui.bandMild;
    case 'moderate':
      return ui.bandModerate;
    case 'high':
      return ui.bandHigh;
    case 'severe':
      return ui.bandSevere;
  }
}

function bandEffectText(level: ImpairmentLevel, ui: Record<string, string>): string {
  switch (level) {
    case 'minimal':
      return ui.effectMinimal;
    case 'mild':
      return ui.effectMild;
    case 'moderate':
      return ui.effectModerate;
    case 'high':
      return ui.effectHigh;
    case 'severe':
      return ui.effectSevere;
  }
}

function bandColor(level: ImpairmentLevel): string {
  switch (level) {
    case 'minimal':
      return 'var(--green)';
    case 'mild':
      return 'var(--blue)';
    case 'moderate':
      return '#d97706';
    case 'high':
      return '#ea580c';
    case 'severe':
      return 'var(--risk)';
  }
}

function limitContextText(threshold: number, ui: Record<string, string>): string {
  if (threshold === 0) return ui.limitLabel00;
  if (threshold === 0.02) return ui.limitLabel02;
  if (threshold === 0.05) return ui.limitLabel05;
  return ui.limitLabel08;
}

function errorText(
  err: BacValidationError,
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
    case 'height':
      return unitSystem === 'imperial'
        ? fillTemplate(ui.errorHeight, {
            min: `${Math.ceil(cmToIn(MIN_HEIGHT_CM))} in`,
            max: `${Math.floor(cmToIn(MAX_HEIGHT_CM))} in`,
          })
        : fillTemplate(ui.errorHeight, {
            min: `${MIN_HEIGHT_CM} cm`,
            max: `${MAX_HEIGHT_CM} cm`,
          });
    case 'age':
      return ui.errorAge;
    case 'custom-r':
      return ui.errorCustomR;
    case 'elimination':
      return ui.errorElimination;
    case 'drinks-count':
      return ui.errorDrinksCount;
    case 'drink-volume':
      return unitSystem === 'imperial'
        ? fillTemplate(ui.errorDrinkVolume, {
            min: `${mlToFlOz(MIN_DRINK_VOLUME_ML).toFixed(1)} fl oz`,
            max: `${mlToFlOz(MAX_DRINK_VOLUME_ML).toFixed(1)} fl oz`,
          })
        : fillTemplate(ui.errorDrinkVolume, {
            min: `${MIN_DRINK_VOLUME_ML} mL`,
            max: `${MAX_DRINK_VOLUME_ML} mL`,
          });
    case 'drink-abv':
      return ui.errorDrinkAbv;
    case 'drink-time':
      return ui.errorDrinkTime;
  }
}

function formatPct(lang: AppProps['lang'], fraction: number): string {
  return formatPercent(lang, fraction);
}

function cloneDrinks(drinks: readonly DrinkEntry[]): DrinkEntry[] {
  return drinks.map((d) => ({ ...d }));
}

export default function App({ lang, ui, common }: AppProps) {
  const textDir = getLocale(lang).dir;
  const isRtl = textDir === 'rtl';

  const [activePreset, setActivePreset] = useState<ScenarioPresetId | null>(DEFAULT_PRESET.id);
  const [unitSystem, setUnitSystem] = useState<UnitSystem>('metric');
  const [sex, setSex] = useState<SexId>(DEFAULT_PRESET.sex);
  const [weightKg, setWeightKg] = useState<number>(DEFAULT_PRESET.weightKg);
  const [weightDraft, setWeightDraft] = useState<string>(
    formatWeightDraft(DEFAULT_PRESET.weightKg, 'metric'),
  );
  const [heightCm, setHeightCm] = useState<number>(DEFAULT_PRESET.heightCm);
  const [heightDraft, setHeightDraft] = useState<string>(
    formatHeightDraft(DEFAULT_PRESET.heightCm, 'metric'),
  );
  const [age, setAge] = useState<number>(DEFAULT_PRESET.age);
  const [model, setModel] = useState<DistributionModel>(DEFAULT_PRESET.model);
  const [customR, setCustomR] = useState<number>(WIDMARK_R[DEFAULT_PRESET.sex]);
  const [mealState, setMealState] = useState<MealState>(DEFAULT_PRESET.mealState);
  const [eliminationRate, setEliminationRate] = useState<number>(DEFAULT_PRESET.eliminationRate);
  const [drinks, setDrinks] = useState<DrinkEntry[]>(() => cloneDrinks(DEFAULT_PRESET.drinks));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nextId, setNextId] = useState<number>(1);

  const applyPreset = (preset: ScenarioPreset) => {
    setActivePreset(preset.id);
    setSex(preset.sex);
    setWeightKg(preset.weightKg);
    setWeightDraft(formatWeightDraft(preset.weightKg, unitSystem));
    setHeightCm(preset.heightCm);
    setHeightDraft(formatHeightDraft(preset.heightCm, unitSystem));
    setAge(preset.age);
    setModel(preset.model);
    setCustomR(WIDMARK_R[preset.sex]);
    setMealState(preset.mealState);
    setEliminationRate(preset.eliminationRate);
    setDrinks(cloneDrinks(preset.drinks));
    setEditingId(null);
  };

  const handleReset = () => {
    setUnitSystem('metric');
    setActivePreset(DEFAULT_PRESET.id);
    setSex(DEFAULT_PRESET.sex);
    setWeightKg(DEFAULT_PRESET.weightKg);
    setWeightDraft(formatWeightDraft(DEFAULT_PRESET.weightKg, 'metric'));
    setHeightCm(DEFAULT_PRESET.heightCm);
    setHeightDraft(formatHeightDraft(DEFAULT_PRESET.heightCm, 'metric'));
    setAge(DEFAULT_PRESET.age);
    setModel(DEFAULT_PRESET.model);
    setCustomR(WIDMARK_R[DEFAULT_PRESET.sex]);
    setMealState(DEFAULT_PRESET.mealState);
    setEliminationRate(DEFAULT_ELIMINATION_RATE);
    setDrinks(cloneDrinks(DEFAULT_PRESET.drinks));
    setEditingId(null);
  };

  const handleUnitChange = (nextUnit: UnitSystem) => {
    if (nextUnit === unitSystem) return;
    setUnitSystem(nextUnit);
    if (Number.isFinite(weightKg)) {
      setWeightDraft(formatWeightDraft(weightKg, nextUnit));
    }
    if (Number.isFinite(heightCm)) {
      setHeightDraft(formatHeightDraft(heightCm, nextUnit));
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

  const handleHeightChange = (raw: string) => {
    setActivePreset(null);
    setHeightDraft(raw);
    const parsed = Number(raw);
    if (raw.trim() === '' || !Number.isFinite(parsed)) {
      setHeightCm(Number.NaN);
      return;
    }
    setHeightCm(unitSystem === 'imperial' ? inToCm(parsed) : parsed);
  };

  const addPresetDrink = (presetId: DrinkPresetId | 'custom') => {
    if (drinks.length >= MAX_DRINKS) return;
    setActivePreset(null);
    const lastOffset =
      drinks.length > 0 ? Math.max(...drinks.map((d) => d.startMinutes)) : -45;
    const suggestedOffset = Math.min(720, Math.max(0, lastOffset + 45));
    const id = `d-${nextId}`;
    setNextId((prev) => prev + 1);

    let entry: DrinkEntry;
    if (presetId === 'custom') {
      entry = {
        id,
        presetId: 'custom',
        volumeMl: 355,
        abvPercent: 5.0,
        startMinutes: suggestedOffset,
      };
      setEditingId(id);
    } else {
      const spec = getDrinkPreset(presetId);
      entry = {
        id,
        presetId: spec.id,
        volumeMl: spec.volumeMl,
        abvPercent: spec.abvPercent,
        startMinutes: suggestedOffset,
      };
    }
    setDrinks((prev) => [...prev, entry]);
  };

  const updateDrink = (id: string, patch: Partial<DrinkEntry>) => {
    setActivePreset(null);
    setDrinks((prev) =>
      prev.map((d) => (d.id === id ? { ...d, ...patch } : d)),
    );
  };

  const removeDrink = (id: string) => {
    setActivePreset(null);
    setDrinks((prev) => prev.filter((d) => d.id !== id));
    if (editingId === id) {
      setEditingId(null);
    }
  };

  const profile = {
    sex,
    weightKg,
    heightCm,
    age,
    model,
    customR,
    mealState,
    eliminationRate,
  };

  const validationError: BacValidationError | null = validateBacInput(profile, drinks);
  const result = validationError ? null : calculateBac(profile, drinks);

  // SVG 1: Multi-hour BAC curve geometry
  const curveW = 580;
  const curveH = 264;
  const padL = 52;
  const padR = 20;
  const padT = 24;
  const padB = 46;
  const plotW = curveW - padL - padR;
  const plotH = curveH - padT - padB;

  const mapX = (hour: number, maxHour: number): number =>
    padL + (Math.max(0, Math.min(maxHour, hour)) / maxHour) * plotW;
  const mapY = (bac: number, maxBac: number): number =>
    padT + plotH - (Math.max(0, Math.min(maxBac, bac)) / maxBac) * plotH;

  let avgPath = '';
  let bandPath = '';
  const xTicks: number[] = [];
  const yTicks: number[] = [];
  if (result) {
    const maxH = result.chartMaxHour;
    const maxB = result.chartMaxBac;
    avgPath = result.timeline
      .map(
        (pt, i) =>
          `${i === 0 ? 'M' : 'L'} ${mapX(pt.hour, maxH).toFixed(1)} ${mapY(pt.bacAvg, maxB).toFixed(1)}`,
      )
      .join(' ');

    const upperPts = result.timeline.map(
      (pt) => `${mapX(pt.hour, maxH).toFixed(1)} ${mapY(pt.bacSlow, maxB).toFixed(1)}`,
    );
    const lowerPts = [...result.timeline]
      .reverse()
      .map(
        (pt) => `${mapX(pt.hour, maxH).toFixed(1)} ${mapY(pt.bacFast, maxB).toFixed(1)}`,
      );
    bandPath =
      upperPts.length > 0
        ? `M ${upperPts.join(' L ')} L ${lowerPts.join(' L ')} Z`
        : '';

    const hStep = maxH <= 8 ? 1 : maxH <= 16 ? 2 : 4;
    for (let h = 0; h <= maxH; h += hStep) {
      xTicks.push(h);
    }
    const bStep = maxB <= 0.14 ? 0.02 : maxB <= 0.28 ? 0.05 : 0.1;
    for (let b = 0; b <= maxB + 1e-6; b += bStep) {
      yTicks.push(Number(b.toFixed(3)));
    }
  }

  // SVG 2: Impairment reference band meter geometry
  const meterW = 580;
  const meterH = 88;
  const meterPadX = 16;
  const meterBarW = meterW - meterPadX * 2;
  const meterBarY = 30;
  const meterBarH = 26;
  const meterMaxBac = 0.25;
  const meterPinX = result
    ? meterPadX + (Math.min(meterMaxBac, Math.max(0, result.peakBacAvg)) / meterMaxBac) * meterBarW
    : meterPadX;

  const summaryText = result
    ? [
        ui.safetyBody,
        '',
        ui.summaryTitle,
        `${ui.summaryPeak}: ${formatBac(result.peakBacAvg)} (${formatDurationHours(result.peakHourAvg)})`,
        `${ui.summaryClassic}: ${formatBac(result.classicWidmarkPeakBac)} (r = ${result.effectiveR.toFixed(2)})`,
        `${ui.summarySober}: ${formatDurationHours(result.soberHourAvg)} (${formatDurationHours(result.soberHourFast)}–${formatDurationHours(result.soberHourSlow)})`,
        `${ui.summaryEthanol}: ${result.totalEthanolGrams.toFixed(1)} g`,
        `${ui.summaryDrinks}: ${result.standardDrinks.us.toFixed(1)} US · ${result.standardDrinks.uk.toFixed(1)} UK · ${result.standardDrinks.au.toFixed(1)} AU`,
        '',
        ui.summaryLimits,
        ...result.legalLimits.map(
          (row) =>
            `${row.threshold.toFixed(2)}% — ${
              row.hoursFromStartAvg === null
                ? ui.statusPending
                : formatDurationHours(row.hoursFromStartAvg)
            }`,
        ),
      ].join('\n')
    : '';

  return (
    <div className="split" dir={textDir}>
      {/* Left column: Controls */}
      <div className="stack">
        {/* Presets & Units */}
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
            {SCENARIO_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="btn"
                aria-pressed={activePreset === preset.id}
                onClick={() => applyPreset(preset)}
              >
                {scenarioLabel(preset.id, ui)}
              </button>
            ))}
          </div>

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
        </div>

        {/* Profile & Model Settings */}
        <div className="panel stack">
          <div className="row" style={{ gap: 8, justifyContent: 'flex-start' }}>
            <IconAdjustments size={18} aria-hidden />
            <h2>{ui.profileHeading}</h2>
          </div>

          <div className="pair" style={{ gap: 10 }}>
            <label>
              {ui.sexLabel}
              <select
                value={sex}
                onChange={(e) => {
                  const nextSex = e.target.value as SexId;
                  setActivePreset(null);
                  setSex(nextSex);
                  if (model !== 'custom') {
                    setCustomR(WIDMARK_R[nextSex]);
                  }
                }}
              >
                <option value="male">{ui.sexMale}</option>
                <option value="female">{ui.sexFemale}</option>
              </select>
            </label>

            <label>
              {unitSystem === 'imperial' ? ui.weightLabelImperial : ui.weightLabelMetric}
              <input
                type="number"
                dir="ltr"
                step="0.5"
                inputMode="decimal"
                value={weightDraft}
                onChange={(e) => handleWeightChange(e.target.value)}
              />
            </label>
          </div>

          <label>
            {ui.modelLabel}
            <select
              value={model}
              onChange={(e) => {
                setActivePreset(null);
                setModel(e.target.value as DistributionModel);
              }}
            >
              <option value="widmark">{ui.modelWidmark}</option>
              <option value="watson">{ui.modelWatson}</option>
              <option value="custom">{ui.modelCustom}</option>
            </select>
          </label>

          {model === 'watson' && (
            <div className="pair" style={{ gap: 10 }}>
              <label>
                {unitSystem === 'imperial' ? ui.heightLabelImperial : ui.heightLabelMetric}
                <input
                  type="number"
                  dir="ltr"
                  step="0.5"
                  inputMode="decimal"
                  value={heightDraft}
                  onChange={(e) => handleHeightChange(e.target.value)}
                />
              </label>
              <label>
                {ui.ageLabel}
                <input
                  type="number"
                  dir="ltr"
                  step="1"
                  inputMode="numeric"
                  value={Number.isFinite(age) ? age : ''}
                  onChange={(e) => {
                    setActivePreset(null);
                    setAge(e.target.value.trim() === '' ? Number.NaN : Number(e.target.value));
                  }}
                />
              </label>
            </div>
          )}

          {model === 'custom' && (
            <div className="stack" style={{ gap: 6 }}>
              <Range
                label={ui.customRLabel}
                value={Number.isFinite(customR) ? Number(customR.toFixed(2)) : 0.68}
                min={MIN_CUSTOM_R}
                max={MAX_CUSTOM_R}
                step={0.01}
                onChange={(val) => {
                  setActivePreset(null);
                  setCustomR(val);
                }}
              />
              <p className="meta">{ui.customRHint}</p>
            </div>
          )}

          <label>
            {ui.mealStateLabel}
            <select
              value={mealState}
              onChange={(e) => {
                setActivePreset(null);
                setMealState(e.target.value as MealState);
              }}
            >
              <option value="empty">{ui.mealEmpty}</option>
              <option value="snack">{ui.mealSnack}</option>
              <option value="full">{ui.mealFull}</option>
            </select>
          </label>
          <p className="meta">{ui.mealHint}</p>

          <Range
            label={ui.eliminationLabel}
            value={Number(eliminationRate.toFixed(3))}
            min={MIN_ELIMINATION_RATE}
            max={MAX_ELIMINATION_RATE}
            step={0.001}
            unit={` ${ui.unitPctPerHr}`}
            onChange={(val) => {
              setActivePreset(null);
              setEliminationRate(val);
            }}
          />
          <p className="meta">{ui.eliminationHint}</p>
        </div>

        {/* Interactive Drink Log Builder */}
        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <div className="row" style={{ gap: 8, justifyContent: 'flex-start' }}>
              <IconListDetails size={18} aria-hidden />
              <h2>{ui.drinkLogHeading}</h2>
            </div>
            <span className="meta" dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {fillTemplate(ui.drinkCountLabel, { count: drinks.length, max: MAX_DRINKS })}
            </span>
          </div>
          <p className="meta">{ui.drinkLogHint}</p>

          <div className="stack" style={{ gap: 6 }}>
            <span className="meta" style={{ fontWeight: 600 }}>
              {ui.quickAddLabel}
            </span>
            <div className="actions" role="group" aria-label={ui.quickAddLabel}>
              {DRINK_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className="btn"
                  disabled={drinks.length >= MAX_DRINKS}
                  onClick={() => addPresetDrink(preset.id)}
                >
                  <IconPlus size={15} aria-hidden />
                  {drinkPresetLabel(preset.id, ui)}
                </button>
              ))}
              <button
                type="button"
                className="btn"
                disabled={drinks.length >= MAX_DRINKS}
                onClick={() => addPresetDrink('custom')}
              >
                <IconPlus size={15} aria-hidden />
                {ui.drinkCustom}
              </button>
            </div>
          </div>

          {drinks.length === 0 ? (
            <p
              className="meta"
              style={{
                padding: 12,
                borderRadius: 8,
                border: '1px dashed var(--border)',
                background: 'var(--soft)',
              }}
            >
              {ui.drinkEmptyState}
            </p>
          ) : (
            <div className="stack" style={{ gap: 8 }}>
              {drinks.map((drink) => {
                const isEditing = editingId === drink.id;
                const ethanol =
                  result?.drinkEthanolGrams[drink.id] ??
                  drink.volumeMl * (drink.abvPercent / 100) * 0.789;
                return (
                  <div
                    key={drink.id}
                    className="stack"
                    style={{
                      padding: 10,
                      borderRadius: 8,
                      border: '1px solid var(--border)',
                      background: 'var(--white)',
                      gap: 8,
                    }}
                  >
                    <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
                      <div className="stack" style={{ gap: 2, minWidth: 0 }}>
                        <strong style={{ fontSize: 14 }}>
                          {drinkPresetLabel(drink.presetId, ui)}
                        </strong>
                        <span
                          className="meta"
                          dir="ltr"
                          style={{ fontVariantNumeric: 'tabular-nums' }}
                        >
                          {formatVolumeValue(drink.volumeMl, unitSystem)} ·{' '}
                          {Number(drink.abvPercent.toFixed(1))}% ·{' '}
                          {formatClockOffset(drink.startMinutes)} ·{' '}
                          {fillTemplate(ui.ethanolBadge, {
                            grams: Number.isFinite(ethanol) ? ethanol.toFixed(1) : '0.0',
                          })}
                        </span>
                      </div>

                      <div className="actions" style={{ gap: 6 }}>
                        <button
                          type="button"
                          className="btn"
                          aria-expanded={isEditing}
                          onClick={() => setEditingId(isEditing ? null : drink.id)}
                        >
                          {isEditing ? <IconX size={15} aria-hidden /> : <IconEdit size={15} aria-hidden />}
                          {isEditing ? ui.doneEditing : ui.editDrink}
                        </button>
                        <button
                          type="button"
                          className="btn"
                          aria-label={ui.removeDrink}
                          onClick={() => removeDrink(drink.id)}
                        >
                          <IconTrash size={15} aria-hidden />
                        </button>
                      </div>
                    </div>

                    {isEditing && (
                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))',
                          gap: 8,
                          paddingTop: 6,
                          borderTop: '1px solid var(--border)',
                        }}
                      >
                        <label>
                          {unitSystem === 'imperial'
                            ? ui.volumeLabelImperial
                            : ui.volumeLabelMetric}
                          <input
                            type="number"
                            dir="ltr"
                            step="any"
                            inputMode="decimal"
                            value={formatVolumeInput(drink.volumeMl, unitSystem)}
                            onChange={(e) => {
                              const raw = e.target.value;
                              const parsed = Number(raw);
                              if (raw.trim() === '' || !Number.isFinite(parsed)) {
                                updateDrink(drink.id, { presetId: 'custom', volumeMl: Number.NaN });
                                return;
                              }
                              updateDrink(drink.id, {
                                presetId: 'custom',
                                volumeMl: unitSystem === 'imperial' ? flOzToMl(parsed) : parsed,
                              });
                            }}
                          />
                        </label>
                        <label>
                          {ui.abvLabel}
                          <input
                            type="number"
                            dir="ltr"
                            step="0.1"
                            inputMode="decimal"
                            value={Number.isFinite(drink.abvPercent) ? drink.abvPercent : ''}
                            onChange={(e) => {
                              const raw = e.target.value;
                              updateDrink(drink.id, {
                                presetId: 'custom',
                                abvPercent: raw.trim() === '' ? Number.NaN : Number(raw),
                              });
                            }}
                          />
                        </label>
                        <label>
                          {ui.startMinLabel}
                          <input
                            type="number"
                            dir="ltr"
                            step="5"
                            inputMode="numeric"
                            value={Number.isFinite(drink.startMinutes) ? drink.startMinutes : ''}
                            onChange={(e) => {
                              const raw = e.target.value;
                              updateDrink(drink.id, {
                                startMinutes: raw.trim() === '' ? Number.NaN : Number(raw),
                              });
                            }}
                          />
                        </label>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Right column: Results, SVGs & Legal Reference Table */}
      <div className="panel stack">
        {/* Prominent Safety-First Disclaimer */}
        <div
          role="note"
          style={{
            padding: 12,
            borderRadius: 10,
            border: '2px solid var(--risk)',
            background: 'var(--white)',
            display: 'flex',
            gap: 10,
            alignItems: 'flex-start',
          }}
        >
          <IconShieldExclamation
            size={20}
            aria-hidden
            style={{ color: 'var(--risk)', flexShrink: 0, marginTop: 2 }}
          />
          <div>
            <strong style={{ display: 'block', color: 'var(--risk)' }}>{ui.safetyTitle}</strong>
            <span className="meta" style={{ color: 'var(--ink)' }}>
              {ui.safetyBody}
            </span>
          </div>
        </div>

        <div className="row" style={{ flexWrap: 'wrap', gap: 10 }}>
          <h2>{ui.resultsHeading}</h2>
          {result && (
            <Copy common={common} text={summaryText}>
              {ui.copySummary}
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
          result && (
            <div className="stack" aria-live="polite">
              {/* Primary KPI cards */}
              <div className="pair" style={{ gap: 12 }}>
                <div
                  style={{
                    padding: 14,
                    borderRadius: 10,
                    border: `2px solid ${bandColor(result.impairmentLevel)}`,
                    background: 'var(--soft)',
                  }}
                >
                  <p className="meta">{ui.peakBacLabel}</p>
                  <div className="stat" dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatBac(result.peakBacAvg)}
                  </div>
                  <p className="meta" style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    <strong style={{ color: bandColor(result.impairmentLevel) }}>
                      {bandLabel(result.impairmentLevel, ui)}
                    </strong>
                    <span>
                      {result.totalEthanolGrams > 0
                        ? fillTemplate(ui.peakTimeNote, {
                            time: formatDurationHours(result.peakHourAvg),
                          })
                        : ui.zeroDrinksNote}
                    </span>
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
                  <p className="meta">{ui.soberTimeLabel}</p>
                  <div className="stat" dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatDurationHours(result.soberHourAvg)}
                  </div>
                  <p className="meta" dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {result.totalEthanolGrams > 0
                      ? fillTemplate(ui.soberRangeNote, {
                          fast: formatDurationHours(result.soberHourFast),
                          slow: formatDurationHours(result.soberHourSlow),
                        })
                      : ui.zeroDrinksNote}
                  </p>
                </div>
              </div>

              {/* Comparison mini-grid: Widmark vs Watson TBW vs Standard Drinks */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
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
                  <p className="meta">{ui.classicWidmarkLabel}</p>
                  <strong dir="ltr" style={{ fontSize: 18, fontVariantNumeric: 'tabular-nums' }}>
                    {formatBac(result.classicWidmarkPeakBac)}
                  </strong>
                  <p className="meta" dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {fillTemplate(ui.classicWidmarkSub, { r: result.effectiveR.toFixed(2) })}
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
                  <p className="meta">{ui.watsonCompareLabel}</p>
                  <strong dir="ltr" style={{ fontSize: 18, fontVariantNumeric: 'tabular-nums' }}>
                    {formatBac(result.watsonTheoreticalPeakBac)}
                  </strong>
                  <p className="meta" dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {fillTemplate(ui.watsonCompareSub, {
                      tbw: result.watsonTbwLiters.toFixed(1),
                      r: result.watsonR.toFixed(2),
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
                  <p className="meta">{ui.totalEthanolLabel}</p>
                  <strong dir="ltr" style={{ fontSize: 18, fontVariantNumeric: 'tabular-nums' }}>
                    {result.totalEthanolGrams.toFixed(1)} g
                  </strong>
                  <p className="meta" dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {`${result.standardDrinks.us.toFixed(1)} ${ui.stdDrinksUs} · ${result.standardDrinks.uk.toFixed(1)} ${ui.stdDrinksUk} · ${result.standardDrinks.au.toFixed(1)} ${ui.stdDrinksAu}`}
                  </p>
                </div>
              </div>

              {/* SVG 1: Multi-Hour BAC Absorption & Elimination Curve */}
              <div className="stack" style={{ gap: 8 }}>
                <div className="row" style={{ gap: 8, justifyContent: 'flex-start' }}>
                  <IconActivity size={18} aria-hidden />
                  <h3>{ui.curveHeading}</h3>
                </div>
                <div
                  style={{
                    border: '1px solid var(--border)',
                    borderRadius: 10,
                    background: 'var(--white)',
                    padding: 12,
                  }}
                >
                  <svg
                    viewBox={`0 0 ${curveW} ${curveH}`}
                    role="img"
                    aria-label={ui.curveAriaLabel}
                    style={{ width: '100%', height: 'auto', display: 'block' }}
                  >
                    {/* Subtle horizontal grid lines & Y axis labels */}
                    {yTicks.map((tick) => {
                      const ty = mapY(tick, result.chartMaxBac);
                      return (
                        <g key={tick}>
                          <line
                            x1={padL}
                            x2={curveW - padR}
                            y1={ty}
                            y2={ty}
                            stroke="var(--border)"
                            strokeWidth={1}
                          />
                          <text
                            x={padL - 8}
                            y={ty + 4}
                            textAnchor="end"
                            fill="var(--slate)"
                            fontSize={10}
                            style={{ fontVariantNumeric: 'tabular-nums' }}
                          >
                            {tick.toFixed(2)}%
                          </text>
                        </g>
                      );
                    })}

                    {/* X axis ticks & labels */}
                    {xTicks.map((hr) => {
                      const tx = mapX(hr, result.chartMaxHour);
                      return (
                        <g key={hr}>
                          <line
                            x1={tx}
                            x2={tx}
                            y1={padT + plotH}
                            y2={padT + plotH + 5}
                            stroke="var(--slate)"
                            strokeWidth={1}
                          />
                          <text
                            x={tx}
                            y={padT + plotH + 18}
                            textAnchor="middle"
                            fill="var(--slate)"
                            fontSize={10}
                            style={{ fontVariantNumeric: 'tabular-nums' }}
                          >
                            {hr}h
                          </text>
                        </g>
                      );
                    })}

                    {/* Axis titles */}
                    <text
                      x={padL + plotW / 2}
                      y={curveH - 8}
                      textAnchor="middle"
                      fill="var(--slate)"
                      fontSize={11}
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {ui.axisHours}
                    </text>
                    <text
                      x={isRtl ? curveW - padR : padL}
                      y={14}
                      textAnchor={isRtl ? 'end' : 'start'}
                      fill="var(--ink)"
                      fontSize={11}
                      fontWeight={600}
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {ui.axisBac}
                    </text>

                    {/* Dashed legal reference lines: 0.05% and 0.08% */}
                    {result.chartMaxBac >= 0.05 && (
                      <g>
                        <line
                          x1={padL}
                          x2={curveW - padR}
                          y1={mapY(0.05, result.chartMaxBac)}
                          y2={mapY(0.05, result.chartMaxBac)}
                          stroke="#d97706"
                          strokeWidth={1.5}
                          strokeDasharray="6 4"
                        />
                        <text
                          x={curveW - padR - 4}
                          y={mapY(0.05, result.chartMaxBac) - 4}
                          textAnchor="end"
                          fill="#d97706"
                          fontSize={10}
                          fontWeight={700}
                          style={{ fontVariantNumeric: 'tabular-nums' }}
                        >
                          0.05%
                        </text>
                      </g>
                    )}

                    {result.chartMaxBac >= 0.08 && (
                      <g>
                        <line
                          x1={padL}
                          x2={curveW - padR}
                          y1={mapY(0.08, result.chartMaxBac)}
                          y2={mapY(0.08, result.chartMaxBac)}
                          stroke="var(--risk)"
                          strokeWidth={1.5}
                          strokeDasharray="6 4"
                        />
                        <text
                          x={curveW - padR - 4}
                          y={mapY(0.08, result.chartMaxBac) - 4}
                          textAnchor="end"
                          fill="var(--risk)"
                          fontSize={10}
                          fontWeight={700}
                          style={{ fontVariantNumeric: 'tabular-nums' }}
                        >
                          0.08%
                        </text>
                      </g>
                    )}

                    {/* Slow-Fast clearance band */}
                    {bandPath && (
                      <path d={bandPath} fill="var(--blue)" fillOpacity={0.14} stroke="none" />
                    )}

                    {/* Primary Average BAC curve */}
                    {avgPath && (
                      <path
                        d={avgPath}
                        fill="none"
                        stroke="var(--blue)"
                        strokeWidth={2.5}
                        strokeLinejoin="round"
                        strokeLinecap="round"
                      />
                    )}

                    {/* Baseline axis */}
                    <line
                      x1={padL}
                      x2={curveW - padR}
                      y1={padT + plotH}
                      y2={padT + plotH}
                      stroke="var(--slate)"
                      strokeWidth={1.2}
                    />

                    {/* Drink timestamp tick markers along baseline */}
                    {drinks.map((d) => {
                      const dx = mapX(d.startMinutes / 60, result.chartMaxHour);
                      return (
                        <circle
                          key={d.id}
                          cx={dx}
                          cy={padT + plotH}
                          r={3.5}
                          fill="var(--ink)"
                          stroke="var(--white)"
                          strokeWidth={1}
                        />
                      );
                    })}

                    {/* Exact Peak marker */}
                    {result.peakBacAvg > 0 && (() => {
                      const px = mapX(result.peakHourAvg, result.chartMaxHour);
                      const py = mapY(result.peakBacAvg, result.chartMaxBac);
                      const nearRight = px > curveW - 110;
                      return (
                        <g>
                          <circle
                            cx={px}
                            cy={py}
                            r={5}
                            fill="var(--blue)"
                            stroke="var(--white)"
                            strokeWidth={2}
                          />
                          <text
                            x={nearRight ? px - 8 : px + 8}
                            y={Math.max(padT + 12, py - 8)}
                            textAnchor={nearRight ? 'end' : 'start'}
                            fill="var(--ink)"
                            fontSize={11}
                            fontWeight={700}
                            style={{ fontVariantNumeric: 'tabular-nums' }}
                          >
                            {`${formatBac(result.peakBacAvg)} (${formatDurationHours(result.peakHourAvg)})`}
                          </text>
                        </g>
                      );
                    })()}
                  </svg>

                  <div
                    className="row"
                    style={{
                      flexWrap: 'wrap',
                      gap: 12,
                      marginTop: 8,
                      justifyContent: 'flex-start',
                    }}
                  >
                    <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <span
                        aria-hidden
                        style={{
                          width: 14,
                          height: 3,
                          background: 'var(--blue)',
                          display: 'inline-block',
                          borderRadius: 2,
                        }}
                      />
                      {fillTemplate(ui.legendAvg, { rate: eliminationRate.toFixed(3) })}
                    </span>
                    <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <span
                        aria-hidden
                        style={{
                          width: 14,
                          height: 10,
                          background: 'var(--blue)',
                          opacity: 0.2,
                          display: 'inline-block',
                          borderRadius: 2,
                        }}
                      />
                      {ui.legendBand}
                    </span>
                    <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <span
                        aria-hidden
                        style={{
                          width: 10,
                          height: 10,
                          background: 'var(--blue)',
                          border: '2px solid var(--white)',
                          boxShadow: '0 0 0 1px var(--blue)',
                          display: 'inline-block',
                          borderRadius: '50%',
                        }}
                      />
                      {ui.legendPeak}
                    </span>
                    <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <span
                        aria-hidden
                        style={{
                          width: 14,
                          height: 0,
                          borderTop: '2px dashed #d97706',
                          display: 'inline-block',
                        }}
                      />
                      {ui.legendLimit05}
                    </span>
                    <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <span
                        aria-hidden
                        style={{
                          width: 14,
                          height: 0,
                          borderTop: '2px dashed var(--risk)',
                          display: 'inline-block',
                        }}
                      />
                      {ui.legendLimit08}
                    </span>
                  </div>
                </div>
              </div>

              {/* SVG 2: Impairment Reference Band Meter */}
              <div className="stack" style={{ gap: 8 }}>
                <div className="row" style={{ gap: 8, justifyContent: 'flex-start' }}>
                  <IconInfoCircle size={18} aria-hidden />
                  <h3>{ui.meterHeading}</h3>
                </div>
                <div
                  style={{
                    border: '1px solid var(--border)',
                    borderRadius: 10,
                    background: 'var(--white)',
                    padding: 12,
                  }}
                >
                  <svg
                    viewBox={`0 0 ${meterW} ${meterH}`}
                    role="img"
                    aria-label={ui.meterAriaLabel}
                    style={{ width: '100%', height: 'auto', display: 'block' }}
                  >
                    <defs>
                      <clipPath id="bac-meter-clip">
                        <rect x={meterPadX} y={meterBarY} width={meterBarW} height={meterBarH} rx={8} />
                      </clipPath>
                    </defs>

                    <g clipPath="url(#bac-meter-clip)">
                      {IMPAIRMENT_BANDS.map((band) => {
                        const x = meterPadX + (band.min / meterMaxBac) * meterBarW;
                        const w = ((band.max - band.min) / meterMaxBac) * meterBarW;
                        return (
                          <rect
                            key={band.level}
                            x={x}
                            y={meterBarY}
                            width={w}
                            height={meterBarH}
                            fill={bandColor(band.level)}
                            opacity={result.impairmentLevel === band.level ? 1 : 0.42}
                            stroke="var(--white)"
                            strokeWidth={1.5}
                          />
                        );
                      })}
                    </g>

                    {/* Boundary tick labels */}
                    {[0, 0.02, 0.05, 0.08, 0.15, 0.25].map((mark) => {
                      const mx = meterPadX + (mark / meterMaxBac) * meterBarW;
                      const anchor =
                        mark === 0 ? 'start' : mark === 0.25 ? 'end' : 'middle';
                      return (
                        <g key={mark}>
                          <text
                            x={mx}
                            y={meterBarY + meterBarH + 16}
                            textAnchor={anchor}
                            fill="var(--slate)"
                            fontSize={10}
                            style={{ fontVariantNumeric: 'tabular-nums' }}
                          >
                            {mark === 0.25 ? '0.25%+' : `${mark.toFixed(2)}%`}
                          </text>
                        </g>
                      );
                    })}

                    {/* Active Peak Marker Pin */}
                    <polygon
                      points={`${meterPinX},${meterBarY - 2} ${meterPinX - 6},${meterBarY - 12} ${meterPinX + 6},${meterBarY - 12}`}
                      fill="var(--ink)"
                    />
                    <line
                      x1={meterPinX}
                      x2={meterPinX}
                      y1={meterBarY}
                      y2={meterBarY + meterBarH}
                      stroke="var(--ink)"
                      strokeWidth={2.5}
                    />
                    <text
                      x={
                        meterPinX > meterW - 64
                          ? meterPinX - 8
                          : meterPinX < 52
                            ? meterPinX + 8
                            : meterPinX
                      }
                      y={12}
                      textAnchor={
                        meterPinX > meterW - 64
                          ? 'end'
                          : meterPinX < 52
                            ? 'start'
                            : 'middle'
                      }
                      fill="var(--ink)"
                      fontSize={11}
                      fontWeight={700}
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {formatBac(result.peakBacAvg)}
                    </text>
                  </svg>

                  <p className="meta" style={{ marginTop: 6, color: 'var(--ink)' }}>
                    <strong style={{ color: bandColor(result.impairmentLevel) }}>
                      {bandLabel(result.impairmentLevel, ui)}:
                    </strong>{' '}
                    {bandEffectText(result.impairmentLevel, ui)}
                  </p>
                  <p className="meta" style={{ marginTop: 4 }} dir="ltr">
                    {`${formatPct(lang, Math.min(1, result.peakBacAvg / meterMaxBac))} · ${IMPAIRMENT_BANDS.map((b) => bandLabel(b.level, ui)).join(' → ')}`}
                  </p>
                </div>
              </div>

              {/* Legal Limit Reference Table */}
              <div className="stack" style={{ gap: 8 }}>
                <div className="row" style={{ gap: 8, justifyContent: 'flex-start' }}>
                  <IconTable size={18} aria-hidden />
                  <h3>{ui.limitsHeading}</h3>
                </div>
                <p className="meta">{ui.limitsHint}</p>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>{ui.colThreshold}</th>
                        <th>{ui.colContext}</th>
                        <th>{ui.colStatus}</th>
                        <th>{ui.colFromStart}</th>
                        <th>{ui.colRange}</th>
                        <th>{ui.colFromPeak}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.legalLimits.map((row) => (
                        <tr key={row.threshold}>
                          <td dir="ltr" style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 700 }}>
                            {row.threshold.toFixed(2)}%
                          </td>
                          <td>{limitContextText(row.threshold, ui)}</td>
                          <td>
                            <strong
                              style={{
                                color:
                                  result.totalEthanolGrams <= 0
                                    ? 'var(--slate)'
                                    : row.exceedsAvg
                                      ? row.threshold >= 0.08
                                        ? 'var(--risk)'
                                        : '#d97706'
                                      : 'var(--green)',
                              }}
                            >
                              {result.totalEthanolGrams <= 0
                                ? ui.statusClear
                                : row.exceedsAvg
                                  ? ui.statusExceeds
                                  : ui.statusBelow}
                            </strong>
                          </td>
                          <td dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                              <IconClock size={13} aria-hidden />
                              {row.hoursFromStartAvg === null
                                ? ui.statusPending
                                : formatDurationHours(row.hoursFromStartAvg)}
                            </span>
                          </td>
                          <td dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                            {row.hoursFromStartFast === null || row.hoursFromStartSlow === null
                              ? ui.statusPending
                              : `${formatDurationHours(row.hoursFromStartFast)}–${formatDurationHours(row.hoursFromStartSlow)}`}
                          </td>
                          <td dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                            {row.hoursFromPeakAvg === null
                              ? ui.statusPending
                              : formatDurationHours(row.hoursFromPeakAvg)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )
        )}
      </div>
    </div>
  );
}
