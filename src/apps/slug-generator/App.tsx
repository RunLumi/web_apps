import { useMemo, useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_SAMPLE,
  DEFAULT_SLUG_OPTIONS,
  generateSlugs,
  type OutputMode,
  type SlugOptions,
  type SlugSeparator,
} from './slug';

const MAX_UI_LENGTH = 500;

export default function App({ lang, ui, common }: AppProps) {
  const [source, setSource] = useState(DEFAULT_SAMPLE);
  const [options, setOptions] = useState<SlugOptions>(DEFAULT_SLUG_OPTIONS);
  const [mode, setMode] = useState<OutputMode>('plain');

  const result = useMemo(() => generateSlugs(source, options), [source, options]);

  const updateOption = <K extends keyof SlugOptions>(key: K, value: SlugOptions[K]) => {
    setOptions((prev) => ({ ...prev, [key]: value }));
  };

  const activeOutput = result.ok ? result.outputs[mode] : '';

  const downloadMeta =
    mode === 'csv'
      ? { name: 'slugs.csv', type: 'text/csv' }
      : mode === 'markdown'
        ? { name: 'slugs.md', type: 'text/markdown' }
        : { name: 'slugs.txt', type: 'text/plain' };

  const tabs: { id: OutputMode; label: string }[] = [
    { id: 'plain', label: ui.tabSlugs },
    { id: 'csv', label: ui.tabCsv },
    { id: 'markdown', label: ui.tabMarkdown },
  ];

  return (
    <div className="stack">
      <div className="split">
        <div className="stack">
          <div className="row">
            <h2>{ui.inputHeading}</h2>
            <button className="btn" type="button" onClick={() => setSource(source ? '' : DEFAULT_SAMPLE)}>
              {source ? ui.clear : ui.loadExample}
            </button>
          </div>
          <textarea
            aria-label={ui.inputHeading}
            spellCheck={false}
            rows={7}
            placeholder={ui.placeholder}
            value={source}
            onChange={(e) => setSource(e.target.value)}
          />
          <div className="pair">
            <label>
              {ui.separatorLabel}
              <select
                value={options.separator}
                onChange={(e) => updateOption('separator', e.target.value as SlugSeparator)}
              >
                <option value="-">{ui.separatorHyphen}</option>
                <option value="_">{ui.separatorUnderscore}</option>
                <option value=".">{ui.separatorDot}</option>
              </select>
            </label>
            <label>
              {ui.maxLengthLabel}
              <input
                type="number"
                min={0}
                max={MAX_UI_LENGTH}
                step={1}
                value={options.maxLength}
                onChange={(e) => {
                  const raw = e.target.value;
                  if (raw === '') {
                    updateOption('maxLength', 0);
                    return;
                  }
                  const parsed = Math.floor(Number(raw));
                  if (!Number.isFinite(parsed)) return;
                  updateOption('maxLength', Math.max(0, Math.min(MAX_UI_LENGTH, parsed)));
                }}
              />
            </label>
          </div>
          <div className="pair">
            <label>
              {ui.prefixLabel}
              <input
                type="text"
                dir="ltr"
                placeholder={ui.prefixPlaceholder}
                value={options.prefix}
                onChange={(e) => updateOption('prefix', e.target.value)}
              />
            </label>
            <label>
              {ui.suffixLabel}
              <input
                type="text"
                dir="ltr"
                placeholder={ui.suffixPlaceholder}
                value={options.suffix}
                onChange={(e) => updateOption('suffix', e.target.value)}
              />
            </label>
          </div>
          <label className="check">
            <input
              type="checkbox"
              checked={options.lowercase}
              onChange={(e) => updateOption('lowercase', e.target.checked)}
            />
            {ui.lowercaseLabel}
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={options.expandAmpersand}
              onChange={(e) => updateOption('expandAmpersand', e.target.checked)}
            />
            {ui.expandAmpersandLabel}
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={options.removeStopWords}
              onChange={(e) => updateOption('removeStopWords', e.target.checked)}
            />
            {ui.removeStopWordsLabel}
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={options.stripNumbers}
              onChange={(e) => updateOption('stripNumbers', e.target.checked)}
            />
            {ui.stripNumbersLabel}
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={options.smartTrim}
              disabled={options.maxLength <= 0}
              onChange={(e) => updateOption('smartTrim', e.target.checked)}
            />
            {ui.smartTrimLabel}
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={options.deduplicate}
              onChange={(e) => updateOption('deduplicate', e.target.checked)}
            />
            {ui.deduplicateLabel}
          </label>
          <div className="actions">
            <button
              className="btn"
              type="button"
              onClick={() => setOptions(DEFAULT_SLUG_OPTIONS)}
            >
              {ui.resetOptions}
            </button>
          </div>
        </div>

        <div className="panel stack">
          <h2>{ui.outputHeading}</h2>
          <div aria-live="polite">
            {!result.ok ? (
              <p role="alert">{ui.errorTooLarge}</p>
            ) : result.entries.length === 0 ? (
              <p className="meta">{ui.emptyPrompt}</p>
            ) : (
              <div className="pair">
                <div className="stat">
                  <span>{ui.statTotal}</span>
                  <strong>{formatNumber(lang, result.stats.total)}</strong>
                </div>
                <div className="stat">
                  <span>{ui.statDuplicates}</span>
                  <strong>{formatNumber(lang, result.stats.duplicates)}</strong>
                </div>
                <div className="stat">
                  <span>{ui.statAvgLength}</span>
                  <strong>{formatNumber(lang, result.stats.avgLength)}</strong>
                </div>
              </div>
            )}
          </div>

          <div className="actions" role="tablist" aria-label={ui.outputHeading}>
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={mode === tab.id}
                className={mode === tab.id ? 'btn primary' : 'btn'}
                onClick={() => setMode(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <pre className="output" dir="ltr">
            {activeOutput}
          </pre>

          <div className="actions">
            <Copy common={common} text={activeOutput} />
            <Download
              common={common}
              text={activeOutput}
              name={downloadMeta.name}
              type={downloadMeta.type}
            />
          </div>
        </div>
      </div>

      {result.ok && result.entries.length > 0 && (
        <div className="panel stack">
          <h2>{ui.tableHeading}</h2>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th scope="col">{ui.colOriginal}</th>
                  <th scope="col">{ui.colSlug}</th>
                  <th scope="col">{ui.colLength}</th>
                </tr>
              </thead>
              <tbody>
                {result.entries.map((entry, idx) => (
                  <tr key={`${idx}-${entry.original}`}>
                    <td>{entry.original}</td>
                    <td>
                      {entry.fullSlug ? (
                        <code className="output" dir="ltr">
                          {entry.fullSlug}
                        </code>
                      ) : (
                        <span className="meta">{ui.emptySlug}</span>
                      )}
                      {entry.isDuplicate && (
                        <>
                          {' '}
                          <span className="meta">({ui.duplicateBadge})</span>
                        </>
                      )}
                    </td>
                    <td>{formatNumber(lang, entry.length)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
