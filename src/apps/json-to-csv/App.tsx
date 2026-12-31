import { useEffect, useId, useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, localeDefaults } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import type { InputFormat, convert } from './convert';

const sample = JSON.stringify(
  [
    { city: 'Huế', orders: 12, owner: { name: 'Mai' } },
    { city: 'Hà Nội', orders: 8, owner: { name: 'An' } },
  ],
  null,
  2,
);

export default function App({ lang, ui, common }: AppProps) {
  const [source, setSource] = useState(sample);
  const [sep, setSep] = useState<string>(() => localeDefaults(lang).csvDelimiter);
  const [safe, setSafe] = useState(true);
  const [format, setFormat] = useState<InputFormat>('auto');
  const [out, setOut] = useState<ReturnType<typeof convert>>();
  const [error, setError] = useState('');
  const errorId = useId();
  const previewId = useId();

  useEffect(() => {
    setOut(undefined);
    setError('');
    if (!source.trim()) return;
    let worker: Worker | undefined;
    const timer = setTimeout(() => {
      try {
        worker = new Worker(new URL('./convert.worker.ts', import.meta.url), { type: 'module' });
        worker.onmessage = ({ data }) => {
          if (data.error) setError(data.error);
          else setOut(data);
          worker?.terminate();
        };
        worker.onerror = () => setError('worker');
        worker.postMessage({ source, sep, safe, format });
      } catch {
        setError('worker');
      }
    }, 160);
    return () => {
      clearTimeout(timer);
      worker?.terminate();
    };
  }, [source, sep, safe, format]);

  const errors: Record<string, string> = {
    limit: ui.errorLimit,
    shape: ui.errorShape,
    worker: ui.errorWorker,
  };

  return (
    <div className="split">
      <div className="stack">
        <div className="row">
          <h2>JSON</h2>
          <button className="btn" onClick={() => setSource(source ? '' : sample)}>
            {source ? ui.clear : ui.loadExample}
          </button>
        </div>
        <textarea
          aria-label="JSON"
          spellCheck={false}
          rows={10}
          aria-invalid={error !== ''}
          aria-describedby={error ? errorId : undefined}
          placeholder='[{"id": 1}]'
          value={source}
          onChange={(e) => setSource(e.target.value)}
        />
        <label>
          {ui.inputFormat}
          <select value={format} onChange={(e) => setFormat(e.target.value as InputFormat)}>
            <option value="auto">{ui.formatAuto}</option>
            <option value="json">{ui.formatJson}</option>
            <option value="jsonl">{ui.formatJsonl}</option>
          </select>
        </label>
        <label>
          {ui.delimiter}
          <select value={sep} onChange={(e) => setSep(e.target.value)}>
            <option value=",">{ui.comma} (,)</option>
            <option value=";">{ui.semicolon} (;)</option>
          </select>
        </label>
        <label className="check">
          <input type="checkbox" checked={safe} onChange={(e) => setSafe(e.target.checked)} />
          {ui.guardFormulas}
        </label>
      </div>
      <div className="panel stack">
        <h2 id={previewId}>{ui.previewHeading}</h2>
        <div aria-live="polite">
          {error ? (
            <p id={errorId} role="alert">
              {errors[error] ?? ui.errorInvalid}
            </p>
          ) : out ? (
            <p className="meta">
              {/* Label first: a noun after a count changes form by number in many languages. */}
              {ui.rows}: {formatNumber(lang, out.rows)} · {ui.columns}: {formatNumber(lang, out.columns)}{' '}
              · {ui.firstFiveRows} · {out.format === 'jsonl' ? ui.formatJsonl : ui.formatJson}
            </p>
          ) : (
            <p>{source.trim() ? ui.converting : ui.emptyPrompt}</p>
          )}
        </div>
        <pre tabIndex={0} role="region" aria-labelledby={previewId} dir="ltr">
          {out?.preview}
        </pre>
        <div className="actions">
          <Download
            common={common}
            text={out ? '\ufeff' + out.csv : ''}
            name="data.csv"
            type="text/csv"
          />
          <Copy common={common} text={out?.csv || ''} />
        </div>
      </div>
    </div>
  );
}
