import { useState } from 'react';
import { Copy } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  AQUARIUM_PRESETS,
  calculateAquarium,
  CM_PER_INCH,
  convertLengthUnit,
  convertTempUnit,
  DEFAULT_AQUARIUM_INPUT,
  parseDecimal,
  SQ_CM_PER_SQ_M,
  SQ_IN_PER_SQ_FT,
  toFieldValue,
  type AquariumErrorCode,
  type AquariumInput,
  type AquariumPreset,
  type AquariumPresetId,
  type DecimalSeparator,
  type TankShape,
  type UnitSystem,
  type WaterType,
} from './aquarium';

type FormState = {
  shape: TankShape;
  units: UnitSystem;
  length: string;
  width: string;
  height: string;
  diameter: string;
  bowDepth: string;
  glassThicknessMm: string;
  headroom: string;
  substrateDepth: string;
  waterType: WaterType;
  roomTemp: string;
  targetTemp: string;
  activePreset: AquariumPresetId | null;
};

function toFormState(
  input: AquariumInput,
  activePreset: AquariumPresetId | null,
  decimal: DecimalSeparator,
): FormState {
  return {
    shape: input.shape,
    units: input.units,
    length: toFieldValue(input.length, decimal),
    width: toFieldValue(input.width, decimal),
    height: toFieldValue(input.height, decimal),
    diameter: toFieldValue(input.diameter, decimal),
    bowDepth: toFieldValue(input.bowDepth, decimal),
    glassThicknessMm: toFieldValue(input.glassThicknessMm, decimal),
    headroom: toFieldValue(input.headroom, decimal),
    substrateDepth: toFieldValue(input.substrateDepth, decimal),
    waterType: input.waterType,
    roomTemp: toFieldValue(input.roomTemp, decimal),
    targetTemp: toFieldValue(input.targetTemp, decimal),
    activePreset,
  };
}

function formatConverted(value: number, decimal: DecimalSeparator, decimals = 2): string {
  const factor = 10 ** decimals;
  const rounded = Math.round(value * factor) / factor;
  return toFieldValue(rounded, decimal);
}

function convertLenField(
  raw: string,
  from: UnitSystem,
  to: UnitSystem,
  decimal: DecimalSeparator,
): string {
  const n = parseDecimal(raw, decimal);
  if (!Number.isFinite(n) || n < 0) return raw;
  return formatConverted(convertLengthUnit(n, from, to), decimal, 2);
}

function convertTempField(
  raw: string,
  from: UnitSystem,
  to: UnitSystem,
  decimal: DecimalSeparator,
): string {
  const n = parseDecimal(raw, decimal);
  if (!Number.isFinite(n)) return raw;
  return formatConverted(convertTempUnit(n, from, to), decimal, 1);
}

function toAquariumInput(form: FormState, decimal: DecimalSeparator): AquariumInput {
  return {
    shape: form.shape,
    units: form.units,
    length: parseDecimal(form.length, decimal),
    width: parseDecimal(form.width, decimal),
    height: parseDecimal(form.height, decimal),
    diameter: parseDecimal(form.diameter, decimal),
    bowDepth: parseDecimal(form.bowDepth, decimal),
    glassThicknessMm: parseDecimal(form.glassThicknessMm, decimal),
    headroom: parseDecimal(form.headroom, decimal),
    substrateDepth: parseDecimal(form.substrateDepth, decimal),
    waterType: form.waterType,
    roomTemp: parseDecimal(form.roomTemp, decimal),
    targetTemp: parseDecimal(form.targetTemp, decimal),
  };
}

function getErrorMessage(code: AquariumErrorCode, ui: Record<string, string>): string {
  switch (code) {
    case 'invalid_dimensions':
      return ui.errorInvalidDimensions;
    case 'dimensions_too_large':
      return ui.errorDimensionsTooLarge;
    case 'invalid_bow_depth':
      return ui.errorInvalidBowDepth;
    case 'invalid_glass_thickness':
      return ui.errorInvalidGlass;
    case 'wall_too_thick':
      return ui.errorWallTooThick;
    case 'invalid_headroom':
      return ui.errorInvalidHeadroom;
    case 'invalid_substrate':
      return ui.errorInvalidSubstrate;
    case 'no_water_depth':
      return ui.errorNoWaterDepth;
    case 'invalid_temperature':
      return ui.errorInvalidTemperature;
  }
}

