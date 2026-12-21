import { useMemo, useState } from 'react';
import {
  IconAlertTriangle,
  IconCircleCheck,
  IconInfoCircle,
  IconLayoutGrid,
  IconPlus,
  IconRestore,
  IconScissors,
  IconTrash,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  buildLayoutPreview,
  buildShoppingCsv,
  buildShoppingListText,
  calculateFlooring,
  CM_PER_INCH,
  convertFlooringInput,
  DEFAULT_FLOORING_INPUT,
  FLOORING_PRESETS,
  MAX_ZONES,
  type CostBreakdownItem,
  type FlooringInput,
  type MaterialMode,
  type PatternId,
  type PresetId,
  type RoomZone,
  type UnitSystem,
  type ZoneKind,
} from './flooring';

type ZoneForm = {
  id: string;
  name: string;
  kind: ZoneKind;
  length: string;
  width: string;
};

type FormState = {
  units: UnitSystem;
  materialMode: MaterialMode;
  pattern: PatternId;
  useCustomWaste: boolean;
  customWastePct: string;
  zones: ZoneForm[];
  pieceLength: string;
  pieceWidth: string;
  tileDepth: string;
  jointWidth: string;
  boxCoverage: string;
  mortarCoverage: string;
  underlaymentCoverage: string;
  groutBagWeight: string;
  pricePerBox: string;
  pricePerGroutBag: string;
  pricePerMortarBag: string;
  pricePerUnderlaymentRoll: string;
  includeLabor: boolean;
  laborPerArea: string;
};

const PRESET_IDS: readonly PresetId[] = [
  'kitchenPorcelain',
  'bathroomCeramic',
  'livingRoomLvp',
  'entrywayHerringbone',
];

const COST_COLORS: Record<CostBreakdownItem['key'], string> = {
  material: '#2563eb',
  grout: '#0d9488',
  mortar: '#d97706',
  underlayment: '#7c3aed',
  labor: '#475569',
};

function toFormState(input: FlooringInput): FormState {
  return {
    units: input.units,
    materialMode: input.materialMode,
    pattern: input.pattern,
    useCustomWaste: input.useCustomWaste,
    customWastePct: String(input.customWastePct),
    zones: input.zones.map((z) => ({
      id: z.id,
      name: z.name,
      kind: z.kind,
      length: String(z.length),
      width: String(z.width),
    })),
    pieceLength: String(input.pieceLength),
    pieceWidth: String(input.pieceWidth),
    tileDepth: String(input.tileDepth),
    jointWidth: String(input.jointWidth),
    boxCoverage: String(input.boxCoverage),
    mortarCoverage: String(input.mortarCoverage),
    underlaymentCoverage: String(input.underlaymentCoverage),
    groutBagWeight: String(input.groutBagWeight),
    pricePerBox: String(input.pricePerBox),
    pricePerGroutBag: String(input.pricePerGroutBag),
    pricePerMortarBag: String(input.pricePerMortarBag),
    pricePerUnderlaymentRoll: String(input.pricePerUnderlaymentRoll),
    includeLabor: input.includeLabor,
    laborPerArea: String(input.laborPerArea),
  };
}

function parseField(raw: string): number {
  return raw.trim() === '' ? Number.NaN : Number(raw);
}

function toFlooringInput(form: FormState): FlooringInput {
  return {
    units: form.units,
    materialMode: form.materialMode,
    pattern: form.pattern,
    useCustomWaste: form.useCustomWaste,
    customWastePct: parseField(form.customWastePct),
    zones: form.zones.map(
      (z): RoomZone => ({
        id: z.id,
        name: z.name,
        kind: z.kind,
        length: parseField(z.length),
        width: parseField(z.width),
      }),
    ),
    pieceLength: parseField(form.pieceLength),
    pieceWidth: parseField(form.pieceWidth),
    tileDepth: parseField(form.tileDepth),
    jointWidth: parseField(form.jointWidth),
    boxCoverage: parseField(form.boxCoverage),
    mortarCoverage: parseField(form.mortarCoverage),
    underlaymentCoverage: parseField(form.underlaymentCoverage),
    groutBagWeight: parseField(form.groutBagWeight),
    pricePerBox: parseField(form.pricePerBox),
    pricePerGroutBag: parseField(form.pricePerGroutBag),
    pricePerMortarBag: parseField(form.pricePerMortarBag),
    pricePerUnderlaymentRoll: parseField(form.pricePerUnderlaymentRoll),
    includeLabor: form.includeLabor,
    laborPerArea: parseField(form.laborPerArea),
  };
}

