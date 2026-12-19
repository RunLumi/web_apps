import { useMemo, useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_SAMPLE,
  SMARTEN_SAMPLE,
  convertQuotes,
  type QuoteMode,
  type QuoteResult,
  type QuoteStyle,
} from './quotes';

export default function App({ lang, ui, common }: AppProps) {
  const [source, setSource] = useState(DEFAULT_SAMPLE);
  const [mode, setMode] = useState<QuoteMode>('straighten');
  const [style, setStyle] = useState<QuoteStyle>('english');
  const [convertDashes, setConvertDashes] = useState(true);
  const [convertEllipsis, setConvertEllipsis] = useState(true);
  const [convertSpaces, setConvertSpaces] = useState(true);

  const { result, error } = useMemo<{ result?: QuoteResult; error: boolean }>(() => {
    if (!source) return { error: false };
    try {
      return {
        result: convertQuotes(source, {
          mode,
          style,
          convertDashes,
          convertEllipsis,
          convertSpaces,
        }),
        error: false,
      };
    } catch {
      return { error: true };
    }
  }, [source, mode, style, convertDashes, convertEllipsis, convertSpaces]);

  const handleLoadOrClear = () => {
    if (source) {
      setSource('');
      return;
    }
    setSource(mode === 'smarten' ? SMARTEN_SAMPLE : DEFAULT_SAMPLE);
  };

  return (
    <div className="split">
      <div className="stack">
        <div className="row">
          <h2>{ui.inputHeading}</h2>
          <button type="button" className="btn" onClick={handleLoadOrClear}>
            {source ? ui.clear : ui.loadExample}
          </button>
        </div>

        <textarea
          aria-label={ui.inputHeading}
          spellCheck={false}
          rows={9}
          placeholder={ui.placeholder}
          value={source}
          onChange={(e) => setSource(e.target.value)}
        />

        <div className="stack">
          <span className="meta">{ui.modeLabel}</span>
          <div className="actions" role="group" aria-label={ui.modeLabel}>
            <button
              type="button"
              className={mode === 'straighten' ? 'btn primary' : 'btn'}
              aria-pressed={mode === 'straighten'}
              onClick={() => setMode('straighten')}
            >
              {ui.modeStraighten}
            </button>
            <button
              type="button"
              className={mode === 'smarten' ? 'btn primary' : 'btn'}
              aria-pressed={mode === 'smarten'}
              onClick={() => setMode('smarten')}
            >
              {ui.modeSmarten}
            </button>
          </div>
        </div>

        {mode === 'smarten' && (
          <label>
            {ui.styleLabel}
            <select value={style} onChange={(e) => setStyle(e.target.value as QuoteStyle)}>
              <option value="english">{ui.styleEnglish}</option>
              <option value="french">{ui.styleFrench}</option>
              <option value="german">{ui.styleGerman}</option>
            </select>
          </label>
        )}

        <label className="check">
          <input
            type="checkbox"
            checked={convertDashes}
            onChange={(e) => setConvertDashes(e.target.checked)}
          />
          {mode === 'straighten' ? ui.convertDashesStraighten : ui.convertDashesSmarten}
        </label>

        <label className="check">
          <input
            type="checkbox"
            checked={convertEllipsis}
            onChange={(e) => setConvertEllipsis(e.target.checked)}
          />
          {mode === 'straighten' ? ui.convertEllipsisStraighten : ui.convertEllipsisSmarten}
        </label>

        <label className="check">
          <input
            type="checkbox"
            checked={convertSpaces}
            disabled={mode === 'smarten'}
            onChange={(e) => setConvertSpaces(e.target.checked)}
          />
          {ui.convertSpaces}
        </label>
      </div>

      <div className="panel stack">
        <h2>{ui.outputHeading}</h2>

        <div aria-live="polite" className="stack">
          {error ? (
            <p role="alert">{ui.errorLimit}</p>
          ) : result ? (
            <>
              <div className="stat">
                <span>{ui.totalLabel}</span>
                <strong>{formatNumber(lang, result.counts.total)}</strong>
              </div>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.categoryHeading}</th>
                      <th>{ui.countHeading}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>{ui.countDoubleQuotes}</td>
                      <td>{formatNumber(lang, result.counts.doubleQuotes)}</td>
                    </tr>
                    <tr>
                      <td>{ui.countSingleQuotes}</td>
                      <td>{formatNumber(lang, result.counts.singleQuotes)}</td>
                    </tr>
                    <tr>
                      <td>{ui.countDashes}</td>
                      <td>{formatNumber(lang, result.counts.dashes)}</td>
                    </tr>
                    <tr>
                      <td>{ui.countEllipses}</td>
                      <td>{formatNumber(lang, result.counts.ellipses)}</td>
                    </tr>
                    <tr>
                      <td>{ui.countSpaces}</td>
                      <td>{formatNumber(lang, result.counts.spaces)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <p className="meta">{ui.emptyPrompt}</p>
          )}
        </div>

        <pre className="output" dir="ltr">
          {result?.output ?? ''}
        </pre>

        <div className="actions">
          <Copy common={common} text={result?.output ?? ''} />
          <Download
            common={common}
            text={result?.output ?? ''}
            name={mode === 'straighten' ? 'straight-quotes.txt' : 'smart-quotes.txt'}
          />
        </div>
      </div>
    </div>
  );
}
