import { useMemo, useRef, useState } from 'react';
import {
  IconAlertTriangle,
  IconCheck,
  IconHome,
  IconInfoCircle,
  IconLayoutGrid,
  IconPlus,
  IconRefresh,
  IconTable,
  IconTrash,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  buildRollCutDiagramGeometry,
  buildShoppingListText,
  buildWallDiagramGeometry,
  calculateWallpaper,
  CM_PER_FOOT,
  CM_PER_INCH,
  CM_PER_METER,
  cmToUnit,
  getRollPreset,
  MAX_OPENINGS,
  MAX_WALLS,
  ROLL_PRESETS,
  roundDisplay,
  unitToCm,
  type OpeningKind,
  type PatternMatchType,
  type RollPresetId,
  type UnitSystem,
  type WallpaperErrorCode,
  type WallpaperInput,
} from './wallpaper';

type Lang = AppProps['lang'];

type WallForm = {
  id: string;
  label: string;
  width: string;
  height: string;
};

type OpeningForm = {
  id: string;
  label: string;
  kind: OpeningKind;
  wallId: string;
  width: string;
  height: string;
  fullHeight: boolean;
};

type FormState = {
  units: UnitSystem;
  walls: WallForm[];
  openings: OpeningForm[];
  rollPreset: RollPresetId;
  customRollWidth: string;
  customRollLength: string;
  patternMatch: PatternMatchType;
  patternRepeat: string;
  trimAllowance: string;
  includeSpareRoll: boolean;
  pricePerRoll: string;
};

function parsePositiveOrNaN(raw: string): number {
  const trimmed = raw.trim().replace(',', '.');
  if (!trimmed) return Number.NaN;
  return Number(trimmed);
}

function parseOptionalPrice(raw: string): number | null {
  const trimmed = raw.trim().replace(',', '.');
  if (!trimmed) return null;
  return Number(trimmed);
}

function convertRawField(
  raw: string,
  fromUnit: 'm' | 'cm' | 'ft' | 'in',
  toUnit: 'm' | 'cm' | 'ft' | 'in',
  decimals = 2,
): string {
  const num = parsePositiveOrNaN(raw);
  if (!Number.isFinite(num) || num <= 0) return raw;
  const cm = unitToCm(num, fromUnit);
  const converted = roundDisplay(cmToUnit(cm, toUnit), decimals);
  return String(converted > 0 ? converted : roundDisplay(cmToUnit(cm, toUnit), 4));
}

function createInitialForm(ui: Record<string, string>): FormState {
  return {
    units: 'metric',
    walls: [
      { id: 'w1', label: `${ui.wallDefaultPrefix} 1`, width: '3.6', height: '2.4' },
      { id: 'w2', label: `${ui.wallDefaultPrefix} 2`, width: '3', height: '2.4' },
    ],
    openings: [
      {
        id: 'o1',
        label: `${ui.openingDoorDefault} 1`,
        kind: 'door',
        wallId: 'w1',
        width: '0.9',
        height: '2',
        fullHeight: false,
      },
    ],
    rollPreset: 'euro_single',
    customRollWidth: '53',
    customRollLength: '10.05',
    patternMatch: 'straight',
    patternRepeat: '53',
    trimAllowance: '10',
    includeSpareRoll: true,
    pricePerRoll: '',
  };
}

function presetLabel(id: RollPresetId, ui: Record<string, string>): string {
  switch (id) {
    case 'euro_single':
      return ui.presetEuroSingle;
    case 'us_single_205':
      return ui.presetUsSingle205;
    case 'us_double_205':
      return ui.presetUsDouble205;
    case 'us_single_27':
      return ui.presetUsSingle27;
    case 'us_double_27':
      return ui.presetUsDouble27;
    case 'peel_24_12':
      return ui.presetPeel2412;
    case 'peel_18_18':
      return ui.presetPeel1818;
    case 'custom':
      return ui.presetCustom;
  }
}

function matchTypeLabel(type: PatternMatchType, ui: Record<string, string>): string {
  switch (type) {
    case 'free':
      return ui.matchFree;
    case 'straight':
      return ui.matchStraight;
    case 'half_drop':
      return ui.matchHalfDrop;
  }
}

function errorText(code: WallpaperErrorCode, ui: Record<string, string>): string {
  switch (code) {
    case 'no_walls':
      return ui.errorNoWalls;
    case 'invalid_wall':
      return ui.errorInvalidWall;
    case 'invalid_opening':
      return ui.errorInvalidOpening;
    case 'invalid_roll':
      return ui.errorInvalidRoll;
    case 'invalid_repeat':
      return ui.errorInvalidRepeat;
    case 'invalid_trim':
      return ui.errorInvalidTrim;
    case 'invalid_price':
      return ui.errorInvalidPrice;
    case 'roll_too_short':
      return ui.errorRollTooShort;
    case 'zero_strips':
      return ui.errorZeroStrips;
  }
}

function fmtMajor(lang: Lang, cm: number, units: UnitSystem, ui: Record<string, string>): string {
  if (units === 'metric') {
    const val = cm / CM_PER_METER;
    return `${formatNumber(lang, val, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${ui.unitM}`;
  }
  const val = cm / CM_PER_FOOT;
  return `${formatNumber(lang, val, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${ui.unitFt}`;
}

function fmtMinor(lang: Lang, cm: number, units: UnitSystem, ui: Record<string, string>): string {
  if (units === 'metric') {
    return `${formatNumber(lang, cm, { maximumFractionDigits: 1 })} ${ui.unitCm}`;
  }
  const inches = cm / CM_PER_INCH;
  return `${formatNumber(lang, inches, { maximumFractionDigits: 1 })} ${ui.unitIn}`;
}

