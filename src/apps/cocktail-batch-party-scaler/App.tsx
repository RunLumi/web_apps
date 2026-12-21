import { useState } from 'react';
import {
  IconAlertTriangle,
  IconInfoCircle,
  IconPlus,
  IconPrinter,
  IconRefresh,
  IconSparkles,
  IconTrash,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  BATCH_PRESETS,
  calculateBatch,
  clonePresetIngredients,
  convertOutputUnit,
  DEFAULT_BATCH_INPUT,
  DEFAULT_PRESET,
  defaultAbvForCategory,
  defaultAcidForCategory,
  defaultBrixForCategory,
  fromMl,
  MAX_DILUTION_PERCENT,
  MAX_DRINKS_PER_GUEST,
  MAX_GUESTS,
  MAX_INGREDIENTS,
  MAX_WASTE_BUFFER_PERCENT,
  TARGET_CONTAINER_PRESETS_ML,
  TECHNIQUE_DEFAULT_DILUTION,
  type BalanceProfile,
  type BatchErrorCode,
  type BatchPreset,
  type ChillingMethod,
  type CitrusType,
  type FreezerStatus,
  type IngredientCategory,
  type IngredientInput,
  type IngredientUnit,
  type OutputUnit,
  type PresetId,
  type ScaleMode,
  type TechniqueId,
} from './batch';

type IngredientForm = {
  id: string;
  name: string;
  amount: string;
  unit: IngredientUnit;
  abvPercent: string;
  brix: string;
  acidPercent: string;
  category: IngredientCategory;
  addBeforeServing: boolean;
  citrusType: CitrusType | '';
};

type FormState = {
  activePreset: PresetId | null;
  recipeName: string;
  technique: TechniqueId;
  dilutionPercent: number;
  scaleMode: ScaleMode;
  guests: string;
  drinksPerGuest: string;
  targetVolume: string;
  targetVolumeUnit: OutputUnit;
  outputUnit: OutputUnit;
  wasteBufferPercent: number;
  chillingMethod: ChillingMethod;
  ingredients: IngredientForm[];
};

const INGREDIENT_NAME_KEYS: Record<string, string> = {
  tequila: 'ingTequila',
  cointreau: 'ingCointreau',
  lime: 'ingLime',
  agave: 'ingAgave',
  gin: 'ingGin',
  campari: 'ingCampari',
  vermouth: 'ingVermouth',
  bourbon: 'ingBourbon',
  'rich-syrup': 'ingRichSyrup',
  bitters: 'ingBitters',
  rum: 'ingRum',
  simple: 'ingSimple',
  vodka: 'ingVodka',
  espresso: 'ingEspresso',
  'coffee-liq': 'ingCoffeeLiq',
  aperol: 'ingAperol',
  prosecco: 'ingProsecco',
  soda: 'ingSoda',
  'ginger-beer': 'ingGingerBeer',
  'gf-soda': 'ingGfSoda',
  lemon: 'ingLemon',
  champagne: 'ingChampagne',
  'red-wine': 'ingRedWine',
  brandy: 'ingBrandy',
  'triple-sec': 'ingTripleSec',
  'orange-juice': 'ingOrangeJuice',
  'club-soda': 'ingClubSoda',
};

function formatTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => String(vars[key] ?? ''));
}

function getPresetLabel(id: PresetId, ui: Record<string, string>): string {
  switch (id) {
    case 'margarita':
      return ui.presetMargarita;
    case 'negroni':
      return ui.presetNegroni;
    case 'old-fashioned':
      return ui.presetOldFashioned;
    case 'daiquiri':
      return ui.presetDaiquiri;
    case 'espresso-martini':
      return ui.presetEspressoMartini;
    case 'aperol-spritz':
      return ui.presetAperolSpritz;
    case 'moscow-mule':
      return ui.presetMoscowMule;
    case 'paloma':
      return ui.presetPaloma;
    case 'french-75':
      return ui.presetFrench75;
    case 'sangria-punch':
      return ui.presetSangriaPunch;
    case 'whiskey-sour':
      return ui.presetWhiskeySour;
  }
}

function getIngredientLabel(item: IngredientInput, ui: Record<string, string>): string {
  const key = INGREDIENT_NAME_KEYS[item.id];
  return key && ui[key] ? ui[key] : item.name;
}

function getTechniqueLabel(id: TechniqueId, ui: Record<string, string>): string {
  switch (id) {
    case 'shaken':
      return ui.techShaken;
    case 'stirred':
      return ui.techStirred;
    case 'built':
      return ui.techBuilt;
    case 'topped':
      return ui.techTopped;
    case 'custom':
      return ui.techCustom;
  }
}

function getOutputUnitLabel(unit: OutputUnit, ui: Record<string, string>): string {
  switch (unit) {
    case 'ml':
      return ui.unitMl;
    case 'l':
      return ui.unitL;
    case 'oz':
      return ui.unitOz;
    case 'cups':
      return ui.unitCups;
    case 'quarts':
      return ui.unitQuarts;
  }
}

function getIngredientUnitLabel(unit: IngredientUnit, ui: Record<string, string>): string {
  switch (unit) {
    case 'oz':
      return ui.unitOz;
    case 'ml':
      return ui.unitMl;
    case 'cl':
      return ui.unitCl;
    case 'dash':
      return ui.unitDash;
    case 'part':
      return ui.unitPart;
  }
}

function getCategoryLabel(category: IngredientCategory, ui: Record<string, string>): string {
  switch (category) {
    case 'spirit':
      return ui.catSpirit;
    case 'liqueur':
      return ui.catLiqueur;
    case 'citrus':
      return ui.catCitrus;
    case 'syrup':
      return ui.catSyrup;
    case 'mixer':
      return ui.catMixer;
    case 'sparkling':
      return ui.catSparkling;
    case 'water':
      return ui.catWater;
  }
}

