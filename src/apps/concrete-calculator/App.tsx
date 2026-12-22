import { useState } from 'react';
import { Copy, Download, Range } from '../../components/Controls';
import { csvLayoutFor, formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  BAG_YIELD_25KG_M3,
  BAG_YIELD_40LB_CUFT,
  BAG_YIELD_60LB_CUFT,
  BAG_YIELD_80LB_CUFT,
  buildConcreteCsv,
  calculateConcrete,
  convertDimension,
  DEFAULT_CONCRETE_INPUT,
  type ConcreteInput,
  type ConcreteShape,
  type UnitSystem,
} from './concrete';

type FormState = {
  shape: ConcreteShape;
  units: UnitSystem;
  length: string;
  width: string;
  /** Footing width is in inches or cm, so it is kept apart from the slab width in ft or m. */
  footingWidth: string;
  thickness: string;
  diameter: string;
  height: string;
  quantity: string;
  wastePct: number;
};

const METERS_PER_FOOT = 0.3048;
const CM_PER_INCH = 2.54;

function toFormState(input: ConcreteInput): FormState {
  return {
    shape: input.shape,
    units: input.units,
    length: String(input.length),
    width: String(input.width),
    footingWidth: String(input.width),
    thickness: String(input.thickness),
    diameter: String(input.diameter),
    height: String(input.height),
    quantity: String(input.quantity),
    wastePct: input.wastePct,
  };
}

function parseField(raw: string): number {
  return raw.trim() === '' ? Number.NaN : Number(raw);
}

function toConcreteInput(form: FormState): ConcreteInput {
  return {
    shape: form.shape,
    units: form.units,
    length: parseField(form.length),
    width: parseField(form.shape === 'footing' ? form.footingWidth : form.width),
    thickness: parseField(form.thickness),
    diameter: parseField(form.diameter),
    height: parseField(form.height),
    quantity: parseField(form.quantity),
    wastePct: form.wastePct,
  };
}

