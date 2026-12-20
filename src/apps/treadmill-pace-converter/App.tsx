import { useMemo, useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  WORKOUT_PRESETS,
  convertOutdoorToTreadmill,
  convertTreadmillToOutdoor,
  kmhToMph,
  mphToKmh,
  parsePaceString,
  type Direction,
  type GaitPreference,
  type MatrixRow,
  type RaceProjection,
  type SpeedUnit,
  type ValidationError,
  type WeightUnit,
  type WorkoutPreset,
} from './treadmill';

function formatNumber(value: number, lang: AppProps['lang'], digits = 2): string {
  return new Intl.NumberFormat(lang, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

function formatInteger(value: number, lang: AppProps['lang']): string {
  return new Intl.NumberFormat(lang, {
    maximumFractionDigits: 0,
  }).format(Math.round(value));
}

function getErrorText(error: ValidationError, ui: Record<string, string>): string {
  switch (error) {
    case 'speedRange':
      return ui.errorSpeedRange;
    case 'inclineRange':
      return ui.errorInclineRange;
    case 'weightRange':
      return ui.errorWeightRange;
    case 'paceFormat':
      return ui.errorPaceFormat;
    case 'paceRange':
      return ui.errorPaceRange;
  }
}

function getPresetLabel(id: WorkoutPreset['id'], ui: Record<string, string>): string {
  switch (id) {
    case 'recovery':
      return ui.presetRecovery;
    case 'tempo':
      return ui.presetTempo;
    case 'hillThreshold':
      return ui.presetHillThreshold;
    case 'walk12330':
      return ui.presetWalk12330;
  }
}

function getRaceLabel(id: RaceProjection['id'], ui: Record<string, string>): string {
  switch (id) {
    case '5k':
      return ui.race5k;
    case '10k':
      return ui.race10k;
    case 'half':
      return ui.raceHalf;
    case 'marathon':
      return ui.raceMarathon;
  }
}

function parseOptionalWeight(raw: string): number | null {
  const trimmed = raw.trim().replace(',', '.');
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

function parseDecimal(raw: string): number {
  const trimmed = raw.trim().replace(',', '.');
  if (!trimmed) return Number.NaN;
  return Number(trimmed);
}

function TradeoffCurve({
  rows,
  speedUnit,
  direction,
  selectedIncline,
  onSelectIncline,
  lang,
  ui,
}: {
  rows: MatrixRow[];
  speedUnit: SpeedUnit;
  direction: Direction;
  selectedIncline: number;
  onSelectIncline: (grade: number) => void;
  lang: AppProps['lang'];
  ui: Record<string, string>;
}) {
  const width = 560;
  const height = 240;
  const padLeft = 56;
  const padRight = 22;
  const padTop = 22;
  const padBottom = 42;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const values = rows.map((row) => (speedUnit === 'mph' ? row.speedMph : row.speedKmh));
  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);
  const span = Math.max(rawMax - rawMin, 0.5);
  const yMin = Math.max(0, rawMin - span * 0.15);
  const yMax = rawMax + span * 0.15;
  const xMax = rows[rows.length - 1]?.inclinePct ?? 12;

  const xPos = (grade: number): number => padLeft + (grade / xMax) * plotW;
  const yPos = (val: number): number => padTop + plotH - ((val - yMin) / (yMax - yMin)) * plotH;

  const linePath = rows
    .map((row, idx) => {
      const val = speedUnit === 'mph' ? row.speedMph : row.speedKmh;
      const x = xPos(row.inclinePct).toFixed(2);
      const y = yPos(val).toFixed(2);
      return `${idx === 0 ? 'M' : 'L'} ${x} ${y}`;
    })
    .join(' ');

  const areaPath = `${linePath} L ${xPos(xMax).toFixed(2)} ${(padTop + plotH).toFixed(2)} L ${xPos(0).toFixed(2)} ${(padTop + plotH).toFixed(2)} Z`;

  const yTicks = Array.from({ length: 4 }, (_, i) => yMin + ((yMax - yMin) * i) / 3);
  const selectedRow =
    rows.reduce<MatrixRow | undefined>(
      (best, row) =>
        !best || Math.abs(row.inclinePct - selectedIncline) < Math.abs(best.inclinePct - selectedIncline)
          ? row
          : best,
      undefined,
    ) ?? rows[0];

  const unitLabel = speedUnit === 'mph' ? ui.mphUnit : ui.kmhUnit;
  const paceUnit = speedUnit === 'mph' ? ui.perMileUnit : ui.perKmUnit;

  return (
    <div className="stack">
      <div style={{ width: '100%', overflowX: 'auto' }}>
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={ui.curveAriaLabel}
          style={{ width: '100%', height: 'auto', display: 'block', maxWidth: '100%' }}
        >
          {yTicks.map((tick, idx) => {
            const y = yPos(tick);
            return (
              <g key={idx}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="currentColor"
                  strokeOpacity={0.14}
                  strokeWidth={1}
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="11"
                  fill="currentColor"
                  fillOpacity={0.72}
                >
                  {formatNumber(tick, lang, 1)}
                </text>
              </g>
            );
          })}

          <path d={areaPath} fill="var(--accent, #0f766e)" fillOpacity={0.12} />
          <path
            d={linePath}
            fill="none"
            stroke="var(--accent, #0f766e)"
            strokeWidth={2.5}
            strokeLinejoin="round"
            strokeLinecap="round"
          />

          {rows.map((row) => {
            const val = speedUnit === 'mph' ? row.speedMph : row.speedKmh;
            const cx = xPos(row.inclinePct);
            const cy = yPos(val);
            const isSelected = selectedRow?.inclinePct === row.inclinePct;
            const aria = `${row.inclinePct}${ui.percentUnit}: ${formatNumber(val, lang, 2)} ${unitLabel} (${speedUnit === 'mph' ? row.paceMi : row.paceKm} ${paceUnit})`;
            return (
              <g
                key={row.inclinePct}
                role="button"
                tabIndex={0}
                aria-label={aria}
                onClick={() => onSelectIncline(row.inclinePct)}
                onFocus={() => onSelectIncline(row.inclinePct)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectIncline(row.inclinePct);
                  }
                }}
                style={{ cursor: 'pointer', outline: 'none' }}
              >
                <circle cx={cx} cy={cy} r={12} fill="transparent" />
                <circle
                  cx={cx}
                  cy={cy}
                  r={isSelected ? 6 : 4}
                  fill={isSelected ? 'var(--accent, #0f766e)' : 'Canvas'}
                  stroke="var(--accent, #0f766e)"
                  strokeWidth={isSelected ? 2.5 : 2}
                />
                <text
                  x={cx}
                  y={height - 20}
                  textAnchor="middle"
                  fontSize="11"
                  fill="currentColor"
                  fillOpacity={isSelected ? 1 : 0.72}
                  fontWeight={isSelected ? 700 : 400}
                >
                  {row.inclinePct}
                  {ui.percentUnit}
                </text>
              </g>
            );
          })}

          <text
            x={padLeft + plotW / 2}
            y={height - 3}
            textAnchor="middle"
            fontSize="11"
            fill="currentColor"
            fillOpacity={0.78}
          >
            {ui.curveXAxisIncline}
          </text>
          <text
            x={14}
            y={padTop + plotH / 2}
            textAnchor="middle"
            fontSize="11"
            fill="currentColor"
            fillOpacity={0.78}
            transform={`rotate(-90 14 ${padTop + plotH / 2})`}
          >
            {direction === 'treadmillToOutdoor' ? ui.curveYAxisPace : ui.curveYAxisSpeed} ({unitLabel})
          </text>
        </svg>
      </div>

      {selectedRow && (
        <div className="panel" aria-live="polite">
          <p className="meta">
            {ui.curveSelectedLabel}:{' '}
            <strong>
              {selectedRow.inclinePct}
              {ui.percentUnit}
            </strong>{' '}
            ·{' '}
            <code className="output" dir="ltr">
              {formatNumber(selectedRow.speedMph, lang, 2)} {ui.mphUnit} /{' '}
              {formatNumber(selectedRow.speedKmh, lang, 2)} {ui.kmhUnit}
            </code>{' '}
            ·{' '}
            <code className="output" dir="ltr">
              {selectedRow.paceMi} {ui.perMileUnit} ({selectedRow.paceKm} {ui.perKmUnit})
            </code>{' '}
            · {formatNumber(selectedRow.vo2, lang, 1)} {ui.vo2Unit}
          </p>
        </div>
      )}
      <p className="meta">{ui.curveHint}</p>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [direction, setDirection] = useState<Direction>('treadmillToOutdoor');
  const [speedUnit, setSpeedUnit] = useState<SpeedUnit>('mph');
  const [speedInput, setSpeedInput] = useState('6.5');
  const [inclineInput, setInclineInput] = useState('5');
  const [targetPaceInput, setTargetPaceInput] = useState('08:00');
  const [gait, setGait] = useState<GaitPreference>('auto');
  const [airResistance, setAirResistance] = useState(true);
  const [weightUnit, setWeightUnit] = useState<WeightUnit>('kg');
  const [weightInput, setWeightInput] = useState('70');
  const [selectedCurveIncline, setSelectedCurveIncline] = useState(5);

  const handleSpeedUnitChange = (nextUnit: SpeedUnit) => {
    if (nextUnit === speedUnit) return;
    const currentSpeed = parseDecimal(speedInput);
    if (Number.isFinite(currentSpeed) && currentSpeed > 0) {
      const converted = nextUnit === 'kmh' ? mphToKmh(currentSpeed) : kmhToMph(currentSpeed);
      setSpeedInput(converted.toFixed(1));
    }
    const parsedPace = parsePaceString(targetPaceInput);
    if (parsedPace !== null) {
      const nextSec = nextUnit === 'kmh' ? parsedPace / 1.609344 : parsedPace * 1.609344;
      const rounded = Math.round(nextSec);
      const mins = Math.floor(rounded / 60);
      const secs = rounded % 60;
      setTargetPaceInput(`${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`);
    }
    setSpeedUnit(nextUnit);
  };

  const handleWeightUnitChange = (nextUnit: WeightUnit) => {
    if (nextUnit === weightUnit) return;
    const currentWeight = parseOptionalWeight(weightInput);
    if (currentWeight !== null && Number.isFinite(currentWeight) && currentWeight > 0) {
      const converted =
        nextUnit === 'lb' ? currentWeight / 0.45359237 : currentWeight * 0.45359237;
      setWeightInput(String(Math.round(converted)));
    }
    setWeightUnit(nextUnit);
  };

  const applyPreset = (preset: WorkoutPreset) => {
    setDirection('treadmillToOutdoor');
    const convertedSpeed = speedUnit === 'mph' ? preset.speedMph : mphToKmh(preset.speedMph);
    setSpeedInput(convertedSpeed.toFixed(1));
    setInclineInput(String(preset.inclinePct));
    setGait(preset.gait);
    setSelectedCurveIncline(preset.inclinePct);
  };

  const handleSelectCurveIncline = (grade: number) => {
    setSelectedCurveIncline(grade);
    if (direction === 'treadmillToOutdoor') {
      setInclineInput(String(grade));
    }
  };

  const optionalWeight = parseOptionalWeight(weightInput);

  const tmResult = useMemo(() => {
    if (direction !== 'treadmillToOutdoor') return null;
    return convertTreadmillToOutdoor({
      speed: parseDecimal(speedInput),
      speedUnit,
      inclinePct: parseDecimal(inclineInput),
      gait,
      airResistance,
      weight: optionalWeight,
      weightUnit,
    });
  }, [direction, speedInput, speedUnit, inclineInput, gait, airResistance, optionalWeight, weightUnit]);

  const outResult = useMemo(() => {
    if (direction !== 'outdoorToTreadmill') return null;
    const parsedPace = parsePaceString(targetPaceInput);
    if (parsedPace === null) {
      return { ok: false as const, error: 'paceFormat' as const };
    }
    return convertOutdoorToTreadmill({
      paceSec: parsedPace,
      speedUnit,
      gait,
      airResistance,
      weight: optionalWeight,
      weightUnit,
    });
  }, [direction, targetPaceInput, speedUnit, gait, airResistance, optionalWeight, weightUnit]);

  const activeError: ValidationError | null =
    direction === 'treadmillToOutdoor'
      ? tmResult && !tmResult.ok
        ? tmResult.error
        : null
      : outResult && !outResult.ok
        ? outResult.error
        : null;

  const matrixRows: MatrixRow[] =
    direction === 'treadmillToOutdoor'
      ? tmResult?.ok
        ? tmResult.value.curve
        : []
      : outResult?.ok
        ? outResult.value.matrix
        : [];

  const raceRows: RaceProjection[] =
    direction === 'treadmillToOutdoor'
      ? tmResult?.ok
        ? tmResult.value.races
        : []
      : outResult?.ok
        ? outResult.value.races
        : [];

  const csvHeaders = [
    ui.colIncline,
    ui.colSpeedMph,
    ui.colSpeedKmh,
    ui.colPaceMi,
    ui.colPaceKm,
    ui.colVo2,
    ui.colMets,
    ui.colKcalHr,
  ];

  const csvText = matrixRows.length
    ? [
        csvHeaders,
        ...matrixRows.map((row) => [
          `${row.inclinePct}%`,
          row.speedMph.toFixed(2),
          row.speedKmh.toFixed(2),
          row.paceMi,
          row.paceKm,
          row.vo2.toFixed(1),
          row.mets.toFixed(1),
          row.kcalPerHour !== null ? String(Math.round(row.kcalPerHour)) : '',
        ]),
      ]
        .map((line) => line.join(','))
        .join('\r\n')
    : '';

  const summaryText = useMemo(() => {
    if (direction === 'treadmillToOutdoor' && tmResult?.ok) {
      const r = tmResult.value;
      const parts = [
        `${ui.treadmillSummaryNote}: ${r.inputSpeedMph.toFixed(2)} ${ui.mphUnit} (${r.inputSpeedKmh.toFixed(2)} ${ui.kmhUnit}) @ ${r.inclinePct}${ui.percentUnit}`,
        `${ui.outdoorEquivalentHeading}: ${r.outdoor.paceMi} ${ui.perMileUnit} | ${r.outdoor.paceKm} ${ui.perKmUnit} (${r.outdoor.speedMph.toFixed(2)} ${ui.mphUnit})`,
        `${ui.vo2Label}: ${r.vo2.toFixed(1)} ${ui.vo2Unit} | ${ui.metsLabel}: ${r.mets.toFixed(1)}`,
      ];
      if (r.kcalPerHour !== null) {
        parts.push(`${ui.caloriesHourLabel}: ${Math.round(r.kcalPerHour)} ${ui.kcalHrUnit}`);
      }
      return parts.join('\n');
    }
    if (direction === 'outdoorToTreadmill' && outResult?.ok) {
      const r = outResult.value;
      return [
        `${ui.outdoorTargetSummary}: ${r.outdoor.paceMi} ${ui.perMileUnit} | ${r.outdoor.paceKm} ${ui.perKmUnit} (${r.outdoor.speedMph.toFixed(2)} ${ui.mphUnit})`,
        `${ui.vo2Label}: ${r.vo2.toFixed(1)} ${ui.vo2Unit} | ${ui.metsLabel}: ${r.mets.toFixed(1)}`,
        ...(r.kcalPerHour !== null
          ? [`${ui.caloriesHourLabel}: ${Math.round(r.kcalPerHour)} ${ui.kcalHrUnit}`]
          : []),
      ].join('\n');
    }
    return '';
  }, [direction, tmResult, outResult, ui]);

  const activeGait =
    direction === 'treadmillToOutdoor'
      ? tmResult?.ok
        ? tmResult.value.effectiveGait
        : null
      : outResult?.ok
        ? outResult.value.effectiveGait
        : null;

  return (
    <div className="stack">
      <div className="split">
        <div className="stack">
          <h2>{ui.inputsHeading}</h2>

          <div role="group" aria-label={ui.directionLabel} className="actions">
            <button
              type="button"
              className={direction === 'treadmillToOutdoor' ? 'btn primary' : 'btn'}
              aria-pressed={direction === 'treadmillToOutdoor'}
              onClick={() => setDirection('treadmillToOutdoor')}
            >
              {ui.modeTreadmillToOutdoor}
            </button>
            <button
              type="button"
              className={direction === 'outdoorToTreadmill' ? 'btn primary' : 'btn'}
              aria-pressed={direction === 'outdoorToTreadmill'}
              onClick={() => setDirection('outdoorToTreadmill')}
            >
              {ui.modeOutdoorToTreadmill}
            </button>
          </div>

          <div className="stack">
            <p className="meta">{ui.presetsLabel}</p>
            <div className="actions">
              {WORKOUT_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className="btn"
                  onClick={() => applyPreset(preset)}
                >
                  {getPresetLabel(preset.id, ui)}
                </button>
              ))}
            </div>
          </div>

          <div className="pair">
            <label>
              {ui.speedUnitLabel}
              <select
                value={speedUnit}
                onChange={(e) => handleSpeedUnitChange(e.target.value as SpeedUnit)}
              >
                <option value="mph">{ui.unitMph}</option>
                <option value="kmh">{ui.unitKmh}</option>
              </select>
            </label>

            <label>
              {ui.gaitLabel}
              <select value={gait} onChange={(e) => setGait(e.target.value as GaitPreference)}>
                <option value="auto">{ui.gaitAuto}</option>
                <option value="walk">{ui.gaitWalk}</option>
                <option value="run">{ui.gaitRun}</option>
              </select>
            </label>
          </div>

          {direction === 'treadmillToOutdoor' ? (
            <div className="pair">
              <label>
                {ui.treadmillSpeedLabel} ({speedUnit === 'mph' ? ui.mphUnit : ui.kmhUnit})
                <input
                  type="number"
                  min={speedUnit === 'mph' ? 0.5 : 0.8}
                  max={speedUnit === 'mph' ? 15 : 25}
                  step="0.1"
                  value={speedInput}
                  onChange={(e) => setSpeedInput(e.target.value)}
                />
              </label>
              <label>
                {ui.inclineLabel}
                <input
                  type="number"
                  min={0}
                  max={20}
                  step="0.5"
                  value={inclineInput}
                  onChange={(e) => {
                    setInclineInput(e.target.value);
                    const nextGrade = parseDecimal(e.target.value);
                    if (Number.isFinite(nextGrade)) setSelectedCurveIncline(nextGrade);
                  }}
                />
              </label>
            </div>
          ) : (
            <label>
              {ui.targetPaceLabel} ({speedUnit === 'mph' ? ui.perMileUnit : ui.perKmUnit})
              <input
                type="text"
                inputMode="numeric"
                maxLength={5}
                value={targetPaceInput}
                placeholder={
                  speedUnit === 'mph' ? ui.targetPacePlaceholderMi : ui.targetPacePlaceholderKm
                }
                onChange={(e) => setTargetPaceInput(e.target.value)}
              />
            </label>
          )}

          <div className="pair">
            <label>
              {ui.weightLabel}
              <input
                type="number"
                min={weightUnit === 'kg' ? 30 : 66}
                max={weightUnit === 'kg' ? 250 : 550}
                step="0.5"
                value={weightInput}
                placeholder={weightUnit === 'kg' ? ui.weightPlaceholderKg : ui.weightPlaceholderLb}
                onChange={(e) => setWeightInput(e.target.value)}
              />
            </label>
            <label>
              {ui.weightOptional}
              <select
                value={weightUnit}
                onChange={(e) => handleWeightUnitChange(e.target.value as WeightUnit)}
              >
                <option value="kg">{ui.weightUnitKg}</option>
                <option value="lb">{ui.weightUnitLb}</option>
              </select>
            </label>
          </div>

          <label className="row" style={{ alignItems: 'flex-start', gap: '0.6rem' }}>
            <input
              type="checkbox"
              checked={airResistance}
              onChange={(e) => setAirResistance(e.target.checked)}
              style={{ marginTop: '0.2rem' }}
            />
            <span>
              <strong>{ui.airResistanceLabel}</strong>
              <br />
              <span className="meta">{ui.airResistanceHint}</span>
            </span>
          </label>

          {activeError && <p role="alert">{getErrorText(activeError, ui)}</p>}
        </div>

        <div className="stack panel" aria-live="polite">
          <h2>
            {direction === 'treadmillToOutdoor'
              ? ui.outdoorEquivalentHeading
              : ui.outdoorTargetSummary}
          </h2>

          {direction === 'treadmillToOutdoor' && tmResult?.ok && (
            <div className="stack">
              <div className="pair">
                <div className="stack">
                  <span className="meta">{ui.pacePerMile}</span>
                  <span className="stat" dir="ltr">
                    {tmResult.value.outdoor.paceMi} {ui.perMileUnit}
                  </span>
                </div>
                <div className="stack">
                  <span className="meta">{ui.pacePerKm}</span>
                  <span className="stat" dir="ltr">
                    {tmResult.value.outdoor.paceKm} {ui.perKmUnit}
                  </span>
                </div>
              </div>

              {tmResult.value.outdoorJogEquivalent && (
                <div className="panel">
                  <p className="meta">{ui.jogEquivalentLabel}</p>
                  <p>
                    <code className="output" dir="ltr">
                      {tmResult.value.outdoorJogEquivalent.paceMi} {ui.perMileUnit} ·{' '}
                      {tmResult.value.outdoorJogEquivalent.paceKm} {ui.perKmUnit} ·{' '}
                      {formatNumber(tmResult.value.outdoorJogEquivalent.speedMph, lang, 2)}{' '}
                      {ui.mphUnit}
                    </code>
                  </p>
                  <p className="meta">{ui.jogEquivalentNote}</p>
                </div>
              )}

              <div className="pair">
                <div>
                  <p className="meta">{ui.speedLabel}</p>
                  <code className="output" dir="ltr">
                    {formatNumber(tmResult.value.outdoor.speedMph, lang, 2)} {ui.mphUnit} /{' '}
                    {formatNumber(tmResult.value.outdoor.speedKmh, lang, 2)} {ui.kmhUnit}
                  </code>
                </div>
                <div>
                  <p className="meta">{ui.vo2Label}</p>
                  <code className="output" dir="ltr">
                    {formatNumber(tmResult.value.vo2, lang, 1)} {ui.vo2Unit}
                  </code>
                </div>
              </div>

              <div className="pair">
                <div>
                  <p className="meta">{ui.metsLabel}</p>
                  <code className="output" dir="ltr">
                    {formatNumber(tmResult.value.mets, lang, 1)}
                  </code>
                </div>
                <div>
                  <p className="meta">{ui.caloriesHourLabel}</p>
                  <code className="output" dir="ltr">
                    {tmResult.value.kcalPerHour !== null
                      ? `${formatInteger(tmResult.value.kcalPerHour, lang)} ${ui.kcalHrUnit}`
                      : ui.noWeightValue}
                  </code>
                </div>
              </div>

              {tmResult.value.kcalPer30Min !== null && (
                <p className="meta">
                  {ui.calories30MinLabel}:{' '}
                  <strong dir="ltr">
                    {formatInteger(tmResult.value.kcalPer30Min, lang)} {ui.kcalUnit}
                  </strong>
                </p>
              )}
            </div>
          )}

          {direction === 'outdoorToTreadmill' && outResult?.ok && (
            <div className="stack">
              <div className="pair">
                <div className="stack">
                  <span className="meta">{ui.pacePerMile}</span>
                  <span className="stat" dir="ltr">
                    {outResult.value.outdoor.paceMi} {ui.perMileUnit}
                  </span>
                </div>
                <div className="stack">
                  <span className="meta">{ui.pacePerKm}</span>
                  <span className="stat" dir="ltr">
                    {outResult.value.outdoor.paceKm} {ui.perKmUnit}
                  </span>
                </div>
              </div>

              <div className="pair">
                <div>
                  <p className="meta">{ui.speedLabel}</p>
                  <code className="output" dir="ltr">
                    {formatNumber(outResult.value.outdoor.speedMph, lang, 2)} {ui.mphUnit} /{' '}
                    {formatNumber(outResult.value.outdoor.speedKmh, lang, 2)} {ui.kmhUnit}
                  </code>
                </div>
                <div>
                  <p className="meta">{ui.vo2Label}</p>
                  <code className="output" dir="ltr">
                    {formatNumber(outResult.value.vo2, lang, 1)} {ui.vo2Unit}
                  </code>
                </div>
              </div>

              <div className="pair">
                <div>
                  <p className="meta">{ui.metsLabel}</p>
                  <code className="output" dir="ltr">
                    {formatNumber(outResult.value.mets, lang, 1)}
                  </code>
                </div>
                <div>
                  <p className="meta">{ui.caloriesHourLabel}</p>
                  <code className="output" dir="ltr">
                    {outResult.value.kcalPerHour !== null
                      ? `${formatInteger(outResult.value.kcalPerHour, lang)} ${ui.kcalHrUnit}`
                      : ui.noWeightValue}
                  </code>
                </div>
              </div>
            </div>
          )}

          {activeGait && (
            <div className="stack">
              <p className="meta">
                {ui.usingFormulaLabel}:{' '}
                <strong>
                  {activeGait === 'walk' ? ui.activeGaitWalk : ui.activeGaitRun}
                </strong>{' '}
                ·{' '}
                <code className="output" dir="ltr">
                  {activeGait === 'walk' ? ui.formulaWalking : ui.formulaRunning}
                </code>
              </p>
              <p className="meta">{airResistance ? ui.benchmarkOnNote : ui.benchmarkOffNote}</p>
            </div>
          )}

          {summaryText && (
            <div className="actions">
              <Copy common={common} text={summaryText}>
                {ui.copySummaryLabel}
              </Copy>
              <Download
                common={common}
                text={'\ufeff' + csvText}
                type="text/csv"
                name={ui.csvFilename}
              />
            </div>
          )}
        </div>
      </div>

      {matrixRows.length > 0 && (
        <div className="split">
          <div className="stack panel">
            <h2>{ui.curveHeading}</h2>
            <TradeoffCurve
              rows={matrixRows}
              speedUnit={speedUnit}
              direction={direction}
              selectedIncline={selectedCurveIncline}
              onSelectIncline={handleSelectCurveIncline}
              lang={lang}
              ui={ui}
            />
          </div>

          <div className="stack panel">
            <h2>{ui.racesHeading}</h2>
            <p className="meta">{ui.racesSubtitle}</p>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colDistance}</th>
                    <th>{ui.colFinishTime}</th>
                  </tr>
                </thead>
                <tbody>
                  {raceRows.map((race) => (
                    <tr key={race.id}>
                      <td>{getRaceLabel(race.id, ui)}</td>
                      <td dir="ltr">{race.time}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {matrixRows.length > 0 && (
        <div className="stack panel">
          <h2>{ui.matrixHeading}</h2>
          <p className="meta">
            {direction === 'treadmillToOutdoor'
              ? ui.matrixSubtitleTreadmill
              : ui.matrixSubtitleOutdoor}
          </p>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  {csvHeaders.map((header) => (
                    <th key={header}>{header}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {matrixRows.map((row) => (
                  <tr key={row.inclinePct}>
                    <td dir="ltr">
                      {row.inclinePct}
                      {ui.percentUnit}
                    </td>
                    <td dir="ltr">{formatNumber(row.speedMph, lang, 2)}</td>
                    <td dir="ltr">{formatNumber(row.speedKmh, lang, 2)}</td>
                    <td dir="ltr">{row.paceMi}</td>
                    <td dir="ltr">{row.paceKm}</td>
                    <td dir="ltr">{formatNumber(row.vo2, lang, 1)}</td>
                    <td dir="ltr">{formatNumber(row.mets, lang, 1)}</td>
                    <td dir="ltr">
                      {row.kcalPerHour !== null
                        ? formatInteger(row.kcalPerHour, lang)
                        : ui.noWeightValue}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
