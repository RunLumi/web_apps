import { useId, useState } from 'react';
import { Copy } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  calculateBtu,
  convertDimension,
  DEFAULT_BTU_INPUT,
  invalidBtuFields,
  MAX_OCCUPANTS,
  METERS_PER_FOOT,
  parseDimension,
  type DecimalSeparator,
  type BtuField,
  type BtuInput,
  type Insulation,
  type SunExposure,
  type UnitSystem,
} from './btu';

type FormState = {
  units: UnitSystem;
  length: string;
  width: string;
  ceilingHeight: string;
  sun: SunExposure;
  occupants: string;
  isKitchen: boolean;
  insulation: Insulation;
};

function toFormState(input: BtuInput): FormState {
  return {
    units: input.units,
    length: String(input.length),
    width: String(input.width),
    ceilingHeight: String(input.ceilingHeight),
    sun: input.sun,
    occupants: String(input.occupants),
    isKitchen: input.isKitchen,
    insulation: input.insulation,
  };
}

function parseField(raw: string): number {
  return raw.trim() === '' ? Number.NaN : Number(raw);
}

function toBtuInput(form: FormState, decimal: DecimalSeparator): BtuInput {
  return {
    units: form.units,
    length: parseDimension(form.length, decimal),
    width: parseDimension(form.width, decimal),
    ceilingHeight: parseDimension(form.ceilingHeight, decimal),
    sun: form.sun,
    occupants: parseField(form.occupants),
    isKitchen: form.isKitchen,
    insulation: form.insulation,
  };
}