function fmtRolls(lang: Lang, count: number, ui: Record<string, string>): string {
  const unit = Math.abs(count) === 1 ? ui.unitRollSingular : ui.unitRolls;
  return `${formatNumber(lang, count, { maximumFractionDigits: 0 })} ${unit}`;
}

function fmtInt(lang: Lang, count: number): string {
  return formatNumber(lang, count, { maximumFractionDigits: 0 });
}

function fmtMoney(lang: Lang, value: number): string {
  return formatNumber(lang, value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default function App({ lang, ui, common }: AppProps) {
  const [form, setForm] = useState<FormState>(() => createInitialForm(ui));
  const idCounter = useRef(2);

  const majorUnit = form.units === 'metric' ? ui.unitM : ui.unitFt;
  const minorUnit = form.units === 'metric' ? ui.unitCm : ui.unitIn;

  const setUnits = (nextUnits: UnitSystem) => {
    setForm((prev) => {
      if (prev.units === nextUnits) return prev;
      const fromMajor: 'm' | 'ft' = prev.units === 'metric' ? 'm' : 'ft';
      const toMajor: 'm' | 'ft' = nextUnits === 'metric' ? 'm' : 'ft';
      const fromMinor: 'cm' | 'in' = prev.units === 'metric' ? 'cm' : 'in';
      const toMinor: 'cm' | 'in' = nextUnits === 'metric' ? 'cm' : 'in';

      return {
        ...prev,
        units: nextUnits,
        walls: prev.walls.map((w) => ({
          ...w,
          width: convertRawField(w.width, fromMajor, toMajor, 2),
          height: convertRawField(w.height, fromMajor, toMajor, 2),
        })),
        openings: prev.openings.map((o) => ({
          ...o,
          width: convertRawField(o.width, fromMajor, toMajor, 2),
          height: convertRawField(o.height, fromMajor, toMajor, 2),
        })),
        customRollWidth: convertRawField(prev.customRollWidth, fromMinor, toMinor, 1),
        customRollLength: convertRawField(prev.customRollLength, fromMajor, toMajor, 2),
        patternRepeat: convertRawField(prev.patternRepeat, fromMinor, toMinor, 1),
        trimAllowance: convertRawField(prev.trimAllowance, fromMinor, toMinor, 1),
      };
    });
  };

  const addWall = () => {
    setForm((prev) => {
      if (prev.walls.length >= MAX_WALLS) return prev;
      const nextNum = idCounter.current;
      idCounter.current += 1;
      const lastHeight = prev.walls[prev.walls.length - 1]?.height ?? (prev.units === 'metric' ? '2.4' : '8');
      const defaultWidth = prev.units === 'metric' ? '3.5' : '11.5';
      return {
        ...prev,
        walls: [
          ...prev.walls,
          {
            id: `w${nextNum}`,
            label: `${ui.wallDefaultPrefix} ${prev.walls.length + 1}`,
            width: defaultWidth,
            height: lastHeight,
          },
        ],
      };
    });
  };

  const updateWall = (id: string, patch: Partial<WallForm>) => {
    setForm((prev) => ({
      ...prev,
      walls: prev.walls.map((w) => (w.id === id ? { ...w, ...patch } : w)),
    }));
  };

  const removeWall = (id: string) => {
    setForm((prev) => {
      if (prev.walls.length <= 1) return prev;
      const remainingWalls = prev.walls.filter((w) => w.id !== id);
      const fallbackWallId = remainingWalls[0].id;
      return {
        ...prev,
        walls: remainingWalls,
        openings: prev.openings.map((o) =>
          o.wallId === id ? { ...o, wallId: fallbackWallId } : o,
        ),
      };
    });
  };

  const addOpening = (kind: OpeningKind) => {
    setForm((prev) => {
      if (prev.openings.length >= MAX_OPENINGS || prev.walls.length === 0) return prev;
      const nextNum = idCounter.current;
      idCounter.current += 1;
      const sameKindCount = prev.openings.filter((o) => o.kind === kind).length + 1;
      const labelPrefix = kind === 'door' ? ui.openingDoorDefault : ui.openingWindowDefault;
      const width =
        kind === 'door'
          ? prev.units === 'metric'
            ? '0.9'
            : '3'
          : prev.units === 'metric'
            ? '1.2'
            : '4';
      const height =
        kind === 'door'
          ? prev.units === 'metric'
            ? '2.0'
            : '6.67'
          : prev.units === 'metric'
            ? '1.2'
            : '4';
      return {
        ...prev,
        openings: [
          ...prev.openings,
          {
            id: `o${nextNum}`,
            label: `${labelPrefix} ${sameKindCount}`,
            kind,
            wallId: prev.walls[0].id,
            width,
            height,
            fullHeight: false,
          },
        ],
      };
    });
  };

  const updateOpening = (id: string, patch: Partial<OpeningForm>) => {
    setForm((prev) => ({
      ...prev,
      openings: prev.openings.map((o) => (o.id === id ? { ...o, ...patch } : o)),
    }));
  };

  const removeOpening = (id: string) => {
    setForm((prev) => ({
      ...prev,
      openings: prev.openings.filter((o) => o.id !== id),
    }));
  };

  const resetDefaults = () => {
    idCounter.current = 2;
    setForm(createInitialForm(ui));
  };

  const calcInput: WallpaperInput = useMemo(() => {
    const majorKey: 'm' | 'ft' = form.units === 'metric' ? 'm' : 'ft';
    const minorKey: 'cm' | 'in' = form.units === 'metric' ? 'cm' : 'in';

    return {
      walls: form.walls.map((w) => ({
        id: w.id,
        label: w.label.trim() || ui.wallDefaultPrefix,
        widthCm: unitToCm(parsePositiveOrNaN(w.width), majorKey),
        heightCm: unitToCm(parsePositiveOrNaN(w.height), majorKey),
      })),
      openings: form.openings.map((o) => ({
        id: o.id,
        label:
          o.label.trim() ||
          (o.kind === 'door' ? ui.openingDoorDefault : ui.openingWindowDefault),
        kind: o.kind,
        wallId: o.wallId,
        widthCm: unitToCm(parsePositiveOrNaN(o.width), majorKey),
        heightCm: unitToCm(parsePositiveOrNaN(o.height), majorKey),
        fullHeight: o.fullHeight,
      })),
      rollPreset: form.rollPreset,
      customRollWidthCm: unitToCm(parsePositiveOrNaN(form.customRollWidth), minorKey),
      customRollLengthCm: unitToCm(parsePositiveOrNaN(form.customRollLength), majorKey),
      patternMatch: form.patternMatch,
      patternRepeatCm:
        form.patternMatch === 'free'
          ? 0
          : form.patternRepeat.trim() === ''
            ? 0
            : unitToCm(parsePositiveOrNaN(form.patternRepeat), minorKey),
      trimAllowanceCm:
        form.trimAllowance.trim() === ''
          ? 0
          : unitToCm(parsePositiveOrNaN(form.trimAllowance), minorKey),
      includeSpareRoll: form.includeSpareRoll,
      pricePerRoll: parseOptionalPrice(form.pricePerRoll),
    };
  }, [form, ui.wallDefaultPrefix, ui.openingDoorDefault, ui.openingWindowDefault]);

  const output = useMemo(() => calculateWallpaper(calcInput), [calcInput]);
  const activePreset = getRollPreset(form.rollPreset);

  const wallDiagram = useMemo(() => {
    if (!output.ok) return null;
    return buildWallDiagramGeometry(output, calcInput.openings, (cm) =>
      fmtMajor(lang, cm, form.units, ui),
    );
  }, [output, calcInput.openings, lang, form.units, ui]);

  const rollCutDiagram = useMemo(() => {
    if (!output.ok) return null;
    return buildRollCutDiagramGeometry(output, ui.rollPrefix, 8);
  }, [output, ui.rollPrefix]);

  const shoppingListText = useMemo(() => {
    if (!output.ok) return '';
    return buildShoppingListText(
      output,
      {
        heading: ui.exportHeading,
        rollSize: ui.exportRollSize,
        matchType: ui.exportMatchType,
        patternRepeat: ui.exportRepeat,
        trimAllowance: ui.exportTrim,
        wallsHeading: ui.exportWalls,
        wallLineStrips: ui.exportWallLineStrips,
        wallLineCut: ui.exportWallLineCut,
        wallLinePerRoll: ui.exportWallLinePerRoll,
        summaryHeading: ui.exportSummary,
        stripsTotal: ui.kpiTotalStrips,
        stripsPerRoll: ui.kpiStripsPerRoll,
        cutLength: ui.kpiCutLength,
        rollsRequired: ui.primaryRollsSubBase,
        spareRoll: ui.primaryRollsSubSpare,
        totalToBuy: ui.exportTotalToBuy,
        naiveComparison: ui.exportNaive,
        wasteRate: ui.kpiTotalWaste,
        suppliesHeading: ui.exportSupplies,
        primer: ui.primerLabel,
        paste: ui.pasteLabel,
        costHeading: ui.exportCost,
        materialCost: ui.materialCostLabel,
        totalWithSpare: ui.totalCostLabel,
      },
      {
        formatMajor: (cm) => fmtMajor(lang, cm, form.units, ui),
        formatMinor: (cm) => fmtMinor(lang, cm, form.units, ui),
        formatPercent: (fraction) => formatPercent(lang, fraction),
        formatPrimer: (liters, quarts) =>
          form.units === 'metric'
            ? `${formatNumber(lang, liters, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} ${ui.unitL}`
            : `${formatNumber(lang, quarts, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} ${ui.unitQt}`,
        formatPaste: (liters, packets, gallons) =>
          form.units === 'metric'
            ? `${formatNumber(lang, liters, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} ${ui.unitL} (${ui.pasteUnitNote} ${fmtInt(lang, packets)} ${ui.unitPackets})`
            : `${formatNumber(lang, gallons, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} ${ui.unitGal} (${ui.pasteUnitNote} ${fmtInt(lang, packets)} ${ui.unitPackets})`,
        formatMoney: (value) => fmtMoney(lang, value),
        matchTypeLabel: matchTypeLabel(form.patternMatch, ui),
        rollPresetLabel: presetLabel(form.rollPreset, ui),
      },
    );
  }, [output, lang, form.units, form.patternMatch, form.rollPreset, ui]);

  const matchHint =
    form.patternMatch === 'free'
      ? ui.matchFreeHint
      : form.patternMatch === 'straight'
        ? ui.matchStraightHint
        : ui.matchHalfDropHint;

  return (
    <div className="split">
      {/* LEFT COLUMN: INPUTS */}
      <div className="stack">
        <h2>{ui.inputsHeading}</h2>

        {/* Unit System */}
        <div className="stack">
          <span>{ui.unitsLabel}</span>
          <div className="actions" role="group" aria-label={ui.unitsLabel}>
            <button
              type="button"
              className="btn"
              aria-pressed={form.units === 'metric'}
              onClick={() => setUnits('metric')}
            >
              {ui.unitsMetric}
            </button>
            <button
              type="button"
              className="btn"
              aria-pressed={form.units === 'imperial'}
              onClick={() => setUnits('imperial')}
            >
              {ui.unitsImperial}
            </button>
          </div>
        </div>

        {/* Roll Size & Pattern */}
        <div className="panel stack">
          <h3>{ui.rollSection}</h3>

          <label>
            {ui.rollPresetLabel}
            <select
              value={form.rollPreset}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  rollPreset: e.target.value as RollPresetId,
                }))
              }
            >
              {ROLL_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {presetLabel(preset.id, ui)}
                </option>
              ))}
            </select>
          </label>

          {form.rollPreset === 'custom' ? (
            <div className="pair">
              <label>
                {`${ui.rollWidthLabel} (${minorUnit})`}
                <input
                  type="number"
                  min={1}
                  max={500}
                  step="any"
                  value={form.customRollWidth}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, customRollWidth: e.target.value }))
                  }
                />
              </label>
              <label>
                {`${ui.rollLengthLabel} (${majorUnit})`}
                <input
                  type="number"
                  min={0.1}
                  max={100}
                  step="any"
                  value={form.customRollLength}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, customRollLength: e.target.value }))
                  }
                />
              </label>
            </div>
          ) : (
            <p className="meta" dir="ltr">
              {form.units === 'metric'
                ? `${activePreset.metricWidthLabel} × ${activePreset.metricLengthLabel} (${formatNumber(lang, (activePreset.widthCm * activePreset.lengthCm) / 10000, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${ui.unitM2})`
                : `${activePreset.imperialWidthLabel} × ${activePreset.imperialLengthLabel} (${formatNumber(lang, ((activePreset.widthCm * activePreset.lengthCm) / 10000) * 10.7639104167, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${ui.unitSqFt})`}
            </p>
          )}

          <div className="stack">
            <span>{ui.patternMatchLabel}</span>
            <div className="actions" role="group" aria-label={ui.patternMatchLabel}>
              <button
                type="button"
                className="btn"
                aria-pressed={form.patternMatch === 'free'}
                onClick={() => setForm((prev) => ({ ...prev, patternMatch: 'free' }))}
              >
                {ui.matchFree}
              </button>
              <button
                type="button"
                className="btn"
                aria-pressed={form.patternMatch === 'straight'}
                onClick={() => setForm((prev) => ({ ...prev, patternMatch: 'straight' }))}
              >
                {ui.matchStraight}
              </button>
              <button
                type="button"
                className="btn"
                aria-pressed={form.patternMatch === 'half_drop'}
                onClick={() => setForm((prev) => ({ ...prev, patternMatch: 'half_drop' }))}
              >
                {ui.matchHalfDrop}
              </button>
            </div>
            <p className="meta">{matchHint}</p>
          </div>

          <div className="pair">
            <label>
              {`${ui.patternRepeatLabel} (${minorUnit})`}
              <input
                type="number"
                min={0}
                max={300}
                step="any"
                disabled={form.patternMatch === 'free'}
                value={form.patternMatch === 'free' ? '0' : form.patternRepeat}
                onChange={(e) => setForm((prev) => ({ ...prev, patternRepeat: e.target.value }))}
              />
            </label>
            <label>
              {`${ui.trimAllowanceLabel} (${minorUnit})`}
              <input
                type="number"
                min={0}
                max={100}
                step="any"
                value={form.trimAllowance}
                onChange={(e) => setForm((prev) => ({ ...prev, trimAllowance: e.target.value }))}
              />
            </label>
          </div>
          <p className="meta">{ui.trimAllowanceHint}</p>

          <div className="pair">
            <label>
              {ui.pricePerRollLabel}
              <input
                type="number"
                min={0}
                max={100000}
                step="any"
                placeholder={ui.pricePlaceholder}
                value={form.pricePerRoll}
                onChange={(e) => setForm((prev) => ({ ...prev, pricePerRoll: e.target.value }))}
              />
            </label>
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={form.includeSpareRoll}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, includeSpareRoll: e.target.checked }))
              }
            />
            <span>{ui.spareRollLabel}</span>
          </label>
        </div>

        {/* Multi-Wall Manager */}
        <div className="panel stack">
          <div className="row">
            <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', margin: 0 }}>
              <IconHome size={18} aria-hidden />
              {ui.wallsSection}
            </h3>
            <button
              type="button"
              className="btn"
              disabled={form.walls.length >= MAX_WALLS}
              onClick={addWall}
            >
              <IconPlus size={16} aria-hidden />
              {ui.addWall}
            </button>
          </div>

          {form.walls.map((wall, idx) => (
            <div
              key={wall.id}
              className="stack"
              style={{
                borderTop: idx > 0 ? '1px solid var(--border, rgba(148,163,184,0.3))' : undefined,
                paddingTop: idx > 0 ? '0.75rem' : undefined,
              }}
            >
              <div className="row">
                <label style={{ flex: 1, minWidth: 0 }}>
                  {ui.wallNameLabel}
                  <input
                    type="text"
                    maxLength={40}
                    value={wall.label}
                    onChange={(e) => updateWall(wall.id, { label: e.target.value })}
                  />
                </label>
                {form.walls.length > 1 && (
                  <button
                    type="button"
                    className="btn"
                    aria-label={`${ui.removeWall} ${wall.label}`}
                    onClick={() => removeWall(wall.id)}
                    style={{ alignSelf: 'flex-end' }}
                  >
                    <IconTrash size={16} aria-hidden />
                  </button>
                )}
              </div>
              <div className="pair">
                <label>
                  {`${ui.wallWidthLabel} (${majorUnit})`}
                  <input
                    type="number"
                    min={0.01}
                    max={100}
                    step="any"
                    value={wall.width}
                    onChange={(e) => updateWall(wall.id, { width: e.target.value })}
                  />
                </label>
                <label>
                  {`${ui.wallHeightLabel} (${majorUnit})`}
                  <input
                    type="number"
                    min={0.01}
                    max={100}
                    step="any"
                    value={wall.height}
                    onChange={(e) => updateWall(wall.id, { height: e.target.value })}
                  />
                </label>
              </div>
            </div>
          ))}
        </div>

        {/* Doors & Windows Manager */}
        <div className="panel stack">
          <div className="row">
            <h3 style={{ margin: 0 }}>{ui.openingsSection}</h3>
            <div className="actions">
              <button
                type="button"
                className="btn"
                disabled={form.openings.length >= MAX_OPENINGS}
                onClick={() => addOpening('door')}
              >
                <IconPlus size={16} aria-hidden />
                {ui.addDoor}
              </button>
              <button
                type="button"
                className="btn"
                disabled={form.openings.length >= MAX_OPENINGS}
                onClick={() => addOpening('window')}
              >
                <IconPlus size={16} aria-hidden />
                {ui.addWindow}
              </button>
            </div>
          </div>

          {form.openings.length === 0 ? (
            <p className="meta">{ui.noOpeningsNote}</p>
          ) : (
            form.openings.map((opening, idx) => (
              <div
                key={opening.id}
                className="stack"
                style={{
                  borderTop: idx > 0 ? '1px solid var(--border, rgba(148,163,184,0.3))' : undefined,
                  paddingTop: idx > 0 ? '0.75rem' : undefined,
                }}
              >
                <div className="row">
                  <label style={{ flex: 1, minWidth: 0 }}>
                    {ui.openingNameLabel}
                    <input
                      type="text"
                      maxLength={40}
                      value={opening.label}
                      onChange={(e) => updateOpening(opening.id, { label: e.target.value })}
                    />
                  </label>
                  <button
                    type="button"
                    className="btn"
                    aria-label={`${ui.removeOpening} ${opening.label}`}
                    onClick={() => removeOpening(opening.id)}
                    style={{ alignSelf: 'flex-end' }}
                  >
                    <IconTrash size={16} aria-hidden />
                  </button>
                </div>

                <div className="pair">
                  <label>
                    {ui.openingKindLabel}
                    <select
                      value={opening.kind}
                      onChange={(e) =>
                        updateOpening(opening.id, { kind: e.target.value as OpeningKind })
                      }
                    >
                      <option value="door">{ui.openingDoor}</option>
                      <option value="window">{ui.openingWindow}</option>
                    </select>
                  </label>
                  <label>
                    {ui.openingWallLabel}
                    <select
                      value={opening.wallId}
                      onChange={(e) => updateOpening(opening.id, { wallId: e.target.value })}
                    >
                      {form.walls.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="pair">
                  <label>
                    {`${ui.openingWidthLabel} (${majorUnit})`}
                    <input
                      type="number"
                      min={0.01}
                      max={100}
                      step="any"
                      value={opening.width}
                      onChange={(e) => updateOpening(opening.id, { width: e.target.value })}
                    />
                  </label>
                  <label>
                    {`${ui.openingHeightLabel} (${majorUnit})`}
                    <input
                      type="number"
                      min={0.01}
                      max={100}
                      step="any"
                      value={opening.height}
                      onChange={(e) => updateOpening(opening.id, { height: e.target.value })}
                    />
                  </label>
                </div>

                <label
                  style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}
                >
                  <input
                    type="checkbox"
                    checked={opening.fullHeight}
                    onChange={(e) =>
                      updateOpening(opening.id, { fullHeight: e.target.checked })
                    }
                  />
                  <span>{ui.openingFullHeightLabel}</span>
                </label>

                {!opening.fullHeight && <p className="meta">{ui.openingPartialNote}</p>}
              </div>
            ))
          )}
        </div>

        <div className="actions">
          <button type="button" className="btn" onClick={resetDefaults}>
            <IconRefresh size={17} aria-hidden />
            {ui.resetDefaults}
          </button>
        </div>
      </div>

      {/* RIGHT COLUMN: RESULTS & DIAGRAMS */}
      <div className="panel stack">
        <h2>{ui.resultsHeading}</h2>

        {!output.ok ? (
          <p role="alert" style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem' }}>
            <IconAlertTriangle size={18} aria-hidden style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{errorText(output.code, ui)}</span>
          </p>
        ) : (
          <div className="stack" aria-live="polite">
            {/* Primary Order Stat */}
            <div className="stack">
              <span>{ui.primaryRollsLabel}</span>
              <span className="stat" dir="ltr">
                {fmtRolls(lang, output.recommendedRolls, ui)}
              </span>
              <span className="meta" dir="ltr">
                {output.spareRolls > 0
                  ? `${ui.primaryRollsSubBase}: ${fmtRolls(lang, output.rollsRequired, ui)} · ${ui.primaryRollsSubSpare}`
                  : `${ui.primaryRollsSubBase}: ${fmtRolls(lang, output.rollsRequired, ui)}`}
              </span>
            </div>

            {/* Naive Under-Order Callout */}
            <div
              className="row"
              style={{
                padding: '0.65rem 0.85rem',
                borderRadius: '0.5rem',
                background:
                  output.naiveUnderOrder > 0
                    ? 'rgba(245, 158, 11, 0.14)'
                    : 'rgba(16, 185, 129, 0.12)',
                border:
                  output.naiveUnderOrder > 0
                    ? '1px solid rgba(245, 158, 11, 0.45)'
                    : '1px solid rgba(16, 185, 129, 0.35)',
                justifyContent: 'flex-start',
                gap: '0.5rem',
              }}
            >
              {output.naiveUnderOrder > 0 ? (
                <IconAlertTriangle size={18} aria-hidden style={{ flexShrink: 0 }} />
              ) : (
                <IconCheck size={18} aria-hidden style={{ flexShrink: 0 }} />
              )}
              <span>
                {output.naiveUnderOrder > 0
                  ? `${ui.naiveAlertUnder} ${fmtRolls(lang, output.naiveUnderOrder, ui)} (${fmtInt(lang, output.naiveRolls)} → ${fmtInt(lang, output.rollsRequired)}).`
                  : output.naiveUnderOrder === 0
                    ? ui.naiveAlertMatch
                    : `${ui.naiveAlertOver} ${fmtRolls(lang, Math.abs(output.naiveUnderOrder), ui)}.`}
              </span>
            </div>

            {/* Key Stats Grid */}
            <div className="pair">
              <div className="row">
                <span>{ui.kpiTotalStrips}</span>
                <strong dir="ltr">{`${fmtInt(lang, output.totalNetStrips)} ${ui.unitStrips}`}</strong>
              </div>
              <div className="row">
                <span>{ui.kpiDeductedStrips}</span>
                <strong dir="ltr">{`${fmtInt(lang, output.totalDeductedStrips)} ${ui.unitStrips}`}</strong>
              </div>
              <div className="row">
                <span>{ui.kpiCutLength}</span>
                <strong dir="ltr">
                  {output.uniformCutLengthCm !== null
                    ? fmtMinor(lang, output.uniformCutLengthCm, form.units, ui)
                    : ui.kpiMixedHeights}
                </strong>
              </div>
              <div className="row">
                <span>{ui.kpiStripsPerRoll}</span>
                <strong dir="ltr">
                  {output.uniformStripsPerRoll !== null
                    ? fmtInt(lang, output.uniformStripsPerRoll)
                    : `${fmtInt(lang, output.minStripsPerRoll)}–${fmtInt(lang, output.maxStripsPerRoll)}`}
                </strong>
              </div>
              <div className="row">
                <span>{ui.kpiNetArea}</span>
                <strong dir="ltr">
                  {form.units === 'metric'
                    ? `${formatNumber(lang, output.totalNetAreaM2, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${ui.unitM2}`
                    : `${formatNumber(lang, output.totalNetAreaSqFt, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} ${ui.unitSqFt}`}
                </strong>
              </div>
              <div className="row">
                <span>{ui.kpiTotalWaste}</span>
                <strong dir="ltr">{formatPercent(lang, output.wasteFraction)}</strong>
              </div>
            </div>

            {/* Method Comparison Table */}
            <div className="stack">
              <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', margin: 0 }}>
                <IconTable size={18} aria-hidden />
                {ui.comparisonTitle}
              </h3>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.methodHeader}</th>
                      <th>{ui.stripsHeader}</th>
                      <th>{ui.rollsHeader}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>
                        <strong>{ui.methodExact}</strong>
                      </td>
                      <td dir="ltr">
                        {output.uniformStripsPerRoll !== null
                          ? fmtInt(lang, output.uniformStripsPerRoll)
                          : `${fmtInt(lang, output.minStripsPerRoll)}–${fmtInt(lang, output.maxStripsPerRoll)}`}
                      </td>
                      <td dir="ltr">
                        <strong>{fmtRolls(lang, output.rollsRequired, ui)}</strong>
                      </td>
                    </tr>
                    <tr>
                      <td>{ui.methodFree}</td>
                      <td dir="ltr">
                        {output.wallResults[0]
                          ? fmtInt(
                              lang,
                              Math.floor(
                                output.rollLengthCm / (output.wallResults[0].rawDropCm || 1) + 1e-9,
                              ),
                            )
                          : '—'}
                      </td>
                      <td dir="ltr">{fmtRolls(lang, output.freeMatchRolls, ui)}</td>
                    </tr>
                    <tr>
                      <td>{ui.methodNaive}</td>
                      <td dir="ltr">—</td>
                      <td dir="ltr">{fmtRolls(lang, output.naiveRolls, ui)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Contextual Warnings */}
            {output.warnings.length > 0 && (
              <div className="stack">
                {output.warnings.map((w) => (
                  <p
                    key={w}
                    className="meta"
                    style={{ display: 'flex', alignItems: 'flex-start', gap: '0.4rem', margin: 0 }}
                  >
                    <IconInfoCircle size={16} aria-hidden style={{ flexShrink: 0, marginTop: 2 }} />
                    <span>
                      {w === 'mixed_heights'
                        ? ui.warningMixedHeights
                        : w === 'partial_openings'
                          ? ui.warningPartialOpenings
                          : ui.warningHalfDropSaves}
                    </span>
                  </p>
                ))}
              </div>
            )}

            {/* Scaled Wall Strip Layout SVG */}
            {wallDiagram && (
              <div className="stack">
                <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', margin: 0 }}>
                  <IconLayoutGrid size={18} aria-hidden />
                  {ui.wallDiagramTitle}
                </h3>
                <div style={{ width: '100%', overflowX: 'auto' }}>
                  <svg
                    role="img"
                    aria-label={ui.wallDiagramAria}
                    viewBox={`0 0 ${wallDiagram.viewWidth} ${wallDiagram.viewHeight}`}
                    style={{ width: '100%', height: 'auto', display: 'block', minWidth: 260 }}
                  >
                    <defs>
                      <pattern
                        id="wp-hatch-opening"
                        width="8"
                        height="8"
                        patternUnits="userSpaceOnUse"
                        patternTransform="rotate(45)"
                      >
                        <line
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="8"
                          stroke="#475569"
                          strokeWidth="1.5"
                          strokeOpacity="0.45"
                        />
                      </pattern>
                    </defs>

                    {wallDiagram.walls.map((wall) => (
                      <g key={wall.wallId}>
                        {/* Wall label */}
                        <text
                          x={wall.x + wall.width / 2}
                          y={wall.y - 8}
                          textAnchor="middle"
                          fontSize="11"
                          fontWeight="600"
                          fill="currentColor"
                        >
                          {wall.label}
                        </text>

                        {/* Color-coded vertical strips */}
                        {wall.strips.map((strip) => (
                          <g key={strip.key}>
                            <rect
                              x={strip.x}
                              y={strip.y}
                              width={Math.max(1, strip.width)}
                              height={strip.height}
                              fill={strip.color}
                              fillOpacity="0.28"
                              stroke={strip.color}
                              strokeWidth="1"
                            />
                            {strip.width >= 16 && (
                              <text
                                x={strip.x + strip.width / 2}
                                y={strip.y + 15}
                                textAnchor="middle"
                                fontSize="9.5"
                                fontWeight="600"
                                fill="currentColor"
                              >
                                {`R${strip.rollNumber}`}
                              </text>
                            )}
                            {strip.isHalfDropOffset && strip.width >= 14 && (
                              <text
                                x={strip.x + strip.width / 2}
                                y={strip.y + strip.height - 6}
                                textAnchor="middle"
                                fontSize="9.5"
                                fill="currentColor"
                              >
                                ½
                              </text>
                            )}
                          </g>
                        ))}

                        {/* Outer wall outline */}
                        <rect
                          x={wall.x}
                          y={wall.y}
                          width={wall.width}
                          height={wall.height}
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.6"
                        />

                        {/* Doors / Windows overlay */}
                        {wall.openings.map((opening) => (
                          <g key={opening.key}>
                            <rect
                              x={opening.x}
                              y={opening.y}
                              width={opening.width}
                              height={opening.height}
                              fill="url(#wp-hatch-opening)"
                              stroke="#0f172a"
                              strokeWidth="1.2"
                              strokeDasharray={opening.fullHeight ? undefined : '4 2'}
                            />
                            <rect
                              x={opening.x}
                              y={opening.y}
                              width={opening.width}
                              height={opening.height}
                              fill="#f8fafc"
                              fillOpacity="0.65"
                            />
                            {opening.width >= 26 && opening.height >= 20 && (
                              <text
                                x={opening.x + opening.width / 2}
                                y={opening.y + opening.height / 2 + 3}
                                textAnchor="middle"
                                fontSize="8.5"
                                fontWeight="600"
                                fill="#0f172a"
                              >
                                {opening.kind === 'door' ? ui.openingDoor : ui.openingWindow}
                              </text>
                            )}
                          </g>
                        ))}

                        {/* Wall dimension label */}
                        <text
                          x={wall.x + wall.width / 2}
                          y={wall.y + wall.height + 16}
                          textAnchor="middle"
                          fontSize="10"
                          fill="currentColor"
                          opacity="0.8"
                        >
                          {wall.dimensionText}
                        </text>
                      </g>
                    ))}
                  </svg>
                </div>
                {form.patternMatch === 'half_drop' && (
                  <p className="meta">{ui.wallDiagramLegendHalfDrop}</p>
                )}
              </div>
            )}

            {/* Roll-Cut Strip Diagram SVG */}
            {rollCutDiagram && (
              <div className="stack">
                <h3 style={{ margin: 0 }}>{ui.rollCutDiagramTitle}</h3>
                <div style={{ width: '100%', overflowX: 'auto' }}>
                  <svg
                    role="img"
                    aria-label={ui.rollCutDiagramAria}
                    viewBox={`0 0 ${rollCutDiagram.viewWidth} ${rollCutDiagram.viewHeight}`}
                    style={{ width: '100%', height: 'auto', display: 'block', minWidth: 260 }}
                  >
                    <defs>
                      <pattern
                        id="wp-hatch-pat"
                        width="6"
                        height="6"
                        patternUnits="userSpaceOnUse"
                        patternTransform="rotate(45)"
                      >
                        <rect width="6" height="6" fill="#fef3c7" />
                        <line x1="0" y1="0" x2="0" y2="6" stroke="#d97706" strokeWidth="1.5" />
                      </pattern>
                      <pattern
                        id="wp-hatch-offcut"
                        width="6"
                        height="6"
                        patternUnits="userSpaceOnUse"
                        patternTransform="rotate(-45)"
                      >
                        <rect width="6" height="6" fill="#e2e8f0" />
                        <line x1="0" y1="0" x2="0" y2="6" stroke="#64748b" strokeWidth="1.2" />
                      </pattern>
                    </defs>

                    {rollCutDiagram.rows.map((row) => (
                      <g key={row.rollNumber}>
                        <text
                          x={rollCutDiagram.barStartX - 8}
                          y={row.y + row.barHeight / 2 + 4}
                          textAnchor="end"
                          fontSize="11"
                          fontWeight="600"
                          fill="currentColor"
                        >
                          {row.label}
                        </text>

                        {row.segments.map((seg) => (
                          <g key={seg.key}>
                            <rect
                              x={seg.x}
                              y={row.y}
                              width={seg.width}
                              height={row.barHeight}
                              fill={
                                seg.kind === 'wall_drop'
                                  ? seg.color
                                  : seg.kind === 'trim'
                                    ? seg.color
                                    : seg.kind === 'pattern_waste'
                                      ? 'url(#wp-hatch-pat)'
                                      : 'url(#wp-hatch-offcut)'
                              }
                              fillOpacity={
                                seg.kind === 'wall_drop'
                                  ? 0.85
                                  : seg.kind === 'trim'
                                    ? 0.4
                                    : 1
                              }
                              stroke={seg.kind === 'end_offcut' ? '#64748b' : '#ffffff'}
                              strokeWidth="0.8"
                            />
                            {seg.kind === 'wall_drop' && seg.width >= 28 && seg.stripIndex && (
                              <text
                                x={seg.x + seg.width / 2}
                                y={row.y + row.barHeight / 2 + 3.5}
                                textAnchor="middle"
                                fontSize="9.5"
                                fontWeight="600"
                                fill="#ffffff"
                              >
                                {`#${seg.stripIndex}`}
                              </text>
                            )}
                          </g>
                        ))}

                        <rect
                          x={rollCutDiagram.barStartX}
                          y={row.y}
                          width={rollCutDiagram.barWidth}
                          height={row.barHeight}
                          fill="none"
                          stroke="currentColor"
                          strokeOpacity="0.45"
                          strokeWidth="1"
                        />
                      </g>
                    ))}
                  </svg>
                </div>

                {/* Color Legend */}
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '0.75rem',
                    fontSize: '0.85rem',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                    <span
                      aria-hidden
                      style={{
                        width: 12,
                        height: 12,
                        borderRadius: 2,
                        background: '#2563eb',
                        display: 'inline-block',
                      }}
                    />
                    {ui.legendWallDrop}
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                    <span
                      aria-hidden
                      style={{
                        width: 12,
                        height: 12,
                        borderRadius: 2,
                        background: 'rgba(37, 99, 235, 0.4)',
                        display: 'inline-block',
                      }}
                    />
                    {ui.legendTrim}
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                    <span
                      aria-hidden
                      style={{
                        width: 12,
                        height: 12,
                        borderRadius: 2,
                        background: '#f59e0b',
                        display: 'inline-block',
                      }}
                    />
                    {ui.legendPatternWaste}
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                    <span
                      aria-hidden
                      style={{
                        width: 12,
                        height: 12,
                        borderRadius: 2,
                        background: '#cbd5e1',
                        border: '1px solid #64748b',
                        display: 'inline-block',
                      }}
                    />
                    {ui.legendEndOffcut}
                  </span>
                </div>

                {rollCutDiagram.hiddenRollCount > 0 && (
                  <p className="meta">
                    {`${ui.hiddenRollsPrefix}: +${fmtInt(lang, rollCutDiagram.hiddenRollCount)}`}
                  </p>
                )}
              </div>
            )}

            {/* Per-Wall Table */}
            <div className="stack">
              <h3 style={{ margin: 0 }}>{ui.wallTableTitle}</h3>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.colWall}</th>
                      <th>{ui.colSize}</th>
                      <th>{ui.colStrips}</th>
                      <th>{ui.colCut}</th>
                      <th>{ui.colRepeatWaste}</th>
                      <th>{ui.colPerRoll}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {output.wallResults.map((w) => (
                      <tr key={w.id}>
                        <td>{w.label}</td>
                        <td dir="ltr">{`${fmtMajor(lang, w.widthCm, form.units, ui)} × ${fmtMajor(lang, w.heightCm, form.units, ui)}`}</td>
                        <td dir="ltr">{fmtInt(lang, w.netStrips)}</td>
                        <td dir="ltr">{fmtMinor(lang, w.cutLengthCm, form.units, ui)}</td>
                        <td dir="ltr">{fmtMinor(lang, w.patternWastePerStripCm, form.units, ui)}</td>
                        <td dir="ltr">{fmtInt(lang, w.stripsPerRoll)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Waste Breakdown */}
            <div className="stack">
              <h3 style={{ margin: 0 }}>{ui.wasteBreakdownTitle}</h3>
              <div className="row">
                <span>{ui.wasteWallCoverage}</span>
                <strong dir="ltr">
                  {`${fmtMajor(lang, output.totalWallCoverageLengthCm, form.units, ui)} (${formatPercent(lang, 1 - output.wasteFraction)})`}
                </strong>
              </div>
              <div className="row">
                <span>{ui.wasteTrimLabel}</span>
                <strong dir="ltr">{fmtMajor(lang, output.trimWasteLengthCm, form.units, ui)}</strong>
              </div>
              <div className="row">
                <span>{ui.wastePatternLabel}</span>
                <strong dir="ltr">
                  {fmtMajor(lang, output.patternWasteLengthCm, form.units, ui)}
                </strong>
              </div>
              <div className="row">
                <span>{ui.wasteOffcutLabel}</span>
                <strong dir="ltr">
                  {fmtMajor(lang, output.endOffcutWasteLengthCm, form.units, ui)}
                </strong>
              </div>
            </div>

            {/* Primer, Paste & Cost Estimate */}
            <div className="stack">
              <h3 style={{ margin: 0 }}>{ui.suppliesTitle}</h3>
              <div className="row">
                <span>{ui.primerLabel}</span>
                <strong dir="ltr">
                  {form.units === 'metric'
                    ? `${formatNumber(lang, output.primerLiters, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} ${ui.unitL}`
                    : `${formatNumber(lang, output.primerQuarts, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} ${ui.unitQt}`}
                </strong>
              </div>
              <div className="row">
                <span>{ui.pasteLabel}</span>
                <strong dir="ltr">
                  {form.units === 'metric'
                    ? `${formatNumber(lang, output.pasteLiters, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} ${ui.unitL} · ${fmtInt(lang, output.pastePackets)} ${ui.unitPackets}`
                    : `${formatNumber(lang, output.pasteGallons, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} ${ui.unitGal} · ${fmtInt(lang, output.pastePackets)} ${ui.unitPackets}`}
                </strong>
              </div>
              {output.materialCost !== null && output.recommendedCost !== null && (
                <>
                  <div className="row">
                    <span>{ui.materialCostLabel}</span>
                    <strong dir="ltr">{fmtMoney(lang, output.materialCost)}</strong>
                  </div>
                  <div className="row">
                    <span>{ui.totalCostLabel}</span>
                    <strong dir="ltr">{fmtMoney(lang, output.recommendedCost)}</strong>
                  </div>
                </>
              )}
            </div>

            {/* Export Actions */}
            <div className="actions">
              <Copy common={common} text={shoppingListText}>
                {ui.copyButton}
              </Copy>
              <Download
                common={common}
                text={shoppingListText}
                name={ui.exportFileName}
                type="text/plain"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