function formatMoney(lang: AppProps['lang'], symbol: string, value: number, decimals = 0): string {
  return `${symbol}${formatNumber(lang, value, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

export default function App({ lang, ui, common }: AppProps) {
  const [form, setForm] = useState<FormState>(() => toFormState(DEFAULT_FLOORING_INPUT));
  const [activePreset, setActivePreset] = useState<PresetId | null>('kitchenPorcelain');
  const [nextZoneNum, setNextZoneNum] = useState<number>(3);

  const parsedInput = useMemo(() => toFlooringInput(form), [form]);
  const outcome = useMemo(() => calculateFlooring(parsedInput), [parsedInput]);

  const isMetric = form.units === 'metric';
  const isTile = form.materialMode === 'tile';
  const roomUnit = isMetric ? ui.unitM : ui.unitFt;
  const pieceUnit = isMetric ? ui.unitCm : ui.unitIn;
  const jointUnit = isMetric ? ui.unitMm : ui.unitIn;
  const areaUnit = isMetric ? ui.unitSqM : ui.unitSqFt;
  const weightUnit = isMetric ? ui.unitKg : ui.unitLb;

  const fmtInt = (value: number) =>
    formatNumber(lang, Math.round(value), { maximumFractionDigits: 0 });
  const fmtOne = (value: number) =>
    formatNumber(lang, value, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const fmtTwo = (value: number) =>
    formatNumber(lang, value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const presetLabel = (id: PresetId): string => {
    switch (id) {
      case 'kitchenPorcelain':
        return ui.presetKitchenPorcelain;
      case 'bathroomCeramic':
        return ui.presetBathroomCeramic;
      case 'livingRoomLvp':
        return ui.presetLivingRoomLvp;
      case 'entrywayHerringbone':
        return ui.presetEntrywayHerringbone;
    }
  };

  const costLabel = (key: CostBreakdownItem['key']): string => {
    switch (key) {
      case 'material':
        return isTile ? ui.itemTileBoxes : ui.itemPlankBoxes;
      case 'grout':
        return ui.itemGrout;
      case 'mortar':
        return ui.itemMortar;
      case 'underlayment':
        return ui.itemUnderlayment;
      case 'labor':
        return ui.itemLabor;
    }
  };

  const applyPreset = (id: PresetId) => {
    const base = FLOORING_PRESETS[id];
    const converted = form.units === 'metric' ? convertFlooringInput(base, 'metric') : base;
    setForm(toFormState(converted));
    setActivePreset(id);
    setNextZoneNum(converted.zones.length + 1);
  };

  const switchUnits = (nextUnits: UnitSystem) => {
    if (nextUnits === form.units) return;
    const current = toFlooringInput(form);
    const converted = convertFlooringInput(current, nextUnits);
    setForm(toFormState(converted));
  };

  const resetDefaults = () => {
    setForm(toFormState(DEFAULT_FLOORING_INPUT));
    setActivePreset('kitchenPorcelain');
    setNextZoneNum(DEFAULT_FLOORING_INPUT.zones.length + 1);
  };

  const addZone = (kind: ZoneKind) => {
    if (form.zones.length >= MAX_ZONES) return;
    const id = `z${nextZoneNum}`;
    setNextZoneNum((n) => n + 1);
    setActivePreset(null);
    const defaultName =
      kind === 'add'
        ? `${ui.defaultFloorName} ${form.zones.length + 1}`
        : `${ui.defaultCutoutName} ${form.zones.length + 1}`;
    const defaultLen = isMetric ? (kind === 'add' ? '3' : '1') : kind === 'add' ? '10' : '3';
    const defaultWid = isMetric ? (kind === 'add' ? '3' : '0.6') : kind === 'add' ? '8' : '2';
    setForm((prev) => ({
      ...prev,
      zones: [...prev.zones, { id, name: defaultName, kind, length: defaultLen, width: defaultWid }],
    }));
  };

  const updateZone = (id: string, patch: Partial<ZoneForm>) => {
    setActivePreset(null);
    setForm((prev) => ({
      ...prev,
      zones: prev.zones.map((z) => (z.id === id ? { ...z, ...patch } : z)),
    }));
  };

  const removeZone = (id: string) => {
    if (form.zones.length <= 1) return;
    setActivePreset(null);
    setForm((prev) => ({
      ...prev,
      zones: prev.zones.filter((z) => z.id !== id),
    }));
  };

  const updateField = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setActivePreset(null);
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const preview = useMemo(() => {
    if (!outcome.ok) return null;
    const pieceLengthIn = isMetric
      ? parsedInput.pieceLength / CM_PER_INCH
      : parsedInput.pieceLength;
    const pieceWidthIn = isMetric
      ? parsedInput.pieceWidth / CM_PER_INCH
      : parsedInput.pieceWidth;
    return buildLayoutPreview(outcome.data.zones, pieceLengthIn, pieceWidthIn, outcome.data.pattern);
  }, [outcome, isMetric, parsedInput.pieceLength, parsedInput.pieceWidth]);

  const shoppingRows = useMemo(() => {
    if (!outcome.ok) return [];
    const d = outcome.data;
    const covVal = isMetric ? d.purchasedAreaSqM : d.purchasedAreaSqFt;
    const rows = [
      {
        item: isTile ? ui.itemTileBoxes : ui.itemPlankBoxes,
        quantity: `${fmtInt(d.boxes)} ${ui.unitBoxes}`,
        notes: `${ui.noteBoxCovers} ${fmtOne(covVal)} ${areaUnit} (${fmtInt(d.totalPieces)} ${isTile ? ui.unitTiles : ui.unitPlanks})`,
        cost: formatMoney(lang, ui.currencySymbol, d.materialCost),
      },
    ];

    if (isTile) {
      const groutWt = isMetric ? d.groutWeightKg : d.groutWeightLb;
      rows.push({
        item: `${ui.itemGrout} — ${d.groutType === 'sanded' ? ui.groutSanded : ui.groutUnsanded}`,
        quantity: `${fmtInt(d.groutBags)} ${ui.unitBags}`,
        notes: `${fmtOne(groutWt)} ${weightUnit} (${form.groutBagWeight} ${weightUnit} ${ui.noteBagSize})`,
        cost: formatMoney(lang, ui.currencySymbol, d.groutCost),
      });
      rows.push({
        item: ui.itemMortar,
        quantity: `${fmtInt(d.mortarBags)} ${ui.unitBags}`,
        notes: `${form.mortarCoverage} ${areaUnit} ${ui.unitPer} ${ui.unitBags}`,
        cost: formatMoney(lang, ui.currencySymbol, d.mortarCost),
      });
    } else {
      rows.push({
        item: ui.itemUnderlayment,
        quantity: `${fmtInt(d.underlaymentRolls)} ${ui.unitRolls}`,
        notes: `${form.underlaymentCoverage} ${areaUnit} ${ui.noteRollCovers}`,
        cost: formatMoney(lang, ui.currencySymbol, d.underlaymentCost),
      });
      rows.push({
        item: ui.itemBaseboard,
        quantity: `${fmtOne(isMetric ? d.baseboardM : d.baseboardFt)} ${roomUnit}`,
        notes: ui.noteBaseboardRef,
        cost: ui.noteNotPriced,
      });
    }

    if (form.includeLabor && d.laborCost > 0) {
      const laborArea = isMetric ? d.netAreaSqM : d.netAreaSqFt;
      rows.push({
        item: ui.itemLabor,
        quantity: `${fmtOne(laborArea)} ${areaUnit}`,
        notes: `${formatMoney(lang, ui.currencySymbol, parsedInput.laborPerArea, 2)}${ui.unitPer}${areaUnit} (${ui.noteLaborNet})`,
        cost: formatMoney(lang, ui.currencySymbol, d.laborCost),
      });
    }

    return rows;
  }, [outcome, isMetric, isTile, ui, lang, areaUnit, weightUnit, roomUnit, form, parsedInput.laborPerArea]);

  const shoppingCopyText = useMemo(() => {
    if (!outcome.ok) return '';
    const d = outcome.data;
    const netVal = isMetric ? d.netAreaSqM : d.netAreaSqFt;
    const totVal = isMetric ? d.totalAreaSqM : d.totalAreaSqFt;
    const metaLines = [
      `${ui.netAreaLabel}: ${fmtOne(netVal)} ${areaUnit}`,
      `${ui.totalOrderAreaLabel}: ${fmtOne(totVal)} ${areaUnit} (+${formatPercent(lang, d.wastePct / 100)})`,
    ];
    const totalLine = `${ui.rowTotal}: ${formatMoney(lang, ui.currencySymbol, d.totalCost)} (${formatMoney(lang, ui.currencySymbol, isMetric ? d.costPerNetSqM : d.costPerNetSqFt, 2)}${ui.unitPer}${areaUnit})`;
    return buildShoppingListText(ui.shoppingTitle, metaLines, shoppingRows, totalLine);
  }, [outcome, isMetric, ui, lang, areaUnit, shoppingRows]);

  const csvText = useMemo(() => {
    if (!outcome.ok) return '';
    const d = outcome.data;
    const allRows = [
      ...shoppingRows,
      {
        item: ui.rowTotal,
        quantity: '',
        notes: `${formatMoney(lang, ui.currencySymbol, isMetric ? d.costPerNetSqM : d.costPerNetSqFt, 2)}${ui.unitPer}${areaUnit}`,
        cost: formatMoney(lang, ui.currencySymbol, d.totalCost),
      },
    ];
    return buildShoppingCsv([ui.colItem, ui.colQty, ui.colNotes, ui.colCost], allRows);
  }, [outcome, shoppingRows, ui, lang, isMetric, areaUnit]);

  const costSegments = useMemo(() => {
    if (!outcome.ok || outcome.data.totalCost <= 0) return [];
    let cursor = 0;
    return outcome.data.costItems
      .filter((item) => item.amount > 0)
      .map((item) => {
        const widthPct = item.share * 100;
        const x = cursor;
        cursor += widthPct;
        return { ...item, x, widthPct };
      });
  }, [outcome]);

  return (
    <div className="split">
      <div className="stack">
        <div className="stack">
          <h2>{ui.presetsHeading}</h2>
          <div className="actions">
            {PRESET_IDS.map((id) => (
              <button
                key={id}
                type="button"
                className={activePreset === id ? 'btn primary' : 'btn'}
                onClick={() => applyPreset(id)}
              >
                {presetLabel(id)}
              </button>
            ))}
          </div>
        </div>

        <h2>{ui.inputsHeading}</h2>

        <div className="pair">
          <label>
            {ui.unitsLabel}
            <select
              value={form.units}
              onChange={(e) => switchUnits(e.target.value as UnitSystem)}
            >
              <option value="imperial">{ui.unitsImperial}</option>
              <option value="metric">{ui.unitsMetric}</option>
            </select>
          </label>

          <label>
            {ui.modeLabel}
            <select
              value={form.materialMode}
              onChange={(e) => updateField('materialMode', e.target.value as MaterialMode)}
            >
              <option value="tile">{ui.modeTile}</option>
              <option value="plank">{ui.modePlank}</option>
            </select>
          </label>
        </div>

        <div className="stack">
          <div className="row">
            <h3>{ui.zonesHeading}</h3>
            <span className="meta" dir="ltr">
              {`${form.zones.length} / ${MAX_ZONES}`}
            </span>
          </div>
          <p className="meta">{ui.zoneHint}</p>

          {form.zones.map((zone) => (
            <div
              key={zone.id}
              className="panel stack"
              style={{
                padding: '0.75rem',
                borderStyle: zone.kind === 'cutout' ? 'dashed' : 'solid',
              }}
            >
              <div className="pair">
                <label>
                  {ui.zoneNameLabel}
                  <input
                    type="text"
                    value={zone.name}
                    onChange={(e) => updateZone(zone.id, { name: e.target.value })}
                  />
                </label>

                <label>
                  {ui.zoneTypeLabel}
                  <select
                    value={zone.kind}
                    onChange={(e) => updateZone(zone.id, { kind: e.target.value as ZoneKind })}
                  >
                    <option value="add">{ui.zoneTypeAdd}</option>
                    <option value="cutout">{ui.zoneTypeCutout}</option>
                  </select>
                </label>
              </div>

              <div className="pair">
                <label>
                  {`${ui.zoneLengthLabel} (${roomUnit})`}
                  <input
                    type="number"
                    min="0.1"
                    step="0.1"
                    value={zone.length}
                    onChange={(e) => updateZone(zone.id, { length: e.target.value })}
                  />
                </label>

                <label>
                  {`${ui.zoneWidthLabel} (${roomUnit})`}
                  <input
                    type="number"
                    min="0.1"
                    step="0.1"
                    value={zone.width}
                    onChange={(e) => updateZone(zone.id, { width: e.target.value })}
                  />
                </label>
              </div>

              {form.zones.length > 1 && (
                <div className="actions">
                  <button
                    type="button"
                    className="btn"
                    onClick={() => removeZone(zone.id)}
                    aria-label={`${ui.removeZoneLabel}: ${zone.name}`}
                  >
                    <IconTrash size={16} aria-hidden />
                    {ui.removeZoneLabel}
                  </button>
                </div>
              )}
            </div>
          ))}

          <div className="actions">
            <button
              type="button"
              className="btn"
              disabled={form.zones.length >= MAX_ZONES}
              onClick={() => addZone('add')}
            >
              <IconPlus size={16} aria-hidden />
              {ui.addFloorZone}
            </button>
            <button
              type="button"
              className="btn"
              disabled={form.zones.length >= MAX_ZONES}
              onClick={() => addZone('cutout')}
            >
              <IconScissors size={16} aria-hidden />
              {ui.addCutoutZone}
            </button>
          </div>
        </div>

        <div className="stack">
          <h3>{ui.patternHeading}</h3>
          <label>
            {ui.patternLabel}
            <select
              value={form.pattern}
              onChange={(e) => updateField('pattern', e.target.value as PatternId)}
            >
              <option value="straight">{ui.patternStraight}</option>
              <option value="runningBond">{ui.patternRunningBond}</option>
              <option value="offsetThird">{ui.patternOffsetThird}</option>
              <option value="diagonal">{ui.patternDiagonal}</option>
            </select>
          </label>

          <label className="row">
            <span>{ui.customWasteToggle}</span>
            <input
              type="checkbox"
              checked={form.useCustomWaste}
              onChange={(e) => updateField('useCustomWaste', e.target.checked)}
            />
          </label>

          {form.useCustomWaste && (
            <label>
              {ui.customWasteLabel}
              <input
                type="number"
                min="0"
                max="60"
                step="1"
                value={form.customWastePct}
                onChange={(e) => updateField('customWastePct', e.target.value)}
              />
            </label>
          )}
        </div>

        <div className="stack">
          <h3>{ui.materialHeading}</h3>
          <div className="pair">
            <label>
              {`${isTile ? ui.tileLengthLabel : ui.plankLengthLabel} (${pieceUnit})`}
              <input
                type="number"
                min="0.1"
                step="0.25"
                value={form.pieceLength}
                onChange={(e) => updateField('pieceLength', e.target.value)}
              />
            </label>
            <label>
              {`${isTile ? ui.tileWidthLabel : ui.plankWidthLabel} (${pieceUnit})`}
              <input
                type="number"
                min="0.1"
                step="0.25"
                value={form.pieceWidth}
                onChange={(e) => updateField('pieceWidth', e.target.value)}
              />
            </label>
          </div>

          {isTile ? (
            <>
              <div className="pair">
                <label>
                  {`${ui.tileDepthLabel} (${pieceUnit})`}
                  <input
                    type="number"
                    min="0.05"
                    step="0.0625"
                    value={form.tileDepth}
                    onChange={(e) => updateField('tileDepth', e.target.value)}
                  />
                </label>
                <label>
                  {`${ui.jointWidthLabel} (${jointUnit})`}
                  <input
                    type="number"
                    min="0.01"
                    step={isMetric ? '0.5' : '0.0625'}
                    value={form.jointWidth}
                    onChange={(e) => updateField('jointWidth', e.target.value)}
                  />
                </label>
              </div>
              <div className="pair">
                <label>
                  {`${ui.boxCoverageLabel} (${areaUnit})`}
                  <input
                    type="number"
                    min="0.1"
                    step="0.5"
                    value={form.boxCoverage}
                    onChange={(e) => updateField('boxCoverage', e.target.value)}
                  />
                </label>
                <label>
                  {`${ui.groutBagWeightLabel} (${weightUnit})`}
                  <input
                    type="number"
                    min="0.5"
                    step="0.5"
                    value={form.groutBagWeight}
                    onChange={(e) => updateField('groutBagWeight', e.target.value)}
                  />
                </label>
              </div>
              <label>
                {`${ui.mortarCoverageLabel} (${areaUnit})`}
                <input
                  type="number"
                  min="0.5"
                  step="1"
                  value={form.mortarCoverage}
                  onChange={(e) => updateField('mortarCoverage', e.target.value)}
                />
              </label>
            </>
          ) : (
            <div className="pair">
              <label>
                {`${ui.boxCoverageLabel} (${areaUnit})`}
                <input
                  type="number"
                  min="0.1"
                  step="0.5"
                  value={form.boxCoverage}
                  onChange={(e) => updateField('boxCoverage', e.target.value)}
                />
              </label>
              <label>
                {`${ui.underlaymentCoverageLabel} (${areaUnit})`}
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={form.underlaymentCoverage}
                  onChange={(e) => updateField('underlaymentCoverage', e.target.value)}
                />
              </label>
            </div>
          )}
        </div>

        <div className="stack">
          <h3>{ui.pricingHeading}</h3>
          <div className="pair">
            <label>
              {`${ui.pricePerBoxLabel} (${ui.currencySymbol})`}
              <input
                type="number"
                min="0"
                step="1"
                value={form.pricePerBox}
                onChange={(e) => updateField('pricePerBox', e.target.value)}
              />
            </label>
            {isTile ? (
              <label>
                {`${ui.pricePerGroutBagLabel} (${ui.currencySymbol})`}
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={form.pricePerGroutBag}
                  onChange={(e) => updateField('pricePerGroutBag', e.target.value)}
                />
              </label>
            ) : (
              <label>
                {`${ui.pricePerUnderlaymentLabel} (${ui.currencySymbol})`}
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={form.pricePerUnderlaymentRoll}
                  onChange={(e) => updateField('pricePerUnderlaymentRoll', e.target.value)}
                />
              </label>
            )}
          </div>

          {isTile && (
            <label>
              {`${ui.pricePerMortarBagLabel} (${ui.currencySymbol})`}
              <input
                type="number"
                min="0"
                step="1"
                value={form.pricePerMortarBag}
                onChange={(e) => updateField('pricePerMortarBag', e.target.value)}
              />
            </label>
          )}

          <label className="row">
            <span>{ui.includeLaborLabel}</span>
            <input
              type="checkbox"
              checked={form.includeLabor}
              onChange={(e) => updateField('includeLabor', e.target.checked)}
            />
          </label>

          {form.includeLabor && (
            <label>
              {`${ui.laborRateLabel} (${ui.currencySymbol}${ui.unitPer}${areaUnit})`}
              <input
                type="number"
                min="0"
                step="0.5"
                value={form.laborPerArea}
                onChange={(e) => updateField('laborPerArea', e.target.value)}
              />
            </label>
          )}
        </div>

        <div className="actions">
          <button type="button" className="btn" onClick={resetDefaults}>
            <IconRestore size={16} aria-hidden />
            {ui.resetDefaults}
          </button>
        </div>
      </div>

      <div className="panel stack">
        <h2>{ui.resultsHeading}</h2>

        {!outcome.ok ? (
          <p role="alert" className="row" style={{ gap: '0.5rem', justifyContent: 'flex-start' }}>
            <IconAlertTriangle size={18} aria-hidden />
            <span>{ui[outcome.errorKey]}</span>
          </p>
        ) : (
          <div className="stack" aria-live="polite">
            <div className="pair">
              <div className="stack">
                <span>{ui.primaryBoxesLabel}</span>
                <span className="stat" dir="ltr">
                  {`${fmtInt(outcome.data.boxes)} ${ui.unitBoxes}`}
                </span>
                <span className="meta" dir="ltr">
                  {`${ui.primaryAreaNote} ${fmtOne(isMetric ? outcome.data.purchasedAreaSqM : outcome.data.purchasedAreaSqFt)} ${areaUnit}`}
                </span>
              </div>

              <div className="stack">
                <span>{ui.estimatedCostLabel}</span>
                <span className="stat" dir="ltr">
                  {formatMoney(lang, ui.currencySymbol, outcome.data.totalCost)}
                </span>
                <span className="meta" dir="ltr">
                  {`${ui.costPerAreaLabel}: ${formatMoney(lang, ui.currencySymbol, isMetric ? outcome.data.costPerNetSqM : outcome.data.costPerNetSqFt, 2)}${ui.unitPer}${areaUnit}`}
                </span>
              </div>
            </div>

            <div className="stack">
              <div className="row">
                <span>{ui.grossAreaLabel}</span>
                <strong dir="ltr">
                  {`${fmtOne(isMetric ? outcome.data.grossAreaSqM : outcome.data.grossAreaSqFt)} ${areaUnit}`}
                </strong>
              </div>
              {outcome.data.cutoutAreaSqFt > 0 && (
                <div className="row">
                  <span>{ui.cutoutAreaLabel}</span>
                  <strong dir="ltr">
                    {`−${fmtOne(isMetric ? outcome.data.cutoutAreaSqM : outcome.data.cutoutAreaSqFt)} ${areaUnit}`}
                  </strong>
                </div>
              )}
              <div className="row">
                <span>{ui.netAreaLabel}</span>
                <strong dir="ltr">
                  {`${fmtOne(outcome.data.netAreaSqFt)} ${ui.unitSqFt} (${fmtTwo(outcome.data.netAreaSqM)} ${ui.unitSqM})`}
                </strong>
              </div>
              <div className="row">
                <span>{`${ui.wasteAreaLabel} (${formatPercent(lang, outcome.data.wastePct / 100)})`}</span>
                <strong dir="ltr">
                  {`+${fmtOne(isMetric ? outcome.data.wasteAreaSqM : outcome.data.wasteAreaSqFt)} ${areaUnit}`}
                </strong>
              </div>
              <div className="row">
                <span>{ui.totalOrderAreaLabel}</span>
                <strong dir="ltr">
                  {`${fmtOne(outcome.data.totalAreaSqFt)} ${ui.unitSqFt} (${fmtTwo(outcome.data.totalAreaSqM)} ${ui.unitSqM})`}
                </strong>
              </div>
              <div className="row">
                <span>{isTile ? ui.exactTilesLabel : ui.exactPlanksLabel}</span>
                <strong dir="ltr">
                  {`${fmtInt(outcome.data.totalPieces)} ${isTile ? ui.unitTiles : ui.unitPlanks} (${ui.netCountPrefix} ${fmtInt(outcome.data.netPieces)})`}
                </strong>
              </div>

              {isTile ? (
                <>
                  <div className="row">
                    <span>{ui.groutWeightLabel}</span>
                    <strong dir="ltr">
                      {`${fmtOne(outcome.data.groutWeightLb)} ${ui.unitLb} (${fmtTwo(outcome.data.groutWeightKg)} ${ui.unitKg})`}
                    </strong>
                  </div>
                  <div className="row">
                    <span>{ui.groutBagsLabel}</span>
                    <strong dir="ltr">
                      {`${fmtInt(outcome.data.groutBags)} ${ui.unitBags}`}
                    </strong>
                  </div>
                  <div className="row">
                    <span>{ui.mortarBagsLabel}</span>
                    <strong dir="ltr">
                      {`${fmtInt(outcome.data.mortarBags)} ${ui.unitBags}`}
                    </strong>
                  </div>
                  <div className="row" style={{ gap: '0.5rem', alignItems: 'flex-start' }}>
                    <span>{ui.groutTypeLabel}</span>
                    <strong
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                      }}
                    >
                      <IconCircleCheck size={16} aria-hidden />
                      {outcome.data.groutType === 'sanded' ? ui.groutSanded : ui.groutUnsanded}
                    </strong>
                  </div>
                  <p className="meta" style={{ display: 'flex', gap: '0.4rem', alignItems: 'flex-start' }}>
                    <IconInfoCircle size={16} aria-hidden style={{ flexShrink: 0, marginTop: '0.1rem' }} />
                    <span>
                      {outcome.data.groutType === 'sanded'
                        ? ui.groutSandedNote
                        : ui.groutUnsandedNote}
                    </span>
                  </p>
                </>
              ) : (
                <>
                  <div className="row">
                    <span>{ui.underlaymentRollsLabel}</span>
                    <strong dir="ltr">
                      {`${fmtInt(outcome.data.underlaymentRolls)} ${ui.unitRolls}`}
                    </strong>
                  </div>
                  <div className="row">
                    <span>{ui.outerPerimeterLabel}</span>
                    <strong dir="ltr">
                      {`${fmtOne(isMetric ? outcome.data.perimeterM : outcome.data.perimeterFt)} ${roomUnit}`}
                    </strong>
                  </div>
                  <div className="row">
                    <span>{ui.baseboardLabel}</span>
                    <strong dir="ltr">
                      {`${fmtOne(isMetric ? outcome.data.baseboardM : outcome.data.baseboardFt)} ${roomUnit}`}
                    </strong>
                  </div>
                </>
              )}
            </div>

            {preview && (
              <div className="stack">
                <div className="row">
                  <h3 style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                    <IconLayoutGrid size={18} aria-hidden />
                    {ui.layoutHeading}
                  </h3>
                  <span className="meta" dir="ltr">
                    {`${form.pieceLength} × ${form.pieceWidth} ${pieceUnit}`}
                  </span>
                </div>

                <div
                  style={{
                    width: '100%',
                    borderRadius: '10px',
                    border: '1px solid color-mix(in srgb, currentColor 16%, transparent)',
                    background: 'color-mix(in srgb, currentColor 3%, transparent)',
                    padding: '0.5rem',
                  }}
                >
                  <svg
                    role="img"
                    aria-label={ui.layoutAriaLabel}
                    viewBox={`0 0 ${preview.viewWidth} ${preview.viewHeight}`}
                    style={{ width: '100%', height: 'auto', display: 'block' }}
                  >
                    <defs>
                      {preview.addZones.map((zone) => (
                        <clipPath key={`clip-${zone.id}`} id={`floor-clip-${zone.id}`}>
                          <rect x={zone.x} y={zone.y} width={zone.width} height={zone.height} rx={2} />
                        </clipPath>
                      ))}
                      <pattern
                        id="cutout-hatch"
                        width="8"
                        height="8"
                        patternTransform="rotate(45)"
                        patternUnits="userSpaceOnUse"
                      >
                        <line
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="8"
                          stroke="#dc2626"
                          strokeOpacity="0.45"
                          strokeWidth="2"
                        />
                      </pattern>
                    </defs>

                    {preview.addZones.map((zone) => {
                      const lenLabel = isMetric
                        ? `${fmtOne(zone.lengthFt * 0.3048)} ${ui.unitM}`
                        : `${fmtOne(zone.lengthFt)} ${ui.unitFt}`;
                      const widLabel = isMetric
                        ? `${fmtOne(zone.widthFt * 0.3048)} ${ui.unitM}`
                        : `${fmtOne(zone.widthFt)} ${ui.unitFt}`;
                      return (
                        <g key={zone.id}>
                          <rect
                            x={zone.x}
                            y={zone.y}
                            width={zone.width}
                            height={zone.height}
                            fill="#e2e8f0"
                            stroke="#1e293b"
                            strokeWidth="2"
                            rx="2"
                          />
                          <g clipPath={`url(#floor-clip-${zone.id})`}>
                            <g
                              transform={
                                zone.rotatedDeg
                                  ? `rotate(${zone.rotatedDeg} ${zone.centerX} ${zone.centerY})`
                                  : undefined
                              }
                            >
                              {zone.tiles.map((t, idx) => (
                                <rect
                                  key={idx}
                                  x={t.x}
                                  y={t.y}
                                  width={t.width}
                                  height={t.height}
                                  fill={isTile ? '#f8fafc' : '#f1dfbe'}
                                  stroke={isTile ? '#94a3b8' : '#b48a54'}
                                  strokeWidth="1"
                                />
                              ))}
                            </g>
                          </g>
                          <rect
                            x={zone.x}
                            y={zone.y}
                            width={zone.width}
                            height={zone.height}
                            fill="none"
                            stroke="#0f172a"
                            strokeWidth="2"
                            rx="2"
                          />
                          <text
                            x={zone.centerX}
                            y={zone.y - 10}
                            textAnchor="middle"
                            fontSize="12"
                            fontWeight="600"
                            fill="currentColor"
                            style={{ fontVariantNumeric: 'tabular-nums' }}
                          >
                            {`${zone.name} · ${lenLabel}`}
                          </text>
                          <text
                            x={zone.x - 10}
                            y={zone.centerY}
                            textAnchor="middle"
                            fontSize="11"
                            fill="currentColor"
                            transform={`rotate(-90 ${zone.x - 10} ${zone.centerY})`}
                            style={{ fontVariantNumeric: 'tabular-nums' }}
                          >
                            {widLabel}
                          </text>
                        </g>
                      );
                    })}

                    {preview.cutoutZones.map((cut) => {
                      const cutArea = isMetric
                        ? `${fmtOne(cut.areaSqFt * 0.09290304)} ${ui.unitSqM}`
                        : `${fmtOne(cut.areaSqFt)} ${ui.unitSqFt}`;
                      return (
                        <g key={cut.id}>
                          <rect
                            x={cut.x}
                            y={cut.y}
                            width={cut.width}
                            height={cut.height}
                            fill="#ffffff"
                            fillOpacity="0.9"
                            stroke="#dc2626"
                            strokeWidth="1.75"
                            strokeDasharray="5 3"
                            rx="2"
                          />
                          <rect
                            x={cut.x}
                            y={cut.y}
                            width={cut.width}
                            height={cut.height}
                            fill="url(#cutout-hatch)"
                            rx="2"
                          />
                          <text
                            x={cut.x + cut.width / 2}
                            y={cut.y + cut.height / 2 - 2}
                            textAnchor="middle"
                            fontSize="11"
                            fontWeight="700"
                            fill="#991b1b"
                          >
                            {cut.name}
                          </text>
                          <text
                            x={cut.x + cut.width / 2}
                            y={cut.y + cut.height / 2 + 12}
                            textAnchor="middle"
                            fontSize="10"
                            fill="#991b1b"
                            style={{ fontVariantNumeric: 'tabular-nums' }}
                          >
                            {`−${cutArea}`}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>

                <div className="actions" style={{ gap: '0.9rem', fontSize: '0.85rem' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                    <span
                      aria-hidden="true"
                      style={{
                        width: 12,
                        height: 12,
                        display: 'inline-block',
                        borderRadius: 2,
                        background: isTile ? '#f8fafc' : '#f1dfbe',
                        border: `1.5px solid ${isTile ? '#64748b' : '#b48a54'}`,
                      }}
                    />
                    {ui.layoutLegendPiece}
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                    <span
                      aria-hidden="true"
                      style={{
                        width: 12,
                        height: 12,
                        display: 'inline-block',
                        borderRadius: 2,
                        background: '#fee2e2',
                        border: '1.5px dashed #dc2626',
                      }}
                    />
                    {ui.layoutLegendCutout}
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                    <span
                      aria-hidden="true"
                      style={{
                        width: 12,
                        height: 2,
                        display: 'inline-block',
                        background: '#64748b',
                      }}
                    />
                    {ui.layoutLegendGrout}
                  </span>
                </div>

                {preview.isSimplified && <p className="meta">{ui.layoutSimplifiedNote}</p>}
              </div>
            )}

            {costSegments.length > 0 && (
              <div className="stack">
                <h3>{ui.costChartHeading}</h3>
                <svg
                  role="img"
                  aria-label={ui.costChartAriaLabel}
                  viewBox="0 0 400 32"
                  style={{ width: '100%', height: 'auto', display: 'block', borderRadius: 6 }}
                >
                  {costSegments.map((seg) => (
                    <rect
                      key={seg.key}
                      x={(seg.x / 100) * 400}
                      y={0}
                      width={Math.max(1, (seg.widthPct / 100) * 400)}
                      height={32}
                      fill={COST_COLORS[seg.key]}
                    />
                  ))}
                </svg>

                <div className="stack" style={{ gap: '0.35rem' }}>
                  {costSegments.map((seg) => (
                    <div key={seg.key} className="row" style={{ fontSize: '0.9rem' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                        <span
                          aria-hidden="true"
                          style={{
                            width: 10,
                            height: 10,
                            borderRadius: 2,
                            display: 'inline-block',
                            background: COST_COLORS[seg.key],
                          }}
                        />
                        {costLabel(seg.key)}
                      </span>
                      <strong dir="ltr">
                        {`${formatMoney(lang, ui.currencySymbol, seg.amount)} (${formatPercent(lang, seg.share)})`}
                      </strong>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <h3>{ui.shoppingHeading}</h3>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colItem}</th>
                    <th>{ui.colQty}</th>
                    <th>{ui.colNotes}</th>
                    <th>{ui.colCost}</th>
                  </tr>
                </thead>
                <tbody>
                  {shoppingRows.map((row) => (
                    <tr key={row.item}>
                      <td>{row.item}</td>
                      <td dir="ltr">{row.quantity}</td>
                      <td>{row.notes}</td>
                      <td dir="ltr">{row.cost}</td>
                    </tr>
                  ))}
                  <tr>
                    <td>
                      <strong>{ui.rowTotal}</strong>
                    </td>
                    <td />
                    <td dir="ltr">
                      {`${formatMoney(lang, ui.currencySymbol, isMetric ? outcome.data.costPerNetSqM : outcome.data.costPerNetSqFt, 2)}${ui.unitPer}${areaUnit}`}
                    </td>
                    <td dir="ltr">
                      <strong>{formatMoney(lang, ui.currencySymbol, outcome.data.totalCost)}</strong>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="actions">
              <Copy common={common} text={shoppingCopyText}>
                {ui.copyShoppingLabel}
              </Copy>
              <Download
                common={common}
                text={csvText}
                name={ui.csvFilename}
                type="text/csv"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
