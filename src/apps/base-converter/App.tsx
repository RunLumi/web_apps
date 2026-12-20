import { useState } from 'react';
import { Copy } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  MAX_BASE,
  MAX_BITS,
  MAX_INPUT_LENGTH,
  MIN_BASE,
  convertBase,
  type BaseErrorCode,
} from './base';

type InputBaseMode = '2' | '8' | '10' | '16' | 'custom';

type Preset = {
  id: string;
  value: string;
  baseMode: InputBaseMode;
  labelKey: 'preset255' | 'preset42' | 'preset65535' | 'presetInt32Max' | 'presetNegOne';
};

const PRESETS: readonly Preset[] = [
  { id: '255', value: '255', baseMode: '10', labelKey: 'preset255' },
  { id: '42', value: '42', baseMode: '10', labelKey: 'preset42' },
  { id: '65535', value: '65535', baseMode: '10', labelKey: 'preset65535' },
  { id: 'int32-max', value: '2147483647', baseMode: '10', labelKey: 'presetInt32Max' },
  { id: 'neg-one', value: '-1', baseMode: '10', labelKey: 'presetNegOne' },
];

function formatError(
  ui: Record<string, string>,
  error: BaseErrorCode,
  detail?: string,
): string {
  switch (error) {
    case 'empty':
      return ui.errorEmpty;
    case 'invalidBase':
      return ui.errorInvalidBase;
    case 'invalidDigit':
      return ui.errorInvalidDigit.replace('{detail}', detail ?? '');
    case 'tooLong':
      return ui.errorTooLong.replace('{max}', detail ?? String(MAX_INPUT_LENGTH));
    case 'tooLarge':
      return ui.errorTooLarge.replace('{max}', detail ?? String(MAX_BITS));
  }
}

