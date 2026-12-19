import { useState } from 'react';
import { Copy, Range } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import { MAX_SIG_FIGS, MIN_SIG_FIGS, parseAndConvert } from './sci';

const PRESETS = ['0.00450', '6.022e23', '299792458', '0.0000125'] as const;

export default function App({ ui, common }: AppProps) {
  const [input, setInput] = useState('0.00450');
  const [roundEnabled, setRoundEnabled] = useState(false);
  const [targetSigFigs, setTargetSigFigs] = useState(3);

  const result = parseAndConvert(input, roundEnabled ? targetSigFigs : undefined);

  return (
    <div className="split">
      <div className="stack">
        <label>
          {ui.inputLabel}
          <input
            type="text"
            inputMode="text"
            dir="ltr"
            value={input}
            placeholder={ui.inputPlaceholder}
            onChange={(e) => setInput(e.target.value)}
          />
        </label>

        <div className="stack">
          <span className="meta">{ui.presetsLabel}</span>
          <div className="actions">
            {PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                className="btn"
                dir="ltr"
                onClick={() => setInput(preset)}
              >
                {preset}
              </button>
            ))}
          </div>
        </div>

        <div className="stack">
          <div className="row">
            <label htmlFor="round-sig-figs-toggle">{ui.roundToggle}</label>
            <input
              id="round-sig-figs-toggle"
              type="checkbox"
              checked={roundEnabled}
              onChange={(e) => setRoundEnabled(e.target.checked)}
            />
          </div>

          {roundEnabled && (
            <Range
              label={ui.targetSigFigsLabel}
              value={targetSigFigs}
              min={MIN_SIG_FIGS}
              max={MAX_SIG_FIGS}
              onChange={setTargetSigFigs}
            />
          )}
        </div>
      </div>

      <div className="panel stack">
        <h2>{ui.resultHeading}</h2>
        {!result ? (
          <p role="alert">{ui.errorInvalidNumber}</p>
        ) : (
          <div className="stack" aria-live="polite">
            <div>
              <p className="meta">{ui.scientificLabel}</p>
              <span className="stat" dir="ltr">
                {result.scientific}
              </span>
            </div>

            <div className="table-scroll">
              <table>
                <tbody>
                  <tr>
                    <th scope="row">{ui.eNotationLabel}</th>
                    <td>
                      <code className="output" dir="ltr">
                        {result.eNotation}
                      </code>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.engineeringLabel}</th>
                    <td>
                      <code className="output" dir="ltr">
                        {result.engineering}
                      </code>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.decimalLabel}</th>
                    <td>
                      <code className="output" dir="ltr">
                        {result.decimal}
                      </code>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.sigFigsLabel}</th>
                    <td>
                      <code className="output" dir="ltr">
                        {result.sigFigs}
                      </code>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">{ui.orderOfMagnitudeLabel}</th>
                    <td>
                      <code className="output" dir="ltr">
                        {`10^${result.orderOfMagnitude}`}
                      </code>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="actions">
              <Copy common={common} text={result.scientific} />
              <Copy common={common} text={result.eNotation}>
                {ui.copyENotation}
              </Copy>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
