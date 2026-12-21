import { useId, useMemo, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconArrowsExchange,
  IconCircleCheck,
  IconCode,
  IconColumns,
  IconFileCode,
  IconInfoCircle,
  IconMaximize,
  IconMinimize,
  IconRefresh,
  IconSparkles,
  IconTrash,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  computeLineDiff,
  DEFAULT_BEAUTIFY_OPTIONS,
  DEFAULT_MINIFY_OPTIONS,
  formatCss,
  getByteLength,
  MAX_CSS_BYTES,
  PRESET_ORDER,
  SAMPLE_PRESETS,
  type BeautifyOptions,
  type CssIssueCode,
  type CssMode,
  type IndentStyle,
  type MinifyOptions,
  type PresetId,
} from './cssFormat';

type OutputView = 'output' | 'diff';

const PRESET_LABEL_KEYS: Record<PresetId, string> = {
  'design-system': 'presetDesignSystem',
  'minified-bundle': 'presetMinifiedBundle',
  'keyframes-calc': 'presetKeyframesCalc',
};

const ISSUE_LABEL_KEYS: Record<CssIssueCode, string> = {
  unclosedComment: 'issueUnclosedComment',
  unclosedString: 'issueUnclosedString',
  unclosedBrace: 'issueUnclosedBrace',
  unexpectedClosingBrace: 'issueUnexpectedClosingBrace',
  unclosedParen: 'issueUnclosedParen',
  unexpectedClosingParen: 'issueUnexpectedClosingParen',
  unclosedBracket: 'issueUnclosedBracket',
  unexpectedClosingBracket: 'issueUnexpectedClosingBracket',
};

function fmtInt(lang: AppProps['lang'], n: number): string {
  return formatNumber(lang, n, { maximumFractionDigits: 0 });
}

function formatByteCount(lang: AppProps['lang'], bytes: number, unitLabel: string): string {
  return `${fmtInt(lang, bytes)} ${unitLabel}`;
}