function getPresetLabel(id: AquariumPresetId, ui: Record<string, string>): string {
  switch (id) {
    case '10gal-std':
      return ui.preset10Std;
    case '20gal-long':
      return ui.preset20Long;
    case '40gal-breeder':
      return ui.preset40Breeder;
    case '75gal':
      return ui.preset75Gal;
    case '60cm-rimless':
      return ui.preset60Rimless;
  }
}

function formatTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => String(vars[key] ?? ''));
}

export default function App({ lang, ui, common }: AppProps) {
  const decimal: DecimalSeparator = formatNumber(lang, 1.5).includes(',') ? ',' : '.';
  const [form, setForm] = useState<FormState>(() =>
    toFormState(DEFAULT_AQUARIUM_INPUT, '40gal-breeder', decimal),
  );

  const setUnits = (nextUnits: UnitSystem) => {
    setForm((prev) => {
      if (prev.units === nextUnits) return prev;
      return {
        ...prev,
        units: nextUnits,
        length: convertLenField(prev.length, prev.units, nextUnits, decimal),
        width: convertLenField(prev.width, prev.units, nextUnits, decimal),
        height: convertLenField(prev.height, prev.units, nextUnits, decimal),
        diameter: convertLenField(prev.diameter, prev.units, nextUnits, decimal),
        bowDepth: convertLenField(prev.bowDepth, prev.units, nextUnits, decimal),
        headroom: convertLenField(prev.headroom, prev.units, nextUnits, decimal),
        substrateDepth: convertLenField(prev.substrateDepth, prev.units, nextUnits, decimal),
        roomTemp: convertTempField(prev.roomTemp, prev.units, nextUnits, decimal),
        targetTemp: convertTempField(prev.targetTemp, prev.units, nextUnits, decimal),
      };
    });
  };

  const applyPreset = (preset: AquariumPreset) => {
    setForm((prev) => ({
      ...prev,
      shape: preset.shape,
      units: preset.units,
      length: toFieldValue(preset.length, decimal),
      width: toFieldValue(preset.width, decimal),
      height: toFieldValue(preset.height, decimal),
      glassThicknessMm: toFieldValue(preset.glassThicknessMm, decimal),
      headroom: toFieldValue(preset.headroom, decimal),
      substrateDepth: toFieldValue(preset.substrateDepth, decimal),
      roomTemp:
        prev.units === preset.units
          ? prev.roomTemp
          : convertTempField(prev.roomTemp, prev.units, preset.units, decimal),
      targetTemp:
        prev.units === preset.units
          ? prev.targetTemp
          : convertTempField(prev.targetTemp, prev.units, preset.units, decimal),
      activePreset: preset.id,
    }));
  };

  const reset = () => {
    setForm(toFormState(DEFAULT_AQUARIUM_INPUT, '40gal-breeder', decimal));
  };

  const updateField = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value, activePreset: null }));
  };

  const result = calculateAquarium(toAquariumInput(form, decimal));
  const lenUnit = form.units === 'imperial' ? ui.unitIn : ui.unitCm;
  const tempUnit = form.units === 'imperial' ? ui.unitDegF : ui.unitDegC;

  const fmtInt = (value: number) =>
    formatNumber(lang, Math.round(value), { maximumFractionDigits: 0 });
  const fmtOne = (value: number) =>
    formatNumber(lang, value, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const fmtTwo = (value: number) =>
    formatNumber(lang, value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const formatVolumeCompact = (liters: number, usGal: number) =>
    form.units === 'imperial'
      ? `${fmtTwo(usGal)} ${ui.unitUsGal} (${fmtTwo(liters)} ${ui.unitL})`
      : `${fmtTwo(liters)} ${ui.unitL} (${fmtTwo(usGal)} ${ui.unitUsGal})`;

  const data = result.ok ? result.data : null;

  const summaryText = data
    ? [
        ui.summaryTitle,
        `${ui.netVolumeLabel}: ${fmtTwo(data.netVolume.usGal)} ${ui.unitUsGal} / ${fmtTwo(data.netVolume.liters)} ${ui.unitL} / ${fmtTwo(data.netVolume.ukGal)} ${ui.unitUkGal}`,
        `${ui.grossVolumeLabel}: ${fmtTwo(data.grossVolume.usGal)} ${ui.unitUsGal} / ${fmtTwo(data.grossVolume.liters)} ${ui.unitL}`,
        `${ui.rowEmptyGlass}: ${fmtTwo(data.glassWeight.lb)} ${ui.unitLb} (${fmtTwo(data.glassWeight.kg)} ${ui.unitKg})`,
        `${ui.rowWater}: ${fmtTwo(data.waterWeight.lb)} ${ui.unitLb} (${fmtTwo(data.waterWeight.kg)} ${ui.unitKg})`,
        `${ui.rowSubstrate}: ${fmtTwo(data.substrateWeight.lb)} ${ui.unitLb} (${fmtTwo(data.substrateWeight.kg)} ${ui.unitKg})`,
        `${ui.totalWeightLabel}: ${fmtTwo(data.totalWeight.lb)} ${ui.unitLb} (${fmtTwo(data.totalWeight.kg)} ${ui.unitKg})`,
        `${ui.heaterLabel}: ${
          data.heater.recommendedWatts === 0
            ? ui.noHeaterNeeded
            : `${fmtInt(data.heater.recommendedWatts)} ${ui.unitW}`
        }`,
      ].join('\n')
    : '';

  const waterPct = data ? Math.max(0, Math.min(100, data.fillRatio * 100)) : 70;
  const subPct = data ? Math.max(0, Math.min(100, data.substrateRatio * 100)) : 15;
  const headPct = data ? Math.max(0, Math.min(100, data.headroomRatio * 100)) : 15;
  const svgHeight = 96;
  const innerTop = 8;
  const innerBottom = 86;
  const innerH = innerBottom - innerTop;
  const headH = (headPct / 100) * innerH;
  const waterH = (waterPct / 100) * innerH;
  const subH = (subPct / 100) * innerH;

  const waterShare = data && data.totalWeight.kg > 0 ? (data.waterWeight.kg / data.totalWeight.kg) * 100 : 0;
  const glassShare = data && data.totalWeight.kg > 0 ? (data.glassWeight.kg / data.totalWeight.kg) * 100 : 0;
  const subShare = data && data.totalWeight.kg > 0 ? (data.substrateWeight.kg / data.totalWeight.kg) * 100 : 0;

  return (
    <div className="split">
      <div className="stack">
        <h2>{ui.inputsHeading}</h2>

        <div className="stack">
          <span>{ui.presetsLabel}</span>
          <div className="actions" role="group" aria-label={ui.presetsLabel}>
            {AQUARIUM_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="btn"
                aria-pressed={form.activePreset === preset.id}
                onClick={() => applyPreset(preset)}
              >
                {getPresetLabel(preset.id, ui)}
              </button>
            ))}
          </div>
        </div>

        <div className="stack">
          <span>{ui.shapeLabel}</span>
          <div className="actions" role="group" aria-label={ui.shapeLabel}>
            {(['rectangular', 'cube', 'cylinder', 'bowfront'] as const).map((shape) => {
              const label =
                shape === 'rectangular'
                  ? ui.shapeRectangular
                  : shape === 'cube'
                    ? ui.shapeCube
                    : shape === 'cylinder'
                      ? ui.shapeCylinder
                      : ui.shapeBowfront;
              return (
                <button
                  key={shape}
                  type="button"
                  className="btn"
                  aria-pressed={form.shape === shape}
                  onClick={() => updateField('shape', shape)}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="stack">
          <span>{ui.unitsLabel}</span>
          <div className="actions" role="group" aria-label={ui.unitsLabel}>
            <button
              type="button"
              className="btn"
              aria-pressed={form.units === 'imperial'}
              onClick={() => setUnits('imperial')}
            >
              {ui.unitsImperial}
            </button>
            <button
              type="button"
              className="btn"
              aria-pressed={form.units === 'metric'}
              onClick={() => setUnits('metric')}
            >
              {ui.unitsMetric}
            </button>
          </div>
        </div>

        {form.shape === 'cylinder' && (
          <div className="pair">
            <label>
              {`${ui.diameterLabel} (${lenUnit})`}
              <input
                type="text"
                inputMode="decimal"
                value={form.diameter}
                onChange={(e) => updateField('diameter', e.target.value)}
              />
            </label>
            <label>
              {`${ui.heightLabel} (${lenUnit})`}
              <input
                type="text"
                inputMode="decimal"
                value={form.height}
                onChange={(e) => updateField('height', e.target.value)}
              />
            </label>
          </div>
        )}

        {form.shape === 'cube' && (
          <label>
            {`${ui.sideLengthLabel} (${lenUnit})`}
            <input
              type="text"
              inputMode="decimal"
              value={form.length}
              onChange={(e) => updateField('length', e.target.value)}
            />
          </label>
        )}

        {(form.shape === 'rectangular' || form.shape === 'bowfront') && (
          <div className="pair">
            <label>
              {`${ui.lengthLabel} (${lenUnit})`}
              <input
                type="text"
                inputMode="decimal"
                value={form.length}
                onChange={(e) => updateField('length', e.target.value)}
              />
            </label>
            <label>
              {`${form.shape === 'bowfront' ? ui.sideWidthLabel : ui.widthLabel} (${lenUnit})`}
              <input
                type="text"
                inputMode="decimal"
                value={form.width}
                onChange={(e) => updateField('width', e.target.value)}
              />
            </label>
          </div>
        )}

        {(form.shape === 'rectangular' || form.shape === 'bowfront') && (
          <div className="pair">
            <label>
              {`${ui.heightLabel} (${lenUnit})`}
              <input
                type="text"
                inputMode="decimal"
                value={form.height}
                onChange={(e) => updateField('height', e.target.value)}
              />
            </label>
            {form.shape === 'bowfront' ? (
              <label>
                {`${ui.bowDepthLabel} (${lenUnit})`}
                <input
                  type="text"
                  inputMode="decimal"
                  value={form.bowDepth}
                  onChange={(e) => updateField('bowDepth', e.target.value)}
                />
              </label>
            ) : (
              <label>
                {ui.glassThicknessLabel}
                <input
                  type="text"
                  inputMode="decimal"
                  value={form.glassThicknessMm}
                  onChange={(e) => updateField('glassThicknessMm', e.target.value)}
                />
              </label>
            )}
          </div>
        )}

        {(form.shape === 'bowfront' || form.shape === 'cube' || form.shape === 'cylinder') && (
          <label>
            {ui.glassThicknessLabel}
            <input
              type="text"
              inputMode="decimal"
              value={form.glassThicknessMm}
              onChange={(e) => updateField('glassThicknessMm', e.target.value)}
            />
          </label>
        )}

        {form.shape === 'bowfront' && <p className="meta">{ui.bowfrontNote}</p>}

        <div className="pair">
          <label>
            {`${ui.headroomLabel} (${lenUnit})`}
            <input
              type="text"
              inputMode="decimal"
              value={form.headroom}
              onChange={(e) => updateField('headroom', e.target.value)}
            />
          </label>
          <label>
            {`${ui.substrateLabel} (${lenUnit})`}
            <input
              type="text"
              inputMode="decimal"
              value={form.substrateDepth}
              onChange={(e) => updateField('substrateDepth', e.target.value)}
            />
          </label>
        </div>

        <label>
          {ui.waterTypeLabel}
          <select
            value={form.waterType}
            onChange={(e) => updateField('waterType', e.target.value as WaterType)}
          >
            <option value="freshwater">{ui.waterFresh}</option>
            <option value="saltwater">{ui.waterSalt}</option>
          </select>
        </label>

        <div className="pair">
          <label>
            {`${ui.roomTempLabel} (${tempUnit})`}
            <input
              type="text"
              value={form.roomTemp}
              onChange={(e) => updateField('roomTemp', e.target.value)}
            />
          </label>
          <label>
            {`${ui.targetTempLabel} (${tempUnit})`}
            <input
              type="text"
              value={form.targetTemp}
              onChange={(e) => updateField('targetTemp', e.target.value)}
            />
          </label>
        </div>

        <div className="actions">
          <button type="button" className="btn" onClick={reset}>
            {ui.resetDefaults}
          </button>
        </div>
      </div>

      <div className="panel stack">
        <h2>{ui.resultsHeading}</h2>

        {!result.ok ? (
          <p role="alert">{getErrorMessage(result.error, ui)}</p>
        ) : (
          <div className="stack" aria-live="polite">
            <div className="stack">
              <span>{ui.netVolumeLabel}</span>
              <span className="stat" dir="ltr">
                {form.units === 'imperial'
                  ? `${fmtTwo(result.data.netVolume.usGal)} ${ui.unitUsGal}`
                  : `${fmtTwo(result.data.netVolume.liters)} ${ui.unitL}`}
              </span>
              <span className="meta" dir="ltr">
                {form.units === 'imperial'
                  ? `${fmtTwo(result.data.netVolume.liters)} ${ui.unitL} · ${fmtTwo(result.data.netVolume.ukGal)} ${ui.unitUkGal}`
                  : `${fmtTwo(result.data.netVolume.usGal)} ${ui.unitUsGal} · ${fmtTwo(result.data.netVolume.ukGal)} ${ui.unitUkGal}`}
              </span>
            </div>

            <div className="pair">
              <div className="stack">
                <span>{ui.totalWeightLabel}</span>
                <span className="stat" dir="ltr">
                  {form.units === 'imperial'
                    ? `${fmtOne(result.data.totalWeight.lb)} ${ui.unitLb}`
                    : `${fmtOne(result.data.totalWeight.kg)} ${ui.unitKg}`}
                </span>
                <span className="meta" dir="ltr">
                  {form.units === 'imperial'
                    ? `${fmtOne(result.data.totalWeight.kg)} ${ui.unitKg}`
                    : `${fmtOne(result.data.totalWeight.lb)} ${ui.unitLb}`}
                </span>
              </div>
              <div className="stack">
                <span>{ui.heaterLabel}</span>
                <span className="stat" dir="ltr">
                  {result.data.heater.recommendedWatts === 0
                    ? `0 ${ui.unitW}`
                    : result.data.heater.exceedsSingleMax
                      ? `${result.data.heater.splitHeaterCount}×${fmtInt(result.data.heater.splitHeaterWatts)} ${ui.unitW}`
                      : `${fmtInt(result.data.heater.recommendedWatts)} ${ui.unitW}`}
                </span>
                <span className="meta" dir="ltr">
                  {result.data.heater.recommendedWatts === 0
                    ? ui.noHeaterNeeded
                    : `${ui.tempDeltaLabel}: ${fmtOne(result.data.heater.deltaTC)}${ui.unitDegC} (${fmtOne(result.data.heater.deltaTF)}${ui.unitDegF}) · ${fmtOne(result.data.heater.rawWatts)} ${ui.unitW}`}
                </span>
              </div>
            </div>

            <div className="stack">
              <svg
                viewBox={`0 0 240 ${svgHeight}`}
                width="100%"
                height={svgHeight}
                aria-hidden="true"
                style={{ maxWidth: '320px' }}
              >
                <rect
                  x="16"
                  y="4"
                  width="208"
                  height="86"
                  rx="2"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="4"
                  opacity="0.7"
                />
                <rect
                  x="20"
                  y={innerTop}
                  width="200"
                  height={headH}
                  fill="currentColor"
                  opacity="0.06"
                />
                <rect
                  x="20"
                  y={innerTop + headH}
                  width="200"
                  height={waterH}
                  fill="#0ea5e9"
                  opacity="0.45"
                />
                <rect
                  x="20"
                  y={innerTop + headH + waterH}
                  width="200"
                  height={subH}
                  fill="#92400e"
                  opacity="0.55"
                />
              </svg>
              <span className="meta">{ui.diagramCaption}</span>
            </div>

            {result.data.heater.exceedsSingleMax && (
              <p className="meta" role="note">
                <strong>{ui.singleExceedsMaxNote}</strong>
              </p>
            )}

            {result.data.heater.splitRecommended && (
              <p className="meta" role="note">
                <strong>{ui.splitHeaterTip}:</strong>{' '}
                {formatTemplate(ui.splitHeaterFormat, {
                  count: result.data.heater.splitHeaterCount,
                  watts: fmtInt(result.data.heater.splitHeaterWatts),
                })}
              </p>
            )}

            <p className="meta">{ui.heaterFormulaNote}</p>

            <h3>{ui.volumeBreakdownHeading}</h3>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colComponent}</th>
                    <th>{ui.colVolume}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>{ui.grossVolumeLabel}</td>
                    <td dir="ltr">
                      {formatVolumeCompact(
                        result.data.grossVolume.liters,
                        result.data.grossVolume.usGal,
                      )}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.glassDispLabel}</td>
                    <td dir="ltr">
                      {`-${formatVolumeCompact(
                        result.data.glassDisplacement.liters,
                        result.data.glassDisplacement.usGal,
                      )}`}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.headroomLossLabel}</td>
                    <td dir="ltr">
                      {`-${formatVolumeCompact(
                        result.data.headroomLoss.liters,
                        result.data.headroomLoss.usGal,
                      )}`}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.substrateDispLabel}</td>
                    <td dir="ltr">
                      {`-${formatVolumeCompact(
                        result.data.substrateDisplacement.liters,
                        result.data.substrateDisplacement.usGal,
                      )}`}
                    </td>
                  </tr>
                  <tr>
                    <td>
                      <strong>{ui.netVolumeLabel}</strong>
                    </td>
                    <td dir="ltr">
                      <strong>
                        {formatVolumeCompact(
                          result.data.netVolume.liters,
                          result.data.netVolume.usGal,
                        )}
                      </strong>
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.waterDepthLabel}</td>
                    <td dir="ltr">
                      {form.units === 'imperial'
                        ? `${fmtTwo(result.data.waterDepthCm / CM_PER_INCH)} ${ui.unitIn} (${fmtOne(result.data.waterDepthCm)} ${ui.unitCm})`
                        : `${fmtOne(result.data.waterDepthCm)} ${ui.unitCm} (${fmtTwo(result.data.waterDepthCm / CM_PER_INCH)} ${ui.unitIn})`}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <h3>{ui.weightBreakdownHeading}</h3>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colComponent}</th>
                    <th>{ui.colKg}</th>
                    <th>{ui.colLb}</th>
                    <th>{ui.colShare}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>{ui.rowEmptyGlass}</td>
                    <td dir="ltr">{fmtTwo(result.data.glassWeight.kg)}</td>
                    <td dir="ltr">{fmtTwo(result.data.glassWeight.lb)}</td>
                    <td dir="ltr">{`${fmtOne(glassShare)}%`}</td>
                  </tr>
                  <tr>
                    <td>{ui.rowWater}</td>
                    <td dir="ltr">{fmtTwo(result.data.waterWeight.kg)}</td>
                    <td dir="ltr">{fmtTwo(result.data.waterWeight.lb)}</td>
                    <td dir="ltr">{`${fmtOne(waterShare)}%`}</td>
                  </tr>
                  <tr>
                    <td>{ui.rowSubstrate}</td>
                    <td dir="ltr">{fmtTwo(result.data.substrateWeight.kg)}</td>
                    <td dir="ltr">{fmtTwo(result.data.substrateWeight.lb)}</td>
                    <td dir="ltr">{`${fmtOne(subShare)}%`}</td>
                  </tr>
                  <tr>
                    <td>
                      <strong>{ui.rowTotal}</strong>
                    </td>
                    <td dir="ltr">
                      <strong>{fmtTwo(result.data.totalWeight.kg)}</strong>
                    </td>
                    <td dir="ltr">
                      <strong>{fmtTwo(result.data.totalWeight.lb)}</strong>
                    </td>
                    <td dir="ltr">
                      <strong>{`${fmtOne(100)}%`}</strong>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="stack">
              <div className="row">
                <span>{ui.footprintLabel}</span>
                <strong dir="ltr">
                  {form.units === 'imperial'
                    ? `${fmtTwo(result.data.footprintAreaSqIn / SQ_IN_PER_SQ_FT)} ${ui.unitSqFt} (${fmtTwo(result.data.footprintAreaCm2 / SQ_CM_PER_SQ_M)} ${ui.unitSqM})`
                    : `${fmtTwo(result.data.footprintAreaCm2 / SQ_CM_PER_SQ_M)} ${ui.unitSqM} (${fmtTwo(result.data.footprintAreaSqIn / SQ_IN_PER_SQ_FT)} ${ui.unitSqFt})`}
                </strong>
              </div>
              <div className="row">
                <span>{ui.floorLoadLabel}</span>
                <strong dir="ltr">
                  {form.units === 'imperial'
                    ? `${fmtOne(result.data.floorLoadLbPerSqFt)} ${ui.unitLbPerSqFt} (${fmtOne(result.data.floorLoadKgPerM2)} ${ui.unitKgPerM2})`
                    : `${fmtOne(result.data.floorLoadKgPerM2)} ${ui.unitKgPerM2} (${fmtOne(result.data.floorLoadLbPerSqFt)} ${ui.unitLbPerSqFt})`}
                </strong>
              </div>
            </div>

            <div className="output">
              <strong>{ui.safetyTitle}</strong>
              <p>{ui.safetyNote}</p>
            </div>

            <div className="actions">
              <Copy common={common} text={summaryText}>
                {ui.copySummaryLabel}
              </Copy>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
