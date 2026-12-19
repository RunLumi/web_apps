import { useMemo, useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import { stripDiacritics, type StripMode, type StripResult } from './strip';

const sample = ['Hà Nội · Đà Nẵng · Phở bò', 'Straße · Crème brûlée · Łódź'].join('\n');

export default function App({ lang, ui, common }: AppProps) {
  const [source, setSource] = useState(sample);
  const [mode, setMode] = useState<StripMode>('plain');
  const [expandLigatures, setExpandLigatures] = useState(true);
  const [lowercase, setLowercase] = useState(false);
  const [collapseSpaces, setCollapseSpaces] = useState(true);

  const { result, error } = useMemo<{ result?: StripResult; error: boolean }>(() => {
    if (!source) return { error: false };
    try {
      return {
        result: stripDiacritics(source, {
          mode,
          expandLigatures,
          lowercase,
          collapseSpaces,
        }),
        error: false,
      };
    } catch {
      return { error: true };
    }
  }, [source, mode, expandLigatures, lowercase, collapseSpaces]);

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
          {ui.modeLabel}
          <select value={mode} onChange={(e) => setMode(e.target.value as StripMode)}>
            <option value="plain">{ui.modePlain}</option>
            <option value="ascii">{ui.modeAscii}</option>
            <option value="slug">{ui.modeSlug}</option>
          </select>
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={expandLigatures}
            onChange={(e) => setExpandLigatures(e.target.checked)}
          />
          {ui.expandLigatures}
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={lowercase}
            disabled={mode === 'slug'}
            onChange={(e) => setLowercase(e.target.checked)}
          />
          {ui.lowercase}
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={collapseSpaces}
            disabled={mode === 'slug'}
            onChange={(e) => setCollapseSpaces(e.target.checked)}
          />
          {ui.collapseSpaces}
        </label>
      </div>
      <div className="panel stack">
        <h2>{ui.outputHeading}</h2>
        <div aria-live="polite">
          {error ? (
            <p role="alert">{ui.errorLimit}</p>
          ) : result ? (
            <p className="meta">
              {formatNumber(lang, result.changedChars)} {ui.changedChars} ·{' '}
              {formatNumber(lang, result.outputLength)} {ui.characters}
            </p>
          ) : (
            <p>{ui.emptyPrompt}</p>
          )}
        </div>
        <pre dir="ltr">{result?.output ?? ''}</pre>
        <div className="actions">
          <Copy common={common} text={result?.output ?? ''} />
          <Download common={common} text={result?.output ?? ''} name="clean-text.txt" />
        </div>
      </div>
    </div>
  );
}
