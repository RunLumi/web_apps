import { useState } from 'react';
import { Copy } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  MAX_CIRCUMFERENCE_MM,
  MAX_DIAMETER_MM,
  MIN_CIRCUMFERENCE_MM,
  MIN_DIAMETER_MM,
  RING_SIZES,
  circumferenceToDiameter,
  diameterToCircumference,
  findByUsSize,
  findClosestByCircumference,
  findClosestByDiameter,
  type RingSizeEntry,
} from './ring';

type LookupMode = 'diameter' | 'circumference' | 'us';

function formatDecimal(lang: AppProps['lang'], value: number, digits = 1): string {
  return formatNumber(lang, value, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function formatUsValue(lang: AppProps['lang'], us: number): string {
  return formatNumber(lang, us, { maximumFractionDigits: 1 });
}

export default function App({ lang, ui, common }: AppProps) {
  const [mode, setMode] = useState<LookupMode>('diameter');
  const [diameterInput, setDiameterInput] = useState('17.3');
  const [circumferenceInput, setCircumferenceInput] = useState('54.4');
  const [usInput, setUsInput] = useState(7);

  const parsedDiameter = diameterInput.trim() === '' ? Number.NaN : Number(diameterInput);
  const parsedCircumference =
    circumferenceInput.trim() === '' ? Number.NaN : Number(circumferenceInput);

  let matched: RingSizeEntry | null = null;
  if (mode === 'diameter') {
    matched = findClosestByDiameter(parsedDiameter);
  } else if (mode === 'circumference') {
    matched = findClosestByCircumference(parsedCircumference);
  } else {
    matched = findByUsSize(usInput);
  }

  const handleModeChange = (nextMode: LookupMode) => {
    if (matched) {
      setDiameterInput(matched.insideDiameterMm.toFixed(1));
      setCircumferenceInput(matched.circumferenceMm.toFixed(1));
      setUsInput(matched.us);
    }
    setMode(nextMode);
  };

  const errorMessage =
    matched !== null
      ? ''
      : mode === 'diameter'
        ? ui.errorDiameter
        : mode === 'circumference'
          ? ui.errorCircumference
          : ui.errorUs;

  const matchedDiameterText = matched ? formatDecimal(lang, matched.insideDiameterMm, 1) : '';
  const matchedCircumferenceText = matched ? formatDecimal(lang, matched.circumferenceMm, 1) : '';
  const matchedUsText = matched ? formatUsValue(lang, matched.us) : '';
  const matchedEuText = matched ? formatNumber(lang, matched.eu, { maximumFractionDigits: 0 }) : '';
  const matchedJpText = matched ? formatNumber(lang, matched.jp, { maximumFractionDigits: 0 }) : '';

  const copySummary = matched
    ? [
        `${ui.labelUs}: ${matchedUsText}`,
        `${ui.labelUk}: ${matched.uk}`,
        `${ui.labelEu}: ${matchedEuText}`,
        `${ui.labelJp}: ${matchedJpText}`,
        `${ui.labelDiameter}: ${matchedDiameterText} ${ui.unitMm}`,
        `${ui.labelCircumference}: ${matchedCircumferenceText} ${ui.unitMm}`,
      ].join('\n')
    : '';

  const measuredPairText =
    matched && mode === 'diameter'
      ? `${formatDecimal(lang, parsedDiameter, 2)} ${ui.unitMm} / ${formatDecimal(lang, diameterToCircumference(parsedDiameter), 1)} ${ui.unitMm}`
      : matched && mode === 'circumference'
        ? `${formatDecimal(lang, circumferenceToDiameter(parsedCircumference), 2)} ${ui.unitMm} / ${formatDecimal(lang, parsedCircumference, 1)} ${ui.unitMm}`
        : '';

  return (
    <div className="split">
      <div className="stack">
        <h2>{ui.inputHeading}</h2>
        <label>
          {ui.modeLabel}
          <select value={mode} onChange={(e) => handleModeChange(e.target.value as LookupMode)}>
            <option value="diameter">{ui.modeDiameter}</option>
            <option value="circumference">{ui.modeCircumference}</option>
            <option value="us">{ui.modeUs}</option>
          </select>
        </label>

        {mode === 'diameter' && (
          <label>
            {ui.diameterLabel}
            <input
              type="number"
              min={MIN_DIAMETER_MM}
              max={MAX_DIAMETER_MM}
              step="0.1"
              value={diameterInput}
              onChange={(e) => setDiameterInput(e.target.value)}
            />
          </label>
        )}

        {mode === 'circumference' && (
          <label>
            {ui.circumferenceLabel}
            <input
              type="number"
              min={MIN_CIRCUMFERENCE_MM}
              max={MAX_CIRCUMFERENCE_MM}
              step="0.1"
              value={circumferenceInput}
              onChange={(e) => setCircumferenceInput(e.target.value)}
            />
          </label>
        )}

        {mode === 'us' && (
          <label>
            {ui.usSelectLabel}
            <select value={usInput} onChange={(e) => setUsInput(Number(e.target.value))}>
              {RING_SIZES.map((entry) => (
                <option key={entry.us} value={entry.us}>
                  {ui.shortUs} {formatUsValue(lang, entry.us)} ({formatDecimal(lang, entry.insideDiameterMm, 1)}{' '}
                  {ui.unitMm})
                </option>
              ))}
            </select>
          </label>
        )}

        {errorMessage && <p role="alert">{errorMessage}</p>}

        <div className="panel stack">
          <h3>{ui.sizingNoteHeading}</h3>
          <p className="meta">{ui.sizingNotePaper}</p>
          <p className="meta">{ui.sizingNoteDpi}</p>
        </div>
      </div>

      <div className="panel stack">
        <h2>{ui.resultHeading}</h2>
        {matched ? (
          <>
            <div aria-live="polite">
              <span className="stat">
                {ui.shortUs} {matchedUsText} · {ui.shortEu} {matchedEuText} · {ui.shortUk}{' '}
                {matched.uk}
              </span>
            </div>
            {measuredPairText && (
              <p className="meta">
                {ui.measuredCalcLabel}: {measuredPairText}
              </p>
            )}
            <div className="stack">
              <div className="row">
                <span>{ui.labelDiameter}</span>
                <strong>
                  {matchedDiameterText} {ui.unitMm}
                </strong>
              </div>
              <div className="row">
                <span>{ui.labelCircumference}</span>
                <strong>
                  {matchedCircumferenceText} {ui.unitMm}
                </strong>
              </div>
              <div className="row">
                <span>{ui.labelUs}</span>
                <strong>{matchedUsText}</strong>
              </div>
              <div className="row">
                <span>{ui.labelUk}</span>
                <strong>{matched.uk}</strong>
              </div>
              <div className="row">
                <span>{ui.labelEu}</span>
                <strong>{matchedEuText}</strong>
              </div>
              <div className="row">
                <span>{ui.labelJp}</span>
                <strong>{matchedJpText}</strong>
              </div>
            </div>
            <div className="actions">
              <Copy common={common} text={copySummary} />
            </div>
          </>
        ) : (
          <p className="meta">{ui.noMatchPrompt}</p>
        )}

        <h3>{ui.tableHeading}</h3>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{ui.colUs}</th>
                <th>{ui.colUk}</th>
                <th>{ui.colEu}</th>
                <th>{ui.colJp}</th>
                <th>{ui.colDiameter}</th>
                <th>{ui.colCircumference}</th>
              </tr>
            </thead>
            <tbody>
              {RING_SIZES.map((entry) => {
                const isMatch = matched?.us === entry.us;
                return (
                  <tr
                    key={entry.us}
                    className={isMatch ? 'active' : undefined}
                    aria-current={isMatch ? 'true' : undefined}
                  >
                    <td>{formatUsValue(lang, entry.us)}</td>
                    <td>{entry.uk}</td>
                    <td>{formatNumber(lang, entry.eu, { maximumFractionDigits: 0 })}</td>
                    <td>{formatNumber(lang, entry.jp, { maximumFractionDigits: 0 })}</td>
                    <td>{formatDecimal(lang, entry.insideDiameterMm, 1)}</td>
                    <td>{formatDecimal(lang, entry.circumferenceMm, 1)}</td>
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