export default function App({ lang, ui, common }: AppProps) {
  const [form, setForm] = useState<FormState>(() => toFormState(DEFAULT_BTU_INPUT));
  const errorId = useId();
  const decimal: DecimalSeparator = formatNumber(lang, 1.5).includes(',') ? ',' : '.';

  const setUnits = (nextUnits: UnitSystem) => {
    setForm((prev) => {
      if (prev.units === nextUnits) return prev;
      const factor = nextUnits === 'metric' ? METERS_PER_FOOT : 1 / METERS_PER_FOOT;
      return {
        ...prev,
        units: nextUnits,
        length: convertDimension(prev.length, factor, decimal),
        width: convertDimension(prev.width, factor, decimal),
        ceilingHeight: convertDimension(prev.ceilingHeight, factor, decimal),
      };
    });
  };

  const reset = () => {
    setForm(toFormState(DEFAULT_BTU_INPUT));
  };

  const input = toBtuInput(form, decimal);
  const result = calculateBtu(input);
  const invalidFields = invalidBtuFields(input);
  const fieldState = (field: BtuField) => ({
    'aria-invalid': invalidFields.includes(field),
    'aria-describedby': invalidFields.includes(field) ? errorId : undefined,
  });
  const lenUnit = form.units === 'imperial' ? ui.unitFt : ui.unitM;

  const fmtInt = (value: number) =>
    formatNumber(lang, Math.round(value), { maximumFractionDigits: 0 });
  const fmtSignedBtu = (value: number) => {
    const rounded = Math.round(value);
    const sign = rounded > 0 ? '+' : '';
    return `${sign}${formatNumber(lang, rounded, { maximumFractionDigits: 0 })} ${ui.unitBtu}`;
  };
  const fmtOne = (value: number) =>
    formatNumber(lang, value, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const fmtTwo = (value: number) =>
    formatNumber(lang, value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const heightAdjBtu = result ? result.baseBtu * (result.heightFactor - 1) : 0;

  const summaryText = result
    ? [
        ui.summaryTitle,
        `${ui.roomAreaLabel}: ${fmtInt(result.areaSqFt)} ${ui.unitSqFt} (${fmtOne(result.areaSqM)} ${ui.unitSqM})`,
        `${ui.recommendedLabel}: ${fmtInt(result.recommendedBtu)} ${ui.unitBtu}`,
        `${ui.exactBtuLabel}: ${fmtInt(result.totalBtu)} ${ui.unitBtu}`,
        `${ui.kwCoolingLabel}: ${fmtTwo(result.kwCooling)} ${ui.unitKw}`,
        `${ui.tonsCoolingLabel}: ${fmtTwo(result.tonsCooling)} ${ui.unitTons}`,
        `${ui.hpApproxLabel}: ~${fmtTwo(result.hpApprox)} ${ui.unitHp}`,
      ].join('\n')
    : '';

  return (
    <div className="split">
      <div className="stack">
        <h2>{ui.inputsHeading}</h2>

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

        <div className="pair">
          <label>
            {`${ui.lengthLabel} (${lenUnit})`}
            <input
              type="text"
              inputMode="decimal"
              {...fieldState('length')}
              value={form.length}
              onChange={(e) => setForm((prev) => ({ ...prev, length: e.target.value }))}
            />
          </label>
          <label>
            {`${ui.widthLabel} (${lenUnit})`}
            <input
              type="text"
              inputMode="decimal"
              {...fieldState('width')}
              value={form.width}
              onChange={(e) => setForm((prev) => ({ ...prev, width: e.target.value }))}
            />
          </label>
        </div>

        <div className="pair">
          <label>
            {`${ui.ceilingHeightLabel} (${lenUnit})`}
            <input
              type="text"
              inputMode="decimal"
              {...fieldState('ceilingHeight')}
              value={form.ceilingHeight}
              onChange={(e) => setForm((prev) => ({ ...prev, ceilingHeight: e.target.value }))}
            />
          </label>
          <label>
            {ui.occupantsLabel}
            <input
              type="number"
              min={1}
              max={MAX_OCCUPANTS}
              step={1}
              {...fieldState('occupants')}
              value={form.occupants}
              onChange={(e) => setForm((prev) => ({ ...prev, occupants: e.target.value }))}
            />
          </label>
        </div>

        <label>
          {ui.sunLabel}
          <select
            value={form.sun}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, sun: e.target.value as SunExposure }))
            }
          >
            <option value="shaded">{ui.sunShaded}</option>
            <option value="average">{ui.sunAverage}</option>
            <option value="sunny">{ui.sunSunny}</option>
          </select>
        </label>

        <label>
          {ui.insulationLabel}
          <select
            value={form.insulation}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, insulation: e.target.value as Insulation }))
            }
          >
            <option value="good">{ui.insulationGood}</option>
            <option value="average">{ui.insulationAverage}</option>
            <option value="poor">{ui.insulationPoor}</option>
          </select>
        </label>

        <label className="row">
          <span>{ui.kitchenLabel}</span>
          <input
            type="checkbox"
            checked={form.isKitchen}
            onChange={(e) => setForm((prev) => ({ ...prev, isKitchen: e.target.checked }))}
          />
        </label>

        <div className="actions">
          <button type="button" className="btn" onClick={reset}>
            {ui.resetDefaults}
          </button>
        </div>
      </div>

      <div className="panel stack">
        <h2>{ui.resultsHeading}</h2>

        {result ? (
          <div className="stack">
            <div className="stack">
              <span>{ui.recommendedLabel}</span>
              <span className="stat" dir="ltr" aria-live="polite">
                {`${fmtInt(result.recommendedBtu)} ${ui.unitBtu}`}
              </span>
              <span className="meta">{ui.standardSizeNote}</span>
            </div>

            <div className="stack">
              <div className="row">
                <span>{ui.roomAreaLabel}</span>
                <strong dir="ltr">
                  {`${fmtInt(result.areaSqFt)} ${ui.unitSqFt} (${fmtOne(result.areaSqM)} ${ui.unitSqM})`}
                </strong>
              </div>
              <div className="row">
                <span>{ui.exactBtuLabel}</span>
                <strong dir="ltr">{`${fmtInt(result.totalBtu)} ${ui.unitBtu}`}</strong>
              </div>
              <div className="row">
                <span>{ui.kwCoolingLabel}</span>
                <strong dir="ltr">{`${fmtTwo(result.kwCooling)} ${ui.unitKw}`}</strong>
              </div>
              <div className="row">
                <span>{ui.tonsCoolingLabel}</span>
                <strong dir="ltr">{`${fmtTwo(result.tonsCooling)} ${ui.unitTons}`}</strong>
              </div>
              <div className="row">
                <span>{ui.hpApproxLabel}</span>
                <strong dir="ltr">{`~${fmtTwo(result.hpApprox)} ${ui.unitHp}`}</strong>
              </div>
            </div>

            <h3>{ui.breakdownHeading}</h3>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th scope="col">{ui.colFactor}</th>
                    <th scope="col">{ui.colAdjustment}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>{ui.rowBaseBtu}</td>
                    <td dir="ltr">{`${fmtInt(result.baseBtu)} ${ui.unitBtu}`}</td>
                  </tr>
                  <tr>
                    <td>
                      {result.heightFactor > 1
                        ? `${ui.rowHeightAdj} (×${fmtTwo(result.heightFactor)})`
                        : `${ui.rowHeightAdj} — ${ui.ceilingNoteStandard}`}
                    </td>
                    <td dir="ltr">{fmtSignedBtu(heightAdjBtu)}</td>
                  </tr>
                  <tr>
                    <td>{ui.rowSunAdj}</td>
                    <td dir="ltr">{fmtSignedBtu(result.sunAdjBtu)}</td>
                  </tr>
                  <tr>
                    <td>{ui.rowOccupantsAdj}</td>
                    <td dir="ltr">{fmtSignedBtu(result.occupantAdjBtu)}</td>
                  </tr>
                  <tr>
                    <td>{ui.rowKitchenAdj}</td>
                    <td dir="ltr">{fmtSignedBtu(result.kitchenAdjBtu)}</td>
                  </tr>
                  <tr>
                    <td>{ui.rowInsulationAdj}</td>
                    <td dir="ltr">{fmtSignedBtu(result.insulationAdjBtu)}</td>
                  </tr>
                  <tr>
                    <td>
                      <strong>{ui.rowTotalBtu}</strong>
                    </td>
                    <td dir="ltr">
                      <strong>{`${fmtInt(result.totalBtu)} ${ui.unitBtu}`}</strong>
                    </td>
                  </tr>
                  <tr>
                    <td>
                      <strong>{ui.rowRecommendedBtu}</strong>
                    </td>
                    <td dir="ltr">
                      <strong>{`${fmtInt(result.recommendedBtu)} ${ui.unitBtu}`}</strong>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="actions">
              <Copy common={common} text={summaryText}>
                {ui.copySummaryLabel}
              </Copy>
            </div>
          </div>
        ) : (
          <p role="alert" id={errorId}>
            {ui.errorInvalid}
          </p>
        )}
      </div>
    </div>
  );
}
