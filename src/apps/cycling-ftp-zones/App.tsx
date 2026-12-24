import { useId, useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import { csvLayoutFor, formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  calculateFtpZones,
  DEFAULT_FTP_INPUT,
  formatPctRange,
  fromKg,
  MAX_POWER_W,
  MIN_POWER_W,
  toKg,
  VISUAL_MAX_PCT,
  weightBounds,
  zonesToCsv,
  type FitnessCategory,
  type FtpErrorCode,
  type FtpInput,
  type FtpMode,
  type PowerZone,
  type WeightUnit,
  type ZoneId,
} from './ftp';

type FormState = {
  mode: FtpMode;
  power: string;
  weight: string;
  weightUnit: WeightUnit;
};

const MODES: readonly FtpMode[] = ['direct', 'test20', 'ramp', 'test8'];

function toFormState(input: FtpInput): FormState {
  return {
    mode: input.mode,
    power: String(input.power),
    weight: String(input.weight),
    weightUnit: input.weightUnit,
  };
}

function parseField(raw: string): number {
  const trimmed = raw.trim();
  if (trimmed === '') return Number.NaN;
  return Number(trimmed);
}

function roundOne(value: number): number {
  return Math.round(value * 10) / 10;
}

export default function App({ lang, ui, common }: AppProps) {
  const [form, setForm] = useState<FormState>(() => toFormState(DEFAULT_FTP_INPUT));
  const errorId = useId();

  const setWeightUnit = (nextUnit: WeightUnit) => {
    setForm((prev) => {
      if (prev.weightUnit === nextUnit) return prev;
      const num = parseField(prev.weight);
      if (!Number.isFinite(num) || num <= 0) {
        return { ...prev, weightUnit: nextUnit };
      }
      const kg = toKg(num, prev.weightUnit);
      const converted = roundOne(fromKg(kg, nextUnit));
      return {
        ...prev,
        weightUnit: nextUnit,
        weight: String(converted),
      };
    });
  };

  const reset = () => {
    setForm(toFormState(DEFAULT_FTP_INPUT));
  };

  const calc = calculateFtpZones({
    mode: form.mode,
    power: parseField(form.power),
    weight: parseField(form.weight),
    weightUnit: form.weightUnit,
  });

  const powerInvalid = !calc.ok && (calc.error === 'power_required' || calc.error === 'power_range');
  const weightInvalid = !calc.ok && (calc.error === 'weight_required' || calc.error === 'weight_range');

  const modeLabels: Record<FtpMode, string> = {
    direct: ui.modeDirect,
    test20: ui.modeTest20,
    ramp: ui.modeRamp,
    test8: ui.modeTest8,
  };

  const powerLabels: Record<FtpMode, string> = {
    direct: ui.powerLabelDirect,
    test20: ui.powerLabelTest20,
    ramp: ui.powerLabelRamp,
    test8: ui.powerLabelTest8,
  };

  const formulaHints: Record<FtpMode, string> = {
    direct: ui.formulaHintDirect,
    test20: ui.formulaHintTest20,
    ramp: ui.formulaHintRamp,
    test8: ui.formulaHintTest8,
  };

  const categoryLabels: Record<FitnessCategory, string> = {
    novice: ui.catNovice,
    fair: ui.catFair,
    moderate: ui.catModerate,
    good: ui.catGood,
    veryGood: ui.catVeryGood,
    exceptional: ui.catExceptional,
  };

  const zoneNames: Record<ZoneId, string> = {
    z1: ui.zoneZ1Name,
    z2: ui.zoneZ2Name,
    z3: ui.zoneZ3Name,
    z4: ui.zoneZ4Name,
    z5: ui.zoneZ5Name,
    z6: ui.zoneZ6Name,
    z7: ui.zoneZ7Name,
  };

  const errorMessages: Record<FtpErrorCode, string> = {
    power_required: ui.errorPowerRequired,
    power_range: ui.errorPowerRange,
    weight_required: ui.errorWeightRequired,
    weight_range: ui.errorWeightRange,
  };

  const fmtInt = (value: number) => formatNumber(lang, Math.round(value), { maximumFractionDigits: 0 });

  const fmtTwo = (value: number) =>
    formatNumber(lang, value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const fmtZoneWatts = (zone: PowerZone) => {
    if (zone.minPct === 0 && zone.maxWatts !== null) {
      return `≤ ${fmtInt(zone.maxWatts)} ${ui.unitW}`;
    }
    if (zone.maxWatts === null) {
      return `> ${fmtInt(zone.minWatts)} ${ui.unitW}`;
    }
    return `${fmtInt(zone.minWatts)}–${fmtInt(zone.maxWatts)} ${ui.unitW}`;
  };

  const fmtZoneWkg = (zone: PowerZone) => {
    if (zone.minPct === 0 && zone.maxWkg !== null) {
      return `≤ ${fmtTwo(zone.maxWkg)}`;
    }
    if (zone.maxWkg === null) {
      return `> ${fmtTwo(zone.minWkg)}`;
    }
    return `${fmtTwo(zone.minWkg)}–${fmtTwo(zone.maxWkg)}`;
  };

  const { min: minWeightBound, max: maxWeightBound } = weightBounds(form.weightUnit);

  const weightUnitText = form.weightUnit === 'kg' ? ui.unitKg : ui.unitLb;

  const summaryText = calc.ok
    ? [
        ui.summaryTitle,
        `${ui.ftpStatLabel}: ${fmtInt(calc.value.ftpWatts)} ${ui.unitW}`,
        `${ui.wkgStatLabel}: ${fmtTwo(calc.value.wattsPerKg)} ${ui.unitWkg} (${categoryLabels[calc.value.category]})`,
        `${ui.sweetSpotHeading}: ${fmtInt(calc.value.sweetSpot.minWatts)}–${fmtInt(calc.value.sweetSpot.maxWatts)} ${ui.unitW}`,
        ...calc.value.zones.map(
          (zone) =>
            `${zone.code} ${zoneNames[zone.id]} (${formatPctRange(zone)}): ${fmtZoneWatts(zone)} | ${fmtZoneWkg(zone)} ${ui.unitWkg}`,
        ),
      ].join('\n')
    : '';

  const csvText = calc.ok
    ? // The byte order mark lets Excel read the file as UTF-8 (≤, – and non-Latin zone names).
      `\uFEFF${zonesToCsv(
        calc.value,
        {
          headerZone: ui.colZone,
          headerName: ui.colName,
          headerPctFtp: ui.colPctFtp,
          headerWatts: ui.colPower,
          headerWkg: ui.colWkg,
          headerLthr: ui.colLthr,
          zoneNames,
          notApplicable: ui.notApplicable,
          unitW: ui.unitW,
          unitWkg: ui.unitWkg,
        },
        csvLayoutFor(lang),
      )}`
    : '';

  return (
    <div className="split">
      <div className="stack">
        <h2>{ui.inputsHeading}</h2>

        <div className="stack">
          <span>{ui.modeLabel}</span>
          <div className="actions" role="group" aria-label={ui.modeLabel}>
            {MODES.map((mode) => (
              <button
                key={mode}
                type="button"
                className="btn"
                aria-pressed={form.mode === mode}
                onClick={() => setForm((prev) => ({ ...prev, mode }))}
              >
                {modeLabels[mode]}
              </button>
            ))}
          </div>
          <span className="meta">{formulaHints[form.mode]}</span>
        </div>

        <label>
          {powerLabels[form.mode]}
          <input
            type="number"
            min={MIN_POWER_W}
            max={MAX_POWER_W}
            step={1}
            value={form.power}
            aria-invalid={powerInvalid || undefined}
            aria-describedby={powerInvalid ? errorId : undefined}
            onChange={(e) => setForm((prev) => ({ ...prev, power: e.target.value }))}
          />
        </label>

        <div className="pair">
          <label>
            {`${ui.weightLabel} (${weightUnitText})`}
            <input
              type="number"
              min={minWeightBound}
              max={maxWeightBound}
              step="0.1"
              value={form.weight}
              aria-invalid={weightInvalid || undefined}
              aria-describedby={weightInvalid ? errorId : undefined}
              onChange={(e) => setForm((prev) => ({ ...prev, weight: e.target.value }))}
            />
          </label>

          <div className="stack">
            <span>{ui.weightUnitLabel}</span>
            <div className="actions" role="group" aria-label={ui.weightUnitLabel}>
              <button
                type="button"
                className="btn"
                aria-pressed={form.weightUnit === 'kg'}
                onClick={() => setWeightUnit('kg')}
              >
                {ui.unitKg}
              </button>
              <button
                type="button"
                className="btn"
                aria-pressed={form.weightUnit === 'lb'}
                onClick={() => setWeightUnit('lb')}
              >
                {ui.unitLb}
              </button>
            </div>
          </div>
        </div>

        <div className="actions">
          <button type="button" className="btn" onClick={reset}>
            {ui.resetDefaults}
          </button>
        </div>

        <p className="meta">{ui.disclaimer}</p>
      </div>

      <div className="panel stack">
        <h2>{ui.resultsHeading}</h2>

        {!calc.ok ? (
          <p id={errorId} role="alert">
            {errorMessages[calc.error]}
          </p>
        ) : (
          <div className="stack" aria-live="polite">
            <div className="pair">
              <div className="stack">
                <span>{ui.ftpStatLabel}</span>
                <span className="stat" dir="ltr">
                  {`${fmtInt(calc.value.ftpWatts)} ${ui.unitW}`}
                </span>
                {calc.value.mode !== 'direct' && (
                  <span className="meta" dir="ltr">
                    {`${ui.estimatedFromNote} ${fmtInt(calc.value.inputPower)} ${ui.unitW} × ${fmtTwo(calc.value.factor)}`}
                  </span>
                )}
              </div>

              <div className="stack">
                <span>{ui.wkgStatLabel}</span>
                <span className="stat" dir="ltr">
                  {`${fmtTwo(calc.value.wattsPerKg)} ${ui.unitWkg}`}
                </span>
                <span className="meta">
                  {`${ui.categoryLabel}: ${categoryLabels[calc.value.category]}`}
                </span>
              </div>
            </div>

            <div className="panel stack">
              <div className="row">
                <strong>{ui.sweetSpotHeading}</strong>
                <strong dir="ltr">
                  {`${fmtInt(calc.value.sweetSpot.minWatts)}–${fmtInt(calc.value.sweetSpot.maxWatts)} ${ui.unitW}`}
                </strong>
              </div>
              <div className="row">
                <span className="meta">{ui.sweetSpotNote}</span>
                <span className="meta" dir="ltr">
                  {`${fmtTwo(calc.value.sweetSpot.minWkg)}–${fmtTwo(calc.value.sweetSpot.maxWkg)} ${ui.unitWkg}`}
                </span>
              </div>
            </div>

            <h3>{ui.zonesHeading}</h3>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colZone}</th>
                    <th>{ui.colName}</th>
                    <th>{ui.colPctFtp}</th>
                    <th>{ui.colPower}</th>
                    <th>{ui.colWkg}</th>
                    <th>{ui.colLthr}</th>
                    <th>{ui.colBar}</th>
                  </tr>
                </thead>
                <tbody>
                  {calc.value.zones.map((zone) => {
                    const startPct = Math.min(100, (zone.minPct / VISUAL_MAX_PCT) * 100);
                    const endValue = zone.maxPct ?? VISUAL_MAX_PCT;
                    const widthPct = Math.max(
                      4,
                      Math.min(100 - startPct, ((endValue - zone.minPct) / VISUAL_MAX_PCT) * 100),
                    );
                    return (
                      <tr key={zone.id}>
                        <td>
                          <strong dir="ltr" style={{ color: zone.barColor }}>
                            {zone.code}
                          </strong>
                        </td>
                        <td>{zoneNames[zone.id]}</td>
                        <td dir="ltr">{formatPctRange(zone)}</td>
                        <td dir="ltr">
                          <strong>{fmtZoneWatts(zone)}</strong>
                        </td>
                        <td dir="ltr">{fmtZoneWkg(zone)}</td>
                        <td dir="ltr">{zone.lthrPctLabel || ui.notApplicable}</td>
                        <td style={{ minWidth: '6.5rem' }}>
                          <div
                            aria-hidden="true"
                            style={{
                              position: 'relative',
                              height: '0.625rem',
                              borderRadius: '999px',
                              background: 'rgba(148, 163, 184, 0.25)',
                              overflow: 'hidden',
                            }}
                          >
                            <div
                              style={{
                                position: 'absolute',
                                top: 0,
                                bottom: 0,
                                insetInlineStart: `${startPct}%`,
                                width: `${widthPct}%`,
                                borderRadius: '999px',
                                background: zone.barColor,
                              }}
                            />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <p className="meta">{ui.hrReferenceNote}</p>

            <div className="actions">
              <Copy common={common} text={summaryText}>
                {ui.copySummaryLabel}
              </Copy>
              <Download common={common} text={csvText} name={ui.csvFilename} type="text/csv" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
