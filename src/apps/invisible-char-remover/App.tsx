import { useMemo, useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  analyzeInvisibleChars,
  DEFAULT_OPTIONS,
  DEFAULT_SAMPLE,
  type CleanupOptions,
  type HiddenAction,
  type HiddenCategory,
} from './invisible';

type ViewTab = 'cleaned' | 'revealed';

function getCategoryLabel(category: HiddenCategory, ui: Record<string, string>): string {
  switch (category) {
    case 'zero-width':
      return ui.catZeroWidth;
    case 'bidi':
      return ui.catBidi;
    case 'invisible-format':
      return ui.catInvisibleFormat;
    case 'special-space':
      return ui.catSpecialSpace;
    case 'control':
      return ui.catControl;
    case 'variation-selector':
      return ui.catVariationSelector;
  }
}

function getActionLabel(action: HiddenAction, ui: Record<string, string>): string {
  switch (action) {
    case 'removed':
      return ui.actRemoved;
    case 'replaced':
      return ui.actReplaced;
    case 'kept':
      return ui.actKept;
    case 'mixed':
      return ui.actMixed;
  }
}

export default function App({ lang, ui, common }: AppProps) {
  const [input, setInput] = useState(DEFAULT_SAMPLE);
  const [options, setOptions] = useState<CleanupOptions>(DEFAULT_OPTIONS);
  const [viewTab, setViewTab] = useState<ViewTab>('cleaned');

  const updateOption = <K extends keyof CleanupOptions>(key: K, value: CleanupOptions[K]) => {
    setOptions((prev) => ({ ...prev, [key]: value }));
  };

  const result = useMemo(() => analyzeInvisibleChars(input, options), [input, options]);

  const activeOutput = result.ok
    ? viewTab === 'cleaned'
      ? result.data.cleaned
      : result.data.revealed
    : '';
  const downloadName = viewTab === 'cleaned' ? 'cleaned.txt' : 'revealed.txt';

  return (
    <div className="stack">
      <div className="split">
        <div className="stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2>{ui.inputHeading}</h2>
            <div className="actions">
              <button
                type="button"
                className="btn"
                onClick={() => setInput(DEFAULT_SAMPLE)}
              >
                {ui.loadSample}
              </button>
              <button
                type="button"
                className="btn"
                disabled={!input}
                onClick={() => setInput('')}
              >
                {ui.clear}
              </button>
            </div>
          </div>

          <textarea
            aria-label={ui.inputHeading}
            rows={7}
            spellCheck={false}
            dir="ltr"
            placeholder={ui.placeholder}
            value={input}
            onChange={(e) => setInput(e.target.value)}
          />

          <div className="panel stack">
            <h3>{ui.optionsHeading}</h3>

            <label className="check">
              <input
                type="checkbox"
                checked={options.removeZeroWidth}
                onChange={(e) => updateOption('removeZeroWidth', e.target.checked)}
              />
              {ui.optRemoveZeroWidth}
            </label>

            <label
              className="check"
              style={{
                paddingInlineStart: '1.5rem',
                opacity: options.removeZeroWidth || options.removeSoftHyphens ? 1 : 0.6,
              }}
            >
              <input
                type="checkbox"
                checked={options.preserveEmojiZwj}
                disabled={!options.removeZeroWidth && !options.removeSoftHyphens}
                onChange={(e) => updateOption('preserveEmojiZwj', e.target.checked)}
              />
              {ui.optPreserveEmojiZwj}
            </label>

            <label className="check">
              <input
                type="checkbox"
                checked={options.removeBidiControls}
                onChange={(e) => updateOption('removeBidiControls', e.target.checked)}
              />
              {ui.optRemoveBidi}
            </label>

            <label className="check">
              <input
                type="checkbox"
                checked={options.removeSoftHyphens}
                onChange={(e) => updateOption('removeSoftHyphens', e.target.checked)}
              />
              {ui.optRemoveSoftHyphens}
            </label>

            <label className="check">
              <input
                type="checkbox"
                checked={options.removeControlChars}
                onChange={(e) => updateOption('removeControlChars', e.target.checked)}
              />
              {ui.optRemoveControls}
            </label>

            <label className="check">
              <input
                type="checkbox"
                checked={options.replaceSpecialSpaces}
                onChange={(e) => updateOption('replaceSpecialSpaces', e.target.checked)}
              />
              {ui.optReplaceSpaces}
            </label>

            <label className="check">
              <input
                type="checkbox"
                checked={options.replaceTabsWithSpaces}
                onChange={(e) => updateOption('replaceTabsWithSpaces', e.target.checked)}
              />
              {ui.optReplaceTabs}
            </label>
          </div>
        </div>

        <div className="panel stack">
          <h2>{ui.outputHeading}</h2>

          {!result.ok ? (
            <p role="alert">{ui.errorTooLarge}</p>
          ) : (
            <>
              <div className="pair" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))' }}>
                <div className="stat">
                  <span className="meta">{ui.statDetected}</span>
                  <strong>{formatNumber(lang, result.data.totalDetected)}</strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.statChanged}</span>
                  <strong>{formatNumber(lang, result.data.totalChanged)}</strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.statBytesSaved}</span>
                  <strong>
                    {formatNumber(lang, result.data.bytesSaved)} {ui.bytesUnit}
                  </strong>
                </div>
              </div>

              <div aria-live="polite" className="stack">
                {!input ? (
                  <p className="meta" style={{ margin: 0 }}>
                    {ui.emptyPrompt}
                  </p>
                ) : result.data.totalDetected === 0 ? (
                  <p className="meta" style={{ margin: 0 }}>
                    {ui.cleanStatus}
                  </p>
                ) : (
                  <p className="meta" style={{ margin: 0 }}>
                    {ui.foundStatusPrefix}{' '}
                    <strong>{formatNumber(lang, result.data.totalDetected)}</strong>{' '}
                    {ui.foundStatusMiddle}{' '}
                    <strong>{formatNumber(lang, result.data.summary.length)}</strong>{' '}
                    {ui.foundStatusSuffix}{' '}
                    ({ui.bytesBreakdownBefore} {formatNumber(lang, result.data.bytesBefore)} {ui.bytesUnit} ·{' '}
                    {ui.bytesBreakdownAfter} {formatNumber(lang, result.data.bytesAfter)} {ui.bytesUnit})
                  </p>
                )}

                {result.data.hasBidiWarning && (
                  <p
                    role="alert"
                    style={{
                      margin: 0,
                      padding: '0.65rem 0.85rem',
                      borderRadius: '0.5rem',
                      border: '1px solid #d97706',
                      backgroundColor: 'rgba(245, 158, 11, 0.12)',
                      fontWeight: 500,
                    }}
                  >
                    {result.data.hasTrojanSourceWarning
                      ? ui.bidiAlertStrong
                      : ui.bidiAlertMark}{' '}
                    <strong>
                      {ui.bidiDetectedCount} {formatNumber(lang, result.data.bidiCount)}
                    </strong>
                  </p>
                )}
              </div>

              <div className="actions" role="tablist" aria-label={ui.viewTabsLabel}>
                <button
                  type="button"
                  role="tab"
                  className={viewTab === 'cleaned' ? 'btn primary' : 'btn'}
                  aria-selected={viewTab === 'cleaned'}
                  onClick={() => setViewTab('cleaned')}
                >
                  {ui.tabCleaned}
                </button>
                <button
                  type="button"
                  role="tab"
                  className={viewTab === 'revealed' ? 'btn primary' : 'btn'}
                  aria-selected={viewTab === 'revealed'}
                  onClick={() => setViewTab('revealed')}
                >
                  {ui.tabRevealed}
                </button>
              </div>

              <pre
                className="output"
                dir="ltr"
                style={{
                  margin: 0,
                  minHeight: '6rem',
                  whiteSpace: 'pre-wrap',
                  overflowWrap: 'anywhere',
                }}
              >
                {activeOutput}
              </pre>

              <div className="actions">
                <Copy common={common} text={activeOutput} />
                <Download common={common} text={activeOutput} name={downloadName} />
              </div>
            </>
          )}
        </div>
      </div>

      {result.ok && result.data.summary.length > 0 && (
        <section className="panel stack" aria-labelledby="detected-codepoints-heading">
          <h2 id="detected-codepoints-heading">{ui.tableHeading}</h2>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colCodepoint}</th>
                  <th>{ui.colName}</th>
                  <th>{ui.colCategory}</th>
                  <th>{ui.colCount}</th>
                  <th>{ui.colAction}</th>
                </tr>
              </thead>
              <tbody>
                {result.data.summary.map((row) => (
                  <tr key={row.codePoint}>
                    <td dir="ltr">
                      <code className="output" dir="ltr">
                        {row.hex}
                      </code>{' '}
                      <span className="meta">[{row.tag}]</span>
                    </td>
                    <td dir="ltr">{row.name}</td>
                    <td>{getCategoryLabel(row.category, ui)}</td>
                    <td>{formatNumber(lang, row.count)}</td>
                    <td>{getActionLabel(row.action, ui)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