export default function App({ lang, ui, common }: AppProps<Record<string, string>>) {
  const uid = useId();
  const dir = getLocale(lang).dir;

  const [activePreset, setActivePreset] = useState<PresetId | null>('design-system');
  const [input, setInput] = useState<string>(SAMPLE_PRESETS['design-system']);
  const [mode, setMode] = useState<CssMode>('minify');
  const [minifyOpts, setMinifyOpts] = useState<MinifyOptions>(DEFAULT_MINIFY_OPTIONS);
  const [beautifyOpts, setBeautifyOpts] = useState<BeautifyOptions>(DEFAULT_BEAUTIFY_OPTIONS);
  const [outputView, setOutputView] = useState<OutputView>('output');

  const inputBytes = useMemo(() => getByteLength(input), [input]);
  const exceedsLimit = inputBytes > MAX_CSS_BYTES;

  const result = useMemo(() => {
    if (exceedsLimit) return null;
    return formatCss(input, { mode, minify: minifyOpts, beautify: beautifyOpts });
  }, [input, mode, minifyOpts, beautifyOpts, exceedsLimit]);

  const diffRows = useMemo(() => {
    if (outputView !== 'diff' || !result) return [];
    return computeLineDiff(input, result.output);
  }, [outputView, input, result]);

  const applyPreset = (presetId: PresetId) => {
    setActivePreset(presetId);
    setInput(SAMPLE_PRESETS[presetId]);
    if (presetId === 'minified-bundle') {
      setMode('beautify');
    } else if (presetId === 'design-system' || presetId === 'keyframes-calc') {
      setMode('minify');
    }
  };

  const handleInputChange = (value: string) => {
    setInput(value);
    setActivePreset(null);
  };

  const handleSwap = () => {
    if (!result || !result.output) return;
    setInput(result.output);
    setActivePreset(null);
    setMode((prev) => (prev === 'minify' ? 'beautify' : 'minify'));
  };

  const handleClear = () => {
    setInput('');
    setActivePreset(null);
  };

  const handleReset = () => {
    setMinifyOpts(DEFAULT_MINIFY_OPTIONS);
    setBeautifyOpts(DEFAULT_BEAUTIFY_OPTIONS);
    setOutputView('output');
    setActivePreset('design-system');
    setMode('minify');
    setInput(SAMPLE_PRESETS['design-system']);
  };

  const downloadName = mode === 'minify' ? 'styles.min.css' : 'styles.css';

  const savingsDisplay = useMemo(() => {
    if (!result || result.stats.originalBytes === 0) {
      return { text: formatPercent(lang, 0), sub: ui.statsUnchanged };
    }
    const delta = result.stats.byteDelta;
    if (delta < 0) {
      return {
        text: formatPercent(lang, Math.abs(result.stats.savingsFraction)),
        sub: `${ui.statsSaved} · ${fmtInt(lang, delta)} ${ui.bytesUnit}`,
      };
    }
    if (delta > 0) {
      return {
        text: `+${formatPercent(lang, Math.abs(result.stats.savingsFraction))}`,
        sub: `${ui.statsExpanded} · +${fmtInt(lang, delta)} ${ui.bytesUnit}`,
      };
    }
    return { text: formatPercent(lang, 0), sub: ui.statsUnchanged };
  }, [lang, result, ui]);

  const diffTruncated = useMemo(() => {
    if (!result || outputView !== 'diff') return false;
    return result.stats.originalLines > 350 || result.stats.outputLines > 350;
  }, [result, outputView]);

  return (
    <div className="stack" dir={dir}>
      {/* Top toolbar: presets, mode switch, actions */}
      <section className="panel stack">
        <div
          className="row"
          style={{
            flexWrap: 'wrap',
            gap: '0.75rem',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
          }}
        >
          <div className="stack" style={{ gap: '0.35rem' }}>
            <span
              className="meta"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
            >
              <IconSparkles size={15} aria-hidden="true" />
              {ui.presetsLabel}
            </span>
            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
              {PRESET_ORDER.map((presetId) => (
                <button
                  key={presetId}
                  type="button"
                  className={`btn ${activePreset === presetId ? 'primary' : ''}`}
                  aria-pressed={activePreset === presetId}
                  onClick={() => applyPreset(presetId)}
                >
                  {ui[PRESET_LABEL_KEYS[presetId]]}
                </button>
              ))}
            </div>
          </div>

          <div className="stack" style={{ gap: '0.35rem' }}>
            <span className="meta">{ui.modeLabel}</span>
            <div
              role="tablist"
              aria-label={ui.modeLabel}
              className="actions"
              style={{ flexWrap: 'wrap', gap: '0.45rem' }}
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'minify'}
                className={`btn ${mode === 'minify' ? 'primary' : ''}`}
                onClick={() => setMode('minify')}
              >
                <IconMinimize size={17} aria-hidden="true" />
                {ui.modeMinify}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'beautify'}
                className={`btn ${mode === 'beautify' ? 'primary' : ''}`}
                onClick={() => setMode('beautify')}
              >
                <IconMaximize size={17} aria-hidden="true" />
                {ui.modeBeautify}
              </button>
            </div>
          </div>
        </div>

        <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
          <button
            type="button"
            className="btn"
            disabled={!result || !result.output}
            onClick={handleSwap}
          >
            <IconArrowsExchange size={17} aria-hidden="true" />
            {ui.swapAction}
          </button>
          <button type="button" className="btn" disabled={!input} onClick={handleClear}>
            <IconTrash size={17} aria-hidden="true" />
            {ui.clearAction}
          </button>
          <button type="button" className="btn" onClick={handleReset}>
            <IconRefresh size={17} aria-hidden="true" />
            {ui.resetAction}
          </button>
        </div>
      </section>

      {/* Size limit alert */}
      {exceedsLimit && (
        <div
          className="panel"
          role="alert"
          style={{ borderColor: 'var(--bad, #dc2626)' }}
        >
          <div
            className="row"
            style={{ gap: '0.5rem', justifyContent: 'flex-start', alignItems: 'center' }}
          >
            <IconAlertTriangle size={18} aria-hidden="true" />
            <strong>{ui.errorLimitTitle}</strong>
          </div>
          <p className="meta" style={{ margin: '0.35rem 0 0' }}>
            {ui.errorLimitBody}{' '}
            <span style={{ fontVariantNumeric: 'tabular-nums' }}>
              ({formatByteCount(lang, inputBytes, ui.bytesUnit)} /{' '}
              {formatByteCount(lang, MAX_CSS_BYTES, ui.bytesUnit)})
            </span>
          </p>
        </div>
      )}

      {/* Mode-specific options panel */}
      <section className="panel stack">
        <div
          className="row"
          style={{ gap: '0.45rem', justifyContent: 'flex-start', alignItems: 'center' }}
        >
          <IconAdjustments size={18} aria-hidden="true" />
          <h2 style={{ margin: 0, fontSize: '1rem' }}>
            {mode === 'minify' ? ui.minifyOptionsHeading : ui.beautifyOptionsHeading}
          </h2>
        </div>

        {mode === 'minify' ? (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '0.6rem',
            }}
          >
            <label
              htmlFor={`${uid}-rm-comments`}
              style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', cursor: 'pointer' }}
            >
              <input
                id={`${uid}-rm-comments`}
                type="checkbox"
                checked={minifyOpts.removeComments}
                onChange={(e) =>
                  setMinifyOpts((prev) => ({ ...prev, removeComments: e.target.checked }))
                }
              />
              <span>{ui.optRemoveComments}</span>
            </label>

            <label
              htmlFor={`${uid}-keep-bang`}
              style={{
                display: 'flex',
                gap: '0.5rem',
                alignItems: 'center',
                cursor: minifyOpts.removeComments ? 'pointer' : 'not-allowed',
                opacity: minifyOpts.removeComments ? 1 : 0.6,
              }}
            >
              <input
                id={`${uid}-keep-bang`}
                type="checkbox"
                disabled={!minifyOpts.removeComments}
                checked={minifyOpts.preserveImportantComments}
                onChange={(e) =>
                  setMinifyOpts((prev) => ({
                    ...prev,
                    preserveImportantComments: e.target.checked,
                  }))
                }
              />
              <span>{ui.optPreserveImportant}</span>
            </label>

            <label
              htmlFor={`${uid}-hex`}
              style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', cursor: 'pointer' }}
            >
              <input
                id={`${uid}-hex`}
                type="checkbox"
                checked={minifyOpts.shortenHex}
                onChange={(e) =>
                  setMinifyOpts((prev) => ({ ...prev, shortenHex: e.target.checked }))
                }
              />
              <span>{ui.optShortenHex}</span>
            </label>

            <label
              htmlFor={`${uid}-zero`}
              style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', cursor: 'pointer' }}
            >
              <input
                id={`${uid}-zero`}
                type="checkbox"
                checked={minifyOpts.removeZeroUnits}
                onChange={(e) =>
                  setMinifyOpts((prev) => ({ ...prev, removeZeroUnits: e.target.checked }))
                }
              />
              <span>{ui.optRemoveZeroUnits}</span>
            </label>

            <label
              htmlFor={`${uid}-dec`}
              style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', cursor: 'pointer' }}
            >
              <input
                id={`${uid}-dec`}
                type="checkbox"
                checked={minifyOpts.shortenDecimals}
                onChange={(e) =>
                  setMinifyOpts((prev) => ({ ...prev, shortenDecimals: e.target.checked }))
                }
              />
              <span>{ui.optShortenDecimals}</span>
            </label>

            <label
              htmlFor={`${uid}-compact-fn`}
              style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', cursor: 'pointer' }}
            >
              <input
                id={`${uid}-compact-fn`}
                type="checkbox"
                checked={minifyOpts.compactFunctions}
                onChange={(e) =>
                  setMinifyOpts((prev) => ({ ...prev, compactFunctions: e.target.checked }))
                }
              />
              <span>{ui.optCompactFunctions}</span>
            </label>
          </div>
        ) : (
          <div className="stack" style={{ gap: '0.75rem' }}>
            <div className="pair">
              <label htmlFor={`${uid}-indent`}>
                <span>{ui.optIndentLabel}</span>
                <select
                  id={`${uid}-indent`}
                  value={beautifyOpts.indent}
                  onChange={(e) =>
                    setBeautifyOpts((prev) => ({ ...prev, indent: e.target.value as IndentStyle }))
                  }
                >
                  <option value="2">{ui.indent2Spaces}</option>
                  <option value="4">{ui.indent4Spaces}</option>
                  <option value="tab">{ui.indentTab}</option>
                </select>
              </label>

              <div className="stack" style={{ gap: '0.45rem', justifyContent: 'center' }}>
                <label
                  htmlFor={`${uid}-brace-space`}
                  style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', cursor: 'pointer' }}
                >
                  <input
                    id={`${uid}-brace-space`}
                    type="checkbox"
                    checked={beautifyOpts.spaceBeforeBrace}
                    onChange={(e) =>
                      setBeautifyOpts((prev) => ({ ...prev, spaceBeforeBrace: e.target.checked }))
                    }
                  />
                  <span>{ui.optSpaceBeforeBrace}</span>
                </label>

                <label
                  htmlFor={`${uid}-sort-props`}
                  style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', cursor: 'pointer' }}
                >
                  <input
                    id={`${uid}-sort-props`}
                    type="checkbox"
                    checked={beautifyOpts.sortProperties}
                    onChange={(e) =>
                      setBeautifyOpts((prev) => ({ ...prev, sortProperties: e.target.checked }))
                    }
                  />
                  <span>{ui.optSortProperties}</span>
                </label>
              </div>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                gap: '0.6rem',
              }}
            >
              <label
                htmlFor={`${uid}-nl-rules`}
                style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', cursor: 'pointer' }}
              >
                <input
                  id={`${uid}-nl-rules`}
                  type="checkbox"
                  checked={beautifyOpts.newlineBetweenRules}
                  onChange={(e) =>
                    setBeautifyOpts((prev) => ({
                      ...prev,
                      newlineBetweenRules: e.target.checked,
                    }))
                  }
                />
                <span>{ui.optNewlineBetweenRules}</span>
              </label>

              <label
                htmlFor={`${uid}-blank-line`}
                style={{
                  display: 'flex',
                  gap: '0.5rem',
                  alignItems: 'center',
                  cursor: beautifyOpts.newlineBetweenRules ? 'pointer' : 'not-allowed',
                  opacity: beautifyOpts.newlineBetweenRules ? 1 : 0.6,
                }}
              >
                <input
                  id={`${uid}-blank-line`}
                  type="checkbox"
                  disabled={!beautifyOpts.newlineBetweenRules}
                  checked={beautifyOpts.blankLineBetweenRules}
                  onChange={(e) =>
                    setBeautifyOpts((prev) => ({
                      ...prev,
                      blankLineBetweenRules: e.target.checked,
                    }))
                  }
                />
                <span>{ui.optBlankLineBetweenRules}</span>
              </label>
            </div>
          </div>
        )}
      </section>

      {/* Main side-by-side workbench */}
      <div className="split">
        {/* Input panel */}
        <section className="panel stack" aria-label={ui.inputHeading}>
          <div
            className="row"
            style={{
              flexWrap: 'wrap',
              gap: '0.5rem',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <label
              htmlFor={`${uid}-css-input`}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                fontWeight: 600,
              }}
            >
              <IconFileCode size={18} aria-hidden="true" />
              {ui.inputHeading}
            </label>
            <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {formatByteCount(lang, inputBytes, ui.bytesUnit)} ·{' '}
              {result ? fmtInt(lang, result.stats.originalLines) : '—'} {ui.linesUnit}
            </span>
          </div>

          <textarea
            id={`${uid}-css-input`}
            value={input}
            onChange={(e) => handleInputChange(e.target.value)}
            placeholder={ui.inputPlaceholder}
            spellCheck={false}
            rows={16}
            style={{
              width: '100%',
              minHeight: '300px',
              resize: 'vertical',
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
              fontSize: '0.84rem',
              lineHeight: 1.5,
              direction: 'ltr',
              textAlign: 'left',
              boxSizing: 'border-box',
            }}
          />
        </section>

        {/* Output / Diff panel */}
        <section className="panel stack" aria-label={ui.outputHeading}>
          <div
            className="row"
            style={{
              flexWrap: 'wrap',
              gap: '0.5rem',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <strong
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
            >
              <IconCode size={18} aria-hidden="true" />
              {ui.outputHeading}
            </strong>

            <div
              role="tablist"
              aria-label={ui.viewModeLabel}
              className="actions"
              style={{ gap: '0.35rem' }}
            >
              <button
                type="button"
                role="tab"
                aria-selected={outputView === 'output'}
                className={`btn ${outputView === 'output' ? 'primary' : ''}`}
                onClick={() => setOutputView('output')}
              >
                <IconCode size={15} aria-hidden="true" />
                {ui.viewOutput}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={outputView === 'diff'}
                className={`btn ${outputView === 'diff' ? 'primary' : ''}`}
                onClick={() => setOutputView('diff')}
              >
                <IconColumns size={15} aria-hidden="true" />
                {ui.viewDiff}
              </button>
            </div>
          </div>

          {outputView === 'output' ? (
            result && result.output ? (
              <div
                style={{
                  overflow: 'auto',
                  maxHeight: '360px',
                  minHeight: '300px',
                  borderRadius: '0.5rem',
                  border: '1px solid var(--border, rgba(125,125,125,0.25))',
                  padding: '0.75rem',
                  boxSizing: 'border-box',
                  direction: 'ltr',
                  textAlign: 'left',
                }}
              >
                <pre
                  style={{
                    margin: 0,
                    fontFamily:
                      'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                    fontSize: '0.84rem',
                    lineHeight: 1.5,
                    whiteSpace: mode === 'minify' ? 'pre-wrap' : 'pre',
                    wordBreak: mode === 'minify' ? 'break-all' : 'normal',
                    direction: 'ltr',
                  }}
                >
                  <code className="output" dir="ltr">
                    {result.output}
                  </code>
                </pre>
              </div>
            ) : (
              <div
                className="meta"
                style={{
                  minHeight: '300px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  textAlign: 'center',
                  padding: '1rem',
                  borderRadius: '0.5rem',
                  border: '1px dashed var(--border, rgba(125,125,125,0.3))',
                }}
              >
                {ui.emptyOutputHint}
              </div>
            )
          ) : diffRows.length > 0 ? (
            <div className="stack" style={{ gap: '0.45rem' }}>
              {diffTruncated && (
                <div
                  className="meta"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                >
                  <IconInfoCircle size={15} aria-hidden="true" />
                  {ui.diffLargeNotice}
                </div>
              )}
              <div
                className="table-scroll"
                style={{
                  maxHeight: '360px',
                  minHeight: '300px',
                  overflow: 'auto',
                  borderRadius: '0.5rem',
                  border: '1px solid var(--border, rgba(125,125,125,0.25))',
                  direction: 'ltr',
                }}
              >
                <table
                  style={{
                    width: '100%',
                    borderCollapse: 'collapse',
                    fontFamily:
                      'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                    fontSize: '0.78rem',
                    direction: 'ltr',
                    textAlign: 'left',
                  }}
                >
                  <thead>
                    <tr>
                      <th scope="col" style={{ width: '3rem', textAlign: 'right', padding: '0.3rem 0.45rem' }}>
                        {ui.diffColOld}
                      </th>
                      <th scope="col" style={{ width: '3rem', textAlign: 'right', padding: '0.3rem 0.45rem' }}>
                        {ui.diffColNew}
                      </th>
                      <th scope="col" style={{ width: '1.5rem', textAlign: 'center', padding: '0.3rem 0.25rem' }}>
                        {ui.diffColSign}
                      </th>
                      <th scope="col" style={{ padding: '0.3rem 0.5rem' }}>
                        {ui.diffColLine}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {diffRows.map((row, idx) => {
                      const bg =
                        row.kind === 'added'
                          ? 'rgba(22, 163, 74, 0.14)'
                          : row.kind === 'removed'
                            ? 'rgba(220, 38, 38, 0.14)'
                            : 'transparent';
                      const marker = row.kind === 'added' ? '+' : row.kind === 'removed' ? '-' : ' ';
                      return (
                        <tr key={idx} style={{ background: bg }}>
                          <td
                            style={{
                              textAlign: 'right',
                              padding: '0.15rem 0.45rem',
                              opacity: 0.7,
                              fontVariantNumeric: 'tabular-nums',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {row.leftLine ?? ''}
                          </td>
                          <td
                            style={{
                              textAlign: 'right',
                              padding: '0.15rem 0.45rem',
                              opacity: 0.7,
                              fontVariantNumeric: 'tabular-nums',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {row.rightLine ?? ''}
                          </td>
                          <td
                            style={{
                              textAlign: 'center',
                              padding: '0.15rem 0.25rem',
                              fontWeight: 700,
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {marker}
                          </td>
                          <td
                            style={{
                              padding: '0.15rem 0.5rem',
                              whiteSpace: 'pre',
                              direction: 'ltr',
                            }}
                          >
                            {row.text}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div
              className="meta"
              style={{
                minHeight: '300px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                textAlign: 'center',
                padding: '1rem',
                borderRadius: '0.5rem',
                border: '1px dashed var(--border, rgba(125,125,125,0.3))',
              }}
            >
              {ui.emptyOutputHint}
            </div>
          )}

          <div
            className="row"
            style={{
              flexWrap: 'wrap',
              gap: '0.5rem',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
              <Copy text={result?.output ?? ''} common={common} />
              <Download
                text={result?.output ?? ''}
                name={downloadName}
                type="text/css"
                common={common}
              />
            </div>
            {result && (
              <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatByteCount(lang, result.stats.outputBytes, ui.bytesUnit)} ·{' '}
                {fmtInt(lang, result.stats.outputLines)} {ui.linesUnit}
              </span>
            )}
          </div>
        </section>
      </div>

      {/* Live Stats & Savings Inspector */}
      {result && (
        <section className="panel stack" aria-label={ui.statsHeading}>
          <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.statsHeading}</h2>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
              gap: '0.75rem',
            }}
          >
            <div className="stat">
              <span className="meta">{ui.statsOriginalSize}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatByteCount(lang, result.stats.originalBytes, ui.bytesUnit)}
              </strong>
              <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {fmtInt(lang, result.stats.originalLines)} {ui.linesUnit}
              </span>
            </div>

            <div className="stat">
              <span className="meta">{ui.statsOutputSize}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatByteCount(lang, result.stats.outputBytes, ui.bytesUnit)}
              </strong>
              <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {fmtInt(lang, result.stats.outputLines)} {ui.linesUnit} (
                {result.stats.lineDelta > 0 ? `+${fmtInt(lang, result.stats.lineDelta)}` : fmtInt(lang, result.stats.lineDelta)})
              </span>
            </div>

            <div className="stat">
              <span className="meta">{ui.statsSavings}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{savingsDisplay.text}</strong>
              <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {savingsDisplay.sub}
              </span>
            </div>

            <div className="stat">
              <span className="meta">{ui.statsRules}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                {fmtInt(lang, result.stats.ruleCount)}
              </strong>
              <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {fmtInt(lang, result.stats.atRuleCount)} {ui.statsAtRulesShort}
              </span>
            </div>

            <div className="stat">
              <span className="meta">{ui.statsDeclarations}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                {fmtInt(lang, result.stats.declarationCount)}
              </strong>
              <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {fmtInt(lang, result.stats.customPropCount)} {ui.statsCustomPropsShort}
              </span>
            </div>

            <div className="stat">
              <span className="meta">{ui.statsComments}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                {fmtInt(lang, result.stats.commentCount)}
              </strong>
              <span className="meta">
                {result.issues.length === 0 ? ui.syntaxOkShort : ui.syntaxIssuesShort}
              </span>
            </div>
          </div>
        </section>
      )}

      {/* Quick syntax check diagnostics */}
      {result && (
        <section
          className="panel stack"
          role={result.issues.length > 0 ? 'alert' : 'status'}
          style={
            result.issues.length > 0
              ? { borderColor: 'var(--bad, #dc2626)' }
              : undefined
          }
        >
          <div
            className="row"
            style={{ gap: '0.5rem', justifyContent: 'flex-start', alignItems: 'center' }}
          >
            {result.issues.length === 0 ? (
              <>
                <IconCircleCheck size={18} aria-hidden="true" />
                <strong>{ui.syntaxOkTitle}</strong>
              </>
            ) : (
              <>
                <IconAlertTriangle size={18} aria-hidden="true" />
                <strong>
                  {ui.syntaxIssuesTitle} ({fmtInt(lang, result.issues.length)})
                </strong>
              </>
            )}
          </div>

          {result.issues.length === 0 ? (
            <p className="meta" style={{ margin: 0 }}>
              {ui.syntaxOkBody}
            </p>
          ) : (
            <ul style={{ margin: 0, paddingInlineStart: '1.25rem' }}>
              {result.issues.map((issue, idx) => (
                <li key={`${issue.code}-${issue.line}-${issue.col}-${idx}`}>
                  <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {ui.linePrefix}
                    {fmtInt(lang, issue.line)}:{ui.colPrefix}
                    {fmtInt(lang, issue.col)}
                  </strong>{' '}
                  — {ui[ISSUE_LABEL_KEYS[issue.code]]}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
