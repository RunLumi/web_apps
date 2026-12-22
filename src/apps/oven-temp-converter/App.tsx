import { useState } from 'react';
import { Copy } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  GAS_MARKS,
  MAX_MINUTES,
  MAX_TEMP_C,
  MAX_TEMP_F,
  MIN_MINUTES,
  MIN_TEMP_C,
  MIN_TEMP_F,
  QUICK_PRESETS_F,
  convertOven,
  isValidMinutes,
  isValidTemp,
  switchTempUnit,
  type OvenMode,
  type TempUnit,
  type UnitSwitch,
} from './oven';

export default function App({ ui, common }: AppProps) {
  const [fromMode, setFromMode] = useState<OvenMode>('conventional');
  const [tempInput, setTempInput] = useState('350');
  const [unit, setUnit] = useState<TempUnit>('F');
  const [minutesInput, setMinutesInput] = useState('30');
  const [lastSwitch, setLastSwitch] = useState<UnitSwitch | null>(null);

  const parsedTemp = tempInput.trim() === '' ? Number.NaN : Number(tempInput);
  const parsedMinutes = minutesInput.trim() === '' ? Number.NaN : Number(minutesInput);

  const tempValid = isValidTemp(parsedTemp, unit);
  const minutesValid = isValidMinutes(parsedMinutes);
  const result = convertOven(parsedTemp, unit, parsedMinutes, fromMode);

  const handleUnitChange = (nextUnit: TempUnit) => {
    if (nextUnit === unit) return;
    const nextInput = switchTempUnit(tempInput, nextUnit, lastSwitch);
    setLastSwitch({ from: tempInput, to: nextInput });
    setTempInput(nextInput);
    setUnit(nextUnit);
  };

  const handlePresetClick = (presetF: number) => {
    setUnit('F');
    setLastSwitch(null);
    setTempInput(String(presetF));
  };

  const formatTime = (min: number) => (min > 0 ? `${min} ${ui.minShort}` : '—');

  const copySummary = result
    ? [
        `${ui.mode_conventional}: ${result.conventional.c}${ui.unitC} / ${result.conventional.f}${ui.unitF}${result.conventional.min > 0 ? ` · ${result.conventional.min} ${ui.minShort}` : ''}`,
        `${ui.mode_fan}: ${result.fan.c}${ui.unitC} / ${result.fan.f}${ui.unitF}${result.fan.min > 0 ? ` · ${result.fan.min} ${ui.minShort}` : ''}`,
        `${ui.mode_airFryer}: ${result.airFryer.c}${ui.unitC} / ${result.airFryer.f}${ui.unitF}${result.airFryer.min > 0 ? ` · ${result.airFryer.min} ${ui.minShort}` : ''}`,
        `${ui.gasMarkLabel}: ${result.gasMark}`,
      ].join('\n')
    : '';

  const primaryAirFryerTemp = result
    ? unit === 'F'
      ? `${result.airFryer.f}${ui.unitF}`
      : `${result.airFryer.c}${ui.unitC}`
    : '';

  const secondaryAirFryerTemp = result
    ? unit === 'F'
      ? `${result.airFryer.c}${ui.unitC}`
      : `${result.airFryer.f}${ui.unitF}`
    : '';

  return (
    <div className="split">
      <div className="stack">
        <h2>{ui.inputHeading}</h2>
        <label>
          {ui.sourceModeLabel}
          <select value={fromMode} onChange={(e) => setFromMode(e.target.value as OvenMode)}>
            <option value="conventional">{ui.mode_conventional}</option>
            <option value="fan">{ui.mode_fan}</option>
            <option value="air-fryer">{ui.mode_airFryer}</option>
          </select>
        </label>

        <div className="pair">
          <label>
            {ui.tempLabel}
            <input
              type="number"
              min={unit === 'F' ? MIN_TEMP_F : MIN_TEMP_C}
              max={unit === 'F' ? MAX_TEMP_F : MAX_TEMP_C}
              step="1"
              value={tempInput}
              aria-invalid={!tempValid}
              aria-describedby={tempValid ? undefined : 'oven-temp-error'}
              onChange={(e) => {
                setTempInput(e.target.value);
                setLastSwitch(null);
              }}
            />
          </label>
          <div>
            <span className="meta">{ui.unitLabel}</span>
            <div className="actions" role="group" aria-label={ui.unitLabel}>
              <button
                type="button"
                className={unit === 'F' ? 'btn primary' : 'btn'}
                aria-pressed={unit === 'F'}
                onClick={() => handleUnitChange('F')}
              >
                {ui.unitF}
              </button>
              <button
                type="button"
                className={unit === 'C' ? 'btn primary' : 'btn'}
                aria-pressed={unit === 'C'}
                onClick={() => handleUnitChange('C')}
              >
                {ui.unitC}
              </button>
            </div>
          </div>
        </div>

        <div className="actions" role="group" aria-label={ui.presetsLabel}>
          {QUICK_PRESETS_F.map((presetF) => (
            <button
              key={presetF}
              type="button"
              className="btn"
              aria-pressed={unit === 'F' && Number(tempInput) === presetF}
              onClick={() => handlePresetClick(presetF)}
            >
              {presetF}
              {ui.unitF}
            </button>
          ))}
        </div>

        <label>
          {ui.minutesLabel}
          <input
            type="number"
            min={MIN_MINUTES}
            max={MAX_MINUTES}
            step="1"
            value={minutesInput}
            aria-invalid={!minutesValid}
            aria-describedby={minutesValid ? undefined : 'oven-minutes-error'}
            onChange={(e) => setMinutesInput(e.target.value)}
          />
        </label>
        <p className="meta">{ui.minutesHint}</p>

        {!tempValid && (
          <p id="oven-temp-error" role="alert">
            {ui.errorTempRange}
          </p>
        )}
        {!minutesValid && (
          <p id="oven-minutes-error" role="alert">
            {ui.errorMinutesRange}
          </p>
        )}
      </div>

      <div className="panel stack">
        <h2>{ui.airFryerTargetHeading}</h2>
        {result && (
          <>
            <div aria-live="polite">
              <span className="stat">
                {primaryAirFryerTemp}
                {result.airFryer.min > 0 ? ` · ${result.airFryer.min} ${ui.minShort}` : ''}
              </span>
              <p className="meta">
                {secondaryAirFryerTemp} · {ui.gasMarkLabel} {result.gasMark}
              </p>
            </div>

            <h3>{ui.comparisonHeading}</h3>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colSetting}</th>
                    <th>{ui.colCelsius}</th>
                    <th>{ui.colFahrenheit}</th>
                    <th>{ui.colTime}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>{ui.mode_conventional}</td>
                    <td>
                      {result.conventional.c}
                      {ui.unitC}
                    </td>
                    <td>
                      {result.conventional.f}
                      {ui.unitF}
                    </td>
                    <td>{formatTime(result.conventional.min)}</td>
                  </tr>
                  <tr>
                    <td>{ui.mode_fan}</td>
                    <td>
                      {result.fan.c}
                      {ui.unitC}
                    </td>
                    <td>
                      {result.fan.f}
                      {ui.unitF}
                    </td>
                    <td>{formatTime(result.fan.min)}</td>
                  </tr>
                  <tr>
                    <td>
                      <strong>{ui.mode_airFryer}</strong>
                    </td>
                    <td>
                      <strong>
                        {result.airFryer.c}
                        {ui.unitC}
                      </strong>
                    </td>
                    <td>
                      <strong>
                        {result.airFryer.f}
                        {ui.unitF}
                      </strong>
                    </td>
                    <td>
                      <strong>{formatTime(result.airFryer.min)}</strong>
                    </td>
                  </tr>
                  <tr>
                    <td>
                      {ui.gasMarkLabel} {result.gasMark}
                    </td>
                    <td>
                      {result.gasMarkEntry.c}
                      {ui.unitC}
                    </td>
                    <td>
                      {result.gasMarkEntry.f}
                      {ui.unitF}
                    </td>
                    <td>—</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <p className="meta">{ui.fanTip}</p>

            <div className="actions">
              <Copy common={common} text={copySummary} />
            </div>
          </>
        )}

        <h3>{ui.gasMarkTableHeading}</h3>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{ui.colGasMark}</th>
                <th>{ui.colCelsius}</th>
                <th>{ui.colFahrenheit}</th>
              </tr>
            </thead>
            <tbody>
              {GAS_MARKS.map((entry) => {
                const active = result?.gasMark === entry.mark;
                return (
                  <tr key={entry.mark} aria-current={active ? 'true' : undefined}>
                    <td>{active ? <strong>{entry.mark}</strong> : entry.mark}</td>
                    <td>
                      {entry.c}
                      {ui.unitC}
                    </td>
                    <td>
                      {entry.f}
                      {ui.unitF}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
