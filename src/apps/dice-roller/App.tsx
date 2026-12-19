import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { Copy } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  STANDARD_DICE,
  formatAverage,
  formatRollBreakdown,
  getExpressionStats,
  rollDice,
  type RollResult,
} from './dice';

const DEFAULT_EXPRESSION = '2d20kh1+5';
const PRESETS = ['2d6+3', '4d6kh3', '2d20kh1', '2d20kl1', '1d100'] as const;
const MAX_HISTORY = 20;

type HistoryEntry = RollResult & {
  id: number;
};

const chipRowStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '0.45rem',
  alignItems: 'center',
};

const keptChipStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  minWidth: '2rem',
  padding: '0.2rem 0.5rem',
  borderRadius: '0.4rem',
  border: '1px solid var(--accent, currentColor)',
  background: 'var(--bg, transparent)',
  fontWeight: 700,
  fontVariantNumeric: 'tabular-nums',
};

const droppedChipStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  minWidth: '2rem',
  padding: '0.2rem 0.5rem',
  borderRadius: '0.4rem',
  border: '1px dashed var(--line, currentColor)',
  color: 'var(--muted, inherit)',
  textDecoration: 'line-through',
  opacity: 0.65,
  fontVariantNumeric: 'tabular-nums',
};

function fillTemplate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? '');
}

export default function App({ ui, common }: AppProps) {
  const [expression, setExpression] = useState(DEFAULT_EXPRESSION);
  const [latestRoll, setLatestRoll] = useState<RollResult | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const nextIdRef = useRef(1);
  const [errorMsg, setErrorMsg] = useState('');

  const liveStats = getExpressionStats(expression);
  const activeStats = liveStats ?? latestRoll;

  const commitRoll = (expr: string, updateInput: boolean) => {
    const result = rollDice(expr);
    if (!result) {
      setErrorMsg(ui.errorInvalid);
      return;
    }

    const id = nextIdRef.current;
    nextIdRef.current += 1;

    setErrorMsg('');
    if (updateInput) {
      setExpression(result.expression);
    }
    setLatestRoll(result);
    setHistory((prev) => [{ ...result, id }, ...prev].slice(0, MAX_HISTORY));
  };

  useEffect(() => {
    const initial = rollDice(DEFAULT_EXPRESSION);
    if (!initial) return;
    const id = nextIdRef.current;
    nextIdRef.current += 1;
    setLatestRoll(initial);
    setHistory([{ ...initial, id }]);
  }, []);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    commitRoll(expression, false);
  };

  const handleQuickDie = (sides: number) => {
    commitRoll(`1d${sides}`, true);
  };

  const handlePreset = (preset: string) => {
    commitRoll(preset, true);
  };

  const handleClearHistory = () => {
    setHistory([]);
  };

  const displayedError = errorMsg || (expression.trim() && !liveStats ? ui.errorInvalid : '');

  const copySummary = latestRoll
    ? fillTemplate(ui.copySummary, {
        expr: latestRoll.expression,
        total: String(latestRoll.total),
        breakdown: formatRollBreakdown(latestRoll),
        min: String(latestRoll.minPossible),
        max: String(latestRoll.maxPossible),
        avg: formatAverage(latestRoll.expectedAvg),
      })
    : '';

  return (
    <div className="split">
      <div className="stack">
        <div className="stack">
          <span className="meta">{ui.quickDiceLabel}</span>
          <div className="actions" role="group" aria-label={ui.quickDiceLabel}>
            {STANDARD_DICE.map((sides) => (
              <button
                key={sides}
                type="button"
                className="btn"
                dir="ltr"
                onClick={() => handleQuickDie(sides)}
              >
                {`d${sides}`}
              </button>
            ))}
          </div>
        </div>

        <form className="stack" onSubmit={handleSubmit} noValidate>
          <label>
            {ui.expressionLabel}
            <input
              type="text"
              dir="ltr"
              value={expression}
              placeholder={ui.expressionPlaceholder}
              autoComplete="off"
              spellCheck={false}
              onChange={(e) => {
                setExpression(e.target.value);
                if (errorMsg) setErrorMsg('');
              }}
            />
          </label>
          <p className="meta">{ui.expressionHint}</p>
          {displayedError && <p role="alert">{displayedError}</p>}

          <div className="actions">
            <button type="submit" className="btn primary">
              {ui.rollButton}
            </button>
            <button
              type="button"
              className="btn"
              disabled={history.length === 0}
              onClick={handleClearHistory}
            >
              {ui.clearHistoryButton}
            </button>
          </div>
        </form>

        <div className="stack">
          <span className="meta">{ui.presetsLabel}</span>
          <div className="actions" role="group" aria-label={ui.presetsLabel}>
            {PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                className="btn"
                dir="ltr"
                onClick={() => handlePreset(preset)}
              >
                {preset}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="stack panel">
        <h2>{ui.resultHeading}</h2>

        <div className="stack" aria-live="polite">
          <div>
            <p className="meta">{ui.totalLabel}</p>
            <span className="stat" dir="ltr">
              {latestRoll ? latestRoll.total : '—'}
            </span>
          </div>

          {latestRoll ? (
            <div className="stack">
              <p className="meta">
                <code className="output" dir="ltr">
                  {latestRoll.expression}
                </code>
              </p>

              <div className="stack">
                <span className="meta">{ui.breakdownLabel}</span>
                {latestRoll.terms.map((term, termIndex) => {
                  const signText =
                    termIndex === 0 ? (term.sign === -1 ? '−' : '') : term.sign === -1 ? '−' : '+';
                  return (
                    <div key={`${term.label}-${termIndex}`} style={chipRowStyle} dir="ltr">
                      {signText && <span className="meta">{signText}</span>}
                      <code className="output">{term.label}</code>
                      {term.dice ? (
                        term.dice.map((die, dieIndex) => {
                          const status = die.kept ? ui.keptDie : ui.droppedDie;
                          return (
                            <span
                              key={dieIndex}
                              style={die.kept ? keptChipStyle : droppedChipStyle}
                              aria-label={`${die.value} (${status})`}
                              title={status}
                            >
                              {die.value}
                            </span>
                          );
                        })
                      ) : (
                        <span style={keptChipStyle}>{term.constant ?? 0}</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <p className="meta">{ui.readyToRoll}</p>
          )}

          {activeStats && (
            <div className="row meta">
              <span>
                {ui.minLabel}{' '}
                <code className="output" dir="ltr">
                  {activeStats.minPossible}
                </code>
              </span>
              <span>
                {ui.maxLabel}{' '}
                <code className="output" dir="ltr">
                  {activeStats.maxPossible}
                </code>
              </span>
              <span>
                {ui.avgLabel}{' '}
                <code className="output" dir="ltr">
                  {formatAverage(activeStats.expectedAvg)}
                </code>
              </span>
            </div>
          )}

          <div className="actions">
            <Copy common={common} text={copySummary} />
          </div>
        </div>

        <div className="stack">
          <h3>{ui.historyHeading}</h3>
          {history.length === 0 ? (
            <p className="meta">{ui.historyEmpty}</p>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th scope="col">{ui.historyExpression}</th>
                    <th scope="col">{ui.historyBreakdown}</th>
                    <th scope="col">{ui.historyTotal}</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((entry) => (
                    <tr key={entry.id}>
                      <td>
                        <code className="output" dir="ltr">
                          {entry.expression}
                        </code>
                      </td>
                      <td>
                        <code className="output" dir="ltr">
                          {formatRollBreakdown(entry)}
                        </code>
                      </td>
                      <td>
                        <strong dir="ltr">{entry.total}</strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
