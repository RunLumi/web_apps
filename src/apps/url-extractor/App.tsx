import { useMemo, useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  extractUrls,
  formatOutput,
  SAMPLE_TEXT,
  type ExtractResult,
  type OutputMode,
  type SortOrder,
} from './extract';

const OUTPUT_MODES: readonly OutputMode[] = ['urls', 'domains', 'markdown', 'csv'];

export default function App({ lang, ui, common }: AppProps) {
  const [source, setSource] = useState(SAMPLE_TEXT);
  const [outputMode, setOutputMode] = useState<OutputMode>('urls');
  const [sortOrder, setSortOrder] = useState<SortOrder>('original');
  const [dedupe, setDedupe] = useState(true);
  const [stripWww, setStripWww] = useState(false);
  const [stripTracking, setStripTracking] = useState(false);

  const { result, error } = useMemo<{ result?: ExtractResult; error: boolean }>(() => {
    if (!source) return { error: false };
    try {
      return {
        result: extractUrls(source, {
          dedupe,
          stripWww,
          stripTracking,
          sortOrder,
        }),
        error: false,
      };
    } catch {
      return { error: true };
    }
  }, [source, dedupe, stripWww, stripTracking, sortOrder]);

  const formattedOutput = useMemo(() => {
    if (!result) return '';
    return formatOutput(result, outputMode, sortOrder);
  }, [result, outputMode, sortOrder]);

  const modeLabel = (mode: OutputMode): string => {
    if (mode === 'urls') return ui.modeUrls;
    if (mode === 'domains') return ui.modeDomains;
    if (mode === 'markdown') return ui.modeMarkdown;
    return ui.modeCsv;
  };

  const downloadName = outputMode === 'csv' ? 'extracted-urls.csv' : 'extracted-urls.txt';
  const downloadType = outputMode === 'csv' ? 'text/csv' : 'text/plain';

  return (
    <div className="split">
      <div className="stack">
        <div className="row">
          <h2>{ui.inputHeading}</h2>
          <button
            type="button"
            className="btn"
            onClick={() => setSource(source ? '' : SAMPLE_TEXT)}
          >
            {source ? ui.clear : ui.loadSample}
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
          <select
            value={sortOrder}
            onChange={(e) => {
              const value = e.target.value;
              if (value === 'original' || value === 'alpha' || value === 'domain') {
                setSortOrder(value);
              }
            }}
          >
            <option value="original">{ui.sortOriginal}</option>
            <option value="alpha">{ui.sortAlpha}</option>
            <option value="domain">{ui.sortDomain}</option>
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
            checked={stripWww}
            onChange={(e) => setStripWww(e.target.checked)}
          />
          {ui.stripWww}
        </label>

        <label className="check">
          <input
            type="checkbox"
            checked={stripTracking}
            onChange={(e) => setStripTracking(e.target.checked)}
          />
          {ui.stripTracking}
        </label>

        <p className="meta">{ui.safetyNote}</p>
      </div>

      <div className="panel stack">
        <h2>{ui.outputHeading}</h2>

        <div className="actions" role="group" aria-label={ui.outputModeLabel}>
          {OUTPUT_MODES.map((mode) => (
            <button
              key={mode}
              type="button"
              className={outputMode === mode ? 'btn primary' : 'btn'}
              aria-pressed={outputMode === mode}
              onClick={() => setOutputMode(mode)}
            >
              {modeLabel(mode)}
            </button>
          ))}
        </div>

        <div aria-live="polite">
          {error ? (
            <p role="alert">{ui.errorLimit}</p>
          ) : result && result.totalFound > 0 ? (
            <div className="row">
              <div className="stat">
                <strong>{formatNumber(lang, result.totalFound)}</strong>{' '}
                <span>{ui.statTotal}</span>
              </div>
              <div className="stat">
                <strong>{formatNumber(lang, result.uniqueUrls)}</strong>{' '}
                <span>{ui.statUniqueUrls}</span>
              </div>
              <div className="stat">
                <strong>{formatNumber(lang, result.uniqueDomains)}</strong>{' '}
                <span>{ui.statUniqueDomains}</span>
              </div>
            </div>
          ) : result ? (
            <p>{ui.noUrlsFound}</p>
          ) : (
            <p>{ui.emptyPrompt}</p>
          )}
        </div>

        <pre className="output" dir="ltr">
          {formattedOutput}
        </pre>

        <div className="actions">
          <Copy common={common} text={formattedOutput} />
          <Download
            common={common}
            text={formattedOutput}
            name={downloadName}
            type={downloadType}
          />
        </div>

        {result && result.domains.length > 0 && (
          <div className="stack">
            <h3>{ui.domainTableHeading}</h3>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colDomain}</th>
                    <th>{ui.colTotalLinks}</th>
                    <th>{ui.colUniqueUrls}</th>
                  </tr>
                </thead>
                <tbody>
                  {result.domains.map((entry) => (
                    <tr key={entry.domain}>
                      <td dir="ltr">{entry.domain}</td>
                      <td>{formatNumber(lang, entry.count)}</td>
                      <td>{formatNumber(lang, entry.uniqueUrls)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