export default function App({ ui, common }: AppProps) {
  const [inputValue, setInputValue] = useState('255');
  const [baseMode, setBaseMode] = useState<InputBaseMode>('10');
  const [customInputBaseText, setCustomInputBaseText] = useState('12');
  const [groupDigits, setGroupDigits] = useState(true);
  const [uppercase, setUppercase] = useState(true);
  const [showCustomOutput, setShowCustomOutput] = useState(false);
  const [customOutputBaseText, setCustomOutputBaseText] = useState('36');

  const parsedInputBase =
    baseMode === 'custom' ? Number(customInputBaseText) : Number(baseMode);
  const parsedCustomOutputBase = showCustomOutput ? Number(customOutputBaseText) : undefined;

  const result = convertBase(inputValue, parsedInputBase, {
    customBase: parsedCustomOutputBase,
    groupDigits,
    uppercase,
  });

  const rows = result.ok
    ? [
        { key: 'bin', label: ui.rowBinary, value: result.data.binary },
        { key: 'oct', label: ui.rowOctal, value: result.data.octal },
        { key: 'dec', label: ui.rowDecimal, value: result.data.decimal },
        { key: 'hex', label: ui.rowHex, value: result.data.hex },
        ...(result.data.custom !== null && result.data.customBase !== null
          ? [
              {
                key: 'custom',
                label: ui.rowCustom.replace('{base}', String(result.data.customBase)),
                value: result.data.custom,
              },
            ]
          : []),
      ]
    : [];

  return (
    <div className="split">
      <div className="stack">
        <div className="pair">
          <label>
            {ui.inputBaseLabel}
            <select
              value={baseMode}
              onChange={(e) => setBaseMode(e.target.value as InputBaseMode)}
            >
              <option value="2">{ui.baseBinary}</option>
              <option value="8">{ui.baseOctal}</option>
              <option value="10">{ui.baseDecimal}</option>
              <option value="16">{ui.baseHex}</option>
              <option value="custom">{ui.baseCustom}</option>
            </select>
          </label>

          {baseMode === 'custom' && (
            <label>
              {ui.customInputBaseLabel}
              <input
                type="number"
                dir="ltr"
                min={MIN_BASE}
                max={MAX_BASE}
                step={1}
                value={customInputBaseText}
                onChange={(e) => setCustomInputBaseText(e.target.value)}
              />
            </label>
          )}
        </div>

        <label>
          {ui.valueLabel}
          <input
            type="text"
            dir="ltr"
            autoComplete="off"
            spellCheck={false}
            value={inputValue}
            placeholder={ui.valuePlaceholder}
            onChange={(e) => setInputValue(e.target.value)}
          />
        </label>

        <p className="meta">{ui.prefixHint}</p>

        {result.ok && result.data.detectedBase !== null && (
          <p className="meta" role="status">
            {ui.detectedBaseNote.replace('{base}', String(result.data.detectedBase))}
          </p>
        )}

        <div className="stack">
          <span className="meta">{ui.presetsLabel}</span>
          <div className="actions">
            {PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="btn"
                onClick={() => {
                  setBaseMode(preset.baseMode);
                  setInputValue(preset.value);
                }}
              >
                {ui[preset.labelKey]}
              </button>
            ))}
          </div>
        </div>

        <div className="panel stack">
          <h3>{ui.optionsHeading}</h3>

          <div className="row">
            <label htmlFor="base-group-toggle">{ui.groupToggle}</label>
            <input
              id="base-group-toggle"
              type="checkbox"
              checked={groupDigits}
              onChange={(e) => setGroupDigits(e.target.checked)}
            />
          </div>

          <div className="row">
            <label htmlFor="base-uppercase-toggle">{ui.uppercaseToggle}</label>
            <input
              id="base-uppercase-toggle"
              type="checkbox"
              checked={uppercase}
              onChange={(e) => setUppercase(e.target.checked)}
            />
          </div>

          <div className="row">
            <label htmlFor="base-custom-output-toggle">{ui.showCustomToggle}</label>
            <input
              id="base-custom-output-toggle"
              type="checkbox"
              checked={showCustomOutput}
              onChange={(e) => setShowCustomOutput(e.target.checked)}
            />
          </div>

          {showCustomOutput && (
            <label>
              {ui.customOutputBaseLabel}
              <input
                type="number"
                dir="ltr"
                min={MIN_BASE}
                max={MAX_BASE}
                step={1}
                value={customOutputBaseText}
                onChange={(e) => setCustomOutputBaseText(e.target.value)}
              />
            </label>
          )}
        </div>
      </div>

      <div className="panel stack">
        <div className="row">
          <h2>{ui.resultHeading}</h2>
          {result.ok && (
            <span className="meta">
              {ui.bitLengthLabel}: <span dir="ltr">{result.data.bitLength}</span> {ui.bitsUnit}
            </span>
          )}
        </div>

        {!result.ok ? (
          <p role="alert">{formatError(ui, result.error, result.detail)}</p>
        ) : (
          <div className="stack" aria-live="polite">
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th scope="col">{ui.colBase}</th>
                    <th scope="col">{ui.colValue}</th>
                    <th scope="col">{ui.colAction}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.key}>
                      <th scope="row">{row.label}</th>
                      <td>
                        <code className="output" dir="ltr">
                          {row.value}
                        </code>
                      </td>
                      <td>
                        <Copy common={common} text={row.value} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="stack">
              <h3>{ui.twosHeading}</h3>
              <p className="meta">{ui.twosNote}</p>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">{ui.colWidth}</th>
                      <th scope="col">{ui.colUnsigned}</th>
                      <th scope="col">{ui.colSigned}</th>
                      <th scope="col">{ui.colHex}</th>
                      <th scope="col">{ui.colBits}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.data.twosComplement.map((entry) => (
                      <tr key={entry.bits}>
                        <th scope="row">
                          {ui.widthLabel.replace('{bits}', String(entry.bits))}
                        </th>
                        {!entry.fits ? (
                          <td colSpan={4}>
                            <span className="meta">{ui.overflowLabel}</span>
                          </td>
                        ) : (
                          <>
                            <td>
                              <code className="output" dir="ltr">
                                {entry.unsignedDecimal}
                              </code>
                            </td>
                            <td>
                              <code className="output" dir="ltr">
                                {entry.signedDecimal}
                              </code>
                            </td>
                            <td>
                              <code className="output" dir="ltr">
                                {entry.hexPrefixed}
                              </code>
                            </td>
                            <td>
                              <code className="output" dir="ltr">
                                {groupDigits ? entry.binaryGrouped : entry.binary}
                              </code>
                            </td>
                          </>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="stack">
              <h3>{ui.asciiHeading}</h3>
              {result.data.ascii ? (
                <div className="pair">
                  <div>
                    <p className="meta">{ui.asciiCharLabel}</p>
                    <span className="stat" dir="ltr">
                      {result.data.ascii.isSpace ? ui.asciiSpaceLabel : result.data.ascii.char}
                    </span>
                  </div>
                  <div>
                    <p className="meta">{ui.asciiCodeLabel}</p>
                    <code className="output" dir="ltr">
                      {result.data.ascii.codePoint} / {result.data.ascii.utf8Hex}
                    </code>
                  </div>
                </div>
              ) : (
                <p className="meta">{ui.asciiOutOfRange}</p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
