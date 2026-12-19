import { useMemo, useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import { processLines, type LineResult, type SortMode } from './lines';

const sample = [
  '  Banana ',
  'Apple',
  'apple',
  '',
  'Orange',
  '  Mango',
  'banana',
  'Cherry  ',
  'Mango',
  'Grape',
].join('\n');

export default function App({ lang, ui, common }: AppProps) {
  const [source, setSource] = useState(sample);
  const [sort, setSort] = useState<SortMode>('asc');
  const [dedupe, setDedupe] = useState(true);
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [trimLines, setTrimLines] = useState(true);
  const [removeEmpty, setRemoveEmpty] = useState(true);

  const localeCode = getLocale(lang).code;

  const { result, error } = useMemo<{ result?: LineResult; error: boolean }>(() => {
    if (!source) return { error: false };
    try {
      return {
        result: processLines(source, {
          dedupe,
          caseSensitive,
          trimLines,
          removeEmpty,
          sort,
          locale: localeCode,
        }),
        error: false,
      };
    } catch {
      return { error: true };
    }
  }, [source, dedupe, caseSensitive, trimLines, removeEmpty, sort, localeCode]);

  return (
    <div className="split">
      <div className="stack">
        <div className="row">
          <h2>{ui.inputHeading}</h2>
          <button className="btn" onClick={() => setSource(source ? '' : sample)}>
            {source ? ui.clear : ui.loadExample}
          </button>
        </div>
        <textarea
          aria-label={ui.inputHeading}
          spellCheck={false}
          rows={10}
          placeholder={ui.placeholder}
          value={source}
          onChange={(e) => setSource(e.target.value)}
        />
        <label>
          {ui.sortLabel}
          <select value={sort} onChange={(e) => setSort(e.target.value as SortMode)}>
            <option value="none">{ui.sortNone}</option>
            <option value="asc">{ui.sortAsc}</option>
            <option value="desc">{ui.sortDesc}</option>
            <option value="length-asc">{ui.sortLengthAsc}</option>
            <option value="length-desc">{ui.sortLengthDesc}</option>
            <option value="numeric-asc">{ui.sortNumericAsc}</option>
            <option value="numeric-desc">{ui.sortNumericDesc}</option>
          </select>
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={dedupe}
            onChange={(e) => setDedupe(e.target.checked)}
          />
          {ui.dedupe}
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={caseSensitive}
            onChange={(e) => setCaseSensitive(e.target.checked)}
          />
          {ui.caseSensitive}
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={trimLines}
            onChange={(e) => setTrimLines(e.target.checked)}
          />
          {ui.trimLines}
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={removeEmpty}
            onChange={(e) => setRemoveEmpty(e.target.checked)}
          />
          {ui.removeEmpty}
        </label>
      </div>
      <div className="panel stack">
        <h2>{ui.outputHeading}</h2>
        <div aria-live="polite">
          {error ? (
            <p role="alert">{ui.errorLimit}</p>
          ) : result ? (
            <p className="meta">
              {formatNumber(lang, result.inputLines)} {ui.inputLines} ·{' '}
              {formatNumber(lang, result.outputLines)} {ui.outputLines} ·{' '}
              {formatNumber(lang, result.removedDuplicates)} {ui.removedDuplicates}
              {result.removedEmpty > 0
                ? ` · ${formatNumber(lang, result.removedEmpty)} ${ui.removedEmpty}`
                : ''}
            </p>
          ) : (
            <p>{ui.emptyPrompt}</p>
          )}
        </div>
        <pre dir="ltr">{result?.output ?? ''}</pre>
        {result && result.topDuplicates.length > 0 && (
          <div className="stack">
            <h3>{ui.topDuplicatesHeading}</h3>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.duplicateLineCol}</th>
                    <th>{ui.duplicateCountCol}</th>
                  </tr>
                </thead>
                <tbody>
                  {result.topDuplicates.map((entry, index) => (
                    <tr key={index}>
                      <td dir="ltr">{entry.value || ui.emptyLineLabel}</td>
                      <td>{formatNumber(lang, entry.count)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
        <div className="actions">
          <Copy common={common} text={result?.output ?? ''} />
          <Download common={common} text={result?.output ?? ''} name="cleaned-lines.txt" />
        </div>
      </div>
    </div>
  );
}