function getCitrusName(type: CitrusType, ui: Record<string, string>): string {
  switch (type) {
    case 'lime':
      return ui.citrusLime;
    case 'lemon':
      return ui.citrusLemon;
    case 'orange':
      return ui.citrusOrange;
    case 'grapefruit':
      return ui.citrusGrapefruit;
  }
}

function getCitrusPlural(type: CitrusType, ui: Record<string, string>): string {
  switch (type) {
    case 'lime':
      return ui.pluralLime;
    case 'lemon':
      return ui.pluralLemon;
    case 'orange':
      return ui.pluralOrange;
    case 'grapefruit':
      return ui.pluralGrapefruit;
  }
}

function getContainerLabel(ml: number, ui: Record<string, string>): string {
  switch (ml) {
    case 750:
      return ui.container750;
    case 1000:
      return ui.container1000;
    case 1750:
      return ui.container1750;
    case 5000:
      return ui.container5000;
    case 19000:
      return ui.container19000;
    default:
      return `${ml} ${ui.unitMl}`;
  }
}

function getBalanceLabel(profile: BalanceProfile, ui: Record<string, string>): string {
  switch (profile) {
    case 'balanced_sour':
      return ui.balBalancedSour;
    case 'spirit_forward':
      return ui.balSpiritForward;
    case 'sessionable_fizzy':
      return ui.balSessionableFizzy;
    case 'tart':
      return ui.balTart;
    case 'sweet':
      return ui.balSweet;
    case 'neutral':
      return ui.balNeutral;
  }
}

function getFreezerLabel(status: FreezerStatus, ui: Record<string, string>): string {
  switch (status) {
    case 'pourable':
      return ui.freezerPourable;
    case 'slushy':
      return ui.freezerSlushy;
    case 'freeze_solid':
      return ui.freezerSolid;
  }
}

function getErrorMessage(code: BatchErrorCode, ui: Record<string, string>): string {
  switch (code) {
    case 'empty_ingredients':
      return ui.errEmptyIngredients;
    case 'too_many_ingredients':
      return ui.errTooManyIngredients;
    case 'invalid_ingredient_amount':
      return ui.errInvalidAmount;
    case 'invalid_ingredient_abv':
      return ui.errInvalidAbv;
    case 'invalid_ingredient_brix':
      return ui.errInvalidBrix;
    case 'invalid_ingredient_acid':
      return ui.errInvalidAcid;
    case 'zero_recipe_volume':
      return ui.errZeroVolume;
    case 'invalid_guests':
      return ui.errInvalidGuests;
    case 'invalid_drinks_per_guest':
      return ui.errInvalidDrinks;
    case 'invalid_target_volume':
      return ui.errInvalidTarget;
    case 'invalid_dilution':
      return ui.errInvalidDilution;
    case 'invalid_waste_buffer':
      return ui.errInvalidWaste;
  }
}

function toIngredientForm(item: IngredientInput, ui: Record<string, string>): IngredientForm {
  return {
    id: item.id,
    name: getIngredientLabel(item, ui),
    amount: String(item.amount),
    unit: item.unit,
    abvPercent: String(item.abvPercent),
    brix: String(item.brix),
    acidPercent: String(item.acidPercent),
    category: item.category,
    addBeforeServing: item.addBeforeServing,
    citrusType: item.citrusType ?? '',
  };
}

function buildPresetState(preset: BatchPreset, ui: Record<string, string>, prev?: FormState): FormState {
  return {
    activePreset: preset.id,
    recipeName: getPresetLabel(preset.id, ui),
    technique: preset.technique,
    dilutionPercent: preset.dilutionPercent,
    scaleMode: prev?.scaleMode ?? DEFAULT_BATCH_INPUT.scaleMode,
    guests: prev?.guests ?? String(DEFAULT_BATCH_INPUT.guests),
    drinksPerGuest: prev?.drinksPerGuest ?? String(DEFAULT_BATCH_INPUT.drinksPerGuest),
    targetVolume: prev?.targetVolume ?? String(DEFAULT_BATCH_INPUT.targetVolume),
    targetVolumeUnit: prev?.targetVolumeUnit ?? DEFAULT_BATCH_INPUT.targetVolumeUnit,
    outputUnit: prev?.outputUnit ?? 'ml',
    wasteBufferPercent: prev?.wasteBufferPercent ?? DEFAULT_BATCH_INPUT.wasteBufferPercent,
    chillingMethod: prev?.chillingMethod ?? DEFAULT_BATCH_INPUT.chillingMethod,
    ingredients: clonePresetIngredients(preset).map((item) => toIngredientForm(item, ui)),
  };
}

function parseNum(raw: string): number {
  const normalized = raw.trim().replace(',', '.');
  return normalized === '' ? Number.NaN : Number(normalized);
}