export default function App({ lang, ui, common }: AppProps) {
  const [form, setForm] = useState<FormState>(() => toFormState(DEFAULT_CONCRETE_INPUT));

  const updateField =
    (field: 'length' | 'width' | 'footingWidth' | 'thickness' | 'diameter' | 'height' | 'quantity') =>
    (value: string) => {
      setForm((prev) => ({ ...prev, [field]: value }));
    };

  const setShape = (shape: ConcreteShape) => {
    setForm((prev) => ({ ...prev, shape }));
  };

  const setUnits = (nextUnits: UnitSystem) => {
    setForm((prev) => {
      if (prev.units === nextUnits) return prev;
      const lenFactor = nextUnits === 'metric' ? METERS_PER_FOOT : 1 / METERS_PER_FOOT;
      const smallFactor = nextUnits === 'metric' ? CM_PER_INCH : 1 / CM_PER_INCH;

      return {
        ...prev,
        units: nextUnits,
        length: convertDimension(prev.length, lenFactor),
        width: convertDimension(prev.width, lenFactor),
        footingWidth: convertDimension(prev.footingWidth, smallFactor),
        thickness: convertDimension(prev.thickness, smallFactor),
        diameter: convertDimension(prev.diameter, smallFactor),
        height: convertDimension(prev.height, lenFactor),
      };
    });
  };

  const reset = () => {
    setForm(toFormState(DEFAULT_CONCRETE_INPUT));
  };

  const parsedInput = toConcreteInput(form);
  const result = calculateConcrete(parsedInput);
  const csv = result ? buildConcreteCsv(result, ui, csvLayoutFor(lang)) : '';

  const lenUnit = form.units === 'imperial' ? ui.unitFt : ui.unitM;
  const smallUnit = form.units === 'imperial' ? ui.unitIn : ui.unitCm;

  const formatStat = (value: number) =>
    formatNumber(lang, value, { minimumFractionDigits: 2, maximumFractionDigits: 3 });

  const formatVol = (value: number) =>
    formatNumber(lang, value, { minimumFractionDigits: 2, maximumFractionDigits: 4 });

  const formatWeight = (value: number) =>
    formatNumber(lang, value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const formatInt = (value: number) =>
    formatNumber(lang, value, { maximumFractionDigits: 0 });

  const formatYieldCuFt = (value: number) =>
    `${formatNumber(lang, value, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${ui.unitCuFt}`;

  const formatYieldM3 = (value: number) =>
    `${formatNumber(lang, value, { minimumFractionDigits: 4, maximumFractionDigits: 4 })} ${ui.unitCuM}`;

  const bagRows = result
    ? [
        {
          key: '40lb',
          name: ui.bag40lbName,
          yieldLabel: formatYieldCuFt(BAG_YIELD_40LB_CUFT),
          count: result.bags40lb,
        },
        {
          key: '60lb',
          name: ui.bag60lbName,
          yieldLabel: formatYieldCuFt(BAG_YIELD_60LB_CUFT),
          count: result.bags60lb,
        },
        {
          key: '80lb',
          name: ui.bag80lbName,
          yieldLabel: formatYieldCuFt(BAG_YIELD_80LB_CUFT),
          count: result.bags80lb,
        },
        {
          key: '25kg',
          name: ui.bag25kgName,
          yieldLabel: formatYieldM3(BAG_YIELD_25KG_M3),
          count: result.bags25kg,
        },
      ]
    : [];

  return (
    <div className="split">
      <div className="stack">
        <h2>{ui.dimensionsSection}</h2>

        <div className="stack">
          <span>{ui.shapeLabel}</span>
          <div className="actions" role="group" aria-label={ui.shapeLabel}>
            <button
              type="button"
              className="btn"
              aria-pressed={form.shape === 'slab'}
              onClick={() => setShape('slab')}
            >
              {ui.shapeSlab}
            </button>
            <button
              type="button"
              className="btn"
              aria-pressed={form.shape === 'column'}
              onClick={() => setShape('column')}
            >
              {ui.shapeColumn}
            </button>
            <button
              type="button"
              className="btn"
              aria-pressed={form.shape === 'footing'}
              onClick={() => setShape('footing')}
            >
              {ui.shapeFooting}
            </button>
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

        {form.shape === 'column' ? (
          <>
            <div className="pair">
              <label>
                {`${ui.diameterLabel} (${smallUnit})`}
                <input
                  type="number"
                  min={0.01}
                  max={100000}
                  step="any"
                  value={form.diameter}
                  onChange={(e) => updateField('diameter')(e.target.value)}
                />
              </label>
              <label>
                {`${ui.heightLabel} (${lenUnit})`}
                <input
                  type="number"
                  min={0.01}
                  max={100000}
                  step="any"
                  value={form.height}
                  onChange={(e) => updateField('height')(e.target.value)}
                />
              </label>
            </div>
            <label>
              {ui.quantity}
              <input
                type="number"
                min={1}
                max={1000}
                step={1}
                value={form.quantity}
                onChange={(e) => updateField('quantity')(e.target.value)}
              />
            </label>
          </>
        ) : (
          <>
            <div className="pair">
              <label>
                {`${ui.lengthLabel} (${lenUnit})`}
                <input
                  type="number"
                  min={0.01}
                  max={100000}
                  step="any"
                  value={form.length}
                  onChange={(e) => updateField('length')(e.target.value)}
                />
              </label>
              <label>
                {`${ui.widthLabel} (${form.shape === 'footing' ? smallUnit : lenUnit})`}
                <input
                  type="number"
                  min={0.01}
                  max={100000}
                  step="any"
                  value={form.shape === 'footing' ? form.footingWidth : form.width}
                  onChange={(e) =>
                    updateField(form.shape === 'footing' ? 'footingWidth' : 'width')(e.target.value)
                  }
                />
              </label>
            </div>
            <div className="pair">
              <label>
                {`${form.shape === 'footing' ? ui.depthLabel : ui.thicknessLabel} (${smallUnit})`}
                <input
                  type="number"
                  min={0.01}
                  max={100000}
                  step="any"
                  value={form.thickness}
                  onChange={(e) => updateField('thickness')(e.target.value)}
                />
              </label>
              <label>
                {ui.quantity}
                <input
                  type="number"
                  min={1}
                  max={1000}
                  step={1}
                  value={form.quantity}
                  onChange={(e) => updateField('quantity')(e.target.value)}
                />
              </label>
            </div>
          </>
        )}

        <Range
          label={ui.wasteFactor}
          value={form.wastePct}
          min={0}
          max={30}
          step={1}
          unit="%"
          onChange={(wastePct) => setForm((prev) => ({ ...prev, wastePct }))}
        />

        <div className="actions">
          <button type="button" className="btn" onClick={reset}>
            {ui.resetDefaults}
          </button>
        </div>
      </div>

      <div className="panel stack">
        <h2>{ui.estimateSummary}</h2>

        {result ? (
          <div className="stack" aria-live="polite">
            <div className="stack">
              <span>{ui.totalVolumePrimary}</span>
              <span className="stat" dir="ltr">
                {form.units === 'imperial'
                  ? `${formatStat(result.totalCubicYards)} ${ui.unitCuYd}`
                  : `${formatStat(result.totalCubicMeters)} ${ui.unitCuM}`}
              </span>
            </div>

            <h3>{ui.volumeBreakdown}</h3>
            <div className="stack">
              <div className="row">
                <span>{ui.netCubicYards}</span>
                <strong dir="ltr">{`${formatVol(result.netCubicYards)} ${ui.unitCuYd}`}</strong>
              </div>
              <div className="row">
                <span>{ui.netCubicFeet}</span>
                <strong dir="ltr">{`${formatVol(result.netCubicFeet)} ${ui.unitCuFt}`}</strong>
              </div>
              <div className="row">
                <span>{ui.netCubicMeters}</span>
                <strong dir="ltr">{`${formatVol(result.netCubicMeters)} ${ui.unitCuM}`}</strong>
              </div>
              <div className="row">
                <span>{ui.totalCubicYards}</span>
                <strong dir="ltr">{`${formatVol(result.totalCubicYards)} ${ui.unitCuYd}`}</strong>
              </div>
              <div className="row">
                <span>{ui.totalCubicFeet}</span>
                <strong dir="ltr">{`${formatVol(result.totalCubicFeet)} ${ui.unitCuFt}`}</strong>
              </div>
              <div className="row">
                <span>{ui.totalCubicMeters}</span>
                <strong dir="ltr">{`${formatVol(result.totalCubicMeters)} ${ui.unitCuM}`}</strong>
              </div>
              <div className="row">
                <span>{ui.dryWeightLabel}</span>
                <strong dir="ltr">
                  {`${formatWeight(result.weightLb)} ${ui.unitLb} · ${formatWeight(result.weightKg)} ${ui.unitKg}`}
                </strong>
              </div>
            </div>

            <h3>{ui.bagTableTitle}</h3>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.bagSizeHeader}</th>
                    <th>{ui.bagYieldHeader}</th>
                    <th>{ui.bagsNeededHeader}</th>
                  </tr>
                </thead>
                <tbody>
                  {bagRows.map((row) => (
                    <tr key={row.key}>
                      <td>{row.name}</td>
                      <td dir="ltr">{row.yieldLabel}</td>
                      <td dir="ltr">
                        <strong>{`${formatInt(row.count)} ${ui.unitBags}`}</strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="actions">
              <Copy common={common} text={csv} />
              <Download
                common={common}
                text={'\ufeff' + csv}
                name="concrete-estimate.csv"
                type="text/csv"
              />
            </div>
          </div>
        ) : (
          <p role="alert">{ui.errorInvalid}</p>
        )}
      </div>
    </div>
  );
}
