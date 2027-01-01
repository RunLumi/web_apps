import { useEffect, useId, useRef, useState } from 'react';
import { IconArrowsShuffle, IconRepeat } from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import { MAX_ROTATE_PEOPLE, pairStats, recordRound, rotateRound, teams } from './teams';

export default function App({ ui, common }: AppProps) {
  const [source, setSource] = useState('');
  const [count, setCount] = useState('2');
  const [result, setResult] = useState<string[][]>([]);
  const [round, setRound] = useState(0);
  const [history, setHistory] = useState<Map<string, number>>(() => new Map());
  const names = source
    .split(/\r?\n/)
    .map((n) => n.trim())
    .filter(Boolean);
  const tooMany = names.length > 1000;
  const badCount = !Number.isInteger(+count) || +count < 2 || +count > Math.min(names.length, 50);
  const valid = !tooMany && !badCount;
  const showError = !valid && names.length > 0;
  const canRotate = valid && names.length <= MAX_ROTATE_PEOPLE;
  const errorId = useId();
  const resultHeading = useRef<HTMLHeadingElement>(null);
  // Focus the new teams so a screen reader reads the heading and the user can reach the list.
  useEffect(() => {
    if (result.length) resultHeading.current?.focus();
  }, [result]);

  const resetResults = () => {
    setResult([]);
    setRound(0);
    setHistory(new Map());
  };

  const generateFresh = () => {
    if (canRotate) {
      const next = rotateRound(names, +count, new Map());
      setResult(next.groups);
      setRound(1);
      setHistory(recordRound(new Map(), next.indexGroups));
    } else {
      setResult(teams(names, +count));
      setRound(0);
      setHistory(new Map());
    }
  };

  const rotateNext = () => {
    if (!canRotate) return;
    const next = rotateRound(names, +count, history);
    setResult(next.groups);
    setRound((prev) => prev + 1);
    setHistory((prev) => recordRound(prev, next.indexGroups));
  };

  const stats = round > 0 ? pairStats(history) : null;
  const name = (i: number) => ui.teamPrefix + (i + 1);
  const text = result.map((group, i) => name(i) + '\n' + group.join('\n')).join('\n\n');

  return (
    <div className="split">
      <div className="stack">
        <div className="row">
          <h2>
            {ui.people} ({names.length})
          </h2>
          <button
            className="btn"
            onClick={() => {
              setSource(source ? '' : 'An\nSam\nLan\nTú\nJo\nMinh\nVy');
              resetResults();
            }}
          >
            {source ? ui.clear : ui.tryExample}
          </button>
        </div>
        <label>
          {ui.onePerLine}
          <textarea
            rows={7}
            maxLength={100000}
            aria-invalid={showError && tooMany}
            aria-describedby={showError ? errorId : undefined}
            value={source}
            autoComplete="off"
            spellCheck={false}
            placeholder={'An\nSam\nLan\nTú'}
            onChange={(e) => {
              setSource(e.target.value);
              resetResults();
            }}
          />
        </label>
        {names.length !== new Set(names).size && <p>{ui.repeatedNotice}</p>}
        <label>
          {ui.numberOfTeams}
          <input
            type="number"
            min={2}
            max={Math.min(50, Math.max(2, names.length))}
            aria-invalid={showError && badCount}
            aria-describedby={showError ? errorId : undefined}
            value={count}
            onChange={(e) => {
              setCount(e.target.value);
              resetResults();
            }}
          />
        </label>
        {showError && (
          <p id={errorId} role="alert">
            {ui.errorRange}
          </p>
        )}
        <div className="actions">
          <button className="btn primary" disabled={!valid} onClick={generateFresh}>
            <IconArrowsShuffle size={20} aria-hidden />
            {result.length ? ui.shuffleAgain : ui.generateTeams}
          </button>
          {result.length > 0 && canRotate && (
            <button className="btn" type="button" onClick={rotateNext}>
              <IconRepeat size={20} aria-hidden />
              {ui.rotatePartners}
            </button>
          )}
        </div>
      </div>
      <div className="stack panel">
        <h2 ref={resultHeading} tabIndex={-1}>
          {ui.teamsHeading}
        </h2>
        {result.length ? (
          <>
            {stats && (
              <p className="muted" aria-live="polite">
                {round > 1
                  ? `${ui.round} ${round} · ${ui.repeatPairs}: ${stats.repeatedPairs}`
                  : `${ui.round} 1`}
              </p>
            )}
            <div className="stack table-scroll">
              {result.map((g, i) => (
                <section key={i}>
                  <h3>
                    {name(i)} ({g.length})
                  </h3>
                  <p>{g.join(' · ')}</p>
                </section>
              ))}
            </div>
            <div className="actions">
              <Copy common={common} text={text} />
              <Download common={common} text={text} name="teams.txt" />
            </div>
          </>
        ) : (
          <p>{ui.emptyNote}</p>
        )}
      </div>
    </div>
  );
}