function formatVolumeValue(lang: AppProps['lang'], ml: number, unit: OutputUnit): string {
  const val = fromMl(ml, unit);
  if (unit === 'ml') {
    return formatNumber(lang, Math.round(val), { maximumFractionDigits: 0 });
  }
  if (unit === 'l' || unit === 'quarts') {
    return formatNumber(lang, val, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  return formatNumber(lang, val, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

function formatSizeLabel(sizeMl: 750 | 1000 | 1750, ui: Record<string, string>): string {
  if (sizeMl === 750) return ui.colBottles750;
  if (sizeMl === 1000) return ui.colBottles1000;
  return ui.colBottles1750;
}

export default function App({ lang, ui, common }: AppProps) {
  const [form, setForm] = useState<FormState>(() => buildPresetState(DEFAULT_PRESET, ui));
  const [nextId, setNextId] = useState(1);

  const fmtInt = (value: number) =>
    formatNumber(lang, Math.round(value), { maximumFractionDigits: 0 });
  const fmtOne = (value: number) =>
    formatNumber(lang, value, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const fmtTwo = (value: number) =>
    formatNumber(lang, value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const fmtVol = (ml: number, unit: OutputUnit = form.outputUnit) =>
    `${formatVolumeValue(lang, ml, unit)} ${getOutputUnitLabel(unit, ui)}`;

  const batchInput = {
    recipeName: form.recipeName,
    technique: form.technique,
    dilutionPercent: form.dilutionPercent,
    scaleMode: form.scaleMode,
    guests: parseNum(form.guests),
    drinksPerGuest: parseNum(form.drinksPerGuest),
    targetVolume: parseNum(form.targetVolume),
    targetVolumeUnit: form.targetVolumeUnit,
    wasteBufferPercent: form.wasteBufferPercent,
    chillingMethod: form.chillingMethod,
    ingredients: form.ingredients.map((item) => ({
      id: item.id,
      name: item.name,
      amount: parseNum(item.amount),
      unit: item.unit,
      abvPercent: parseNum(item.abvPercent),
      brix: parseNum(item.brix),
      acidPercent: parseNum(item.acidPercent),
      category: item.category,
      addBeforeServing: item.addBeforeServing,
      citrusType: item.citrusType === '' ? null : item.citrusType,
    })),
  };

  const result = calculateBatch(batchInput);
  const data = result.ok ? result.data : null;

  const applyPreset = (preset: BatchPreset) => {
    setForm((prev) => buildPresetState(preset, ui, prev));
  };

  const resetAll = () => {
    setForm(buildPresetState(DEFAULT_PRESET, ui));
  };

  const selectTechnique = (technique: TechniqueId) => {
    setForm((prev) => ({
      ...prev,
      technique,
      dilutionPercent:
        technique === 'custom' ? prev.dilutionPercent : TECHNIQUE_DEFAULT_DILUTION[technique],
    }));
  };

  const setTargetContainer = (ml: number) => {
    setForm((prev) => ({
      ...prev,
      scaleMode: 'targetVolume',
      targetVolumeUnit: ml >= 1000 ? 'l' : 'ml',
      targetVolume: ml >= 1000 ? String(ml / 1000) : String(ml),
    }));
  };

  const changeTargetUnit = (nextUnit: OutputUnit) => {
    setForm((prev) => {
      if (prev.targetVolumeUnit === nextUnit) return prev;
      const current = parseNum(prev.targetVolume);
      const converted =
        Number.isFinite(current) && current > 0
          ? convertOutputUnit(current, prev.targetVolumeUnit, nextUnit)
          : current;
      const formatted = Number.isFinite(converted)
        ? String(Math.round(converted * 100) / 100)
        : prev.targetVolume;
      return {
        ...prev,
        targetVolumeUnit: nextUnit,
        targetVolume: formatted,
      };
    });
  };

  const updateIngredient = <K extends keyof IngredientForm>(
    index: number,
    field: K,
    value: IngredientForm[K],
  ) => {
    setForm((prev) => {
      const next = prev.ingredients.slice();
      const current = { ...next[index], [field]: value };
      if (field === 'category') {
        const cat = value as IngredientCategory;
        current.abvPercent = String(defaultAbvForCategory(cat));
        current.brix = String(defaultBrixForCategory(cat));
        current.acidPercent = String(defaultAcidForCategory(cat));
        if (cat === 'sparkling') {
          current.addBeforeServing = true;
        }
        if (cat !== 'citrus') {
          current.citrusType = '';
        }
      }
      next[index] = current;
      return { ...prev, activePreset: null, ingredients: next };
    });
  };

  const addIngredient = () => {
    if (form.ingredients.length >= MAX_INGREDIENTS) return;
    const id = `custom-${nextId}`;
    setNextId((n) => n + 1);
    setForm((prev) => ({
      ...prev,
      activePreset: null,
      ingredients: [
        ...prev.ingredients,
        {
          id,
          name: ui.customIngredientDefault,
          amount: '1',
          unit: 'oz',
          abvPercent: '0',
          brix: '0',
          acidPercent: '0',
          category: 'mixer',
          addBeforeServing: false,
          citrusType: '',
        },
      ],
    }));
  };

  const removeIngredient = (index: number) => {
    setForm((prev) => ({
      ...prev,
      activePreset: null,
      ingredients: prev.ingredients.filter((_, idx) => idx !== index),
    }));
  };

  const hasSparklingInRecipe = form.ingredients.some(
    (item) => item.category === 'sparkling' || item.addBeforeServing,
  );

  const exportText = data
    ? [
        `${ui.exportTitle}: ${form.recipeName}`,
        '========================================',
        `${ui.exportServings}: ${fmtOne(data.servings)}`,
        `${ui.exportTechnique}: ${getTechniqueLabel(form.technique, ui)}`,
        `${ui.exportDilution}: ${fmtInt(form.dilutionPercent)}% (${fmtVol(data.dilutionWaterMl, 'ml')})`,
        `${ui.exportTotal}: ${fmtVol(data.finalServedTotalMl, 'ml')} (${fmtVol(data.finalServedTotalMl, 'l')} / ${fmtVol(data.finalServedTotalMl, 'oz')})`,
        `${ui.exportAbv}: ${fmtOne(data.servedAbvPercent)}%`,
        `${ui.brixLabel}: ${fmtOne(data.servedBrix)}% | ${ui.acidLabel}: ${fmtTwo(data.servedAcidPercent)}%`,
        `${ui.statFreezerPoint}: ${fmtOne(data.estimatedFreezingPointC)} °C`,
        '',
        ui.exportIngredients,
        ...data.ingredients.map((item) => {
          const buyNote = item.bottles
            ? ` [${formatTemplate(ui.bestBuyFormat, {
                count: fmtInt(item.bottles.bestCount),
                size: formatSizeLabel(item.bottles.bestSizeMl, ui),
              })}]`
            : item.citrusType && item.citrusFruitCount
              ? ` [${formatTemplate(ui.freshJuiceNote, {
                  count: fmtInt(item.citrusFruitCount),
                  fruit: getCitrusPlural(item.citrusType, ui),
                })}]`
              : '';
          const tag = item.addBeforeServing ? ` (${ui.addBeforeServingBadge})` : '';
          return `- ${item.name}: ${fmtVol(item.totalMl, 'ml')} (${fmtVol(item.totalMl, 'oz')})${buyNote}${tag}`;
        }),
        `- ${ui.dilutionRowName}: ${fmtVol(data.dilutionWaterMl, 'ml')} (${fmtVol(data.dilutionWaterMl, 'oz')})`,
        ...(data.citrusSummary.length > 0
          ? [
              '',
              ui.exportCitrus,
              ...data.citrusSummary.map(
                (c) =>
                  `- ${getCitrusName(c.citrusType, ui)}: ${formatTemplate(ui.citrusBuyFormat, {
                    count: fmtInt(c.fruitCount),
                    ml: fmtInt(c.juiceMl),
                    oz: fmtOne(fromMl(c.juiceMl, 'oz')),
                  })}`,
              ),
            ]
          : []),
        '',
        ui.exportIce,
        `- ${ui.iceTotalLabel}: ${fmtOne(data.ice.totalIceLb)} ${ui.unitLb} (${fmtOne(data.ice.totalIceKg)} ${ui.unitKg})`,
        `- ${ui.iceBags5Lb}: ${fmtInt(data.ice.bags5Lb)} | ${ui.iceBags7Lb}: ${fmtInt(data.ice.bags7Lb)} | ${ui.iceBags2Kg}: ${fmtInt(data.ice.bags2Kg)}`,
        ...(data.hasSparklingToppers ? ['', ui.exportGeneratedNote] : []),
      ].join('\n')
    : '';

  const totalLayerMl = data
    ? Math.max(
        1,
        data.layers.spiritsMl +
          data.layers.liqueursMl +
          data.layers.produceAndMixersMl +
          data.layers.dilutionWaterMl +
          data.layers.sparklingToppersMl,
      )
    : 1;

  const layerItems = data
    ? [
        { key: 'spirits', label: ui.legendSpirits, ml: data.layers.spiritsMl, color: '#0f766e' },
        { key: 'liqueurs', label: ui.legendLiqueurs, ml: data.layers.liqueursMl, color: '#d97706' },
        {
          key: 'produce',
          label: ui.legendProduce,
          ml: data.layers.produceAndMixersMl,
          color: '#65a30d',
        },
        {
          key: 'dilution',
          label: ui.legendDilution,
          ml: data.layers.dilutionWaterMl,
          color: '#38bdf8',
        },
        {
          key: 'toppers',
          label: ui.legendToppers,
          ml: data.layers.sparklingToppersMl,
          color: '#e11d48',
        },
      ]
    : [];

  const svgVesselX = 48;
  const svgVesselY = 22;
  const svgVesselW = 144;
  const svgVesselH = 152;

  let runningBottom = svgVesselY + svgVesselH;
  const svgSegments = layerItems
    .filter((seg) => seg.ml > 0)
    .map((seg) => {
      const h = (seg.ml / totalLayerMl) * svgVesselH;
      const y = runningBottom - h;
      runningBottom = y;
      return { ...seg, y, h };
    });

  const freezerBadgeColor =
    data?.freezerStatus === 'pourable'
      ? '#0f766e'
      : data?.freezerStatus === 'slushy'
        ? '#b45309'
        : '#be123c';

  return (
    <div className="split">
      <div className="stack">
        <section className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2>{ui.inputsHeading}</h2>
            <button type="button" className="btn" onClick={resetAll}>
              <IconRefresh size={16} aria-hidden />
              {ui.resetBtn}
            </button>
          </div>

          <div className="stack" style={{ gap: '0.45rem' }}>
            <span className="meta">{ui.presetsLabel}</span>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              {BATCH_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className={form.activePreset === preset.id ? 'btn primary' : 'btn'}
                  onClick={() => applyPreset(preset)}
                >
                  {getPresetLabel(preset.id, ui)}
                </button>
              ))}
            </div>
          </div>

          <label>
            {ui.recipeNameLabel}
            <input
              type="text"
              value={form.recipeName}
              maxLength={80}
              onChange={(e) => setForm((prev) => ({ ...prev, recipeName: e.target.value }))}
            />
          </label>

          <div className="stack" style={{ gap: '0.45rem' }}>
            <span className="meta">{ui.scaleModeLabel}</span>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <button
                type="button"
                className={form.scaleMode === 'servings' ? 'btn primary' : 'btn'}
                onClick={() => setForm((prev) => ({ ...prev, scaleMode: 'servings' }))}
              >
                {ui.scaleByServings}
              </button>
              <button
                type="button"
                className={form.scaleMode === 'targetVolume' ? 'btn primary' : 'btn'}
                onClick={() => setForm((prev) => ({ ...prev, scaleMode: 'targetVolume' }))}
              >
                {ui.scaleByTarget}
              </button>
            </div>
          </div>

          {form.scaleMode === 'servings' ? (
            <div className="pair">
              <label>
                {ui.guestsLabel}
                <input
                  type="number"
                  min={1}
                  max={MAX_GUESTS}
                  step={1}
                  value={form.guests}
                  onChange={(e) => setForm((prev) => ({ ...prev, guests: e.target.value }))}
                />
              </label>
              <label>
                {ui.drinksPerGuestLabel}
                <input
                  type="number"
                  min={0.5}
                  max={MAX_DRINKS_PER_GUEST}
                  step={0.5}
                  value={form.drinksPerGuest}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, drinksPerGuest: e.target.value }))
                  }
                />
              </label>
            </div>
          ) : (
            <div className="stack" style={{ gap: '0.6rem' }}>
              <div className="pair">
                <label>
                  {ui.targetVolumeLabel}
                  <input
                    type="number"
                    min={0.1}
                    max={200000}
                    step="any"
                    value={form.targetVolume}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, targetVolume: e.target.value }))
                    }
                  />
                </label>
                <label>
                  {ui.outputUnitLabel}
                  <select
                    value={form.targetVolumeUnit}
                    onChange={(e) => changeTargetUnit(e.target.value as OutputUnit)}
                  >
                    <option value="ml">{ui.unitMl}</option>
                    <option value="l">{ui.unitL}</option>
                    <option value="oz">{ui.unitOz}</option>
                    <option value="cups">{ui.unitCups}</option>
                    <option value="quarts">{ui.unitQuarts}</option>
                  </select>
                </label>
              </div>
              <div className="stack" style={{ gap: '0.35rem' }}>
                <span className="meta">{ui.targetContainersLabel}</span>
                <div className="actions" style={{ flexWrap: 'wrap' }}>
                  {TARGET_CONTAINER_PRESETS_ML.map((ml) => (
                    <button
                      key={ml}
                      type="button"
                      className="btn"
                      onClick={() => setTargetContainer(ml)}
                    >
                      {getContainerLabel(ml, ui)}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="pair">
            <label>
              {ui.outputUnitLabel}
              <select
                value={form.outputUnit}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, outputUnit: e.target.value as OutputUnit }))
                }
              >
                <option value="ml">{ui.unitMl}</option>
                <option value="l">{ui.unitL}</option>
                <option value="oz">{ui.unitOz}</option>
                <option value="cups">{ui.unitCups}</option>
                <option value="quarts">{ui.unitQuarts}</option>
              </select>
            </label>
            <label>
              {ui.chillingMethodLabel}
              <select
                value={form.chillingMethod}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    chillingMethod: e.target.value as ChillingMethod,
                  }))
                }
              >
                <option value="iceTub">{ui.chillIceTub}</option>
                <option value="fridge">{ui.chillFridge}</option>
              </select>
            </label>
          </div>

          <Range
            label={ui.wasteBufferLabel}
            value={form.wasteBufferPercent}
            min={0}
            max={MAX_WASTE_BUFFER_PERCENT}
            step={1}
            unit="%"
            onChange={(value) => setForm((prev) => ({ ...prev, wasteBufferPercent: value }))}
          />
        </section>

        <section className="panel stack">
          <h3>{ui.techniqueLabel}</h3>
          <div className="actions" style={{ flexWrap: 'wrap' }}>
            {(['shaken', 'stirred', 'built', 'topped', 'custom'] as TechniqueId[]).map((tech) => (
              <button
                key={tech}
                type="button"
                className={form.technique === tech ? 'btn primary' : 'btn'}
                onClick={() => selectTechnique(tech)}
              >
                {getTechniqueLabel(tech, ui)}
              </button>
            ))}
          </div>

          <Range
            label={ui.dilutionSliderLabel}
            value={form.dilutionPercent}
            min={0}
            max={MAX_DILUTION_PERCENT}
            step={1}
            unit="%"
            onChange={(value) =>
              setForm((prev) => ({ ...prev, technique: 'custom', dilutionPercent: value }))
            }
          />
          <p className="meta">
            <IconInfoCircle size={15} aria-hidden style={{ verticalAlign: '-2px' }} />{' '}
            {ui.dilutionNote}
          </p>
        </section>

        <section className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h3>{ui.ingredientsHeading}</h3>
            <button
              type="button"
              className="btn"
              disabled={form.ingredients.length >= MAX_INGREDIENTS}
              onClick={addIngredient}
            >
              <IconPlus size={16} aria-hidden />
              {ui.addIngredientBtn}
            </button>
          </div>

          {hasSparklingInRecipe && (
            <div
              className="panel"
              style={{
                borderColor: '#e11d48',
                background: 'color-mix(in srgb, #e11d48 8%, transparent)',
                padding: '0.65rem 0.85rem',
              }}
            >
              <span className="meta" style={{ color: 'inherit', fontWeight: 600 }}>
                <IconSparkles size={15} aria-hidden style={{ verticalAlign: '-2px' }} />{' '}
                {ui.sparklingWarning}
              </span>
            </div>
          )}

          <div className="stack" style={{ gap: '0.75rem' }}>
            {form.ingredients.map((item, idx) => (
              <div
                key={item.id}
                className="panel stack"
                style={{ padding: '0.75rem', gap: '0.55rem', minWidth: 0 }}
              >
                <div className="row" style={{ gap: '0.5rem', alignItems: 'flex-end' }}>
                  <label style={{ flex: '1 1 160px', minWidth: 0 }}>
                    {ui.colName}
                    <input
                      type="text"
                      value={item.name}
                      maxLength={60}
                      onChange={(e) => updateIngredient(idx, 'name', e.target.value)}
                    />
                  </label>
                  <button
                    type="button"
                    className="btn"
                    aria-label={ui.removeIngredientLabel}
                    onClick={() => removeIngredient(idx)}
                  >
                    <IconTrash size={16} aria-hidden />
                  </button>
                </div>

                <div className="pair">
                  <label>
                    {ui.colAmount}
                    <input
                      type="number"
                      min={0}
                      max={10000}
                      step="any"
                      value={item.amount}
                      onChange={(e) => updateIngredient(idx, 'amount', e.target.value)}
                    />
                  </label>
                  <label>
                    {ui.colUnit}
                    <select
                      value={item.unit}
                      onChange={(e) =>
                        updateIngredient(idx, 'unit', e.target.value as IngredientUnit)
                      }
                    >
                      <option value="oz">{ui.unitOz}</option>
                      <option value="ml">{ui.unitMl}</option>
                      <option value="cl">{ui.unitCl}</option>
                      <option value="dash">{ui.unitDash}</option>
                      <option value="part">{ui.unitPart}</option>
                    </select>
                  </label>
                </div>

                <div className="pair">
                  <label>
                    {ui.colCategory}
                    <select
                      value={item.category}
                      onChange={(e) =>
                        updateIngredient(idx, 'category', e.target.value as IngredientCategory)
                      }
                    >
                      <option value="spirit">{ui.catSpirit}</option>
                      <option value="liqueur">{ui.catLiqueur}</option>
                      <option value="citrus">{ui.catCitrus}</option>
                      <option value="syrup">{ui.catSyrup}</option>
                      <option value="mixer">{ui.catMixer}</option>
                      <option value="sparkling">{ui.catSparkling}</option>
                      <option value="water">{ui.catWater}</option>
                    </select>
                  </label>
                  <label>
                    {ui.colAbv}
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="0.1"
                      value={item.abvPercent}
                      onChange={(e) => updateIngredient(idx, 'abvPercent', e.target.value)}
                    />
                  </label>
                </div>

                <div className="pair">
                  <label>
                    {ui.colBrix}
                    <input
                      type="number"
                      min={0}
                      max={85}
                      step="0.1"
                      value={item.brix}
                      onChange={(e) => updateIngredient(idx, 'brix', e.target.value)}
                    />
                  </label>
                  <label>
                    {ui.colAcid}
                    <input
                      type="number"
                      min={0}
                      max={10}
                      step="0.1"
                      value={item.acidPercent}
                      onChange={(e) => updateIngredient(idx, 'acidPercent', e.target.value)}
                    />
                  </label>
                </div>

                <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
                  {item.category === 'citrus' && (
                    <label style={{ minWidth: '140px' }}>
                      {ui.colCitrus}
                      <select
                        value={item.citrusType}
                        onChange={(e) =>
                          updateIngredient(idx, 'citrusType', e.target.value as CitrusType | '')
                        }
                      >
                        <option value="">{ui.citrusNone}</option>
                        <option value="lime">{ui.citrusLime}</option>
                        <option value="lemon">{ui.citrusLemon}</option>
                        <option value="orange">{ui.citrusOrange}</option>
                        <option value="grapefruit">{ui.citrusGrapefruit}</option>
                      </select>
                    </label>
                  )}
                  <label
                    style={{
                      display: 'inline-flex',
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: '0.45rem',
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={item.addBeforeServing || item.category === 'sparkling'}
                      disabled={item.category === 'sparkling'}
                      onChange={(e) =>
                        updateIngredient(idx, 'addBeforeServing', e.target.checked)
                      }
                    />
                    <span>{ui.addBeforeServingBadge}</span>
                  </label>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="stack" style={{ minWidth: 0 }}>
        {!result.ok && (
          <div className="panel" role="alert" style={{ borderColor: '#be123c' }}>
            <IconAlertTriangle size={18} aria-hidden style={{ verticalAlign: '-3px' }} />{' '}
            {getErrorMessage(result.error, ui)}
          </div>
        )}

        {data && (
          <>
            <section className="panel stack">
              <h2>{ui.resultsHeading}</h2>

              <div className="pair">
                <div className="stat">
                  <span className="meta">{ui.statFinalVolume}</span>
                  <strong>{fmtVol(data.finalServedTotalMl)}</strong>
                  <span className="meta">
                    {fmtVol(data.finalServedTotalMl, 'l')} · {fmtVol(data.finalServedTotalMl, 'oz')}
                  </span>
                </div>
                <div className="stat">
                  <span className="meta">{ui.statFinalAbv}</span>
                  <strong>{fmtOne(data.servedAbvPercent)}%</strong>
                  <span className="meta">{getBalanceLabel(data.balanceProfile, ui)}</span>
                </div>
              </div>

              <div className="pair">
                <div className="stat">
                  <span className="meta">{ui.statPreDilution}</span>
                  <strong>{fmtVol(data.dilutionWaterMl)}</strong>
                  <span className="meta">
                    {formatPercent(lang, data.effectiveDilutionRatio)} {ui.effectiveDilutionLabel}
                  </span>
                </div>
                <div className="stat">
                  <span className="meta">{ui.statPerServing}</span>
                  <strong>{fmtVol(data.perServingTotalMl)}</strong>
                  <span className="meta">
                    {ui.statServings}: {fmtOne(data.servings)}
                  </span>
                </div>
              </div>

              <div className="stack" style={{ gap: '0.35rem' }}>
                <div className="row">
                  <span className="meta">{ui.undilutedBaseLabel}</span>
                  <strong>{fmtVol(data.undilutedBatchMl)}</strong>
                </div>
                <div className="row">
                  <span className="meta">{ui.preBatchVolumeLabel}</span>
                  <strong>{fmtVol(data.preBatchTotalMl)}</strong>
                </div>
                {data.topperTotalMl > 0 && (
                  <div className="row">
                    <span className="meta">{ui.topperVolumeLabel}</span>
                    <strong>{fmtVol(data.topperTotalMl)}</strong>
                  </div>
                )}
              </div>
            </section>

            <section className="panel stack">
              <h3>{ui.diagramHeading}</h3>
              <div
                className="row"
                style={{ flexWrap: 'wrap', gap: '1rem', alignItems: 'center' }}
              >
                <svg
                  viewBox="0 0 240 200"
                  width="240"
                  height="200"
                  role="img"
                  aria-label={formatTemplate(ui.diagramAria, {
                    spirits: `${ui.legendSpirits} ${fmtVol(data.layers.spiritsMl, 'ml')}`,
                    liqueurs: `${ui.legendLiqueurs} ${fmtVol(data.layers.liqueursMl, 'ml')}`,
                    produce: `${ui.legendProduce} ${fmtVol(data.layers.produceAndMixersMl, 'ml')}`,
                    dilution: `${ui.legendDilution} ${fmtVol(data.layers.dilutionWaterMl, 'ml')}`,
                    toppers: `${ui.legendToppers} ${fmtVol(data.layers.sparklingToppersMl, 'ml')}`,
                    abv: `${fmtOne(data.servedAbvPercent)}%`,
                  })}
                  style={{ maxWidth: '100%', height: 'auto', flex: '0 0 auto' }}
                >
                  <defs>
                    <clipPath id="batch-vessel-clip">
                      <rect
                        x={svgVesselX}
                        y={svgVesselY}
                        width={svgVesselW}
                        height={svgVesselH}
                        rx="12"
                      />
                    </clipPath>
                  </defs>

                  <rect
                    x={svgVesselX}
                    y={svgVesselY}
                    width={svgVesselW}
                    height={svgVesselH}
                    rx="12"
                    fill="none"
                    stroke="currentColor"
                    strokeOpacity="0.28"
                    strokeWidth="2.5"
                  />

                  <g clipPath="url(#batch-vessel-clip)">
                    {svgSegments.map((seg) => (
                      <rect
                        key={seg.key}
                        x={svgVesselX}
                        y={seg.y}
                        width={svgVesselW}
                        height={seg.h + 0.5}
                        fill={seg.color}
                        fillOpacity={seg.key === 'toppers' ? 0.72 : 0.88}
                      />
                    ))}

                    {data.layers.sparklingToppersMl > 0 && (
                      <>
                        <line
                          x1={svgVesselX}
                          y1={
                            svgVesselY +
                            (data.layers.sparklingToppersMl / totalLayerMl) * svgVesselH
                          }
                          x2={svgVesselX + svgVesselW}
                          y2={
                            svgVesselY +
                            (data.layers.sparklingToppersMl / totalLayerMl) * svgVesselH
                          }
                          stroke="#ffffff"
                          strokeWidth="2"
                          strokeDasharray="5 4"
                        />
                        <circle cx={svgVesselX + 36} cy={svgVesselY + 18} r="3" fill="#fff" opacity="0.7" />
                        <circle cx={svgVesselX + 82} cy={svgVesselY + 12} r="2.5" fill="#fff" opacity="0.65" />
                        <circle cx={svgVesselX + 114} cy={svgVesselY + 24} r="3.5" fill="#fff" opacity="0.6" />
                      </>
                    )}
                  </g>

                  {[0.25, 0.5, 0.75].map((tick) => {
                    const y = svgVesselY + svgVesselH * (1 - tick);
                    return (
                      <g key={tick}>
                        <line
                          x1={svgVesselX - 6}
                          y1={y}
                          x2={svgVesselX + 6}
                          y2={y}
                          stroke="currentColor"
                          strokeOpacity="0.45"
                          strokeWidth="1.5"
                        />
                        <text
                          x={svgVesselX - 10}
                          y={y + 4}
                          textAnchor="end"
                          fontSize="10"
                          fill="currentColor"
                          fillOpacity="0.65"
                        >
                          {Math.round(tick * 100)}%
                        </text>
                      </g>
                    );
                  })}

                  <rect
                    x={svgVesselX + 26}
                    y={svgVesselY + svgVesselH / 2 - 17}
                    width="92"
                    height="34"
                    rx="17"
                    fill="#111827"
                    fillOpacity="0.82"
                  />
                  <text
                    x={svgVesselX + svgVesselW / 2}
                    y={svgVesselY + svgVesselH / 2 + 5}
                    textAnchor="middle"
                    fontSize="14"
                    fontWeight="700"
                    fill="#ffffff"
                  >
                    {fmtOne(data.servedAbvPercent)}% ABV
                  </text>

                  <text
                    x={svgVesselX + svgVesselW / 2}
                    y={svgVesselY + svgVesselH + 18}
                    textAnchor="middle"
                    fontSize="11"
                    fill="currentColor"
                    fillOpacity="0.75"
                  >
                    {fmtVol(data.finalServedTotalMl)}
                  </text>
                </svg>

                <div className="stack" style={{ flex: '1 1 180px', gap: '0.45rem' }}>
                  {layerItems
                    .filter((seg) => seg.ml > 0)
                    .map((seg) => (
                      <div key={seg.key} className="row" style={{ gap: '0.5rem' }}>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.45rem',
                          }}
                        >
                          <span
                            aria-hidden="true"
                            style={{
                              width: '12px',
                              height: '12px',
                              borderRadius: '3px',
                              backgroundColor: seg.color,
                              flexShrink: 0,
                            }}
                          />
                          <span>{seg.label}</span>
                        </span>
                        <strong>
                          {fmtVol(seg.ml)} ({formatPercent(lang, seg.ml / totalLayerMl)})
                        </strong>
                      </div>
                    ))}
                </div>
              </div>
            </section>

            <section className="panel stack">
              <h3>{ui.scienceHeading}</h3>
              <div className="pair">
                <div className="stat">
                  <span className="meta">{ui.brixLabel}</span>
                  <strong>{fmtOne(data.servedBrix)}%</strong>
                  <span className="meta">
                    {ui.sugarGramsLabel}: {fmtInt(data.totalSugarG)} g
                  </span>
                </div>
                <div className="stat">
                  <span className="meta">{ui.acidLabel}</span>
                  <strong>{fmtTwo(data.servedAcidPercent)}%</strong>
                  <span className="meta">
                    {ui.ratioLabel}:{' '}
                    {data.sugarToAcidRatio !== null
                      ? `${fmtOne(data.sugarToAcidRatio)}:1`
                      : ui.notApplicable}
                  </span>
                </div>
              </div>
              <div className="pair">
                <div className="stat">
                  <span className="meta">{ui.ethanolLabel}</span>
                  <strong>{fmtOne(data.totalEthanolMl)} {ui.unitMl}</strong>
                  <span className="meta">
                    {ui.balanceLabel}: {getBalanceLabel(data.balanceProfile, ui)}
                  </span>
                </div>
                <div className="stat">
                  <span className="meta">{ui.statFreezerPoint}</span>
                  <strong>{fmtOne(data.estimatedFreezingPointC)} °C</strong>
                  <span className="meta" style={{ color: freezerBadgeColor, fontWeight: 600 }}>
                    {getFreezerLabel(data.freezerStatus, ui)}
                  </span>
                </div>
              </div>
            </section>

            <section className="panel stack">
              <h3>{ui.tableHeading}</h3>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.colName}</th>
                      <th>{ui.colTotalVol}</th>
                      <th>{ui.colShare}</th>
                      <th>{ui.labelPerBottle}</th>
                      <th>{ui.colNotes}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.ingredients.map((item) => (
                      <tr key={item.id}>
                        <td>
                          <strong>{item.name}</strong>
                          <div className="meta">{getCategoryLabel(item.category, ui)}</div>
                        </td>
                        <td>
                          <code className="output" dir="ltr">
                            {fmtVol(item.totalMl)}
                          </code>
                          <div className="meta" dir="ltr">
                            {fmtVol(item.totalMl, form.outputUnit === 'oz' ? 'ml' : 'oz')}
                          </div>
                        </td>
                        <td>{formatPercent(lang, item.sharePercent / 100)}</td>
                        <td dir="ltr">
                          {item.bottles ? (
                            <>
                              <div>
                                {fmtInt(item.bottles.count750ml)} /{' '}
                                {fmtInt(item.bottles.count1000ml)} /{' '}
                                {fmtInt(item.bottles.count1750ml)}
                              </div>
                              <div className="meta">
                                {formatTemplate(ui.bestBuyFormat, {
                                  count: fmtInt(item.bottles.bestCount),
                                  size: formatSizeLabel(item.bottles.bestSizeMl, ui),
                                })}
                              </div>
                            </>
                          ) : (
                            ui.notApplicable
                          )}
                        </td>
                        <td>
                          {item.addBeforeServing
                            ? ui.topperNote
                            : item.citrusType && item.citrusFruitCount
                              ? formatTemplate(ui.freshJuiceNote, {
                                  count: fmtInt(item.citrusFruitCount),
                                  fruit: getCitrusPlural(item.citrusType, ui),
                                })
                              : ui.notApplicable}
                        </td>
                      </tr>
                    ))}
                    <tr>
                      <td>
                        <strong>{ui.dilutionRowName}</strong>
                      </td>
                      <td>
                        <code className="output" dir="ltr">
                          {fmtVol(data.dilutionWaterMl)}
                        </code>
                        <div className="meta" dir="ltr">
                          {fmtVol(data.dilutionWaterMl, form.outputUnit === 'oz' ? 'ml' : 'oz')}
                        </div>
                      </td>
                      <td>{formatPercent(lang, data.dilutionWaterMl / data.finalServedTotalMl)}</td>
                      <td>{ui.notApplicable}</td>
                      <td>{ui.dilutionRowNote}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>

            {data.citrusSummary.length > 0 && (
              <section className="panel stack">
                <h3>{ui.citrusHeading}</h3>
                <div className="stack" style={{ gap: '0.45rem' }}>
                  {data.citrusSummary.map((c) => (
                    <div key={c.citrusType} className="row">
                      <strong>{getCitrusName(c.citrusType, ui)}</strong>
                      <span>
                        {formatTemplate(ui.citrusBuyFormat, {
                          count: fmtInt(c.fruitCount),
                          ml: fmtInt(c.juiceMl),
                          oz: fmtOne(fromMl(c.juiceMl, 'oz')),
                        })}
                      </span>
                    </div>
                  ))}
                </div>
                <p className="meta">{ui.citrusYieldNote}</p>
              </section>
            )}

            <section className="panel stack">
              <h3>{ui.iceHeading}</h3>
              <div className="stack" style={{ gap: '0.35rem' }}>
                <div className="row">
                  <span className="meta">{ui.iceServingLabel}</span>
                  <strong>
                    {fmtOne(data.ice.servingIceLb)} {ui.unitLb}
                  </strong>
                </div>
                {data.ice.chillingIceLb > 0 && (
                  <div className="row">
                    <span className="meta">{ui.iceChillingLabel}</span>
                    <strong>
                      {fmtOne(data.ice.chillingIceLb)} {ui.unitLb}
                    </strong>
                  </div>
                )}
                <div className="row">
                  <strong>{ui.iceTotalLabel}</strong>
                  <strong>
                    {fmtOne(data.ice.totalIceLb)} {ui.unitLb} ({fmtOne(data.ice.totalIceKg)}{' '}
                    {ui.unitKg})
                  </strong>
                </div>
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(100px, 1fr))',
                  gap: '0.65rem',
                }}
              >
                <div className="stat">
                  <span className="meta">{ui.iceBags5Lb}</span>
                  <strong>{fmtInt(data.ice.bags5Lb)}</strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.iceBags7Lb}</span>
                  <strong>{fmtInt(data.ice.bags7Lb)}</strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.iceBags2Kg}</span>
                  <strong>{fmtInt(data.ice.bags2Kg)}</strong>
                </div>
              </div>
              <p className="meta">{ui.iceTip}</p>
            </section>

            <section className="panel stack">
              <h3>{ui.actionsHeading}</h3>
              <div className="actions" style={{ flexWrap: 'wrap' }}>
                <Copy text={exportText} common={common}>
                  {ui.copyListBtn}
                </Copy>
                <Download text={exportText} name="cocktail-batch-plan.txt" common={common} />
                <button type="button" className="btn" onClick={() => window.print()}>
                  <IconPrinter size={18} aria-hidden />
                  {ui.printBtn}
                </button>
              </div>
              <pre className="output" dir="ltr" style={{ maxHeight: '220px', overflow: 'auto' }}>
                {exportText}
              </pre>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
