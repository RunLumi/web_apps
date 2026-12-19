import { useState } from 'react';
import { IconArrowsShuffle } from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import { teams } from './teams';

export default function App({ ui, common }: AppProps) {
  const [source, setSource] = useState('');
  const [count, setCount] = useState('2');
  const [result, setResult] = useState<string[][]>([]);
  const names = source
    .split(/\r?\n/)
    .map((n) => n.trim())
    .filter(Boolean);
  const valid =
    names.length <= 1000 &&
    Number.isInteger(+count) &&
    +count >= 2 &&
    +count <= Math.min(names.length, 50);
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
              setResult([]);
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
            value={source}
            autoComplete="off"
            spellCheck={false}
            placeholder={'An\nSam\nLan\nTú'}
            onChange={(e) => {
              setSource(e.target.value);
              setResult([]);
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
            value={count}
            onChange={(e) => {
              setCount(e.target.value);
              setResult([]);
            }}
          />
        </label>
        {!valid && names.length > 0 && <p role="alert">{ui.errorRange}</p>}
        <button
          className="btn primary"
          disabled={!valid}
          onClick={() => setResult(teams(names, +count))}
        >
          <IconArrowsShuffle size={20} />
          {result.length ? ui.shuffleAgain : ui.generateTeams}
        </button>
      </div>
      <div className="stack panel">
        <h2>{ui.teamsHeading}</h2>
        {result.length ? (
          <>
            <div className="stack table-scroll" aria-live="polite">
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
